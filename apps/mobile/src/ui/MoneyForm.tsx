import { useRef, useState } from "react";
import { StyleSheet } from "react-native";
import { message } from "../core/api.ts";
import { t } from "../core/i18n.ts";
import { parseAmount } from "../core/money.ts";
import { Button, ErrorText, Field } from "./kit.tsx";
import { font } from "./theme.ts";

type Props = {
  submit: string;
  /** Called with the same key for every retry of the same input, so money moves once. */
  send: (amount: number, note: string, key: string) => Promise<void>;
  newKey: () => string;
};

export function MoneyForm({ submit, send, newKey }: Props) {
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const key = useRef("");

  const edit = (set: (value: string) => void) => (value: string) => {
    key.current = "";
    set(value);
  };

  async function press() {
    const cents = parseAmount(amount);
    if (cents === null) return setError(t("error.invalid_amount"));
    key.current ||= newKey();
    setBusy(true);
    setError("");
    try {
      await send(cents, note, key.current);
      key.current = "";
      setAmount("");
      setNote("");
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Field
        label={t("form.amount")}
        value={amount}
        onChangeText={edit(setAmount)}
        keyboardType="decimal-pad"
        style={styles.amount}
        autoFocus
      />
      <Field label={t("form.note")} value={note} onChangeText={edit(setNote)} maxLength={200} />
      <ErrorText>{error}</ErrorText>
      <Button label={submit} onPress={press} disabled={busy || !amount} />
    </>
  );
}

const styles = StyleSheet.create({
  amount: { fontFamily: font.display, fontSize: 36, textAlign: "center", minHeight: 80 },
});
