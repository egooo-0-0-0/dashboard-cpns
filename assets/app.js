/* Belajar SKD CPNS 2026 – app satu halaman tanpa build step.
   Data: data/*.json. Progres disimpan di localStorage (kunci "skd26") dan bisa diekspor. */
(function () {
  'use strict';

  var KEY = 'skd26';
  var HURUF = ['A', 'B', 'C', 'D', 'E'];
  var HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
  var BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var TOPIK = {
    'nasionalisme': ['TWK', 'Nasionalisme'], 'integritas': ['TWK', 'Integritas'], 'bela-negara': ['TWK', 'Bela negara'],
    'pilar-negara': ['TWK', 'Empat konsensus kebangsaan'], 'bahasa': ['TWK', 'Bahasa Indonesia'],
    'silogisme': ['TIU', 'Silogisme'], 'induktif': ['TIU', 'Penalaran induktif'], 'analitis': ['TIU', 'Analitis'],
    'berhitung': ['TIU', 'Berhitung'], 'deret': ['TIU', 'Deret angka'], 'perbandingan-kuantitatif': ['TIU', 'Perbandingan kuantitatif'],
    'soal-cerita': ['TIU', 'Soal cerita'], 'figural-serial': ['TIU', 'Figural serial'], 'figural-analogi': ['TIU', 'Figural analogi'],
    'figural-matriks': ['TIU', 'Penalaran matriks'],
    'pelayanan-publik': ['TKP', 'Pelayanan publik'], 'jejaring-kerja': ['TKP', 'Jejaring kerja'], 'sosial-budaya': ['TKP', 'Sosial budaya'],
    'adaptasi-tik': ['TKP', 'Adaptasi TIK'], 'profesionalisme': ['TKP', 'Profesionalisme'], 'anti-radikalisme': ['TKP', 'Anti-radikalisme']
  };
  var SEBAGIAN_GEN = { 'deret': 1, 'perbandingan-kuantitatif': 1 }; // separuh dari bank, separuh dibuat otomatis
  var GEN = { 'figural-serial': 1, 'figural-analogi': 1, 'figural-matriks': 1 };
  // Topik yang paling berubah di kisi-kisi KepmenPANRB 674/2026
  var FOKUS = ['pilar-negara', 'bahasa', 'induktif', 'figural-matriks', 'adaptasi-tik', 'anti-radikalisme'];
  // Topik yang bentuk soalnya baru atau berubah di kisi-kisi 2026
  var BARU26 = FOKUS.concat(['perbandingan-kuantitatif']);
  var KOMPOSISI = Skd.KOMPOSISI, nilaiJawab = Skd.nilaiJawab;
  var KILAT = { 5: 5, 10: 9 }; // menit: jumlah soal
  var SARAN_DI_ATAS = '2027-01-25'; // sesi di atas tes asli disarankan mulai tanggal ini, tidak dikunci
  var PENGINGAT = {
    '2027-01-05': 'Pengumuman seleksi administrasi keluar 5–8 Januari. Cek di SSCASN.',
    '2027-01-06': 'Sudah cek hasil seleksi administrasi di SSCASN?',
    '2027-01-09': 'Masa sanggah 9–11 Januari, khusus kalau hasil administrasimu belum memenuhi syarat.'
  };

  var D = { bank: {}, perTopik: {}, sesi: [], sesiById: {}, materi: null, kartu: null, rencana: null, ceklis: null };
  var S = muat();
  var sesi = null;
  var tugasTertunda = null;
  var detikTimer = null;

  /* ---------- Util ---------- */
  var main = document.getElementById('isi');
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function hariIni() { return iso(new Date()); }
  function keTgl(s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function tambahHari(s, n) { var d = keTgl(s); d.setDate(d.getDate() + n); return iso(d); }
  function selisihHari(a, b) { return Math.round((keTgl(b) - keTgl(a)) / 86400000); }
  function tglPanjang(s) { var d = keTgl(s); return ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'][d.getDay()] + ', ' + d.getDate() + ' ' + BULAN[d.getMonth()] + ' ' + d.getFullYear(); }
  function tglPendek(s) { var d = keTgl(s); return d.getDate() + ' ' + BULAN[d.getMonth()].slice(0, 3); }
  function acak(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function seed() { return Math.floor(Math.random() * 2147483646) + 1; }
  function mmss(ms) { var t = Math.max(0, Math.round(ms / 1000)); var j = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), d = t % 60; return (j ? j + ':' + String(m).padStart(2, '0') : m) + ':' + String(d).padStart(2, '0'); }
  function persen(x) { return Math.round(x * 100) + '%'; }
  function namaTopik(t) { return TOPIK[t] ? TOPIK[t][1] : t; }

  function muat() {
    var s = {};
    try {
      var mentah = localStorage.getItem(KEY); s = JSON.parse(mentah || '{}');
      // Simpan salinan data versi lama satu kali sebelum diubah ke format baru
      if (mentah && (!s || s.v !== 2) && !localStorage.getItem(KEY + '-cadangan-v1')) localStorage.setItem(KEY + '-cadangan-v1', mentah);
    } catch (e) { /* penyimpanan diblokir atau isinya rusak: mulai dari kosong */ }
    return Skd.migrasi(s);
  }
  // Soal bisa dihapus dari bank saat app diperbarui. Buang rujukannya supaya progres lama tetap bisa dibuka.
  function rapikan() {
    function ada(it) { return it.g || soalDari(it.r); }
    S.salah = S.salah.filter(soalDari);
    Object.keys(S.log).forEach(function (id) { if (S.salah.indexOf(id) < 0) delete S.log[id]; });
    S.tryout.concat(S.aktif || []).forEach(function (t) {
      if (t.items.every(ada)) return;
      ['jawab', 'ragu'].forEach(function (k) { if (t[k]) t[k] = t[k].filter(function (_, i) { return ada(t.items[i]); }); });
      t.items = t.items.filter(ada);
      if (t.kini) t.kini = Math.max(0, Math.min(t.kini, t.items.length - 1));
    });
    if (S.aktif && !S.aktif.items.length) S.aktif = null;
  }
  // Ada hanya di APK Android (android/app/src/main/java/.../MainActivity.java)
  var ANDROID = window.SkdAndroid, TEMPAT = ANDROID ? 'app ini' : 'browser ini';
  function terapkanTampilan() {
    var el = document.documentElement;
    el.setAttribute('data-tema', S.set.tema);
    if (S.set.teks) el.setAttribute('data-teks', S.set.teks); else el.removeAttribute('data-teks');
    var gelap = temaGelap(), t = document.querySelector('.tombol-tema');
    var kertas = getComputedStyle(el).getPropertyValue('--kertas').trim();
    document.querySelector('meta[name="theme-color"]').setAttribute('content', kertas);
    if (ANDROID) ANDROID.warna(kertas);
    t.setAttribute('aria-label', gelap ? 'Ganti ke tema terang' : 'Ganti ke tema gelap');
  }
  function temaGelap() { return S.set.tema === 'gelap' || (S.set.tema === 'otomatis' && window.matchMedia('(prefers-color-scheme: dark)').matches); }
  var gagalSimpan = false;
  function simpan() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); }
    catch (e) { if (!gagalSimpan) { gagalSimpan = true; toast('Progres tidak bisa disimpan di ' + TEMPAT + '. Ekspor data dari halaman Progres secara berkala.'); } }
  }
  var toastT = null;
  function toast(msg) {
    var t = document.getElementById('toast');
    t.textContent = msg; t.hidden = false;
    clearTimeout(toastT); toastT = setTimeout(function () { t.hidden = true; }, 3200);
  }

  /* ---------- Data ---------- */
  function ambil(url) { return fetch(url, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(url); return r.json(); }); }
  Promise.all([ambil('data/soal-twk.json'), ambil('data/soal-tiu.json'), ambil('data/soal-tkp.json'), ambil('data/materi.json'), ambil('data/kartu.json'), ambil('data/rencana.json'), ambil('data/ceklis.json'),
    ambil('data/tryout/indeks.json'), ambil('data/tryout/sesi-1.json'), ambil('data/tryout/sesi-2.json'), ambil('data/tryout/sesi-3.json'), ambil('data/tryout/sesi-4.json'), ambil('data/tryout/sesi-5.json')])
    .then(function (r) {
      [r[0], r[1], r[2]].forEach(function (f) {
        f.soal.forEach(function (q) { q.subtes = f.subtes; masukBank(q); (D.perTopik[q.topik] = D.perTopik[q.topik] || []).push(q.id); });
      });
      // Soal sesi tryout sengaja tidak masuk perTopik: kalau muncul di latihan, skor sesinya jadi semu
      r.slice(8).forEach(function (f) {
        f.soal.forEach(masukBank);
        D.sesi.push(D.sesiById[f.id] = { id: f.id, nama: f.nama, level: f.level, labelLevel: r[7].level[f.level], soal: f.soal.map(function (q) { return q.id; }) });
      });
      D.materi = r[3]; D.kartu = r[4]; D.rencana = r[5]; D.ceklis = r[6];
      D.babById = {}; D.materi.bab.forEach(function (b) { D.babById[b.id] = b; });
      rapikan();
      terapkanTampilan();
      cekTryoutKedaluwarsa();
      window.addEventListener('hashchange', rute);
      rute();
      if (!ANDROID && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () {});
    })
    .catch(function () {
      main.innerHTML = '<div class="kosong-state"><h1>Materi gagal dimuat</h1><p>Periksa koneksi internet, lalu muat ulang halaman. Setelah sekali terbuka, app ini bisa dipakai offline.</p><button class="btn" onclick="location.reload()">Muat ulang</button></div>';
    });

  /* ---------- Rencana & tugas ---------- */
  function rencanaHari(tgl) {
    var R = D.rencana, idx = selisihHari(R.mulai, tgl);
    var skd = S.set.skd;
    if (tgl >= skd) return { jenis: 'ujian', s1: [], s2: [] };
    if (tambahHari(skd, -1) === tgl) return { jenis: 'h-1', s1: ['ek:Istirahat penuh. Tidur cukup, siapkan KTP dan kartu ujian, jangan belajar materi baru'], s2: [] };
    if (idx >= 0 && idx < R.hari.length) { var h = R.hari[idx]; return { jenis: 'rencana', idx: idx, minggu: h.minggu, s1: h.s1, s2: h.s2 }; }
    if (idx < 0) return { jenis: 'sebelum', s1: R.hari[0].s1, s2: R.hari[0].s2 };
    var genap = (idx % 2 === 0);
    return { jenis: 'pemeliharaan', s1: genap ? ['to:penuh'] : ['kt:20', 'lt:terlemah:15'], s2: genap ? ['rv'] : ['lt:campur:15', 'lr'] };
  }
  function namaLatihan(t) {
    return { 'campur': 'campuran TWK, TIU, TKP', 'campur-twk': 'campuran TWK', 'campur-tiu': 'campuran TIU', 'campur-tkp': 'campuran TKP',
      'terlemah': 'topik terlemahmu', 'fokus': 'fokus kisi-kisi 2026', 'ulang': 'soal yang salah', 'kilat': 'sesi kilat' }[t] || namaTopik(t);
  }
  function infoTugas(k) {
    var p = k.split(':'), j = p[0];
    if (j === 'sl') { var b = D.babById[p[1]]; return { label: 'Slide: ' + (b ? b.judul : p[1]), menit: b ? b.menit : 5, href: '#/materi/' + p[1] + '/0' }; }
    if (j === 'lt') {
      var n = +p[2], t = p[1];
      return { label: 'Latihan ' + namaLatihan(t), sub: n + ' soal dengan pembahasan langsung', menit: Math.round(n * 1.1), aksi: 'latihan', topik: t, n: n };
    }
    if (j === 'kt') return { label: 'Kartu hafalan', sub: p[1] + ' kartu', menit: Math.ceil(+p[1] / 4), aksi: 'kartu', n: +p[1] };
    if (j === 'to' && D.sesiById[p[1]]) {
      var x = D.sesiById[p[1]];
      return { label: 'Tryout ' + x.nama, sub: '110 soal, ' + x.labelLevel.toLowerCase(), menit: 100, aksi: 'tryout', mode: 'penuh', sesi: x.id };
    }
    if (j === 'to') return p[1] === 'mini'
      ? { label: 'Tryout mini model SKD', sub: '37 soal untuk mengukur kemampuan', menit: 34, aksi: 'tryout', mode: 'mini' }
      : { label: 'Tryout SKD penuh', sub: '110 soal, urutan TWK, TIU, TKP', menit: 100, aksi: 'tryout', mode: 'penuh' };
    if (j === 'rv') return { label: 'Ulangi soal yang salah', sub: 'Dari latihan dan tryout terakhir', menit: 15, aksi: 'ulang' };
    if (j === 'lr') return { label: 'Lari 20–30 menit', sub: 'Persiapan kesamaptaan SKB, catat di Progres', menit: 0, href: '#/progres' };
    if (j === 'ek') return { label: p.slice(1).join(':'), sub: 'Opsional', menit: 0, opsional: true };
    return { label: k, menit: 0 };
  }
  function adaCentang(tgl) { return !!S.hari[tgl] && Object.keys(S.hari[tgl].done || {}).length > 0; }
  // Tugas sesi tryout ikut selesai kalau sesinya sudah dikerjakan lebih awal
  function sesiTugas(k) { return k.indexOf('to:') === 0 ? hasilSesi(k.slice(3)) : null; }
  function tugasSelesai(tgl, k) { return !!(S.hari[tgl] && S.hari[tgl].done && S.hari[tgl].done[k]) || !!sesiTugas(k); }
  function tandaiTugas(tgl, k, nilai) {
    S.hari[tgl] = S.hari[tgl] || { done: {} };
    if (nilai) S.hari[tgl].done[k] = true; else delete S.hari[tgl].done[k];
    simpan();
  }
  function statusHari(tgl) {
    var r = rencanaHari(tgl);
    var wajib = r.s1.concat(r.s2).filter(function (k) { return k.indexOf('ek:') !== 0; });
    var selesai = wajib.filter(function (k) { return tugasSelesai(tgl, k); }).length;
    if (wajib.length && selesai === wajib.length) return 'penuh';
    if (selesai > 0 || adaCentang(tgl)) return 'sebagian';
    return 'kosong';
  }
  function runtun() {
    var n = 0, t = hariIni();
    if (!adaCentang(t)) t = tambahHari(t, -1);
    while (adaCentang(t) && n < 400) { n++; t = tambahHari(t, -1); }
    return n;
  }
  // Sesi yang dimulai sebelum tengah malam dicatat di tanggal mulainya.
  function selesaikanDari(kode, tgl) {
    if (!kode) return;
    tandaiTugas(tgl || hariIni(), kode, true);
  }

  /* ---------- Statistik ---------- */
  function catatJawaban(q, nilai, yakin, ulangan) {
    // nilai: 0..1 (TWK/TIU benar=1, TKP skor/5). yakin: 'ragu', 'tebak', atau kosong
    // Ulangan sesi tidak mengubah akurasi topik, karena soalnya sudah pernah dilihat
    if (!ulangan) { var st = S.stat[q.topik] = S.stat[q.topik] || { n: 0, b: 0 }; st.n += 1; st.b += nilai; }
    if (q.id.indexOf('gen-') !== 0) {
      var rw = S.riwayat[q.id] = S.riwayat[q.id] || { n: 0, b: 0 };
      rw.n += 1; rw.b += nilai; rw.t = Date.now();
    }
    aturLog(q.id, nilai < (q.subtes === 'TKP' ? 0.8 : 1), yakin);
  }
  // Log kesalahan: soal yang salah, atau benar tetapi ditandai ragu / tebak. S.salah menyimpan urutannya.
  function aturLog(id, salah, yakin) {
    var i = S.salah.indexOf(id);
    if (!salah && !yakin) { if (i >= 0) S.salah.splice(i, 1); delete S.log[id]; return; }
    if (i < 0) S.salah.unshift(id);
    S.log[id] = {}; if (salah) S.log[id].s = 1; if (yakin) S.log[id].y = yakin;
    S.salah.splice(120).forEach(function (x) { delete S.log[x]; });
  }
  function akurasi(t) { var st = S.stat[t]; return st && st.n ? st.b / st.n : null; }
  function topikTerlemah(subtes, k) {
    var daftar = Object.keys(TOPIK).filter(function (t) { return !subtes || TOPIK[t][0] === subtes; });
    var ada = daftar.filter(function (t) { return S.stat[t] && S.stat[t].n >= 3; });
    if (!ada.length) return acak(daftar).slice(0, k);
    ada.sort(function (a, b) { return akurasi(a) - akurasi(b); });
    return ada.slice(0, k);
  }

  /* ---------- Bentuk soal untuk ditampilkan ---------- */
  function soalDari(id) { return D.bank[id] || Gen.dariId(id); }
  function itemBank(id) { return D.bank[id] ? { r: id, p: acak([0, 1, 2, 3, 4]) } : { g: Gen.dariId(id) }; }
  function masukBank(q) { if (q.topik === 'perbandingan-kuantitatif') jadikanTabel(q); D.bank[q.id] = q; }
  // Bentuk 2026: data yang dibandingkan disajikan dalam tabel. Baris "P = …" di teks soal dipindah ke tabel.
  function jadikanTabel(q) {
    var data = [], sisa = [];
    q.q.split('\n').forEach(function (l) { var m = /^([PQRXY]) = (.+)$/.exec(l); if (m) data.push([m[1], m[2]]); else sisa.push(l); });
    if (q.tabel || data.length < 2) return;
    q.tabel = { kepala: ['Data', 'Nilai'], baris: data };
    q.q = sisa.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }
  function itemGen(topik) { return { g: Gen.buat(topik, seed()) }; }
  function tampil(item) {
    if (item.g) { var g = item.g; return { id: g.id, subtes: 'TIU', topik: g.topik, q: g.q, fig: g.fig, tabel: g.tabel, opsi: g.opsi, kunci: g.kunci, bahas: g.bahas }; }
    var b = D.bank[item.r];
    if (!b) return null;
    var o = { id: b.id, subtes: b.subtes, topik: b.topik, tingkat: b.tingkat, q: b.q, fig: b.fig, tabel: b.tabel, opsi: item.p.map(function (i) { return b.opsi[i]; }), bahas: b.bahas };
    if (b.subtes === 'TKP') o.skor = item.p.map(function (i) { return b.skor[i]; });
    else o.kunci = item.p.indexOf(b.kunci);
    return o;
  }
  function pilihBank(topik, n, kecuali) {
    var ids = (D.perTopik[topik] || []).filter(function (id) { return !kecuali || !kecuali[id]; });
    ids = acak(ids).sort(function (a, b) { var ra = S.riwayat[a], rb = S.riwayat[b]; return (ra ? ra.n : 0) - (rb ? rb.n : 0); });
    return ids.slice(0, n);
  }
  function itemsTopik(topik, n, kecuali) {
    var out = [];
    if (GEN[topik]) { for (var i = 0; i < n; i++) out.push(itemGen(topik)); return out; }
    var ids = pilihBank(topik, SEBAGIAN_GEN[topik] ? Math.ceil(n / 2) : n, kecuali);
    ids.forEach(function (id) { out.push(itemBank(id)); });
    if (SEBAGIAN_GEN[topik]) while (out.length < n) out.push(itemGen(topik));
    return out;
  }
  function itemsLatihan(topik, n) {
    var items = [];
    if (topik === 'ulang') {
      var ids = S.salah.slice(0, n);
      if (!ids.length) return [];
      return acak(ids).map(itemBank);
    }
    var kecuali = {};
    var daftar;
    if (topik === 'campur') {
      // Selang-seling TWK, TIU, TKP supaya ketiga tes selalu terwakili walau soalnya sedikit
      var tes = ['TWK', 'TIU', 'TKP'].map(function (s) { return acak(Object.keys(TOPIK).filter(function (t) { return TOPIK[t][0] === s; })); });
      daftar = [];
      for (var u = 0; u < n; u++) { var ts = tes[u % 3]; daftar.push(ts[Math.floor(u / 3) % ts.length]); }
    }
    else if (topik === 'campur-twk') daftar = Object.keys(TOPIK).filter(function (t) { return TOPIK[t][0] === 'TWK'; });
    else if (topik === 'campur-tiu') daftar = Object.keys(TOPIK).filter(function (t) { return TOPIK[t][0] === 'TIU'; });
    else if (topik === 'campur-tkp') daftar = Object.keys(TOPIK).filter(function (t) { return TOPIK[t][0] === 'TKP'; });
    else if (topik === 'terlemah') daftar = topikTerlemah(null, 3);
    else if (topik === 'fokus') daftar = FOKUS;
    else if (topik === 'kilat') {
      // Sesi kilat: sebagian dari log kesalahan, sisanya topik terlemah dan fokus 2026
      items = acak(S.salah).slice(0, Math.floor(n * 0.4)).map(function (id) { kecuali[id] = 1; return itemBank(id); });
      n -= items.length;
      daftar = topikTerlemah(null, 2).concat(FOKUS).filter(function (t, i, a) { return a.indexOf(t) === i; });
    }
    else return itemsTopik(topik, n);
    if (topik !== 'campur' && topik !== 'terlemah') daftar = acak(daftar);
    var per = {};
    for (var i = 0; i < n; i++) { var t = daftar[i % daftar.length]; per[t] = (per[t] || 0) + 1; }
    Object.keys(per).forEach(function (t) { items = items.concat(itemsTopik(t, per[t], kecuali)); });
    return acak(items);
  }
  function itemsTryout(mode) {
    var K = KOMPOSISI[mode], items = [];
    ['TWK', 'TIU', 'TKP'].forEach(function (sub) {
      var bagian = [];
      Object.keys(K[sub]).forEach(function (t) { bagian = bagian.concat(itemsTopik(t, K[sub][t])); });
      items = items.concat(acak(bagian));
    });
    return items;
  }

  /* ---------- Gambar soal ---------- */
  function htmlFigur(fig) {
    if (!fig) return '';
    return '<div class="fig-wadah">' + isiFigur(fig) + '<button type="button" class="btn btn-tenang btn-kecil" data-act="perbesar">Perbesar gambar</button></div>';
  }
  function isiFigur(fig) {
    var g = fig.gambar;
    if (fig.pola === 'matriks') {
      var s = '<div class="fig-matriks" role="img" aria-label="Matriks tiga kali tiga dengan satu kotak kosong di kanan bawah">';
      g.forEach(function (f, i) { s += '<div class="sel">' + Gen.svg(f, 'Kotak ' + (i + 1)) + '</div>'; });
      return s + '<div class="sel kosong" aria-hidden="true">?</div></div>';
    }
    if (fig.pola === 'analogi') {
      return '<div class="fig-soal"><div class="sel">' + Gen.svg(g[0], 'Gambar pertama') + '</div><span class="panah-ke" aria-hidden="true">→</span><div class="sel">' + Gen.svg(g[1], 'Gambar kedua') + '</div><span class="panah-ke" aria-hidden="true">sama seperti</span><div class="sel">' + Gen.svg(g[2], 'Gambar ketiga') + '</div><span class="panah-ke" aria-hidden="true">→ ?</span></div>';
    }
    var o = '<div class="fig-soal">';
    g.forEach(function (f, i) { o += '<div class="sel">' + Gen.svg(f, 'Gambar ' + (i + 1)) + '</div>'; });
    return o + '<div class="sel kosong" style="display:grid;place-items:center;border-style:dashed;border-color:var(--garis);font-family:var(--mono);font-size:1.6rem;color:var(--garis)" aria-hidden="true">?</div></div>';
  }
  function htmlOpsi(q, pilih, kunci, nama) {
    var fig = typeof q.opsi[0] === 'object';
    var h = '<fieldset class="opsi' + (fig ? ' figural' : '') + '"><legend class="sr-only">Pilihan jawaban</legend>';
    q.opsi.forEach(function (o, i) {
      var cls = 'op', tanda = '';
      if (kunci) {
        if (q.subtes === 'TKP') {
          var best = q.skor.indexOf(5);
          if (i === best) { cls += ' benar'; tanda = 'Nilai 5'; }
          else if (i === pilih) { cls += q.skor[i] >= 3 ? ' sedang' : ' salah'; tanda = 'Nilai ' + q.skor[i]; }
          else tanda = '<span class="pudar">Nilai ' + q.skor[i] + '</span>';
        } else if (i === q.kunci) { cls += ' benar'; tanda = '✓ Benar'; }
        else if (i === pilih) { cls += ' salah'; tanda = '✕ Pilihanmu'; }
      }
      h += '<label class="' + cls + '"' + (kunci ? ' aria-disabled="true"' : '') + '><input type="radio" name="' + nama + '" value="' + i + '"' + (pilih === i ? ' checked' : '') + (kunci ? ' disabled' : '') + '>';
      h += '<span class="bul">' + HURUF[i] + '</span>';
      h += fig ? '<span class="fig-op">' + Gen.svg(o, 'Pilihan ' + HURUF[i]) + '</span>' : '<span class="teks">' + esc(o) + '</span>';
      if (tanda) h += '<span class="tanda">' + tanda + '</span>';
      h += '</label>';
    });
    return h + '</fieldset>';
  }

  function labelTes(q) {
    return '<span class="label-tes">' + q.subtes + ': ' + esc(namaTopik(q.topik)) + (BARU26.indexOf(q.topik) >= 0 ? ' <span class="tag26">Fokus 2026</span>' : '') + '</span>';
  }
  var POLA_TKP = {
    5: 'Menuntaskan inti masalah saat itu juga, sesuai aturan, dan memikirkan orang lain atau perbaikan ke depan.',
    4: 'Arahnya sudah tepat, tetapi masih menunggu, belum tuntas, atau dampaknya hanya untuk diri sendiri.',
    3: 'Tidak salah, tetapi masalah utamanya belum tersentuh atau diserahkan ke orang lain.'
  };
  function htmlGradasi(q, pilih) {
    if (q.subtes !== 'TKP') return '';
    var h = '<details class="gradasi"' + (nilaiJawab(q, pilih) < 5 ? ' open' : '') + '><summary>Bedanya nilai 5, 4, dan 3</summary><ol>';
    [5, 4, 3].forEach(function (n) {
      var i = q.skor.indexOf(n);
      h += '<li><b class="mono nilai-' + n + '">' + n + '</b><div><p>' + esc(q.opsi[i]) + (i === pilih ? ' <span class="tag26">Pilihanmu</span>' : '') + '</p><p class="catatan">' + POLA_TKP[n] + '</p></div></li>';
    });
    return h + '</ol><p class="catatan">Keterangan ini pola umum untuk membedakan opsi yang mirip, bukan rubrik resmi BKN.</p></details>';
  }
  function htmlYakin(id) {
    var y = (S.log[id] || {}).y || '';
    return '<div class="yakin" role="group" aria-label="Seberapa yakin kamu tadi?"><span>Seberapa yakin kamu tadi?</span>' + [['', 'Yakin'], ['ragu', 'Ragu'], ['tebak', 'Tebak']].map(function (x) {
      return '<button type="button" class="chip" data-act="yakin" data-id="' + esc(id) + '" data-v="' + x[0] + '" aria-pressed="' + (y === x[0]) + '">' + x[1] + '</button>';
    }).join('') + '</div>';
  }

  /* ---------- Router ---------- */
  var VIEW = {
    'hari-ini': vHariIni, 'materi': vMateri, 'kartu': vKartu, 'soal': vSoal, 'progres': vProgres,
    'latihan': vLatihan, 'tryout': vTryout, 'hasil': vHasil, 'tentang': vTentang, 'log': vLog, 'alat': vAlat
  };
  function rute() {
    var h = (location.hash || '#/hari-ini').replace(/^#\/?/, '').split('/');
    var nama = h[0] || 'hari-ini';
    if (!VIEW[nama]) nama = 'hari-ini';
    if (nama !== 'tryout' || h[1] !== 'kerjakan') document.body.classList.remove('mode-ujian');
    var navKey = { latihan: 'soal', tryout: 'soal', hasil: 'soal', tentang: 'progres', log: 'soal', alat: 'progres' }[nama] || nama;
    document.querySelectorAll('.nav a').forEach(function (a) {
      if (a.getAttribute('data-nav') === navKey) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    tutupDialog();
    VIEW[nama](h.slice(1));
    var h1 = main.querySelector('h1, h2');
    if (h1) { h1.setAttribute('tabindex', '-1'); h1.focus({ preventScroll: true }); }
    window.scrollTo(0, 0);
  }
  function go(hash) { if (location.hash === hash) rute(); else location.hash = hash; }
  // Untuk pengalihan: ganti entri riwayat supaya tombol Kembali tidak terjebak di halaman yang sama
  function alih(hash) { location.replace(hash); }
  function render(html) { main.innerHTML = barFokus() + html; tandaiTabelGeser(); }
  // Tabel yang lebih lebar dari layar ditumpuk per baris. Kalau masih kelebaran, beri fokus keyboard dan label.
  function tandaiTabelGeser() {
    Array.prototype.forEach.call(main.querySelectorAll('.tabel-wrap'), function (w) {
      var t = w.querySelector('table');
      t.classList.remove('tumpuk'); w.removeAttribute('tabindex'); w.removeAttribute('role'); w.removeAttribute('aria-label');
      if (w.scrollWidth > w.clientWidth + 1) t.classList.add('tumpuk');
      if (w.scrollWidth > w.clientWidth + 1) { w.tabIndex = 0; w.setAttribute('role', 'region'); w.setAttribute('aria-label', 'Tabel, geser ke samping untuk melihat semua kolom'); }
    });
  }
  var jedaUkur;
  window.addEventListener('resize', function () { clearTimeout(jedaUkur); jedaUkur = setTimeout(tandaiTabelGeser, 150); });

  /* ---------- Timer fokus (Pomodoro) ---------- */
  var audio = null, alarmT = null, judulAsli = document.title;
  function barFokus() {
    var sisa = (S.fokusAkhir || 0) - Date.now();
    if (sisa <= 0) return '';
    return '<div class="fokus" role="timer" aria-live="off"><span class="waktu" data-fokus>' + mmss(sisa) + '</span><span class="ket">' + (S.fokusJenis === 'istirahat' ? 'Istirahat dulu' : 'Sesi fokus berjalan') + '</span><button class="btn" data-act="fokus-stop">Hentikan</button></div>';
  }
  function mulaiFokus(menit, jenis) {
    // Browser hanya mengizinkan suara yang disiapkan saat pengguna menekan tombol
    try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); } catch (e) { audio = null; }
    S.fokusAkhir = Date.now() + menit * 60000; S.fokusJenis = jenis; S.fokusMenit = menit; simpan();
    toast(jenis === 'istirahat' ? 'Istirahat ' + menit + ' menit. Jauhkan layar sebentar.' : 'Sesi fokus ' + menit + ' menit dimulai.');
    rute();
  }
  function hentikanFokus() {
    S.fokusAkhir = null; simpan();
    var bar = document.querySelector('.fokus'); if (bar) bar.remove();
    segarkanHariIni();
  }
  function bunyi() {
    if (!audio || S.set.bunyi === false) return;
    [0, 0.22, 0.44].forEach(function (t, i) {
      var o = audio.createOscillator(), g = audio.createGain(), t0 = audio.currentTime + t;
      o.frequency.value = [660, 784, 988][i]; o.connect(g); g.connect(audio.destination);
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.3, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.4);
      o.start(t0); o.stop(t0 + 0.42);
    });
  }
  function alarmFokus() {
    var rehat = S.fokusJenis === 'istirahat', jeda = (S.fokusMenit || S.set.fokus) >= 50 ? 10 : 5, d = document.getElementById('dlg-alarm');
    d.innerHTML = '<h2 id="h-alarm">' + (rehat ? 'Istirahat selesai' : 'Sesi fokus selesai') + '</h2><p>' + (rehat ? 'Siap satu sesi lagi? Kalau sudah cukup untuk hari ini, tidak apa-apa.' : 'Kerja bagus. Berdiri, minum, dan lihat jauh dari layar sebelum lanjut.') + '</p><div class="deret-btn">'
      + (rehat ? '<button class="btn" data-act="alarm-fokus">Fokus ' + S.set.fokus + ' menit lagi</button>' : '<button class="btn" data-act="alarm-rehat" data-n="' + jeda + '">Istirahat ' + jeda + ' menit</button>')
      + '<button class="btn btn-dua" data-act="tutup-dlg">Matikan alarm</button></div>';
    d.showModal();
    document.title = 'Waktu habis | ' + judulAsli;
    if (navigator.vibrate) navigator.vibrate([200, 100, 200, 100, 400]);
    var ulang = 0;
    bunyi(); clearInterval(alarmT);
    alarmT = setInterval(function () { if (++ulang >= 10) clearInterval(alarmT); else bunyi(); }, 2500);
  }
  function matikanAlarm() { clearInterval(alarmT); document.title = judulAsli; }
  document.getElementById('dlg-alarm').addEventListener('close', matikanAlarm);
  setInterval(function () {
    if (S.fokusAkhir && D.rencana) {
      var sisa = S.fokusAkhir - Date.now(), el = document.querySelector('[data-fokus]');
      if (sisa <= 0) {
        hentikanFokus();
        if (sisa > -10 * 60000) alarmFokus(); // app baru dibuka lagi lama setelah waktunya habis: tidak perlu alarm
      } else if (el) el.textContent = mmss(sisa);
    }
    cekGantiHari();
  }, 1000);

  /* ---------- Hari ini ---------- */
  var tglTampil = null;
  // Tombol kembali Android: tutup dialog dulu, lalu mundur, dan keluar dari halaman Hari ini
  window.skdKembali = function () {
    var d = document.querySelectorAll('dialog[open]');
    if (d.length) { d[d.length - 1].close(); return 'dialog'; }
    return diHariIni() ? 'keluar' : 'mundur';
  };
  function diHariIni() { return /^(#\/?(hari-ini)?)?$/.test(location.hash); }
  function segarkanHariIni() { if (D.rencana && diHariIni()) vHariIni(); }
  function cekGantiHari() { if (tglTampil && tglTampil !== hariIni()) segarkanHariIni(); }
  function vHariIni() {
    var t = tglTampil = hariIni(), r = rencanaHari(t), R = D.rencana;
    var sisa = selisihHari(t, S.set.skd), jatuh = kartuJatuhTempo().length, ujian = r.jenis === 'ujian';
    var mg = r.minggu ? R.minggu[r.minggu - 1] : null;
    var h = '<header class="kepala"><h1>Hari ini</h1><p>' + tglPanjang(t) + '</p></header><div class="bento">';

    if (PENGINGAT[t]) h += '<div class="ubin ubin-penuh ubin-garis"><p><b>Pengingat.</b> ' + esc(PENGINGAT[t]) + ' <a href="https://sscasn.bkn.go.id" target="_blank" rel="noopener">Buka SSCASN</a></p></div>';
    h += '<section class="ubin ubin-lebar ubin-stabilo" aria-labelledby="h-kilat"><h2 id="h-kilat">Punya waktu sebentar?</h2><p>Sesi kilat memilihkan soal dari log kesalahan dan topik terlemahmu. Pembahasan langsung muncul.</p><div class="deret-btn">'
      + Object.keys(KILAT).map(function (m) { return '<button class="btn' + (m === '5' ? '' : ' btn-dua') + '" data-act="kilat" data-menit="' + m + '">' + m + ' menit</button>'; }).join('') + '</div></section>';
    h += '<section class="ubin ubin-hitung" aria-label="Hitung mundur SKD">' + (ujian ? '<p><b>Hari ujian sudah tiba atau lewat.</b> Semoga lancar. Setelah SKD, siapkan SKB di halaman Materi.</p>'
      : '<p class="angka-besar">' + sisa + '</p><p>hari lagi menuju SKD, <b>' + tglPanjang(S.set.skd).replace(/^\w+, /, '') + '</b></p>') + '<a class="catatan" href="#/progres">Ubah tanggal</a></section>';

    var info = mg ? 'Minggu ' + mg.n + ' dari 6: <b>' + esc(mg.judul) + '</b>. ' + esc(mg.fokus)
      : r.jenis === 'sebelum' ? 'Rencana resmi mulai ' + tglPanjang(R.mulai) + '. Ini tugas hari pertama, boleh dicicil sekarang.'
      : r.jenis === 'pemeliharaan' ? 'Rencana 6 minggu sudah selesai. Sampai hari ujian, tugasnya bergantian: tryout penuh dan latihan topik terlemah.' : '';
    if (info) h += '<p class="ubin-teks">' + info + '</p>';

    [['s1', 'Sesi 1', 'pagi atau subuh'], ['s2', 'Sesi 2', 'malam']].forEach(function (s) {
      var list = r[s[0]];
      if (!list.length) return;
      var menit = list.reduce(function (a, k) { return a + infoTugas(k).menit; }, 0);
      h += '<section class="ubin ubin-sesi" aria-labelledby="h-' + s[0] + '"><div class="blok-kepala"><h2 id="h-' + s[0] + '">' + s[1] + '</h2><span class="ket">' + s[2] + (menit ? ', ± ' + menit + ' menit' : '') + '</span></div><ul class="tugas">';
      list.forEach(function (k) {
        var inf = infoTugas(k), done = tugasSelesai(t, k);
        var idc = 'tg-' + s[0] + '-' + k.replace(/[^a-z0-9]/gi, '');
        h += '<li class="' + (done ? 'selesai' : '') + '"><input type="checkbox" class="cek" id="' + idc + '" data-act="cek-tugas" data-kode="' + esc(k) + '"' + (done ? ' checked' : '') + '>';
        h += '<label class="judul-tugas" for="' + idc + '">' + esc(inf.label) + (inf.sub || inf.menit ? '<small>' + esc(inf.sub || '') + (inf.menit ? (inf.sub ? ', ' : '') + inf.menit + ' menit' : '') + '</small>' : '') + '</label>';
        if (inf.href || inf.aksi) h += '<button class="btn btn-kecil' + (done ? ' btn-tenang' : '') + '" data-act="mulai-tugas" data-kode="' + esc(k) + '">' + (done ? 'Ulangi' : 'Mulai') + '</button>';
        else h += '<span></span>';
        h += '</li>';
      });
      h += '</ul></section>';
    });

    h += '<section class="ubin ubin-lebar ubin-cat" aria-labelledby="h-cat"><h2 id="h-cat">Simulasi CAT</h2><p>' + (S.aktif ? 'Tryout belum selesai. Jawabanmu masih tersimpan.' : 'Suasana ujian: tanpa pembahasan, waktu berjalan, jawaban harus disimpan.') + '</p><a class="btn" href="' + (S.aktif ? '#/tryout/kerjakan">Lanjutkan tryout' : '#/soal/tryout">Pilih tryout') + '</a></section>';
    h += '<section class="ubin" aria-labelledby="h-fokus"><h2 id="h-fokus">Timer fokus</h2>' + (S.fokusAkhir ? '<p class="catatan">Sedang berjalan.</p>' : '<button class="btn btn-dua" data-act="fokus-mulai">Mulai fokus ' + S.set.fokus + ' menit</button>') + '</section>';
    h += '<a class="ubin ubin-taut" href="#/kartu"><h2>Kartu hafalan</h2><p><b class="mono">' + jatuh + '</b> kartu perlu diulang hari ini</p></a>';
    h += '<a class="ubin ubin-taut" href="#/log"><h2>Log kesalahan</h2><p><b class="mono">' + S.salah.length + '</b> soal salah, ragu, atau tebakan</p></a>';
    var ck = hitungCeklis();
    h += '<a class="ubin ubin-taut" href="#/alat"><h2>Berkas dan alat</h2><p><b class="mono">' + ck.selesai + '/' + ck.semua + '</b> berkas SSCASN beres</p></a>';

    h += '<section class="ubin ubin-penuh" aria-labelledby="h-lembar"><div class="blok-kepala"><h2 id="h-lembar">Lembar progres 6 minggu</h2><span class="ket">Runtun: <b class="mono">' + runtun() + '</b> hari</span></div>' + lembarHari(t);
    h += '<div class="legenda"><span><i class="p"></i>Semua tugas selesai</span><span><i class="s"></i>Sebagian</span><span><i></i>Belum</span></div>';
    h += '<p class="catatan" style="margin-top:10px">Bolong sehari bukan masalah. Lanjutkan dari hari ini, jangan mengejar tugas yang terlewat.</p></section></div>';
    render(h);
  }
  function lembarHari(t) {
    var R = D.rencana;
    var h = '<div class="lembar-hari" role="group" aria-label="Progres harian 42 hari"><span aria-hidden="true"></span>';
    for (var d = 0; d < 7; d++) h += '<span class="hr" aria-hidden="true">' + HARI[(keTgl(R.mulai).getDay() + d) % 7] + '</span>';
    R.hari.forEach(function (hr, i) {
      if (i % 7 === 0) h += '<span class="mg" aria-hidden="true">M' + (i / 7 + 1) + '</span>';
      var st = statusHari(hr.tgl), cls = 'hari-bul';
      if (st === 'penuh') cls += ' penuh'; else if (st === 'sebagian') cls += ' sebagian'; else if (hr.tgl < t) cls += ' lewat';
      if (hr.tgl === t) cls += ' ini';
      var lab = tglPanjang(hr.tgl) + ': ' + (st === 'penuh' ? 'semua tugas selesai' : st === 'sebagian' ? 'sebagian selesai' : 'belum');
      h += '<span class="' + cls + '" role="img" aria-label="' + lab + '">' + keTgl(hr.tgl).getDate() + '</span>';
    });
    return h + '</div>';
  }

  /* ---------- Materi & slide ---------- */
  function vMateri(arg) {
    if (arg[0]) return vSlide(arg[0], parseInt(arg[1], 10) || 0);
    var grup = {};
    D.materi.bab.forEach(function (b) { (grup[b.subtes] = grup[b.subtes] || []).push(b); });
    var h = '<header class="kepala"><h1>Materi</h1><p>Konsep besar dulu, lalu langsung uji diri. Tiap bab 5–8 menit.</p></header>';
    h += '<div class="blok"><div class="blok-kepala"><h2>Buku materi PDF</h2><span class="ket">105 halaman, format layar ponsel</span></div><p class="catatan" style="margin-bottom:12px">Isi sama dengan slide, ditambah semua kartu hafalan dan rencana 6 minggu. Bisa dibaca offline dan dicetak.</p>'
      + (ANDROID ? '<button class="btn btn-lebar" data-act="buka-buku">Buka buku materi (PDF)</button>' : '<a class="btn btn-lebar" href="buku/Buku-Materi-SKD-2026.pdf" download>Unduh buku materi (PDF)</a>') + '</div>';
    h += '<div class="blok">';
    ['Umum', 'TWK', 'TIU', 'TKP', 'SKB'].forEach(function (g) {
      if (!grup[g]) return;
      h += '<h2 class="subjudul">' + (g === 'Umum' ? 'Mulai dari sini' : g === 'SKB' ? 'Setelah SKD: SKB BIN' : g) + '</h2><ul class="daftar">';
      grup[g].forEach(function (b) {
        var done = S.bab[b.id];
        h += '<li><a href="#/materi/' + b.id + '/0"><span class="nama">' + esc(b.judul) + '</span><span class="ringkas">' + esc(b.ringkas) + '</span><span class="meta">' + b.menit + ' mnt <span class="bul' + (done ? ' terisi' : '') + '" aria-label="' + (done ? 'sudah dibaca' : 'belum dibaca') + '">' + (done ? '✓' : '') + '</span></span></a></li>';
      });
      h += '</ul>';
    });
    h += '</div>';
    render(h);
  }
  function htmlTabel(t) {
    // Di layar sempit baris tabel bisa ditumpuk jadi blok (lihat tandaiTabelGeser). Peran ARIA dipasang
    // eksplisit supaya pembaca layar tetap membacanya sebagai tabel walau tampilannya berubah.
    var panjang = t.baris.some(function (b) { return String(b[0]).length > 18; });
    var h = '<div class="tabel-wrap"><table role="table"' + (panjang || t.kepala.length > 2 ? ' class="bungkus"' : '') + '><thead role="rowgroup"><tr role="row">';
    t.kepala.forEach(function (k) { h += '<th scope="col" role="columnheader">' + esc(k) + '</th>'; });
    h += '</tr></thead><tbody role="rowgroup">';
    t.baris.forEach(function (b) {
      h += '<tr role="row">' + b.map(function (c, j) { return '<td role="cell" data-k="' + esc(t.kepala[j] || '') + '">' + esc(c) + '</td>'; }).join('') + '</tr>';
    });
    return h + '</tbody></table></div>';
  }
  function vSlide(id, i) {
    var b = D.babById[id];
    if (!b) return alih('#/materi');
    var n = b.slide.length;
    if (i >= n) return vSlideAkhir(b);
    i = Math.max(0, i);
    var s = b.slide[i];
    if (tugasTertunda && tugasTertunda.indexOf('sl:') === 0) { sesi = { jenis: 'slide', bab: id, dari: tugasTertunda, tgl: hariIni() }; tugasTertunda = null; }
    var h = '<div class="slide-atas"><a href="#/materi" class="btn btn-tenang btn-kecil">Daftar bab</a><span class="mono pudar">' + (i + 1) + ' / ' + n + '</span></div>';
    h += '<div class="batang" aria-hidden="true">' + b.slide.map(function (_, k) { return '<i class="' + (k <= i ? 'aktif' : '') + '"></i>'; }).join('') + '</div>';
    h += '<article class="slide" id="slide" aria-roledescription="slide" aria-label="' + esc(b.judul) + ', slide ' + (i + 1) + ' dari ' + n + '">';
    h += '<p class="catatan" style="margin-bottom:6px">' + esc(b.subtes) + ': ' + esc(b.judul) + '</p><h2>' + esc(s.judul) + '</h2>';
    if (s.isi) h += '<p class="lead">' + esc(s.isi) + '</p>';
    if (s.poin) h += '<ul>' + s.poin.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul>';
    if (s.tabel) h += htmlTabel(s.tabel);
    if (s.contoh) h += '<div class="kotak"><b>Contoh</b>' + esc(s.contoh) + '</div>';
    if (s.jebakan) h += '<div class="kotak jebakan"><b>Awas jebakan</b>' + esc(s.jebakan) + '</div>';
    if (s.catatan) h += '<p class="catatan" style="margin-top:14px">' + esc(s.catatan) + '</p>';
    h += '</article><div class="slide-bawah">';
    h += i > 0 ? '<a class="btn btn-dua" href="#/materi/' + id + '/' + (i - 1) + '">Sebelumnya</a>' : '<span></span>';
    h += '<a class="btn" href="#/materi/' + id + '/' + (i + 1) + '">' + (i === n - 1 ? 'Selesai' : 'Berikutnya') + '</a></div>';
    h += '<p class="catatan" style="margin-top:10px;text-align:center">Geser layar atau pakai tombol panah kiri dan kanan.</p>';
    render(h);
    pasangGeser(document.getElementById('slide'), function (arah) { go('#/materi/' + id + '/' + Math.max(0, i + arah)); });
  }
  function vSlideAkhir(b) {
    S.bab[b.id] = { t: Date.now() }; simpan();
    if (sesi && sesi.jenis === 'slide' && sesi.bab === b.id) { selesaikanDari(sesi.dari, sesi.tgl); sesi = null; }
    else selesaikanDari(tugasHariIniCocok('sl:' + b.id));
    var h = '<header class="kepala"><h1>Bab selesai</h1><p>' + esc(b.judul) + '</p></header><div class="blok">';
    if (b.latihan) {
      h += '<p style="margin-bottom:14px">Langkah terbaik sekarang: jawab 5 soal tentang bab ini. Menjawab membuat materi lebih awet daripada membaca ulang.</p>';
      h += '<button class="btn btn-lebar" data-act="latih-bab" data-topik="' + b.latihan.join(',') + '">Uji diri: 5 soal</button>';
    } else h += '<p>Bab ini tidak punya latihan soal. Lanjut ke tugas berikutnya.</p>';
    h += '<hr class="putus"><div class="deret-btn"><a class="btn btn-dua" href="#/hari-ini">Kembali ke Hari ini</a><a class="btn btn-tenang" href="#/materi">Daftar bab</a></div></div>';
    render(h);
  }
  function tugasHariIniCocok(kode) {
    var r = rencanaHari(hariIni());
    return r.s1.concat(r.s2).indexOf(kode) >= 0 ? kode : null;
  }
  function pasangGeser(el, fn) {
    if (!el) return;
    var x0 = null, y0 = null;
    el.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
    el.addEventListener('touchend', function (e) {
      if (x0 == null) return;
      var dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) fn(dx < 0 ? 1 : -1);
      x0 = null;
    });
  }

  /* ---------- Kartu hafalan ---------- */
  function kartuJatuhTempo(dek) {
    var t = hariIni();
    return D.kartu.kartu.filter(function (k) { var st = S.kartu[k.id]; return st && st.d <= t && (!dek || k.dek === dek); });
  }
  function kartuBaru(dek) { return D.kartu.kartu.filter(function (k) { return !S.kartu[k.id] && (!dek || k.dek === dek); }); }
  function vKartu(arg) {
    if (arg[0] === 'main') return vKartuMain();
    var dek = S.set.dek || '';
    var jt = kartuJatuhTempo(dek), br = kartuBaru(dek);
    var h = '<header class="kepala"><h1>Kartu hafalan</h1><p>Tebak dulu dalam hati, baru buka jawabannya. Kartu yang kamu ingat muncul lagi makin jarang.</p></header>';
    h += '<div class="blok"><div class="blok-kepala"><h2>Pilih dek</h2></div><div class="chips" role="group" aria-label="Dek kartu">';
    h += '<button class="chip" data-act="pilih-dek" data-dek="" aria-pressed="' + (!dek) + '">Semua</button>';
    D.kartu.dek.forEach(function (d) { h += '<button class="chip" data-act="pilih-dek" data-dek="' + d.id + '" aria-pressed="' + (dek === d.id) + '">' + esc(d.judul) + '</button>'; });
    h += '</div></div>';
    h += '<div class="blok"><p style="margin-bottom:14px"><b class="mono">' + jt.length + '</b> kartu jatuh tempo, <b class="mono">' + br.length + '</b> kartu belum pernah dibuka.</p>';
    h += '<div class="deret-btn"><button class="btn" data-act="mulai-kartu" data-n="20"' + (jt.length + br.length ? '' : ' disabled') + '>Mulai 20 kartu</button><button class="btn btn-dua" data-act="mulai-kartu" data-n="10"' + (jt.length + br.length ? '' : ' disabled') + '>10 kartu saja</button></div>';
    if (!jt.length && !br.length) h += '<p class="catatan" style="margin-top:12px">Semua kartu di dek ini sudah diulang hari ini. Coba dek lain atau kembali besok.</p>';
    h += '</div>';
    var kotak = [0, 0, 0, 0, 0];
    D.kartu.kartu.forEach(function (k) { var st = S.kartu[k.id]; kotak[!st ? 0 : st.i <= 1 ? 1 : st.i < 7 ? 2 : st.i < 21 ? 3 : 4]++; });
    h += '<div class="blok"><div class="blok-kepala"><h2>Posisi kartu</h2><span class="ket">Menurut jarak ke ulangan berikutnya</span></div><div class="kotak-leitner">';
    ['Baru', '1 hari', '2–6 hari', '7–20 hari', '21+ hari'].forEach(function (l, i) { h += '<div><b>' + kotak[i] + '</b><span>' + l + '</span></div>'; });
    h += '</div></div>';
    render(h);
  }
  function mulaiKartu(n, dari) {
    var dek = S.set.dek || '';
    var antre = Skd.antreanKartu(acak(D.kartu.kartu.filter(function (k) { return !dek || k.dek === dek; })), S.kartu, hariIni(), n);
    if (!antre.length) { toast('Tidak ada kartu untuk diulang di dek ini sekarang.'); return; }
    sesi = { jenis: 'kartu', antre: antre, i: 0, buka: false, ingat: 0, lupa: 0, ulang: {}, dari: dari, tgl: hariIni() };
    go('#/kartu/main');
  }
  function vKartuMain() {
    if (!sesi || sesi.jenis !== 'kartu') return alih('#/kartu');
    if (sesi.i >= sesi.antre.length) {
      selesaikanDari(sesi.dari, sesi.tgl);
      var h0 = '<header class="kepala"><h1>Sesi kartu selesai</h1><p>' + sesi.ingat + ' kartu diingat, ' + sesi.lupa + ' perlu diulang.</p></header><div class="blok"><p style="margin-bottom:14px">Kartu yang belum diingat akan muncul lagi besok.</p><div class="deret-btn"><a class="btn" href="#/hari-ini">Kembali ke Hari ini</a><a class="btn btn-dua" href="#/kartu">Dek lain</a></div></div>';
      sesi = null; render(h0); return;
    }
    var k = D.kartu.kartu.filter(function (x) { return x.id === sesi.antre[sesi.i]; })[0];
    var dek = D.kartu.dek.filter(function (d) { return d.id === k.dek; })[0];
    var h = '<div class="soal-atas"><a class="btn btn-tenang btn-kecil" href="#/kartu">Berhenti</a><span class="mono pudar">' + (sesi.i + 1) + ' / ' + sesi.antre.length + '</span></div>';
    h += '<div class="kartu" aria-live="polite"><span class="dek">' + esc(dek ? dek.judul : '') + '</span><p class="depan">' + esc(k.depan) + '</p>';
    if (sesi.buka) h += '<p class="belakang">' + esc(k.belakang) + '</p>';
    h += '</div><div class="bar-aksi bar-kartu">';
    if (!sesi.buka) h += '<button class="btn" style="grid-column:1/-1" data-act="buka-kartu">Lihat jawaban</button>';
    else {
      // Kartu yang tadi lupa cukup dicek sekali lagi; jadwalnya sudah pasti besok
      var ulang = sesi.ulang[k.id], st = S.kartu[k.id];
      h += (ulang ? [[1, 'Belum ingat'], [4, 'Sudah ingat']] : [[1, 'Lupa'], [3, 'Sulit'], [4, 'Ingat'], [5, 'Mudah']]).map(function (x) {
        var i = ulang ? 1 : Skd.sm2(st, x[0]).i;
        return '<button class="btn' + (x[0] === 4 ? '' : ' btn-dua') + '" data-act="nilai-kartu" data-q="' + x[0] + '">' + x[1] + '<small>' + (i === 1 ? 'besok' : i + ' hari') + '</small></button>';
      }).join('');
    }
    h += '</div>';
    render(h);
  }
  function nilaiKartu(q) {
    var id = sesi.antre[sesi.i];
    if (!sesi.ulang[id]) {
      var st = Skd.sm2(S.kartu[id], q);
      st.d = tambahHari(hariIni(), st.i);
      st.b = Math.min(5, st.n + 1); // kotak Leitner, supaya cadangan tetap terbaca di versi app sebelumnya
      S.kartu[id] = st; simpan();
      if (q < 3) { sesi.lupa++; sesi.ulang[id] = 1; sesi.antre.push(id); } else sesi.ingat++;
    }
    sesi.i++; sesi.buka = false;
    vKartuMain();
    window.scrollTo(0, 0);
    var nb = main.querySelector('[data-act="buka-kartu"], .btn'); if (nb) nb.focus();
  }

  /* ---------- Soal: latihan & tryout ---------- */
  function vSoal(arg) {
    var tab = arg[0] === 'tryout' ? 'tryout' : 'latihan';
    var h = '<header class="kepala"><h1>Soal</h1><p>Mode santai memberi pembahasan langsung. Mode CAT meniru ujian: pembahasan baru muncul setelah selesai.</p></header>';
    h += '<div class="seg" role="group" aria-label="Jenis soal"><button data-act="tab-soal" data-tab="latihan" aria-pressed="' + (tab === 'latihan') + '">Mode santai</button><button data-act="tab-soal" data-tab="tryout" aria-pressed="' + (tab === 'tryout') + '">Mode CAT</button></div>';
    h += tab === 'tryout' ? htmlSetupTryout() : htmlSetupLatihan();
    render(h);
  }
  function htmlSetupLatihan() {
    var n = S.set.nLatihan || 10;
    var h = '<div class="blok"><div class="blok-kepala"><h2>Cepat mulai</h2></div><div class="deret-btn">';
    h += '<button class="btn" data-act="latihan" data-topik="fokus">Fokus kisi-kisi 2026</button>';
    h += '<button class="btn btn-dua" data-act="latihan" data-topik="campur">Campuran semua tes</button>';
    h += '<button class="btn btn-dua" data-act="latihan" data-topik="terlemah">Topik terlemahku</button>';
    h += '<button class="btn btn-dua" data-act="latihan" data-topik="ulang"' + (S.salah.length ? '' : ' disabled') + '>Ulangi yang salah (' + S.salah.length + ')</button><a class="btn btn-tenang" href="#/log">Buka log kesalahan</a></div>';
    h += '<div class="field" style="margin:14px 0 0"><label for="n-latihan">Jumlah soal per sesi</label><select id="n-latihan" data-act="n-latihan">' + [5, 10, 15, 20].map(function (x) { return '<option value="' + x + '"' + (x === n ? ' selected' : '') + '>' + x + ' soal</option>'; }).join('') + '</select></div></div>';
    ['TWK', 'TIU', 'TKP'].forEach(function (sub) {
      h += '<div class="blok"><div class="blok-kepala"><h2>' + sub + '</h2><button class="btn btn-tenang btn-kecil" data-act="latihan" data-topik="campur-' + sub.toLowerCase() + '">Campur ' + sub + '</button></div><div class="chips">';
      Object.keys(TOPIK).filter(function (t) { return TOPIK[t][0] === sub; }).forEach(function (t) {
        var a = akurasi(t);
        h += '<button class="chip" data-act="latihan" data-topik="' + t + '">' + esc(namaTopik(t)) + (BARU26.indexOf(t) >= 0 ? ' <span class="tag26">2026</span>' : '') + (a == null ? '' : ' <span class="persen">' + persen(a) + '</span>') + '</button>';
      });
      h += '</div></div>';
    });
    h += '<p class="catatan">Persen di samping topik adalah akurasimu. Tanda 2026: bentuk soalnya baru atau ditekankan di kisi-kisi 2026. Soal figural serta sebagian deret dan perbandingan kuantitatif dibuat otomatis, jadi tidak pernah habis.</p>';
    return h;
  }
  function ukuranSesi() { return '110 soal, ' + (S.set.tanpaBatas ? 'tanpa batas waktu' : KOMPOSISI.penuh[S.set.waktu130 ? 'menitKhusus' : 'menit'] + ' menit'); }
  // Tiap sesi cuma punya satu percobaan pertama, jadi salah tekan tidak boleh langsung menjalankan waktu
  function tanyaSesi(id) {
    var ulang = !!hasilSesi(id);
    document.getElementById('dlg-sesi').innerHTML = '<h2 id="h-mulai" style="margin-bottom:8px">' + (ulang ? 'Ulangi ' : 'Mulai ') + esc(D.sesiById[id].nama) + '?</h2><p style="margin-bottom:14px">' + ukuranSesi() + '. '
      + (S.set.tanpaBatas ? '' : 'Waktu langsung berjalan dan tidak bisa dijeda. ') + (ulang ? 'Hasilnya diberi label Ulangan dan tidak masuk grafik.' : 'Hanya percobaan pertama yang masuk grafik.')
      + '</p><div class="deret-btn"><button class="btn btn-dua" data-act="tutup-dlg">Batal</button><button class="btn" data-act="sesi-ya" data-sesi="' + id + '">Mulai sekarang</button></div>';
    bukaDlg('dlg-sesi');
  }
  function htmlDaftarSesi(utama) {
    var h = '<section class="blok" id="daftar-sesi" aria-labelledby="h-sesi"><div class="blok-kepala"><h2 id="h-sesi">Sesi tryout</h2><span class="ket">' + ukuranSesi() + '</span></div><ul class="tugas">';
    D.sesi.forEach(function (x) {
      var t = hasilSesi(x.id), jalan = S.aktif && S.aktif.sesi === x.id, d = keTgl(SARAN_DI_ATAS);
      var st = jalan ? (S.aktif.ulangan ? 'Ulangan sedang' : 'Sedang') + ' dikerjakan, ' + S.aktif.jawab.filter(function (j) { return j != null; }).length + ' dari 110 dijawab'
        : t ? '<a href="#/hasil/' + esc(t.id) + '">Selesai, skor ' + t.total + '</a>' : 'Belum dikerjakan';
      h += '<li><span class="bul' + (t ? ' terisi' : '') + '" aria-hidden="true">' + (t ? '✓' : '') + '</span><div class="judul-tugas">' + esc(x.nama) + '<small>' + esc(x.labelLevel) + '</small><small>' + st + '</small>'
        + (x.level === 'di-atas' && !t && !jalan ? '<small>Disarankan mulai ' + d.getDate() + ' ' + BULAN[d.getMonth()] + '</small>' : '') + '</div>';
      h += jalan ? '<a class="btn btn-kecil btn-dua" href="#/tryout/kerjakan">Lanjutkan</a></li>'
        : '<button class="btn btn-kecil' + (t ? ' btn-tenang' : x === utama ? '' : ' btn-dua') + '" data-act="mulai-sesi" data-sesi="' + x.id + '" aria-label="' + (t ? 'Ulangi ' : 'Mulai ') + esc(x.nama) + '"' + (S.aktif ? ' disabled' : '') + '>' + (t ? 'Ulangi' : 'Mulai') + '</button></li>';
    });
    return h + '</ul><p class="catatan" style="margin-top:8px">Soalnya tetap dan tidak muncul di latihan. Skor yang dihitung hanya percobaan pertama.</p></section>';
  }
  function htmlSetupTryout() {
    var h = '';
    // Satu tombol utama: sesi berikutnya yang sudah waktunya, atau tryout acak kalau tidak ada
    var utama = S.aktif ? null : D.sesi.filter(function (x) { return !hasilSesi(x.id) && (x.level !== 'di-atas' || hariIni() >= SARAN_DI_ATAS); })[0];
    if (S.aktif) h += '<div class="blok" style="border-color:var(--garis)"><div class="blok-kepala"><h2>' + (S.aktif.sesi ? namaTryout(S.aktif) : 'Tryout') + ' belum selesai</h2><span class="ket">' + (S.aktif.batas ? 'Sisa ' + mmss(S.aktif.batas - Date.now()) : 'Tanpa batas waktu') + '</span></div><div class="deret-btn"><a class="btn" href="#/tryout/kerjakan">Lanjutkan tryout</a><button class="btn btn-dua" data-act="tryout-akhiri">Akhiri dan nilai</button></div></div>';
    h += htmlDaftarSesi(utama);
    h += '<div class="blok"><div class="blok-kepala"><h2>Model tes SKD 2026</h2></div><ul class="tugas" style="margin-bottom:6px">';
    h += '<li><span class="bul terisi">1</span><span>Urutan seperti CAT: TWK, lalu TIU, lalu TKP. Boleh lompat nomor.</span><span></span></li>';
    h += '<li><span class="bul terisi">2</span><span>Jawaban baru tersimpan setelah kamu menekan Simpan dan Lanjutkan. Lewatkan Soal Ini tidak menyimpan pilihan.</span><span></span></li>';
    h += '<li><span class="bul terisi">3</span><span>Nomor merah belum dijawab, nomor hijau sudah. Nilai dan status ambang batas muncul begitu selesai.</span><span></span></li></ul>';
    var khusus = !!S.set.waktu130;
    h += '<label class="toggle"><input type="checkbox" id="waktu-130"' + (khusus ? ' checked' : '') + ' data-act="waktu-130"><span>Waktu 130 menit<small>Untuk pelamar disabilitas sensorik netra di kebutuhan khusus disabilitas</small></span></label>';
    h += '<label class="toggle"><input type="checkbox" id="tanpa-batas"' + (S.set.tanpaBatas ? ' checked' : '') + ' data-act="tanpa-batas">Tanpa batas waktu (untuk belajar santai)</label>';
    h += '<div class="deret-btn" style="margin-top:10px"><button class="btn' + (utama ? ' btn-dua' : '') + '" data-act="mulai-tryout" data-mode="penuh"' + (S.aktif ? ' disabled' : '') + '>Penuh acak: 110 soal, ' + KOMPOSISI.penuh[khusus ? 'menitKhusus' : 'menit'] + ' menit</button><button class="btn btn-dua" data-act="mulai-tryout" data-mode="mini"' + (S.aktif ? ' disabled' : '') + '>Mini acak: 37 soal, ' + KOMPOSISI.mini[khusus ? 'menitKhusus' : 'menit'] + ' menit</button></div></div>';
    if (S.tryout.length) {
      h += '<div class="blok"><div class="blok-kepala"><h2>Riwayat tryout</h2><a class="ket" href="#/progres">Lihat grafik</a></div><ul class="daftar">';
      S.tryout.slice().reverse().slice(0, 8).forEach(function (t) {
        var lulus = statusTryout(t).lulus;
        h += '<li><a href="#/hasil/' + t.id + '"><span class="nama">' + namaTryout(t) + ', ' + tglPendek(t.tgl) + (t.ulangan ? ' <span class="lencana netral">Ulangan</span>' : '') + '</span><span class="ringkas">TWK ' + t.skor.TWK + ', TIU ' + t.skor.TIU + ', TKP ' + t.skor.TKP + '</span><span class="meta"><b class="mono" style="color:var(--tinta)">' + t.total + '</b>' + (t.mode === 'penuh' ? (lulus ? '<span class="status ok">✓</span>' : '<span class="status no">✕</span>') : '') + '</span></a></li>';
      });
      h += '</ul></div>';
    }
    h += '<p class="catatan">Untuk mengenal tampilan ujian resmi, coba juga <a href="https://cat.bkn.go.id/simulasi" target="_blank" rel="noopener">simulasi CAT BKN</a>.</p>';
    return h;
  }

  /* Latihan */
  function mulaiLatihan(topik, n, dari) {
    var items = itemsLatihan(topik, n);
    if (!items.length) { toast('Belum ada soal salah yang perlu diulang.'); return; }
    sesi = { jenis: 'latihan', topik: topik, items: items, i: 0, jawab: [], dari: dari, tgl: hariIni() };
    go('#/latihan');
  }
  // Warna umpan balik. TKP bertingkat 1-5, jadi nilai 3 tidak diperlakukan seperti salah total.
  function nadaJawaban(q, n) { return n >= (q.subtes === 'TKP' ? 4 : 5) ? 'ok' : n === 3 ? 'sedang' : 'no'; }
  function vLatihan() {
    if (!sesi || sesi.jenis !== 'latihan') return alih('#/soal');
    if (sesi.i >= sesi.items.length) return vLatihanAkhir();
    var q = tampil(sesi.items[sesi.i]);
    var pilih = sesi.jawab[sesi.i];
    var sudah = pilih != null;
    var h = '<div class="soal-atas"><a class="btn btn-tenang btn-kecil" href="#/soal" data-act="keluar-latihan">Berhenti</a>' + labelTes(q) + '<span class="mono pudar">' + (sesi.i + 1) + ' / ' + sesi.items.length + '</span></div>';
    h += '<div class="batang" aria-hidden="true">' + sesi.items.map(function (_, k) { return '<i class="' + (k <= sesi.i ? 'aktif' : '') + '"></i>'; }).join('') + '</div>';
    h += '<h1 class="sr-only">Soal ' + (sesi.i + 1) + '</h1>';
    h += htmlFigur(q.fig) + '<p class="soal-teks">' + esc(q.q) + '</p>' + (q.tabel ? htmlTabel(q.tabel) : '');
    if (!sudah && sesi.i === 0) h += '<p class="catatan" style="margin:-6px 0 12px">Pilih satu jawaban. Pembahasan langsung muncul.</p>';
    h += htmlOpsi(q, sudah ? pilih : null, sudah, 'lat');
    h += '<div aria-live="polite">';
    if (sudah) {
      var nilai = nilaiJawab(q, pilih), nada = nadaJawaban(q, nilai);
      var vonis = q.subtes === 'TKP' ? (nilai === 5 ? 'Nilai 5, pilihan terbaik.' : 'Nilai ' + nilai + ' dari 5. ' + (nilai === 4 ? 'Sudah baik, tinggal sedikit lagi.' : 'Lihat bedanya dengan pilihan terbaik.')) : (nada === 'ok' ? 'Benar.' : 'Belum tepat. Justru soal seperti ini yang paling berguna.');
      h += '<div class="umpan ' + nada + '"><p class="vonis">' + { ok: '✓ ', sedang: '', no: '✕ ' }[nada] + vonis + '</p><p>' + esc(q.bahas) + '</p>' + htmlYakin(q.id) + '</div>' + htmlGradasi(q, pilih);
    }
    h += '</div><div class="bar-aksi">';
    if (sudah) h += '<button class="btn" style="grid-column:1/-1" data-act="lanjut-latihan">' + (sesi.i === sesi.items.length - 1 ? 'Lihat hasil' : 'Soal berikutnya') + '</button>';
    h += '</div>';
    render(h);
  }
  function jawabLatihan(i) {
    var q = tampil(sesi.items[sesi.i]);
    sesi.jawab[sesi.i] = i;
    var nilai = nilaiJawab(q, i);
    catatJawaban(q, q.subtes === 'TKP' ? nilai / 5 : (nilai ? 1 : 0));
    simpan();
    vLatihan();
    var u = main.querySelector('.umpan');
    if (u) { u.setAttribute('tabindex', '-1'); u.focus({ preventScroll: true }); u.scrollIntoView({ block: 'nearest' }); }
  }
  function vLatihanAkhir() {
    var benar = 0, tkpTotal = 0, tkpN = 0, masuk = 0;
    sesi.items.forEach(function (it, i) {
      var q = tampil(it), n = nilaiJawab(q, sesi.jawab[i]);
      if (q.subtes === 'TKP') { tkpTotal += n; tkpN++; }
      else if (n === 5) benar++;
      if (S.log[q.id]) masuk++;
    });
    var nonTkp = sesi.items.length - tkpN;
    selesaikanDari(sesi.dari, sesi.tgl);
    var h = '<header class="kepala"><h1>Latihan selesai</h1><p>' + 'Latihan ' + esc(namaLatihan(sesi.topik)) + '</p></header><div class="blok">';
    if (nonTkp) h += '<p style="font-size:1.15rem"><b class="mono">' + benar + ' / ' + nonTkp + '</b> benar (' + persen(benar / nonTkp) + ').</p>';
    if (tkpN) h += '<p style="font-size:1.15rem">TKP rata-rata <b class="mono">' + (tkpTotal / tkpN).toFixed(1) + '</b> dari 5.</p>';
    h += '<p class="catatan" style="margin:8px 0 14px">' + (masuk ? masuk + ' soal masuk log kesalahan. Coba jelaskan ulang pembahasannya dengan kata-katamu sendiri.' : 'Semua tepat. Naikkan tantangan dengan latihan campuran.') + '</p>';
    h += '<div class="deret-btn">' + (masuk ? '<button class="btn" data-act="latihan" data-topik="ulang">Ulangi yang salah</button>' : '') + '<a class="btn btn-dua" href="#/hari-ini">Kembali ke Hari ini</a><a class="btn btn-tenang" href="#/soal">Topik lain</a></div></div>';
    sesi = null;
    render(h);
  }

  /* Tryout */
  // Hasil pertama sebuah sesi. Percobaan berikutnya dihitung ulangan.
  function hasilSesi(id) { return S.tryout.filter(function (t) { return t.sesi === id && !t.ulangan; })[0] || null; }
  function tugasTryout(mode, sesiId) { return (sesiId && tugasHariIniCocok('to:' + sesiId)) || tugasHariIniCocok('to:' + mode); }
  function namaTryout(t) { return t.sesi && D.sesiById[t.sesi] ? D.sesiById[t.sesi].nama : t.mode === 'mini' ? 'Mini' : 'Penuh'; }
  // Yang masuk grafik dan rata-rata: tryout penuh dan sesi, tanpa ulangan
  function tryoutTren() { return S.tryout.filter(function (t) { return t.mode === 'penuh' && !t.ulangan; }); }
  // sesiId diisi untuk sesi tetap: urutan nomor ikut berkas. Tanpa itu, soalnya acak.
  function mulaiTryout(mode, dari, sesiId) {
    var K = KOMPOSISI[mode];
    var items = sesiId ? D.sesiById[sesiId].soal.map(itemBank) : itemsTryout(mode);
    var sekarang = Date.now();
    S.aktif = { id: 't' + sekarang, mode: mode, sesi: sesiId, ulangan: sesiId ? !!hasilSesi(sesiId) : undefined, items: items, jawab: items.map(function () { return null; }), ragu: items.map(function () { return false; }),
      mulai: sekarang, batas: S.set.tanpaBatas ? null : sekarang + (S.set.waktu130 ? K.menitKhusus : K.menit) * 60000, kini: 0, draf: null, dari: dari || null };
    simpan();
    go('#/tryout/kerjakan');
  }
  function cekTryoutKedaluwarsa() { if (S.aktif && S.aktif.batas && Date.now() > S.aktif.batas) selesaiTryout(true); }
  function vTryout(arg) {
    if (arg[0] !== 'kerjakan') return alih('#/soal/tryout');
    var A = S.aktif;
    if (!A) return alih('#/soal/tryout');
    document.body.classList.add('mode-ujian');
    if (S.fokusAkhir) { S.fokusAkhir = null; simpan(); toast('Timer fokus dihentikan selama simulasi CAT.'); }
    var i = A.kini, q = tampil(A.items[i]), n = A.items.length;
    var sub = q.subtes, draf = drafKini();
    var h = '<div class="cat-atas"><span class="cat-judul">Simulasi CAT SKD</span><span class="waktu" data-waktu role="timer" aria-label="Sisa waktu">' + (A.batas ? mmss(A.batas - Date.now()) : '∞') + '</span><span class="posisi" aria-label="Soal ' + (i + 1) + ' dari ' + n + '">' + (i + 1) + '/' + n + '</span><button class="btn btn-tenang btn-kecil cat-daftar" data-act="buka-grid">Daftar</button><button class="btn btn-kecil" data-act="tryout-selesai">Selesai</button></div>';
    h += '<div class="cat-badan"><section class="cat-soal"><div class="cat-label"><span class="label-tes">' + sub + '</span><button class="btn btn-tenang btn-kecil btn-ragu" data-act="cat-ragu" aria-pressed="' + !!A.ragu[i] + '">Ragu-ragu</button></div><h1 class="sr-only">Soal ' + (i + 1) + ', ' + sub + '</h1>';
    h += htmlFigur(q.fig) + '<p class="soal-teks">' + esc(q.q) + '</p>' + (q.tabel ? htmlTabel(q.tabel) : '') + htmlOpsi(q, draf != null ? draf : A.jawab[i], false, 'cat');
    h += '<p class="catatan hint-kb" style="margin-top:14px">Papan ketik: A–E memilih, Enter menyimpan dan lanjut, panah kiri dan kanan berpindah tanpa menyimpan, R menandai ragu-ragu.</p></section>';
    h += '<aside class="cat-sisi" aria-label="Daftar soal">' + ketGrid() + gridNomor() + '</aside></div>';
    h += '<div class="cat-bawah"><button class="btn btn-dua" data-act="cat-lewat">Lewatkan Soal Ini</button><button class="btn" data-act="cat-simpan">Simpan dan Lanjutkan</button></div>';
    h += '<dialog id="dlg-grid" aria-labelledby="h-grid"><h2 id="h-grid" style="margin-bottom:8px">Daftar soal</h2><div id="grid-isi"></div><div class="deret-btn" style="margin-top:14px"><button class="btn btn-dua" data-act="tutup-dlg">Tutup</button></div></dialog>';
    h += '<dialog id="dlg-selesai" aria-labelledby="h-sls"><h2 id="h-sls" style="margin-bottom:8px">Selesaikan tryout?</h2><p id="sls-info" style="margin-bottom:14px"></p><div class="deret-btn"><button class="btn btn-dua" data-act="tutup-dlg">Kembali mengerjakan</button><button class="btn" data-act="tryout-kumpul">Ya, nilai sekarang</button></div></dialog>';
    main.innerHTML = h;
    tandaiTabelGeser();
    var h1 = main.querySelector('h1'); if (h1) { h1.setAttribute('tabindex', '-1'); h1.focus({ preventScroll: true }); }
    window.scrollTo(0, 0);
    var sisi = main.querySelector('.cat-sisi'), kini = sisi.querySelector('.kini'); // daftar nomor ikut ke soal yang sedang dibuka
    sisi.scrollTop += kini.getBoundingClientRect().top - sisi.getBoundingClientRect().top - sisi.clientHeight / 2;
    mulaiDetik();
  }
  // Seperti CAT asli, pilihan baru dihitung setelah disimpan. Pilihan yang belum disimpan (draf) tetap ada saat halaman dimuat ulang.
  function drafKini() { var A = S.aktif; return A.draf && A.draf.i === A.kini ? A.draf.v : null; }
  function belumDisimpan() { var v = drafKini(); return v != null && v !== S.aktif.jawab[S.aktif.kini]; }
  function pilihDraf(v) { S.aktif.draf = { i: S.aktif.kini, v: v }; simpan(); }
  function pindahSoal(i) {
    var A = S.aktif;
    if (i < 0 || i >= A.items.length) return;
    if (i !== A.kini && belumDisimpan()) toast('Pilihan di nomor ' + (A.kini + 1) + ' tidak disimpan.');
    A.draf = null; A.kini = i; simpan(); vTryout(['kerjakan']);
  }
  function lanjutSoal() {
    var A = S.aktif;
    A.draf = null;
    if (A.kini < A.items.length - 1) return pindahSoal(A.kini + 1);
    simpan(); vTryout(['kerjakan']);
    if (A.jawab.some(function (x) { return x == null; })) bukaDlg('dlg-grid'); else tanyaSelesai();
  }
  function simpanSoal() {
    var A = S.aktif, v = drafKini();
    if (v == null) v = A.jawab[A.kini];
    if (v == null) return toast('Pilih jawaban dulu, atau tekan Lewatkan Soal Ini.');
    A.jawab[A.kini] = v; lanjutSoal();
  }
  function tanyaSelesai() {
    var A = S.aktif, kos = A.jawab.filter(function (x) { return x == null; }).length, rg = A.ragu.filter(Boolean).length;
    document.getElementById('sls-info').textContent = (belumDisimpan() ? 'Pilihan di nomor ' + (A.kini + 1) + ' belum disimpan dan tidak akan dihitung. ' : '')
      + (kos ? kos + ' soal belum dijawab dan akan bernilai 0. ' : 'Semua soal sudah dijawab. ') + (rg ? rg + ' soal masih ditandai ragu-ragu.' : '');
    bukaDlg('dlg-selesai');
  }
  function ketGrid() {
    var A = S.aktif, d = A.jawab.filter(function (x) { return x != null; }).length;
    return '<p class="grid-ket"><span><i class="hijau"></i>' + d + ' dijawab</span><span><i class="merah"></i>' + (A.items.length - d) + ' belum</span><span><i class="titik-ragu"></i>Ragu-ragu</span></p>';
  }
  function gridNomor() {
    var A = S.aktif, h = '', sebelum = '';
    A.items.forEach(function (it, i) {
      var sub = tampil(it).subtes;
      if (sub !== sebelum) { if (sebelum) h += '</div>'; h += '<p class="grid-sub">' + sub + '</p><div class="grid-nomor">'; sebelum = sub; }
      var cls = (A.jawab[i] != null ? 'dijawab' : 'belum') + (A.ragu[i] ? ' ragu' : '') + (i === A.kini ? ' kini' : '');
      var lab = 'Soal ' + (i + 1) + (A.jawab[i] != null ? ', dijawab' : ', belum dijawab') + (A.ragu[i] ? ', ragu-ragu' : '');
      h += '<button class="' + cls + '" data-act="cat-ke" data-i="' + i + '" aria-label="' + lab + '"' + (i === A.kini ? ' aria-current="true"' : '') + '>' + (i + 1) + '</button>';
    });
    return h + '</div>';
  }
  function mulaiDetik() {
    clearInterval(detikTimer);
    detikTimer = setInterval(function () {
      var A = S.aktif, el = document.querySelector('[data-waktu]');
      if (!A || !el) { clearInterval(detikTimer); return; }
      if (!A.batas) return;
      var sisa = A.batas - Date.now();
      el.textContent = mmss(sisa);
      el.classList.toggle('menipis', sisa < 5 * 60000);
      if (sisa <= 0) { clearInterval(detikTimer); selesaiTryout(true); }
    }, 1000);
  }
  function selesaiTryout(otomatis) {
    var A = S.aktif; if (!A) return;
    var skor = { TWK: 0, TIU: 0, TKP: 0 }, topik = {};
    A.items.forEach(function (it, i) {
      var q = tampil(it); if (!q) return;
      var n = nilaiJawab(q, A.jawab[i]);
      skor[q.subtes] += n;
      var tp = topik[q.topik] = topik[q.topik] || { n: 0, b: 0 };
      tp.n++; tp.b += q.subtes === 'TKP' ? n / 5 : (n ? 1 : 0);
      if (A.jawab[i] != null) catatJawaban(q, q.subtes === 'TKP' ? n / 5 : (n ? 1 : 0), A.ragu[i] ? 'ragu' : '', A.ulangan);
      else if (A.ragu[i]) aturLog(q.id, false, 'ragu');
    });
    var faktor = A.mode === 'mini' ? 37 / 110 : 1;
    var hasil = { id: A.id, mode: A.mode, sesi: A.sesi, ulangan: A.ulangan, tgl: iso(new Date(A.mulai)), mulai: A.mulai, durasi: Math.min(Date.now(), A.batas || Infinity) - A.mulai,
      skor: skor, total: skor.TWK + skor.TIU + skor.TKP, topik: topik, items: A.items, jawab: A.jawab, faktor: faktor, otomatis: !!otomatis };
    S.tryout.push(hasil);
    // Simpan 30 terakhir, tetapi hasil pertama tiap sesi jangan terbuang: itu penanda sesi sudah dikerjakan
    if (S.tryout.length > 30) S.tryout.splice(S.tryout.findIndex(function (t) { return !t.sesi || t.ulangan; }), 1);
    if (A.dari) tandaiTugas(iso(new Date(A.mulai)), A.dari, true);
    else { var k = tugasTryout(A.mode, A.sesi); if (k) tandaiTugas(hariIni(), k, true); }
    S.aktif = null; simpan();
    clearInterval(detikTimer);
    document.body.classList.remove('mode-ujian');
    if (otomatis) toast('Waktu habis. Tryout dinilai otomatis.');
    go('#/hasil/' + hasil.id);
  }
  function maksTryout(t) {
    var mx = { TWK: 0, TIU: 0, TKP: 0 };
    Object.keys(t.topik).forEach(function (k) { if (TOPIK[k]) mx[TOPIK[k][0]] += t.topik[k].n * 5; });
    return mx;
  }
  function statusTryout(t) { return Skd.status(t.skor, S.set.formasi, maksTryout(t)); }
  function pilihFormasi(id) {
    return '<select id="' + id + '" data-act="set-formasi">' + Object.keys(Skd.FORMASI).map(function (f) { return '<option value="' + f + '"' + (S.set.formasi === f ? ' selected' : '') + '>' + Skd.FORMASI[f].nama + '</option>'; }).join('') + '</select>';
  }
  function vHasil(arg) {
    var t = S.tryout.filter(function (x) { return x.id === arg[0]; })[0];
    if (!t) return alih('#/soal/tryout');
    if (arg[1] === 'bahas') return vBahas(t, parseInt(arg[2], 10) || 0);
    var mx = maksTryout(t), st = statusTryout(t), syarat = {};
    st.rincian.forEach(function (x) { syarat[x.kunci] = x; });
    function ketBatas(x) { return 'Ambang batas ' + x.min + '. ' + (x.lulus ? '<span class="status ok">✓ Memenuhi</span>' : '<span class="status no">✕ Kurang ' + x.kurang + ' poin</span>'); }
    var h = '<header class="kepala"><h1>Hasil ' + (t.sesi ? namaTryout(t) : t.mode === 'mini' ? 'tryout mini' : 'tryout SKD penuh') + '</h1><p>' + (t.ulangan ? 'Ulangan, tidak masuk grafik dan rata-rata. ' : '') + tglPanjang(t.tgl) + ', waktu terpakai ' + mmss(t.durasi) + '</p></header>';
    h += '<div class="blok"><div class="total-besar"><span class="angka">' + t.total + '</span><span class="pudar">dari ' + Skd.total(mx) + '</span></div>';
    h += '<p class="status ' + (st.lulus ? 'ok' : 'no') + '" id="status-hasil" style="margin-bottom:14px">' + (st.lulus ? '✓ Memenuhi semua ambang batas' : '✕ Belum memenuhi semua ambang batas') + (t.mode === 'mini' ? ' (disesuaikan dengan jumlah soal mini)' : '') + '</p>';
    h += '<div class="field"><label for="f-hasil">Ambang batas untuk formasi</label>' + pilihFormasi('f-hasil') + '</div><div class="skor-tes">';
    Skd.TES.forEach(function (s) {
      var x = syarat[s];
      h += '<div class="skor-baris"><span class="nm">' + s + '</span><span class="trek" role="img" aria-label="' + s + ' ' + t.skor[s] + ' dari ' + mx[s] + (x ? ', ambang batas ' + x.min : '') + '"><span class="isi-trek" style="width:' + (t.skor[s] / (mx[s] || 1) * 100) + '%"></span>' + (x ? '<span class="pg" style="left:' + (x.min / (mx[s] || 1) * 100) + '%"></span>' : '') + '</span><span class="angka">' + t.skor[s] + '</span></div>';
      h += '<p class="catatan" style="margin:-4px 0 4px 5.2em">' + (x ? ketBatas(x) : 'Tidak punya ambang batas sendiri di formasi ini.') + '</p>';
    });
    h += '</div>';
    if (syarat.total) h += '<p class="catatan" style="margin-top:6px"><b>Total kumulatif ' + t.total + '.</b> ' + ketBatas(syarat.total) + '</p>';
    if (t.mode === 'penuh') h += '<p class="catatan" style="margin-top:10px">Lolos ambang batas baru syarat minimal, yang lanjut SKB adalah peringkat teratas. Untuk formasi 1 kursi, targetkan total 450 ke atas. Kalau total sama, yang dilihat TKP, lalu TIU, lalu TWK. <a href="#/alat">Bandingkan nilai</a></p>';
    h += '</div>';
    h += htmlPerTingkat(t);
    var tps = Object.keys(t.topik).sort(function (a, b) { return t.topik[a].b / t.topik[a].n - t.topik[b].b / t.topik[b].n; });
    h += '<div class="blok"><div class="blok-kepala"><h2>Per topik</h2><span class="ket">Terlemah di atas</span></div><ul class="akurasi">';
    tps.forEach(function (k) { var a = t.topik[k].b / t.topik[k].n; h += '<li><span>' + esc(namaTopik(k)) + '</span><span class="trek" aria-hidden="true"><span class="isi-trek" style="width:' + (a * 100) + '%"></span></span><span class="angka">' + persen(a) + '</span></li>'; });
    h += '</ul></div>';
    h += '<div class="deret-btn" style="margin-bottom:16px">' + (t.items.length ? '<a class="btn" href="#/hasil/' + t.id + '/bahas/0">Lihat pembahasan</a>' : '') + '<button class="btn btn-dua" data-act="latihan" data-topik="terlemah">Latih topik terlemah</button></div>';
    render(h);
  }
  function htmlPerTingkat(t) {
    var r = Skd.perTingkat(t.items.map(function (it, i) { var q = tampil(it); return { subtes: q.subtes, tingkat: q.tingkat, nilai: nilaiJawab(q, t.jawab[i]) }; }));
    if (!Object.keys(r).length) return '';
    function sel(tes, k) { var x = (r[tes] || {})[k]; return !x ? '–' : tes === 'TKP' ? (x.b / x.n).toFixed(1) : x.b + '/' + x.n; }
    return '<div class="blok" id="per-tingkat"><div class="blok-kepala"><h2>Per tingkat</h2><span class="ket">Soal kosong bernilai 0</span></div>'
      + htmlTabel({ kepala: ['Tingkat', 'TWK benar', 'TIU benar', 'TKP rata-rata'], baris: Object.keys(Skd.TINGKAT).map(function (k) { return [Skd.TINGKAT[k], sel('TWK', k), sel('TIU', k), sel('TKP', k)]; }) })
      + '<p class="catatan" style="margin-top:10px">Rata-rata TKP dari nilai 1–5. Tingkat soal ditentukan app ini, bukan aturan resmi.</p></div>';
  }
  function vBahas(t, i) {
    if (!t.items.length) return alih('#/hasil/' + t.id);
    i = Math.max(0, Math.min(t.items.length - 1, i));
    var q = tampil(t.items[i]);
    var h = '<div class="soal-atas"><a class="btn btn-tenang btn-kecil" href="#/hasil/' + t.id + '">Ringkasan hasil</a>' + labelTes(q) + '<span class="mono pudar">' + (i + 1) + ' / ' + t.items.length + '</span></div>';
    h += '<h1 class="sr-only">Pembahasan soal ' + (i + 1) + '</h1>' + htmlFigur(q.fig) + '<p class="soal-teks">' + esc(q.q) + '</p>' + (q.tabel ? htmlTabel(q.tabel) : '') + htmlOpsi(q, t.jawab[i], true, 'bhs');
    var n = nilaiJawab(q, t.jawab[i]);
    var nada = nadaJawaban(q, n);
    h += '<div class="umpan ' + nada + '"><p class="vonis">' + (t.jawab[i] == null ? 'Tidak dijawab (nilai 0)' : q.subtes === 'TKP' ? 'Nilai ' + n + ' dari 5' : nada === 'ok' ? '✓ Benar' : '✕ Salah') + (q.tingkat ? ' <span class="lencana netral">' + Skd.TINGKAT[q.tingkat] + '</span>' : '') + '</p><p>' + esc(q.bahas) + '</p>' + htmlYakin(q.id) + '</div>' + htmlGradasi(q, t.jawab[i]);
    h += '<div class="bar-aksi"><a class="btn btn-dua" href="#/hasil/' + t.id + '/bahas/' + Math.max(0, i - 1) + '">Sebelumnya</a><a class="btn" href="#/hasil/' + t.id + '/bahas/' + Math.min(t.items.length - 1, i + 1) + '">Berikutnya</a></div>';
    h += '<div class="deret-btn" style="margin-top:12px"><button class="btn btn-tenang btn-kecil" data-act="lompat-salah" data-id="' + t.id + '" data-i="' + i + '">Lompat ke salah berikutnya</button></div>';
    render(h);
  }

  /* ---------- Progres ---------- */
  function vProgres() {
    var penuh = tryoutTren();
    var h = '<header class="kepala"><h1>Progres</h1><p>Lihat tren, cari topik terlemah, dan catat latihan fisik.</p></header>';
    h += '<section class="blok" aria-labelledby="h-tren"><div class="blok-kepala"><h2 id="h-tren">Skor tryout penuh</h2><span class="ket">Garis putus: total minimal ' + totalMinimal() + ' dan target 450</span></div>';
    if (penuh.length) {
      h += '<div class="grafik" id="grafik">' + grafikTryout(penuh) + '<div class="tip" id="tip" hidden></div></div>';
      h += '<details style="margin-top:12px"><summary class="catatan" style="cursor:pointer">Tampilkan sebagai tabel</summary><div class="tabel-wrap"><table><thead><tr><th scope="col">Tanggal</th><th scope="col">TWK</th><th scope="col">TIU</th><th scope="col">TKP</th><th scope="col">Total</th></tr></thead><tbody>';
      penuh.forEach(function (t) { h += '<tr><td>' + tglPendek(t.tgl) + '</td><td>' + t.skor.TWK + '</td><td>' + t.skor.TIU + '</td><td>' + t.skor.TKP + '</td><td><b>' + t.total + '</b></td></tr>'; });
      h += '</tbody></table></div></details>';
    } else h += '<div class="kosong-state"><p>Belum ada tryout penuh. Grafik muncul setelah tryout pertamamu.</p><a class="btn" href="#/soal/tryout">Ke halaman tryout</a></div>';
    h += '</section>';

    var tps = Object.keys(TOPIK).filter(function (t) { return S.stat[t] && S.stat[t].n > 0; }).sort(function (a, b) { return akurasi(a) - akurasi(b); });
    h += '<section class="blok" aria-labelledby="h-akr"><div class="blok-kepala"><h2 id="h-akr">Akurasi per topik</h2><span class="ket">Dari latihan dan tryout, tanpa ulangan sesi</span></div>';
    if (tps.length) {
      h += '<ul class="akurasi">';
      tps.forEach(function (t) { var a = akurasi(t); h += '<li><span>' + esc(TOPIK[t][0] + ': ' + namaTopik(t)) + ' <span class="pudar mono">(' + S.stat[t].n + ')</span></span><span class="trek" aria-hidden="true"><span class="isi-trek" style="width:' + a * 100 + '%"></span></span><span class="angka">' + persen(a) + '</span></li>'; });
      h += '</ul><p class="catatan" style="margin-top:10px">Untuk TKP, akurasi adalah rata-rata nilai dibagi 5. Angka dalam kurung adalah jumlah soal yang sudah dijawab.</p>';
    } else h += '<p class="catatan">Belum ada data. Kerjakan latihan dulu.</p>';
    h += '</section>';

    h += '<section class="blok" aria-labelledby="h-lari"><div class="blok-kepala"><h2 id="h-lari">Kesamaptaan</h2><span class="ket">Persiapan SKB BIN</span></div>';
    h += '<form id="form-lari"><div class="dua-kolom"><div class="field"><label for="l-tgl">Tanggal</label><input id="l-tgl" type="date" value="' + hariIni() + '" required></div><div class="field"><label for="l-jarak">Jarak lari 12 menit (meter)</label><input id="l-jarak" type="number" inputmode="numeric" min="0" max="6000" step="10" placeholder="contoh 2300"></div></div>';
    h += '<div class="dua-kolom"><div class="field"><label for="l-pull">Pull-up</label><input id="l-pull" type="number" inputmode="numeric" min="0" max="100"></div><div class="field"><label for="l-push">Push-up (1 menit)</label><input id="l-push" type="number" inputmode="numeric" min="0" max="200"></div></div>';
    h += '<div class="dua-kolom"><div class="field"><label for="l-sit">Sit-up (1 menit)</label><input id="l-sit" type="number" inputmode="numeric" min="0" max="200"></div><div class="field"><label for="l-menit">Atau lama lari biasa (menit)</label><input id="l-menit" type="number" inputmode="numeric" min="0" max="300"></div></div>';
    h += '<button class="btn btn-lebar" type="submit">Simpan catatan</button></form>';
    if (S.lari.length) {
      h += '<div class="tabel-wrap" style="margin-top:14px"><table><thead><tr><th scope="col">Tanggal</th><th scope="col">12 menit</th><th scope="col">Pull</th><th scope="col">Push</th><th scope="col">Sit</th><th scope="col">Lari</th></tr></thead><tbody>';
      S.lari.slice().reverse().slice(0, 12).forEach(function (l) { h += '<tr><td>' + tglPendek(l.tgl) + '</td><td>' + (l.jarak ? l.jarak + ' m' : '–') + '</td><td>' + (l.pull != null ? l.pull : '–') + '</td><td>' + (l.push != null ? l.push : '–') + '</td><td>' + (l.sit != null ? l.sit : '–') + '</td><td>' + (l.menit ? l.menit + ' mnt' : '–') + '</td></tr>'; });
      h += '</tbody></table></div>';
      var jr = S.lari.filter(function (l) { return l.jarak; });
      if (jr.length) {
        var t = jr[jr.length - 1].jarak;
        h += '<p class="catatan" style="margin-top:10px">Lari 12 menit terakhir: <b class="mono">' + t + ' m</b>, kategori ' + (t > 2800 ? 'sangat baik' : t >= 2400 ? 'baik' : t >= 2200 ? 'cukup' : 'perlu ditingkatkan') + ' menurut acuan umum uji Cooper pria 20–29 tahun (bukan standar resmi BIN).</p>';
      }
    }
    h += '</section>';

    h += '<section class="blok" aria-labelledby="h-set"><div class="blok-kepala"><h2 id="h-set">Pengaturan</h2></div>';
    h += '<div class="field"><label for="s-skd">Tanggal SKD kamu</label><input id="s-skd" type="date" value="' + S.set.skd + '" min="2027-02-02" max="2027-02-21" data-act="set-skd"><span class="catatan">Jadwal SKD 2–21 Februari 2027. Isi sesuai kartu ujian.</span></div>';
    h += '<div class="field"><label for="s-formasi">Jenis formasi</label>' + pilihFormasi('s-formasi') + '<span class="catatan">Menentukan ambang batas di hasil tryout.</span></div>';
    h += '<p class="label-sesi">Tema</p><div class="seg" role="group" aria-label="Tema">' + [['terang', 'Terang'], ['gelap', 'Gelap'], ['otomatis', 'Ikut sistem']].map(function (x) { return '<button data-act="set-tema" data-v="' + x[0] + '" aria-pressed="' + (S.set.tema === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>';
    h += '<p class="label-sesi">Ukuran teks</p><div class="seg" role="group" aria-label="Ukuran teks">' + [['kecil', 'Kecil'], ['', 'Normal'], ['besar', 'Besar'], ['sangat-besar', 'Terbesar']].map(function (x) { return '<button data-act="set-teks" data-v="' + x[0] + '" aria-pressed="' + ((S.set.teks || '') === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>';
    h += '<p class="label-sesi">Lama sesi fokus</p><div class="seg" role="group" aria-label="Lama sesi fokus">' + [10, 25, 50].map(function (x) { return '<button data-act="set-fokus" data-v="' + x + '" aria-pressed="' + (S.set.fokus === x) + '">' + x + ' menit</button>'; }).join('') + '</div>';
    h += '<label class="toggle"><input type="checkbox" id="s-bunyi"' + (S.set.bunyi === false ? '' : ' checked') + ' data-act="set-bunyi">Bunyikan alarm saat timer selesai</label>';
    h += '<hr class="putus"><h3 style="margin-bottom:6px">Data progres</h3><p class="catatan" style="margin-bottom:12px">Progres hanya tersimpan di ' + TEMPAT + '. Ekspor untuk cadangan atau pindah ke perangkat lain.</p>';
    h += '<div class="deret-btn"><button class="btn btn-dua" data-act="ekspor">Ekspor data</button><label class="btn btn-dua" for="impor">Impor data</label><input type="file" id="impor" accept="application/json" class="sr-only" data-act="impor"><button class="btn btn-tenang" data-act="hapus-semua">Hapus semua progres</button></div>';
    h += '<hr class="putus"><p style="margin-bottom:8px"><a href="#/alat">Berkas SSCASN, cek nilai SKD 2024, dan pembanding nilai</a></p><a href="#/tentang">Tentang app, sumber materi, dan cara kerja</a></section>';
    render(h);
    pasangGrafik(penuh);
  }
  function totalMinimal() { var m = Skd.FORMASI[S.set.formasi].min; return m.total || m.TWK + m.TIU + m.TKP; }
  function grafikTryout(data) {
    var W = Math.max(300, Math.min(680, main.clientWidth - 76)), Hh = 260, L = 40, R = 26, T = 18, B = 30;
    var n = data.length, maxY = 550;
    function x(i) { return n === 1 ? (L + (W - L - R) / 2) : L + i * (W - L - R) / (n - 1); }
    function y(v) { return T + (1 - v / maxY) * (Hh - T - B); }
    var lewati = n > 1 ? Math.ceil(50 / ((W - L - R) / (n - 1))) : 1; // jarak label tanggal supaya tidak bertumpuk
    var s = '<svg viewBox="0 0 ' + W + ' ' + Hh + '" role="img" aria-label="Grafik total skor ' + n + ' tryout penuh. Terakhir ' + data[n - 1].total + '.">';
    [0, 110, 220, 330, 440, 550].forEach(function (v) { s += '<line class="kisi" x1="' + L + '" x2="' + (W - R) + '" y1="' + y(v) + '" y2="' + y(v) + '"/><g class="sumbu"><text x="' + (L - 8) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + v + '</text></g>'; });
    [[totalMinimal(), 'Total minimal ' + totalMinimal()], [450, 'Target 450']].forEach(function (r) { s += '<line class="ref" x1="' + L + '" x2="' + (W - R) + '" y1="' + y(r[0]) + '" y2="' + y(r[0]) + '"/><text class="ref-label" x="' + (W - R) + '" y="' + (y(r[0]) - 6) + '" text-anchor="end">' + r[1] + '</text>'; });
    if (n > 1) s += '<polyline class="garis-data" points="' + data.map(function (d, i) { return x(i) + ',' + y(d.total); }).join(' ') + '"/>';
    data.forEach(function (d, i) {
      s += '<circle class="titik" cx="' + x(i) + '" cy="' + y(d.total) + '" r="5"/>';
      if ((n - 1 - i) % lewati === 0) s += '<g class="sumbu"><text x="' + x(i) + '" y="' + (Hh - 8) + '" text-anchor="middle">' + tglPendek(d.tgl) + '</text></g>';
      s += '<circle class="area-hit" data-i="' + i + '" cx="' + x(i) + '" cy="' + y(d.total) + '" r="18" tabindex="0" role="button" aria-label="' + tglPendek(d.tgl) + ': total ' + d.total + '"/>';
    });
    return s + '</svg>';
  }
  function pasangGrafik(data) {
    var g = document.getElementById('grafik'), tip = document.getElementById('tip');
    if (!g) return;
    function tunjuk(el) {
      var d = data[+el.getAttribute('data-i')], box = g.getBoundingClientRect(), r = el.getBoundingClientRect();
      tip.innerHTML = '<b>' + tglPendek(d.tgl) + ': ' + d.total + '</b><br>TWK ' + d.skor.TWK + ', TIU ' + d.skor.TIU + ', TKP ' + d.skor.TKP;
      tip.style.left = (r.left + r.width / 2 - box.left) + 'px'; tip.style.top = (r.top - box.top) + 'px'; tip.hidden = false;
    }
    g.querySelectorAll('.area-hit').forEach(function (el) {
      el.addEventListener('mouseenter', function () { tunjuk(el); });
      el.addEventListener('focus', function () { tunjuk(el); });
      el.addEventListener('click', function () { tunjuk(el); });
      el.addEventListener('mouseleave', function () { tip.hidden = true; });
      el.addEventListener('blur', function () { tip.hidden = true; });
    });
  }

  /* ---------- Log kesalahan ---------- */
  function vLog(arg) {
    var saring = arg[0] || 'semua';
    var cocok = { semua: function () { return true; }, salah: function (l) { return l.s; }, ragu: function (l) { return l.y === 'ragu'; }, tebak: function (l) { return l.y === 'tebak'; } };
    if (!cocok[saring]) saring = 'semua';
    function n(k) { return S.salah.filter(function (id) { return cocok[k](S.log[id] || {}); }).length; }
    var ids = S.salah.filter(function (id) { return cocok[saring](S.log[id] || {}); });
    var h = '<header class="kepala"><h1>Log kesalahan</h1><p>Terisi sendiri dari latihan dan tryout: soal yang salah, plus yang kamu tandai ragu atau tebak walau benar. Soal hilang dari sini setelah kamu jawab benar dengan yakin.</p></header>';
    h += '<div class="chips" role="group" aria-label="Saring log" style="margin-bottom:16px">' + [['semua', 'Semua'], ['salah', 'Salah'], ['ragu', 'Ragu'], ['tebak', 'Tebak']].map(function (x) {
      return '<button class="chip" data-act="saring-log" data-v="' + x[0] + '" aria-pressed="' + (saring === x[0]) + '">' + x[1] + ' <span class="persen">' + n(x[0]) + '</span></button>';
    }).join('') + '</div>';
    if (!ids.length) {
      h += '<div class="blok kosong-state"><p>' + (S.salah.length ? 'Tidak ada soal dengan tanda ini.' : 'Log masih kosong. Kerjakan sesi kilat 5 menit, dan soal yang salah akan terkumpul di sini.') + '</p>' + (S.salah.length ? '' : '<button class="btn" data-act="kilat" data-menit="5">Mulai sesi 5 menit</button>') + '</div>';
      return render(h);
    }
    h += '<div class="deret-btn" style="margin-bottom:16px"><button class="btn" data-act="latihan" data-topik="ulang">Ulangi ' + Math.min(S.salah.length, S.set.nLatihan || 10) + ' soal dari log</button></div><div class="blok log">';
    ids.forEach(function (id) {
      var q = soalDari(id), l = S.log[id] || {}, kunci = q.subtes === 'TKP' ? q.skor.indexOf(5) : q.kunci;
      var ringkas = q.q.replace(/\s+/g, ' ');
      if (q.topik === 'perbandingan-kuantitatif' && q.tabel) ringkas = (ringkas.replace(/(Perhatikan (dua|tiga) data|Hubungan .{1,12} yang tepat|Urutan nilai).*$/, '') + q.tabel.baris.map(function (b) { return b[0] + ' = ' + b[1]; }).join(', ')).trim();
      h += '<details><summary><span class="log-meta">' + q.subtes + ': ' + esc(namaTopik(q.topik)) + (l.s ? ' <span class="lencana salah">Salah</span>' : '') + (l.y ? ' <span class="lencana ragu">' + (l.y === 'ragu' ? 'Ragu' : 'Tebak') + '</span>' : '') + '</span><span class="log-teks">' + esc(ringkas.length > 110 ? ringkas.slice(0, 110) + '…' : ringkas) + '</span></summary>';
      h += '<div class="log-isi">' + htmlFigur(q.fig) + '<p class="soal-teks">' + esc(q.q) + '</p>' + (q.tabel ? htmlTabel(q.tabel) : '');
      h += '<div class="umpan ok"><p class="vonis">' + (q.subtes === 'TKP' ? 'Jawaban bernilai 5' : 'Jawaban') + '</p>' + (typeof q.opsi[kunci] === 'object' ? '<span class="fig-op">' + Gen.svg(q.opsi[kunci], 'Jawaban benar') + '</span>' : '<p><b>' + esc(q.opsi[kunci]) + '</b></p>') + '<p>' + esc(q.bahas) + '</p></div>';
      h += '<button class="btn btn-tenang btn-kecil" data-act="hapus-log" data-id="' + esc(id) + '">Sudah paham, hapus dari log</button></div></details>';
    });
    render(h + '</div>');
  }

  /* ---------- Berkas dan alat ---------- */
  function hitungCeklis() {
    var semua = 0, selesai = 0;
    D.ceklis.tahap.forEach(function (t) { t.butir.forEach(function (b) { semua++; if (S.ceklis[b.id]) selesai++; }); });
    return { semua: semua, selesai: selesai };
  }
  function kolomSkor(awalan, legenda) {
    return '<fieldset class="tiga-kolom"><legend>' + legenda + '</legend>' + Skd.TES.map(function (t) {
      var id = awalan + '-' + t;
      return '<div class="field"><label for="' + id + '">' + t + '</label><input id="' + id + '" type="number" inputmode="numeric" min="0" max="' + Skd.MAKS[t] + '" data-act="alat" value="' + esc(S.alat[id]) + '" placeholder="0–' + Skd.MAKS[t] + '"></div>';
    }).join('') + '</fieldset>';
  }
  function bacaSkor(awalan) {
    var o = {};
    Skd.TES.forEach(function (t) { var v = S.alat[awalan + '-' + t]; o[t] = v === '' || v == null ? NaN : +v; });
    return o;
  }
  function pilihan(id, label, opsi) {
    return '<div class="field"><label for="' + id + '">' + label + '</label><select id="' + id + '" data-act="alat">' + [['', 'Pilih']].concat(opsi).map(function (o) { return '<option value="' + o[0] + '"' + ((S.alat[id] || '') === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div>';
  }
  function vAlat() {
    var ck = hitungCeklis(), YA = [['ya', 'Ya'], ['tidak', 'Tidak']];
    var h = '<header class="kepala"><h1>Berkas dan alat</h1><p>Urusan di luar belajar yang bisa menggugurkan kalau terlewat.</p></header><div class="chips" style="margin-bottom:16px"><button class="chip" data-act="gulir" data-ke="h-2024">Cek nilai SKD 2024</button><button class="chip" data-act="gulir" data-ke="h-banding">Bandingkan nilai</button></div>';
    h += '<section class="blok" aria-labelledby="h-ceklis"><div class="blok-kepala"><h2 id="h-ceklis">Checklist SSCASN 2026</h2><span class="ket" id="ceklis-hitung">' + ck.selesai + ' dari ' + ck.semua + ' beres</span></div>';
    D.ceklis.tahap.forEach(function (t) {
      h += '<h3 class="subjudul">' + esc(t.judul) + '</h3><p class="catatan">' + esc(t.waktu) + '</p><ul class="tugas">';
      t.butir.forEach(function (b) {
        h += '<li class="' + (S.ceklis[b.id] ? 'selesai' : '') + '"><input type="checkbox" class="cek" id="ck-' + b.id + '" data-act="ceklis" data-id="' + b.id + '"' + (S.ceklis[b.id] ? ' checked' : '') + '><label class="judul-tugas" for="ck-' + b.id + '">' + esc(b.teks) + (b.ket ? '<small>' + esc(b.ket) + '</small>' : '') + '</label><span></span></li>';
      });
      h += '</ul>';
    });
    h += '<p class="catatan">' + esc(D.ceklis.catatan) + ' Diperbarui ' + esc(D.ceklis.versi) + '. <a href="https://sscasn.bkn.go.id" target="_blank" rel="noopener">Buka SSCASN</a></p></section>';

    h += '<section class="blok" aria-labelledby="h-2024"><div class="blok-kepala"><h2 id="h-2024">Bisa pakai nilai SKD 2024?</h2></div>';
    h += '<div class="dua-kolom">' + pilihan('n-nik', 'NIK sama dengan saat daftar 2024?', YA) + pilihan('n-jenjang', 'Jenjang pendidikan sama?', YA) + '</div>';
    h += '<div class="dua-kolom">' + pilihan('n-adm', 'Lulus administrasi 2026?', [['ya', 'Ya'], ['belum', 'Belum diumumkan'], ['tidak', 'Tidak']]) + '<div class="field"><label for="f-alat">Formasi 2026</label>' + pilihFormasi('f-alat') + '</div></div>';
    h += kolomSkor('n', 'Nilai SKD 2024') + '<div id="hasil-2024" aria-live="polite">' + htmlSkd2024() + '</div></section>';

    h += '<section class="blok" aria-labelledby="h-banding"><div class="blok-kepala"><h2 id="h-banding">Kalau total sama, siapa di atas?</h2></div><p class="catatan" style="margin-bottom:12px">Urutannya total, TKP, TIU, lalu TWK.</p>';
    h += kolomSkor('a', 'Nilaimu') + kolomSkor('b', 'Nilai pesaing') + '<div id="hasil-banding" aria-live="polite">' + htmlBanding() + '</div></section>';
    render(h);
  }
  function htmlSkd2024() {
    if (!S.alat['n-nik'] || !S.alat['n-jenjang'] || !S.alat['n-adm']) return '<p class="catatan">Isi semua kolom untuk melihat hasilnya.</p>';
    var skor = bacaSkor('n');
    var c = Skd.cekSkd2024({ nik: S.alat['n-nik'], jenjang: S.alat['n-jenjang'], administrasi: S.alat['n-adm'], formasi: S.set.formasi, skor: skor });
    if (c.putusan === 'isi') return '<p class="catatan">Isi ketiga nilai dengan angka yang benar (TWK maksimal 150, TIU 175, TKP 225).</p>';
    var judul = { bisa: '✓ Sepertinya bisa dipakai', menunggu: 'Tunggu hasil administrasi dulu', tidak: '✕ Tidak bisa dipakai' }[c.putusan];
    var h = '<div class="umpan ' + (c.putusan === 'tidak' ? 'no' : c.putusan === 'bisa' ? 'ok' : '') + '"><p class="vonis">' + judul + '</p><ul class="syarat">' + c.syarat.map(function (x) {
      var kurang = (x.rincian || []).filter(function (y) { return !y.lulus; }).map(function (y) { return (y.kunci === 'total' ? 'total' : y.kunci) + ' kurang ' + y.kurang; }).join(', ');
      return '<li>' + (x.ok === null ? '…' : x.ok ? '✓' : '✕') + ' ' + esc(x.teks) + (kurang ? ' (' + kurang + ')' : '') + '</li>';
    }).join('') + '</ul></div>';
    if (c.putusan === 'tidak') return h + '<p class="catatan" style="margin-top:10px">Kamu tetap bisa ikut SKD 2026.</p>';
    var penuh = tryoutTren().slice(-3);
    var rata = penuh.length ? Math.round(penuh.reduce(function (a, t) { return a + t.total; }, 0) / penuh.length) : null;
    h += '<p class="catatan" style="margin-top:10px">Pilihan ini saling meniadakan. Kalau memakai nilai 2024 (total ' + Skd.total(skor) + '), kamu tidak ikut SKD 2026. Kalau tetap ikut SKD 2026, yang dihitung nilai 2026 walaupun lebih rendah.</p>';
    h += '<p class="catatan" style="margin-top:8px">' + (rata == null ? 'Kerjakan satu tryout penuh dulu untuk membandingkan kemampuanmu sekarang dengan nilai lama.' : 'Rata-rata ' + penuh.length + ' tryout penuh terakhirmu ' + rata + ', ' + (rata === Skd.total(skor) ? 'sama dengan' : (rata > Skd.total(skor) ? 'lebih tinggi ' : 'lebih rendah ') + Math.abs(rata - Skd.total(skor)) + ' poin dari') + ' nilai 2024.') + '</p>';
    return h + '<p class="catatan" style="margin-top:8px">Pengecek ini memakai ringkasan media tentang KepmenPANRB 674/2026. Pastikan syarat lengkapnya di SSCASN sebelum memilih.</p>';
  }
  function htmlBanding() {
    var a = bacaSkor('a'), b = bacaSkor('b');
    if (!Skd.skorSah(a) || !Skd.skorSah(b)) return '<p class="catatan">Isi keenam nilai untuk membandingkan.</p>';
    var c = Skd.banding(a, b);
    var teks = c.hasil === 0 ? 'Semua nilai sama persis. Lihat aturan lanjutan di pengumuman instansi.'
      : (c.hasil > 0 ? 'Kamu di atas pesaing' : 'Pesaing di atas kamu') + (c.penentu === 'total' ? ', karena totalnya lebih tinggi.' : '. Total sama, penentunya ' + c.penentu + '.');
    return '<div class="umpan ' + (c.hasil > 0 ? 'ok' : c.hasil < 0 ? 'no' : '') + '"><p class="vonis">' + teks + '</p><p>Total ' + Skd.total(a) + ' lawan ' + Skd.total(b) + '. Ini baru soal peringkat, ambang batas tetap harus lolos.</p></div>';
  }

  function vTentang() {
    var nSesi = D.sesi.reduce(function (n, x) { return n + x.soal.length; }, 0);
    var h = '<header class="kepala"><h1>Tentang app ini</h1><p>Bukan situs resmi pemerintah. Pegang selalu pengumuman di sscasn.bkn.go.id.</p></header><div class="blok">';
    h += '<h2 style="margin-bottom:8px">Isi</h2><ul class="daftar" style="margin-bottom:10px">';
    h += '<li style="padding:10px 0">' + (Object.keys(D.bank).length - nSesi) + ' soal orisinal model 2026 dengan pembahasan, ditambah soal figural, deret, dan perbandingan yang dibuat otomatis.</li>';
    h += '<li style="padding:10px 0">' + D.sesi.length + ' sesi tryout tetap berisi ' + nSesi + ' soal lain, terpisah dari latihan.</li>';
    h += '<li style="padding:10px 0">' + D.materi.bab.length + ' bab materi dalam bentuk slide dan buku PDF.</li>';
    h += '<li style="padding:10px 0">' + D.kartu.kartu.length + ' kartu hafalan dengan jadwal ulang otomatis.</li></ul>';
    h += '<h2 style="margin:16px 0 8px">Cara belajar yang dipakai</h2><p>Latihan soal dan belajar berjarak dinilai paling efektif dalam kajian Dunlosky dkk. (2013). Karena itu tiap bab materi diakhiri uji diri, kartu muncul ulang dengan jeda makin panjang, dan rencana memecah belajar menjadi dua sesi pendek per hari.</p>';
    h += '<h2 style="margin:16px 0 8px">Sumber</h2><ul class="daftar">';
    D.materi.sumber.forEach(function (s) { h += '<li style="padding:10px 0">' + (s.url ? '<a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.judul) + '</a>' : esc(s.judul)) + '</li>'; });
    h += '</ul><p class="catatan" style="margin-top:12px">Materi versi ' + esc(D.materi.versi) + '. Soal ditulis baru dan tidak disalin dari buku atau situs lain.</p></div>';
    render(h);
  }

  /* ---------- Aksi ---------- */
  function jalankanTugas(k) {
    var inf = infoTugas(k);
    tugasTertunda = k;
    if (inf.aksi === 'latihan') { tugasTertunda = null; return mulaiLatihan(inf.topik, inf.n, k); }
    if (inf.aksi === 'kartu') { tugasTertunda = null; return mulaiKartu(inf.n, k); }
    if (inf.aksi === 'tryout') { tugasTertunda = null; if (S.aktif) return go('#/tryout/kerjakan'); return inf.sesi ? tanyaSesi(inf.sesi) : mulaiTryout(inf.mode, k); }
    if (inf.aksi === 'ulang') { tugasTertunda = null; if (!S.salah.length) { tandaiTugas(hariIni(), k, true); toast('Belum ada soal salah. Tugas ini ditandai selesai.'); return vHariIni(); } return mulaiLatihan('ulang', 15, k); }
    if (inf.href) { if (k.indexOf('sl:') !== 0) tugasTertunda = null; go(inf.href); }
  }

  // href="#isi" akan dibaca router sebagai halaman, jadi fokus dipindah manual
  document.querySelector('.skip').addEventListener('click', function (e) { e.preventDefault(); main.focus(); });
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]');
    if (!el) return;
    var a = el.getAttribute('data-act');
    if (a === 'cek-tugas') return; // ditangani change
    if (a === 'mulai-tugas') return jalankanTugas(el.getAttribute('data-kode'));
    if (a === 'fokus-mulai') return mulaiFokus(S.set.fokus, 'fokus');
    if (a === 'fokus-stop') return hentikanFokus();
    if (a === 'alarm-fokus') { tutupDialog(); return mulaiFokus(S.set.fokus, 'fokus'); }
    if (a === 'alarm-rehat') { tutupDialog(); return mulaiFokus(+el.getAttribute('data-n'), 'istirahat'); }
    if (a === 'kilat') return mulaiLatihan('kilat', KILAT[el.getAttribute('data-menit')], null);
    if (a === 'ganti-tema') { S.set.tema = temaGelap() ? 'terang' : 'gelap'; simpan(); terapkanTampilan(); if (/^#\/progres/.test(location.hash)) vProgres(); return; }
    if (a === 'perbesar') {
      var z = document.getElementById('dlg-zoom');
      document.getElementById('zoom-isi').innerHTML = el.parentNode.firstElementChild.outerHTML;
      z.showModal(); return;
    }
    if (a === 'yakin') {
      var yid = el.getAttribute('data-id'), l = S.log[yid] || {};
      aturLog(yid, !!l.s, el.getAttribute('data-v')); simpan();
      Array.prototype.forEach.call(el.parentNode.querySelectorAll('[data-act="yakin"]'), function (b) { b.setAttribute('aria-pressed', b === el); });
      if (el.getAttribute('data-v')) toast('Masuk log kesalahan.');
      return;
    }
    if (a === 'gulir') { var ke = document.getElementById(el.getAttribute('data-ke')); ke.setAttribute('tabindex', '-1'); ke.scrollIntoView({ block: 'start' }); ke.focus({ preventScroll: true }); return; }
    if (a === 'saring-log') return go('#/log/' + el.getAttribute('data-v'));
    if (a === 'hapus-log') { aturLog(el.getAttribute('data-id'), false, ''); simpan(); toast('Dihapus dari log.'); return vLog(location.hash.split('/').slice(2)); }
    if (a === 'latih-bab') { var ts = el.getAttribute('data-topik').split(','); return mulaiLatihan(ts.length > 1 ? ts[Math.floor(Math.random() * ts.length)] : ts[0], 5, null); }
    if (a === 'pilih-dek') { S.set.dek = el.getAttribute('data-dek'); simpan(); return vKartu([]); }
    if (a === 'mulai-kartu') return mulaiKartu(+el.getAttribute('data-n'), null);
    if (a === 'buka-kartu') { sesi.buka = true; vKartuMain(); var bk = main.querySelector('[data-act="nilai-kartu"]'); if (bk) bk.focus(); return; }
    if (a === 'nilai-kartu') return nilaiKartu(+el.getAttribute('data-q'));
    if (a === 'tab-soal') return go(el.getAttribute('data-tab') === 'tryout' ? '#/soal/tryout' : '#/soal');
    if (a === 'latihan') return mulaiLatihan(el.getAttribute('data-topik'), S.set.nLatihan || 10, null);
    if (a === 'lanjut-latihan') { sesi.i++; return rute(); }
    if (a === 'keluar-latihan') { sesi = null; return; }
    if (a === 'mulai-tryout') return mulaiTryout(el.getAttribute('data-mode'), tugasTryout(el.getAttribute('data-mode')));
    if (a === 'mulai-sesi') return tanyaSesi(el.getAttribute('data-sesi'));
    if (a === 'sesi-ya') { tutupDialog(); var sid = el.getAttribute('data-sesi'); return mulaiTryout('penuh', tugasTryout('penuh', sid), sid); }
    if (a === 'tryout-akhiri') return selesaiTryout(false);
    if (a === 'cat-simpan') return simpanSoal();
    if (a === 'cat-lewat') return lanjutSoal();
    if (a === 'cat-ragu') { S.aktif.ragu[S.aktif.kini] = !S.aktif.ragu[S.aktif.kini]; simpan(); return vTryout(['kerjakan']); }
    if (a === 'buka-grid') return bukaDlg('dlg-grid');
    if (a === 'cat-ke') return pindahSoal(+el.getAttribute('data-i'));
    if (a === 'tryout-selesai') return tanyaSelesai();
    if (a === 'tryout-kumpul') return selesaiTryout(false);
    if (a === 'tutup-dlg') { var d = el.closest('dialog'); if (d) d.close(); return; }
    if (a === 'lompat-salah') {
      var t = S.tryout.filter(function (x) { return x.id === el.getAttribute('data-id'); })[0], i0 = +el.getAttribute('data-i');
      for (var j = i0 + 1; j < t.items.length; j++) { var q = tampil(t.items[j]), nn = nilaiJawab(q, t.jawab[j]); if (q.subtes === 'TKP' ? nn < 4 : nn < 5) return go('#/hasil/' + t.id + '/bahas/' + j); }
      return toast('Tidak ada soal salah lagi setelah nomor ini.');
    }
    if (a === 'set-tema') { S.set.tema = el.getAttribute('data-v'); simpan(); terapkanTampilan(); return vProgres(); }
    if (a === 'set-teks') { S.set.teks = el.getAttribute('data-v'); simpan(); terapkanTampilan(); return vProgres(); }
    if (a === 'set-fokus') { S.set.fokus = +el.getAttribute('data-v'); simpan(); return vProgres(); }
    if (a === 'buka-buku') return ANDROID.bukaBuku();
    if (a === 'ekspor') {
      var namaEkspor = 'progres-skd-' + hariIni() + '.json';
      if (ANDROID) return ANDROID.ekspor(namaEkspor, JSON.stringify(S));
      var blob = new Blob([JSON.stringify(S)], { type: 'application/json' });
      var url = URL.createObjectURL(blob), link = document.createElement('a');
      link.href = url; link.download = namaEkspor; document.body.appendChild(link); link.click(); link.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      return toast('Data progres diekspor.');
    }
    if (a === 'hapus-semua') {
      if (confirm('Hapus semua progres di ' + TEMPAT + '? Ini tidak bisa dibatalkan. Ekspor dulu kalau ingin menyimpan cadangan.')) { localStorage.removeItem(KEY); S = muat(); terapkanTampilan(); toast('Semua progres dihapus.'); vProgres(); }
      return;
    }
  });
  document.addEventListener('change', function (e) {
    var el = e.target;
    var a = el.getAttribute('data-act');
    if (a === 'cek-tugas') {
      var kodeTugas = el.getAttribute('data-kode');
      tandaiTugas(hariIni(), kodeTugas, el.checked);
      vHariIni();
      if (!el.checked && sesiTugas(kodeTugas)) toast('Sesi ini sudah kamu kerjakan, jadi tetap tercentang.');
      var cek = document.getElementById(el.id); if (cek) cek.focus({ preventScroll: true });
      if (el.checked) toast('Tugas ditandai selesai.');
      return;
    }
    if (a === 'n-latihan') { S.set.nLatihan = +el.value; simpan(); return; }
    if (a === 'tanpa-batas') { S.set.tanpaBatas = el.checked; simpan(); vSoal(['tryout']); document.getElementById('tanpa-batas').focus(); return; }
    if (a === 'waktu-130') { S.set.waktu130 = el.checked; simpan(); vSoal(['tryout']); document.getElementById('waktu-130').focus(); return; }
    if (a === 'set-bunyi') { S.set.bunyi = el.checked; simpan(); return; }
    if (a === 'set-formasi') { S.set.formasi = el.value; simpan(); var fid = el.id, y = window.scrollY; rute(); window.scrollTo(0, y); document.getElementById(fid).focus({ preventScroll: true }); return; }
    if (a === 'ceklis') {
      if (el.checked) S.ceklis[el.getAttribute('data-id')] = 1; else delete S.ceklis[el.getAttribute('data-id')];
      simpan(); el.closest('li').classList.toggle('selesai', el.checked);
      var ck = hitungCeklis(); document.getElementById('ceklis-hitung').textContent = ck.selesai + ' dari ' + ck.semua + ' beres';
      return;
    }
    if (a === 'set-skd') { if (el.value && !el.validity.valid) toast('Tanggal SKD harus antara 2 dan 21 Februari 2027.'); else if (el.value) { S.set.skd = el.value; simpan(); toast('Tanggal SKD disimpan.'); } return; }
    if (a === 'impor') {
      var f = el.files[0]; if (!f) return;
      var rd = new FileReader();
      rd.onload = function () {
        try { var o = JSON.parse(rd.result); if (!o || typeof o !== 'object' || !o.hari) throw new Error(); localStorage.setItem(KEY, JSON.stringify(o)); S = muat(); rapikan(); simpan(); terapkanTampilan(); toast('Data progres berhasil diimpor.'); vProgres(); }
        catch (x) { toast('Impor gagal. File itu bukan ekspor dari app ini.'); }
      };
      rd.readAsText(f); return;
    }
    if (el.name === 'lat' && sesi && sesi.jenis === 'latihan' && sesi.jawab[sesi.i] == null) return jawabLatihan(+el.value);
    if (el.name === 'cat' && S.aktif) pilihDraf(+el.value);
  });
  document.addEventListener('input', function (e) {
    if (e.target.getAttribute('data-act') !== 'alat') return;
    S.alat[e.target.id] = e.target.value; simpan();
    document.getElementById('hasil-2024').innerHTML = htmlSkd2024();
    document.getElementById('hasil-banding').innerHTML = htmlBanding();
  });
  document.addEventListener('submit', function (e) {
    if (e.target.id !== 'form-lari') return;
    e.preventDefault();
    function num(id) { var v = document.getElementById(id).value; return v === '' ? null : +v; }
    var c = { tgl: document.getElementById('l-tgl').value || hariIni(), jarak: num('l-jarak'), pull: num('l-pull'), push: num('l-push'), sit: num('l-sit'), menit: num('l-menit') };
    if (c.jarak == null && c.pull == null && c.push == null && c.sit == null && c.menit == null) return toast('Isi minimal satu angka dulu.');
    S.lari.push(c); S.lari.sort(function (a, b) { return a.tgl < b.tgl ? -1 : 1; });
    var k = rencanaHari(c.tgl).s1.concat(rencanaHari(c.tgl).s2).indexOf('lr') >= 0;
    if (k) tandaiTugas(c.tgl, 'lr', true);
    simpan(); toast('Catatan kesamaptaan disimpan.'); vProgres();
  });
  document.addEventListener('keydown', function (e) {
    if (e.target.matches('input, select, textarea') && e.target.type !== 'radio') return;
    // Di latihan, memilih berarti langsung menjawab. Panah hanya memindah fokus; Spasi yang memilih.
    var geser = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (e.target.name === 'lat' && geser) {
      e.preventDefault();
      var op = Array.prototype.slice.call(main.querySelectorAll('input[name="lat"]'));
      op[(op.indexOf(e.target) + geser + op.length) % op.length].focus();
      return;
    }
    var h = location.hash;
    if (h.indexOf('#/tryout/kerjakan') === 0 && S.aktif && !document.querySelector('dialog[open]')) {
      var idx = HURUF.indexOf(e.key.toUpperCase());
      if (idx >= 0 && idx < 5 && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); pilihDraf(idx); vTryout(['kerjakan']); return; }
      if (e.key === 'Enter' && !e.target.closest('button, a')) { e.preventDefault(); return simpanSoal(); }
      if (e.key === 'ArrowRight') { e.preventDefault(); return pindahSoal(S.aktif.kini + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); return pindahSoal(S.aktif.kini - 1); }
      if (e.key.toLowerCase() === 'r') { var b = document.querySelector('[data-act="cat-ragu"]'); if (b) b.click(); }
      return;
    }
    var m = h.match(/^#\/materi\/([^/]+)\/(\d+)/);
    if (m && e.target.type !== 'radio') {
      if (e.key === 'ArrowRight') go('#/materi/' + m[1] + '/' + (+m[2] + 1));
      if (e.key === 'ArrowLeft' && +m[2] > 0) go('#/materi/' + m[1] + '/' + (+m[2] - 1));
    }
  });
  function tutupDialog() { Array.prototype.forEach.call(document.querySelectorAll('dialog[open]'), function (d) { d.close(); }); }
  function bukaDlg(id) {
    var d = document.getElementById(id);
    if (!d) return;
    if (id === 'dlg-grid') document.getElementById('grid-isi').innerHTML = ketGrid() + gridNomor();
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
    var kini = d.querySelector('.kini'); if (kini) kini.focus(); else { var b = d.querySelector('button'); if (b) b.focus(); }
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { cekTryoutKedaluwarsa(); cekGantiHari(); } });
})();
