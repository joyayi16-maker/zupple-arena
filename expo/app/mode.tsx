import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useState } from "react";

import { CandyButton, GAME_COLORS, GameIcon, GamePanel, ScreenHeading } from "@/components/game/GameUI";
import { useGame } from "@/lib/game/GameProvider";
import { LEVEL_COUNT, MODES, type ModeId } from "@/lib/game/config";

const modeIcons: Record<ModeId, "infinity" | "heart.fill" | "flag.checkered" | "calendar"> = {
  endless: "infinity",
  level: "flag.checkered",
  daily: "calendar",
};

export default function ModeScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ mode?: string }>();
  const { save, update, ready, playSound } = useGame();
  const [selectedMode, setSelectedMode] = useState<ModeId>(() => MODES.some((mode) => mode.id === params.mode) ? params.mode as ModeId : save.mode);
  const [pickedLevel, setPickedLevel] = useState(Math.max(1, Math.min(save.levelReached, LEVEL_COUNT)));
  const selectedLevel = Math.min(pickedLevel, Math.max(1, Math.min(save.levelReached, LEVEL_COUNT)));

  const start = () => {
    if (!ready) return;
    playSound("tap");
    update((current) => ({ ...current, mode: selectedMode }));
    router.push({ pathname: "/game", params: { mode: selectedMode, level: selectedLevel } });
  };

  return (
    <View style={styles.screen}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: "#12265f" }]} />
      <View style={{ flex: 1, paddingTop: insets.top + 8 }}>
        <ScreenHeading title="PILIH MODE" />
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 18, paddingBottom: insets.bottom + 120, gap: 12 }}>
          {MODES.map((mode) => {
            const active = selectedMode === mode.id;
            return (
              <Pressable
                key={mode.id}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
                onPress={() => { playSound("tap"); setSelectedMode(mode.id); update((current) => ({ ...current, mode: mode.id })); }}
                className="active:opacity-80"
                style={[styles.modeCard, active ? styles.modeSelected : null]}
              >
                <View style={[styles.modeIcon, { backgroundColor: active ? "#ffd12e" : "rgba(255,255,255,0.12)" }]}>
                  <GameIcon name={modeIcons[mode.id]} size={27} color={active ? "#171a3c" : "#ffffff"} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.modeTitle}>{mode.name}</Text>
                  <Text style={styles.modeBlurb}>{mode.blurb}</Text>
                </View>
                <GameIcon name={active ? "checkmark.circle.fill" : "circle"} size={22} color={active ? GAME_COLORS.yellow : "rgba(255,255,255,0.68)"} />
              </Pressable>
            );
          })}

          {selectedMode === "level" ? (
            <GamePanel>
              <Text style={styles.levelHeading}>PILIH LEVEL</Text>
              <Text style={styles.levelHint}>Selesaikan lintasan untuk membuka level berikutnya.</Text>
              <View style={styles.levelGrid}>
                {Array.from({ length: LEVEL_COUNT }, (_, index) => {
                  const level = index + 1;
                  const unlocked = level <= save.levelReached;
                  const chosen = level === selectedLevel;
                  return (
                    <Pressable
                      key={level}
                      accessibilityRole="button"
                      accessibilityLabel={unlocked ? `Level ${level}` : `Level ${level} terkunci`}
                      disabled={!unlocked}
                      onPress={() => { playSound("tap"); setPickedLevel(level); }}
                      className="active:opacity-75"
                      style={[styles.levelTile, chosen ? styles.levelChosen : null, !unlocked ? styles.levelLocked : null]}
                    >
                      <Text style={[styles.levelNumber, !unlocked ? { color: "rgba(255,255,255,0.44)" } : null]}>{unlocked ? level : "•"}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </GamePanel>
          ) : null}

          {selectedMode === "daily" ? (
            <GamePanel style={styles.dailyNote}>
              <GameIcon name="sparkles" color={GAME_COLORS.yellow} size={23} />
              <Text style={styles.dailyCopy}>Lintasan harian sama untuk semua pemain. Hadiah koin diberikan sekali setelah garis finis.</Text>
            </GamePanel>
          ) : null}
        </ScrollView>
      </View>
      <View style={[styles.startBar, { paddingBottom: insets.bottom + 12 }]}>
        <CandyButton label={ready ? `MULAI ${selectedMode === "level" ? `LEVEL ${selectedLevel}` : MODES.find((mode) => mode.id === selectedMode)?.name.toUpperCase()}` : "MENYIAPKAN…"} icon="play.fill" tone="yellow" onPress={start} disabled={!ready} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#12265f" },
  modeCard: { minHeight: 82, flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: 20, borderWidth: 1.5, borderColor: "rgba(121,174,255,0.58)", backgroundColor: "rgba(7,22,78,0.74)" },
  modeSelected: { borderWidth: 2.5, borderColor: GAME_COLORS.yellow, backgroundColor: "rgba(14,46,124,0.9)" },
  modeIcon: { width: 48, height: 48, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  modeTitle: { color: "#fff", fontSize: 16, fontWeight: "900" },
  modeBlurb: { color: "#d8e6ff", fontSize: 12, lineHeight: 17, marginTop: 3 },
  levelHeading: { color: "#fff0aa", fontSize: 14, fontWeight: "900", letterSpacing: 0.8 },
  levelHint: { color: "#e4edff", fontSize: 12, lineHeight: 17, marginTop: 4, marginBottom: 10 },
  levelGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  levelTile: { minWidth: 48, minHeight: 48, width: "17%", borderRadius: 14, backgroundColor: "rgba(255,255,255,0.12)", alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "rgba(255,255,255,0.28)" },
  levelChosen: { backgroundColor: GAME_COLORS.yellow, borderColor: "#fff2a1", borderWidth: 2 },
  levelLocked: { backgroundColor: "rgba(2,10,45,0.6)" },
  levelNumber: { color: GAME_COLORS.ink, fontSize: 16, fontWeight: "900" },
  dailyNote: { flexDirection: "row", alignItems: "center", gap: 10, padding: 12 },
  dailyCopy: { flex: 1, color: "#fff", fontSize: 12, lineHeight: 18, fontWeight: "700" },
  startBar: { position: "absolute", left: 18, right: 18, bottom: 0, paddingTop: 10, backgroundColor: "rgba(7,19,61,0.90)" },
});