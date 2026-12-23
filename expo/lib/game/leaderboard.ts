// Papan peringkat bersama: aturan nama, akun pemain, serta membaca dan mengirim rekor.
import { describeError } from "@/lib/error-message";
import { supabase } from "@/lib/supabase";

export { cleanPlayerName, NAME_MAX, NAME_MIN } from "./player-name";

export type Board = "score" | "distance";
export type LeaderboardEntry = { rank: number; name: string; score: number; distance: number; isMe: boolean };
export type Leaderboard = { entries: LeaderboardEntry[]; me: LeaderboardEntry | null };

export function isBackendAvailable(): boolean {
  return Boolean(process.env.EXPO_PUBLIC_SUPABASE_URL && process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
}

/** Pemain tamu mendapat akun anonim diam-diam; pemain Google memakai sesinya sendiri. */
export async function ensurePlayerSession(): Promise<void> {
  const { data } = await supabase.auth.getSession();
  if (data.session) return;
  const { error } = await supabase.auth.signInAnonymously();
  if (error) throw error;
}

export async function listLeaderboard(board: Board): Promise<Leaderboard> {
  const { data, error } = await supabase.rpc("get_leaderboard", { p_board: board });
  if (error) throw error;
  return data as Leaderboard;
}

const starting = new Map<string, Promise<unknown>>();

type RunResult = { ticket?: string; distance: number; coins: number; stars: number };
export type SendResult = { ok: boolean; message: string; canRetry: boolean };

/** Mendaftarkan permainan baru ke server. Kegagalannya dilaporkan saat hasil dikirim. */
export function startRun(id: string, mode: string, level: number): void {
  if (!isBackendAvailable()) return;
  starting.set(id, (async () => {
    await ensurePlayerSession();
    const { error } = await supabase.rpc("start_run", { p_run: id, p_mode: mode, p_level: level });
    return error;
  })().catch((error: unknown) => error));
}

/** Mengirim hasil satu permainan; skor dihitung dan diperiksa di database. Tidak pernah melempar error. */
export async function submitRun(name: string | null | undefined, run: RunResult): Promise<SendResult> {
  const fail = (message: string, canRetry = false): SendResult => ({ ok: false, message, canRetry });
  if (!isBackendAvailable()) return fail("Papan peringkat belum tersedia.");
  if (!name) return fail("Tidak dikirim: isi nama di Papan Peringkat sebelum bermain lagi.");
  if (!run.ticket) return fail("Tidak dikirim: permainan ini tidak terdaftar.");
  try {
    const startError = await starting.get(run.ticket);
    if (startError) {
      console.warn("[leaderboard] start_run gagal:", startError);
      return fail("Tidak terkirim: permainan gagal didaftarkan saat dimulai.");
    }
    await ensurePlayerSession();
    const { error } = await supabase.rpc("submit_run", {
      p_run: run.ticket,
      p_name: name,
      p_distance: run.distance,
      p_coins: run.coins,
      p_stars: run.stars,
    });
    if (!error) return { ok: true, message: "Skor terkirim ke papan peringkat.", canRetry: false };
    console.warn("[leaderboard] submit_run gagal:", error);
    if (/Run too fast|Implausible run|Invalid run/.test(error.message)) return fail("Skor ditolak: tidak lolos pemeriksaan server.");
    if (/Unknown or used run/.test(error.message)) return fail("Permainan ini sudah dikirim atau tidak berlaku lagi.");
    return fail(`Skor belum terkirim. ${describeError(error).message}`, true);
  } catch (error) {
    console.warn("[leaderboard] submit_run gagal:", error);
    return fail(`Skor belum terkirim. ${describeError(error).message}`, true);
  }
}

/** Mengganti nama pada rekor yang sudah ada. */
export async function setPlayerName(name: string): Promise<void> {
  if (!isBackendAvailable()) return;
  await ensurePlayerSession();
  const { error } = await supabase.rpc("set_player_name", { p_name: name });
  if (error) throw error;
}
