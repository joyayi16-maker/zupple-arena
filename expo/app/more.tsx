import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CandyButton, GAME_COLORS, GameIcon, GamePanel, ScreenHeading } from "@/components/game/GameUI";
import { useGame } from "@/lib/game/GameProvider";

const links = [
  { title: "Pengaturan", detail: "Musik, efek suara, dan getaran", icon: "gearshape.fill" as const, path: "/settings" as const },
  { title: "Koleksi", detail: "Karakter, pakaian, warna, dan arena", icon: "tshirt.fill" as const, path: "/customize" as const },
  { title: "Misi", detail: "Progres dan hadiah yang bisa diambil", icon: "flag.fill" as const, path: "/missions" as const },
  { title: "Statistik", detail: "Rekor dan riwayat lari", icon: "chart.bar.fill" as const, path: "/stats" as const },
];

export default function MoreScreen() {
  const insets = useSafeAreaInsets();
  const { save, playSound } = useGame();

  return (
    <View style={styles.screen}>
      <View style={{ flex: 1, paddingTop: insets.top + 6 }}>
        <ScreenHeading title="LAINNYA" back={false} />
        <View style={[styles.content, { paddingBottom: 28 + insets.bottom }]}>
          <GamePanel style={styles.profile}>
            <View style={styles.profileMark}><GameIcon name="figure.run" size={25} color={GAME_COLORS.yellow} /></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.profileTitle}>Petualanganmu</Text>
              <Text style={styles.profileDetail}>{save.stats.runs} larian tersimpan di perangkat ini</Text>
            </View>
          </GamePanel>
          <View style={styles.links}>
            {links.map((item) => (
              <Pressable key={item.path} accessibilityRole="button" onPress={() => { playSound("tap"); router.navigate(item.path); }} className="active:opacity-80" style={styles.link}>
                <View style={styles.linkIcon}><GameIcon name={item.icon} size={21} color={GAME_COLORS.yellow} /></View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.linkTitle}>{item.title}</Text>
                  <Text style={styles.linkDetail}>{item.detail}</Text>
                </View>
                <GameIcon name="chevron.right" size={18} color="#dbe8ff" />
              </Pressable>
            ))}
          </View>
          <CandyButton label="KEMBALI KE LOBI" icon="house.fill" tone="blue" onPress={() => { playSound("tap"); router.navigate("/lobby"); }} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#101f50" },
  content: { flex: 1, paddingHorizontal: 17, paddingTop: 12, gap: 18 },
  profile: { minHeight: 82, flexDirection: "row", alignItems: "center", gap: 12 },
  profileMark: { width: 48, height: 48, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,209,46,0.17)" },
  profileTitle: { color: "#fff", fontSize: 16, fontWeight: "900" },
  profileDetail: { color: "#d8e6ff", fontSize: 12, marginTop: 4 },
  links: { gap: 8 },
  link: { minHeight: 68, flexDirection: "row", alignItems: "center", gap: 11, paddingHorizontal: 10, borderRadius: 17, backgroundColor: "rgba(8,20,69,0.74)", borderColor: "rgba(112,178,255,0.45)", borderWidth: 1 },
  linkIcon: { width: 42, height: 42, alignItems: "center", justifyContent: "center", borderRadius: 14, backgroundColor: "rgba(255,255,255,0.10)" },
  linkTitle: { color: "#fff", fontSize: 14, fontWeight: "900" },
  linkDetail: { color: "#d8e6ff", fontSize: 11, marginTop: 3 },
});