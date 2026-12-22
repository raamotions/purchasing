/* Upload Surat Jalan (khusus Data BARU): drag & drop PDF / Excel export Pengajuan -> PDF Surat Jalan (tampilan sama dengan Export PDF di Gudang Sukses)
   - Satu Surat Jalan per (tanggal pengajuan, nama admin, kode asal, tahap); nama file SJ-DDMMYYYY-Tahap-0001.pdf
   - Nomor urut per tanggal + tahap, disimpan di koleksi "sjup" agar tidak dobel antar perangkat; file yang sama di-upload ulang = nomor tetap
   - Data Pengajuan / Surat Jalan di aplikasi tidak diubah */
(function () {
  if (PROJ !== 'baru') return;
  const made = []; let busy = false;
  const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; return h.toString(36) };
  const norm = s => String(s || '').replace(/\s+/g, ' ').trim();

  function parse(secs) { // tabel hasil baca PDF -> kelompok surat jalan
    const G = new Map();
    secs.forEach(s => {
      const col = re => s.cols.findIndex(c => re.test(c));
      const iT = col(/^tanggal/i), iP = col(/^produk/i), iV = col(/^varian/i), iQ = col(/ada\s*\/\s*diminta/i), iS = col(/^asal$/i), iH = col(/^pengajuan$/i);
      if ([iT, iP, iV, iQ].includes(-1)) return;
      s.rows.forEach(({ c }) => {
        const dm = String(c[iT]).match(/(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})/), q = String(c[iQ]).split('/').pop().replace(/[.,]/g, '').match(/\d+/);
        const src = norm(iS >= 0 && c[iS] ? c[iS] : s.asal), th = +((String(iH >= 0 && c[iH] ? c[iH] : s.th).match(/\d+/) || [0])[0]), adm = UN(s.adm);
        if (!dm || !q || !norm(c[iP]) || !src || !th) throw new Error('Baris "' + (norm(c[iP]) || '?') + '" tidak lengkap (tanggal, asal, tahap, atau jumlah tidak terbaca).');
        const day = dm[3] + '-' + p2(+dm[2]) + '-' + p2(+dm[1]), gk = [day, adm, src, th].join('\t');
        const g = G.get(gk) || G.set(gk, { gk, day, adm, src, tahap: th, rows: [] }).get(gk);
        const vn = norm(c[iV]);
        g.rows.push({ prod: norm(c[iP]), vn: vn === '-' ? '' : vn, min: +q[0] });
      });
    });
    const coll = new Intl.Collator('id', { numeric: true });
    G.forEach(g => { g.rows.sort((a, b) => coll.compare(a.prod, b.prod) || coll.compare(a.vn, b.vn)); g.rows.forEach((r, i) => r.id = 'u' + i) });
    return [...G.values()];
  }

  // nomor urut: sama dengan surat jalan di aplikasi bila kelompoknya sudah ada; selain itu nomor kosong terkecil (disimpan bersama)
  async function numberFor(g) {
    const app = window.sjAppInfo(g.day, g.tahap, g.gk);
    if (app.no) return app.no;
    const id = g.day + '_' + g.tahap, key = 'k' + hash(g.gk + JSON.stringify(g.rows.map(r => [r.prod, r.vn, r.min])));
    const pick = m => { if (m[key]) return m[key]; const used = new Set(app.used.concat(Object.values(m))); let n = 1; while (used.has(n)) n++; return n };
    if (!db) { const all = store.get('pp_sjup', {}), m = all[id] || (all[id] = {}), n = m[key] = pick(m); store.set('pp_sjup', all); return n }
    const ref = db.collection('sjup').doc(id);
    return withTimeout(db.runTransaction(async t => {
      const d = await t.get(ref), m = (d.exists && d.data().m) || {}, n = pick(m);
      if (!m[key]) t.set(ref, { ts: Date.now(), m: { [key]: n } }, { merge: true });
      return n;
    }));
  }

  const list = () => {
    $('#usList').innerHTML = made.length ? `<div class="tw" style="margin-top:12px"><table><thead><tr><th>Surat Jalan</th><th>Admin</th><th>Kode</th><th>Tahap</th><th>Barang</th><th></th></tr></thead><tbody>${made.map((x, i) =>
      `<tr><td class="nw"><b>${esc(x.name)}</b></td><td>${esc(x.g.adm || '-')}</td><td>${esc(x.g.src)}</td><td>${x.g.tahap}</td><td>${x.g.rows.length}</td><td><button type="button" class="btn ghost sm" data-us="${i}">Unduh lagi</button></td></tr>`).join('')}</tbody></table></div>` : '';
  };

  async function add(files) {
    files = [...files]; if (!files.length) return;
    if (busy) return toast('Masih memproses file sebelumnya, mohon tunggu.');
    busy = true; const ok = [], bad = [];
    for (const f of files) {
      msg('#usMsg', 'Memproses ' + f.name + '…', true);
      try {
        if (!/\.(pdf|xlsx|xls|csv)$/i.test(f.name)) throw new Error('Format tidak didukung. Gunakan PDF atau Excel.');
        const gs = parse(await mgReadFile(f));
        if (!gs.length) throw new Error('Tabel pengajuan tidak ditemukan. Gunakan PDF / Excel hasil export menu Pengajuan (bukan foto / scan).');
        for (const g of gs) {
          const d = { day: g.day, adm: g.adm, src: g.src, tahap: g.tahap, no: await numberFor(g), keepAll: new Set(g.rows.map(r => r.id)) };
          const name = window.sjName(d), x = { name, g, d };
          await window.sjMakePdf(d, g.rows);
          const i = made.findIndex(m => m.name === name); if (i < 0) made.unshift(x); else made[i] = x;
          ok.push(name + ' (' + g.rows.length + ' barang)'); list();
        }
      } catch (e) { console.error('upload sj', e); bad.push(f.name + ': ' + ((e && e.message) || 'gagal diproses')) }
    }
    busy = false;
    msg('#usMsg', [ok.length ? 'Selesai: ' + ok.join(', ') + '.' : '', bad.length ? 'Gagal: ' + bad.join(' | ') : ''].filter(Boolean).join(' '), !bad.length);
  }

  const zone = $('#usDrop'), input = $('#usFile');
  $('#usPick').onclick = () => input.click();
  input.onchange = () => { add(input.files).finally(() => input.value = '') };
  ['dragenter', 'dragover'].forEach(ev => zone.addEventListener(ev, e => { e.preventDefault(); zone.classList.add('over') }));
  zone.addEventListener('dragleave', () => zone.classList.remove('over'));
  zone.addEventListener('drop', e => { e.preventDefault(); zone.classList.remove('over'); add(e.dataTransfer.files) });
  $('#usList').onclick = e => { const b = e.target.closest('[data-us]'); if (b) { const x = made[+b.dataset.us]; window.sjMakePdf(x.d, x.g.rows).catch(err => msg('#usMsg', err.message, false)) } };
})();
