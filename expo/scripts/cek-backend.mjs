// Memeriksa konfigurasi papan peringkat dan login: node scripts/cek-backend.mjs
import { readFileSync } from "node:fs";

const env = {};
for (const line of readFileSync(new URL("../.env", import.meta.url), "utf8").split(/\r?\n/)) {
  const match = /^\s*([A-Z_]+)\s*=\s*"?(.*?)"?\s*$/.exec(line);
  if (match) env[match[1]] = match[2];
}

let failed = false;
const report = (ok, text) => {
  failed ||= !ok;
  console.log(`${ok ? "OK   " : "GAGAL"} ${text}`);
};
const get = async (url, headers) => {
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(10000) });
  return { status: response.status, body: await response.json().catch(() => null) };
};

const supabase = env.EXPO_PUBLIC_SUPABASE_URL?.replace(/\/+$/, "");
const key = env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!supabase || !key) report(false, "URL atau publishable key Supabase kosong di .env");
else {
  try {
    const { status, body } = await get(`${supabase}/auth/v1/settings`, { apikey: key });
    report(status === 200, `Supabase menjawab (${status})`);
    if (status === 200) {
      // 401/403 tanpa login berarti fungsi ada dan terlindungi; 404 berarti schema.sql belum dijalankan.
      const rpc = await fetch(`${supabase}/rest/v1/rpc/get_leaderboard`, {
        method: "POST",
        headers: { apikey: key, "Content-Type": "application/json" },
        body: JSON.stringify({ p_board: "score" }),
        signal: AbortSignal.timeout(10000),
      });
      report([401, 403].includes(rpc.status), `Database papan peringkat terpasang (${rpc.status})`);
      report(Boolean(body?.external?.anonymous_users), "Login anonim aktif (dipakai tamu untuk kirim skor)");
      report(Boolean(body?.external?.google), "Login Google aktif");
    }
  } catch (error) {
    report(false, `Supabase tidak bisa dihubungi: ${error.message}`);
  }
}

process.exit(failed ? 1 : 0);
