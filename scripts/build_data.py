#!/usr/bin/env python3
"""Ubah hasil baca Sheet CPNS (raw/*.json) menjadi data/data.json untuk website.

Cara pakai:  python3 scripts/build_data.py

Tiap file raw/<bagian>.json berisi hasil `readCells` dari konektor Claude Docs,
boleh utuh ({"verdict": ..., "value": {...}}) atau hanya objek "value"-nya
({"revision": ..., "sheet": ..., "rows": {"3": [...], ...}}).

Kalau satu bagian rusak, kosong, atau kolomnya berubah, bagian itu diambil dari
data/data.json yang lama (fallback) dan dicatat di "warnings", supaya website
tidak pernah tampil kosong karena satu kesalahan input.
"""

from __future__ import annotations

import json
import re
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "raw"
OUT = ROOT / "data" / "data.json"
WIB = timezone(timedelta(hours=7))
SHEET_URL = "https://claude.ai/artifact/X7isNtCiockd4ayLqdnhnJ"

# bagian -> (baris header di Sheet, kolom wajib, kolom angka, kolom tanggal)
SECTIONS = {
    "formasi": (3, ["Instansi", "Jabatan", "Kuota", "Studi Pembangunan?"], ["Kuota"], []),
    "riwayat": (1, ["Tanggal cek", "Kebutuhan sudah tayang", "Formasi S-1 Studi Pembangunan"],
                ["Instansi sudah tayang", "Kebutuhan sudah tayang", "Formasi S-1 Studi Pembangunan"], ["Tanggal cek"]),
    "bidang": (3, ["Bidang", "Kuota 2026", "S-1 Studi Pembangunan?"], ["Kuota 2026", "Keketatan acuan (pelamar/kursi)"], []),
    "keketatan": (3, ["Instansi / lingkup", "Tahun", "Pelamar per kursi"], ["Tahun", "Formasi", "Pelamar", "Pelamar per kursi"], []),
}

BULAN = {"jan": 1, "feb": 2, "mar": 3, "apr": 4, "mei": 5, "may": 5, "jun": 6, "jul": 7,
         "agu": 8, "agt": 8, "aug": 8, "sep": 9, "okt": 10, "oct": 10, "nov": 11, "des": 12, "dec": 12}


def cell(c):
    """Nilai polos dari satu sel Claude Sheet."""
    if c is None:
        return None
    if isinstance(c, (int, float, str, bool)):
        return c
    if isinstance(c, list):
        return ", ".join(str((u or {}).get("name", "")) for u in c)
    if isinstance(c, dict):
        if "formula" in c or "spilledFrom" in c:
            return cell(c.get("value"))
        if "number" in c:
            return c["number"]
        if "error" in c:
            return str(c["error"])
        if "markdown" in c:
            s = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", str(c["markdown"]))
            return re.sub(r"\*\*|</?u>|~~", "", s)
        for k in ("dateTime", "date", "time", "name"):
            if c.get(k):
                return c[k]
    return None


def to_num(v):
    if v is None or v == "":
        return None
    if isinstance(v, bool):
        return None
    if isinstance(v, (int, float)):
        return v if v == v else None  # buang NaN
    s = str(v).strip().replace("−", "-")
    if re.fullmatch(r"-?\d{1,3}(\.\d{3})+(,\d+)?", s):
        s = s.replace(".", "").replace(",", ".")
    else:
        s = s.replace(",", ".")
    try:
        return float(s)
    except ValueError:
        return None


