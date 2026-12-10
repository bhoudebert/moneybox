import { useState } from "react";
import { message, type Action, type Withdrawal } from "../core/api.ts";
import { formatAmount } from "../core/money.ts";
import { t } from "../core/i18n.ts";
import { actionsFor } from "../core/withdrawals.ts";
import { Button, Card, ErrorText, Line, Row, Title, confirm } from "./kit.tsx";
import { useSession } from "./session.tsx";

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

  if (!items.length) return null;
  return (
    <Card>
      <Title>{t("requests.title")}</Title>
      <ErrorText>{error}</ErrorText>
      {items.map((item) => (
        <Card key={item.id}>
          <Line>
            {item.name} · {formatAmount(item.amount)}
          </Line>
          <Line muted>
            {t(`status.${item.status}`)}
            {item.note ? ` · ${item.note}` : ""}
          </Line>
          <Row>
            {actionsFor(item.status, session.member.role).map((action) => {
              const run = () => void act(item.id, action);
              return (
                <Button
                  key={action}
                  label={t(`action.${action}`)}
                  quiet={action === "reject" || action === "cancel"}
                  disabled={busy}
                  onPress={
                    action === "settle"
                      ? () =>
                          confirm(
                            t("requests.paidConfirm", { amount: formatAmount(item.amount) }),
                            run,
                          )
                      : run
                  }
                />
              );
            })}
          </Row>
        </Card>
      ))}
    </Card>
  );
}
