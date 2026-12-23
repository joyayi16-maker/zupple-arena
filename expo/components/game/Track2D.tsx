import { Text, useWindowDimensions, View, type ViewStyle } from "react-native";

import { CharacterPortrait, GAME_ART } from "@/components/game/GameUI";
import { LANE_W } from "@/lib/game/config";
import { hammerX, type Entity, type RunState } from "@/lib/game/sim";

/** Lintasan 2D pengganti saat 3D tidak tersedia (web atau HP tanpa WebGPU). */
export function Track2D({ run, characterId }: { run: RunState; characterId: string }) {
  const { width, height } = useWindowDimensions();
  const w = Math.min(width, 560);
  const horizon = height * 0.28;
  const feet = height - 165;
  const unit = (w * 0.28) / LANE_W;

  // Titik di layar untuk posisi dunia (x meter dari tengah, rel meter di depan pemain).
  const at = (x: number, rel: number) => {
    const p = 1 / (1 + Math.max(rel, -4) * 0.09);
    return { p, x: width / 2 + x * unit * p, y: horizon + (feet - horizon) * p };
  };
  const box = (x: number, rel: number, bw: number, bh: number, lift: number, style: ViewStyle): ViewStyle => {
    const a = at(x, rel);
    const size = unit * a.p;
    return { position: "absolute", left: a.x - (bw * size) / 2, top: a.y - (bh + lift) * size, width: bw * size, height: bh * size, alignItems: "center", justifyContent: "center", ...style };
  };

  const draw = (e: Entity) => {
    const rel = e.z - run.distance;
    const x = e.lane * LANE_W;
    const s = unit * at(x, rel).p;
    if (e.kind === "coin") return <View key={e.id} style={box(x, rel, 0.5, 0.5, 0.45, { borderRadius: 999, backgroundColor: "#ffd12e", borderWidth: 2, borderColor: "#c77b00" })} />;
    if (e.kind === "star") return <View key={e.id} style={box(x, rel, 0.8, 0.8, 0.5, {})}><Text style={{ color: "#fff04a", fontSize: s * 0.7 }}>★</Text></View>;
    if (e.kind === "barrier") return <View key={e.id} style={box(x, rel, 1.3, 0.7, 0, { backgroundColor: "#ff6a1f", borderRadius: 6, borderWidth: 3, borderColor: "#fff" })} />;
    if (e.kind === "trap") return <View key={e.id} style={box(x, rel, 1.2, 0.4, 0, { backgroundColor: "#8c1238", borderRadius: 4 })}><Text style={{ color: "#fff", fontSize: s * 0.28 }}>▲▲▲</Text></View>;
    if (e.kind === "roller") return <View key={e.id} style={box(x, rel, 1.1, 1.1, 0, { borderRadius: 999, backgroundColor: "#7b28f7", borderWidth: 4, borderColor: "#e3c9ff" })} />;
    if (e.kind === "gate") return <View key={e.id} style={box(x, rel, 1.3, 0.6, 1.6, { backgroundColor: "#ff3b6b", borderRadius: 4 })}><Text style={{ color: "#fff", fontSize: s * 0.3 }}>▼ ▼</Text></View>;
    const hx = hammerX(e, run.t);
    return (
      <View key={e.id}>
        <View style={box(hx, rel, 0.14, 2, 1, { backgroundColor: "#f4f4ff" })} />
        <View style={box(hx, rel, 1.1, 1.1, 0, { backgroundColor: "#e8222f", borderRadius: 10, borderWidth: 3, borderColor: "#fff" })} />
      </View>
    );
  };

  const ahead = run.entities.filter((e) => !e.gone && e.z - run.distance < 45 && e.z - run.distance > -2).sort((a, b) => b.z - a.z);
  const size = unit * 1.1;
  const player = (
    <View key="player" style={{ position: "absolute", left: width / 2 + run.x * unit - size / 2, top: feet - size - run.y * unit - (run.status === "won" ? Math.abs(Math.sin(run.endT * 8)) * 40 : run.grounded ? Math.abs(Math.sin(run.t * 11)) * 7 : 0), opacity: run.invuln > 0 ? 0.5 : 1, transform: [{ rotate: run.status === "lost" ? "90deg" : "0deg" }] }}>
      <CharacterPortrait id={characterId as keyof typeof GAME_ART.characters} size={size} selected />
    </View>
  );

  return (
    <View pointerEvents="none" style={{ position: "absolute", top: 0, bottom: 0, left: 0, right: 0, overflow: "hidden" }}>
      {Array.from({ length: 24 }, (_, i) => {
        // Ruas jalan bergerak mendekat agar terasa berlari.
        const rel = (23 - i) * 2 - (run.distance % 2);
        const near = at(0, rel - 2);
        const far = at(0, rel);
        const roadW = LANE_W * 3 * unit * near.p;
        const even = (Math.floor(run.distance / 2) + 23 - i) % 2 === 0;
        return <View key={i} style={{ position: "absolute", left: near.x - roadW / 2, width: roadW, top: far.y, height: near.y - far.y + 1, backgroundColor: even ? "#6f62b8" : "#7a6dc4", borderLeftWidth: 4, borderRightWidth: 4, borderColor: even ? "#ff7a19" : "#fff" }} />;
      })}
      {ahead.filter((e) => e.z - run.distance >= 0).map(draw)}
      {player}
      {ahead.filter((e) => e.z - run.distance < 0).map(draw)}
    </View>
  );
}
