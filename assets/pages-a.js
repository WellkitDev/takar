/* Takar — halaman: masuk, ringkasan, pendapatan, anggaran, laporan */
(function () {
  'use strict';
  const K = window.Takar, { h, ic, T, Grid, bars, hbars, xlsx, drawer, closeDrawer, form, toast, save, inProj, pend, bebanLines, tgl, hari, bulan, num, rp, jt, idx, sum, addDays, D, iso, uid, PAGES: P } = K;
  const DB = K.DB, TODAY = K.SEED.today;
  const nm = (m, id) => (m[id] || {}).nama || '—';
  const C1 = '#0f7b6c', C2 = '#d9730d', C3 = '#9b9a97';
  const daysOf = m => { const o = []; const d = D(m + '-01'); while (iso(d).startsWith(m)) { o.push(iso(d)); d.setDate(d.getDate() + 1); } return o; };

  // ---------- halaman login ----------
  // Di versi Laravel: /takar/{kode}/login dengan email dan kata sandi. Di prototipe, kode instansi dan peran contoh.
  P.masuk = { bare: true, title: 'Masuk', render(app) {
    document.title = 'Takar — masuk';
    const q = new URLSearchParams(location.search), kode = h('input', { class: 'in', placeholder: 'kode instansi', value: q.get('i') || 'apb', autocomplete: 'off' });
    const peran = h('select', { class: 'in' }, Object.entries(K.ROLES).map(([k, r]) => h('option', { value: k }, r.label)));
    const pesan = h('p', { class: 'neg', style: { display: 'none', margin: '10px 0 0' } }, 'Kode instansi atau akun tidak dikenali.');
    const masuk = () => { const t = DB.tenants.find(x => (x.kode || '').toLowerCase() === kode.value.trim().toLowerCase()); if (!t) { pesan.style.display = 'block'; return; } DB.ui.tenantId = t.id; DB.ui.role = peran.value; DB.ui.projectId = 'all'; save(); location.href = 'dashboard.html'; };
    kode.onkeydown = e => { if (e.key === 'Enter') masuk(); };
    app.append(h('div', { class: 'center' }, h('div', { class: 'masuk' },
      h('div', { class: 'brand' }, h('span', { class: 'ws-logo' }, 'T'), 'Takar'),
      h('h1', null, 'Masuk'), h('p', null, 'Setiap nota punya dasar pengajuan, foto, dan riwayat.'),
      h('label', null, 'Alamat instansi'), h('div', { style: { display: 'flex', alignItems: 'center', gap: '6px' } }, h('span', { style: { color: 'var(--faint)' } }, 'takar/'), kode),
      h('label', null, 'Masuk sebagai (akun contoh)'), peran, pesan,
      h('button', { class: 'btn pri', onclick: masuk }, 'Masuk'),
      h('div', { class: 'kaki' }, h('a', { href: 'setup.html' }, 'Daftar dengan kunci lisensi'), h('a', { href: 'panduan.html' }, 'Cara kerja')),
      h('p', { style: { fontSize: '12px', marginTop: '16px' } }, 'Prototipe untuk ditinjau. Di aplikasi asli halaman ini meminta email dan kata sandi, dan tidak pernah menampilkan nama instansi lain. Tarif, porsi, supplier, pengguna, dan transaksi adalah data contoh.'))));
  } };

  // ---------- ringkasan ----------
  P.dashboard = { title: 'Ringkasan', icon: 'home', lead: 'Posisi pendapatan dan biaya bulan ini, dan apa yang menunggu tindakan.', render(el) {
    const t = T(), m = DB.ui.month, day = {};
    let R = 0, A = 0, Rc = 0, Oc = 0, last = null;
    t.porsi.filter(p => p.tanggal.startsWith(m) && inProj(p.projectId)).forEach(p => {
      const v = pend(t, p); R += v.r || 0;
      if (v.a != null) { A += v.a; Rc += v.r || 0; Oc += v.o || 0; (day[p.tanggal] = day[p.tanggal] || { a: 0, b: 0 }).a += v.a; if (!last || p.tanggal > last) last = p.tanggal; }
    });
    const bl = bebanLines(t).filter(b => b.tanggal.startsWith(m) && inProj(b.projectId));
    const Bn = sum(bl, b => b.nilai); bl.forEach(b => { (day[b.tanggal] = day[b.tanggal] || { a: 0, b: 0 }).b += b.nilai; });
    const utang = t.pembelian.filter(p => p.bayar !== 'Lunas' && p.status === 'Diterima');
    const sd = last ? 's.d. ' + tgl(last) : 'belum ada realisasi';
    el.append(h('div', { class: 'kpis' },
      h('div', { class: 'kpi' }, h('div', { class: 'l' }, 'Pendapatan realisasi'), h('div', { class: 'v' }, rp(A)), h('div', { class: 's' }, sd + ' · rencana sebulan ' + jt(R))),
      h('div', { class: 'kpi' }, h('div', { class: 'l' }, 'Biaya bahan'), h('div', { class: 'v' }, rp(Bn)), h('div', { class: 's' }, 'barang yang sudah diterima di site')),
      h('div', { class: 'kpi' }, h('div', { class: 'l' }, 'Selisih pendapatan − biaya'), h('div', { class: 'v' + (A - Bn < 0 ? ' neg' : '') }, rp(A - Bn)), h('div', { class: 's' }, A ? 'biaya ' + num(Bn / A * 100, 1) + '% dari pendapatan' : '—')),
      h('div', { class: 'kpi' }, h('div', { class: 'l' }, 'Belum dibayar ke supplier'), h('div', { class: 'v' }, rp(sum(utang, p => p.total))), h('div', { class: 's' }, utang.length + ' pembelian, semua periode'))));
    const data = daysOf(m).map(d => ({ x: +d.slice(8), t: tgl(d), v: [(day[d] || {}).a || 0, (day[d] || {}).b || 0] }));
    const chart = h('div', { class: 'card' }, h('h3', null, 'Pendapatan dan biaya per hari, ' + bulan(m)), bars({ data, series: [{ label: 'Pendapatan realisasi', color: C1 }, { label: 'Biaya bahan', color: C2 }] }));
    const tg = K.tugas(t).sort((a, b) => 'yrb'.indexOf(a.warna[0]) - 'yrb'.indexOf(b.warna[0]));
    const side = h('div', { class: 'card todo' }, h('h3', null, 'Tugas untuk ' + K.label(DB.ui.role)), tg.length ? tg.map(x => h('a', { href: x.page + '.html' }, h('span', { class: 'n ' + x.warna }, x.n), h('span', null, x.teks, h('small', null, x.warna === 'yellow' ? 'Menunggu Anda' : x.warna === 'red' ? 'Perlu dilihat' : 'Dikerjakan peran lain')))) : h('p', { class: 'note' }, 'Tidak ada tugas yang menunggu peran ini.'));
    el.append(h('div', { class: 'cols', style: { marginTop: '12px' } }, chart, side));
    const lapis = h('div', { class: 'card' }, h('h3', null, 'Rencana, POB, dan realisasi'), hbars([{ l: 'Rencana', v: Rc }, { l: 'POB', v: Oc }, { l: 'Realisasi', v: A }]),
      h('p', { class: 'note' }, 'Dibandingkan hanya untuk hari yang realisasinya sudah diisi (' + sd + '), supaya ketiganya setara.'));
    const Bm = idx(t.barang), Km = idx(t.kategori), kat = {};
    t.anggaran.filter(a => a.bulan === m).forEach(a => { const k = (Bm[a.barangId] || {}).kategoriId; (kat[k] = kat[k] || { ang: 0, pak: 0 }).ang += a.jumlah; });
    bl.forEach(b => { (kat[b.kategoriId] = kat[b.kategoriId] || { ang: 0, pak: 0 }).pak += b.nilai; });
    const ang = h('div', { class: 'card' }, h('h3', null, 'Anggaran terpakai per jenis biaya'),
      Object.entries(kat).sort((a, b) => b[1].ang - a[1].ang).slice(0, 7).map(([k, v]) => { const pc = v.ang ? v.pak / v.ang * 100 : 0; return h('div', { class: 'hb' }, h('span', null, nm(Km, k)), h('div', { class: 'bar' + (pc > 100 ? ' over' : '') }, h('i', { style: { width: Math.min(100, pc) + '%' } })), h('span', { class: 'v' }, jt(v.pak) + ' / ' + jt(v.ang))); }),
      Object.keys(kat).length ? null : h('p', { class: 'note' }, 'Belum ada anggaran untuk bulan ini.'),
      h('div', { class: 'linkrow', style: { marginTop: '12px' } }, h('a', { href: 'anggaran.html' }, 'Buka anggaran', ic('arrow'))));
    el.append(h('div', { class: 'cols eq', style: { marginTop: '16px' } }, lapis, ang));
  } };

  // ---------- menu ----------
  const mst = { tab: 'Reguler', date: null };
  const WAKTU = ['Breakfast', 'Lunch', 'Dinner', 'Supper'], POSISI = ['Rice', 'Main course', 'Second', 'Vegetables', 'Condiments', 'Extra', 'Dessert'];
  P.menu = { title: 'Menu bulanan', icon: 'cal', lead: 'Menu disusun sebelum bulan berjalan. Dari sinilah rencana pendapatan dan kebutuhan bahan berangkat.', render(el) {
    const t = T(), m = DB.ui.month;
    el.append(h('div', { class: 'tabs' }, ['Reguler', 'Snack', 'Wellness'].map(x => h('div', { class: 'tab' + (mst.tab === x ? ' on' : ''), onclick: () => { mst.tab = x; K.render(); } }, x))));
    if (mst.tab === 'Snack' || mst.tab === 'Wellness') {
      const rows = mst.tab === 'Snack' ? t.snack : t.wellness;
      if (!rows.length) { el.append(h('div', { class: 'empty' }, h('b', null, 'Belum ada pola ' + mst.tab.toLowerCase()), 'Pola mingguan diisi oleh penyusun menu.')); return; }
      const hd = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
      el.append(h('table', { class: 'plain' }, h('thead', null, h('tr', null, mst.tab === 'Snack' ? [h('th', null, 'Pola'), h('th', null, 'Berlaku')] : h('th', null, 'Waktu'), hd.map(x => h('th', null, x)))),
        h('tbody', null, rows.map(r => h('tr', null, mst.tab === 'Snack' ? [h('td', null, r.pola), h('td', null, r.tanggal)] : h('td', null, h('b', null, r.waktu)), r.hari.map(x => h('td', null, x)))))),
        h('p', { class: 'note' }, mst.tab === 'Snack' ? 'Disalin dari "Daftar Menu Snack Daily Periode Desember 2026". Rentang tanggal ditulis seperti di dokumen aslinya.' : 'Disalin dari "Pola Menu Wellness Desember 2026". Pola wellness hanya breakfast dan dinner.'));
      return;
    }
    const items = t.menu.filter(x => x.tanggal.startsWith(m) && inProj(x.projectId));
    const dates = [...new Set(items.map(x => x.tanggal))].sort();
    const addBtn = h('button', { class: 'btn pri', onclick: () => edit(null) }, ic('plus'), 'Tambah item');
    if (!dates.length) { el.append(h('div', { class: 'empty' }, h('b', null, 'Belum ada menu untuk ' + bulan(m)), 'Tambah satu per satu, atau impor dari Excel di halaman Ekspor & impor.', h('div', { style: { marginTop: '12px' } }, addBtn))); return; }
    if (!dates.includes(mst.date)) mst.date = dates.includes(TODAY) ? TODAY : dates[0];
    el.append(h('div', { class: 'gbar' }, h('span', { style: { color: 'var(--muted)', fontSize: '13px' } }, dates.length + ' hari sudah diisi'), h('div', { class: 'sp' }),
      h('button', { class: 'btn', onclick: () => exportMenu(t, m, items, dates) }, ic('down'), 'Excel (format menu bulanan)'), addBtn));
    el.append(h('div', { class: 'days' }, dates.map(d => h('div', { class: 'day' + (d === mst.date ? ' on' : ''), onclick: () => { mst.date = d; K.render(); } }, h('small', null, hari(d).slice(0, 3)), h('b', null, +d.slice(8))))));
    el.append(h('div', { class: 'meals' }, WAKTU.map(w => {
      const list = items.filter(x => x.tanggal === mst.date && x.waktu === w);
      return h('div', { class: 'meal' }, h('header', null, w, h('span', null, num(sum(list, x => x.kkal), 0) + ' kkal')),
        list.length ? list.map(x => h('div', { class: 'it', style: { cursor: 'pointer' }, onclick: () => edit(x) }, h('small', null, x.posisi), h('span', null, x.nama), h('em', null, x.gram + ' g · ' + num(x.kkal) + ' kkal'))) : h('div', { class: 'it' }, h('small', null, 'Kosong')));
    })));
    el.append(h('p', { class: 'note' }, 'Gramasi dan kalori disalin dari "List Menu Catering Bulanan" Desember 2026, halaman 1 dan 2 (tanggal 1 sampai 8). Sisa bulan menunggu diinput atau diimpor.'));
    function edit(x) {
      const f = form([{ key: 'tanggal', label: 'Tanggal', type: 'date' }, { key: 'waktu', label: 'Waktu makan', type: 'select', opts: WAKTU.map(w => [w, w]) }, { key: 'posisi', label: 'Posisi', type: 'select', opts: POSISI.map(w => [w, w]) },
        { key: 'nama', label: 'Nama masakan' }, { key: 'gram', label: 'Gramasi (g)', type: 'number' }, { key: 'kkal', label: 'Kalori (kkal)', type: 'number' }], x || { tanggal: mst.date || TODAY });
      drawer({ title: x ? x.nama : 'Tambah item menu', sub: 'Menu reguler', body: f.el, actions: [
        x && { label: 'Hapus', danger: true, on() { t.menu.splice(t.menu.indexOf(x), 1); save(); closeDrawer(); K.render(); } },
        { label: 'Simpan', pri: true, on() { const v = f.get(); if (!v.nama) return toast('Nama masakan wajib diisi'); v.nama = v.nama.toUpperCase(); if (x) Object.assign(x, v); else t.menu.push({ id: uid('mn'), projectId: (t.projects[0] || {}).id, ...v }); mst.date = v.tanggal; save(); closeDrawer(); K.render(); } }].filter(Boolean) });
    }
  } };
  function exportMenu(t, m, items, dates) {
    const aoa = [['LIST MENU CATERING BULANAN — ' + bulan(m).toUpperCase()], ['Vendor: ' + t.nama], []];
    const hd1 = ['TANGGAL'], hd2 = [''];
    dates.forEach(d => { hd1.push(hari(d) + ', ' + tgl(d), '', ''); hd2.push('Menu', 'Gram', 'Kkal'); });
    aoa.push(hd1, hd2);
    WAKTU.forEach(w => {
      aoa.push([w.toUpperCase()]);
      const per = dates.map(d => items.filter(x => x.tanggal === d && x.waktu === w)), n = Math.max(0, ...per.map(l => l.length));
      for (let i = 0; i < n; i++) { const row = [(per.find(l => l[i]) || [])[i] ? per.find(l => l[i])[i].posisi : '']; per.forEach(l => l[i] ? row.push(l[i].nama, l[i].gram, l[i].kkal) : row.push('', '', '')); aoa.push(row); }
      const tot = ['Total kkal']; per.forEach(l => tot.push('', '', Math.round(sum(l, x => x.kkal) * 10) / 10)); aoa.push(tot);
    });
    xlsx('Menu-' + m, [{ name: 'Menu ' + m, aoa }]);
  }

  // ---------- realisasi porsi ----------
  P.porsi = { title: 'Realisasi porsi', icon: 'list', lead: 'Jumlah porsi yang benar-benar disajikan, per waktu makan dan per jenis. Diisi Peakmeal Leader, boleh direvisi, dan setiap revisi tercatat. Tagihan dihitung dari angka ini.', render(el) {
    const t = T(), m = DB.ui.month, L = idx(t.layanan), bisa = K.role('owner', 'peakmeal');
    const rows = t.porsi.filter(p => p.tanggal.startsWith(m) && inProj(p.projectId));
    if (!rows.length) {
      el.append(h('div', { class: 'empty' }, h('b', null, 'Belum ada baris realisasi untuk ' + bulan(m)), 'Satu baris dibuat untuk tiap tanggal dan tiap layanan.',
        bisa ? h('div', { style: { marginTop: '12px' } }, h('button', { class: 'btn pri', onclick() { if (!t.layanan.length || !t.projects.length) return toast('Isi dulu layanan dan proyek di Data master'); const pid = DB.ui.projectId === 'all' ? t.projects[0].id : DB.ui.projectId; daysOf(m).forEach(d => t.layanan.forEach(l => t.porsi.push({ id: uid('po'), tanggal: d, projectId: pid, layananId: l.id, rencana: null, pob: null, realisasi: null, log: [] }))); save(); K.render(); } }, ic('plus'), 'Buat baris bulan ini')) : null)); return;
    }
    const wk = l => l.waktu || 'Harian', jn = l => l.jenis || l.nama;
    const jenis = [...new Set(t.layanan.map(jn))], waktu = [...new Set(t.layanan.map(wk))], cell = {};
    rows.forEach(p => { const l = L[p.layananId]; if (l) cell[p.tanggal + '|' + wk(l) + '|' + jn(l)] = p; });
    const dates = [...new Set(rows.map(p => p.tanggal))].filter(d => d <= TODAY).sort().reverse();
    const lalu = rows.filter(p => p.tanggal <= TODAY), totP = sum(lalu, p => p.realisasi), totT = sum(lalu, p => pend(t, p).a);
    const kosong = new Set(lalu.filter(p => p.tanggal < TODAY && p.realisasi == null).map(p => p.tanggal + wk(L[p.layananId] || {}))).size;
    const kt = K.kartuTugas('porsi'); if (kt) el.append(kt);
    el.append(h('div', { class: 'kpis' }, h('div', { class: 'kpi' }, h('div', { class: 'l' }, 'Porsi realisasi ' + bulan(m)), h('div', { class: 'v' }, num(totP))), h('div', { class: 'kpi' }, h('div', { class: 'l' }, 'Tagihan realisasi'), h('div', { class: 'v' }, rp(totT))),
      h('div', { class: 'kpi' }, h('div', { class: 'l' }, 'Waktu makan belum diisi'), h('div', { class: 'v' + (kosong ? ' neg' : '') }, kosong), h('div', { class: 's' }, 'sampai kemarin')), h('div', { class: 'kpi' }, h('div', { class: 'l' }, 'Revisi tercatat'), h('div', { class: 'v' }, sum(lalu, p => (p.log || []).filter(x => x.aksi === 'Direvisi').length)))));
    const ubah = (p, v) => { const lama = p.realisasi; if (lama === v) return; p.realisasi = v; K.catat(p, lama == null ? 'Realisasi diisi' : 'Direvisi', (lama == null ? '—' : num(lama)) + ' menjadi ' + (v == null ? '—' : num(v))); save(); const y = document.querySelector('.content').scrollTop; K.start(); document.querySelector('.content').scrollTop = y; };
    const riw = (d, w) => { const logs = []; jenis.forEach(j => { const p = cell[d + '|' + w + '|' + j]; (p && p.log || []).forEach(x => logs.push({ ...x, j })); }); logs.sort((a, b) => a.t < b.t ? 1 : -1);
      drawer({ title: w + ', ' + tgl(d), sub: 'Riwayat pengisian dan revisi realisasi', body: logs.length ? h('div', { class: 'riw' }, logs.map(x => h('div', { class: 'rw' }, h('b', null, x.aksi + ' · ' + x.j), h('span', null, x.oleh), h('small', null, tgl(x.t.slice(0, 10)) + ', ' + x.t.slice(11)), h('p', null, x.ket)))) : h('p', { class: 'note' }, 'Belum ada perubahan tercatat untuk waktu makan ini.') }); };
    const tb = h('tbody'), aoa = [['Tanggal', 'Waktu makan', ...jenis, 'Total', 'Tagihan realisasi']];
    dates.forEach(d => {
      const hari0 = rows.filter(p => p.tanggal === d);
      tb.append(h('tr', { class: 'grp' }, h('td', { colspan: 2 }, hari(d) + ', ' + tgl(d), d === TODAY ? h('span', { class: 'pill blue', style: { marginLeft: '8px', fontWeight: 400 } }, 'hari ini') : null), jenis.map(() => h('td')), h('td', { class: 'r' }, num(sum(hari0, p => p.realisasi))), h('td', { class: 'r' }, rp(sum(hari0, p => pend(t, p).a))), h('td')));
      waktu.forEach(w => {
        const ps = jenis.map(j => cell[d + '|' + w + '|' + j]); if (!ps.some(Boolean)) return;
        const isi = ps.filter(Boolean), belum = d < TODAY && isi.some(p => p.realisasi == null), nlog = sum(isi, p => (p.log || []).length);
        tb.append(h('tr', null, h('td', { style: { width: '26px' } }, belum ? h('span', { class: 'dot yellow', title: 'Belum diisi' }) : isi.every(p => p.realisasi != null) ? h('span', { class: 'dot green' }) : null), h('td', null, w),
          ps.map(p => h('td', { class: 'r' }, !p ? '—' : bisa ? (() => { const i = h('input', { class: 'cellin', type: 'number', min: 0, placeholder: '—', onchange: e => ubah(p, e.target.value === '' ? null : +e.target.value) }); i.value = p.realisasi == null ? '' : p.realisasi; return i; })() : num(p.realisasi))),
          h('td', { class: 'r' }, num(sum(isi, p => p.realisasi))), h('td', { class: 'r' }, rp(sum(isi, p => pend(t, p).a))), h('td', null, h('button', { class: 'btn ghost', title: 'Riwayat', onclick: () => riw(d, w) }, nlog ? nlog + ' riwayat' : 'Riwayat'))));
        aoa.push([tgl(d), w, ...ps.map(p => p && p.realisasi != null ? p.realisasi : ''), sum(isi, p => p.realisasi), sum(isi, p => pend(t, p).a)]);
      });
    });
    el.append(h('div', { class: 'gbar' }, h('span', { style: { color: 'var(--muted)', fontSize: '13px' } }, bisa ? 'Ketik langsung di selnya. Tanggal terbaru di atas.' : 'Peran ini hanya melihat. Pengisian oleh Peakmeal Leader.'), h('div', { class: 'sp' }), h('button', { class: 'btn', onclick: () => xlsx('Realisasi-' + m, [{ name: 'Realisasi ' + m, aoa }]) }, ic('down'), 'Excel')),
      h('div', { class: 'gwrap', style: { maxHeight: 'calc(100vh - 330px)' } }, h('table', { class: 'g' }, h('thead', null, h('tr', null, h('th'), h('th', null, 'Waktu makan'), jenis.map(j => h('th', { class: 'r' }, j)), h('th', { class: 'r' }, 'Total'), h('th', { class: 'r' }, 'Tagihan realisasi'), h('th'))), tb,
        h('tfoot', null, h('tr', null, h('td', { colspan: 2 }, dates.length + ' hari'), jenis.map(j => h('td', { class: 'r' }, num(sum(lalu.filter(p => jn(L[p.layananId] || {}) === j), p => p.realisasi)))), h('td', { class: 'r' }, num(totP)), h('td', { class: 'r' }, rp(totT)), h('td'))))));
  } };

  // ---------- tagihan ----------
  const tst = { part: 'all' };
  P.tagihan = { title: 'Invoice', icon: 'doc', lead: 'Invoice ke klien dihitung dari porsi realisasi dikali tarif. Kalau ada minimum porsi di tarif, yang ditagih tidak pernah di bawah minimum itu.', render(el) {
    const t = T(), m = DB.ui.month, L = idx(t.layanan), ds = daysOf(m), end = ds[ds.length - 1];
    const parts = { all: ['Sebulan penuh', m + '-01', end], a: ['Tanggal 1 - 15', m + '-01', m + '-15'], b: ['Tanggal 16 - akhir', m + '-16', end] };
    const [, from, to] = parts[tst.part];
    const proj = DB.ui.projectId === 'all' ? t.projects : t.projects.filter(p => p.id === DB.ui.projectId);
    const sel = h('select', { class: 'chip', onchange: e => { tst.part = e.target.value; K.render(); } }, Object.entries(parts).map(([k, v]) => h('option', { value: k }, v[0]))); sel.value = tst.part;
    const exp = [];
    el.append(h('div', { class: 'gbar noprint' }, sel, h('div', { class: 'sp' }), h('button', { class: 'btn', onclick: () => window.print() }, ic('print'), 'Cetak'), h('button', { class: 'btn', onclick: () => xlsx('Invoice-' + m, exp) }, ic('down'), 'Excel')));
    if (!proj.length) el.append(h('div', { class: 'empty' }, h('b', null, 'Belum ada proyek'), 'Tambahkan proyek di Data master.'));
    proj.forEach(p => {
      const ps = t.porsi.filter(x => x.projectId === p.id && x.tanggal >= from && x.tanggal <= to && x.realisasi != null), by = {};
      ps.forEach(x => { const v = pend(t, x), o = by[x.layananId] = by[x.layananId] || { real: 0, tagih: 0, tarif: v.tarif, jml: 0, hari: 0 }; o.real += x.realisasi; o.tagih += Math.max(x.realisasi, v.min); o.jml += v.a; o.hari++; });
      const rows = t.layanan.filter(l => by[l.id]).map(l => [l.nama, by[l.id].hari, by[l.id].real, by[l.id].tagih, by[l.id].tarif, by[l.id].jml]), tot = sum(rows, r => r[5]);
      const lastD = ps.length ? ps.map(x => x.tanggal).sort().pop() : null;
      el.append(h('div', { class: 'card', style: { marginBottom: '16px' } },
        h('dl', { class: 'kv' }, h('dt', null, 'Dari'), h('dd', null, h('b', null, t.nama)), h('dt', null, 'Kepada'), h('dd', null, p.klien || '—'), h('dt', null, 'Proyek'), h('dd', null, p.nama + (p.lokasi ? ' · ' + p.lokasi : '')),
          h('dt', null, 'Periode'), h('dd', null, tgl(from) + ' sampai ' + tgl(to)), h('dt', null, 'Realisasi terisi'), h('dd', null, lastD ? 'sampai ' + tgl(lastD) : 'belum ada')),
        rows.length ? h('table', { class: 'plain' }, h('thead', null, h('tr', null, ['Layanan', 'Hari', 'Porsi realisasi', 'Porsi ditagih', 'Tarif', 'Jumlah'].map((x, i) => h('th', { class: i ? 'r' : '' }, x)))),
          h('tbody', null, rows.map(r => h('tr', null, h('td', null, r[0]), h('td', { class: 'r' }, r[1]), h('td', { class: 'r' }, num(r[2])), h('td', { class: 'r' }, num(r[3])), h('td', { class: 'r' }, rp(r[4])), h('td', { class: 'r' }, rp(r[5]))))),
          h('tfoot', null, h('tr', null, h('td', { colspan: 5 }, 'Total invoice'), h('td', { class: 'r' }, rp(tot))))) : h('div', { class: 'empty' }, h('b', null, 'Belum ada realisasi di periode ini'), 'Invoice muncul setelah realisasi diisi di halaman Realisasi porsi.')));
      exp.push({ name: 'Invoice ' + p.nama, aoa: [['INVOICE KATERING'], ['Dari', t.nama], ['Kepada', p.klien || ''], ['Proyek', p.nama], ['Periode', tgl(from) + ' - ' + tgl(to)], [], ['Layanan', 'Hari', 'Porsi realisasi', 'Porsi ditagih', 'Tarif', 'Jumlah'], ...rows, [], ['Total invoice', '', '', '', '', tot]] });
    });
  } };

  // ---------- anggaran ----------
  P.anggaran = { title: 'Anggaran', icon: 'target', lead: 'Anggaran bulanan per barang dalam dua bentuk: jumlah barang dan nilai uang. Diinput Quality Control, lalu dibandingkan dengan barang yang benar-benar diterima di site.', render(el) {
    const t = T(), m = DB.ui.month, Km = idx(t.kategori), used = {}, usedQ = {}, bisa = K.role('owner', 'qc'), uang = !K.role('pjo', 'deputi');
    bebanLines(t).filter(b => b.tanggal.startsWith(m) && inProj(b.projectId)).forEach(b => { used[b.barangId] = (used[b.barangId] || 0) + b.nilai; usedQ[b.barangId] = (usedQ[b.barangId] || 0) + b.qty; });
    const A = {}; t.anggaran.filter(a => a.bulan === m).forEach(a => A[a.barangId] = a);
    const rows = () => t.barang.filter(b => A[b.id] || used[b.id]);
    const totA = sum(Object.values(A), a => a.jumlah), totU = sum(Object.values(used), v => v);
    const lewat = rows().filter(b => A[b.id] && ((used[b.id] || 0) > A[b.id].jumlah || (usedQ[b.id] || 0) > (A[b.id].qty || Infinity))).length;
    el.append(h('div', { class: 'kpis' }, uang ? [h('div', { class: 'kpi' }, h('div', { class: 'l' }, 'Anggaran ' + bulan(m)), h('div', { class: 'v' }, rp(totA))), h('div', { class: 'kpi' }, h('div', { class: 'l' }, 'Terpakai'), h('div', { class: 'v' }, rp(totU)), h('div', { class: 's' }, totA ? num(totU / totA * 100, 1) + '% dari anggaran' : '')),
      h('div', { class: 'kpi' }, h('div', { class: 'l' }, 'Sisa'), h('div', { class: 'v' + (totA - totU < 0 ? ' neg' : '') }, rp(totA - totU)))] : null, h('div', { class: 'kpi' }, h('div', { class: 'l' }, 'Barang melewati anggaran'), h('div', { class: 'v' + (lewat ? ' neg' : '') }, lewat), h('div', { class: 's' }, 'jumlah atau nilai'))));
    if (!rows().length) { el.append(h('div', { class: 'empty' }, h('b', null, 'Belum ada anggaran untuk ' + bulan(m)), 'Buat baris anggaran dari daftar barang, lalu isi jumlahnya.', bisa ? h('div', { style: { marginTop: '12px' } }, h('button', { class: 'btn pri', onclick() { t.barang.forEach(b => t.anggaran.push({ id: uid('ag'), bulan: m, barangId: b.id, jumlah: 0, qty: 0 })); save(); K.render(); } }, ic('plus'), 'Buat dari daftar barang')) : null)); return; }
    const set = (b, k, v) => { if (!A[b.id]) t.anggaran.push(A[b.id] = { id: uid('ag'), bulan: m, barangId: b.id, jumlah: 0, qty: 0 }); A[b.id][k] = v || 0; };
    const cols = [{ key: 'nama', label: 'Barang' }, { key: 'kat', label: 'Kategori', type: 'pill', val: b => nm(Km, b.kategoriId) },
      { key: 'aq', label: 'Anggaran jumlah', type: bisa ? 'input' : 'num', val: b => A[b.id] ? A[b.id].qty : null, edit: (b, v) => set(b, 'qty', v) }, { key: 'uq', label: 'Terpakai', type: 'num', val: b => usedQ[b.id] || 0 },
      { key: 'sq', label: 'Sisa jumlah', type: 'num', val: b => A[b.id] && A[b.id].qty != null ? Math.round((A[b.id].qty - (usedQ[b.id] || 0)) * 10) / 10 : null }, { key: 'sat', label: 'Satuan', val: b => b.satuan },
      { key: 'pq', label: 'Pemakaian jumlah', type: 'prog', val: b => A[b.id] && A[b.id].qty ? (usedQ[b.id] || 0) / A[b.id].qty * 100 : null }];
    if (uang) cols.push({ key: 'ang', label: 'Anggaran Rp', type: bisa ? 'input' : 'rp', sum: true, val: b => A[b.id] ? A[b.id].jumlah : null, edit: (b, v) => set(b, 'jumlah', v) },
      { key: 'pakai', label: 'Terpakai Rp', type: 'rp', sum: true, val: b => used[b.id] || 0 }, { key: 'sisa', label: 'Sisa Rp', type: 'rp', signed: true, sum: true, val: b => (A[b.id] ? A[b.id].jumlah : 0) - (used[b.id] || 0) },
      { key: 'pct', label: 'Pemakaian Rp', type: 'prog', val: b => A[b.id] && A[b.id].jumlah ? (used[b.id] || 0) / A[b.id].jumlah * 100 : null });
    Grid({ el, id: 'anggaran', rows, group: 'kat', groupable: ['kat'], filters: ['kat'], exportName: 'Anggaran-' + m, onEdit: () => K.render(), columns: cols });
    el.append(h('p', { class: 'note' }, uang ? 'Rumus anggaran dari jumlah orang makan belum ditetapkan, jadi angkanya masih diisi langsung. PJO dan Deputi hanya melihat kolom jumlah barang.' : 'Peran ini hanya melihat anggaran jumlah barang.'));
  } };

  // ---------- laporan ----------
  const lst = { tab: 0, from: null, to: null, m: null };
  P.laporan = { title: 'Laporan', icon: 'chart', lead: 'Lima laporan yang diminta, ditambah perbandingan pendapatan dan biaya. Semua mengikuti rentang tanggal dan proyek yang dipilih, dan bisa diunduh ke Excel.', render(el) {
    const t = T(), m = DB.ui.month, ds = daysOf(m);
    if (lst.m !== m) { lst.m = m; lst.from = ds[0]; lst.to = ds[ds.length - 1]; }
    const tabs = ['Pendapatan vs biaya', 'Pendapatan per hari', 'Beban per hari', 'Biaya per supplier', 'Biaya per jenis biaya', 'Biaya per item barang'];
    el.append(h('div', { class: 'tabs' }, tabs.map((x, i) => h('div', { class: 'tab' + (lst.tab === i ? ' on' : ''), onclick: () => { lst.tab = i; K.render(); } }, x))));
    const dIn = k => h('input', { class: 'chip', type: 'date', value: lst[k], onchange: e => { lst[k] = e.target.value; K.render(); } });
    el.append(h('div', { class: 'gbar' }, h('span', { style: { color: 'var(--muted)', fontSize: '13px' } }, 'Rentang'), dIn('from'), h('span', { style: { color: 'var(--faint)' } }, 'sampai'), dIn('to')));
    const inR = d => d >= lst.from && d <= lst.to;
    const ps = t.porsi.filter(p => inR(p.tanggal) && inProj(p.projectId)), bl = bebanLines(t).filter(b => inR(b.tanggal) && inProj(b.projectId));
    const day = {}; const g = d => day[d] = day[d] || { tanggal: d, r: 0, o: 0, a: 0, hasA: false, beli: 0, ho: 0 };
    ps.forEach(p => { const v = pend(t, p), o = g(p.tanggal); o.r += v.r || 0; o.o += v.o || 0; if (v.a != null) { o.a += v.a; o.hasA = true; } });
    bl.forEach(b => { const o = g(b.tanggal); if (b.sumber === 'Pembelian langsung') o.beli += b.nilai; else o.ho += b.nilai; });
    const days = Object.values(day).sort((a, b) => a.tanggal < b.tanggal ? -1 : 1);
    const S = idx(t.supplier), Km = idx(t.kategori), B = idx(t.barang), tot = sum(bl, b => b.nilai), box = h('div', { class: 'card', style: { marginBottom: '14px' } });
    const agg = (key, label) => { const o = {}; bl.forEach(b => { const k = b[key]; (o[k] = o[k] || { id: k, n: 0, nilai: 0, qty: 0 }); o[k].n++; o[k].nilai += b.nilai; o[k].qty += b.qty; }); return Object.values(o).sort((a, b) => b.nilai - a.nilai); };
    const dcol = { key: 'tanggal', label: 'Tanggal', type: 'date' }, hcol = { key: 'hari', label: 'Hari', val: r => hari(r.tanggal) };
    const sx = d => ({ x: +d.tanggal.slice(8), t: tgl(d.tanggal) });
    if (lst.tab === 0) {
      box.append(bars({ data: days.map(d => ({ ...sx(d), v: [d.a, d.beli + d.ho] })), series: [{ label: 'Pendapatan realisasi', color: C1 }, { label: 'Biaya bahan', color: C2 }] })); el.append(box);
      Grid({ el, id: 'l0', rows: () => days.filter(d => d.hasA || d.beli + d.ho), exportName: 'Laporan-pendapatan-vs-biaya', search: false, sort: { key: 'tanggal', dir: 1 }, columns: [dcol, hcol, { key: 'a', label: 'Pendapatan realisasi', type: 'rp', sum: true }, { key: 'b', label: 'Biaya bahan', type: 'rp', sum: true, val: r => r.beli + r.ho }, { key: 's', label: 'Selisih', type: 'rp', signed: true, sum: true, val: r => r.a - r.beli - r.ho }, { key: 'p', label: 'Biaya / pendapatan', type: 'pct', val: r => r.a ? (r.beli + r.ho) / r.a * 100 : null }] });
    } else if (lst.tab === 1) {
      box.append(bars({ data: days.map(d => ({ ...sx(d), v: [d.r, d.o, d.a] })), series: [{ label: 'Rencana', color: C3 }, { label: 'POB', color: '#6c9bcf' }, { label: 'Realisasi', color: C1 }] })); el.append(box);
      Grid({ el, id: 'l1', rows: () => days.filter(d => d.r || d.o || d.a), exportName: 'Laporan-pendapatan-per-hari', search: false, sort: { key: 'tanggal', dir: 1 }, columns: [dcol, hcol, { key: 'r', label: 'Rencana', type: 'rp', sum: true }, { key: 'o', label: 'POB', type: 'rp', sum: true, val: r => r.o || null }, { key: 'a', label: 'Realisasi', type: 'rp', sum: true, val: r => r.hasA ? r.a : null }, { key: 's', label: 'Realisasi − rencana', type: 'rp', signed: true, val: r => r.hasA ? r.a - r.r : null }] });
    } else if (lst.tab === 2) {
      box.append(bars({ data: days.map(d => ({ ...sx(d), v: [d.beli, d.ho] })), series: [{ label: 'Pembelian langsung', color: C2 }, { label: 'Dari gudang HO', color: '#cb912f' }] })); el.append(box);
      Grid({ el, id: 'l2', rows: () => days.filter(d => d.beli + d.ho), exportName: 'Laporan-beban-per-hari', search: false, sort: { key: 'tanggal', dir: 1 }, columns: [dcol, hcol, { key: 'beli', label: 'Pembelian langsung', type: 'rp', sum: true }, { key: 'ho', label: 'Dari gudang HO', type: 'rp', sum: true }, { key: 't', label: 'Total beban', type: 'rp', sum: true, val: r => r.beli + r.ho }] });
    } else {
      const conf = [null, null, null, ['supplierId', 'Supplier', S, 'pemasok'], ['kategoriId', 'Jenis biaya', Km, 'jenis-biaya'], ['barangId', 'Barang', B, 'item-barang']][lst.tab], rows = agg(conf[0]);
      box.append(h('h3', null, 'Total ' + rp(tot)), hbars(rows.slice(0, 10).map(r => ({ l: nm(conf[2], r.id), v: r.nilai })))); el.append(box);
      const cols = [{ key: 'nama', label: conf[1], val: r => nm(conf[2], r.id) }];
      if (lst.tab === 5) cols.push({ key: 'kat', label: 'Jenis biaya', type: 'pill', val: r => nm(Km, (B[r.id] || {}).kategoriId) }, { key: 'qty', label: 'Jumlah', type: 'num' }, { key: 'sat', label: 'Satuan', val: r => (B[r.id] || {}).satuan }, { key: 'avg', label: 'Harga rata-rata', type: 'rp', val: r => r.qty ? r.nilai / r.qty : null });
      else cols.push({ key: 'n', label: 'Baris barang', type: 'num', sum: true });
      cols.push({ key: 'nilai', label: 'Nilai', type: 'rp', sum: true }, { key: 'pct', label: 'Porsi dari total', type: 'pct', val: r => tot ? r.nilai / tot * 100 : null });
      Grid({ el, id: 'l' + lst.tab, rows: () => rows, exportName: 'Laporan-biaya-per-' + conf[3], filters: lst.tab === 5 ? ['kat'] : [], columns: cols });
    }
  } };
})();
