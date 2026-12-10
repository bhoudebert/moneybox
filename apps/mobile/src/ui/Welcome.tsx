import { useState } from "react";
import { message, request, serverUrl, type Member, type Session } from "../core/api.ts";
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
    if (!url) return setError("Adresse du serveur invalide.");
    setBusy(true);
    setError("");
    try {
      const device_name = "Téléphone";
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
        <Title>{creating ? "Créer une famille" : "Rejoindre avec un code"}</Title>
        <Field
          label="Adresse du serveur"
          value={address}
          onChangeText={setAddress}
          autoCapitalize="none"
          keyboardType="url"
        />
        {creating ? (
          <>
            <Field
              label="Jeton d'installation"
              value={setupToken}
              onChangeText={setSetupToken}
              autoCapitalize="none"
              secureTextEntry
            />
            <Field label="Nom de la famille" value={familyName} onChangeText={setFamilyName} />
            <Field label="Ton prénom" value={parentName} onChangeText={setParentName} />
          </>
        ) : (
          <Field label="Code" value={code} onChangeText={setCode} autoCapitalize="characters" />
        )}
        <ErrorText>{error}</ErrorText>
        <Button
          label={creating ? "Créer" : "Rejoindre"}
          onPress={submit}
          disabled={busy || !ready}
        />
        <Row>
          <Button
            quiet
            label={creating ? "J'ai un code" : "Créer une famille"}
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
