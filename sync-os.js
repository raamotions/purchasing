/* Sinkron otomatis: Online & Sukses (koleksi "items") -> Database Produk Web Purchasing.
   Hanya MENAMBAH SKU yang belum ada. Data yang sudah ada tidak diubah / dihapus. */
(function () {
  const CFG = { apiKey: 'AIzaSyCgazvYBF7Zzot6I3niYpQQRM2GbLFJ-As', authDomain: 'online-sukses.firebaseapp.com', projectId: 'online-sukses', appId: '1:351899958475:web:b8c893af13bb32504b2f4e' };
  const COLORS = ['ICE BLUE', 'BIRU ES', 'BLACK', 'HITAM', 'BLUE', 'BIRU', 'RED', 'MERAH', 'GRAY', 'GREY', 'ABU-ABU', 'ABU', 'WHITE', 'PUTIH', 'SILVER', 'PERAK', 'GREEN', 'HIJAU', 'YELLOW', 'KUNING', 'GOLD', 'EMAS', 'PINK', 'ORANGE', 'ORANYE', 'PURPLE', 'PRUPLE', 'UNGU', 'STABILO', 'TITANIUM'];
  const VAR = { '01': 'DASAR BLACK', '06': 'DASAR SILVER' };
  let custom = [], customVar = {}, items = [], ready = false, unsub = null, timer = 0;

  // "(IMP/12) Bak Kopling Supra Silver -" -> { name: 'BAK KOPLING SUPRA', color: 'SILVER' }
  function split(raw) {
    let name = normName(String(raw || '').replace(/\(\s*IMP\/\d*-?\s*\)/gi, ' ').replace(/[⺀-鿿豈-﫿＀-￯*]+/g, ' ')).replace(/[\s\-–]+$/, '');
    const list = COLORS.concat(custom).sort((a, b) => b.length - a.length), found = [];
    for (let hit = true; hit;) {
      hit = false;
      for (const c of list) {
        if (name.endsWith(' ' + c) || name.endsWith('/' + c)) {
          const sep = name[name.length - c.length - 1];
          found.unshift((sep === '/' ? '/' : ' ') + c);
          name = name.slice(0, -c.length - 1).replace(/[\s\-–]+$/, ''); hit = true; break;
        }
      }
    }
    return { name, color: found.join('').replace(/^[ \/]/, '') };
  }

  const info = (t, ok) => { const m = $('#osMsg'); if (m) { m.textContent = t; m.className = 'msg' + (ok ? ' ok' : ''); } };
  const later = () => { clearTimeout(timer); timer = setTimeout(run, 1500); };

  /* Daftar barang PERSIS seperti di Online & Sukses saat ini (dipakai pencarian Admin > Hitungan).
     Tidak menyentuh Database Produk: nama lama di sana tidak ikut muncul di Hitungan. */
  const CACHE = 'pp_os_katalog';
  let katalog = null;
  try { katalog = JSON.parse(localStorage.getItem(CACHE) || 'null'); } catch (e) { }
  window.osKatalog = () => katalog;

  function susunKatalog(list) {
    const latest = new Map(); // jenis + SKU -> data terbaru
    const when = it => Number(it.updatedAt) || Number(it.createdAt) || 0;
    list.forEach(it => {
      const sku = pdSkuKey(it.sku); if (!sku) return;
      const k = (it.kind === 'gabungan' ? 'g|' : 's|') + sku.replace(/\s/g, ''), old = latest.get(k);
      if (!old || when(it) >= when(old)) latest.set(k, it);
    });
    const group = new Map(), seen = new Set(); // nama produk -> daftar warna + SKU
    latest.forEach(it => {
      const sku = pdSkuKey(it.sku), s = split(it.name); if (!s.name) return;
      const key = s.name + '|' + s.color + '|' + sku; if (seen.has(key)) return; seen.add(key);
      const m = /1(\d{2})0\d{2}$/.exec(sku), code = it.variant || (m && m[1]) || '00';
      (group.get(s.name) || group.set(s.name, []).get(s.name)).push({ color: s.color, sku, extra: customVar[code] || VAR[code] || '' });
    });
    return [...group].sort((a, b) => a[0].localeCompare(b[0])).map(([name, rows]) => {
      const p = { id: 'os:' + name, name, variants: [] };
      if (rows.length === 1 && !rows[0].color) { p.sku = rows[0].sku; return p; }
      const count = (f) => rows.reduce((m, r) => m.set(f(r), (m.get(f(r)) || 0) + 1), new Map());
      const base = r => r.color || 'TANPA WARNA', dup = count(base);
      const full = r => dup.get(base(r)) > 1 && r.extra ? base(r) + ' ' + r.extra : base(r), dup2 = count(full);
      p.variants = rows.map(r => ({ n: dup2.get(full(r)) > 1 ? full(r) + ' [' + r.sku + ']' : full(r), sku: r.sku })).sort((a, b) => a.n.localeCompare(b.n));
      return p;
    });
  }
  function simpanKatalog(list) {
    katalog = list;
    try { list ? localStorage.setItem(CACHE, JSON.stringify(list)) : localStorage.removeItem(CACHE); } catch (e) { }
    if (window.hgSumber) hgSumber();
    skuC = null; if (db) refreshSoon(); // kolom SKU di Pengajuan / Purchase ikut diperbarui
  }

  function run() {
    if (!ready || !items.length) return;
    const key = s => pdSkuKey(s).replace(/\s/g, '');
    const have = new Map(), touched = new Set(); // SKU -> daftar baris yang sudah ada
    pdRows().forEach(r => { const k = key(r.sku); if (k) (have.get(k) || have.set(k, []).get(k)).push(r); });
    const kindOf = it => it.kind === 'gabungan' ? 'gabungan' : 'satuan';
    const kinds = {}, total = { satuan: 0, gabungan: 0 };
    items.forEach(it => { total[kindOf(it)]++; const k = key(it.sku); if (k) (kinds[k] = kinds[k] || new Set()).add(kindOf(it)); });
    const row = r => r.i >= 0 ? r.p.variants[r.i] : r.p;
    let ok = 0, skip = 0;
    [...items].sort((a, b) => (kindOf(a) === 'gabungan') - (kindOf(b) === 'gabungan')).forEach(it => {
      const sku = pdSkuKey(it.sku), s = split(it.name);
      if (!sku || !s.name) { skip++; return; }
      const at = Number(it.createdAt) || 0, recent = Date.now() - at < 7 * 864e5;
      const old = have.get(key(sku));
      if (old) {
        const full = normName(s.name + ' ' + s.color);
        const same = old.find(r => { const n = normName(r.name + ' ' + (r.vn || '')); return n === full || n.startsWith(full + ' ') || r.name === full; });
        // label New untuk yang sudah masuk lewat sinkron sebelumnya
        const t = same || old[0];
        if (recent && !row(t).newAt) { row(t).newAt = at; touched.add(t.p); }
        // SKU sama di Satuan & Gabungan tetapi namanya beda: dua-duanya dimasukkan
        if (same || kinds[key(sku)].size < 2) return;
      }
      const m = /1(\d{2})0\d{2}$/.exec(sku), code = it.variant || (m && m[1]) || '00';
      const extra = customVar[code] || VAR[code] || '';
      // urutan percobaan bila nama + warna bentrok dengan SKU lain
      const tries = [[s.name, s.color]];
      if (extra) tries.push([s.name, normName((s.color + ' ' + extra))]);
      tries.push([normName(s.name + ' ' + s.color), ''], [normName(s.name + ' ' + s.color + ' [' + sku + ']'), '']);
      for (const [name, vn] of tries) {
        const before = products.length, r = pdAdd(sku, name, vn);
        if (r.err) continue;
        // id tetap dari nama, agar 2 perangkat yang sinkron bersamaan tidak membuat data ganda
        if (products.length > before) r.p.id = 'os-' + encodeURIComponent(name).replace(/\./g, '%2E').slice(0, 1400);
        const v = vn ? r.p.variants.find(x => x.sku === sku) : r.p;
        if (recent) v.newAt = at;
        (have.get(key(sku)) || have.set(key(sku), []).get(key(sku))).push({ p: r.p, i: vn ? r.p.variants.indexOf(v) : -1, name, vn, sku });
        touched.add(r.p); ok++; return;
      }
      skip++;
    });
    if (touched.size) { commit([...touched].map(p => ['products', 'set', p])); renderProducts(); }
    info('Tersambung. Dibaca: Produk Satuan ' + total.satuan + ', Produk Gabungan ' + total.gabungan + '. ' + ok + ' SKU baru masuk' + (skip ? ', ' + skip + ' dilewati (SKU/nama kosong)' : '') + '.', true);
  }

  function start() {
    if (!window.firebase || !firebase.auth || !db) return info('Sinkron butuh internet dan server Web Purchasing.');
    let app = firebase.apps.find(a => a.name === 'os');
    const fresh = !app; if (fresh) app = firebase.initializeApp(CFG, 'os');
    const auth = app.auth(), os = app.firestore();
    if (fresh) os.enablePersistence({ synchronizeTabs: true }).catch(() => { }); // hemat kuota baca

    // tunggu Database Produk dari SERVER dulu supaya tidak menambah data yang sebenarnya sudah ada
    db.collection('products').onSnapshot({ includeMetadataChanges: true }, s => { if (!s.metadata.fromCache && !ready) { ready = true; later(); } });

    auth.onAuthStateChanged(u => {
      $('#osForm').hidden = !!u; $('#osOn').hidden = !u;
      if (unsub) { unsub(); unsub = null; }
      if (!u) { items = []; return info(''); }
      os.collection('options').get().then(s => {
        s.docs.map(d => d.data()).forEach(o => { if (o.type === 'color') custom.push(normName(o.name)); else customVar[o.code] = normName(o.name); });
      }).catch(() => { }).then(() => {
        if (!auth.currentUser) return;
        unsub = os.collection('items').onSnapshot(s => {
          items = s.docs.map(d => d.data());
          if (items.length || !s.metadata.fromCache) simpanKatalog(susunKatalog(items));
          later();
        },
          () => info('Akses ditolak. Pastikan akun sudah di-ACC Owner di Online & Sukses.'));
      });
    });

    $('#osLogin').onclick = async () => {
      const user = $('#osUser').value.trim().toLowerCase(), pass = $('#osPass').value;
      if (!user || !pass) return info('Isi username dan password.');
      info('Menghubungkan...', true);
      try {
        let email = user + '@onlinesukses.app';
        try { const d = await os.collection('logins').doc(user).get(); if (d.exists && d.data().email) email = d.data().email; } catch (e) { }
        await auth.signInWithEmailAndPassword(email, pass); $('#osPass').value = '';
      } catch (e) { info('Gagal masuk: username / password salah atau tidak ada koneksi.'); }
    };
    $('#osOff').onclick = () => { simpanKatalog(null); auth.signOut(); };
    $('#osNow').onclick = run;
  }

  $('#pr').insertAdjacentHTML('afterbegin', `<div class="card" style="margin-bottom:20px">
    <h3>Sinkron dari Online &amp; Sukses</h3>
    <p class="hint">Masuk sekali dengan akun Online &amp; Sukses. SKU baru otomatis masuk ke Database Produk selama aplikasi ini terbuka.</p>
    <div id="osForm"><label>Username</label><input id="osUser" autocomplete="off"><label>Password</label><input id="osPass" type="password" autocomplete="off">
      <div class="foot"><button class="btn" id="osLogin" type="button">Hubungkan</button></div></div>
    <div id="osOn" hidden><button class="btn sm" id="osNow" type="button">Sinkron Sekarang</button> <button class="btn ghost sm" id="osOff" type="button">Putuskan</button></div>
    <div class="msg" id="osMsg" style="margin-top:12px"></div></div>`);
  start();
})();