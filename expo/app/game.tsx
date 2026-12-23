import { router, useLocalSearchParams } from "expo-router";
import { randomUUID } from "expo-crypto";
import { startRun, submitRun, type SendResult } from "@/lib/game/leaderboard";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { MutableRefObject } from "react";
import { AppState, Image, Platform, Pressable, StyleSheet, Text, View, type GestureResponderEvent } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CandyButton, GAME_ART, GAME_COLORS, GameIcon, GamePanel, IconButton } from "@/components/game/GameUI";
import { KeyboardControls } from "@/components/game/KeyboardControls";
import { RunnerScene } from "@/components/game/RunnerScene";
import { Confetti } from "@/components/game/Confetti";
import { Track2D } from "@/components/game/Track2D";
import { useGame } from "@/lib/game/GameProvider";
import { ARENAS, MODES, type ModeId } from "@/lib/game/config";
import { impact, success } from "@/lib/haptics";
import { createRun, dailySeed, dateKey, jump, moveLeft, moveRight, scoreOf, slide, step, summarize, swipeAction, type RunState, type RunSummary } from "@/lib/game/sim";

type Screen = "running" | "paused" | "result";
type Hud = { mode: ModeId; distance: number; score: number; coins: number; stars: number; time: number; hearts: number; target: number | null; status: RunState["status"] };
type Results = { summary: RunSummary; earned: number; bestScore: number; bestDistance: number; newBest: boolean };

function modeFrom(value: string | string[] | undefined, fallback: ModeId): ModeId {
  const id = Array.isArray(value) ? value[0] : value;
  return MODES.some((mode) => mode.id === id) ? id as ModeId : fallback;
}

function hudFrom(run: RunState): Hud {
  return {
    mode: run.mode,
    distance: Math.floor(run.distance),
    score: scoreOf(run),
    coins: run.coins,
    stars: run.stars,
    time: Math.floor(run.t),
    hearts: run.hearts,
    target: run.target,
    status: run.status,
  };
}

function newRun(mode: ModeId, level: number): RunState {
  const today = dateKey(new Date());
  const run = createRun({ mode, level, seed: mode === "daily" ? dailySeed(today) : Date.now() | 0 });
  run.ticket = randomUUID();
  startRun(run.ticket, mode, run.level);
  return run;
}

const posters = { candy: GAME_ART.candy, jelly: GAME_ART.jelly, night: GAME_ART.night } as const;

// Memoized so the HUD's 3x-per-second updates do not re-render the 3D view; its props are all stable.
const Runner = memo(RunnerScene);

function sameHud(a: Hud, b: Hud) {
  return a.mode === b.mode && a.distance === b.distance && a.score === b.score && a.coins === b.coins &&
    a.stars === b.stars && a.time === b.time && a.hearts === b.hearts && a.target === b.target && a.status === b.status;
}

