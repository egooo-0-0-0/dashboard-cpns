#!/usr/bin/env python3
"""Cek data/jobdesk.json terhadap data/data.json.

Dipakai tugas terjadwal setelah build_data.py:
  python3 scripts/cek_jobdesk.py

Mencetak:
  - "BELUM ADA: <jabatan> | <instansi> | <status> | <n> formasi" untuk tiap jabatan
    di data.json yang belum punya ringkasan tugas di jobdesk.json;
  - "SALAH FORMAT: ..." bila sebuah entri jobdesk.json tidak sesuai format;
  - "OK: ..." bila semua jabatan sudah tercakup dan formatnya benar.

Kunci jabatan dicocokkan seperti di assets/formasi.js: teks Jabatan sebelum " – ",
spasi dirapikan, huruf kecil.

Kode keluar 0 bila OK, 1 bila ada BELUM ADA, 2 bila ada SALAH FORMAT atau file rusak.
"""
import json
import re
import sys
from collections import OrderedDict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / 'data' / 'data.json'
JOBS = ROOT / 'data' / 'jobdesk.json'

STATUS = {'ya': 'Persis', 'mirip': 'Mirip'}


def norm(s):
    return re.sub(r'\s+', ' ', str('' if s is None else s)).strip().lower()


def base(jabatan):
    return norm(str(jabatan or '').split(' – ')[0])


def check_entry(name, e):
    errs = []
    if not isinstance(e, dict):
        return [f'{name}: entri harus objek']
    if not isinstance(e.get('ringkas'), str):
        errs.append(f'{name}: kunci "ringkas" wajib dan harus teks')
    for k in ('jenis', 'tugas_judul', 'catatan'):  # boleh tidak ada
        if k in e and not isinstance(e[k], str):
            errs.append(f'{name}: kunci "{k}" harus teks')
    if not isinstance(e.get('tugas'), list) or not all(isinstance(t, str) and t.strip() for t in e.get('tugas', [])):
        errs.append(f'{name}: "tugas" harus daftar teks')
    dasar = e.get('dasar')
    if not isinstance(dasar, list):
        errs.append(f'{name}: "dasar" harus daftar')
    else:
        for i, d in enumerate(dasar):
            if not isinstance(d, dict) or not isinstance(d.get('judul'), str) or not d['judul'].strip():
                errs.append(f'{name}: dasar[{i}] butuh "judul"')
            elif 'url' in d and d['url'] and not str(d['url']).startswith('https://'):
                errs.append(f'{name}: dasar[{i}].url harus diawali https://')
    if not str(e.get('ringkas', '')).strip():
        errs.append(f'{name}: "ringkas" kosong')
    return errs


def main():
    try:
        data = json.loads(DATA.read_text(encoding='utf-8'))
    except Exception as ex:  # noqa: BLE001
        print(f'SALAH FORMAT: data/data.json tidak bisa dibaca ({ex})')
        return 2
    try:
        jobs = json.loads(JOBS.read_text(encoding='utf-8'))
    except Exception as ex:  # noqa: BLE001
        print(f'SALAH FORMAT: data/jobdesk.json bukan JSON yang sah ({ex})')
        return 2

    errs = []
    if not isinstance(jobs, dict) or not isinstance(jobs.get('jabatan'), dict):
        print('SALAH FORMAT: data/jobdesk.json harus punya objek "jabatan"')
        return 2
    if not re.fullmatch(r'\d{4}-\d{2}-\d{2}', str(jobs.get('diperbarui', ''))):
        errs.append('"diperbarui" harus tanggal YYYY-MM-DD')
    for name, e in jobs['jabatan'].items():
        errs.extend(check_entry(name, e))
    known = {norm(k) for k in jobs['jabatan']}

    missing = OrderedDict()
    for r in data.get('formasi', []):
        key = base(r.get('Jabatan'))
        if not key or key in known:
            continue
        m = missing.setdefault(key, {'jabatan': str(r.get('Jabatan')).split(' – ')[0].strip(),
                                     'instansi': OrderedDict(), 'status': set(), 'n': 0})
        m['instansi'][str(r.get('Instansi', '')).strip()] = True
        m['status'].add(STATUS.get(norm(r.get('Studi Pembangunan?')), 'Lainnya'))
        m['n'] += 1

    for e in errs:
        print('SALAH FORMAT:', e)
    for m in missing.values():
        print(f"BELUM ADA: {m['jabatan']} | {', '.join(m['instansi'])} | {'/'.join(sorted(m['status']))} | {m['n']} formasi")

    if errs:
        return 2
    if missing:
        return 1
    n = len({base(r.get('Jabatan')) for r in data.get('formasi', []) if base(r.get('Jabatan'))})
    print(f'OK: semua {n} jabatan punya ringkasan tugas (jobdesk.json diperbarui {jobs["diperbarui"]})')
    return 0


if __name__ == '__main__':
    sys.exit(main())
