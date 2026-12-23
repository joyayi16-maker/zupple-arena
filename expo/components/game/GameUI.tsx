import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import type { AndroidSymbol } from "expo-symbols";
import type { ImageSourcePropType, StyleProp, ViewStyle } from "react-native";
import { Image, ImageBackground, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { symbolProps } from "@/lib/symbols";
import { tick } from "@/lib/haptics";

export const GAME_COLORS = {
  navy: "#09194f",
  ink: "#11183f",
  blue: "#0964f4",
  blueLight: "#4dc8ff",
  purple: "#7b28f7",
  yellow: "#ffd12e",
  orange: "#ff7a19",
  white: "#ffffff",
  softWhite: "#e9f4ff",
  mint: "#3be5bd",
  pink: "#ff68b5",
};

export const GAME_ART = {
  lobby: require("../../assets/art/lobby-bg.jpg"),
  logo: require("../../assets/art/logo.png"),
  hero: require("../../assets/art/lobby-hero.png"),
  candy: require("../../assets/art/arena-candy.jpg"),
  jelly: require("../../assets/art/arena-jelly.jpg"),
  night: require("../../assets/art/arena-night.jpg"),
  characters: {
    dash: require("../../assets/art/char-dash.jpg"),
    mimi: require("../../assets/art/char-mimi.jpg"),
    lala: require("../../assets/art/char-lala.jpg"),
    kiko: require("../../assets/art/char-kiko.jpg"),
  },
} as const;

type IconName = Parameters<typeof symbolProps>[0];

const androidIcons: Partial<Record<IconName, AndroidSymbol>> = {
  "calendar.badge.clock": "event",
  "crown.fill": "workspace_premium",
  "flag.checkered": "sports_score",
  infinity: "all_inclusive",
  "tshirt.fill": "checkroom",
  "heart.slash.fill": "heart_broken",
  "iphone.gen3": "smartphone",
};

export function GameIcon({ name, size = 22, color = GAME_COLORS.white }: { name: IconName; size?: number; color?: string }) {
  return <SymbolView {...symbolProps(name, { android: androidIcons[name] })} size={size} tintColor={color} />;
}

export function GameBackdrop({
  source = GAME_ART.lobby,
  children,
  shade = "deep",
}: {
  source?: ImageSourcePropType;
  children: React.ReactNode;
  shade?: "deep" | "soft" | "lobby";
}) {
  const colors = shade === "lobby"
    ? ["rgba(3,34,132,0.02)", "rgba(8,28,92,0.07)", "rgba(6,14,54,0.25)"] as const
    : shade === "deep"
      ? ["rgba(3,34,132,0.12)", "rgba(6,23,82,0.13)", "rgba(6,14,54,0.72)"] as const
      : ["rgba(3,34,132,0.02)", "rgba(8,28,92,0.20)", "rgba(6,14,54,0.62)"] as const;
  return (
    <ImageBackground source={source} resizeMode="cover" style={{ flex: 1, backgroundColor: GAME_COLORS.navy }}>
      <LinearGradient colors={colors} locations={[0, 0.56, 1]} style={StyleSheet.absoluteFill} />
      {children}
    </ImageBackground>
  );
}

export function GamePanel({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.panel, style]}>{children}</View>;
}

export function CandyButton({
  label,
  onPress,
  icon,
  tone = "blue",
  compact = false,
  disabled = false,
  accessibilityLabel,
}: {
  label: string;
  onPress: () => void;
  icon?: IconName;
  tone?: "yellow" | "blue" | "purple" | "glass" | "green";
  compact?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
}) {
  const colors = {
    yellow: ["#ffe947", "#ffb20e", "#fa7417"] as const,
    blue: ["#34c8ff", "#0571f7", "#0645d1"] as const,
    purple: ["#d251ff", "#8829fa", "#5110bd"] as const,
    green: ["#6df3bc", "#23c889", "#078a78"] as const,
    glass: ["rgba(15,35,102,0.78)", "rgba(12,26,79,0.9)"] as const,
  }[tone];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      disabled={disabled}
      onPress={() => {
        tick();
        onPress();
      }}
      className="active:opacity-80"
      style={{ minHeight: compact ? 46 : 54, minWidth: 44, opacity: disabled ? 0.55 : 1, borderRadius: compact ? 15 : 20, overflow: "hidden", borderWidth: 1.5, borderColor: tone === "yellow" ? "#fff4a8" : "rgba(255,255,255,0.55)", shadowColor: "#06134d", shadowOpacity: 0.34, shadowRadius: 9, shadowOffset: { width: 0, height: 5 }, elevation: 5 }}
    >
      <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={[styles.buttonInner, compact ? styles.buttonCompact : null]}>
        {icon ? <GameIcon name={icon} size={compact ? 19 : 23} color={tone === "yellow" ? GAME_COLORS.ink : GAME_COLORS.white} /> : null}
        <Text style={{ color: tone === "yellow" ? GAME_COLORS.ink : GAME_COLORS.white, fontWeight: "900", fontSize: compact ? 13 : 16, lineHeight: compact ? 16 : 19, textAlign: "center", textShadowColor: tone === "yellow" ? "rgba(255,255,255,0.45)" : "rgba(3,14,55,0.8)", textShadowRadius: 3, textShadowOffset: { width: 0, height: 1 } }}>{label}</Text>
      </LinearGradient>
    </Pressable>
  );
}

