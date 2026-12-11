import { Stack } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useMemo, useState } from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import type { Session } from "../core/api.ts";
import { languageOfLocale, setLanguage, t } from "../core/i18n.ts";
import { SessionProvider, makeApi } from "../ui/session.tsx";
import { Welcome } from "../ui/Welcome.tsx";

const KEY = "session";
setLanguage(languageOfLocale(new Intl.DateTimeFormat().resolvedOptions().locale));

export default function Layout() {
  // undefined while reading the keystore, null when not enrolled.
  const [session, setSession] = useState<Session | null>();

  useEffect(() => {
    SecureStore.getItemAsync(KEY)
      .then((stored) => setSession(stored ? (JSON.parse(stored) as Session) : null))
      .catch(() => setSession(null));
  }, []);

  const signOut = useCallback(() => {
    setSession(null);
    void SecureStore.deleteItemAsync(KEY);
  }, []);
  const value = useMemo(
    () => session && { session, api: makeApi(session, signOut), signOut },
    [session, signOut],
  );

  if (session === undefined) return null;
  if (!value) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: "#f3f5f4" }}>
        <StatusBar style="dark" />
        <Welcome
          onSession={(next) => {
            void SecureStore.setItemAsync(KEY, JSON.stringify(next)).then(() => setSession(next));
          }}
        />
      </SafeAreaView>
    );
  }
  return (
    <SessionProvider value={value}>
      <StatusBar style="dark" />
      <Stack screenOptions={{ contentStyle: { backgroundColor: "#f3f5f4" } }}>
        <Stack.Screen name="index" options={{ title: "Moneybox" }} />
        <Stack.Screen name="family" options={{ title: t("home.family") }} />
        <Stack.Screen name="wallet/[id]" options={{ title: t("wallet.title") }} />
      </Stack>
    </SessionProvider>
  );
}
