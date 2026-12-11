import { useEffect, useRef } from "react";
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from "react-native";
import { color, font } from "./theme.ts";

/** The brand mark: a coin that drops into the slot, once. */
export function CoinDrop() {
  const fall = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then((still) => {
      if (still) return fall.setValue(1);
      Animated.timing(fall, {
        toValue: 1,
        duration: 900,
        delay: 200,
        easing: Easing.bounce,
        useNativeDriver: true,
      }).start();
    });
  }, [fall]);

  const translateY = fall.interpolate({ inputRange: [0, 1], outputRange: [-130, 0] });
  return (
    <View style={styles.mark} accessibilityElementsHidden importantForAccessibility="no">
      <View style={styles.window}>
        <Animated.View style={[styles.coin, { transform: [{ translateY }] }]}>
          <View style={styles.ring}>
            <Animated.Text style={styles.euro}>€</Animated.Text>
          </View>
        </Animated.View>
      </View>
      <View style={styles.slot} />
    </View>
  );
}

const styles = StyleSheet.create({
  mark: { alignItems: "center" },
  // Taller than the coin so it can fall; the bottom edge hides what is already in the box.
  window: { height: 230, width: 180, overflow: "hidden", justifyContent: "flex-end" },
  coin: {
    width: 132,
    height: 132,
    borderRadius: 66,
    marginBottom: -34,
    alignSelf: "center",
    backgroundColor: color.gold,
    alignItems: "center",
    justifyContent: "center",
  },
  ring: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 7,
    borderColor: color.goldDeep,
    alignItems: "center",
    justifyContent: "center",
  },
  euro: { fontFamily: font.display, fontSize: 46, color: color.goldDeep, marginTop: -12 },
  slot: { width: 190, height: 24, borderRadius: 12, backgroundColor: color.paper },
});
