// The run itself: lanes, jumping, the track that is generated ahead, collisions, and how each mode ends.
// Plain TypeScript, no React and no three, so the rules can be tested without a phone.
import { DAILY_TARGET, LANE_W, levelSpeed, levelTarget, type ModeId } from "./config";

export type Kind = "coin" | "star" | "barrier" | "trap" | "roller" | "hammer" | "gate";
export type Entity = { id: number; kind: Kind; lane: number; z: number; y: number; phase: number; gone: boolean };
export type RunEvent = "move" | "jump" | "slide" | "coin" | "star" | "hit" | "lose" | "win";

export type RunState = {
  /** ID permainan yang terdaftar di server untuk papan peringkat. */
  ticket?: string;
  mode: ModeId;
  level: number;
  rng: number;
  status: "running" | "lost" | "won";
  /** Seconds played. */
  t: number;
  /** Seconds since the run ended, for the ending animation. */
  endT: number;
  distance: number;
  speed: number;
  lane: number;
  x: number;
  y: number;
  vy: number;
  grounded: boolean;
  /** Sisa detik meluncur, serta sisa detik dan arah gerakan pindah jalur. */
  slide: number;
  dodge: number;
  dodgeDir: number;
  hearts: number;
  invuln: number;
  coins: number;
  stars: number;
  jumps: number;
  hits: number;
  /** Metres to the finish line, or null when the run has none. */
  target: number | null;
  nextRow: number;
  lastStar: number;
  nextId: number;
  entities: Entity[];
  events: RunEvent[];
};

export const JUMP_V = 8.5;
export const GRAVITY = 24;
export const SLIDE_TIME = 0.7;
export const DODGE_TIME = 0.3;
const DIVE_V = 12;
export const ROLLER_SPEED = 6;
const HAMMER_RATE = 2.2;
const HAMMER_REACH = LANE_W * 1.05;
const MOVE_SPEED = 13;
const HIT_DEPTH = 0.55;
const SPAWN_AHEAD = 70;
const CLEAR_START = 26;

/** Where a swinging hammer's head is across the track, in metres from the centre, at run time `t`. */
export function hammerX(e: Entity, t: number): number {
  return Math.sin(e.phase + t * HAMMER_RATE) * HAMMER_REACH;
}

