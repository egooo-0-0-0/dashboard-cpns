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

# ---- Tambahan Desember 2026: soal model 2026 dari cakupan bahan lama ----
harus("tiu-h06", str(int(Fraction(15, 100) * 360 + Fraction(4, 10) * 85)))
harus("tiu-h07", str(int(Fraction(25, 10) * Fraction(4, 10) + Fraction(12, 10) / Fraction(3, 10))))
harus("tiu-h08", str(int(Fraction(3, 8) * 640 - Fraction(5, 16) * 480)))
assert Fraction(12, 100) ** 2 == Fraction(144, 10000)
harus("tiu-h09", str(int(Fraction(12, 100) * 50)))
harus("tiu-h10", "−" + str(-((-4) ** 3 + 5 ** 2 * 2)))
harus("tiu-k07", "P < Q" if Fraction(3, 7) < Fraction(4, 9) else "P > Q")
for x, y in itertools.product([1, 2, 7.5], [-1, -3, -0.5]):
    assert x - y > x + y
harus("tiu-k08", "P > Q")
assert Fraction(12 + 15 + 18, 3) == sorted([11, 15, 30])[1]
harus("tiu-k09", "P = Q")
assert [a for a in range(-10, 11) if a * a == 2 * a and a != 0] == [2]
harus("tiu-k10", "P = Q")
harus("tiu-k11", "P > Q" if 2 ** 5 > 5 ** 2 else "P < Q")
jam = 8 + 180 // (50 + 40)
harus("tiu-c09", f"{jam:02d}.00")
assert Fraction(40 * 30, 60) / (60 - 40) == 1
harus("tiu-c10", "1 jam")
harus("tiu-c11", f"{(100000 - 80000) * 100 // 80000}%")
harus("tiu-c12", "Rp" + f"{int(2000000 * Fraction(6, 100) * Fraction(8, 12)):,}".replace(",", "."))
harus("tiu-c13", f"{8 * 15 // 12} jam")
harus("tiu-c14", f"{(46000 - 40000) * 100 // 40000}%")
anak = [a for a in range(1, 60) if (60 - a) - 5 == 4 * (a - 5)]
harus("tiu-c15", f"{60 - anak[0]} tahun")
harus("tiu-c16", f"{6 * 250000 // 100000} km")
harus("tiu-c17", "1/2" if Fraction(len([n for n in range(1, 7) if n in (2, 3, 5)]), 6) == Fraction(1, 2) else "?")
harus("tiu-d05", str(6 ** 2))
harus("tiu-d06", str(50 - 25))
harus("tiu-d07", str(6 * 7))
harus("tiu-d08", chr(ord("A") + 21 - 1))
assert [1, 3, 6, 10, 15] == [ord(c) - 64 for c in "ACFJO"]
harus("tiu-c11", "25%")


def sandi(kata):
    return "".join(chr(ord(c) + (1 if i % 2 == 0 else -1)) for i, c in enumerate(kata))


assert sandi("SORE") == "TNSD"
harus("tiu-i07", sandi("PINTU"))
harus("tiu-i09", f"{210 + 30 * 2} orang")

sol = []
for p in itertools.permutations(range(1, 6)):
    x = dict(zip("ABCDE", p))  # Ari Budi Citra Dedi Eko
    if x["D"] == 5 and x["E"] < x["A"] and x["C"] == x["A"] + 1 and x["B"] > x["A"]:
        sol.append(x)
satu_jawaban("tiu-a08", sol, lambda s: [k for k, v in s.items() if v == 3][0], "C")
nama_a08 = {"C": "Citra"}
harus("tiu-a08", nama_a08["C"])

hari = ["Senin", "Selasa", "Rabu", "Kamis"]
sol = []
for p in itertools.permutations(range(4)):
    r = dict(zip("WXYZ", p))
    if r["Y"] == 2 and r["W"] < r["X"] and r["X"] != 3 and r["Z"] != 0:
        sol.append(r)
satu_jawaban("tiu-a09", sol, lambda s: [k for k, v in s.items() if v == 3][0], "Z")

kotak = ["Merah", "Biru", "Hijau"]
cocok = []
for h in kotak:
    benar = [h == "Merah", h != "Biru", h != "Merah"]
    if sum(benar) == 1:
        cocok.append(h)
if cocok != ["Biru"]:
    err(f"tiu-a10: jawaban {cocok}")
harus("tiu-a10", "Biru")

sol = []
for tim in itertools.product([0, 1], repeat=6):
    t = dict(zip("ABCDEF", tim))
    if sum(tim) != 3 or t["A"] != 0:
        continue
    if t["A"] == t["B"] or t["C"] != t["A"] or t["D"] != t["B"] or t["E"] == t["C"]:
        continue
    sol.append(t)
satu_jawaban("tiu-a11", sol,
             lambda s: " dan ".join(k for k in "ABCDF" if s[k] == s["E"]), "B dan D")

kode = []
for a, b, c in itertools.permutations(range(1, 10), 3):
    if a % 2 == 0 and b % 2 == 1 and c == b + 2 and a + b + c == 14 and a > c:
        kode.append(f"{a}{b}{c}")
if kode != ["635"]:
    err(f"tiu-a12: kode {kode}")
harus("tiu-a12", "635")
urut = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"]
harus("tiu-a13", urut[(1 + 100) % 7])

jumlah = {"TWK": len(twk), "TIU": len(tiu), "TKP": len(tkp)}
if salah:
    print("\n".join("SALAH: " + s for s in salah))
    sys.exit(1)
print(f"OK: {jumlah['TWK']} TWK, {jumlah['TIU']} TIU, {jumlah['TKP']} TKP. Semua kunci dan hitungan cocok.")