export function IconButton({
  name,
  label,
  onPress,
  size = 22,
}: {
  name: IconName;
  label: string;
  onPress: () => void;
  size?: number;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => { tick(); onPress(); }} className="active:opacity-75" style={styles.iconButton}>
      <GameIcon name={name} size={size} />
    </Pressable>
  );
}

export function ScreenHeading({ title, back = true, right }: { title: string; back?: boolean; right?: React.ReactNode }) {
  return (
    <View style={styles.heading}>
      {back ? <IconButton name="arrow.left" label="Kembali" onPress={() => (router.canGoBack() ? router.back() : router.navigate("/lobby"))} /> : <View style={{ width: 44 }} />}
      <Text accessibilityRole="header" style={styles.headingText}>{title}</Text>
      {right ?? <View style={{ width: 44 }} />}
    </View>
  );
}

export function GamePage({
  title,
  source = GAME_ART.lobby,
  back = true,
  right,
  children,
}: {
  title: string;
  source?: ImageSourcePropType;
  back?: boolean;
  right?: React.ReactNode;
  children: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <GameBackdrop source={source}>
      <View style={{ flex: 1, paddingTop: insets.top + 6 }}>
        <ScreenHeading title={title} back={back} right={right} />
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 17, paddingTop: 10, paddingBottom: (Platform.OS === "web" ? 94 : 28) + insets.bottom, gap: 14 }}
        >
          {children}
        </ScrollView>
      </View>
    </GameBackdrop>
  );
}

export function SectionTitle({ children }: { children: string }) {
  return <Text style={styles.sectionTitle}>{children}</Text>;
}

export function CharacterPortrait({ id, size = 60, selected = false }: { id: keyof typeof GAME_ART.characters; size?: number; selected?: boolean }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, padding: 2, backgroundColor: selected ? GAME_COLORS.yellow : "rgba(255,255,255,0.65)", borderWidth: selected ? 2 : 1, borderColor: "rgba(255,255,255,0.82)", overflow: "hidden" }}>
      <Image source={GAME_ART.characters[id]} style={{ width: "100%", height: "100%", borderRadius: size / 2 }} resizeMode="cover" />
    </View>
  );
}

export function CurrencyPill({ icon, value, onPress }: { icon: "star.fill"; value: number; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${value} bintang. Buka koleksi`} onPress={onPress} className="active:opacity-80" style={styles.currencyPill}>
      <GameIcon name={icon} color={icon === "star.fill" ? GAME_COLORS.yellow : GAME_COLORS.blueLight} size={21} />
      <Text style={styles.currencyNumber}>{value.toLocaleString("id-ID")}</Text>
      <Text style={styles.currencyPlus}>+</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  panel: { backgroundColor: "rgba(8,20,69,0.74)", borderColor: "rgba(112,178,255,0.62)", borderWidth: 1.5, borderRadius: 20, padding: 14, shadowColor: "#06134d", shadowOpacity: 0.3, shadowRadius: 10, shadowOffset: { width: 0, height: 5 }, elevation: 4 },
  buttonInner: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, paddingHorizontal: 10, paddingVertical: 8 },
  buttonCompact: { paddingHorizontal: 8, paddingVertical: 5, gap: 5 },
  iconButton: { width: 46, height: 46, borderRadius: 16, backgroundColor: "rgba(7,22,78,0.76)", borderWidth: 1.5, borderColor: "rgba(137,196,255,0.66)", alignItems: "center", justifyContent: "center", shadowColor: "#071448", shadowOpacity: 0.32, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 4 },
  heading: { minHeight: 54, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, paddingHorizontal: 18 },
  headingText: { flex: 1, color: GAME_COLORS.white, textAlign: "center", fontSize: 22, fontWeight: "900", letterSpacing: 0.2, textShadowColor: "rgba(4,12,52,0.75)", textShadowRadius: 7, textShadowOffset: { width: 0, height: 2 } },
  sectionTitle: { color: "#fff3b3", fontSize: 13, fontWeight: "900", letterSpacing: 1.1, textTransform: "uppercase", marginBottom: 10 },
  currencyPill: { minHeight: 44, minWidth: 68, borderRadius: 22, paddingHorizontal: 8, backgroundColor: "rgba(9,24,81,0.82)", borderWidth: 1.5, borderColor: "rgba(134,191,255,0.7)", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4 },
  currencyNumber: { color: GAME_COLORS.white, fontSize: 14, fontWeight: "900", minWidth: 16, textAlign: "center" },
  currencyPlus: { color: GAME_COLORS.yellow, fontSize: 17, fontWeight: "900", marginLeft: 1 },
});