# Gap analysis dan rencana migrasi (Des 2026)

Branch: `feat/cpns-2026-cozy-cat-ux`, dibuat dari `claude/youthful-fermat-ornmqk` (perbaikan bug, belum masuk `main`).

## Kondisi awal

- Situs statis tanpa build step dan tanpa `package.json`. GitHub Pages menyajikan isi repo apa adanya (`.nojekyll`), tidak ada `.github/workflows`.
- Semua path relatif, jadi aman di subpath `/dashboard-cpns/`.
- Tidak ada `data/data.json`; itu milik dashboard formasi lama di branch `arsip-dashboard-formasi-2026`.
- Tidak ada tes otomatis selain `scripts/cek_soal.py`.

## Yang dipertahankan

| Bagian | Keputusan |
| --- | --- |
| `data/soal-*.json`, `materi.json`, `kartu.json`, `rencana.json` | Skema dan isi tidak diubah |
| Rute `#/hari-ini`, `#/materi`, `#/kartu`, `#/soal`, `#/progres`, `#/latihan`, `#/tryout`, `#/hasil`, `#/tentang` | Tetap |
| `localStorage` kunci `skd26` | Tetap. Versi 1 dinaikkan ke versi 2 secara otomatis, salinan lama disimpan sekali di `skd26-cadangan-v1` |
| File ekspor lama | Tetap bisa diimpor (melewati migrasi yang sama) |

## Gap dan tindakan

| Kebutuhan | Sebelum | Tindakan |
| --- | --- | --- |
| Tema | Abu dingin, ikut sistem | Kertas hangat jadi bawaan, gelap lembut, sakelar di semua halaman utama. "Ikut sistem" tetap ada di Pengaturan |
| Bento | Satu kolom | Halaman Hari ini jadi bento 2 kolom (HP) dan 6 kolom (desktop) |
| Mode santai | Timer 25/50 menit, akhir hanya toast | Sesi kilat 5/10 menit, alarm bunyi + dialog + judul tab, tawaran istirahat |
| Mode CAT | Hitam/kuning, tombol Berikutnya | Kisi merah/hijau 1–110, `Simpan dan Lanjutkan`, `Lewatkan Soal Ini`, 130 menit, pilihan yang belum disimpan ikut bertahan saat refresh |
| Skor formasi khusus | Hanya umum | Cum laude, diaspora, disabilitas, Papua |
| Nilai sama | Hanya disebut di materi | Alat pembanding TKP > TIU > TWK |
| Perbandingan kuantitatif | Teks, 15 soal | Tabel data untuk semua, ditambah soal otomatis 2–3 data |
| Matriks 3×3 | Tidak bisa diperbesar | Dialog perbesar untuk semua soal figural |
| TKP | Nilai per opsi | Ditambah rincian urutan nilai 5/4/3 |
| SRS | Leitner | SM-2, posisi kartu lama dipindahkan |
| Log kesalahan | Daftar id saja, soal otomatis tidak masuk | Halaman log dengan tanda Salah, Ragu, Tebak; soal otomatis ikut (dibuat ulang dari nomor seed) |
| Berkas SSCASN, nilai SKD 2024 | Tidak ada | Halaman `#/alat` |

## Catatan sumber aturan

Teks resmi KepmenPANRB 674/2026 tidak bisa dibuka dari lingkungan kerja ini. Angka ambang batas dicocokkan dengan materi
di repo dan beberapa ringkasan media yang sepakat. App menandai bagian ini sebagai ringkasan dan mengarahkan ke SSCASN.
