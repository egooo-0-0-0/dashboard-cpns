/* Dashboard CPNS 2026 – S-1 Studi Pembangunan
 * Membaca data/data.json (dibuat scripts/build_data.py) lalu menggambar semuanya di browser.
 */
(function () {
  'use strict';

  // ---------- Format angka & tanggal (gaya Indonesia) ----------
  const nf = d3.formatLocale({ decimal: ',', thousands: '.', grouping: [3], currency: ['Rp', ''] });
  const tf = d3.timeFormatLocale({
    dateTime: '%A, %e %B %Y %H.%M', date: '%d/%m/%Y', time: '%H.%M.%S', periods: ['AM', 'PM'],
    days: ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'],
    shortDays: ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'],
    months: ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'],
    shortMonths: ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
  });
  const F = {
    int: nf.format(',.0f'),
    dec1: nf.format(',.1f'),
    pct1: nf.format('.1%'),
    dayMon: tf.utcFormat('%-d %b'),
    full: tf.utcFormat('%a, %-d %b %Y · %H.%M WIB')
  };

  const DEADLINE = Date.UTC(2026, 11, 21);   // batas pendaftaran SSCASN
  const DEADLINE_TEXT = '21 Des 2026';
  const UPDATE_LATE = 17 * 60 + 45;           // lewat 17.45 WIB tanpa data hari ini = peringatan
  const DEFAULT_PROV = 'Jawa Timur';

  const num = (v) => {
    if (v == null || v === '') return null;
    if (typeof v === 'number') return isFinite(v) ? v : null;
    const s = String(v).trim();
    const n = parseFloat(/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s) ? s.replace(/\./g, '').replace(',', '.') : s.replace(',', '.'));
    return isFinite(n) ? n : null;
  };
  const parseT = (v) => {
    if (!v) return null;
    const s = String(v);
    const d = new Date(/(Z|[+-]\d\d:?\d\d)$/.test(s) ? s : (s.length <= 10 ? s + 'T00:00:00Z' : s + 'Z'));
    return isNaN(d) ? null : d;
  };
  const nowWIB = () => new Date(Date.now() + 7 * 3600e3);
  const sign = (v, f) => (v > 0 ? '+' : v < 0 ? '-' : '') + f(Math.abs(v));
  const trunc = (s, n) => { s = s == null ? '' : String(s); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };
  const stKey = (v) => { const s = String(v == null ? '' : v).trim().toLowerCase(); return s === 'ya' ? 'ya' : s === 'mirip' ? 'mirip' : 'lainnya'; };
  // Kunci satu baris formasi; harus sama dengan formasi_key() di scripts/build_data.py.
  const fkey = (r) => ['Instansi', 'Jabatan', 'Catatan'].map((k) => String(r[k] == null ? '' : r[k]).replace(/\s+/g, ' ').trim().toLowerCase()).join('|');
  const cat = (v) => { const s = String(v == null ? '' : v).trim().toLowerCase(); return s === 'ya' ? 'ya' : s.includes('mirip') ? 'mirip' : s.includes('belum') ? 'belum' : 'tidak'; };
  const CAT_COLOR = { ya: 'var(--ok)', mirip: 'var(--warn)', belum: 'var(--c0)', tidak: 'var(--chart-muted)' };
  const KEK_COLOR = { historis: 'var(--c0)', perkiraan: 'var(--c1)', sementara: 'var(--chart-muted)' };
  const STACK = [['Umum', 'var(--c0)'], ['Lulusan terbaik', 'var(--c1)'], ['Putra/putri Papua', 'var(--c2)']];

  function fmt(kind, v) {
    if (v == null || v === '' || (typeof v === 'number' && !isFinite(v))) return '—';
    if (kind === 'text') return String(v);
    if (kind === 'full' || kind === 'dayMon') { const t = parseT(v); return t ? F[kind](t) : String(v); }
    const n = num(v); if (n == null) return String(v);
    if (kind === 'pct1') return F.pct1(n);
    if (kind === 'dec1') return F.dec1(n);
    if (kind === 'signed') return sign(n, F.int);
    if (kind === 'signedPP') return sign(n, F.dec1) + ' poin';
    return F.int(n);
  }

  // ---------- State ----------
  const state = {
    data: null, M: null,
    prov: DEFAULT_PROV, trend: 'kebutuhan', kek: 'all',
    tstatus: 'semua', tinst: '', tq: '', sort: { key: null, dir: 1 },
    newKeys: new Set(), newSince: null
  };
  try { const p = localStorage.getItem('cpns-prov'); if (p) state.prov = p; } catch (e) {}

  // ---------- Hitungan dari data mentah ----------
  function compute(d) {
    const formasi = d.formasi || [], riwayat = d.riwayat || [], bidang = d.bidang || [], keketatan = d.keketatan || [];
    const ya = formasi.filter((r) => stKey(r['Studi Pembangunan?']) === 'ya');
    const mirip = formasi.filter((r) => stKey(r['Studi Pembangunan?']) === 'mirip');
    const groups = new Map();
    ya.forEach((r) => { const k = r.Jabatan + '|' + r.Instansi; const g = groups.get(k) || { jabatan: r.Jabatan, instansi: r.Instansi, kursi: 0 }; g.kursi += num(r.Kuota) || 0; groups.set(k, g); });
    const top = [...groups.values()].sort((a, b) => b.kursi - a.kursi)[0] || null;
    const sum = (rows) => rows.reduce((t, r) => t + (num(r.Kuota) || 0), 0);
    const kpi = {
      formasi_persis: ya.length, kursi_persis: sum(ya), instansi_persis: new Set(ya.map((r) => r.Instansi)).size,
      formasi_mirip: mirip.length, kursi_mirip: sum(mirip),
      top_jabatan: top && top.jabatan, top_instansi: top && top.instansi, top_kursi: top && top.kursi
    };

    // Riwayat cek: bandingkan cek terakhir dengan cek terakhir di hari sebelumnya.
    const day = (t) => String(t).slice(0, 10);
    const cek = riwayat.filter((r) => r['Tanggal cek']).map((r) => ({
      t: String(r['Tanggal cek']), inst: num(r['Instansi sudah tayang']), keb: num(r['Kebutuhan sudah tayang']),
      sp: num(r['Formasi S-1 Studi Pembangunan']), note: r['Yang berubah']
    })).sort((a, b) => (a.t < b.t ? -1 : a.t > b.t ? 1 : 0));
    const lastWith = (k) => cek.filter((c) => c[k] != null).pop() || null;
    const dayBefore = (k, ref) => (ref ? cek.filter((c) => c[k] != null && day(c.t) < day(ref.t)).pop() || null : null);
    const bid = bidang.filter((b) => b.Bidang && String(b.Bidang).trim().toLowerCase() !== 'total');
    const total = bid.reduce((t, b) => t + (num(b['Kuota 2026']) || 0), 0) || null;
    const k = lastWith('keb'), kp = dayBefore('keb', k), s = lastWith('sp'), sp = dayBefore('sp', s);
    const belum = bid.filter((b) => /belum tayang/i.test(String(b['S-1 Studi Pembangunan?'] || '')));
    const tayang = {
      cek: cek, terakhir_cek: cek.length ? cek[cek.length - 1].t : null,
      kebutuhan: k && k.keb, instansi: k && k.inst, total_kuota: total,
      persen_tayang: k && total ? k.keb / total : null,
      prev_cek: kp && kp.t, delta_kebutuhan: k && kp ? k.keb - kp.keb : null,
      delta_persen_poin: k && kp && total ? ((k.keb - kp.keb) / total) * 100 : null,
      formasi_sp: s && s.sp, prev_cek_sp: sp && sp.t, delta_formasi_sp: s && sp ? s.sp - sp.sp : null,
      bidang_belum_tayang: belum.length ? belum.map((b) => String(b.Bidang)).join(', ') : null,
      kuota_belum_tayang: belum.length ? belum.reduce((t, b) => t + (num(b['Kuota 2026']) || 0), 0) : null
    };

    // Kursi per provinsi dari catatan "... Prov. <Nama> · <Jalur> · ..."
    const pm = new Map();
    ya.forEach((r) => {
      const hit = String(r.Catatan || '').match(/Prov\.\s*([^·]+?)\s*·\s*([^·]*)/);
      if (!hit) return;
      const prov = hit[1].trim(), seg = hit[2];
      const jalur = /terbaik/i.test(seg) ? 'Lulusan terbaik' : /putra|putri/i.test(seg) ? 'Putra/putri Papua' : 'Umum';
      const o = pm.get(prov) || { Provinsi: prov, 'Umum': 0, 'Lulusan terbaik': 0, 'Putra/putri Papua': 0, Total: 0 };
      o[jalur] += num(r.Kuota) || 0; o.Total += num(r.Kuota) || 0; pm.set(prov, o);
    });
    const perProv = [...pm.values()].sort((a, b) => b.Total - a.Total || a.Provinsi.localeCompare(b.Provinsi, 'id'));

    // Ringkasan keketatan
    const nm = (r) => String(r['Instansi / lingkup'] == null ? '' : r['Instansi / lingkup']);
    const last = (f) => keketatan.filter(f).pop() || null;
    const perk = last((r) => /^nasional/i.test(nm(r)) && /perkiraan/i.test(nm(r)));
    const sem = last((r) => /^nasional/i.test(nm(r)) && /sementara/i.test(nm(r)));
    const bk = last((r) => /bkkbn/i.test(nm(r)));
    const g = (r, key) => (r ? num(r[key]) : null);
    const kek = {
      perkiraan_rasio: g(perk, 'Pelamar per kursi'), sementara_pelamar: g(sem, 'Pelamar'),
      sementara_rasio: g(sem, 'Pelamar per kursi'), bkkbn_rasio: g(bk, 'Pelamar per kursi')
    };

    return { kpi, tayang, perProv, kek, bid };
  }

  function provPick(M) {
    const rows = M.perProv;
    const max = rows.reduce((t, r) => Math.max(t, r.Total), 0);
    const top = rows.filter((r) => r.Total === max).map((r) => r.Provinsi);
    const r = rows.find((x) => x.Provinsi === state.prov) || rows.find((x) => x.Provinsi === DEFAULT_PROV) || rows[0] ||
      { Provinsi: state.prov, 'Umum': 0, 'Lulusan terbaik': 0, 'Putra/putri Papua': 0, Total: 0 };
    return {
      provinsi: r.Provinsi, total: r.Total, umum: r['Umum'], lulusan: r['Lulusan terbaik'],
      peringkat: rows.length ? 1 + rows.filter((x) => x.Total > r.Total).length : null, jumlah: rows.length,
      teratas: top.length ? top.join(' dan ') : null, teratas_kursi: rows.length ? max : null
    };
  }

  function countdown() {
    const now = nowWIB();
    const days = Math.round((DEADLINE - Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())) / 864e5);
    const dl = DEADLINE_TEXT;
    if (days > 1) return { long: 'dalam ' + days + ' hari (' + dl + ')', short: days + ' hari', date: dl };
    if (days === 1) return { long: 'besok (' + dl + ')', short: 'Besok', date: dl };
    if (days === 0) return { long: 'hari ini (' + dl + ')', short: 'Hari ini', date: dl };
    return { long: 'sudah lewat (' + dl + ')', short: 'Sudah tutup', date: dl };
  }

  // ---------- Isi teks & angka ----------
  function fillText() {
    const M = state.M;
    const ctx = { kpi: M.kpi, tayang: M.tayang, kek: M.kek, prov: provPick(M), countdown: countdown() };
    document.querySelectorAll('[data-k]').forEach((el) => {
      const [a, b] = el.getAttribute('data-k').split('.');
      const v = ctx[a] ? ctx[a][b] : null;
      const kind = el.getAttribute('data-fmt') || (typeof v === 'string' && a !== 'tayang' ? 'text' : 'int');
      el.textContent = fmt(kind, v);
      if (el.classList.contains('delta')) {
        el.classList.remove('is-good', 'is-bad');
        const n = num(v); if (n) el.classList.add(n > 0 ? 'is-good' : 'is-bad');
      }
    });
    document.getElementById('tk-belum').hidden = !M.tayang.bidang_belum_tayang;

    // Penanda kesegaran data
    const badge = document.getElementById('badge');
    const t = M.tayang.terakhir_cek;
    badge.className = 'badge';
    const now = nowWIB(), today = now.toISOString().slice(0, 10), mins = now.getUTCHours() * 60 + now.getUTCMinutes();
    if (!t) badge.textContent = '';
    else if (now.getTime() >= DEADLINE + 864e5) badge.textContent = 'Pendaftaran sudah tutup';
    else if (String(t).slice(0, 10) === today) { badge.textContent = 'Data hari ini'; badge.classList.add('is-ok'); }
    else if (mins >= UPDATE_LATE) { badge.textContent = 'Pembaruan hari ini belum masuk'; badge.classList.add('is-warn'); }
    else badge.textContent = 'Pembaruan berikutnya hari ini 17.15';

    const gen = parseT(state.data.generated_at);
    document.getElementById('gen-at').textContent = gen ? F.full(gen) : '—';
    const w = state.data.warnings || [];
    const alert = document.getElementById('alert');
    alert.hidden = !w.length;
    alert.textContent = w.length ? 'Sebagian data belum bisa diperbarui dan memakai salinan sebelumnya: ' + w.join('; ') : '';
  }

  function fillLists() {
    const rows = state.data.ringkasan || [];
    const put = (id, names, from, to) => {
      const dl = document.getElementById(id);
      let pick = rows.filter((r) => names.includes(String(r.Item).trim()) && r.Nilai != null);
      if (!pick.length) pick = rows.filter((r) => r.Baris >= from && r.Baris <= to && r.Nilai != null);
      dl.replaceChildren(...pick.flatMap((r) => {
        const dt = document.createElement('dt'); dt.textContent = r.Item;
        const dd = document.createElement('dd'); dd.textContent = typeof r.Nilai === 'number' ? F.int(r.Nilai) : String(r.Nilai);
        return [dt, dd];
      }));
      if (!pick.length) { const dd = document.createElement('dd'); dd.className = 'msg'; dd.textContent = 'Belum ada data.'; dl.appendChild(dd); }
    };
    put('dl-jadwal', ['Pendaftaran', 'Pengumuman rincian instansi', 'SKD', 'Batas usia', 'Formasi pemda'], 12, 17);
    put('dl-aturan', ['Aturan kunci', 'Nama jabatan yang dicari', 'Preseden 2024', 'Cara cek sendiri'], 18, 999);
  }

  // ---------- Yang baru di tiap pembaruan ----------
  // Tiap cek di Riwayat Cek jadi satu butir. Angkanya dibandingkan dengan cek sebelumnya;
  // rincian baris (formasi baru, bidang berubah, dst.) datang dari data.pembaruan yang dicatat build_data.py.
  function timeline() {
    const cek = state.M.tayang.cek;
    const byCek = new Map();
    (state.data.pembaruan || []).forEach((e) => { const k = e.cek || e.waktu; if (!byCek.has(k)) byCek.set(k, []); byCek.get(k).push(e); });
    const prev = (i, k) => { for (let j = i - 1; j >= 0; j--) if (cek[j][k] != null) return cek[j][k]; return null; };
    const dlt = (c, i, k) => (c[k] != null && prev(i, k) != null ? c[k] - prev(i, k) : null);
    const items = cek.map((c, i) => ({ t: c.t, first: i === 0, d: { sp: dlt(c, i, 'sp'), inst: dlt(c, i, 'inst'), keb: dlt(c, i, 'keb') }, note: c.note, entries: byCek.get(c.t) || [] }));
    const seen = new Set(cek.map((c) => c.t));
    byCek.forEach((es, k) => { if (!seen.has(k)) items.push({ t: k, d: {}, note: null, entries: es }); });
    return items.sort((a, b) => (a.t < b.t ? 1 : a.t > b.t ? -1 : 0));
  }

  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  function updItem(it, latest) {
    const box = el('div', 'upd-item');
    const head = el('div', 'upd-head');
    const t = parseT(it.t);
    head.appendChild(el('span', 'upd-date', t ? F.full(t) : String(it.t)));
    if (latest) head.appendChild(el('span', 'tag', 'Terbaru'));
    box.appendChild(head);

    // Gabungkan semua catatan pembaruan milik cek ini.
    const E = { baru: [], berubah: [], dihapus: [], bidang: [], kekBaru: [], kekUbah: [], ringkas: {} };
    it.entries.forEach((e) => {
      E.baru.push(...(e.formasi_baru || [])); E.berubah.push(...(e.formasi_berubah || [])); E.dihapus.push(...(e.formasi_dihapus || []));
      E.bidang.push(...(e.bidang_berubah || [])); E.kekBaru.push(...(e.keketatan_baru || [])); E.kekUbah.push(...(e.keketatan_berubah || []));
      Object.entries(e.ringkas || {}).forEach(([k, [a, b]]) => { E.ringkas[k] = [k in E.ringkas ? E.ringkas[k][0] : a, b]; });
    });
    const rd = (k) => (E.ringkas[k] && E.ringkas[k][0] != null && E.ringkas[k][1] != null ? E.ringkas[k][1] - E.ringkas[k][0] : null);

    const chips = el('div', 'chips');
    const chip = (v, label) => {
      if (v == null || v === 0) return;
      const c = el('span', 'chip ' + (v > 0 ? 'is-good' : 'is-bad'), sign(v, F.int) + ' ' + label);
      chips.appendChild(c);
    };
    if (it.first) chips.appendChild(el('span', 'chip', 'Cek pertama'));
    chip(it.d.sp != null ? it.d.sp : rd('formasi_persis'), 'formasi persis S-1 SP');
    chip(rd('kursi_persis'), 'kursi persis');
    chip(rd('formasi_mirip'), 'formasi prodi mirip');
    chip(rd('kursi_mirip'), 'kursi prodi mirip');
    chip(it.d.inst != null ? it.d.inst : rd('instansi'), 'instansi tayang');
    chip(it.d.keb != null ? it.d.keb : rd('kebutuhan'), 'kebutuhan tayang');
    if (!chips.children.length) chips.appendChild(el('span', 'chip', 'Tidak ada perubahan angka'));
    box.appendChild(chips);

    // Rincian baris
    const blocks = el('div', 'upd-blocks');
    const block = (title, lines, max) => {
      if (!lines.length) return;
      const b = el('div', 'upd-block'); b.appendChild(el('h3', null, title));
      const ul = el('ul');
      lines.slice(0, max).forEach((l) => ul.appendChild(el('li', null, l)));
      if (lines.length > max) ul.appendChild(el('li', null, '+' + (lines.length - max) + ' lainnya (lihat tabel)'));
      b.appendChild(ul); blocks.appendChild(b);
    };
    const groupRows = (rows) => {
      const g = new Map();
      rows.forEach((r) => { const k = r.Status + '|' + r.Instansi + '|' + r.Jabatan; const o = g.get(k) || { s: r.Status, i: r.Instansi, j: r.Jabatan, n: 0, q: 0 }; o.n++; o.q += num(r.Kuota) || 0; g.set(k, o); });
      return [...g.values()].sort((a, b) => b.q - a.q).map((o) => o.s + ' · ' + (o.i || '—') + ' – ' + (o.j || '—') + ': ' + F.int(o.n) + ' formasi, ' + F.int(o.q) + ' kursi');
    };
    block('Formasi baru', groupRows(E.baru), 6);
    block('Formasi berubah', E.berubah.map((r) => (r.Instansi || '—') + ' – ' + (r.Jabatan || '—') + (r.Catatan ? ' (' + trunc(r.Catatan, 60) + ')' : '') + ': ' + (r.perubahan || []).join('; ')), 6);
    block('Formasi dihapus dari Sheet', groupRows(E.dihapus), 6);
    block('Peta 13 bidang', E.bidang.map((b) => b.Bidang + ': ' + (b.perubahan || []).join('; ')), 6);
    block('Data keketatan', E.kekBaru.map((k) => 'Baru: ' + k['Instansi / lingkup'] + (k.Tahun ? ' (' + F.int(num(k.Tahun)) + ')' : '') + ' – ' +
      (num(k.Pelamar) != null ? F.int(num(k.Pelamar)) + ' pelamar' : 'pelamar belum ada') + (num(k['Pelamar per kursi']) != null ? ', ' + F.dec1(num(k['Pelamar per kursi'])) + ' per kursi' : ''))
      .concat(E.kekUbah.map((k) => k['Instansi / lingkup'] + ': ' + (k.perubahan || []).join('; '))), 6);
    if (blocks.children.length) box.appendChild(blocks);
    if (it.entries.some((e) => e.disusun_ulang)) box.appendChild(el('div', 'k-sub', 'Rincian cek ini disusun ulang dari catatan Riwayat Cek, karena pencatatan otomatis baru dimulai sesudahnya.'));

    const note = it.note || (it.entries.flatMap((e) => (e.catatan || []).map((c) => c.teks)).filter(Boolean).join(' '));
    if (note) {
      if (latest) box.appendChild(el('div', 'upd-note', note));
      else { const d = el('details'); d.appendChild(el('summary', null, 'Catatan cek')); d.appendChild(el('div', 'upd-note', note)); box.appendChild(d); }
    }
    return box;
  }

  function renderUpdates() {
    const items = timeline();
    const latestBox = document.getElementById('upd-latest');
    if (!items.length) { latestBox.replaceChildren(el('div', 'msg', 'Belum ada catatan pembaruan.')); return; }
    latestBox.replaceChildren(updItem(items[0], true));
    const older = items.slice(1);
    document.getElementById('upd-older').hidden = !older.length;
    document.getElementById('upd-older-n').textContent = F.int(older.length);
    document.getElementById('upd-list').replaceChildren(...older.map((it) => updItem(it, false)));
    const cek = state.M.tayang.cek, first = cek.length ? parseT(cek[0].t) : null;
    document.getElementById('upd-count').textContent = F.int(cek.length) + ' kali cek' + (first ? ' sejak ' + F.dayMon(first) : '');
    // Baris yang masuk di pembaruan terakhir ditandai "Baru" di tabel.
    state.newKeys = new Set(items[0].entries.flatMap((e) => (e.formasi_baru || []).map((r) => r.key)));
    state.newSince = items[0].t;
  }

  // ---------- Alat bantu grafik ----------
  function box(el) {
    el.classList.remove('loading');
    el.replaceChildren();
    const tip = document.createElement('div'); tip.className = 'tip'; tip.setAttribute('aria-hidden', 'true');
    el.appendChild(tip);
    return tip;
  }
  function msg(el, text) { el.classList.remove('loading'); const p = document.createElement('div'); p.className = 'msg'; p.textContent = text; el.replaceChildren(p); }
  function showTip(el, tip, ev, lines) {
    tip.replaceChildren(...lines.filter((l) => l && l[1]).map((l) => { const d = document.createElement('div'); d.className = l[0]; d.textContent = l[1]; return d; }));
    tip.style.opacity = '1';
    const r = el.getBoundingClientRect(), tw = tip.offsetWidth, th = tip.offsetHeight;
    let x = ev.clientX - r.left + 14, y = ev.clientY - r.top + 14;
    if (x + tw > el.clientWidth) x = Math.max(0, ev.clientX - r.left - tw - 14);
    if (y + th > el.clientHeight) y = Math.max(0, ev.clientY - r.top - th - 14);
    tip.style.transform = 'translate(' + x + 'px,' + y + 'px)';
  }
  const hideTip = (tip) => { tip.style.opacity = '0'; };
  function textW(svg, strs, cls) {
    const g = svg.append('g').attr('class', cls); let w = 0;
    strs.forEach((s) => { const t = g.append('text').text(s); w = Math.max(w, t.node().getComputedTextLength() || String(s).length * 7); });
    g.remove(); return w;
  }
  function fitText(node, text, maxW) {
    const t = d3.select(node); let s = text; t.text(s);
    while (node.getComputedTextLength() > maxW && s.length > 4) { s = s.slice(0, -2); t.text(s.trimEnd() + '…'); }
  }
  function labelBars(el, items, aria) {
    const tip = box(el);
    const W = Math.max(240, el.clientWidth || 600), rowH = 40, barY = 20, barH = 12;
    const svg = d3.select(el).insert('svg', '.tip').attr('width', W).attr('height', items.length * rowH).attr('role', 'img').attr('aria-label', aria);
    const vw = textW(svg, items.map((d) => d.valueText), 'vlabel') + 10;
    const x = d3.scaleLinear().domain([0, d3.max(items, (d) => d.value) || 1]).range([0, Math.max(40, W - vw)]);
    const g = svg.selectAll('g.row').data(items).join('g').attr('class', 'row').attr('transform', (d, i) => 'translate(0,' + i * rowH + ')');
    g.append('text').attr('class', 'blabel').attr('y', 13).each(function (d) { fitText(this, d.label, W - 2); });
    g.append('rect').attr('class', 'track').attr('y', barY).attr('width', x.range()[1]).attr('height', barH).attr('rx', 3);
    g.append('rect').attr('class', 'bar').attr('y', barY).attr('width', (d) => Math.max(2, x(d.value))).attr('height', barH).attr('rx', 3).style('fill', (d) => d.color);
    g.append('text').attr('class', 'vlabel').attr('x', (d) => Math.max(2, x(d.value)) + 6).attr('y', barY + barH / 2).attr('dy', '0.35em').text((d) => d.valueText);
    g.append('rect').attr('class', 'hit').attr('width', W).attr('height', rowH).style('fill', 'transparent')
      .on('pointerenter pointermove pointerdown', (ev, d) => showTip(el, tip, ev, d.tip)).on('pointerleave', () => hideTip(tip));
  }

  // ---------- Grafik ----------
  function drawProv() {
    const el = document.getElementById('ch-prov');
    const rows = state.M.perProv;
    if (!rows.length) return msg(el, 'Belum ada formasi persis yang tercatat per provinsi.');
    const sel = provPick(state.M).provinsi;
    const tip = box(el);
    const W = Math.max(260, el.clientWidth || 600), rowH = 23;
    const svg = d3.select(el).insert('svg', '.tip').attr('width', W).attr('height', rows.length * rowH + 6).attr('role', 'img')
      .attr('aria-label', 'Batang bertumpuk kursi Penyuluh KB per provinsi; terbanyak ' + rows[0].Provinsi + ' dengan ' + F.int(rows[0].Total) + ' kursi.');
    const lw = Math.min(W * 0.42, textW(svg, rows.map((r) => r.Provinsi), 'plabel') + 12);
    const vw = textW(svg, rows.map((r) => F.int(r.Total)), 'vlabel') + 10;
    const x = d3.scaleLinear().domain([0, d3.max(rows, (r) => r.Total) || 1]).range([0, Math.max(40, W - lw - vw)]);
    const y = d3.scaleBand().domain(rows.map((r) => r.Provinsi)).range([3, 3 + rows.length * rowH]).paddingInner(0.25).paddingOuter(0.1);
    const g = svg.selectAll('g.row').data(rows).join('g').attr('class', 'row').attr('transform', (r) => 'translate(0,' + y(r.Provinsi) + ')');
    g.filter((r) => r.Provinsi === sel).append('rect').attr('class', 'selband').attr('y', -y.step() * 0.125).attr('width', W).attr('height', y.step()).attr('rx', 4);
    g.append('text').attr('class', (r) => 'plabel' + (r.Provinsi === sel ? ' is-sel' : '')).attr('x', lw - 8).attr('y', y.bandwidth() / 2).attr('dy', '0.35em').attr('text-anchor', 'end')
      .each(function (r) { fitText(this, r.Provinsi, lw - 10); });
    STACK.forEach(([k, color], i) => {
      g.append('rect').attr('class', 'bar').attr('x', (r) => lw + x(STACK.slice(0, i).reduce((t, [kk]) => t + (r[kk] || 0), 0)))
        .attr('width', (r) => x(r[k] || 0)).attr('height', y.bandwidth()).style('fill', color);
    });
    g.append('text').attr('class', (r) => 'vlabel' + (r.Provinsi === sel ? ' strong' : '')).attr('x', (r) => lw + x(r.Total) + 6).attr('y', y.bandwidth() / 2).attr('dy', '0.35em').text((r) => F.int(r.Total));
    g.append('rect').attr('class', 'hit').attr('y', -2).attr('width', W).attr('height', y.bandwidth() + 4).style('fill', 'transparent')
      .on('pointerenter pointermove', (ev, r) => showTip(el, tip, ev, [['t-h', r.Provinsi], ['t-v', F.int(r.Total) + ' kursi']].concat(STACK.filter(([k]) => r[k]).map(([k]) => ['t-m', k + ': ' + F.int(r[k])]))))
      .on('pointerleave', () => hideTip(tip))
      .on('click', (ev, r) => setProv(r.Provinsi));
  }

  function drawBidang() {
    const el = document.getElementById('ch-bidang');
    const rows = state.M.bid.map((r) => ({ r, v: num(r['Kuota 2026']) || 0, c: cat(r['S-1 Studi Pembangunan?']) })).sort((a, b) => b.v - a.v);
    if (!rows.length) return msg(el, 'Belum ada data bidang.');
    const sum = d3.sum(rows, (o) => o.v);
    const ket = (r) => {
      const n = num(r['Keketatan acuan (pelamar/kursi)']);
      return n == null ? 'belum ada angka' : F.dec1(n) + ' pelamar/kursi' + (r['Tingkat keketatan'] && r['Tingkat keketatan'] !== '—' ? ' (' + r['Tingkat keketatan'] + ')' : '');
    };
    labelBars(el, rows.map((o) => ({
      label: String(o.r.Bidang), value: o.v, valueText: F.int(o.v), color: CAT_COLOR[o.c],
      tip: [['t-h', String(o.r.Bidang)], ['t-v', 'Kuota ' + F.int(o.v) + (sum ? ' · ' + F.pct1(o.v / sum) + ' dari total' : '')],
        ['t-m', 'S-1 Studi Pembangunan: ' + (o.r['S-1 Studi Pembangunan?'] || '—') + ' · Peluang: ' + (o.r['Peluang buat kamu'] || '—')],
        ['t-m', 'Keketatan acuan: ' + ket(o.r)], ['t-m', 'Instansi: ' + (o.r.Instansi || '—')]]
    })), 'Batang kuota CPNS 2026 per bidang; terbesar ' + rows[0].r.Bidang + ' dengan ' + F.int(rows[0].v) + ' kursi.');
  }

  function drawKek() {
    const el = document.getElementById('ch-kek');
    const f = state.kek;
    const rows = (state.data.keketatan || []).map((r) => {
      const name = String(r['Instansi / lingkup'] || '—'), th = num(r.Tahun);
      return { r, name, th, v: num(r['Pelamar per kursi']), g: th === 2026 ? (/sementara/i.test(name) ? 'sementara' : 'perkiraan') : 'historis' };
    }).filter((o) => o.v != null && (f === 'all' || String(o.th) === f)).sort((a, b) => b.v - a.v);
    if (!rows.length) return msg(el, 'Tidak ada angka keketatan untuk pilihan ini.');
    const n = (v) => (num(v) == null ? '—' : F.int(num(v)));
    labelBars(el, rows.map((o) => ({
      label: o.name + (o.th ? ' · ' + o.th : ''), value: o.v, valueText: F.dec1(o.v), color: KEK_COLOR[o.g],
      tip: [['t-h', o.name], ['t-v', F.dec1(o.v) + ' pelamar per kursi'], ['t-m', 'Kursi ' + n(o.r.Formasi) + ' · Pelamar ' + n(o.r.Pelamar) + (o.th ? ' · ' + o.th : '')],
        ['t-m', trunc(o.r.Catatan, 220)], ['t-m', o.r.Sumber ? 'Sumber: ' + o.r.Sumber : '']]
    })), 'Batang pelamar per kursi; tertinggi ' + rows[0].name + ' dengan ' + F.dec1(rows[0].v) + '.');
  }

  const TREND = {
    kebutuhan: { key: 'keb', label: 'Kebutuhan tayang' },
    instansi: { key: 'inst', label: 'Instansi tayang' },
    sp: { key: 'sp', label: 'Formasi S-1 Studi Pembangunan' }
  };
  function drawTrend() {
    const el = document.getElementById('ch-tren');
    const M = TREND[state.trend] || TREND.kebutuhan;
    const pts = state.M.tayang.cek.map((c) => ({ t: parseT(c.t), v: c[M.key], note: c.note })).filter((p) => p.t && p.v != null).sort((a, b) => a.t - b.t);
    if (!pts.length) return msg(el, 'Belum ada catatan cek yang memuat angka ini.');
    const total = state.trend === 'kebutuhan' ? state.M.tayang.total_kuota : null;
    const tip = box(el);
    const W = Math.max(260, el.clientWidth || 600), H = 250;
    const svg = d3.select(el).insert('svg', '.tip').attr('width', W).attr('height', H).attr('role', 'img');
    const y = d3.scaleLinear().domain([0, Math.max(d3.max(pts, (p) => p.v), total || 0) || 1]).nice();
    const yt = y.ticks(4).filter((t) => Number.isInteger(t));
    const m = { t: 20, r: 12, b: 28, l: textW(svg, yt.map(F.int), 'axis') + 12 };
    y.range([H - m.b, m.t]);
    const d0 = d3.utcDay.floor(pts[0].t), d1 = d3.utcDay.ceil(new Date(+pts[pts.length - 1].t + 1));
    const x = d3.scaleUtc().domain([d0, d1]).range([m.l, W - m.r]);
    const days = d3.utcDay.range(d0, d1);
    const step = Math.max(1, Math.ceil(days.length / Math.max(2, Math.floor((W - m.l - m.r) / 70))));
    svg.append('g').attr('class', 'gridl').attr('transform', 'translate(' + m.l + ',0)').call(d3.axisLeft(y).tickValues(yt).tickSize(-(W - m.l - m.r)).tickFormat(''));
    svg.append('g').attr('class', 'gridl').selectAll('line').data(days.slice(1)).join('line').attr('x1', (t) => x(t)).attr('x2', (t) => x(t)).attr('y1', m.t).attr('y2', H - m.b);
    svg.append('g').attr('class', 'axis').attr('transform', 'translate(' + m.l + ',0)').call(d3.axisLeft(y).tickValues(yt).tickFormat(F.int).tickSize(0).tickPadding(8)).call((g) => g.select('.domain').remove());
    svg.append('g').attr('class', 'axis').attr('transform', 'translate(0,' + (H - m.b) + ')')
      .call(d3.axisBottom(x).tickValues(days.filter((t, i) => i % step === 0).map((t) => d3.utcHour.offset(t, 12))).tickFormat(F.dayMon).tickSize(0).tickPadding(10));
    if (total) {
      svg.append('line').attr('class', 'ref').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(total)).attr('y2', y(total));
      svg.append('text').attr('class', 'reflabel').attr('x', m.l + 6).attr('y', y(total) - 6).text('Total kuota ' + F.int(total));
    }
    svg.append('path').datum(pts).attr('fill', 'none').attr('stroke-width', 2).style('stroke', 'var(--c0)').attr('d', d3.line().x((p) => x(p.t)).y((p) => y(p.v)));
    svg.append('g').selectAll('circle').data(pts).join('circle').attr('cx', (p) => x(p.t)).attr('cy', (p) => y(p.v)).attr('r', 3.5)
      .style('fill', 'var(--c0)').style('stroke', 'var(--panel)').attr('stroke-width', 1.5);
    const L = pts[pts.length - 1];
    svg.append('text').attr('class', 'vlabel strong').attr('x', x(L.t) - 6).attr('y', Math.max(12, y(L.v) - 10)).attr('text-anchor', 'end').text(F.int(L.v));
    const focus = svg.append('g').style('display', 'none');
    focus.append('line').attr('class', 'focus').attr('y1', m.t).attr('y2', H - m.b);
    focus.append('circle').attr('r', 5.5).style('fill', 'none').style('stroke', 'var(--c0)').attr('stroke-width', 2);
    svg.append('rect').attr('class', 'hit').attr('x', m.l).attr('width', Math.max(0, W - m.l - m.r)).attr('height', H - m.b).style('fill', 'transparent')
      .on('pointermove pointerdown', function (ev) {
        const tx = x.invert(d3.pointer(ev, svg.node())[0]);
        let b = pts[0]; pts.forEach((p) => { if (Math.abs(p.t - tx) < Math.abs(b.t - tx)) b = p; });
        focus.style('display', null); focus.select('line').attr('x1', x(b.t)).attr('x2', x(b.t)); focus.select('circle').attr('cx', x(b.t)).attr('cy', y(b.v));
        showTip(el, tip, ev, [['t-h', F.full(b.t)], ['t-v', M.label + ': ' + F.int(b.v) + (total ? ' (' + F.pct1(b.v / total) + ' dari total)' : '')], ['t-m', trunc(b.note, 220)]]);
      })
      .on('pointerleave', () => { focus.style('display', 'none'); hideTip(tip); });
    svg.attr('aria-label', 'Grafik garis ' + M.label + ' per pengecekan: ' + F.int(pts[0].v) + ' pada ' + F.dayMon(pts[0].t) + ', lalu ' + F.int(L.v) + ' pada ' + F.dayMon(L.t) + '.');
  }

  // ---------- Tabel ----------
  function filterRows(rows) {
    const q = state.tq.trim().toLowerCase();
    return rows.filter((r) => (state.tstatus === 'semua' || (state.tstatus === 'baru' ? state.newKeys.has(fkey(r)) : stKey(r['Studi Pembangunan?']) === state.tstatus)) &&
      (!state.tinst || r.Instansi === state.tinst) &&
      (!q || Object.keys(r).some((k) => k !== 'Baris' && r[k] != null && String(r[k]).toLowerCase().includes(q))));
  }
  function sortRows(rows) {
    const rank = { ya: 0, mirip: 1, lainnya: 2 }, s = state.sort;
    if (!s.key) return rows.sort((a, b) => rank[stKey(a['Studi Pembangunan?'])] - rank[stKey(b['Studi Pembangunan?'])] || (num(b.Kuota) || 0) - (num(a.Kuota) || 0));
    const gaji = (v) => { const n = num(String(v == null ? '' : v).split(/[–-]/)[0]); return n == null ? -1 : n; };
    const val = (r) => s.key === 'Studi Pembangunan?' ? rank[stKey(r[s.key])] : s.key === 'Kuota' ? (num(r.Kuota) == null ? -1 : num(r.Kuota))
      : s.key === 'Gaji/bulan (Rp juta)' ? gaji(r[s.key]) : String(r[s.key] == null ? '' : r[s.key]).toLowerCase();
    return rows.sort((a, b) => { const x = val(a), y = val(b); return (x < y ? -1 : x > y ? 1 : 0) * s.dir; });
  }
  function drawTable() {
    const tb = document.getElementById('tbody');
    const all = state.data.formasi || [];
    const rows = sortRows(filterRows(all));
    document.getElementById('cnt-rows').textContent = F.int(rows.length);
    document.getElementById('cnt-all').textContent = F.int(all.length);
    document.getElementById('cnt-kursi').textContent = F.int(rows.reduce((t, r) => t + (num(r.Kuota) || 0), 0));
    if (!rows.length) {
      const tr = document.createElement('tr'), td = document.createElement('td');
      td.colSpan = 7; td.className = 'msg';
      td.textContent = state.tstatus === 'baru' && !state.newKeys.size ? 'Tidak ada formasi baru di pembaruan terakhir.' : 'Tidak ada formasi yang cocok dengan filter ini.';
      tr.appendChild(td); tb.replaceChildren(tr); return;
    }
    const lab = { ya: 'Persis', mirip: 'Mirip', lainnya: 'Lainnya' };
    tb.replaceChildren(...rows.map((r) => {
      const tr = document.createElement('tr');
      const td = (txt, cls) => { const c = document.createElement('td'); if (cls) c.className = cls; c.textContent = txt == null || txt === '' ? '—' : String(txt); tr.appendChild(c); };
      const k = stKey(r['Studi Pembangunan?']);
      const sc = document.createElement('td'), pill = document.createElement('span');
      pill.className = 'pill is-' + k; pill.textContent = lab[k]; sc.appendChild(pill);
      if (state.newKeys.has(fkey(r))) { const nb = document.createElement('span'); nb.className = 'pill is-baru'; nb.textContent = 'Baru'; sc.appendChild(nb); }
      tr.appendChild(sc);
      const q = num(r.Kuota);
      td(r.Instansi, 'mid'); td(r.Jabatan, 'mid'); td(q == null ? null : F.int(q), 'num'); td(r['Gaji/bulan (Rp juta)']);
      td(r['Jurusan terdekat yang tercantum'], 'wide'); td(r.Catatan, 'wide');
      return tr;
    }));
  }

  // ---------- Kontrol ----------
  function fillSelects() {
    const sp = document.getElementById('sel-prov');
    const provs = state.M.perProv.map((r) => r.Provinsi).sort((a, b) => a.localeCompare(b, 'id'));
    sp.replaceChildren(...provs.map((n) => new Option(n, n)));
    sp.value = provPick(state.M).provinsi;
    const si = document.getElementById('sel-inst');
    const insts = [...new Set((state.data.formasi || []).map((r) => r.Instansi).filter(Boolean).map(String))].sort((a, b) => a.localeCompare(b, 'id'));
    si.replaceChildren(new Option('Semua instansi', ''), ...insts.map((n) => new Option(n, n)));
    si.value = state.tinst;
  }
  function setProv(p) {
    state.prov = p;
    try { localStorage.setItem('cpns-prov', p); } catch (e) {}
    document.getElementById('sel-prov').value = p;
    fillText(); drawProv();
  }
  function bindControls() {
    document.getElementById('sel-prov').addEventListener('change', (e) => setProv(e.target.value));
    document.getElementById('sel-inst').addEventListener('change', (e) => { state.tinst = e.target.value; drawTable(); });
    let timer = null;
    document.getElementById('tbl-q').addEventListener('input', (e) => { clearTimeout(timer); timer = setTimeout(() => { state.tq = e.target.value; drawTable(); }, 180); });
    document.querySelectorAll('.seg[data-seg]').forEach((seg) => {
      const kind = seg.getAttribute('data-seg'), btns = seg.querySelectorAll('button[data-v]');
      btns.forEach((b) => b.addEventListener('click', () => {
        btns.forEach((o) => o.setAttribute('aria-pressed', String(o === b)));
        const v = b.getAttribute('data-v');
        if (kind === 'trend') { state.trend = v; drawTrend(); }
        else if (kind === 'kek') { state.kek = v; drawKek(); }
        else if (kind === 'tstatus') { state.tstatus = v; drawTable(); }
      }));
    });
    document.querySelectorAll('#tbl th[data-field]').forEach((th) => {
      const go = () => {
        const key = th.getAttribute('data-field'), s = state.sort;
        if (s.key === key) s.dir = -s.dir; else { s.key = key; s.dir = key === 'Kuota' || key === 'Gaji/bulan (Rp juta)' ? -1 : 1; }
        document.querySelectorAll('#tbl th[data-field]').forEach((h) => h.setAttribute('aria-sort', h === th ? (s.dir > 0 ? 'ascending' : 'descending') : 'none'));
        drawTable();
      };
      th.addEventListener('click', go);
      th.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    });

    // Tema terang/gelap
    const themeBtn = document.getElementById('btn-theme');
    const label = { auto: 'Tema: otomatis', light: 'Tema: terang', dark: 'Tema: gelap' };
    let theme = document.documentElement.getAttribute('data-theme') || 'auto';
    themeBtn.textContent = label[theme];
    themeBtn.addEventListener('click', () => {
      theme = theme === 'auto' ? 'light' : theme === 'light' ? 'dark' : 'auto';
      if (theme === 'auto') document.documentElement.removeAttribute('data-theme'); else document.documentElement.setAttribute('data-theme', theme);
      try { if (theme === 'auto') localStorage.removeItem('cpns-theme'); else localStorage.setItem('cpns-theme', theme); } catch (e) {}
      themeBtn.textContent = label[theme];
    });

    // Salin link
    document.getElementById('btn-share').addEventListener('click', async () => {
      const url = location.href.split('#')[0];
      try { await navigator.clipboard.writeText(url); toast('Link tersalin'); }
      catch (e) { toast(url); }
    });
  }
  function toast(text) {
    const t = document.getElementById('toast');
    t.textContent = text; t.classList.add('show');
    clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 2200);
  }

  // ---------- Jalankan ----------
  function drawCharts() {
    const safe = (fn, id, what) => { try { fn(); } catch (e) { console.error(e); msg(document.getElementById(id), what + ' gagal digambar.'); } };
    safe(drawProv, 'ch-prov', 'Grafik provinsi');
    safe(drawBidang, 'ch-bidang', 'Grafik bidang');
    safe(drawTrend, 'ch-tren', 'Grafik tren');
    safe(drawKek, 'ch-kek', 'Grafik keketatan');
  }

  async function init() {
    bindControls();
    let data;
    try {
      const res = await fetch('data/data.json?t=' + Date.now(), { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      data = await res.json();
    } catch (e) {
      const alert = document.getElementById('alert');
      alert.hidden = false; alert.textContent = 'Data gagal dimuat (' + e.message + '). Coba muat ulang halaman sebentar lagi.';
      ['ch-prov', 'ch-bidang', 'ch-tren', 'ch-kek'].forEach((id) => msg(document.getElementById(id), 'Data belum tersedia.'));
      document.getElementById('tbody').innerHTML = '<tr><td colspan="7" class="msg">Data belum tersedia.</td></tr>';
      return;
    }
    state.data = data;
    state.M = compute(data);
    fillText(); fillLists(); fillSelects();
    try { renderUpdates(); } catch (e) { console.error(e); document.getElementById('upd-latest').replaceChildren(el('div', 'msg', 'Catatan pembaruan gagal ditampilkan.')); }
    drawCharts(); drawTable();

    let lastW = 0, rt = null;
    window.addEventListener('resize', () => {
      clearTimeout(rt);
      rt = setTimeout(() => { const w = document.querySelector('.wrap').clientWidth; if (w !== lastW) { lastW = w; drawCharts(); } }, 150);
    });
    // Perbarui penanda waktu tiap menit (hitung mundur & status kesegaran).
    setInterval(fillText, 60e3);
  }

  init();
})();
