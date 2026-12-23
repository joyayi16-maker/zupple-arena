import { submitRun, type SendResult } from "./leaderboard";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { setAudioModeAsync, useAudioPlayer, type AudioPlayer } from "expo-audio";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type PropsWithChildren } from "react";

import { setHapticsEnabled } from "@/lib/haptics";

import { ARENAS, CHARACTERS, COLORS, MODES, SKINS, type ModeId } from "./config";
import { applyRun, claimMission as claimMissionSave, defaultSave, type RunOutcome, type Save, type Settings } from "./progress";
import { dateKey, type RunState, type RunSummary } from "./sim";

const SAVE_KEY = "zupplo.save.v1";
const RUN_KEY = "zupplo.paused-run.v1";
type SoundName = "tap" | "jump" | "coin" | "star" | "hit" | "lose" | "win";
type SaveRecipe = (current: Save) => Save;

type GameContextValue = {
  save: Save;
  resumeRun: RunState | null;
  ready: boolean;
  update: (recipe: SaveRecipe) => Save;
  recordRun: (run: RunSummary) => RunOutcome & { sent: Promise<SendResult> };
  saveResumeRun: (run: RunState) => void;
  clearResumeRun: () => void;
  claimMission: (id: string) => boolean;
  setSettings: (settings: Partial<Settings>) => void;
  playSound: (name: SoundName) => void;
};

const GameContext = createContext<GameContextValue | null>(null);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function nonNegative(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? Math.max(0, value) : fallback;
}

function safeSave(raw: string | null): Save {
  if (!raw) return defaultSave;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return defaultSave;
    const value = parsed as Partial<Save>;
    const ownedCharacters = Array.isArray(value.ownedCharacters)
      ? value.ownedCharacters.filter((id): id is string => CHARACTERS.some((item) => item.id === id))
      : defaultSave.ownedCharacters;
    const ownedSkins = Array.isArray(value.ownedSkins)
      ? value.ownedSkins.filter((id): id is string => SKINS.some((item) => item.id === id))
      : defaultSave.ownedSkins;
    const ownedArenas = Array.isArray(value.ownedArenas)
      ? value.ownedArenas.filter((id): id is string => ARENAS.some((item) => item.id === id))
      : defaultSave.ownedArenas;
    const claimed = Array.isArray(value.claimed) ? value.claimed.filter((id): id is string => typeof id === "string") : [];
    const mode: ModeId = MODES.some((item) => item.id === value.mode) ? value.mode as ModeId : defaultSave.mode;
    const character = ownedCharacters.includes(value.character ?? "") ? value.character! : defaultSave.character;
    const skin = ownedSkins.includes(value.skin ?? "") ? value.skin! : defaultSave.skin;
    const arena = ownedArenas.includes(value.arena ?? "") ? value.arena! : defaultSave.arena;
    const color = COLORS.some((item) => item.id === value.color) ? value.color! : defaultSave.color;
    const history = Array.isArray(value.history)
      ? value.history.filter((item): item is RunSummary & { at: number } =>
        isRecord(item) && typeof item.at === "number" && MODES.some((modeItem) => modeItem.id === item.mode) &&
        typeof item.score === "number" && typeof item.distance === "number" && typeof item.coins === "number" &&
        typeof item.stars === "number" && typeof item.time === "number" && typeof item.won === "boolean")
        .slice(0, 20)
      : [];
    const statsValue: Record<string, unknown> = isRecord(value.stats) ? value.stats : {};
    const bestValue: Record<string, unknown> = isRecord(value.best) ? value.best : {};
    const settingsValue: Record<string, unknown> = isRecord(value.settings) ? value.settings : {};
    return {
      ...defaultSave,
      ...value,
      playerName: typeof value.playerName === "string" ? value.playerName.slice(0, 16) : "",
      coins: nonNegative(value.coins, defaultSave.coins),
      stars: nonNegative(value.stars, defaultSave.stars),
      character,
      skin,
      color,
      arena,
      mode,
      ownedCharacters: ownedCharacters.includes("dash") ? ownedCharacters : ["dash", ...ownedCharacters],
      ownedSkins: ownedSkins.includes("klasik") ? ownedSkins : ["klasik", ...ownedSkins],
      ownedArenas: ownedArenas.includes("candy") ? ownedArenas : ["candy", ...ownedArenas],
      levelReached: Math.max(1, Math.min(11, Math.floor(nonNegative(value.levelReached, 1)))),
      best: {
        score: nonNegative(bestValue.score, 0),
        distance: nonNegative(bestValue.distance, 0),
      },
      stats: {
        runs: nonNegative(statsValue.runs, 0),
        distance: nonNegative(statsValue.distance, 0),
        coins: nonNegative(statsValue.coins, 0),
        stars: nonNegative(statsValue.stars, 0),
        jumps: nonNegative(statsValue.jumps, 0),
        hits: nonNegative(statsValue.hits, 0),
        time: nonNegative(statsValue.time, 0),
        wins: nonNegative(statsValue.wins, 0),
        dailyWins: nonNegative(statsValue.dailyWins, 0),
      },
      settings: {
        music: typeof settingsValue.music === "boolean" ? settingsValue.music : defaultSave.settings.music,
        sfx: typeof settingsValue.sfx === "boolean" ? settingsValue.sfx : defaultSave.settings.sfx,
        musicVol: Math.max(0, Math.min(10, Math.round(nonNegative(settingsValue.musicVol, defaultSave.settings.musicVol)))),
        sfxVol: Math.max(0, Math.min(10, Math.round(nonNegative(settingsValue.sfxVol, defaultSave.settings.sfxVol)))),
        haptics: typeof settingsValue.haptics === "boolean" ? settingsValue.haptics : defaultSave.settings.haptics,
      },
      claimed,
      daily: isRecord(value.daily) && typeof value.daily.date === "string" && typeof value.daily.done === "boolean"
        ? { date: value.daily.date, done: value.daily.done }
        : defaultSave.daily,
      history,
    };
  } catch {
    return defaultSave;
  }
}

