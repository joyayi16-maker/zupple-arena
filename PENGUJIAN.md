# Status pengujian ZUPPLE (22 Desember 2026)

Belum ada satu pun pengujian di HP. Nomor 6–9 **belum lulus**.

| Area | Sudah diperiksa | Status |
| --- | --- | --- |
| Tes logika (simulasi, progres, nama) | 17/17 lulus di Node dengan pengganti `bun:test` | Ulangi dengan `bun run test` |
| Leaderboard di database | Uji SQL, lalu dibatalkan | Belum diuji dari HP |
| 6. Model dan kostum | Model dirender di luar game | Belum lulus |
| 7. Performa 3D | Ukuran model | Belum lulus |
| 8. Simpan progres | Kode dan tes `applyRun` | Belum lulus |
| 9. Musik, SFX, getaran | Berkas suara ada, sakelar ada di kode | Belum lulus |
| Typecheck, lint, build APK | Belum dijalankan | Belum lulus |

## 6. Model dan kostum
- [ ] Finn, Milo, Teto, Kiko tampil di lobi, Shop, dan saat berlari, menghadap arah yang benar.
- [ ] Syal, Jubah, Mahkota pas di tiap karakter. Posisi ini perkiraan dan belum dilihat.
- [ ] Gerak lari, lompat, meluncur, jatuh, dan menang terlihat wajar.

## 7. Performa di Android kelas bawah (RAM 3 GB atau kurang)
Model: Teto 14 ribu segitiga, Finn dan Milo sekitar 10 ribu, Kiko 14 ribu.
- [ ] Lari Tanpa Batas 5 menit: tidak crash, minimal 30 fps.
- [ ] Ulangi 10 kali: memori tidak terus naik.
- [ ] Jika WebGPU tidak didukung, game tetap bisa dimainkan.

## 8. Progres setelah aplikasi ditutup
- [ ] Selesaikan lari, tutup paksa, buka lagi: koin, rekor, pembelian, nama, pengaturan tetap ada.
- [ ] Jeda saat berlari, tutup paksa, buka lagi: lari bisa dilanjutkan dan skornya bisa terkirim.
- [ ] Tutup paksa saat sedang berlari (tanpa jeda): catat apa yang hilang.

## 9. Audio dan getaran
- [ ] Musik berulang tanpa jeda aneh, berhenti saat aplikasi di latar belakang.
- [ ] SFX: tombol, lompat, koin, bintang, tabrak, kalah, menang.
- [ ] Sakelar dan volume musik/SFX berlaku dan tersimpan.
- [ ] Getaran terasa saat tabrak dan menang, hilang saat dimatikan.
