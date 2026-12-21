#!/usr/bin/env python3
"""Menyusun buku/Buku-Materi-SKD-2026.pdf dari data/materi.json, data/kartu.json, dan data/rencana.json.

Ukuran halaman 100 x 178 mm (rasio layar ponsel), jadi nyaman dibaca di HP tanpa zoom
dan tetap bisa dicetak (dua halaman per lembar A4). Dua kali render: render pertama
mencari nomor halaman tiap bab untuk daftar isi.

Butuh: pip install playwright pypdf  &&  playwright install chromium
Jalankan dari folder repo:  python3 scripts/build_buku.py
"""
import html
import json
import re
import tempfile
from pathlib import Path

from playwright.sync_api import sync_playwright
from pypdf import PdfReader

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "buku" / "Buku-Materi-SKD-2026.pdf"
FONT = (ROOT / "assets" / "fonts").as_uri()
M = json.loads((ROOT / "data" / "materi.json").read_text(encoding="utf-8"))
K = json.loads((ROOT / "data" / "kartu.json").read_text(encoding="utf-8"))
R = json.loads((ROOT / "data" / "rencana.json").read_text(encoding="utf-8"))
e = html.escape

CSS = """
@font-face { font-family: AN; src: url('%(f)s/atkinson-hyperlegible-next-latin-400-normal.woff2'); font-weight: 400; }
@font-face { font-family: AN; src: url('%(f)s/atkinson-hyperlegible-next-latin-400-italic.woff2'); font-weight: 400; font-style: italic; }
@font-face { font-family: AN; src: url('%(f)s/atkinson-hyperlegible-next-latin-700-normal.woff2'); font-weight: 700; }
@font-face { font-family: AM; src: url('%(f)s/atkinson-hyperlegible-mono-latin-400-normal.woff2'); }
@page { size: 100mm 178mm; margin: 9mm 8mm 12mm; }
* { box-sizing: border-box; }
html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { margin: 0; font-family: AN, sans-serif; font-size: 10.5pt; line-height: 1.5; color: #1B1F1C; }
h1, h2, h3, p, ul { margin: 0; }
.sampul { height: 157mm; display: flex; flex-direction: column; justify-content: space-between; page-break-after: always; }
.sampul .bulatan { display: flex; gap: 4mm; margin-bottom: 8mm; }
.sampul .bulatan i { width: 9mm; height: 9mm; border-radius: 50%%; border: 0.8mm solid #C21D57; }
.sampul .bulatan i.isi { background: #1B1F1C; border-color: #1B1F1C; }
.sampul h1 { font-size: 22pt; line-height: 1.15; margin-bottom: 4mm; }
.sampul .sub { font-size: 11pt; color: #4A514C; }
.sampul .kaki { font-size: 8.5pt; color: #4A514C; border-top: 0.6mm solid #C21D57; padding-top: 3mm; }
.hal { page-break-after: always; }
h2.bagian { font-size: 15pt; line-height: 1.2; padding-bottom: 2.5mm; border-bottom: 0.7mm solid #C21D57; margin-bottom: 4mm; }
.bab { page-break-before: always; }
.bab-no { font-family: AM; font-size: 8.5pt; color: #C21D57; letter-spacing: .02em; }
.bab h2 { font-size: 15pt; line-height: 1.2; margin: 1mm 0 2mm; }
.bab .ringkas { color: #4A514C; font-size: 10pt; padding-bottom: 3mm; border-bottom: 0.7mm solid #C21D57; margin-bottom: 4mm; }
.bagian-slide { margin-bottom: 5mm; break-inside: avoid-page; }
h3 { font-size: 11.5pt; line-height: 1.3; margin-bottom: 1.5mm; break-after: avoid; }
.lead { margin-bottom: 2mm; }
ul { padding-left: 0; list-style: none; }
li { position: relative; padding-left: 5mm; margin-bottom: 1.2mm; }
li::before { content: ""; position: absolute; left: 0.5mm; top: 1.6mm; width: 2.2mm; height: 2.2mm; border-radius: 50%%; border: 0.35mm solid #C21D57; }
table { width: 100%%; border-collapse: collapse; font-size: 9pt; line-height: 1.35; margin: 1.5mm 0 1mm; }
th { text-align: left; font-size: 8pt; color: #4A514C; border-bottom: 0.5mm solid #C21D57; padding: 1.2mm 1.5mm 1.2mm 0; vertical-align: bottom; }
td { border-bottom: 0.2mm solid #CDD3CE; padding: 1.2mm 1.5mm 1.2mm 0; vertical-align: top; }
td:first-child { font-weight: 700; }
tr { break-inside: avoid; }
.kotak { margin-top: 2mm; padding: 2mm 2.5mm; background: #EEF1ED; border-radius: 1.5mm; font-size: 9.5pt; }
.kotak.jebakan { background: #FBE6E3; }
.kotak b { display: block; }
.catatan { color: #4A514C; font-size: 8.5pt; margin-top: 1.5mm; overflow-wrap: anywhere; }
.toc { list-style: none; }
.toc li { padding-left: 0; display: flex; gap: 2mm; margin-bottom: 1.6mm; }
.toc li::before { display: none; }
.toc .t { flex: 1; }
.toc .g { color: #4A514C; font-size: 8.5pt; }
.toc .n { font-family: AM; }
.toc .grup { font-weight: 700; color: #C21D57; margin-top: 3mm; font-size: 9pt; }
.kartu-tabel td:first-child { font-weight: 400; width: 45%%; }
.kartu-tabel td:last-child { font-weight: 700; }
h3.dek { margin-top: 4mm; color: #C21D57; font-size: 10pt; }
"""


