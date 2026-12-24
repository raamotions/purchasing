/* Upload Data Pengajuan (khusus Data BARU): PDF / Excel hasil export menu Pengajuan -> digabung ke grup harian Pengajuan -> tampil di Picker Gudang & Gudang Sukses
   - Grup = tanggal + nama admin + kode asal + tahap (sama dengan grup harian Pengajuan dan surat jalan)
   - Barang belum ada: ditambahkan. Sudah ada: tidak dobel. Jumlah diminta / ada di file lebih besar: dilengkapi. Tidak pernah mengurangi atau menghapus.
   - Nomor surat jalan TIDAK dibuat di sini; diberikan saat Picker klik Submit (satu sumber nomor, tidak mungkin kembar) */
(function () {
  if (PROJ !== 'baru') return;
  const SRC = ['Kode A', 'Kode B', 'Kode AG', 'Aling', 'Kode BG'];
  const norm = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  const vnOf = s => { s = norm(s).toUpperCase(); return s === '-' ? '' : s };
  const pkey = (prod, vn) => norm(prod).toUpperCase() + '|' + vnOf(vn);
  const num = s => { const m = String(s || '').replace(/[.,]/g, '').match(/\d+/); return m ? +m[0] : 0 };
  let pending = null, busy = false;

  // satu file -> Map grup -> { day, adm, src, tahap, items: Map(produk|varian) }
  function parse(secs) {
    const G = new Map();
    secs.forEach(s => {
      const col = re => s.cols.findIndex(c => re.test(c));
      const iT = col(/^tanggal/i), iP = col(/^produk/i), iV = col(/^varian/i), iQ = col(/ada\s*\/\s*diminta/i), iS = col(/^asal$/i), iH = col(/^pengajuan$/i);
      if ([iT, iP, iV, iQ].includes(-1)) return;
      s.rows.forEach(({ c }) => {
        const dm = String(c[iT]).match(/(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})(?:\D+(\d{1,2})[:.](\d{2}))?/), q = String(c[iQ]).split('/');
        const srcTxt = norm(iS >= 0 && c[iS] ? c[iS] : s.asal), src = SRC.find(x => x.toUpperCase() === srcTxt.toUpperCase());
        const tahap = num(iH >= 0 && c[iH] ? c[iH] : s.th), adm = UN(s.adm), prod = norm(c[iP]), min = num(q[q.length - 1]), ada = q.length > 1 ? num(q[0]) : 0;
        if (!dm || !prod || !min || !src || !tahap || !adm) throw new Error('Baris "' + (prod || '?') + '" tidak lengkap (tanggal, admin, asal, tahap, atau jumlah tidak terbaca).');
        const day = dm[3] + '-' + p2(+dm[2]) + '-' + p2(+dm[1]), ts = Date.parse(day + 'T' + p2(+(dm[4] || 0)) + ':' + p2(+(dm[5] || 0)) + ':00+07:00');
        const gk = [day, adm, src, tahap].join('\t'), g = G.get(gk) || G.set(gk, { day, adm, src, tahap, items: new Map() }).get(gk);
        const k = pkey(prod, c[iV]), it = g.items.get(k);
        if (it) { it.min += min; it.ada += ada; it.ts = Math.min(it.ts, ts) } else g.items.set(k, { prod, vn: vnOf(c[iV]), min, ada, ts });
      });
    });
    return G;
  }
  // beberapa file berisi data yang sama tidak dijumlahkan: diambil jumlah terbesar
  function join(all, G) {
    G.forEach((g, gk) => {
      const a = all.get(gk); if (!a) return all.set(gk, g);
      g.items.forEach((it, k) => { const x = a.items.get(k); if (!x) a.items.set(k, it); else { x.min = Math.max(x.min, it.min); x.ada = Math.max(x.ada, it.ada) } });
    });
    return all;
  }
  // bandingkan dengan isi grup harian yang sekarang
  function plan(G, existing) {
    const out = [];
    G.forEach(g => {
      const rows = existing.filter(r => dayWIB(r.ts) === g.day && UN(r.adm) === g.adm && r.src === g.src && Number(r.tahap) === g.tahap);
      const lines = [...g.items.values()].map(it => {
        const hit = rows.filter(r => pkey(r.prod, r.vn) === pkey(it.prod, it.vn)).sort((a, b) => a.ts - b.ts);
        const min = hit.reduce((s, r) => s + r.min, 0), ada = hit.reduce((s, r) => s + (r.ada || 0), 0);
        const st = !hit.length ? 'baru' : it.min > min || Math.min(it.ada, Math.max(min, it.min)) > ada ? 'dilengkapi' : it.min < min ? 'lebih' : 'sama';
        return { it, hit, st, min, ada };
      });
      out.push({ g, rows, lines });
    });
    return out;
  }
  // ubah rencana menjadi data yang ditulis
  function build(P) {
    const reqOps = [], prodOps = new Map(), sendRows = [];
    P.forEach(({ g, rows, lines }) => {
      let first = rows[0];
      lines.forEach(({ it, hit, st, min, ada }) => {
        if (st === 'sama' || st === 'lebih') return;
        if (st === 'baru') {
          let p = products.find(x => normName(x.name) === normName(it.prod));
          if (!p) { p = { id: uid(), name: normName(it.prod), variants: [], inp: true, by: g.adm, ts: Date.now() }; products.push(p); prodOps.set(p.id, p) }
          let v = it.vn ? p.variants.find(x => normName(x.n) === it.vn) : null;
          if (it.vn && !v) { v = { n: it.vn, c: '#9aa3b2' }; p.variants.push(v); prodOps.set(p.id, p) }
          const r = { id: uid(), ts: it.ts, pid: p.id, prod: p.name, vn: v ? v.n : '', vc: v ? v.c : '', min: it.min, ada: Math.min(it.ada, it.min), src: g.src, adm: g.adm, tahap: g.tahap, hist: [{ ts: it.ts, n: it.min }] };
          reqOps.push(r); first = first || r;
          return;
        }
        const list = hit.map(r => Object.assign({}, r)), changed = new Set();
        if (it.min > min) { const r = list[list.length - 1], d = it.min - min, hist = reqHist(r); r.hist = hist.concat({ ts: Math.max(it.ts, ...hist.map(h => h.ts)) + 60000, n: d }); r.min += d; changed.add(r) }
        let left = Math.min(it.ada, Math.max(min, it.min)) - ada;
        list.forEach(r => { const add = Math.min(left, r.min - (r.ada || 0)); if (add > 0) { r.ada = (r.ada || 0) + add; left -= add; changed.add(r) } });
        changed.forEach(r => reqOps.push(r));
      });
      if (first) sendRows.push(first);
    });
    return { reqOps, prodOps: [...prodOps.values()], sendRows };
  }
  window.usCore = { parse, join, plan, build };

  const dayRows = async day => {
    if (!db) return reqs;
    const a = Date.parse(day + 'T00:00:00+07:00'), s = await withTimeout(db.collection('requests').where('ts', '>=', a).where('ts', '<', a + 86400000).get({ source: 'server' }));
    return s.docs.map(d => d.data());
  };
  async function current(G) { // dibaca langsung dari server agar tidak dobel (termasuk tanggal lama)
    let all = []; for (const d of new Set([...G.values()].map(g => g.day))) all = all.concat((await dayRows(d)).filter(r => dayWIB(r.ts) === d));
    return all;
  }

  const LBL = { baru: 'Baru, ditambahkan', dilengkapi: 'Dilengkapi', sama: 'Sudah ada', lebih: 'Di aplikasi lebih banyak, tidak diubah' };
  function preview() {
    const P = pending.P, n = st => P.reduce((s, x) => s + x.lines.filter(l => l.st === st).length, 0);
    $('#usList').innerHTML = P.map(({ g, lines }) => `<h4 style="margin:14px 0 6px">${esc(g.adm)} · ${esc(g.src)} · Tahap ${g.tahap} · ${esc(g.day.split('-').reverse().join('/'))}</h4>
      <div class="tw"><table><thead><tr><th>No.</th><th>Produk</th><th>Varian</th><th>Di aplikasi</th><th>Di file</th><th>Hasil</th></tr></thead><tbody>${lines.map((l, i) =>
      `<tr><td>${i + 1}</td><td>${esc(l.it.prod)}</td><td>${esc(l.it.vn || '-')}</td><td>${l.hit.length ? l.ada + '/' + l.min : '-'}</td><td>${l.it.ada}/${l.it.min}</td><td>${LBL[l.st]}</td></tr>`).join('')}</tbody></table></div>`).join('')
      + `<p style="margin-top:12px"><b>${n('baru')}</b> baru, <b>${n('dilengkapi')}</b> dilengkapi, <b>${n('sama') + n('lebih')}</b> tidak berubah.</p>
      <button type="button" class="btn" data-usgo>Gabungkan ke Grup Harian & Gudang Sukses</button> <button type="button" class="btn ghost" data-usno>Batal</button>`;
  }

  async function add(files) {
    files = [...files]; if (!files.length) return;
    if (busy) return toast('Masih memproses file sebelumnya, mohon tunggu.');
    busy = true; pending = null; $('#usList').innerHTML = '';
    let G = new Map(); const bad = [];
    for (const f of files) {
      msg('#usMsg', 'Membaca ' + f.name + '…', true);
      try {
        if (!/\.(pdf|xlsx|xls|csv)$/i.test(f.name)) throw new Error('Format tidak didukung. Gunakan PDF atau Excel.');
        const g = parse(await mgReadFile(f));
        if (!g.size) throw new Error('Tabel pengajuan tidak ditemukan. Gunakan PDF / Excel hasil export menu Pengajuan (bukan foto / scan).');
        G = join(G, g);
      } catch (e) { console.error('upload data', e); bad.push(f.name + ': ' + ((e && e.message) || 'gagal diproses')) }
    }
    try {
      if (G.size) { pending = { G, P: plan(G, await current(G)) }; preview() }
      msg('#usMsg', [bad.length ? 'Gagal: ' + bad.join(' | ') : '', G.size ? 'Periksa dulu daftar di bawah, lalu klik Gabungkan.' : ''].filter(Boolean).join(' '), !bad.length);
    } catch (e) { console.error('upload data', e); msg('#usMsg', 'Gagal membaca data dari server. Periksa koneksi lalu upload lagi.') }
    busy = false;
  }

  async function apply() {
    if (!pending || busy) return;
    busy = true; msg('#usMsg', 'Menggabungkan…', true);
    try {
      const R = build(plan(pending.G, await current(pending.G))); // dihitung ulang dari data terbaru
      R.reqOps.forEach(r => { const i = reqs.findIndex(x => x.id === r.id); if (i < 0) reqs.unshift(r); else reqs[i] = r });
      const ops = R.prodOps.map(p => ['products', 'set', p]).concat(R.reqOps.map(r => ['requests', 'set', r]));
      R.reqOps.forEach(r => records.filter(x => x.rid === r.id && x.min !== r.min).forEach(x => { x.min = r.min; ops.push(['records', 'set', x]) }));
      if (ops.length && !commit(ops)) throw new Error('penyimpanan penuh');
      for (const r of R.sendRows) await withTimeout(Promise.resolve(window.sjSend(r))); // tandai grup sudah dikirim ke Picker Gudang
      pending = null; $('#usList').innerHTML = '';
      msg('#usMsg', 'Selesai: ' + R.reqOps.length + ' data ditambah / dilengkapi, ' + R.sendRows.length + ' grup ada di Picker Gudang & Gudang Sukses.', true);
      refresh();
    } catch (e) { console.error('gabung data', e); msg('#usMsg', 'Gagal menggabungkan (' + ((e && (e.message || e.code)) || '?') + '). Upload file yang sama lagi; data tidak akan dobel.') }
    busy = false;
  }

  const zone = $('#usDrop'), input = $('#usFile');
  $('#usPick').onclick = () => input.click();
  input.onchange = () => { add(input.files).finally(() => input.value = '') };
  ['dragenter', 'dragover'].forEach(ev => zone.addEventListener(ev, e => { e.preventDefault(); zone.classList.add('over') }));
  zone.addEventListener('dragleave', () => zone.classList.remove('over'));
  zone.addEventListener('drop', e => { e.preventDefault(); zone.classList.remove('over'); add(e.dataTransfer.files) });
  $('#usList').onclick = e => {
    if (e.target.closest('[data-usgo]')) apply();
    else if (e.target.closest('[data-usno]')) { pending = null; $('#usList').innerHTML = ''; msg('#usMsg', 'Dibatalkan, tidak ada data yang diubah.', true) }
  };
})();