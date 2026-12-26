#!/usr/bin/env python3
"""Cek 5 sesi tryout di data/tryout/: jumlah soal, kisi-kisi 2026, kunci, dan panjang opsi.

Jalankan dari folder repo:  python3 scripts/cek_tryout.py
Keluar dengan kode 1 kalau ada yang salah.
"""
import json
import re
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
D = ROOT / "data" / "tryout"
# Materi KepmenPANRB 674/2026 dan jumlah soal per topik di app ini
KISI = {
    "TWK": {"nasionalisme": 6, "integritas": 5, "bela-negara": 6, "pilar-negara": 8, "bahasa": 5},
    "TIU": {"silogisme": 4, "induktif": 5, "analitis": 4, "berhitung": 3, "deret": 3,
            "perbandingan-kuantitatif": 3, "soal-cerita": 4,
            "figural-serial": 3, "figural-analogi": 2, "figural-matriks": 4},
    "TKP": {"pelayanan-publik": 8, "jejaring-kerja": 8, "sosial-budaya": 7,
            "adaptasi-tik": 7, "profesionalisme": 8, "anti-radikalisme": 7},
}
GAMBAR = {"serial": 4, "analogi": 3, "matriks": 8}
# Sudah tidak ada di kisi-kisi 2026
USANG = re.compile(r"\b(sinonim|antonim|analogi kata|ketidaksamaan|padanan kata|lawan kata)\b", re.I)
salah = []
sama = {}
terpanjang, total = Counter(), Counter()


def kunci_gambar(o):
    rot, titik = o["rot"] % 360, o["titik"]
    if o["jenis"] == "bentuk":
        if o["bentuk"] == "lingkaran":
            rot = 0
        elif o["bentuk"] in ("persegi", "belahketupat"):
            rot %= 90
        if o["isi"] == "penuh":
            titik = 0
    return (o["jenis"], o.get("bentuk", ""), rot, o["isi"], titik)


indeks = json.loads((D / "indeks.json").read_text(encoding="utf-8"))
for info in indeks["sesi"]:
    d = json.loads((D / info["berkas"]).read_text(encoding="utf-8"))
    nama, soal = d["id"], d["soal"]
    if [s["no"] for s in soal] != list(range(1, 111)):
        salah.append(f"{nama}: nomor harus 1-110 berurutan")
    for sub, topik in KISI.items():
        bag = [s for s in soal if s["subtes"] == sub]
        if Counter(s["topik"] for s in bag) != Counter(topik):
            salah.append(f"{nama}: jumlah soal per topik {sub} tidak sesuai kisi-kisi")
        if [sum(s["tingkat"] == t for s in bag) for t in (1, 2, 3)] != info["tingkat"][sub]:
            salah.append(f"{nama}: jumlah tingkat {sub} tidak cocok dengan indeks")
    for s in soal:
        sid, op = s["id"], s["opsi"]
        gambar = isinstance(op[0], dict)
        unik = {kunci_gambar(o) for o in op} if gambar else {o.strip() for o in op}
        if len(op) != 5 or len(unik) != 5:
            salah.append(f"{sid}: opsi harus 5 dan semuanya berbeda")
        if len(s["q"]) < 8 or len(s["bahas"]) < 20:
            salah.append(f"{sid}: soal atau pembahasan terlalu pendek")
        if USANG.search(s["q"]):
            salah.append(f"{sid}: memakai materi yang sudah tidak diuji")
        if s["subtes"] == "TKP":
            if sorted(s["skor"]) != [1, 2, 3, 4, 5]:
                salah.append(f"{sid}: skor TKP harus 1-5")
            baik = s["skor"].index(5)
        else:
            baik = s["kunci"]
            if baik not in range(5):
                salah.append(f"{sid}: kunci di luar rentang")
        if "fig" in s and len(s["fig"]["gambar"]) != GAMBAR[s["fig"]["pola"]]:
            salah.append(f"{sid}: jumlah gambar salah")
        if "tabel" in s and any(len(b) != len(s["tabel"]["kepala"]) for b in s["tabel"]["baris"]):
            salah.append(f"{sid}: tabel tidak rapi")
        tanda = json.dumps([s["q"], s.get("fig"), sorted(map(str, op))], ensure_ascii=False)
        if tanda in sama:
            salah.append(f"{sid}: sama dengan {sama[tanda]}")
        sama[tanda] = sid
        if not gambar:
            pj = [len(o) for o in op]
            total[s["subtes"]] += 1
            terpanjang[s["subtes"]] += pj[baik] == max(pj) and pj.count(max(pj)) == 1

for sub in total:
    p = 100 * terpanjang[sub] // total[sub]
    print(f"{sub}: jawaban terbaik = opsi terpanjang pada {p}% soal" + ("  PERINGATAN: di atas 40%" if p > 40 else ""))
if salah:
    print("\n".join(salah))
    sys.exit(1)
print(f"OK: {len(indeks['sesi'])} sesi, {len(sama)} soal, semuanya sesuai kisi-kisi 2026.")
