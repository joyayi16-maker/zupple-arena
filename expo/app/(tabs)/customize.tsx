import { useEffect, useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useToast } from "@/components/ui/Toast";

import { CandyButton, GAME_ART, GAME_COLORS, GameIcon, GamePage, GamePanel } from "@/components/game/GameUI";
import { Character3D } from "@/components/game/Character3D";
import { useGame } from "@/lib/game/GameProvider";
import { ARENAS, CHARACTERS, COLORS, SKINS } from "@/lib/game/config";
import { buy, choose, owns, type ShopKind } from "@/lib/game/progress";

type Category = "character" | "skin" | "color" | "arena";
const categories: { id: Category; label: string }[] = [
  { id: "character", label: "Karakter" },
  { id: "skin", label: "Skin" },
  { id: "arena", label: "Arena" },
];

const arenaArt = { candy: GAME_ART.candy, jelly: GAME_ART.jelly, night: GAME_ART.night } as const;
const shopKind = (category: Category): ShopKind | null => category === "color" ? null : category;
const priceLabel = (cost: number) => `${cost} koin`;

export default function CustomizeScreen() {
  const { category: categoryParam } = useLocalSearchParams<{ category?: string }>();
  const [category, setCategory] = useState<Category>("character");
  const { save, update, playSound } = useGame();
  const toast = useToast();
  useEffect(() => {
    if (categories.some((item) => item.id === categoryParam)) setCategory(categoryParam as Category);
  }, [categoryParam]);
  const currentCharacter = CHARACTERS.find((item) => item.id === save.character) ?? CHARACTERS[0];
  const currentArena = ARENAS.find((item) => item.id === save.arena) ?? ARENAS[0];
  const selectedBackground = category === "arena" ? arenaArt[currentArena.id as keyof typeof arenaArt] : GAME_ART.lobby;

  const selectOrBuy = (id: string, cost: number) => {
    const kind = shopKind(category);
    if (category === "color") {
      update((current) => ({ ...current, color: id }));
      playSound("tap");
      return;
    }
    if (!kind) return;
    if (owns(save, kind, id)) {
      const next = choose(save, kind, id);
      if (next) update(() => next);
      playSound("tap");
      return;
    }
    const next = buy(save, kind, id);
    if (!next) {
      toast.show({ message: `Koin belum cukup. Perlu ${Math.max(0, cost - save.coins)} lagi.` });
      playSound("tap");
      return;
    }
    update(() => next);
    playSound("star");
  };

  return (
    <GamePage title="SHOP" source={selectedBackground} right={<View style={styles.wallet}>
      <WalletCounter icon="dollarsign.circle.fill" color={GAME_COLORS.yellow} label="Koin" value={save.coins} />
    </View>}>
      <GamePanel style={styles.preview}>
        <View style={styles.previewCopy}>
          <Text style={styles.previewLabel}>SEDANG DIPAKAI</Text>
          <Text style={styles.previewName}>{category === "arena" ? currentArena.name : currentCharacter.name}</Text>
          <Text style={styles.previewInfo}>{category === "arena" ? currentArena.detail : currentCharacter.trait}</Text>
        </View>
        {category === "arena" ? (
          <Image source={selectedBackground} resizeMode="cover" style={styles.arenaPreview} />
        ) : (
          <View style={[styles.characterPreview, { backgroundColor: COLORS.find((color) => color.id === save.color)?.hex ?? currentCharacter.outfit }]}>
            <Character3D color={save.color} id={currentCharacter.id} fallback={GAME_ART.characters[currentCharacter.id as keyof typeof GAME_ART.characters]} style={styles.characterImage} />
          </View>
        )}
      </GamePanel>

      <View style={styles.categoryRow}>
        {categories.map((item) => (
          <Pressable key={item.id} accessibilityRole="tab" accessibilityState={{ selected: category === item.id }} onPress={() => { setCategory(item.id); playSound("tap"); }} className="active:opacity-75" style={[styles.categoryButton, category === item.id ? styles.categoryActive : null]}>
            <Text style={[styles.categoryText, category === item.id ? { color: GAME_COLORS.ink } : null]}>{item.label}</Text>
          </Pressable>
        ))}
      </View>

      {category === "character" ? (
        <View style={styles.grid}>
          {CHARACTERS.map((item) => {
            const owned = owns(save, "character", item.id);
            const active = save.character === item.id;
            return (
              <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={`${item.name}, ${owned ? active ? "sedang dipakai" : "milikmu" : priceLabel(item.cost)}`} onPress={() => selectOrBuy(item.id, item.cost)} className="active:opacity-80" style={[styles.itemCard, active ? styles.itemActive : null]}>
                <Image source={GAME_ART.characters[item.id as keyof typeof GAME_ART.characters]} resizeMode="cover" style={styles.itemArt} />
                <View style={styles.itemFooter}>
                  <Text style={styles.itemName}>{item.name}</Text>
                  <Text style={styles.itemCost}>{owned ? active ? "DIPAKAI" : "PAKAI" : priceLabel(item.cost)}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {category === "skin" ? (
        <View style={styles.grid}>
          {SKINS.map((item) => {
            const owned = owns(save, "skin", item.id);
            const active = save.skin === item.id;
            return (
              <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={`${item.name}, ${owned ? active ? "sedang dipakai" : "milikmu" : priceLabel(item.cost)}`} onPress={() => selectOrBuy(item.id, item.cost)} className="active:opacity-80" style={[styles.skinCard, active ? styles.itemActive : null]}>
                <View style={[styles.skinMark, { backgroundColor: active ? GAME_COLORS.yellow : "rgba(255,255,255,0.12)" }]}><GameIcon name={item.id === "mahkota" ? "crown.fill" : item.id === "syal" ? "wind" : item.id === "jubah" ? "sparkles" : "star.fill"} size={25} color={active ? GAME_COLORS.ink : GAME_COLORS.white} /></View>
                <View style={{ flex: 1 }}><Text style={styles.itemName}>{item.name}</Text><Text style={styles.skinDetail}>{item.detail}</Text></View>
                <Text style={styles.itemCost}>{owned ? active ? "✓" : "PAKAI" : priceLabel(item.cost)}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {category === "arena" ? (
        <View style={styles.arenaGrid}>
          {ARENAS.map((item) => {
            const owned = owns(save, "arena", item.id);
            const active = save.arena === item.id;
            const source = arenaArt[item.id as keyof typeof arenaArt];
            return (
              <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={`${item.name}, ${owned ? active ? "sedang dipakai" : "milikmu" : priceLabel(item.cost)}`} onPress={() => selectOrBuy(item.id, item.cost)} className="active:opacity-80" style={[styles.arenaCard, active ? styles.itemActive : null]}>
                <Image source={source} resizeMode="cover" style={styles.arenaArt} />
                <View style={styles.arenaFooter}><Text style={styles.itemName}>{item.name}</Text><Text style={styles.itemCost}>{owned ? active ? "DIPAKAI" : "PAKAI" : priceLabel(item.cost)}</Text></View>
              </Pressable>
            );
          })}
        </View>
      ) : null}
      <CandyButton label="KEMBALI KE LOBI" icon="house.fill" tone="blue" onPress={() => { playSound("tap"); router.navigate("/lobby"); }} />
    </GamePage>
  );
}

function WalletCounter({ icon, color, label, value }: { icon: "dollarsign.circle.fill"; color: string; label: string; value: number }) {
  return (
    <View accessible accessibilityLabel={`${value} ${label}`} style={styles.walletCounter}>
      <GameIcon name={icon} color={color} size={17} />
      <Text style={styles.coinText}>{value.toLocaleString("id-ID")}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wallet: { minWidth: 92, minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 6 },
  walletCounter: { minWidth: 43, minHeight: 40, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 3 },
  coinText: { color: "#fff", fontSize: 13, fontWeight: "900" },
  preview: { minHeight: 172, flexDirection: "row", alignItems: "center", gap: 8, overflow: "hidden", padding: 0 },
  previewCopy: { flex: 1, padding: 14, zIndex: 1 },
  previewLabel: { color: "#ffe781", fontSize: 10, fontWeight: "900", letterSpacing: 1 },
  previewName: { color: "#fff", fontSize: 22, fontWeight: "900", marginTop: 4 },
  previewInfo: { color: "#e8f3ff", fontSize: 12, lineHeight: 17, marginTop: 3 },
  characterPreview: { width: 142, height: 142, borderRadius: 18, margin: 10, overflow: "hidden", justifyContent: "center" },
  characterImage: { width: "100%", height: "100%" },
  arenaPreview: { width: 130, height: "100%", borderTopRightRadius: 18, borderBottomRightRadius: 18 },
  categoryRow: { flexDirection: "row", gap: 6 },
  categoryButton: { flex: 1, minHeight: 46, minWidth: 44, alignItems: "center", justifyContent: "center", paddingHorizontal: 3, borderRadius: 15, backgroundColor: "rgba(7,22,78,0.78)", borderWidth: 1, borderColor: "rgba(255,255,255,0.46)" },
  categoryActive: { backgroundColor: GAME_COLORS.yellow, borderColor: "#fff3a1", borderWidth: 2 },
  categoryText: { color: "#fff", fontWeight: "900", fontSize: 12 },
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 10 },
  itemCard: { width: "48%", minHeight: 160, overflow: "hidden", borderRadius: 19, backgroundColor: "rgba(6,19,68,0.83)", borderWidth: 1.5, borderColor: "rgba(141,195,255,0.55)" },
  itemActive: { borderColor: GAME_COLORS.yellow, borderWidth: 2.5 },
  itemArt: { width: "100%", height: 125 },
  itemFooter: { minHeight: 36, paddingHorizontal: 8, paddingVertical: 5, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 4 },
  itemName: { color: "#fff", fontSize: 14, fontWeight: "900" },
  itemCost: { color: "#ffe470", fontSize: 10, fontWeight: "900", textAlign: "right" },
  skinCard: { width: "100%", minHeight: 72, flexDirection: "row", alignItems: "center", gap: 10, padding: 10, borderRadius: 18, backgroundColor: "rgba(7,22,78,0.82)", borderWidth: 1.5, borderColor: "rgba(141,195,255,0.5)" },
  skinMark: { width: 48, height: 48, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  skinDetail: { color: "#d7e8ff", fontSize: 11, marginTop: 2 },
  arenaGrid: { gap: 10 },
  arenaCard: { minHeight: 116, flexDirection: "row", overflow: "hidden", borderRadius: 18, backgroundColor: "rgba(6,19,68,0.86)", borderWidth: 1.5, borderColor: "rgba(141,195,255,0.5)" },
  arenaArt: { width: 104, height: 114 },
  arenaFooter: { flex: 1, padding: 11, justifyContent: "center", gap: 7 },
});