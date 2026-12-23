// Layar pembuka: memuat gambar dan data pemain, lalu menawarkan login Google saat pertama kali.
import { Asset } from "expo-asset";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";

import { GAME_ART } from "@/components/game/GameUI";
import { describeError } from "@/lib/error-message";
import { useGame } from "@/lib/game/GameProvider";
import { loadModel } from "@/lib/game/loadModel";
import { MODELS } from "@/lib/game/models";
import { continueAsGuest, readAccount, signInWithGoogle } from "@/lib/google-auth";

const SPLASH = require("../assets/art/splash.jpg");
const SPLASH_W = 852;
const SPLASH_H = 1846;
/** Tepi atas logo studio pada gambar. */
const STUDIO_Y = 1625;
const MIN_MS = 1500;

export default function SplashScreen() {
  const { login, error } = useLocalSearchParams<{ login?: string; error?: string }>();
  const { ready, save } = useGame();
  const { width, height } = useWindowDimensions();
  const [assetsDone, setAssetsDone] = useState(false);
  const [needsChoice, setNeedsChoice] = useState<boolean | null>(null);
  const [percent, setPercent] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(error ?? "");

  useEffect(() => {
    // Gambar yang gagal dimuat tidak boleh menahan pemain di layar ini.
    Asset.loadAsync([SPLASH, GAME_ART.lobby, GAME_ART.logo, GAME_ART.hero, require("../assets/art/lobby-road.jpg")]).catch(() => {}).finally(() => setAssetsDone(true));
    let alive = true;
    // Batas 4 detik agar jaringan lambat tidak membuat layar macet.
    let settled = false;
    const timeout = new Promise<{ needsChoice: boolean }>((resolve) => setTimeout(() => {
      if (alive && !settled) setMessage((current) => current || "Koneksi lambat. Kamu tetap bisa main sebagai tamu.");
      resolve({ needsChoice: true });
    }, 4000));
    Promise.race([readAccount().finally(() => { settled = true; }), timeout]).then((account) => { if (alive) setNeedsChoice(account.needsChoice); });
    return () => { alive = false; };
  }, []);

  // Siapkan model 3D karakter terpilih sejak layar pembuka, agar lobi langsung tampil.
  useEffect(() => {
    if (ready && MODELS[save.character]) loadModel(save.character).catch(() => {});
  }, [ready, save.character]);

  // Bar mengikuti tahap yang benar-benar selesai.
  const goal = (assetsDone ? 40 : 0) + (ready ? 30 : 0) + (needsChoice !== null ? 30 : 0);
  useEffect(() => {
    const timer = setInterval(() => setPercent((p) => Math.min(goal, p + Math.ceil(100 / (MIN_MS / 30)))), 30);
    return () => clearInterval(timer);
  }, [goal]);

  const loaded = percent >= 100;
  const showChoice = loaded && (needsChoice === true || login === "1");

  useEffect(() => {
    if (loaded && needsChoice === false && login !== "1") router.replace("/lobby");
  }, [loaded, needsChoice, login]);

  const google = async () => {
    setBusy(true);
    setMessage("");
    try {
      if (await signInWithGoogle()) router.replace("/lobby");
      else setMessage("Login belum selesai. Coba lagi atau main sebagai tamu.");
    } catch (failure) {
      console.warn("[login] Google gagal:", failure);
      setMessage(`${describeError(failure).message} Kamu tetap bisa main sebagai tamu.`);
    } finally {
      setBusy(false);
    }
  };
  const guest = async () => {
    await continueAsGuest().catch(() => {});
    router.replace("/lobby");
  };

  // Gambar memenuhi layar. Bila layar lebih pendek, yang dipotong terutama bagian bawah agar judul tetap utuh.
  const scale = Math.max(width / SPLASH_W, height / SPLASH_H);
  const w = SPLASH_W * scale;
  const h = SPLASH_H * scale;
  const top = -Math.min((h - height) / 2, 140 * scale);
  // Kontrol selalu berada di atas logo studio agar tidak bertabrakan.
  const bottom = Math.max(24, height - (top + STUDIO_Y * scale));

  return (
    <View style={styles.screen}>
      <Image source={SPLASH} style={{ position: "absolute", left: (width - w) / 2, top, width: w, height: h }} accessibilityLabel="ZUPPLE" />
        <View style={[styles.controls, { bottom }]}>
          {showChoice ? (
            <>
              <Pressable accessibilityRole="button" disabled={busy} onPress={google} style={({ pressed }) => [styles.google, (pressed || busy) && styles.dim]}>
                {busy ? <ActivityIndicator color="#2b1466" /> : <Text style={styles.googleText}>Masuk dengan Google</Text>}
              </Pressable>
              <Pressable accessibilityRole="button" disabled={busy} onPress={guest} hitSlop={8}>
                <Text style={styles.guestText}>Main sebagai Tamu</Text>
              </Pressable>
              {message ? <Text accessibilityLiveRegion="polite" style={styles.error}>{message}</Text> : null}
            </>
          ) : (
            <>
              <Text style={styles.loading}>Loading...</Text>
              <View style={styles.bar} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: percent }}>
                <View style={styles.track}><View style={[styles.fill, { width: `${percent}%` }]} /></View>
                <Text style={styles.percent}>{percent}%</Text>
              </View>
            </>
          )}
        </View>
    </View>
  );
}

const shadow = { textShadowColor: "#2b1466", textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 4 };

const styles = StyleSheet.create({
  screen: { flex: 1, overflow: "hidden", backgroundColor: "#3a1d8a" },
  controls: { position: "absolute", left: "8%", right: "8%", alignItems: "center", gap: 8 },
  loading: { color: "#ffffff", fontSize: 24, fontWeight: "900", ...shadow },
  bar: { alignSelf: "stretch", flexDirection: "row", alignItems: "center", gap: 10, padding: 5, paddingRight: 10, borderRadius: 999, backgroundColor: "#3f1a7a" },
  track: { flex: 1, height: 18, borderRadius: 999, overflow: "hidden", backgroundColor: "#2b1466" },
  fill: { height: "100%", borderRadius: 999, backgroundColor: "#ffc81f" },
  percent: { color: "#ffffff", fontSize: 15, fontWeight: "900", minWidth: 42, textAlign: "right" },
  google: { alignSelf: "stretch", minHeight: 48, alignItems: "center", justifyContent: "center", borderRadius: 999, backgroundColor: "#ffffff", borderWidth: 3, borderColor: "#3f1a7a" },
  googleText: { color: "#2b1466", fontSize: 17, fontWeight: "800" },
  dim: { opacity: 0.7 },
  guestText: { color: "#ffffff", fontSize: 15, fontWeight: "800", textDecorationLine: "underline", ...shadow },
  error: { color: "#ffffff", fontSize: 13, textAlign: "center", ...shadow },
});
