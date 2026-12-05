/* Takar — halaman: biaya, data master, ekspor, panduan, penyedia, setup */
(function () {
  'use strict';
  const K = window.Takar, { h, ic, T, Grid, hbars, xlsx, drawer, closeDrawer, form, toast, save, inProj, pend, bebanLines, stok, nextNo, tgl, hari, bulan, num, rp, jt, idx, sum, addDays, uid, clone, ROLES, PAGES: P } = K;
  const DB = K.DB, TODAY = K.SEED.today;
  const nm = (m, id) => (m[id] || {}).nama || '—';
  const role = K.role;
  const ST = { Diajukan: 'yellow', Diproses: 'blue', Selesai: 'green', Dipesan: 'yellow', Diterima: 'green', Dikirim: 'blue', Belum: 'red', Lunas: 'green', HO: 'purple', Site: 'blue', Disetujui: 'blue', Ditolak: 'red', Sudah: 'green', Disahkan: 'green', 'Stok HO': 'purple', Tambahan: 'orange', Dibayar: 'green', Terpakai: 'green', Baru: 'yellow', Ditangguhkan: 'red', Operasional: 'blue', 'Lain-lain': '', 'Luar budget': 'orange', Aktif: 'green' };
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
  const sjNo = pj => pj.no.replace('PJ', 'SJ');
  const rentang = pj => tgl(pj.kebutuhan) + (pj.sampai && pj.sampai !== pj.kebutuhan ? ' – ' + tgl(pj.sampai) : '');
  const pendek = d => +d.slice(8) + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'][+d.slice(5, 7) - 1];
  const ketBaris = i => [i.waktu ? i.waktu + ' Tgl ' + pendek(i.untuk) : 'POB Tgl ' + pendek(i.untuk), i.ket].filter(Boolean).join(' – ');
  const kunciNama = s => String(s || '').trim().replace(/\s+/g, ' ').toLowerCase();
  const riwayat = dok => dok.log && dok.log.length ? [h('h3', { style: { marginTop: '20px' } }, 'Riwayat'), h('div', { class: 'riw' }, dok.log.slice().reverse().map(l => h('div', { class: 'rw' }, h('b', null, l.aksi), h('span', null, l.oleh), h('small', null, tgl(l.t.slice(0, 10)) + ', ' + l.t.slice(11)), l.ket ? h('p', null, l.ket) : null)))] : null;
  const fotoIn = label => { const f = h('input', { type: 'file', accept: 'image/*,.pdf', class: 'in' }); return { f, el: h('div', { class: 'form', style: { marginTop: '14px' } }, h('label', null, label), f), ada: () => f.files && f.files.length > 0, nama: () => f.files[0].name }; };
  function temukanBarang(t, nama) {
    const k = kunciNama(nama); if (!k) return null;
    let b = t.barang.find(x => kunciNama(x.nama) === k);
    if (!b) { const kat = t.kategori.find(x => x.id === 'lain') || t.kategori[0] || { id: null }; b = { id: uid('b'), nama: String(nama).trim().replace(/\s+/g, ' '), kategoriId: kat.id, satuan: 'Pcs', satuanPakai: 'Pcs', konversi: 1, harga: 0, supplierId: null, tinjau: 'Belum' }; t.barang.push(b); }
    return b;
  }
  P.pengajuan = { title: 'Pengajuan gudang', icon: 'inbox', lead: 'Satu pengajuan bisa memuat kebutuhan beberapa tanggal. Setelah di-ACC Quality Control, isinya terkunci dan surat jalan terbit otomatis.',
    open(k) { const x = T().pengajuan.find(p => p.no === k || p.id === k); if (x) openPJ(x); },
    render(el) {
      const t = T(), G = idx(t.gudang);
      const rows = () => t.pengajuan.filter(p => (p.projectId == null || inProj(p.projectId)) && (p.kebutuhan.startsWith(DB.ui.month) || p.status !== 'Selesai'));
      const kt = K.kartuTugas('pengajuan'); if (kt) el.append(kt);
      const s = x => p => p.status === x;
      Grid({ el, id: 'pengajuan', rows, sort: { key: 'tanggal', dir: -1 }, filters: ['jenis'], exportName: 'Pengajuan-' + DB.ui.month, onOpen: openPJ, onAdd: role('owner', 'gudang_site', 'office_site', 'purchasing') ? () => formPJ(null) : null, addLabel: 'Buat pengajuan',
        tabs: [{ label: 'Menunggu ACC', warna: 'yellow', utama: true, untuk: ['qc'], f: s('Diajukan') }, { label: 'Menunggu nota', warna: 'yellow', utama: true, untuk: ['purchasing', 'staff'], f: s('Disetujui') }, { label: 'Menunggu barang', warna: 'blue', utama: true, untuk: ['gudang_site', 'gudang_ho'], f: s('Diproses') }, { label: 'Selesai', warna: 'green', f: s('Selesai') }, { label: 'Ditolak', warna: 'red', f: s('Ditolak') }, { label: 'Semua', f: () => true }],
        columns: [{ key: 'no', label: 'No.', mono: true }, { key: 'jenis', label: 'Jenis', type: 'pill', colors: ST, val: r => r.induk ? 'Tambahan' : r.jenis }, { key: 'tanggal', label: 'Order', type: 'date' }, { key: 'kirim', label: 'Kirim', type: 'date' },
          { key: 'kebutuhan', label: 'Untuk kebutuhan', fmt: (v, r) => rentang(r) }, { key: 'gudang', label: 'Gudang', val: r => nm(G, r.gudangId) }, { key: 'pemohon', label: 'Pemohon' },
          { key: 'n', label: 'Baris', type: 'num', val: r => r.items.length }, { key: 'nilai', label: 'Perkiraan nilai', type: 'rp', sum: true, val: r => nilaiItems(t, r.items) }, { key: 'status', label: 'Status', type: 'pill', colors: ST }] });
    } };
  function formPJ(pj, induk) {
    const t = T(), alasan = h('input', { class: 'in', placeholder: 'mis. jumlah orang naik, barang rusak, ada event' }), segera = h('input', { type: 'checkbox' }), ho = t.gudang.find(g => g.tipe === 'HO'), sites = t.gudang.filter(g => g.tipe === 'Site');
    if (!sites.length) return toast('Isi dulu gudang site di Data master');
    const waktu = [...new Set(t.layanan.map(l => l.waktu).filter(Boolean))];
    const stokHO = pj ? pj.jenis === 'Stok HO' : role('purchasing') && !!ho;
    const f = form([{ key: 'jenis', label: 'Jenis', type: 'select', opts: [['Site', 'Kebutuhan site']].concat(ho ? [['Stok HO', 'Stok gudang HO']] : []) },
      { key: 'gudangId', label: 'Gudang tujuan', type: 'select', opts: t.gudang.map(g => [g.id, g.nama]) }, { key: 'kirim', label: 'Tanggal kirim', type: 'date' }],
      pj || (induk ? { jenis: induk.jenis, gudangId: induk.gudangId, kirim: addDays(TODAY, 1) } : { jenis: stokHO ? 'Stok HO' : 'Site', gudangId: stokHO ? ho.id : sites[0].id, kirim: addDays(TODAY, 1) }));
    if (induk) { f.els.jenis.disabled = true; f.els.gudangId.disabled = true; }
    const dl = h('datalist', { id: 'dl-barang' }, t.barang.map(b => h('option', { value: b.nama })));
    const tb = h('tbody'), rows = [];
    const add = it => {
      const B = idx(t.barang), nama = h('input', { class: 'in', list: 'dl-barang', placeholder: 'Ketik nama barang', value: it ? (B[it.barangId] || {}).nama || '' : '' });
      const q = h('input', { class: 'in', type: 'number', min: 0, step: '0.5', placeholder: '0', style: { width: '74px' }, value: it ? it.qty : '' });
      const u = h('input', { class: 'in', type: 'date', value: it ? it.untuk : addDays(TODAY, 2) });
      const w = h('select', { class: 'in', style: { minWidth: '110px' } }, h('option', { value: '' }, 'Semua waktu'), waktu.map(x => h('option', { value: x }, x))); w.value = it && it.waktu || '';
      const k = h('input', { class: 'in', placeholder: 'mis. salad', value: it ? it.ket || '' : '' });
      const o = { nama, q, u, w, k }, tr = h('tr', null, h('td', null, nama), h('td', null, q), h('td', null, u), h('td', null, w), h('td', null, k), h('td', null, h('button', { class: 'btn ghost', title: 'Hapus baris', onclick() { tr.remove(); rows.splice(rows.indexOf(o), 1); } }, ic('x'))));
      rows.push(o); tb.append(tr);
    };
    if (pj) pj.items.forEach(add); else { add(); add(); add(); }
    drawer({ title: pj ? 'Edit ' + pj.no : induk ? 'Order tambahan untuk ' + induk.no : 'Buat pengajuan', sub: induk ? 'Pengajuan induk sudah di-ACC dan tidak dibuka lagi. Tambahan ini lewat ACC Quality Control dan punya surat jalan sendiri' : 'Barang yang sama boleh lebih dari satu baris, untuk tanggal atau waktu makan yang berbeda', body: [f.el, induk ? h('div', { class: 'form' }, h('label', null, 'Alasan tambahan'), alasan, h('label', null, 'Segera'), h('label', { style: { display: 'flex', gap: '8px', alignItems: 'center', color: 'var(--text)' } }, segera, 'Tampilkan paling atas di tugas Quality Control')) : null, dl, h('h3', null, 'Barang yang diminta'),
      h('div', { style: { overflowX: 'auto' } }, h('table', { class: 'plain items' }, h('thead', null, h('tr', null, ['Barang', 'Jumlah', 'Untuk tanggal', 'Waktu makan', 'Keterangan', ''].map(x => h('th', null, x)))), tb)),
      h('button', { class: 'btn ghost', style: { marginTop: '8px' }, onclick: () => add() }, ic('plus'), 'Tambah baris'),
      h('p', { class: 'note' }, 'Nama barang yang belum ada di master langsung ditambahkan dengan tanda "Belum ditinjau" sampai Quality Control mengesahkannya.')],
      actions: [{ label: 'Batal', on: pj ? () => openPJ(pj) : closeDrawer }, { label: pj ? 'Simpan perubahan' : 'Ajukan', pri: true, on() {
        const v = f.get(), isi = rows.filter(r => kunciNama(r.nama.value) && +r.q.value > 0 && r.u.value);
        if (!isi.length) return toast('Isi minimal satu barang lengkap dengan jumlah dan tanggalnya');
        if (induk && !alasan.value.trim()) return toast('Alasan order tambahan wajib diisi');
        const sebelum = t.barang.length, g = t.gudang.find(x => x.id === v.gudangId);
        const items = isi.map(r => ({ barangId: temukanBarang(t, r.nama.value).id, qty: +r.q.value, untuk: r.u.value, waktu: r.w.value || null, ket: r.k.value.trim(), keputusan: null, supplierId: null, terima: null }));
        const tg = items.map(i => i.untuk).sort(), baru = t.barang.length - sebelum;
        if (pj) { Object.assign(pj, { jenis: v.jenis, gudangId: g.id, projectId: g.projectId, kirim: v.kirim, items, kebutuhan: tg[0], sampai: tg[tg.length - 1] }); K.catat(pj, 'Diubah', items.length + ' baris'); }
        else if (induk) { const n = t.pengajuan.filter(p => p.induk === induk.id).length + 1; pj = { id: uid('pj'), no: induk.no + '-T' + n, induk: induk.id, alasan: alasan.value.trim(), segera: segera.checked, jenis: induk.jenis, tanggal: TODAY, kirim: v.kirim, kebutuhan: tg[0], sampai: tg[tg.length - 1], projectId: induk.projectId, gudangId: induk.gudangId, pemohon: K.siapa().split(' · ')[0], status: 'Diajukan', items, pembelianIds: [], transferId: null, log: [] }; t.pengajuan.push(pj); K.catat(pj, 'Order tambahan diajukan', pj.alasan); K.catat(induk, 'Order tambahan dibuat', pj.no + ' · ' + pj.alasan); }
        else { pj = { id: uid('pj'), no: nextNo(t.pengajuan, 'PJ', TODAY), jenis: v.jenis, tanggal: TODAY, kirim: v.kirim, kebutuhan: tg[0], sampai: tg[tg.length - 1], projectId: g.projectId, gudangId: g.id, pemohon: K.siapa().split(' · ')[0], status: 'Diajukan', items, pembelianIds: [], transferId: null, log: [] }; t.pengajuan.push(pj); K.catat(pj, 'Diajukan', 'Kebutuhan ' + rentang(pj)); }
        save(); K.start(); openPJ(pj); toast((baru ? baru + ' barang baru masuk master (belum ditinjau). ' : '') + 'Pengajuan menunggu ACC Quality Control');
      } }] });
  }
  function openPJ(pj) {
    const t = T(), B = idx(t.barang), S = idx(t.supplier), G = idx(t.gudang), ho = t.gudang.find(g => g.tipe === 'HO'), stokHO = pj.jenis === 'Stok HO';
    const saldo = {}; if (ho) stok(t).filter(s => s.gudangId === ho.id).forEach(s => saldo[s.barangId] = s.saldo);
    const terbit = !['Diajukan', 'Ditolak'].includes(pj.status);
    const indukPJ = pj.induk ? t.pengajuan.find(p => p.id === pj.induk) : null, anak = t.pengajuan.filter(p => p.induk === pj.id);
    const body = [kv([['Jenis', pill(pj.induk ? 'Tambahan' : pj.jenis)], indukPJ && ['Pengajuan induk', h('a', { href: 'pengajuan.html#' + indukPJ.no, style: { textDecoration: 'underline' } }, indukPJ.no)], pj.alasan && ['Alasan tambahan', pj.alasan + (pj.segera ? ' (segera)' : '')], ['Order', tgl(pj.tanggal)], ['Kirim', tgl(pj.kirim)], ['Untuk kebutuhan', rentang(pj)], ['Gudang', nm(G, pj.gudangId)], ['Pemohon', pj.pemohon], ['Status', pill(pj.status)]]),
      h('div', { class: 'linkrow' }, h('a', { href: 'cetak.html?pj=' + pj.no, target: '_blank' }, ic('print'), 'Cetak pengajuan'), terbit ? h('a', { href: 'cetak.html?sj=' + pj.no, target: '_blank' }, ic('print'), 'Cetak surat jalan ' + sjNo(pj)) : h('span', { class: 'pill' }, 'Surat jalan terbit setelah ACC'))];
    const actions = [], dec = [], terima = [];
    const tabel = (kepala, baris) => h('div', { style: { overflowX: 'auto' } }, h('table', { class: 'plain items' }, h('thead', null, h('tr', null, kepala.map(x => h('th', { class: x[1] || '' }, x[0])))), h('tbody', null, pj.items.map(baris))));
    const nmB = i => { const b = B[i.barangId] || {}; return [b.nama || '—', b.tinjau === 'Belum' ? h('span', { class: 'pill yellow', style: { marginLeft: '6px' } }, 'baru') : null]; };
    const jml = i => num(i.qty) + ' ' + ((B[i.barangId] || {}).satuan || '');
    if (pj.status === 'Diajukan') {
      body.push(h('h3', null, 'Barang yang diminta'), tabel([['Barang'], ['Jumlah', 'r'], ['Keterangan']], i => h('tr', null, h('td', null, nmB(i)), h('td', { class: 'r' }, jml(i)), h('td', null, ketBaris(i)))));
      if (role('owner', 'gudang_site', 'office_site', 'purchasing')) actions.push({ label: 'Edit', on: () => formPJ(pj) });
      if (role('owner', 'qc')) {
        const alasan = h('input', { class: 'in', placeholder: 'Alasan, wajib diisi kalau menolak' });
        body.push(h('div', { class: 'form', style: { marginTop: '14px' } }, h('label', null, 'Catatan Quality Control'), alasan));
        actions.push({ label: 'Tolak', danger: true, on() { if (!alasan.value.trim()) return toast('Penolakan wajib disertai alasan'); pj.status = 'Ditolak'; K.catat(pj, 'Ditolak', alasan.value.trim()); save(); K.start(); openPJ(pj); } });
        actions.push({ label: 'ACC pengajuan', pri: true, on() { pj.status = 'Disetujui'; K.catat(pj, 'Di-ACC', 'Surat jalan ' + sjNo(pj) + ' terbit' + (alasan.value.trim() ? '. ' + alasan.value.trim() : '')); save(); K.start(); openPJ(pj); toast('Di-ACC. Surat jalan ' + sjNo(pj) + ' terbit otomatis'); } });
      } else body.push(h('p', { class: 'note' }, 'Masih bisa diedit selama belum di-ACC. ACC dilakukan oleh Quality Control.'));
    } else if (pj.status === 'Disetujui') {
      const bisa = role('owner', 'purchasing', 'staff');
      body.push(h('h3', null, 'Keputusan Purchasing per baris'), tabel([['Barang'], ['Jumlah', 'r'], ['Keterangan'], ['Stok HO', 'r'], ['Keputusan'], ['Supplier']], i => {
        const b = B[i.barangId] || {}, sd = saldo[i.barangId] || 0, cukup = !stokHO && ho && sd >= i.qty;
        const k = h('select', { class: 'in', disabled: !bisa }, h('option', { value: 'Beli' }, 'Beli langsung'), !stokHO && ho ? h('option', { value: 'Ambil HO' }, 'Ambil dari HO') : null); k.value = cukup ? 'Ambil HO' : 'Beli';
        const s = h('select', { class: 'in', disabled: !bisa }, t.supplier.map(x => h('option', { value: x.id }, x.nama))); if (b.supplierId) s.value = b.supplierId;
        const sync = () => { s.style.visibility = k.value === 'Beli' ? 'visible' : 'hidden'; }; k.onchange = sync; sync(); dec.push({ k, s });
        return h('tr', null, h('td', null, nmB(i)), h('td', { class: 'r' }, jml(i)), h('td', null, ketBaris(i)), h('td', { class: 'r' + (ho && !cukup && !stokHO ? ' neg' : '') }, ho && !stokHO ? num(sd) : '—'), h('td', null, k), h('td', null, s));
      }));
      if (bisa) {
        const foto = fotoIn('Foto nota'); body.push(foto.el, h('p', { class: 'note' }, 'Nota dibuat per supplier, langsung terhubung ke ' + pj.no + ', dan terkunci begitu disimpan.'));
        actions.push({ label: 'Simpan nota', pri: true, on() {
          if (dec.some(d => d.k.value === 'Beli') && !t.supplier.length) return toast('Tambahkan supplier dulu di Data master');
          if (dec.some(d => d.k.value === 'Beli') && !foto.ada()) return toast('Foto nota wajib diunggah');
          const beli = {}, ambil = [];
          pj.items.forEach((it, i) => { const b = B[it.barangId] || {}; it.keputusan = dec[i].k.value; it.supplierId = it.keputusan === 'Beli' ? dec[i].s.value : null;
            if (it.keputusan === 'Beli') (beli[it.supplierId] = beli[it.supplierId] || []).push({ barangId: it.barangId, qty: it.qty, harga: b.harga || 0 }); else ambil.push({ barangId: it.barangId, qty: it.qty, harga: b.harga || 0, supplierId: b.supplierId }); });
          Object.entries(beli).forEach(([sid, items]) => { const pb = { id: uid('pb'), no: nextNo(t.pembelian, 'NT', pj.kirim), tanggal: pj.kirim, supplierId: sid, gudangId: pj.gudangId, pengajuanId: pj.id, items, total: nilaiItems(t, items), status: 'Dipesan', bayar: 'Belum', pembayaranId: null, foto: 1, terkunci: true, audit: 'Belum', log: [] }; K.catat(pb, 'Nota diinput dan terkunci', 'Foto: ' + foto.nama()); t.pembelian.push(pb); pj.pembelianIds.push(pb.id); });
          if (ambil.length) { const tf = { id: uid('tf'), no: nextNo(t.transfer, 'TF', pj.kirim), tanggal: pj.kirim, dari: ho.id, ke: pj.gudangId, pengajuanId: pj.id, items: ambil, total: nilaiItems(t, ambil), status: 'Dikirim' }; t.transfer.push(tf); pj.transferId = tf.id; }
          pj.status = 'Diproses'; K.catat(pj, 'Nota dibuat', pj.pembelianIds.length + ' nota' + (pj.transferId ? ', 1 pengiriman HO' : '')); save(); K.start(); openPJ(pj); toast(pj.pembelianIds.length + ' nota tersimpan dan terkunci');
        } });
      } else body.push(h('p', { class: 'note warn' }, 'Nota diinput oleh Admin Purchasing atau Staff.'));
    } else {
      const bisaTerima = pj.status === 'Diproses' && role('owner', stokHO ? 'gudang_ho' : 'gudang_site');
      body.push(h('h3', null, 'Barang'), tabel([['Barang'], ['Order', 'r'], ['Terima', 'r'], ['Keterangan'], ['Sumber']], i => {
        let sel; if (bisaTerima) { const inp = h('input', { class: 'in', type: 'number', min: 0, step: '0.5', style: { width: '80px' }, value: i.qty }); terima.push(inp); sel = h('td', null, inp); } else sel = h('td', { class: 'r' + (i.terima != null && i.terima !== i.qty ? ' neg' : '') }, i.terima == null ? '—' : num(i.terima));
        return h('tr', null, h('td', null, nmB(i)), h('td', { class: 'r' }, jml(i)), sel, h('td', null, ketBaris(i)), h('td', null, i.keputusan === 'Beli' ? nm(S, i.supplierId) : i.keputusan ? 'Gudang HO' : '—'));
      }));
      const pbs = t.pembelian.filter(p => pj.pembelianIds.includes(p.id)), tf = t.transfer.find(x => x.id === pj.transferId);
      if (pbs.length || tf) body.push(h('h3', { style: { marginTop: '16px' } }, 'Dokumen terkait'), h('div', { class: 'linkrow' }, pbs.map(p => h('a', { href: 'pembelian.html#' + p.no }, ic('cart'), p.no + ' · ' + nm(S, p.supplierId) + ' · ' + jt(p.total))), tf && h('a', { href: 'gudang.html#' + tf.no }, ic('box'), tf.no + ' · dari HO · ' + jt(tf.total))));
      if (bisaTerima) {
        const foto = fotoIn('Foto checklist surat jalan'); body.push(foto.el);
        actions.push({ label: 'Barang diterima', pri: true, on() {
          if (!foto.ada()) return toast('Foto checklist surat jalan wajib diunggah');
          let selisih = 0; pj.items.forEach((it, i) => { it.terima = +terima[i].value || 0; if (it.terima !== it.qty) selisih++; });
          pbs.forEach(p => { p.status = 'Diterima'; K.catat(p, 'Barang diterima', ''); }); if (tf) tf.status = 'Diterima'; pj.status = 'Selesai';
          K.catat(pj, 'Barang diterima' + (stokHO ? ' di gudang HO' : ' di site'), 'Foto: ' + foto.nama() + (selisih ? '. ' + selisih + ' baris berbeda dari order' : '')); save(); K.start(); openPJ(pj); toast('Penerimaan tercatat' + (selisih ? ', ' + selisih + ' baris selisih' : ''));
        } });
      } else if (pj.status === 'Diproses') body.push(h('p', { class: 'note warn' }, 'Penerimaan dicatat oleh ' + (stokHO ? 'Admin Gudang HO' : 'Admin Gudang Site') + ', lengkap dengan foto checklist surat jalan.'));
    }
    if (anak.length) body.push(h('h3', { style: { marginTop: '16px' } }, 'Order tambahan'), h('div', { class: 'linkrow' }, anak.map(a => h('a', { href: 'pengajuan.html#' + a.no }, ic('inbox'), a.no + ' · ' + a.status + ' · ' + jt(nilaiItems(t, a.items))))));
    if (terbit && !pj.induk && role('owner', 'gudang_site', 'office_site', 'purchasing') && !K.ro()) actions.unshift({ label: 'Order tambahan', on: () => formPJ(null, pj) });
    body.push(riwayat(pj));
    drawer({ title: pj.no, sub: 'Pengajuan gudang · ' + pj.items.length + ' baris · perkiraan ' + rp(nilaiItems(t, pj.items)), body, actions });
  }

  // ---------- nota pembelian ----------
  P.pembelian = { title: 'Nota pembelian', icon: 'cart', lead: 'Nota adalah tagihan dari supplier. Setiap nota wajib punya dasar pengajuan dan foto, dan terkunci begitu disimpan. Accounting hanya membayar dan mengecek.',
    open(k) { const x = T().pembelian.find(p => p.no === k || p.id === k); if (x) openPB(x); },
    render(el) {
      const t = T(), S = idx(t.supplier), G = idx(t.gudang), PJ = idx(t.pengajuan);
      const kt = K.kartuTugas('pembelian'); if (kt) el.append(kt);
      const dt = p => p.status === 'Diterima';
      Grid({ el, id: 'pembelian', rows: () => t.pembelian.filter(p => p.tanggal.startsWith(DB.ui.month) || p.bayar !== 'Lunas' || p.audit !== 'Sudah'), sort: { key: 'tanggal', dir: -1 }, filters: ['supplier', 'tujuan'], groupable: ['supplier', 'tujuan', 'tanggal'], exportName: 'Nota-' + DB.ui.month, onOpen: openPB, onAdd: role('owner', 'purchasing', 'staff') ? newPB : null, addLabel: 'Input nota',
        tabs: [{ label: 'Belum dibayar', warna: 'yellow', utama: true, untuk: ['accounting'], f: p => dt(p) && p.bayar !== 'Lunas' }, { label: 'Belum diaudit', warna: 'yellow', utama: true, untuk: ['qc'], f: p => p.bayar === 'Lunas' && p.audit !== 'Sudah' }, { label: 'Menunggu barang', warna: 'blue', f: p => !dt(p) }, { label: 'Selesai', warna: 'green', f: p => p.bayar === 'Lunas' && p.audit === 'Sudah' }, { label: 'Semua', f: () => true }],
        columns: [{ key: 'no', label: 'No.', mono: true }, { key: 'tanggal', label: 'Tanggal', type: 'date' }, { key: 'supplier', label: 'Supplier', val: r => nm(S, r.supplierId) },
          { key: 'tujuan', label: 'Tujuan', type: 'pill', val: r => nm(G, r.gudangId), colors: Object.fromEntries(t.gudang.map(g => [g.nama, ST[g.tipe]])) }, { key: 'dasar', label: 'Dasar', mono: true, val: r => (PJ[r.pengajuanId] || {}).no || '—' },
          { key: 'total', label: 'Total', type: 'rp', sum: true }, { key: 'status', label: 'Barang', type: 'pill', colors: ST }, { key: 'bayar', label: 'Pembayaran', type: 'pill', colors: ST }, { key: 'audit', label: 'Audit', type: 'pill', colors: ST }, { key: 'foto', label: 'Foto', type: 'num' }] });
    } };
  function openPB(pb) {
    const t = T(), S = idx(t.supplier), G = idx(t.gudang), pj = t.pengajuan.find(p => p.id === pb.pengajuanId), by = t.pembayaran.find(b => b.id === pb.pembayaranId);
    const body = [kv([['Tanggal', tgl(pb.tanggal)], ['Supplier', nm(S, pb.supplierId)], ['Gudang tujuan', nm(G, pb.gudangId)], ['Status barang', pill(pb.status)], ['Pembayaran', pill(pb.bayar)], ['Audit', pill(pb.audit || 'Belum')], ['Kunci', h('span', { class: 'pill green' }, 'Terkunci')]]),
      h('div', { class: 'fotos' }, Array.from({ length: pb.foto || 0 }, (_, i) => h('div', { class: 'foto' }, ic('doc'), h('span', null, 'Foto nota ' + (i + 1)), h('small', null, 'Tersimpan di Google Drive (contoh)')))),
      itemsTable(t, pb.items, true),
      h('h3', { style: { marginTop: '16px' } }, 'Dokumen terkait'), h('div', { class: 'linkrow' }, pj ? [h('a', { href: 'pengajuan.html#' + pj.no }, ic('inbox'), 'Pengajuan ' + pj.no), h('a', { href: 'cetak.html?sj=' + pj.no, target: '_blank' }, ic('print'), 'Surat jalan ' + sjNo(pj))] : h('span', { class: 'pill red' }, 'Tanpa dasar pengajuan'), by && h('a', { href: 'pembayaran.html#' + by.no }, ic('wallet'), 'Pembayaran ' + by.no + ' · ' + tgl(by.tanggal)))];
    const actions = [];
    if (role('owner')) actions.push({ label: 'Buka kunci', on() {
      const alasan = h('input', { class: 'in', placeholder: 'Alasan koreksi, wajib' }), ins = pb.items.map(i => ({ q: h('input', { class: 'in', type: 'number', style: { width: '80px' }, value: i.qty }), hg: h('input', { class: 'in', type: 'number', style: { width: '110px' }, value: i.harga }) })), B = idx(t.barang);
      drawer({ title: 'Koreksi ' + pb.no, sub: 'Hanya Owner. Nilai lama dan baru tercatat di riwayat', body: [h('div', { class: 'form' }, h('label', null, 'Alasan'), alasan), h('table', { class: 'plain items' }, h('thead', null, h('tr', null, h('th', null, 'Barang'), h('th', null, 'Jumlah'), h('th', null, 'Harga'))), h('tbody', null, pb.items.map((i, n) => h('tr', null, h('td', null, nm(B, i.barangId)), h('td', null, ins[n].q), h('td', null, ins[n].hg)))))],
        actions: [{ label: 'Batal', on: () => openPB(pb) }, { label: 'Simpan dan kunci lagi', pri: true, on() { if (!alasan.value.trim()) return toast('Alasan koreksi wajib diisi'); const lama = pb.total; pb.items.forEach((i, n) => { i.qty = +ins[n].q.value || 0; i.harga = +ins[n].hg.value || 0; }); pb.total = nilaiItems(t, pb.items); K.catat(pb, 'Dikoreksi lewat buka kunci', alasan.value.trim() + '. Total ' + rp(lama) + ' menjadi ' + rp(pb.total)); save(); K.render(); openPB(pb); } }] });
    } });
    if (pb.bayar !== 'Lunas' && pb.status === 'Diterima') {
      if (role('owner', 'accounting')) actions.push({ label: 'Catat pembayaran', pri: true, on() {
        const f = form([{ key: 'tanggal', label: 'Tanggal bayar', type: 'date', def: TODAY }, { key: 'metode', label: 'Metode', type: 'select', opts: [['Transfer bank', 'Transfer bank'], ['Tunai', 'Tunai']] }, { key: 'ref', label: 'Ref. rekening koran' }], {}), foto = fotoIn('Bukti bayar');
        drawer({ title: 'Bayar ' + pb.no, sub: nm(S, pb.supplierId) + ' · ' + rp(pb.total), body: [f.el, foto.el, h('p', { class: 'note' }, 'Jumlah mengikuti total nota. Referensi rekening koran dipakai untuk mencocokkan dengan mutasi bank.')], actions: [{ label: 'Kembali', on: () => openPB(pb) }, { label: 'Simpan pembayaran', pri: true, on() {
          if (!foto.ada()) return toast('Bukti bayar wajib diunggah');
          const v = f.get(), b = { id: uid('by'), no: nextNo(t.pembayaran, 'BY', v.tanggal), tanggal: v.tanggal, supplierId: pb.supplierId, pembelianIds: [pb.id], jumlah: pb.total, metode: v.metode, ref: v.ref || '' };
          t.pembayaran.push(b); pb.bayar = 'Lunas'; pb.pembayaranId = b.id; K.catat(pb, 'Dibayar', b.no + (b.ref ? ' · ' + b.ref : '')); save(); K.start(); openPB(pb); toast('Pembayaran ' + b.no + ' tercatat');
        } }] });
      } }); else body.push(h('p', { class: 'note warn' }, 'Pembayaran dicatat oleh Accounting HO.'));
    }
    if (pb.bayar === 'Lunas' && pb.audit !== 'Sudah' && role('owner', 'qc')) actions.push({ label: 'Tandai sudah diaudit', pri: true, on() { pb.audit = 'Sudah'; K.catat(pb, 'Diaudit', ''); save(); K.start(); openPB(pb); toast('Nota ditandai sudah diaudit'); } });
    if (pb.status === 'Dipesan') body.push(h('p', { class: 'note' }, 'Barang belum diterima. Penerimaan dicatat dari pengajuan terkait.'));
    body.push(riwayat(pb));
    drawer({ title: pb.no, sub: 'Nota pembelian · ' + rp(pb.total), body, actions });
  }
  function newPB() {
    const t = T(), dasar = t.pengajuan.filter(p => ['Disetujui', 'Diproses', 'Selesai'].includes(p.status)).sort((a, b) => a.tanggal < b.tanggal ? 1 : -1).slice(0, 30);
    if (!t.supplier.length || !t.barang.length) return toast('Isi dulu supplier dan barang di Data master');
    if (!dasar.length) return toast('Belum ada pengajuan yang di-ACC. Nota harus punya dasar pengajuan');
    const f = form([{ key: 'pengajuanId', label: 'Dasar pengajuan', type: 'select', opts: dasar.map(p => [p.id, p.no + ' · ' + rentang(p)]) }, { key: 'tanggal', label: 'Tanggal nota', type: 'date', def: TODAY }, { key: 'supplierId', label: 'Supplier', type: 'select', opts: t.supplier.map(s => [s.id, s.nama]) }], {});
    const ed = itemsEditor(t, true), foto = fotoIn('Foto nota');
    drawer({ title: 'Input nota', sub: 'Nota susulan untuk pengajuan yang sudah di-ACC', body: [f.el, h('h3', null, 'Barang'), ed.el, foto.el, h('p', { class: 'note' }, 'Tanpa dasar pengajuan dan foto, nota tidak bisa disimpan.')], actions: [{ label: 'Batal', on: closeDrawer }, { label: 'Simpan dan kunci', pri: true, on() {
      const v = f.get(), items = ed.get(), pj = t.pengajuan.find(p => p.id === v.pengajuanId);
      if (!items.length) return toast('Isi minimal satu barang dengan jumlahnya'); if (!foto.ada()) return toast('Foto nota wajib diunggah');
      const pb = { id: uid('pb'), no: nextNo(t.pembelian, 'NT', v.tanggal), tanggal: v.tanggal, supplierId: v.supplierId, gudangId: pj.gudangId, pengajuanId: pj.id, items, total: nilaiItems(t, items), status: pj.status === 'Selesai' ? 'Diterima' : 'Dipesan', bayar: 'Belum', pembayaranId: null, foto: 1, terkunci: true, audit: 'Belum', log: [] };
      K.catat(pb, 'Nota diinput dan terkunci', 'Foto: ' + foto.nama()); K.catat(pj, 'Nota susulan', pb.no); t.pembelian.push(pb); pj.pembelianIds.push(pb.id); save(); closeDrawer(); K.start(); toast('Nota ' + pb.no + ' tersimpan dan terkunci');
    } }] });
  }

  // ---------- gudang ----------
  const gst = { tab: 0 };
  P.gudang = { title: 'Gudang & stok', icon: 'box', lead: 'Stok dicatat per gudang. Barang dari gudang HO yang dikirim ke site baru menjadi biaya proyek saat diterima di site.',
    open(k) { const x = T().transfer.find(p => p.no === k); if (x) { gst.tab = 1; K.render(); openTF(x); } },
    render(el) {
      const t = T(), G = idx(t.gudang), B = idx(t.barang), Km = idx(t.kategori);
      el.append(h('div', { class: 'tabs' }, ['Saldo stok', 'Pengiriman HO ke site'].map((x, i) => h('div', { class: 'tab' + (gst.tab === i ? ' on' : ''), onclick: () => { gst.tab = i; K.render(); } }, x))));
      if (gst.tab === 0) {
        Grid({ el, id: 'stok', rows: () => stok(t), group: 'gudang', groupable: ['gudang', 'kat'], filters: ['gudang', 'kat'], exportName: 'Stok', columns: [
          { key: 'barang', label: 'Barang', val: r => nm(B, r.barangId) }, { key: 'gudang', label: 'Gudang', type: 'pill', val: r => nm(G, r.gudangId), colors: Object.fromEntries(t.gudang.map(g => [g.nama, ST[g.tipe]])) }, { key: 'kat', label: 'Jenis', val: r => nm(Km, (B[r.barangId] || {}).kategoriId) },
          { key: 'masuk', label: 'Masuk', type: 'num' }, { key: 'keluar', label: 'Keluar', type: 'num' }, { key: 'saldo', label: 'Saldo', type: 'num' }, { key: 'sat', label: 'Satuan', val: r => (B[r.barangId] || {}).satuan }, { key: 'nilai', label: 'Nilai', type: 'rp', sum: true }] });
        el.append(h('p', { class: 'note' }, h('b', null, 'Batas prototipe: '), 'untuk gudang site, "saldo" berarti total barang yang sudah diterima. Pencatatan pemakaian dapur per hari belum ada di versi ini, jadi stok site belum berkurang.'));
      } else {
        Grid({ el, id: 'tf', rows: () => t.transfer.filter(x => x.tanggal.startsWith(DB.ui.month) || x.status !== 'Diterima'), sort: { key: 'tanggal', dir: -1 }, filters: ['status'], exportName: 'Pengiriman-Pusat', onOpen: openTF, emptyTitle: 'Belum ada pengiriman', emptyText: 'Pengiriman terbentuk saat Purchasing memilih "ambil dari gudang HO" di pengajuan.', columns: [
          { key: 'no', label: 'No.', mono: true }, { key: 'tanggal', label: 'Tanggal', type: 'date' }, { key: 'dari', label: 'Dari', val: r => nm(G, r.dari) }, { key: 'ke', label: 'Ke', val: r => nm(G, r.ke) }, { key: 'n', label: 'Barang', type: 'num', val: r => r.items.length }, { key: 'total', label: 'Nilai', type: 'rp', sum: true }, { key: 'status', label: 'Status', type: 'pill', colors: ST }] });
      }
    } };
  function openTF(x) { const t = T(), G = idx(t.gudang), pj = t.pengajuan.find(p => p.id === x.pengajuanId); drawer({ title: x.no, sub: 'Pengiriman antar gudang · ' + rp(x.total), body: [kv([['Tanggal', tgl(x.tanggal)], ['Dari', nm(G, x.dari)], ['Ke', nm(G, x.ke)], ['Status', pill(x.status)]]), itemsTable(t, x.items, true), pj && h('div', { class: 'linkrow', style: { marginTop: '14px' } }, h('a', { href: 'pengajuan.html#' + pj.no }, ic('inbox'), 'Pengajuan ' + pj.no))] }); }

  // ---------- pembayaran ----------
  P.pembayaran = { title: 'Pembayaran', icon: 'wallet', lead: 'Accounting HO membayar supplier dan mencatat referensi rekening koran, sehingga tiap pembayaran bisa dicocokkan dengan mutasi bank.',
    open(k) { const x = T().pembayaran.find(p => p.no === k); if (x) openBY(x); },
    render(el) {
      const t = T(), S = idx(t.supplier), ut = {};
      t.pembelian.filter(p => p.bayar !== 'Lunas' && p.status === 'Diterima').forEach(p => ut[p.supplierId] = (ut[p.supplierId] || 0) + p.total);
      const list = Object.entries(ut).map(([k, v]) => ({ l: nm(S, k), v })).sort((a, b) => b.v - a.v);
      el.append(h('div', { class: 'card', style: { marginBottom: '16px' } }, h('h3', null, 'Belum dibayar per supplier · ' + rp(sum(list, x => x.v))), list.length ? hbars(list) : h('p', { class: 'note' }, 'Semua pembelian yang sudah diterima sudah lunas.'),
        h('div', { class: 'linkrow', style: { marginTop: '10px' } }, h('a', { href: 'pembelian.html' }, 'Buka pembelian untuk mencatat pembayaran', ic('arrow')))));
      Grid({ el, id: 'by', rows: () => t.pembayaran, sort: { key: 'tanggal', dir: -1 }, filters: ['supplier', 'metode'], groupable: ['supplier'], exportName: 'Pembayaran', onOpen: openBY, columns: [
        { key: 'no', label: 'No.', mono: true }, { key: 'tanggal', label: 'Tanggal', type: 'date' }, { key: 'supplier', label: 'Supplier', val: r => nm(S, r.supplierId) }, { key: 'n', label: 'Pembelian', type: 'num', val: r => r.pembelianIds.length },
        { key: 'jumlah', label: 'Jumlah', type: 'rp', sum: true }, { key: 'metode', label: 'Metode', type: 'pill' }, { key: 'ref', label: 'Ref. rekening koran' }] });
    } };
  function openBY(b) { const t = T(), S = idx(t.supplier), list = t.pembelian.filter(p => b.pembelianIds.includes(p.id)); drawer({ title: b.no, sub: 'Pembayaran · ' + rp(b.jumlah), body: [kv([['Tanggal', tgl(b.tanggal)], ['Supplier', nm(S, b.supplierId)], ['Metode', b.metode], ['Ref. rekening koran', b.ref || '—']]), h('h3', null, 'Pembelian yang dibayar'), h('div', { class: 'linkrow' }, list.map(p => h('a', { href: 'pembelian.html#' + p.no }, ic('cart'), p.no + ' · ' + tgl(p.tanggal) + ' · ' + jt(p.total))))] }); }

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
  P.barang = { title: 'Barang', icon: 'tag', lead: 'Kategori mengikuti rekap belanja. Tiap barang punya satuan beli dan satuan pakai dengan angka konversinya. Barang yang diketik baru saat pengajuan masuk ke sini bertanda "Belum" sampai Quality Control mengesahkannya.', render(el) {
    const t = T(), Km = idx(t.kategori), S = idx(t.supplier);
    const kt = K.kartuTugas('barang'); if (kt) el.append(kt);
    crud({ el, id: 'barang', noun: 'barang', pre: 'b', req: 'nama', arr: () => t.barang, group: 'kat', groupable: ['kat', 'supplier'], filters: ['kat'], exportName: 'Barang',
      fields: [{ key: 'nama', label: 'Nama barang' }, { key: 'kategoriId', label: 'Jenis biaya', type: 'select', opts: () => t.kategori.map(k => [k.id, k.nama]) }, { key: 'satuan', label: 'Satuan beli', def: 'Kg' }, { key: 'satuanPakai', label: 'Satuan pakai', def: 'Kg' }, { key: 'konversi', label: 'Isi per satuan beli', type: 'number', def: 1 }, { key: 'harga', label: 'Harga terakhir', type: 'number' }, { key: 'tinjau', label: 'Status tinjau', type: 'select', opts: [['Disahkan', 'Disahkan'], ['Belum', 'Belum ditinjau']] }, { key: 'supplierId', label: 'Supplier utama', type: 'select', nullable: true, opts: () => [['', '(belum ditentukan)']].concat(t.supplier.map(s => [s.id, s.nama])) }],
      columns: [{ key: 'nama', label: 'Barang' }, { key: 'kat', label: 'Jenis biaya', type: 'pill', val: r => nm(Km, r.kategoriId) }, { key: 'satuan', label: 'Satuan beli' }, { key: 'pakai', label: 'Satuan pakai', val: r => r.satuanPakai || r.satuan }, { key: 'konv', label: 'Konversi', val: r => (r.konversi || 1) > 1 ? '1 ' + r.satuan + ' = ' + num(r.konversi) + ' ' + (r.satuanPakai || '') : '—' }, { key: 'harga', label: 'Harga terakhir', type: 'rp' }, { key: 'tinjau', label: 'Tinjau', type: 'pill', val: r => r.tinjau === 'Belum' ? 'Belum' : 'Disahkan', colors: ST }, { key: 'supplier', label: 'Supplier utama', val: r => r.supplierId ? nm(S, r.supplierId) : '—' }] });
  } };
  P.supplier = { title: 'Supplier', icon: 'truck', lead: 'Supplier bahan. Biaya dan hutang dilaporkan per supplier.', render(el) {
    const t = T(), bl = {}; t.pembelian.forEach(p => { const o = bl[p.supplierId] = bl[p.supplierId] || { n: 0, tot: 0, ut: 0 }; o.n++; o.tot += p.total; if (p.bayar !== 'Lunas' && p.status === 'Diterima') o.ut += p.total; });
    crud({ el, id: 'supplier', noun: 'pemasok', pre: 's', req: 'nama', arr: () => t.supplier, exportName: 'Supplier', fields: [{ key: 'nama', label: 'Nama' }, { key: 'kota', label: 'Lokasi' }, { key: 'kontak', label: 'Kontak' }],
      columns: [{ key: 'nama', label: 'Supplier' }, { key: 'kota', label: 'Lokasi' }, { key: 'kontak', label: 'Kontak' }, { key: 'n', label: 'Pembelian', type: 'num', val: r => (bl[r.id] || {}).n || 0 }, { key: 'tot', label: 'Total pembelian', type: 'rp', sum: true, val: r => (bl[r.id] || {}).tot || 0 }, { key: 'ut', label: 'Belum dibayar', type: 'rp', sum: true, val: r => (bl[r.id] || {}).ut || 0 }] });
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
  P.proyek = { title: 'Proyek & gudang', icon: 'pin', lead: 'Satu perusahaan bisa melayani beberapa proyek atau dapur. Tiap proyek punya gudang site sendiri, dan gudang HO bisa memasok semuanya.', render(el) {
    const t = T(), Pm = idx(t.projects);
    el.append(h('h2', null, 'Proyek'));
    crud({ el, id: 'proyek', noun: 'proyek', pre: 'p', req: 'nama', arr: () => t.projects, exportName: 'Proyek', maxHeight: '300px', fields: [{ key: 'nama', label: 'Nama proyek' }, { key: 'lokasi', label: 'Lokasi' }, { key: 'klien', label: 'Klien' }], columns: [{ key: 'nama', label: 'Proyek' }, { key: 'lokasi', label: 'Lokasi' }, { key: 'klien', label: 'Klien' }] });
    el.append(h('h2', null, 'Gudang'));
    crud({ el, id: 'gdg', noun: 'gudang', pre: 'g', req: 'nama', arr: () => t.gudang, exportName: 'Gudang', maxHeight: '300px', fields: [{ key: 'nama', label: 'Nama gudang' }, { key: 'tipe', label: 'Tipe', type: 'select', opts: [['Site', 'Gudang site'], ['HO', 'gudang HO']] }, { key: 'projectId', label: 'Proyek', type: 'select', nullable: true, opts: () => [['', '(semua proyek, untuk gudang HO)']].concat(t.projects.map(p => [p.id, p.nama])) }],
      columns: [{ key: 'nama', label: 'Gudang' }, { key: 'tipe', label: 'Tipe', type: 'pill', colors: ST }, { key: 'proyek', label: 'Proyek', val: r => r.projectId ? nm(Pm, r.projectId) : 'Semua proyek' }] });
  } };
  P.pengguna = { title: 'Pengguna', icon: 'users', lead: 'Tiap orang punya peran, dan peran menentukan halaman yang terlihat. Coba ganti "Lihat sebagai" di kanan atas untuk melihat bedanya.', render(el) {
    const t = T(), Pm = idx(t.projects);
    crud({ el, id: 'user', noun: 'pengguna', pre: 'u', req: 'nama', arr: () => t.users, exportName: 'Pengguna', filters: ['peran'], fields: [{ key: 'nama', label: 'Nama' }, { key: 'email', label: 'Email' }, { key: 'peran', label: 'Peran', type: 'select', opts: () => Object.keys(ROLES).map(k => [k, K.label(k)]) }, { key: 'projectId', label: 'Akses proyek', type: 'select', nullable: true, opts: () => [['', 'Semua proyek']].concat(t.projects.map(p => [p.id, p.nama])) }],
      columns: [{ key: 'nama', label: 'Nama' }, { key: 'email', label: 'Email' }, { key: 'peran', label: 'Peran', type: 'pill', val: r => K.label(r.peran) }, { key: 'proyek', label: 'Akses proyek', val: r => r.projectId ? nm(Pm, r.projectId) : 'Semua proyek' }, { key: 'hal', label: 'Halaman yang terlihat', val: r => { const p = (ROLES[r.peran] || {}).pages; return p === '*' ? 'Semua' : (p || []).length + ' halaman'; } }] });
  } };

  // ---------- ekspor & impor ----------
  function allSheets(t) {
    const B = idx(t.barang), S = idx(t.supplier), G = idx(t.gudang), L = idx(t.layanan), Pm = idx(t.projects), Km = idx(t.kategori);
    const lines = (docs, head, f) => [head].concat(docs.flatMap(d => d.items.map(i => f(d, i))));
    return [
      { name: 'Barang', aoa: [['Nama', 'Jenis biaya', 'Satuan', 'Harga', 'Supplier utama']].concat(t.barang.map(b => [b.nama, nm(Km, b.kategoriId), b.satuan, b.harga, b.supplierId ? nm(S, b.supplierId) : ''])) },
      { name: 'Supplier', aoa: [['Nama', 'Lokasi', 'Kontak']].concat(t.supplier.map(s => [s.nama, s.kota, s.kontak])) },
      { name: 'Tarif', aoa: [['Proyek', 'Layanan', 'Tarif per porsi', 'Minimum porsi', 'Berlaku mulai']].concat(t.tarif.map(x => [nm(Pm, x.projectId), nm(L, x.layananId), x.tarif, x.minPorsi, x.berlaku])) },
      { name: 'Proyek', aoa: [['Proyek', 'Lokasi', 'Klien']].concat(t.projects.map(p => [p.nama, p.lokasi, p.klien])) },
      { name: 'Gudang', aoa: [['Gudang', 'Tipe', 'Proyek']].concat(t.gudang.map(g => [g.nama, g.tipe, g.projectId ? nm(Pm, g.projectId) : ''])) },
      { name: 'Pengguna', aoa: [['Nama', 'Email', 'Peran']].concat(t.users.map(u => [u.nama, u.email, (ROLES[u.peran] || {}).label])) },
      { name: 'Menu', aoa: [['Tanggal', 'Waktu', 'Posisi', 'Masakan', 'Gram', 'Kkal']].concat(t.menu.map(m => [m.tanggal, m.waktu, m.posisi, m.nama, m.gram, m.kkal])) },
      { name: 'Porsi', aoa: [['Tanggal', 'Proyek', 'Layanan', 'Rencana', 'POB', 'Realisasi', 'Tarif', 'Tagihan realisasi']].concat(t.porsi.map(p => { const v = pend(t, p); return [p.tanggal, nm(Pm, p.projectId), nm(L, p.layananId), p.rencana, p.pob, p.realisasi, v.tarif, v.a]; })) },
      { name: 'Anggaran', aoa: [['Bulan', 'Barang', 'Jumlah']].concat(t.anggaran.map(a => [a.bulan, nm(B, a.barangId), a.jumlah])) },
      { name: 'Pengajuan', aoa: lines(t.pengajuan, ['No.', 'Diajukan', 'Untuk kebutuhan', 'Gudang', 'Status', 'Barang', 'Jumlah', 'Keputusan', 'Supplier'], (d, i) => [d.no, d.tanggal, d.kebutuhan, nm(G, d.gudangId), d.status, nm(B, i.barangId), i.qty, i.keputusan || '', i.supplierId ? nm(S, i.supplierId) : '']) },
      { name: 'Pembelian', aoa: lines(t.pembelian, ['No.', 'Tanggal', 'Supplier', 'Gudang tujuan', 'Status barang', 'Pembayaran', 'Barang', 'Jumlah', 'Harga', 'Subtotal'], (d, i) => [d.no, d.tanggal, nm(S, d.supplierId), nm(G, d.gudangId), d.status, d.bayar, nm(B, i.barangId), i.qty, i.harga, i.qty * i.harga]) },
      { name: 'Pengiriman Pusat', aoa: lines(t.transfer, ['No.', 'Tanggal', 'Dari', 'Ke', 'Status', 'Barang', 'Jumlah', 'Harga', 'Nilai'], (d, i) => [d.no, d.tanggal, nm(G, d.dari), nm(G, d.ke), d.status, nm(B, i.barangId), i.qty, i.harga, i.qty * i.harga]) },
      { name: 'Pembayaran', aoa: [['No.', 'Tanggal', 'Supplier', 'Jumlah', 'Metode', 'Ref. rekening koran']].concat(t.pembayaran.map(b => [b.no, b.tanggal, nm(S, b.supplierId), b.jumlah, b.metode, b.ref])) }
    ];
  }
  P.data = { title: 'Ekspor & impor', icon: 'swap', lead: 'Semua data perusahaan bisa dikeluarkan ke Excel kapan saja, dan data master bisa dimasukkan dari Excel supaya setup awal tidak diketik satu per satu.', render(el) {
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
      card('Impor barang dari Excel', 'Unduh template, isi kolom Nama, Jenis biaya, Satuan, dan Harga, lalu unggah. Barang yang namanya sudah ada dilewati, jenis biaya baru dibuat otomatis.', [h('button', { class: 'btn', onclick: () => xlsx('Template-barang', [{ name: 'Barang', aoa: [['Nama', 'Jenis biaya', 'Satuan', 'Harga'], ['Terong ungu', 'Sayur & bumbu', 'kg', 9000], ['Gula pasir', 'Bahan kering', 'kg', 17500]] }]) }, ic('down'), 'Unduh template'), h('button', { class: 'btn pri', onclick: () => file.click() }, ic('up'), 'Unggah berkas'), file])));
    el.append(h('div', { class: 'cols eq', style: { marginTop: '16px' } },
      card('Ekspor berbentuk dokumen kerja', 'Beberapa ekspor mengikuti bentuk dokumen yang sudah dipakai, bukan tabel mentah.', [h('a', { class: 'btn', href: 'menu.html' }, ic('cal'), 'Menu bulanan'), h('a', { class: 'btn', href: 'tagihan.html' }, ic('doc'), 'Tagihan'), h('a', { class: 'btn', href: 'laporan.html' }, ic('chart'), 'Laporan')]),
      card('Data prototipe', 'Di prototipe ini data disimpan di browser komputer ini (localStorage) dan berawal dari data/db.json. Perubahan yang Anda buat saat demo bisa dikembalikan ke kondisi awal.', [h('button', { class: 'btn danger', onclick: () => K.reset() }, 'Kembalikan data contoh')])));
  } };

  // ---------- panduan ----------
  P.panduan = { title: 'Cara kerja & tanya jawab', icon: 'help', lead: 'Penjelasan singkat untuk yang baru pertama kali melihat Takar.', render(el) {
    const flow = steps => h('div', { class: 'flow' }, steps.flatMap((s, i) => [i ? h('div', { class: 'arrow' }, ic('arrow')) : null, h(s[3] ? 'a' : 'div', { class: 'step', href: s[3] }, h('b', null, s[0]), h('small', null, s[1]), h('span', { class: 'pill who' }, s[2]))]));
    el.append(h('h2', null, 'Alur pendapatan'), flow([['Menu bulanan', 'Disusun sebelum bulan berjalan.', 'Staff', 'menu.html'], ['Rencana pendapatan', 'Perkiraan jumlah orang makan sebulan.', 'Admin Office Site', 'porsi.html'], ['Realisasi', 'Porsi yang benar-benar disajikan: Kotakan, Wellness, Kantin per waktu makan.', 'Peakmeal Leader', 'porsi.html'], ['Invoice', 'Realisasi dikali tarif, ditagihkan ke klien.', 'Accounting HO', 'tagihan.html']]));
    el.append(h('h2', null, 'Alur biaya'), flow([['Pengajuan', 'Kebutuhan beberapa tanggal dalam satu order.', 'Admin Gudang Site', 'pengajuan.html'], ['ACC', 'Disetujui atau ditolak dengan alasan.', 'Quality Control', 'pengajuan.html'], ['Surat jalan', 'Terbit otomatis: Order, Kirim, Terima.', 'Otomatis', 'pengajuan.html'], ['Nota', 'Per supplier, wajib berfoto, terkunci.', 'Admin Purchasing, Staff', 'pembelian.html'], ['Terima', 'Isi kolom Terima dan foto checklist.', 'Admin Gudang Site', 'pengajuan.html'], ['Bayar dan audit', 'Dicocokkan dengan rekening koran, lalu diaudit.', 'Accounting HO, Quality Control', 'pembayaran.html']]));
    el.append(h('h2', null, 'Hasil'), flow([['Pendapatan per hari', 'Rencana, POB, realisasi.', 'Laporan', 'laporan.html'], ['Beban per hari', 'Barang yang diterima di site.', 'Laporan', 'laporan.html'], ['Biaya per supplier', 'Siapa supplier terbesar.', 'Laporan', 'laporan.html'], ['Biaya per jenis biaya', 'Beras, lauk utama, sayur, dan seterusnya.', 'Laporan', 'laporan.html'], ['Biaya per item', 'Sampai ke tiap barang.', 'Laporan', 'laporan.html']]));
    const faq = [
      ['Takar itu apa?', 'Aplikasi web untuk usaha katering yang mencatat dua hal: pendapatan dari porsi yang disajikan, dan biaya dari bahan yang dibeli. Dari dua catatan itu pemilik bisa melihat tiap hari berapa yang masuk, berapa yang keluar, dan ke mana uangnya pergi.'],
      ['Masalah apa yang diselesaikan?', 'Pencatatan sekarang manual dan tersebar: menu di satu berkas, jumlah orang di berkas lain, nota pembelian di tempat lain. Akibatnya pemilik baru tahu untung atau rugi di akhir bulan. Takar menyatukannya, sehingga angka harian tersedia tanpa menunggu rekap.'],
      ['Siapa yang memakainya?', 'Perusahaan katering site (misalnya di area tambang), dapur program Makan Bergizi Gratis, dan katering sejenis yang dibayar per porsi. Di dalam tiap perusahaan ada peran: Owner, Quality Control, Admin Purchasing, Staff, Accounting HO, Admin Gudang Site, Admin Gudang HO, Peakmeal Leader, Admin Office Site, Support Leader, PJO, dan Deputi. Nama peran dan haknya bisa diatur sendiri oleh tiap perusahaan.'],
      ['Bagaimana pendapatan dihitung?', 'Jumlah porsi realisasi dikali tarif per porsi. Realisasi diisi Peakmeal Leader per waktu makan (Breakfast, Lunch, Dinner, Supper) dan per jenis (Kotakan, Wellness, Kantin). Angkanya boleh direvisi, dan setiap revisi tercatat siapa dan kapan.'],
      ['Bagaimana biaya dihitung?', 'Dari nota pembelian. Setiap nota harus punya dasar pengajuan yang sudah di-ACC Quality Control, harus berfoto, dan terkunci begitu disimpan. Barang yang dibeli langsung ke site menjadi biaya saat diterima. Barang yang disimpan dulu di gudang HO baru menjadi biaya saat dikirim dan diterima di site.'],
      ['Apa bedanya dengan software akuntansi seperti Accurate?', 'Cara kerjanya mirip: tiap perusahaan punya data sendiri, ada data master, dokumen saling terhubung, dan semuanya bisa diekspor ke Excel. Bedanya, Takar khusus untuk katering (menu, porsi, POB, gudang site) dan tidak membuat jurnal, buku besar, neraca, atau pajak. Takar melengkapi software akuntansi, bukan menggantikannya.'],
      ['Apakah data antar perusahaan tercampur?', 'Tidak. Tiap perusahaan punya ruang data sendiri dan hanya melihat datanya. Coba klik nama perusahaan di kiri atas lalu pindah ke pelanggan lain: menu, tarif, supplier, dan transaksinya berbeda seluruhnya.'],
      ['Seberapa bisa disesuaikan?', 'Layanan, tarif, daftar barang, supplier, gudang, proyek, anggaran, dan pengguna diatur sendiri oleh admin tiap perusahaan. Alur intinya sama untuk semua, supaya aplikasi tetap bisa dirawat dan diperbarui sekaligus.'],
      ['Bagaimana pelanggan baru mulai?', 'Lewat pendaftaran dengan template. Pelanggan memilih "Katering site" atau "Dapur MBG", lalu daftar layanan dan barang sudah terisi dan tinggal disesuaikan. Sisanya bisa diimpor dari Excel.'],
      ['Bisakah dipakai untuk dapur MBG?', 'Bisa, dan contohnya ada di prototipe ini (pelanggan "Dapur MBG Contoh"). Pola dasarnya sama: dibayar per porsi, belanja bahan tiap hari. Yang berbeda hanya isi layanan, tarif, dan tidak adanya gudang HO. Angka tarif MBG di contoh ini hanya ilustrasi.'],
      ['Apakah bisa keluar ke Excel?', 'Semua tabel punya tombol Excel, dan ada satu tombol untuk mengekspor seluruh data perusahaan. Menu dan tagihan keluar dalam bentuk dokumen yang biasa dipakai.'],
      ['Apakah butuh internet?', 'Ya. Versi jadinya adalah aplikasi web yang dibuka lewat browser di komputer atau HP, supaya site dan kantor pusat melihat data yang sama. Tidak ada yang perlu dipasang di komputer pelanggan.'],
      ['Apa yang sudah nyata dan apa yang masih contoh di prototipe ini?', 'Yang nyata: alur kerja, peran, bentuk cetakan surat jalan, kategori dan sebagian harga barang dari rekap belanja November, serta menu Desember 2026 tanggal 1 sampai 8. Yang masih contoh: tarif, jumlah porsi, supplier, nama pengguna, dan seluruh transaksi. Data disimpan di browser, belum di server, dan foto belum benar-benar dikirim ke Google Drive.'],
      ['Apa yang belum ada?', 'Login sungguhan, penyimpanan di server, unggah foto ke Google Drive, kunci dan riwayat yang benar-benar tidak bisa diubah, pengaturan hak akses oleh Owner, anggaran jumlah barang, biaya di luar bahan, dan pemakaian dapur per hari. Semua itu dikerjakan di versi Laravel.'],
      ['Bagaimana rencana pengembangannya?', 'Usulan urutannya: (1) bangun versi server dengan Laravel untuk pelanggan pertama, (2) pendaftaran mandiri dan template, (3) resep dan kebutuhan bahan otomatis, (4) langganan berbayar. Urutan dan jadwalnya belum diputuskan.']
    ];
    el.append(h('h2', null, 'Tanya jawab'), faq.map((f, i) => h('details', { class: 'faq', open: i === 0 }, h('summary', null, f[0]), h('p', null, f[1]))));
  } };

  // ---------- penyedia ----------
  const pvt = { tab: 0 };
  P.penyedia = { title: 'Pelanggan', icon: 'building', lead: 'Tampilan Anda sebagai penyedia layanan. Setiap instansi mendaftar dengan kunci lisensi yang Anda terbitkan, dan punya alamat sendiri di takar/{kode}.', render(el) {
    const m = TODAY.slice(0, 7), L = DB.lisensi = DB.lisensi || [];
    const tag = t => sum(t.porsi.filter(p => p.tanggal.startsWith(m)), p => pend(t, p).a || 0);
    el.append(h('div', { class: 'kpis' }, h('div', { class: 'kpi' }, h('div', { class: 'l' }, 'Instansi aktif'), h('div', { class: 'v' }, DB.tenants.length)), h('div', { class: 'kpi' }, h('div', { class: 'l' }, 'Kunci belum dipakai'), h('div', { class: 'v' }, L.filter(x => x.status === 'Baru').length)),
      h('div', { class: 'kpi' }, h('div', { class: 'l' }, 'Pengguna'), h('div', { class: 'v' }, sum(DB.tenants, t => t.users.length))), h('div', { class: 'kpi' }, h('div', { class: 'l' }, 'Nota tercatat'), h('div', { class: 'v' }, num(sum(DB.tenants, t => t.pembelian.length))))));
    el.append(h('div', { class: 'tabs' }, ['Instansi', 'Kunci lisensi'].map((x, i) => h('div', { class: 'tab' + (pvt.tab === i ? ' on' : ''), onclick: () => { pvt.tab = i; K.render(); } }, x))));
    if (pvt.tab === 0) {
      const lis = t => L.find(x => x.tenantId === t.id) || {};
      Grid({ el, id: 'tenant', rows: () => DB.tenants, exportName: 'Instansi', onOpen: t => { DB.ui.tenantId = t.id; DB.ui.projectId = 'all'; DB.ui.role = 'owner'; save(); location.href = 'dashboard.html'; }, columns: [
        { key: 'nama', label: 'Instansi' }, { key: 'alamat', label: 'Alamat', mono: true, val: t => 'takar/' + (t.kode || '—') }, { key: 'jenis', label: 'Jenis', type: 'pill' }, { key: 'paket', label: 'Paket', val: t => lis(t).paket || '—' },
        { key: 'user', label: 'Pengguna', type: 'num', val: t => t.users.length }, { key: 'pb', label: 'Nota', type: 'num', val: t => t.pembelian.length }, { key: 'tag', label: 'Realisasi ' + bulan(m), type: 'rp', val: tag },
        { key: 'sampai', label: 'Lisensi sampai', type: 'date', val: t => lis(t).sampai }, { key: 'status', label: 'Lisensi', type: 'pill', colors: ST, val: t => lis(t).status === 'Ditangguhkan' ? 'Ditangguhkan' : 'Aktif' }] });
      el.append(h('p', { class: 'note' }, 'Klik satu baris untuk melihat ruang data instansi itu (hanya di prototipe). Di aplikasi asli penyedia tidak ikut mengisi transaksi pelanggan.'));
    } else {
      const buka = l => { const t = DB.tenants.find(x => x.id === l.tenantId);
        drawer({ title: l.kunci, sub: 'Kunci lisensi · takar/' + l.kode, body: [kv([['Instansi', t ? t.nama : 'Belum dipakai'], ['Paket', l.paket], ['Batas proyek', l.maxProyek], ['Batas pengguna', l.maxUser], ['Diterbitkan', tgl(l.terbit)], ['Berlaku sampai', tgl(l.sampai)], ['Status', pill(l.status)]]),
          h('p', { class: 'note' }, 'Lisensi yang ditangguhkan atau habis membuat instansi hanya bisa melihat dan mengekspor data. Tidak ada data yang dihapus.')],
          actions: [l.status !== 'Baru' && { label: l.status === 'Ditangguhkan' ? 'Aktifkan lagi' : 'Tangguhkan', danger: l.status !== 'Ditangguhkan', on() { l.status = l.status === 'Ditangguhkan' ? 'Terpakai' : 'Ditangguhkan'; save(); closeDrawer(); K.render(); toast('Status lisensi diubah'); } },
            { label: 'Perpanjang 1 tahun', pri: true, on() { l.sampai = (+l.sampai.slice(0, 4) + 1) + l.sampai.slice(4); save(); closeDrawer(); K.render(); toast('Berlaku sampai ' + tgl(l.sampai)); } }].filter(Boolean) }); };
      const terbit = () => { const f = form([{ key: 'kode', label: 'Kode instansi (alamat)' }, { key: 'paket', label: 'Paket', type: 'select', opts: [['Dasar', 'Dasar'], ['Lengkap', 'Lengkap']] }, { key: 'maxProyek', label: 'Batas proyek', type: 'number', def: 1 }, { key: 'maxUser', label: 'Batas pengguna', type: 'number', def: 10 }, { key: 'sampai', label: 'Berlaku sampai', type: 'date', def: (+TODAY.slice(0, 4) + 1) + TODAY.slice(4) }], {});
        drawer({ title: 'Terbitkan kunci lisensi', sub: 'Satu kunci untuk satu instansi, sekali pakai', body: [f.el, h('p', { class: 'note' }, 'Kode menjadi alamat instansi: takar/{kode}. Huruf kecil dan angka saja.')], actions: [{ label: 'Batal', on: closeDrawer }, { label: 'Terbitkan', pri: true, on() {
          const v = f.get(), kode = String(v.kode || '').toLowerCase().replace(/[^a-z0-9]/g, '');
          if (!kode) return toast('Kode instansi wajib diisi'); if (['admin', 'login', 'daftar', 'api', 'app', 'assets', 'storage', 'cetak'].includes(kode)) return toast('Kode itu dicadangkan'); if (L.some(x => x.kode === kode)) return toast('Kode sudah dipakai');
          const acak = () => Math.random().toString(36).slice(2, 6).toUpperCase(), l = { kunci: 'TKR-' + acak() + '-' + acak(), kode, paket: v.paket, maxProyek: v.maxProyek || 1, maxUser: v.maxUser || 10, sampai: v.sampai, status: 'Baru', tenantId: null, terbit: TODAY };
          L.push(l); save(); closeDrawer(); K.render(); buka(l); toast('Kunci ' + l.kunci + ' diterbitkan'); } }] }); };
      Grid({ el, id: 'lisensi', rows: () => L, exportName: 'Lisensi', onOpen: buka, onAdd: terbit, addLabel: 'Terbitkan kunci', sort: { key: 'terbit', dir: -1 }, columns: [{ key: 'kunci', label: 'Kunci', mono: true }, { key: 'kode', label: 'Alamat', mono: true, fmt: v => 'takar/' + v }, { key: 'inst', label: 'Instansi', val: l => (DB.tenants.find(x => x.id === l.tenantId) || {}).nama || '—' },
        { key: 'paket', label: 'Paket' }, { key: 'maxProyek', label: 'Proyek', type: 'num' }, { key: 'maxUser', label: 'Pengguna', type: 'num' }, { key: 'terbit', label: 'Diterbitkan', type: 'date' }, { key: 'sampai', label: 'Berlaku sampai', type: 'date' }, { key: 'status', label: 'Status', type: 'pill', colors: ST }] });
    }
  } };

  // ---------- setup pelanggan baru ----------
  const w = { step: 0, kunci: '', nama: '', jenis: 'PT', admin: '', email: '', tpl: 'site', proyek: '', lokasi: '', klien: '', ho: true, layanan: null };
  P.setup = { title: 'Daftarkan pelanggan', icon: 'plus', lead: 'Pendaftaran hanya bisa dilanjutkan dengan kunci lisensi dari penyedia. Template mengisi layanan dan daftar barang, sehingga admin instansi tidak mulai dari halaman kosong.', render(el) {
    const TP = K.SEED.templates, tp = TP[w.tpl], box = h('div', { class: 'wiz' });
    if (!w.layanan) w.layanan = tp.layanan.map(l => ({ waktu: l.waktu || '', jenis: l.jenis || l.nama, tarif: '' }));
    box.append(h('div', { class: 'wsteps' }, [0, 1, 2, 3].map(i => h('span', { class: i <= w.step ? 'on' : '' }))));
    const inp = (k, ph, type) => h('input', { class: 'in', type: type || 'text', placeholder: ph || '', value: w[k], oninput: e => w[k] = e.target.value });
    if (w.step === 0) { const s = h('select', { class: 'in', onchange: e => w.jenis = e.target.value }, ['PT', 'CV', 'Yayasan', 'Dapur MBG', 'Perorangan'].map(x => h('option', { value: x }, x))); s.value = w.jenis;
      box.append(h('h2', { style: { marginTop: 0 } }, '1. Kunci lisensi dan profil'), h('div', { class: 'form' }, h('label', null, 'Kunci lisensi'), inp('kunci', 'TKR-XXXX-XXXX'), h('label', null, 'Nama usaha'), inp('nama', 'mis. CV Dapur Sejahtera'), h('label', null, 'Jenis'), s, h('label', null, 'Nama admin'), inp('admin', 'Orang yang mengatur akun ini'), h('label', null, 'Email admin'), inp('email', 'nama@usaha.id', 'email'))); }
    if (w.step === 1) box.append(h('h2', { style: { marginTop: 0 } }, '2. Pilih template'), h('div', { class: 'tpls' }, Object.entries(TP).map(([k, v]) => h('div', { class: 'tpl' + (w.tpl === k ? ' on' : ''), onclick: () => { w.tpl = k; w.ho = v.gudangHO; w.layanan = null; K.render(); } }, h('b', null, v.nama), h('small', null, v.ket)))),
      h('p', { class: 'note' }, tp.layanan.length ? 'Template ini berisi ' + tp.layanan.length + ' layanan, ' + tp.kategori.length + ' jenis biaya, dan ' + tp.barang.length + ' barang.' : 'Tanpa isian. Cocok kalau pelanggan sudah punya daftar sendiri di Excel.'));
    if (w.step === 2) { const cb = h('input', { type: 'checkbox', onchange: e => w.ho = e.target.checked }); cb.checked = w.ho;
      box.append(h('h2', { style: { marginTop: 0 } }, '3. Proyek dan gudang pertama'), h('div', { class: 'form' }, h('label', null, 'Nama proyek / dapur'), inp('proyek', 'mis. Site Tambang A'), h('label', null, 'Lokasi'), inp('lokasi'), h('label', null, 'Klien yang ditagih'), inp('klien'), h('label', null, 'gudang HO'), h('label', { style: { display: 'flex', gap: '8px', alignItems: 'center', color: 'var(--text)' } }, cb, 'Punya gudang HO yang memasok site')),
        h('p', { class: 'note' }, 'gudang site dibuat otomatis untuk proyek ini. Proyek dan gudang lain bisa ditambah nanti.')); }
    if (w.step === 3) box.append(h('h2', { style: { marginTop: 0 } }, '4. Layanan dan tarif per porsi'),
      h('table', { class: 'plain items' }, h('thead', null, h('tr', null, h('th', null, 'Waktu makan'), h('th', null, 'Jenis'), h('th', null, 'Tarif per porsi (Rp)'), h('th'))),
        h('tbody', null, w.layanan.map((l, i) => h('tr', null,
          h('td', null, h('input', { class: 'in', placeholder: 'mis. Lunch', value: l.waktu, oninput: e => l.waktu = e.target.value })),
          h('td', null, h('input', { class: 'in', placeholder: 'mis. Kotakan', value: l.jenis, oninput: e => l.jenis = e.target.value })),
          h('td', null, h('input', { class: 'in', type: 'number', min: 0, placeholder: 'boleh diisi nanti', value: l.tarif, oninput: e => l.tarif = e.target.value })),
          h('td', null, h('button', { class: 'btn ghost', title: 'Hapus layanan', onclick: () => { w.layanan.splice(i, 1); K.render(); } }, ic('x'))))))),
      h('button', { class: 'btn ghost', style: { marginTop: '8px' }, onclick: () => { w.layanan.push({ waktu: '', jenis: '', tarif: '' }); K.render(); const inp = document.querySelector('.wiz tbody tr:last-child input'); if (inp) inp.focus(); } }, ic('plus'), 'Tambah layanan'),
      h('p', { class: 'note' }, 'Isi template hanya usulan. Ganti nama waktu makan dan jenis sesuai sebutan di usaha ini, hapus yang tidak dijual, atau tambah yang baru. Tarif boleh dikosongkan dulu.'));
    const lis = () => (DB.lisensi || []).find(l => l.kunci === w.kunci.trim().toUpperCase() && l.status === 'Baru');
    const next = () => { if (w.step === 0 && !lis()) return toast('Kunci lisensi tidak dikenali atau sudah dipakai'); if (w.step === 0 && !w.nama.trim()) return toast('Nama usaha wajib diisi'); if (w.step < 3) { w.step++; K.render(); return; }
      const t0 = clone(tp), pn = w.proyek.trim() || 'Proyek 1', src = w.layanan.filter(l => l.jenis.trim()), lay = src.map((l, i) => ({ id: 'l' + (i + 1), nama: [l.waktu.trim(), l.jenis.trim()].filter(Boolean).join(' - '), grup: l.jenis.trim(), waktu: l.waktu.trim() || 'Harian', jenis: l.jenis.trim() }));
      const l = lis(); if (!l) return toast('Kunci lisensi tidak dikenali atau sudah dipakai');
      const t = { id: uid('t'), kode: l.kode, nama: w.nama.trim(), jenis: w.jenis, status: 'Aktif', sejak: TODAY, template: t0.nama, projects: [{ id: 'p1', nama: pn, lokasi: w.lokasi, klien: w.klien }],
        gudang: (w.ho ? [{ id: 'g1', nama: 'Gudang HO', tipe: 'HO', projectId: null }] : []).concat([{ id: 'g2', nama: 'Gudang ' + pn, tipe: 'Site', projectId: 'p1' }]), layanan: lay,
        tarif: lay.map((l, i) => ({ id: 'tr' + (i + 1), projectId: 'p1', layananId: l.id, tarif: +src[i].tarif || 0, minPorsi: 0, berlaku: TODAY })), kategori: t0.kategori, supplier: [], barang: t0.barang,
        users: [{ id: 'u1', nama: w.admin.trim() || 'Admin', email: w.email, peran: 'owner', projectId: null }], menu: [], snack: [], wellness: [], porsi: [], anggaran: [], pengajuan: [], pembelian: [], transfer: [], pembayaran: [], biaya: [], akses: {}, peranLabel: {}, menuLabel: {}, log: [] };
      l.status = 'Terpakai'; l.tenantId = t.id;
      K.addTenant(t); Object.assign(w, { step: 0, kunci: '', nama: '', admin: '', email: '', proyek: '', lokasi: '', klien: '', layanan: null }); location.href = 'dashboard.html'; };
    box.append(h('div', { style: { display: 'flex', gap: '8px', marginTop: '18px' } }, w.step ? h('button', { class: 'btn', onclick: () => { w.step--; K.render(); } }, 'Kembali') : null, h('button', { class: 'btn pri', onclick: next }, w.step < 3 ? 'Lanjut' : 'Buat ruang data instansi')));
    el.append(box);
  } };

  // ---------- biaya lain (di luar bahan) ----------
  P.biaya = { title: 'Biaya lain', icon: 'doc', lead: 'Biaya di luar bahan katering: operasional, lain-lain, dan luar budget. Diajukan Support Leader, dibayar Accounting HO, dicatat sebagai jurnal umum sederhana. Tidak masuk hitungan biaya bahan.',
    open(k) { const x = (T().biaya || []).find(p => p.no === k); if (x) bukaBL(x); },
    render(el) {
      const t = T(); t.biaya = t.biaya || [];
      const kt = K.kartuTugas('biaya'); if (kt) el.append(kt);
      const bln = t.biaya.filter(b => b.tanggal.startsWith(DB.ui.month)), per = j => sum(bln.filter(b => b.jenis === j), b => b.jumlah);
      el.append(h('div', { class: 'kpis' }, ['Operasional', 'Lain-lain', 'Luar budget'].map(j => h('div', { class: 'kpi' }, h('div', { class: 'l' }, j + ' · ' + bulan(DB.ui.month)), h('div', { class: 'v' }, rp(per(j))))), h('div', { class: 'kpi' }, h('div', { class: 'l' }, 'Total'), h('div', { class: 'v' }, rp(sum(bln, b => b.jumlah))))));
      Grid({ el, id: 'biaya', rows: () => t.biaya.filter(b => b.tanggal.startsWith(DB.ui.month) || b.status !== 'Dibayar'), sort: { key: 'tanggal', dir: -1 }, filters: ['jenis'], groupable: ['jenis'], exportName: 'Biaya-lain-' + DB.ui.month, onOpen: bukaBL, onAdd: role('owner', 'support') ? baruBL : null, addLabel: 'Ajukan biaya',
        tabs: [{ label: 'Menunggu dibayar', warna: 'yellow', utama: true, untuk: ['accounting'], f: b => b.status === 'Diajukan' }, { label: 'Dibayar', warna: 'green', f: b => b.status === 'Dibayar' }, { label: 'Semua', f: () => true }],
        columns: [{ key: 'no', label: 'No.', mono: true }, { key: 'tanggal', label: 'Tanggal', type: 'date' }, { key: 'jenis', label: 'Jenis', type: 'pill', colors: ST }, { key: 'ket', label: 'Keterangan' }, { key: 'pemohon', label: 'Diajukan oleh' }, { key: 'jumlah', label: 'Jumlah', type: 'rp', sum: true }, { key: 'status', label: 'Status', type: 'pill', colors: ST }] });
    } };
  function baruBL() {
    const t = T(), f = form([{ key: 'tanggal', label: 'Tanggal', type: 'date', def: TODAY }, { key: 'jenis', label: 'Jenis', type: 'select', opts: [['Operasional', 'Operasional'], ['Lain-lain', 'Lain-lain'], ['Luar budget', 'Luar budget']] }, { key: 'ket', label: 'Keterangan' }, { key: 'jumlah', label: 'Jumlah (Rp)', type: 'number' }], {}), foto = fotoIn('Foto bukti');
    drawer({ title: 'Ajukan biaya', sub: 'Di luar bahan katering', body: [f.el, foto.el], actions: [{ label: 'Batal', on: closeDrawer }, { label: 'Ajukan', pri: true, on() {
      const v = f.get(); if (!v.ket || !v.jumlah) return toast('Keterangan dan jumlah wajib diisi'); if (!foto.ada()) return toast('Foto bukti wajib diunggah');
      const b = { id: uid('bl'), no: nextNo(t.biaya, 'BL', v.tanggal), tanggal: v.tanggal, jenis: v.jenis, ket: v.ket, jumlah: v.jumlah, status: 'Diajukan', pemohon: K.siapa().split(' · ')[0], log: [] }; K.catat(b, 'Diajukan', 'Foto: ' + foto.nama()); t.biaya.push(b); save(); K.start(); bukaBL(b); toast('Biaya diajukan ke Accounting HO');
    } }] });
  }
  function bukaBL(b) {
    const body = [kv([['Tanggal', tgl(b.tanggal)], ['Jenis', pill(b.jenis)], ['Keterangan', b.ket], ['Jumlah', rp(b.jumlah)], ['Diajukan oleh', b.pemohon], ['Status', pill(b.status)]]), h('div', { class: 'fotos' }, h('div', { class: 'foto' }, ic('doc'), h('span', null, 'Foto bukti'), h('small', null, 'Tersimpan di Google Drive (contoh)')))], actions = [];
    if (b.status === 'Diajukan') { if (role('owner', 'accounting')) { const foto = fotoIn('Bukti bayar'); body.push(foto.el); actions.push({ label: 'Catat pembayaran', pri: true, on() { if (!foto.ada()) return toast('Bukti bayar wajib diunggah'); b.status = 'Dibayar'; K.catat(b, 'Dibayar', 'Bukti: ' + foto.nama()); save(); K.start(); bukaBL(b); } }); } else body.push(h('p', { class: 'note warn' }, 'Pembayaran dicatat oleh Accounting HO.')); }
    body.push(riwayat(b)); drawer({ title: b.no, sub: 'Biaya lain · ' + rp(b.jumlah), body, actions });
  }

  // ---------- hak akses dan nama menu ----------
  P.akses = { title: 'Hak akses & menu', icon: 'target', lead: 'Owner mengatur sendiri nama peran, halaman yang boleh dibuka tiap peran, dan nama menu. Setiap perubahan tercatat.', render(el) {
    const t = T(); t.akses = t.akses || {}; t.peranLabel = t.peranLabel || {}; t.menuLabel = t.menuLabel || {}; t.log = t.log || [];
    if (!role('owner')) { el.append(h('div', { class: 'empty' }, h('b', null, 'Hanya Owner'), 'Pengaturan hak akses hanya bisa dibuka oleh Owner.')); return; }
    const hal = [['dashboard', 'Ringkasan'], ['menu', 'Menu bulanan'], ['porsi', 'Realisasi porsi'], ['tagihan', 'Invoice'], ['anggaran', 'Anggaran'], ['pengajuan', 'Pengajuan gudang'], ['pembelian', 'Nota pembelian'], ['gudang', 'Gudang & stok'], ['pembayaran', 'Pembayaran'], ['biaya', 'Biaya lain'], ['laporan', 'Laporan'], ['barang', 'Barang'], ['supplier', 'Supplier'], ['tarif', 'Layanan & tarif'], ['proyek', 'Proyek & gudang'], ['pengguna', 'Pengguna'], ['data', 'Ekspor & impor']];
    const boleh = (r, p) => { const a = t.akses[r]; if (a && p in a) return a[p]; const d = ROLES[r].pages; return d === '*' || d.includes(p); };
    const nmH = p => t.menuLabel[p[0]] || p[1];
    el.append(h('h2', { style: { marginTop: 0 } }, 'Peran dan halaman'), h('div', { class: 'mtx' }, h('table', null, h('thead', null, h('tr', null, h('th', null, 'Peran'), hal.map(p => h('th', null, nmH(p))))),
      h('tbody', null, Object.keys(ROLES).map(r => h('tr', null, h('td', null, h('input', { class: 'in', type: 'text', value: K.label(r), disabled: r === 'owner', onchange(e) { const v = e.target.value.trim(); if (!v) return; const lama = K.label(r); t.peranLabel[r] = v; K.catat(t, 'Nama peran diubah', lama + ' menjadi ' + v); save(); K.start(); } })),
        hal.map(p => h('td', null, h('input', { type: 'checkbox', checked: boleh(r, p[0]), disabled: r === 'owner', onchange(e) { (t.akses[r] = t.akses[r] || {})[p[0]] = e.target.checked; K.catat(t, e.target.checked ? 'Akses diberikan' : 'Akses dicabut', K.label(r) + ' · ' + nmH(p)); save(); K.start(); } })))))))),
      h('p', { class: 'note' }, 'Di prototipe, hak diatur per halaman. Di aplikasi asli tiap modul punya hak terpisah: lihat, buat, ubah, ACC, batal, cetak, ekspor, buka kunci. Peran Owner tidak bisa dikurangi haknya.'));
    el.append(h('h2', null, 'Nama menu'), h('div', { class: 'form', style: { maxWidth: '560px' } }, hal.flatMap(p => [h('label', null, p[1]), h('input', { class: 'in', placeholder: p[1], value: t.menuLabel[p[0]] || '', onchange(e) { const v = e.target.value.trim(); if (v) t.menuLabel[p[0]] = v; else delete t.menuLabel[p[0]]; K.catat(t, 'Nama menu diubah', p[1] + ' menjadi ' + (v || p[1])); save(); K.start(); } })])),
      h('p', { class: 'note' }, 'Kosongkan untuk kembali ke nama bawaan. Nama baru langsung tampil di menu samping dan judul halaman.'));
    el.append(h('div', null, riwayat(t) || h('p', { class: 'note' }, 'Belum ada perubahan hak akses atau nama menu.')));
  } };

  // ---------- cetak pengajuan dan surat jalan ----------
  P.cetak = { bare: true, title: 'Cetak', render(app) {
    const q = new URLSearchParams(location.search), sj = q.get('sj'), no = sj || q.get('pj');
    let t = T(), pj = t.pengajuan.find(p => p.no === no);
    if (!pj) { DB.tenants.forEach(x => { const f = x.pengajuan.find(p => p.no === no); if (f && !pj) { t = x; pj = f; } }); }
    if (!pj) { app.append(h('div', { class: 'center' }, h('div', { class: 'empty' }, h('b', null, 'Dokumen tidak ditemukan'), no || ''))); return; }
    const B = idx(t.barang), G = idx(t.gudang), dikirim = ['Diproses', 'Selesai'].includes(pj.status), tglP = d => String(+d.slice(8)).padStart(2, '0') + ' ' + pendek(d).split(' ')[1] + ' ' + d.slice(0, 4);
    const kop = h('div', { class: 'kop' }, h('div', { class: 'logo' }, t.nama.replace(/^(PT|CV)\.?\s+/i, '').split(' ').map(x => x[0]).join('').slice(0, 3)), h('div', null, h('b', null, t.nama), h('small', null, (t.projects.find(p => p.id === pj.projectId) || {}).lokasi || nm(G, pj.gudangId))));
    const ttd = names => h('div', { class: 'ttd' }, names.map(n => h('div', null, n, h('i'), h('small', null, 'Nama dan tanggal'))));
    const page = h('div', { class: 'kertas' });
    document.title = (sj ? sjNo(pj) : pj.no) + ' · ' + t.nama;
    if (sj) {
      page.append(kop, h('h1', null, 'SURAT JALAN BARANG'), h('div', { class: 'meta' }, h('span', null, 'No. ', h('b', null, sjNo(pj))), h('span', null, 'Tanggal Pengorderan : ', h('b', null, tglP(pj.tanggal))), h('span', null, 'Tgl Kirim : ', h('b', null, tglP(pj.kirim))), h('span', null, 'Tujuan : ', h('b', null, nm(G, pj.gudangId)))),
        h('table', { class: 'ctk' }, h('thead', null, h('tr', null, ['No', 'Nama Barang', 'Sat', 'Order', 'Kirim', 'Terima', 'Keterangan'].map(x => h('th', null, x)))),
          h('tbody', null, pj.items.map((i, n) => { const b = B[i.barangId] || {}; return h('tr', null, h('td', { class: 'c' }, n + 1), h('td', null, b.nama || '—'), h('td', { class: 'c' }, b.satuan || ''), h('td', { class: 'r' }, num(i.qty)), h('td', { class: 'r' }, dikirim ? num(i.qty) : ''), h('td', { class: 'r' }, i.terima != null ? num(i.terima) : ''), h('td', null, ketBaris(i))); }))),
        ttd(['Pengirim', 'Penerima (Admin Gudang Site)', 'Mengetahui (Quality Control)']));
    } else {
      const hariList = [...new Set(pj.items.map(i => i.untuk))].sort(), waktu = ['Breakfast', 'Lunch', 'Dinner', 'Supper'];
      const menu = d => { const ms = t.menu.filter(m => m.tanggal === d); return ms.length ? h('table', { class: 'ctk kecil' }, h('thead', null, h('tr', null, h('th', null, hari(d) + ', ' + tglP(d)), waktu.map(w => h('th', null, w)))), h('tbody', null, ['Main course', 'Second', 'Vegetables'].map(pos => h('tr', null, h('td', null, pos), waktu.map(w => h('td', null, ms.filter(m => m.waktu === w && m.posisi === pos).map(m => m.nama).join(', '))))))) : h('p', { class: 'kosong' }, hari(d) + ', ' + tglP(d) + ': menu belum diinput.'); };
      page.append(kop, h('h1', null, 'PERMINTAAN PEMBELIAN', h('small', null, 'Butcher Requisition')), h('div', { class: 'meta' }, h('span', null, 'No. ', h('b', null, pj.no)), h('span', null, 'Tanggal order : ', h('b', null, tglP(pj.tanggal))), h('span', null, 'Tgl kirim : ', h('b', null, tglP(pj.kirim))), h('span', null, 'Untuk kebutuhan : ', h('b', null, rentang(pj))), h('span', null, 'Gudang : ', h('b', null, nm(G, pj.gudangId))), h('span', null, 'Status : ', h('b', null, pj.status))),
        pj.jenis === 'Site' ? h('div', null, h('h2', null, 'Menu harian'), hariList.map(menu)) : '', h('h2', null, 'Barang yang diminta'),
        h('table', { class: 'ctk' }, h('thead', null, h('tr', null, ['No', 'Nama Barang', 'Sat', 'Jumlah', 'Untuk tanggal', 'Keterangan'].map(x => h('th', null, x)))),
          h('tbody', null, pj.items.map((i, n) => { const b = B[i.barangId] || {}; return h('tr', null, h('td', { class: 'c' }, n + 1), h('td', null, b.nama || '—'), h('td', { class: 'c' }, b.satuan || ''), h('td', { class: 'r' }, num(i.qty)), h('td', { class: 'c' }, tglP(i.untuk)), h('td', null, [i.waktu, i.ket].filter(Boolean).join(' – '))); }))),
        ttd(['Diajukan (' + pj.pemohon + ')', 'Disetujui (Quality Control)', 'Purchasing']));
    }
    app.append(h('div', { class: 'cetakbar noprint' }, h('a', { class: 'btn', href: 'pengajuan.html#' + pj.no }, 'Kembali ke pengajuan'), h('button', { class: 'btn pri', onclick: () => window.print() }, ic('print'), 'Cetak')), page);
  } };

  K.start();
})();
