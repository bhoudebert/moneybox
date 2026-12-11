import { BricolageGrotesque_700Bold } from "@expo-google-fonts/bricolage-grotesque/700Bold";
import { BricolageGrotesque_800ExtraBold } from "@expo-google-fonts/bricolage-grotesque/800ExtraBold";
import { Figtree_400Regular } from "@expo-google-fonts/figtree/400Regular";
import { Figtree_600SemiBold } from "@expo-google-fonts/figtree/600SemiBold";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { Session } from "../core/api.ts";
import { languageOfLocale, setLanguage } from "../core/i18n.ts";
import { ConfirmHost } from "../ui/kit.tsx";
import { SessionProvider, makeApi } from "../ui/session.tsx";
import { color } from "../ui/theme.ts";
import { Welcome } from "../ui/Welcome.tsx";

const KEY = "session";
setLanguage(languageOfLocale(new Intl.DateTimeFormat().resolvedOptions().locale));

export default function Layout() {
  // undefined while reading the keystore, null when not enrolled.
  const [session, setSession] = useState<Session | null>();
  const [fontsLoaded, fontError] = useFonts({
    BricolageGrotesque_700Bold,
    BricolageGrotesque_800ExtraBold,
    Figtree_400Regular,
    Figtree_600SemiBold,
  });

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

  // A missing font falls back to the system one rather than a blank screen.
  if (session === undefined || (!fontsLoaded && !fontError)) return null;
  if (!value) {
    return (
      <Welcome
        onSession={(next) => {
          void SecureStore.setItemAsync(KEY, JSON.stringify(next)).then(() => setSession(next));
        }}
      />
    );
  }
  return (
    <SessionProvider value={value}>
      <Stack
        screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.paper } }}
      />
      <ConfirmHost />
    </SessionProvider>
  );
}
