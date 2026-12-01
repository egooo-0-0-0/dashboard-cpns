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

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"OK: {OUT.relative_to(ROOT)} | formasi {len(data['formasi'])}, persis {len(ya)}, "
          f"riwayat {len(data['riwayat'])}, bidang {len(data['bidang'])}, keketatan {len(data['keketatan'])}, "
          f"ringkasan {len(data['ringkasan'])}, revisi Sheet {data['sheet_revision']}, peringatan {len(data['warnings'])}")


if __name__ == "__main__":
    main()
