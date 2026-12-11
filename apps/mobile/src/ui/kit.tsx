import Ionicons from "@expo/vector-icons/Ionicons";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState, type ComponentProps, type ReactNode } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type TextStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { t } from "../core/i18n.ts";
import { color, font } from "./theme.ts";

export type IconName = ComponentProps<typeof Ionicons>["name"];
export const Icon = Ionicons;

/** A plum header carrying what matters, then the content on paper. */
export function Screen(props: {
  header?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  loading?: boolean;
  onRefresh?: () => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          props.onRefresh && (
            <RefreshControl
              refreshing={!!props.loading}
              onRefresh={props.onRefresh}
              tintColor={color.white}
            />
          )
        }
      >
        <View style={[styles.hero, { paddingTop: insets.top + 12 }]}>{props.header}</View>
        <View style={styles.content}>{props.children}</View>
      </ScrollView>
      {props.footer && (
        <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>{props.footer}</View>
      )}
    </View>
  );
}

export function TopBar({ onBack, right }: { onBack?: () => void; right?: ReactNode }) {
  return (
    <View style={styles.topBar}>
      {onBack ? (
        <IconButton icon="chevron-back" label={t("common.back")} onPress={onBack} onPlum />
      ) : (
        <View />
      )}
      {right}
    </View>
  );
}

type TextProps = { children: ReactNode; light?: boolean; style?: TextStyle };

export const Display = ({ children, light, style }: TextProps) => (
  <Text style={[styles.display, light && styles.light, style]}>{children}</Text>
);

export const Heading = ({ children, light, style }: TextProps) => (
  <Text accessibilityRole="header" style={[styles.heading, light && styles.light, style]}>
    {children}
  </Text>
);

export const Body = ({ children, light, style }: TextProps) => (
  <Text style={[styles.body, light && styles.onPlum, style]}>{children}</Text>
);

export const Strong = ({ children, light, style }: TextProps) => (
  <Text style={[styles.strong, light && styles.light, style]}>{children}</Text>
);

export function ErrorText({ children }: { children: string }) {
  return children ? (
    <View accessible accessibilityRole="alert" style={styles.error}>
      <Icon name="alert-circle" size={20} color={color.coral} />
      <Text style={styles.errorText}>{children}</Text>
    </View>
  ) : null;
}

export function Panel({ children }: { children: ReactNode }) {
  return <View style={styles.panel}>{children}</View>;
}

export function Field({ label, style, ...input }: TextInputProps & { label: string }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        autoCorrect={false}
        placeholderTextColor={color.muted}
        style={[styles.input, style]}
        {...input}
      />
    </View>
  );
}

type Tone = "gold" | "plum" | "soft" | "ghost" | "danger";

export function Button(props: {
  label: string;
  onPress: () => void;
  tone?: Tone;
  icon?: IconName;
  disabled?: boolean;
}) {
  const tone = props.tone ?? "plum";
  const fg = {
    gold: color.plum,
    plum: color.white,
    soft: color.plum,
    ghost: color.white,
    danger: color.white,
  }[tone];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.label}
      accessibilityState={{ disabled: !!props.disabled }}
      disabled={props.disabled}
      onPress={props.onPress}
      style={({ pressed }) => [
        styles.button,
        styles[tone],
        pressed && styles.pressed,
        props.disabled && styles.disabled,
      ]}
    >
      {props.icon && <Icon name={props.icon} size={20} color={fg} />}
      <Text style={[styles.buttonText, { color: fg }]}>{props.label}</Text>
    </Pressable>
  );
}

export function IconButton(props: {
  icon: IconName;
  label: string;
  onPress: () => void;
  onPlum?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.label}
      disabled={props.disabled}
      onPress={props.onPress}
      style={({ pressed }) => [
        styles.iconButton,
        props.onPlum ? styles.iconOnPlum : styles.soft,
        pressed && styles.pressed,
      ]}
    >
      <Icon name={props.icon} size={22} color={props.onPlum ? color.white : color.plum} />
    </Pressable>
  );
}

const AVATARS = ["#FFC53D", "#7ED9BC", "#FF9C8A", "#9CC4FF", "#D5A8F5"];

export function Avatar({ name }: { name: string }) {
  const index = [...name].reduce((sum, c) => sum + c.charCodeAt(0), 0) % AVATARS.length;
  return (
    <View style={[styles.avatar, { backgroundColor: AVATARS[index] }]}>
      <Text style={styles.avatarText}>{[...name][0]?.toUpperCase()}</Text>
    </View>
  );
}

