# Belajar SKD CPNS 2026

App belajar statis (GitHub Pages) untuk persiapan SKD CPNS 2026 dan SKB BIN. Bisa dipasang di HP
(menu browser > Tambahkan ke layar utama) dan dipakai offline setelah sekali dibuka.

Bukan situs resmi pemerintah. Pegang selalu pengumuman di [sscasn.bkn.go.id](https://sscasn.bkn.go.id).

## Isi app

| Menu | Isi |
| --- | --- |
| Hari ini | Sesi kilat 5 atau 10 menit, hitung mundur SKD, rencana 42 hari (21 Des 2026 – 31 Jan 2027) dengan dua sesi pendek per hari, lembar progres berbentuk bulatan LJK, timer fokus 10/25/50 menit dengan alarm. Setelah hari ke-42 ada tugas pemeliharaan sampai H-1 SKD. |
| Materi | 21 bab (113 slide): TWK, TIU, TKP, strategi, membaca data ekonomi, UU 17/2011 tentang Intelijen Negara, SKB BIN, dan pola soal yang sering muncul sejak 2023 dan masih ada di kisi-kisi 2026. Tiap bab diakhiri uji diri 5 soal. Ada juga buku PDF 105 halaman. |
| Kartu | 129 kartu hafalan dengan jadwal ulang SM-2: tombol Lupa, Sulit, Ingat, dan Mudah menunjukkan kapan kartu muncul lagi. |
| Soal: mode santai | Bank 561 soal (TWK 227, TIU 161, TKP 173) ditambah soal figural, deret, dan perbandingan kuantitatif yang dibuat otomatis. Pembahasan langsung, tanda Yakin/Ragu/Tebak, dan rincian nilai 5/4/3 untuk TKP. Topik yang ditekankan di kisi-kisi 2026 diberi tanda. |
| Soal: mode CAT | Sesi 1–5 (110 soal tetap, sesi 4–5 di atas tes asli), tryout penuh acak 110 soal / 100 menit (130 menit untuk disabilitas sensorik netra), atau mini 37 soal / 34 menit. Hasil sesi dirinci per tingkat: mudah, sedang, sulit. Waktu sesi baru jalan setelah dikonfirmasi. Sesi boleh diulang, tetapi ulangan tidak masuk grafik, rata-rata, dan akurasi topik. Jawaban dihitung setelah Simpan dan Lanjutkan, nomor merah belum dijawab dan hijau sudah. Semua kembali seperti semula setelah halaman dimuat ulang. |
| Log kesalahan | Terisi sendiri dari jawaban salah, ragu, dan tebakan, lalu hilang setelah dijawab benar dengan yakin. |
| Berkas dan alat | Checklist SSCASN 2026, pengecek nilai SKD 2024, dan pembanding nilai kalau total sama. |
| Progres | Grafik skor tryout, akurasi per topik, catatan kesamaptaan (lari 12 menit, pull-up, push-up, sit-up), pilihan jenis formasi, tema, dan ukuran teks, ekspor/impor data. |

Model soal mengikuti kisi-kisi KepmenPANRB 674/2026: TIU verbal = silogisme, penalaran induktif, analitis;
figural = serial, analogi, penalaran matriks; TKP 6 aspek termasuk adaptasi TIK dan anti-radikalisme;
TWK bahasa menekankan memahami, mengevaluasi, dan merefleksi teks.

Ambang batas (semua angka ada di `assets/skd.js`):

| Formasi | Syarat |
| --- | --- |
| Umum | TWK 65, TIU 80, TKP 166, semuanya harus lolos |
| Lulusan terbaik (cum laude) dan diaspora | Total 311 dan TIU 85 |
| Disabilitas dan putra/putri Papua | Total 286 dan TIU 60 |

Kalau total sama, urutannya TKP, TIU, lalu TWK. Angka dan aturan nilai SKD 2024 diambil dari ringkasan media, karena
teks resmi keputusannya belum sempat dibaca langsung. Cocokkan dengan pengumuman instansi.

Progres disimpan di `localStorage` browser (kunci `skd26`), tidak dikirim ke mana pun. Pakai Ekspor/Impor di
menu Progres untuk pindah perangkat.

## Isi repo

- `index.html`, `assets/app.css`, `assets/app.js` – app satu halaman tanpa build step.
- `assets/skd.js` – ambang batas, urutan nilai, SM-2, dan pemindahan progres versi lama. Fungsi murni tanpa DOM.
- `assets/gen.js` – pembuat soal otomatis: figural serial, analogi, matriks, deret angka, dan perbandingan kuantitatif.
- `assets/fonts/` – Atkinson Hyperlegible Next dan Mono (SIL OFL, lihat `OFL.txt`), dipilih karena dirancang untuk keterbacaan.
- `data/soal-twk.json`, `data/soal-tiu.json`, `data/soal-tkp.json` – bank soal orisinal dengan pembahasan.
- `data/tryout/` – 5 sesi tryout SKD penuh (550 soal), terpisah dari bank latihan. Dipakai di mode CAT; soalnya tidak pernah muncul di latihan sebelum sesinya dikerjakan.
- `data/materi.json` – sumber tunggal materi: dipakai slide di app dan buku PDF.
- `data/kartu.json` – kartu hafalan. `data/rencana.json` – rencana harian (dibuat oleh skrip). `data/ceklis.json` – checklist SSCASN.
- `buku/Buku-Materi-SKD-2026.pdf` – buku materi, format 100 × 178 mm (layar ponsel), bisa dicetak.
- `sw.js`, `manifest.webmanifest` – supaya bisa dipasang dan dipakai offline.
- `android/` – pembungkus untuk membuat APK Android offline. Isinya diambil dari file di atas saat build.

## Menambah atau mengubah isi

1. Soal: tambahkan objek ke `data/soal-*.json`. TWK/TIU pakai `kunci` (indeks opsi 0–4), TKP pakai `skor`
   (permutasi 1–5). Opsi selalu diacak saat tampil, jadi jangan tulis “Opsi A” di pembahasan.
   Soal boleh punya `tabel` berbentuk `{"kepala": [...], "baris": [[...], ...]}`; tabel tampil di bawah teks soal.
   Lalu jalankan `python3 scripts/cek_soal.py` (cek format, kunci, dan hitungan TIU).
   Sesi tryout tetap ada di `data/tryout/sesi-1.json` sampai `sesi-5.json`, dengan ringkasan di `indeks.json`.
   Tiap sesi 110 soal (TWK 30, TIU 35, TKP 45). `tingkat`: 1 mudah, 2 sedang, 3 sulit. Sesi 1–3 setara kisi-kisi,
   sesi 4–5 di atas tes asli. Porsi tingkat adalah keputusan app ini, bukan aturan resmi.
   Setelah mengubahnya, jalankan `python3 scripts/cek_tryout.py`.
2. Materi: ubah `data/materi.json`, lalu `python3 scripts/build_buku.py` untuk menyusun ulang PDF
   (butuh `pip install playwright pypdf` dan `playwright install chromium`).
3. Rencana: ubah daftar di `scripts/buat_rencana.py`, lalu jalankan skrip itu. Kode `to:penuh` dan `to:mini` untuk tryout acak,
   `to:sesi-1` sampai `to:sesi-5` untuk sesi tetap (tercentang sendiri kalau sesinya sudah dikerjakan lebih awal).
4. Naikkan `VERSI` di `sw.js` supaya HP yang sudah memasang app mengambil file baru.
   Pengguna APK tidak dapat isi baru otomatis: buat dan bagikan APK baru (lihat `android/README.md`).

## Memeriksa sebelum menerbitkan

App tetap statis dan tidak perlu di-build. Skrip di bawah hanya untuk memeriksa (butuh Node 20+ dan Python 3).

```
npm ci
npm run lint
npm run build   # semua file yang dirujuk ada, path relatif, daftar offline lengkap, kunci soal cocok
npm test        # ambang batas, urutan nilai, rincian per tingkat, SM-2, migrasi, soal otomatis, kontras warna
npm run e2e     # Playwright di subpath /dashboard-cpns/, ukuran HP dan desktop
npm run cek     # semuanya
```

Untuk E2E, pasang Playwright sekali: `npm i --no-save playwright && npx playwright install chromium`.

## Dashboard formasi lama

Dashboard formasi CPNS 2026 (sebelum 21 Des 2026) diarsipkan di branch `arsip-dashboard-formasi-2026`.
Untuk mengembalikannya, cukup jadikan branch itu sumber GitHub Pages atau gabungkan ke `main`.

## Sumber cakupan soal

Soal disusun ulang dari cakupan bahan di Drive dan buku soal ingatan SKD 2023–2025, lalu dicocokkan dengan kisi-kisi
KepmenPANRB 674/2026. Bentuk yang tidak ada lagi di kisi-kisi 2026 (sinonim, antonim, analogi kata, pola kalimat,
figural ketidaksamaan) tidak dipakai, dan materi pembanding buku lama sudah dihapus dari app.

## Hak cipta

Semua soal, ringkasan, dan kartu ditulis baru. Tidak ada isi yang disalin dari buku atau situs latihan lain.
