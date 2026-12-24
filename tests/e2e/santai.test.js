const { bersamaan, skenario, assert, data, bank, PC } = require('./bantu.js');
const mulai = async (a, topik, n) => { await a.ke('#/soal'); if (n) await a.p.selectOption('#n-latihan', String(n)); await a.klik(`main [data-topik="${topik}"]`); };

bersamaan(() => {
skenario('sesi kilat 5 dan 10 menit', async (a) => {
  await a.buka();
  await a.klik('[data-act=kilat][data-menit="5"]'); assert.equal((await a.latihan()).length, 5);
  assert.match(await a.teks('main'), /Latihan sesi kilat/);
  await a.ke('#/hari-ini'); await a.klik('[data-act=kilat][data-menit="10"]'); assert.equal((await a.latihan()).length, 9);
});
skenario('tiap topik 10 soal, campuran selalu memuat 3 tes', async (a) => {
  await a.buka('#/soal');
  for (const t of await a.p.$$eval('.chip[data-topik]', (e) => e.map((x) => x.dataset.topik))) { await mulai(a, t); assert.equal((await a.latihan()).length, 10, t); }
  for (const n of [5, 10, 15]) { await mulai(a, 'campur', n); assert.equal(new Set(await a.latihan()).size, 3, 'campur ' + n); }
});
for (const viewport of [undefined, PC]) skenario('perbandingan kuantitatif: tabel 2 dan 3 data' + (viewport ? ' (desktop)' : ' (HP)'), viewport ? { viewport } : {}, async (a) => {
  await a.buka(); await mulai(a, 'perbandingan-kuantitatif', 20);
  const baris = new Set();
  await a.p.waitForSelector('.op');
  assert.match(await a.teks('.label-tes'), /Fokus 2026/);
  while (await a.p.locator('.op').count()) {
    const n = await a.p.locator('main .tabel-wrap tbody tr').count();
    assert.ok(n === 2 || n === 3, 'baris ' + n); baris.add(n);
    await a.tidakMeluber('tabel');
    await a.klik('.op'); await a.klik('[data-act=lanjut-latihan]');
  }
  assert.equal(baris.size, 2);
});
for (const viewport of [undefined, PC]) skenario('matriks 3x3 tampil dan bisa diperbesar' + (viewport ? ' (desktop)' : ' (HP)'), viewport ? { viewport } : {}, async (a) => {
  await a.buka(); await mulai(a, 'figural-matriks', 5);
  await a.p.waitForSelector('main .fig-matriks');
  await a.jumlah('main .fig-matriks .sel', 9);
  const lebar = (s) => a.p.locator(s).first().evaluate((e) => e.getBoundingClientRect().width);
  const kecil = await lebar('main .fig-matriks .sel');
  await a.klik('[data-act=perbesar]');
  await a.jumlah('#zoom-isi .sel', 9);
  assert.ok(await lebar('#zoom-isi .sel') > kecil * 1.15);
  await a.tidakMeluber('zoom');
  await a.p.keyboard.press('Escape');
  await a.jumlah('dialog[open]', 0);
});
skenario('TKP: rincian nilai 5, 4, 3 sesuai skor soal', async (a) => {
  await a.buka(); await mulai(a, 'adaptasi-tik', 5); await a.p.waitForSelector('.op');
  const teks = await a.teks('.soal-teks'), q = Object.values(bank).find((x) => x.q === teks);
  await a.klik('.op'); await a.p.waitForSelector('.gradasi');
  await a.p.evaluate(() => { document.querySelector('.gradasi').open = true; });
  const li = await a.p.locator('.gradasi li').allInnerTexts();
  [5, 4, 3].forEach((n, i) => { assert.ok(li[i].startsWith(String(n)), li[i]); assert.ok(li[i].includes(q.opsi[q.skor.indexOf(n)])); });
});
skenario('umpan balik TKP bertingkat: 5 dan 4 hijau, 3 kuning, 2 dan 1 merah', async (a) => {
  await a.buka();
  for (const [nilai, kelas] of [[5, 'ok'], [4, 'ok'], [3, 'sedang'], [2, 'no'], [1, 'no']]) {
    await mulai(a, 'jejaring-kerja', 5); await a.p.waitForSelector('.op');
    const teks = await a.teks('.soal-teks'), q = Object.values(bank).find((x) => x.q === teks);
    const opsi = await a.p.locator('.op .teks').allInnerTexts();
    await a.klik(`.op >> nth=${opsi.indexOf(q.opsi[q.skor.indexOf(nilai)])}`);
    await a.p.waitForSelector('.umpan.' + kelas);
    // Nilai 4 ke atas tidak masuk log kesalahan
    assert.equal((await a.simpanan()).salah.includes(q.id), nilai < 4, 'nilai ' + nilai);
    await a.klik('text=Berhenti');
  }
});
skenario('log: salah otomatis masuk, tebak dan ragu bisa ditandai, soal otomatis ikut', async (a) => {
  await a.buka(); await mulai(a, 'figural-matriks', 20); await a.latihan();
  const n = (await a.simpanan()).salah.length;
  assert.ok(n > 5 && (await a.simpanan()).salah.every((id) => id.startsWith('gen-matriks-')));
  assert.match(await a.teks('main'), new RegExp(n + ' soal masuk log'));
  await a.klik('main [data-topik=ulang]'); await a.p.waitForSelector('.fig-matriks');
  // Jawab benar tetapi menebak: tetap di log dengan tanda Tebak
  await a.ke('#/hari-ini'); await a.klik('.ubin-taut[href="#/log"]');
  await a.jumlah('.log details', n);
  await a.klik('.log summary'); await a.p.waitForSelector('.log-isi .umpan svg');
  await a.tidakMeluber('log');
  await a.klik('[data-act=hapus-log]'); await a.jumlah('.log details', n - 1);
  await mulai(a, 'silogisme', 5); await a.p.waitForSelector('.op');
  const teks = await a.teks('.soal-teks'), q = Object.values(bank).find((x) => x.q === teks);
  await a.klik(`.op:has-text("${q.opsi[q.kunci].replace(/"/g, '\\"')}")`);
  await a.p.waitForSelector('.umpan.ok'); assert.ok(!(await a.simpanan()).salah.includes(q.id));
  await a.klik('[data-act=yakin][data-v=tebak]');
  assert.deepEqual((await a.simpanan()).log[q.id], { y: 'tebak' });
  await a.ke('#/log/tebak'); await a.jumlah('.log details', 1);
  await a.ke('#/log/ragu'); assert.match(await a.teks('main'), /Tidak ada soal dengan tanda ini/);
});
skenario('kartu SM-2: jadwal per tombol, kartu lupa diulang lalu muncul besok', { jam: '2026-12-24T08:00' }, async (a) => {
  const [k] = data('kartu.json').kartu;
  await a.buka('#/kartu', { v: 2, kartu: { [k.id]: { n: 2, i: 6, e: 2.5, d: '2026-12-23', b: 3 } } });
  await a.klik('[data-act=mulai-kartu][data-n="10"]');
  assert.equal(await a.teks('.depan'), k.depan); // jatuh tempo didahulukan
  await a.klik('[data-act=buka-kartu]');
  assert.deepEqual((await a.p.locator('.bar-kartu .btn').allInnerTexts()).map((x) => x.replace(/\s+/g, ' ')), ['Lupa besok', 'Sulit 15 hari', 'Ingat 15 hari', 'Mudah 15 hari']);
  await a.klik('[data-act=nilai-kartu][data-q="4"]');
  for (let i = 0; i < 9; i++) { await a.klik('[data-act=buka-kartu]'); await a.klik('[data-act=nilai-kartu][data-q="1"]'); }
  for (let i = 0; i < 9; i++) { await a.klik('[data-act=buka-kartu]'); await a.jumlah('.bar-kartu .btn', 2); await a.klik('[data-act=nilai-kartu][data-q="4"]'); }
  assert.match(await a.teks('main'), /1 kartu diingat, 9 perlu diulang/);
  const st = Object.values((await a.simpanan()).kartu);
  assert.equal(st.filter((x) => x.d === '2026-12-25' && x.i === 1).length, 9);
  assert.equal(st.filter((x) => x.d === '2027-01-08').length, 1);
});
skenario('Pomodoro: alarm jelas saat habis, lalu istirahat, lalu berhenti', { jam: '2026-12-24T08:00' }, async (a) => {
  await a.p.addInitScript(() => {
    window.nada = 0;
    const asli = window.AudioContext.prototype.createOscillator;
    window.AudioContext.prototype.createOscillator = function () { window.nada++; return asli.call(this); };
  });
  await a.buka(); await a.klik('[data-act=fokus-mulai]');
  await a.p.clock.runFor(24 * 60000); await a.jumlah('#dlg-alarm[open]', 0);
  assert.match(await a.teks('[data-fokus]'), /^(1:00|0:59)$/);
  await a.p.clock.runFor(61000);
  await a.p.waitForSelector('#dlg-alarm[open]');
  assert.match(await a.p.title(), /Waktu habis/);
  const n1 = await a.p.evaluate(() => window.nada); assert.ok(n1 >= 3);
  await a.p.clock.runFor(6000); assert.ok(await a.p.evaluate(() => window.nada) > n1, 'alarm berulang');
  await a.klik('[data-act=alarm-rehat]');
  await a.p.waitForFunction(() => !/Waktu habis/.test(document.title)); assert.match(await a.teks('.fokus'), /Istirahat dulu/);
  await a.p.clock.runFor(5 * 60000 + 1000);
  assert.match(await a.teks('#dlg-alarm'), /Istirahat selesai/);
  await a.klik('#dlg-alarm [data-act=tutup-dlg]');
  const n2 = await a.p.evaluate(() => window.nada); await a.p.clock.runFor(10000);
  assert.equal(await a.p.evaluate(() => window.nada), n2, 'alarm sudah mati');
  await a.jumlah('[data-act=fokus-mulai]', 1);
});
skenario('alat: checklist, nilai SKD 2024, pembanding nilai', async (a) => {
  await a.buka('#/alat');
  await a.klik('#ck-akun'); assert.match(await a.teks('#ceklis-hitung'), /^1 dari/);
  for (const [k, v] of [['n-nik', 'ya'], ['n-jenjang', 'ya'], ['n-adm', 'ya']]) await a.p.selectOption('#' + k, v);
  for (const [t, v] of [['TWK', 60], ['TIU', 85], ['TKP', 170]]) await a.p.fill('#n-' + t, String(v));
  assert.match(await a.teks('#hasil-2024'), /Tidak bisa dipakai[\s\S]*TWK kurang 5/);
  await a.p.selectOption('#f-alat', 'cumlaude');
  assert.match(await a.teks('#hasil-2024'), /bisa dipakai[\s\S]*tidak ikut SKD 2026/);
  for (const [k, v] of [['a', [100, 100, 200]], ['b', [95, 105, 200]]]) for (const [i, t] of ['TWK', 'TIU', 'TKP'].entries()) await a.p.fill(`#${k}-${t}`, String(v[i]));
  assert.match(await a.teks('#hasil-banding'), /Pesaing di atas kamu\. Total sama, penentunya TIU/);
  await a.tidakMeluber('alat');
  await a.p.reload(); await a.p.waitForSelector('#h-ceklis');
  assert.ok(await a.p.isChecked('#ck-akun')); assert.match(await a.teks('#hasil-banding'), /penentunya TIU/);
});
skenario('keyboard di latihan: panah memindah fokus, spasi memilih', async (a) => {
  await a.buka(); await mulai(a, 'bahasa'); await a.p.waitForSelector('.op');
  await a.p.focus('.op input');
  await a.p.keyboard.press('ArrowDown'); await a.jumlah('.umpan', 0);
  await a.p.keyboard.press('ArrowDown'); await a.p.keyboard.press('Space');
  assert.equal(await a.p.locator('.op input:checked').getAttribute('value'), '2');
  await a.p.evaluate(() => window.scrollTo(0, 9999)); await a.klik('[data-act=lanjut-latihan]');
  assert.ok(await a.p.evaluate(() => window.scrollY) < 5);
});
});
