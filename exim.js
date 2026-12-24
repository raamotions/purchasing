/* Download data tiap menu (PDF / Excel) + Upload & Gabung (khusus akun Dev, tampil di Data LAMA)
   - File membawa data mentah (Excel: sheet "_DATA"; PDF: ditempel di akhir file) sehingga bisa diupload kembali persis.
     Yang dibaca saat upload adalah data mentah itu, bukan tabel yang terlihat.
   - Upload tidak pernah menghapus: data baru ditambahkan, data dengan ID sama mengikuti isi file. Sebelum menulis, data yang akan tertimpa di-backup otomatis.
   - Akun & kata sandi (koleksi "admins") tidak ikut diexport / diimport. */
(function () {
  'use strict';
  const MARK = '\n%PPDATA%';
  const SJ = ['requests', 'sjs', 'sjup'];
  const MENUS = {
    pg: ['requests'], in: ['records', 'requests'], pu: ['records'], pr: ['products'], gd: ['pstock'],
    rt: ['returns'], bd: ['returns'], br: ['rgoods'], cf: ['codfail', 'settings:cfdata'],
    scn: ['scans'], sc: ['scans'], dj: ['sales'], hg: ['hitrec', 'settings:hitung'],
    dl: ['downloads'], rw: ['hlog'], hs: ['downloads', 'hlog'], gs: SJ, pk: SJ, us: SJ, sq: ['secemp', 'seclog']
  };
  const ALLOWED = new Set([].concat(...Object.values(MENUS)).map(c => c.split(':')[0]).concat('photos'));
  const DATED = ['requests', 'records', 'hlog', 'sales', 'sjs', 'sjup', 'returns', 'scans', 'downloads', 'codfail', 'seclog']; // hanya koleksi ini yang disaring tanggal; lainnya selalu diambil semua
  const SETTINGS_OK = ['cfdata', 'hitung'];
  const LABEL = { ts: 'Tanggal', adm: 'Admin', name: 'Nama', prod: 'Produk', vn: 'Varian', min: 'Diminta', ada: 'Ada', src: 'Asal', tahap: 'Tahap', resi: 'No. Resi', toko: 'Toko', sku: 'SKU', variants: 'Varian', qty: 'Qty' };
  const HIDE = ['id', 'pid', 'pids', 'vc', 'rid', 'gk'];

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

  // Data Scanner disimpan per tumpukan (beberapa resi dalam satu dokumen) dengan ID per hari, jadi digabung per resi, bukan per dokumen
  function mergeScans(old, inc) {
    const out = JSON.parse(JSON.stringify(old)), where = new Map(), changed = new Set(), st = { add: 0, upd: 0, same: 0 };
    Object.entries(out).forEach(([id, d]) => (d.r || []).forEach((r, i) => where.set(String(r), [id, i])));
    Object.values(inc).forEach(d => (d.r || []).forEach((r, i) => {
      const t = (d.t || [])[i], p = (d.p || [])[i], e = (d.e || [])[i], hit = where.get(String(r));
      if (hit) {
        const x = out[hit[0]], j = hit[1];
        if (stable([x.t[j], x.p[j], x.e[j]]) === stable([t, p, e])) { st.same++; return }
        x.t[j] = t; x.p[j] = p; x.e[j] = e; changed.add(hit[0]); st.upd++; return;
      }
      const day = d.day; let n = 0, id = 'sc_' + day + '_0';
      while (out[id] && (out[id].r || []).length >= 4000) id = 'sc_' + day + '_' + (++n);
      const x = out[id] || (out[id] = { id, day, ts: t, n: 0, r: [], t: [], p: [], e: [], adm: d.adm || '' });
      ['t', 'p', 'e'].forEach(k => { x[k] = x[k] || [] });
      x.r.push(r); x.t.push(t); x.p.push(p); x.e.push(e); x.n = x.r.length; where.set(String(r), [id, x.r.length - 1]); changed.add(id); st.add++;
    }));
    changed.forEach(id => { out[id].ts = Math.min(...out[id].t) });
    return { out, changed: [...changed], st };
  }

  const rows = async q => Object.fromEntries((await q.get()).docs.map(d => [d.id, d.data()]));
  const each = async (list, fn) => { for (let i = 0; i < list.length; i += 25) await Promise.all(list.slice(i, i + 25).map(fn)) };

  async function collect(menu, from, to) {
    const data = {};
    for (const spec of MENUS[menu]) {
      const [c, only] = spec.split(':'), col = db.collection(c);
      if (only) { const d = await col.doc(only).get(); if (d.exists) (data[c] = data[c] || {})[only] = d.data(); continue }
      let q = col;
      if (DATED.includes(c)) { if (from) q = q.where('ts', '>=', from); if (to) q = q.where('ts', '<=', to) }
      data[c] = await rows(q);
      if (c === 'sjs' && (from || to)) for (const x of ['sent', 'seen']) { const d = await col.doc(x).get(); if (d.exists) data[c][x] = d.data() }
    }
    const pids = new Set();
    ['records', 'hlog'].forEach(c => Object.values(data[c] || {}).forEach(r => (r.pids || (r.pid ? [r.pid] : [])).forEach(p => pids.add(p))));
    if (pids.size) { data.photos = {}; await each([...pids], async p => { const d = await db.collection('photos').doc(p).get(); if (d.exists) data.photos[p] = d.data() }) }
    return { app: 'purchase-eko', v: 1, from: PROJ, menu, at: Date.now(), data };
  }

  async function plan(P) {
    if (!P || P.app !== 'purchase-eko' || !isObj(P.data)) throw new Error('File ini bukan hasil tombol Download Data.');
    const writes = [], backup = {}, stat = {}; let warn = [];
    for (const c of Object.keys(P.data)) {
      if (!ALLOWED.has(c) && c !== 'settings') continue;
      if (c === 'scans') {
        const old = await rows(db.collection(c)), M = mergeScans(old, P.data[c]); stat[c] = M.st;
        M.changed.forEach(id => { writes.push([c, id, M.out[id]]); if (old[id]) (backup[c] = backup[c] || {})[id] = old[id] });
        continue;
      }
      const inc = P.data[c], col = db.collection(c), st = stat[c] = { add: 0, upd: 0, same: 0 };
      const ids = Object.keys(inc).filter(id => c !== 'settings' || SETTINGS_OK.includes(id));
      let old = {}, byName = null;
      if (c === 'products' || c === 'sjs') old = await rows(col);
      else await each(ids, async id => { const d = await col.doc(id).get(); if (d.exists) old[id] = d.data() });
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
  window.exim = { collect, plan, apply, mergeDoc, clashes };
  if (typeof document === 'undefined') return;

  /* ---------- file ---------- */
  const show = (k, v) => v == null ? '' : k === 'ts' || (/(At|Ts)$/.test(k) && v > 1e12) ? new Date(v).toLocaleString('id-ID') : typeof v === 'object' ? JSON.stringify(v).slice(0, 300) : v;
  function table(docs) {
    const list = Object.values(docs).sort((a, b) => (a.ts || 0) - (b.ts || 0));
    const keys = [...new Set([].concat(...list.map(Object.keys)))].filter(k => !HIDE.includes(k)).sort((a, b) => (b === 'ts') - (a === 'ts'));
    return { head: keys.map(k => LABEL[k] || k), body: list.map(r => keys.map(k => show(k, r[k]))) };
  }
  const stamp = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return p(d.getDate()) + p(d.getMonth() + 1) + String(d.getFullYear()).slice(2) + '-' + p(d.getHours()) + p(d.getMinutes()) };
  const fname = (P, ext, tag) => (tag || 'DATA') + '-' + String(PAGES[P.menu] || (P.menu === 'us' ? 'Upload SJ' : P.menu)).replace(/[^\w]+/g, '_') + '-' + P.from.toUpperCase() + '-' + stamp() + '.' + ext;

  function saveExcel(P, tag) {
    if (!window.XLSX) throw new Error('Library Excel gagal dimuat.');
    const wb = XLSX.utils.book_new();
    Object.entries(P.data).filter(([c]) => c !== 'photos').forEach(([c, docs]) => {
      const t = table(docs), cut = v => typeof v === 'string' ? v.slice(0, 32000) : v;
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([t.head].concat(t.body.map(r => r.map(cut)))), c.slice(0, 31));
    });
    const json = JSON.stringify(P), chunks = []; for (let i = 0; i < json.length; i += 30000) chunks.push([json.slice(i, i + 30000)]);
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(chunks), '_DATA');
    XLSX.writeFile(wb, fname(P, 'xlsx', tag), { compression: true });
  }
  function savePdf(P) {
    if (!window.jspdf) throw new Error('Library PDF gagal dimuat.');
    const doc = new jspdf.jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' }); let first = true;
    Object.entries(P.data).filter(([c]) => c !== 'photos').forEach(([c, docs]) => {
      if (!first) doc.addPage(); first = false;
      const t = table(docs);
      doc.setFontSize(12); doc.text((PAGES[P.menu] || 'Upload Surat Jalan') + ' - ' + c + ' (Data ' + P.from.toUpperCase() + ', ' + t.body.length + ' data)', 10, 10);
      // kolom dibatasi 10 agar terbaca; data lengkap tetap tersimpan di dalam file
      doc.autoTable({ startY: 14, head: [t.head.slice(0, 10)], body: t.body.map(r => r.slice(0, 10).map(v => String(v).slice(0, 120))), styles: { fontSize: 7, overflow: 'linebreak' }, margin: { left: 10, right: 10 } });
    });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([doc.output('arraybuffer'), MARK, JSON.stringify(P)], { type: 'application/pdf' }));
    a.download = fname(P, 'pdf'); document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000);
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
    modal.querySelector('[data-y]').onclick = () => { fn(modal); modal.hidden = true };
  }
  function download(menu, type) {
    ask(`<h3>Download ${type === 'pdf' ? 'PDF' : 'Excel'}</h3><p class="hint">Kosongkan tanggal untuk mengambil semua data. Rentang tanggal lebih hemat kuota Firebase.</p>
      <p><label>Dari <input type="date" data-a></label></p><p><label>Sampai <input type="date" data-b></label></p>`, 'Download', m => {
      const a = m.querySelector('[data-a]').value, b = m.querySelector('[data-b]').value;
      run('Menyiapkan file…', async () => {
        const P = await collect(menu, a ? new Date(a + 'T00:00:00').getTime() : 0, b ? new Date(b + 'T23:59:59.999').getTime() : 0);
        type === 'pdf' ? savePdf(P) : saveExcel(P); toast('File diunduh.');
      });
    });
  }
  const picker = document.createElement('input'); picker.type = 'file'; picker.accept = '.pdf,.xlsx'; picker.multiple = true; picker.hidden = true; document.body.appendChild(picker);
  picker.onchange = () => {
    const files = [...picker.files]; picker.value = ''; if (!files.length || !isDev() || PROJ !== 'lama') return;
    let i = 0;
    const next = () => { const f = files[i++]; if (!f) return; run('Membaca ' + f.name + '…', async () => {
      const P = await readFile(f), X = await plan(P);
      if (!X.writes.length) { toast(f.name + ': semua data sudah sama, tidak ada yang diubah.'); setTimeout(next, 1500); return }
      const lines = Object.entries(X.stat).map(([c, s]) => `<li><b>${esc(c)}</b>: ${s.add} baru, ${s.upd} diperbarui, ${s.same} sama</li>`).join('');
      toast('Periksa ringkasan sebelum digabung.');
      ask(`<h3>Gabung ke Data LAMA?</h3><p>${esc(f.name)} (asal: Data ${esc(String(P.from).toUpperCase())})</p><ul>${lines}</ul>
        ${X.warn.length ? `<p class="hint" style="color:#c0392b"><b>Peringatan: ${X.warn.length} nomor surat jalan kembar</b> (tanggal, admin, urut): ${esc(X.warn.slice(0, 8).join('; '))}</p>` : ''}
        <p class="hint">Data yang akan tertimpa di-backup otomatis ke file Excel.</p>`, 'Gabungkan', () => run('Menggabungkan data…', async () => {
        if (Object.keys(X.backup).length) saveExcel({ app: 'purchase-eko', v: 1, from: 'lama', menu: P.menu, at: Date.now(), data: X.backup }, 'BACKUP');
        await apply(X.writes); toast(X.writes.length + ' data berhasil digabung.'); setTimeout(next, 1500);
      }));
    }) };
    next();
  };

  const bars = [];
  Object.keys(MENUS).forEach(k => {
    const sec = document.getElementById(k); if (!sec) return;
    const bar = document.createElement('div'); bar.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;margin:0 0 10px';
    bar.innerHTML = '<button type="button" class="btn ghost sm" data-d="pdf">⬇ Data PDF</button><button type="button" class="btn ghost sm" data-d="xlsx">⬇ Data Excel</button><button type="button" class="btn sm" data-up hidden>⬆ Upload &amp; Gabung</button>';
    bar.onclick = e => { const d = e.target.closest('[data-d]'); if (d) download(k, d.dataset.d); else if (e.target.closest('[data-up]') && isDev()) picker.click() };
    sec.prepend(bar); bars.push(bar);
  });
  const sync = () => bars.forEach(b => { b.style.display = me ? 'flex' : 'none'; b.querySelector('[data-up]').hidden = !(PROJ === 'lama' && isDev()) });
  sync(); setInterval(sync, 1000);
})();
