// Login Google lewat Supabase: browser dalam aplikasi, lalu kembali lewat skema zupple://.
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as WebBrowser from "expo-web-browser";
import { Platform } from "react-native";

import { supabase } from "@/lib/supabase";

const GUEST_KEY = "zupple.guest";
/** Harus terdaftar di Redirect URLs pada pengaturan autentikasi. */
export const AUTH_REDIRECT = "zupple://auth-callback";

declare const window: { location: { origin: string; assign(url: string): void } };

WebBrowser.maybeCompleteAuthSession();

const handled = new Map<string, Promise<boolean>>();

/** Membuat sesi dari alamat balik. Aman dipanggil dua kali untuk alamat yang sama. */
export function completeSignIn(url: string): Promise<boolean> {
  let result = handled.get(url);
  if (!result) {
    result = exchange(url);
    handled.set(url, result);
    result.catch(() => handled.delete(url));
  }
  return result;
}

async function exchange(url: string): Promise<boolean> {
  const params = new Map<string, string>();
  for (const pair of url.split(/[?#&]/).slice(1)) {
    const [key, value = ""] = pair.split("=");
    params.set(key, decodeURIComponent(value.replace(/\+/g, " ")));
  }
  const failure = params.get("error_description") ?? params.get("error");
  if (failure) throw new Error(failure);
  const code = params.get("code");
  const access_token = params.get("access_token");
  const refresh_token = params.get("refresh_token");
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) throw error;
  } else if (access_token && refresh_token) {
    const { error } = await supabase.auth.setSession({ access_token, refresh_token });
    if (error) throw error;
  } else {
    return false;
  }
  await AsyncStorage.removeItem(GUEST_KEY);
  return true;
}

/** true bila berhasil masuk; false bila pemain menutup halaman Google. */
export async function signInWithGoogle(): Promise<boolean> {
  const web = Platform.OS === "web";
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: web ? window.location.origin : AUTH_REDIRECT, skipBrowserRedirect: true },
  });
  if (error) throw error;
  if (web) {
    window.location.assign(data.url);
    return false;
  }
  const result = await WebBrowser.openAuthSessionAsync(data.url, AUTH_REDIRECT);
  return result.type === "success" ? completeSignIn(result.url) : false;
}

export async function continueAsGuest(): Promise<void> {
  await AsyncStorage.setItem(GUEST_KEY, "1");
}

/** Apakah layar pilihan login masih perlu ditampilkan, dan akun Google yang sedang masuk. */
export async function readAccount(): Promise<{ needsChoice: boolean; email: string | null }> {
  const guest = (await AsyncStorage.getItem(GUEST_KEY)) === "1";
  try {
    const { data } = await supabase.auth.getSession();
    const user = data.session?.user;
    const signedIn = Boolean(user && !user.is_anonymous);
    return { needsChoice: !signedIn && !guest, email: signedIn ? user?.email ?? null : null };
  } catch {
    return { needsChoice: !guest, email: null };
  }
}

export async function signOutGoogle(): Promise<void> {
  await supabase.auth.signOut({ scope: "local" });
  await AsyncStorage.removeItem(GUEST_KEY);
}
