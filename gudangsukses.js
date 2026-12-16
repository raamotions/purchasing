/* Gudang Sukses & Picker Gudang
   - Pengajuan karyawan otomatis menjadi Surat Jalan per (tanggal, nama admin, kode asal, tahap), masuk ke folder Kode A / Kode B / Kode AG / Aling / Kode BG
   - Picker Gudang: hapus barang yang tidak ada (tombol X + konfirmasi), lalu Submit -> status "Menunggu di Print"
   - Gudang Sukses: semua barang tampil, yang tidak ada di hasil Picker berwarna abu-abu, tombol Print (A4) muncul setelah Picker submit
   - Data surat jalan yang sudah disubmit disimpan di koleksi Firestore "sjs" (mode lokal: localStorage "pp_sjs") */
(function () {
  const ORDER = ['Kode A', 'Kode B', 'Kode AG', 'Aling', 'Kode BG'];
  const LK = 'pp_sjs', DK = 'pp_pkdraft', SEP = '\t';
  let sjs = [], started = false, docs = [], draft = store.get(DK, {}), openD = {};
  const tab = { gs: ORDER[0], pk: ORDER[0] };
  const p3 = n => String(n).padStart(3, '0');
  const coll = new Intl.Collator('id');
  const sjNo = d => 'SJ-' + d.day.slice(8, 10) + d.day.slice(5, 7) + d.day.slice(0, 4) + '-' + d.tahap + '-' + p3(d.no);
  const dKey = d => d.gk + '#' + d.rev;
  const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; return h.toString(36) };

  function start() {
    if (started) return; started = true;
    if (!db) { sjs = store.get(LK, []); return }
    db.collection('sjs').onSnapshot(s => { sjs = s.docs.map(d => d.data()); if (window.refreshSoon) refreshSoon() },
      e => console.warn('sjs', e.code || e.message));
  }
  function save(d) {
    const i = sjs.findIndex(x => x.id === d.id); if (i < 0) sjs.push(d); else sjs[i] = d;
    return db ? commit([['sjs', 'set', d]]) : store.set(LK, sjs);
  }

  /* ---------- susun daftar surat jalan dari pengajuan + hasil submit Picker ---------- */
  function build() {
    const byG = {};
    reqs.forEach(r => {
      if (!ORDER.includes(r.src)) return;
      const k = [dayWIB(r.ts), r.adm || '', r.src, Number(r.tahap) || 1].join(SEP);
      (byG[k] = byG[k] || []).push(r);
    });
    const sub = {}; sjs.forEach(s => (sub[s.gk] = sub[s.gk] || []).push(s));
    const out = [];
    sjs.forEach(s => out.push(Object.assign({}, s, { pending: false, dk: dKey(s) })));
    Object.keys(byG).forEach(gk => {
      const used = new Set(); (sub[gk] || []).forEach(s => (s.ids || []).forEach(i => used.add(i)));
      const rest = byG[gk].filter(r => !used.has(r.id)); if (!rest.length) return;
      const [day, adm, src, th] = gk.split(SEP), rev = (sub[gk] || []).length + 1;
      const d = { gk, rev, day, adm, src, tahap: +th, pending: true, ts: Math.min.apply(null, rest.map(r => r.ts)), ids: rest.map(r => r.id) };
      d.dk = dKey(d); out.push(d);
    });
    // nomor urut (001, 002, ...) per tanggal + tahap; yang sudah disubmit nomornya tetap, yang belum mengisi nomor kosong terkecil
    const g = {}; out.forEach(d => (g[d.day + SEP + d.tahap] = g[d.day + SEP + d.tahap] || []).push(d));
    Object.values(g).forEach(l => {
      const used = new Set(l.filter(d => !d.pending).map(d => d.no)); let n = 1;
      l.filter(d => d.pending).sort((a, b) => a.ts - b.ts || (a.adm + a.src).localeCompare(b.adm + b.src)).forEach(d => { while (used.has(n)) n++; d.no = n; used.add(n) });
    });
    docs = out;
  }
  // baris barang suatu surat jalan (Ada/Diminta selalu diambil terbaru dari data pengajuan)
  function rowsOf(d) {
    const live = id => reqs.find(r => r.id === id);
    let rows;
    if (d.pending) rows = d.ids.map(id => live(id)).filter(Boolean).map(r => ({ id: r.id, prod: r.prod, vn: r.vn, vc: r.vc, min: r.min, ada: r.ada || 0 }));
    else rows = (d.items || []).map(it => { const r = live(it.id); return { id: it.id, prod: it.prod, vn: it.vn, vc: it.vc, min: r ? r.min : it.min, ada: r ? (r.ada || 0) : 0 } });
    return rows.sort((a, b) => coll.compare(a.prod || '', b.prod || '') || coll.compare(a.vn || '', b.vn || ''));
  }
  const stText = (d, page) => d.pending ? (page === 'pk' ? 'Belum disubmit' : 'Menunggu Picker') : d.pr ? 'Sudah di Print' : 'Menunggu di Print';
  const stCls = d => d.pending ? '' : d.pr ? ' ok' : ' wait';

  /* ---------- tampilan ---------- */
  const varCell = r => r.vn ? `<span class="sj-sw" style="background:${esc(r.vc || '#9aa3b2')}"></span>${esc(r.vn)}` : '<span class="sj-none">-</span>';
  const head = d => `<div class="sj-hd"><div class="sj-t">SURAT JALAN PENGAJUAN BARANG ONLINE</div>
      <dl><div><dt>No. Surat Jalan</dt><dd>: ${esc(sjNo(d))}</dd></div><div><dt>Nama Admin</dt><dd>: ${esc(d.adm || '-')}</dd></div><div><dt>Kode Barang</dt><dd>: ${esc(d.src)}</dd></div></dl>
      <div class="sj-th">Tahap ${d.tahap}</div></div>`;

  function docHtml(d, page) {
    const rows = rowsOf(d), kept = new Set(d.pending ? [] : d.keep || []), rm = new Set(d.pending ? draft[d.dk] || [] : []);
    let body, foot = '';
    if (page === 'pk') {
      const show = d.pending ? rows.filter(r => !rm.has(r.id)) : rows.filter(r => kept.has(r.id));
      body = `<thead><tr><th>No.</th><th>Produk</th><th>Varian</th><th>Ada/Diminta</th>${d.pending ? '<th class="sj-x"></th>' : ''}</tr></thead><tbody>` +
        (show.length ? show.map((r, i) => `<tr><td>${i + 1}</td><td>${esc(r.prod)}</td><td>${varCell(r)}</td><td><span class="sj-blank"></span> / ${NF(r.min)}</td>${d.pending ? `<td class="sj-x"><button type="button" class="sj-xb" data-sjx="${esc(d.dk)}" data-id="${esc(r.id)}" title="Hilangkan dari daftar" aria-label="Hilangkan dari daftar">✕</button></td>` : ''}</tr>`).join('')
          : `<tr><td colspan="5" class="sj-none" style="text-align:center">Semua barang sudah dihilangkan dari daftar.</td></tr>`) + '</tbody>';
      if (d.pending) foot = `<div class="sj-ft">${rm.size ? `<button type="button" class="lnk" data-sjrs="${esc(d.dk)}">Kembalikan ${rm.size} barang yang dihilangkan</button>` : '<span></span>'}<button type="button" class="btn" data-sjsub="${esc(d.dk)}"${show.length ? '' : ' disabled'}>Submit</button></div>`;
      else foot = `<div class="sj-ft"><span class="sj-info">Disubmit ${esc(fmt(d.subAt))} ${hm(d.subAt)}${d.subBy ? ' oleh ' + esc(d.subBy) : ''}. Cetak di menu Gudang Sukses.</span></div>`;
    } else {
      body = `<thead><tr><th>No.</th><th>Produk</th><th>Varian</th><th>Ada/Diminta</th></tr></thead><tbody>` +
        rows.map((r, i) => `<tr${!d.pending && !kept.has(r.id) ? ' class="sj-gray"' : ''}><td>${i + 1}</td><td>${esc(r.prod)}</td><td>${varCell(r)}</td><td>${NF(r.ada)}/${NF(r.min)}</td></tr>`).join('') + '</tbody>';
      foot = d.pending ? '<div class="sj-ft"><span class="sj-info">Menunggu hasil submit dari Picker Gudang. Tombol Print muncul setelah Picker submit.</span></div>'
        : `<div class="sj-ft"><span class="sj-info">${d.pr ? 'Dicetak ' + d.pr + '×, terakhir ' + esc(fmt(d.prAt)) + ' ' + hm(d.prAt) + '. ' : ''}Baris abu-abu = tidak ada di hasil Picker.</span><button type="button" class="btn" data-sjpr="${esc(d.dk)}">🖨 ${d.pr ? 'Print Ulang' : 'Print'} (A4)</button></div>`;
    }
    const k = page + d.dk, op = k in openD ? openD[k] : d.pending || d.day === dayWIB(Date.now());
    return `<details class="sj" data-sk="${esc(k)}"${op ? ' open' : ''}><summary><b>${esc(sjNo(d))}</b><span>${esc(d.adm || '-')} · Tahap ${d.tahap}</span><span class="tag sjst${stCls(d)}">${stText(d, page)}</span></summary>
      <div class="sj-doc">${head(d)}<div class="tw"><table>${body}</table></div>${foot}</div></details>`;
  }

  function render(page) {
    const sec = $('#' + page); if (!sec) return;
    start(); build();
    const list = docs;
    $('#' + page + 'Tabs').innerHTML = ORDER.map(s => {
      const n = list.filter(d => d.src === s && (page === 'pk' ? d.pending : true)).length;
      return `<button type="button" class="cftab${tab[page] === s ? ' on' : ''}" data-sjt="${esc(s)}">${esc(s)}<span>${n}</span></button>`;
    }).join('');
    const mine = list.filter(d => d.src === tab[page]).sort((a, b) => b.day.localeCompare(a.day) || b.tahap - a.tahap || a.no - b.no);
    const today = dayWIB(Date.now()), days = []; mine.forEach(d => { if (!days.includes(d.day)) days.push(d.day) });
    let html = '';
    if (!mine.length) html = `<div class="empty">Belum ada surat jalan di folder ${esc(tab[page])}. Surat jalan muncul otomatis dari menu Pengajuan.</div>`;
    days.forEach(day => {
      const ds = mine.filter(d => d.day === day), inner = ds.map(d => docHtml(d, page)).join('');
      if (day === today) html += `<div class="dayh">Hari ini <span class="tag">${ds.length} surat jalan</span></div>${inner}`;
      else { const k = page + 'day' + day, op = k in openD ? openD[k] : false; html += `<details class="yr" data-sk="${k}"${op ? ' open' : ''}><summary>${esc(fmt(day + 'T00:00:00'))} <span class="tag">${ds.length} surat jalan</span></summary>${inner}</details>` }
    });
    $('#' + page + 'Body').innerHTML = html;
  }
  window.renderGs = () => render('gs');
  window.renderPk = () => render('pk');
  window.gsTabOf = t => tab[t]; // dipakai pelacak posisi karyawan (Profil)

  /* ---------- aksi ---------- */
  const find = dk => docs.find(d => d.dk === dk);
  function submit(dk) {
    const d = find(dk); if (!d || !d.pending) return;
    const rm = new Set(draft[dk] || []), rows = rowsOf(d), keep = rows.filter(r => !rm.has(r.id)).map(r => r.id);
    if (!keep.length) return msg('#pkMsg', 'Tidak ada barang tersisa untuk disubmit.');
    const id = 'sj_' + d.day + '_' + d.tahap + '_' + hash(d.gk + '#' + d.rev), now = Date.now(); // ID tetap: submit ganda tidak membuat surat jalan dobel
    const rec = { id, gk: d.gk, rev: d.rev, no: d.no, day: d.day, adm: d.adm, src: d.src, tahap: d.tahap, ts: d.ts, ids: rows.map(r => r.id),
      items: rows.map(r => ({ id: r.id, prod: r.prod, vn: r.vn, vc: r.vc, min: r.min })), keep, subAt: now, subBy: me ? me.name : '', pr: 0 };
    if (!save(rec)) return msg('#pkMsg', 'Gagal menyimpan. Penyimpanan penuh atau tidak ada koneksi.');
    delete draft[dk]; store.set(DK, draft);
    msg('#pkMsg', sjNo(d) + ' berhasil disubmit. Status: Menunggu di Print (cetak di menu Gudang Sukses).', true);
    render('pk');
  }
  function printDoc(d) {
    const rows = rowsOf(d), kept = new Set(d.keep || []), now = Date.now(), box = '<i class="bx"></i>'.repeat(5);
    const tr = rows.map((r, i) => `<tr${kept.has(r.id) ? '' : ' class="g"'}><td class="c">${i + 1}</td><td>${esc(r.prod)}</td><td>${esc(r.vn || '-')}</td><td class="c ad">${box}<span class="sl">/</span><b>${NF(r.min)}</b></td></tr>`).join('');
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>${esc(sjNo(d))}</title><style>
      @page{size:A4;margin:16mm 15mm}*{box-sizing:border-box}
      body{font-family:"Times New Roman",Times,serif;color:#000;font-size:12pt;margin:0;line-height:1.35}
      .kop{text-align:center;padding-bottom:8px;margin-bottom:14px;border-bottom:3px double #000}
      h1{font-size:15pt;margin:0;letter-spacing:.6px;text-transform:uppercase}
      .info{margin:0 0 10px}.info div{display:flex;margin:2px 0}.info dt{width:135px;font-weight:700}.info dd{margin:0}
      .th{font-size:12.5pt;font-weight:700;margin:12px 0 6px}
      table{width:100%;border-collapse:collapse}th,td{border:1px solid #000;padding:6px 8px;font-size:11pt;text-align:left;vertical-align:middle}
      th{background:#e9e9e9;text-transform:uppercase;font-size:10pt;letter-spacing:.3px}
      .c{text-align:center}tr.g td{background:#e2e2e2;color:#7a7a7a}tr{page-break-inside:avoid}
      td.ad{white-space:nowrap}.bx{display:inline-block;width:5.2mm;height:5.2mm;border:1px solid #000;margin-right:1.4mm;vertical-align:middle;background:#fff}
      .ad .sl{margin:0 2.2mm 0 .6mm;vertical-align:middle}.ad b{display:inline-block;min-width:9mm;text-align:left;vertical-align:middle;font-weight:700}
      .note{margin-top:8px;font-size:9.5pt;color:#555}
      .ttd{margin-top:26px;page-break-inside:avoid}.ttd p{margin:0 0 6px}
      .sg{display:flex;justify-content:space-between;gap:20mm}.sg>div{flex:1;text-align:center}
      .sg .role{font-weight:700}.sg .sp{height:24mm}
      .sg .ln{border-top:1px solid #000;margin:0 6mm}.sg .cap{font-size:9.5pt;color:#444;margin-top:3px}
      .ft{margin-top:18px;font-size:9pt;color:#666;text-align:right}</style></head><body>
      <div class="kop"><h1>Surat Jalan Pengajuan Barang Online</h1></div>
      <dl class="info"><div><dt>No. Surat Jalan</dt><dd>: ${esc(sjNo(d))}</dd></div><div><dt>Nama Admin</dt><dd>: ${esc(d.adm || '-')}</dd></div><div><dt>Kode Barang</dt><dd>: ${esc(d.src)}</dd></div></dl>
      <div class="th">Tahap ${d.tahap}</div>
      <table><thead><tr><th class="c" style="width:12mm">No.</th><th>Produk</th><th style="width:34mm">Varian</th><th class="c" style="width:62mm">Ada / Diminta</th></tr></thead><tbody>${tr}</tbody></table>
      <div class="note">Baris abu-abu = tidak ada di hasil Picker.</div>
      <div class="ttd"><p>Tertanda,</p>
        <div class="sg"><div><div class="role">Admin Online</div><div class="sp"></div><div class="ln"></div><div class="cap">Nama &amp; Tanda Tangan</div></div>
        <div><div class="role">Picker Gudang</div><div class="sp"></div><div class="ln"></div><div class="cap">Nama &amp; Tanda Tangan</div></div></div></div>
      <div class="ft">Dicetak ${esc(fmt(now))} ${hm(now)}</div></body></html>`;
    const f = document.createElement('iframe'); f.setAttribute('aria-hidden', 'true'); f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
    document.body.appendChild(f); const w = f.contentWindow; w.document.open(); w.document.write(html); w.document.close();
    setTimeout(() => { try { w.focus(); w.print() } catch (e) { alert('Browser tidak bisa mencetak dari halaman ini.') } setTimeout(() => f.remove(), 3000) }, 350);
    const rec = Object.assign({}, sjs.find(x => x.id === d.id) || d); rec.pr = (rec.pr || 0) + 1; rec.prAt = now; rec.prBy = me ? me.name : '';
    save(rec);
  }

  ['gs', 'pk'].forEach(page => {
    const sec = $('#' + page); if (!sec) return;
    sec.addEventListener('toggle', e => { const k = e.target.dataset && e.target.dataset.sk; if (k) openD[k] = e.target.open }, true);
    sec.addEventListener('click', e => {
      const t = e.target.closest('[data-sjt]'); if (t) { tab[page] = t.dataset.sjt; render(page); return }
      const x = e.target.closest('[data-sjx]');
      if (x) { const dk = x.dataset.sjx, id = x.dataset.id; askYN('Yakin menghilangkan barang ini dari daftar?', () => { (draft[dk] = draft[dk] || []).includes(id) || draft[dk].push(id); store.set(DK, draft); render('pk') }); return }
      const rs = e.target.closest('[data-sjrs]'); if (rs) { delete draft[rs.dataset.sjrs]; store.set(DK, draft); render('pk'); return }
      const sb = e.target.closest('[data-sjsub]'); if (sb) { submit(sb.dataset.sjsub); return }
      const pr = e.target.closest('[data-sjpr]'); if (pr) { const d = find(pr.dataset.sjpr); if (d && !d.pending) printDoc(d) }
    });
  });
  start();
})();