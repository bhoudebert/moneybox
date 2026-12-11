import qrcode from "qrcode-generator";
import { StyleSheet, View } from "react-native";
import { color } from "./theme.ts";

/** Drawn with plain views: an invitation is a small code, no vector library needed. */
export function QrCode({ value, label }: { value: string; label: string }) {
  const qr = qrcode(0, "M");
  qr.addData(value);
  qr.make();
  const cells = Array.from({ length: qr.getModuleCount() }, (_, i) => i);
  const size = Math.floor(220 / cells.length);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={styles.card}>
      {cells.map((row) => (
        <View key={row} style={styles.row}>
          {cells.map((column) => (
            <View
              key={column}
              style={{
                width: size,
                height: size,
                backgroundColor: qr.isDark(row, column) ? color.plum : color.white,
              }}
            />
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  // The white margin is part of the code: scanners need it.
  card: { alignSelf: "center", padding: 20, borderRadius: 20, backgroundColor: color.white },
  row: { flexDirection: "row" },
});
