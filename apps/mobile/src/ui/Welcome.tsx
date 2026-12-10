import { useState } from "react";
import { message, request, serverUrl, type Member, type Session } from "../core/api.ts";
import { t } from "../core/i18n.ts";
import { Button, Card, ErrorText, Field, Row, Screen, Title } from "./kit.tsx";

type Enrolled = { token: string; member: Member };

export function Welcome({ onSession }: { onSession: (session: Session) => void }) {
  const [creating, setCreating] = useState(false);
  const [address, setAddress] = useState("");
  const [code, setCode] = useState("");
  const [setupToken, setSetupToken] = useState("");
  const [familyName, setFamilyName] = useState("");
  const [parentName, setParentName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    const url = serverUrl(address);
    if (!url) return setError(t("error.address"));
    setBusy(true);
    setError("");
    try {
      const device_name = t("common.device");
      const enrolled = creating
        ? await request<Enrolled>(url, "POST", "/v1/families", {
            body: { family_name: familyName, parent_name: parentName, device_name },
            headers: { "x-setup-token": setupToken.trim() },
          })
        : await request<Enrolled>(url, "POST", "/v1/invitations/redeem", {
            body: { code, device_name },
          });
      onSession({ url, ...enrolled });
    } catch (e) {
      setError(message(e));
      setBusy(false);
    }
  }

  const ready = address && (creating ? setupToken && familyName && parentName : code);
  return (
    <Screen>
      <Card>
        <Title>{t(creating ? "welcome.create" : "welcome.join")}</Title>
        <Field
          label={t("welcome.address")}
          value={address}
          onChangeText={setAddress}
          autoCapitalize="none"
          keyboardType="url"
        />
        {creating ? (
          <>
            <Field
              label={t("welcome.setupToken")}
              value={setupToken}
              onChangeText={setSetupToken}
              autoCapitalize="none"
              secureTextEntry
            />
            <Field
              label={t("welcome.familyName")}
              value={familyName}
              onChangeText={setFamilyName}
            />
            <Field label={t("welcome.firstName")} value={parentName} onChangeText={setParentName} />
          </>
        ) : (
          <Field
            label={t("welcome.code")}
            value={code}
            onChangeText={setCode}
            autoCapitalize="characters"
          />
        )}
        <ErrorText>{error}</ErrorText>
        <Button
          label={t(creating ? "welcome.createButton" : "welcome.joinButton")}
          onPress={submit}
          disabled={busy || !ready}
        />
        <Row>
          <Button
            quiet
            label={t(creating ? "welcome.haveCode" : "welcome.create")}
            onPress={() => {
              setCreating(!creating);
              setError("");
            }}
          />
        </Row>
      </Card>
    </Screen>
  );
}
