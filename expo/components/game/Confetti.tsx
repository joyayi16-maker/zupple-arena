import { useEffect, useRef } from "react";
import { Animated, useWindowDimensions, View } from "react-native";

const COLORS = ["#ffd12e", "#ff68b5", "#4dc8ff", "#3be5bd", "#ff7a19"];

/** Efek kemenangan: hujan konfeti satu kali. */
export function Confetti() {
  const { width, height } = useWindowDimensions();
  const fall = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const animation = Animated.timing(fall, { toValue: 1, duration: 2400, useNativeDriver: false });
    animation.start();
    return () => animation.stop();
  }, [fall]);
  return (
    <View pointerEvents="none" style={{ position: "absolute", top: 0, bottom: 0, left: 0, right: 0, overflow: "hidden" }}>
      {Array.from({ length: 36 }, (_, i) => (
        <Animated.View key={i} style={{ position: "absolute", left: ((i * 97) % 100) / 100 * width, width: 8, height: 14, borderRadius: 2, backgroundColor: COLORS[i % COLORS.length], transform: [{ translateY: fall.interpolate({ inputRange: [0, 1], outputRange: [-20 - (i % 7) * 40, height + (i % 5) * 30] }) }, { rotate: `${i * 47}deg` }] }} />
      ))}
    </View>
  );
}
