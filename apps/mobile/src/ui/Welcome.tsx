import { useEffect, useState } from "react";
import { BackHandler, KeyboardAvoidingView, ScrollView, StyleSheet, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { message, request, type Session } from "../core/api.ts";
import { t } from "../core/i18n.ts";
import { CoinDrop } from "./CoinDrop.tsx";
import { API_URL } from "./config.ts";
import { Body, Button, Display, ErrorText, Field, Heading, Screen, TopBar } from "./kit.tsx";
import { Scanner } from "./Scanner.tsx";
import { color } from "./theme.ts";

type Step = "start" | "create" | "join";

export function Welcome({ onSession }: { onSession: (session: Session) => void }) {
  const [step, setStep] = useState<Step>("start");
  const [code, setCode] = useState("");
  const [familyName, setFamilyName] = useState("");
  const [parentName, setParentName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [scanning, setScanning] = useState(false);
  const insets = useSafeAreaInsets();

  const go = (next: Step) => {
    setStep(next);
    setError("");
  };

  // The hardware back button returns to the first step instead of leaving the app.
  useEffect(() => {
    if (step === "start") return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      setStep("start");
      setError("");
      return true;
    });
    return () => subscription.remove();
  }, [step]);

  async function submit(scanned?: string) {
    setBusy(true);
    setError("");
    try {
      const device_name = t("common.device");
      const session =
        step === "create"
          ? await request<Session>(API_URL, "POST", "/v1/families", {
              body: { family_name: familyName, parent_name: parentName, device_name },
            })
          : await request<Session>(API_URL, "POST", "/v1/invitations/redeem", {
              body: { code: scanned ?? code, device_name },
            });
      onSession(session);
    } catch (e) {
      setError(message(e));
      setBusy(false);
    }
  }

  if (step === "start") {
    return (
      <View style={[styles.start, { paddingTop: insets.top, paddingBottom: insets.bottom + 20 }]}>
        <StatusBar style="light" />
        <ScrollView contentContainerStyle={styles.brand}>
          <CoinDrop />
          <Display light>Moneybox</Display>
          <Body light style={styles.center}>
            {t("welcome.tagline")}
          </Body>
        </ScrollView>
        <View style={styles.actions}>
          <Button tone="gold" label={t("welcome.create")} onPress={() => go("create")} />
          <Button tone="ghost" label={t("welcome.join")} onPress={() => go("join")} />
        </View>
      </View>
    );
  }

  const creating = step === "create";
  const ready = creating ? familyName.trim() && parentName.trim() : code.trim();
  return (
    <KeyboardAvoidingView behavior="padding" style={styles.flex}>
      <Screen
        header={
          <>
            <TopBar onBack={() => go("start")} />
            <Heading light>{t(creating ? "welcome.create" : "welcome.join")}</Heading>
            <Body light>{t(creating ? "welcome.createHelp" : "welcome.joinHelp")}</Body>
          </>
        }
        footer={
          <Button
            label={t(creating ? "welcome.createButton" : "welcome.joinButton")}
            onPress={() => void submit()}
            disabled={busy || !ready}
          />
        }
      >
        <ErrorText>{error}</ErrorText>
        {creating ? (
          <>
            <Field
              label={t("welcome.familyName")}
              value={familyName}
              onChangeText={setFamilyName}
              maxLength={50}
              autoFocus
            />
            <Field
              label={t("welcome.firstName")}
              value={parentName}
              onChangeText={setParentName}
              maxLength={50}
            />
          </>
        ) : (
          <>
            <Button
              tone="gold"
              icon="qr-code-outline"
              label={t("welcome.scan")}
              disabled={busy}
              onPress={() => setScanning(true)}
            />
            <Field
              label={t("welcome.code")}
              value={code}
              onChangeText={setCode}
              autoCapitalize="characters"
              maxLength={11}
              style={styles.code}
            />
          </>
        )}
      </Screen>
      {scanning && (
        <Scanner
          onClose={() => setScanning(false)}
          onCode={(scanned) => {
            setScanning(false);
            setCode(scanned);
            void submit(scanned);
          }}
        />
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  start: { flex: 1, backgroundColor: color.plum, paddingHorizontal: 24 },
  brand: { flexGrow: 1, alignItems: "center", justifyContent: "center", gap: 12 },
  center: { textAlign: "center", maxWidth: 280 },
  actions: { gap: 12 },
  code: { fontSize: 28, letterSpacing: 4, textAlign: "center", minHeight: 72 },
});
