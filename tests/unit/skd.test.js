const test = require('node:test');
const assert = require('node:assert/strict');
const Skd = require('../../assets/skd.js');

const s = (TWK, TIU, TKP) => ({ TWK, TIU, TKP });
const lulus = (skor, formasi, maks) => Skd.status(skor, formasi, maks).lulus;

test('komposisi: 30/35/45 soal, 110 total, 100 atau 130 menit', () => {
  const n = (o) => Object.values(o).reduce((a, b) => a + b, 0);
  const P = Skd.KOMPOSISI.penuh;
  assert.deepEqual([n(P.TWK), n(P.TIU), n(P.TKP), P.menit, P.menitKhusus], [30, 35, 45, 100, 130]);
  assert.deepEqual(Skd.MAKS, { TWK: 150, TIU: 175, TKP: 225 });
});

test('nilai per soal: TWK/TIU 5 atau 0, TKP 1-5, kosong 0', () => {
  const twk = { subtes: 'TWK', kunci: 2 }, tkp = { subtes: 'TKP', skor: [3, 1, 5, 2, 4] };
  assert.deepEqual([0, 1, 2, null, undefined].map((p) => Skd.nilaiJawab(twk, p)), [0, 0, 5, 0, 0]);
  assert.deepEqual([0, 1, 2, 3, 4, null].map((p) => Skd.nilaiJawab(tkp, p)), [3, 1, 5, 2, 4, 0]);
});

test('formasi umum: tiap tes wajib lolos sendiri-sendiri', () => {
  assert.equal(lulus(s(65, 80, 166), 'umum'), true);
  assert.equal(lulus(s(60, 175, 225), 'umum'), false);
  assert.equal(lulus(s(150, 75, 225), 'umum'), false);
  assert.equal(lulus(s(150, 175, 165), 'umum'), false);
  assert.equal(Skd.status(s(60, 80, 166), 'umum').rincian.find((r) => r.kunci === 'TWK').kurang, 5);
});

test('cum laude dan diaspora: total 311 dan TIU 85', () => {
  for (const f of ['cumlaude', 'diaspora']) {
    assert.equal(lulus(s(60, 85, 166), f), true, f);       // TWK 60 tidak menggugurkan
    assert.equal(lulus(s(65, 80, 166), f), false, f);      // TIU kurang
    assert.equal(lulus(s(60, 85, 165), f), false, f);      // total 310
  }
});

test('disabilitas dan Papua: total 286 dan TIU 60', () => {
  for (const f of ['disabilitas', 'papua']) {
    assert.equal(lulus(s(60, 60, 166), f), true, f);
    assert.equal(lulus(s(60, 60, 165), f), false, f);
    assert.equal(lulus(s(100, 55, 200), f), false, f);
  }
});

test('formasi tidak dikenal dianggap umum', () => {
  assert.equal(lulus(s(60, 85, 166), 'ngawur'), false);
  assert.equal(lulus(s(60, 85, 166), undefined), false);
});

test('tryout mini: ambang batas mengikuti jumlah soal', () => {
  const maks = { TWK: 50, TIU: 60, TKP: 75 };
  const r = Skd.status(s(25, 30, 56), 'umum', maks);
  assert.deepEqual(r.rincian.map((x) => x.min), [22, 28, 56]);
  assert.equal(r.lulus, true);
  assert.equal(lulus(s(20, 30, 56), 'umum', maks), false);
});

test('per tingkat: TWK/TIU menghitung yang benar, TKP menjumlah nilai, soal kosong tetap dihitung', () => {
  const x = (subtes, tingkat, nilai) => ({ subtes, tingkat, nilai });
  const h = Skd.perTingkat([x('TWK', 1, 5), x('TWK', 1, 0), x('TWK', 3, 5), x('TIU', 2, 0), x('TIU', 2, 5), x('TIU', 2, 5), x('TKP', 1, 4), x('TKP', 1, 5), x('TKP', 3, 0), x('TKP', 3, 1)]);
  assert.deepEqual(h, { TWK: { 1: { n: 2, b: 1 }, 3: { n: 1, b: 1 } }, TIU: { 2: { n: 3, b: 2 } }, TKP: { 1: { n: 2, b: 9 }, 3: { n: 2, b: 1 } } });
});

test('per tingkat: soal tanpa tingkat (tryout acak) dilewati', () => {
  assert.deepEqual(Skd.perTingkat([{ subtes: 'TWK', nilai: 5 }, { subtes: 'TKP', tingkat: 4, nilai: 5 }]), {});
  assert.deepEqual(Skd.perTingkat([]), {});
});

test('nilai sama: TKP, lalu TIU, lalu TWK', () => {
  assert.deepEqual(Skd.banding(s(100, 100, 201), s(100, 100, 200)), { hasil: 1, penentu: 'total' });
  assert.deepEqual(Skd.banding(s(100, 100, 200), s(95, 100, 205)), { hasil: -1, penentu: 'TKP' });
  assert.deepEqual(Skd.banding(s(100, 100, 200), s(95, 105, 200)), { hasil: -1, penentu: 'TIU' });
  assert.deepEqual(Skd.banding(s(100, 100, 200), s(100, 100, 200)), { hasil: 0, penentu: null });
  const urut = [s(110, 100, 190), s(100, 100, 200), s(90, 110, 200), s(150, 175, 225)].sort((a, b) => -Skd.banding(a, b).hasil);
  assert.deepEqual(urut.map((x) => x.TWK), [150, 90, 100, 110]);
});

