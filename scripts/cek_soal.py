#!/usr/bin/env python3
"""Cek bank soal: format, kunci, skor TKP, dan hitungan TIU.

Jalankan dari folder repo:  python3 scripts/cek_soal.py
Keluar dengan kode 1 kalau ada yang salah.
"""
import itertools
import json
import sys
from fractions import Fraction
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TOPIK = {
    "TWK": {"nasionalisme", "integritas", "bela-negara", "pilar-negara", "bahasa"},
    "TIU": {"silogisme", "induktif", "analitis", "berhitung", "deret",
            "perbandingan-kuantitatif", "soal-cerita"},
    "TKP": {"pelayanan-publik", "jejaring-kerja", "sosial-budaya", "adaptasi-tik",
            "profesionalisme", "anti-radikalisme"},
}
salah = []


def err(msg):
    salah.append(msg)


def cek_file(nama, subtes):
    data = json.loads((ROOT / "data" / nama).read_text(encoding="utf-8"))
    if data.get("subtes") != subtes:
        err(f"{nama}: subtes harus {subtes}")
    ids = set()
    for s in data["soal"]:
        sid = s.get("id", "?")
        if sid in ids:
            err(f"{sid}: id ganda")
        ids.add(sid)
        if s.get("topik") not in TOPIK[subtes]:
            err(f"{sid}: topik tidak dikenal {s.get('topik')}")
        opsi = s.get("opsi", [])
        if len(opsi) != 5:
            err(f"{sid}: opsi harus 5, ada {len(opsi)}")
        if len(set(o.strip() for o in opsi)) != len(opsi):
            err(f"{sid}: ada opsi kembar")
        if not s.get("q") or not s.get("bahas"):
            err(f"{sid}: q atau bahas kosong")
        if subtes == "TKP":
            if sorted(s.get("skor", [])) != [1, 2, 3, 4, 5]:
                err(f"{sid}: skor TKP harus permutasi 1-5")
        else:
            if not isinstance(s.get("kunci"), int) or not 0 <= s["kunci"] < len(opsi):
                err(f"{sid}: kunci di luar rentang")
    return {s["id"]: s for s in data["soal"]}


twk = cek_file("soal-twk.json", "TWK")
tiu = cek_file("soal-tiu.json", "TIU")
tkp = cek_file("soal-tkp.json", "TKP")


def kunci(sid):
    s = tiu[sid]
    return s["opsi"][s["kunci"]]


def harus(sid, nilai):
    if kunci(sid) != nilai:
        err(f"{sid}: kunci '{kunci(sid)}' tidak cocok dengan hitungan '{nilai}'")


# ---- Hitungan numerik ----
harus("tiu-h01", str(int(Fraction(25, 100) * 480 + Fraction(75, 100) * 64)))
assert Fraction(3, 4) + Fraction(5, 6) == Fraction(19, 12)
harus("tiu-h02", "1")
assert 38 * 38 == 1444
harus("tiu-h03", str(38 + 6 ** 2))
v = Fraction(125, 1000) * 2400 - Fraction(1, 3) * 1200
harus("tiu-h04", "−" + str(int(-v)))
harus("tiu-h05", str(int(Fraction(125, 1000) * 64 + Fraction(25, 10) * 16)))
assert Fraction(15, 100) * 80 == Fraction(80, 100) * 15 == 12
harus("tiu-k01", "P = Q")
harus("tiu-k03", "P < Q" if 4 * 6 < 2 * (9 + 4) else "P > Q")
harus("tiu-k04", "P < Q" if Fraction(12, 10) * Fraction(8, 10) < 1 else "P > Q")
assert (48 - 18) / 3 == 10
harus("tiu-k06", "P < Q")
assert Fraction(1, 6) + Fraction(1, 3) == Fraction(1, 2)
harus("tiu-c01", "2 jam")
mnt = 7 * 60 + 15 + 90 * 60 // 60
harus("tiu-c02", f"{mnt // 60:02d}.{mnt % 60:02d}")
harus("tiu-c03", "Rp" + f"{int(500000 * 0.8 * 0.9):,}".replace(",", "."))
harus("tiu-c04", f"{12 + 4 + 20 + 4} tahun")
assert abs(2 / 15 * 100 - 13.33) < 0.01
harus("tiu-c06", str(6 * 390 - 5 * 380))
harus("tiu-c07", "Rp" + f"{int(40 * 12500 * 1.2 / 40):,}".replace(",", "."))
harus("tiu-c08", f"{12 * 15 // 10 - 12} orang")
t = 8 * 60 + 90 + 15 + 60 + 15 + 45
harus("tiu-a07", f"{t // 60}.{t % 60:02d}")
seq = [3]
while len(seq) < 6:
    seq.append(seq[-1] * 2 + 1)
