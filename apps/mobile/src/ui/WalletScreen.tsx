import { useCallback } from "react";
import type { Entry, Wallet } from "../core/api.ts";
import { formatAmount } from "../core/money.ts";
import { Big, Card, ErrorText, Line, Screen, Title } from "./kit.tsx";
import { MoneyForm } from "./MoneyForm.tsx";
import { useLoad, useSession } from "./session.tsx";

export function WalletScreen({ id, newKey }: { id: string; newKey: () => string }) {
  const { session, api } = useSession();
  const parent = session.member.role === "parent";
  const { data, error, loading, reload } = useLoad(
    useCallback(
      () =>
        Promise.all([
          api.get<Wallet[]>("/v1/wallets"),
          api.get<Entry[]>(`/v1/wallets/${id}/transactions`),
        ]),
      [api, id],
    ),
  );
  const [wallets = [], entries = []] = data ?? [];
  const wallet = wallets.find((w) => w.id === id);

  async function send(amount: number, note: string, key: string) {
    if (parent) await api.post(`/v1/wallets/${id}/credits`, { amount, note }, key);
    else await api.post("/v1/withdrawals", { wallet_id: id, amount, note }, key);
    await reload();
  }

  return (
    <Screen loading={loading} onRefresh={reload}>
      <ErrorText>{error}</ErrorText>
      {wallet && (
        <Card>
          <Line>{wallet.name}</Line>
          <Big>{formatAmount(wallet.balance)}</Big>
          <Line muted>Disponible : {formatAmount(wallet.available)}</Line>
        </Card>
      )}
      <MoneyForm
        title={parent ? "Ajouter de l'argent" : "Demander de l'argent"}
        submit={parent ? "Ajouter" : "Envoyer la demande"}
        send={send}
        newKey={newKey}
      />
      <Card>
        <Title>Historique</Title>
        {entries.map((entry) => (
          <Line key={entry.id}>
            {new Date(entry.created_at).toLocaleDateString("fr-FR")} · {entry.amount > 0 ? "+" : ""}
            {formatAmount(entry.amount)}
            {entry.note ? ` · ${entry.note}` : ""}
          </Line>
        ))}
        {data && !entries.length && <Line muted>Rien pour le moment.</Line>}
      </Card>
    </Screen>
  );
}
