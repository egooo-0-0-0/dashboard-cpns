const { bersamaan, skenario, assert, data, bank, HP, PC } = require('./bantu.js');
const materi = data('materi.json').bab, rencana = data('rencana.json').hari;

bersamaan(() => {
for (const [nama, viewport] of [['HP 390x844', HP], ['desktop 1280x800', PC]]) for (const tema of ['terang', 'gelap']) {
  skenario(`semua halaman terbuka tanpa meluber: ${nama}, ${tema}`, { viewport }, async (a) => {
    await a.buka('', { v: 2, set: { tema, teks: tema === 'gelap' ? 'sangat-besar' : '' } });
    for (const [r, judul] of [['hari-ini', 'Hari ini'], ['materi', 'Materi'], ['kartu', 'Kartu hafalan'], ['soal', 'Soal'], ['soal/tryout', 'Soal'], ['progres', 'Progres'], ['tentang', 'Tentang app ini'], ['log', 'Log kesalahan'], ['alat', 'Berkas dan alat']]) {
      await a.ke('#/' + r);
      assert.equal(await a.teks('main h1'), judul);
      await a.tidakMeluber(r);
    }
  });
}
skenario('21 bab dan semua slide terbuka', async (a) => {
  await a.buka();
  for (const b of materi) for (let i = 0; i <= b.slide.length; i++) {
    await a.p.evaluate((h) => { location.hash = h; }, `#/materi/${b.id}/${i}`);
    await a.p.waitForFunction((j) => { const h = document.querySelector('main h1, main h2'); return h && h.textContent === j; }, i < b.slide.length ? b.slide[i].judul : 'Bab selesai');
    await a.tidakMeluber(b.id + i);
  }
});
skenario('tema: bawaan terang walau sistem gelap, sakelar, bertahan setelah muat ulang', { colorScheme: 'dark' }, async (a) => {
  const tema = () => a.p.evaluate(() => [document.documentElement.dataset.tema, getComputedStyle(document.body).backgroundColor, document.querySelector('meta[name=theme-color]').content]);
  await a.buka();
  assert.deepEqual(await tema(), ['terang', 'rgb(243, 235, 218)', '#F3EBDA']);
  await a.klik('.tombol-tema');
  assert.deepEqual(await tema(), ['gelap', 'rgb(31, 28, 24)', '#1F1C18']);
  await a.p.reload(); await a.p.waitForSelector('.bento');
  assert.equal((await tema())[0], 'gelap');
  await a.ke('#/progres'); await a.klik('[data-act=set-tema][data-v=otomatis]');
  assert.deepEqual((await tema()).slice(0, 2), ['otomatis', 'rgb(31, 28, 24)']);
  await a.klik('.tombol-tema');
  assert.equal((await tema())[0], 'terang');
});
skenario('tema benar sejak gambar pertama, sebelum app.js jalan', { colorScheme: 'dark' }, async (a) => {
  await a.p.route('**/assets/app.js', (r) => r.fulfill({ contentType: 'text/javascript', body: '' }));
  for (const [set, harap] of [[null, 'terang'], [{ tema: '' }, 'terang'], [{ tema: 'gelap' }, 'gelap'], [{ tema: 'otomatis' }, 'otomatis']]) {
    await a.p.goto(a.U + 'data/ceklis.json');
    await a.p.evaluate((x) => { if (x) localStorage.setItem('skd26', JSON.stringify({ set: x })); }, set);
    await a.p.goto(a.U);
    assert.equal(await a.p.evaluate(() => document.documentElement.dataset.tema), harap);
  }
});
skenario('semua tugas di rencana 42 hari bisa dimulai', { jam: '2026-12-21T08:00' }, async (a) => {
  await a.buka();
  for (const d of rencana) {
    await a.p.clock.setFixedTime(new Date(d.tgl + 'T08:00'));
    for (const k of new Set([...d.s1, ...d.s2])) {
      if (/^(ek|rv)/.test(k)) continue;
      await a.p.evaluate(() => { location.hash = '#/kartu'; }); await a.p.evaluate(() => { location.hash = '#/hari-ini'; });
      const b = a.p.locator(`[data-act=mulai-tugas][data-kode="${k}"]`);
      await b.waitFor(); await b.evaluate((e) => e.click());
      if (/^to:sesi/.test(k)) await a.klik('[data-act=sesi-ya]');
      await a.p.waitForFunction(() => location.hash !== '#/hari-ini');
      if (/tryout/.test(await a.hash())) { await a.p.waitForSelector('.cat-atas'); await a.p.evaluate(() => document.querySelector('[data-act=tryout-kumpul]').click()); }
    }
  }
});
skenario('halaman Hari ini aman untuk tiap tanggal sampai ujian', { jam: '2026-12-19T08:00' }, async (a) => {
  await a.buka();
  for (let i = 0; i < 68; i++) {
    await a.p.clock.setFixedTime(new Date(2026, 11, 19 + i, 8));
    await a.p.evaluate(() => { location.hash = '#/kartu'; }); await a.p.waitForSelector('main h1:text("Kartu")');
    await a.p.evaluate(() => { location.hash = '#/hari-ini'; }); await a.p.waitForSelector('.bento');
    assert.doesNotMatch(await a.teks('main'), /undefined|NaN|null/);
  }
});
skenario('ganti hari saat app terbuka', { jam: '2026-12-24T23:50:00' }, async (a) => {
  await a.buka();
  await a.p.clock.setFixedTime(new Date('2026-12-25T06:00:00'));
  await a.p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  assert.match(await a.teks('header p'), /25 Desember/);
});
skenario('progres versi lama terbawa: Leitner, daftar salah, tryout, soal terhapus', async (a) => {
  const id = Object.keys(bank)[0], it = (r) => ({ r, p: [0, 1, 2, 3, 4] });
  const lama = { v: 1, hari: { '2026-12-22': { done: { rv: true } } }, kartu: { [data('kartu.json').kartu[0].id]: { b: 3, d: '2026-12-20' } }, salah: [id, 'sudah-dihapus'],
    set: { tema: '', fokus: 50 }, tryout: [{ id: 't1', mode: 'mini', tgl: '2026-12-22', mulai: 1, durasi: 1000, skor: { TWK: 25, TIU: 0, TKP: 0 }, total: 25, topik: { bahasa: { n: 10, b: 5 }, deret: { n: 12, b: 0 }, 'adaptasi-tik': { n: 15, b: 0 } }, items: [it('sudah-dihapus'), it(id)], jawab: [0, 0], faktor: 37 / 110 }] };
  await a.buka('#/log', lama);
  await a.jumlah('.log details', 1);
  await a.ke('#/kartu'); assert.match(await a.teks('main'), /1 kartu jatuh tempo/);
  await a.ke('#/hasil/t1'); assert.match(await a.teks('.total-besar'), /25\s*dari 185/);
  await a.klik('text=Lihat pembahasan'); await a.p.waitForSelector('.umpan');
  await a.ke('#/progres'); await a.klik('[data-act=set-fokus][data-v="25"]');
  const s = await a.simpanan();
  assert.equal(s.v, 2); assert.equal(s.set.tema, 'terang'); assert.deepEqual(s.hari, lama.hari);
  assert.deepEqual(await a.p.evaluate(() => JSON.parse(localStorage.getItem('skd26-cadangan-v1'))), lama);
});
skenario('ekspor, hapus, impor; file rusak dan tanggal salah ditolak', async (a) => {
  await a.buka('#/progres');
  await a.klik('[data-act=set-tema][data-v=gelap]');
  await a.p.fill('#l-jarak', '2300'); await a.klik('#form-lari button');
  const [unduh] = await Promise.all([a.p.waitForEvent('download'), a.klik('[data-act=ekspor]')]);
  const isi = require('fs').readFileSync(await unduh.path());
  await a.klik('[data-act=hapus-semua]');
  const tema = () => a.p.evaluate(() => document.documentElement.dataset.tema);
  assert.equal(await tema(), 'terang');
  const impor = (b) => a.p.setInputFiles('#impor', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(b) });
  await impor(isi); await a.p.waitForFunction(() => document.documentElement.dataset.tema === 'gelap');
  assert.equal((await a.simpanan()).lari.length, 1);
  await impor('{"hari":{},"tryout":{"a":1},"lari":"x","kartu":5}'); await a.p.waitForTimeout(200);
  await a.p.reload(); await a.p.waitForSelector('#form-lari');
  await a.p.fill('#s-skd', '2002-02-02');
  assert.notEqual((await a.simpanan()).set.skd, '2002-02-02');
});
skenario('tombol kembali tidak terjebak, tautan lewati ke isi tidak pindah halaman', async (a) => {
  await a.buka('#/materi');
  await a.p.focus('.skip'); await a.p.keyboard.press('Enter'); await a.p.waitForTimeout(100);
  assert.equal(await a.teks('main h1'), 'Materi');
  await a.ke('#/soal'); await a.p.selectOption('#n-latihan', '5'); await a.klik('[data-topik=bahasa]'); await a.latihan();
  await a.klik('main .blok a[href="#/hari-ini"]');
  for (let i = 0; i < 6 && !/about:blank/.test(a.p.url()); i++) { await a.p.goBack().catch(() => {}); await a.p.waitForTimeout(80); }
  assert.match(a.p.url(), /about:blank/);
});
skenario('offline setelah sekali dibuka', { serviceWorkers: 'allow' }, async (a) => {
  await a.p.goto(a.U);
  await a.p.evaluate(() => navigator.serviceWorker.ready);
  await a.p.waitForFunction(async () => { const k = await caches.keys(); return k.length && (await (await caches.open(k[0])).keys()).length >= 20; });
  await a.c.setOffline(true); await a.p.reload();
  await a.p.waitForSelector('.bento'); await a.ke('#/alat'); await a.p.waitForSelector('#h-ceklis');
});
});