export function ListRow(props: {
  left: ReactNode;
  title: string;
  detail?: string;
  right?: ReactNode;
  onPress?: () => void;
}) {
  const content = (
    <>
      {props.left}
      <View style={styles.rowText}>
        <Strong>{props.title}</Strong>
        {props.detail ? <Body>{props.detail}</Body> : null}
      </View>
      {props.right}
    </>
  );
  return props.onPress ? (
    <Pressable
      accessibilityRole="button"
      onPress={props.onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      {content}
    </Pressable>
  ) : (
    <View style={styles.row}>{content}</View>
  );
}

/** A panel sliding from the bottom for one task. */
export function Sheet(props: {
  title: string;
  open: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal
      visible={props.open}
      transparent
      animationType="slide"
      onRequestClose={props.onClose}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <KeyboardAvoidingView behavior="padding" style={styles.backdrop}>
        <Pressable accessible={false} style={styles.dismiss} onPress={props.onClose} />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 20 }]}>
          <View style={styles.sheetTop}>
            <Heading>{props.title}</Heading>
            <IconButton icon="close" label={t("common.close")} onPress={props.onClose} />
          </View>
          {props.children}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

type Question = {
  title: string;
  detail?: string;
  /** The verb on the button that goes ahead. */
  action: string;
  danger?: boolean;
  then: () => void;
};

let show: (question: Question) => void = () => {};

/** Asks before doing something hard to undo, in the app's own dialog. */
export const confirm = (question: Question) => show(question);

/** Mounted once; `confirm` talks to it. */
export function ConfirmHost() {
  const [question, setQuestion] = useState<Question>();
  useEffect(() => {
    show = setQuestion;
  }, []);
  const close = () => setQuestion(undefined);
  return (
    <Modal
      visible={!!question}
      transparent
      animationType="fade"
      onRequestClose={close}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <View style={styles.center}>
        <View style={styles.dialog} accessibilityViewIsModal>
          <Heading>{question?.title}</Heading>
          {question?.detail ? <Body>{question.detail}</Body> : null}
          <View style={styles.choices}>
            <Button
              tone={question?.danger ? "danger" : "plum"}
              label={question?.action ?? ""}
              onPress={() => {
                close();
                question?.then();
              }}
            />
            <Button tone="soft" label={t("common.back")} onPress={close} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.paper },
  scroll: { flexGrow: 1 },
  hero: {
    backgroundColor: color.plum,
    paddingHorizontal: 24,
    paddingBottom: 28,
    gap: 8,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
  },
  content: { padding: 20, gap: 24 },
  footer: { paddingHorizontal: 20, paddingTop: 12, gap: 10 },
  topBar: { flexDirection: "row", justifyContent: "space-between", minHeight: 48 },
  display: {
    fontFamily: font.display,
    fontSize: 52,
    lineHeight: 60,
    color: color.plum,
    fontVariant: ["tabular-nums"],
  },
  heading: { fontFamily: font.title, fontSize: 24, lineHeight: 30, color: color.ink },
  body: { fontFamily: font.body, fontSize: 15, lineHeight: 21, color: color.muted },
  strong: { fontFamily: font.strong, fontSize: 17, lineHeight: 23, color: color.ink },
  light: { color: color.white },
  onPlum: { color: color.onPlumMuted, fontSize: 17, lineHeight: 24 },
  error: {
    flexDirection: "row",
    gap: 10,
    padding: 14,
    borderRadius: 14,
    backgroundColor: color.coralSoft,
  },
  errorText: { flex: 1, fontFamily: font.strong, fontSize: 15, color: color.ink },
  panel: { backgroundColor: color.white, borderRadius: 20, paddingHorizontal: 16 },
  field: { gap: 6 },
  label: { fontFamily: font.strong, fontSize: 14, color: color.muted },
  input: {
    fontFamily: font.strong,
    fontSize: 18,
    color: color.ink,
    backgroundColor: color.white,
    borderWidth: 2,
    borderColor: color.line,
    borderRadius: 16,
    paddingHorizontal: 16,
    minHeight: 56,
  },
  button: {
    flexDirection: "row",
    gap: 8,
    minHeight: 56,
    paddingHorizontal: 22,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    flexGrow: 1,
  },
  buttonText: { fontFamily: font.title, fontSize: 17 },
  gold: { backgroundColor: color.gold },
  danger: { backgroundColor: color.coral },
  plum: { backgroundColor: color.plum },
  soft: { backgroundColor: "#ECE9F5" },
  ghost: { borderWidth: 2, borderColor: color.plumSoft },
  pressed: { opacity: 0.75 },
  disabled: { opacity: 0.4 },
  iconButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  iconOnPlum: { backgroundColor: color.plumSoft },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontFamily: font.display, fontSize: 20, color: color.plum },
  row: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 14, minHeight: 76 },
  rowText: { flex: 1 },
  backdrop: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(30,21,51,0.55)" },
  dismiss: { flex: 1 },
  center: {
    flex: 1,
    justifyContent: "center",
    padding: 24,
    backgroundColor: "rgba(30,21,51,0.55)",
  },
  dialog: { backgroundColor: color.paper, borderRadius: 28, padding: 24, gap: 12 },
  choices: { gap: 10, marginTop: 8 },
  sheet: {
    backgroundColor: color.paper,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 20,
    gap: 16,
  },
  sheetTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
});
