const { bersamaan, skenario, assert, kunciItem, bank, HP, PC } = require('./bantu.js');
const mulai = async (a, mode) => { await a.ke('#/soal/tryout'); await a.klik(`[data-mode=${mode}]`); await a.p.waitForSelector('.cat-atas'); };
const selesai = async (a) => { await a.klik('[data-act=tryout-selesai]'); await a.klik('[data-act=tryout-kumpul]'); await a.p.waitForSelector('.total-besar'); };
const aktif = async (a) => (await a.simpanan()).aktif;
const nilai = (it, j) => { if (j == null) return 0; if (it.g) return j === it.g.kunci ? 5 : 0; const q = bank[it.r]; return q.skor ? q.skor[it.p[j]] : it.p[j] === q.kunci ? 5 : 0; };

bersamaan(() => {
skenario('110 soal: 30/35/45, kisi merah-hijau, simpan, lewatkan', async (a) => {
  await a.buka(); await mulai(a, 'penuh');
  assert.match(await a.teks('[data-waktu]'), /^(1:40:00|1:39:59)$/);
  await a.klik('[data-act=buka-grid]');
  assert.deepEqual(await a.p.locator('#grid-isi .grid-nomor').evaluateAll((e) => e.map((x) => x.children.length)), [30, 35, 45]);
  await a.jumlah('#grid-isi .belum', 110);
  await a.klik('#grid-isi [data-i="2"]'); assert.equal(await a.teks('.posisi'), '3/110');
  await a.klik('[data-act=cat-simpan]'); // belum memilih: ditolak
  assert.match(await a.teks('#toast'), /Pilih jawaban dulu/); assert.equal(await a.teks('.posisi'), '3/110');
  await a.klik('.op >> nth=1'); assert.equal((await aktif(a)).jawab[2], null);
  await a.klik('[data-act=cat-simpan]'); assert.equal((await aktif(a)).jawab[2], 1); assert.equal(await a.teks('.posisi'), '4/110');
  await a.klik('.op >> nth=0'); await a.klik('[data-act=cat-lewat]');
  assert.equal((await aktif(a)).jawab[3], null); assert.equal(await a.teks('.posisi'), '5/110');
  await a.klik('[data-act=buka-grid]');
  const warna = (i) => a.p.locator(`#grid-isi [data-i="${i}"]`).evaluate((e) => getComputedStyle(e).backgroundColor);
  assert.equal(await warna(2), 'rgb(27, 107, 58)'); assert.equal(await warna(3), 'rgb(251, 228, 218)');
  await a.tidakMeluber('kisi');
});
skenario('muat ulang: nomor, jawaban, ragu, waktu, dan pilihan yang belum disimpan tetap ada', { jam: '2026-12-24T08:00' }, async (a) => {
  await a.buka(); await mulai(a, 'penuh');
  for (let i = 0; i < 5; i++) { await a.klik(`.op >> nth=${i}`); await a.klik('[data-act=cat-simpan]'); }
  await a.klik('[data-act=cat-ragu]'); await a.klik('.op >> nth=3');
  const s = await aktif(a);
  await a.p.clock.runFor(60000);
  await a.p.reload(); await a.p.waitForSelector('.cat-atas');
  assert.equal(await a.teks('.posisi'), '6/110');
  assert.equal(await a.p.locator('.op input:checked').getAttribute('value'), '3');
  assert.equal(await a.p.getAttribute('[data-act=cat-ragu]', 'aria-pressed'), 'true');
  assert.match(await a.teks('[data-waktu]'), /^1:3[89]:\d\d$/);
  assert.deepEqual((await aktif(a)).jawab, s.jawab); assert.deepEqual(s.jawab.slice(0, 6), [0, 1, 2, 3, 4, null]);
  await a.klik('[data-act=tryout-selesai]'); assert.match(await a.teks('#sls-info'), /nomor 6 belum disimpan[\s\S]*105 soal belum dijawab/);
});
for (const [nama, viewport] of [['HP', HP], ['desktop', PC]]) skenario(`tryout penuh sampai pembahasan: ${nama}`, { viewport }, async (a) => {
  await a.buka(); await mulai(a, 'penuh');
  if (nama === 'desktop') { assert.ok(await a.p.isVisible('.cat-sisi')); assert.ok(!await a.p.isVisible('[data-act=buka-grid]')); assert.ok((await a.p.locator('.cat-soal').boundingBox()).width > 600); }
  for (let i = 0; i < 110; i++) {
    await a.p.keyboard.press('abcde'[i % 5]); if (i % 10 === 0) await a.p.keyboard.press('r');
    if (i % 9 === 0) await a.tidakMeluber('soal ' + (i + 1));
    if (nama === 'desktop' && i === 99) assert.ok(await a.p.locator('.cat-sisi .kini').evaluate((e) => { const r = e.getBoundingClientRect(), s = e.closest('.cat-sisi').getBoundingClientRect(); return r.top >= s.top && r.bottom <= s.bottom; }), 'nomor aktif terlihat');
    await a.p.keyboard.press('Enter');
  }
  assert.match(await a.teks('#dlg-selesai[open] #sls-info'), /Semua soal sudah dijawab\. 11 soal masih ditandai ragu/);
  const s = await aktif(a), harap = { TWK: 0, TIU: 0, TKP: 0 };
  s.items.forEach((it, i) => { harap[it.g ? 'TIU' : bank[it.r].subtes] += nilai(it, s.jawab[i]); });
  await a.klik('[data-act=tryout-kumpul]'); await a.p.waitForSelector('.total-besar');
  const t = (await a.simpanan()).tryout[0]; assert.deepEqual(t.skor, harap);
  assert.match(await a.teks('.total-besar'), new RegExp(`^${harap.TWK + harap.TIU + harap.TKP}\\s*dari 550`));
  await a.klik('text=Lihat pembahasan');
  for (let i = 0; i < 109; i++) { await a.p.waitForSelector(`h1:text-is("Pembahasan soal ${i + 1}")`); if (i % 9 === 0) await a.tidakMeluber('bahas ' + (i + 1)); await a.klik('.bar-aksi a:last-child'); }
  const log = (await a.simpanan()).log; assert.ok(Object.values(log).some((l) => l.y === 'ragu'));
  await a.ke('#/progres'); await a.p.waitForSelector('#grafik svg');
});
skenario('130 menit, tanpa batas, dan waktu habis dinilai otomatis', { jam: '2026-12-24T08:00' }, async (a) => {
  await a.buka('#/soal/tryout'); await a.klik('#waktu-130');
  assert.match(await a.teks('[data-mode=penuh]'), /130 menit/);
  await mulai(a, 'penuh'); assert.match(await a.teks('[data-waktu]'), /^(2:10:00|2:09:59)$/);
  await a.klik('.op'); await a.klik('[data-act=cat-simpan]'); await a.klik('.op');
  await a.p.clock.fastForward(130 * 60000 + 2000); // seperti layar HP terkunci lalu dibuka lagi
  await a.p.waitForSelector('.total-besar');
  const t = (await a.simpanan()).tryout[0]; assert.equal(t.jawab.filter((x) => x != null).length, 1); assert.equal(t.otomatis, true);
  await a.ke('#/soal/tryout'); await a.klik('#waktu-130'); await a.klik('#tanpa-batas'); await mulai(a, 'mini');
  assert.equal(await a.teks('[data-waktu]'), '∞');
});
skenario('mini benar semua: skor penuh, formasi khusus mengubah syarat', async (a) => {
  await a.buka(); await mulai(a, 'mini');
  const s = await aktif(a);
  await a.p.evaluate((j) => { const x = JSON.parse(localStorage.skd26); x.aktif.jawab = j; localStorage.skd26 = JSON.stringify(x); }, s.items.map(kunciItem));
  await a.p.reload(); await a.p.waitForSelector('.cat-atas'); await selesai(a);
  assert.match(await a.teks('.total-besar'), /^185\s*dari 185/); assert.match(await a.teks('#status-hasil'), /Memenuhi semua/);
  await a.jumlah('.pg', 3);
  await a.p.selectOption('#f-hasil', 'papua'); await a.jumlah('.pg', 1); assert.match(await a.teks('main'), /Total kumulatif 185/);
});
skenario('formasi khusus: 305 dengan TIU 65 gagal di umum, lolos di disabilitas, gagal di cum laude', async (a) => {
  const topik = { bahasa: { n: 30, b: 12 }, deret: { n: 35, b: 13 }, 'adaptasi-tik': { n: 45, b: 36 } };
  await a.buka('#/hasil/t1', { v: 2, tryout: [{ id: 't1', mode: 'penuh', tgl: '2026-12-22', mulai: 1, durasi: 1000, skor: { TWK: 60, TIU: 65, TKP: 180 }, total: 305, topik, items: [], jawab: [] }] });
  const st = () => a.teks('#status-hasil');
  assert.match(await st(), /Belum/);
  await a.p.selectOption('#f-hasil', 'disabilitas'); assert.match(await st(), /✓/);
  await a.p.selectOption('#f-hasil', 'cumlaude'); assert.match(await st(), /Belum/); assert.match(await a.teks('main'), /Kurang 20 poin[\s\S]*Kurang 6 poin/);
  await a.ke('#/progres'); assert.match(await a.teks('#grafik'), /Total minimal 311/);
});
skenario('mode CAT bebas gangguan: navigasi dan tema hilang, timer fokus berhenti', async (a) => {
  await a.buka(); await a.klik('[data-act=fokus-mulai]'); await mulai(a, 'mini');
  for (const s of ['.nav', '.tombol-tema', '.fokus', '.umpan']) assert.ok(!await a.p.isVisible(s), s);
  assert.equal((await a.simpanan()).fokusAkhir, null);
  await a.p.goBack(); assert.ok(await a.p.isVisible('.nav')); await a.ke('#/hari-ini');
  await a.klik('.ubin-cat .btn'); assert.equal(await a.teks('.posisi'), '1/37');
});
});
