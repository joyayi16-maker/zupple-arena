import { router, type Href } from "expo-router";
import Constants from "expo-constants";
import { useEffect, useState } from "react";
import { BackHandler, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CharacterPortrait, GAME_ART, GAME_COLORS, GameIcon, GamePanel, ScreenHeading } from "@/components/game/GameUI";
import { useGame } from "@/lib/game/GameProvider";
import { defaultSave, playerLevel } from "@/lib/game/progress";

type PageId = "help" | "terms" | "privacy" | "about" | "reset";
type IconName = Parameters<typeof GameIcon>[0]["name"];

// Draf teks: tinjau dulu sebelum aplikasi dirilis. Terakhir diperbarui 23 Desember 2026.
const PAGES: Record<PageId, { title: string; body: [string, string][] }> = {
  help: { title: "Bantuan", body: [
    ["Cara bermain", "Geser kiri atau kanan untuk pindah lajur, ke atas untuk melompat, dan ke bawah untuk meluncur. Hindari rintangan, kumpulkan koin dan bintang. Satu tabrakan berarti Game Over."],
    ["Mode permainan", "PLAY memulai Lari Tanpa Batas. Tantangan Level dan Tantangan Harian dipilih lewat tombol Tantangan Harian di lobi."],
    ["Cara mendapat koin", "Ambil koin saat berlari, selesaikan Misi, dan tuntaskan Tantangan Harian."],
    ["Karakter, Skin, dan Arena", "Buka dengan koin lewat tombol Karakter atau Arena di lobi. Skin ada di tab Skin."],
    ["Namaku belum ada di Peringkat", "Simpan nama pemain sebelum bermain, pastikan internet aktif, lalu selesaikan satu lari."],
    ["Suara tidak terdengar", "Cek tombol Atur di lobi dan volume HP kamu."],
  ] },
  terms: { title: "Syarat dan Ketentuan", body: [
    ["Penggunaan", "ZUPPLE adalah permainan untuk hiburan. Dengan bermain, kamu setuju mengikuti ketentuan ini."],
    ["Akun", "Kamu boleh bermain sebagai tamu atau masuk dengan Google. Jaga keamanan akunmu sendiri."],
    ["Nama pemain", "Jangan memakai nama yang kasar, menghina, atau meniru orang lain."],
    ["Bermain adil", "Dilarang memakai cheat atau memanipulasi skor. Skor yang tidak lolos pemeriksaan dapat ditolak atau dihapus."],
    ["Koin dan item", "Koin dan item hanya berlaku di dalam permainan, tidak dibeli dengan uang asli, dan tidak bisa ditukar uang."],
    ["Penyimpanan progres", "Progres tersimpan di perangkat. Menghapus aplikasi atau data dapat menghilangkannya."],
    ["Perubahan", "Fitur dan ketentuan dapat berubah saat permainan diperbarui."],
  ] },
  privacy: { title: "Kebijakan Privasi", body: [
    ["Data di perangkat", "Progres, koin, item, dan pengaturan disimpan di perangkatmu."],
    ["Data di server", "Kami memakai layanan Supabase. Data permainan (mode, level, jarak, koin, bintang) dikirim untuk memeriksa dan menghitung skor."],
    ["Peringkat online", "Nama pemain, skor, dan jarak terbaik terlihat oleh pemain lain. Jangan memakai nama asli jika tidak ingin dikenali."],
    ["Akun", "Tamu memakai akun anonim. Jika masuk dengan Google, kami menerima email dan profil dasar akunmu."],
    ["Menghapus data", "Menu Hapus Data hanya menghapus data di perangkat. Data akun dan rekor online belum bisa dihapus dari dalam game."],
  ] },
  about: { title: "Tentang Game", body: [
    ["ZUPPLE", "Game lari arcade penuh rintangan: Lari Tanpa Batas, Tantangan Level, Tantangan Harian, Misi, dan Peringkat online."],
    ["Versi", Constants.expoConfig?.version ?? "1.0.0"],
    ["Model karakter", "Finn dan Milo oleh SimBytes (Milo: CC BY-NC 4.0). Kasane Teto chibi figurine oleh nugget.13579gglm (CC BY 4.0). Model disederhanakan untuk game ini. Kasane Teto adalah milik pemegang haknya; game ini tidak resmi."],
  ] },
  reset: { title: "Hapus Data", body: [
    ["Perhatian", "Progres, koin, item, dan pengaturan di perangkat ini akan hilang dan tidak bisa dikembalikan. Rekor yang sudah terkirim ke Peringkat online tidak ikut terhapus."],
  ] },
};

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { save, update, clearResumeRun, playSound } = useGame();
  const [page, setPage] = useState<PageId | null>(null);
  const show = (next: PageId | null) => { playSound("tap"); setPage(next); };
  const open = (href: Href) => { playSound("tap"); router.push(href); };

  // Tombol kembali Android menutup halaman dalam dulu.
  useEffect(() => {
    if (!page) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => { setPage(null); return true; });
    return () => sub.remove();
  }, [page]);

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 6 }]}>
      <ScreenHeading title={page ? PAGES[page].title.toUpperCase() : "PROFIL"} />
      <ScrollView key={page ?? "menu"} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {page ? (
          <>
            {PAGES[page].body.map(([heading, text]) => (
              <GamePanel key={heading}>
                <Text style={styles.heading}>{heading}</Text>
                <Text style={styles.body}>{text}</Text>
              </GamePanel>
            ))}
            {page === "reset" ? <Row title="Ya, hapus semua data" icon="trash.fill" danger onPress={() => { clearResumeRun(); update(() => defaultSave); show(null); }} /> : null}
            <Row title="Kembali" icon="chevron.left" onPress={() => show(null)} />
          </>
        ) : (
          <>
            <GamePanel style={styles.card}>
              <CharacterPortrait id={save.character as keyof typeof GAME_ART.characters} size={72} selected />
              <View style={styles.flex}>
                <Text numberOfLines={1} style={styles.name}>{save.playerName || "Player_001"}</Text>
                <Text style={styles.sub}>Level {playerLevel(save)}</Text>
              </View>
            </GamePanel>
            <View style={styles.records}>
              <GamePanel style={styles.flex}>
                <Text style={styles.sub}>Best Score</Text>
                <Text style={styles.name}>{save.best.score.toLocaleString("id-ID")}</Text>
              </GamePanel>
              <GamePanel style={styles.flex}>
                <Text style={styles.sub}>Best Distance</Text>
                <Text style={styles.name}>{save.best.distance.toLocaleString("id-ID")} m</Text>
              </GamePanel>
            </View>
            <Text style={styles.section}>Akun</Text>
            <Row title="Ubah Nama" icon="pencil" onPress={() => open("/leaderboard")} />
            <Text style={styles.section}>Bantuan</Text>
            <Row title="Bantuan" icon="questionmark.circle.fill" onPress={() => show("help")} />
            <Text style={styles.section}>Lainnya</Text>
            <Row title="Syarat dan Ketentuan" icon="doc.text.fill" onPress={() => show("terms")} />
            <Row title="Kebijakan Privasi" icon="lock.fill" onPress={() => show("privacy")} />
            <Row title="Tentang Game" icon="info.circle.fill" onPress={() => show("about")} />
            <Row title="Hapus Data" icon="trash.fill" danger onPress={() => show("reset")} />
          </>
        )}
      </ScrollView>
    </View>
  );
}

