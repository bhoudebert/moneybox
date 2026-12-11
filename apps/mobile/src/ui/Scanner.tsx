import { CameraView, useCameraPermissions } from "expo-camera";
import { useEffect, useRef, useState } from "react";
import { Modal, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { t } from "../core/i18n.ts";
import { codeFromQr } from "../core/invite.ts";
import { Body, Button, IconButton } from "./kit.tsx";
import { color } from "./theme.ts";

type Props = { onCode: (code: string) => void; onClose: () => void };

/** Full-screen camera until it reads a Moneybox invitation. Mounted only while scanning. */
export function Scanner({ onCode, onClose }: Props) {
  const [permission, ask] = useCameraPermissions();
  const [wrong, setWrong] = useState(false);
  const done = useRef(false);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (permission && !permission.granted && permission.canAskAgain) void ask();
  }, [permission, ask]);

  function read({ data }: { data: string }) {
    const code = codeFromQr(data);
    if (!code) return setWrong(true);
    // The camera reports the same code many times a second.
    if (done.current) return;
    done.current = true;
    onCode(code);
  }

  const denied = permission && !permission.granted && !permission.canAskAgain;
  return (
    <Modal visible animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.screen}>
        {permission?.granted && (
          <CameraView
            style={StyleSheet.absoluteFill}
            barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
            onBarcodeScanned={read}
          />
        )}
        <View style={[styles.top, { paddingTop: insets.top + 12 }]}>
          <IconButton icon="close" label={t("common.close")} onPress={onClose} onPlum />
        </View>
        {!denied && <View style={styles.frame} />}
        <View style={[styles.bottom, { paddingBottom: insets.bottom + 24 }]}>
          <Body light style={styles.center}>
            {t(denied ? "scan.denied" : wrong ? "scan.wrong" : "scan.hint")}
          </Body>
          {denied && <Button tone="gold" label={t("common.close")} onPress={onClose} />}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.plum, justifyContent: "space-between" },
  top: { alignItems: "flex-start", paddingHorizontal: 20 },
  frame: {
    alignSelf: "center",
    width: 260,
    height: 260,
    borderRadius: 32,
    borderWidth: 4,
    borderColor: color.gold,
  },
  bottom: { gap: 16, padding: 24, backgroundColor: color.plum },
  center: { textAlign: "center" },
});
