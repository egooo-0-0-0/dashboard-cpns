/* "Build" untuk situs statis: pastikan semua file yang dirujuk ada, path-nya relatif (aman di subpath GitHub Pages),
   dan daftar simpan offline di sw.js lengkap. Jalankan: npm run build */
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const baca = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const salah = [];
const rujukan = [];
const catat = (dari, url) => {
  if (/^(https?:|data:|#|mailto:)/.test(url)) return;
  if (url.startsWith('/')) salah.push(`${dari}: path absolut "${url}" rusak di subpath GitHub Pages`);
  const file = url.replace(/[?#].*$/, '').replace(/^\.\//, '');
  rujukan.push(file);
  if (file && !fs.existsSync(path.join(ROOT, path.dirname(dari) === 'assets' && dari.endsWith('.css') ? 'assets' : '', file))) salah.push(`${dari}: "${url}" tidak ada`);
};

for (const m of baca('index.html').matchAll(/(?:src|href)="([^"]+)"/g)) catat('index.html', m[1]);
for (const m of baca('assets/app.css').matchAll(/url\('([^']+)'\)/g)) catat('assets/app.css', m[1]);
for (const m of baca('assets/app.js').matchAll(/ambil\('([^']+)'\)|href="((?!'|#)[^"]+)"/g)) catat('assets/app.js', m[1] || m[2]);
const man = JSON.parse(baca('manifest.webmanifest'));
[man.start_url, man.scope, ...man.icons.map((i) => i.src)].forEach((u) => catat('manifest.webmanifest', u));
for (const f of fs.readdirSync(path.join(ROOT, 'data'), { recursive: true })) if (f.endsWith('.json')) JSON.parse(baca('data/' + f));

const simpan = new Set([...baca('sw.js').match(/var FILE = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]));
simpan.forEach((f) => catat('sw.js', f));
for (const m of baca('assets/app.js').matchAll(/ambil\('([^']+)'\)/g)) if (!simpan.has(m[1])) salah.push(`sw.js: ${m[1]} belum masuk daftar offline`);
for (const m of baca('index.html').matchAll(/(?:script src|stylesheet" href)="([^"]+)"/g)) if (!simpan.has(m[1])) salah.push(`sw.js: ${m[1]} belum masuk daftar offline`);

if (salah.length) { console.error(salah.join('\n')); process.exit(1); }
console.log(`OK: ${new Set(rujukan).size} file dirujuk, semua ada dan relatif.`);