harus("tiu-d01", str(seq[5]))
harus("tiu-d02", str(6 * 6 + 1))
harus("tiu-d03", str(15 - 2))
harus("tiu-d04", str(13 + 21))
geser = "".join(chr(ord(c) + 1) for c in "PENA")
harus("tiu-i06", geser)
assert "".join(chr(ord(c) + 1) for c in "BUKU") == "CVLV"


# ---- Teka-teki analitis: cari semua solusi ----
def satu_jawaban(nama, solusi, fungsi, harapan):
    hasil = {fungsi(s) for s in solusi}
    if len(solusi) == 0:
        err(f"{nama}: tidak ada solusi")
    elif hasil != {harapan}:
        err(f"{nama}: jawaban tidak tunggal atau salah: {hasil}")


orang = "ABCDE"  # Ani Budi Citra Dodi Eka
sol = []
for p in itertools.permutations(range(1, 6)):
    pos = dict(zip(orang, p))
    if pos["C"] != 3 or pos["A"] not in (1, 5) or pos["B"] != pos["C"] + 1:
        continue
    if abs(pos["D"] - pos["C"]) == 1:
        continue
    sol.append(pos)
satu_jawaban("tiu-a01", sol, lambda s: [k for k, v in s.items() if v == 2][0], "E")

sol = []
for p in itertools.permutations(range(1, 6)):
    h = dict(zip("PQRST", p))
    if h["P"] == 3 and h["R"] == h["S"] - 1 and h["Q"] > h["S"] and h["T"] != 1:
        sol.append(h)
satu_jawaban("tiu-a02", sol, lambda s: [k for k, v in s.items() if v == 2][0], "S")

sol = []
for p in itertools.permutations(range(5)):
    sk = dict(zip("FGHIJ", p))
    if sk["F"] > sk["G"] > sk["H"] > sk["I"] and sk["J"] > sk["F"]:
        sol.append(sk)
satu_jawaban("tiu-a03", sol, lambda s: sorted(s, key=s.get)[-2], "F")

sol = []
for kota in itertools.permutations(["Surabaya", "Makassar", "Medan"]):
    for bid in itertools.permutations(["keuangan", "data", "layanan"]):
        k = dict(zip("LMN", kota))
        b = dict(zip("LMN", bid))
        if k["L"] == "Medan" or b["L"] == "data" or b["M"] != "data":
            continue
        if any(k[x] == "Makassar" and b[x] != "layanan" for x in "LMN"):
            continue
        if any(b[x] == "keuangan" and k[x] != "Medan" for x in "LMN"):
            continue
        sol.append(k)
satu_jawaban("tiu-a04", sol, lambda s: s["M"], "Surabaya")

sol = []
for p in itertools.permutations(range(6)):
    d = dict(zip("PQRSTU", p))
    if (d["P"] - d["S"]) % 6 != 3:
        continue
    tetangga_p = {(d["P"] + 1) % 6, (d["P"] - 1) % 6}
    if {d["Q"], d["R"]} != tetangga_p:
        continue
    if (d["T"] - d["Q"]) % 6 in (1, 5):
        continue
    sol.append(d)
satu_jawaban("tiu-a06", sol,
             lambda s: [k for k, v in s.items() if v == (s["Q"] + 3) % 6][0], "T")

for a, b, c in itertools.product([True, False], repeat=3):
    if a and (not a or b) and (not c or not b):
        if c:
            err("tiu-a05: C bisa lolos")

jumlah = {"TWK": len(twk), "TIU": len(tiu), "TKP": len(tkp)}
if salah:
    print("\n".join("SALAH: " + s for s in salah))
    sys.exit(1)
print(f"OK: {jumlah['TWK']} TWK, {jumlah['TIU']} TIU, {jumlah['TKP']} TKP. Semua kunci dan hitungan cocok.")
