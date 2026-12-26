# Belajar SKD CPNS 2026

App belajar statis (GitHub Pages) untuk persiapan SKD CPNS 2026 dan SKB BIN. Bisa dipasang di HP
(menu browser > Tambahkan ke layar utama) dan dipakai offline setelah sekali dibuka.

Bukan situs resmi pemerintah. Pegang selalu pengumuman di [sscasn.bkn.go.id](https://sscasn.bkn.go.id).

## Isi app

| Menu | Isi |
| --- | --- |
| Hari ini | Rencana 42 hari (21 Des 2026 – 31 Jan 2027), dua sesi pendek per hari, lembar progres berbentuk bulatan LJK, timer fokus 25/50 menit. Setelah hari ke-42 ada tugas pemeliharaan sampai H-1 SKD. |
| Materi | 21 bab (113 slide): TWK, TIU, TKP, strategi, membaca data ekonomi, UU 17/2011 tentang Intelijen Negara, SKB BIN, dan pola soal yang sering muncul sejak 2023 dan masih ada di kisi-kisi 2026. Tiap bab diakhiri uji diri 5 soal. Ada juga buku PDF 105 halaman. |
| Kartu | 129 kartu hafalan dengan jadwal ulang sistem kotak Leitner (jeda 1, 2, 4, 8, 16 hari). |
| Soal | Bank 561 soal (TWK 227, TIU 161, TKP 173) ditambah soal figural dan deret yang dibuat otomatis. Latihan per topik dengan pembahasan langsung, mode Fokus kisi-kisi 2026 (empat konsensus, literasi, induktif, matriks, TIK, anti-radikalisme), dan tryout model SKD: penuh 110 soal / 100 menit atau mini 37 soal / 34 menit, daftar nomor, tanda ragu-ragu, nilai per tes dengan ambang batas 65 / 80 / 166. |
| Progres | Grafik skor tryout, akurasi per topik, catatan kesamaptaan (lari 12 menit, pull-up, push-up, sit-up), pengaturan tema dan ukuran teks, ekspor/impor data. |

Model soal mengikuti kisi-kisi KepmenPANRB 674/2026: TIU verbal = silogisme, penalaran induktif, analitis;
figural = serial, analogi, penalaran matriks; TKP 6 aspek termasuk adaptasi TIK dan anti-radikalisme;
TWK bahasa menekankan memahami, mengevaluasi, dan merefleksi teks.

Progres disimpan di `localStorage` browser (kunci `skd26`), tidak dikirim ke mana pun. Pakai Ekspor/Impor di
menu Progres untuk pindah perangkat.

## Isi repo

- `index.html`, `assets/app.css`, `assets/app.js` – app satu halaman tanpa build step.
- `assets/gen.js` – pembuat soal otomatis: figural serial, analogi, matriks, dan deret angka.
- `assets/fonts/` – Atkinson Hyperlegible Next dan Mono (SIL OFL, lihat `OFL.txt`), dipilih karena dirancang untuk keterbacaan.
- `data/soal-twk.json`, `data/soal-tiu.json`, `data/soal-tkp.json` – bank soal orisinal dengan pembahasan.
- `data/tryout/` – 5 sesi tryout SKD penuh (550 soal), terpisah dari bank latihan. Baru berupa data, belum tampil di app.
- `data/materi.json` – sumber tunggal materi: dipakai slide di app dan buku PDF.
- `data/kartu.json` – kartu hafalan. `data/rencana.json` – rencana harian (dibuat oleh skrip).
- `buku/Buku-Materi-SKD-2026.pdf` – buku materi, format 100 × 178 mm (layar ponsel), bisa dicetak.
- `sw.js`, `manifest.webmanifest` – supaya bisa dipasang dan dipakai offline.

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
3. Rencana: ubah daftar di `scripts/buat_rencana.py`, lalu jalankan skrip itu.
4. Naikkan `VERSI` di `sw.js` supaya HP yang sudah memasang app mengambil file baru.

## Dashboard formasi lama

Dashboard formasi CPNS 2026 (sebelum 21 Des 2026) diarsipkan di branch `arsip-dashboard-formasi-2026`.
Untuk mengembalikannya, cukup jadikan branch itu sumber GitHub Pages atau gabungkan ke `main`.

## Sumber cakupan soal

Soal disusun ulang dari cakupan bahan di Drive dan buku soal ingatan SKD 2023–2025, lalu dicocokkan dengan kisi-kisi
KepmenPANRB 674/2026. Bentuk yang tidak ada lagi di kisi-kisi 2026 (sinonim, antonim, analogi kata, pola kalimat,
figural ketidaksamaan) tidak dipakai, dan materi pembanding buku lama sudah dihapus dari app.

## Hak cipta

Semua soal, ringkasan, dan kartu ditulis baru. Tidak ada isi yang disalin dari buku atau situs latihan lain.
