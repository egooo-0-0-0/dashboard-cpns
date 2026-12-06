# Dashboard CPNS 2026 – S-1 Studi Pembangunan

Website statis (GitHub Pages) untuk memantau formasi CPNS 2026 yang terbuka untuk lulusan S-1 Studi Pembangunan:
jumlah formasi dan kursi, kursi per provinsi, kuota 13 bidang, perkembangan rincian yang tayang, dan keketatan.

Bukan situs resmi. Pegang selalu pengumuman di [sscasn.bkn.go.id](https://sscasn.bkn.go.id).

## Cara kerja

```
Sheet CPNS (Claude Sheets)  ──Sen–Jum 12.30 & 17.00 WIB──▶  raw/*.json  ──scripts/build_data.py──▶  data/data.json  ──▶  index.html
```

1. Dua kali sehari pada hari kerja (Senin–Jumat; Sabtu dan Minggu libur), sekitar pukul 12.30 dan 17.00 WIB, tugas terjadwal di Claude memperbarui Sheet sumber, lalu membaca lima tabnya
   dan menyimpan hasil `readCells` apa adanya ke `raw/`:

   | File | Tab | Rentang |
   | --- | --- | --- |
   | `raw/formasi.json` | Formasi Tayang | `A3:G600` |
   | `raw/riwayat.json` | Riwayat Cek | `A1:E400` |
   | `raw/bidang.json` | Peta 13 Bidang | `A3:I40` |
   | `raw/keketatan.json` | Acuan Keketatan | `A3:G200` |
   | `raw/ringkasan.json` | Ringkasan | `A1:B60` |

2. `python3 scripts/build_data.py` mengubahnya jadi `data/data.json`. Kalau satu bagian rusak atau kolomnya berubah,
   bagian itu memakai data sebelumnya dan peringatannya tampil di halaman (website tidak pernah kosong).
   Skrip yang sama membandingkan data baru dengan `data/data.json` sebelumnya dan menambah satu catatan di
   `pembaruan` (formasi baru/berubah/dihapus, perubahan Peta 13 bidang, data keketatan baru, catatan Riwayat Cek).
   Catatan ini yang tampil di bagian "Yang baru di tiap pembaruan" dan menandai baris "Baru" di tabel.
   Kalau tidak ada yang berubah, tidak ada catatan yang ditambah.
3. Commit dan push ke `main`; GitHub Pages menerbitkan ulang dalam 1–2 menit.

## Halaman

- `index.html`: ringkasan (angka utama, sebaran per instansi, kuota bidang, keketatan, tabel formasi).
- `formasi.html`: detail tiap formasi (lokasi, jalur, gaji, syarat) dan ringkasan tugas jabatannya.
  Tautan langsung: `formasi.html#f=<id>`, dengan id = hash FNV-1a dari `Instansi|Jabatan|Catatan`
  (fungsi `fid()` di `assets/app.js` dan `assets/formasi.js` harus sama). Nama jabatan di tabel ringkasan
  menaut ke sini.

## Ringkasan tugas jabatan (`data/jobdesk.json`)

Satu entri per nama jabatan (tanpa akhiran seperti " – Rumpun Akuntansi"): `jenis`, `ringkas`, `tugas_judul`,
`tugas` (daftar), `catatan` (opsional), dan `dasar` (judul + url peraturan). Isinya diringkas dari peraturan resmi
(PermenPANRB/KepmenPANRB/peraturan instansi pembina). Jabatan yang belum punya entri tetap tampil dengan pesan
"belum tersedia". Saat formasi dengan jabatan baru masuk, tambahkan entrinya di sini dengan sumber resmi.

Setelah `build_data.py`, jalankan `python3 scripts/cek_jobdesk.py`. Skrip ini mencetak `BELUM ADA: ...` untuk
jabatan yang belum punya ringkasan, `SALAH FORMAT: ...` bila entri tidak sesuai format, atau `OK: ...` bila semuanya
lengkap. Tugas terjadwal menjalankannya di tiap pembaruan dan menambah entri baru bila dasar resminya ditemukan.

## Update manual

Ganti isi file di `raw/` (format sama), lalu:

```bash
python3 scripts/build_data.py
git add raw data && git commit -m "Update data" && git push
```

## Isi repo

- `index.html`, `assets/style.css`, `assets/app.js` – halaman dan logikanya (tanpa build step).
- `assets/d3.v7.min.js` – pustaka grafik D3 v7 (disimpan lokal supaya tidak bergantung CDN).
- `scripts/build_data.py` – pengubah data Sheet → `data/data.json`, dengan validasi dan fallback.
- `formasi.html`, `assets/formasi.js`, `data/jobdesk.json` – halaman detail formasi dan ringkasan tugas jabatan.
- `scripts/cek_jobdesk.py` – cek jabatan yang belum punya ringkasan tugas dan format `data/jobdesk.json`.
- `.nojekyll` – supaya GitHub Pages menyajikan file apa adanya.

Jangan ganti nama tab atau judul kolom di Sheet tanpa menyesuaikan `scripts/build_data.py`.