def to_datetime(v):
    """ISO 'YYYY-MM-DDTHH:MM:SS' (jam WIB apa adanya) atau None."""
    if v is None or v == "":
        return None
    if isinstance(v, (int, float)):  # nomor seri tanggal ala spreadsheet
        d = datetime(1899, 12, 30) + timedelta(days=float(v))
        return d.strftime("%Y-%m-%dT%H:%M:%S")
    s = str(v).strip()
    m = re.match(r"(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{1,2}):(\d{2})(?::(\d{2}))?)?", s)
    if m:
        y, mo, d, h, mi, se = m.groups()
        return f"{y}-{mo}-{d}T{int(h or 0):02d}:{int(mi or 0):02d}:{int(se or 0):02d}"
    m = re.match(r"(\d{1,2})\s+([A-Za-z]{3})[a-z]*\s+(\d{4})(?:[, ]+(\d{1,2})[.:](\d{2}))?", s)
    if m and m.group(2).lower() in BULAN:
        d, mo, y, h, mi = m.groups()
        return f"{y}-{BULAN[mo.lower()]:02d}-{int(d):02d}T{int(h or 0):02d}:{int(mi or 0):02d}:00"
    return None


def load_raw(name):
    path = RAW / f"{name}.json"
    if not path.exists():
        raise ValueError(f"file {path.name} tidak ada")
    obj = json.loads(path.read_text(encoding="utf-8"))
    if isinstance(obj, dict) and obj.get("verdict") not in (None, "allow"):
        raise ValueError(f"Sheet menolak dibaca: {obj.get('detail') or obj.get('verdict')}")
    if isinstance(obj, dict) and isinstance(obj.get("value"), dict):
        obj = obj["value"]
    if not isinstance(obj, dict) or not isinstance(obj.get("rows"), dict):
        raise ValueError("format tidak dikenali (tidak ada 'rows')")
    return obj


def table(name):
    header_row, required, numeric, dates = SECTIONS[name]
    raw = load_raw(name)
    rows = raw["rows"]
    header = rows.get(str(header_row))
    if not header:
        raise ValueError(f"baris header {header_row} kosong")
    cols = []
    for i, h in enumerate(header):
        t = cell(h)
        cols.append(str(t).strip() if t not in (None, "") else f"Kolom {i + 1}")
    missing = [c for c in required if c not in cols]
    if missing:
        raise ValueError("kolom hilang/berganti nama: " + ", ".join(missing))
    out = []
    for key in sorted((k for k in rows if k.isdigit() and int(k) > header_row), key=int):
        cells = rows[key] or []
        rec = {"Baris": int(key)}
        for i, col in enumerate(cols):
            rec[col] = cell(cells[i]) if i < len(cells) else None
        if all(rec[c] in (None, "") for c in cols):
            continue
        for col in numeric:
            if col in rec:
                rec[col] = to_num(rec[col])
        for col in dates:
            if col in rec:
                rec[col] = to_datetime(rec[col])
        out.append(rec)
    if not out:
        raise ValueError("tidak ada baris data")
    return out, raw.get("revision")


def ringkasan():
    raw = load_raw("ringkasan")
    out = []
    for key in sorted((k for k in raw["rows"] if k.isdigit()), key=int):
        cells = raw["rows"][key] or []
        item = cell(cells[0]) if cells else None
        if item in (None, ""):
            continue
        out.append({"Baris": int(key), "Item": str(item), "Nilai": cell(cells[1]) if len(cells) > 1 else None})
    if not out:
        raise ValueError("tidak ada baris data")
    return out, raw.get("revision")


MAX_LOG = 80


def norm(v):
    return re.sub(r"\s+", " ", "" if v is None else str(v)).strip().lower()


def formasi_key(r):
    return "|".join(norm(r.get(k)) for k in ("Instansi", "Jabatan", "Catatan"))


def status_label(v):
    s = norm(v)
    return "Persis" if s == "ya" else "Mirip" if s == "mirip" else "Lainnya"


def show(v):
    if v is None or v == "":
        return "kosong"
    if isinstance(v, float) and v.is_integer():
        return f"{int(v):,}".replace(",", ".")
    return str(v)


