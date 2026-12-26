/* Aturan SKD 2026, SM-2, dan migrasi progres. Fungsi murni tanpa DOM, dipakai app.js dan diuji di tests/unit.
   Angka mengikuti KepmenPANRB 674/2026. Kalau aturannya berubah, cukup ubah file ini. */
(function (root) {
  'use strict';

  var TES = ['TWK', 'TIU', 'TKP'];
  var MAKS = { TWK: 150, TIU: 175, TKP: 225 };
  var KOMPOSISI = {
    penuh: { menit: 100, menitKhusus: 130, TWK: { 'nasionalisme': 6, 'integritas': 5, 'bela-negara': 6, 'pilar-negara': 8, 'bahasa': 5 },
      TIU: { 'silogisme': 4, 'induktif': 5, 'analitis': 4, 'berhitung': 3, 'deret': 3, 'perbandingan-kuantitatif': 3, 'soal-cerita': 4, 'figural-serial': 3, 'figural-analogi': 2, 'figural-matriks': 4 },
      TKP: { 'pelayanan-publik': 8, 'jejaring-kerja': 8, 'sosial-budaya': 7, 'adaptasi-tik': 7, 'profesionalisme': 8, 'anti-radikalisme': 7 } },
    mini: { menit: 34, menitKhusus: 44, TWK: { 'nasionalisme': 2, 'integritas': 2, 'bela-negara': 2, 'pilar-negara': 3, 'bahasa': 1 },
      TIU: { 'silogisme': 1, 'induktif': 2, 'analitis': 2, 'berhitung': 1, 'deret': 1, 'perbandingan-kuantitatif': 1, 'soal-cerita': 1, 'figural-serial': 1, 'figural-analogi': 1, 'figural-matriks': 1 },
      TKP: { 'pelayanan-publik': 3, 'jejaring-kerja': 3, 'sosial-budaya': 2, 'adaptasi-tik': 2, 'profesionalisme': 3, 'anti-radikalisme': 2 } }
  };
  var TINGKAT = { 1: 'Mudah', 2: 'Sedang', 3: 'Sulit' };
  var FORMASI = {
    umum: { nama: 'Umum', min: { TWK: 65, TIU: 80, TKP: 166 } },
    cumlaude: { nama: 'Cum laude', min: { total: 311, TIU: 85 } },
    diaspora: { nama: 'Diaspora', min: { total: 311, TIU: 85 } },
    disabilitas: { nama: 'Penyandang disabilitas', min: { total: 286, TIU: 60 } },
    papua: { nama: 'Putra/putri Papua', min: { total: 286, TIU: 60 } }
  };

  /* ---------- Skor ---------- */
  function nilaiJawab(q, pilih) {
    if (pilih == null) return 0;
    if (q.subtes === 'TKP') return q.skor[pilih];
    return pilih === q.kunci ? 5 : 0;
  }
  // Rincian per tingkat untuk sesi tryout. daftar: [{ subtes, tingkat, nilai }].
  // b = jumlah benar di TWK/TIU, jumlah nilai di TKP. Soal tanpa tingkat (tryout acak) dilewati.
  function perTingkat(daftar) {
    var h = {};
    daftar.forEach(function (x) {
      if (!TINGKAT[x.tingkat]) return;
      var tes = h[x.subtes] = h[x.subtes] || {}, t = tes[x.tingkat] = tes[x.tingkat] || { n: 0, b: 0 };
      t.n++; t.b += x.subtes === 'TKP' ? x.nilai : x.nilai ? 1 : 0;
    });
    return h;
  }
  function total(skor) { return skor.TWK + skor.TIU + skor.TKP; }
  // maks: skor maksimum tiap tes. Untuk tryout mini, ambang batas diperkecil sebanding dan dibulatkan ke atas.
  function status(skor, formasi, maks) {
    var min = (FORMASI[formasi] || FORMASI.umum).min;
    maks = maks || MAKS;
    var rincian = ['TWK', 'TIU', 'TKP', 'total'].filter(function (k) { return min[k]; }).map(function (k) {
      var penuh = k === 'total' ? total(MAKS) : MAKS[k], punya = k === 'total' ? total(maks) : maks[k];
      var batas = Math.ceil(min[k] * punya / penuh - 1e-9), n = k === 'total' ? total(skor) : skor[k];
      return { kunci: k, nilai: n, min: batas, lulus: n >= batas, kurang: Math.max(0, batas - n) };
    });
    return { lulus: rincian.every(function (r) { return r.lulus; }), rincian: rincian };
  }
  // hasil 1: a di atas b, -1: b di atas a, 0: sama persis. penentu: nilai yang membedakan.
  function banding(a, b) {
    var urut = [['total', total(a), total(b)], ['TKP', a.TKP, b.TKP], ['TIU', a.TIU, b.TIU], ['TWK', a.TWK, b.TWK]];
    for (var i = 0; i < urut.length; i++) if (urut[i][1] !== urut[i][2]) return { hasil: urut[i][1] > urut[i][2] ? 1 : -1, penentu: urut[i][0] };
    return { hasil: 0, penentu: null };
  }
  function skorSah(skor) { return TES.every(function (t) { return Number.isInteger(skor[t]) && skor[t] >= 0 && skor[t] <= MAKS[t]; }); }

  /* Cek awal apakah nilai SKD 2024 bisa dipakai lagi. putusan: bisa | menunggu | tidak | isi */
  function cekSkd2024(x) {
    var syarat = [
      { ok: x.nik === 'ya', teks: 'NIK sama dengan saat mendaftar CPNS 2024' },
      { ok: x.jenjang === 'ya', teks: 'Jenjang pendidikan sama dengan yang dipakai di 2024' },
      { ok: x.administrasi === 'ya' ? true : x.administrasi === 'belum' ? null : false, teks: 'Lulus seleksi administrasi CPNS 2026' }
    ];
    if (!skorSah(x.skor)) return { putusan: 'isi', syarat: syarat };
    var st = status(x.skor, x.formasi);
    syarat.push({ ok: st.lulus, teks: 'Nilai 2024 memenuhi ambang batas 2026 untuk formasi ' + (FORMASI[x.formasi] || FORMASI.umum).nama.toLowerCase(), rincian: st.rincian });
    var gugur = syarat.some(function (s) { return s.ok === false; }), tunggu = syarat.some(function (s) { return s.ok === null; });
    return { putusan: gugur ? 'tidak' : tunggu ? 'menunggu' : 'bisa', syarat: syarat };
  }

  /* ---------- Kartu hafalan: SM-2 ---------- */
  // q: 0-5. Di app: Lupa 1, Sulit 3, Ingat 4, Mudah 5.
  function sm2(st, q) {
    st = st || {};
    var n = st.n || 0, i = st.i || 0, e = st.e || 2.5;
    if (q < 3) { n = 0; i = 1; }
    else { i = n === 0 ? 1 : n === 1 ? 6 : Math.round(i * e); n += 1; }
    e = Math.max(1.3, Math.round((e + 0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)) * 100) / 100);
    return { n: n, i: i, e: e };
  }
  function antreanKartu(kartu, st, hariIni, n) {
    var tempo = kartu.filter(function (k) { return st[k.id] && st[k.id].d <= hariIni; });
    tempo.sort(function (a, b) { return st[a.id].d < st[b.id].d ? -1 : st[a.id].d > st[b.id].d ? 1 : 0; });
    return tempo.concat(kartu.filter(function (k) { return !st[k.id]; })).map(function (k) { return k.id; }).slice(0, n);
  }

  /* ---------- Migrasi progres ---------- */
  var JEDA_LEITNER = [0, 1, 2, 4, 8, 16];
  function obj(x) { return x && typeof x === 'object' && !Array.isArray(x) ? x : {}; }
  function arr(x) { return Array.isArray(x) ? x : []; }
  function migrasi(s) {
    s = obj(s);
    var lama = s.v !== 2;
    ['hari', 'bab', 'kartu', 'stat', 'riwayat', 'log', 'ceklis', 'alat', 'set'].forEach(function (k) { s[k] = obj(s[k]); });
    ['salah', 'tryout', 'lari'].forEach(function (k) { s[k] = arr(s[k]); });
    Object.keys(s.kartu).forEach(function (id) {
      var k = s.kartu[id];
      if (!k || typeof k !== 'object' || !k.d) { delete s.kartu[id]; return; }
      if (k.e == null) { var b = Math.max(1, Math.min(5, k.b || 1)); k.n = b - 1; k.i = JEDA_LEITNER[b]; k.e = 2.5; }
    });
    s.salah.forEach(function (id) { if (!s.log[id]) s.log[id] = { s: 1 }; });
    // Di v1, tema kosong berarti ikut sistem. Mulai v2 bawaannya kertas hangat; ikut sistem jadi pilihan "otomatis".
    if (lama && s.set.tema !== 'gelap') s.set.tema = 'terang';
    s.set.tema = s.set.tema || 'terang';
    s.set.skd = s.set.skd || '2027-02-02';
    s.set.fokus = s.set.fokus || 25;
    s.set.formasi = FORMASI[s.set.formasi] ? s.set.formasi : 'umum';
    s.v = 2;
    return s;
  }

  var Skd = { TES: TES, MAKS: MAKS, KOMPOSISI: KOMPOSISI, FORMASI: FORMASI, TINGKAT: TINGKAT, nilaiJawab: nilaiJawab, perTingkat: perTingkat, total: total, status: status,
    banding: banding, skorSah: skorSah, cekSkd2024: cekSkd2024, sm2: sm2, antreanKartu: antreanKartu, migrasi: migrasi };
  if (typeof module !== 'undefined' && module.exports) module.exports = Skd; else root.Skd = Skd;
})(typeof window !== 'undefined' ? window : this);
