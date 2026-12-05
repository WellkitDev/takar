/* Takar — inti: penyimpanan, kerangka halaman, tabel, laci, grafik, ekspor */
(function () {
  'use strict';
  const SEED = window.SEED;
  const KEY = 'takar.db.v' + SEED.version;
  const clone = o => JSON.parse(JSON.stringify(o));
  let DB = null;
  try { DB = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { DB = null; }
  if (!DB || !DB.tenants) DB = clone(SEED);
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(DB)); } catch (e) { console.warn('Gagal menyimpan', e); } };

  // ---------- util ----------
  function h(tag, attrs, ...kids) {
    const e = document.createElement(tag); let val;
    if (attrs) for (const k in attrs) {
      const v = attrs[k]; if (v == null || v === false) continue;
      if (k === 'class') e.className = v; else if (k === 'html') e.innerHTML = v; else if (k === 'value') val = v;
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v);
      else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
      else e.setAttribute(k, v === true ? '' : v);
    }
    kids.flat(Infinity).forEach(c => { if (c == null || c === false) return; e.append(c.nodeType ? c : document.createTextNode(String(c))); });
    if (val !== undefined) e.value = val;
    return e;
  }
  const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const BLNP = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const D = s => new Date(s + 'T00:00:00');
  const pad = n => String(n).padStart(2, '0');
  const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const addDays = (s, n) => { const d = D(s); d.setDate(d.getDate() + n); return iso(d); };
  const tgl = s => s ? +s.slice(8) + ' ' + BLN[+s.slice(5, 7) - 1] + ' ' + s.slice(0, 4) : '';
  const hari = s => HARI[D(s).getDay()];
  const bulan = m => BLNP[+m.slice(5, 7) - 1] + ' ' + m.slice(0, 4);
  const num = (n, d) => n == null ? '—' : Number(n).toLocaleString('id-ID', { maximumFractionDigits: d == null ? 1 : d });
  const rp = n => n == null ? '—' : (n < 0 ? '−' : '') + 'Rp ' + Math.abs(Math.round(n)).toLocaleString('id-ID');
  const jt = n => { const a = Math.abs(n); return (n < 0 ? '−' : '') + (a >= 1e9 ? (a / 1e9).toLocaleString('id-ID', { maximumFractionDigits: 2 }) + ' M' : a >= 1e6 ? (a / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' jt' : Math.round(a).toLocaleString('id-ID')); };
  const idx = a => Object.fromEntries((a || []).map(x => [x.id, x]));
  const sum = (a, f) => a.reduce((t, x) => t + (f(x) || 0), 0);
  const uid = p => p + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36);

  const ICON = {
    home: '<path d="M2 7l6-5 6 5v7H2z"/>', cal: '<rect x="2" y="3" width="12" height="11" rx="1.5"/><path d="M2 6.5h12M5 1.5v3M11 1.5v3"/>',
    list: '<path d="M3 4h10M3 8h10M3 12h10"/>', doc: '<path d="M4 1.5h5l3 3v10H4zM9 1.5v3h3"/>', target: '<circle cx="8" cy="8" r="6"/><circle cx="8" cy="8" r="2"/>',
    inbox: '<path d="M2 9l2-6h8l2 6v4H2zM2 9h4l1 2h2l1-2h4"/>', cart: '<path d="M1.5 2h2l2 8h7l1.5-6H4.5"/><circle cx="6" cy="13" r="1"/><circle cx="12" cy="13" r="1"/>',
    box: '<path d="M2 5l6-3 6 3v6l-6 3-6-3zM2 5l6 3 6-3M8 8v6"/>', wallet: '<rect x="2" y="4" width="12" height="9" rx="1.5"/><path d="M10 8.5h4"/>',
    chart: '<path d="M2 14h12M4 14V8M8 14V3M12 14v-4"/>', tag: '<path d="M2 2h6l6 6-6 6-6-6z"/><circle cx="5" cy="5" r="1"/>',
    truck: '<path d="M1.5 4h8v7h-8zM9.5 7h3l2 2v2h-5"/><circle cx="4.5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/>',
    pin: '<path d="M8 14s4.5-4 4.5-7.5a4.5 4.5 0 10-9 0C3.5 10 8 14 8 14z"/><circle cx="8" cy="6.5" r="1.5"/>',
    users: '<circle cx="6" cy="5" r="2.5"/><path d="M1.5 14c0-2.5 2-4 4.5-4s4.5 1.5 4.5 4M11 3a2.5 2.5 0 010 5M12 10c1.5.4 2.5 1.8 2.5 4"/>',
    swap: '<path d="M3 5h10l-3-3M13 11H3l3 3"/>', help: '<circle cx="8" cy="8" r="6"/><path d="M6.3 6.2a1.8 1.8 0 113 1.3c-.7.5-1.3.9-1.3 1.8M8 11.6v.2"/>',
    plus: '<path d="M8 3v10M3 8h10"/>', search: '<circle cx="7" cy="7" r="4.5"/><path d="M10.5 10.5L14 14"/>', x: '<path d="M4 4l8 8M12 4l-8 8"/>',
    down: '<path d="M8 2v8M5 7l3 3 3-3M3 13h10"/>', up: '<path d="M8 11V3M5 6l3-3 3 3M3 13h10"/>', building: '<path d="M3 14V2h7v12M10 6h3v8M1.5 14h13M5.5 5h2M5.5 8h2M5.5 11h2"/>',
    grid: '<rect x="2" y="2" width="12" height="12" rx="1.5"/><path d="M2 6h12M2 10h12M6 2v12"/>', board: '<rect x="2" y="2" width="3.5" height="12" rx="1"/><rect x="6.5" y="2" width="3.5" height="8" rx="1"/><rect x="11" y="2" width="3" height="10" rx="1"/>',
    arrow: '<path d="M3 8h10M9 4l4 4-4 4"/>', print: '<path d="M4 6V2h8v4M4 11H2V6h12v5h-2M4 9h8v5H4z"/>', check: '<path d="M3 8.5l3 3 7-7"/>'
  };
  function ic(n) { const t = document.createElement('template'); t.innerHTML = '<svg class="ic" viewBox="0 0 16 16">' + (ICON[n] || '') + '</svg>'; return t.content.firstChild; }

  // ---------- data ----------
  const T = () => DB.tenants.find(t => t.id === DB.ui.tenantId) || DB.tenants[0];
  const ROLES = {
    owner: { label: 'Owner', pages: '*' },
    qc: { label: 'Quality Control', pages: ['dashboard', 'pengajuan', 'pembelian', 'anggaran', 'gudang', 'barang', 'laporan', 'panduan'] },
    purchasing: { label: 'Admin Purchasing', pages: ['dashboard', 'pengajuan', 'pembelian', 'gudang', 'barang', 'supplier', 'panduan'] },
    staff: { label: 'Staff', pages: ['dashboard', 'pembelian', 'menu', 'panduan'] },
    accounting: { label: 'Accounting HO', pages: ['dashboard', 'pembelian', 'pembayaran', 'biaya', 'laporan', 'tagihan', 'supplier', 'panduan'] },
    gudang_site: { label: 'Admin Gudang Site', pages: ['dashboard', 'pengajuan', 'gudang', 'barang', 'panduan'] },
    gudang_ho: { label: 'Admin Gudang HO', pages: ['dashboard', 'pengajuan', 'gudang', 'barang', 'panduan'] },
    peakmeal: { label: 'Peakmeal Leader', pages: ['dashboard', 'porsi', 'menu', 'panduan'] },
    office_site: { label: 'Admin Office Site', pages: ['dashboard', 'porsi', 'pengajuan', 'panduan'] },
    support: { label: 'Support Leader', pages: ['dashboard', 'biaya', 'panduan'] },
    pjo: { label: 'PJO', ro: true, pages: ['dashboard', 'porsi', 'tagihan', 'gudang', 'anggaran', 'panduan'] },
    deputi: { label: 'Deputi', ro: true, pages: ['dashboard', 'porsi', 'tagihan', 'gudang', 'anggaran', 'panduan'] }
  };
  const role = (...r) => r.includes(DB.ui.role);
  const ro = () => !!(ROLES[DB.ui.role] || {}).ro || ditangguhkan();
  const siapa = () => { const u = T().users.find(x => x.peran === DB.ui.role); return (u ? u.nama + ' · ' : '') + label(DB.ui.role); };
  const kini = () => SEED.today + ' ' + new Date().toTimeString().slice(0, 5);
  const catat = (dok, aksi, ket) => { (dok.log = dok.log || []).push({ t: kini(), oleh: siapa(), aksi, ket: ket || '' }); };
  // tugas per peran: kuning = menunggu Anda, biru = dikerjakan orang lain, merah = bermasalah
  function tugas(t) {
    const w = (...r) => role('owner', ...r) ? 'yellow' : 'blue', out = [];
    const pj = s => t.pengajuan.filter(p => p.status === s).length;
    const add = (page, warna, n, teks, tab) => { if (n && can(page)) out.push({ page, warna, n, teks, tab }); };
    const tbh = t.pengajuan.filter(p => p.status === 'Diajukan' && p.induk).length;
    add('pengajuan', w('qc'), pj('Diajukan'), 'pengajuan menunggu ACC Quality Control' + (tbh ? ' (' + tbh + ' order tambahan)' : ''), 'Menunggu ACC');
    add('pengajuan', w('purchasing'), pj('Disetujui'), 'pengajuan sudah di-ACC, menunggu nota Purchasing', 'Menunggu nota');
    add('pengajuan', w('gudang_site'), pj('Diproses'), 'pengiriman menunggu diterima di site', 'Menunggu barang');
    add('pengajuan', 'red', pj('Ditolak'), 'pengajuan ditolak', 'Ditolak');
    const nt = t.pembelian.filter(p => p.status === 'Diterima');
    add('pembelian', w('accounting'), nt.filter(p => p.bayar !== 'Lunas').length, 'nota belum dibayar', 'Belum dibayar');
    add('pembelian', w('qc'), nt.filter(p => p.bayar === 'Lunas' && p.audit !== 'Sudah').length, 'nota lunas belum diaudit', 'Belum diaudit');
    const kemarin = addDays(SEED.today, -1);
    add('porsi', w('peakmeal'), new Set(t.porsi.filter(p => p.tanggal <= kemarin && p.tanggal.slice(0, 7) === SEED.today.slice(0, 7) && p.realisasi == null).map(p => p.tanggal + (idx(t.layanan)[p.layananId] || {}).waktu)).size, 'waktu makan belum diisi realisasinya', null);
    add('barang', w('qc'), t.barang.filter(b => b.tinjau === 'Belum').length, 'barang baru belum ditinjau', null);
    add('biaya', w('accounting'), (t.biaya || []).filter(b => b.status === 'Diajukan').length, 'biaya lain menunggu dibayar', 'Menunggu dibayar');
    return out;
  }
  function kartuTugas(page) {
    const list = tugas(T()).filter(x => x.page === page); if (!list.length) return null;
    return h('div', { class: 'tugas' }, list.map(x => h('div', { class: 'tg ' + x.warna, onclick: x.tab ? () => { (GS[pageId + ':' + x.page] = GS[pageId + ':' + x.page] || {}).tabPilih = x.tab; render(); } : null },
      h('b', null, x.n), h('span', null, x.teks), h('small', null, x.warna === 'yellow' ? 'Menunggu Anda' : x.warna === 'red' ? 'Perlu dilihat' : 'Dikerjakan peran lain'))));
  }
  const can = p => { if (DB.ui.role === 'owner') return true; const a = (T().akses || {})[DB.ui.role]; if (a && p in a) return a[p]; const r = ROLES[DB.ui.role] || ROLES.owner; return r.pages === '*' || r.pages.includes(p); };
  const label = k => (T().peranLabel || {})[k] || (ROLES[k] || {}).label || k;
  const lisensi = t => (DB.lisensi || []).find(l => l.tenantId === t.id) || null;
  const ditangguhkan = () => { const l = lisensi(T()); return !!l && (l.status === 'Ditangguhkan' || l.sampai < SEED.today); };
  const inProj = pid => DB.ui.projectId === 'all' || pid === DB.ui.projectId;
  function tarifOf(t, pid, lid) {
    const c = t.tarif.filter(x => x.projectId === pid && x.layananId === lid).sort((a, b) => a.berlaku < b.berlaku ? 1 : -1)[0];
    return c || { tarif: 0, minPorsi: 0 };
  }
  function pend(t, p) {
    const tr = tarifOf(t, p.projectId, p.layananId);
    return { tarif: tr.tarif, min: tr.minPorsi || 0,
      r: p.rencana != null ? p.rencana * tr.tarif : null, o: p.pob != null ? p.pob * tr.tarif : null,
      a: p.realisasi != null ? Math.max(p.realisasi, tr.minPorsi || 0) * tr.tarif : null };
  }
  function bebanLines(t) {
    const G = idx(t.gudang), B = idx(t.barang), out = [];
    t.pembelian.forEach(p => {
      const g = G[p.gudangId]; if (p.status !== 'Diterima' || !g || g.tipe !== 'Site') return;
      p.items.forEach(i => out.push({ tanggal: p.tanggal, projectId: g.projectId, supplierId: p.supplierId, barangId: i.barangId, kategoriId: (B[i.barangId] || {}).kategoriId, qty: i.qty, nilai: i.qty * i.harga, sumber: 'Pembelian langsung', ref: p.no }));
    });
    t.transfer.forEach(x => {
      const g = G[x.ke]; if (x.status !== 'Diterima' || !g) return;
      x.items.forEach(i => out.push({ tanggal: x.tanggal, projectId: g.projectId, supplierId: i.supplierId, barangId: i.barangId, kategoriId: (B[i.barangId] || {}).kategoriId, qty: i.qty, nilai: i.qty * i.harga, sumber: 'Dari gudang HO', ref: x.no }));
    });
    return out;
  }
  function stok(t) {
    const m = {}; const k = (g, b) => (m[g + '|' + b] = m[g + '|' + b] || { gudangId: g, barangId: b, masuk: 0, keluar: 0, nilai: 0 });
    t.pembelian.forEach(p => { if (p.status === 'Diterima') p.items.forEach(i => { const s = k(p.gudangId, i.barangId); s.masuk += i.qty; s.nilai += i.qty * i.harga; }); });
    t.transfer.forEach(x => x.items.forEach(i => { const o = k(x.dari, i.barangId); o.keluar += i.qty; o.nilai -= i.qty * i.harga; if (x.status === 'Diterima') { const s = k(x.ke, i.barangId); s.masuk += i.qty; s.nilai += i.qty * i.harga; } }));
    return Object.values(m).map(s => ({ ...s, saldo: s.masuk - s.keluar }));
  }
  function nextNo(arr, pre, tanggal) {
    const p = pre + '-' + tanggal.slice(2, 4) + tanggal.slice(5, 7) + '-';
    const n = Math.max(0, ...arr.filter(x => (x.no || '').startsWith(p)).map(x => +x.no.slice(p.length) || 0)) + 1;
    return p + String(n).padStart(3, '0');
  }
  function months(t) {
    const s = new Set(t.porsi.map(p => p.tanggal.slice(0, 7))); t.pembelian.forEach(p => s.add(p.tanggal.slice(0, 7))); s.add(SEED.today.slice(0, 7));
    return [...s].sort();
  }

  // ---------- kerangka ----------
  const NAV = [
    { items: [['dashboard', 'Ringkasan', 'home']] },
    { sec: 'Pendapatan', items: [['menu', 'Menu bulanan', 'cal'], ['porsi', 'Realisasi porsi', 'list'], ['tagihan', 'Invoice', 'doc']] },
    { sec: 'Biaya', items: [['anggaran', 'Anggaran', 'target'], ['pengajuan', 'Pengajuan gudang', 'inbox'], ['pembelian', 'Nota pembelian', 'cart'], ['gudang', 'Gudang & stok', 'box'], ['pembayaran', 'Pembayaran', 'wallet'], ['biaya', 'Biaya lain', 'doc']] },
    { sec: 'Laporan', items: [['laporan', 'Laporan', 'chart']] },
    { sec: 'Data master', items: [['barang', 'Barang', 'tag'], ['supplier', 'Supplier', 'truck'], ['tarif', 'Layanan & tarif', 'doc'], ['proyek', 'Proyek & gudang', 'pin'], ['pengguna', 'Pengguna', 'users'], ['akses', 'Hak akses & menu', 'target'], ['data', 'Ekspor & impor', 'swap']] },
    { sec: 'Bantuan', items: [['panduan', 'Cara kerja & tanya jawab', 'help']] }
  ];
  const NAV_PROV = [{ sec: 'Penyedia layanan', items: [['penyedia', 'Pelanggan', 'building'], ['setup', 'Daftarkan pelanggan', 'plus'], ['panduan', 'Cara kerja & tanya jawab', 'help']] }];
  const PROV = ['penyedia', 'setup'];
  const PAGES = {};
  let pageId, pageEl;

  function start() {
    pageId = document.body.dataset.page;
    const app = document.getElementById('app'); app.innerHTML = '';
    const P = PAGES[pageId];
    if (P.bare) { P.render(app); return; }
    const t = T(), prov = PROV.includes(pageId);
    const nmMenu = i => (!prov && (t.menuLabel || {})[i[0]]) || i[1];
    const judul = (!prov && (t.menuLabel || {})[pageId]) || P.title;
    const pop = h('div', { class: 'pop' }, h('small', null, prov ? 'Panel penyedia' : 'takar/' + (t.kode || '')), h('a', { href: 'index.html' }, ic('arrow'), 'Keluar'));
    const ws = h('div', { class: 'ws', onclick: e => { e.stopPropagation(); pop.classList.toggle('on'); } },
      h('span', { class: 'ws-logo' }, prov ? 'T' : t.nama.replace(/^(PT|CV)\s+/i, '')[0]),
      h('span', { class: 'ws-name' }, prov ? 'Takar' : t.nama, h('div', { class: 'ws-sub' }, prov ? 'Panel penyedia layanan' : t.jenis + ' · ' + t.projects.length + ' proyek')), pop);
    document.addEventListener('click', e => { pop.classList.remove('on'); if (!e.target.closest('.side')) document.body.classList.remove('nav-open'); });
    document.body.classList.remove('nav-open');
    const tg = prov ? [] : tugas(t), lencana = p => sum(tg.filter(x => x.page === p && x.warna !== 'blue'), x => x.n), merah = p => tg.some(x => x.page === p && x.warna === 'red');
    const nav = h('nav', { class: 'nav' }, (prov ? NAV_PROV : NAV).filter(s => prov || s.items.some(i => can(i[0]))).map(s => [s.sec && h('div', { class: 'nav-sec' }, s.sec),
      s.items.filter(i => prov || can(i[0])).map(i => h('a', { href: i[0] + '.html', class: i[0] === pageId ? 'on' : '' }, ic(i[2]), nmMenu(i), lencana(i[0]) ? h('span', { class: 'badge' + (merah(i[0]) ? ' red' : '') }, lencana(i[0])) : null))]));
    const side = h('aside', { class: 'side' }, ws, nav, h('div', { class: 'side-foot' }, h('b', null, 'Takar · prototipe'), h('div', null, 'Data contoh, posisi ' + tgl(SEED.today))));
    const sec = (NAV.find(s => s.items.some(i => i[0] === pageId)) || {}).sec;
    const selP = h('select', { class: 'sel', onchange: e => { DB.ui.projectId = e.target.value; save(); render(); } }, h('option', { value: 'all' }, 'Semua proyek'), t.projects.map(p => h('option', { value: p.id }, p.nama)));
    selP.value = t.projects.some(p => p.id === DB.ui.projectId) ? DB.ui.projectId : 'all'; DB.ui.projectId = selP.value;
    const ms = months(t); if (!ms.includes(DB.ui.month)) DB.ui.month = ms[ms.length - 1];
    const selM = h('select', { class: 'sel', value: DB.ui.month, onchange: e => { DB.ui.month = e.target.value; save(); render(); } }, ms.map(m => h('option', { value: m }, bulan(m))));
    const selR = h('select', { class: 'sel', value: DB.ui.role, onchange: e => { DB.ui.role = e.target.value; save(); start(); } }, Object.keys(ROLES).map(k => h('option', { value: k }, label(k))));
    const top = h('div', { class: 'top' }, h('button', { class: 'btn ghost hamb', title: 'Menu', onclick: e => { e.stopPropagation(); document.body.classList.toggle('nav-open'); } }, ic('list')), h('div', { class: 'crumb' }, prov ? 'Takar' : t.nama, sec ? ' / ' + sec : '', ' / ', h('b', null, judul)), h('div', { class: 'sp' }),
      prov ? null : [h('label', null, 'Proyek', selP), h('label', null, 'Periode', selM), h('label', null, 'Lihat sebagai', selR), lonceng(tg)]);
    pageEl = h('div', { class: 'page' });
    app.append(h('div', { class: 'shell' }, side, h('div', { class: 'main' }, top, h('div', { class: 'content' }, pageEl))));
    document.title = judul + ' · Takar';
    render();
    if (location.hash && P.open) P.open(decodeURIComponent(location.hash.slice(1)));
  }
  function lonceng(tg) {
    const perlu = tg.filter(x => x.warna !== 'blue'), n = sum(perlu, x => x.n);
    const pop = h('div', { class: 'pop bell' }, h('small', null, 'Notifikasi'), tg.length ? tg.map(x => h('a', { href: x.page + '.html' }, h('span', { class: 'dot ' + (x.warna === 'red' ? 'red' : x.warna === 'yellow' ? 'yellow' : 'blue') }), h('span', null, x.n + ' ' + x.teks))) : h('small', null, 'Tidak ada yang menunggu.'));
    const b = h('div', { class: 'bellwrap' }, h('button', { class: 'btn ghost', title: 'Notifikasi', onclick: e => { e.stopPropagation(); pop.classList.toggle('on'); } }, ic('inbox'), n ? h('span', { class: 'badge' }, n) : null), pop);
    document.addEventListener('click', () => pop.classList.remove('on'));
    return b;
  }
  function render() {
    const P = PAGES[pageId]; pageEl.innerHTML = '';
    const prov = PROV.includes(pageId), t = T();
    pageEl.append(h('h1', null, ic(P.icon), (!prov && (t.menuLabel || {})[pageId]) || P.title), h('p', { class: 'lead' }, P.lead || ''));
    if (!prov && ditangguhkan()) pageEl.append(h('div', { class: 'note warn', style: { marginBottom: '16px' } }, h('b', null, 'Lisensi tidak aktif. '), 'Data hanya bisa dilihat dan diekspor sampai lisensi diperpanjang oleh penyedia.'));
    if (!PROV.includes(pageId) && !can(pageId)) {
      pageEl.append(h('div', { class: 'empty' }, h('b', null, 'Peran "' + label(DB.ui.role) + '" tidak punya akses ke halaman ini'), 'Ganti lewat pilihan "Lihat sebagai" di kanan atas untuk melihat isinya.')); return;
    }
    P.render(pageEl);
  }

  // ---------- laci, formulir, toast ----------
  let cur = null;
  function closeDrawer() { if (!cur) return; const c = cur; cur = null; c.sc.classList.remove('on'); c.d.classList.remove('on'); setTimeout(() => { c.sc.remove(); c.d.remove(); }, 180); if (location.hash) history.replaceState(null, '', location.pathname); }
  function drawer(o) {
    if (cur) { cur.sc.remove(); cur.d.remove(); cur = null; }
    const sc = h('div', { class: 'scrim', onclick: closeDrawer });
    const d = h('div', { class: 'drawer' },
      h('div', { class: 'dr-h' }, h('div', null, h('h2', null, o.title), o.sub && h('p', null, o.sub)), h('button', { class: 'btn ghost x', onclick: closeDrawer, title: 'Tutup' }, ic('x'))),
      h('div', { class: 'dr-b' }, o.body),
      o.actions && o.actions.length ? h('div', { class: 'dr-f' }, o.actions.map(a => h('button', { class: 'btn ' + (a.pri ? 'pri' : a.danger ? 'danger' : ''), onclick: a.on }, a.label))) : null);
    document.body.append(sc, d); cur = { sc, d };
    requestAnimationFrame(() => { sc.classList.add('on'); d.classList.add('on'); });
  }
  function form(fields, obj) {
    const els = {}, el = h('div', { class: 'form' });
    fields.forEach(f => {
      const v = obj ? obj[f.key] : undefined; let inp;
      if (f.type === 'select') { const opts = typeof f.opts === 'function' ? f.opts() : f.opts; inp = h('select', { class: 'in' }, opts.map(o => h('option', { value: o[0] }, o[1]))); inp.value = v == null ? (opts[0] || [''])[0] : v; }
      else if (f.type === 'area') { inp = h('textarea', { class: 'in', rows: 3 }); inp.value = v == null ? '' : v; }
      else { inp = h('input', { class: 'in', type: f.type || 'text' }); inp.value = v == null ? (f.def == null ? '' : f.def) : v; }
      if (f.ro) inp.disabled = true;
      els[f.key] = inp; el.append(h('label', null, f.label), inp);
    });
    return { el, els, get() { const o = {}; fields.forEach(f => { let v = els[f.key].value; if (f.type === 'number') v = v === '' ? null : +v; if (f.nullable && v === '') v = null; o[f.key] = v; }); return o; } };
  }
  let toastEl, toastT;
  function toast(msg) { if (!toastEl) { toastEl = h('div', { class: 'toast' }); document.body.append(toastEl); } toastEl.textContent = msg; toastEl.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('on'), 2600); }

  // ---------- tabel ----------
  const GS = {};
  function Grid(o) {
    const cols = o.columns, C = Object.fromEntries(cols.map(c => [c.key, c]));
    const st = GS[pageId + ':' + o.id] = Object.assign({ sort: o.sort || null, group: o.group || '', filt: {}, q: '', closed: {}, tab: null }, GS[pageId + ':' + o.id] || {});
    if (st.tabPilih) { st.tab = st.tabPilih; st.tabPilih = null; }
    const tabs = o.tabs || null;
    if (tabs && !tabs.some(x => x.label === st.tab)) st.tab = (tabs.find(x => x.untuk && x.untuk.includes(DB.ui.role) && o.rows().some(x.f)) || tabs.find(x => x.utama && o.rows().some(x.f)) || tabs[tabs.length - 1]).label;
    const raw = (c, r) => c.val ? c.val(r) : r[c.key];
    const txt = (c, r) => { const v = raw(c, r); return v == null ? '' : c.fmt ? c.fmt(v, r) : c.type === 'date' ? tgl(v) : String(v); };
    const isNum = c => ['rp', 'num', 'input', 'pct'].includes(c.type);
    const all = o.rows();
    const wrap = h('div', { class: 'gwrap' });
    if (o.maxHeight) wrap.style.maxHeight = o.maxHeight;
    const bar = h('div', { class: 'gbar' });
    (o.filters || []).forEach(k => {
      const c = C[k], vals = [...new Set(all.map(r => txt(c, r)))].filter(Boolean).sort();
      const s = h('select', { class: 'chip' + (st.filt[k] ? ' act' : ''), onchange: e => { st.filt[k] = e.target.value; s.classList.toggle('act', !!e.target.value); draw(); } }, h('option', { value: '' }, c.label + ': semua'), vals.map(v => h('option', { value: v }, v)));
      s.value = vals.includes(st.filt[k]) ? st.filt[k] : ''; st.filt[k] = s.value; bar.append(s);
    });
    if (o.groupable) {
      const s = h('select', { class: 'chip' + (st.group ? ' act' : ''), onchange: e => { st.group = e.target.value; s.classList.toggle('act', !!e.target.value); draw(); } }, h('option', { value: '' }, 'Tanpa kelompok'), o.groupable.map(k => h('option', { value: k }, 'Kelompok: ' + C[k].label)));
      s.value = st.group; bar.append(s);
    }
    if (o.search !== false) bar.append(h('div', { class: 'search' }, ic('search'), h('input', { placeholder: 'Cari', value: st.q, oninput: e => { st.q = e.target.value; draw(); } })));
    bar.append(h('div', { class: 'sp' }));
    (o.actions || []).forEach(a => bar.append(h('button', { class: 'btn' + (a.pri ? ' pri' : ''), onclick: a.on }, a.icon && ic(a.icon), a.label)));
    if (o.exportName) bar.append(h('button', { class: 'btn', onclick: doExport }, ic('down'), 'Excel'));
    if (o.onAdd && !ro()) bar.append(h('button', { class: 'btn pri', onclick: o.onAdd }, ic('plus'), o.addLabel || 'Tambah'));

    function now() {
      let rs = o.rows().slice();
      if (tabs) { const tb = tabs.find(x => x.label === st.tab); if (tb) rs = rs.filter(tb.f); }
      for (const k in st.filt) if (st.filt[k]) rs = rs.filter(r => txt(C[k], r) === st.filt[k]);
      if (st.q) { const q = st.q.toLowerCase(); rs = rs.filter(r => cols.some(c => !isNum(c) && txt(c, r).toLowerCase().includes(q))); }
      if (st.sort) { const c = C[st.sort.key], d = st.sort.dir; rs.sort((a, b) => { const x = raw(c, a), y = raw(c, b); return (x == null ? -Infinity : x) < (y == null ? -Infinity : y) ? -d : (x == null ? -Infinity : x) > (y == null ? -Infinity : y) ? d : 0; }); }
      return rs;
    }
    function cell(c, r) {
      const v = raw(c, r), td = h('td', { class: (isNum(c) ? 'r ' : '') + (c.mono ? 'mono' : '') });
      if (c.type === 'rp') { td.textContent = rp(v); if (c.signed && v != null && v !== 0) td.classList.add(v < 0 ? 'neg' : 'pos'); }
      else if (c.type === 'num') td.textContent = num(v);
      else if (c.type === 'pct') td.textContent = v == null ? '—' : num(v, 1) + '%';
      else if (c.type === 'date') td.textContent = v ? tgl(v) : '—';
      else if (c.type === 'pill') { if (v != null && v !== '') td.append(h('span', { class: 'pill ' + ((c.colors && c.colors[v]) || '') }, v)); }
      else if (c.type === 'prog') { const p = v == null ? 0 : v; td.append(h('div', { class: 'progcell' }, h('div', { class: 'bar' + (p > 100 ? ' over' : '') }, h('i', { style: { width: Math.min(100, p) + '%' } })), h('span', null, v == null ? '—' : Math.round(p) + '%'))); }
      else if (c.type === 'input' && ro()) td.textContent = num(v);
      else if (c.type === 'input') { const inp = h('input', { class: 'cellin', type: 'number', min: 0, placeholder: '—', onclick: e => e.stopPropagation(), onchange: e => { c.edit(r, e.target.value === '' ? null : +e.target.value); save(); draw(); if (o.onEdit) o.onEdit(); } }); inp.value = v == null ? '' : v; td.append(inp); }
      else { td.textContent = v == null ? '' : c.fmt ? c.fmt(v, r) : v; if (c.sub) { const s = c.sub(r); if (s) td.append(h('span', { class: 'sub' }, s)); } }
      return td;
    }
    const sumRow = (rs, first, cls) => h('tr', { class: cls }, cols.map((c, i) => i === 0 ? h('td', null, first) : h('td', { class: isNum(c) ? 'r' : '' }, c.sum ? (c.type === 'rp' ? rp(sum(rs, r => raw(c, r))) : num(sum(rs, r => raw(c, r)))) : '')));
    function draw() {
      const top = wrap.scrollTop, rs = now(); wrap.innerHTML = '';
      if (!rs.length) { wrap.append(h('div', { class: 'empty', style: { border: 0 } }, h('b', null, o.emptyTitle || 'Belum ada data'), o.emptyText || 'Tidak ada baris yang cocok dengan filter.')); return; }
      const thead = h('thead', null, h('tr', null, cols.map(c => h('th', { class: isNum(c) ? 'r' : '', onclick: () => { st.sort = st.sort && st.sort.key === c.key ? (st.sort.dir === 1 ? { key: c.key, dir: -1 } : null) : { key: c.key, dir: 1 }; draw(); } }, c.label, st.sort && st.sort.key === c.key ? h('span', { class: 'arr' }, st.sort.dir === 1 ? '↑' : '↓') : null))));
      const tb = h('tbody');
      const tr = r => h('tr', { class: o.onOpen ? 'row' : '', onclick: o.onOpen ? () => o.onOpen(r) : null }, cols.map(c => cell(c, r)));
      if (st.group && C[st.group]) {
        const g = C[st.group], m = new Map();
        rs.forEach(r => { const k = txt(g, r) || '(kosong)'; if (!m.has(k)) m.set(k, []); m.get(k).push(r); });
        m.forEach((list, k) => {
          const closed = st.closed[k];
          const gr = sumRow(list, [h('span', { class: 'tw' }, closed ? '▸' : '▾'), k, h('span', { class: 'cnt' }, list.length)], 'grp');
          gr.onclick = () => { st.closed[k] = !closed; draw(); };
          tb.append(gr); if (!closed) list.forEach(r => tb.append(tr(r)));
        });
      } else rs.forEach(r => tb.append(tr(r)));
      const tf = h('tfoot', null, sumRow(rs, rs.length + ' baris', ''));
      wrap.append(h('table', { class: 'g' }, thead, tb, tf)); wrap.scrollTop = top;
    }
    function doExport() {
      const rs = now(), ec = cols.filter(c => c.type !== 'prog');
      const aoa = [ec.map(c => c.label)].concat(rs.map(r => ec.map(c => { const v = raw(c, r); return v == null ? '' : c.fmt ? c.fmt(v, r) : c.type === 'date' ? tgl(v) : isNum(c) ? +v : v; })));
      xlsx(o.exportName, [{ name: (o.sheet || o.exportName).slice(0, 31), aoa }]);
    }
    draw();
    const tabEl = tabs ? h('div', { class: 'stabs' }, tabs.map(x => { const n = o.rows().filter(x.f).length; return h('div', { class: 'stab ' + (x.warna || '') + (st.tab === x.label ? ' on' : ''), onclick: () => { st.tab = x.label; render(); } }, x.label, h('i', null, n)); })) : null;
    o.el.append(h('div', { class: 'grid' }, tabEl, bar, wrap));
    return { draw };
  }

  // ---------- grafik ----------
  function bars(o) {
    const n = o.data.length, W = Math.max(640, n * 30), H = o.h || 220, L = 44, Bt = 22, Tp = 8;
    const max = Math.max(1, ...o.data.flatMap(d => d.v.map(x => x || 0))), step = (W - L) / Math.max(1, n), k = o.series.length, bw = Math.min(14, (step - 6) / k);
    const y = v => Tp + (H - Tp - Bt) * (1 - v / max);
    let s = '';
    for (let i = 0; i <= 4; i++) { const v = max * i / 4; s += `<line x1="${L}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="#f1f1ef"/><text x="${L - 6}" y="${y(v) + 3}" text-anchor="end">${jt(v)}</text>`; }
    o.data.forEach((d, i) => {
      const x0 = L + i * step + (step - bw * k) / 2;
      d.v.forEach((v, j) => { if (!v) return; s += `<rect x="${x0 + j * bw}" y="${y(v)}" width="${Math.max(2, bw - 2)}" height="${Math.max(1, H - Bt - y(v))}" rx="2" fill="${o.series[j].color}"><title>${d.t || d.x} · ${o.series[j].label}: ${rp(v)}</title></rect>`; });
      s += `<text x="${L + i * step + step / 2}" y="${H - 6}" text-anchor="middle">${d.x}</text>`;
    });
    const el = h('div', null, h('div', { class: 'legend' }, o.series.map(x => h('span', null, h('i', { style: { background: x.color } }), x.label))));
    const sv = document.createElement('div'); sv.innerHTML = `<svg class="chart" viewBox="0 0 ${W} ${H}" width="100%" preserveAspectRatio="xMidYMid meet">${s}</svg>`;
    el.append(sv.firstChild); return el;
  }
  function hbars(list, fmt) {
    const max = Math.max(1, ...list.map(x => x.v));
    return h('div', null, list.map(x => h('div', { class: 'hb' }, h('span', null, x.l), h('div', { class: 'bar' }, h('i', { style: { width: (x.v / max * 100) + '%' } })), h('span', { class: 'v' }, (fmt || rp)(x.v)))));
  }

  // ---------- Excel ----------
  function xlsx(name, sheets) {
    if (!window.XLSX) { toast('Pustaka Excel tidak termuat'); return; }
    const wb = XLSX.utils.book_new();
    sheets.forEach(s => {
      const ws = XLSX.utils.aoa_to_sheet(s.aoa);
      const w = []; s.aoa.slice(0, 300).forEach(r => r.forEach((v, i) => { w[i] = Math.min(42, Math.max(w[i] || 8, String(v == null ? '' : v).length + 2)); }));
      ws['!cols'] = w.map(x => ({ wch: x })); XLSX.utils.book_append_sheet(wb, ws, s.name.slice(0, 31).replace(/[\\/?*[\]:]/g, ' '));
    });
    XLSX.writeFile(wb, name + '.xlsx'); toast('Berkas ' + name + '.xlsx diunduh');
  }

  window.Takar = { SEED, KEY, get DB() { return DB; }, save, clone, h, ic, T, ROLES, can, label, lisensi, role, ro, siapa, kini, catat, tugas, kartuTugas, inProj, tarifOf, pend, bebanLines, stok, nextNo, months, PAGES, start, render, drawer, closeDrawer, form, toast, Grid, bars, hbars, xlsx,
    D, iso, addDays, tgl, hari, bulan, num, rp, jt, idx, sum, uid, HARI, BLNP,
    reset() { try { localStorage.removeItem(KEY); } catch (e) { } location.href = 'dashboard.html'; },
    addTenant(t) { DB.tenants.push(t); DB.ui.tenantId = t.id; DB.ui.projectId = 'all'; DB.ui.role = 'owner'; save(); } };
})();
