import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";

import { CandyButton, GAME_COLORS, GameIcon, GamePanel, ScreenHeading } from "@/components/game/GameUI";
import { useGame } from "@/lib/game/GameProvider";
import { missionState, MISSIONS } from "@/lib/game/progress";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function MissionsScreen() {
  const insets = useSafeAreaInsets();
  const { save, claimMission, playSound } = useGame();
  const readyCount = MISSIONS.filter((mission) => missionState(save, mission) === "ready").length;

  return (
    <View style={styles.screen}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: "#162558" }]} />
      <View style={{ flex: 1, paddingTop: insets.top + 6 }}>
        <ScreenHeading title="MISI" right={<View style={styles.counter}><GameIcon name="star.fill" size={17} color={GAME_COLORS.yellow} /><Text style={styles.counterText}>{save.coins}</Text></View>} />
        <FlatList
          data={MISSIONS}
          keyExtractor={(item) => item.id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 17, paddingTop: 12, paddingBottom: (Platform.OS === "web" ? 110 : 36) + insets.bottom, gap: 9 }}
          ListHeaderComponent={(
            <GamePanel style={styles.missionBanner}>
              <View style={styles.bannerStar}><GameIcon name="sparkles" size={28} color={GAME_COLORS.yellow} /></View>
              <View style={{ flex: 1 }}>
                <Text style={styles.bannerTitle}>{readyCount ? `${readyCount} hadiah menunggu` : "Satu langkah lagi"}</Text>
                <Text style={styles.bannerDetail}>{readyCount ? "Ambil koin dari misi yang selesai." : "Main untuk mengisi progres misimu."}</Text>
              </View>
            </GamePanel>
          )}
          renderItem={({ item }) => {
            const value = Math.max(0, item.value(save));
            const state = missionState(save, item);
            const progress = Math.min(1, value / item.target);
            return (
              <GamePanel style={styles.missionCard}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.missionTitle}>{item.title}</Text>
                  <Text style={styles.missionProgress}>{Math.min(value, item.target).toLocaleString("id-ID")} / {item.target.toLocaleString("id-ID")}</Text>
                  <View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${Math.round(progress * 100)}%` }]} /></View>
                </View>
                {state === "ready" ? (
                  <Pressable accessibilityRole="button" accessibilityLabel={`Ambil hadiah ${item.reward} koin untuk ${item.title}`} onPress={() => { if (claimMission(item.id)) playSound("win"); }} className="active:opacity-75" style={styles.claimButton}>
                    <GameIcon name="gift.fill" size={18} color="#17204c" />
                    <Text style={styles.claimText}>{item.reward}</Text>
                  </Pressable>
                ) : (
                  <View style={[styles.reward, state === "claimed" ? { opacity: 0.6 } : null]}>
                    <GameIcon name={state === "claimed" ? "checkmark.circle.fill" : "star.fill"} size={17} color={state === "claimed" ? "#a4f3d9" : GAME_COLORS.yellow} />
                    <Text style={styles.rewardText}>{state === "claimed" ? "DIBAYAR" : item.reward}</Text>
                  </View>
                )}
              </GamePanel>
            );
          }}
          ListEmptyComponent={(
            <GamePanel style={{ alignItems: "center", gap: 12 }}>
              <Text style={styles.emptyText}>Misi baru akan muncul di sini.</Text>
              <CandyButton label="MULAI LARI" icon="play.fill" tone="yellow" onPress={() => router.push("/mode")} />
            </GamePanel>
          )}
        />
      </View>
    </View>
  );
}

import { Platform } from "react-native";

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#162558" },
  counter: { minWidth: 50, minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 4 },
  counterText: { color: "#fff", fontWeight: "900", fontSize: 13 },
  missionBanner: { minHeight: 84, flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 4 },
  bannerStar: { width: 50, height: 50, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,210,46,0.2)" },
  bannerTitle: { color: "#fff", fontSize: 17, fontWeight: "900" },
  bannerDetail: { color: "#dceaff", fontSize: 12, marginTop: 4 },
  missionCard: { minHeight: 83, flexDirection: "row", alignItems: "center", gap: 12, padding: 12 },
  missionTitle: { color: "#fff", fontSize: 14, fontWeight: "800" },
  missionProgress: { color: "#d7e5ff", fontSize: 11, fontWeight: "700", marginTop: 3 },
  progressTrack: { height: 7, borderRadius: 4, backgroundColor: "rgba(255,255,255,0.22)", marginTop: 7, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 4, backgroundColor: GAME_COLORS.mint },
  reward: { minWidth: 60, minHeight: 44, alignItems: "center", justifyContent: "center", gap: 2 },
  rewardText: { color: "#ffedab", fontSize: 10, fontWeight: "900" },
  claimButton: { minWidth: 62, minHeight: 48, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, borderRadius: 15, backgroundColor: GAME_COLORS.yellow },
  claimText: { color: "#17204c", fontSize: 13, fontWeight: "900" },
  emptyText: { color: "#fff", fontWeight: "800", textAlign: "center" },
});