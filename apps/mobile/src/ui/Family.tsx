import { useCallback, useState } from "react";
import { Share, StyleSheet, View } from "react-native";
import { message, type Device, type Member, type Role } from "../core/api.ts";
import { t } from "../core/i18n.ts";
import { inviteQr } from "../core/invite.ts";
import {
  Avatar,
  Body,
  Button,
  Display,
  ErrorText,
  Field,
  Heading,
  Icon,
  IconButton,
  ListRow,
  Panel,
  Screen,
  Sheet,
  TopBar,
  confirm,
} from "./kit.tsx";
import { QrCode } from "./QrCode.tsx";
import { useLoad, useSession } from "./session.tsx";
import { color } from "./theme.ts";

type Invitation = { code: string; member: Member };

export function Family({ onBack }: { onBack: () => void }) {
  const { api } = useSession();
  const { data, error, loading, reload } = useLoad(
    useCallback(
      () => Promise.all([api.get<Member[]>("/v1/members"), api.get<Device[]>("/v1/devices")]),
      [api],
    ),
  );
  const [members = [], devices = []] = data ?? [];
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [invitation, setInvitation] = useState<Invitation>();
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);
  const code = invitation?.code.replace(/^(.{5})/, "$1-") ?? "";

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
      const created = await api.post<Invitation>("/v1/members", { name, role });
      setName("");
      setAdding(false);
      setInvitation(created);
    });

  return (
    <>
      <Screen
        loading={loading}
        onRefresh={reload}
        header={
          <>
            <TopBar onBack={onBack} />
            <Heading light>{t("family.title")}</Heading>
          </>
        }
        footer={
          <Button
            tone="gold"
            icon="person-add"
            label={t("family.add")}
            onPress={() => setAdding(true)}
          />
        }
      >
        <ErrorText>{failure || error}</ErrorText>
        <View style={styles.section}>
          <Heading>{t("family.members")}</Heading>
          <Panel>
            {members.map((member) => (
              <ListRow
                key={member.id}
                left={<Avatar name={member.name} />}
                title={member.name}
                detail={t(`family.${member.role}`)}
                right={
                  <IconButton
                    icon="key-outline"
                    label={t("family.newCode", { name: member.name })}
                    disabled={busy}
                    onPress={() =>
                      void run(async () => {
                        setInvitation(
                          await api.post<Invitation>(`/v1/members/${member.id}/invitations`),
                        );
                      })
                    }
                  />
                }
              />
            ))}
          </Panel>
        </View>
        <View style={styles.section}>
          <Heading>{t("family.devices")}</Heading>
          <Panel>
            {devices.map((device) => (
              <ListRow
                key={device.id}
                left={<Icon name="phone-portrait-outline" size={26} color={color.plum} />}
                title={device.member_name}
                detail={device.current ? t("family.current") : device.name}
                right={
                  device.current ? undefined : (
                    <IconButton
                      icon="trash-outline"
                      label={t("family.revoke", { name: device.member_name })}
                      disabled={busy}
                      onPress={() =>
                        confirm(t("family.revokeConfirm", { name: device.member_name }), () =>
                          run(async () => {
                            await api.post(`/v1/devices/${device.id}/revoke`);
                          }),
                        )
                      }
                    />
                  )
                }
              />
            ))}
          </Panel>
        </View>
      </Screen>

      <Sheet title={t("family.add")} open={adding} onClose={() => setAdding(false)}>
        <Field
          label={t("family.name")}
          value={name}
          onChangeText={setName}
          maxLength={50}
          autoFocus
        />
        <ErrorText>{failure}</ErrorText>
        <Button
          label={t("family.aChild")}
          disabled={busy || !name.trim()}
          onPress={() => void add("child")}
        />
        <Button
          tone="soft"
          label={t("family.aParent")}
          disabled={busy || !name.trim()}
          onPress={() => confirm(t("family.parentConfirm", { name }), () => void add("parent"))}
        />
      </Sheet>

      <Sheet
        title={t("family.codeFor", { name: invitation?.member.name ?? "" })}
        open={!!invitation}
        onClose={() => setInvitation(undefined)}
      >
        {invitation && (
          <QrCode
            value={inviteQr(invitation.code)}
            label={t("family.qr", { name: invitation.member.name })}
          />
        )}
        <Display style={styles.code}>{code}</Display>
        <Body style={styles.center}>{t("family.codeHelp")}</Body>
        <Button
          tone="gold"
          icon="share-outline"
          label={t("family.share")}
          onPress={() => void Share.share({ message: t("family.shareText", { code }) })}
        />
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  section: { gap: 12 },
  code: { fontSize: 30, lineHeight: 38, textAlign: "center", letterSpacing: 2 },
  center: { textAlign: "center" },
});
