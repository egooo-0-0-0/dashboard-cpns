/* Server kecil di subpath /dashboard-cpns/ (meniru GitHub Pages) dan pembungkus halaman Playwright.
   Setiap skenario gagal otomatis kalau ada error konsol, permintaan 404, atau halaman meluber ke samping. */
const http = require('http');
const fs = require('fs');
const path = require('path');
const test = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '../..');
const JENIS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.pdf': 'application/pdf', '.webmanifest': 'application/manifest+json' };
const AWALAN = '/dashboard-cpns/';

// Tiap skenario memakai konteks browser sendiri, jadi aman dijalankan bersamaan
const bersamaan = (isi) => test.describe('skenario', { concurrency: 3 }, isi);
const HP = { width: 390, height: 844 };
const PC = { width: 1280, height: 800 };
let browser, server, U;

test.before(async () => {
  server = http.createServer((q, s) => {
    let p = decodeURIComponent(q.url.split('?')[0]);
    const file = p.startsWith(AWALAN) && path.join(ROOT, p.slice(AWALAN.length) || 'index.html');
    if (!file || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { s.writeHead(404); return s.end(); }
    s.writeHead(200, { 'content-type': JENIS[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(s);
  });
  await new Promise((ok) => server.listen(0, ok));
  U = `http://localhost:${server.address().port}${AWALAN}`;
  browser = await chromium.launch();
});
test.after(async () => { await browser.close(); server.close(); });

function skenario(nama, opsi, jalan) {
  if (typeof opsi === 'function') { jalan = opsi; opsi = {}; }
  test(nama, { timeout: 60000 }, async () => {
    const { jam, ...konteks } = opsi;
    const c = await browser.newContext({ viewport: HP, serviceWorkers: 'block', ...konteks });
    const p = await c.newPage();
    const error = [];
    p.setDefaultTimeout(6000);
    p.on('pageerror', (e) => error.push(e.message));
    p.on('console', (m) => m.type() === 'error' && error.push(m.text()));
    p.on('response', (r) => r.status() >= 400 && error.push(r.status() + ' ' + r.url()));
    p.on('dialog', (d) => d.accept());
    if (jam) await p.clock.install({ time: new Date(jam) });
    const a = {
      p, c, U,
      // Buka rute; progres (opsional) dipasang dulu di localStorage
      async buka(rute = '', progres) {
        await p.goto(U + (progres ? 'data/ceklis.json' : rute));
        if (progres) { await p.evaluate((s) => localStorage.setItem('skd26', JSON.stringify(s)), progres); await p.goto(U + rute); }
        await p.waitForSelector('#memuat', { state: 'detached' });
      },
      ke: async (rute) => { await p.evaluate((h) => { location.hash = h; }, rute); await p.waitForTimeout(30); },
      klik: (s) => p.locator(s).first().click(),
      teks: (s) => p.locator(s).first().innerText(),
      // Menunggu sampai jumlah elemen sesuai, karena pindah rute baru digambar setelah hashchange
      async jumlah(s, n) {
        const batas = Date.now() + 4000; let k;
        while ((k = await p.locator(s).count()) !== n && Date.now() < batas) await p.waitForTimeout(20);
        assert.equal(k, n, s);
      },
      simpanan: () => p.evaluate(() => JSON.parse(localStorage.getItem('skd26') || '{}')),
      hash: () => p.evaluate(() => location.hash),
      async tidakMeluber(di) {
        const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        assert.ok(o <= 0, `${di} meluber ${o}px`);
      },
      // Kerjakan latihan sampai habis dengan opsi pertama; mengembalikan subtes tiap soal
      async latihan() {
        const tes = [];
        await p.waitForSelector('.op');
        while (await p.locator('.op').count()) {
          tes.push((await a.teks('.label-tes')).split(':')[0]);
          await a.klik('.op');
          await a.klik('[data-act=lanjut-latihan]');
        }
        return tes;
      }
    };
    try { await jalan(a); assert.deepEqual(error, [], 'error di konsol'); } finally { await c.close(); }
  });
}
const data = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'data', f), 'utf8'));
const bank = Object.fromEntries(['twk', 'tiu', 'tkp'].flatMap((f) => { const j = data(`soal-${f}.json`); return j.soal.map((q) => [q.id, { ...q, subtes: j.subtes }]); }));
// Soal sesi tryout tetap: terpisah dari bank latihan, tetapi dinilai dengan cara yang sama
const sesi = [1, 2, 3, 4, 5].map((n) => data(`tryout/sesi-${n}.json`));
sesi.forEach((s) => s.soal.forEach((q) => { bank[q.id] = q; }));
const kunciItem = (it) => { if (it.g) return it.g.kunci; const q = bank[it.r]; return it.p.indexOf(q.skor ? q.skor.indexOf(5) : q.kunci); };
module.exports = { bersamaan, skenario, assert, data, bank, sesi, kunciItem, HP, PC };
