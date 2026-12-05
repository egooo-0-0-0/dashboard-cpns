/* Halaman Detail formasi & tugas jabatan
 * Membaca data/data.json (formasi) dan data/jobdesk.json (ringkasan tugas jabatan).
 * Klik formasi → detail lengkap di panel kanan (desktop) atau lembar layar penuh (HP).
 * Tautan langsung: formasi.html#f=<id>, id = hash dari Instansi|Jabatan|Catatan.
 */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  const num = (v) => {
    if (v == null || v === '') return null;
    if (typeof v === 'number') return isFinite(v) ? v : null;
    const s = String(v).trim();
    const n = parseFloat(/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s) ? s.replace(/\./g, '').replace(',', '.') : s.replace(',', '.'));
    return isFinite(n) ? n : null;
  };
  const fint = (n) => (n == null ? '—' : Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.'));
  const norm = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().toLowerCase();
  const stKey = (v) => { const s = norm(v); return s === 'ya' ? 'ya' : s === 'mirip' ? 'mirip' : 'lainnya'; };
  const ST_LABEL = { ya: 'Persis', mirip: 'Mirip', lainnya: 'Lainnya' };
  // Kunci baris sama dengan formasi_key() di scripts/build_data.py; id pendek = FNV-1a 32-bit.
  const fkey = (r) => ['Instansi', 'Jabatan', 'Catatan'].map((k) => norm(r[k])).join('|');
  const fid = (r) => { let h = 0x811c9dc5; const s = fkey(r); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(36); };
  const isMobile = () => window.matchMedia('(max-width: 1023px)').matches;

  const JALUR_RX = /^(umum|lulusan terbaik|putra\/putri papua|penyandang disabilitas|disabilitas|cumlaude|diaspora)$/i;
  // Pecah catatan "Unit Prov. X · Jalur · syarat" jadi bagian yang bisa dibaca.
  function parseCatatan(cat) {
    const c = String(cat || '').trim();
    const parts = c ? c.split('·').map((t) => t.trim()).filter(Boolean) : [];
    const prov = (c.match(/Prov\.\s*([^·]+?)\s*(·|$)/) || [])[1] || null;
    let unit = null, jalur = null, syarat = [];
    if (parts.length >= 2 && (prov || JALUR_RX.test(parts[1]))) {
      unit = parts[0]; jalur = parts[1]; syarat = parts.slice(2);
    } else if (parts.length >= 2) {
      unit = parts[0]; syarat = parts.slice(1);
    } else if (parts.length === 1) {
      syarat = parts;
    }
    return { prov: prov && prov.trim(), unit, jalur, syarat: syarat.join('; ') };
  }
  const shortUnit = (u) => String(u || '').replace(/^Direktorat Jenderal/, 'Ditjen').replace(/^Sekretariat Jenderal/, 'Setjen');

  const state = { rows: [], byId: new Map(), jobs: null, jobsMeta: null, newKeys: new Set(), status: 'persismirip', inst: '', q: '', sel: null, pushed: false, order: [] };

  // ================= Tema =================
  function bindTheme() {
    const btns = $('seg-theme').querySelectorAll('button[data-theme]');
    const cur = document.documentElement.getAttribute('data-theme') || 'auto';
    btns.forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute('data-theme') === cur)));
    btns.forEach((b) => b.addEventListener('click', () => {
      const t = b.getAttribute('data-theme');
      if (t === 'auto') document.documentElement.removeAttribute('data-theme'); else document.documentElement.setAttribute('data-theme', t);
      try { if (t === 'auto') localStorage.removeItem('cpns-theme'); else localStorage.setItem('cpns-theme', t); } catch (e) { /* abaikan */ }
      btns.forEach((o) => o.setAttribute('aria-pressed', String(o === b)));
    }));
  }

  // ================= Data =================
  function jobFor(jabatan) {
    if (!state.jobs) return null;
    const base = norm(String(jabatan || '').split(' – ')[0]);
    return state.jobs.get(base) || null;
  }

  function prepare(data, jobs) {
    state.jobsMeta = jobs || null;
    state.jobs = new Map(Object.entries((jobs && jobs.jabatan) || {}).map(([k, v]) => [norm(k), v]));
    // Formasi baru = formasi_baru di catatan pembaruan terakhir.
    const pb = data.pembaruan || [];
    const lastCek = pb.reduce((m, e) => ((e.cek || '') > m ? e.cek || '' : m), '');
    pb.filter((e) => (e.cek || '') === lastCek).forEach((e) => (e.formasi_baru || []).forEach((r) => state.newKeys.add(r.key)));
    state.rows = (data.formasi || []).filter((r) => r.Jabatan && r.Instansi).map((r) => {
      const c = parseCatatan(r.Catatan);
      const o = { r, id: fid(r), st: stKey(r['Studi Pembangunan?']), q: num(r.Kuota), cat: c, baru: state.newKeys.has(fkey(r)) };
      o.lokasi = c.prov || (c.unit ? shortUnit(c.unit.split(' – ')[0]) : null);
      o.search = norm([r.Jabatan, r.Instansi, r.Catatan, r['Jurusan terdekat yang tercantum']].join(' '));
      return o;
    });
    state.rows.forEach((o) => state.byId.set(o.id, o));
    const insts = [...new Set(state.rows.map((o) => String(o.r.Instansi)))].sort((a, b) => a.localeCompare(b, 'id'));
    const sel = $('fx-inst');
    sel.append(...insts.map((n) => new Option(n, n)));
    $('jd-at').textContent = (jobs && jobs.diperbarui) || '—';
  }

  // ================= Daftar =================
  const rank = { ya: 0, mirip: 1, lainnya: 2 };
  function visibleRows() {
    const q = norm(state.q);
    return state.rows.filter((o) =>
      (state.status === 'semua' || (state.status === 'persismirip' ? o.st !== 'lainnya' : o.st === state.status)) &&
      (!state.inst || o.r.Instansi === state.inst) &&
      (!q || q.split(' ').every((w) => o.search.includes(w))));
  }

  function renderList() {
    const box = $('fx-groups');
    const rows = visibleRows();
    const groups = new Map();
    rows.forEach((o) => {
      const k = o.st + '|' + o.r.Instansi + '|' + o.r.Jabatan;
      const g = groups.get(k) || { st: o.st, inst: o.r.Instansi, jab: o.r.Jabatan, items: [], kursi: 0 };
      g.items.push(o); g.kursi += o.q || 0; groups.set(k, g);
    });
    const list = [...groups.values()].sort((a, b) => rank[a.st] - rank[b.st] || b.kursi - a.kursi || String(a.jab).localeCompare(String(b.jab), 'id'));
    $('fx-count').textContent = fint(rows.length) + ' formasi, ' + fint(rows.reduce((t, o) => t + (o.q || 0), 0)) + ' kursi';
    if (!list.length) {
      const p = el('p', 'msg', 'Tidak ada formasi yang cocok. Hapus kata kunci atau pilih "Semua".');
      box.replaceChildren(p); return;
    }
    const filtered = !!(state.q || state.inst);
    const byQ = (a, b) => (b.q || 0) - (a.q || 0) || String(a.lokasi || '').localeCompare(String(b.lokasi || ''), 'id');
    state.order = list.flatMap((g) => g.items.slice().sort(byQ).map((o) => o.id));   // urutan tampil, untuk pilihan awal
    box.replaceChildren(...list.map((g) => {
      const d = el('details', 'fx-group');
      const hasSel = state.sel && g.items.some((o) => o.id === state.sel);
      d.open = g.items.length <= 6 || filtered || hasSel;
      const s = el('summary');
      const head = el('span', 'fx-g-head');
      head.append(el('span', 'fx-g-title', g.jab), el('span', 'fx-g-inst', g.inst));
      const meta = el('span', 'fx-g-meta');
      meta.append(el('span', 'pill is-' + g.st, ST_LABEL[g.st]), el('span', 'fx-g-n', fint(g.items.length) + ' formasi, ' + fint(g.kursi) + ' kursi'));
      s.append(head, meta);
      d.appendChild(s);
      const ul = el('ul', 'fx-items');
      g.items.slice().sort(byQ).forEach((o) => {
        const li = el('li');
        const b = el('button', 'fx-item');
        b.type = 'button';
        b.dataset.id = o.id;
        if (o.id === state.sel) b.setAttribute('aria-current', 'true');
        const main = el('span', 'fx-i-main');
        main.append(el('span', 'fx-i-loc', o.lokasi || (o.cat.syarat ? 'Unit tidak disebut' : 'Lokasi tidak disebut')));
        const sub = [o.cat.jalur, o.cat.prov && o.cat.unit ? shortUnit(o.cat.unit.replace(/\s*Prov\..*$/, '')) : null].filter(Boolean).join(', ');
        if (sub) main.append(el('span', 'fx-i-sub', sub));
        const side = el('span', 'fx-i-side');
        if (o.baru) side.append(el('span', 'pill is-baru', 'Baru'));
        side.append(el('span', 'fx-i-q', o.q == null ? '—' : fint(o.q) + ' kursi'));
        b.append(main, side);
        b.addEventListener('click', () => openFormasi(o.id, true));
        li.appendChild(b); ul.appendChild(li);
      });
      d.appendChild(ul);
      return d;
    }));
  }

  // ================= Detail =================
  function fact(dl, label, value, cls) {
    if (value == null || value === '') return;
    dl.append(el('dt', null, label));
    const dd = el('dd', cls || null);
    if (value instanceof Node) dd.appendChild(value); else dd.textContent = value;
    dl.append(dd);
  }

  function renderDetail(o) {
    const box = $('fx-detail');
    if (!o) { box.replaceChildren(el('p', 'fx-empty', 'Pilih formasi di daftar untuk melihat detail dan tugas jabatannya.')); return; }
    const r = o.r, job = jobFor(r.Jabatan), parts = [];

    // Bilah atas lembar detail di HP: tetap terlihat saat digulir.
    const bar = el('div', 'fx-topbar');
    const back = el('button', 'btn fx-back');
    back.type = 'button';
    back.innerHTML = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M10 3.5L5.5 8l4.5 4.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    back.append(document.createTextNode('Daftar formasi'));
    back.addEventListener('click', closeDetail);
    bar.append(back, el('span', 'fx-topbar-t', r.Jabatan));
    parts.push(bar);

    const head = el('div', 'fx-d-head');
    const pills = el('div', 'fx-d-pills');
    pills.append(el('span', 'pill is-' + o.st, o.st === 'ya' ? 'Persis S-1 Studi Pembangunan' : o.st === 'mirip' ? 'Prodi mirip' : 'Tidak mencantumkan Studi Pembangunan'));
    if (o.baru) pills.append(el('span', 'pill is-baru', 'Baru'));
    const h = el('h2', 'fx-d-title', r.Jabatan);
    h.id = 'fx-d-title'; h.tabIndex = -1;
    head.append(pills, h, el('p', 'fx-d-inst', r.Instansi + (o.lokasi ? ', ' + o.lokasi : '')));
    parts.push(head);

    if (o.st === 'mirip') {
      const w = el('p', 'strip strip-warn fx-d-warn');
      w.append(el('span', null, 'Prodi di formasi ini mirip, bukan persis S-1 Studi Pembangunan. SSCASN biasanya hanya menampilkan formasi yang prodinya sama persis dengan ijazah, jadi cek dulu di SSCASN sebelum mengandalkannya.'));
      parts.push(w);
    }

    // Fakta formasi
    const dl = el('dl', 'fx-facts');
    fact(dl, 'Kuota', o.q == null ? 'Belum ada angka' : fint(o.q) + ' kursi', 'mono');
    fact(dl, 'Lokasi / unit', o.cat.unit || (o.cat.prov ? 'Prov. ' + o.cat.prov : null) || 'Tidak disebut di catatan');
    fact(dl, 'Jalur', o.cat.jalur);
    const gaji = r['Gaji/bulan (Rp juta)'];
    fact(dl, 'Gaji per bulan', gaji ? 'Rp ' + gaji + ' juta' : null, 'mono');
    fact(dl, 'Jurusan yang tercantum', r['Jurusan terdekat yang tercantum']);
    fact(dl, 'Syarat dan catatan', o.cat.syarat || null);
    const sec1 = el('section', 'fx-sec');
    sec1.append(el('h3', null, 'Formasi ini'), dl);
    parts.push(sec1);

    // Tugas jabatan
    const sec2 = el('section', 'fx-sec fx-job');
    sec2.append(el('h3', null, 'Tugas jabatan'));
    if (job) {
      if (job.jenis) sec2.append(el('p', 'fx-kind', job.jenis));
      if (job.ringkas) sec2.append(el('p', 'fx-sum', job.ringkas));
      if (job.tugas && job.tugas.length) {
        sec2.append(el('h4', null, job.tugas_judul || 'Gambaran tugas'));
        const ul = el('ul', 'fx-tasks');
        job.tugas.forEach((t) => ul.append(el('li', null, t)));
        sec2.append(ul);
      }
      if (job.catatan) sec2.append(el('p', 'fx-note', job.catatan));
      if (job.dasar && job.dasar.length) {
        const acc = el('details', 'acc');
        acc.append(el('summary', null, 'Dasar aturan dan sumber'));
        const body = el('div', 'acc-body');
        const ul = el('ul', 'fx-src');
        job.dasar.forEach((d) => {
          const li = el('li');
          if (d.url && /^https:\/\//.test(d.url)) { const a = el('a', null, d.judul); a.href = d.url; a.target = '_blank'; a.rel = 'noopener'; li.append(a); }
          else li.textContent = d.judul;
          ul.append(li);
        });
        body.append(ul); acc.append(body); sec2.append(acc);
      }
    } else {
      sec2.append(el('p', 'fx-sum', 'Ringkasan tugas untuk jabatan ini belum tersedia. Biasanya ditambahkan saat pembaruan data berikutnya; sementara itu cek uraian jabatan di pengumuman instansi.'));
    }
    parts.push(sec2);

    // Formasi lain untuk jabatan yang sama di instansi yang sama
    const sib = state.rows.filter((x) => x.id !== o.id && x.r.Instansi === r.Instansi && x.r.Jabatan === r.Jabatan);
    if (sib.length) {
      const sec3 = el('section', 'fx-sec');
      sec3.append(el('h3', null, 'Formasi lain untuk jabatan ini di ' + r.Instansi + ' (' + fint(sib.length) + ')'));
      const ul = el('ul', 'fx-sib');
      sib.sort((a, b) => (b.q || 0) - (a.q || 0)).slice(0, 8).forEach((x) => {
        const li = el('li');
        const a = el('a', null, (x.lokasi || 'Lokasi tidak disebut') + (x.cat.jalur ? ', ' + x.cat.jalur : '') + ': ' + (x.q == null ? '—' : fint(x.q) + ' kursi'));
        a.href = '#f=' + x.id;
        li.append(a); ul.append(li);
      });
      sec3.append(ul);
      if (sib.length > 8) sec3.append(el('p', 'fx-note', '+' + (sib.length - 8) + ' formasi lain ada di daftar.'));
      parts.push(sec3);
    }

    const act = el('p', 'fx-act');
    const go = el('a', 'btn', 'Cek formasi ini di SSCASN');
    go.href = 'https://sscasn.bkn.go.id'; go.target = '_blank'; go.rel = 'noopener';
    act.append(go);
    if (state.jobsMeta && state.jobsMeta.catatan_umum) act.append(el('span', 'fx-disc', state.jobsMeta.catatan_umum));
    parts.push(act);

    box.replaceChildren(...parts);
    box.scrollTop = 0;
  }

  // ================= Navigasi (hash) =================
  function markSelected() {
    document.querySelectorAll('.fx-item').forEach((b) => {
      if (b.dataset.id === state.sel) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
    });
  }
  function openFormasi(id, fromClick) {
    if (fromClick) {
      state.pushed = true;
      if (location.hash !== '#f=' + id) { location.hash = 'f=' + id; return; }   // hashchange memanggil fromHash
    }
    fromHash();
  }
  function fromHash() {
    const m = location.hash.match(/^#f=([a-z0-9]+)$/);
    const o = m ? state.byId.get(m[1]) : null;
    if (!o) {
      document.body.classList.remove('fx-open');
      if (!isMobile() && !state.sel && state.order.length) select(state.byId.get(state.order[0]), false);
      return;
    }
    select(o, true);
  }
  function select(o, focus) {
    state.sel = o.id;
    renderDetail(o);
    markSelected();
    let btn = document.querySelector('.fx-item[data-id="' + o.id + '"]');
    if (!btn) { renderList(); btn = document.querySelector('.fx-item[data-id="' + o.id + '"]'); }   // tersaring: tampilkan ulang
    const grp = btn && btn.closest('details');
    if (grp) grp.open = true;   // formasi terpilih selalu terlihat di daftar
    if (isMobile() && focus) {
      document.body.classList.add('fx-open');
    }
    if (focus) { const h = $('fx-d-title'); if (h) h.focus({ preventScroll: !isMobile() }); }
    if (!isMobile()) { const b = document.querySelector('.fx-item[data-id="' + o.id + '"]'); if (b && focus) b.scrollIntoView({ block: 'nearest' }); }
  }
  function closeDetail() {
    const id = state.sel;
    if (state.pushed && history.length > 1) history.back();
    else { history.replaceState(null, '', location.pathname + location.search); document.body.classList.remove('fx-open'); }
    state.pushed = false;
    const b = document.querySelector('.fx-item[data-id="' + id + '"]');
    if (b) b.focus();
  }

  // ================= Mulai =================
  function bindControls() {
    let t = null;
    $('fx-q').addEventListener('input', (e) => { clearTimeout(t); t = setTimeout(() => { state.q = e.target.value; renderList(); }, 150); });
    $('fx-inst').addEventListener('change', (e) => { state.inst = e.target.value; renderList(); });
    const seg = document.querySelector('.seg[data-seg="fxstatus"]');
    seg.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
      seg.querySelectorAll('button').forEach((o) => o.setAttribute('aria-pressed', String(o === b)));
      state.status = b.getAttribute('data-v'); renderList();
    }));
    window.addEventListener('hashchange', fromHash);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.body.classList.contains('fx-open')) closeDetail(); });
  }

  function showError(reason) {
    const card = el('section', 'error-card');
    card.setAttribute('role', 'alert');
    card.append(el('h2', null, 'Data formasi belum bisa dimuat'), el('p', null, 'Halaman gagal mengambil data (' + reason + '). Periksa koneksi internet, lalu muat ulang.'));
    const b = el('button', 'btn', 'Muat ulang'); b.type = 'button'; b.addEventListener('click', () => location.reload());
    card.append(b);
    $('konten').replaceChildren(card);
  }

  async function init() {
    bindTheme();
    let data, jobs = null;
    try {
      const res = await fetch('data/data.json', { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      data = await res.json();
    } catch (e) { showError(e && e.message ? e.message : 'galat tidak dikenal'); return; }
    try {
      const res = await fetch('data/jobdesk.json', { cache: 'no-store' });
      if (res.ok) jobs = await res.json();
    } catch (e) { console.error('jobdesk', e); }   // tanpa jobdesk, detail formasi tetap tampil
    prepare(data, jobs);
    bindControls();
    renderList();
    fromHash();
  }

  init();
})();
