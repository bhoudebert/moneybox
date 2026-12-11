import { useCallback, useState } from "react";
import { StyleSheet, View } from "react-native";
import type { Entry, Family, Wallet, Withdrawal } from "../core/api.ts";
import { getLanguage, t } from "../core/i18n.ts";
import { formatAmount } from "../core/money.ts";
import {
  Body,
  Button,
  Display,
  ErrorText,
  Heading,
  Icon,
  ListRow,
  Panel,
  Screen,
  Sheet,
  Strong,
  TopBar,
} from "./kit.tsx";
import { MoneyForm } from "./MoneyForm.tsx";
import { Requests } from "./Requests.tsx";
import { useLoad, useSession } from "./session.tsx";
import { color } from "./theme.ts";

type Props = { id: string; newKey: () => string; onBack?: () => void };

export function WalletScreen({ id, newKey, onBack }: Props) {
  const { session, api } = useSession();
  const parent = session.member.role === "parent";
  const [open, setOpen] = useState(false);
  const { data, error, loading, reload } = useLoad(
    useCallback(
      () =>
        Promise.all([
          api.get<Wallet[]>("/v1/wallets"),
          api.get<Entry[]>(`/v1/wallets/${id}/transactions`),
          api.get<Withdrawal[]>("/v1/withdrawals"),
          api.get<Family>("/v1/family"),
        ]),
      [api, id],
    ),
  );
  const [wallets = [], entries = [], requests = [], family] = data ?? [];
  const wallet = wallets.find((w) => w.id === id);
  const action = t(parent ? "wallet.add" : "wallet.ask");

  async function send(amount: number, note: string, key: string) {
    if (parent) await api.post(`/v1/wallets/${id}/credits`, { amount, note }, key);
    else await api.post("/v1/withdrawals", { wallet_id: id, amount, note }, key);
    setOpen(false);
    await reload();
  }

  const date = (iso: string) =>
    new Date(iso).toLocaleDateString(getLanguage() === "fr" ? "fr-FR" : "en-GB", {
      day: "numeric",
      month: "short",
    });

  return (
    <>
      <Screen
        loading={loading}
        onRefresh={reload}
        header={
          <>
            <TopBar onBack={onBack} />
            {!parent && family && <Heading light>{family.name}</Heading>}
            <Body light>{parent ? wallet?.name : t("home.myMoney")}</Body>
            <Display light>{wallet ? formatAmount(wallet.balance) : " "}</Display>
            {wallet && wallet.reserved > 0 && (
              <Body light>{t("wallet.available", { amount: formatAmount(wallet.available) })}</Body>
            )}
            <View style={styles.cta}>
              <Button
                tone="gold"
                icon={parent ? "add" : "hand-left-outline"}
                label={action}
                onPress={() => setOpen(true)}
              />
            </View>
          </>
        }
      >
        <ErrorText>{error}</ErrorText>
        <Requests items={requests.filter((r) => r.wallet_id === id)} onChange={reload} />
        <View style={styles.section}>
          <Heading>{t("wallet.history")}</Heading>
          {data && !entries.length && <Body>{t("wallet.empty")}</Body>}
          {entries.length > 0 && (
            <Panel>
              {entries.map((entry) => {
                const incoming = entry.amount > 0;
                return (
                  <ListRow
                    key={entry.id}
                    left={
                      <View style={[styles.badge, incoming ? styles.in : styles.out]}>
                        <Icon
                          name={incoming ? "arrow-down" : "arrow-up"}
                          size={22}
                          color={incoming ? color.mint : color.coral}
                        />
                      </View>
                    }
                    title={entry.note || t(`wallet.${entry.kind}`)}
                    detail={date(entry.created_at)}
                    right={
                      <Strong style={incoming ? styles.plus : undefined}>
                        {incoming ? "+" : ""}
                        {formatAmount(entry.amount)}
                      </Strong>
                    }
                  />
                );
              })}
            </Panel>
          )}
        </View>
      </Screen>
      <Sheet title={action} open={open} onClose={() => setOpen(false)}>
        <MoneyForm
          submit={t(parent ? "wallet.addButton" : "wallet.askButton")}
          send={send}
          newKey={newKey}
        />
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  cta: { flexDirection: "row", marginTop: 12 },
  section: { gap: 12 },
  badge: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  in: { backgroundColor: color.mintSoft },
  out: { backgroundColor: color.coralSoft },
  plus: { color: color.mint },
});
