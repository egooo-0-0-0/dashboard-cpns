/* Dashboard CPNS 2026 – S-1 Studi Pembangunan
 * Membaca data/data.json (dibuat scripts/build_data.py) lalu menggambar semuanya di browser.
 * Susunan: format → hitungan murni → isi teks → timeline → grafik → tabel → kontrol → mulai.
 */
(function () {
  'use strict';

  // ================= Format (gaya Indonesia, jam WIB apa adanya) =================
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

  const DEADLINE = Date.UTC(2026, 11, 21);   // batas pendaftaran SSCASN (WIB)
  const DEADLINE_TEXT = '21 Des 2026';
  // Jadwal pembaruan (WIB), hanya hari kerja. Tugas mulai ±10 menit lebih awal supaya data tampil sekitar jam ini.
  const SLOTS = [[12, 30], [17, 0]];
  const SLOT_DAYS = [1, 2, 3, 4, 5];   // Senin–Jumat (0 = Minggu, 6 = Sabtu); Sabtu dan Minggu tidak ada pembaruan
  const SLOT_EARLY = 25;   // cek yang tercatat sejak 25 menit sebelum jadwal dihitung untuk jadwal itu
  const SLOT_GRACE = 45;   // lewat 45 menit dari jadwal tanpa data baru = peringatan
  const DEFAULT_PROV = 'Jawa Timur';
  const MIRIP_NOTE = 'cek dulu di SSCASN';
  const TPAGE = 20;   // di HP tabel tampil sebagai kartu, 20 per langkah
  const mqPhone = window.matchMedia('(max-width: 767px)');

  const num = (v) => {
    if (v == null || v === '') return null;
    if (typeof v === 'number') return isFinite(v) ? v : null;
    const s = String(v).trim();
    const n = parseFloat(/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s) ? s.replace(/\./g, '').replace(',', '.') : s.replace(',', '.'));
    return isFinite(n) ? n : null;
  };
  // Waktu di data = jam WIB tanpa zona → baca sebagai UTC, format dengan fungsi UTC.
  const parseT = (v) => {
    if (!v) return null;
    const s = String(v);
    const d = new Date(/(Z|[+-]\d\d:?\d\d)$/.test(s) ? s : (s.length <= 10 ? s + 'T00:00:00Z' : s + 'Z'));
    return isNaN(d) ? null : d;
  };
  const nowWIB = () => new Date(Date.now() + 7 * 3600e3);
  const sign = (v, f) => (v > 0 ? '+' : v < 0 ? '−' : '±') + f(Math.abs(v));
  const trunc = (s, n) => { s = s == null ? '' : String(s); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };
  const stKey = (v) => { const s = String(v == null ? '' : v).trim().toLowerCase(); return s === 'ya' ? 'ya' : s === 'mirip' ? 'mirip' : 'lainnya'; };
  const cat = (v) => { const s = String(v == null ? '' : v).trim().toLowerCase(); return s === 'ya' ? 'ya' : s.includes('mirip') ? 'mirip' : s.includes('belum') ? 'belum' : 'tidak'; };
  // Kunci satu baris formasi; harus sama dengan formasi_key() di scripts/build_data.py.
  const fkey = (r) => ['Instansi', 'Jabatan', 'Catatan'].map((k) => String(r[k] == null ? '' : r[k]).replace(/\s+/g, ' ').trim().toLowerCase()).join('|');
  // Id pendek untuk tautan ke halaman detail (formasi.html#f=<id>); sama dengan fid() di assets/formasi.js.
  const fid = (r) => { let h = 0x811c9dc5; const s = fkey(r); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(36); };

  const CAT_COLOR = { ya: 'var(--persis)', mirip: 'var(--mirip)', belum: 'var(--belum)', tidak: 'var(--tidak)' };
  const CAT_LABEL = { ya: 'Ada formasi persis', mirip: 'Hanya prodi mirip (cek dulu di SSCASN)', belum: 'Belum tayang', tidak: 'Tidak ada' };
  const KEK_COLOR = { historis: 'var(--k-historis)', perkiraan: 'var(--k-perkiraan)', sementara: 'var(--k-sementara)' };
  // Grafik provinsi menampilkan satu instansi; segmen batang = jalur. Urutan warna tetap dan lolos uji buta warna.
  const JALUR = ['Umum', 'Lulusan terbaik', 'Putra/putri Papua', 'Penyandang disabilitas'];
  const JALUR_COLORS = ['var(--i1)', 'var(--i2)', 'var(--i3)', 'var(--i4)'];
  // Formasi tanpa provinsi di catatannya dikelompokkan per unit kerja tingkat atas (biasanya kantor pusat).
  const NO_UNIT = 'Unit tidak disebut';
  const unitOf = (full) => {
    const f = String(full || '').trim();
    if (!f) return { key: NO_UNIT, label: NO_UNIT };
    const top = f.split(' – ')[0].trim();
    const ab = (f.match(/\(([A-Z][A-Za-z]{1,9})\)/) || [])[1] || (/^[A-Z]{2,10}$/.test(top) ? top : null);
    const label = top.replace(/^Direktorat Jenderal/, 'Ditjen').replace(/^Sekretariat Jenderal/, 'Setjen').replace(/^Deputi Bidang/, 'Deputi');
    return { key: ab || top, label };
  };
  const jalurOf = (seg) => {
    const t = String(seg || '').toLowerCase();
    return t.includes('terbaik') ? JALUR[1] : (t.includes('putra') || t.includes('putri')) ? JALUR[2] : t.includes('disabilitas') ? JALUR[3] : JALUR[0];
  };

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
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  const $ = (id) => document.getElementById(id);

  // ================= State =================
  const state = {
    data: null, M: null,
    prov: DEFAULT_PROV, inst: null, trend: 'kebutuhan', kek: 'all',
    tstatus: 'semua', tinst: '', tq: '', sort: { key: null, dir: 1 }, tlimit: 20,
    newKeys: new Set()
  };
  try { const p = localStorage.getItem('cpns-prov'); if (p) state.prov = p; state.inst = localStorage.getItem('cpns-inst'); } catch (e) { /* storage tidak tersedia */ }

  // ================= Hitungan murni (tanpa DOM) =================
  function compute(d) {
    const formasi = d.formasi || [], riwayat = d.riwayat || [], bidang = d.bidang || [], keketatan = d.keketatan || [];
    const ya = formasi.filter((r) => stKey(r['Studi Pembangunan?']) === 'ya');
    const mirip = formasi.filter((r) => stKey(r['Studi Pembangunan?']) === 'mirip');
    const sum = (rows) => rows.reduce((t, r) => t + (num(r.Kuota) || 0), 0);
    const groups = new Map();
    ya.forEach((r) => { const k = r.Jabatan + '|' + r.Instansi; const g = groups.get(k) || { jabatan: r.Jabatan, instansi: r.Instansi, kursi: 0 }; g.kursi += num(r.Kuota) || 0; groups.set(k, g); });
    const top = [...groups.values()].sort((a, b) => b.kursi - a.kursi)[0] || null;
    const kpi = {
      formasi_persis: ya.length, kursi_persis: sum(ya), instansi_persis: new Set(ya.map((r) => r.Instansi)).size,
      formasi_mirip: mirip.length, kursi_mirip: sum(mirip),
      top_jabatan: top && top.jabatan, top_instansi: top && top.instansi, top_kursi: top && top.kursi
    };

    // Riwayat: cek terakhir vs cek terakhir di hari kalender sebelumnya.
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
      cek, terakhir_cek: cek.length ? cek[cek.length - 1].t : null,
      kebutuhan: k && k.keb, instansi: k && k.inst, total_kuota: total,
      persen_tayang: k && total ? k.keb / total : null,
      prev_cek: kp && kp.t, delta_kebutuhan: k && kp ? k.keb - kp.keb : null,
      delta_instansi: k && kp && k.inst != null && kp.inst != null ? k.inst - kp.inst : null,
      delta_persen_poin: k && kp && total ? ((k.keb - kp.keb) / total) * 100 : null,
      formasi_sp: s && s.sp, prev_cek_sp: sp && sp.t, delta_formasi_sp: s && sp ? s.sp - sp.sp : null,
      bidang_belum_tayang: belum.length ? belum.map((b) => String(b.Bidang)).join(', ') : null,
      kuota_belum_tayang: belum.length ? belum.reduce((t, b) => t + (num(b['Kuota 2026']) || 0), 0) : null
    };

    // Sebaran kursi dari catatan "... Prov. <Nama> · <Jalur> · ...". Catatan tanpa provinsi dianggap "Tanpa provinsi"
    // (biasanya kantor pusat); unitnya (bagian sebelum " · " pertama) disimpan untuk tooltip.
    const pm = new Map(), byInst = new Map();
    const addRow = (r, kind) => {
      const q = num(r.Kuota) || 0, inst = String(r.Instansi || '—'), cat = String(r.Catatan || '');
      const hit = cat.match(/Prov\.\s*([^·]+?)\s*·\s*([^·]*)/);
      const parts = cat.split('·').map((t) => t.trim());
      const unit = hit ? null : unitOf(parts.length > 1 ? parts[0] : '');
      const loc = hit ? hit[1].trim() : 'unit:' + unit.key;
      const jalur = jalurOf(hit ? hit[2] : parts.length > 1 ? parts[1] : '');
      if (hit) {   // ringkasan lintas instansi untuk kalimat Lokasi
        const o = pm.get(loc) || { Provinsi: loc, 'Umum': 0, 'Lulusan terbaik': 0, 'Putra/putri Papua': 0, Total: 0, Mirip: 0 };
        if (kind === 'ya') { o.Total += q; if (jalur in o) o[jalur] += q; } else o.Mirip += q;
        pm.set(loc, o);
      }
      const I = byInst.get(inst) || { inst, ya: 0, mirip: 0, nYa: 0, nMirip: 0, locs: new Map() };
      I[kind] += q; if (kind === 'ya') I.nYa++; else I.nMirip++;
      const L = I.locs.get(loc) || { loc, label: hit ? loc : unit.label, noProv: !hit, ya: 0, mirip: 0, seg: new Map(), units: new Map() };
      if (unit && unit.label.length > L.label.length && unit.label !== unit.key) L.label = unit.label;   // pakai nama terpanjang, mis. "Ditjen Kekayaan Negara (DJKN)" bukan "DJKN"
      L[kind] += q;
      const sk = kind + '|' + jalur; L.seg.set(sk, (L.seg.get(sk) || 0) + q);
      if (!hit) { const u = parts.length > 1 && parts[0] ? parts[0] : NO_UNIT; L.units.set(u, (L.units.get(u) || 0) + q); }
      I.locs.set(loc, L); byInst.set(inst, I);
    };
    ya.forEach((r) => addRow(r, 'ya'));
    mirip.forEach((r) => addRow(r, 'mirip'));
    const perProv = [...pm.values()].sort((a, b) => b.Total - a.Total || b.Mirip - a.Mirip || a.Provinsi.localeCompare(b.Provinsi, 'id'));
    // Urutan tombol instansi: kursi persis dulu, lalu total kursi.
    const instList = [...byInst.values()].sort((a, b) => b.ya - a.ya || (b.ya + b.mirip) - (a.ya + a.mirip) || a.inst.localeCompare(b.inst, 'id'));

    // Keketatan ringkas
    const nm = (r) => String(r['Instansi / lingkup'] == null ? '' : r['Instansi / lingkup']);
    const last = (f) => keketatan.filter(f).pop() || null;
    const perk = keketatan.find((r) => /^nasional/i.test(nm(r)) && /perkiraan/i.test(nm(r))) || null;
    const sem = last((r) => /^nasional/i.test(nm(r)) && /sementara/i.test(nm(r)));
    const bk = last((r) => /bkkbn/i.test(nm(r)));
    const g = (r, key) => (r ? num(r[key]) : null);
    const kek = {
      perkiraan_rasio: g(perk, 'Pelamar per kursi'), sementara_pelamar: g(sem, 'Pelamar'),
      sementara_rasio: g(sem, 'Pelamar per kursi'), bkkbn_rasio: g(bk, 'Pelamar per kursi')
    };
    return { kpi, tayang, perProv, instList, kek, bid };
  }

  function provPick(M) {
    const all = M.perProv, rows = all.filter((r) => r.Total > 0);   // peringkat memakai kursi persis
    const max = rows.reduce((t, r) => Math.max(t, r.Total), 0);
    const top = rows.filter((r) => r.Total === max).map((r) => r.Provinsi);
    const r = all.find((x) => x.Provinsi === state.prov) || all.find((x) => x.Provinsi === DEFAULT_PROV) || all[0] ||
      { Provinsi: state.prov, 'Umum': 0, 'Lulusan terbaik': 0, 'Putra/putri Papua': 0, Total: 0, Mirip: 0 };
    return {
      provinsi: r.Provinsi, total: r.Total, umum: r['Umum'], lulusan: r['Lulusan terbaik'], papua: r['Putra/putri Papua'], mirip: r.Mirip,
      peringkat: r.Total > 0 ? 1 + rows.filter((x) => x.Total > r.Total).length : null, jumlah: rows.length,
      teratas: top.length ? (top.length > 1 ? top.slice(0, -1).join(', ') + ' dan ' + top[top.length - 1] : top[0]) : null,
      teratas_kursi: rows.length ? max : null
    };
  }

  // Kalimat "Lokasi" di Temuan utama, disusun dari angka persis + mirip provinsi yang dipilih.
  function fillLokasi() {
    const P = provPick(state.M), dd = $('f-lokasi');
    const b = (t) => el('b', null, t), tx = (t) => document.createTextNode(t);
    const parts = [];
    if (P.teratas) parts.push(tx('Kursi persis terbanyak ada di '), b(P.teratas), tx(' (' + F.int(P.teratas_kursi) + ' kursi). '));
    if (P.total > 0) {
      const jalur = [[P.umum, 'umum'], [P.lulusan, 'lulusan terbaik'], [P.papua, 'putra/putri Papua']].filter((j) => j[0] > 0).map((j) => F.int(j[0]) + ' ' + j[1]);
      parts.push(tx(P.provinsi + ' punya '), b(F.int(P.total) + ' kursi persis'), tx(', peringkat ' + P.peringkat + ' dari ' + P.jumlah + ' provinsi (' + jalur.join(', ') + ')'));
      parts.push(tx(P.mirip > 0 ? ', ditambah ' + F.int(P.mirip) + ' kursi prodi mirip.' : '.'));
    } else {
      parts.push(tx(P.provinsi + ' belum punya kursi persis'));
      parts.push(tx(P.mirip > 0 ? ', tapi ada ' + F.int(P.mirip) + ' kursi prodi mirip.' : '.'));
    }
    if (P.mirip > 0) parts.push(tx(' '), el('span', 'warn-note', 'Prodi mirip: cek dulu di SSCASN.'));
    dd.replaceChildren(...parts);
  }

  function countdown() {
    const now = nowWIB();
    const days = Math.round((DEADLINE - Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())) / 864e5);
    const dl = DEADLINE_TEXT;
    if (days > 1) return { long: 'dalam ' + days + ' hari (' + dl + ')', short: days + ' hari', date: dl };
    if (days === 1) return { long: 'besok (' + dl + ')', short: 'Besok', date: dl };
    if (days === 0) return { long: 'hari ini (' + dl + ')', short: 'Hari ini', date: dl };
    return { long: 'sudah tutup (' + dl + ')', short: 'Tutup', date: dl };
  }

  // ================= Teks dan angka =================
  function fillText() {
    const M = state.M;
    const ctx = { kpi: M.kpi, tayang: M.tayang, kek: M.kek, prov: provPick(M), countdown: countdown() };
    document.querySelectorAll('[data-k]').forEach((node) => {
      const [a, b] = node.getAttribute('data-k').split('.');
      const v = ctx[a] ? ctx[a][b] : null;
      const kind = node.getAttribute('data-fmt') || (typeof v === 'string' && a !== 'tayang' ? 'text' : 'int');
      node.textContent = fmt(kind, v);
      if (node.classList.contains('delta')) {
        node.classList.remove('is-up', 'is-down');
        const n = num(v); if (n) node.classList.add(n > 0 ? 'is-up' : 'is-down');
      }
    });
    document.querySelectorAll('.f-belum').forEach((n) => { n.hidden = !M.tayang.bidang_belum_tayang; });
    fillLokasi();

    // Penanda kesegaran
    const badge = $('badge');
    const t = M.tayang.terakhir_cek;
    const now = nowWIB(), today = now.toISOString().slice(0, 10), last = parseT(t);
    // Jadwal hari kerja dari 3 hari lalu sampai 3 hari ke depan sebagai waktu WIB (dibaca seperti UTC, sama dengan parseT),
    // supaya Sabtu/Minggu tidak dianggap terlambat dan Senin tetap tersambung ke jadwal Jumat.
    const Y = now.getUTCFullYear(), Mo = now.getUTCMonth(), D = now.getUTCDate();
    const slots = [-3, -2, -1, 0, 1, 2, 3].flatMap((dd) =>
      SLOT_DAYS.includes(new Date(Date.UTC(Y, Mo, D + dd)).getUTCDay())
        ? SLOTS.map(([h, mi]) => Date.UTC(Y, Mo, D + dd, h, mi)) : []);
    const nowMs = now.getTime(), got = (s) => last && last.getTime() >= s - SLOT_EARLY * 6e4;
    const due = slots.filter((s) => s + SLOT_GRACE * 6e4 <= nowMs).pop();         // jadwal yang mestinya sudah masuk
    const next = slots.find((s) => s + SLOT_GRACE * 6e4 > nowMs && !got(s));       // jadwal yang sedang ditunggu
    const hm = (ms) => { const d = new Date(ms); return String(d.getUTCHours()).padStart(2, '0') + '.' + String(d.getUTCMinutes()).padStart(2, '0'); };
    const tomorrow = new Date(Date.UTC(Y, Mo, D + 1)).toISOString().slice(0, 10);
    const when = (ms) => { const k = new Date(ms).toISOString().slice(0, 10);
      return (k === today ? 'hari ini ' : k === tomorrow ? 'besok ' : tf.utcFormat('%A ')(new Date(ms))) + hm(ms); };
    badge.className = 'badge';
    if (!last) badge.textContent = '';
    else if (nowMs >= DEADLINE + 864e5) badge.textContent = 'Pendaftaran sudah tutup';
    else if (due && !got(due)) { badge.textContent = 'Pembaruan ' + hm(due) + ' belum masuk'; badge.classList.add('is-warn'); }
    else if (String(t).slice(0, 10) === today) { badge.textContent = 'Data hari ini' + (next ? ', berikutnya ' + when(next).replace('hari ini ', '') : ''); badge.classList.add('is-ok'); }
    else badge.textContent = next ? 'Pembaruan berikutnya ' + when(next) : 'Menunggu pembaruan';

    // Peringatan data & catatan kaki
    const w = state.data.warnings || [];
    $('warn').hidden = !w.length;
    $('warn-text').textContent = w.length ? 'Sebagian data belum bisa diperbarui dan memakai salinan sebelumnya: ' + w.join('; ') : '';
    const gen = parseT(state.data.generated_at);
    $('gen-at').textContent = gen ? F.full(gen) : '—';
    $('src-rev').textContent = state.data.sheet_revision != null ? F.int(state.data.sheet_revision) : '—';
    const url = String(state.data.sheet_url || '');
    if (/^https:\/\//.test(url)) $('src-link').href = url; else $('src-link').removeAttribute('href');
  }

  function fillSchedule() {
    const rows = state.data.ringkasan || [];
    const put = (id, names, from, to) => {
      const dl = $(id);
      let pick = rows.filter((r) => names.includes(String(r.Item).trim()) && r.Nilai != null);
      if (!pick.length) pick = rows.filter((r) => r.Baris >= from && r.Baris <= to && r.Nilai != null);
      dl.replaceChildren(...pick.flatMap((r) => [el('dt', null, r.Item), el('dd', null, typeof r.Nilai === 'number' ? F.int(r.Nilai) : String(r.Nilai))]));
      if (!pick.length) dl.appendChild(el('dd', 'msg', 'Belum ada data jadwal.'));
    };
    put('dl-jadwal', ['Pendaftaran', 'Pengumuman rincian instansi', 'SKD', 'Batas usia', 'Formasi pemda'], 12, 17);
    put('dl-aturan', ['Aturan kunci', 'Nama jabatan yang dicari', 'Preseden 2024', 'Cara cek sendiri'], 18, 999);
  }

  // ================= Yang baru di tiap pembaruan =================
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

  function updItem(it, latest) {
    const box = el('div', 'upd-item');
    const head = el('div', 'upd-head');
    const t = parseT(it.t);
    head.appendChild(el('span', 'upd-time', t ? F.full(t) : String(it.t)));
    if (latest) head.appendChild(el('span', 'tag', 'Terbaru'));
    box.appendChild(head);

    const E = { baru: [], berubah: [], dihapus: [], bidang: [], kekBaru: [], kekUbah: [], ringkas: {} };
    it.entries.forEach((e) => {
      E.baru.push(...(e.formasi_baru || [])); E.berubah.push(...(e.formasi_berubah || [])); E.dihapus.push(...(e.formasi_dihapus || []));
      E.bidang.push(...(e.bidang_berubah || [])); E.kekBaru.push(...(e.keketatan_baru || [])); E.kekUbah.push(...(e.keketatan_berubah || []));
      Object.entries(e.ringkas || {}).forEach(([key, pair]) => { if (Array.isArray(pair)) E.ringkas[key] = [key in E.ringkas ? E.ringkas[key][0] : pair[0], pair[1]]; });
    });
    const rd = (key) => (E.ringkas[key] && num(E.ringkas[key][0]) != null && num(E.ringkas[key][1]) != null ? num(E.ringkas[key][1]) - num(E.ringkas[key][0]) : null);

    const chips = el('div', 'chips');
    let miripTouched = false;
    const chip = (v, label, isMirip) => {
      if (v == null || v === 0) return;
      chips.appendChild(el('span', 'delta ' + (v > 0 ? 'is-up' : 'is-down'), sign(v, F.int) + ' ' + label));
      if (isMirip) miripTouched = true;
    };
    if (it.first) chips.appendChild(el('span', 'delta', 'Cek pertama'));
    chip(it.d.sp != null ? it.d.sp : rd('formasi_persis'), 'formasi persis');
    chip(rd('kursi_persis'), 'kursi persis');
    chip(rd('formasi_mirip'), 'formasi prodi mirip', true);
    chip(rd('kursi_mirip'), 'kursi prodi mirip', true);
    chip(it.d.inst != null ? it.d.inst : rd('instansi'), 'instansi tayang');
    chip(it.d.keb != null ? it.d.keb : rd('kebutuhan'), 'kebutuhan tayang');
    if (!chips.children.length) chips.appendChild(el('span', 'delta', 'Tidak ada perubahan angka'));
    box.appendChild(chips);

    const blocks = el('div', 'upd-blocks');
    const block = (title, lines, max) => {
      if (!lines.length) return;
      const b = el('div', 'upd-block'); b.appendChild(el('h3', null, title));
      const ul = el('ul');
      lines.slice(0, max).forEach((l) => ul.appendChild(el('li', null, l)));
      if (lines.length > max) ul.appendChild(el('li', null, '+' + (lines.length - max) + ' lainnya di tabel'));
      b.appendChild(ul); blocks.appendChild(b);
    };
    const groupRows = (rows) => {
      const g = new Map();
      rows.forEach((r) => { const key = r.Status + '|' + r.Instansi + '|' + r.Jabatan; const o = g.get(key) || { s: r.Status, i: r.Instansi, j: r.Jabatan, n: 0, q: 0 }; o.n++; o.q += num(r.Kuota) || 0; g.set(key, o); });
      return [...g.values()].sort((a, b) => b.q - a.q).map((o) => {
        if (o.s === 'Mirip') miripTouched = true;
        return o.s + ' · ' + (o.i || '—') + ', ' + (o.j || '—') + ': ' + F.int(o.n) + ' formasi, ' + F.int(o.q) + ' kursi';
      });
    };
    block('Formasi baru', groupRows(E.baru), 6);
    block('Formasi berubah', E.berubah.map((r) => (r.Instansi || '—') + ', ' + (r.Jabatan || '—') + (r.Catatan ? ' (' + trunc(r.Catatan, 56) + ')' : '') + ': ' + (r.perubahan || []).join('; ')), 6);
    block('Formasi dihapus dari Sheet', groupRows(E.dihapus), 6);
    block('Peta 13 bidang', E.bidang.map((b) => b.Bidang + ': ' + (b.perubahan || []).join('; ')), 6);
    block('Data keketatan', E.kekBaru.map((k) => 'Baru: ' + k['Instansi / lingkup'] + (num(k.Tahun) ? ' (' + num(k.Tahun) + ')' : '') + ', ' +
      (num(k.Pelamar) != null ? F.int(num(k.Pelamar)) + ' pelamar' : 'pelamar belum ada') + (num(k['Pelamar per kursi']) != null ? ', ' + F.dec1(num(k['Pelamar per kursi'])) + ' per kursi' : ''))
      .concat(E.kekUbah.map((k) => k['Instansi / lingkup'] + ': ' + (k.perubahan || []).join('; '))), 6);
    if (blocks.children.length) box.appendChild(blocks);
    if (miripTouched) box.appendChild(el('div', 'upd-meta warn-note', 'Formasi prodi mirip: ' + MIRIP_NOTE + '.'));
    if (it.entries.some((e) => e.disusun_ulang)) box.appendChild(el('div', 'upd-meta', 'Rincian cek ini disusun ulang dari catatan Riwayat Cek, karena pencatatan otomatis baru dimulai sesudahnya.'));

    const note = it.note || it.entries.flatMap((e) => (e.catatan || []).map((c) => c.teks)).filter(Boolean).join(' ');
    if (note) {
      if (latest) {
        const p = el('p', 'upd-note', note);
        box.appendChild(p);
        if (note.length > 280) {
          p.classList.add('is-clamp'); p.id = 'upd-note-latest';
          const t = el('button', 'linkbtn', 'Tampilkan catatan lengkap');
          t.type = 'button'; t.setAttribute('aria-expanded', 'false'); t.setAttribute('aria-controls', p.id);
          t.addEventListener('click', () => {
            const open = p.classList.toggle('is-clamp') === false;
            t.textContent = open ? 'Ringkas lagi' : 'Tampilkan catatan lengkap';
            t.setAttribute('aria-expanded', String(open));
          });
          box.appendChild(t);
        }
      }
      else { const d = el('details', 'inline-acc'); d.appendChild(el('summary', null, 'Catatan cek')); d.appendChild(el('p', 'upd-note', note)); box.appendChild(d); }
    }
    return box;
  }

  function renderUpdates() {
    const items = timeline();
    const latestBox = $('upd-latest');
    if (!items.length) { latestBox.replaceChildren(el('div', 'msg', 'Belum ada catatan pembaruan.')); return; }
    latestBox.replaceChildren(updItem(items[0], true));
    const older = items.slice(1);
    $('upd-older').hidden = !older.length;
    $('upd-older-n').textContent = F.int(older.length);
    $('upd-list').replaceChildren(...older.map((it) => updItem(it, false)));
    const cek = state.M.tayang.cek, first = cek.length ? parseT(cek[0].t) : null;
    $('upd-count').textContent = F.int(cek.length) + ' kali cek' + (first ? ' sejak ' + F.dayMon(first) : '');
    state.newKeys = new Set(items[0].entries.flatMap((e) => (e.formasi_baru || []).map((r) => r.key)));
  }

  // ================= Tooltip global (tidak pernah keluar layar) =================
  const tipEl = $('tip');
  let tipOwner = null;
  function showTip(ev, lines, owner) {
    tipEl.replaceChildren(...lines.filter((l) => l && l[1]).map((l) => el('div', l[0], l[1])));
    tipEl.hidden = false; tipOwner = owner || null;
    const pad = 8, w = tipEl.offsetWidth, h = tipEl.offsetHeight, vw = window.innerWidth, vh = window.innerHeight;
    let x = ev.clientX + 14, y = ev.clientY + 14;
    if (x + w > vw - pad) x = ev.clientX - w - 14;
    if (y + h > vh - pad) y = ev.clientY - h - 14;
    tipEl.style.left = Math.max(pad, Math.min(x, vw - w - pad)) + 'px';
    tipEl.style.top = Math.max(pad, Math.min(y, vh - h - pad)) + 'px';
  }
  function hideTip() { tipEl.hidden = true; tipOwner = null; }
  document.addEventListener('pointerdown', (e) => { if (!tipEl.hidden && !(e.target.closest && e.target.closest('.chart'))) hideTip(); });
  window.addEventListener('scroll', hideTip, { passive: true });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hideTip(); });

  // ================= Alat bantu grafik =================
  function clear(node) { node.classList.remove('loading'); node.replaceChildren(); }
  function msg(node, text) { clear(node); node.appendChild(el('div', 'msg', text)); }
  function textW(svg, strs, cls) {
    const g = svg.append('g').attr('class', cls); let w = 0;
    strs.forEach((s) => { const t = g.append('text').text(s); w = Math.max(w, t.node().getComputedTextLength() || String(s).length * 7); });
    g.remove(); return w;
  }
  function fitText(node, text, maxW) {
    const t = d3.select(node); let s = text; t.text(s);
    while (node.getComputedTextLength() > maxW && s.length > 4) { s = s.slice(0, -2); t.text(s.trimEnd() + '…'); }
    if (s !== text) t.append('title').text(text);
  }
  const bindTip = (sel, node, linesFn) => sel
    .on('pointerenter pointermove', (ev, d) => { if (ev.pointerType !== 'touch') showTip(ev, linesFn(d), node); })
    .on('pointerleave', (ev) => { if (ev.pointerType !== 'touch') hideTip(); })
    .on('pointerdown', (ev, d) => { if (ev.pointerType === 'touch') showTip(ev, linesFn(d), node); });

  function labelBars(node, items, aria) {
    clear(node);
    const W = Math.max(240, node.clientWidth || 600), rowH = 40, barY = 20, barH = 12;
    const svg = d3.select(node).append('svg').attr('width', W).attr('height', items.length * rowH).attr('role', 'img').attr('aria-label', aria);
    const vw = textW(svg, items.map((d) => d.valueText), 'vlabel') + 10;
    const x = d3.scaleLinear().domain([0, d3.max(items, (d) => d.value) || 1]).range([0, Math.max(40, W - vw)]);
    const g = svg.selectAll('g.row').data(items).join('g').attr('class', 'row').attr('transform', (d, i) => 'translate(0,' + i * rowH + ')');
    g.append('text').attr('class', 'blabel').attr('y', 13).each(function (d) { fitText(this, d.label, W - 2); });
    g.append('rect').attr('class', 'track').attr('y', barY).attr('width', x.range()[1]).attr('height', barH).attr('rx', 2);
    g.append('rect').attr('class', 'bar').attr('y', barY).attr('width', (d) => Math.max(2, x(d.value))).attr('height', barH).attr('rx', 2).style('fill', (d) => d.color);
    g.append('text').attr('class', 'vlabel').attr('x', (d) => Math.max(2, x(d.value)) + 6).attr('y', barY + barH / 2).attr('dy', '0.35em').text((d) => d.valueText);
    bindTip(g.append('rect').attr('class', 'hit').attr('width', W).attr('height', rowH).style('fill', 'transparent'), node, (d) => d.tip);
  }

  // ================= Grafik =================
  function currentInst() {
    const list = state.M.instList;
    return list.find((I) => I.inst === state.inst) || list[0] || null;
  }

  // Tombol instansi: satu instansi ditampilkan sekaligus.
  function fillInstPicker() {
    const box = $('pick-inst'), cur = currentInst();
    box.replaceChildren(...state.M.instList.map((I) => {
      const b = el('button');
      b.type = 'button';
      b.setAttribute('aria-pressed', String(cur && I.inst === cur.inst));
      const n = [I.ya ? F.int(I.ya) + ' kursi persis' : '', I.mirip ? F.int(I.mirip) + ' kursi mirip' : ''].filter(Boolean).join(', ');
      b.append(el('span', null, I.inst), el('span', 'pick-n' + (I.ya ? '' : ' is-mirip'), n));
      b.addEventListener('click', () => {
        state.inst = I.inst;
        try { localStorage.setItem('cpns-inst', I.inst); } catch (e) { /* abaikan */ }
        box.querySelectorAll('button').forEach((o) => o.setAttribute('aria-pressed', String(o === b)));
        safe('Grafik provinsi', drawProv, 'ch-prov');
      });
      return b;
    }));
    const on = box.querySelector('button[aria-pressed="true"]');
    if (on && box.scrollWidth > box.clientWidth) box.scrollLeft = Math.max(0, on.offsetLeft - 16);   // baris yang bisa digeser di HP
  }

  function drawProv() {
    const node = $('ch-prov'), I = currentInst();
    const sum = $('prov-sum'), lg = $('lg-prov');
    if (!I) { sum.textContent = ''; lg.replaceChildren(); return msg(node, 'Belum ada formasi persis atau prodi mirip yang tercatat.'); }
    const tot = (L) => L.ya + L.mirip;
    const provs = [...I.locs.values()].filter((L) => !L.noProv).sort((a, b) => tot(b) - tot(a) || b.ya - a.ya || a.loc.localeCompare(b.loc, 'id'));
    const units = [...I.locs.values()].filter((L) => L.noProv).sort((a, b) => tot(b) - tot(a) || a.label.localeCompare(b.label, 'id'));
    const rows = provs.concat(units);
    // Segmen: persis dulu (polos, mulai dari garis dasar), lalu prodi mirip (bergaris); di dalamnya urut jalur.
    const segsOf = (L) => ['ya', 'mirip'].flatMap((kind) => JALUR.map((j, i) => ({ kind, jalur: j, i, q: L.seg.get(kind + '|' + j) || 0 }))).filter((sg) => sg.q > 0);

    // Ringkasan instansi terpilih
    const parts = [];
    if (I.ya) parts.push(F.int(I.ya) + ' kursi persis (' + F.int(I.nYa) + ' formasi)');
    if (I.mirip) parts.push(F.int(I.mirip) + ' kursi prodi mirip (' + F.int(I.nMirip) + ' formasi)');
    const where = provs.length ? ' di ' + F.int(provs.length) + ' provinsi' + (units.length ? ' dan ' + F.int(units.length) + ' unit tanpa provinsi' : '') : ', semuanya tanpa keterangan provinsi';
    sum.replaceChildren(el('b', null, I.inst), document.createTextNode(': ' + parts.join(' dan ') + where + '. '));
    if (units.length) sum.appendChild(document.createTextNode((units.length === rows.length ? 'Batang dipecah per unit kerja' : 'Nama miring = unit kerja tanpa provinsi') + ', biasanya kantor pusat. '));
    if (I.mirip) sum.appendChild(el('span', 'warn-note', 'Prodi mirip: cek dulu di SSCASN.'));

    // Legenda: hanya jalur yang muncul, plus pola garis bila ada prodi mirip
    const used = new Set(rows.flatMap((L) => segsOf(L).map((sg) => sg.i)));
    const items = JALUR.map((j, i) => [j, i]).filter(([, i]) => used.has(i)).map(([j, i]) => {
      const sw = el('i'); sw.style.background = JALUR_COLORS[i];
      const sp = el('span'); sp.append(sw, document.createTextNode(j)); return sp;
    });
    if (I.mirip) { const sp = el('span'); sp.append(el('i', 'hatch'), document.createTextNode('Bergaris = prodi mirip')); items.push(sp); }
    lg.replaceChildren(...items);

    const sel = provPick(state.M).provinsi;
    clear(node);
    node.style.minHeight = '0';   // tinggi kartu mengikuti jumlah baris instansi terpilih
    const W = Math.max(260, node.clientWidth || 600), rowH = rows.length > 26 ? 21 : 23;
    const svg = d3.select(node).append('svg').attr('width', W).attr('height', rows.length * rowH + 6).attr('role', 'img')
      .attr('aria-label', 'Batang bertumpuk kursi ' + I.inst + ' per ' + (provs.length ? 'provinsi' : 'unit kerja') + ' menurut jalur. Terbanyak ' + rows[0].label + ' dengan ' + F.int(tot(rows[0])) + ' kursi.');
    const defs = svg.append('defs');
    JALUR_COLORS.forEach((c, i) => {
      const pt = defs.append('pattern').attr('id', 'ph-' + i).attr('patternUnits', 'userSpaceOnUse').attr('width', 5).attr('height', 5).attr('patternTransform', 'rotate(45)');
      pt.append('rect').attr('width', 5).attr('height', 5).style('fill', c).style('opacity', 0.22);
      pt.append('rect').attr('width', 2).attr('height', 5).style('fill', c);
    });
    const fillOf = (sg) => (sg.kind === 'ya' ? JALUR_COLORS[sg.i] : 'url(#ph-' + sg.i + ')');
    const lw = Math.min(W * 0.42, textW(svg, rows.map((L) => L.label), 'plabel') + 12);
    const vw = textW(svg, rows.map((L) => F.int(tot(L))), 'vlabel') + 10;
    const x = d3.scaleLinear().domain([0, d3.max(rows, tot) || 1]).range([0, Math.max(40, W - lw - vw)]);
    const y = d3.scaleBand().domain(rows.map((L) => L.loc)).range([3, 3 + rows.length * rowH]).paddingInner(0.28).paddingOuter(0.1);
    svg.append('g').attr('class', 'gridl').attr('transform', 'translate(' + lw + ',0)')
      .call(d3.axisTop(x).ticks(4).tickSize(-(rows.length * rowH)).tickFormat(''));
    const g = svg.selectAll('g.row').data(rows).join('g').attr('class', 'row').attr('transform', (L) => 'translate(0,' + y(L.loc) + ')');
    g.filter((L) => L.loc === sel).append('rect').attr('class', 'selband').attr('x', 0).attr('y', -y.step() * 0.14).attr('width', W).attr('height', y.step()).attr('rx', 4);
    g.append('text').attr('class', (L) => 'plabel' + (L.loc === sel ? ' is-sel' : '') + (L.noProv ? ' is-noprov' : '')).attr('x', lw - 8).attr('y', y.bandwidth() / 2).attr('dy', '0.35em').attr('text-anchor', 'end')
      .each(function (L) { fitText(this, L.label, lw - 10); });
    g.each(function (L) {
      let acc = 0;
      segsOf(L).forEach((sg) => {
        d3.select(this).append('rect').attr('class', 'bar').attr('x', lw + x(acc)).attr('width', Math.max(0, x(sg.q))).attr('height', y.bandwidth())
          .style('fill', fillOf(sg)).style('stroke', 'var(--surface)').style('stroke-width', 1);
        acc += sg.q;
      });
    });
    g.append('text').attr('class', (L) => 'vlabel' + (L.loc === sel ? ' strong' : '')).attr('x', (L) => lw + x(tot(L)) + 6).attr('y', y.bandwidth() / 2).attr('dy', '0.35em').text((L) => F.int(tot(L)));
    const hit = g.append('rect').attr('class', 'hit').attr('y', -2).attr('width', W).attr('height', y.bandwidth() + 4).style('fill', 'transparent');
    bindTip(hit, node, (L) => {
      const head = [L.ya ? F.int(L.ya) + ' kursi persis' : '', L.mirip ? F.int(L.mirip) + ' kursi prodi mirip' : ''].filter(Boolean).join(', ');
      const lines = [['t-h', L.label + ', ' + I.inst], ['t-v', head]];
      segsOf(L).forEach((sg) => lines.push(['t-m', sg.jalur + (sg.kind === 'ya' ? '' : ' (prodi mirip)') + ': ' + F.int(sg.q) + ' kursi']));
      if (L.noProv) {
        lines.push(['t-m', 'Catatan formasinya tidak menyebut provinsi (biasanya kantor pusat).']);
        const us = [...L.units.entries()].sort((a, b) => b[1] - a[1]);
        if (us.length > 1 || us[0][0] !== NO_UNIT) us.slice(0, 5).forEach(([u, q]) => lines.push(['t-m', trunc(u, 80) + ': ' + F.int(q)]));
        if (us.length > 5) lines.push(['t-m', '+' + (us.length - 5) + ' unit lain di tabel']);
      }
      if (L.mirip) lines.push(['t-m', 'Prodi mirip: cek dulu di SSCASN.']);
      return lines;
    });
    hit.filter((L) => !L.noProv).on('click', (ev, L) => setProv(L.loc));
  }

  function drawBidang() {
    const node = $('ch-bidang');
    const rows = state.M.bid.map((r) => ({ r, v: num(r['Kuota 2026']) || 0, c: cat(r['S-1 Studi Pembangunan?']) })).sort((a, b) => b.v - a.v);
    if (!rows.length) return msg(node, 'Belum ada data bidang.');
    const sum = d3.sum(rows, (o) => o.v);
    const ket = (r) => {
      const n = num(r['Keketatan acuan (pelamar/kursi)']);
      return n == null ? 'belum ada angka' : F.dec1(n) + ' pelamar per kursi' + (r['Tingkat keketatan'] && r['Tingkat keketatan'] !== '—' ? ' (' + r['Tingkat keketatan'] + ')' : '');
    };
    labelBars(node, rows.map((o) => ({
      label: String(o.r.Bidang), value: o.v, valueText: F.int(o.v), color: CAT_COLOR[o.c],
      tip: [['t-h', String(o.r.Bidang)], ['t-v', 'Kuota ' + F.int(o.v) + (sum ? ', ' + F.pct1(o.v / sum) + ' dari total nasional' : '')],
        ['t-m', CAT_LABEL[o.c] + '. Peluang: ' + (o.r['Peluang buat kamu'] || '—')],
        ['t-m', 'Keketatan acuan: ' + ket(o.r)], ['t-m', 'Instansi: ' + (o.r.Instansi || '—')]]
    })), 'Batang kuota CPNS 2026 per bidang. Terbesar ' + rows[0].r.Bidang + ' dengan ' + F.int(rows[0].v) + ' kursi.');
  }

  function drawKek() {
    const node = $('ch-kek');
    const f = state.kek;
    const rows = (state.data.keketatan || []).map((r) => {
      const name = String(r['Instansi / lingkup'] || '—'), th = num(r.Tahun);
      return { r, name, th, v: num(r['Pelamar per kursi']), g: th === 2026 ? (/sementara/i.test(name) ? 'sementara' : 'perkiraan') : 'historis' };
    }).filter((o) => o.v != null && (f === 'all' || String(o.th) === f)).sort((a, b) => b.v - a.v);
    if (!rows.length) return msg(node, 'Tidak ada angka keketatan untuk pilihan ini.');
    const n = (v) => (num(v) == null ? '—' : F.int(num(v)));
    labelBars(node, rows.map((o) => ({
      label: o.name + (o.th ? ' (' + o.th + ')' : ''), value: o.v, valueText: F.dec1(o.v), color: KEK_COLOR[o.g],
      tip: [['t-h', o.name], ['t-v', F.dec1(o.v) + ' pelamar per kursi'], ['t-m', n(o.r.Formasi) + ' kursi, ' + n(o.r.Pelamar) + ' pelamar' + (o.th ? ', ' + o.th : '')],
        ['t-m', trunc(o.r.Catatan, 220)], ['t-m', o.r.Sumber ? 'Sumber: ' + o.r.Sumber : '']]
    })), 'Batang pelamar per kursi. Tertinggi ' + rows[0].name + ' dengan ' + F.dec1(rows[0].v) + '.');
  }

  const TREND = {
    kebutuhan: { key: 'keb', label: 'Kebutuhan tayang' },
    instansi: { key: 'inst', label: 'Instansi tayang' },
    sp: { key: 'sp', label: 'Formasi S-1 Studi Pembangunan' }
  };
  function drawTrend() {
    const node = $('ch-tren');
    const M = TREND[state.trend] || TREND.kebutuhan;
    const pts = state.M.tayang.cek.map((c) => ({ t: parseT(c.t), v: c[M.key], note: c.note })).filter((p) => p.t && p.v != null).sort((a, b) => a.t - b.t);
    if (!pts.length) return msg(node, 'Belum ada catatan cek yang memuat angka ini.');
    const total = state.trend === 'kebutuhan' ? state.M.tayang.total_kuota : null;
    clear(node);
    const W = Math.max(260, node.clientWidth || 600), H = 300;
    const svg = d3.select(node).append('svg').attr('width', W).attr('height', H).attr('role', 'img');
    const y = d3.scaleLinear().domain([0, Math.max(d3.max(pts, (p) => p.v), total || 0) || 1]).nice();
    const yt = y.ticks(4).filter((t) => Number.isInteger(t));
    const m = { t: 22, r: 12, b: 28, l: textW(svg, yt.map(F.int), 'axis') + 12 };
    y.range([H - m.b, m.t]);
    const d0 = d3.utcDay.floor(pts[0].t), d1 = d3.utcDay.ceil(new Date(+pts[pts.length - 1].t + 1));
    const x = d3.scaleUtc().domain([d0, d1]).range([m.l, W - m.r]);
    const days = d3.utcDay.range(d0, d1);
    const step = Math.max(1, Math.ceil(days.length / Math.max(2, Math.floor((W - m.l - m.r) / 56))));
    svg.append('g').attr('class', 'gridl').attr('transform', 'translate(' + m.l + ',0)').call(d3.axisLeft(y).tickValues(yt).tickSize(-(W - m.l - m.r)).tickFormat(''));
    svg.append('g').attr('class', 'gridl').selectAll('line').data(days.slice(1)).join('line').attr('x1', (t) => x(t)).attr('x2', (t) => x(t)).attr('y1', m.t).attr('y2', H - m.b);
    svg.append('g').attr('class', 'axis').attr('transform', 'translate(' + m.l + ',0)').call(d3.axisLeft(y).tickValues(yt).tickFormat(F.int).tickSize(0).tickPadding(8)).call((g) => g.select('.domain').remove());
    svg.append('g').attr('class', 'axis').attr('transform', 'translate(0,' + (H - m.b) + ')')
      .call(d3.axisBottom(x).tickValues(days.filter((t, i) => i % step === 0).map((t) => d3.utcHour.offset(t, 12))).tickFormat(F.dayMon).tickSize(0).tickPadding(10));
    if (total) {
      svg.append('line').attr('class', 'ref').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(total)).attr('y2', y(total));
      svg.append('text').attr('class', 'reflabel').attr('x', m.l + 6).attr('y', y(total) - 6).text('Total kuota ' + F.int(total));
    }
    svg.append('path').datum(pts).attr('fill', 'none').attr('stroke-width', 2).style('stroke', 'var(--accent)').attr('d', d3.line().x((p) => x(p.t)).y((p) => y(p.v)));
    svg.append('g').selectAll('circle').data(pts).join('circle').attr('cx', (p) => x(p.t)).attr('cy', (p) => y(p.v)).attr('r', 3.5)
      .style('fill', 'var(--surface)').style('stroke', 'var(--accent)').attr('stroke-width', 2);
    const L = pts[pts.length - 1];
    svg.append('text').attr('class', 'vlabel strong').attr('x', x(L.t) - 8).attr('y', Math.max(12, y(L.v) - 10)).attr('text-anchor', 'end').text(F.int(L.v));
    const focus = svg.append('g').style('display', 'none');
    focus.append('line').attr('class', 'focus').attr('y1', m.t).attr('y2', H - m.b);
    focus.append('circle').attr('r', 5.5).style('fill', 'var(--accent)').style('stroke', 'var(--surface)').attr('stroke-width', 2);
    const nearest = (ev) => { const tx = x.invert(d3.pointer(ev, svg.node())[0]); let b = pts[0]; pts.forEach((p) => { if (Math.abs(p.t - tx) < Math.abs(b.t - tx)) b = p; }); return b; };
    const show = (ev) => {
      const b = nearest(ev);
      focus.style('display', null); focus.select('line').attr('x1', x(b.t)).attr('x2', x(b.t)); focus.select('circle').attr('cx', x(b.t)).attr('cy', y(b.v));
      showTip(ev, [['t-h', F.full(b.t)], ['t-v', M.label + ': ' + F.int(b.v) + (total ? ' (' + F.pct1(b.v / total) + ' dari total)' : '')], ['t-m', trunc(b.note, 220)]], node);
    };
    svg.append('rect').attr('class', 'hit').attr('x', m.l).attr('width', Math.max(0, W - m.l - m.r)).attr('height', H - m.b).style('fill', 'transparent')
      .on('pointermove', (ev) => { if (ev.pointerType !== 'touch') show(ev); })
      .on('pointerdown', show)
      .on('pointerleave', (ev) => { if (ev.pointerType !== 'touch') { focus.style('display', 'none'); hideTip(); } });
    svg.attr('aria-label', 'Grafik garis ' + M.label + ' per pengecekan: ' + F.int(pts[0].v) + ' pada ' + F.dayMon(pts[0].t) + ', lalu ' + F.int(L.v) + ' pada ' + F.dayMon(L.t) + '.');
  }

  // ================= Tabel =================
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
    const numeric = s.key === 'Kuota' || s.key === 'Gaji/bulan (Rp juta)';
    return rows.sort((a, b) => {
      const x = val(a), y = val(b);
      if (numeric && (x === -1) !== (y === -1)) return x === -1 ? 1 : -1;   // sel kosong selalu di bawah
      return (x < y ? -1 : x > y ? 1 : 0) * s.dir;
    });
  }
  function drawTable() {
    const tb = $('tbody'), more = $('tbl-more');
    const all = state.data.formasi || [];
    const rows = sortRows(filterRows(all));
    $('cnt-rows').textContent = F.int(rows.length);
    $('cnt-all').textContent = F.int(all.length);
    $('cnt-kursi').textContent = F.int(rows.reduce((t, r) => t + (num(r.Kuota) || 0), 0));
    if (!rows.length) {
      more.hidden = true;
      const tr = el('tr', 'is-empty'), td = el('td', 'msg', state.tstatus === 'baru' && !state.newKeys.size ? 'Tidak ada formasi baru di pembaruan terakhir.' : 'Tidak ada formasi yang cocok. Coba hapus kata kunci atau pilih Semua.');
      td.colSpan = 7; tr.appendChild(td); tb.replaceChildren(tr); return;
    }
    // Di HP baris tampil sebagai kartu; supaya halaman tidak terlalu panjang, tampilkan bertahap.
    const shown = mqPhone.matches ? rows.slice(0, state.tlimit) : rows;
    const left = rows.length - shown.length;
    more.hidden = left <= 0;
    more.textContent = 'Tampilkan ' + F.int(Math.min(TPAGE, left)) + ' lagi (sisa ' + F.int(left) + ')';
    const lab = { ya: 'Persis', mirip: 'Mirip', lainnya: 'Lainnya' };
    tb.replaceChildren(...shown.map((r) => {
      const tr = el('tr');
      const td = (txt, cls, label) => { const c = el('td', cls, txt == null || txt === '' ? '—' : String(txt)); if (label) c.dataset.label = label; tr.appendChild(c); return c; };
      const k = stKey(r['Studi Pembangunan?']);
      const sc = el('td', 'c-st');
      sc.appendChild(el('span', 'pill is-' + k, lab[k]));
      if (state.newKeys.has(fkey(r))) sc.appendChild(el('span', 'pill is-baru', 'Baru'));
      if (k === 'mirip') sc.appendChild(el('span', 'cell-note', MIRIP_NOTE));
      tr.appendChild(sc);
      const q = num(r.Kuota);
      // Di HP: instansi + lokasi singkat (provinsi atau unit) supaya kartu tetap ringkas.
      let lok = null;
      if (mqPhone.matches) {
        const c = String(r.Catatan || '');
        const pv = c.match(/Prov\.\s*([^·]+?)\s*(·|$)/);
        lok = pv ? pv[1].trim() : (c.includes('·') ? c.split('·')[0].split(' – ')[0].trim().replace(/^Direktorat Jenderal/, 'Ditjen').replace(/^Sekretariat Jenderal/, 'Setjen') : null);
      }
      td(r.Instansi + (lok ? ', ' + lok : ''), 'mid c-inst');
      const jc = el('td', 'mid c-jab'), ja = el('a', 'cell-link', r.Jabatan == null ? '—' : String(r.Jabatan));
      ja.href = 'formasi.html#f=' + fid(r); ja.title = 'Lihat detail dan tugas jabatan';
      jc.appendChild(ja); tr.appendChild(jc);
      td(q == null ? null : F.int(q) + (mqPhone.matches ? ' kursi' : ''), 'num c-q');
      td(r['Gaji/bulan (Rp juta)'] ? (mqPhone.matches ? 'Gaji Rp ' + r['Gaji/bulan (Rp juta)'] + ' juta/bulan' : r['Gaji/bulan (Rp juta)']) : null, 'mono c-gaji');
      td(r['Jurusan terdekat yang tercantum'], 'wide c-jur', 'Jurusan tercantum');
      td(r.Catatan, 'wide c-cat', 'Catatan');
      return tr;
    }));
  }
  // Setiap kali saringan/urutan berubah, mulai lagi dari 20 kartu pertama.
  const tableAgain = () => { state.tlimit = TPAGE; safe('Tabel', drawTable); };

  // ================= Kontrol =================
  function fillSelects() {
    const sp = $('sel-prov');
    const provs = state.M.perProv.map((r) => r.Provinsi).sort((a, b) => a.localeCompare(b, 'id'));
    sp.replaceChildren(...provs.map((n) => new Option(n, n)));
    sp.value = provPick(state.M).provinsi;
    const si = $('sel-inst');
    const insts = [...new Set((state.data.formasi || []).map((r) => r.Instansi).filter(Boolean).map(String))].sort((a, b) => a.localeCompare(b, 'id'));
    si.replaceChildren(new Option('Semua instansi', ''), ...insts.map((n) => new Option(n, n)));
    si.value = state.tinst;
  }
  function setProv(p) {
    state.prov = p;
    try { localStorage.setItem('cpns-prov', p); } catch (e) { /* abaikan */ }
    $('sel-prov').value = p;
    safe('Teks', fillText); safe('Grafik provinsi', drawProv, 'ch-prov');
  }

  function bindTheme() {
    const seg = $('seg-theme');
    const btns = seg.querySelectorAll('button[data-theme]');
    const cur = document.documentElement.getAttribute('data-theme') || 'auto';
    btns.forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute('data-theme') === cur)));
    btns.forEach((b) => b.addEventListener('click', () => {
      const t = b.getAttribute('data-theme');
      if (t === 'auto') document.documentElement.removeAttribute('data-theme'); else document.documentElement.setAttribute('data-theme', t);
      try { if (t === 'auto') localStorage.removeItem('cpns-theme'); else localStorage.setItem('cpns-theme', t); } catch (e) { /* abaikan */ }
      btns.forEach((o) => o.setAttribute('aria-pressed', String(o === b)));
      if (state.M) drawCharts();
    }));
  }
  function bindShare() {
    const btn = $('btn-share'), label = btn.querySelector('span');
    let timer = null;
    btn.addEventListener('click', async () => {
      const url = location.href.split('#')[0];
      let ok = true;
      try { await navigator.clipboard.writeText(url); } catch (e) { ok = false; }
      if (!ok) { window.prompt('Salin link ini:', url); return; }
      label.textContent = 'Tersalin'; btn.classList.add('is-done');
      clearTimeout(timer); timer = setTimeout(() => { label.textContent = 'Salin link'; btn.classList.remove('is-done'); }, 2000);
    });
  }
  function bindControls() {
    $('sel-prov').addEventListener('change', (e) => setProv(e.target.value));
    $('sel-inst').addEventListener('change', (e) => { state.tinst = e.target.value; tableAgain(); });
    let timer = null;
    $('tbl-q').addEventListener('input', (e) => { clearTimeout(timer); timer = setTimeout(() => { state.tq = e.target.value; tableAgain(); }, 150); });
    document.querySelectorAll('.seg[data-seg]').forEach((seg) => {
      const kind = seg.getAttribute('data-seg'), btns = seg.querySelectorAll('button[data-v]');
      btns.forEach((b) => b.addEventListener('click', () => {
        btns.forEach((o) => o.setAttribute('aria-pressed', String(o === b)));
        const v = b.getAttribute('data-v');
        if (kind === 'trend') { state.trend = v; safe('Grafik tren', drawTrend, 'ch-tren'); }
        else if (kind === 'kek') { state.kek = v; safe('Grafik keketatan', drawKek, 'ch-kek'); }
        else if (kind === 'tstatus') { state.tstatus = v; tableAgain(); }
      }));
    });
    $('tbl-sort').addEventListener('change', (e) => {
      const [key, dir] = e.target.value ? e.target.value.split('|') : [null, 1];
      state.sort = { key, dir: Number(dir) || 1 };
      document.querySelectorAll('#tbl th[data-field]').forEach((h) => h.setAttribute('aria-sort', key && h.getAttribute('data-field') === key ? (state.sort.dir > 0 ? 'ascending' : 'descending') : 'none'));
      tableAgain();
    });
    $('tbl-more').addEventListener('click', () => {
      const before = state.tlimit;
      state.tlimit += TPAGE; safe('Tabel', drawTable);
      const next = document.querySelectorAll('#tbody tr')[before];   // fokus ke kartu pertama yang baru muncul
      if (next) { const a = next.querySelector('a'); if (a) a.focus({ preventScroll: true }); }
    });
    mqPhone.addEventListener('change', () => safe('Tabel', drawTable));
    document.querySelectorAll('#tbl th[data-field]').forEach((th) => {
      const go = () => {
        const key = th.getAttribute('data-field'), s = state.sort;
        if (s.key === key) s.dir = -s.dir; else { s.key = key; s.dir = key === 'Kuota' || key === 'Gaji/bulan (Rp juta)' ? -1 : 1; }
        document.querySelectorAll('#tbl th[data-field]').forEach((h) => h.setAttribute('aria-sort', h === th ? (s.dir > 0 ? 'ascending' : 'descending') : 'none'));
        tableAgain();
      };
      th.addEventListener('click', go);
      th.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    });
  }

  // ================= Mulai =================
  // Tiap komponen dibungkus sendiri: satu yang gagal tidak mematikan yang lain.
  function safe(what, fn, chartId) {
    try { fn(); }
    catch (e) {
      console.error(what, e);
      if (chartId) msg($(chartId), what + ' belum bisa digambar. Muat ulang halaman, atau laporkan kalau tetap gagal.');
    }
  }
  const CHARTS = [['ch-prov', drawProv, 'Grafik provinsi'], ['ch-bidang', drawBidang, 'Grafik bidang'], ['ch-tren', drawTrend, 'Grafik tren'], ['ch-kek', drawKek, 'Grafik keketatan']];
  function drawCharts() { CHARTS.forEach(([id, fn, what]) => safe(what, fn, id)); }

  function observeCharts() {
    if (!('ResizeObserver' in window)) { window.addEventListener('resize', () => drawCharts()); return; }
    const widths = new Map(), queued = new Set();
    const ro = new ResizeObserver((entries) => {
      entries.forEach((en) => {
        const w = Math.round(en.contentRect.width);
        if (widths.get(en.target.id) === w) return;
        const firstSeen = !widths.has(en.target.id);
        widths.set(en.target.id, w);
        if (firstSeen) return;
        queued.add(en.target.id);
      });
      if (queued.size) requestAnimationFrame(() => {
        CHARTS.forEach(([id, fn, what]) => { if (queued.has(id)) safe(what, fn, id); });
        queued.clear();
      });
    });
    CHARTS.forEach(([id]) => ro.observe($(id)));
  }

  function showLoadError(reason) {
    const main = $('konten');
    const card = el('section', 'error-card');
    card.setAttribute('role', 'alert');
    card.appendChild(el('h2', null, 'Data belum bisa dimuat'));
    card.appendChild(el('p', null, 'Halaman gagal mengambil data formasi (' + reason + '). Periksa koneksi internet, lalu muat ulang. Kalau masih gagal, data sedang diperbarui; coba lagi beberapa menit lagi.'));
    const btn = el('button', 'btn', 'Muat ulang');
    btn.type = 'button';
    btn.addEventListener('click', () => location.reload());
    card.appendChild(btn);
    main.replaceChildren(card);
    document.querySelectorAll('[data-k]').forEach((n) => { n.textContent = '—'; });
    // Kalimat ringkas tanpa angka hanya membingungkan; sembunyikan sampai data ada.
    const lede = document.querySelector('.lede'); if (lede) lede.hidden = true;
    const t = document.querySelector('.head-meta time'); if (t && t.parentElement) t.parentElement.hidden = true;
    const fn = $('foot-note'); if (fn) fn.replaceChildren(fn.firstChild, document.createTextNode(' Selalu pegang pengumuman di sscasn.bkn.go.id.'));
  }

  async function init() {
    bindTheme(); bindShare();
    let data;
    try {
      const res = await fetch('data/data.json', { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      data = await res.json();
      if (!data || typeof data !== 'object') throw new Error('format data tidak dikenali');
    } catch (e) {
      showLoadError(e && e.message ? e.message : 'galat tidak dikenal');
      return;
    }
    state.data = data;
    try { state.M = compute(data); } catch (e) { console.error(e); showLoadError('data tidak bisa dihitung'); return; }
    bindControls();
    safe('Teks', fillText);
    safe('Jadwal', fillSchedule);
    safe('Pilihan', fillSelects);
    safe('Pilihan instansi', fillInstPicker);
    safe('Catatan pembaruan', renderUpdates);
    drawCharts();
    safe('Tabel', drawTable);
    observeCharts();
    setInterval(() => safe('Teks', fillText), 60e3);
  }

  init();
})();
