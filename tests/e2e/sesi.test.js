const { bersamaan, skenario, assert, data, bank, sesi, kunciItem } = require('./bantu.js');
const TINGKAT = { 1: 'Mudah', 2: 'Sedang', 3: 'Sulit' };
const mulai = async (a, id) => { await a.ke('#/soal/tryout'); await a.klik(`[data-act=mulai-sesi][data-sesi=${id}]`); await a.klik('[data-act=sesi-ya]'); await a.p.waitForSelector('.cat-atas'); };
const selesai = async (a) => { await a.klik('[data-act=tryout-selesai]'); await a.klik('[data-act=tryout-kumpul]'); await a.p.waitForSelector('.total-besar'); };
const aktif = async (a) => (await a.simpanan()).aktif;
const baris = (a, n) => a.p.locator('#daftar-sesi li').nth(n - 1);
const rapat = (t) => t.replace(/\s+/g, ' ').trim();
// Hasil sesi yang sudah selesai, semua jawaban opsi pertama
const jadi = (n, total, lain) => ({ id: 't' + n, mode: 'penuh', sesi: 'sesi-' + n, tgl: '2026-12-28', mulai: n, durasi: 1000, skor: { TWK: 100, TIU: 100, TKP: total - 200 }, total,
  topik: { bahasa: { n: 30, b: 20 }, deret: { n: 35, b: 20 }, 'adaptasi-tik': { n: 45, b: 30 } }, items: sesi[n - 1].soal.map((q) => ({ r: q.id, p: [0, 1, 2, 3, 4] })), jawab: sesi[n - 1].soal.map(() => 0), faktor: 1, ...lain });

