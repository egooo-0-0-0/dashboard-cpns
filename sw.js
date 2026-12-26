/* Service worker: simpan semua file app supaya bisa dipakai offline.
   Ganti VERSI setiap kali isi app berubah. */
var VERSI = 'skd26-v10';
var FILE = [
  './', 'index.html', 'manifest.webmanifest',
  'assets/app.css', 'assets/app.js', 'assets/skd.js', 'assets/gen.js', 'assets/ikon.svg', 'assets/ikon-192.png',
  'assets/fonts/atkinson-hyperlegible-next-latin-400-normal.woff2',
  'assets/fonts/atkinson-hyperlegible-next-latin-400-italic.woff2',
  'assets/fonts/atkinson-hyperlegible-next-latin-600-normal.woff2',
  'assets/fonts/atkinson-hyperlegible-next-latin-700-normal.woff2',
  'assets/fonts/atkinson-hyperlegible-mono-latin-400-normal.woff2',
  'assets/fonts/atkinson-hyperlegible-mono-latin-600-normal.woff2',
  'data/soal-twk.json', 'data/soal-tiu.json', 'data/soal-tkp.json',
  'data/materi.json', 'data/kartu.json', 'data/rencana.json', 'data/ceklis.json',
  'data/tryout/indeks.json', 'data/tryout/sesi-1.json', 'data/tryout/sesi-2.json', 'data/tryout/sesi-3.json',
  'data/tryout/sesi-4.json', 'data/tryout/sesi-5.json',
  'buku/Buku-Materi-SKD-2026.pdf'
];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSI).then(function (c) { return c.addAll(FILE); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== VERSI; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
/* Jaringan dulu supaya materi terbaru langsung masuk; kalau offline, pakai simpanan. */
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request).then(function (r) {
      if (r && r.ok) { var salin = r.clone(); caches.open(VERSI).then(function (c) { c.put(e.request, salin); }); }
      return r;
    }).catch(function () {
      return caches.match(e.request, { ignoreSearch: true }).then(function (m) { return m || caches.match('index.html'); });
    })
  );
});