function safeRun(raw: string | null): RunState | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || !Array.isArray(parsed.entities) || !MODES.some((mode) => mode.id === parsed.mode)) return null;
    if (parsed.status !== "running" || typeof parsed.distance !== "number" || typeof parsed.t !== "number") return null;
    return {
      ...parsed,
      status: "running",
      entities: parsed.entities.filter((entity) => isRecord(entity) && typeof entity.id === "number"),
      events: [],
    } as unknown as RunState;
  } catch {
    return null;
  }
}

export function GameProvider({ children }: PropsWithChildren) {
  const [save, setSave] = useState(defaultSave);
  const [resumeRun, setResumeRun] = useState<RunState | null>(null);
  const [ready, setReady] = useState(false);
  const saveRef = useRef<Save>(defaultSave);
  const readyRef = useRef(false);

  const music = useAudioPlayer(require("../../assets/sfx/music.wav"));
  const effects = {
    tap: useAudioPlayer(require("../../assets/sfx/tap.wav")),
    jump: useAudioPlayer(require("../../assets/sfx/jump.wav")),
    coin: useAudioPlayer(require("../../assets/sfx/coin.wav")),
    star: useAudioPlayer(require("../../assets/sfx/star.wav")),
    hit: useAudioPlayer(require("../../assets/sfx/hit.wav")),
    lose: useAudioPlayer(require("../../assets/sfx/lose.wav")),
    win: useAudioPlayer(require("../../assets/sfx/win.wav")),
  } satisfies Record<SoundName, AudioPlayer>;
  const soundEffects = useMemo(() => effects, [effects.tap, effects.jump, effects.coin, effects.star, effects.hit, effects.lose, effects.win]);

  useEffect(() => {
    void setAudioModeAsync({ playsInSilentMode: true }).catch(() => undefined);
    Promise.all([AsyncStorage.getItem(SAVE_KEY), AsyncStorage.getItem(RUN_KEY)])
      .then(([rawSave, rawRun]) => {
        const restored = safeSave(rawSave);
        saveRef.current = restored;
        setSave(restored);
        setHapticsEnabled(restored.settings.haptics);
        setResumeRun(safeRun(rawRun));
      })
      .catch(() => undefined)
      .finally(() => {
        readyRef.current = true;
        setReady(true);
      });
  }, []);

  useEffect(() => {
    music.loop = true;
    music.volume = save.settings.music ? save.settings.musicVol / 10 : 0;
    if (!save.settings.music) music.pause();
  }, [music, save.settings.music, save.settings.musicVol]);

  useEffect(() => {
    for (const player of Object.values(soundEffects)) {
      player.volume = save.settings.sfx ? save.settings.sfxVol / 10 : 0;
    }
  }, [save.settings.sfx, save.settings.sfxVol, soundEffects]);

  const update = useCallback((recipe: SaveRecipe) => {
    if (!readyRef.current) return saveRef.current;
    const next = recipe(saveRef.current);
    saveRef.current = next;
    setSave(next);
    void AsyncStorage.setItem(SAVE_KEY, JSON.stringify(next)).catch(() => undefined);
    return next;
  }, []);

  const saveResumeRun = useCallback((run: RunState) => {
    const snapshot = { ...run, events: [] };
    setResumeRun(snapshot);
    void AsyncStorage.setItem(RUN_KEY, JSON.stringify(snapshot)).catch(() => undefined);
  }, []);

  const clearResumeRun = useCallback(() => {
    setResumeRun(null);
    void AsyncStorage.removeItem(RUN_KEY).catch(() => undefined);
  }, []);

  const startMusic = useCallback(() => {
    if (!saveRef.current.settings.music) return;
    music.loop = true;
    music.volume = saveRef.current.settings.musicVol / 10;
    if (!music.playing) music.play();
  }, [music]);

  const playSound = useCallback((name: SoundName) => {
    startMusic();
    if (!saveRef.current.settings.sfx) return;
    const player = soundEffects[name];
    player.volume = saveRef.current.settings.sfxVol / 10;
    void player.seekTo(0).then(() => player.play()).catch(() => undefined);
  }, [soundEffects, startMusic]);

  const recordRun = useCallback((run: RunSummary) => {
    const outcome = applyRun(saveRef.current, run, dateKey(new Date()), Date.now());
    update(() => outcome.save);
    // Hanya hasil permainan ini yang dikirim; server memeriksanya.
    const sent = submitRun(outcome.save.playerName, run);
    return { ...outcome, sent };
  }, [update]);

  const claimMission = useCallback((id: string) => {
    const current = saveRef.current;
    const claimed = claimMissionSave(current, id);
    if (!claimed) return false;
    update(() => claimed);
    return true;
  }, [update]);

  const setSettings = useCallback((settings: Partial<Settings>) => {
    const next = update((current) => ({ ...current, settings: { ...current.settings, ...settings } }));
    if (typeof settings.haptics === "boolean") setHapticsEnabled(settings.haptics);
    if (settings.music === false) music.pause();
    if (settings.music === true && readyRef.current && next.settings.music) {
      music.loop = true;
      music.volume = next.settings.musicVol / 10;
      if (!music.playing) music.play();
    }
  }, [update, music]);

  const value = useMemo(() => ({
    save,
    resumeRun,
    ready,
    update,
    recordRun,
    saveResumeRun,
    clearResumeRun,
    claimMission,
    setSettings,
    playSound,
  }), [save, resumeRun, ready, update, recordRun, saveResumeRun, clearResumeRun, claimMission, setSettings, playSound]);
  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame() {
  const context = useContext(GameContext);
  if (!context) throw new Error("useGame must be used inside GameProvider");
  return context;
}