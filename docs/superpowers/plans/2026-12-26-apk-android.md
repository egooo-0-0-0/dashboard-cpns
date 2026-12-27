# APK Android offline: rancangan dan rencana

Disetujui 26 Des 2026: APK yang membawa semua isi app, bisa dibagikan sebagai file, situs GitHub Pages tetap jalan.

## Pilihan yang dipertimbangkan

| Cara | Alasan |
| --- | --- |
| Pasang dari Chrome (PWA) | Sudah bisa, tetapi bukan file APK |
| **WebView dengan file dibawa di APK** (dipilih) | Offline sejak pertama dibuka. Isi baru berarti APK baru |
| APK yang membuka situs | Update otomatis, tetapi butuh internet saat pertama dibuka |

## Keputusan

- Satu sumber isi: Gradle menyalin `index.html`, `assets/`, `data/`, `buku/` dari akar repo saat build. Tidak ada salinan di `android/`.
- Java murni tanpa pustaka tambahan. minSdk 26 (Android 8), targetSdk 36.
- Halaman disajikan di `https://appassets.androidplatform.net/`. **Jangan ganti alamat ini atau applicationId `id.belajarskd.app`**: progres pengguna terikat ke keduanya.
- WebView hanya melayani file dari APK. Permintaan ke alamat lain dijawab 404, tautan luar dibuka di browser.
- `versionCode` dibaca dari `VERSI` di `sw.js`, jadi cukup satu angka yang dinaikkan.
- Kunci tanda tangan tidak pernah masuk repo.

## Tugas

1. `assets/app.js`: pakai `window.SkdAndroid` kalau ada (ekspor, buka buku, warna bilah), dan sediakan `window.skdKembali()`. Diuji di `tests/e2e/android.test.js`.
2. `android/`: proyek Gradle, `MainActivity`, `BukuProvider`, ikon, dan tanda tangan.
3. Uji APK di emulator: buka tanpa internet, ekspor, impor, buku PDF, tombol kembali, progres bertahan setelah app ditutup dan diperbarui.

## Di luar cakupan

Alarm fokus saat layar mati, Play Store, dan pemindahan progres otomatis dari browser.
