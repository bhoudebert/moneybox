import { useCallback, useState } from "react";
import { Share, StyleSheet, View } from "react-native";
import {
  message,
  type Device,
  type Family as FamilyInfo,
  type Member,
  type Role,
  type Wallet,
} from "../core/api.ts";
import { t } from "../core/i18n.ts";
import { inviteQr } from "../core/invite.ts";
import { formatAmount } from "../core/money.ts";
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
  const { session, api } = useSession();
  const { data, error, loading, reload } = useLoad(
    useCallback(
      () =>
        Promise.all([
          api.get<Member[]>("/v1/members"),
          api.get<Device[]>("/v1/devices"),
          api.get<Wallet[]>("/v1/wallets"),
          api.get<FamilyInfo>("/v1/family"),
        ]),
      [api],
    ),
  );
  const [members = [], devices = [], wallets = [], family] = data ?? [];
  const [newName, setNewName] = useState<string>();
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

  const invite = (id: string) =>
    run(async () => {
      setInvitation(await api.post<Invitation>(`/v1/members/${id}/invitations`));
    });

  function remove(member: Member) {
    const owed = wallets.find((w) => w.member_id === member.id)?.balance ?? 0;
    const name = member.name;
    confirm({
      title: t("family.removeConfirm", { name }),
      detail: owed
        ? t("family.removeOwed", { name, amount: formatAmount(owed) })
        : t("family.removeDetail"),
      action: t("family.removeButton"),
      danger: true,
      then: () =>
        void run(async () => {
          await api.post(`/v1/members/${member.id}/remove`);
        }),
    });
  }

  const rename = () =>
    run(async () => {
      await api.post("/v1/family", { name: newName });
      setNewName(undefined);
    });

  const mine = invitation?.member.id === session.member.id;

  return (
    <>
      <Screen
        loading={loading}
        onRefresh={reload}
        header={
          <>
            <TopBar
              onBack={onBack}
              right={
                <IconButton
                  onPlum
                  icon="pencil"
                  label={t("family.rename")}
                  onPress={() => setNewName(family?.name ?? "")}
                />
              }
            />
            <Heading light>{family?.name ?? " "}</Heading>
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
            {members.map((member) => {
              const you = member.id === session.member.id;
              const role = t(`family.${member.role}`);
              return (
                <ListRow
                  key={member.id}
                  left={<Avatar name={member.name} />}
                  title={you ? t("family.you") : member.name}
                  detail={you ? `${member.name}, ${role.toLowerCase()}` : role}
                  right={
                    <View style={styles.actions}>
                      <IconButton
                        icon="qr-code-outline"
                        label={
                          you ? t("family.addPhone") : t("family.newCode", { name: member.name })
                        }
                        disabled={busy}
                        onPress={() => void invite(member.id)}
                      />
                      {!you && (
                        <IconButton
                          icon="person-remove-outline"
                          label={t("family.remove", { name: member.name })}
                          disabled={busy}
                          onPress={() => remove(member)}
                        />
                      )}
                    </View>
                  }
                />
              );
            })}
          </Panel>
        </View>
        <View style={styles.section}>
          <Heading>{t("family.devices")}</Heading>
          <Panel>
            {devices.map((device) => {
              const label = device.current
                ? t("family.current")
                : device.mine
                  ? t("family.myPhone")
                  : t("family.theirPhone", { name: device.member_name });
              return (
                <ListRow
                  key={device.id}
                  left={<Icon name="phone-portrait-outline" size={26} color={color.plum} />}
                  title={label}
                  right={
                    device.current ? undefined : (
                      <IconButton
                        icon="trash-outline"
                        label={t("family.revoke", { name: device.member_name })}
                        disabled={busy}
                        onPress={() =>
                          confirm({
                            title: t("family.revokeConfirm", { name: device.member_name }),
                            action: t("family.removeButton"),
                            danger: true,
                            then: () =>
                              void run(async () => {
                                await api.post(`/v1/devices/${device.id}/revoke`);
                              }),
                          })
                        }
                      />
                    )
                  }
                />
              );
            })}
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
          onPress={() => {
            // The sheet closes first: one layer asks one question.
            setAdding(false);
            confirm({
              title: t("family.parentConfirm", { name }),
              action: t("family.aParent"),
              then: () => void add("parent"),
            });
          }}
        />
      </Sheet>

      <Sheet
        title={t("family.rename")}
        open={newName !== undefined}
        onClose={() => setNewName(undefined)}
      >
        <Field
          label={t("welcome.familyName")}
          value={newName ?? ""}
          onChangeText={setNewName}
          maxLength={50}
          autoFocus
        />
        <ErrorText>{failure}</ErrorText>
        <Button
          label={t("family.save")}
          disabled={busy || !newName?.trim()}
          onPress={() => void rename()}
        />
      </Sheet>

      <Sheet
        title={
          mine ? t("family.myCode") : t("family.codeFor", { name: invitation?.member.name ?? "" })
        }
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
  actions: { flexDirection: "row", gap: 8 },
  code: { fontSize: 30, lineHeight: 38, textAlign: "center", letterSpacing: 2 },
  center: { textAlign: "center" },
});
