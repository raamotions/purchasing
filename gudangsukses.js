/* Gudang Sukses & Picker Gudang
   - Pengajuan karyawan otomatis menjadi Surat Jalan per (tanggal, nama admin, kode asal, tahap) = SAMA PERSIS dengan pengelompokan di menu Pengajuan (satu grup Pengajuan = satu surat jalan, tidak pernah terpecah), masuk ke folder Kode A / Kode B / Kode AG / Aling / Kode BG
   - Picker Gudang: tiap akun punya daftar sendiri. Tombol X menandai barang tidak ada (baris abu-abu, X berubah ✓ untuk mengembalikan). Submit -> "Menunggu di Print"
   - Satu surat jalan bisa disubmit beberapa akun Picker; Gudang Sukses menggabungkan hasilnya dan mencatat siapa yang submit (ikon ? bila >1 Picker pada barang yang sama)
   - Tiap menu dipisah tab Hari Ini / Tanggal Lain; Gudang Sukses punya filter (produk, tanggal+jam, admin, tahap)
   - Print A4: barang diisi sepenuh lembar sampai tepat di atas Tertanda (jumlah per lembar mengikuti tinggi baris), sisanya ke lembar berikutnya, tiap lembar lengkap dengan cop & tanda tangan; baris abu-abu, nama Picker, dan ikon ? tidak ikut tercetak
   - Owner & Developer bisa menghapus satu atau semua surat jalan (data pengajuan tidak ikut terhapus). Penghapusan tercatat di menu Riwayat (menu "SURAT JALAN") dan
     surat jalan yang terhapus bisa dipulihkan lewat panel "Surat jalan terhapus" di bawah daftar (Gudang Sukses & Picker Gudang) atau tombol Pulihkan di Riwayat
   - Status surat jalan: Menunggu Picker -> Menunggu di Print -> Sudah di Print -> Lengkap / Kurang (otomatis setelah barangnya diinput di menu Purchase; sama seperti status Purchase)
   - Data disimpan di koleksi Firestore "sjs" (mode lokal: localStorage "pp_sjs") */
