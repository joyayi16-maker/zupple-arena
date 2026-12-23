// Mengubah error login dan jaringan menjadi pesan yang bisa ditindaklanjuti pemain.
export type ErrorKind = "network" | "cancelled" | "rate" | "disabled" | "other";

export function describeError(error: unknown): { kind: ErrorKind; message: string } {
  const e = (error ?? {}) as { message?: string; name?: string; status?: number; code?: string };
  const text = `${e.name ?? ""} ${e.code ?? ""} ${e.message ?? String(error)}`;
  if (/network request failed|failed to fetch|fetch failed|abort|timed? ?out|AuthRetryableFetchError/i.test(text)) {
    return { kind: "network", message: "Tidak bisa terhubung. Periksa internet lalu coba lagi." };
  }
  if (/access_denied|cancel/i.test(text)) return { kind: "cancelled", message: "Login dibatalkan." };
  if (e.status === 429 || /rate.?limit|too many/i.test(text)) {
    return { kind: "rate", message: "Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi." };
  }
  if (/provider is not enabled|unsupported provider|anonymous sign-ins are disabled|anonymous_provider_disabled/i.test(text)) {
    return { kind: "disabled", message: "Cara masuk ini belum diaktifkan di server." };
  }
  return { kind: "other", message: "Terjadi kesalahan di server. Coba lagi nanti." };
}
