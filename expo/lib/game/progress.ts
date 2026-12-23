// What a finished run does to the player's saved progress: coins, records, statistics, missions and unlocks.
import { ARENAS, CHARACTERS, DAILY_REWARD, LEVEL_COUNT, levelReward, SKINS, type ModeId } from "./config";
import type { RunSummary } from "./sim";

export type Settings = { music: boolean; sfx: boolean; musicVol: number; sfxVol: number; haptics: boolean };

export type Save = {
  /** The name shown on the shared leaderboard; empty until the player saves one. */
  playerName: string;
  coins: number;
  stars: number;
  character: string;
  skin: string;
  color: string;
  arena: string;
  mode: ModeId;
  ownedCharacters: string[];
  ownedSkins: string[];
  ownedArenas: string[];
  /** The highest level open to play, 1 to LEVEL_COUNT; LEVEL_COUNT + 1 once all are finished. */
  levelReached: number;
  best: { score: number; distance: number };
  stats: {
    runs: number;
    distance: number;
    coins: number;
    stars: number;
    jumps: number;
    hits: number;
    time: number;
    wins: number;
    dailyWins: number;
  };
  claimed: string[];
  daily: { date: string; done: boolean };
  history: (RunSummary & { at: number })[];
  settings: Settings;
};

export const defaultSave: Save = {
  playerName: "",
  coins: 0,
  stars: 0,
  character: "dash",
  skin: "klasik",
  color: "asli",
  arena: "candy",
  mode: "endless",
  ownedCharacters: ["dash"],
  ownedSkins: ["klasik"],
  ownedArenas: ["candy"],
  levelReached: 1,
  best: { score: 0, distance: 0 },
  stats: { runs: 0, distance: 0, coins: 0, stars: 0, jumps: 0, hits: 0, time: 0, wins: 0, dailyWins: 0 },
  claimed: [],
  daily: { date: "", done: false },
  history: [],
  settings: { music: true, sfx: true, musicVol: 6, sfxVol: 8, haptics: true },
};

export type RunOutcome = {
  save: Save;
  /** Coins added to the wallet: those picked up plus any prize. */
  earned: number;
  bonus: number;
  newBestScore: boolean;
  newBestDistance: boolean;
};

export function applyRun(save: Save, r: RunSummary, today: string, now: number): RunOutcome {
  let bonus = 0;
  let levelReached = save.levelReached;
  let daily = save.daily.date === today ? save.daily : { date: today, done: false };
  let dailyWins = save.stats.dailyWins;
  if (r.won && r.mode === "level") {
    bonus += levelReward(r.level);
    levelReached = Math.min(LEVEL_COUNT + 1, Math.max(levelReached, r.level + 1));
  }
  if (r.won && r.mode === "daily") {
    // The daily prize is paid once a day; the track can still be replayed.
    if (!daily.done) {
      bonus += DAILY_REWARD;
      dailyWins++;
    }
    daily = { date: today, done: true };
  }
  const earned = r.coins + bonus;
  const next: Save = {
    ...save,
    coins: save.coins + earned,
    stars: save.stars + r.stars,
    levelReached,
    daily,
    best: {
      score: Math.max(save.best.score, r.score),
      distance: Math.max(save.best.distance, r.distance),
    },
    stats: {
      runs: save.stats.runs + 1,
      distance: save.stats.distance + r.distance,
      coins: save.stats.coins + r.coins,
      stars: save.stats.stars + r.stars,
      jumps: save.stats.jumps + r.jumps,
      hits: save.stats.hits + r.hits,
      time: save.stats.time + r.time,
      wins: save.stats.wins + (r.won ? 1 : 0),
      dailyWins,
    },
    history: [{ ...r, at: now }, ...save.history].slice(0, 20),
  };
  return {
    save: next,
    earned,
    bonus,
    newBestScore: r.score > save.best.score,
    newBestDistance: r.distance > save.best.distance,
  };
}

export type Mission = { id: string; title: string; target: number; reward: number; value: (s: Save) => number };

export const MISSIONS: Mission[] = [
  { id: "runs10", title: "Main 10 kali", target: 10, reward: 50, value: (s) => s.stats.runs },
  { id: "jump50", title: "Lompat 50 kali", target: 50, reward: 60, value: (s) => s.stats.jumps },
  { id: "coins100", title: "Kumpulkan 100 koin", target: 100, reward: 80, value: (s) => s.stats.coins },
  { id: "run1k", title: "Lari total 1.000 m", target: 1000, reward: 100, value: (s) => s.stats.distance },
  { id: "daily1", title: "Selesaikan Daily Challenge", target: 1, reward: 100, value: (s) => s.stats.dailyWins },
  { id: "far500", title: "Capai 500 m dalam sekali lari", target: 500, reward: 120, value: (s) => s.best.distance },
  { id: "stars10", title: "Kumpulkan 10 bintang", target: 10, reward: 150, value: (s) => s.stats.stars },
  { id: "level3", title: "Selesaikan Level 3", target: 3, reward: 150, value: (s) => s.levelReached - 1 },
  { id: "coins1000", title: "Kumpulkan 1.000 koin", target: 1000, reward: 400, value: (s) => s.stats.coins },
  { id: "far1500", title: "Capai 1.500 m dalam sekali lari", target: 1500, reward: 400, value: (s) => s.best.distance },
  { id: "run10k", title: "Lari total 10.000 m", target: 10000, reward: 500, value: (s) => s.stats.distance },
  { id: "level10", title: "Tamatkan semua level", target: 10, reward: 800, value: (s) => s.levelReached - 1 },
];

export type MissionState = "progress" | "ready" | "claimed";
export function missionState(save: Save, m: Mission): MissionState {
  if (save.claimed.includes(m.id)) return "claimed";
  return m.value(save) >= m.target ? "ready" : "progress";
}

/** Pays a finished mission once; null when it is not finished or already paid. */
export function claimMission(save: Save, id: string): Save | null {
  const m = MISSIONS.find((x) => x.id === id);
  if (!m || missionState(save, m) !== "ready") return null;
  return { ...save, coins: save.coins + m.reward, claimed: [...save.claimed, id] };
}

export type ShopKind = "character" | "skin" | "arena";
const SHOP = {
  character: { items: CHARACTERS, owned: "ownedCharacters", pick: "character" },
  skin: { items: SKINS, owned: "ownedSkins", pick: "skin" },
  arena: { items: ARENAS, owned: "ownedArenas", pick: "arena" },
} as const;

export function owns(save: Save, kind: ShopKind, id: string): boolean {
  return save[SHOP[kind].owned].includes(id);
}

/** Unlocks an item with coins and puts it on; null when it is unknown, owned or unaffordable. */
export function buy(save: Save, kind: ShopKind, id: string): Save | null {
  const shop = SHOP[kind];
  const item = shop.items.find((x) => x.id === id);
  if (!item || owns(save, kind, id)) return null;
  if (save.coins < item.cost) return null;
  return { ...save, coins: save.coins - item.cost, [shop.owned]: [...save[shop.owned], id], [shop.pick]: id };
}

/** Puts on an item the player owns; null when they do not own it. */
export function choose(save: Save, kind: ShopKind, id: string): Save | null {
  if (!owns(save, kind, id)) return null;
  return { ...save, [SHOP[kind].pick]: id };
}

/** The player's level on the lobby card: one per 1,000 m run in total. */
export function playerLevel(save: Save): number {
  return 1 + Math.floor(save.stats.distance / 1000);
}
