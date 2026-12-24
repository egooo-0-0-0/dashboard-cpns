/* Pembuat soal otomatis: figural (serial, analogi, matriks), deret angka, dan perbandingan kuantitatif.
   Setiap fungsi mengembalikan objek soal dengan format yang sama seperti bank soal.
   Opsi figural berupa objek "gambar" yang digambar oleh Gen.svg(). */
(function () {
  'use strict';

  function rng(seed) {
    var s = seed >>> 0 || 1;
    return function () {
      s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0;
      return (s >>> 0) / 4294967296;
    };
  }
  function pick(r, arr) { return arr[Math.floor(r() * arr.length)]; }
  function int(r, a, b) { return a + Math.floor(r() * (b - a + 1)); }
  function shuffle(r, arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  /* Kunci visual: dua gambar yang terlihat sama harus punya kunci yang sama. */
  function key(o) {
    var f = JSON.parse(JSON.stringify(o));
    if (f.jenis === 'bentuk') {
      if (f.bentuk === 'lingkaran') f.rot = 0;
      if (f.bentuk === 'persegi' || f.bentuk === 'belahketupat') f.rot = (f.rot || 0) % 90;
      if (f.isi === 'penuh') f.titik = 0;
    }
    return [f.jenis, f.bentuk || '', f.rot || 0, f.isi || '', f.titik || 0].join('|');
  }

  var SHAPES = ['lingkaran', 'persegi', 'segitiga', 'belahketupat', 'segilima'];
  var FILLS = ['kosong', 'arsir', 'penuh'];
  var uid = 0;

  /* ---------- Gambar ---------- */
  function poly(shape) {
    switch (shape) {
      case 'persegi': return 'M26 26H74V74H26Z';
      case 'segitiga': return 'M50 20L80 76H20Z';
      case 'belahketupat': return 'M50 18L80 50L50 82L20 50Z';
      case 'segilima': return 'M50 20L79 41L68 76H32L21 41Z';
      default: return null;
    }
  }
  function svg(f, label) {
    uid += 1;
    var id = 'h' + uid;
    var out = '<svg viewBox="0 0 100 100" class="fig" role="img" aria-label="' + (label || 'Gambar') + '">';
    out += '<defs><pattern id="' + id + '" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="7" stroke="currentColor" stroke-width="2.4"/></pattern></defs>';
    var fill = f.isi === 'penuh' ? 'currentColor' : f.isi === 'arsir' ? 'url(#' + id + ')' : 'none';
    if (f.jenis === 'panah') {
      out += '<g transform="rotate(' + (f.rot || 0) + ' 50 42)">';
      out += '<line x1="50" y1="74" x2="50" y2="40" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>';
      out += '<path d="M50 10L68 40H32Z" fill="' + fill + '" stroke="currentColor" stroke-width="4" stroke-linejoin="round"/>';
      out += '</g>';
      var n = f.titik || 0;
      for (var i = 0; i < n; i++) {
        var x = 50 - (n - 1) * 7 + i * 14;
        out += '<circle cx="' + x + '" cy="88" r="4.5" fill="currentColor"/>';
      }
    } else {
      var p = poly(f.bentuk);
      var tr = f.rot ? ' transform="rotate(' + f.rot + ' 50 50)"' : '';
      if (p) out += '<path d="' + p + '" fill="' + fill + '" stroke="currentColor" stroke-width="4.5" stroke-linejoin="round"' + tr + '/>';
      else out += '<circle cx="50" cy="50" r="28" fill="' + fill + '" stroke="currentColor" stroke-width="4.5"/>';
      var m = f.titik || 0;
      var pos = f.bentuk === 'segitiga'
        ? [[50, 58], [42, 60, 58, 60], [50, 50, 42, 64, 58, 64], [44, 52, 56, 52, 40, 66, 60, 66]]
        : [[50, 50], [40, 50, 60, 50], [50, 40, 40, 58, 60, 58], [40, 40, 60, 40, 40, 60, 60, 60]];
      if (m > 0 && f.isi !== 'penuh') {
        var c = pos[m - 1];
        out += '<g' + tr + '>'; // titik ikut berputar supaya tetap di dalam bentuk
        for (var k = 0; k < c.length; k += 2) out += '<circle cx="' + c[k] + '" cy="' + c[k + 1] + '" r="4.5" fill="currentColor"/>';
        out += '</g>';
      }
    }
    return out + '</svg>';
  }

  function variants(r, benar, ubah, n) {
    var seen = {}; seen[key(benar)] = true;
    var list = [];
    var guard = 0;
    while (list.length < n && guard < 200) {
      guard++;
      var v = ubah(r, JSON.parse(JSON.stringify(benar)));
      var k = key(v);
      if (!seen[k]) { seen[k] = true; list.push(v); }
    }
    return list;
  }
  function pack(r, benar, salah) {
    var opsi = shuffle(r, [benar].concat(salah));
    return { opsi: opsi, kunci: opsi.indexOf(benar) };
  }

  /* ---------- Serial ---------- */
  function serial(seed) {
    var r = rng(seed);
    var step = pick(r, [45, 90, 135]);
    var dir = pick(r, [1, -1]);
    var start = pick(r, [0, 45, 90, 135, 180, 225, 270, 315]);
    var modeTitik = pick(r, ['naik', 'tetap', 'turun']);
    var t0 = modeTitik === 'turun' ? 4 : modeTitik === 'naik' ? 0 : int(r, 1, 3);
    var isiPola = pick(r, [['kosong', 'penuh'], ['penuh', 'kosong'], ['kosong', 'arsir', 'penuh']]);
    function frame(i) {
      var t = modeTitik === 'naik' ? t0 + i : modeTitik === 'turun' ? t0 - i : t0;
      return { jenis: 'panah', rot: ((start + dir * step * i) % 360 + 360) % 360, titik: t, isi: isiPola[i % isiPola.length] };
    }
    var soal = [frame(0), frame(1), frame(2), frame(3)];
    var benar = frame(4);
    var salah = variants(r, benar, function (r, v) {
      var a = int(r, 0, 2);
      if (a === 0) v.rot = (v.rot + pick(r, [45, 90, 180, 270, 315])) % 360;
      else if (a === 1) v.titik = Math.max(0, Math.min(4, v.titik + pick(r, [-1, 1])));
      else v.isi = pick(r, FILLS.filter(function (x) { return x !== v.isi; }));
      return v;
    }, 4);
    var p = pack(r, benar, salah);
    var arah = dir > 0 ? 'searah jarum jam' : 'berlawanan arah jarum jam';
    var tt = modeTitik === 'naik' ? 'titik bertambah satu' : modeTitik === 'turun' ? 'titik berkurang satu' : 'jumlah titik tetap';
    return {
      id: 'gen-serial-' + seed, subtes: 'TIU', topik: 'figural-serial',
      q: 'Gambar mana yang melanjutkan pola berikut?', fig: { pola: 'serial', gambar: soal },
      opsi: p.opsi, kunci: p.kunci,
      bahas: 'Panah berputar ' + step + '° ' + arah + ' tiap langkah, ' + tt + ', dan isian kepala panah berganti ' + isiPola.join(' → ') + '. Periksa ketiga atribut itu satu per satu.'
    };
  }

  /* ---------- Analogi ---------- */
  function analogi(seed) {
    var r = rng(seed);
    var aturan = pick(r, [
      { nama: 'berputar 90° dan isian berubah dari kosong menjadi penuh', f: function (x) { x.rot = (x.rot + 90) % 360; x.isi = x.isi === 'kosong' ? 'penuh' : x.isi === 'penuh' ? 'kosong' : 'arsir'; return x; } },
      { nama: 'titik bertambah satu dan bentuk berputar 180°', f: function (x) { x.titik = Math.min(4, x.titik + 1); x.rot = (x.rot + 180) % 360; return x; } },
      { nama: 'isian menjadi arsir dan titik berkurang satu', f: function (x) { x.isi = 'arsir'; x.titik = Math.max(0, x.titik - 1); return x; } }
    ]);
    var bentukA = pick(r, ['segitiga', 'segilima']);
    var bentukC = pick(r, ['segitiga', 'segilima'].filter(function (b) { return b !== bentukA; }).concat(['segitiga']));
    function base(b) { return { jenis: 'bentuk', bentuk: b, rot: pick(r, [0, 90]), isi: 'kosong', titik: int(r, 1, 3) }; }
    var A = base(bentukA);
    var C = base(bentukC);
    if (aturan.nama.indexOf('arsir') >= 0) { A.isi = 'kosong'; C.isi = 'kosong'; }
    var B = aturan.f(JSON.parse(JSON.stringify(A)));
    var benar = aturan.f(JSON.parse(JSON.stringify(C)));
    if (benar.isi === 'penuh') benar.titik = C.titik; // titik tidak terlihat bila penuh
    var salah = variants(r, benar, function (r, v) {
      var a = int(r, 0, 3);
      if (a === 0) v.rot = (v.rot + pick(r, [90, 180, 270])) % 360;
      else if (a === 1) v.isi = pick(r, FILLS.filter(function (x) { return x !== v.isi; }));
      else if (a === 2 && v.isi !== 'penuh') v.titik = Math.max(1, Math.min(4, v.titik + pick(r, [-1, 1])));
      else v.bentuk = pick(r, SHAPES.filter(function (x) { return x !== v.bentuk && x !== 'lingkaran'; }));
      return v;
    }, 4);
    var p = pack(r, benar, salah);
    return {
      id: 'gen-analogi-' + seed, subtes: 'TIU', topik: 'figural-analogi',
      q: 'Gambar pertama berubah menjadi gambar kedua. Terapkan perubahan yang sama pada gambar ketiga.', fig: { pola: 'analogi', gambar: [A, B, C] },
      opsi: p.opsi, kunci: p.kunci,
      bahas: 'Perubahan dari gambar pertama ke kedua: ' + aturan.nama + '. Bentuk tidak berubah, jadi jawabannya tetap ' + C.bentuk + ' dengan perubahan yang sama.'
    };
  }

  /* ---------- Matriks 3×3 ---------- */
  function matriks(seed) {
    var r = rng(seed);
    var bentuk = shuffle(r, ['lingkaran', 'persegi', 'segitiga', 'belahketupat']).slice(0, 3);
    var kolomPakai = pick(r, ['isi', 'titik']);
    var isiKolom = shuffle(r, FILLS);
    var titikKolom = shuffle(r, [1, 2, 3]);
    var geser = pick(r, [1, 2]);
    var sel = [];
    for (var b = 0; b < 3; b++) {
      for (var k = 0; k < 3; k++) {
        var f = { jenis: 'bentuk', bentuk: bentuk[(b * geser + k) % 3], rot: 0 };
        if (kolomPakai === 'isi') { f.isi = isiKolom[k]; f.titik = 0; }
        else { f.isi = 'kosong'; f.titik = titikKolom[k]; }
        sel.push(f);
      }
    }
    var benar = sel[8];
    var soal = sel.slice(0, 8);
    var salah = variants(r, benar, function (r, v) {
      if (r() < 0.5) v.bentuk = pick(r, bentuk.concat(['segilima']).filter(function (x) { return x !== v.bentuk; }));
      else if (kolomPakai === 'isi') v.isi = pick(r, FILLS.filter(function (x) { return x !== v.isi; }));
      else v.titik = pick(r, [1, 2, 3, 4].filter(function (x) { return x !== v.titik; }));
      return v;
    }, 4);
    var p = pack(r, benar, salah);
    return {
      id: 'gen-matriks-' + seed, subtes: 'TIU', topik: 'figural-matriks',
      q: 'Gambar mana yang tepat mengisi kotak kosong?', fig: { pola: 'matriks', gambar: soal },
      opsi: p.opsi, kunci: p.kunci,
      bahas: 'Setiap baris memuat tiga bentuk berbeda (' + bentuk.join(', ') + '). Setiap kolom punya ' + (kolomPakai === 'isi' ? 'isian yang sama' : 'jumlah titik yang sama') + '. Kotak kosong adalah pertemuan aturan baris ketiga dan kolom ketiga.'
    };
  }

  /* ---------- Deret angka ---------- */
  function fmt(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function deret(seed) {
    var r = rng(seed);
    var jenis = int(r, 0, 5), s = [], next, ket;
    if (jenis === 0) {
      var a = int(r, 2, 20), d = int(r, 3, 12);
      for (var i = 0; i < 6; i++) s.push(a + d * i);
      next = a + d * 6; ket = 'Selisihnya tetap +' + d + '.';
    } else if (jenis === 1) {
      var b = int(r, 1, 10), d0 = int(r, 1, 4), dd = int(r, 1, 3), cur = b, dif = d0;
      for (var j = 0; j < 6; j++) { s.push(cur); cur += dif; dif += dd; }
      next = cur; ket = 'Selisihnya naik ' + dd + ' setiap langkah, mulai dari +' + d0 + '.';
    } else if (jenis === 2) {
      var g = int(r, 1, 4), k = int(r, 2, 3);
      for (var m = 0; m < 6; m++) s.push(g * Math.pow(k, m));
      next = g * Math.pow(k, 6); ket = 'Setiap suku dikali ' + k + '.';
    } else if (jenis === 3) {
      var p1 = int(r, 2, 9), q1 = int(r, 2, 5), p2 = int(r, 10, 30), q2 = int(r, 2, 6);
      for (var t = 0; t < 7; t++) s.push(t % 2 === 0 ? p1 + q1 * (t / 2) : p2 + q2 * ((t - 1) / 2));
      next = p2 + q2 * 3; s = s.slice(0, 7);
      ket = 'Dua deret selang-seling: suku ganjil +' + q1 + ', suku genap +' + q2 + '.';
    } else if (jenis === 4) {
      var x = int(r, 1, 4), kk = 2, c = int(r, 1, 3);
      for (var u = 0; u < 6; u++) { s.push(x); x = x * kk + c; }
      next = x; ket = 'Setiap suku dikali 2 lalu ditambah ' + c + '.';
    } else {
      var f1 = int(r, 1, 4), f2 = int(r, 2, 6);
      s = [f1, f2];
      while (s.length < 7) s.push(s[s.length - 1] + s[s.length - 2]);
      next = s[6] + s[5]; ket = 'Setiap suku adalah jumlah dua suku sebelumnya.';
    }
    var seen = {}; seen[next] = true;
    var salah = [];
    var cand = shuffle(r, [next + 1, next - 1, next + 2, next - 2, next + 5, next - 5, next + 10, next * 2 - s[s.length - 1]]);
    for (var z = 0; z < cand.length && salah.length < 4; z++) {
      if (cand[z] > 0 && !seen[cand[z]]) { seen[cand[z]] = true; salah.push(cand[z]); }
    }
    var opsi = shuffle(r, [next].concat(salah));
    return {
      id: 'gen-deret-' + seed, subtes: 'TIU', topik: 'deret',
      q: s.map(fmt).join(', ') + ', …', opsi: opsi.map(fmt), kunci: opsi.indexOf(next),
      bahas: ket + ' Jadi suku berikutnya ' + fmt(next) + '.'
    };
  }

  /* ---------- Perbandingan kuantitatif dari tabel 2-3 data ---------- */
  // Tiap pembuat menerima nilai tujuan v dan mengembalikan teks yang hasilnya tepat v, atau null kalau tidak pas.
  var WUJUD = [
    function (r, v) { var p = pick(r, [15, 20, 25, 30, 40, 45, 60, 75, 80].filter(function (x) { return v * 100 % x === 0; }).concat([50])); return p + '% dari ' + fmt(v * 100 / p); },
    function (r, v) { var f = [[3, 4], [2, 3], [3, 5], [2, 5], [5, 8], [3, 8], [5, 6]].filter(function (x) { return v * x[1] % x[0] === 0; }); if (!f.length) return null; var x = pick(r, f); return x[0] + '/' + x[1] + ' dari ' + fmt(v * x[1] / x[0]); },
    function (r, v) { var a = int(r, 3, 12), b = int(r, 1, 9); return 'Rata-rata dari ' + (v - a) + ', ' + (v + b) + ', dan ' + (v + a - b); },
    function (r, v) { var a = int(r, 2, 5), b = int(r, 3, 20); return 'Nilai x jika ' + a + 'x + ' + b + ' = ' + fmt(a * v + b); },
    function (r, v) { var f = []; for (var a = 4; a * a <= v; a++) if (v % a === 0) f.push(a); if (!f.length) return null; var x = pick(r, f); return x * x === v ? x + '²' : 'Luas persegi panjang ' + (v / x) + ' × ' + x; },
    function (r, v) { var f = [2, 3, 4, 5].filter(function (t) { return v % t === 0 && v / t >= 12; }); if (!f.length) return null; var t = pick(r, f); return 'Jarak (km) yang ditempuh ' + t + ' jam dengan kecepatan ' + (v / t) + ' km/jam'; }
  ];
  function banding(seed) {
    var r = rng(seed), H = ['P', 'Q', 'R'], RAGU = 'Hubungan P dan Q tidak dapat ditentukan';
    var tiga = r() < 0.6, n = tiga ? 3 : 2, nilai = [], teks = [], bahas, benar, opsi;
    if (!tiga && r() < 0.2) {
      var x = int(r, 4, 15), m = int(r, 1, x);
      nilai = [[x, -x], m]; teks = ['Nilai x jika x² = ' + x * x, String(m)]; benar = RAGU;
      bahas = 'x bisa ' + x + ' atau −' + x + '. Kalau x = ' + x + ', P ' + (x > m ? 'lebih besar dari' : 'sama dengan') + ' Q. Kalau x = −' + x + ', P lebih kecil dari Q. Karena ada dua kemungkinan, hubungannya tidak dapat ditentukan.';
    } else {
      var v0 = int(r, 6, 30) * 6;
      nilai.push(v0);
      while (nilai.length < n) {
        var v = !tiga && r() < 0.3 ? v0 : v0 + pick(r, [-1, 1]) * int(r, 1, Math.max(3, Math.floor(v0 / 6)));
        if (!tiga || nilai.indexOf(v) < 0) nilai.push(v);
      }
      var wujud = shuffle(r, WUJUD);
      nilai = shuffle(r, nilai);
      nilai.forEach(function (v) { var t = null; while (!t) t = wujud.shift()(r, v); teks.push(t); });
      var urut = H.slice(0, n).sort(function (a, b) { return nilai[H.indexOf(b)] - nilai[H.indexOf(a)]; });
      benar = tiga ? urut.join(' > ') : nilai[0] === nilai[1] ? 'P = Q' : nilai[0] > nilai[1] ? 'P > Q' : 'P < Q';
      bahas = 'Hitung satu per satu: ' + nilai.map(function (v, i) { return H[i] + ' = ' + fmt(v); }).join(', ') + '. Jadi ' + benar + '.';
    }
    if (tiga) {
      opsi = ['P > Q > R', 'P > R > Q', 'Q > P > R', 'Q > R > P', 'R > P > Q', 'R > Q > P'].filter(function (o) { return o !== benar; });
      opsi = shuffle(r, shuffle(r, opsi).slice(0, 4).concat([benar]));
    } else opsi = shuffle(r, ['P > Q', 'P < Q', 'P = Q', 'P = 2Q', RAGU]);
    return {
      id: 'gen-banding-' + seed, subtes: 'TIU', topik: 'perbandingan-kuantitatif',
      q: 'Perhatikan ' + (tiga ? 'tiga' : 'dua') + ' data pada tabel.\n\n' + (tiga ? 'Urutan nilai dari yang terbesar adalah…' : 'Hubungan P dan Q yang tepat adalah…'),
      tabel: { kepala: ['Data', 'Nilai'], baris: teks.map(function (t, i) { return [H[i], t]; }) },
      opsi: opsi, kunci: opsi.indexOf(benar), bahas: bahas, nilai: nilai
    };
  }

  var PEMBUAT = { 'serial': serial, 'analogi': analogi, 'matriks': matriks, 'deret': deret, 'banding': banding };
  window.Gen = {
    // Soal otomatis selalu sama untuk seed yang sama, jadi cukup id-nya yang disimpan di log kesalahan.
    dariId: function (id) {
      var m = /^gen-([a-z]+)-(\d+)$/.exec(id);
      return m && Object.prototype.hasOwnProperty.call(PEMBUAT, m[1]) ? PEMBUAT[m[1]](+m[2]) : null;
    },
    svg: svg,
    buat: function (topik, seed) {
      if (topik === 'figural-serial') return serial(seed);
      if (topik === 'figural-analogi') return analogi(seed);
      if (topik === 'figural-matriks') return matriks(seed);
      if (topik === 'deret') return deret(seed);
      if (topik === 'perbandingan-kuantitatif') return banding(seed);
      return null;
    }
  };
})();
