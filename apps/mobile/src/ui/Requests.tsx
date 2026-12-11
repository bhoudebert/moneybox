import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { message, type Action, type Status, type Withdrawal } from "../core/api.ts";
import { t } from "../core/i18n.ts";
import { formatAmount } from "../core/money.ts";
import { actionsFor } from "../core/withdrawals.ts";
import { Avatar, Body, Button, ErrorText, Heading, Panel, Strong, confirm } from "./kit.tsx";
import { useSession } from "./session.tsx";
import { color, font } from "./theme.ts";

const OPEN: Status[] = ["requested", "approved"];

/** The requests still waiting for someone to act. */
export function Requests({ items, onChange }: { items: Withdrawal[]; onChange: () => void }) {
  const { session, api } = useSession();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function act(id: string, action: Action) {
    setBusy(true);
    setError("");
    try {
      await api.post(`/v1/withdrawals/${id}/${action}`);
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
      onChange();
    }
  }

  const open = items.filter((item) => OPEN.includes(item.status));
  if (!open.length) return null;
  return (
    <View style={styles.section}>
      <Heading>{t("requests.title")}</Heading>
      <ErrorText>{error}</ErrorText>
      {open.map((item) => (
        <Panel key={item.id}>
          <View style={styles.top}>
            <Avatar name={item.name} />
            <View style={styles.who}>
              <Strong>{item.name}</Strong>
              <Body>{item.note || t(`status.${item.status}`)}</Body>
            </View>
            <Strong style={styles.amount}>{formatAmount(item.amount)}</Strong>
          </View>
          {item.note ? <Body>{t(`status.${item.status}`)}</Body> : null}
          <View style={styles.actions}>
            {actionsFor(item.status, session.member.role).map((action) => {
              const run = () => void act(item.id, action);
              const pay = () =>
                confirm({
                  title: t("requests.paidConfirm", {
                    amount: formatAmount(item.amount),
                    name: item.name,
                  }),
                  action: t("family.paidButton"),
                  then: run,
                });
              return (
                <Button
                  key={action}
                  label={t(`action.${action}`)}
                  tone={action === "reject" || action === "cancel" ? "soft" : "gold"}
                  disabled={busy}
                  onPress={action === "settle" ? pay : run}
                />
              );
            })}
          </View>
        </Panel>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 12 },
  top: { flexDirection: "row", alignItems: "center", gap: 14, paddingTop: 16, paddingBottom: 6 },
  who: { flex: 1 },
  amount: { fontFamily: font.display, fontSize: 24, lineHeight: 30, color: color.plum },
  actions: { flexDirection: "row", gap: 10, paddingVertical: 14 },
});