export default function GameScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ mode?: string; level?: string; resume?: string }>();
  const { save, resumeRun, saveResumeRun, clearResumeRun, recordRun, playSound } = useGame();
  const mode = modeFrom(params.mode, save.mode);
  const rawLevel = Number(Array.isArray(params.level) ? params.level[0] : params.level);
  const level = Number.isFinite(rawLevel) && rawLevel >= 1 ? Math.min(10, Math.floor(rawLevel)) : Math.max(1, Math.min(save.levelReached, 10));
  const wantsResume = (Array.isArray(params.resume) ? params.resume[0] : params.resume) === "1";
  const [screen, setScreen] = useState<Screen>("running");
  const runRef = useRef<RunState | null>(null);
  if (!runRef.current) {
    runRef.current = wantsResume && resumeRun
      ? { ...resumeRun, status: "running", events: [] }
      : newRun(mode, level);
  }
  const stableRunRef = runRef as MutableRefObject<RunState>;
  const pausedRef = useRef(false);
  const settledRef = useRef(false);
  const [sceneFailed, setSceneFailed] = useState(false);
  const [sceneMessage, setSceneMessage] = useState("");
  const [hud, setHud] = useState(() => hudFrom(stableRunRef.current));
  const [results, setResults] = useState<Results | null>(null);

  // null berarti masih dikirim. Jawaban untuk permainan sebelumnya diabaikan.
  const [sendResult, setSendResult] = useState<SendResult | null>(null);
  const sendRef = useRef<Promise<SendResult> | null>(null);
  const trackSend = useCallback((sent: Promise<SendResult>) => {
    sendRef.current = sent;
    setSendResult(null);
    void sent.then((result) => { if (sendRef.current === sent) setSendResult(result); });
  }, []);

  const resultTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (resultTimer.current) clearTimeout(resultTimer.current); }, []);

  const finishRun = useCallback((run: RunState) => {
    if (settledRef.current || run.status === "running") return;
    settledRef.current = true;
    // Beri waktu animasi jatuh atau menang sebelum layar hasil muncul.
    resultTimer.current = setTimeout(() => setScreen("result"), 900);
    const summary = summarize(run);
    const outcome = recordRun(summary);
    trackSend(outcome.sent);
    setResults({
      summary,
      earned: outcome.earned,
      bestScore: outcome.save.best.score,
      bestDistance: outcome.save.best.distance,
      newBest: outcome.newBestScore || outcome.newBestDistance,
    });
    clearResumeRun();
    playSound(run.status === "won" ? "win" : "lose");
    if (save.settings.haptics && run.status === "won") success();
    if (save.settings.haptics && run.status === "lost") impact();
  }, [clearResumeRun, playSound, recordRun, save.settings.haptics, trackSend]);

  useEffect(() => {
    if (!wantsResume) clearResumeRun();
  }, [wantsResume, clearResumeRun]);

  useEffect(() => {
    let lastAt = Date.now();
    const ticker = setInterval(() => {
      const run = stableRunRef.current;
      const now = Date.now();
      const dt = Math.min(0.1, Math.max(0, (now - lastAt) / 1000));
      lastAt = now;
      if ((Platform.OS === "web" || sceneFailed) && (run.status !== "running" || !pausedRef.current)) step(run, dt);

      const events = run.events.splice(0);
      if (events.includes("jump")) playSound("jump");
      if (events.includes("coin")) playSound("coin");
      if (events.includes("star")) playSound("star");
      if (events.includes("hit")) {
        playSound("hit");
        if (save.settings.haptics) impact();
      }

      // Only a visible change re-renders the screen; most ticks change nothing on the HUD.
      const next = hudFrom(run);
      setHud((current) => (sameHud(current, next) ? current : next));
      if (run.status !== "running") finishRun(run);
    }, 33);
    return () => clearInterval(ticker);
  }, [finishRun, playSound, save.settings.haptics, sceneFailed, stableRunRef]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active" || stableRunRef.current.status !== "running" || screen !== "running") return;
      pausedRef.current = true;
      setScreen("paused");
      saveResumeRun(stableRunRef.current);
    });
    return () => subscription.remove();
  }, [saveResumeRun, screen, stableRunRef]);

  useEffect(() => () => {
    const run = stableRunRef.current;
    if (run.status === "running") {
      pausedRef.current = true;
      saveResumeRun(run);
    }
  }, [saveResumeRun, stableRunRef]);

  const pause = useCallback(() => {
    if (stableRunRef.current.status !== "running") return;
    pausedRef.current = true;
    stableRunRef.current.events.length = 0;
    saveResumeRun(stableRunRef.current);
    setScreen("paused");
    playSound("tap");
  }, [playSound, saveResumeRun, stableRunRef]);

  const resume = () => {
    if (stableRunRef.current.status !== "running") return;
    pausedRef.current = false;
    setScreen("running");
    playSound("tap");
  };

  const restart = () => {
    const previous = stableRunRef.current;
    const fresh = newRun(previous.mode, previous.level);
    settledRef.current = false;
    pausedRef.current = false;
    runRef.current = fresh;
    setHud(hudFrom(fresh));
    setResults(null);
    setScreen("running");
    clearResumeRun();
    playSound("tap");
  };

  const onSceneFail = useCallback((error: unknown) => {
    setSceneFailed(true);
    setSceneMessage(error ? "Tampilan 3D tidak tersedia di sesi ini; lintasan tetap bisa dimainkan dengan kontrol." : "Tampilan 3D tidak tersedia di sesi ini.");
  }, []);

  const act = useCallback((action: (run: RunState) => void) => {
    const run = stableRunRef.current;
    if (pausedRef.current || run.status !== "running") return;
    action(run);
  }, [stableRunRef]);

  const movePlayerLeft = useCallback(() => act(moveLeft), [act]);
  const movePlayerRight = useCallback(() => act(moveRight), [act]);
  const jumpPlayer = useCallback(() => act(jump), [act]);
  const slidePlayer = useCallback(() => act(slide), [act]);
  const touch = useRef<{ x: number; y: number; done: boolean } | null>(null);
  const onSwipe = (event: GestureResponderEvent) => {
    const start = touch.current;
    if (!start || start.done) return;
    const action = swipeAction(event.nativeEvent.pageX - start.x, event.nativeEvent.pageY - start.y);
    if (!action) return;
    start.done = true;
    if (action === "left") movePlayerLeft();
    else if (action === "right") movePlayerRight();
    else if (action === "slide") slidePlayer();
    else jumpPlayer();
  };

  // Jika 3D tidak pernah mulai bergerak, pindah ke lintasan 2D.
  useEffect(() => {
    if (Platform.OS === "web" || sceneFailed || screen !== "running") return;
    const before = stableRunRef.current.t;
    const watchdog = setTimeout(() => {
      if (!pausedRef.current && stableRunRef.current.t === before) setSceneFailed(true);
    }, 12000); // beri waktu model 3D dimuat di HP yang lambat
    return () => clearTimeout(watchdog);
  }, [sceneFailed, screen, stableRunRef]);

  const goToLobby = () => {
    if (stableRunRef.current.status === "running") saveResumeRun(stableRunRef.current);
    router.replace("/lobby");
  };

  const arena = ARENAS.find((item) => item.id === save.arena) ?? ARENAS[0];
  const poster = posters[arena.id as keyof typeof posters] ?? GAME_ART.candy;
  const progress = hud.target ? Math.min(1, hud.distance / hud.target) : null;
  const elapsed = `${Math.floor(hud.time / 60)}:${String(hud.time % 60).padStart(2, "0")}`;

  return (
    <KeyboardControls onLeft={movePlayerLeft} onRight={movePlayerRight} onJump={jumpPlayer} onSlide={slidePlayer} onPause={pause}>
    <View
      testID="game-screen"
      style={[styles.screen, Platform.OS === "web" ? ({ touchAction: "none", userSelect: "none" } as object) : null]}
      onStartShouldSetResponder={() => screen === "running"}
      onMoveShouldSetResponder={() => screen === "running"}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(event) => { touch.current = { x: event.nativeEvent.pageX, y: event.nativeEvent.pageY, done: false }; }}
      onResponderMove={onSwipe}
      onResponderRelease={onSwipe}
    >
      {sceneFailed && Platform.OS !== "web" ? <Image source={poster} resizeMode="cover" style={styles.poster} /> : (
      <Runner
        runRef={stableRunRef}
        pausedRef={pausedRef}
        arenaId={save.arena}
        characterId={save.character}
        colorId={save.color}
        skinId={save.skin}
        poster={poster}
        style={StyleSheet.absoluteFill}
        onFail={onSceneFail}
      />
      )}
      {sceneFailed ? <Track2D run={stableRunRef.current} characterId={save.character} /> : null}
      <View pointerEvents="box-none" style={[styles.hud, { top: insets.top + 8 }]}>
        <View style={styles.hudTop}>
          <IconButton name="pause.fill" label="Jeda permainan" onPress={pause} />
          <View style={styles.runName}>
            <Text style={styles.runMode}>{MODES.find((item) => item.id === hud.mode)?.name ?? "Lari"}</Text>
            <Text style={styles.runDistance}>{hud.distance.toLocaleString("id-ID")} m</Text>
          </View>
          <GamePanel style={styles.pickups}>
            <View style={styles.pickup}><GameIcon name="dollarsign.circle.fill" size={17} color={GAME_COLORS.yellow} /><Text style={styles.pickupText}>{hud.coins}</Text></View>
            <View style={styles.pickup}><GameIcon name="sparkles" size={16} color={GAME_COLORS.blueLight} /><Text style={styles.pickupText}>{hud.stars}</Text></View>
          </GamePanel>
        </View>
        <View style={styles.progressRow}>
          <Text style={styles.timeText}>{elapsed}</Text>
          {progress === null ? (
            <View style={styles.endlessMark}><GameIcon name="infinity" size={17} color={GAME_COLORS.yellow} /><Text style={styles.smallLabel}>TETAP BERLARI</Text></View>
          ) : (
            <View style={styles.progressTrack} accessibilityLabel={`Progres ${hud.distance} dari ${hud.target} meter`}>
              <View style={[styles.progressFill, { width: `${Math.round(progress * 100)}%` }]} />
            </View>
          )}
        </View>
      </View>

      {screen === "running" && hud.time < 5 ? (
        <View pointerEvents="none" style={[styles.hint, { bottom: Math.max(insets.bottom, 14) + 20 }]}>
          <Text style={styles.hintText}>Geser ← → untuk pindah, ↑ lompat, ↓ meluncur di bawah palang</Text>
        </View>
      ) : null}


      {screen === "paused" ? (
        <View style={styles.scrim}>
          <GamePanel style={styles.dialog}>
            <GameIcon name="pause.fill" size={28} color={GAME_COLORS.yellow} />
            <Text accessibilityRole="header" style={styles.dialogTitle}>Permainan dijeda</Text>
            <Text style={styles.dialogCopy}>{hud.distance.toLocaleString("id-ID")} m sudah ditempuh</Text>
            <CandyButton label="LANJUTKAN LARI" icon="play.fill" tone="yellow" onPress={resume} />
            <CandyButton label="PENGATURAN SUARA" icon="gearshape.fill" tone="glass" onPress={() => router.push("/settings")} />
            <CandyButton label="ULANGI LARI" icon="arrow.clockwise" tone="blue" onPress={restart} />
            <CandyButton label="SIMPAN & KE LOBI" icon="house.fill" tone="glass" onPress={goToLobby} />
          </GamePanel>
        </View>
      ) : null}

      {screen === "result" && results ? (
        <View style={styles.scrim}>
          {results.summary.won || results.newBest ? <Confetti /> : null}
          <GamePanel style={styles.dialog}>
            <GameIcon name={results.summary.won ? "flag.checkered" : "heart.slash.fill"} size={32} color={results.summary.won ? GAME_COLORS.yellow : GAME_COLORS.pink} />
            <Text accessibilityRole="header" style={styles.dialogTitle}>{results.summary.won ? "GARIS FINIS!" : "GAME OVER"}</Text>
            <Text style={styles.dialogCopy}>{MODES.find((item) => item.id === results.summary.mode)?.name ?? "Lari"} · {results.summary.distance.toLocaleString("id-ID")} m</Text>
            <View style={styles.resultScore}>
              <Text style={styles.scoreLabel}>SKOR</Text>
              <Text style={styles.scoreValue}>{results.summary.score.toLocaleString("id-ID")}</Text>
              {results.newBest ? <Text style={styles.bestNotice}>REKOR BARU</Text> : null}
            </View>
            <View style={styles.bestRecords}>
              <BestRecord label="SKOR TERBAIK" value={results.bestScore.toLocaleString("id-ID")} />
              <BestRecord label="JARAK TERBAIK" value={`${results.bestDistance.toLocaleString("id-ID")} m`} />
            </View>
            <View style={styles.resultStats}>
              <ResultStat icon="dollarsign.circle.fill" label="Koin" value={`${results.earned}`} />
              <ResultStat icon="sparkles" label="Bintang" value={`${results.summary.stars}`} />
              <ResultStat icon="arrow.up" label="Lompatan" value={`${results.summary.jumps}`} />
            </View>
            <Text accessibilityLiveRegion="polite" style={styles.dialogCopy}>{sendResult?.message ?? "Mengirim skor…"}</Text>
            {sendResult?.canRetry ? (
              <CandyButton label="KIRIM ULANG SKOR" icon="arrow.clockwise" tone="glass" onPress={() => trackSend(submitRun(save.playerName, results.summary))} />
            ) : null}
            <CandyButton label="MAIN LAGI" icon="arrow.clockwise" tone="yellow" onPress={restart} />
            <CandyButton label="KEMBALI KE LOBI" icon="house.fill" tone="blue" onPress={goToLobby} />
          </GamePanel>
        </View>
      ) : null}
    </View>
    </KeyboardControls>
  );
}

