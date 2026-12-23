import { useState } from "react";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { StatusBar } from "expo-status-bar";

import { CharacterPortrait, GAME_ART, GAME_COLORS, GameBackdrop, GameIcon } from "@/components/game/GameUI";
import { Character3D } from "@/components/game/Character3D";
import { Greeting } from "@/components/game/Greeting";
import { useGame } from "@/lib/game/GameProvider";
import { dateKey } from "@/lib/game/sim";
import { playerLevel } from "@/lib/game/progress";
import { framing, roadY } from "@/lib/game/stage";

const FULL_BODY = {
  dash: require("../../assets/art/full-dash.png"),
  mimi: require("../../assets/art/full-mimi.png"),
  lala: require("../../assets/art/full-lala.png"),
  kiko: require("../../assets/art/full-kiko.png"),
};

type CustomCategory = "character" | "skin" | "arena";

function start(mode?: string) {
  if (mode === "resume") {
    router.push({ pathname: "/game", params: { resume: "1" } });
    return;
  }
  router.push({ pathname: "/game", params: mode ? { mode } : {} });
}

export default function LobbyScreen() {
  const insets = useSafeAreaInsets();
  const [area, setArea] = useState({ w: 390, h: 700 });
  const [screen, setScreen] = useState({ w: 390, h: 844 });
  const [stage, setStage] = useState({ y: 70, w: 370, h: 600 });
  const { save, ready, resumeRun, playSound } = useGame();
  const level = playerLevel(save);
  const progress = save.stats.distance % 1000;
  const isDailyComplete = save.daily.done && save.daily.date === dateKey(new Date());
  const bottomClearance = Math.max(insets.bottom, 12);

  const go = (path: "/customize" | "/settings" | "/missions" | "/stats") => {
    playSound("tap");
    router.navigate(path);
  };

  const openCollection = (category: CustomCategory) => {
    playSound("tap");
    router.navigate({ pathname: "/customize", params: { category } });
  };

  // Satu skala untuk lebar dan tinggi, agar muat di HP kecil maupun tablet.
  const k = Math.max(0.72, Math.min(1.3, area.w / 390, area.h / 700));
  const tile = Math.round(72 * k);
  // Taruh telapak karakter di jalan pada gambar latar, tetapi tetap di atas tombol PLAY.
  const heroW = Math.max(1, stage.w - tile * 1.2);
  const stageTop = insets.top + 8 + stage.y;
  const footY = Math.min(roadY(screen.w, screen.h) - stageTop, stage.h - 8);
  const hero = framing(heroW, stage.h);
  const shadowW = hero.height * 0.42;
  const openDaily = () => { playSound("tap"); router.push({ pathname: "/mode", params: { mode: "daily" } }); };

  return (
    <GameBackdrop shade="lobby" source={require("../../assets/art/lobby-road.jpg")}>
      <StatusBar style="light" />
      <View style={[styles.screen, { paddingTop: insets.top + 8, paddingBottom: bottomClearance }]} onLayout={(e) => { const { width: w, height: h } = e.nativeEvent.layout; setScreen({ w, h }); }}>
        <View style={styles.content} onLayout={(e) => { const { width: w, height: h } = e.nativeEvent.layout; setArea({ w, h }); }}>
          <View style={styles.topRow}>
            <Pressable accessibilityRole="button" accessibilityLabel={`Profil ${save.playerName || "Player_001"}`} onPress={() => go("/stats")} style={[styles.glass, styles.profile, { width: 132 * k }]}>
              <CharacterPortrait id={save.character as keyof typeof GAME_ART.characters} size={42 * k} selected />
              <View style={styles.flex}>
                <Text numberOfLines={1} style={[styles.bold, { fontSize: 12 * k }]}>{save.playerName || "Player_001"}</Text>
                <Text style={[styles.bold, styles.gold, { fontSize: 11 * k }]}>♛ Lv.{level}</Text>
                <View style={styles.xpTrack}>
                  <View style={[styles.xpFill, { width: `${progress / 10}%` }]} />
                  <Text style={styles.xpText}>{Math.floor(progress / 10)} / 100</Text>
                </View>
              </View>
            </Pressable>
            <View style={styles.wallet}>
              <Currency icon="dollarsign.circle.fill" color={GAME_COLORS.yellow} label="koin" value={save.coins} onPress={() => openCollection("character")} />
            </View>
            <Tile size={52 * k} icon="gearshape.fill" color="#fff" label="Atur" onPress={() => go("/settings")} />
          </View>

          <View style={styles.stage} onLayout={(e) => { const { y, width: w, height: h } = e.nativeEvent.layout; setStage({ y, w, h }); }}>
            <View pointerEvents="none" style={[styles.shadow, { width: shadowW, height: shadowW * 0.24, borderRadius: shadowW, left: (stage.w - shadowW) / 2, top: footY - shadowW * 0.12 }]}>
              <View style={[styles.shadowCore, { borderRadius: shadowW }]} />
            </View>
            <View pointerEvents="none" style={[styles.heroBox, { left: tile * 0.6, width: heroW, height: stage.h, top: footY - hero.foot }]}>
              <Greeting id={save.character}>
                <Character3D greet grounded color={save.color} id={save.character} fallback={FULL_BODY[save.character as keyof typeof FULL_BODY] ?? FULL_BODY.dash} style={styles.hero} />
              </Greeting>
            </View>
            <View style={[styles.rail, { left: 0 }]}>
              <Tile size={tile} image={GAME_ART.characters.mimi} badge label="Karakter" onPress={() => openCollection("character")} />
              <Tile size={tile} icon="chart.bar.fill" color="#6fe08a" label="Misi" onPress={() => go("/missions")} />
              <Tile size={tile} icon="map.fill" color="#6fe08a" label="Arena" onPress={() => openCollection("arena")} />
            </View>
            <View style={[styles.rail, { right: 0 }]}>
              <Tile size={tile * 1.12} icon="calendar.badge.clock" color="#fff" label={isDailyComplete ? "Harian ✓" : "Tantangan\nHarian"} onPress={openDaily} />
              <Tile size={tile * 1.12} icon="trophy.fill" color={GAME_COLORS.yellow} label="Peringkat" onPress={() => { playSound("tap"); router.push("/leaderboard"); }} />
            </View>
          </View>

          <View style={styles.actions}>
            <Pressable accessibilityRole="button" accessibilityLabel={resumeRun ? "Lanjutkan permainan" : "Play, Endless Run"} disabled={!ready} onPress={() => { playSound("tap"); start(resumeRun ? "resume" : "endless"); }} className="active:opacity-80" style={[styles.button, styles.play, { height: 74 * k, opacity: ready ? 1 : 0.6 }]}>
              <GameIcon name="play.fill" size={34 * k} />
              <View style={styles.center}>
                <Text style={[styles.playText, { fontSize: 29 * k, lineHeight: 33 * k }]}>{resumeRun ? "LANJUT" : "PLAY"}</Text>
                <Text style={[styles.playSub, { fontSize: 10 * k }]}>{ready ? "Mulai Petualangan!" : "Memuat..."}</Text>
              </View>
            </Pressable>
          </View>
        </View>
      </View>
    </GameBackdrop>
  );
}

