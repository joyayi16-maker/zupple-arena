# ZUPPLE 🎮

**Don't Fall, Keep Running!** Game arcade lari dengan karakter kartun lucu yang melewati lintasan penuh rintangan. Mudah dimainkan siapa saja, tetapi semakin jauh semakin sulit.

## Gameplay

- Geser kiri/kanan untuk pindah jalur dan menghindari rintangan.
- Geser atas untuk melompati penghalang, geser bawah untuk meluncur di bawah palang.
- Hindari jebakan, kumpulkan koin dan bintang.
- Di Lari Tanpa Batas, makin jauh makin cepat dan sulit.
- Satu tabrakan berarti Game Over.
- Skor: 1 poin per meter, 10 per koin, 50 per bintang.

## Mode tantangan

| Mode | Fungsi |
| --- | --- |
| Endless Run (Lari Tanpa Batas) | Berlari tanpa batas |
| Level Challenge (Tantangan Level) | 10 level dengan target jarak |
| Daily Challenge (Tantangan Harian) | Lintasan 500 m yang berganti setiap hari |
| Leaderboard | Papan peringkat skor dan jarak |

## Rintangan

Rintangan utama: **rolling obstacle** dan **swinging hammer**. Ada juga penghalang, jebakan, dan palang tinggi.

## Karakter dan kosmetik

- 5 karakter: Dash, Mimi, Lala, Kiko, Bobo.
- 4 skin kostum: Klasik, Syal Angin, Jubah Pahlawan, Mahkota Raja.
- Pilihan warna karakter.
- Animasi berlari, melompat, jatuh/kalah, dan efek kemenangan.

## Progres

- Mata uang: koin. Bintang adalah pickup penambah skor.
- Unlock karakter, skin, dan arena lewat Shop.
- Misi pencapaian dan statistik permainan.
- Best Distance dan Best Score di Profil dan Result Screen.

## Arena

Arena awal **Candy Land**. Arena tambahan yang bisa dibuka: Jelly Lagoon dan Moonlight Castle.

## Layar

Lobi, Misi, Shop (karakter, skin, warna, arena), Profil, Pilih Mode, HUD, Pause, Game Over/Result, Leaderboard, dan Pengaturan (musik dan efek suara).

## Struktur proyek

| Folder | Isi |
| --- | --- |
| `expo/` | Aplikasi game (Expo / React Native) |
| `supabase/schema.sql` | Database papan peringkat |

## Menyiapkan Supabase (sekali saja)

1. Buat proyek di [supabase.com](https://supabase.com/dashboard) (region Singapore paling dekat dari Indonesia).
2. **SQL Editor**: tempel isi `supabase/schema.sql`, lalu **Run**.
3. **Authentication → Sign In / Providers**: aktifkan **Anonymous sign-ins** (untuk pemain tamu).
4. Di halaman yang sama aktifkan **Google**. Isi Client ID dan Client Secret dari Google Cloud Console (OAuth client tipe **Web application**). Di Google Cloud, daftarkan `https://PROJECT_ID.supabase.co/auth/v1/callback` sebagai Authorized redirect URI.
5. **Authentication → URL Configuration → Redirect URLs**: tambahkan `zupple://auth-callback`.
6. Salin Project URL dan publishable key ke `expo/.env`.

## Menjalankan

```sh
cd expo
bun install
bun run cek:backend
bun run start
```

Game memakai modul native (`react-native-webgpu`), jadi Expo Go tidak cukup untuk menguji 3D. Gunakan APK.

Untuk build EAS, `.env` tidak ikut terunggah. Isi juga URL dan publishable key di bagian `env` pada `expo/eas.json`. Jangan pernah memakai secret atau `service_role` key.

## Validasi skor

Skor dihitung di database. Setiap permainan didaftarkan saat mulai (`start_run`) dan hanya bisa dikirim sekali (`submit_run`), lalu diperiksa terhadap waktu, jarak, koin, dan bintang. Ini tidak menghentikan semua kecurangan: angka palsu yang masuk akal masih bisa lolos.

Kalau aturan kecepatan atau lintasan di `lib/game/sim.ts` atau `lib/game/config.ts` diubah, ubah juga `submit_run` di `supabase/schema.sql` dan jalankan ulang. Kalau tidak, pemain jujur bisa ditolak.

## Pemeriksaan sebelum build

```sh
cd expo
bun install
bun run typecheck
bun run lint
bun run test
bun run cek:backend
```

Status pengujian di HP ada di [PENGUJIAN.md](PENGUJIAN.md).

## Layar pembuka dan login Google

Saat dibuka, game menampilkan layar loading. Pemain baru memilih **Masuk dengan Google** atau **Main sebagai Tamu**. Akun bisa diganti di Pengaturan. Progres permainan tetap tersimpan di perangkat, belum disinkronkan ke akun.

Pengaturan login ada di bagian Supabase di atas.

## Build APK

Identitas Android: `com.zupple.game` (minSdk 26, Android 8.0+).

**Cloud (EAS)**, perlu akun Expo:

```sh
cd expo
bun install
bun run build:apk
```

Pertama kali, EAS akan meminta login, menautkan proyek, dan membuat keystore. Unduh APK dari tautan yang muncul.

**Lokal**, perlu JDK 17 dan Android SDK:

```sh
cd expo
bun install
npx expo prebuild --platform android
cd android && ./gradlew assembleRelease
# hasil: android/app/build/outputs/apk/release/app-release.apk
```

APK lokal ditandatangani dengan debug key: cocok untuk uji coba, bukan untuk rilis Play Store. Untuk Play Store gunakan profil `production` (AAB), dan naikkan `android.versionCode` di `app.json` setiap rilis.

## Deploy ke Vercel

Impor repo di vercel.com, isi **Root Directory** dengan `expo`, tambahkan `EXPO_PUBLIC_SUPABASE_URL` dan `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` di Environment Variables, lalu Deploy. Tambahkan alamat Vercel ke Supabase → Authentication → URL Configuration → Redirect URLs. Instal: Chrome → menu → **Instal aplikasi**; iPhone (Safari) → Bagikan → **Tambahkan ke Layar Utama**.
