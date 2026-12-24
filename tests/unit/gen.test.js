const test = require('node:test');
const assert = require('node:assert/strict');
global.window = {};
require('../../assets/gen.js');
const { Gen } = global.window;
const TOPIK = ['figural-serial', 'figural-analogi', 'figural-matriks', 'deret', 'perbandingan-kuantitatif'];

test('soal otomatis: 5 opsi unik, kunci sah, bisa dibuat ulang dari id', () => {
  for (const t of TOPIK) for (let i = 1; i <= 3000; i++) {
    const g = Gen.buat(t, i * 700001);
    const o = g.opsi.map((x) => JSON.stringify(x));
    assert.equal(new Set(o).size, 5, g.id);
    assert.ok(g.kunci >= 0 && g.kunci < 5, g.id);
    assert.equal(g.topik, t);
    if (i < 200) assert.deepEqual(Gen.dariId(g.id), g);
  }
  assert.equal(Gen.dariId('twk-01'), null);
  assert.equal(Gen.dariId('gen-ngawur-1'), null);
});

test('perbandingan: tabel 2 atau 3 data, kunci cocok dengan nilai', () => {
  const jumlah = { 2: 0, 3: 0 };
  let takTentu = 0;
  for (let i = 1; i <= 5000; i++) {
    const g = Gen.buat('perbandingan-kuantitatif', i * 400009), n = g.tabel.baris.length;
    jumlah[n]++;
    assert.ok(g.tabel.baris.every((b) => b.length === g.tabel.kepala.length));
    const benar = g.opsi[g.kunci], v = g.nilai;
    if (benar.includes('tidak dapat')) { takTentu++; assert.ok(v.some((x) => Array.isArray(x)), g.id); continue; }
    if (n === 2) assert.equal(benar, v[0] === v[1] ? 'P = Q' : v[0] > v[1] ? 'P > Q' : 'P < Q', g.id);
    else {
      const urut = ['P', 'Q', 'R'].map((h, j) => [h, v[j]]).sort((a, b) => b[1] - a[1]);
      assert.equal(new Set(v).size, 3, g.id);
      assert.equal(benar, urut.map((x) => x[0]).join(' > '), g.id);
    }
    for (const x of v.flat()) assert.ok(Number.isInteger(x) && x >= -20, g.id + ' ' + x);
  }
  assert.ok(jumlah[2] > 1000 && jumlah[3] > 2000 && takTentu > 100, JSON.stringify([jumlah, takTentu]));
});

// Hitung ulang dari teks yang dibaca peserta, terpisah dari kode pembuat soal.
function hitung(t) {
  const a = (t.match(/\d[\d.]*/g) || []).map((x) => +x.replace(/\./g, ''));
  if (/^\d+% dari/.test(t)) return a[0] * a[1] / 100;
  if (/^\d\/\d dari/.test(t)) return a[2] * a[0] / a[1];
  if (/^Rata-rata/.test(t)) return (a[0] + a[1] + a[2]) / 3;
  if (/^Nilai x jika \d+x/.test(t)) return (a[2] - a[1]) / a[0];
  if (/^Luas/.test(t) || /^Jarak/.test(t)) return a[0] * a[1];
  if (/²$/.test(t)) return a[0] ** 2;
  throw new Error('bentuk tidak dikenal: ' + t);
}
test('perbandingan: teks tabel menghasilkan nilai yang dipakai kunci', () => {
  for (let i = 1; i <= 5000; i++) {
    const g = Gen.buat('perbandingan-kuantitatif', i * 300007);
    if (Array.isArray(g.nilai[0])) { const x = +/x² = (\d+)/.exec(g.tabel.baris[0][1])[1]; assert.equal(g.nilai[0][0] ** 2, x); assert.equal(+g.tabel.baris[1][1], g.nilai[1]); continue; }
    g.tabel.baris.forEach((b, j) => assert.equal(hitung(b[1]), g.nilai[j], g.id + ' ' + b[1]));
  }
});