bersamaan(() => {
skenario('daftar sesi: di atas tryout acak, level, saran tanggal, satu tombol utama', { jam: '2026-12-28T08:00' }, async (a) => {
  await a.buka('#/soal/tryout');
  await a.jumlah('#daftar-sesi li', 5);
  for (let n = 1; n <= 5; n++) {
    const t = await baris(a, n).innerText();
    assert.match(t, new RegExp(`^Sesi ${n}\\n`)); assert.match(t, n < 4 ? /Setara kisi-kisi/ : /Di atas tes asli/); assert.match(t, /Belum dikerjakan/);
    assert.equal(/Disarankan mulai 25 Januari/.test(t), n > 3);
    assert.ok(await baris(a, n).locator('button').isEnabled());
  }
  const atas = async (s) => (await a.p.locator(s).first().boundingBox()).y;
  assert.ok(await atas('#daftar-sesi li:last-child') < await atas('[data-mode=penuh]')); assert.ok(await a.p.isVisible('[data-mode=mini]'));
  const utama = () => a.p.locator('main .btn:not(.btn-dua):not(.btn-tenang)').evaluateAll((e) => e.map((x) => x.dataset.sesi || x.dataset.mode || x.getAttribute('href')));
  assert.deepEqual(await utama(), ['sesi-1']);
  await a.klik('#waktu-130'); assert.match(await a.teks('#daftar-sesi'), /110 soal, 130 menit/);
  await a.klik('#tanpa-batas'); assert.match(await a.teks('#daftar-sesi'), /tanpa batas waktu/);
  // Sesi 1-3 beres sebelum 25 Januari: sesi 4 tidak didorong, tetapi tetap terbuka
  await a.buka('#/soal/tryout', { v: 2, tryout: [1, 2, 3].map((n) => jadi(n, 300)) });
  assert.deepEqual(await utama(), ['penuh']);
  await mulai(a, 'sesi-4'); assert.equal((await aktif(a)).sesi, 'sesi-4');
});
skenario('Sesi 1: urutan berkas, gambar, muat ulang, benar semua 550, rincian tingkat', { jam: '2026-12-28T08:00' }, async (a) => {
  const soal = sesi[0].soal;
  await a.buka(); await mulai(a, 'sesi-1');
  assert.match(await a.teks('[data-waktu]'), /^(1:40:00|1:39:59)$/);
  const s = await aktif(a);
  assert.deepEqual(s.items.map((i) => i.r), soal.map((q) => q.id)); assert.deepEqual([s.mode, s.sesi], ['penuh', 'sesi-1']);
  let figural = 0, tabel = 0;
  for (let i = 0; i < 110; i++) {
    const q = soal[i];
    if (i === 40) { // muat ulang di tengah, lalu lanjut
      await a.p.reload(); await a.p.waitForSelector('.cat-atas');
      assert.equal((await aktif(a)).jawab.filter((x) => x != null).length, 40);
      await a.ke('#/soal/tryout'); assert.match(await baris(a, 1).innerText(), /Sedang dikerjakan, 40 dari 110 dijawab/);
      await baris(a, 1).locator('a').click(); await a.p.waitForSelector('.cat-atas');
    }
    assert.equal(await a.teks('.posisi'), `${i + 1}/110`);
    if (!('fig' in q) && q.topik !== 'perbandingan-kuantitatif') assert.ok(rapat(await a.teks('.cat-soal .soal-teks')) === rapat(q.q), 'teks ' + q.id);
    if ('fig' in q) { figural++; assert.equal(await a.p.locator('.cat-soal .fig-wadah svg').count(), q.fig.gambar.length, q.id); assert.equal(await a.p.locator('.op svg').count(), 5, q.id); }
    if (q.topik === 'perbandingan-kuantitatif') { tabel++; assert.ok(await a.p.isVisible('.cat-soal .tabel-wrap'), q.id); }
    assert.equal(await a.p.locator('main .lencana').count(), 0, 'tingkat tidak boleh tampil saat ujian');
    if (i % 9 === 0) await a.tidakMeluber(q.id);
    await a.p.keyboard.press('abcde'[kunciItem(s.items[i])]); await a.p.keyboard.press('Enter');
  }
  assert.deepEqual([figural, tabel], [9, 3]);
  await a.p.waitForSelector('#dlg-selesai[open]'); await a.klik('[data-act=tryout-kumpul]'); await a.p.waitForSelector('.total-besar');
  assert.equal(await a.teks('main h1'), 'Hasil Sesi 1');
  assert.match(await a.teks('.total-besar'), /^550\s*dari 550/); assert.match(await a.teks('main'), /Ambang batas 65[\s\S]*Ambang batas 80[\s\S]*Ambang batas 166/);
  const n = (sub, t) => soal.filter((q) => q.subtes === sub && q.tingkat === t).length;
  assert.deepEqual(await a.p.locator('#per-tingkat tbody tr').evaluateAll((r) => r.map((x) => [...x.children].map((c) => c.textContent))),
    [1, 2, 3].map((t) => [TINGKAT[t], `${n('TWK', t)}/${n('TWK', t)}`, `${n('TIU', t)}/${n('TIU', t)}`, '5.0']));
  const id = (await a.simpanan()).tryout[0].id;
  for (const i of [0, 45, 109]) { await a.ke(`#/hasil/${id}/bahas/${i}`); assert.equal(await a.teks('.umpan .vonis .lencana'), TINGKAT[soal[i].tingkat]); }
  await a.ke('#/soal/tryout');
  assert.match(await baris(a, 1).innerText(), /Selesai, skor 550/); assert.equal(await baris(a, 1).locator('button').innerText(), 'Ulangi');
  assert.match(await a.teks('.daftar .nama'), /^Sesi 1, 28 Des$/);
});
skenario('konfirmasi: waktu baru jalan setelah setuju, batal tidak memakai percobaan pertama', { jam: '2026-12-28T08:00' }, async (a) => {
  await a.buka('#/soal/tryout'); const tekan = (n) => baris(a, n).locator('button').click(), dlg = () => a.teks('#dlg-sesi[open]');
  await tekan(1);
  assert.match(await dlg(), /Mulai Sesi 1\?[\s\S]*110 soal, 100 menit\. Waktu langsung berjalan[\s\S]*Hanya percobaan pertama yang masuk grafik/);
  assert.equal(await a.p.evaluate(() => document.activeElement.textContent), 'Batal'); await a.tidakMeluber('konfirmasi');
  await a.klik('#dlg-sesi [data-act=tutup-dlg]'); await a.jumlah('dialog[open]', 0);
  await tekan(2); assert.match(await dlg(), /Mulai Sesi 2\?/); await a.p.keyboard.press('Escape'); await a.jumlah('dialog[open]', 0);
  const s = await a.simpanan(); assert.ok(!s.aktif); assert.equal((s.tryout || []).length, 0); assert.match(await baris(a, 1).innerText(), /Belum dikerjakan/);
  await a.klik('#tanpa-batas'); await tekan(1); assert.match(await dlg(), /110 soal, tanpa batas waktu\./); assert.doesNotMatch(await dlg(), /Waktu langsung berjalan/);
  await a.klik('[data-act=sesi-ya]'); await a.p.waitForSelector('.cat-atas'); await a.jumlah('dialog[open]', 0); assert.equal((await aktif(a)).sesi, 'sesi-1');
  await selesai(a); await a.ke('#/soal/tryout'); await tekan(1);
  assert.match(await dlg(), /Ulangi Sesi 1\?[\s\S]*diberi label Ulangan dan tidak masuk grafik/);
});
skenario('ulangan: diberi label, tidak masuk grafik, rata-rata, atau akurasi topik', { jam: '2026-12-29T08:00' }, async (a) => {
  await a.buka('', { v: 2, tryout: [jadi(1, 300)], stat: { bahasa: { n: 30, b: 20 } }, alat: { 'n-nik': 'ya', 'n-jenjang': 'ya', 'n-adm': 'ya', 'n-TWK': '100', 'n-TIU': '100', 'n-TKP': '200' } });
  await mulai(a, 'sesi-1');
  const s = await aktif(a); assert.equal(s.ulangan, true);
  await a.p.evaluate((j) => { const x = JSON.parse(localStorage.skd26); x.aktif.jawab = j; localStorage.skd26 = JSON.stringify(x); }, s.items.map(kunciItem));
  await a.p.reload(); await a.p.waitForSelector('.cat-atas'); await selesai(a);
  assert.match(await a.teks('main header'), /Hasil Sesi 1[\s\S]*Ulangan/); assert.match(await a.teks('.total-besar'), /^550/);
  const akhir = await a.simpanan();
  assert.equal(akhir.tryout.length, 2); assert.deepEqual(akhir.stat, { bahasa: { n: 30, b: 20 } });
  await a.ke('#/soal/tryout');
  assert.match(await a.teks('.daftar .nama'), /^Sesi 1, 29 Des\s+Ulangan$/); assert.match(await baris(a, 1).innerText(), /Selesai, skor 300/);
  await a.ke('#/progres'); await a.jumlah('#grafik .titik', 1); await a.jumlah('#grafik + details tbody tr', 1);
  await a.ke('#/alat'); assert.match(await a.teks('#hasil-2024'), /Rata-rata 1 tryout penuh terakhirmu 300/);
});
skenario('soal sesi yang belum dikerjakan tidak bocor ke latihan', async (a) => {
  await a.buka('#/soal'); await a.p.selectOption('#n-latihan', '5');
  for (const t of await a.p.$$eval('main [data-topik]:not([disabled])', (e) => e.map((x) => x.dataset.topik))) { await a.ke('#/soal'); await a.klik(`main [data-topik="${t}"]`); await a.latihan(); }
  await a.ke('#/hari-ini'); await a.klik('[data-act=kilat][data-menit="10"]'); await a.latihan();
  const s = await a.simpanan(), id = Object.keys(s.riwayat);
  assert.ok(id.length > 80); assert.deepEqual(id.concat(s.salah).filter((x) => x.startsWith('to')), []);
  await a.ke('#/tentang'); const L = Object.keys(bank).filter((x) => !x.startsWith('to')).length;
  assert.match(await a.teks('main'), new RegExp(`${L} soal orisinal[\\s\\S]*5 sesi tryout tetap berisi 550 soal`));
});
skenario('rencana: sesi di tanggalnya, yang sudah dikerjakan lebih awal tercentang sendiri', { jam: '2027-01-02T08:00' }, async (a) => {
  const kode = Object.fromEntries(data('rencana.json').hari.map((h) => [h.tgl.slice(5), [...h.s1, ...h.s2].filter((k) => /^to:/.test(k)).join()]).filter((x) => x[1]));
  assert.deepEqual(kode, { '12-21': 'to:mini', '01-02': 'to:sesi-1', '01-08': 'to:sesi-2', '01-12': 'to:mini', '01-15': 'to:sesi-3', '01-18': 'to:penuh', '01-20': 'to:penuh', '01-22': 'to:penuh', '01-25': 'to:sesi-4', '01-28': 'to:sesi-5' });
  await a.buka('', { v: 2, tryout: [jadi(1, 300)] });
  const cek = (k) => a.p.locator(`[data-act=cek-tugas][data-kode="${k}"]`);
  assert.ok(await cek('to:sesi-1').isChecked()); assert.match(await a.teks('.ubin-sesi'), /Tryout Sesi 1/);
  assert.match(await a.teks('#h-lembar + .ket'), /Runtun: 0 hari/); // centang otomatis bukan bukti belajar hari ini
  await cek('to:sesi-1').click(); assert.ok(await cek('to:sesi-1').isChecked()); assert.match(await a.teks('#toast'), /sudah kamu kerjakan/);
  await a.p.clock.setFixedTime(new Date('2027-01-08T08:00')); await a.ke('#/kartu'); await a.ke('#/hari-ini');
  assert.ok(!await cek('to:sesi-2').isChecked());
  await a.klik('[data-act=mulai-tugas][data-kode="to:sesi-2"]'); assert.equal(await a.teks('#dlg-sesi[open] h2'), 'Mulai Sesi 2?'); assert.ok(!(await aktif(a)));
  await a.klik('[data-act=sesi-ya]'); await a.p.waitForSelector('.cat-atas');
  assert.deepEqual((await aktif(a)).items[0].r, 'to2-twk-01'); await selesai(a);
  await a.ke('#/hari-ini'); assert.ok(await cek('to:sesi-2').isChecked()); assert.ok((await a.simpanan()).hari['2027-01-08'].done['to:sesi-2']);
});
skenario('riwayat penuh 30 tryout: hasil pertama sesi tidak terbuang', async (a) => {
  const acak = Array.from({ length: 29 }, (_, i) => jadi(1, 300, { id: 'a' + i, sesi: undefined, items: [], jawab: [] }));
  await a.buka('', { v: 2, tryout: [jadi(1, 310), ...acak] });
  await a.ke('#/soal/tryout'); await a.klik('[data-mode=mini]'); await a.p.waitForSelector('.cat-atas'); await selesai(a);
  const t = (await a.simpanan()).tryout;
  assert.equal(t.length, 30); assert.deepEqual([t[0].id, t[1].id, t[29].mode], ['t1', 'a1', 'mini']);
  await a.ke('#/soal/tryout'); assert.match(await baris(a, 1).innerText(), /Selesai, skor 310/);
});
});