def stats(d):
    """Angka ringkas sebuah snapshot data.json."""
    rows = d.get("formasi") or []
    def pick(status):
        sel = [r for r in rows if norm(r.get("Studi Pembangunan?")) == status]
        return len(sel), sum((r.get("Kuota") or 0) for r in sel)
    fp, kp = pick("ya")
    fm, km = pick("mirip")
    cek = sorted((r for r in d.get("riwayat") or [] if r.get("Tanggal cek")), key=lambda r: r["Tanggal cek"])
    last = next((r for r in reversed(cek) if r.get("Kebutuhan sudah tayang") is not None), None)
    return {
        "formasi_persis": fp, "kursi_persis": kp, "formasi_mirip": fm, "kursi_mirip": km,
        "instansi": last.get("Instansi sudah tayang") if last else None,
        "kebutuhan": last.get("Kebutuhan sudah tayang") if last else None,
        "baris_formasi": len(rows),
    }


def diff_entry(old, new):
    """Satu catatan pembaruan, atau None kalau tidak ada yang berubah / belum ada data pembanding."""
    if not old.get("formasi"):
        return None
    brief = lambda r: {"key": formasi_key(r), "Instansi": r.get("Instansi"), "Jabatan": r.get("Jabatan"),
                       "Kuota": r.get("Kuota"), "Status": status_label(r.get("Studi Pembangunan?")), "Catatan": r.get("Catatan")}

    o_rows = {formasi_key(r): r for r in old.get("formasi") or []}
    n_rows = {formasi_key(r): r for r in new.get("formasi") or []}
    baru = [brief(n_rows[k]) for k in n_rows if k not in o_rows]
    dihapus = [brief(o_rows[k]) for k in o_rows if k not in n_rows]
    berubah = []
    for k in n_rows.keys() & o_rows.keys():
        a, b = o_rows[k], n_rows[k]
        ch = []
        for col, label in (("Kuota", "Kursi"), ("Studi Pembangunan?", "Kecocokan"), ("Gaji/bulan (Rp juta)", "Gaji"),
                           ("Jurusan terdekat yang tercantum", "Jurusan")):
            if norm(a.get(col)) != norm(b.get(col)):
                va, vb = a.get(col), b.get(col)
                if col == "Studi Pembangunan?":
                    va, vb = status_label(va), status_label(vb)
                ch.append(f"{label}: {show(va)} → {show(vb)}")
        if ch:
            item = brief(b)
            item["perubahan"] = ch
            berubah.append(item)

    o_bid = {norm(r.get("Bidang")): r for r in old.get("bidang") or []}
    bidang = []
    for r in new.get("bidang") or []:
        a = o_bid.get(norm(r.get("Bidang")))
        if not a or norm(r.get("Bidang")) == "total":
            continue
        ch = [f"{label}: {show(a.get(col))} → {show(r.get(col))}"
              for col, label in (("S-1 Studi Pembangunan?", "Status"), ("Peluang buat kamu", "Peluang"), ("Kuota 2026", "Kuota"))
              if norm(a.get(col)) != norm(r.get(col))]
        if ch:
            bidang.append({"Bidang": r.get("Bidang"), "perubahan": ch})

    kkey = lambda r: norm(r.get("Instansi / lingkup")) + "|" + norm(r.get("Tahun"))
    o_kek = {kkey(r): r for r in old.get("keketatan") or []}
    kek_baru, kek_berubah = [], []
    for r in new.get("keketatan") or []:
        item = {"Instansi / lingkup": r.get("Instansi / lingkup"), "Tahun": r.get("Tahun"),
                "Pelamar": r.get("Pelamar"), "Pelamar per kursi": r.get("Pelamar per kursi")}
        a = o_kek.get(kkey(r))
        if a is None:
            kek_baru.append(item)
        elif norm(a.get("Pelamar")) != norm(r.get("Pelamar")) or norm(a.get("Formasi")) != norm(r.get("Formasi")):
            item["perubahan"] = [f"Pelamar: {show(a.get('Pelamar'))} → {show(r.get('Pelamar'))}"]
            kek_berubah.append(item)

    o_cek = {r.get("Tanggal cek") for r in old.get("riwayat") or []}
    catatan = [{"cek": r.get("Tanggal cek"), "teks": r.get("Yang berubah")}
               for r in new.get("riwayat") or [] if r.get("Tanggal cek") and r.get("Tanggal cek") not in o_cek]

    s_old, s_new = stats(old), stats(new)
    ringkas = {k: [s_old[k], s_new[k]] for k in s_new if s_old[k] != s_new[k]}

    if not (baru or dihapus or berubah or bidang or kek_baru or kek_berubah or catatan or ringkas):
        return None
    cek = sorted((r.get("Tanggal cek") for r in new.get("riwayat") or [] if r.get("Tanggal cek")))
    return {
        "waktu": new["generated_at"], "cek": cek[-1] if cek else None, "ringkas": ringkas,
        "formasi_baru": baru, "formasi_berubah": berubah, "formasi_dihapus": dihapus,
        "bidang_berubah": bidang, "keketatan_baru": kek_baru, "keketatan_berubah": kek_berubah, "catatan": catatan,
    }


