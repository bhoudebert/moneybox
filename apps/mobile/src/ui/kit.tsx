import type { ReactNode } from "react";
import {
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from "react-native";
import { t } from "../core/i18n.ts";

export function Screen(props: { children: ReactNode; loading?: boolean; onRefresh?: () => void }) {
  return (
    <ScrollView
      contentContainerStyle={styles.screen}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        props.onRefresh && (
          <RefreshControl refreshing={!!props.loading} onRefresh={props.onRefresh} />
        )
      }
    >
      {props.children}
    </ScrollView>
  );
}

export function Card({ children }: { children: ReactNode }) {
  return <View style={styles.card}>{children}</View>;
}

export function Title({ children }: { children: ReactNode }) {
  return (
    <Text accessibilityRole="header" style={styles.title}>
      {children}
    </Text>
  );
}

export function Big({ children }: { children: ReactNode }) {
  return <Text style={styles.big}>{children}</Text>;
}

export function Line({ children, muted }: { children: ReactNode; muted?: boolean }) {
  return <Text style={[styles.line, muted && styles.muted]}>{children}</Text>;
}

export function ErrorText({ children }: { children: string }) {
  return children ? (
    <Text accessibilityRole="alert" style={styles.error}>
      {children}
    </Text>
  ) : null;
}

export function Field({ label, ...input }: TextInputProps & { label: string }) {
  return (
    <View style={styles.field}>
      <Text style={styles.muted}>{label}</Text>
      <TextInput accessibilityLabel={label} style={styles.input} autoCorrect={false} {...input} />
    </View>
  );
}

export function Button(props: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  quiet?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!props.disabled }}
      disabled={props.disabled}
      onPress={props.onPress}
      style={[styles.button, props.quiet && styles.quiet, props.disabled && styles.disabled]}
    >
      <Text style={[styles.buttonText, props.quiet && styles.quietText]}>{props.label}</Text>
    </Pressable>
  );
}

export function Row({ children }: { children: ReactNode }) {
  return <View style={styles.row}>{children}</View>;
}

export function confirm(title: string, then: () => void) {
  Alert.alert(title, undefined, [
    { text: t("common.back"), style: "cancel" },
    { text: t("common.confirm"), onPress: then },
  ]);
}

const green = "#1f5c45";
const styles = StyleSheet.create({
  screen: { padding: 16, gap: 12, flexGrow: 1 },
  card: { backgroundColor: "#fff", borderRadius: 12, padding: 16, gap: 8 },
  title: { fontSize: 18, fontWeight: "700" },
  big: { fontSize: 36, fontWeight: "800", color: green },
  line: { fontSize: 16 },
  muted: { fontSize: 14, color: "#5f6b66" },
  error: { color: "#a4262c", fontSize: 15 },
  field: { gap: 4 },
  input: {
    borderWidth: 1,
    borderColor: "#c9d1cd",
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    backgroundColor: "#fff",
  },
  button: {
    backgroundColor: green,
    borderRadius: 8,
    minHeight: 48,
    paddingHorizontal: 16,
    justifyContent: "center",
    alignItems: "center",
  },
  quiet: { backgroundColor: "#e6ede9" },
  disabled: { opacity: 0.5 },
  buttonText: { color: "#fff", fontSize: 16, fontWeight: "600" },
  quietText: { color: green },
  row: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
});