function Currency({ icon, color, label, value, onPress }: { icon: Parameters<typeof GameIcon>[0]["name"]; color: string; label: string; value: number; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${value} ${label}`} hitSlop={8} onPress={onPress} style={[styles.glass, styles.currency]}>
      <GameIcon name={icon} color={color} size={17} />
      <Text numberOfLines={1} style={[styles.bold, styles.amount]}>{value.toLocaleString("id-ID")}</Text>
      <View style={styles.plus}><Text style={styles.plusText}>+</Text></View>
    </Pressable>
  );
}

function Tile({ size, icon, image, color, label, badge, onPress }: { size: number; icon?: Parameters<typeof GameIcon>[0]["name"]; image?: number; color?: string; label: string; badge?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label.replace("\n", " ")} onPress={onPress} className="active:opacity-80" style={[styles.glass, styles.tile, { width: size, minHeight: size }]}>
      {image ? <Image source={image} style={{ width: size * 0.62, height: size * 0.62, borderRadius: size * 0.2 }} /> : icon ? <GameIcon name={icon} color={color} size={size * 0.46} /> : null}
      <Text numberOfLines={2} adjustsFontSizeToFit style={[styles.bold, styles.tileLabel, { fontSize: Math.max(9, size * 0.15) }]}>{label}</Text>
      {badge ? <View style={styles.badge}><Text style={[styles.bold, styles.badgeText]}>!</Text></View> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 10, paddingBottom: 12 },
  content: { flex: 1, width: "100%", maxWidth: 600, alignSelf: "center" },
  flex: { flex: 1, minWidth: 0 },
  center: { alignItems: "center" },
  bold: { color: "#fff", fontWeight: "900" },
  gold: { color: GAME_COLORS.yellow },
  glass: { backgroundColor: "rgba(12,27,86,0.9)", borderWidth: 1.5, borderColor: "rgba(120,170,255,0.7)", borderRadius: 16 },
  topRow: { flexDirection: "row", alignItems: "flex-start", gap: 6 },
  profile: { flexDirection: "row", alignItems: "center", gap: 5, padding: 4, borderRadius: 24 },
  xpTrack: { height: 11, borderRadius: 6, backgroundColor: "#050c33", overflow: "hidden", justifyContent: "center" },
  xpFill: { position: "absolute", left: 0, top: 0, bottom: 0, backgroundColor: "#d99a00" },
  xpText: { color: "#fff", fontSize: 8, fontWeight: "800", textAlign: "right", paddingRight: 4 },
  wallet: { flex: 1, alignItems: "flex-end", paddingTop: 6 },
  currency: { flexDirection: "row", alignItems: "center", gap: 3, minWidth: 64, height: 30, paddingHorizontal: 3 },
  amount: { fontSize: 12, flexGrow: 1, textAlign: "center" },
  plus: { width: 20, height: 20, borderRadius: 10, backgroundColor: GAME_COLORS.yellow, alignItems: "center", justifyContent: "center" },
  plusText: { color: "#fff", fontSize: 18, lineHeight: 20, fontWeight: "900" },
  stage: { flex: 1, minHeight: 0 },
  heroBox: { position: "absolute" },
  shadow: { position: "absolute", backgroundColor: "rgba(20,12,60,0.22)", alignItems: "center", justifyContent: "center" },
  shadowCore: { width: "66%", height: "60%", backgroundColor: "rgba(20,12,60,0.32)" },
  hero: { width: "100%", height: "100%" },
  rail: { position: "absolute", top: 0, bottom: 0, justifyContent: "center", alignItems: "center", gap: 8 },
  tile: { alignItems: "center", justifyContent: "center", paddingVertical: 4, paddingHorizontal: 3 },
  tileLabel: { textAlign: "center" },
  badge: { position: "absolute", top: -6, right: -6, width: 20, height: 20, borderRadius: 10, backgroundColor: "#e8222f", borderWidth: 2, borderColor: "#fff", alignItems: "center", justifyContent: "center" },
  badgeText: { fontSize: 12 },
  actions: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 8, paddingHorizontal: 8 },
  button: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, borderRadius: 40, borderWidth: 3, elevation: 7 },
  mode: { flex: 0.75, backgroundColor: "#7d22e8", borderColor: "#c58cff" },
  play: { flex: 1, backgroundColor: "#ffb414", borderColor: "#ffe66b" },
  playText: { color: "#fff", fontWeight: "900", fontStyle: "italic", textShadowColor: "#b4480a", textShadowRadius: 3, textShadowOffset: { width: 0, height: 2 } },
  playSub: { color: "#6b2a05", fontWeight: "900" },
});
