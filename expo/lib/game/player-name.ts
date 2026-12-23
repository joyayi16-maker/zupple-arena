export const NAME_MIN = 2;
export const NAME_MAX = 16;

/** The leaderboard name as stored: trimmed, single spaces; null when shorter than 2 or longer than 16 characters. */
export function cleanPlayerName(raw: string): string | null {
  const name = raw.replace(/\s+/g, " ").trim();
  return name.length >= NAME_MIN && name.length <= NAME_MAX ? name : null;
}
