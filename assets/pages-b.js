/* Takar — halaman: biaya, data master, ekspor, panduan, penyedia, setup */
(function () {
  'use strict';
  const K = window.Takar, { h, ic, T, Grid, hbars, xlsx, drawer, closeDrawer, form, toast, save, inProj, pend, bebanLines, stok, nextNo, tgl, hari, bulan, num, rp, jt, idx, sum, addDays, uid, clone, ROLES, PAGES: P } = K;
  const DB = K.DB, TODAY = K.SEED.today;
  const nm = (m, id) => (m[id] || {}).nama || '—';
  const role = (...r) => r.includes(DB.ui.role);
  const ST = { Diajukan: 'yellow', Diproses: 'blue', Selesai: 'green', Dipesan: 'yellow', Diterima: 'green', Dikirim: 'blue', Belum: 'red', Lunas: 'green', Pusat: 'purple', Lokasi: 'blue', Aktif: 'green' };
  const kv = pairs => h('dl', { class: 'kv' }, pairs.filter(Boolean).map(p => [h('dt', null, p[0]), h('dd', null, p[1])]));
  const pill = v => h('span', { class: 'pill ' + (ST[v] || '') }, v);
  const nilaiItems = (t, items) => { const B = idx(t.barang); return sum(items, i => i.qty * (i.harga != null ? i.harga : (B[i.barangId] || {}).harga || 0)); };
  function itemsTable(t, items, withPrice) {
    const B = idx(t.barang);
    return h('table', { class: 'plain' }, h('thead', null, h('tr', null, h('th', null, 'Barang'), h('th', { class: 'r' }, 'Jumlah'), h('th', null, 'Satuan'), withPrice && h('th', { class: 'r' }, 'Harga'), h('th', { class: 'r' }, withPrice ? 'Subtotal' : 'Perkiraan nilai'))),
      h('tbody', null, items.map(i => { const b = B[i.barangId] || {}, hg = i.harga != null ? i.harga : b.harga || 0; return h('tr', null, h('td', null, b.nama || '—'), h('td', { class: 'r' }, num(i.qty)), h('td', null, b.satuan || ''), withPrice && h('td', { class: 'r' }, rp(hg)), h('td', { class: 'r' }, rp(i.qty * hg))); })),
      h('tfoot', null, h('tr', null, h('td', { colspan: withPrice ? 4 : 3 }, 'Total'), h('td', { class: 'r' }, rp(nilaiItems(t, items))))));
  }
  function itemsEditor(t, withPrice) {
    const tb = h('tbody'), rows = [];
    const add = () => {
      const sel = h('select', { class: 'in' }, t.barang.map(b => h('option', { value: b.id }, b.nama + ' (' + b.satuan + ')')));
      const q = h('input', { class: 'in', type: 'number', min: 0, step: '0.5', placeholder: '0', style: { width: '90px' } });
      const pr = withPrice ? h('input', { class: 'in', type: 'number', min: 0, style: { width: '120px' } }) : null;
      const setP = () => { if (pr) pr.value = (t.barang.find(b => b.id === sel.value) || {}).harga || ''; }; sel.onchange = setP; setP();
      const o = { sel, q, pr }, tr = h('tr', null, h('td', null, sel), h('td', null, q), pr && h('td', null, pr), h('td', null, h('button', { class: 'btn ghost', onclick() { tr.remove(); rows.splice(rows.indexOf(o), 1); } }, ic('x'))));
      rows.push(o); tb.append(tr);
    };
    add(); add(); add();
    return { el: h('div', null, h('table', { class: 'plain items' }, h('thead', null, h('tr', null, h('th', null, 'Barang'), h('th', null, 'Jumlah'), withPrice && h('th', null, 'Harga satuan'), h('th'))), tb), h('button', { class: 'btn ghost', style: { marginTop: '8px' }, onclick: add }, ic('plus'), 'Tambah baris')),
      get: () => rows.filter(r => +r.q.value > 0).map(r => ({ barangId: r.sel.value, qty: +r.q.value, ...(withPrice ? { harga: +r.pr.value || 0 } : {}) })) };
  }

  // ---------- pengajuan gudang ----------
  const pst = { view: 'grid' };
  P.pengajuan = { title: 'Pengajuan gudang', icon: 'inbox', lead: 'Admin gudang lokasi mengajukan bahan basah dan kering. Bagian pembelian memutuskan tiap barang: dibeli langsung atau diambil dari gudang pusat.',
    open(k) { const x = T().pengajuan.find(p => p.no === k || p.id === k); if (x) openPJ(x); },
    render(el) {
      const t = T(), G = idx(t.gudang), Pm = idx(t.projects);
      const rows = () => t.pengajuan.filter(p => inProj(p.projectId) && (p.kebutuhan.startsWith(DB.ui.month) || p.status !== 'Selesai'));
      el.append(h('div', { class: 'tabs' }, [['grid', 'Tabel', 'grid'], ['kan', 'Papan status', 'board']].map(v => h('div', { class: 'tab' + (pst.view === v[0] ? ' on' : ''), onclick: () => { pst.view = v[0]; K.render(); } }, ic(v[2]), v[1]))));
      if (pst.view === 'kan') {
        const add = h('div', { class: 'gbar' }, h('div', { class: 'sp' }), h('button', { class: 'btn pri', onclick: newPJ }, ic('plus'), 'Buat pengajuan'));
        el.append(add, h('div', { class: 'kan' }, ['Diajukan', 'Diproses', 'Selesai'].map(s => { const list = rows().filter(p => p.status === s).sort((a, b) => a.kebutuhan < b.kebutuhan ? 1 : -1); return h('div', { class: 'kan-col' }, h('h4', null, pill(s), h('span', null, list.length)), list.slice(0, 12).map(p => h('div', { class: 'kcard', onclick: () => openPJ(p) }, h('b', null, p.no), h('small', null, 'Untuk ' + tgl(p.kebutuhan) + ' · ' + p.items.length + ' barang · ' + jt(nilaiItems(t, p.items))))), list.length > 12 ? h('small', { style: { color: 'var(--faint)' } }, '+' + (list.length - 12) + ' lainnya, lihat di tabel') : null); })));
        return;
      }
      Grid({ el, id: 'pj', rows, sort: { key: 'kebutuhan', dir: -1 }, filters: ['status'], groupable: ['status', 'gudang'], exportName: 'Pengajuan-' + DB.ui.month, onOpen: openPJ, onAdd: newPJ, addLabel: 'Buat pengajuan', columns: [
        { key: 'no', label: 'No.', mono: true }, { key: 'tanggal', label: 'Diajukan', type: 'date' }, { key: 'kebutuhan', label: 'Untuk kebutuhan', type: 'date' },
        { key: 'proyek', label: 'Proyek', val: r => nm(Pm, r.projectId) }, { key: 'gudang', label: 'Gudang', val: r => nm(G, r.gudangId) }, { key: 'pemohon', label: 'Pemohon' },
        { key: 'n', label: 'Barang', type: 'num', val: r => r.items.length }, { key: 'nilai', label: 'Perkiraan nilai', type: 'rp', sum: true, val: r => nilaiItems(t, r.items) }, { key: 'status', label: 'Status', type: 'pill', colors: ST }] });
    } };
  function newPJ() {
    const t = T(), sites = t.gudang.filter(g => g.tipe === 'Lokasi');
    if (!sites.length || !t.barang.length) return toast('Isi dulu gudang lokasi dan daftar barang di Data master');
    const me = t.users.find(u => u.peran === DB.ui.role) || t.users[0] || { nama: '' };
    const f = form([{ key: 'kebutuhan', label: 'Untuk kebutuhan', type: 'date', def: addDays(TODAY, 1) }, { key: 'gudangId', label: 'Gudang lokasi', type: 'select', opts: sites.map(g => [g.id, g.nama]) }, { key: 'pemohon', label: 'Pemohon', def: me.nama }], {});
    const ed = itemsEditor(t, false);
    drawer({ title: 'Buat pengajuan', sub: 'Permintaan pembelian dari gudang lokasi', body: [f.el, h('h3', null, 'Barang yang diminta'), ed.el], actions: [{ label: 'Batal', on: closeDrawer }, { label: 'Ajukan', pri: true, on() {
      const v = f.get(), items = ed.get(); if (!items.length) return toast('Isi minimal satu barang dengan jumlahnya');
      const g = sites.find(x => x.id === v.gudangId);
      t.pengajuan.push({ id: uid('pj'), no: nextNo(t.pengajuan, 'PJ', TODAY), tanggal: TODAY, kebutuhan: v.kebutuhan, projectId: g.projectId, gudangId: g.id, pemohon: v.pemohon, status: 'Diajukan', items: items.map(i => ({ ...i, keputusan: null, supplierId: null })), pembelianIds: [], transferId: null });
      save(); closeDrawer(); K.start(); toast('Pengajuan terkirim ke bagian pembelian');
    } }] });
  }
  function openPJ(pj) {
    const t = T(), B = idx(t.barang), S = idx(t.supplier), G = idx(t.gudang), ho = t.gudang.find(g => g.tipe === 'Pusat');
    const saldo = {}; if (ho) stok(t).filter(s => s.gudangId === ho.id).forEach(s => saldo[s.barangId] = s.saldo);
    const body = [kv([['Diajukan', tgl(pj.tanggal)], ['Untuk kebutuhan', hari(pj.kebutuhan) + ', ' + tgl(pj.kebutuhan)], ['Gudang', nm(G, pj.gudangId)], ['Pemohon', pj.pemohon], ['Status', pill(pj.status)]])];
    const actions = [], dec = [];
    if (pj.status === 'Diajukan') {
      const bisa = role('owner', 'purchasing');
      body.push(h('h3', null, 'Analisis bagian pembelian'), h('table', { class: 'plain items' }, h('thead', null, h('tr', null, h('th', null, 'Barang'), h('th', { class: 'r' }, 'Jumlah'), h('th', { class: 'r' }, 'Stok pusat'), h('th', null, 'Keputusan'), h('th', null, 'Pemasok'))),
        h('tbody', null, pj.items.map(i => {
          const b = B[i.barangId] || {}, sd = saldo[i.barangId] || 0, cukup = ho && sd >= i.qty;
          const k = h('select', { class: 'in', disabled: !bisa }, h('option', { value: 'Beli' }, 'Beli langsung'), ho && h('option', { value: 'Ambil Pusat' }, 'Ambil dari pusat')); k.value = cukup ? 'Ambil Pusat' : 'Beli';
          const s = h('select', { class: 'in', disabled: !bisa }, t.supplier.map(x => h('option', { value: x.id }, x.nama))); if (b.supplierId) s.value = b.supplierId;
          const sync = () => { s.style.visibility = k.value === 'Beli' ? 'visible' : 'hidden'; }; k.onchange = sync; sync(); dec.push({ k, s });
          return h('tr', null, h('td', null, b.nama || '—'), h('td', { class: 'r' }, num(i.qty) + ' ' + (b.satuan || '')), h('td', { class: 'r' + (ho && !cukup ? ' neg' : '') }, ho ? num(sd) : '—'), h('td', null, k), h('td', null, s));
        }))));
      body.push(h('p', { class: 'note' }, ho ? 'Sistem mengusulkan "ambil dari gudang pusat" kalau stoknya cukup. Bagian pembelian bisa mengubah tiap baris.' : 'Pelanggan ini tidak punya gudang pusat, jadi semua barang dibeli langsung.'));
      if (bisa) actions.push({ label: 'Proses pengajuan', pri: true, on() {
        if (dec.some(d => d.k.value === 'Beli') && !t.supplier.length) return toast('Tambahkan pemasok dulu di Data master');
        const beli = {}, ambil = [];
        pj.items.forEach((it, i) => { const b = B[it.barangId] || {}; it.keputusan = dec[i].k.value; it.supplierId = it.keputusan === 'Beli' ? dec[i].s.value : null;
          if (it.keputusan === 'Beli') (beli[it.supplierId] = beli[it.supplierId] || []).push({ barangId: it.barangId, qty: it.qty, harga: b.harga || 0 }); else ambil.push({ barangId: it.barangId, qty: it.qty, harga: b.harga || 0, supplierId: b.supplierId }); });
        Object.entries(beli).forEach(([sid, items]) => { const pb = { id: uid('pb'), no: nextNo(t.pembelian, 'PB', pj.kebutuhan), tanggal: pj.kebutuhan, supplierId: sid, gudangId: pj.gudangId, pengajuanId: pj.id, items, total: nilaiItems(t, items), status: 'Dipesan', bayar: 'Belum', pembayaranId: null }; t.pembelian.push(pb); pj.pembelianIds.push(pb.id); });
        if (ambil.length) { const tf = { id: uid('tf'), no: nextNo(t.transfer, 'TF', pj.kebutuhan), tanggal: pj.kebutuhan, dari: ho.id, ke: pj.gudangId, pengajuanId: pj.id, items: ambil, total: nilaiItems(t, ambil), status: 'Dikirim' }; t.transfer.push(tf); pj.transferId = tf.id; }
        pj.status = 'Diproses'; save(); K.start(); openPJ(pj); toast('Diproses: ' + pj.pembelianIds.length + ' pembelian' + (pj.transferId ? ' dan 1 pengiriman dari pusat' : '') + ' dibuat');
      } }); else body.push(h('p', { class: 'note warn' }, 'Peran "' + ROLES[DB.ui.role].label + '" hanya bisa melihat. Analisis dilakukan oleh admin pembelian.'));
    } else {
      body.push(h('h3', null, 'Barang dan keputusan'), h('table', { class: 'plain' }, h('thead', null, h('tr', null, h('th', null, 'Barang'), h('th', { class: 'r' }, 'Jumlah'), h('th', null, 'Keputusan'), h('th', null, 'Pemasok'))),
        h('tbody', null, pj.items.map(i => { const b = B[i.barangId] || {}; return h('tr', null, h('td', null, b.nama || '—'), h('td', { class: 'r' }, num(i.qty) + ' ' + (b.satuan || '')), h('td', null, h('span', { class: 'pill ' + (i.keputusan === 'Beli' ? 'orange' : 'purple') }, i.keputusan === 'Beli' ? 'Beli langsung' : 'Ambil dari pusat')), h('td', null, i.supplierId ? nm(S, i.supplierId) : '—')); }))));
      const pbs = t.pembelian.filter(p => pj.pembelianIds.includes(p.id)), tf = t.transfer.find(x => x.id === pj.transferId);
      body.push(h('h3', { style: { marginTop: '16px' } }, 'Dokumen yang terbentuk'), h('div', { class: 'linkrow' }, pbs.map(p => h('a', { href: 'pembelian.html#' + p.no }, ic('cart'), p.no + ' · ' + nm(S, p.supplierId) + ' · ' + jt(p.total))), tf && h('a', { href: 'gudang.html#' + tf.no }, ic('box'), tf.no + ' · dari pusat · ' + jt(tf.total))));
      if (pj.status === 'Diproses') {
        if (role('owner', 'gudang_site')) actions.push({ label: 'Barang diterima di lokasi', pri: true, on() { pbs.forEach(p => p.status = 'Diterima'); if (tf) tf.status = 'Diterima'; pj.status = 'Selesai'; save(); K.start(); openPJ(pj); toast('Barang diterima. Nilainya masuk ke biaya tanggal ' + tgl(pj.kebutuhan)); } });
        else body.push(h('p', { class: 'note warn' }, 'Penerimaan barang dikonfirmasi oleh admin gudang lokasi.'));
      }
    }
    drawer({ title: pj.no, sub: 'Pengajuan gudang · ' + pj.items.length + ' barang · perkiraan ' + rp(nilaiItems(t, pj.items)), body, actions });
  }

  // ---------- pembelian ----------
  P.pembelian = { title: 'Pembelian', icon: 'cart', lead: 'Setiap pembelian dicatat per pemasok dan per gudang tujuan. Pembelian ke gudang pusat menjadi stok, pembelian ke lokasi langsung menjadi biaya.',
    open(k) { const x = T().pembelian.find(p => p.no === k || p.id === k); if (x) openPB(x); },
    render(el) {
      const t = T(), S = idx(t.supplier), G = idx(t.gudang);
      Grid({ el, id: 'pb', rows: () => t.pembelian.filter(p => p.tanggal.startsWith(DB.ui.month) || p.bayar !== 'Lunas'), sort: { key: 'tanggal', dir: -1 }, filters: ['supplier', 'tujuan', 'bayar'], groupable: ['supplier', 'tujuan', 'bayar', 'tanggal'], exportName: 'Pembelian-' + DB.ui.month, onOpen: openPB, onAdd: newPB, addLabel: 'Catat pembelian', columns: [
        { key: 'no', label: 'No.', mono: true }, { key: 'tanggal', label: 'Tanggal', type: 'date' }, { key: 'supplier', label: 'Pemasok', val: r => nm(S, r.supplierId) },
        { key: 'tujuan', label: 'Tujuan', type: 'pill', val: r => nm(G, r.gudangId), colors: Object.fromEntries(t.gudang.map(g => [g.nama, ST[g.tipe]])) },
        { key: 'n', label: 'Barang', type: 'num', val: r => r.items.length }, { key: 'total', label: 'Total', type: 'rp', sum: true },
        { key: 'status', label: 'Barang', type: 'pill', colors: ST }, { key: 'bayar', label: 'Pembayaran', type: 'pill', colors: ST }] });
    } };
  function openPB(pb) {
    const t = T(), S = idx(t.supplier), G = idx(t.gudang), pj = t.pengajuan.find(p => p.id === pb.pengajuanId), by = t.pembayaran.find(b => b.id === pb.pembayaranId);
    const body = [kv([['Tanggal', tgl(pb.tanggal)], ['Pemasok', nm(S, pb.supplierId)], ['Gudang tujuan', nm(G, pb.gudangId)], ['Status barang', pill(pb.status)], ['Pembayaran', pill(pb.bayar)]]), itemsTable(t, pb.items, true),
      h('h3', { style: { marginTop: '16px' } }, 'Terhubung dengan'), h('div', { class: 'linkrow' }, pj ? h('a', { href: 'pengajuan.html#' + pj.no }, ic('inbox'), 'Pengajuan ' + pj.no) : h('span', { class: 'pill' }, 'Pembelian stok, tanpa pengajuan'), by && h('a', { href: 'pembayaran.html#' + by.no }, ic('wallet'), 'Pembayaran ' + by.no + ' · ' + tgl(by.tanggal)))];
    const actions = [];
    if (pb.bayar !== 'Lunas' && pb.status === 'Diterima') {
      if (role('owner', 'accountant')) actions.push({ label: 'Catat pembayaran', pri: true, on() {
        const f = form([{ key: 'tanggal', label: 'Tanggal bayar', type: 'date', def: TODAY }, { key: 'metode', label: 'Metode', type: 'select', opts: [['Transfer bank', 'Transfer bank'], ['Tunai', 'Tunai']] }, { key: 'ref', label: 'Ref. rekening koran' }], {});
        drawer({ title: 'Bayar ' + pb.no, sub: nm(S, pb.supplierId) + ' · ' + rp(pb.total), body: [f.el, h('p', { class: 'note' }, 'Jumlah mengikuti total pembelian. Referensi rekening koran dipakai untuk mencocokkan dengan mutasi bank.')], actions: [{ label: 'Kembali', on: () => openPB(pb) }, { label: 'Simpan pembayaran', pri: true, on() {
          const v = f.get(), b = { id: uid('by'), no: nextNo(t.pembayaran, 'BY', v.tanggal), tanggal: v.tanggal, supplierId: pb.supplierId, pembelianIds: [pb.id], jumlah: pb.total, metode: v.metode, ref: v.ref || '' };
          t.pembayaran.push(b); pb.bayar = 'Lunas'; pb.pembayaranId = b.id; save(); K.render(); openPB(pb); toast('Pembayaran ' + b.no + ' tercatat');
        } }] });
      } }); else body.push(h('p', { class: 'note warn' }, 'Pembayaran dicatat oleh akuntan kantor pusat.'));
    }
    if (pb.status === 'Dipesan') body.push(h('p', { class: 'note' }, 'Barang belum diterima. Penerimaan dikonfirmasi dari pengajuan terkait.'));
    drawer({ title: pb.no, sub: 'Pembelian · ' + rp(pb.total), body, actions });
  }
  function newPB() {
    const t = T(); if (!t.supplier.length || !t.barang.length || !t.gudang.length) return toast('Isi dulu pemasok, barang, dan gudang di Data master');
    const f = form([{ key: 'tanggal', label: 'Tanggal', type: 'date', def: TODAY }, { key: 'supplierId', label: 'Pemasok', type: 'select', opts: t.supplier.map(s => [s.id, s.nama]) }, { key: 'gudangId', label: 'Gudang tujuan', type: 'select', opts: t.gudang.map(g => [g.id, g.nama]) }], {});
    const ed = itemsEditor(t, true);
    drawer({ title: 'Catat pembelian', sub: 'Pembelian tanpa pengajuan, misalnya stok mingguan gudang pusat', body: [f.el, h('h3', null, 'Barang'), ed.el], actions: [{ label: 'Batal', on: closeDrawer }, { label: 'Simpan', pri: true, on() {
      const v = f.get(), items = ed.get(); if (!items.length) return toast('Isi minimal satu barang dengan jumlahnya');
      t.pembelian.push({ id: uid('pb'), no: nextNo(t.pembelian, 'PB', v.tanggal), tanggal: v.tanggal, supplierId: v.supplierId, gudangId: v.gudangId, pengajuanId: null, items, total: nilaiItems(t, items), status: 'Diterima', bayar: 'Belum', pembayaranId: null });
      save(); closeDrawer(); K.render(); toast('Pembelian tersimpan');
    } }] });
  }

  // ---------- gudang ----------
  const gst = { tab: 0 };
  P.gudang = { title: 'Gudang & stok', icon: 'box', lead: 'Stok dicatat per gudang. Barang dari gudang pusat yang dikirim ke lokasi baru menjadi biaya proyek saat diterima di lokasi.',
    open(k) { const x = T().transfer.find(p => p.no === k); if (x) { gst.tab = 1; K.render(); openTF(x); } },
    render(el) {
      const t = T(), G = idx(t.gudang), B = idx(t.barang), Km = idx(t.kategori);
      el.append(h('div', { class: 'tabs' }, ['Saldo stok', 'Pengiriman pusat ke lokasi'].map((x, i) => h('div', { class: 'tab' + (gst.tab === i ? ' on' : ''), onclick: () => { gst.tab = i; K.render(); } }, x))));
      if (gst.tab === 0) {
        Grid({ el, id: 'stok', rows: () => stok(t), group: 'gudang', groupable: ['gudang', 'kat'], filters: ['gudang', 'kat'], exportName: 'Stok', columns: [
          { key: 'barang', label: 'Barang', val: r => nm(B, r.barangId) }, { key: 'gudang', label: 'Gudang', type: 'pill', val: r => nm(G, r.gudangId), colors: Object.fromEntries(t.gudang.map(g => [g.nama, ST[g.tipe]])) }, { key: 'kat', label: 'Jenis', val: r => nm(Km, (B[r.barangId] || {}).kategoriId) },
          { key: 'masuk', label: 'Masuk', type: 'num' }, { key: 'keluar', label: 'Keluar', type: 'num' }, { key: 'saldo', label: 'Saldo', type: 'num' }, { key: 'sat', label: 'Satuan', val: r => (B[r.barangId] || {}).satuan }, { key: 'nilai', label: 'Nilai', type: 'rp', sum: true }] });
        el.append(h('p', { class: 'note' }, h('b', null, 'Batas prototipe: '), 'untuk gudang lokasi, "saldo" berarti total barang yang sudah diterima. Pencatatan pemakaian dapur per hari belum ada di versi ini, jadi stok lokasi belum berkurang.'));
      } else {
        Grid({ el, id: 'tf', rows: () => t.transfer.filter(x => x.tanggal.startsWith(DB.ui.month) || x.status !== 'Diterima'), sort: { key: 'tanggal', dir: -1 }, filters: ['status'], exportName: 'Pengiriman-Pusat', onOpen: openTF, emptyTitle: 'Belum ada pengiriman', emptyText: 'Pengiriman terbentuk saat bagian pembelian memilih "ambil dari gudang pusat" di pengajuan.', columns: [
          { key: 'no', label: 'No.', mono: true }, { key: 'tanggal', label: 'Tanggal', type: 'date' }, { key: 'dari', label: 'Dari', val: r => nm(G, r.dari) }, { key: 'ke', label: 'Ke', val: r => nm(G, r.ke) }, { key: 'n', label: 'Barang', type: 'num', val: r => r.items.length }, { key: 'total', label: 'Nilai', type: 'rp', sum: true }, { key: 'status', label: 'Status', type: 'pill', colors: ST }] });
      }
    } };
  function openTF(x) { const t = T(), G = idx(t.gudang), pj = t.pengajuan.find(p => p.id === x.pengajuanId); drawer({ title: x.no, sub: 'Pengiriman antar gudang · ' + rp(x.total), body: [kv([['Tanggal', tgl(x.tanggal)], ['Dari', nm(G, x.dari)], ['Ke', nm(G, x.ke)], ['Status', pill(x.status)]]), itemsTable(t, x.items, true), pj && h('div', { class: 'linkrow', style: { marginTop: '14px' } }, h('a', { href: 'pengajuan.html#' + pj.no }, ic('inbox'), 'Pengajuan ' + pj.no))] }); }

  // ---------- pembayaran ----------
  P.pembayaran = { title: 'Pembayaran', icon: 'wallet', lead: 'Akuntan kantor pusat membayar pemasok dan mencatat referensi rekening koran, sehingga tiap pembayaran bisa dicocokkan dengan mutasi bank.',
    open(k) { const x = T().pembayaran.find(p => p.no === k); if (x) openBY(x); },
    render(el) {
      const t = T(), S = idx(t.supplier), ut = {};
      t.pembelian.filter(p => p.bayar !== 'Lunas' && p.status === 'Diterima').forEach(p => ut[p.supplierId] = (ut[p.supplierId] || 0) + p.total);
      const list = Object.entries(ut).map(([k, v]) => ({ l: nm(S, k), v })).sort((a, b) => b.v - a.v);
      el.append(h('div', { class: 'card', style: { marginBottom: '16px' } }, h('h3', null, 'Belum dibayar per pemasok · ' + rp(sum(list, x => x.v))), list.length ? hbars(list) : h('p', { class: 'note' }, 'Semua pembelian yang sudah diterima sudah lunas.'),
        h('div', { class: 'linkrow', style: { marginTop: '10px' } }, h('a', { href: 'pembelian.html' }, 'Buka pembelian untuk mencatat pembayaran', ic('arrow')))));
      Grid({ el, id: 'by', rows: () => t.pembayaran, sort: { key: 'tanggal', dir: -1 }, filters: ['supplier', 'metode'], groupable: ['supplier'], exportName: 'Pembayaran', onOpen: openBY, columns: [
        { key: 'no', label: 'No.', mono: true }, { key: 'tanggal', label: 'Tanggal', type: 'date' }, { key: 'supplier', label: 'Pemasok', val: r => nm(S, r.supplierId) }, { key: 'n', label: 'Pembelian', type: 'num', val: r => r.pembelianIds.length },
        { key: 'jumlah', label: 'Jumlah', type: 'rp', sum: true }, { key: 'metode', label: 'Metode', type: 'pill' }, { key: 'ref', label: 'Ref. rekening koran' }] });
    } };
  function openBY(b) { const t = T(), S = idx(t.supplier), list = t.pembelian.filter(p => b.pembelianIds.includes(p.id)); drawer({ title: b.no, sub: 'Pembayaran · ' + rp(b.jumlah), body: [kv([['Tanggal', tgl(b.tanggal)], ['Pemasok', nm(S, b.supplierId)], ['Metode', b.metode], ['Ref. rekening koran', b.ref || '—']]), h('h3', null, 'Pembelian yang dibayar'), h('div', { class: 'linkrow' }, list.map(p => h('a', { href: 'pembelian.html#' + p.no }, ic('cart'), p.no + ' · ' + tgl(p.tanggal) + ' · ' + jt(p.total))))] }); }

  // ---------- data master ----------
  function crud(o) {
    const open = row => {
      const f = form(o.fields, row || (o.make ? o.make() : {}));
      drawer({ title: row ? (o.titleOf ? o.titleOf(row) : row.nama) : 'Tambah ' + o.noun, sub: o.noun[0].toUpperCase() + o.noun.slice(1), body: [f.el, row && o.extra ? o.extra(row) : null], actions: [
        row && { label: 'Hapus', danger: true, on() { const a = o.arr(); a.splice(a.indexOf(row), 1); save(); closeDrawer(); K.start(); toast(o.noun[0].toUpperCase() + o.noun.slice(1) + ' dihapus'); } },
        { label: 'Simpan', pri: true, on() { const v = f.get(); if (o.req && !v[o.req]) return toast('Kolom "' + o.fields.find(x => x.key === o.req).label + '" wajib diisi'); if (row) Object.assign(row, v); else o.arr().push({ id: uid(o.pre), ...v }); save(); closeDrawer(); K.start(); } }].filter(Boolean) });
    };
    Grid({ el: o.el, id: o.id, rows: o.arr, columns: o.columns, filters: o.filters, groupable: o.groupable, group: o.group, exportName: o.exportName, onOpen: open, onAdd: () => open(null), addLabel: 'Tambah ' + o.noun, maxHeight: o.maxHeight, emptyTitle: 'Belum ada ' + o.noun, emptyText: 'Tambahkan lewat tombol di kanan atas.' });
  }
  P.barang = { title: 'Barang', icon: 'tag', lead: 'Daftar barang yang dibeli, dikelompokkan per jenis biaya. Harga di sini dipakai sebagai perkiraan saat pengajuan.', render(el) {
    const t = T(), Km = idx(t.kategori), S = idx(t.supplier);
    crud({ el, id: 'barang', noun: 'barang', pre: 'b', req: 'nama', arr: () => t.barang, group: 'kat', groupable: ['kat', 'supplier'], filters: ['kat'], exportName: 'Barang',
      fields: [{ key: 'nama', label: 'Nama barang' }, { key: 'kategoriId', label: 'Jenis biaya', type: 'select', opts: () => t.kategori.map(k => [k.id, k.nama]) }, { key: 'satuan', label: 'Satuan', def: 'kg' }, { key: 'harga', label: 'Harga perkiraan', type: 'number' }, { key: 'supplierId', label: 'Pemasok utama', type: 'select', nullable: true, opts: () => [['', '(belum ditentukan)']].concat(t.supplier.map(s => [s.id, s.nama])) }],
      columns: [{ key: 'nama', label: 'Barang' }, { key: 'kat', label: 'Jenis biaya', type: 'pill', val: r => nm(Km, r.kategoriId) }, { key: 'satuan', label: 'Satuan' }, { key: 'harga', label: 'Harga perkiraan', type: 'rp' }, { key: 'supplier', label: 'Pemasok utama', val: r => r.supplierId ? nm(S, r.supplierId) : '—' }] });
  } };
  P.supplier = { title: 'Pemasok', icon: 'truck', lead: 'Pemasok bahan. Biaya dan hutang dilaporkan per pemasok.', render(el) {
    const t = T(), bl = {}; t.pembelian.forEach(p => { const o = bl[p.supplierId] = bl[p.supplierId] || { n: 0, tot: 0, ut: 0 }; o.n++; o.tot += p.total; if (p.bayar !== 'Lunas' && p.status === 'Diterima') o.ut += p.total; });
    crud({ el, id: 'supplier', noun: 'pemasok', pre: 's', req: 'nama', arr: () => t.supplier, exportName: 'Pemasok', fields: [{ key: 'nama', label: 'Nama' }, { key: 'kota', label: 'Lokasi' }, { key: 'kontak', label: 'Kontak' }],
      columns: [{ key: 'nama', label: 'Pemasok' }, { key: 'kota', label: 'Lokasi' }, { key: 'kontak', label: 'Kontak' }, { key: 'n', label: 'Pembelian', type: 'num', val: r => (bl[r.id] || {}).n || 0 }, { key: 'tot', label: 'Total pembelian', type: 'rp', sum: true, val: r => (bl[r.id] || {}).tot || 0 }, { key: 'ut', label: 'Belum dibayar', type: 'rp', sum: true, val: r => (bl[r.id] || {}).ut || 0 }] });
  } };
  P.tarif = { title: 'Layanan & tarif', icon: 'doc', lead: 'Layanan adalah apa yang dijual per porsi. Tarif diatur per proyek dan punya tanggal berlaku, jadi perubahan kontrak tidak mengubah data lama.', render(el) {
    const t = T(), L = idx(t.layanan), Pm = idx(t.projects);
    el.append(h('h2', null, 'Tarif per proyek'));
    crud({ el, id: 'tarif', noun: 'tarif', pre: 'tr', arr: () => t.tarif, groupable: ['proyek'], exportName: 'Tarif', maxHeight: '420px', titleOf: r => nm(L, r.layananId),
      make: () => ({ berlaku: TODAY, minPorsi: 0 }), fields: [{ key: 'projectId', label: 'Proyek', type: 'select', opts: () => t.projects.map(p => [p.id, p.nama]) }, { key: 'layananId', label: 'Layanan', type: 'select', opts: () => t.layanan.map(l => [l.id, l.nama]) }, { key: 'tarif', label: 'Tarif per porsi', type: 'number' }, { key: 'minPorsi', label: 'Minimum porsi', type: 'number' }, { key: 'berlaku', label: 'Berlaku mulai', type: 'date' }],
      columns: [{ key: 'layanan', label: 'Layanan', val: r => nm(L, r.layananId) }, { key: 'proyek', label: 'Proyek', val: r => nm(Pm, r.projectId) }, { key: 'tarif', label: 'Tarif per porsi', type: 'rp' }, { key: 'minPorsi', label: 'Minimum porsi', type: 'num' }, { key: 'berlaku', label: 'Berlaku mulai', type: 'date' }] });
    el.append(h('h2', null, 'Layanan'));
    crud({ el, id: 'layanan', noun: 'layanan', pre: 'l', req: 'nama', arr: () => t.layanan, exportName: 'Layanan', maxHeight: '360px', fields: [{ key: 'nama', label: 'Nama layanan' }, { key: 'grup', label: 'Kelompok' }], columns: [{ key: 'nama', label: 'Layanan' }, { key: 'grup', label: 'Kelompok', type: 'pill' }] });
  } };
  P.proyek = { title: 'Proyek & gudang', icon: 'pin', lead: 'Satu perusahaan bisa melayani beberapa proyek atau dapur. Tiap proyek punya gudang lokasi sendiri, dan gudang pusat bisa memasok semuanya.', render(el) {
    const t = T(), Pm = idx(t.projects);
    el.append(h('h2', null, 'Proyek'));
    crud({ el, id: 'proyek', noun: 'proyek', pre: 'p', req: 'nama', arr: () => t.projects, exportName: 'Proyek', maxHeight: '300px', fields: [{ key: 'nama', label: 'Nama proyek' }, { key: 'lokasi', label: 'Lokasi' }, { key: 'klien', label: 'Klien' }], columns: [{ key: 'nama', label: 'Proyek' }, { key: 'lokasi', label: 'Lokasi' }, { key: 'klien', label: 'Klien' }] });
    el.append(h('h2', null, 'Gudang'));
    crud({ el, id: 'gdg', noun: 'gudang', pre: 'g', req: 'nama', arr: () => t.gudang, exportName: 'Gudang', maxHeight: '300px', fields: [{ key: 'nama', label: 'Nama gudang' }, { key: 'tipe', label: 'Tipe', type: 'select', opts: [['Lokasi', 'Gudang di lokasi proyek'], ['Pusat', 'Gudang pusat']] }, { key: 'projectId', label: 'Proyek', type: 'select', nullable: true, opts: () => [['', '(semua proyek, untuk gudang pusat)']].concat(t.projects.map(p => [p.id, p.nama])) }],
      columns: [{ key: 'nama', label: 'Gudang' }, { key: 'tipe', label: 'Tipe', type: 'pill', colors: ST }, { key: 'proyek', label: 'Proyek', val: r => r.projectId ? nm(Pm, r.projectId) : 'Semua proyek' }] });
  } };
  P.pengguna = { title: 'Pengguna', icon: 'users', lead: 'Tiap orang punya peran, dan peran menentukan halaman yang terlihat. Coba ganti "Lihat sebagai" di kanan atas untuk melihat bedanya.', render(el) {
    const t = T(), Pm = idx(t.projects);
    crud({ el, id: 'user', noun: 'pengguna', pre: 'u', req: 'nama', arr: () => t.users, exportName: 'Pengguna', filters: ['peran'], fields: [{ key: 'nama', label: 'Nama' }, { key: 'email', label: 'Surel' }, { key: 'peran', label: 'Peran', type: 'select', opts: Object.entries(ROLES).map(([k, r]) => [k, r.label]) }, { key: 'projectId', label: 'Akses proyek', type: 'select', nullable: true, opts: () => [['', 'Semua proyek']].concat(t.projects.map(p => [p.id, p.nama])) }],
      columns: [{ key: 'nama', label: 'Nama' }, { key: 'email', label: 'Surel' }, { key: 'peran', label: 'Peran', type: 'pill', val: r => (ROLES[r.peran] || {}).label || r.peran }, { key: 'proyek', label: 'Akses proyek', val: r => r.projectId ? nm(Pm, r.projectId) : 'Semua proyek' }, { key: 'hal', label: 'Halaman yang terlihat', val: r => { const p = (ROLES[r.peran] || {}).pages; return p === '*' ? 'Semua' : (p || []).length + ' halaman'; } }] });
  } };

  // ---------- ekspor & impor ----------
  function allSheets(t) {
    const B = idx(t.barang), S = idx(t.supplier), G = idx(t.gudang), L = idx(t.layanan), Pm = idx(t.projects), Km = idx(t.kategori);
    const lines = (docs, head, f) => [head].concat(docs.flatMap(d => d.items.map(i => f(d, i))));
    return [
      { name: 'Barang', aoa: [['Nama', 'Jenis biaya', 'Satuan', 'Harga', 'Pemasok utama']].concat(t.barang.map(b => [b.nama, nm(Km, b.kategoriId), b.satuan, b.harga, b.supplierId ? nm(S, b.supplierId) : ''])) },
      { name: 'Pemasok', aoa: [['Nama', 'Lokasi', 'Kontak']].concat(t.supplier.map(s => [s.nama, s.kota, s.kontak])) },
      { name: 'Tarif', aoa: [['Proyek', 'Layanan', 'Tarif per porsi', 'Minimum porsi', 'Berlaku mulai']].concat(t.tarif.map(x => [nm(Pm, x.projectId), nm(L, x.layananId), x.tarif, x.minPorsi, x.berlaku])) },
      { name: 'Proyek', aoa: [['Proyek', 'Lokasi', 'Klien']].concat(t.projects.map(p => [p.nama, p.lokasi, p.klien])) },
      { name: 'Gudang', aoa: [['Gudang', 'Tipe', 'Proyek']].concat(t.gudang.map(g => [g.nama, g.tipe, g.projectId ? nm(Pm, g.projectId) : ''])) },
      { name: 'Pengguna', aoa: [['Nama', 'Surel', 'Peran']].concat(t.users.map(u => [u.nama, u.email, (ROLES[u.peran] || {}).label])) },
      { name: 'Menu', aoa: [['Tanggal', 'Waktu', 'Posisi', 'Masakan', 'Gram', 'Kkal']].concat(t.menu.map(m => [m.tanggal, m.waktu, m.posisi, m.nama, m.gram, m.kkal])) },
      { name: 'Porsi', aoa: [['Tanggal', 'Proyek', 'Layanan', 'Rencana', 'Pesanan H-1', 'Realisasi', 'Tarif', 'Tagihan realisasi']].concat(t.porsi.map(p => { const v = pend(t, p); return [p.tanggal, nm(Pm, p.projectId), nm(L, p.layananId), p.rencana, p.pob, p.realisasi, v.tarif, v.a]; })) },
      { name: 'Anggaran', aoa: [['Bulan', 'Barang', 'Jumlah']].concat(t.anggaran.map(a => [a.bulan, nm(B, a.barangId), a.jumlah])) },
      { name: 'Pengajuan', aoa: lines(t.pengajuan, ['No.', 'Diajukan', 'Untuk kebutuhan', 'Gudang', 'Status', 'Barang', 'Jumlah', 'Keputusan', 'Pemasok'], (d, i) => [d.no, d.tanggal, d.kebutuhan, nm(G, d.gudangId), d.status, nm(B, i.barangId), i.qty, i.keputusan || '', i.supplierId ? nm(S, i.supplierId) : '']) },
      { name: 'Pembelian', aoa: lines(t.pembelian, ['No.', 'Tanggal', 'Pemasok', 'Gudang tujuan', 'Status barang', 'Pembayaran', 'Barang', 'Jumlah', 'Harga', 'Subtotal'], (d, i) => [d.no, d.tanggal, nm(S, d.supplierId), nm(G, d.gudangId), d.status, d.bayar, nm(B, i.barangId), i.qty, i.harga, i.qty * i.harga]) },
      { name: 'Pengiriman Pusat', aoa: lines(t.transfer, ['No.', 'Tanggal', 'Dari', 'Ke', 'Status', 'Barang', 'Jumlah', 'Harga', 'Nilai'], (d, i) => [d.no, d.tanggal, nm(G, d.dari), nm(G, d.ke), d.status, nm(B, i.barangId), i.qty, i.harga, i.qty * i.harga]) },
      { name: 'Pembayaran', aoa: [['No.', 'Tanggal', 'Pemasok', 'Jumlah', 'Metode', 'Ref. rekening koran']].concat(t.pembayaran.map(b => [b.no, b.tanggal, nm(S, b.supplierId), b.jumlah, b.metode, b.ref])) }
    ];
  }
  P.data = { title: 'Ekspor & impor', icon: 'swap', lead: 'Semua data perusahaan bisa dikeluarkan ke Excel kapan saja, dan data master bisa dimasukkan dari Excel supaya penyiapan awal tidak diketik satu per satu.', render(el) {
    const t = T(), slug = t.nama.replace(/[^A-Za-z0-9]+/g, '-');
    const file = h('input', { type: 'file', accept: '.xlsx,.xls,.csv', style: { display: 'none' }, onchange(e) {
      const f = e.target.files[0]; if (!f) return; const rd = new FileReader();
      rd.onload = () => { try {
        const wb = XLSX.read(rd.result, { type: 'array' }), rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' }); let add = 0, skip = 0;
        rows.forEach(r => { const nama = String(r['Nama'] || r['Nama barang'] || '').trim(); if (!nama) return; if (t.barang.some(b => b.nama.toLowerCase() === nama.toLowerCase())) { skip++; return; }
          const kn = String(r['Jenis biaya'] || 'Lainnya').trim(); let k = t.kategori.find(x => x.nama.toLowerCase() === kn.toLowerCase()); if (!k) { k = { id: uid('k'), nama: kn }; t.kategori.push(k); }
          t.barang.push({ id: uid('b'), nama, kategoriId: k.id, satuan: String(r['Satuan'] || 'kg'), harga: +r['Harga'] || 0, supplierId: null }); add++; });
        save(); K.render(); toast(add + ' barang ditambahkan' + (skip ? ', ' + skip + ' dilewati karena sudah ada' : ''));
      } catch (err) { toast('Berkas tidak bisa dibaca sebagai Excel'); } };
      rd.readAsArrayBuffer(f); e.target.value = '';
    } });
    const card = (title, text, btns) => h('div', { class: 'card' }, h('h3', null, title), h('p', { style: { color: 'var(--muted)', margin: '0 0 12px' } }, text), h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } }, btns));
    el.append(h('div', { class: 'cols eq' },
      card('Ekspor semua data', 'Satu berkas Excel berisi 13 lembar: data master, menu, porsi, anggaran, pengajuan, pembelian, pengiriman, dan pembayaran milik ' + t.nama + '.', [h('button', { class: 'btn pri', onclick: () => xlsx('Takar-' + slug, allSheets(t)) }, ic('down'), 'Unduh Excel'), h('button', { class: 'btn', onclick() { const a = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify(t, null, 1)], { type: 'application/json' })), download: 'Takar-' + slug + '.json' }); document.body.append(a); a.click(); a.remove(); toast('Berkas JSON diunduh'); } }, ic('down'), 'Unduh JSON')]),
      card('Impor barang dari Excel', 'Unduh templat, isi kolom Nama, Jenis biaya, Satuan, dan Harga, lalu unggah. Barang yang namanya sudah ada dilewati, jenis biaya baru dibuat otomatis.', [h('button', { class: 'btn', onclick: () => xlsx('Templat-barang', [{ name: 'Barang', aoa: [['Nama', 'Jenis biaya', 'Satuan', 'Harga'], ['Terong ungu', 'Sayur & bumbu', 'kg', 9000], ['Gula pasir', 'Bahan kering', 'kg', 17500]] }]) }, ic('down'), 'Unduh templat'), h('button', { class: 'btn pri', onclick: () => file.click() }, ic('up'), 'Unggah berkas'), file])));
    el.append(h('div', { class: 'cols eq', style: { marginTop: '16px' } },
      card('Ekspor berbentuk dokumen kerja', 'Beberapa ekspor mengikuti bentuk dokumen yang sudah dipakai, bukan tabel mentah.', [h('a', { class: 'btn', href: 'menu.html' }, ic('cal'), 'Menu bulanan'), h('a', { class: 'btn', href: 'tagihan.html' }, ic('doc'), 'Tagihan'), h('a', { class: 'btn', href: 'laporan.html' }, ic('chart'), 'Laporan')]),
      card('Data prototipe', 'Di prototipe ini data disimpan di peramban komputer ini (localStorage) dan berawal dari data/db.json. Perubahan yang Anda buat saat demo bisa dikembalikan ke kondisi awal.', [h('button', { class: 'btn danger', onclick: () => K.reset() }, 'Kembalikan data contoh')])));
  } };

  // ---------- panduan ----------
  P.panduan = { title: 'Cara kerja & tanya jawab', icon: 'help', lead: 'Penjelasan singkat untuk yang baru pertama kali melihat Takar.', render(el) {
    const flow = steps => h('div', { class: 'flow' }, steps.flatMap((s, i) => [i ? h('div', { class: 'arrow' }, ic('arrow')) : null, h(s[3] ? 'a' : 'div', { class: 'step', href: s[3] }, h('b', null, s[0]), h('small', null, s[1]), h('span', { class: 'pill who' }, s[2]))]));
    el.append(h('h2', null, 'Alur pendapatan'), flow([['Menu bulanan', 'Disusun sebelum bulan berjalan. Menjadi rencana pendapatan.', 'Penyusun menu', 'menu.html'], ['Pesanan H-1', 'Jumlah orang yang makan besok, masuk H-1.', 'Admin operasional lokasi', 'porsi.html'], ['Realisasi', 'Jumlah porsi yang benar-benar dimasak dan disajikan.', 'Admin operasional lokasi', 'porsi.html'], ['Tagihan', 'Porsi realisasi dikali tarif, per layanan.', 'Akuntan kantor pusat', 'tagihan.html']]));
    el.append(h('h2', null, 'Alur biaya'), flow([['Anggaran', 'Per barang, ditetapkan tiap awal bulan.', 'Pemilik', 'anggaran.html'], ['Pengajuan', 'Gudang lokasi meminta bahan basah dan kering.', 'Admin gudang lokasi', 'pengajuan.html'], ['Analisis', 'Beli langsung, atau ambil dari gudang pusat.', 'Admin pembelian', 'pengajuan.html'], ['Pembelian', 'Dicatat per pemasok dan gudang tujuan.', 'Pembelian, akuntan', 'pembelian.html'], ['Pembayaran', 'Dicocokkan dengan rekening koran.', 'Akuntan kantor pusat', 'pembayaran.html']]));
    el.append(h('h2', null, 'Hasil'), flow([['Pendapatan per hari', 'Rencana, pesanan H-1, realisasi.', 'Laporan', 'laporan.html'], ['Beban per hari', 'Barang yang diterima di lokasi.', 'Laporan', 'laporan.html'], ['Biaya per pemasok', 'Siapa pemasok terbesar.', 'Laporan', 'laporan.html'], ['Biaya per jenis biaya', 'Beras, lauk utama, sayur, dan seterusnya.', 'Laporan', 'laporan.html'], ['Biaya per item', 'Sampai ke tiap barang.', 'Laporan', 'laporan.html']]));
    const faq = [
      ['Takar itu apa?', 'Aplikasi web untuk usaha katering yang mencatat dua hal: pendapatan dari porsi yang disajikan, dan biaya dari bahan yang dibeli. Dari dua catatan itu pemilik bisa melihat tiap hari berapa yang masuk, berapa yang keluar, dan ke mana uangnya pergi.'],
      ['Masalah apa yang diselesaikan?', 'Pencatatan sekarang manual dan tersebar: menu di satu berkas, jumlah orang di berkas lain, nota pembelian di tempat lain. Akibatnya pemilik baru tahu untung atau rugi di akhir bulan. Takar menyatukannya, sehingga angka harian tersedia tanpa menunggu rekap.'],
      ['Siapa yang memakainya?', 'Perusahaan katering di lokasi proyek (misalnya di area tambang), dapur program Makan Bergizi Gratis, dan katering sejenis yang dibayar per porsi. Di dalam tiap perusahaan ada beberapa peran: admin gudang lokasi, bagian pembelian, akuntan, penyusun menu, admin operasional, dan pemilik.'],
      ['Bagaimana pendapatan dihitung?', 'Jumlah porsi dikali tarif per porsi. Ada tiga angka porsi: rencana (dari menu bulanan), pesanan H-1 (di lapangan disebut POB), dan realisasi (yang benar-benar disajikan). Yang ditagihkan ke klien adalah realisasi.'],
      ['Bagaimana biaya dihitung?', 'Dari pembelian bahan. Barang yang dibeli langsung ke lokasi menjadi biaya hari itu. Barang yang disimpan dulu di gudang pusat baru menjadi biaya saat dikirim dan diterima di lokasi. Dengan begitu biaya harian mencerminkan bahan yang benar-benar sampai ke dapur.'],
      ['Apa bedanya dengan software akuntansi seperti Accurate?', 'Cara kerjanya mirip: tiap perusahaan punya data sendiri, ada data master, dokumen saling terhubung, dan semuanya bisa diekspor ke Excel. Bedanya, Takar khusus untuk katering (menu, porsi, Pesanan H-1, gudang lokasi) dan tidak membuat jurnal, buku besar, neraca, atau pajak. Takar melengkapi software akuntansi, bukan menggantikannya.'],
      ['Apakah data antar perusahaan tercampur?', 'Tidak. Tiap perusahaan punya ruang data sendiri dan hanya melihat datanya. Coba klik nama perusahaan di kiri atas lalu pindah ke pelanggan lain: menu, tarif, pemasok, dan transaksinya berbeda seluruhnya.'],
      ['Seberapa bisa disesuaikan?', 'Layanan, tarif, daftar barang, pemasok, gudang, proyek, anggaran, dan pengguna diatur sendiri oleh admin tiap perusahaan. Alur intinya sama untuk semua, supaya aplikasi tetap bisa dirawat dan diperbarui sekaligus.'],
      ['Bagaimana pelanggan baru mulai?', 'Lewat pendaftaran dengan templat. Pelanggan memilih "Katering lokasi proyek" atau "Dapur MBG", lalu daftar layanan dan barang sudah terisi dan tinggal disesuaikan. Sisanya bisa diimpor dari Excel.'],
      ['Bisakah dipakai untuk dapur MBG?', 'Bisa, dan contohnya ada di prototipe ini (pelanggan "Dapur MBG Contoh"). Pola dasarnya sama: dibayar per porsi, belanja bahan tiap hari. Yang berbeda hanya isi layanan, tarif, dan tidak adanya gudang pusat. Angka tarif MBG di contoh ini hanya ilustrasi.'],
      ['Apakah bisa keluar ke Excel?', 'Semua tabel punya tombol Excel, dan ada satu tombol untuk mengekspor seluruh data perusahaan. Menu dan tagihan keluar dalam bentuk dokumen yang biasa dipakai.'],
      ['Apakah butuh internet?', 'Ya. Versi jadinya adalah aplikasi web yang dibuka lewat peramban di komputer atau HP, supaya lokasi proyek dan kantor pusat melihat data yang sama. Tidak ada yang perlu dipasang di komputer pelanggan.'],
      ['Apa yang sudah nyata dan apa yang masih contoh di prototipe ini?', 'Yang nyata: alur kerja, struktur data, peran, dan menu Desember 2026 tanggal 1 sampai 8 yang disalin dari dokumen menu asli. Yang masih contoh: tarif, jumlah porsi, harga bahan, nama pemasok, dan nama pengguna. Data disimpan di peramban, belum di server.'],
      ['Apa yang belum ada?', 'Proses masuk akun sungguhan dan keamanan akun, penyimpanan di server, resep (hitung kebutuhan bahan otomatis dari menu dan jumlah porsi), pencatatan pemakaian dapur per hari, persetujuan menu oleh pihak klien di dalam sistem, dan penagihan langganan.'],
      ['Bagaimana rencana pengembangannya?', 'Usulan urutannya: (1) bangun versi server dengan Laravel untuk pelanggan pertama, (2) pendaftaran mandiri dan templat, (3) resep dan kebutuhan bahan otomatis, (4) langganan berbayar. Urutan dan jadwalnya belum diputuskan.']
    ];
    el.append(h('h2', null, 'Tanya jawab'), faq.map((f, i) => h('details', { class: 'faq', open: i === 0 }, h('summary', null, f[0]), h('p', null, f[1]))));
  } };

  // ---------- penyedia ----------
  P.penyedia = { title: 'Pelanggan', icon: 'building', lead: 'Tampilan Anda sebagai penyedia layanan. Tiap baris adalah satu perusahaan dengan ruang data terpisah.', render(el) {
    const m = TODAY.slice(0, 7), rows = () => DB.tenants;
    const tag = t => sum(t.porsi.filter(p => p.tanggal.startsWith(m)), p => pend(t, p).a || 0);
    el.append(h('div', { class: 'kpis' }, h('div', { class: 'kpi' }, h('div', { class: 'l' }, 'Pelanggan aktif'), h('div', { class: 'v' }, DB.tenants.length)), h('div', { class: 'kpi' }, h('div', { class: 'l' }, 'Proyek / dapur'), h('div', { class: 'v' }, sum(DB.tenants, t => t.projects.length))),
      h('div', { class: 'kpi' }, h('div', { class: 'l' }, 'Pengguna'), h('div', { class: 'v' }, sum(DB.tenants, t => t.users.length))), h('div', { class: 'kpi' }, h('div', { class: 'l' }, 'Transaksi pembelian tercatat'), h('div', { class: 'v' }, num(sum(DB.tenants, t => t.pembelian.length))))));
    Grid({ el, id: 'tenant', rows, exportName: 'Pelanggan', onAdd: () => location.href = 'setup.html', addLabel: 'Daftarkan pelanggan', onOpen: t => { DB.ui.tenantId = t.id; DB.ui.projectId = 'all'; DB.ui.role = 'owner'; save(); location.href = 'dashboard.html'; }, columns: [
      { key: 'nama', label: 'Perusahaan' }, { key: 'jenis', label: 'Jenis', type: 'pill' }, { key: 'template', label: 'Templat awal' }, { key: 'proyek', label: 'Proyek', type: 'num', val: t => t.projects.length }, { key: 'user', label: 'Pengguna', type: 'num', val: t => t.users.length },
      { key: 'pb', label: 'Pembelian', type: 'num', val: t => t.pembelian.length }, { key: 'tag', label: 'Pendapatan realisasi ' + bulan(m), type: 'rp', val: tag }, { key: 'sejak', label: 'Sejak', type: 'date' }, { key: 'status', label: 'Status', type: 'pill', colors: ST }] });
    el.append(h('p', { class: 'note' }, 'Klik satu baris untuk masuk ke ruang data pelanggan itu. Di versi jadi, penyedia tidak ikut mengisi transaksi pelanggan.'));
  } };

  // ---------- setup pelanggan baru ----------
  const w = { step: 0, nama: '', jenis: 'PT', admin: '', email: '', tpl: 'site', proyek: '', lokasi: '', klien: '', ho: true, layanan: null };
  P.setup = { title: 'Daftarkan pelanggan', icon: 'plus', lead: 'Empat langkah. Templat mengisi layanan dan daftar barang, sehingga admin pelanggan tidak mulai dari halaman kosong.', render(el) {
    const TP = K.SEED.templates, tp = TP[w.tpl], box = h('div', { class: 'wiz' });
    if (!w.layanan) w.layanan = tp.layanan.map(l => ({ nama: l.nama, grup: l.grup, tarif: '' }));
    box.append(h('div', { class: 'wsteps' }, [0, 1, 2, 3].map(i => h('span', { class: i <= w.step ? 'on' : '' }))));
    const inp = (k, ph, type) => h('input', { class: 'in', type: type || 'text', placeholder: ph || '', value: w[k], oninput: e => w[k] = e.target.value });
    if (w.step === 0) { const s = h('select', { class: 'in', onchange: e => w.jenis = e.target.value }, ['PT', 'CV', 'Yayasan', 'Dapur MBG', 'Perorangan'].map(x => h('option', { value: x }, x))); s.value = w.jenis;
      box.append(h('h2', { style: { marginTop: 0 } }, '1. Profil usaha'), h('div', { class: 'form' }, h('label', null, 'Nama usaha'), inp('nama', 'mis. CV Dapur Sejahtera'), h('label', null, 'Jenis'), s, h('label', null, 'Nama admin'), inp('admin', 'Orang yang mengatur akun ini'), h('label', null, 'Surel admin'), inp('email', 'nama@usaha.id', 'email'))); }
    if (w.step === 1) box.append(h('h2', { style: { marginTop: 0 } }, '2. Pilih templat'), h('div', { class: 'tpls' }, Object.entries(TP).map(([k, v]) => h('div', { class: 'tpl' + (w.tpl === k ? ' on' : ''), onclick: () => { w.tpl = k; w.ho = v.gudangHO; w.layanan = null; K.render(); } }, h('b', null, v.nama), h('small', null, v.ket)))),
      h('p', { class: 'note' }, tp.layanan.length ? 'Templat ini berisi ' + tp.layanan.length + ' layanan, ' + tp.kategori.length + ' jenis biaya, dan ' + tp.barang.length + ' barang.' : 'Tanpa isian. Cocok kalau pelanggan sudah punya daftar sendiri di Excel.'));
    if (w.step === 2) { const cb = h('input', { type: 'checkbox', onchange: e => w.ho = e.target.checked }); cb.checked = w.ho;
      box.append(h('h2', { style: { marginTop: 0 } }, '3. Proyek dan gudang pertama'), h('div', { class: 'form' }, h('label', null, 'Nama proyek / dapur'), inp('proyek', 'mis. Lokasi Tambang A'), h('label', null, 'Lokasi'), inp('lokasi'), h('label', null, 'Klien yang ditagih'), inp('klien'), h('label', null, 'Gudang pusat'), h('label', { style: { display: 'flex', gap: '8px', alignItems: 'center', color: 'var(--text)' } }, cb, 'Punya gudang pusat yang memasok lokasi')),
        h('p', { class: 'note' }, 'Gudang lokasi dibuat otomatis untuk proyek ini. Proyek dan gudang lain bisa ditambah nanti.')); }
    if (w.step === 3) box.append(h('h2', { style: { marginTop: 0 } }, '4. Layanan dan tarif per porsi'),
      h('table', { class: 'plain items' }, h('thead', null, h('tr', null, h('th', null, 'Nama layanan'), h('th', null, 'Tarif per porsi (Rp)'), h('th'))),
        h('tbody', null, w.layanan.map((l, i) => h('tr', null,
          h('td', null, h('input', { class: 'in', placeholder: 'mis. Makan siang karyawan', value: l.nama, oninput: e => l.nama = e.target.value })),
          h('td', null, h('input', { class: 'in', type: 'number', min: 0, placeholder: 'boleh diisi nanti', value: l.tarif, oninput: e => l.tarif = e.target.value })),
          h('td', null, h('button', { class: 'btn ghost', title: 'Hapus layanan', onclick: () => { w.layanan.splice(i, 1); K.render(); } }, ic('x'))))))),
      h('button', { class: 'btn ghost', style: { marginTop: '8px' }, onclick: () => { w.layanan.push({ nama: '', grup: '', tarif: '' }); K.render(); const inp = document.querySelector('.wiz tbody tr:last-child input'); if (inp) inp.focus(); } }, ic('plus'), 'Tambah layanan'),
      h('p', { class: 'note' }, 'Nama layanan dari templat hanya usulan. Ganti sesuai sebutan yang dipakai di usaha ini, hapus yang tidak dijual, atau tambah yang baru. Tarif boleh dikosongkan dulu, pendapatan baru terhitung setelah tarif diisi.'));
    const next = () => { if (w.step === 0 && !w.nama.trim()) return toast('Nama usaha wajib diisi'); if (w.step < 3) { w.step++; K.render(); return; }
      const t0 = clone(tp), pn = w.proyek.trim() || 'Proyek 1', src = w.layanan.filter(l => l.nama.trim()), lay = src.map((l, i) => ({ id: 'l' + (i + 1), nama: l.nama.trim(), grup: l.grup || 'Lainnya' }));
      const t = { id: uid('t'), nama: w.nama.trim(), jenis: w.jenis, status: 'Aktif', sejak: TODAY, template: t0.nama, projects: [{ id: 'p1', nama: pn, lokasi: w.lokasi, klien: w.klien }],
        gudang: (w.ho ? [{ id: 'g1', nama: 'Gudang Pusat', tipe: 'Pusat', projectId: null }] : []).concat([{ id: 'g2', nama: 'Gudang ' + pn, tipe: 'Lokasi', projectId: 'p1' }]), layanan: lay,
        tarif: lay.map((l, i) => ({ id: 'tr' + (i + 1), projectId: 'p1', layananId: l.id, tarif: +src[i].tarif || 0, minPorsi: 0, berlaku: TODAY })), kategori: t0.kategori, supplier: [], barang: t0.barang,
        users: [{ id: 'u1', nama: w.admin.trim() || 'Admin', email: w.email, peran: 'owner', projectId: null }], menu: [], snack: [], wellness: [], porsi: [], anggaran: [], pengajuan: [], pembelian: [], transfer: [], pembayaran: [] };
      K.addTenant(t); Object.assign(w, { step: 0, nama: '', admin: '', email: '', proyek: '', lokasi: '', klien: '', layanan: null }); location.href = 'dashboard.html'; };
    box.append(h('div', { style: { display: 'flex', gap: '8px', marginTop: '18px' } }, w.step ? h('button', { class: 'btn', onclick: () => { w.step--; K.render(); } }, 'Kembali') : null, h('button', { class: 'btn pri', onclick: next }, w.step < 3 ? 'Lanjut' : 'Buat ruang data pelanggan')));
    el.append(box);
  } };

  K.start();
})();