def poin(ls):
    return "<ul>" + "".join(f"<li>{e(p)}</li>" for p in ls) + "</ul>"


def tabel(t, cls=""):
    h = f'<table class="{cls}"><thead><tr>' + "".join(f"<th>{e(k)}</th>" for k in t["kepala"]) + "</tr></thead><tbody>"
    for b in t["baris"]:
        h += "<tr>" + "".join(f"<td>{e(c)}</td>" for c in b) + "</tr>"
    return h + "</tbody></table>"


def susun(halaman):
    grup_nama = {"Umum": "Mulai dari sini", "TWK": "Tes Wawasan Kebangsaan", "TIU": "Tes Intelegensia Umum",
                 "TKP": "Tes Karakteristik Pribadi", "SKB": "Setelah SKD"}
    h = f"<!DOCTYPE html><html lang='id'><head><meta charset='utf-8'><style>{CSS % {'f': FONT}}</style></head><body>"
    h += ("<section class='sampul'><div><div class='bulatan'><i></i><i class='isi'></i><i></i><i></i></div>"
          f"<h1>{e(M['judul'])}</h1><p class='sub'>{e(M['sub'])}</p></div>"
          f"<p class='kaki'>Versi {e(M['versi'])}. Bukan publikasi resmi pemerintah. Pegang selalu pengumuman di sscasn.bkn.go.id."
          " Soal dan ringkasan ditulis baru untuk belajar pribadi.</p></section>")
    h += "<section class='hal'><h2 class='bagian'>Cara memakai buku ini</h2>"
    h += poin([
        "Baca satu bab dalam sekali duduk, 5–8 menit. Konsep besarnya ada di awal tiap bagian.",
        "Setelah membaca, langsung kerjakan latihan topik itu di app. Menjawab soal membuat ingatan lebih awet daripada membaca ulang.",
        "Lampiran A berisi semua kartu hafalan. Tutup kolom kanan dengan jari, tebak, lalu buka.",
        "Isi buku ini sama dengan slide di menu Materi pada app, jadi kamu bisa berpindah kapan saja.",
    ])
    h += "<h2 class='bagian' style='margin-top:6mm'>Daftar isi</h2><ul class='toc'>"
    sebelum = None
    for i, b in enumerate(M["bab"], 1):
        if b["subtes"] != sebelum:
            h += f"<li class='grup'>{e(grup_nama.get(b['subtes'], b['subtes']))}</li>"
            sebelum = b["subtes"]
        n = halaman.get(f"bab-{i}", "")
        h += f"<li><span class='t'>{i}. {e(b['judul'])}</span><span class='n'>{n}</span></li>"
    for key, judul in (("lamp-a", "Lampiran A. Kartu hafalan"), ("lamp-b", "Lampiran B. Rencana 6 minggu"), ("lamp-c", "Sumber")):
        h += f"<li><span class='t'>{judul}</span><span class='n'>{halaman.get(key, '')}</span></li>"
    h += "</ul></section>"

    for i, b in enumerate(M["bab"], 1):
        h += f"<section class='bab'><p class='bab-no'>BAB {i}  |  {e(b['subtes'])}  |  {b['menit']} menit</p>"
        h += f"<h2>{e(b['judul'])}</h2><p class='ringkas'>{e(b['ringkas'])}</p>"
        for s in b["slide"]:
            h += f"<div class='bagian-slide'><h3>{e(s['judul'])}</h3>"
            if s.get("isi"):
                h += f"<p class='lead'>{e(s['isi'])}</p>"
            if s.get("poin"):
                h += poin(s["poin"])
            if s.get("tabel"):
                h += tabel(s["tabel"])
            if s.get("contoh"):
                h += f"<div class='kotak'><b>Contoh</b>{e(s['contoh'])}</div>"
            if s.get("jebakan"):
                h += f"<div class='kotak jebakan'><b>Awas jebakan</b>{e(s['jebakan'])}</div>"
            if s.get("catatan"):
                h += f"<p class='catatan'>{e(s['catatan'])}</p>"
            h += "</div>"
        h += "</section>"

    h += "<section class='bab'><p class='bab-no'>LAMPIRAN A</p><h2>Kartu hafalan</h2><p class='ringkas'>Tutup kolom kanan, tebak, lalu buka.</p>"
    for d in K["dek"]:
        rows = [[k["depan"], k["belakang"]] for k in K["kartu"] if k["dek"] == d["id"]]
        h += f"<h3 class='dek'>{e(d['judul'])}</h3>" + tabel({"kepala": ["Pertanyaan", "Jawaban"], "baris": rows}, "kartu-tabel")
    h += "</section>"
    h += "<section class='bab'><p class='bab-no'>LAMPIRAN B</p><h2>Rencana 6 minggu</h2><p class='ringkas'>Dua sesi pendek per hari. Rincian harian ada di app, menu Hari ini.</p>"
    h += tabel({"kepala": ["Minggu", "Fokus"], "baris": [[f"{w['n']}. {w['judul']}", w["fokus"]] for w in R["minggu"]]})
    h += "<p class='catatan'>Setelah minggu ke-6, app memberi tugas pemeliharaan (tryout dan topik terlemah) sampai sehari sebelum SKD.</p></section>"
    h += "<section class='bab'><p class='bab-no'>SUMBER</p><h2>Sumber</h2><p class='ringkas'>Rujukan materi dan cara belajar.</p><ul>"
    for s in M["sumber"]:
        h += f"<li>{e(s['judul'])}" + (f"<br><span class='catatan'>{e(s['url'])}</span>" if s['url'] else "") + "</li>"
    h += "</ul></section></body></html>"
    return h