(function () {
  const ORDER = ['Kode A', 'Kode B', 'Kode AG', 'Aling', 'Kode BG'];
  const LK = 'pp_sjs', DK = 'pp_pkdraft2', SEP = '\t';
  let sjs = [], seen = { pk: {}, gs: {} }, sent = {}, started = false, docs = [], gsDocs = [], draft = store.get(DK, {}), openD = {}, openQ = {};
  let upNos = {}; // nomor yang sudah dipakai menu Upload Surat Jalan, per tanggal_tahap
  const view = { gs: [], pk: [] }; // surat jalan yang sedang tampil (untuk "Hapus semua")
  const tab = { gs: ORDER[0], pk: ORDER[0] }, seg = { gs: 'today', pk: 'today' }; // seg: Hari Ini / Tanggal Lain
  const flt = { q: '', from: '', to: '', adm: '', th: '' }; // filter khusus Gudang Sukses
  const fltOn = () => Object.values(flt).some(Boolean);
  const p3 = n => String(n).padStart(4, '0'); // nomor urut 4 digit: 0001, 0002, ...
  const coll = new Intl.Collator('id', { numeric: true });
  // Nomor surat jalan: SJ/DDMMYY/3 huruf admin/tahap+kode/001. Urutan per admin per hari, diambil saat Picker submit (atau saat Upload), tidak pernah dipakai dua kali.
  // Surat jalan yang sudah disubmit sebelum format ini (tanpa tanda f2) tetap memakai nomor lamanya agar cocok dengan kertas yang sudah dicetak.
  const preOf = adm => String(adm || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3) || 'XXX';
  const kodeOf = src => String(src || '').replace(/^kode\s*/i, '').replace(/\s+/g, '').toUpperCase();
  const sjNo = d => !d.f2 && d.no ? 'SJ-' + d.day.slice(8, 10) + d.day.slice(5, 7) + d.day.slice(0, 4) + '-' + d.tahap + '-' + p3(d.no)
    : ['SJ', d.day.slice(8, 10) + d.day.slice(5, 7) + d.day.slice(2, 4), preOf(d.adm), d.tahap + kodeOf(d.src), d.no ? String(d.no).padStart(3, '0') : '---'].join('/');
  const sjFile = d => sjNo(d).replace(/\//g, '-'); // nama file tidak boleh memakai "/"
  // penghitung bersama antar perangkat: satu dokumen per tanggal + 3 huruf admin (nama berawalan sama berbagi urutan, sehingga nomor tidak mungkin kembar)
  function takeNo(day, adm, key) {
    const id = 'no_' + day + '_' + preOf(adm), k = 'k' + hash(key);
    const pick = m => m[k] || Math.max(0, ...Object.values(m)) + 1;
    if (!db) { const all = store.get('pp_sjno', {}), m = all[id] || (all[id] = {}), n = m[k] = pick(m); store.set('pp_sjno', all); return Promise.resolve(n) }
    return serverNo(db.collection('sjup').doc(id), k);
  }
  // Tanpa transaction (sering gagal di jaringan yang membatasi Firestore): tiap permintaan dicatat dengan jam server, nomor = urutan jam server.
  // Dua Picker yang submit bersamaan tetap mendapat nomor berbeda, dan urutan yang sudah terbit tidak bergeser.
  async function serverNo(ref, k) {
    const read = async () => { const x = await withTimeout(ref.get({ source: 'server' })); return (x.exists && x.data()) || {} };
    const ms = v => v ? v.seconds * 1e6 + Math.floor((v.nanoseconds || 0) / 1e3) : 0; // mikrodetik
    let x = await read();
    if (x.m && x.m[k]) return x.m[k];
    if (!(x.q && x.q[k])) {
      await withTimeout(ref.set({ ts: Date.now(), q: { [k]: firebase.firestore.FieldValue.serverTimestamp() } }, { merge: true }));
      x = await read();
    }
    const q = x.q || {}; if (!q[k]) throw new Error('nomor belum tercatat di server');
    const rank = Object.keys(q).filter(o => ms(q[o]) < ms(q[k]) || (ms(q[o]) === ms(q[k]) && o <= k)).length;
    return Math.max(0, ...Object.values(x.m || {})) + rank; // m = nomor yang sudah terbit dengan cara lama
  }
  const dKey = d => d.gk + '#' + d.rev;
  const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; return h.toString(36) };
  const uname = () => me ? me.username : '_';
  const isBoss = () => !!me && hasRole('Owner'); // Owner & Developer
  // daftar barang yang dihilangkan: terpisah per akun (akun B tidak terpengaruh X milik akun A)
  const myDraft = dk => (draft[uname()] || {})[dk]; // undefined = belum disentuh akun ini
  const setDraft = (dk, arr) => { const u = uname(); draft[u] = draft[u] || {}; if (arr) draft[u][dk] = arr; else delete draft[u][dk]; store.set(DK, draft) };
  // barang yang tampak disilang untuk akun ini: pilihan akun ini sendiri; kalau belum disentuh, ikuti silang Picker lain (bisa dibatalkan / ditambah)
  const rmOf = d => { const my = myDraft(d.dk); if (my) return my; const me_ = uname(); return rowsOf(d).filter(r => d.subList.some(x => x.u !== me_ && (x.ids || d.ids || []).includes(r.id) && !(x.keep || []).includes(r.id))).map(r => r.id) };
  const docId = d => d.id || 'sj_' + d.day + '_' + d.tahap + '_' + hash(d.gk + '#' + d.rev); // ID tetap: tidak membuat surat jalan dobel

  function start() {
    if (started) return; started = true;
    if (!db) { sjs = store.get(LK, []); seen = Object.assign({ pk: {}, gs: {} }, store.get('pp_sjseen', {})); sent = store.get('pp_sjsent', {}); return }
    // surat jalan dibatasi 30 hari (sama dengan Pengajuan, karena surat jalan dibentuk dari Pengajuan); dokumen khusus 'seen' & 'sent' tidak punya ts sehingga dibaca terpisah
    let list = [], sdD = null, snD = null;
    const apply = () => { if (sdD) seen = Object.assign({ pk: {}, gs: {} }, sdD); if (snD) sent = snD; sjs = list; if (window.refreshSoon) refreshSoon() };
    if (PROJ === 'baru') {
      const uc = winCut('sjs'), ur = db.collection('sjup');
      (uc ? ur.where('ts', '>=', uc) : ur).onSnapshot(s => { upNos = {}; s.docs.forEach(d => upNos[d.id] = Object.values(d.data().m || {})); if (window.refreshSoon) refreshSoon() }, e => console.warn('sjup', e.code || e.message));
    }
    const cut = winCut('sjs'), ref = cut ? db.collection('sjs').where('ts', '>=', cut) : db.collection('sjs');
    ref.onSnapshot(s => { if (window.rdAdd && !s.metadata.fromCache) rdAdd('sjs', s.docChanges().length, s.size); const sd = s.docs.find(d => d.id === 'seen'), sn = s.docs.find(d => d.id === 'sent'); if (sd) sdD = sd.data(); if (sn) snD = sn.data(); list = s.docs.filter(d => d.id !== 'seen' && d.id !== 'sent').map(d => d.data()); apply() },
      e => console.warn('sjs', e.code || e.message));
    if (cut) { // 'seen' & 'sent' diambil langsung (1 dokumen masing-masing)
      db.collection('sjs').doc('seen').onSnapshot(d => { if (d.exists) { sdD = d.data(); apply() } }, e => console.warn('sjs seen', e.code || e.message));
      db.collection('sjs').doc('sent').onSnapshot(d => { if (d.exists) { snD = d.data(); apply() } }, e => console.warn('sjs sent', e.code || e.message));
    }
  }
  // tulis sebagian field (merge) ke satu atau beberapa surat jalan; subs (hasil tiap Picker) digabung, tidak saling menimpa
  function patch(list) {
    list.forEach(p => {
      const i = sjs.findIndex(x => x.id === p.id), cur = i < 0 ? null : sjs[i];
      const m = Object.assign({}, cur || {}, p); if (p.subs) { m.subs = Object.assign({}, cur && cur.subs); Object.keys(p.subs).forEach(u => { m.subs[u] = Object.assign({}, m.subs[u], p.subs[u]) }) }
      if (i < 0) sjs.push(m); else sjs[i] = m;
    });
    if (!db) { store.set(LK, sjs); return Promise.resolve() }
    const jobs = []; for (let i = 0; i < list.length; i += 400) {
      const b = db.batch(); list.slice(i, i + 400).forEach(p => b.set(db.collection('sjs').doc(p.id), p, { merge: true })); jobs.push(b.commit());
    }
    return Promise.all(jobs);
  }
  // hasil submit tiap Picker (data lama yang hanya punya "keep" tetap terbaca)
  const subsOf = s => s.subs ? Object.keys(s.subs).map(u => Object.assign({ u, sid: s.id }, s.subs[u])).sort((a, b) => a.at - b.at)
    : s.keep ? [{ u: s.subBy || '?', name: s.subBy || '-', keep: s.keep, at: s.subAt, no: s.no, f2: s.f2, old: s.old, pr: s.pr, prAt: s.prAt, pd: s.pd, pdAt: s.pdAt, pdBy: s.pdBy, legacy: true, sid: s.id }] : [];

  /* ---------- susun daftar surat jalan dari pengajuan + hasil submit Picker ---------- */
  let rmap = new Map(), recIds = new Set();
  const gOf = r => [dayWIB(r.ts), r.adm || '', r.src || '', Number(r.tahap) || 0].join(SEP); // sama dengan igKey (menu Pengajuan): hari + admin + asal barang + tahap
  function build() {
    rmap = new Map(reqs.map(r => [r.id, r])); // data Pengajuan terbaru
    recIds = new Set(records.filter(x => x.rid).map(x => x.rid)); // pengajuan yang sudah ada input-nya di menu Purchase
    const byG = {};
    reqs.forEach(r => {
      if (!ORDER.includes(r.src)) return;
      const k = gOf(r);
      (byG[k] = byG[k] || []).push(r);
    });
    const sub = {}; sjs.forEach(s => (sub[s.gk] = sub[s.gk] || []).push(s)); // termasuk yang sudah dihapus (agar barangnya tidak muncul lagi)
    let out = [], me_ = uname();
    const act = {}; // surat jalan aktif per grup; kalau (data lama) ada lebih dari satu untuk grup yang sama, digabung jadi SATU surat jalan
    sjs.forEach(s => { if (s.deleted || !s.gk) return; const sa = subsOf(s), sl = sa.filter(x => !x.deleted); if (sa.length && !sl.length) return; (act[s.gk] = act[s.gk] || []).push({ s, sa, sl }) }); // semua hasil Picker sudah dihapus -> barangnya tidak muncul lagi
    Object.keys(act).forEach(gk => {
      const L = act[gk].sort((a, b) => (a.s.rev || 0) - (b.s.rev || 0) || (a.s.ts || 0) - (b.s.ts || 0)), base = L[0].s;
      const subMap = {}; // satu entri per akun Picker (hasil submit beberapa dokumen digabung)
      L.forEach(({ sl }) => sl.forEach(x => { const c = subMap[x.u]; if (!c) subMap[x.u] = Object.assign({}, x, { keep: (x.keep || []).slice(), ids: x.ids ? x.ids.slice() : x.ids });
        else { c.keep = [...new Set(c.keep.concat(x.keep || []))]; if (x.ids) c.ids = [...new Set((c.ids || []).concat(x.ids))]; c.at = Math.min(c.at || x.at || 0, x.at || c.at || 0) || c.at; c.name = c.name || x.name } }));
      const sa = Object.keys(subMap).map(u => subMap[u]).sort((a, b) => (a.at || 0) - (b.at || 0)), ks = new Set(); sa.forEach(x => (x.keep || []).forEach(i => ks.add(i)));
      const items = [], seenI = new Set(); L.forEach(({ s }) => (s.items || []).forEach(it => { if (!seenI.has(it.id)) { seenI.add(it.id); items.push(it) } }));
      const ids = [...new Set([].concat(...L.map(({ s }) => s.ids || [])))];
      out.push(Object.assign({}, base, { items: items.length ? items : base.items, ids, srcs: L.map(x => x.s), subAll: sa, subList: sa, keepAll: ks, mine: subMap[me_] || null, pending: !sa.length, dk: dKey(base), hasSubs: sa.some(x => !x.legacy) }));
    });
    Object.keys(byG).forEach(gk => {
      // barang yang sudah masuk surat jalan AKTIF dianggap terpakai; surat jalan yang dihapus tidak lagi menyembunyikan barangnya (barang muncul lagi sebagai surat jalan baru)
      const used = new Set(); out.filter(o => o.gk === gk).forEach(o => (o.items ? o.items.map(it => it.id) : []).concat(o.ids || []).forEach(i => used.add(i)));
      const rest = byG[gk].filter(r => !used.has(r.id)); if (!rest.length) return;
      // pengajuan baru pada kelompok yang sama (tanggal, admin, kode, tahap) yang suratnya sudah pernah disubmit -> di-merge ke surat jalan itu (ditandai kuning), bukan surat jalan baru
      const tgt = out.filter(o => o.gk === gk && !o.pending).sort((a, b) => b.rev - a.rev)[0];
      if (tgt) { tgt.newIds = rest.map(r => r.id); return }
      if (!(sub[gk] || []).length && !sent['k' + hash(gk)]) return; // grup baru baru masuk Picker Gudang setelah tombol Print di menu Pengajuan diklik
      const [day, adm, src, th] = gk.split(SEP), rev = (sub[gk] || []).length + 1;
      const d = { gk, rev, day, adm, src, tahap: +th, pending: true, subList: [], keepAll: new Set(), mine: null, ts: Math.min.apply(null, rest.map(r => r.ts)), ids: rest.map(r => r.id) };
      d.dk = dKey(d); out.push(d);
    });
    for (let i = out.length - 1; i >= 0; i--) if (!out[i].pending && !rowsOf(out[i]).length) out.splice(i, 1); // semua barangnya sudah dihapus di Pengajuan -> surat jalan ikut hilang
    // nomor urut (0001, 0002, ...) per tanggal + tahap. Tiap hasil submit Picker punya nomor sendiri (akun berbeda = nomor berbeda);
    // nomor yang sudah dipakai tetap, yang belum mengisi nomor kosong terkecil
    const g = {}; out.forEach(d => (g[d.day + SEP + d.tahap] = g[d.day + SEP + d.tahap] || []).push(d));
    Object.values(g).forEach(l => {
      const used = new Set(upNos[l[0].day + '_' + l[0].tahap] || []);
      l.filter(d => !d.pending).forEach(d => { used.add(d.no); d.subAll.forEach(x => { if (x.no != null) used.add(x.no) }) });
      const free = () => { let n = 1; while (used.has(n)) n++; used.add(n); return n };
      l.filter(d => !d.pending).forEach(d => d.subAll.forEach((x, i) => { if (x.no == null) x.no = i === 0 && !d.subAll.some(y => y !== x && y.no === d.no) ? d.no : free() })); // data lama tanpa nomor per Picker
      l.filter(d => d.pending).forEach(d => { d.no = null; d.f2 = true }); // belum disubmit = belum punya nomor
    });
    out.forEach(d => {
      if (d.pending) return;
      const all = rowsOf(d).map(r => r.id); // barang yang belum diproses tiap Picker (pengajuan baru yang termerge)
      d.subList.forEach(x => { const h = new Set(x.ids || d.ids || []); x.pend = all.filter(i => !h.has(i)) });
      { const m = d.mine || {}; d.pr = m.pr || 0; d.prAt = m.prAt; d.pd = m.pd; d.pdAt = m.pdAt; d.pdBy = m.pdBy } // status print di Picker Gudang = status akun ini (sama dengan Gudang Sukses)
    });
    out.forEach(d => { if (!d.pending) { d.no0 = d.no; d.no = d.mine ? d.mine.no : null; d.f2 = d.mine ? !!d.mine.f2 : true; d.old = d.mine ? d.mine.old : '' } }); // tampilan Picker Gudang: nomor milik akun ini
    docs = out;
  }
  // surat jalan yang disubmit dengan format lama diberi nomor format baru (sekali saja, tersimpan); nomor lama dicatat di "old" agar kertas yang sudah dicetak tetap bisa dicari
  let converting = false, convFail = 0;
  async function convertOld() {
    if (converting || Date.now() - convFail < 60000) return;
    const todo = [];
    docs.forEach(d => { if (!d.pending) d.subList.forEach(x => { if (!x.f2) todo.push({ d, x }) }) });
    if (!todo.length) return;
    converting = true; let done = 0;
    try {
      todo.sort((a, b) => (a.x.at || 0) - (b.x.at || 0)); // urut sesuai waktu submit
      for (const { d, x } of todo) {
        const id = x.sid || d.id, cur = sjs.find(s => s.id === id); if (!cur) continue;
        const n = await takeNo(d.day, d.adm, id + '|' + x.u + '|' + ((cur.subs && cur.subs[x.u] && cur.subs[x.u].delAt) || 0));
        const v = { no: n, f2: true, old: sjNo({ day: d.day, tahap: d.tahap, no: x.no }) };
        await patch([x.legacy ? Object.assign({ id }, v) : { id, subs: { [x.u]: v } }]); done++;
      }
    } catch (e) { convFail = Date.now(); console.warn('nomor sj', e.code || e.message) }
    converting = false;
    if (done && window.refreshSoon) refreshSoon();
  }
  // baris barang suatu surat jalan (Ada/Diminta selalu diambil terbaru dari data pengajuan)
  function rowsOf(d) {
    // selalu mengikuti menu Pengajuan: barang yang dihapus di Pengajuan ikut hilang; nama produk, varian, jumlah, Ada, dan pindah admin/kode/tahap ikut berubah
    const ids = (d.items ? d.items.map(it => it.id) : []).concat(d.ids || [], d.newIds || []); // newIds = pengajuan baru yang termerge ke surat jalan ini
    const rows = [...new Set(ids)].map(id => rmap.get(id)).filter(r => r && gOf(r) === d.gk).map(r => ({ id: r.id, prod: r.prod, vn: r.vn, vc: r.vc, min: r.min, ada: r.ada || 0 }));
    return rows.sort((a, b) => coll.compare(a.prod || '', b.prod || '') || coll.compare(a.vn || '', b.vn || ''));
  }
  // nomor asli barang = urutan di daftar LENGKAP surat jalan (sama dengan nomor di Picker Gudang), sehingga hasil cetak seorang Picker bisa melompat (mis. 2, 4, 5)
  const numOf = rows => new Map(rows.map((r, i) => [r.id, i + 1]));
  const snap = r => ({ id: r.id, prod: r.prod, vn: r.vn, vc: r.vc, min: r.min });
  // status print (Print / Print Done) milik satu surat jalan Picker: ditulis ke hasil submit Picker itu saja (surat jalan Picker lain tidak terpengaruh)
  const stPatch = (d, v) => { const x = (d.subList || [])[0]; if (!x) return []; const id = x.sid || d.id; return [d.legacy || x.legacy ? Object.assign({ id }, v) : { id, subs: { [d.pu || x.u]: v } }] };
  // status penerimaan (sama dengan status di menu Purchase): hanya dihitung dari barang yang ikut tercetak (tidak disilang Picker).
  // Kosong = belum ada barang yang diinput di Purchase; Lengkap = semua barang sudah mencapai jumlah diminta; Kurang = sudah diinput tapi belum semuanya cukup.
  function recvOf(d, page) {
    if (d.pending) return '';
    const ks = page === 'pk' ? new Set(d.mine ? d.mine.keep : []) : d.keepAll, rows = rowsOf(d).filter(r => ks.has(r.id));
    if (!rows.some(r => recIds.has(r.id))) return '';
    return rows.every(r => r.ada >= r.min) ? 'Lengkap' : 'Kurang';
  }
  const prTxt = d => d.pd ? 'Print Done' : d.pr ? 'Sudah di Print' : 'Menunggu di Print';
  const stText = (d, page, rv) => page === 'pk' ? (d.mine ? (d.mine.pend.length ? 'Ada produk baru' : (rv || prTxt(d))) : 'Belum disubmit') : d.pending ? 'Menunggu Picker' : (rv || prTxt(d));
  const stCls = (d, page, rv) => page === 'pk' && d.mine && d.mine.pend.length ? ' wait' : rv ? (rv === 'Lengkap' ? ' lk' : ' kr') : page === 'pk' ? (d.mine ? (d.mine.pend.length ? ' wait' : d.pr || d.pd ? ' ok' : ' wait') : '') : d.pending ? '' : d.pr || d.pd ? ' ok' : ' wait';
  const pname = x => x.name || x.u;
  // ikon merah "baru": hanya surat jalan hari ini yang belum pernah diklik (dibuka) oleh akun mana pun; status dibaca bersama lewat Firestore (sjs/seen)
  const sk = d => 'k' + hash(d.dk + (d.mine && d.mine.pend.length ? '+' + d.mine.pend.join(',') : ''));
  const isNew = (page, d) => d.day === dayWIB(Date.now()) && !seen[page][sk(d)] && (page === 'gs' ? !d.pending : !d.mine || d.mine.pend.length > 0);
  const newCount = (page, src) => (page === 'gs' ? gsDocs : docs).filter(d => d.src === src && isNew(page, d)).length;
  const nbdHtml = n => n ? `<span class="nbd" title="${n} surat jalan baru">${n > 99 ? '99+' : n}</span>` : '';
  function markSeen(page, key) {
    if (!key || seen[page][key]) return; const ts = Date.now(); seen[page][key] = ts;
    if (db) db.collection('sjs').doc('seen').set({ [page]: { [key]: ts } }, { merge: true }).catch(() => { }); else store.set('pp_sjseen', seen);
    $$('#' + page + 'Tabs .cftab').forEach(b => { const o = b.querySelector('.nbd'); if (o) o.remove(); b.insertAdjacentHTML('beforeend', nbdHtml(newCount(page, b.dataset.sjt))) }); // ikon langsung diperbarui tanpa menggambar ulang daftar
  }

  /* ---------- surat jalan terhapus (khusus Owner / Developer): bisa dipulihkan ---------- */
  const delNo = s => s.day ? sjNo(Object.assign({}, s, { tahap: s.tahap || 1, no: s.no || 0 })).replace(/-0000$/, '') : s.id;
  const delList = () => sjs.filter(s => s.deleted && s.gk).map(s => ({ s, n: rowsOf(s).length })).filter(x => x.n).sort((a, b) => (b.s.delAt || 0) - (a.s.delAt || 0));
  function trashHtml(page) {
    return ''; // surat jalan terhapus langsung masuk menu Riwayat (dipulihkan dari sana), tidak ada panel pulihkan di sini
    if (!isBoss()) return '';
    const L = delList(); if (!L.length) return '';
    const k = page + 'trash';
    return `<details class="sj-trash" data-sk="${k}"${openD[k] ? ' open' : ''}><summary>♻ Surat jalan terhapus <span class="tag">${L.length}</span></summary>
      <p class="hint">Surat jalan yang pernah dihapus tetapi barangnya masih ada di menu Pengajuan. Klik <b>Pulihkan</b> agar muncul kembali di Picker Gudang dan Gudang Sukses.</p>
      <div class="tw"><table><thead><tr><th>Surat Jalan</th><th>Admin</th><th>Kode</th><th>Tahap</th><th>Barang</th><th>Dihapus</th><th></th></tr></thead><tbody>${L.map(({ s, n }) => `<tr><td class="nw"><b>${esc(delNo(s))}</b></td><td>${esc(s.adm || '-')}</td><td>${esc(s.src || '-')}</td><td>${s.tahap || '-'}</td><td>${n}</td><td class="nw">${s.delAt ? esc(fmt(s.delAt)) + ' ' + hm(s.delAt) : '-'}${s.delBy ? '<div class="tm">' + esc(s.delBy) + '</div>' : ''}</td><td class="nw"><button type="button" class="btn ghost sm" data-sjr="${esc(s.id)}">Pulihkan</button></td></tr>`).join('')}</tbody></table></div>
      <div class="sj-ft"><span></span><span class="sj-bt"><button type="button" class="btn" data-sjrall="1">Pulihkan semua (${L.length})</button></span></div></details>`;
  }
  function restore(ids) {
    const ok = new Set(sjs.filter(s => s.deleted && s.gk).map(s => s.id)); ids = ids.filter(i => ok.has(i)); if (!ids.length) return Promise.resolve();
    const now = Date.now();
    return patch(ids.map(id => ({ id, deleted: false, restAt: now, restBy: me ? me.name : '' })))
      .then(() => toast(ids.length + ' surat jalan dipulihkan. Cek di Picker Gudang / Gudang Sukses.'))
      .catch(() => toast('Gagal memulihkan. Periksa koneksi lalu coba lagi.'));
  }
  function restoreSub(id, u) {
    const cur = sjs.find(x => x.id === id); if (!cur || !cur.subs || !cur.subs[u] || !cur.subs[u].deleted) return Promise.resolve();
    return patch([{ id, subs: { [u]: { deleted: false, restAt: Date.now(), restBy: me ? me.name : '' } } }])
      .then(() => toast('Surat jalan dipulihkan. Cek di Picker Gudang / Gudang Sukses.')).catch(() => toast('Gagal memulihkan. Periksa koneksi lalu coba lagi.'));
  }
  window.sjRestore = (id, u, ids) => { start(); return u ? restoreSub(id, u) : restore(ids && ids.length ? ids : [id]) }; // dipanggil tombol Pulihkan di menu Riwayat

  /* ---------- tampilan ---------- */
  const varCell = r => r.vn ? `<span class="sj-sw" style="background:${esc(r.vc || '#9aa3b2')}"></span>${esc(r.vn)}` : '<span class="sj-none">-</span>';
  const head = (d, page) => `<div class="sj-hd${d.pd && !(page === 'pk' && d.mine && d.mine.pend.length) ? ' pdone' : ''}"><div class="sj-t">SURAT JALAN PENGAJUAN BARANG ONLINE</div>
      <dl><div><dt>No. Surat Jalan</dt><dd>: ${esc(sjNo(d))}${d.old ? ` <small>(nomor lama ${esc(d.old)})</small>` : ''}</dd></div><div><dt>Nama Admin</dt><dd>: ${esc(d.adm || '-')}</dd></div><div><dt>Kode Barang</dt><dd>: ${esc(d.src)}</dd></div>${page === 'gs' && d.subList.length ? `<div><dt>Picker</dt><dd>: ${d.subList.map(x => `<b>${esc(pname(x))}</b> <small>(submit ${esc(fmt(x.at))} ${hm(x.at)})</small>`).join(', ')}</dd></div>` : ''}</dl>
      <div class="sj-th">Tahap ${d.tahap}</div></div>`;
  // tombol hapus per surat jalan dihilangkan: surat jalan hanya hilang bila barangnya dihapus di menu Pengajuan

  function docHtml(d, page) {
    const rows = rowsOf(d), nm = numOf(rows);
    let body, foot = '';
    if (page === 'pk') {
      const add = new Set(d.mine ? d.mine.pend : []), newS = new Set(d.newIds || []), editable = !d.mine || add.size > 0, mk = new Set(d.mine ? d.mine.keep : []);
      const rm = new Set(editable ? rmOf(d).filter(i => !d.mine || add.has(i)) : []), old = r => !!d.mine && !add.has(r.id); // old = barang yang sudah Anda proses sebelumnya
      const show = editable ? rows : rows.filter(r => mk.has(r.id)), nKeep = rows.filter(r => !rm.has(r.id) && !old(r)).length;
      const others = d.subList.filter(x => x.u !== uname()).map(pname);
      body = `<thead><tr><th>No.</th><th>Produk</th><th>Varian</th><th>Ada/Diminta</th>${editable ? '<th class="sj-x"></th>' : ''}</tr></thead><tbody>` +
        show.map((r, i) => `<tr class="${rm.has(r.id) || (old(r) && !mk.has(r.id)) ? 'sj-gray' : ''}${newS.has(r.id) || add.has(r.id) ? ' sj-new' : ''}"><td>${nm.get(r.id)}</td><td>${esc(r.prod)}${(() => { const o = d.subList.filter(x => x.u !== uname() && !(x.keep || []).includes(r.id)); return o.length ? `<small class="sj-rmby">✕ disilang oleh ${esc(o.map(pname).join(', '))}</small>` : '' })()}</td><td>${varCell(r)}</td><td><span class="sj-blank"></span> / ${NF(r.min)}</td>${editable ? `<td class="sj-x">${old(r) ? '' : rm.has(r.id)
          ? `<button type="button" class="sj-vb" data-sjv="${esc(d.dk)}" data-id="${esc(r.id)}" title="Kembalikan barang ini" aria-label="Kembalikan barang ini">✓</button>`
          : `<button type="button" class="sj-xb" data-sjx="${esc(d.dk)}" data-id="${esc(r.id)}" title="Hilangkan dari daftar" aria-label="Hilangkan dari daftar">✕</button>`}</td>` : ''}</tr>`).join('') + '</tbody>';
      const ni = add.size ? `Ada ${add.size} produk baru (kuning) yang masuk dari menu Pengajuan dan sudah digabung ke surat jalan ini. Cek lalu Submit lagi. ` : newS.size ? `Produk berwarna kuning = pengajuan baru yang baru digabung. ` : '';
      const oi = ni + (others.length && !add.size ? `Sudah disubmit oleh ${esc(others.join(', '))}; silang mereka tampil di sini, Anda bebas membatalkan / menambah. Hasil Anda masuk Gudang Sukses terpisah atas nama akun Anda. ` : '');
      if (editable) foot = `<div class="sj-ft">${rm.size ? `<button type="button" class="lnk" data-sjrs="${esc(d.dk)}">Batalkan semua silang (${rm.size})</button>` : (oi ? `<span class="sj-info">${oi}</span>` : '<span></span>')}<span class="sj-bt"><button type="button" class="btn" data-sjsub="${esc(d.dk)}"${(nKeep || d.mine) && !sending.has(d.dk) ? '' : ' disabled'}>${sending.has(d.dk) ? 'Memproses…' : d.mine ? 'Submit produk baru' : 'Submit'}</button></span></div>`;
      else foot = `<div class="sj-ft"><span class="sj-info">Anda submit ${esc(fmt(d.mine.at))} ${hm(d.mine.at)}. ${oi}Cetak di menu Gudang Sukses.</span></div>`;
    } else {
      const addS = new Set(d.subList.length === 1 ? d.subList[0].added || [] : []); // barang tambahan (kuning)
      body = `<thead><tr><th>No.</th><th>Produk</th><th>Varian</th><th>Ada/Diminta</th><th class="sj-qc"></th></tr></thead><tbody>` +
        rows.filter(r => !d.hid || d.hid.has(r.id)).map((r, i) => {
          const ks = d.subList.filter(x => (x.keep || []).includes(r.id)), q = d.dk + '|' + r.id, rmv = d.subList.filter(x => !(x.keep || []).includes(r.id));
          const hit = flt.q && ((r.prod || '') + ' ' + (r.vn || '')).toLowerCase().includes(flt.q.toLowerCase());
          return `<tr class="${!d.pending && !d.keepAll.has(r.id) ? 'sj-gray' : ''}${hit ? ' sj-hit' : ''}${addS.has(r.id) ? ' sj-new' : ''}"><td>${nm.get(r.id)}</td><td>${esc(r.prod)}${rmv.length ? `<small class="sj-rmby">✕ dihilangkan oleh ${esc(rmv.map(pname).join(', '))}</small>` : ''}</td><td>${varCell(r)}</td><td>${NF(r.ada)}/${NF(r.min)}</td><td class="sj-qc">${ks.length > 1 ? `<button type="button" class="sj-q${openQ[q] ? ' on' : ''}" data-sjq="${esc(q)}" title="Siapa saja Picker yang submit barang ini?" aria-label="Lihat Picker yang submit barang ini">?</button>` : ''}</td></tr>`
            + (ks.length > 1 && openQ[q] ? `<tr class="sj-qr"><td></td><td colspan="4">Disubmit oleh: ${ks.map(x => `<b>${esc(pname(x))}</b> <small>(${hm(x.at)})</small>`).join(', ')}</td></tr>` : '');
        }).join('') + '</tbody>';
      foot = d.pending ? `<div class="sj-ft"><span class="sj-info">Menunggu hasil submit dari Picker Gudang. Tombol Print muncul setelah Picker submit.</span></div>`
        : `<div class="sj-ft"><span class="sj-info">${d.pr ? 'Dicetak ' + d.pr + '×, terakhir ' + esc(fmt(d.prAt)) + ' ' + hm(d.prAt) + '. ' : ''}${d.pd ? 'Print Done (fisik) oleh ' + esc(d.pdBy || '-') + ', ' + esc(fmt(d.pdAt)) + ' ' + hm(d.pdAt) + '. ' : ''}Baris abu-abu = barang yang disilang (X) oleh Picker ini, tetap tampil di sini tapi tidak ikut dicetak. Baris kuning = barang tambahan yang masuk setelah surat jalan ini dibuat (nomor surat jalan tetap sama).</span></div>`;
    }
    const rv = recvOf(d, page), k = page + d.dk, op = k in openD ? openD[k] : false; // surat jalan selalu tertutup saat folder dibuka
    const nAdd = page === 'gs' && !d.pending && d.subList.length === 1 ? (d.subList[0].added || []).filter(i => d.keepAll.has(i)).length : 0;
    const dbt = page === 'gs' && isBoss() && delOk(d) ? `<button type="button" class="btn ghost sm sj-del" data-sjd="${esc(d.dk)}" title="Hapus surat jalan ini">🗑 Hapus</button>` : '';
    const pbt = page === 'gs' && !d.pending ? `<span class="sj-sbt"><button type="button" class="btn sm" data-sjpr="${esc(d.dk)}">🖨 ${d.pr ? 'Print Ulang' : 'Print'} (A4)</button><button type="button" class="btn sm ghost sj-ex" data-sjex="${esc(d.dk)}" title="Export surat jalan ke PDF atau Excel">⬇ Export</button><button type="button" class="btn sm sj-pd${d.pd ? ' on' : ''}" data-sjpd="${esc(d.dk)}" title="${d.pd ? 'Klik untuk membatalkan tanda Print Done' : 'Tandai: surat jalan sudah dicetak dan sudah berbentuk fisik'}">${d.pd ? '✓ Print Done' : 'Print Done'}</button>${dbt}</span>` : (dbt ? `<span class="sj-sbt">${dbt}</span>` : '');
    return `<details class="sj" data-sk="${esc(k)}" data-sjk="${sk(d)}"${op ? ' open' : ''}><summary><b class="sj-no" title="Klik untuk memilih nomor, lalu salin (Ctrl+C)">${esc(sjNo(d))}</b>${d.no ? `<button type="button" class="sj-cp" data-sjcp="${esc(sjNo(d))}" title="Salin nomor surat jalan" aria-label="Salin nomor surat jalan">⧉</button>` : ''}<span>${esc(d.adm || '-')} · Tahap ${d.tahap}</span>${page === 'gs' && d.subList.length ? `<span class="sj-pk">👤 ${esc(d.subList.map(pname).join(', '))}</span>` : ''}${nAdd ? `<span class="tag sj-add" title="${nAdd} barang tambahan pada surat jalan ini">Tambahan +${nAdd}</span>` : ''}<span class="tag sjst${stCls(d, page, rv)}">${stText(d, page, rv)}</span>${pbt}</summary>
      <div class="sj-doc">${head(d, page)}<div class="tw"><table>${body}</table></div>${foot}</div></details>`;
  }

  // cari nomor surat jalan: "SJ/241226/NAJ/1A/001", sebagian ("241226", "NAJ/1A"), atau tanpa tanda garis / spasi ("sj241226naj1a001")
  const nrm = t => String(t || '').toLowerCase().replace(/[\s\-_.\/]+/g, '');
  const sjMatch = d => { if (!flt.q) return false; const q = flt.q.toLowerCase(), has = v => { const n = String(v || '').toLowerCase(); return n.includes(q) || (nrm(q) !== '' && nrm(n).includes(nrm(q))) }; return has(sjNo(d)) || has(d.old) };
  function passes(d) {
    if (flt.adm && d.adm !== flt.adm) return false;
    if (flt.th && String(d.tahap) !== flt.th) return false;
    if (flt.from && d.ts < new Date(flt.from).getTime()) return false;
    if (flt.to && d.ts > new Date(flt.to).getTime() + 59999) return false; // input hanya sampai menit
    if (flt.q && !sjMatch(d) && !rowsOf(d).some(r => ((r.prod || '') + ' ' + (r.vn || '')).toLowerCase().includes(flt.q.toLowerCase()))) return false
    return true;
  }
  function fillSel(id, vals, label, key) {
    const el = $('#' + id); if (!el) return; const k = vals.join('\u0001');
    if (el.dataset.k !== k) { const cur = flt[key]; el.innerHTML = `<option value="">${label}</option>` + vals.map(v => `<option value="${esc(v)}">${esc(v)}</option>`).join(''); el.dataset.k = k; el.value = vals.includes(cur) ? cur : '' }
    flt[key] = el.value;
  }
  function render(page) {
    const sec = $('#' + page); if (!sec) return;
    start(); build();
    const isGs = page === 'gs'; let list = docs;
    if (isGs) { // Gudang Sukses: tiap Picker yang submit = surat jalan sendiri (nomor sendiri), karena yang membawa & menyerahkannya ke Admin adalah Picker tsb
      gsDocs = []; docs.forEach(d => { if (d.pending) gsDocs.push(d); else d.subList.forEach(x => gsDocs.push(Object.assign({}, d, { subList: [x], keepAll: new Set(x.keep || []), pu: x.u, legacy: !!x.legacy, pr: x.pr || 0, prAt: x.prAt, pd: x.pd, pdAt: x.pdAt, pdBy: x.pdBy, dk: d.dk + '|' + x.u, no: x.no, f2: !!x.f2, old: x.old, hid: new Set(x.ids || d.ids || []) }))) }); list = gsDocs }
    if (isGs) {
      fillSel('gsAdm', [...new Set(gsDocs.map(d => d.adm).filter(Boolean))].sort((x, y) => coll.compare(x, y)), 'Semua admin', 'adm');
      fillSel('gsTh', [...new Set(gsDocs.map(d => String(d.tahap)))].sort((x, y) => x - y), 'Semua tahap', 'th');
      list = gsDocs.filter(passes);
      const inf = $('#gsFltInfo'); if (inf) inf.textContent = fltOn() ? `Filter aktif: ${list.length} surat jalan cocok (semua folder & tanggal).` : '';
    }
    $('#' + page + 'Tabs').innerHTML = ORDER.map(s => {
      const n = list.filter(d => d.src === s && (isGs || !d.mine)).length;
      // ikon merah = surat jalan baru HARI INI per Kode Barang yang belum pernah diklik. Picker Gudang: belum disubmit. Gudang Sukses: sudah disubmit Picker
      const nw = newCount(page, s);
      return `<button type="button" class="cftab${tab[page] === s ? ' on' : ''}" data-sjt="${esc(s)}">${esc(s)}${isGs ? `<span>${n}</span>` : ''}${nbdHtml(nw)}</button>`;
    }).join('');
    const today = dayWIB(Date.now()), mine = list.filter(d => d.src === tab[page]);
    const tdy = mine.filter(d => d.day === today).sort((a, b) => a.tahap - b.tahap || a.no - b.no);
    const oth = mine.filter(d => d.day !== today).sort((a, b) => b.day.localeCompare(a.day) || b.tahap - a.tahap || a.no - b.no);
    view[page] = seg[page] === 'today' ? tdy : oth;
    $('#' + page + 'Seg').innerHTML = [['today', 'Hari Ini', tdy.length], ['other', 'Tanggal Lain', oth.length]]
      .map(([k, t, n]) => `<button type="button" class="sj-sg${seg[page] === k ? ' on' : ''}" data-sjg="${k}">${t}<span>${n}</span></button>`).join('')
      + (isBoss() && view[page].length ? `<button type="button" class="btn ghost sj-delall" data-sjda="1">🗑 Hapus semua (${view[page].length})</button>` : '');
    let html = '';
    if (seg[page] === 'today') {
      if (!tdy.length) html = `<div class="empty">${isGs && fltOn() ? 'Tidak ada surat jalan hari ini yang cocok dengan filter' : 'Belum ada pengajuan hari ini'} di folder ${esc(tab[page])}.${oth.length ? ` Ada ${oth.length} surat jalan di tab <b>Tanggal Lain</b>.` : ''}</div>`;
      else html = `<div class="dayh">Hari ini · ${esc(fmt(Date.now()))} <span class="tag">${tdy.length} surat jalan</span></div>` + tdy.map(d => docHtml(d, page)).join('');
    } else if (!oth.length) html = `<div class="empty">${isGs && fltOn() ? 'Tidak ada surat jalan tanggal lain yang cocok dengan filter' : 'Belum ada surat jalan tanggal lain'} di folder ${esc(tab[page])}.${tdy.length ? ` Ada ${tdy.length} surat jalan di tab <b>Hari Ini</b>.` : ''}</div>`;
    else {
      const days = []; oth.forEach(d => { if (!days.includes(d.day)) days.push(d.day) });
      days.forEach(day => {
        const ds = oth.filter(d => d.day === day), k = page + 'day' + day, op = k in openD ? openD[k] : (isGs && fltOn());
        html += `<details class="yr" data-sk="${k}"${op ? ' open' : ''}><summary>${esc(fmt(day + 'T00:00:00'))} <span class="tag">${ds.length} surat jalan</span></summary>${ds.map(d => docHtml(d, page)).join('')}</details>`;
      });
    }
    $('#' + page + 'Body').innerHTML = html + trashHtml(page);
    convertOld();
  }
  // tombol Print di grup harian menu Pengajuan: kirim grup (tanggal + admin + kode + tahap) ke Picker Gudang sekaligus, agar tidak print cicil-cicil
  const sentKey = r => 'k' + hash(gOf(r));
  window.sjSent = r => { start(); return !!sent[sentKey(r)] || sjs.some(s => s.gk === gOf(r)) };
  window.sjSend = r => {
    start(); const key = sentKey(r), v = { ts: Date.now(), by: me ? me.name : '' }; sent[key] = v;
    if (db) return db.collection('sjs').doc('sent').set({ [key]: v }, { merge: true }); store.set('pp_sjsent', sent); return Promise.resolve();
  };
  const legacyCopy = (t, ok) => { const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(a); a.select(); try { document.execCommand('copy'); ok() } catch (e) { } a.remove() };
  const closeAll = page => Object.keys(openD).forEach(k => { if (k.indexOf(page) === 0 && k !== page + 'trash') delete openD[k] }); // semua surat jalan kembali tertutup
  window.sjCloseAll = closeAll; // dipanggil saat menu dibuka
  window.renderGs = () => render('gs');
  window.renderPk = () => render('pk');
  window.gsTabOf = t => tab[t] + ' · ' + (seg[t] === 'today' ? 'Hari Ini' : 'Tanggal Lain'); // dipakai pelacak posisi karyawan (Profil)

  /* ---------- aksi ---------- */
  const find = dk => docs.find(d => d.dk === dk) || gsDocs.find(d => d.dk === dk);
  const sending = new Set(); // cegah klik Submit ganda selama nomor diambil
  function submit(dk) {
    const d = find(dk); if (!d || !me || sending.has(dk)) return;
    const add = d.mine ? d.mine.pend : null; if (d.mine && !add.length) return; // sudah disubmit & tidak ada produk baru
    const u = uname(), rows = rowsOf(d), allIds = rows.map(r => r.id), now = Date.now();
    const rm = new Set(rmOf(d).filter(i => !d.mine || add.includes(i)));
    const keep = d.mine ? [...new Set(d.mine.keep.concat(add.filter(i => !rm.has(i))))].filter(i => allIds.includes(i)) : rows.filter(r => !rm.has(r.id)).map(r => r.id);
    if (!keep.length) return msg('#pkMsg', 'Tidak ada barang tersisa untuk disubmit.');
    const id = d.mine && d.mine.sid ? d.mine.sid : docId(d); let p;
    // submit tambahan: nomor surat jalan TETAP sama (induknya), isinya jadi semua barang (lama + baru); barang baru dicatat di "added" (tag kuning "Tambahan"); status print kembali ke "Menunggu di Print"
    if (d.mine) p = { id, subs: { [u]: { keep, ids: allIds, upAt: now, pr: 0, pd: false, pdAt: 0, deleted: false, added: [...new Set((d.mine.added || []).concat(add.filter(i => !rm.has(i))))] } } };
    else {
      const sub = { name: me.name || u, keep, ids: allIds, at: now, f2: true, deleted: false };
      p = d.id ? { id, subs: { [u]: sub } } // surat jalan sudah ada (disubmit Picker lain): hanya tambah hasil akun ini
        : { id, gk: d.gk, rev: d.rev, day: d.day, adm: d.adm, src: d.src, tahap: d.tahap, ts: d.ts, ids: allIds, items: rows.map(snap), subs: { [u]: sub } };
    }
    if (d.id && (d.newIds || []).length) { // pengajuan baru ikut masuk ke surat jalan; Picker lain yang datanya belum bercatat daftar barangnya dicatat dulu agar produk baru tetap berstatus baru bagi mereka
      const old = d.items ? d.items.map(it => it.id) : (d.ids || []);
      (d.subAll || []).forEach(x => { if (x.u !== u && !x.ids) p.subs[x.u] = { ids: old } });
      p.ids = allIds; p.items = rows.map(snap);
    }
    // submit baru mengambil nomor dulu; submit tambahan memakai nomor induk. delAt: surat jalan yang pernah dihapus mendapat nomor baru
    const prev = (sjs.find(x => x.id === id) || {}).subs, delAt = (prev && prev[u] && prev[u].delAt) || 0;
    const getNo = d.mine ? Promise.resolve(d.no) : takeNo(d.day, d.adm, id + '|' + u + '|' + delAt);
    sending.add(dk); if (!d.mine) { msg('#pkMsg', 'Mengambil nomor surat jalan…', true); render('pk') }
    getNo.then(n => {
      if (!d.mine) { p.subs[u].no = n; if (!d.id) p.no = n }
      const label = sjNo(Object.assign({}, d, { no: n, f2: d.mine ? d.f2 : true }));
      setDraft(dk, null);
      const saved = patch([p]); render('pk');
      return saved.then(() => msg('#pkMsg', label + (d.mine ? ' diperbarui dengan produk baru.' : ' berhasil disubmit.') + ' Status: Menunggu di Print (cetak di menu Gudang Sukses).', true));
    }).catch(e => {
      const t = 'Gagal submit (' + ((e && (e.code || e.message)) || '?') + '). Periksa koneksi lalu klik Submit lagi.';
      console.error('submit sj', e); msg('#pkMsg', t); toast(t, 8000);
    }).then(() => { sending.delete(dk); render('pk') });
  }
  // tanda hapus (surat jalan disembunyikan; data pengajuan tidak ikut terhapus)
  function tomb(d) {
    const t = { id: docId(d), deleted: true, delAt: Date.now(), delBy: me ? me.name : '' };
    return d.id ? t : Object.assign(t, { gk: d.gk, rev: d.rev, no: d.no, day: d.day, adm: d.adm, src: d.src, tahap: d.tahap, ts: d.ts, ids: d.ids, items: rowsOf(d).map(snap) });
  }
  // hapus: hanya surat jalan yang dipilih (hasil submit satu Picker) yang hilang; surat jalan Picker lain pada kelompok yang sama tetap ada
  const delU = d => d.pu ? (d.legacy ? null : d.pu) : (d.mine && !d.mine.legacy ? d.mine.u : null); // akun Picker pemilik surat jalan ini
  const delOk = d => !(d.hasSubs && !delU(d));
  const sidOf = d => { const u = delU(d), x = u ? (d.subList || []).find(y => y.u === u) : null; return (x && x.sid) || docId(d) };
  function delDocs(list, page) {
    if (!isBoss() || !list.length) return;
    const now = Date.now(), by = me ? me.name : '', seenK = new Set();
    list = list.filter(d => { if (!delOk(d)) return false; const k = sidOf(d) + '|' + (delU(d) || ''); if (seenK.has(k)) return false; seenK.add(k); return true });
    const hops = list.map(d => { const u = delU(d), b = { id: sidOf(d), day: d.day, adm: d.adm, src: d.src, tahap: d.tahap, no: d.no }; if (u) b.u = u;
      return logH('SURAT JALAN', 'hapus', sjNo(d) + ' · ' + (d.adm || '-') + ' · ' + d.src + ' · Tahap ' + d.tahap + ' · ' + rowsOf(d).length + ' barang' + (u ? ' · Picker ' + pname((d.subList || []).find(x => x.u === u) || { u }) : ''), [{ c: 'sjs', b, a: null }]) }); // tercatat di Riwayat
    const ps = []; list.forEach(d => { const u = delU(d); if (u) ps.push({ id: sidOf(d), subs: { [u]: { deleted: true, delAt: now, delBy: by } } }); else if ((d.srcs || []).length) d.srcs.forEach(x => ps.push({ id: x.id, deleted: true, delAt: now, delBy: by })); else ps.push(tomb(d)) });
    patch(ps).catch(() => alert('Gagal menghapus. Periksa koneksi lalu coba lagi.'));
    commit(hops);
    render(page);
  }
  // Print Done: tandai surat jalan sudah dicetak & sudah berbentuk fisik (header hijau; tersimpan di Firestore -> terlihat semua akun). Klik lagi untuk membatalkan.
  function printDone(d) {
    const v = d.pd ? { pd: false, pdAt: 0, pdBy: '' } : { pd: true, pdAt: Date.now(), pdBy: me ? me.name : '' };
    patch(stPatch(d, v)).catch(() => toast('Gagal menyimpan Print Done. Periksa koneksi lalu coba lagi.'));
    render('gs');
  }
  // Export surat jalan ke PDF / Excel: isinya sama dengan yang dicetak (baris abu-abu / disilang Picker tidak ikut)
  let exDk = '';
  function exData(d) {
    const all = rowsOf(d), nm = numOf(all), rows = all.filter(r => d.keepAll.has(r.id));
    return { no: sjNo(d), rows, info: [['No. Surat Jalan', sjNo(d)], ['Nama Admin', d.adm || '-'], ['Kode Barang', d.src], ['Tahap', 'Tahap ' + d.tahap]],
      cols: ['No.', 'Produk', 'Varian', 'Ada', 'Diminta'], body: rows.map(r => [nm.get(r.id), r.prod || '', r.vn || '-', Number(r.ada) || 0, Number(r.min) || 0]) };
  }
  function openExport(d) {
    exDk = d.dk; $('#sjxText').textContent = sjNo(d) + ' · ' + (d.adm || '-') + ' · Tahap ' + d.tahap + '. Pilih format file:'; $('#sjxmdl').hidden = false;
  }
  function exportExcel(d) {
    if (!window.XLSX) return alert('Library Excel gagal dimuat. Pastikan terhubung ke internet.');
    const X = exData(d), aoa = [['Surat Jalan Pengajuan Barang Online']].concat(X.info, [[], X.cols], X.body), ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 4 } }]; ws['!cols'] = [{ wch: 16 }, { wch: 40 }, { wch: 18 }, { wch: 8 }, { wch: 10 }];
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Surat Jalan'); XLSX.writeFile(wb, sjFile(d) + '.xlsx');
  }
  // Export PDF: tampilannya SAMA dengan Print A4 (kop, kotak Ada, Tertanda, pembagian lembar). Lembar yang sama dirender lalu dimasukkan ke halaman A4.
  function loadH2C() {
    return new Promise((ok, no) => {
      if (window.html2canvas) return ok();
      const sc = document.createElement('script'); sc.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js';
      sc.onload = () => ok(); sc.onerror = () => no(new Error('h2c')); document.head.appendChild(sc);
    });
  }
  function makePdf(d, src) {
    if (!window.jspdf) return Promise.reject(new Error('Library PDF gagal dimuat. Pastikan terhubung ke internet.'));
    return loadH2C().then(() => {
      const kit = sheetKit(d, src), f = kit.frame(), w = f.contentWindow;
      return new Promise(r => setTimeout(r, 350)).then(() => {
        kit.paginate(w.document);
        const fr = w.document.fonts && w.document.fonts.ready ? w.document.fonts.ready : Promise.resolve();
        return fr.then(() => {
          const secs = Array.from(w.document.querySelectorAll('section.pg')), doc = new jspdf.jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
          let p = Promise.resolve();
          secs.forEach((sec, k) => {
            p = p.then(() => window.html2canvas(sec, { scale: 3, backgroundColor: '#ffffff', useCORS: true, logging: false })).then(cv => {
              if (k) doc.addPage('a4', 'portrait');
              doc.addImage(cv.toDataURL('image/jpeg', 0.95), 'JPEG', 15, 16, 180, 262, undefined, 'FAST'); // margin sama dengan @page cetak (16mm atas, 15mm kiri/kanan)
            });
          });
          return p.then(() => { doc.save(sjFile(d) + '.pdf') });
        }).finally(() => f.remove());
      });
    });
  }
  function exportPdf(d) {
    toast('Menyiapkan PDF…');
    makePdf(d).catch(() => alert('Gagal membuat PDF. Pastikan terhubung ke internet lalu coba lagi.'));
  }
  // dipakai menu Upload Surat Jalan (uploadsj.js)
  window.sjMakePdf = makePdf; window.sjName = sjNo;
  window.sjTakeNo = (day, adm, key) => { start(); return takeNo(day, adm, key) };
  $('#sjxNo').onclick = () => { $('#sjxmdl').hidden = true };
  $('#sjxPdf').onclick = () => { const d = find(exDk); $('#sjxmdl').hidden = true; if (d) exportPdf(d) };
  $('#sjxXls').onclick = () => { const d = find(exDk); $('#sjxmdl').hidden = true; if (d) exportExcel(d) };

  // Print A4: barang diisi sebanyak mungkin ke satu lembar sampai tepat di atas "Tertanda"; sisanya baru pindah ke lembar berikutnya (diukur langsung di browser)
  function sheetKit(d, src) {
    const all = src || rowsOf(d), nm = numOf(all), rows = all.filter(r => d.keepAll.has(r.id)), now = Date.now(), box = '<i class="bx"></i>'.repeat(5); // baris abu-abu tidak dicetak
    const info = `<dl class="info"><div><dt>No. Surat Jalan</dt><dd>: ${esc(sjNo(d))}</dd></div><div><dt>Nama Admin</dt><dd>: ${esc(d.adm || '-')}</dd></div><div><dt>Kode Barang</dt><dd>: ${esc(d.src)}</dd></div><div><dt>Nama Picker</dt><dd>:</dd></div></dl>`; // Nama Picker dikosongkan (diisi manual setelah dicetak)
    const rowHtml = (r, n) => `<tr><td class="c">${n}</td><td>${esc(r.prod)}</td><td>${esc(r.vn || '-')}</td><td class="c ad">${box}<span class="sl">/</span><b>${NF(r.min)}</b></td></tr>`;
    const sheet = () => `<section class="pg"><div class="kop"><h1>Surat Jalan Pengajuan Barang Online</h1><div class="hal">Lembar 1 dari 99</div></div>
        ${info}<div class="th">Tahap ${d.tahap}</div>
        <table><thead><tr><th class="c" style="width:12mm">No.</th><th>Produk</th><th style="width:34mm">Varian</th><th class="c" style="width:62mm">Ada / Diminta</th></tr></thead><tbody></tbody></table>
        <div class="ttd"><p>Tertanda,</p>
          <div class="sg"><div><div class="role">Admin Online</div><div class="sp"></div><div class="ln"></div><div class="cap">Nama &amp; Tanda Tangan</div></div>
          <div><div class="role">Picker Gudang</div><div class="sp"></div><div class="ln"></div><div class="cap">Nama &amp; Tanda Tangan</div></div></div>
          <div class="ft">Dicetak ${esc(fmt(now))} ${hm(now)}</div></div></section>`;
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>${esc(sjFile(d))}</title><style>
      @page{size:A4;margin:16mm 15mm}*{box-sizing:border-box}
      @media screen{body{width:180mm}}
      body{font-family:"Times New Roman",Times,serif;color:#000;font-size:12pt;margin:0;line-height:1.35}
      .pg{height:262mm;display:flex;flex-direction:column;break-after:page;page-break-after:always;overflow:hidden}
      .pg:last-child{break-after:auto;page-break-after:auto}
      .kop{text-align:center;padding-bottom:8px;margin-bottom:14px;border-bottom:3px double #000}
      h1{font-size:15pt;margin:0;letter-spacing:.6px;text-transform:uppercase}.hal{font-size:10pt;margin-top:3px;color:#333}
      .info{margin:0 0 10px}.info div{display:flex;margin:2px 0}.info dt{width:135px;font-weight:700}.info dd{margin:0}
      .th{font-size:12.5pt;font-weight:700;margin:12px 0 6px}
      table{width:100%;border-collapse:collapse}th,td{border:1px solid #000;padding:6px 8px;font-size:11pt;text-align:left;vertical-align:middle}
      th{background:#e9e9e9;text-transform:uppercase;font-size:10pt;letter-spacing:.3px}
      .c{text-align:center}tr.g td{background:#e2e2e2;color:#7a7a7a}tr{page-break-inside:avoid}
      td.ad{white-space:nowrap}.bx{display:inline-block;width:5.2mm;height:5.2mm;border:1px solid #000;margin-right:1.4mm;vertical-align:middle;background:#fff}
      .ad .sl{margin:0 2.2mm 0 .6mm;vertical-align:middle}.ad b{display:inline-block;min-width:9mm;text-align:left;vertical-align:middle;font-weight:700}
      .note{margin-top:8px;font-size:9.5pt;color:#555}
      .ttd{margin-top:auto;padding-top:14px}.ttd p{margin:0 0 6px}
      .sg{display:flex;justify-content:space-between;gap:20mm}.sg>div{flex:1;text-align:center}
      .sg .role{font-weight:700}.sg .sp{height:24mm}
      .sg .ln{border-top:1px solid #000;margin:0 6mm}.sg .cap{font-size:9.5pt;color:#444;margin-top:3px}
      .ft{margin-top:12px;font-size:9pt;color:#666;text-align:right}</style></head><body></body></html>`;
    const paginate = doc => { // isi baris satu per satu; kalau lembar meluber (menimpa area Tertanda) baris itu dipindah ke lembar berikutnya
      let i = 0; const secs = [];
      while (i < rows.length) {
        doc.body.insertAdjacentHTML('beforeend', sheet()); const sec = doc.body.lastElementChild, tb = sec.querySelector('tbody'); let n = 0;
        while (i < rows.length) {
          tb.insertAdjacentHTML('beforeend', rowHtml(rows[i], nm.get(rows[i].id)));
          if (sec.scrollHeight > sec.clientHeight + 1 && n > 0) { tb.lastElementChild.remove(); break }
          i++; n++;
        }
        secs.push(sec);
      }
      secs.forEach((sec, k) => { const h = sec.querySelector('.hal'); if (secs.length > 1) h.textContent = 'Lembar ' + (k + 1) + ' dari ' + secs.length; else h.remove() });
    };
    const frame = () => { const f = document.createElement('iframe'); f.setAttribute('aria-hidden', 'true'); f.style.cssText = 'position:fixed;left:-10000px;top:0;width:210mm;height:297mm;border:0'; // lebar A4 agar pengukuran baris sama dengan hasil cetak
      document.body.appendChild(f); const w = f.contentWindow; w.document.open(); w.document.write(html); w.document.close(); return f };
    return { frame, paginate, now };
  }
  let printAt = 0;
  function printDoc(d) {
    // di laptop pratinjau cetak butuh beberapa detik dan halaman cetak harus tetap ada selama pratinjau terbuka (bisa diubah ukuran/margin):
    // halaman cetak TIDAK lagi dihapus 3 detik setelah print(), tapi menunggu pratinjau ditutup (afterprint); klik ganda dicegah
    if (Date.now() - printAt < 8000) return toast('Pratinjau cetak sedang disiapkan, mohon tunggu sebentar…');
    printAt = Date.now(); toast('Menyiapkan pratinjau cetak… (di laptop bisa beberapa detik)', 4000);
    const kit = sheetKit(d), f = kit.frame(), w = f.contentWindow; let gone = false;
    const title = document.title; document.title = sjFile(d); // nama default bila "Simpan sebagai PDF"
    const done = () => { if (gone) return; gone = true; printAt = 0; document.title = title; setTimeout(() => f.remove(), 800) };
    try { w.addEventListener('afterprint', done) } catch (e) { }
    setTimeout(done, 5 * 60000); // cadangan bila browser tidak memanggil afterprint
    const fail = () => { alert('Browser tidak bisa mencetak dari halaman ini. Gunakan Export → PDF lalu cetak file PDF-nya.'); done() };
    const go = () => { try { kit.paginate(w.document); w.focus(); requestAnimationFrame(() => setTimeout(() => { try { w.print() } catch (e) { fail() } }, 150)) } catch (e) { fail() } };
    setTimeout(() => { const fr = w.document.fonts && w.document.fonts.ready ? w.document.fonts.ready : Promise.resolve(); fr.then(go, go) }, 350);
    patch(stPatch(d, { pr: (d.pr || 0) + 1, prAt: kit.now, prBy: me ? me.name : '' }));
  }

  ['gs', 'pk'].forEach(page => {
    const sec = $('#' + page); if (!sec) return;
    sec.addEventListener('toggle', e => { const k = e.target.dataset && e.target.dataset.sk; if (k) openD[k] = e.target.open }, true);
    sec.addEventListener('click', e => {
      const cp = e.target.closest('[data-sjcp]');
      if (cp) { e.preventDefault(); const t = cp.dataset.sjcp, ok = () => toast('Nomor ' + t + ' disalin'); try { navigator.clipboard.writeText(t).then(ok, () => legacyCopy(t, ok)) } catch (er) { legacyCopy(t, ok) } return }
      const pbn = e.target.closest('[data-sjpd],[data-sjpr],[data-sjex],[data-sjd],.sj-no'); if (pbn) e.preventDefault(); // tombol di head surat jalan: jangan ikut membuka / menutup surat jalan
      const sm = e.target.closest('details.sj > summary'); if (sm && !pbn) markSeen(page, sm.parentElement.dataset.sjk); // klik file -> ikon merahnya berkurang
      const t = e.target.closest('[data-sjt]'); if (t) { tab[page] = t.dataset.sjt; closeAll(page); render(page); return }
      const sg = e.target.closest('[data-sjg]'); if (sg) { seg[page] = sg.dataset.sjg; closeAll(page); render(page); return }
      const x = e.target.closest('[data-sjx]');
      if (x) { const dk = x.dataset.sjx, id = x.dataset.id; askYN('Yakin menghilangkan barang ini dari daftar?', () => { const dd_ = find(dk); if (!dd_) return; const l = rmOf(dd_); if (!l.includes(id)) setDraft(dk, l.concat(id)); render('pk') }); return }
      const rs = e.target.closest('[data-sjrs]'); if (rs) { setDraft(rs.dataset.sjrs, []); render('pk'); return }
      const vb = e.target.closest('[data-sjv]'); if (vb) { const dv = find(vb.dataset.sjv); if (dv) setDraft(dv.dk, rmOf(dv).filter(i => i !== vb.dataset.id)); render('pk'); return }
      const qb = e.target.closest('[data-sjq]'); if (qb) { openQ[qb.dataset.sjq] = !openQ[qb.dataset.sjq]; render('gs'); return }
      const dd = e.target.closest('[data-sjd]');
      if (dd) { const d = find(dd.dataset.sjd); if (d) askYN('Hapus surat jalan ' + sjNo(d) + ' (' + (d.adm || '-') + ', Tahap ' + d.tahap + ')? Surat jalan Picker lain pada kelompok yang sama tidak ikut terhapus. Data di menu Pengajuan tidak ikut terhapus; barangnya akan muncul lagi sebagai surat jalan baru di Picker Gudang. Surat jalan masuk menu Riwayat dan bisa dipulihkan dari sana.', () => delDocs([d], page)); return }
      const da = e.target.closest('[data-sjda]');
      if (da) { const l = view[page].slice(); askYN('Hapus SEMUA ' + l.length + ' surat jalan yang sedang tampil (folder ' + tab[page] + ', ' + (seg[page] === 'today' ? 'Hari Ini' : 'Tanggal Lain') + (page === 'gs' && fltOn() ? ', sesuai filter' : '') + ')? Data di menu Pengajuan tidak ikut terhapus.', () => delDocs(l, page)); return }
      const rr = e.target.closest('[data-sjr]'); if (rr) { restore([rr.dataset.sjr]).then(() => render(page)); render(page); return }
      const ra = e.target.closest('[data-sjrall]'); if (ra) { askYN('Pulihkan semua surat jalan yang terhapus?', () => restore(delList().map(x => x.s.id)).then(() => render(page))); return }
      const sb = e.target.closest('[data-sjsub]'); if (sb) { submit(sb.dataset.sjsub); return }
      const pdb = e.target.closest('[data-sjpd]'); if (pdb) { const d = find(pdb.dataset.sjpd); if (d && !d.pending) printDone(d); return }
      const ex = e.target.closest('[data-sjex]'); if (ex) { const d = find(ex.dataset.sjex); if (d && !d.pending) openExport(d); return }
      const pr = e.target.closest('[data-sjpr]'); if (pr) { const d = find(pr.dataset.sjpr); if (d && !d.pending) printDoc(d) }
    });
  });
  // filter Gudang Sukses
  const on = (id, ev, fn) => { const el = $('#' + id); if (el) el.addEventListener(ev, fn) };
  let qT; on('gsQ', 'input', e => { clearTimeout(qT); qT = setTimeout(() => { flt.q = e.target.value.trim(); render('gs') }, 150) });
  // tanggal + jam 24 jam (kolom jam HH:MM, sama seperti menu Pengajuan dll)
  const setDT = () => { flt.from = dtVal('#gsFrom', false); flt.to = dtVal('#gsTo', true); render('gs') };
  ['gsFromD', 'gsFromT', 'gsToD', 'gsToT'].forEach(id => { on(id, 'change', setDT); on(id, 'input', e => { if (id.endsWith('T') && e.target.value.length === 5) setDT() }) });
  on('gsAdm', 'change', e => { flt.adm = e.target.value; render('gs') });
  on('gsTh', 'change', e => { flt.th = e.target.value; render('gs') });
  on('gsReset', 'click', () => { Object.keys(flt).forEach(k => flt[k] = ''); ['gsQ', 'gsFromD', 'gsFromT', 'gsToD', 'gsToT', 'gsAdm', 'gsTh'].forEach(id => { const el = $('#' + id); if (el) el.value = '' }); render('gs') });
  start();
})();