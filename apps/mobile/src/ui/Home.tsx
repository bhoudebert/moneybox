import { useCallback } from "react";
import { Pressable } from "react-native";
import type { Wallet, Withdrawal } from "../core/api.ts";
import { t } from "../core/i18n.ts";
import { formatAmount } from "../core/money.ts";
import { Big, Button, Card, ErrorText, Line, Screen, Title } from "./kit.tsx";
import { Requests } from "./Requests.tsx";
import { useLoad, useSession } from "./session.tsx";

type Props = { openWallet: (id: string) => void; openFamily: () => void };

export function Home({ openWallet, openFamily }: Props) {
  const { session, api } = useSession();
  const parent = session.member.role === "parent";
  const { data, error, loading, reload } = useLoad(
    useCallback(
      () =>
        Promise.all([api.get<Wallet[]>("/v1/wallets"), api.get<Withdrawal[]>("/v1/withdrawals")]),
      [api],
    ),
  );
  const [wallets = [], requests = []] = data ?? [];

  return (
    <Screen loading={loading} onRefresh={reload}>
      <Title>{t("home.hello", { name: session.member.name })}</Title>
      <ErrorText>{error}</ErrorText>
      {wallets.map((wallet) => (
        <Pressable key={wallet.id} accessibilityRole="button" onPress={() => openWallet(wallet.id)}>
          <Card>
            <Line>{parent ? wallet.name : t("home.myMoney")}</Line>
            <Big>{formatAmount(wallet.balance)}</Big>
            {wallet.reserved > 0 && (
              <Line muted>{t("wallet.available", { amount: formatAmount(wallet.available) })}</Line>
            )}
          </Card>
        </Pressable>
      ))}
      {data && !wallets.length && <Line muted>{t("home.addChild")}</Line>}
      <Requests items={requests} onChange={reload} />
      {parent && <Button quiet label={t("home.family")} onPress={openFamily} />}
    </Screen>
  );
}