function rnd(s: RunState): number {
  s.rng = (s.rng + 0x6d2b79f5) | 0;
  let t = Math.imul(s.rng ^ (s.rng >>> 15), 1 | s.rng);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function dateKey(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** The same track for everyone on the same day. */
export function dailySeed(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  return h | 0;
}

export function createRun(opts: { mode: ModeId; level?: number; seed: number }): RunState {
  const level = opts.level ?? 1;
  const s: RunState = {
    mode: opts.mode,
    level,
    rng: opts.seed | 0,
    status: "running",
    t: 0,
    endT: 0,
    distance: 0,
    speed: 0,
    lane: 0,
    x: 0,
    y: 0,
    vy: 0,
    grounded: true,
    slide: 0,
    dodge: 0,
    dodgeDir: 0,
    hearts: 1,
    invuln: 0,
    coins: 0,
    stars: 0,
    jumps: 0,
    hits: 0,
    target: opts.mode === "level" ? levelTarget(level) : opts.mode === "daily" ? DAILY_TARGET : null,
    nextRow: CLEAR_START,
    lastStar: 0,
    nextId: 1,
    entities: [],
    events: [],
  };
  s.speed = speedOf(s);
  return s;
}

/** Metres per second right now: endless speeds up, a level and the daily track hold one pace. */
export function speedOf(s: RunState): number {
  if (s.mode === "endless") return 10 + 13 * Math.min(1, s.distance / 1500);
  if (s.mode === "level") return levelSpeed(s.level);
  return 14;
}

function difficultyAt(s: RunState, z: number): number {
  if (s.mode === "endless") return Math.min(1, z / 1200);
  if (s.mode === "level") return Math.min(1, 0.1 + s.level * 0.08);
  return 0.55;
}

function add(s: RunState, kind: Kind, lane: number, z: number, y = 0): void {
  s.entities.push({ id: s.nextId++, kind, lane, z, y, phase: rnd(s) * Math.PI * 2, gone: false });
}

function coinLine(s: RunState, lane: number, z: number): void {
  for (let i = 0; i < 5; i++) add(s, "coin", lane, z + i * 1.5, 0.7);
}

/** One row of the track. Every row leaves a way through: a free lane, or something low enough to jump. */
function spawnRow(s: RunState, z: number): void {
  const d = difficultyAt(s, z);
  const lanes = [-1, 0, 1];
  for (let i = 2; i > 0; i--) {
    const j = Math.floor(rnd(s) * (i + 1));
    const tmp = lanes[i];
    lanes[i] = lanes[j];
    lanes[j] = tmp;
  }
  if (z - s.lastStar > 130 && rnd(s) < 0.5) {
    add(s, "star", lanes[0], z, 0.9);
    s.lastStar = z;
    return;
  }
  // Palang tinggi: tidak bisa dilompati, lewati dengan meluncur atau pindah jalur.
  if (rnd(s) < 0.18) {
    add(s, "gate", lanes[0], z);
    if (d > 0.4) add(s, "gate", lanes[1], z);
    coinLine(s, lanes[2], z - 3);
    return;
  }
  const r = rnd(s);
  if (r < 0.24 - d * 0.1) {
    coinLine(s, lanes[0], z);
  } else if (r < 0.46) {
    add(s, "barrier", lanes[0], z);
    coinLine(s, lanes[1], z - 3);
  } else if (r < 0.62) {
    add(s, "barrier", lanes[0], z);
    add(s, "barrier", lanes[1], z);
    if (d > 0.5 && rnd(s) < 0.4) add(s, "barrier", lanes[2], z);
    else coinLine(s, lanes[2], z - 3);
  } else if (r < 0.76) {
    add(s, "trap", lanes[0], z);
    if (d > 0.3) add(s, "trap", lanes[1], z);
    coinLine(s, lanes[2], z - 3);
  } else if (r < 0.9 || d < 0.15) {
    add(s, "roller", lanes[0], z + 14);
    if (d > 0.6) add(s, "roller", lanes[1], z + 14);
  } else {
    add(s, "hammer", 0, z);
  }
}

function hurt(s: RunState, e: Entity): void {
  e.gone = true;
  s.hits++;
  s.events.push("hit");
  s.hearts--;
  if (s.hearts <= 0) {
    s.status = "lost";
    s.events.push("lose");
  } else {
    s.invuln = 1.2;
  }
}

function tick(s: RunState, h: number): void {
  s.t += h;
  s.speed = speedOf(s);
  s.distance += s.speed * h;
  if (s.invuln > 0) s.invuln -= h;

  const dx = s.lane * LANE_W - s.x;
  const reach = MOVE_SPEED * h;
  s.x += Math.max(-reach, Math.min(reach, dx));
  if (s.dodge > 0) s.dodge = Math.max(0, s.dodge - h);
  // Waktu meluncur baru berkurang setelah kaki menyentuh tanah.
  if (s.slide > 0 && s.grounded) s.slide = Math.max(0, s.slide - h);

  if (!s.grounded) {
    s.vy -= GRAVITY * h;
    s.y += s.vy * h;
    if (s.y <= 0) {
      s.y = 0;
      s.vy = 0;
      s.grounded = true;
    }
  }

  const gap = Math.max(10, Math.min(20, s.speed * 0.95));
  while (s.nextRow < s.distance + SPAWN_AHEAD) {
    if (s.target == null || s.nextRow < s.target - 12) spawnRow(s, s.nextRow);
    s.nextRow += gap;
  }

  for (let i = s.entities.length - 1; i >= 0; i--) {
    const e = s.entities[i];
    let rel = e.z - s.distance;
    if (e.kind === "roller" && rel < 45) {
      e.z -= ROLLER_SPEED * h;
      rel = e.z - s.distance;
    }
    if (rel < -6) {
      s.entities.splice(i, 1);
      continue;
    }
    if (e.gone || Math.abs(rel) > HIT_DEPTH) continue;
    const side = Math.abs(e.lane * LANE_W - s.x);
    if (e.kind === "coin" || e.kind === "star") {
      if (side < 0.8 && Math.abs(e.y - (s.y + 0.6)) < 1) {
        e.gone = true;
        if (e.kind === "coin") s.coins++;
        else s.stars++;
        s.events.push(e.kind);
      }
      continue;
    }
    if (s.invuln > 0) continue;
    if (e.kind === "barrier" && side < 0.75 && s.y < 0.7) hurt(s, e);
    else if (e.kind === "trap" && side < 0.7 && s.y < 0.45) hurt(s, e);
    else if (e.kind === "roller" && side < 0.8 && s.y < 1.1) hurt(s, e);
    else if (e.kind === "gate" && side < 0.75 && !(s.slide > 0 && s.grounded)) hurt(s, e);
    else if (e.kind === "hammer" && Math.abs(hammerX(e, s.t) - s.x) < 0.85 && s.y < 1.4) hurt(s, e);
    if (s.status !== "running") return;
  }

  if (s.target != null && s.distance >= s.target) {
    s.status = "won";
    s.events.push("win");
  }
}

/** Advances the run by `dt` seconds in small fixed steps, so nothing is skipped at speed. */
export function step(s: RunState, dt: number): void {
  let left = Math.min(dt, 0.1);
  if (s.status !== "running") {
    s.endT += left;
    if (s.y > 0) {
      s.vy -= GRAVITY * left;
      s.y = Math.max(0, s.y + s.vy * left);
    }
    return;
  }
  while (left > 1e-6 && s.status === "running") {
    const h = Math.min(left, 1 / 90);
    tick(s, h);
    left -= h;
  }
}

export function moveLeft(s: RunState): void {
  if (s.status !== "running" || s.lane <= -1) return;
  s.lane--;
  s.dodge = DODGE_TIME;
  s.dodgeDir = -1;
  s.events.push("move");
}
export function moveRight(s: RunState): void {
  if (s.status !== "running" || s.lane >= 1) return;
  s.lane++;
  s.dodge = DODGE_TIME;
  s.dodgeDir = 1;
  s.events.push("move");
}
export function jump(s: RunState): void {
  if (s.status !== "running" || !s.grounded) return;
  s.slide = 0;
  s.vy = JUMP_V;
  s.grounded = false;
  s.jumps++;
  s.events.push("jump");
}

export function slide(s: RunState): void {
  if (s.status !== "running" || s.slide > 0) return;
  if (!s.grounded) s.vy = Math.min(s.vy, -DIVE_V);
  s.slide = SLIDE_TIME;
  s.events.push("slide");
}

export type SwipeAction = "left" | "right" | "jump" | "slide";

/** A deliberate horizontal swipe changes one lane; an upward swipe jumps, a downward one slides. */
export function swipeAction(translationX: number, translationY: number): SwipeAction | null {
  const x = Math.abs(translationX);
  const y = Math.abs(translationY);
  if (Math.max(x, y) < 30) return null;
  if (x >= y) return translationX < 0 ? "left" : "right";
  return translationY < 0 ? "jump" : "slide";
}

/** Score: a point per metre, 10 per coin and 50 per star. */
export function scoreOf(s: RunState): number {
  return Math.floor(s.distance) + s.coins * 10 + s.stars * 50;
}

export type RunSummary = {
  ticket?: string;
  mode: ModeId;
  level: number;
  score: number;
  distance: number;
  time: number;
  coins: number;
  stars: number;
  jumps: number;
  hits: number;
  won: boolean;
};

export function summarize(s: RunState): RunSummary {
  return {
    ticket: s.ticket,
    mode: s.mode,
    level: s.level,
    score: scoreOf(s),
    distance: Math.floor(s.distance),
    time: Math.floor(s.t),
    coins: s.coins,
    stars: s.stars,
    jumps: s.jumps,
    hits: s.hits,
    won: s.status === "won",
  };
}
