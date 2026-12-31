/* Download data tiap menu (PDF / Excel) + Upload & Gabung (khusus akun Dev, di Data LAMA dan Data BARU)
   - Di Data BARU, file dari Data LAMA masuk ke menu masing-masing; data Hitungan & Retur otomatis ke Firebase HR (wajib sandi).
   - Yang tampil di file HANYA data: dikelompokkan per bulan, dengan kolom seperti tabel di menunya.
   - Data mentah ikut disimpan tersembunyi (Excel: sheet "_DATA"; PDF: ditempel di akhir file) supaya upload kembali persis. Yang dibaca saat upload adalah data mentah itu.
   - Upload tidak pernah menghapus: data baru ditambahkan, data dobel digabung. Sebelum menulis, data yang akan tertimpa di-backup otomatis.
   - Akun & kata sandi (koleksi "admins") tidak ikut diexport / diimport. */
(function () {
  'use strict';
  const MARK = '\n%PPDATA%';
  const SJ = ['requests', 'sjs', 'sjup'];
  const MENUS = {
    pg: ['requests'], in: ['records', 'requests'], pu: ['records'], pr: ['products'], gd: ['pstock', 'rgoods'],
    rt: ['returns'], bd: ['returns'], br: ['rgoods'], cf: ['codfail', 'settings:cfdata'],
    scn: ['scans'], sc: ['scans'], dj: ['sales'], hg: ['hitrec', 'settings:hitung'],
    dl: ['downloads'], rw: ['hlog'], hs: ['downloads', 'hlog'], gs: SJ, pk: SJ, us: SJ, sq: ['secemp', 'seclog']
  };
  const ALLOWED = new Set([].concat(...Object.values(MENUS)).map(c => c.split(':')[0]).concat('photos'));
  const DATED = ['requests', 'records', 'hlog', 'sales', 'sjs', 'sjup', 'returns', 'scans', 'downloads', 'codfail', 'seclog']; // hanya koleksi ini yang disaring tanggal; lainnya selalu diambil semua
  const SETTINGS_OK = ['cfdata', 'hitung'];

  const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
  const stable = v => Array.isArray(v) ? '[' + v.map(stable) + ']' : isObj(v) ? '{' + Object.keys(v).sort().map(k => k + ':' + stable(v[k])) + '}' : JSON.stringify(v);
  const union = (a, b, key) => { const m = new Map(); (a || []).concat(b || []).forEach(x => m.set(key(x), x)); return [...m.values()] }; // isi file (b) menang
  const deep = (a, b) => { if (!isObj(a) || !isObj(b)) return b; const o = Object.assign({}, a); Object.keys(b).forEach(k => o[k] = deep(a[k], b[k])); return o };
  const low = s => String(s || '').trim().toLowerCase();

  function mergeDoc(coll, id, old, neu) {
    if (!old) return neu;
    const m = deep(old, neu);
    if (coll === 'products') m.variants = union(old.variants, neu.variants, v => low(v.n));
    if (coll === 'sjs') { if (old.ids || neu.ids) m.ids = union(old.ids, neu.ids, String); if (old.items || neu.items) m.items = union(old.items, neu.items, x => x.id) }
    if (coll === 'settings' && id === 'cfdata') {
      m.mf = union(old.mf, neu.mf, x => x.r);
      m.bs = union(old.bs, neu.bs, s => { const p = String(s).split('\t'); return p[3] || p[2] || p[1] || s });
      m.fz = union(old.fz, neu.fz, x => (x && x.r) || stable(x));
    }
    return m;
  }

  // nomor surat jalan yang sama tetapi milik surat jalan berbeda (bisa terjadi bila kedua data sama-sama membuat nomor pada hari yang sama)
  function clashes(oldSjs, newSjs) {
    const list = docs => Object.entries(docs).flatMap(([id, d]) => Object.entries(d.subs || {}).filter(([, s]) => s.f2 && s.no && !s.deleted && d.day)
      .map(([u, s]) => ({ key: d.day + ' ' + String(d.adm || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3) + ' ' + String(s.no).padStart(3, '0'), who: id + '|' + u })));
    const have = new Map(list(oldSjs).map(x => [x.key, x.who]));
    return list(newSjs).filter(x => have.has(x.key) && have.get(x.key) !== x.who).map(x => x.key);
  }

  // Data Scanner disimpan per tumpukan (beberapa resi dalam satu dokumen) dengan ID per hari, jadi digabung per baris, bukan per dokumen.
  // Dobel = No. Resi DAN waktu scan sama (aturan yang sama dengan Upload Data Scanner); resi sama dengan jam berbeda tetap dua baris.
  function mergeScans(old, inc) {
    const out = JSON.parse(JSON.stringify(old)), where = new Map(), changed = new Set(), st = { add: 0, upd: 0, same: 0 };
    const key = (r, t) => String(r) + '|' + t;
    Object.entries(out).forEach(([id, d]) => (d.r || []).forEach((r, i) => where.set(key(r, (d.t || [])[i]), [id, i])));
    Object.values(inc).forEach(d => (d.r || []).forEach((r, i) => {
      const t = (d.t || [])[i], p = (d.p || [])[i] || '', e = (d.e || [])[i] || '', hit = where.get(key(r, t));
      if (hit) {
        const x = out[hit[0]], j = hit[1];
        x.p = x.p || []; x.e = x.e || [];
        const np = p || x.p[j] || '', ne = e || x.e[j] || ''; // kolom kosong di file tidak menghapus isi yang sudah ada
        if (np === (x.p[j] || '') && ne === (x.e[j] || '')) { st.same++; return }
        x.p[j] = np; x.e[j] = ne; changed.add(hit[0]); st.upd++; return;
      }
      const day = d.day; let n = 0, id = 'sc_' + day + '_0';
      while (out[id] && (out[id].r || []).length >= 4000) id = 'sc_' + day + '_' + (++n);
      const x = out[id] || (out[id] = { id, day, ts: t, n: 0, r: [], t: [], p: [], e: [], adm: d.adm || '' });
      ['t', 'p', 'e'].forEach(k => { x[k] = x[k] || [] });
      x.r.push(r); x.t.push(t); x.p.push(p); x.e.push(e); x.n = x.r.length; where.set(key(r, t), [id, x.r.length - 1]); changed.add(id); st.add++;
    }));
    changed.forEach(id => { out[id].ts = Math.min(...out[id].t) });
    return { out, changed: [...changed], st };
  }

  // Membaca memakai koneksi terpisah tanpa cache & tanpa pendengar realtime, agar tidak bentrok dengan koneksi utama
  // (penyebab error "FIRESTORE INTERNAL ASSERTION FAILED: Unexpected state" saat Download). Menulis tetap lewat koneksi utama.
  function baca(c, id) {
    if (typeof firebase === 'undefined' || !firebase.apps) return db.collection(c);
    const hr = HR_ON && (['returns', 'codfail', 'hitrec'].includes(c) || (c === 'settings' && ['cfdata', 'hitung'].includes(id)));
    const name = hr ? 'exim-hr' : 'exim';
    let app = firebase.apps.find(a => a.name === name);
    if (!app) { app = firebase.initializeApp(hr ? FIREBASE_HR : FIREBASE_CONFIG, name); app.firestore().settings({ experimentalAutoDetectLongPolling: true, merge: true }) }
    return app.firestore().collection(c);
  }
  const rows = async q => Object.fromEntries((await q.get()).docs.map(d => [d.id, d.data()]));
  const each = async (list, fn) => { for (let i = 0; i < list.length; i += 25) await Promise.all(list.slice(i, i + 25).map(fn)) };

  async function collect(menu, from, to) {
    const data = {};
    for (const spec of MENUS[menu]) {
      const [c, only] = spec.split(':'), col = baca(c, only);
      if (only) { const d = await col.doc(only).get(); if (d.exists) (data[c] = data[c] || {})[only] = d.data(); continue }
      let q = col;
      const boss = typeof hasRole !== 'function' || (!!me && hasRole('Owner')); // Dev ikut dianggap Owner
      const min = !boss && typeof winCut === 'function' ? Math.max(from, winCut(c)) : from;
      if (DATED.includes(c)) { if (min) q = q.where('ts', '>=', min); if (to) q = q.where('ts', '<=', to) }
      data[c] = await rows(q);
      if (c === 'sjs' && (min || to)) for (const x of ['sent', 'seen']) { const d = await col.doc(x).get(); if (d.exists) data[c][x] = d.data() }
    }
    const pids = new Set();
    ['records', 'hlog'].forEach(c => Object.values(data[c] || {}).forEach(r => (r.pids || (r.pid ? [r.pid] : [])).forEach(p => pids.add(p))));
    if (pids.size) { data.photos = {}; await each([...pids], async p => { const d = await baca('photos').doc(p).get(); if (d.exists) data.photos[p] = d.data() }) }
    return { app: 'purchase-eko', v: 1, from: PROJ, menu, at: Date.now(), data };
  }

  async function plan(P) {
    if (!P || P.app !== 'purchase-eko' || !isObj(P.data)) throw new Error('File ini bukan hasil tombol Download Data.');
    const writes = [], backup = {}, stat = {}; let warn = [];
    for (const c of Object.keys(P.data)) {
      if (!ALLOWED.has(c) && c !== 'settings') continue;
      if (c === 'scans') {
        const old = await rows(baca(c)), M = mergeScans(old, P.data[c]); stat[c] = M.st;
        M.changed.forEach(id => { writes.push([c, id, M.out[id]]); if (old[id]) (backup[c] = backup[c] || {})[id] = old[id] });
        continue;
      }
      const inc = P.data[c], col = baca(c), st = stat[c] = { add: 0, upd: 0, same: 0 };
      const ids = Object.keys(inc).filter(id => c !== 'settings' || SETTINGS_OK.includes(id));
      let old = {}, byName = null;
      if (c === 'products' || c === 'sjs') old = await rows(col);
      else await each(ids, async id => { const d = await (c === 'settings' ? baca(c, id) : col).doc(id).get(); if (d.exists) old[id] = d.data() });
      if (c === 'products') byName = new Map(Object.entries(old).map(([id, p]) => [low(p.name), id]));
      if (c === 'sjs') warn = clashes(old, inc);
      for (const id of ids) {
        let to = id, neu = inc[id];
        // produk yang sama tetapi ID berbeda di data lama: digabung ke produk lama agar tidak dobel
        if (byName && !old[id] && byName.has(low(neu.name))) { to = byName.get(low(neu.name)); neu = Object.assign({}, neu, { id: old[to].id || to, name: old[to].name }) }
        const m = mergeDoc(c, to, old[to], neu);
        if (old[to] && stable(old[to]) === stable(m)) { st.same++; continue }
        if (c === 'settings' && JSON.stringify(m).length > 900000) throw new Error('Gabungan data ' + to + ' melebihi batas 1 MB Firestore. Hapus data COD lama dulu.');
        if (old[to]) { st.upd++; (backup[c] = backup[c] || {})[to] = old[to] } else st.add++;
        old[to] = m; writes.push([c, to, m]);
      }
    }
    return { writes, backup, stat, warn };
  }

  async function apply(writes) {
    const order = c => c === 'photos' ? 0 : 1; writes = writes.slice().sort((a, b) => order(a[0]) - order(b[0]));
    let done = 0;
    for (let i = 0; i < writes.length;) {
      const size = writes[i][0] === 'photos' ? 10 : 200, part = writes.slice(i, i + size), b = db.batch();
      part.forEach(([c, id, v]) => b.set(db.collection(c).doc(id), v, { merge: true }));
      try { await withTimeout(b.commit(), 60000) } catch (e) { throw new Error('Berhenti setelah ' + done + ' dari ' + writes.length + ' data (' + (e.code || e.message) + '). Upload file yang sama lagi untuk melanjutkan.') }
      done += part.length; i += part.length;
    }
  }
  /* ---------- isi file: data saja, per bulan, kolom seperti di menunya ---------- */
  const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const wib = ts => new Date(ts + 25200000).toISOString();
  const dt = ts => ts ? wib(ts).slice(0, 10).split('-').reverse().join('-') + ' ' + wib(ts).slice(11, 19) : '';
  const v = x => x == null || x === '' ? '-' : x;
  const g = (name, fn) => { try { return fn() } catch (e) { return '' } }; // fungsi milik menu lain: bila tidak tersedia, kolom dikosongkan
  const got = r => { const n = g('got', () => gotOf(r)); return n === '' ? r.ada || 0 : n }; // jumlah diterima pada input itu (bukan kumulatif)
  const bul = a => (a || []).map(x => '• ' + x).join('\n') || '-';
  // tiap bagian: [judul, [judul kolom...], baris -> nilai kolom]
  const VIEW = {
    requests: ['Pengajuan', ['Tanggal', 'SKU', 'Produk', 'Varian', 'Diminta', 'Ada', 'Asal', 'Tahap', 'Admin'], r => [dt(r.ts), v(g('sku', () => skuOf(r))), v(r.prod), v(r.vn), r.min || 0, r.ada || 0, v(r.src), v(r.tahap), v(r.adm)]],
    records: ['Barang Masuk', ['Tanggal', 'No. Surat Jalan', 'SKU', 'Nama Produk', 'Varian', 'Ada', 'Diminta', 'Asal', 'Tahap', 'Admin'], r => [dt(r.ts), v(r.sj), v(g('sku', () => skuOf(r))), v(r.prod), v(r.vn), got(r), r.min || 0, v(r.src), v(r.tahap), v(r.adm)]],
    products: ['Database Produk', ['Nama Produk', 'SKU', 'Varian'], r => [v(r.name), v(r.sku), (r.variants || []).map(x => x.n + (x.sku ? ' (' + x.sku + ')' : '')).join(', ') || '-']],
    pstock: ['Upload Stok', ['Tanggal', 'Nama Produk', 'Varian', 'Qty', 'Keterangan', 'Admin'], r => [dt(r.ts), v(r.prod), v(r.vn), r.qty || 0, v(r.ket), v(r.adm)]],
    rgoods: ['Barang Retur / Gudang', ['Tanggal', 'Nama', 'Varian', 'Qty', 'Jenis', 'Kondisi', 'Keterangan', 'Admin'], r => [dt(r.ts), v(r.name), v(r.vn), r.qty || 0, r.kind === 'out' ? 'Keluar' : 'Masuk', v(r.cond), v(r.ket || r.note), v(r.adm)]],
    returns: ['Retur', ['Tanggal', 'Resi Pengembalian', 'ID Pesanan', 'No Tiket', 'Deskripsi', 'Due Date', 'Status', 'Nama Toko', 'Marketplace', 'Keterangan', 'Kompensasi (Rp)', 'Admin'], r => [dt(r.ts), v(r.resi), v(r.oid), v(r.tiket), v(r.desk), r.dueT === 'Tanggal' && r.due ? r.due.split('-').reverse().join('-') : 'Cek Berkala', v(r.status), v(r.toko), v(r.mp), v(r.ket), Number(r.komp) || 0, v(r.adm)]],
    codfail: ['COD Gagal', ['Tgl Transaksi', 'Nomor Resi Pengembalian', 'Nama Toko', 'Ekspedisi', 'Check Status', 'Check Deskripsi', 'Karung', 'Admin'], r => [dt(r.ts), v(r.resi), v(g('toko', () => cfTokoR(r)) || r.tk), v(r.eks), r.st || 'Baik', v(r.ds), v(r.krg), v(r.adm)]],
    scans: ['Data Scanner', ['No. Resi', 'Waktu Scan', 'PIC', 'Ekspedisi'], r => [r.resi, dt(r.ts), v(r.pic), v(r.e)]],
    sales: ['Data Penjualan', ['Tanggal', 'No. Resi', 'Marketplace', 'Toko', 'Jasa Kirim', 'Nama Produk', 'Nama Variasi', 'Jumlah'], r => [dt(r.ts), v(r.resi), v(r.mp), v(r.toko), v(r.kirim), bul(r.prod), bul(r.vari), bul(r.qty)]],
    hitrec: ['Hitungan', ['Tanggal', 'Marketplace', 'Toko', 'Nama Barang', 'Variasi', 'Kg', 'Pengiriman', 'Uang Diinginkan', 'Harga Jual', 'Oleh'], r => [dt(r.ts), r.pf === 'shopee' ? 'Shopee' : 'Tiktok', v(r.toko), v(r.prod), v(r.vn), v(r.kg), r.kirim || 0, r.ue || r.uang || 0, r.harga || 0, v(r.by)]],
    downloads: ['Download', ['Waktu Download', 'Nama File', 'Format', 'Menu', 'Admin', 'Asal'], r => [dt(r.ts), v(r.fname), v(r.fmt), v(r.form), v(r.adm), v(r.src)]],
    hlog: ['Riwayat', ['Waktu', 'Menu', 'Aksi', 'Admin', 'Keterangan', 'Perubahan'], r => [dt(r.ts), v(r.menu), v(r.act), v(r.adm), v(r.label), v(typeof r.diff === 'object' ? JSON.stringify(r.diff) : r.diff)]],
    sjs: ['Surat Jalan', ['Tanggal', 'Admin', 'Asal', 'Tahap', 'No. Urut', 'Jumlah Barang'], r => [dt(r.ts), v(r.adm), v(r.src), v(r.tahap), v(r.no), (r.ids || r.items || []).length]],
    seclog: ['Izin Keluar', ['Nama', 'Keluar', 'Kembali', 'Rencana (menit)', 'Lama (menit)', 'Telat (menit)', 'Alasan', 'Izin oleh'], r => [v(r.name), dt(r.at), dt(r.ts), Math.round((r.plan || 0) / 60), Math.round((r.used || 0) / 60), Math.round((r.lateS || 0) / 60), v(r.reason), v(r.by)]],
    secemp: ['Karyawan', ['Nama'], r => [v(r.name)]]
  };
  // koleksi yang ditampilkan per menu (koleksi lain tetap ikut tersimpan di dalam file, hanya tidak ditampilkan)
  const SHOW = { pg: ['requests'], in: ['records'], pu: ['records'], pr: ['products'], gd: ['pstock', 'rgoods'], rt: ['returns'], bd: ['returns'], br: ['rgoods'], cf: ['codfail'], scn: ['scans'], sc: ['scans'], dj: ['sales'], hg: ['hitrec'], dl: ['downloads'], rw: ['hlog'], hs: ['downloads', 'hlog'], gs: ['sjs', 'requests'], pk: ['sjs', 'requests'], us: ['sjs', 'requests'], sq: ['seclog', 'secemp'] };
  const UNDATED = ['products', 'secemp']; // daftar induk: tidak dikelompokkan per bulan
  function listOf(c, docs) {
    if (c === 'scans') return [].concat(...Object.values(docs).map(d => (d.r || []).map((r, i) => {
      const resi = String(r), ts = (d.t || [])[i];
      return { resi, ts, pic: (d.p || [])[i] || '', e: g('kirim', () => djKirimOf(resi)) || (d.e || [])[i] || '' };
    })));
    return Object.entries(docs).filter(([id]) => c !== 'sjs' || !['sent', 'seen'].includes(id)).map(([, d]) => d).filter(d => c !== 'sjs' || !d.deleted);
  }
  function view(P) {
    const show = P.backup ? Object.keys(P.data).filter(c => VIEW[c]) : SHOW[P.menu] || [];
    const secs = show.map(c => ({ c, list: listOf(c, P.data[c] || {}) })).filter(x => x.list.length);
    const all = [].concat(...secs.filter(x => !UNDATED.includes(x.c)).map(x => x.list.map(r => r.ts).filter(Boolean)));
    let min = Infinity, max = -Infinity; all.forEach(t => { if (t < min) min = t; if (t > max) max = t });
    const years = all.length && wib(min).slice(0, 4) !== wib(max).slice(0, 4);
    const out = secs.map(({ c, list }) => {
      const [title, cols, row] = VIEW[c], dated = !UNDATED.includes(c), by = new Map();
      list.sort((a, b) => dated ? (a.ts || 0) - (b.ts || 0) : String(a.name).localeCompare(String(b.name)));
      list.forEach(r => { const k = dated && r.ts ? wib(r.ts).slice(0, 7) : ''; (by.get(k) || by.set(k, []).get(k)).push(r) });
      const groups = [...by.keys()].sort().reverse().map(k => ({ // bulan terbaru di atas; isinya urut waktu, nomor mulai dari 1 tiap bulan
        label: [secs.length > 1 ? title : '', k ? BULAN[+k.slice(5) - 1] + (years ? ' ' + k.slice(0, 4) : '') : ''].filter(Boolean).join(' - '),
        rows: by.get(k).map((r, i) => [i + 1].concat(row(r)))
      }));
      return { c, title, cols: ['No.'].concat(cols), groups };
    });
    return { secs: out, min: all.length ? min : P.at, max: all.length ? max : P.at };
  }
  const SING = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const tgl = ts => { const d = wib(ts); return +d.slice(8, 10) + SING[+d.slice(5, 7) - 1] + d.slice(2, 4) }; // 1Okt26
  // DATA-nama menu-sumber data-rentang tanggal data, mis. DATA-Data Scanner-Data Lama-1Okt26-31Des26.pdf
  const fname = (P, V, ext) => [P.backup ? 'BACKUP' : 'DATA', String((typeof PAGES !== 'undefined' && PAGES[P.menu]) || (P.menu === 'us' ? 'Upload Surat Jalan' : P.menu)).replace(/[^A-Za-z0-9 ()]+/g, ' ').replace(/\s+/g, ' ').trim(), 'Data ' + (P.from === 'lama' ? 'Lama' : 'Baru'), tgl(V.min), tgl(V.max)].join('-') + '.' + ext;

  window.exim = { collect, plan, apply, mergeDoc, clashes, view, fname };
  if (typeof document === 'undefined') return;

  /* ---------- file ---------- */
  function saveExcel(P) {
    if (!window.XLSX) throw new Error('Library Excel gagal dimuat.');
    const V = view(P), wb = XLSX.utils.book_new(), cut = x => typeof x === 'string' ? x.slice(0, 32000) : x;
    V.secs.forEach(s => {
      const aoa = [];
      s.groups.forEach((G, i) => { if (i) aoa.push([]); if (G.label) aoa.push([G.label]); aoa.push(s.cols); G.rows.forEach(r => aoa.push(r.map(cut))) });
      const ws = XLSX.utils.aoa_to_sheet(aoa);
      ws['!cols'] = s.cols.map((h, i) => ({ wch: i ? Math.min(60, aoa.reduce((n, r) => r.length > 1 ? Math.max(n, String(r[i] == null ? '' : r[i]).length) : n, h.length) + 2) : 6 }));
      XLSX.utils.book_append_sheet(wb, ws, s.title.replace(/[\\\/?*\[\]:]/g, ' ').slice(0, 31));
    });
    if (!V.secs.length) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Tidak ada data']]), 'Data');
    const json = JSON.stringify(P), chunks = []; for (let i = 0; i < json.length; i += 30000) chunks.push([json.slice(i, i + 30000)]);
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(chunks), '_DATA');
    wb.Workbook = { Sheets: wb.SheetNames.map(n => ({ Hidden: n === '_DATA' ? 1 : 0 })) };
    XLSX.writeFile(wb, fname(P, V, 'xlsx'), { compression: true });
  }
  function savePdf(P) {
    if (!window.jspdf) throw new Error('Library PDF gagal dimuat.');
    const V = view(P), wide = V.secs.some(s => s.cols.length > 6);
    const doc = new jspdf.jsPDF({ orientation: wide ? 'landscape' : 'portrait', unit: 'mm', format: 'a4' }), H = doc.internal.pageSize.getHeight();
    let y = 12;
    V.secs.forEach(s => s.groups.forEach(G => {
      if (y > H - 30) { doc.addPage(); y = 12 }
      if (G.label) { doc.setFontSize(12); doc.text(G.label, 10, y); y += 3 }
      doc.autoTable({ startY: y, head: [s.cols], body: G.rows.map(r => r.map(String)), headStyles: { fillColor: [74, 123, 208] }, styles: { fontSize: s.cols.length > 9 ? 7 : 8, overflow: 'linebreak' }, margin: { top: 10, left: 10, right: 10 } });
      y = doc.lastAutoTable.finalY + 9;
    }));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([doc.output('arraybuffer'), MARK, JSON.stringify(P)], { type: 'application/pdf' }));
    a.download = fname(P, V, 'pdf'); document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  }
  async function readFile(f) {
    const bad = () => new Error('Data tidak ditemukan. Pakai file asli dari tombol Download Data (jangan disimpan ulang dari aplikasi lain).');
    let json;
    if (/\.pdf$/i.test(f.name)) { const t = await f.text(), i = t.lastIndexOf(MARK); if (i < 0) throw bad(); json = t.slice(i + MARK.length) }
    else { const wb = XLSX.read(await f.arrayBuffer(), { type: 'array' }), ws = wb.Sheets._DATA; if (!ws) throw bad(); json = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true }).map(r => r[0]).join('') }
    try { return JSON.parse(json) } catch (e) { throw bad() }
  }

  /* ---------- tampilan ---------- */
  const isDev = () => !!me && roleList().includes('Dev');
  let busy = false;
  async function run(note, fn) {
    if (busy) return toast('Masih diproses, mohon tunggu.');
    if (!db) return toast('Fitur ini membutuhkan koneksi ke Firebase.');
    busy = true; toast(note, 60000);
    try { await fn() } catch (e) { console.error('exim', e); toast('Gagal: ' + (e.message || e.code), 12000) }
    busy = false;
  }
  const modal = document.createElement('div'); modal.className = 'modal'; modal.hidden = true; document.body.appendChild(modal);
  function ask(html, ok, fn) {
    modal.innerHTML = `<div class="box">${html}<div class="acts"><button type="button" class="btn ghost" data-n>Batal</button><button type="button" class="btn" data-y>${ok}</button></div></div>`;
    modal.hidden = false;
    modal.querySelector('[data-n]').onclick = () => { modal.hidden = true };
    modal.querySelector('[data-y]').onclick = () => { if (fn(modal) !== false) modal.hidden = true };
  }
  function download(menu, type) {
    ask(`<h3>Download ${type === 'pdf' ? 'PDF' : 'Excel'}</h3><p class="hint">Kosongkan tanggal untuk mengambil semua data. Rentang tanggal lebih hemat kuota Firebase.</p>
      <p><label>Dari <input type="date" data-a></label></p><p><label>Sampai <input type="date" data-b></label></p>`, 'Download', m => {
      const a = m.querySelector('[data-a]').value, b = m.querySelector('[data-b]').value;
      run('Menyiapkan file…', async () => {
        const P = await collect(menu, a ? new Date(a + 'T00:00:00').getTime() : 0, b ? new Date(b + 'T23:59:59.999').getTime() : 0);
        if (!view(P).secs.length) return toast('Tidak ada data untuk diunduh.');
        if (menu === 'sc' || menu === 'scn') { if (window.djEnsure) await djEnsure() } // ekspedisi diambil dari Data Penjualan, sama seperti di layar
        g('', () => { skuC = null; puInfo() }); // segarkan hitungan SKU & jumlah diterima per input
        type === 'pdf' ? savePdf(P) : saveExcel(P); toast('File diunduh.');
      });
    });
  }
  const canUp = () => isDev();
  const namaData = () => 'Data ' + (PROJ === 'lama' ? 'LAMA' : 'BARU');
  // Data Admin > Hitungan & Retur ada di Firebase HR: dari web utama wajib sandi (di web HR sandi sudah diminta saat masuk)
  const perluSandi = (menu, writes) => HR_ON && !HR_MODE && (HR_PAGES.includes(menu) || writes.some(([c, id]) => ['returns', 'codfail', 'hitrec'].includes(c) || (c === 'settings' && SETTINGS_OK.includes(id))));
  function merge(files) {
    files = [...files].filter(f => /\.(pdf|xlsx)$/i.test(f.name));
    if (!canUp()) return; if (!files.length) return toast('Gunakan file PDF / Excel hasil tombol Data PDF / Data Excel.');
    modal.hidden = true;
    let i = 0;
    const next = () => { const f = files[i++]; if (!f) return; run('Membaca ' + f.name + '…', async () => {
      const P = await readFile(f), X = await plan(P);
      if (!X.writes.length) { toast(f.name + ': semua data sudah sama, tidak ada yang diubah.'); setTimeout(next, 1500); return }
      const lines = Object.entries(X.stat).map(([c, s]) => `<li><b>${esc(c)}</b>: ${s.add} baru, ${s.upd} diperbarui, ${s.same} sama</li>`).join('');
      toast('Periksa ringkasan sebelum digabung.');
      const pin = perluSandi(P.menu, X.writes);
      ask(`<h3>Gabung ke ${namaData()}?</h3><p>${esc(f.name)} (asal: Data ${esc(String(P.from).toUpperCase())})</p><ul>${lines}</ul>
        ${X.warn.length ? `<p class="hint" style="color:#c0392b"><b>Peringatan: ${X.warn.length} nomor surat jalan kembar</b> (tanggal, admin, urut): ${esc(X.warn.slice(0, 8).join('; '))}</p>` : ''}
        <p class="hint">Data yang akan tertimpa di-backup otomatis ke file Excel. Bila ada data yang sama, isi dari file yang dipakai.</p>
        ${pin ? '<p><label>Sandi Admin &amp; Retur <input type="password" inputmode="numeric" maxlength="4" autocomplete="off" data-pin></label></p><p class="msg" data-pinmsg></p>' : ''}`, 'Gabungkan', m => {
        if (pin && m.querySelector('[data-pin]').value !== HR_PIN) { m.querySelector('[data-pinmsg]').textContent = 'Kata sandi salah.'; return false }
        run('Menggabungkan data…', async () => {
        if (Object.keys(X.backup).length) saveExcel({ app: 'purchase-eko', v: 1, from: PROJ, menu: P.menu, at: Date.now(), backup: true, data: X.backup });
        await apply(X.writes);
        // Data Penjualan di-cache di perangkat: hapus cache agar data lama yang baru digabung ikut terbaca
        if (X.writes.some(w => w[0] === 'sales')) { await djIdbDrop(); salesLoaded = false; await djLoad(true); g('', () => djRender()) }
        toast(X.writes.length + ' data berhasil digabung.'); setTimeout(next, 1500);
        });
      });
    }) };
    next();
  }
  // jendela drag & drop (bisa banyak file sekaligus), atau klik untuk memilih file
  function openUpload() {
    modal.innerHTML = `<div class="box"><h3>Upload &amp; Gabung</h3><p class="hint">File hasil tombol <b>Data PDF</b> / <b>Data Excel</b>. Data yang dobel otomatis digabung.</p>
      <div class="mgdrop"><b>Tarik file ke sini</b><span>atau</span><button type="button" class="btn sm">Pilih file</button><small>PDF, XLSX. Boleh banyak file.</small><input type="file" accept=".pdf,.xlsx" multiple hidden></div>
      <div class="acts"><button type="button" class="btn ghost" data-n>Batal</button></div></div>`;
    modal.hidden = false;
    const z = modal.querySelector('.mgdrop'), inp = z.querySelector('input');
    modal.querySelector('[data-n]').onclick = () => { modal.hidden = true };
    z.querySelector('button').onclick = () => inp.click();
    inp.onchange = () => merge(inp.files);
    ['dragenter', 'dragover'].forEach(t => z.addEventListener(t, e => { e.preventDefault(); z.classList.add('over') }));
    z.addEventListener('dragleave', () => z.classList.remove('over'));
    z.addEventListener('drop', e => { e.preventDefault(); z.classList.remove('over'); merge(e.dataTransfer.files) });
  }
  // file yang jatuh di luar kotak tidak boleh membuat browser membuka file itu
  ['dragover', 'drop'].forEach(t => modal.addEventListener(t, e => e.preventDefault()));

  const bars = [];
  Object.keys(MENUS).forEach(k => {
    const sec = document.getElementById(k); if (!sec) return;
    const bar = document.createElement('div'); bar.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;margin:0 0 10px';
    bar.innerHTML = '<button type="button" class="btn ghost sm" data-d="pdf">⬇ Data PDF</button><button type="button" class="btn ghost sm" data-d="xlsx">⬇ Data Excel</button><button type="button" class="btn sm" data-up hidden>⬆ Upload &amp; Gabung</button>';
    bar.onclick = e => { const d = e.target.closest('[data-d]'); if (d) download(k, d.dataset.d); else if (e.target.closest('[data-up]') && canUp()) openUpload() };
    sec.prepend(bar); bars.push(bar);
  });
  /* ---------- Tarik Data Lama (Owner / Dev) ---------- */
  const isBoss = () => !!me && hasRole('Owner');
  const PULL_PAGE = { picker: ['pg', 'in', 'pu', 'pk', 'gs'], packing: ['scn', 'sc', 'dj'], cod: ['cf'] }, PULL_TXT = { picker: '4 bulan', packing: '2 bulan', cod: '2 bulan' };
  const pullSet = (grp, from) => { // from null = kembali ke batas normal
    const p = pullGet() || { u: me.username, g: {} }; p.at = Date.now(); if (from === null) delete p.g[grp]; else p.g[grp] = from;
    try { localStorage.setItem(pullKey(), JSON.stringify(p)) } catch (e) { return toast('Perangkat ini tidak bisa menyimpan pilihan.') }
    location.reload();
  };
  const pulls = [];
  Object.entries(PULL_PAGE).forEach(([grp, pages]) => pages.forEach(k => {
    const sec = document.getElementById(k); if (!sec) return;
    const box = document.createElement('div'); box.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 10px';
    box.innerHTML = '<span class="hint" style="margin:0"></span><button type="button" class="btn ghost sm" data-pull>Tarik Data Lama</button><button type="button" class="btn ghost sm" data-pullx>Kembali ke ' + PULL_TXT[grp] + '</button>';
    box.querySelector('[data-pullx]').onclick = () => { if (isBoss()) pullSet(grp, null) };
    box.querySelector('[data-pull]').onclick = () => {
      if (!isBoss()) return;
      ask('<h3>Tarik Data Lama</h3><p class="hint">Isi tanggal awal, atau kosongkan untuk semua data. Makin jauh tanggalnya, makin banyak kuota baca Firebase terpakai. Berlaku 2 jam di perangkat ini.</p><p><label>Tampilkan data sejak <input type="date" data-a></label></p>', 'Tarik', m => {
        const a = m.querySelector('[data-a]').value; pullSet(grp, a ? Date.parse(a + 'T00:00:00+07:00') : 0);
      });
    };
    sec.prepend(box); pulls.push({ box, grp });
  }));
  const syncPull = () => pulls.forEach(({ box, grp }) => {
    const p = pullGet(), on = !!p && grp in p.g, t = !on ? 'Menampilkan data ' + PULL_TXT[grp] + ' terakhir.' : p.g[grp] ? 'Menampilkan data lama sejak ' + new Date(p.g[grp] + 25200000).toISOString().slice(0, 10).split('-').reverse().join('-') + '.' : 'Menampilkan semua data.';
    const s = box.querySelector('span'); if (s.textContent !== t) s.textContent = t;
    box.style.display = me ? 'flex' : 'none'; box.querySelector('[data-pull]').hidden = !isBoss(); box.querySelector('[data-pullx]').hidden = !(isBoss() && on);
  });
  syncPull(); setInterval(syncPull, 1000);
  const sync = () => bars.forEach(b => { b.style.display = me ? 'flex' : 'none'; b.querySelector('[data-up]').hidden = !isDev() });
  sync(); setInterval(sync, 1000);
})();
