/* Jembatan ke APK Android: window.SkdAndroid disediakan oleh MainActivity.java */
const { bersamaan, skenario, assert } = require('./bantu');

const pasang = (a) => a.p.addInitScript(() => {
  window.panggil = [];
  const catat = (n) => (...x) => { window.panggil.push([n, ...x]); };
  window.SkdAndroid = { ekspor: catat('ekspor'), bukaBuku: catat('bukaBuku'), warna: catat('warna') };
});
const panggilan = (a, n) => a.p.evaluate((x) => window.panggil.filter((p) => p[0] === x), n);

bersamaan(() => {
  skenario('di APK: ekspor, buku, dan warna bilah lewat Android', async (a) => {
    await pasang(a);
    await a.buka('#/progres');
    assert.deepEqual((await panggilan(a, 'warna')).at(-1), ['warna', '#F3EBDA']);
    await a.klik('[data-act=ganti-tema]');
    assert.deepEqual((await panggilan(a, 'warna')).at(-1), ['warna', '#1F1C18']);
    assert.match(await a.teks('#isi'), /hanya tersimpan di app ini/);
    await a.klik('[data-act=ekspor]');
    const [[, nama, isi]] = await panggilan(a, 'ekspor');
    assert.match(nama, /^progres-skd-\d{4}-\d\d-\d\d\.json$/);
    assert.equal(JSON.parse(isi).set.tema, 'gelap');
    await a.ke('#/materi');
    await a.klik('[data-act=buka-buku]');
    assert.equal((await panggilan(a, 'bukaBuku')).length, 1);
  });

  skenario('di APK: tombol kembali menutup dialog, lalu mundur, lalu keluar', async (a) => {
    await pasang(a);
    await a.buka('#/hari-ini');
    const kembali = () => a.p.evaluate(() => window.skdKembali());
    assert.equal(await kembali(), 'keluar');
    await a.ke('#/soal/tryout');
    assert.equal(await kembali(), 'mundur');
    await a.p.evaluate(() => document.getElementById('dlg-zoom').showModal());
    assert.equal(await kembali(), 'dialog');
    await a.jumlah('dialog[open]', 0);
  });

  skenario('di browser: buku tetap diunduh dan teksnya menyebut browser', async (a) => {
    await a.buka('#/materi');
    await a.jumlah('a[download][href$=".pdf"]', 1);
    await a.ke('#/progres');
    assert.match(await a.teks('#isi'), /hanya tersimpan di browser ini/);
  });
});