test('SKD 2024: semua syarat, yang belum pasti, dan yang gugur', () => {
  const ok = { nik: 'ya', jenjang: 'ya', administrasi: 'ya', formasi: 'umum', skor: s(65, 80, 166) };
  assert.equal(Skd.cekSkd2024(ok).putusan, 'bisa');
  assert.equal(Skd.cekSkd2024({ ...ok, administrasi: 'belum' }).putusan, 'menunggu');
  for (const x of [{ nik: 'tidak' }, { jenjang: 'tidak' }, { administrasi: 'tidak' }, { skor: s(60, 80, 200) }]) {
    assert.equal(Skd.cekSkd2024({ ...ok, ...x }).putusan, 'tidak', JSON.stringify(x));
  }
  assert.equal(Skd.cekSkd2024({ ...ok, skor: s(60, 85, 166), formasi: 'cumlaude' }).putusan, 'bisa');
  assert.equal(Skd.cekSkd2024({ ...ok, skor: s(60, 85, NaN) }).putusan, 'isi');
  assert.equal(Skd.cekSkd2024({ ...ok, skor: s(151, 85, 166) }).putusan, 'isi');
});

test('SM-2: 1 hari, 6 hari, lalu dikali faktor; lupa kembali ke awal', () => {
  let k = Skd.sm2(null, 4); assert.deepEqual([k.n, k.i, k.e], [1, 1, 2.5]);
  k = Skd.sm2(k, 4); assert.deepEqual([k.n, k.i], [2, 6]);
  k = Skd.sm2(k, 4); assert.deepEqual([k.n, k.i], [3, 15]);
  const lupa = Skd.sm2(k, 1); assert.deepEqual([lupa.n, lupa.i], [0, 1]); assert.ok(lupa.e < 2.5);
  assert.ok(Skd.sm2(k, 5).e > 2.5 && Skd.sm2(k, 3).e < 2.5);
  let j = null; for (let x = 0; x < 30; x++) j = Skd.sm2(j, 0);
  assert.equal(j.e, 1.3);
});

test('antrean SRS: jatuh tempo dulu (paling lama telat di depan), baru kartu baru', () => {
  const kartu = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }];
  const st = { a: { d: '2026-12-30' }, b: { d: '2026-12-24' }, c: { d: '2026-12-20' } };
  assert.deepEqual(Skd.antreanKartu(kartu, st, '2026-12-24', 10), ['c', 'b', 'd']);
  assert.deepEqual(Skd.antreanKartu(kartu, st, '2026-12-24', 1), ['c']);
});

test('migrasi v1 ke v2: kotak Leitner jadi SM-2, tanggal dan progres lain utuh', () => {
  const v1 = { v: 1, hari: { '2026-12-22': { done: { rv: true } } }, kartu: { x: { b: 1, d: '2026-12-25' }, y: { b: 4, d: '2027-01-02' } },
    salah: ['twk-01'], tryout: [{ id: 't1' }], stat: { bahasa: { n: 3, b: 2 } }, set: { tema: '', fokus: 50, skd: '2027-02-10' } };
  const v2 = Skd.migrasi(JSON.parse(JSON.stringify(v1)));
  assert.equal(v2.v, 2);
  assert.deepEqual(v2.kartu.x, { b: 1, d: '2026-12-25', n: 0, i: 1, e: 2.5 });
  assert.deepEqual(v2.kartu.y, { b: 4, d: '2027-01-02', n: 3, i: 8, e: 2.5 });
  assert.deepEqual([v2.hari, v2.salah, v2.tryout, v2.stat], [v1.hari, v1.salah, v1.tryout, v1.stat]);
  assert.deepEqual([v2.set.tema, v2.set.fokus, v2.set.skd, v2.set.formasi], ['terang', 50, '2027-02-10', 'umum']);
  assert.deepEqual(v2.log, { 'twk-01': { s: 1 } });
  assert.deepEqual(Skd.migrasi(JSON.parse(JSON.stringify(v2))), v2, 'migrasi ulang tidak mengubah apa pun');
});

test('migrasi: pilihan gelap dipertahankan, data rusak tidak membuat macet', () => {
  assert.equal(Skd.migrasi({ v: 1, set: { tema: 'gelap' } }).set.tema, 'gelap');
  assert.equal(Skd.migrasi({ v: 2, set: { tema: 'otomatis' } }).set.tema, 'otomatis');
  for (const x of [null, undefined, 5, 'x', [], { hari: [], tryout: {}, lari: 'x', kartu: { a: null }, salah: null, set: 3 }]) {
    const s2 = Skd.migrasi(x);
    assert.deepEqual([s2.v, s2.tryout, s2.lari, s2.salah, s2.kartu], [2, [], [], [], {}]);
  }
});