function ResultStat({ icon, label, value }: { icon: "star.fill" | "dollarsign.circle.fill" | "sparkles" | "arrow.up"; label: string; value: string }) {
  return (
    <View style={styles.resultStat}>
      <GameIcon name={icon} size={17} color={GAME_COLORS.yellow} />
      <Text style={styles.resultValue}>{value}</Text>
      <Text style={styles.resultLabel}>{label}</Text>
    </View>
  );
}

function BestRecord({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.bestRecord}>
      <Text style={styles.bestRecordLabel}>{label}</Text>
      <Text style={styles.bestRecordValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  poster: { position: "absolute", width: "100%", height: "100%" },
  hint: { position: "absolute", left: 16, right: 16, alignItems: "center" },
  hintText: { color: "#fff", fontSize: 14, fontWeight: "900", textAlign: "center", backgroundColor: "rgba(9,25,79,0.85)", paddingHorizontal: 14, paddingVertical: 8, borderRadius: 14, overflow: "hidden" },
  screen: { flex: 1, backgroundColor: "#12265f", overflow: "hidden" },
  hud: { position: "absolute", left: 12, right: 12, gap: 8 },
  hudTop: { flexDirection: "row", alignItems: "center", gap: 8 },
  runName: { flex: 1, minWidth: 0 },
  runMode: { color: "#fff0aa", fontSize: 11, fontWeight: "900", letterSpacing: 0.7 },
  runDistance: { color: "#fff", fontSize: 22, lineHeight: 27, fontWeight: "900", fontVariant: ["tabular-nums"] },
  pickups: { minHeight: 48, paddingVertical: 5, paddingHorizontal: 8, flexDirection: "row", alignItems: "center", gap: 9 },
  pickup: { flexDirection: "row", alignItems: "center", gap: 3 },
  pickupText: { color: "#fff", fontSize: 13, fontWeight: "900", fontVariant: ["tabular-nums"] },
  progressRow: { minHeight: 32, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 10, borderRadius: 15, backgroundColor: "rgba(8,20,69,0.78)" },
  timeText: { minWidth: 38, color: "#fff", fontSize: 11, fontWeight: "800", fontVariant: ["tabular-nums"] },
  endlessMark: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5 },
  smallLabel: { color: "#dceaff", fontSize: 9, fontWeight: "900", letterSpacing: 0.6 },
  progressTrack: { flex: 1, height: 8, borderRadius: 5, overflow: "hidden", backgroundColor: "rgba(255,255,255,0.25)" },
  progressFill: { height: "100%", borderRadius: 5, backgroundColor: GAME_COLORS.yellow },
  controls: { position: "absolute", alignSelf: "center", width: "91%", flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  control: { minWidth: 72, minHeight: 72, flex: 1, alignItems: "center", justifyContent: "center", gap: 2, borderRadius: 22, backgroundColor: "rgba(8,20,69,0.84)", borderWidth: 1.5, borderColor: "rgba(221,237,255,0.7)" },
  controlFeatured: { minHeight: 84, backgroundColor: GAME_COLORS.yellow, borderColor: "#fff3a1", transform: [{ translateY: -5 }] },
  controlText: { color: "#fff", fontSize: 10, fontWeight: "900", letterSpacing: 0.5 },
  controlTextFeatured: { color: GAME_COLORS.ink },
  sceneNote: { position: "absolute", left: 22, right: 22, alignItems: "center" },
  sceneNoteText: { color: "#fff", fontSize: 11, lineHeight: 16, textAlign: "center", paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12, backgroundColor: "rgba(8,20,69,0.8)" },
  scrim: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, alignItems: "center", justifyContent: "center", paddingHorizontal: 20, backgroundColor: "rgba(4,12,43,0.78)" },
  dialog: { width: "100%", maxWidth: 390, alignItems: "center", gap: 10, padding: 18, borderColor: "rgba(255,230,121,0.72)" },
  dialogTitle: { color: "#fff", fontSize: 23, lineHeight: 28, fontWeight: "900", textAlign: "center" },
  dialogCopy: { color: "#dceaff", fontSize: 13, lineHeight: 18, fontWeight: "700", textAlign: "center" },
  resultScore: { width: "100%", alignItems: "center", paddingVertical: 8 },
  bestRecords: { width: "100%", flexDirection: "row", justifyContent: "space-between", gap: 8 },
  bestRecord: { flex: 1, minHeight: 55, alignItems: "center", justifyContent: "center", gap: 3, borderRadius: 14, backgroundColor: "rgba(255,255,255,0.08)" },
  bestRecordLabel: { color: "#dceaff", fontSize: 9, fontWeight: "900", letterSpacing: 0.4 },
  bestRecordValue: { color: GAME_COLORS.yellow, fontSize: 15, fontWeight: "900", fontVariant: ["tabular-nums"] },
  scoreLabel: { color: "#ffedab", fontSize: 10, fontWeight: "900", letterSpacing: 1 },
  scoreValue: { color: "#fff", fontSize: 38, lineHeight: 46, fontWeight: "900", fontVariant: ["tabular-nums"] },
  bestNotice: { color: GAME_COLORS.yellow, fontSize: 10, fontWeight: "900", letterSpacing: 1 },
  resultStats: { width: "100%", flexDirection: "row", justifyContent: "space-around", paddingVertical: 5 },
  resultStat: { minWidth: 64, alignItems: "center", gap: 3 },
  resultValue: { color: "#fff", fontSize: 14, fontWeight: "900" },
  resultLabel: { color: "#dceaff", fontSize: 10, fontWeight: "800" },
});