def render(page, isi, keluar):
    with tempfile.NamedTemporaryFile("w", suffix=".html", delete=False, encoding="utf-8") as f:
        f.write(isi)
        p = f.name
    page.goto(Path(p).as_uri())
    page.wait_for_timeout(300)
    page.pdf(path=str(keluar), width="100mm", height="178mm", print_background=True, prefer_css_page_size=True,
             display_header_footer=True, header_template="<span></span>",
             footer_template="<div style='width:100%;font-size:7px;font-family:monospace;color:#4A514C;text-align:center'><span class='pageNumber'></span></div>",
             margin={"top": "9mm", "bottom": "12mm", "left": "8mm", "right": "8mm"})


def cari_halaman(pdf):
    teks = [re.sub(r"\s+", " ", pg.extract_text() or "") for pg in PdfReader(str(pdf)).pages]
    hasil = {}
    for i in range(1, len(M["bab"]) + 1):
        for n, t in enumerate(teks, 1):
            if f"BAB {i} |" in t and n > 2:
                hasil[f"bab-{i}"] = n
                break
    for key, kata in (("lamp-a", "LAMPIRAN A"), ("lamp-b", "LAMPIRAN B"), ("lamp-c", "SUMBER")):
        for n, t in enumerate(teks, 1):
            if t.strip().startswith(kata) or f" {kata} " in f" {t} "[:60]:
                hasil[key] = n
                break
    return hasil, len(teks)


OUT.parent.mkdir(exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page()
    render(pg, susun({}), OUT)
    halaman, total = cari_halaman(OUT)
    render(pg, susun(halaman), OUT)
    halaman2, total = cari_halaman(OUT)
    b.close()
kurang = [k for k in [f"bab-{i}" for i in range(1, len(M["bab"]) + 1)] + ["lamp-a", "lamp-b", "lamp-c"] if k not in halaman2]
if halaman != halaman2 or kurang:
    print("PERINGATAN: nomor halaman daftar isi bergeser atau tidak ditemukan:", kurang or (halaman, halaman2))
print(f"OK: {OUT.relative_to(ROOT)}, {total} halaman, {OUT.stat().st_size // 1024} KB")
