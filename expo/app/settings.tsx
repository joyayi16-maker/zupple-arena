import { router } from "expo-router";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { Stepper } from "@/components/native/Stepper";
import { Toggle } from "@/components/native/Toggle";
import { CandyButton, GAME_COLORS, GameIcon, GamePage, GamePanel, SectionTitle } from "@/components/game/GameUI";
import { useGame } from "@/lib/game/GameProvider";
import { describeError } from "@/lib/error-message";
import { readAccount, signOutGoogle } from "@/lib/google-auth";

export default function SettingsScreen() {
  const { save, setSettings, playSound } = useGame();
  const [email, setEmail] = useState<string | null>(null);
  useEffect(() => { readAccount().then((account) => setEmail(account.email)).catch(() => {}); }, []);
  const [accountError, setAccountError] = useState("");
  const account = async () => {
    if (email) {
      try {
        await signOutGoogle();
      } catch (failure) {
        setAccountError(describeError(failure).message);
        return;
      }
    }
    router.replace({ pathname: "/", params: { login: "1" } });
  };

  return (
    <GamePage title="PENGATURAN" source={require("../assets/art/arena-night.jpg")}>
      <SectionTitle>SUARA</SectionTitle>
      <GamePanel style={styles.panel}>
        <Toggle label="Musik" detail="Musik latar selama bermain" value={save.settings.music} onChange={(music) => setSettings({ music })} tint={GAME_COLORS.yellow} />
        <View style={styles.separator} />
        <Stepper label="Volume musik" detail="0 berarti senyap" value={save.settings.musicVol} min={0} max={10} onChange={(musicVol) => setSettings({ musicVol })} format={(value) => `${value * 10}%`} />
      </GamePanel>
      <GamePanel style={styles.panel}>
        <Toggle label="Efek suara" detail="Koin, lompatan, dan tabrakan" value={save.settings.sfx} onChange={(sfx) => setSettings({ sfx })} tint={GAME_COLORS.yellow} />
        <View style={styles.separator} />
        <Stepper label="Volume efek" detail="Atur kerasnya efek permainan" value={save.settings.sfxVol} min={0} max={10} onChange={(sfxVol) => setSettings({ sfxVol })} format={(value) => `${value * 10}%`} />
        <CandyButton label="COBA EFEK SUARA" icon="speaker.wave.2.fill" tone="blue" compact onPress={() => playSound("star")} />
      </GamePanel>
      <SectionTitle>GETARAN</SectionTitle>
      <GamePanel style={styles.panel}>
        <Toggle label="Getaran" detail="Umpan balik saat memilih dan bertabrakan" value={save.settings.haptics} onChange={(haptics) => setSettings({ haptics })} tint={GAME_COLORS.yellow} />
      </GamePanel>
      <SectionTitle>AKUN</SectionTitle>
      <GamePanel style={styles.panel}>
        <Text style={styles.noteText}>{email ?? "Bermain sebagai tamu"}</Text>
        {accountError ? <Text accessibilityLiveRegion="polite" style={styles.noteText}>{accountError}</Text> : null}
        <CandyButton label={email ? "KELUAR" : "MASUK DENGAN GOOGLE"} icon="person.fill" tone="blue" compact onPress={account} />
      </GamePanel>
      <View style={styles.note}>
        <GameIcon name="iphone.gen3" size={17} color={GAME_COLORS.blueLight} />
        <Text style={styles.noteText}>Pilihan tersimpan di perangkat ini dan tetap berlaku tanpa internet.</Text>
      </View>
      <CandyButton label="KEMBALI" icon="chevron.left" tone="glass" onPress={() => router.back()} />
    </GamePage>
  );
}

const styles = StyleSheet.create({
  panel: { gap: 10 },
  separator: { height: StyleSheet.hairlineWidth, backgroundColor: "rgba(255,255,255,0.15)", marginLeft: 2 },
  note: { flexDirection: "row", alignItems: "flex-start", gap: 8, paddingHorizontal: 4 },
  noteText: { flexShrink: 1, color: "#dceaff", fontSize: 12, lineHeight: 18 },
});