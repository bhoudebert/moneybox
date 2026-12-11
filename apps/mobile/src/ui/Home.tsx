import { useCallback } from "react";
import { StyleSheet, View } from "react-native";
import type { Family, Wallet, Withdrawal } from "../core/api.ts";
import { t } from "../core/i18n.ts";
import { formatAmount } from "../core/money.ts";
import {
  Avatar,
  Body,
  Button,
  Display,
  ErrorText,
  Heading,
  Icon,
  IconButton,
  ListRow,
  Panel,
  Screen,
  Strong,
  TopBar,
} from "./kit.tsx";
import { Requests } from "./Requests.tsx";
import { useLoad, useSession } from "./session.tsx";
import { color } from "./theme.ts";
import { WalletScreen } from "./WalletScreen.tsx";

type Props = { openWallet: (id: string) => void; openFamily: () => void; newKey: () => string };

/** A child has one moneybox, so it is their home; a parent sees all of them. */
export function Home(props: Props) {
  const { session } = useSession();
  return session.member.role === "parent" ? (
    <ParentHome {...props} />
  ) : (
    <ChildHome newKey={props.newKey} />
  );
}

function ChildHome({ newKey }: { newKey: () => string }) {
  const { api } = useSession();
  const { data, error, loading, reload } = useLoad(
    useCallback(() => api.get<Wallet[]>("/v1/wallets"), [api]),
  );
  const wallet = data?.[0];
  if (wallet) return <WalletScreen id={wallet.id} newKey={newKey} />;
  return (
    <Screen loading={loading} onRefresh={reload}>
      <ErrorText>{error}</ErrorText>
    </Screen>
  );
}

function ParentHome({ openWallet, openFamily }: Props) {
  const { session, api } = useSession();
  const { data, error, loading, reload } = useLoad(
    useCallback(
      () =>
        Promise.all([
          api.get<Wallet[]>("/v1/wallets"),
          api.get<Withdrawal[]>("/v1/withdrawals"),
          api.get<Family>("/v1/family"),
        ]),
      [api],
    ),
  );
  const [wallets = [], requests = [], family] = data ?? [];
  const owed = wallets.reduce((sum, w) => sum + w.balance, 0);

  return (
    <Screen
      loading={loading}
      onRefresh={reload}
      header={
        <>
          <TopBar
            right={
              <IconButton onPlum icon="people" label={t("home.family")} onPress={openFamily} />
            }
          />
          <Heading light>{family?.name ?? " "}</Heading>
          <Body light>{t("home.hello", { name: session.member.name })}</Body>
          <Body light>{t("home.owed")}</Body>
          <Display light>{data ? formatAmount(owed) : " "}</Display>
        </>
      }
    >
      <ErrorText>{error}</ErrorText>
      <Requests items={requests} onChange={reload} />
      {wallets.length > 0 && (
        <View style={styles.section}>
          <Heading>{t("home.children")}</Heading>
          <Panel>
            {wallets.map((wallet) => (
              <ListRow
                key={wallet.id}
                left={<Avatar name={wallet.name} />}
                title={wallet.name}
                detail={
                  wallet.reserved > 0
                    ? t("wallet.available", { amount: formatAmount(wallet.available) })
                    : undefined
                }
                right={
                  <View style={styles.right}>
                    <Strong>{formatAmount(wallet.balance)}</Strong>
                    <Icon name="chevron-forward" size={18} color={color.muted} />
                  </View>
                }
                onPress={() => openWallet(wallet.id)}
              />
            ))}
          </Panel>
        </View>
      )}
      {data && !wallets.length && (
        <View style={styles.section}>
          <Heading>{t("home.noChild")}</Heading>
          <Body>{t("home.noChildHelp")}</Body>
          <Button tone="gold" icon="person-add" label={t("home.addChild")} onPress={openFamily} />
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { gap: 12 },
  right: { flexDirection: "row", alignItems: "center", gap: 8 },
});
