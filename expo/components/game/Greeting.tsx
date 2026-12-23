import { useEffect, useRef, useState, type ReactNode } from "react";
import { Animated, StyleSheet, View } from "react-native";

import { isGreeting, MODELS } from "@/lib/game/models";

/** Sapaan di lobi tanpa teks. Karakter tanpa model 3D (gambar diam) ikut bergoyang saat menyapa. */
export function Greeting({ id, children }: { id: string; children: ReactNode }) {
  const [hello, setHello] = useState(isGreeting);
  const sway = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const timer = setInterval(() => setHello(isGreeting()), 200);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!hello || MODELS[id]) return;
    const to = (value: number) => Animated.timing(sway, { toValue: value, duration: 220, useNativeDriver: true });
    const wave = Animated.sequence([to(1), to(-1), to(1), to(-1), to(0)]);
    wave.start();
    return () => {
      wave.stop();
      sway.setValue(0);
    };
  }, [hello, id, sway]);

  const rotate = sway.interpolate({ inputRange: [-1, 1], outputRange: ["-6deg", "6deg"] });
  return (
    <View style={styles.fill}>
      <Animated.View style={[styles.fill, { transform: [{ rotate }] }]}>{children}</Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { width: "100%", height: "100%" },
});
