import { useCallback, useState } from "react";
import { message, type Device, type Member, type Role } from "../core/api.ts";
import { Big, Button, Card, ErrorText, Field, Line, Row, Screen, Title, confirm } from "./kit.tsx";
import { useLoad, useSession } from "./session.tsx";

type Invitation = { code: string; member: Member };

export function Family() {
  const { api } = useSession();
  const { data, error, loading, reload } = useLoad(
    useCallback(
      () => Promise.all([api.get<Member[]>("/v1/members"), api.get<Device[]>("/v1/devices")]),
      [api],
    ),
  );
  const [members = [], devices = []] = data ?? [];
  const [name, setName] = useState("");
  const [invitation, setInvitation] = useState<Invitation>();
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setFailure("");
    try {
      await work();
      await reload();
    } catch (e) {
      setFailure(message(e));
    } finally {
      setBusy(false);
    }
  }

  const add = (role: Role) =>
    run(async () => {
      setInvitation(await api.post<Invitation>("/v1/members", { name, role }));
      setName("");
    });

  return (
    <Screen loading={loading} onRefresh={reload}>
      <ErrorText>{failure || error}</ErrorText>
      {invitation && (
        <Card>
          <Title>Code pour {invitation.member.name}</Title>
          <Big>{invitation.code.replace(/^(.{5})/, "$1-")}</Big>
          <Line muted>À saisir sur son téléphone. Valable 30 minutes, une seule fois.</Line>
        </Card>
      )}
      <Card>
        <Title>Membres</Title>
        {members.map((member) => (
          <Card key={member.id}>
            <Line>
              {member.name} · {member.role === "parent" ? "parent" : "enfant"}
            </Line>
            <Button
              quiet
              label="Nouveau code"
              disabled={busy}
              onPress={() =>
                void run(async () => {
                  setInvitation(await api.post<Invitation>(`/v1/members/${member.id}/invitations`));
                })
              }
            />
          </Card>
        ))}
      </Card>
      <Card>
        <Title>Ajouter</Title>
        <Field label="Prénom" value={name} onChangeText={setName} maxLength={50} />
        <Row>
          <Button label="Un enfant" disabled={busy || !name} onPress={() => void add("child")} />
          <Button
            quiet
            label="Un parent"
            disabled={busy || !name}
            onPress={() =>
              confirm(`${name} aura tous les droits d'un parent.`, () => void add("parent"))
            }
          />
        </Row>
      </Card>
      <Card>
        <Title>Appareils</Title>
        {devices.map((device) => (
          <Card key={device.id}>
            <Line>
              {device.member_name} · {device.name}
              {device.current ? " (celui-ci)" : ""}
            </Line>
            {!device.current && (
              <Button
                quiet
                label="Révoquer"
                disabled={busy}
                onPress={() =>
                  confirm(`Révoquer le téléphone de ${device.member_name} ?`, () =>
                    run(async () => {
                      await api.post(`/v1/devices/${device.id}/revoke`);
                    }),
                  )
                }
              />
            )}
          </Card>
        ))}
      </Card>
    </Screen>
  );
}
