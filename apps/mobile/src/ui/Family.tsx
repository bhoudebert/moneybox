import { useCallback, useState } from "react";
import { message, type Device, type Member, type Role } from "../core/api.ts";
import { t } from "../core/i18n.ts";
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
          <Title>{t("family.codeFor", { name: invitation.member.name })}</Title>
          <Big>{invitation.code.replace(/^(.{5})/, "$1-")}</Big>
          <Line muted>{t("family.codeHelp")}</Line>
        </Card>
      )}
      <Card>
        <Title>{t("family.members")}</Title>
        {members.map((member) => (
          <Card key={member.id}>
            <Line>
              {member.name} · {t(`family.${member.role}`)}
            </Line>
            <Button
              quiet
              label={t("family.newCode")}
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
        <Title>{t("family.add")}</Title>
        <Field label={t("family.name")} value={name} onChangeText={setName} maxLength={50} />
        <Row>
          <Button
            label={t("family.aChild")}
            disabled={busy || !name}
            onPress={() => void add("child")}
          />
          <Button
            quiet
            label={t("family.aParent")}
            disabled={busy || !name}
            onPress={() => confirm(t("family.parentConfirm", { name }), () => void add("parent"))}
          />
        </Row>
      </Card>
      <Card>
        <Title>{t("family.devices")}</Title>
        {devices.map((device) => (
          <Card key={device.id}>
            <Line>
              {device.member_name} · {device.name}
              {device.current ? ` ${t("family.current")}` : ""}
            </Line>
            {!device.current && (
              <Button
                quiet
                label={t("family.revoke")}
                disabled={busy}
                onPress={() =>
                  confirm(t("family.revokeConfirm", { name: device.member_name }), () =>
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