def main():
    old = {}
    if OUT.exists():
        try:
            old = json.loads(OUT.read_text(encoding="utf-8"))
        except Exception:
            old = {}

    data = {"generated_at": datetime.now(WIB).strftime("%Y-%m-%dT%H:%M:%S"),
            "sheet_url": SHEET_URL, "warnings": []}
    revisions = []
    ok = 0
    for name in list(SECTIONS) + ["ringkasan"]:
        try:
            rows, rev = ringkasan() if name == "ringkasan" else table(name)
            data[name] = rows
            ok += 1
            if rev is not None:
                revisions.append(rev)
        except Exception as e:  # fallback ke data lama
            msg = f"{name}: {e}"
            if old.get(name):
                data[name] = old[name]
                msg += " (memakai data sebelumnya)"
            else:
                data[name] = []
            data["warnings"].append(msg)
            print("PERINGATAN", msg, file=sys.stderr)

    data["sheet_revision"] = max(revisions) if revisions else old.get("sheet_revision")

    # Pemeriksaan kewajaran supaya angka aneh tidak lolos tanpa disadari.
    ya = [r for r in data["formasi"] if str(r.get("Studi Pembangunan?") or "").strip().lower() == "ya"]
    if not ya:
        data["warnings"].append("formasi: tidak ada baris berstatus Ya")
    if any(r.get("Tanggal cek") is None for r in data["riwayat"]):
        data["warnings"].append("riwayat: ada tanggal cek yang tidak terbaca; baris itu dilewati di grafik")

    if ok == 0 and not old:
        print("GAGAL: tidak ada bagian yang bisa dibaca", file=sys.stderr)
        sys.exit(1)

    # Catatan pembaruan: apa saja yang berubah dibanding data.json sebelumnya.
    log = list(old.get("pembaruan") or [])
    entry = diff_entry(old, data)
    if entry:
        log.append(entry)
        print(f"Pembaruan dicatat: formasi baru {len(entry['formasi_baru'])}, berubah {len(entry['formasi_berubah'])}, "
              f"dihapus {len(entry['formasi_dihapus'])}, bidang {len(entry['bidang_berubah'])}, "
              f"keketatan baru {len(entry['keketatan_baru'])}, cek baru {len(entry['catatan'])}")
    else:
        print("Tidak ada perubahan dibanding data sebelumnya; catatan pembaruan tidak ditambah.")
    data["pembaruan"] = log[-MAX_LOG:]

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"OK: {OUT.relative_to(ROOT)} | formasi {len(data['formasi'])}, persis {len(ya)}, "
          f"riwayat {len(data['riwayat'])}, bidang {len(data['bidang'])}, keketatan {len(data['keketatan'])}, "
          f"ringkasan {len(data['ringkasan'])}, revisi Sheet {data['sheet_revision']}, peringatan {len(data['warnings'])}")


if __name__ == "__main__":
    main()
