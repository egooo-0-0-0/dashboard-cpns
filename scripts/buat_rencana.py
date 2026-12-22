#!/usr/bin/env python3
"""Membuat data/rencana.json: rencana 42 hari (Senin 21 Des 2026 – Minggu 31 Jan 2027).
Setelah hari ke-42, app memberi tugas pemeliharaan sampai tanggal SKD peserta (H-1 istirahat).

Kode tugas (dipakai assets/app.js):
  sl:<bab>          baca slide satu bab materi
  lt:<topik>:<n>    latihan n soal (topik bisa campur, campur-twk, campur-tiu, campur-tkp, terlemah)
  kt:<n>            ulang n kartu hafalan
  to:penuh|mini     tryout model SKD
  rv                ulangi soal yang salah
  lr                lari / kesamaptaan
  ek:<teks>         tugas tambahan (opsional)
Sesi 1 = pagi/subuh, sesi 2 = malam.
"""
import json
from datetime import date, timedelta
from pathlib import Path

MULAI = date(2026, 12, 21)
H = [
    # Minggu 1: fondasi
    (["sl:peta-skd", "sl:cara-belajar"], ["to:mini"]),
    (["sl:pancasila", "lt:pilar-negara:10"], ["sl:silogisme", "lt:silogisme:10", "lr"]),
    (["kt:20", "sl:uud", "lt:pilar-negara:10"], ["sl:numerik", "lt:berhitung:10"]),
    (["sl:tkp-dasar", "lt:pelayanan-publik:10"], ["lt:deret:10", "kt:20", "lr"]),
    (["sl:nkri-bti", "lt:pilar-negara:10"], ["sl:soal-cerita", "lt:soal-cerita:10"]),
    (["kt:30", "sl:buku-lama", "sl:pola-asli"], ["rv", "ek:Opsional: kerjakan satu tema TWK di buku latihan SKD 2026-mu (lewati analogi kata, pola kalimat, dan figural ketidaksamaan)"]),
    (["sl:nib", "lt:nasionalisme:10"], ["lt:perbandingan-kuantitatif:10", "lr"]),
    # Minggu 2: perluas
    (["lt:integritas:10", "kt:20"], ["sl:induktif-analitis", "lt:analitis:10"]),
    (["sl:sejarah", "lt:bela-negara:10"], ["sl:tkp-aspek", "lt:jejaring-kerja:10", "lr"]),
    (["kt:20", "sl:literasi-data", "lt:soal-cerita:10"], ["lt:sosial-budaya:10", "sl:skb-bin"]),
    (["kt:20", "sl:konstitusi", "lt:pilar-negara:10"], ["lt:induktif:10", "lr"]),
    (["sl:bahasa", "lt:bahasa:10"], ["lt:induktif:10", "lt:silogisme:10"]),
    (["to:penuh"], ["rv"]),
    (["kt:20", "lt:adaptasi-tik:10"], ["lt:profesionalisme:10", "lr"]),
    # Minggu 3: figural dan campuran
    (["sl:figural", "lt:figural-matriks:10"], ["lt:fokus:15"]),
    (["lt:anti-radikalisme:10", "kt:20"], ["sl:uu-intelijen", "lt:figural-matriks:10", "lr"]),
    (["sl:ketatanegaraan", "lt:campur-twk:15"], ["lt:figural-analogi:10", "lt:deret:10"]),
    (["kt:20", "lt:terlemah:15"], ["lt:analitis:10", "lr"]),
    (["to:penuh"], ["rv"]),
    (["kt:30"], ["ek:Opsional: kerjakan tema TIU tabel atau penalaran analitis di buku latihan SKD 2026-mu, lalu cocokkan dengan pembahasannya"]),
    (["lt:terlemah:15"], ["lt:fokus:20", "lr"]),
    # Minggu 4: perkuat yang lemah
    (["kt:20", "lt:campur-tiu:15"], ["lt:campur-tkp:15"]),
    (["to:mini"], ["rv", "lr"]),
    (["lt:terlemah:20"], ["kt:20", "lt:bahasa:10"]),
    (["lt:fokus:20"], ["lt:figural-serial:10", "lr"]),
    (["to:penuh"], ["rv"]),
    (["kt:30"], ["ek:Coba simulasi resmi di cat.bkn.go.id/simulasi supaya terbiasa dengan tampilan ujian"]),
    (["lt:terlemah:20"], ["lt:fokus:20", "lr"]),
    # Minggu 5: tryout rapat
    (["to:penuh"], ["rv"]),
    (["kt:20", "lt:terlemah:20"], ["lr"]),
    (["to:penuh"], ["rv"]),
    (["kt:20", "lt:campur:20"], ["lr"]),
    (["to:penuh"], ["rv"]),
    (["kt:30"], ["ek:Istirahat aktif: jalan santai atau olahraga ringan"]),
    (["lt:terlemah:20"], ["lt:fokus:15", "lr"]),
    # Minggu 6: tajamkan dan pulihkan
    (["to:penuh", "ek:Kerjakan tryout di jam yang sama dengan jadwal ujianmu"], ["rv"]),
    (["kt:20", "lt:terlemah:15"], ["lr"]),
    (["kt:20", "lt:fokus:15"], ["lr"]),
    (["to:penuh"], ["rv"]),
    (["kt:30", "sl:peta-skd"], ["lr"]),
    (["lt:campur:20"], ["kt:20"]),
    (["kt:20", "lt:terlemah:10"], ["ek:Siapkan KTP dan cek kartu ujian di SSCASN begitu terbit"]),
]
assert len(H) == 42, len(H)

hari = []
for i, (s1, s2) in enumerate(H):
    tgl = MULAI + timedelta(days=i)
    hari.append({"tgl": tgl.isoformat(), "minggu": i // 7 + 1, "s1": s1, "s2": s2})

minggu = [
    {"n": 1, "judul": "Fondasi", "fokus": "Kenali format SKD, konsep besar tiap tes, dan ukur titik awalmu."},
    {"n": 2, "judul": "Perluas", "fokus": "Tuntaskan semua topik sekali jalan, lalu tryout penuh pertama."},
    {"n": 3, "judul": "Figural dan fokus 2026", "fokus": "Kuasai soal gambar, terutama penalaran matriks, lalu mulai latihan fokus kisi-kisi 2026."},
    {"n": 4, "judul": "Perkuat yang lemah", "fokus": "Perkuat topik dengan akurasi terendah dan topik yang paling berubah di kisi-kisi 2026."},
    {"n": 5, "judul": "Tryout rapat", "fokus": "Tryout dua hari sekali untuk melatih tempo 100 menit."},
    {"n": 6, "judul": "Tajamkan dan pulihkan", "fokus": "Kurangi beban, jaga kondisi, datang ke ujian dengan segar."},
]
out = {"mulai": MULAI.isoformat(), "skd": "2027-02-02", "minggu": minggu, "hari": hari}
path = Path(__file__).resolve().parent.parent / "data" / "rencana.json"
path.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
print(f"OK: {path.name}, {len(hari)} hari, {hari[0]['tgl']} sampai {hari[-1]['tgl']}")
