// The game's fixed content: modes, characters, skins, colours, arenas and level targets. No React, no three.

/** Width of one lane in metres; lanes are -1, 0 and 1. */
export const LANE_W = 1.6;

export type ModeId = "endless" | "level" | "daily";

export const MODES: { id: ModeId; name: string; blurb: string }[] = [
  { id: "endless", name: "Lari Tanpa Batas", blurb: "Terus berlari, makin jauh makin cepat" },
  { id: "level", name: "Tantangan Level", blurb: "Capai garis finis dan buka lintasan berikutnya" },
  { id: "daily", name: "Tantangan Harian", blurb: "Lintasan baru yang berganti setiap hari" },
];

export function modeName(id: ModeId): string {
  return MODES.find((m) => m.id === id)?.name ?? id;
}

export type HeadKind = "cap" | "cat" | "bunny" | "antenna";

export type CharacterDef = {
  id: string;
  name: string;
  trait: string;
  cost: number;
  outfit: string;
  skinTone: string;
  head: HeadKind;
  headColor: string;
};

export const CHARACTERS: CharacterDef[] = [
  { id: "dash", name: "Finn", trait: "Si penjelajah alam", cost: 0, outfit: "#6f7f4f", skinTone: "#f6c9a4", head: "cap", headColor: "#6f7f4f" },
  { id: "mimi", name: "Milo", trait: "Bocah bertopi katak", cost: 300, outfit: "#5d8a4a", skinTone: "#f8d2b8", head: "cat", headColor: "#7f9a5f" },
  { id: "lala", name: "Teto", trait: "Si kuncir bor merah", cost: 600, outfit: "#d9365a", skinTone: "#f8d2b8", head: "bunny", headColor: "#e8415f" },
  { id: "kiko", name: "Kiko", trait: "Kucing oren bergaya", cost: 1000, outfit: "#1f1d1c", skinTone: "#f4a24e", head: "cat", headColor: "#e8873a" },
];

export type SkinDef = { id: string; name: string; detail: string; cost: number };

export const SKINS: SkinDef[] = [
  { id: "klasik", name: "Klasik", detail: "Tampilan asli", cost: 0 },
  { id: "syal", name: "Syal Angin", detail: "Syal yang berkibar", cost: 200 },
  { id: "jubah", name: "Jubah Pahlawan", detail: "Jubah di punggung", cost: 400 },
  { id: "mahkota", name: "Mahkota Raja", detail: "Mahkota emas", cost: 800 },
];

/** `hex: null` keeps the character's own outfit colour. */
export const COLORS: { id: string; name: string; hex: string | null }[] = [
  { id: "asli", name: "Asli", hex: null },
  { id: "merah", name: "Merah", hex: "#e5372c" },
  { id: "jingga", name: "Jingga", hex: "#ff8a1f" },
  { id: "kuning", name: "Kuning", hex: "#ffc400" },
  { id: "hijau", name: "Hijau", hex: "#2fbf5b" },
  { id: "biru", name: "Biru", hex: "#2b8cff" },
  { id: "ungu", name: "Ungu", hex: "#8a5cf5" },
  { id: "pink", name: "Pink", hex: "#ff5fa2" },
];

export type ArenaDef = {
  id: string;
  name: string;
  detail: string;
  cost: number;
  look: { zenith: string; horizon: string; ground: string; sun: string; sunElevation: number; haze: number };
  tileA: string;
  tileB: string;
  railA: string;
  railB: string;
  sceneryA: string;
  sceneryB: string;
  hazard: string;
};

export const ARENAS: ArenaDef[] = [
  {
    id: "candy",
    name: "Candy Land",
    detail: "Negeri permen dan lolipop",
    cost: 0,
    look: { zenith: "#2f8fe8", horizon: "#cfeaff", ground: "#9ed98a", sun: "#fff1d6", sunElevation: 50, haze: 0.3 },
    tileA: "#ff8fc4",
    tileB: "#7fe0c6",
    railA: "#e8344e",
    railB: "#ffffff",
    sceneryA: "#b05ce6",
    sceneryB: "#ff9d2e",
    hazard: "#6a2fb8",
  },
  {
    id: "jelly",
    name: "Jelly Lagoon",
    detail: "Laguna jeli saat senja",
    cost: 500,
    look: { zenith: "#3a7fd6", horizon: "#ffc98a", ground: "#3fd0c4", sun: "#ffb46e", sunElevation: 18, haze: 0.4 },
    tileA: "#ffd84a",
    tileB: "#57d8cf",
    railA: "#ff6b8b",
    railB: "#ffffff",
    sceneryA: "#34b56a",
    sceneryB: "#ff7ab0",
    hazard: "#1f6f8f",
  },
  {
    id: "night",
    name: "Moonlight Castle",
    detail: "Kastel cokelat di bawah bulan",
    cost: 1200,
    look: { zenith: "#1a1550", horizon: "#6a4fc0", ground: "#3a2a6a", sun: "#cfd8ff", sunElevation: 55, haze: 0.45 },
    tileA: "#efe6ff",
    tileB: "#b79cf2",
    railA: "#ffd24a",
    railB: "#6b3a1e",
    sceneryA: "#6b3a1e",
    sceneryB: "#f4e9d8",
    hazard: "#ff5a7a",
  },
];

export function arenaById(id: string): ArenaDef {
  return ARENAS.find((a) => a.id === id) ?? ARENAS[0];
}
export function characterById(id: string): CharacterDef {
  return CHARACTERS.find((c) => c.id === id) ?? CHARACTERS[0];
}

export const LEVEL_COUNT = 10;
/** Metres to the finish line of a level. */
export function levelTarget(level: number): number {
  return 200 + 60 * (level - 1);
}
/** Running speed of a level in metres per second. */
export function levelSpeed(level: number): number {
  return 10 + 0.95 * (level - 1);
}
/** Coins paid for finishing a level. */
export function levelReward(level: number): number {
  return 50 + 10 * level;
}

export const DAILY_TARGET = 500;
export const DAILY_REWARD = 150;
