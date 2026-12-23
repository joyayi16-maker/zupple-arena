import { useCallback, useEffect, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CandyButton, GAME_COLORS, GameIcon, GamePanel, ScreenHeading } from "@/components/game/GameUI";
import { describeError } from "@/lib/error-message";
import { useGame } from "@/lib/game/GameProvider";
import { cleanPlayerName, ensurePlayerSession, NAME_MAX, setPlayerName, isBackendAvailable, listLeaderboard, type Board, type Leaderboard, type LeaderboardEntry } from "@/lib/game/leaderboard";

type Entry = LeaderboardEntry;
type Status = "loading" | "ready" | "failed" | "offline";

const fmt = (n: number) => Math.round(n).toLocaleString("id-ID");

export default function LeaderboardScreen() {
  const insets = useSafeAreaInsets();
  const { save, update, playSound } = useGame();
  const [board, setBoard] = useState<Board>("score");
  const [data, setData] = useState<Leaderboard | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [draft, setDraft] = useState(save.playerName);
  const [saving, setSaving] = useState(false);
  const [nameError, setNameError] = useState("");

  const [loadError, setLoadError] = useState("");
  const load = useCallback(async (which: Board) => {
    if (!isBackendAvailable()) { setStatus("offline"); return; }
    setStatus("loading");
    try {
      await ensurePlayerSession();
      setData(await listLeaderboard(which));
      setStatus("ready");
    } catch (failure) {
      console.warn("[leaderboard] gagal memuat:", failure);
      setLoadError(describeError(failure).message);
      setStatus("failed");
    }
  }, []);

  useEffect(() => { void load(board); }, [board, load]);

  const saveName = async () => {
    const name = cleanPlayerName(draft);
    if (!name) { setNameError("Nama harus 2 sampai 16 huruf."); return; }
    setNameError("");
    setSaving(true);
    playSound("tap");
    // Simpan di HP dulu supaya nama tidak hilang saat jaringan bermasalah.
    update((current) => ({ ...current, playerName: name }));
    setDraft(name);
    try {
      await setPlayerName(name);
      await load(board);
    } catch (failure) {
      setNameError(`Nama tersimpan di HP, tetapi belum di server. ${describeError(failure).message}`);
    } finally {
      setSaving(false);
    }
  };

  const value = (entry: Entry) => board === "score" ? fmt(entry.score) : `${fmt(entry.distance)} m`;
  const me = data?.me ?? null;

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <View style={{ flex: 1, paddingTop: insets.top + 6 }}>
        <ScreenHeading title="PAPAN PERINGKAT" />
        <FlatList
          data={status === "ready" ? data?.entries ?? [] : []}
          keyExtractor={(item) => `${item.rank}-${item.name}`}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 17, paddingTop: 10, paddingBottom: 28 + insets.bottom, gap: 10 }}
          ListHeaderComponent={(
            <View style={{ gap: 12 }}>
              <GamePanel style={{ gap: 8 }}>
                <Text style={styles.label}>NAMA PEMAIN</Text>
                <View style={styles.nameRow}>
                  <TextInput
                    accessibilityLabel="Nama pemain"
                    value={draft}
                    onChangeText={setDraft}
                    maxLength={NAME_MAX}
                    placeholder="Tulis namamu"
                    placeholderTextColor={GAME_COLORS.blueLight}
                    autoCapitalize="words"
                    autoCorrect={false}
                    returnKeyType="done"
                    onSubmitEditing={saveName}
                    style={styles.input}
                  />
                  <View style={{ minWidth: 96 }}>
                    <CandyButton label={saving ? "..." : "SIMPAN"} tone="yellow" compact disabled={saving || status === "offline"} onPress={saveName} accessibilityLabel="Simpan nama" />
                  </View>
                </View>
                <Text style={nameError ? styles.error : styles.hint}>{nameError || (save.playerName ? "Rekor terbaikmu dikirim otomatis setelah setiap lari." : "Simpan nama agar rekormu tampil untuk pemain lain.")}</Text>
              </GamePanel>

              <View accessibilityRole="tablist" style={styles.tabs}>
                {(["score", "distance"] as const).map((item) => (
                  <Pressable key={item} accessibilityRole="tab" accessibilityState={{ selected: board === item }} accessibilityLabel={item === "score" ? "Peringkat skor" : "Peringkat jarak"} onPress={() => { playSound("tap"); setBoard(item); }} className="active:opacity-80" style={[styles.tab, board === item ? styles.tabOn : null]}>
                    <GameIcon name={item === "score" ? "trophy.fill" : "figure.run"} size={18} color={board === item ? GAME_COLORS.ink : GAME_COLORS.white} />
                    <Text style={[styles.tabText, board === item ? { color: GAME_COLORS.ink } : null]}>{item === "score" ? "SKOR" : "JARAK"}</Text>
                  </Pressable>
                ))}
              </View>

              {status === "ready" && me ? (
                <GamePanel style={[styles.row, styles.rowMe]}>
                  <Text style={styles.rank}>#{me.rank}</Text>
                  <Text numberOfLines={1} style={styles.name}>{me.name} (kamu)</Text>
                  <Text style={styles.value}>{value(me)}</Text>
                </GamePanel>
              ) : null}

              {status === "loading" ? (
                <View style={{ gap: 10 }}>{[0, 1, 2, 3, 4].map((item) => <View key={item} style={styles.skeleton} />)}</View>
              ) : null}
              {status === "failed" ? (
                <GamePanel style={styles.notice}>
                  <Text style={styles.noticeTitle}>Papan peringkat belum bisa dimuat</Text>
                  <Text style={styles.hint}>{loadError}</Text>
                  <CandyButton label="COBA LAGI" icon="arrow.clockwise" tone="blue" onPress={() => load(board)} />
                </GamePanel>
              ) : null}
              {status === "offline" ? (
                <GamePanel style={styles.notice}>
                  <Text style={styles.noticeTitle}>Papan peringkat tidak tersedia di pratinjau ini</Text>
                </GamePanel>
              ) : null}
            </View>
          )}
          renderItem={({ item }) => (
            <GamePanel style={[styles.row, item.isMe ? styles.rowMe : null]}>
              <Text style={[styles.rank, item.rank <= 3 ? { color: GAME_COLORS.yellow } : null]}>#{item.rank}</Text>
              <Text numberOfLines={1} style={styles.name}>{item.name}</Text>
              <Text style={styles.value}>{value(item)}</Text>
            </GamePanel>
          )}
          ListEmptyComponent={status === "ready" ? (
            <GamePanel style={styles.notice}>
              <GameIcon name="trophy.fill" size={30} color={GAME_COLORS.yellow} />
              <Text style={styles.noticeTitle}>Belum ada rekor di sini</Text>
              <Text style={styles.hint}>Simpan namamu di atas untuk jadi pemain pertama di papan ini.</Text>
            </GamePanel>
          ) : undefined}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#102454" },
  label: { color: "#fff3b3", fontSize: 12, fontWeight: "900", letterSpacing: 1 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  input: { flex: 1, minHeight: 46, borderRadius: 14, paddingHorizontal: 12, backgroundColor: "#050c33", borderWidth: 1.5, borderColor: "rgba(137,196,255,0.66)", color: GAME_COLORS.white, fontSize: 16, fontWeight: "800" },
  hint: { color: GAME_COLORS.softWhite, fontSize: 12, fontWeight: "700", textAlign: "left" },
  error: { color: "#ffb3c7", fontSize: 12, fontWeight: "800" },
  tabs: { flexDirection: "row", gap: 8 },
  tab: { flex: 1, minHeight: 46, borderRadius: 16, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, backgroundColor: "rgba(8,20,69,0.74)", borderWidth: 1.5, borderColor: "rgba(112,178,255,0.62)" },
  tabOn: { backgroundColor: GAME_COLORS.yellow, borderColor: "#fff4a8" },
  tabText: { color: GAME_COLORS.white, fontSize: 14, fontWeight: "900" },
  row: { minHeight: 52, flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8 },
  rowMe: { borderColor: GAME_COLORS.yellow },
  rank: { width: 46, color: GAME_COLORS.white, fontSize: 15, fontWeight: "900" },
  name: { flex: 1, color: GAME_COLORS.white, fontSize: 15, fontWeight: "800" },
  value: { color: GAME_COLORS.yellow, fontSize: 15, fontWeight: "900" },
  skeleton: { height: 52, borderRadius: 20, backgroundColor: "rgba(120,170,255,0.18)" },
  notice: { alignItems: "center", gap: 10 },
  noticeTitle: { color: GAME_COLORS.white, fontSize: 15, fontWeight: "900", textAlign: "center" },
});