function Row({ title, icon, danger = false, onPress }: { title: string; icon: IconName; danger?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} className="active:opacity-80" style={styles.row}>
      <GameIcon name={icon} size={22} color={danger ? GAME_COLORS.pink : GAME_COLORS.yellow} />
      <Text style={[styles.rowText, danger ? { color: GAME_COLORS.pink } : null]}>{title}</Text>
      <GameIcon name="chevron.right" size={17} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#102454" },
  content: { width: "100%", maxWidth: 560, alignSelf: "center", padding: 16, gap: 12 },
  flex: { flex: 1, minWidth: 0 },
  left: { textAlign: "left" },
  records: { flexDirection: "row", gap: 12 },
  card: { flexDirection: "row", alignItems: "center", gap: 12 },
  name: { color: "#fff", fontSize: 24, fontWeight: "900" },
  sub: { color: "#dbe9ff", fontSize: 13, fontWeight: "700" },
  section: { color: "#ffe784", fontSize: 13, fontWeight: "900", marginTop: 6 },
  row: { minHeight: 56, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, borderRadius: 18, borderWidth: 1.5, borderColor: "rgba(120,170,255,0.45)", backgroundColor: "rgba(12,27,86,0.95)" },
  rowText: { flex: 1, color: "#fff", fontSize: 14, fontWeight: "900" },
  heading: { color: "#ffe784", fontSize: 14, fontWeight: "900", marginBottom: 4 },
  body: { color: "#fff", fontSize: 14, lineHeight: 21 },
});
