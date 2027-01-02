const $ = s => document.querySelector(s), $$ = s => document.querySelectorAll(s);
const SRC = ['Kode A', 'Kode B', 'Aling', 'Kode AG', 'Kode BG'];
const TAHAP_MAX = 10;
const thLbl = n => n ? 'Tahap ' + n : '-';
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const sw = (c, n) => c ? `<span class="sw" title="${esc(n || '')}" style="background:${c}"></span>` : '-';
const p2 = n => String(n).padStart(2, '0');
const ymd = t => { const d = new Date(t); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()) };
const hm = t => p2(new Date(t).getHours()) + ':' + p2(new Date(t).getMinutes());
const fmt = t => new Date(t).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
const tm = t => '<div class="tm">' + hm(t) + '</div>'; // jam di bawah tanggal
const tsFmt = t => ymd(t).split('-').reverse().join('-') + ' ' + hm(t); // 31-10-2026 14:05 (untuk export)
const dtv = (s, end) => s ? new Date(s).getTime() + (end ? 59999 : 0) : null; // nilai input datetime-local -> timestamp
const T24 = /^([01]\d|2[0-3]):[0-5]\d$/; // jam 24 jam HH:MM
const dtVal = (id, end) => { // gabungan kolom tanggal (id+'D') dan jam 24 jam (id+'T') -> 'YYYY-MM-DDTHH:MM'
  const d = $(id + 'D').value; if (!d) return '';
  const t = $(id + 'T').value.trim();
  return d + 'T' + (T24.test(t) ? t : end ? '23:59' : '00:00');
};
function time24(el) { // kolom jam selalu format 24 jam (00:00 - 23:59), tidak tergantung pengaturan browser
  el.addEventListener('input', () => { const d = el.value.replace(/\D/g, '').slice(0, 4); el.value = d.length > 2 ? d.slice(0, 2) + ':' + d.slice(2) : d });
  el.addEventListener('blur', () => {
    const d = el.value.replace(/\D/g, ''); if (!d) { el.value = ''; return }
    const h = Math.min(+(d.length <= 2 ? d : d.slice(0, 2)), 23), m = Math.min(+(d.length <= 2 ? '0' : d.slice(2, 4).padEnd(2, '0')), 59);
    el.value = p2(h) + ':' + p2(m); el.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
const fDT = s => s ? s.split('T')[0].split('-').reverse().join('-') + ' ' + (s.split('T')[1] || '') : '';
const normName = s => String(s == null ? '' : s).trim().replace(/\s+/g, ' ').toUpperCase();
function caps(el) { // kolom selalu HURUF KAPITAL
  el.style.textTransform = 'uppercase';
  el.addEventListener('input', () => { const s = el.selectionStart; el.value = el.value.toUpperCase(); try { el.setSelectionRange(s, s) } catch (e) { } });
}
const dayWIB = t => { const x = new Date(t).getTime(); return isNaN(x) ? 'Invalid Date' : new Date(x + 25200000).toISOString().slice(0, 10) }; // WIB = UTC+7 (tanpa DST); jauh lebih cepat daripada toLocaleDateString
const BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const dayLbl = d => HARI[new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10))).getUTCDay()] + ', ' + (+d.slice(8, 10)) + ' ' + BLN[+d.slice(5, 7) - 1] + ' ' + d.slice(0, 4);
// kelompokkan per tanggal (terbaru di atas) menjadi panah harian di dalam bulan
const dayBlocks = (list, dayFn, pre, isOpen, dflt, tblFn, xFn) => { const o = {}; list.forEach(r => { const d = dayFn(r.ts); (o[d] = o[d] || []).push(r) });
  return Object.keys(o).sort().reverse().map(d => { const k = pre + d; return `<details class="dy" data-k="${k}" ${isOpen(k, dflt(d)) ? 'open' : ''}><summary>${dayLbl(d)} <span class="tag">${o[d].length} data</span>${xFn ? xFn(o[d]) : ''}</summary>${tblFn(o[d])}</details>` }).join('') };
const stat = (a, m) => a === m ? '<b class="okc">✓</b>' : '<b class="badc">✕</b>';
const msg = (id, t, ok) => { const m = $(id); m.textContent = t; m.className = 'msg' + (ok ? ' ok' : '') };

/* ---------- helper ringkasan & total (dipakai di semua menu) ---------- */
const NF = n => Number(n || 0).toLocaleString('id-ID');
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
const stag = (l, v, c) => `<span class="tag${c ? ' ' + c : ''}">${l}: <b>${v}</b></span>`;
const sumBar = a => '<div class="gdsum">' + a.filter(Boolean).join('') + '</div>';
const uniq = a => new Set(a).size;
const countBy = (a, f) => { const m = {}; a.forEach(x => { const k = f(x) || '-'; m[k] = (m[k] || 0) + 1 }); return m };
const cTags = (m, pre) => Object.keys(m).sort().map(k => stag((pre || '') + esc(k), NF(m[k])));
const sumK2 = (a, f) => a.reduce((s, x) => s + (Number(f(x)) || 0), 0);
// penerimaan purchase menyimpan jumlah kumulatif per pengajuan: untuk total ambil yang terbesar per pengajuan agar tidak dihitung ganda
const latestRec = list => { const m = {}, loose = []; list.forEach(r => { if (r.rid) { const o = m[r.rid]; if (!o || (Number(r.ada) || 0) > (Number(o.ada) || 0) || ((Number(r.ada) || 0) === (Number(o.ada) || 0) && r.ts > o.ts)) m[r.rid] = r } else loose.push(r) }); return Object.values(m).concat(loose) };
const sumPg = L => sumBar([stag('Total data', NF(L.length)), stag('Total item', NF(sumK2(L, r => r.min)) + ' pcs')]);
const pgFoot = () => '', puFoot = () => '';
const sumPu = rows => sumBar([stag('Total data', NF(rows.length)), stag('Total item', NF(sumK2(latestRec(rows), r => r.ada)) + ' pcs')]);
const sumDl = L => sumBar([stag('Total data', NF(L.length))]);
const sumRw = L => sumBar([stag('Total data', NF(L.length))]);
const rp = n => { n = Number(n) || 0; return (n < 0 ? '-' : '') + 'Rp ' + NF(Math.abs(n)) };
const sumBd = L => { const k = sumK2(L, r => r.komp); return sumBar([stag('Total data', NF(L.length)), stag('Total kompensasi', rp(k), k < 0 ? 'out' : k > 0 ? 'in' : '')]) };
const sumIn = rs => sumBar([stag('Total data', NF(rs.length)), stag('Total item', NF(sumK2(rs, r => r.min)) + ' pcs')]);
const pdSum = L => sumBar([stag('Total data', NF(L.length)), stag('Total item', NF(sumK2(L, p => (p.variants || []).length)) + ' varian')]);
const stSum = (G, L) => sumBar([stag('Total data', NF(G.length)), stag('Total item', NF(sumK2(L, g => g.qty)) + ' pcs')]);

/* ---------- penyimpanan: Firebase (sinkron semua perangkat) atau lokal ---------- */
// Isi dengan config Firebase Anda agar data tersinkron di semua perangkat (HP, tablet, PC).
// Biarkan null untuk mode lokal (data hanya tersimpan di browser ini).
// Contoh: const FIREBASE_CONFIG = { apiKey: "...", authDomain: "...", projectId: "...", storageBucket: "...", messagingSenderId: "...", appId: "..." };
const FIREBASE_PROJECTS = {
  lama: {
    apiKey: "AIzaSyCkY5k8tAa4a6s6Sh8zEzhiZU0GgQ4zFSM",
    authDomain: "purchase-eko.firebaseapp.com",
    projectId: "purchase-eko",
    storageBucket: "purchase-eko.firebasestorage.app",
    messagingSenderId: "306713086751",
    appId: "1:306713086751:web:3aad1af4d0dbd89f727e2a"
  },
  baru: {
    apiKey: "AIzaSyDvTTnOG_1OeyQom8F5omqY2RhkFHn5a0U",
    authDomain: "purchase-eko-2.firebaseapp.com",
    projectId: "purchase-eko-2",
    storageBucket: "purchase-eko-2.firebasestorage.app",
    messagingSenderId: "1040272792195",
    appId: "1:1040272792195:web:eb29be8c86e0517f7299b6"
  }
};
// project aktif disimpan per perangkat; bawaan: BARU
const PROJ = (() => { try { const p = localStorage.getItem('pp_proj'); return FIREBASE_PROJECTS[p] ? p : 'baru' } catch (e) { return 'baru' } })();
const FIREBASE_CONFIG = FIREBASE_PROJECTS[PROJ];
const SESS = 'pp_session_' + PROJ; // sesi login dipisah per project

const recPids = r => r ? (r.pids && r.pids.length ? r.pids : r.pid ? [r.pid] : []) : []; // semua id foto sebuah rekaman Purchase (data lama: hanya pid)
let hitData = null, hitRecs = []; // hitData = acuan hitung; hitRecs = riwayat hitungan (Admin > Hitungan) // pengaturan menu Admin > Hitungan (Acuan Hitung per toko)
let db = null, products = [], reqs = [], records = [], downloads = [], hlog = [], returns = [], rgoods = [], pstock = [], scans = [], codfail = [], cfData = null, photos = {}, admins = [], me = null; // me: {username, name} atau null (tamu)
let scCache = null, scLim = {}; // Data Scanner: cache daftar baris & batas baris tampil per tanggal
const sk = k => k === 'pp_session' ? SESS : k; // sesi login terpisah per project
const store = {
  get(k, d) { try { const v = localStorage.getItem(sk(k)); return v ? JSON.parse(v) : d } catch (e) { return d } },
  set(k, v) { try { localStorage.setItem(sk(k), JSON.stringify(v)); return true } catch (e) { return false } }
};
function setSync(s) {
  const e = $('#sync'); e.className = 'sync ' + s;
  e.querySelector('span').textContent = { ok: 'Tersinkron', err: 'Gagal sinkron', loc: 'Mode lokal', wait: 'Menunggu server...' }[s];
}
/* ---------- status sinkron terpusat ----------
   Penyebab lampu sulit hijau di beberapa perangkat: snapshot Firestore TIDAK dikirim ulang saat data di server sama dengan cache perangkat
   (perubahan "dari cache -> dari server" hanya metadata). Perangkat yang cache-nya sudah terisi pun tertahan "Menunggu server..." selamanya.
   Sekarang: listener memakai includeMetadataChanges, status dihitung dari SEMUA listener (bukan listener terakhir yang berbunyi),
   ditambah cek server ringan (1 baca) saat dibuka, saat kembali online / tab aktif, dan tiap 20 detik selama belum hijau. */
/* ---------- penghitung PERKIRAAN baca Firestore (untuk mencari koleksi yang boros) + pembatas jumlah data ---------- */
// RD.c = dokumen yang diterima dari server (baru/berubah) sejak pengiriman terakhir; RD.sz = jumlah dokumen tiap koleksi. Dikirim tiap 10 menit ke koleksi "readstat" (1 dokumen per hari).
let quotaAt = 0; // waktu terakhir kuota habis terdeteksi (pengecekan koneksi & pengiriman statistik dihentikan sementara)
const RD = { c: {}, sz: {}, pf: 0, at: Date.now() };
const RDL = (() => { try { const x = JSON.parse(localStorage.getItem('pp_rdl') || 'null'); if (x && x.day === dayWIB(Date.now())) return x } catch (e) { } return { day: dayWIB(Date.now()), c: {}, sz: {} } })(); // hitungan baca HARI INI di perangkat ini
let rdlT = 0;
function rdAdd(c, n, sz) {
  if (n > 0) RD.c[c] = (RD.c[c] || 0) + n; if (sz != null) RD.sz[c] = sz;
  const d = dayWIB(Date.now()); if (RDL.day !== d) { RDL.day = d; RDL.c = {}; RDL.sz = {} }
  if (n > 0) RDL.c[c] = (RDL.c[c] || 0) + n; if (sz != null) RDL.sz[c] = sz;
  if (!rdlT) rdlT = setTimeout(() => { rdlT = 0; try { localStorage.setItem('pp_rdl', JSON.stringify(RDL)) } catch (e) { } }, 10000);
}
function rdFlush() {
  try {
    if (!db || !window.firebase || Date.now() - quotaAt < 10 * 60000) return;
    const ks = Object.keys(RD.c), tot = ks.reduce((a, k) => a + RD.c[k], 0);
    if (!tot && !RD.pf) return;
    const FV = firebase.firestore.FieldValue, c = {}, sz = {}; ks.forEach(k => c[k] = FV.increment(RD.c[k])); Object.keys(RD.sz).forEach(k => sz[k] = RD.sz[k]);
    const day = dayWIB(Date.now()), p = { day, c, sz, t: FV.increment(tot) };
    if (me && me.username) p.u = { [me.username]: FV.increment(tot) };
    if (RD.pf) { p.pf = FV.increment(1); RD.pf = 0 }
    RD.c = {}; RD.at = Date.now();
    db.collection('readstat').doc(day).set(p, { merge: true }).catch(() => { });
  } catch (e) { }
}
// pembatas data: koleksi harian hanya memuat N hari terakhir (batas dibulatkan per minggu supaya pencarian sama dan bisa memakai cache lokal). Data lama TETAP ada di server.
const WIN = { requests: 123, records: 123, hlog: 30, sales: 62, sjs: 123, returns: 90, scans: 62, codfail: 62 }; // Picker 4 bulan (requests, records, sjs), Packing 2 bulan (scans, sales), COD Gagal 2 bulan. sales dihitung dari waktu upload
const winOff = () => { try { return Date.now() - Number(localStorage.getItem('pp_winoff') || 0) < 2 * 3600000 } catch (e) { return false } }; // "muat semua data lama" hanya berlaku 2 jam, lalu otomatis kembali dibatasi (agar tidak lupa dimatikan)
// "Tarik Data Lama" (Owner / Dev): per kelompok menu, hanya di perangkat & akun yang menekannya, berlaku 2 jam
const PULL_GRP = { picker: ['requests', 'records', 'sjs'], packing: ['scans', 'sales'], cod: ['codfail'] };
const pullKey = () => 'pp_pull_' + PROJ;
const pullGet = () => { try { const p = JSON.parse(localStorage.getItem(pullKey()) || 'null'); return p && me && p.u === me.username && Date.now() - p.at < 2 * 3600000 ? p : null } catch (e) { return null } };
const winCut = c => {
  const d = WIN[c]; if (!d || winOff()) return 0;
  const W = 7 * 86400000, cut = Math.floor((Date.now() - d * 86400000) / W) * W, p = pullGet();
  if (p) for (const k in p.g) if (PULL_GRP[k] && PULL_GRP[k].includes(c)) return Math.min(cut, p.g[k]); // 0 = semua data
  return cut;
};
const SYNCST = { srv: false, pend: new Set() }; // srv = sudah ada balasan dari server; pend = koleksi yang masih punya tulisan belum terkirim
function syncEval() {
  if (!db) return;
  if (navigator.onLine === false) return setSync('err');
  setSync(SYNCST.srv && !SYNCST.pend.size ? 'ok' : 'wait');
}
function syncTrack(c, m) { if (!m.fromCache) SYNCST.srv = true; m.hasPendingWrites ? SYNCST.pend.add(c) : SYNCST.pend.delete(c); syncEval() }
let probeAt = 0;
function syncProbe(force) {
  if (!db || navigator.onLine === false) return;
  const n = Date.now(); if (n - quotaAt < 10 * 60000 && !force) return; if (!force && n - probeAt < 20000) return; probeAt = n;
  db.collection('_diag').doc('ping').get({ source: 'server' }).then(() => { SYNCST.srv = true; syncEval() }, e => { if (e && (/permission/.test(e.code || '') || isQuota(e))) failSync(e) });
}
function syncBoot() {
  setTimeout(() => syncProbe(true), 1500);
  setInterval(() => { if (!document.hidden && db && !$('#sync').classList.contains('ok') && Date.now() - quotaAt > 10 * 60000) { try { db.enableNetwork() } catch (e) { } syncProbe() } }, 20000); // dihentikan 10 menit saat kuota habis / koneksi macet (panggilan berulang memperparah)
  addEventListener('online', () => { SYNCST.srv = false; setSync('wait'); try { db.enableNetwork() } catch (e) { } syncProbe(true) });
  addEventListener('offline', () => { SYNCST.srv = false; syncEval() });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && db && !$('#sync').classList.contains('ok')) syncProbe(true) });
}
function loadLocal() {
  products = store.get('pp_products', null) || [
    { id: 'p1', name: 'Kaos Polos', variants: [{ n: 'Biru', c: '#3b82f6' }, { n: 'Merah', c: '#ef4444' }, { n: 'Hitam', c: '#1f2937' }] },
    { id: 'p2', name: 'Tas Kanvas', variants: [] }
  ];
  reqs = store.get('pp_requests', []); records = store.get('pp_records', []); photos = store.get('pp_photos', {});
  admins = Object.values(store.get('pp_admins', {})); downloads = store.get('pp_downloads', []); hlog = store.get('pp_hlog', []); returns = store.get('pp_returns', []); rgoods = store.get('pp_rgoods', []); pstock = store.get('pp_pstock', []); scans = store.get('pp_scans', []); scCache = null; codfail = store.get('pp_codfail', []); cfData = store.get('pp_cfdata', null); rolesCfg = store.get('pp_roles', null); hitData = store.get('pp_hitung', null); hitRecs = store.get('pp_hitrec', []);
  [['requests', reqs], ['records', records], ['downloads', downloads], ['hlog', hlog], ['returns', returns], ['rgoods', rgoods], ['pstock', pstock], ['scans', scans], ['admins', admins]].forEach(([c, a]) => fixAdm(c, a, true));
}
// ---- nama admin diseragamkan: HURUF KAPITAL
const UN = t => String(t == null ? '' : t).trim().replace(/\s+/g, ' ').toUpperCase();
const UC = t => String(t == null ? '' : t).trim().toUpperCase();
let admFixN = 0; const fixSent = new Set();
function fixAdm(c, arr, cache) { // data lama berhuruf kecil ikut dikapitalkan; ditulis balik ke server hanya jika data bukan dari cache
  const key = c === 'admins' ? 'name' : 'adm', ch = [];
  arr.forEach(d => { if (d[key] && d[key] !== UN(d[key])) { d[key] = UN(d[key]); const k = c + ':' + (d.id || d.username); if (!fixSent.has(k)) { fixSent.add(k); ch.push([c, 'set', d]) } } });
  admFixN += ch.length;
  if (ch.length && db && !cache) setTimeout(() => commit(ch), 0);
  return arr;
}
// ops: [['koleksi','set',objek] | ['koleksi','del',id]]
/* ---------- antrean scan COD Gagal: scan baru disimpan di perangkat sampai server mengonfirmasi, jadi tidak hilang walau halaman di-refresh / koneksi putus ---------- */
const cfOutKey = () => 'pp_cfq_' + PROJ;
const cfOut = () => store.get(cfOutKey(), {});
const cfOutBusy = new Set();
function cfOutSave(m) { store.set(cfOutKey(), m); if (window.cfOutInfo) cfOutInfo() }
function cfOutDone(sent) { const m = cfOut(); sent.forEach(v => { if (m[v.id] && JSON.stringify(m[v.id]) === JSON.stringify(v)) delete m[v.id] }); cfOutSave(m) } // yang diubah sesudah dikirim tetap antre
const cfOutMerge = a => { const have = new Set(a.map(x => x.id)); return a.concat(Object.values(cfOut()).filter(x => !have.has(x.id))) };
function cfFlush() { // kirim ulang yang belum terkonfirmasi (lebih dari 20 detik)
  if (!db) return;
  Object.values(cfOut()).filter(v => !cfOutBusy.has(v.id) && Date.now() - v.ts > 20000).forEach(v => {
    cfOutBusy.add(v.id);
    db.collection('codfail').doc(v.id).set(v).then(() => cfOutDone([v])).catch(failSync).then(() => cfOutBusy.delete(v.id));
  });
}
setInterval(cfFlush, 15000); window.addEventListener('online', cfFlush);
function commit(ops = []) {
  if (!db) {
    const used = new Set([].concat(...records.map(recPids), ...hlog.map(h => h.pids || [])));
    Object.keys(photos).forEach(k => { if (!used.has(k)) delete photos[k] });
    const ok = store.set('pp_products', products) && store.set('pp_requests', reqs) && store.set('pp_records', records) && store.set('pp_photos', photos) && store.set('pp_downloads', downloads) && store.set('pp_hlog', hlog) && store.set('pp_returns', returns) && store.set('pp_rgoods', rgoods) && store.set('pp_pstock', pstock) && store.set('pp_scans', scans) && store.set('pp_codfail', codfail) && store.set('pp_cfdata', cfData) && store.set('pp_roles', rolesCfg) && store.set('pp_hitung', hitData) && store.set('pp_hitrec', hitRecs);
    if (!ok) loadLocal();
    return ok;
  }
  { const m = cfOut(); let ch = false; // hapus / ubah data scan ikut memperbarui antrean
    ops.forEach(([c, k, v]) => { if (c !== 'codfail') return; const id = k === 'del' ? v : v.id; if (!m[id]) return; ch = true; if (k === 'del') delete m[id]; else m[id] = JSON.parse(JSON.stringify(v)) });
    if (ch) cfOutSave(m) }
  for (let i = 0; i < ops.length; i += 300) {
    const b = db.batch(), sent = ops.slice(i, i + 300).filter(o => o[0] === 'codfail' && o[1] !== 'del').map(o => JSON.parse(JSON.stringify(o[2])));
    ops.slice(i, i + 300).forEach(([c, k, v]) => {
      const ref = db.collection(c).doc(k === 'del' ? v : v[c === 'admins' ? 'username' : 'id']);
      k === 'del' ? b.delete(ref) : b.set(ref, v);
    });
    const t = setTimeout(() => failSync({ message: 'tidak ada respon dari server, data belum terkirim' }), 12000);
    b.commit().then(() => { clearTimeout(t); if (sent.length) cfOutDone(sent); SYNCST.srv = true; syncEval() }).catch(e => { clearTimeout(t); failSync(e) });
  }
  return true;
}
/* ---------- notifikasi singkat (toast): menggantikan alert() besar yang menutup layar ---------- */
let toastT = 0;
function toast(t, ms) {
  let el = document.getElementById('toastBox');
  if (!el) {
    el = document.createElement('div'); el.id = 'toastBox';
    el.style.cssText = 'position:fixed;left:50%;bottom:18px;transform:translateX(-50%);max-width:min(92vw,420px);z-index:99999;background:#1c3550;color:#fff;padding:10px 14px;border-radius:12px;font-size:13px;line-height:1.4;box-shadow:0 6px 22px rgba(0,0,0,.25);cursor:pointer;display:none';
    el.onclick = () => { el.style.display = 'none' }; document.body.appendChild(el);
  }
  el.textContent = t; el.style.display = 'block'; clearTimeout(toastT); toastT = setTimeout(() => { el.style.display = 'none' }, ms || 5000);
}
let failShown = false;
// (quotaAt dideklarasikan di atas) waktu terakhir kuota habis terdeteksi: selama itu, pengecekan koneksi otomatis dihentikan (tidak menambah beban)
const isAssert = e => /INTERNAL ASSERTION/i.test((e && e.message) || ''); // SDK Firestore macet (biasanya efek lanjutan kuota habis / koneksi terputus-sambung berulang)
const isQuota = e => /resource-exhausted/.test((e && e.code) || '') || /quota/i.test((e && e.message) || '');
const QUOTA_MSG = 'Kuota gratis Firebase hari ini habis (50.000 baca / 20.000 tulis). Pulih otomatis sekitar pukul 15.00 WIB.';
let persistOK = false; // true jika cache lokal Firestore aktif: data yang belum terkirim tetap aman di perangkat
// Cek langsung ke server Firestore lewat REST (tanpa SDK). SDK Firebase diam-diam mengulang koneksi saat kuota habis / jaringan bermasalah,
// jadi tanpa cek ini penyebab sebenarnya tidak pernah terlihat.
async function probeServer() {
  const c = FIREBASE_CONFIG; if (!c) return { k: 'none' };
  try {
    const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 10000);
    const r = await fetch('https://firestore.googleapis.com/v1/projects/' + c.projectId + '/databases/(default)/documents/_diag/ping?key=' + encodeURIComponent(c.apiKey), { signal: ctl.signal });
    clearTimeout(tm);
    if (r.ok) return { k: 'ok' };
    const j = await r.json().catch(() => ({})), er = j.error || {}, st = String(er.status || r.status), m = er.message || '';
    if (st === 'NOT_FOUND' && /^document/i.test(m)) return { k: 'ok' }; // "Document ... not found" = dokumen tes belum ada, berarti server terjangkau; "The database ... does not exist" = database belum dibuat
    return { k: st, m };
  } catch (x) { return { k: 'net' } }
}
function whyText(p) {
  const k = p.k, m = p.m ? '\n(Pesan server: ' + p.m + ')' : '';
  if (k === 'RESOURCE_EXHAUSTED' || k === '429') return 'PENYEBAB: ' + QUOTA_MSG;
  if (k === 'PERMISSION_DENIED' || k === '403') return 'PENYEBAB: Firebase menolak akses. Buka Firestore Database > Rules, isi allow read, write: if true; lalu klik Publish. Jika Rules sudah benar, cek pembatasan API key di Google Cloud Console.' + m;
  if (k === 'NOT_FOUND' || k === '404') return 'PENYEBAB: Firestore Database belum dibuat atau Database ID bukan "(default)". Buat database di Firebase Console > Firestore Database.' + m;
  if (k === 'net') return 'PENYEBAB: perangkat ini tidak bisa menjangkau server Firebase. Periksa internet, VPN, ad-blocker, atau jaringan kantor yang memblokir firestore.googleapis.com.';
  if (k === 'ok') return 'Server Firebase dapat dijangkau dan kuota masih normal, tetapi koneksi realtime tertahan (jaringan lambat/diblokir). Tunggu beberapa detik; jika status tidak berubah jadi "Tersinkron", coba ganti jaringan (Wi-Fi/data seluler) atau nonaktifkan ad-blocker, lalu refresh.';
  return 'Status server: ' + k + m;
}
// penyimpanan lokal browser (batas ±5 juta karakter): bila hampir penuh, Firestore bisa macet
const lsChars = () => { try { let n = 0; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); n += k.length + (localStorage.getItem(k) || '').length } return n } catch (e) { return 0 } };
const lsPct = () => Math.round(lsChars() / 5e6 * 100);
setTimeout(() => { if (lsPct() >= 85) toast('⚠ Penyimpanan lokal perangkat ini hampir penuh (' + lsPct() + '%). Hapus data situs lalu login ulang bila aplikasi sering macet.', 9000) }, 6000);
function failSync(e) { // pemberitahuan singkat, tidak berulang (quota: sekali per 15 menit; lainnya: sekali per menit)
  setSync('err');
  if (failShown) return;
  const c = (e && e.code) || '', q = isQuota(e), as = isAssert(e); if (q || as) quotaAt = Date.now();
  failShown = true; setTimeout(() => failShown = false, q ? 15 * 60000 : 60000);
  const keep = persistOK ? ' Data tersimpan di perangkat & terkirim otomatis nanti.' : '';
  if (q) toast('⚠ Kuota Firebase hari ini habis (pulih ±15.00 WIB).' + keep, 7000);
  else if (as) toast('⚠ Koneksi Firebase terhenti (kemungkinan kuota habis, pulih ±15.00 WIB). Tutup lalu buka lagi aplikasinya setelah itu.' + keep, 8000);
  else if (c.includes('permission')) toast('⚠ Firebase menolak akses. Cek Rules Firestore.', 6000);
  else toast('⚠ Gagal sinkron. Cek koneksi internet.' + keep, 6000);
}
const hint = e => {
  const c = (e && e.code) || '';
  if (isQuota(e)) return QUOTA_MSG;
  if (isAssert(e)) return 'PENYEBAB: koneksi Firebase di perangkat ini macet setelah kuota habis / koneksi terputus. Tutup lalu buka lagi aplikasinya (atau refresh keras). Jika kuota habis, pulih otomatis sekitar pukul 15.00 WIB.';
  if (c.includes('permission')) return 'Penyebab: Rules Firestore menolak. Buka Firestore Database > Rules, isi allow read, write: if true; lalu klik Publish.';
  return 'Penyebab paling umum: (1) Firestore Database belum dibuat, atau dibuat dengan Database ID selain "(default)", atau dengan edisi "Enterprise" (pilih edisi Standard); (2) koneksi ke Firebase diblokir ad-blocker/VPN/jaringan kantor; (3) Rules belum di-Publish.';
};
async function diagnose() {
  if (!db) return alert('MODE LOKAL: config Firebase tidak terbaca atau library Firebase gagal dimuat (perlu internet). Data hanya tersimpan di browser ini.');
  setSync('wait');
  try {
    const ref = db.collection('_diag').doc('ping');
    await Promise.race([ref.set({ t: Date.now() }), new Promise((_, no) => setTimeout(() => no({ code: 'timeout', message: 'server tidak merespon dalam 10 detik' }), 10000))]);
    await ref.get({ source: 'server' });
    // (tidak lagi membaca seluruh koleksi dari server: itu memakai ribuan kuota baca setiap kali tombol ini diklik)
    setSync('ok');
    alert('BERHASIL: koneksi ke server Firebase normal.\n\nData di layar aplikasi:\n- Produk: ' + products.length + '\n- Pengajuan: ' + reqs.length + '\n- Purchase: ' + records.length);
  } catch (e) {
    setSync('err');
    const why = isQuota(e) || (e.code || '').includes('permission') ? hint(e) : whyText(await probeServer());
    alert('GAGAL' + (e.code && e.code !== 'timeout' ? ' (' + e.code + ')' : '') + ': ' + (e.message || e) + '\n\n' + why);
  }
}
$('#sync').onclick = diagnose; $('#sync').title = 'Klik untuk tes koneksi Firebase';
$('#projBtn').textContent = '🗄️ Data ' + (PROJ === 'lama' ? 'LAMA' : 'BARU');
$('#projBtn').title = 'Klik untuk pindah ke data ' + (PROJ === 'lama' ? 'BARU' : 'LAMA');
$('#projBtn').onclick = () => {
  const to = PROJ === 'lama' ? 'baru' : 'lama';
  if (!confirm('Pindah ke data ' + to.toUpperCase() + '? Halaman akan dimuat ulang. Data di kedua project tetap aman dan tidak ada yang dihapus.')) return;
  try { localStorage.setItem('pp_proj', to) } catch (e) {}
  location.reload();
};
function refresh() {
  fillAdm();
  if (typeof window.hgHist === 'function' && $('#hg').classList.contains('on')) hgHist();
  if ($('#pg').classList.contains('on')) renderReqs(); // hanya menggambar halaman yang sedang dibuka (go() menggambar halaman lain saat dibuka)
  if ($('#pr').classList.contains('on')) renderProducts();
  if ($('#in').classList.contains('on')) renderAuto();
  if ($('#pr').classList.contains('on')) { brLists() }
  if ($('#gd').classList.contains('on')) renderGd();
  if (!$('#gdmdl').hidden) renderGdDetail();
  if ($('#br').classList.contains('on')) { brLists(); renderBr() }
  if ($('#pu').classList.contains('on')) renderTable();
  if ($('#dl').classList.contains('on')) renderDl();
  if ($('#ow').classList.contains('on') && !(owTab === 'adm' && roleDirty)) renderOw();
  if ($('#rw').classList.contains('on')) renderRw();
  if ($('#bd').classList.contains('on')) renderBd();
  if ($('#sc').classList.contains('on')) renderSc();
  if ($('#scn').classList.contains('on')) renderSn();
  if (window.renderCf && $('#cf').classList.contains('on')) renderCf();
  if (window.renderSq && $('#sq').classList.contains('on')) renderSq();
  if (window.renderGs && $('#gs').classList.contains('on')) renderGs();
  if (window.renderPk && $('#pk').classList.contains('on')) renderPk();
  renderNotif();
}
let rfT = 0;
function refreshSoon() { if (rfT) return; rfT = setTimeout(() => { rfT = 0; refresh() }, 200) } // gabungkan banyak update Firestore beruntun menjadi satu kali gambar ulang
function startSync() {
  if (!FIREBASE_CONFIG || !window.firebase) { loadLocal(); setSync('loc'); refresh(); return }
  try {
    firebase.initializeApp(FIREBASE_CONFIG); db = firebase.firestore(); db.settings({ experimentalAutoDetectLongPolling: true, merge: true }); db = hrRouter(db); setSync('wait');
    // cache lokal (IndexedDB): saat halaman dibuka ulang, data yang tidak berubah dibaca dari perangkat, bukan dari server -> hemat kuota baca
    try { db.enablePersistence({ synchronizeTabs: true }).then(() => persistOK = true).catch(() => { RD.pf = 1 }) } catch (e) {}
    const on = fsOn;
    on('products', a => products = a.sort(((c) => (x, y) => c.compare(String(x.name || ''), String(y.name || '')))(new Intl.Collator())));
    on('requests', (a, fc) => reqs = fixAdm('requests', a, fc).sort((x, y) => y.ts - x.ts));
    on('records', (a, fc) => records = fixAdm('records', a, fc).sort((x, y) => y.ts - x.ts));
    // foto TIDAK lagi dibaca semua sekaligus (satu dokumen foto besar & banyak); diambil satu per satu saat dilihat/diedit (lihat photoLoad)
    db.collection('admins').onSnapshot({ includeMetadataChanges: true }, sn => { // dokumen akun harus ber-ID username; salinan berID acak (sisa bug) dihapus otomatis
      try {
        if (!sn.metadata.fromCache && me && me.username && !sn.docs.some(d => d.id === me.username)) forceLogout('Akses akun ini telah dihapus oleh pemilik.'); // akun yang dihapus langsung dikeluarkan
        const docs = sn.docs.map(d => ({ id: d.id, data: d.data() })), have = new Set(docs.map(x => x.id));
        const dup = docs.filter(x => x.data.username && x.id !== x.data.username && have.has(x.data.username));
        if (dup.length && !sn.metadata.fromCache) setTimeout(() => commit(dup.map(x => ['admins', 'del', x.id])), 0);
        admins = fixAdm('admins', docs.filter(x => !dup.includes(x)).map(x => x.data), sn.metadata.fromCache); syncMe();
        if (!sn.metadata.fromCache) ensureSuper();
      } catch (e) { console.error('admins', e) }
      syncTrack('admins', sn.metadata); refreshSoon();
    }, e => failSync(e));
    on('returns', (a, fc) => returns = fixAdm('returns', a, fc).sort((x, y) => y.ts - x.ts));
    on('rgoods', (a, fc) => rgoods = fixAdm('rgoods', a, fc).sort((x, y) => y.ts - x.ts));
    on('pstock', (a, fc) => pstock = fixAdm('pstock', a, fc).sort((x, y) => y.ts - x.ts));
    // koleksi besar yang jarang dipakai: baru dibaca dari server saat menunya dibuka (hemat kuota baca & lebih ringan saat web dibuka)
    lazyOn('scans', (a, fc) => { scans = fixAdm('scans', a, fc); scCache = null });
    lazyOn('codfail', a => codfail = cfOutMerge(a));
    lazyOn('hitrec', a => hitRecs = a.sort((x, y) => y.ts - x.ts));
    lazyOn('secemp', a => secEmp = a); // Security: karyawan + status izin keluar yang sedang berjalan
    lazyOn('seclog', a => secLog = a); // Security: rekap izin keluar
    on('settings', a => { rolesCfg = a.find(x => x.id === 'roles') || null; setTimeout(applyRole, 0); // hak akses dari server langsung diterapkan
      cfData = a.find(x => x.id === 'cfdata') || null; hitData = a.find(x => x.id === 'hitung') || null; const w = a.find(x => x.id === 'wa'); if (w && Array.isArray(w.nums)) { waNums = w.nums; store.set('pp_wa', waNums) } const w2 = a.find(x => x.id === 'waadm'); if (w2 && w2.map) { window.waAdmMap = w2.map; store.set('pp_waadm', w2.map) } applyRole() });
    lazyOn('downloads', (a, fc) => downloads = fixAdm('downloads', a, fc).sort((x, y) => y.ts - x.ts));
    lazyOn('hlog', (a, fc) => hlog = fixAdm('hlog', a, fc).sort((x, y) => y.ts - x.ts));
    syncBoot();
    setInterval(rdFlush, 10 * 60000); document.addEventListener('visibilitychange', () => { if (document.hidden && Date.now() - RD.at > 120000) rdFlush() });
  } catch (e) { db = null; loadLocal(); setSync('err'); refresh() }
}
/* ---------- listener Firestore: fsOn = langsung aktif, lazyOn + lazyEnsure = aktif saat dibutuhkan ---------- */
function fsOn(c, fn) {
  let first = true, was = true; // was = snapshot sebelumnya berasal dari cache
  const cut = winCut(c), ref = cut ? db.collection(c).where('ts', '>=', cut) : db.collection(c); // koleksi harian: hanya N hari terakhir
  return ref.onSnapshot({ includeMetadataChanges: true }, s => {
    const m = s.metadata;
    if (!m.fromCache) { let n = 0; s.docChanges().forEach(x => { if (x.type !== 'removed') n++ }); rdAdd(c, n, s.size) }
    // data digambar ulang hanya bila benar-benar berubah, pertama kali, atau saat peralihan cache -> server (perubahan metadata saja tidak memicu gambar ulang)
    if (first || (was && !m.fromCache) || s.docChanges().length) { first = false; try { fn(s.docs.map(d => d.data()), m.fromCache) } catch (e) { console.error(c, e) } refreshSoon() }
    was = m.fromCache; syncTrack(c, m);
  }, e => failSync(e));
}
const LAZY = {}; // koleksi -> { fn, on, ready }
const lazyOn = (c, fn) => { LAZY[c] = { fn, on: false, ready: false } };
function lazyEnsure(...cs) {
  if (!db) return;
  cs.forEach(c => { const z = LAZY[c]; if (!z || z.on) return; z.on = true; fsOn(c, (a, fc) => { z.ready = true; z.fn(a, fc) }) });
}
const lazyReady = c => !db || !LAZY[c] || LAZY[c].ready;
const PAGE_DATA = { sq: ['secemp', 'seclog'], scn: ['scans'], sc: ['scans'], cf: ['codfail'], hg: ['hitrec'], dl: ['hlog', 'downloads'], rw: ['hlog', 'downloads'], hs: ['hlog', 'downloads'], ow: ['hlog', 'downloads', 'scans'] };

/* ---------- menu & hamburger ---------- */
const TT = { us: ['Upload Surat Jalan', 'Ubah PDF / Excel Pengajuan menjadi PDF Surat Jalan'], sq: ['Security', 'Izin keluar kantor karyawan: timer, alasan, dan rekap izin'], gs: ['Gudang Sukses', 'Surat jalan pengajuan barang online per kode asal, siap di-print (A4)'], pk: ['Picker Gudang', 'Hilangkan barang yang tidak ada dari daftar, lalu Submit'], hg: ['Hitungan', 'Hitung harga jual per marketplace (Tiktok & Shopee)'], cf: ['COD Gagal', 'Scan retur COD gagal dan cocokkan dengan manifest ekspedisi'], pg: ['Pengajuan', 'Hari ini tampil di atas; hari sebelumnya masuk riwayat per bulan (ganti hari pukul 00.00 WIB)'], in: ['Input Barang Masuk', 'Catat barang yang diterima berdasarkan pengajuan'], pu: ['Purchase', 'Riwayat penerimaan barang'], rt: ['Input Retur', 'Form retur / pengembalian barang'], bd: ['Laporan Retur', 'Hasil input retur marketplace, bisa diedit'], rw: ['Riwayat', 'Riwayat edit & hapus; data lama bisa dipulihkan'], ow: ['Dashboard Khusus', 'Kontrol admin & analisa pemasaran (khusus pemilik)'], dl: ['Download', 'Riwayat export Excel / PDF, bisa difilter dan diexport gabungan'], pr: ['Database Produk', 'Input produk satuan / massal (SKU, varian, Barcode & QR) dan stok produk'], gd: ['Barang Gudang', 'Cek barang retur / cancel yang tersedia sebelum mengajukan lagi'], br: ['Barang Retur', 'Input barang retur; otomatis masuk ke Barang Gudang'], scn: ['Scan', 'Scan Barcode / QR lewat kamera; hasil masuk ke Data Scanner dan hanya terlihat oleh akun yang men-scan'], sc: ['Data Scanner', 'Upload data scan dari Excel (ekspedisi, resi, jam scan, PIC); hari ini tampil di atas, sebelumnya masuk riwayat'], dj: ['Data Penjualan', 'Upload data BigSeller (resi, produk, variasi, jumlah, jasa kirim, marketplace, toko); hanya Owner & Admin'] };
// menu terakhir yang dibuka disimpan per tab browser, supaya refresh halaman tidak kembali ke menu awal
const PGK = 'pp_lastpage';
const pageSave = t => { try { if (t && t !== 'ow' && me) sessionStorage.setItem(PGK, JSON.stringify({ u: me.username, t })) } catch (e) { } };
const pageSaved = () => { try { const v = JSON.parse(sessionStorage.getItem(PGK) || 'null'); return v && me && v.u === me.username && TT[v.t] && can(v.t) ? v.t : '' } catch (e) { return '' } };
let PGBOOT = true; // true = halaman baru dibuka / di-refresh dan menu terakhir belum dipulihkan (index.html selalu memulai dari Pengajuan)
let PGAUTO = false; // true = menu yang tampil hanya pilihan otomatis (bukan pilihan pengguna)
function go(t, auto) {
  if (!can(t)) { t = firstPage(); if (!t) return; auto = true }
  PGAUTO = !!auto; if (!auto) { PGBOOT = false; pageSave(t) }
  if (PAGE_DATA[t]) lazyEnsure(...PAGE_DATA[t]); // data menu ini baru dibaca saat menunya dibuka
  $$('nav button[data-t]').forEach(b => b.classList.toggle('on', b.dataset.t === t));
  $$('.ng').forEach(g => { g.classList.remove('open'); g.firstElementChild.classList.toggle('on', g.dataset.p.split(',').includes(t)) });
  $$('.sec').forEach(s => s.classList.toggle('on', s.id === t));
  $('#nav').classList.remove('open'); $('#pt').textContent = TT[t][0]; $('#ps').textContent = TT[t][1];
  if (t === 'pu') renderTable();
  if (t === 'dl') renderDl();
  if (t === 'ow') renderOw();
  if (t === 'hg' && window.renderHg) renderHg();
  if (t === 'sq' && window.renderSq) renderSq();
  if (t === 'rw') renderRw();
  if (t === 'bd') renderBd();
  if (t === 'sc') { renderSc(); if (window.djEnsure) djEnsure() }
  try { if (t !== 'scn') snCamStop() } catch (e) {}
  try { if (t !== 'cf' && window.cfCamStop) cfCamStop() } catch (e) {}
  if (t === 'cf' && window.renderCf) renderCf(true);
  if (t === 'scn') { renderSn(); setTimeout(() => { const i = $('#snIn'); if (i) i.focus({ preventScroll: true }) }, 50) }
  if (t === 'pr') { brLists(); renderProducts() }
  if (t === 'gd') renderGd();
  if (t === 'br') { brLists(); renderBr() }
  if (t === 'pg') renderReqs();
  if (t === 'in') refreshBlocks();
  if (t === 'dj' && window.renderDj) renderDj();
  if ((t === 'gs' || t === 'pk') && window.sjCloseAll) sjCloseAll(t); // membuka menu: semua surat jalan tertutup
  if (t === 'gs' && window.renderGs) renderGs();
  if (t === 'pk' && window.renderPk) renderPk();
}
// klik menu: tampilan menu langsung menutup & tombol langsung aktif, baru halaman digambar (tidak terasa macet saat datanya banyak)
$$('nav button[data-t]').forEach(b => b.onclick = () => {
  $('#nav').classList.remove('open'); $$('.ng').forEach(g => g.classList.remove('open')); b.classList.add('on');
  requestAnimationFrame(() => setTimeout(() => go(b.dataset.t), 0));
});
$$('.ng > button').forEach(b => b.onclick = e => { e.stopPropagation(); const g = b.parentElement, was = g.classList.contains('open'); $$('.ng').forEach(x => x.classList.remove('open')); g.classList.toggle('open', !was) });
$('#burger').onclick = e => { e.stopPropagation(); $('#nav').classList.toggle('open') };
document.addEventListener('click', e => { if (!e.target.closest('#nav')) $('#nav').classList.remove('open'); if (!e.target.closest('.ng')) $$('.ng').forEach(g => g.classList.remove('open')) });
$$('select[data-th]').forEach(s => { // dropdown Tahap 1 - Tahap 10
  s.innerHTML = `<option value="">${s.dataset.th}</option>` + Array.from({ length: TAHAP_MAX }, (_, i) => `<option value="${i + 1}">Tahap ${i + 1}</option>`).join('');
});
$$('select[data-src]').forEach(s => {
  s.innerHTML = `<option value="">${s.dataset.src}</option>` + SRC.map(x => `<option>${x}</option>`).join('');
});
// pembatasan data per admin: hanya Owner & Retur yang boleh melihat data semua admin; role lain hanya melihat data miliknya sendiri
const seeAll = () => hasRole('Owner') || hasRole('Retur');
const mine = x => seeAll() || (x.adm || '') === (me ? me.name : '');
const retRole = () => hasRole('Retur') || hasRole('Owner'); // filter Nama Admin di menu Retur: role Retur (dan Owner)
const retAdmF = id => retRole() ? $(id).value : '';
const admF = id => hasRole('Owner') ? $(id).value : ''; // filter Nama Admin hanya berlaku untuk Owner
function fillAdm() { // daftar nama admin = akun terdaftar + nama yang sudah tercatat di data (non-Owner/Retur: hanya namanya sendiri)
  const names = seeAll() ? [...new Set(admins.map(a => a.name).concat(reqs.map(r => r.adm), records.map(r => r.adm), downloads.map(r => r.adm), hlog.map(r => r.adm), returns.map(r => r.adm), rgoods.map(r => r.adm)).filter(Boolean))].sort((a, b) => a.localeCompare(b)) : (me && me.name ? [me.name] : []);
  $$('.ownadm').forEach(w => w.hidden = !hasRole('Owner'));
  $$('.retadm').forEach(w => w.hidden = !retRole());
  const sig = names.join('\u0001');
  $$('select[data-adm]').forEach(s => {
    if (s._sig === sig) return; // daftar nama tidak berubah: jangan gambar ulang (hemat waktu)
    const v = s.value;
    s.innerHTML = `<option value="">${s.dataset.adm}</option>` + names.map(x => `<option>${esc(x)}</option>`).join('');
    s.value = v; s._sig = sig;
  });
}
/* ---------- tombol x (hapus teks) pada kolom pencarian ---------- */
function addClear(inp) {
  const w = document.createElement('span'); w.className = 'clrw';
  inp.parentNode.insertBefore(w, inp); w.appendChild(inp);
  const b = document.createElement('button'); b.type = 'button'; b.className = 'clrx'; b.textContent = '×'; b.hidden = !inp.value;
  b.setAttribute('aria-label', 'Hapus teks'); w.appendChild(b);
  const upd = inp._upd = () => { b.hidden = !inp.value };
  inp.addEventListener('input', upd);
  b.onclick = () => { inp.value = ''; inp.dispatchEvent(new Event('input', { bubbles: true })); inp.focus() };
  return upd;
}

/* ---------- pencarian pintar Pengajuan ---------- */
// warna Indonesia = Inggris, sehingga "merah" juga menemukan "RED"
const WARNA_SAMA = [['merah', 'red'], ['hitam', 'black'], ['putih', 'white'], ['biru', 'blue'], ['hijau', 'green'], ['kuning', 'yellow'], ['abu', 'gray', 'grey'], ['silver', 'perak'], ['gold', 'emas'], ['ungu', 'purple'], ['orange', 'oranye', 'jingga'], ['pink', 'merah muda'], ['coklat', 'cokelat', 'brown']];
const rapat = t => String(t || '').toLowerCase().replace(/[^a-z0-9]+/g, ''); // abaikan spasi & tanda baca: "w-3341" = "W3341"
// satu baris per varian, dari Database Produk dan List Produk Inputan; SEMUA kata yang diketik harus ada di baris itu
function cariPintar(list, q) {
  const kata = q.toLowerCase().split(/\s+/).filter(Boolean).map(k => {
    const g = WARNA_SAMA.find(x => x.includes(k));
    return (g || [k]).map(rapat).filter(Boolean);
  }).filter(a => a.length);
  const out = [];
  list.forEach(p => {
    const vs = p.variants && p.variants.length ? p.variants : [null];
    vs.forEach((v, vi) => {
      const vn = v ? normName(v.n) : '', sku = String((v ? v.sku : p.sku) || '').toUpperCase();
      const isi = [p.name, vn, sku, p.sku || ''].map(rapat), gabung = rapat(p.name + ' ' + vn);
      if (kata.every(alt => alt.some(k => gabung.includes(k) || isi.some(f => f.includes(k))))) {
        const persis = sku && rapat(sku) === rapat(q);
        out.push({ p, vi: v ? vi : -1, vn, sku, c: v ? v.c : '', urut: persis ? -1 : p.gd ? 2 : p.inp ? 1 : 0 });
      }
    });
  });
  const utama = out.filter(r => !r.p.gd); // Barang Gudang (belum ada di keduanya) hanya muncul bila tidak ada hasil lain
  return (utama.length ? utama : out).sort((a, b) => a.urut - b.urut || String(a.p.name).localeCompare(String(b.p.name)) || a.vn.localeCompare(b.vn));
}
const barisCari = r => `<div class="srow" data-id="${esc(r.p.id)}" data-vi="${r.vi}">${r.c ? `<span class="sw" style="background:${esc(r.c)}"></span>` : '<span class="sw kosong"></span>'}<span class="snm"><b>${esc(r.p.name)}${r.vn ? ' · ' + esc(r.vn) : ''}</b><small>${r.sku ? esc(r.sku) + ' · ' : ''}${r.p.gd ? 'Barang Gudang' : r.p.inp ? 'List Produk Inputan' : 'Database Produk'}</small></span></div>`;

/* ---------- komponen: pencarian produk ---------- */
function psearch(box, opts, onPick, onText, tiered) { // onText: aktifkan mode ketik produk baru (HURUF KAPITAL); tiered: saran berjenjang (Database Produk dulu, List Produk Inputan / Barang Gudang hanya bila tidak ada yang cocok)
  box.classList.add('pop');
  box.innerHTML = '<input placeholder="Cari produk..." autocomplete="off"><div class="list sug"></div>';
  const i = box.querySelector('input'), l = box.querySelector('.sug'), upd = addClear(i);
  let hasil = [], tampil = 0;
  const tambah = () => { if (tampil >= hasil.length) return; l.insertAdjacentHTML('beforeend', hasil.slice(tampil, tampil + 60).map(barisCari).join('')); tampil += 60 };
  if (tiered) { l.classList.add('pintar'); l.addEventListener('scroll', () => { if (l.scrollTop + l.clientHeight > l.scrollHeight - 80) tambah() }, { passive: true }) }
  const show = () => {
    const q = i.value.trim().toLowerCase();
    const sk = p => String(p.sku || '').toUpperCase().split(/\s+/).concat((p.variants || []).map(v => String(v.sku || '').toUpperCase())).filter(Boolean);
    if (tiered) { // Pengajuan: tampilkan semua hasil, 60 baris pertama lalu bertambah saat digeser
      hasil = cariPintar(opts(), q); tampil = 0; l.innerHTML = hasil.length ? `<p class="scount">${hasil.length} hasil</p>` : '<em>Tidak ditemukan. Produk baru akan ditambahkan saat disimpan.</em>';
      l.scrollTop = 0; tambah(); l.classList.add('open'); return;
    }
    let m = opts().filter(p => tokOk(normName(p.name) + ' ' + (p.variants || []).map(v => normName(v.n)).join(' ') + ' ' + sk(p).join(' '), q));
    l.innerHTML = m.length ? m.map(p => { const h = q ? sk(p).filter(k => tokOk(k, q)).slice(0, 3) : []; return `<div data-id="${esc(p.id)}">${esc(p.name)}${h.length ? ' <small style="opacity:.65">· ' + esc(h.join(', ')) + '</small>' : ''}${p.gd ? ' <small style="opacity:.6">· Barang Gudang</small>' : ''}</div>` }).join('') : '<em>' + (onText ? 'Tidak ditemukan. Produk baru akan ditambahkan saat disimpan.' : 'Produk tidak ditemukan') + '</em>';
    l.classList.add('open');
  };
  let pick = null;
  if (onText) { i.style.textTransform = 'uppercase'; i.placeholder = 'Cari / ketik nama produk...' }
  i.oninput = () => {
    if (onText) { const s = i.selectionStart; i.value = i.value.toUpperCase(); i.setSelectionRange(s, s) }
    pick = null; onPick(null); if (onText) onText(i.value.trim()); show();
  };
  i.onfocus = show;
  i.enterKeyHint = 'next';
  l.addEventListener('mousedown', e => e.preventDefault()); // memilih saran tidak menghilangkan fokus
  i.addEventListener('blur', () => setTimeout(() => l.classList.remove('open'), 150)); // daftar tertutup saat pindah kolom
  i.addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    e.preventDefault(); l.classList.remove('open');
    const nx = box.dataset.next && $(box.dataset.next);
    nx && !nx.closest('[hidden]') ? nx.focus() : i.blur();
  });
  l.onclick = e => {
    const row = e.target.closest('[data-id]'); if (!row) return;
    pick = opts().find(x => String(x.id) === row.dataset.id); if (!pick) return;
    const typed = i.value, vi = row.dataset.vi === undefined ? -1 : +row.dataset.vi;
    i.value = pick.name; upd(); l.classList.remove('open'); onPick(pick, typed, vi);
  };
  document.addEventListener('click', e => { if (!box.contains(e.target)) l.classList.remove('open') });
  return { get: () => pick, text: () => i.value.trim(), set(v) { i.value = v; upd(); pick = null }, reset() { i.value = ''; upd(); pick = null; onPick(null) } };
}

/* ---------- PENGAJUAN ---------- */
let pgProd = null, pgVar = null;
let pgNew = false, pgAdd = false;
// sumber pencarian: Database Produk + barang yang hanya ada di Barang Gudang / stok (belum masuk Database Produk)
function pgOpts() {
  const have = new Set(products.map(p => normName(p.name))), m = new Map();
  const add = (n, vn, vc) => {
    n = normName(n); if (!n || have.has(n)) return;
    let g = m.get(n); if (!g) { g = { id: 'gd:' + n, name: n, variants: [], gd: true }; m.set(n, g) }
    vn = normName(vn); if (vn && !g.variants.some(v => v.n === vn)) g.variants.push({ n: vn, c: vc || toHex(vn) || '#4a7bd0' });
  };
  gdStock().forEach(g => add(g.name, g.vn));
  stockRows().forEach(r => add(r.prod, r.vn, r.vc));
  return products.concat([...m.values()].sort((a, b) => a.name.localeCompare(b.name)));
}
function skuFind(t) { // SKU persis -> { p, v }
  t = String(t || '').trim().toUpperCase(); if (!t) return null;
  for (const p of products) { if (p.sku && String(p.sku).toUpperCase() === t) return { p, v: null }; const v = (p.variants || []).find(x => x.sku && String(x.sku).toUpperCase() === t); if (v) return { p, v } }
  return null;
}
const pgSearch = psearch($('#pgSearch'), pgOpts, (p, typed, vi) => {
  pgProd = p; pgVar = null; pgAdd = false; pgNewUI();
  const f = p && !p.gd && typed ? skuFind(typed) : null; if (f && f.p === p && f.v) pgVar = f.v; // memilih lewat SKU varian: warna terisi otomatis
  if (p && vi >= 0 && p.variants[vi]) pgVar = p.variants[vi]; // baris varian dipilih: warna terisi otomatis
  pgVarUI();
}, t => {
  const p = pgOpts().find(x => normName(x.name) === normName(t)), f = p ? null : skuFind(t); // SKU diketik persis: otomatis jadi produk itu, bukan produk baru
  pgProd = p || (f ? f.p : null); pgVar = f && f.v ? f.v : null; pgAdd = false; pgNewUI(); pgVarUI();
}, true);
$('#pgSearch').dataset.next = '#pgVarName';
function pgNewUI() { // isian warna manual: untuk produk baru, atau varian baru pada produk yang sudah ada
  if (!pgProd) pgAdd = false;
  pgNew = (!pgProd && pgSearch.text() !== '') || (!!pgProd && (pgAdd || !pgProd.variants.length)); // warna wajib: produk tanpa varian harus isi warna
  $('#pgNew').hidden = !pgNew; $('#pgVarWrap').hidden = pgNew;
  $('#pgToggle').hidden = !pgProd || !pgProd.variants.length; $('#pgToggle').textContent = pgAdd ? 'Pilih dari daftar warna' : '+ Warna baru';
}
$('#pgToggle').onclick = () => { pgAdd = !pgAdd; pgVar = null; pgNewUI(); pgVarUI() };
$('#pgVarName').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('#pgMin').focus() } });
$('#pgVarName').oninput = e => {
  const s = e.target.selectionStart; e.target.value = e.target.value.toUpperCase(); e.target.setSelectionRange(s, s);
  const c = toHex(e.target.value); if (c) $('#pgVarCol').value = c; // MERAH -> warna merah otomatis
};
function pgVarUI() {
  const b = $('#pgVar'), L = $('#pgVarList'), s = b.querySelector('.sw');
  L.classList.remove('open');
  if (pgVar) { s.style.cssText = `background:${pgVar.c}`; $('#pgVarTxt').textContent = '' }
  else {
    s.style.cssText = 'background:transparent;border-style:dashed';
    $('#pgVarTxt').textContent = pgProd && !pgProd.variants.length ? 'Tidak ada varian' : 'Pilih warna';
  }
  if (pgProd && pgProd.variants.length) {
    b.disabled = false;
    L.innerHTML = pgProd.variants.map((v, i) => `<span class="sw" data-i="${i}" title="${esc(v.n)}" style="background:${v.c}"></span>`).join('');
  } else { b.disabled = true; L.innerHTML = '' }
  gdHint();
}
$('#pgVar').onclick = () => $('#pgVarList').classList.toggle('open');
$('#pgVarList').onclick = e => {
  const i = e.target.dataset.i; if (i === undefined) return;
  pgVar = pgProd.variants[i]; pgVarUI();
};
document.addEventListener('click', e => { if (!e.target.closest('#pgVar,#pgVarList')) $('#pgVarList').classList.remove('open') });

$('#pgSubmit').onclick = () => {
  const typed = normName(pgSearch.text());
  let prod = pgProd, vr = pgVar;
  if (!prod && !typed) return msg('#pgMsg', 'Pilih produk dari hasil pencarian atau ketik nama produk baru.');
  if (prod && prod.variants.length && !pgAdd && !vr) return msg('#pgMsg', 'Warna wajib diisi. Pilih varian warna.');
  const m = parseInt($('#pgMin').value, 10), src = $('#pgSrc').value, adm = me ? me.name : ''; // nama admin otomatis dari akun yang login (tamu: kosong)
  if (!(m >= 1)) return msg('#pgMsg', 'Isi jumlah barang diminta (angka).');
  if (!src) return msg('#pgMsg', 'Pilih asal barang.');
  const th = parseInt($('#pgTh').value, 10);
  if (!(th >= 1 && th <= TAHAP_MAX)) return msg('#pgMsg', 'Pilih tahap pengajuan (wajib).');
  if (!tahapOk(th, adm, src, dayWIB(Date.now()))) return msg('#pgMsg', tahapErr(th, adm, src));
  const ops = []; let np = null, nvAdded = null, isiWarna = pgNew;
  if (!(prod && !prod.gd && (vr ? vr.sku : !isiWarna && prod.sku))) { // belum ber-SKU: cari produk ber-SKU yang namanya sama
    skuC = null;
    const nm = prod ? prod.name : typed, wrn = isiWarna ? $('#pgVarName').value : vr ? vr.n : '', hit = skuCocok(nm, wrn);
    const p = hit && products.find(x => normName(x.name) === normName(hit.p.name)); // harus sudah ada di Database Produk
    const v = p && hit.v ? (p.variants || []).find(x => normName(x.n) === normName(hit.v.n)) : null;
    if (p && (hit.v ? v : !(p.variants || []).length)) { prod = p; vr = v; isiWarna = false }
  }
  if (!prod || prod.gd) { // produk yang belum ada di Database Produk: masuk ke "List Produk Inputan" (bisa dihapus Owner)
    const g = prod; np = prod = { id: uid(), name: g ? g.name : typed, variants: g ? g.variants.map(v => ({ n: v.n, c: v.c })) : [], inp: true, by: adm, ts: Date.now() };
    if (vr) vr = prod.variants.find(v => v.n === vr.n) || null;
    products.push(np);
  }
  if (isiWarna) { // warna diketik: pakai varian yang sama jika sudah ada, kalau belum tambahkan ke produk yang sama
    const vt = normName($('#pgVarName').value);
    if (!vt) { if (np) products.pop(); return msg('#pgMsg', 'Warna wajib diisi. Ketik nama warna, mis. MERAH.') }
    vr = prod.variants.find(v => normName(v.n) === vt);
    if (!vr) { vr = { n: vt, c: $('#pgVarCol').value }; prod.variants.push(vr); nvAdded = vt }
  }
  if (np || nvAdded) ops.push(['products', 'set', prod]);
  const vn = vr ? vr.n : '', vc = vr ? vr.c : '';
  // produk + warna + asal yang sama (hari ini) digabung, jumlah diminta dijumlahkan
  const ex = np ? null : todayReqs().find(r => String(r.pid) === String(prod.id) && r.vn === vn && r.vc === vc && r.src === src && (r.adm || '') === adm && (r.tahap || 0) === th);
  const now = Date.now();
  if (ex) {
    ex.hist = reqHist(ex).concat({ ts: now, n: m }); // catat jam input tambahan
    ex.min += m; ops.push(['requests', 'set', ex]);
    records.filter(x => x.rid === ex.id).forEach(x => { x.min = ex.min; ops.push(['records', 'set', x]) });
  } else {
    const q = { id: uid(), ts: now, pid: prod.id, prod: prod.name, vn, vc, min: m, ada: 0, src, adm, tahap: th, hist: [{ ts: now, n: m }] };
    reqs.unshift(q); ops.push(['requests', 'set', q]);
  }
  if (!commit(ops)) return msg('#pgMsg', 'Penyimpanan penuh.');
  pgSearch.reset(); $('#pgMin').value = ''; $('#pgSrc').value = ''; $('#pgVarName').value = ''; $('#pgVarCol').value = '#4a7bd0';
  msg('#pgMsg', ex ? 'Digabung dengan pengajuan yang sama. Total diminta: ' + ex.min + ' pcs.'
    : np ? 'Produk "' + np.name + '" belum ada di Database Produk, masuk ke List Produk Inputan. Pengajuan tersimpan.'
    : nvAdded ? 'Varian "' + nvAdded + '" ditambahkan ke produk ' + prod.name + ', pengajuan tersimpan.' : 'Pengajuan tersimpan.', true);
  renderReqs(); renderProducts();
};
// Tahap harus berurutan PER ADMIN + PER ASAL BARANG (per hari): Tahap 1 boleh langsung, Tahap 2 hanya jika admin itu sudah punya Tahap 1 untuk asal barang yang sama, Tahap 3 hanya jika sudah ada Tahap 2, dst.
const tahapOk = (n, adm, src, day, selfId) => n <= 1 || reqs.some(x => x.id !== selfId && (x.adm || '') === (adm || '') && (x.src || '') === (src || '') && dayWIB(x.ts) === day && Number(x.tahap) === n - 1);
const tahapErr = (n, adm, src) => 'Tahap ' + n + ' ditolak: ' + (adm ? 'admin ' + adm + ', ' : '') + 'asal barang ' + (src || '-') + ' belum punya pengajuan Tahap ' + (n - 1) + ' hari ini. Ajukan Tahap ' + (n - 1) + ' untuk asal barang ini dulu (Tahap 1 boleh langsung, dan Tahap yang sama boleh diajukan berulang).';
const todayReqs = () => reqs.filter(r => mine(r) && dayWIB(r.ts) === dayWIB(Date.now()));
const openHist = {}; // id pengajuan -> daftar jam input sedang dibuka
const histLab = (r, x) => ymd(x.ts) === ymd(r.ts) ? hm(x.ts) : tsFmt(x.ts);
const histBtn = r => { const h = reqHist(r); return h.length > 1 ? `<button type="button" class="arw${openHist[r.id] ? ' on' : ''}" data-hist="${r.id}" title="Lihat jam input">${h.length}×</button>` : '' };
const histRow = r => {
  const h = reqHist(r); if (h.length < 2) return '';
  return `<tr class="hrow" data-for="${r.id}"${openHist[r.id] ? '' : ' hidden'}><td></td><td colspan="10"><table class="mt"><thead><tr><th>Produk</th><th>Varian</th><th>Ada / Diajukan</th><th>Waktu input</th><th></th></tr></thead><tbody>`
    + reqEntries(r).map(x => `<tr><td>${esc(r.prod)}</td><td>${r.vc ? sw(r.vc, r.vn) + ' ' : ''}${esc(r.vn || '-')}</td><td>${x.a} / ${x.n} pcs</td><td>${tsFmt(x.ts)}</td><td class="nw"><button class="btn ghost sm" data-hedit="${r.id}" data-ts="${x.ts}">Edit</button> <button class="btn ghost sm" data-hdel="${r.id}" data-ts="${x.ts}">Hapus</button></td></tr>`).join('') + '</tbody></table></td></tr>';
};
/* ---------- SKU: diambil dari Database Produk (nama produk + varian) ---------- */
let skuC = null;
function skuIdx() {
  if (skuC) return skuC; const m = new Map();
  products.forEach(p => { const nm = normName(p.name), vs = p.variants || [];
    if (vs.length) vs.forEach(v => { if (v.sku && !m.has(nm + '|' + normName(v.n))) m.set(nm + '|' + normName(v.n), v.sku) });
    else if (p.sku && !m.has(nm + '|')) m.set(nm + '|', p.sku) });
  return skuC = m;
}
/* Nama ketikan manual: "BASTEP NON LOGO" + HIJAU = "BASTEP NON LOGO GREEN". Nama warna Indonesia/Inggris, tanda baca, spasi dobel,
   dan huruf besar/kecil dianggap sama. Urutan kata tetap harus sama. Bila cocok ke lebih dari satu SKU, tidak ditebak. */
const skuKata = t => {
  let s = ' ' + String(t || '').toLowerCase().replace(/\(\s*imp\/\d*-?\s*\)/g, ' ').replace(/(\d)[.,](?=\d)/g, '$1d').replace(/[^a-z0-9+]+/g, ' ').trim() + ' ';
  s = s.replace(/ merah muda(?= )/g, ' pink').replace(/ abu abu(?= )/g, ' abu').replace(/ biru es(?= )/g, ' ice blue');
  return s.trim().split(' ').map(w => { const g = WARNA_SAMA.find(x => x.includes(w)); return g ? g[0] : w }).join(' ');
};
const skuKunci = (nama, vn) => { const n = skuKata(nama), v = skuKata(vn); return !v || (' ' + n).endsWith(' ' + v) ? n : n + ' ' + v };
function skuPeta(list) { // kunci -> { sku, p, v }; null = lebih dari satu SKU (ragu)
  const m = new Map();
  list.forEach(p => (p.variants && p.variants.length ? p.variants : [null]).forEach(v => {
    const sku = String((v ? v.sku : p.sku) || '').trim(); if (!sku) return;
    const k = skuKunci(p.name, v ? v.n : ''), old = m.get(k);
    if (old === undefined) m.set(k, { sku, p, v }); else if (old && old.sku.toUpperCase() !== sku.toUpperCase()) m.set(k, null);
  }));
  return m;
}
function skuCocok(nama, vn) { // Online & Sukses (terbaru) dulu, lalu Database Produk
  const c = skuIdx(), k = skuKunci(nama, vn); if (!k) return null;
  if (!c.os) { c.os = skuPeta((window.osKatalog && window.osKatalog()) || []); c.db = skuPeta(products) }
  return c.os.has(k) ? c.os.get(k) : c.db.get(k) || null;
}
function skuOf(r) {
  const k = normName(r.prod) + '|' + normName(r.vn), m = skuIdx();
  if (m.has(k)) return m.get(k);
  if (r.rid === undefined && r.pid) { const p = products.find(x => String(x.id) === String(r.pid)); if (p) { const vn = normName(r.vn), v = (p.variants || []).find(x => normName(x.n) === vn), s = v ? v.sku : (p.variants || []).length ? '' : p.sku; if (s) return s } }
  const hit = skuCocok(r.prod, r.vn);
  return hit ? hit.sku : '';
}
const skuTxt = r => skuOf(r) || '-';
const rowQ = (r, q) => tokOk(normName(r.prod) + ' ' + normName(r.vn) + ' ' + String(skuOf(r)).toUpperCase(), q); // cari produk / varian / SKU
const pgRow = (r, n) => `<tr>
    <td>${n + 1}</td><td>${fmt(r.ts)}${tm(r.ts)}${histBtn(r)}</td><td class="nw">${esc(skuTxt(r))}</td><td>${esc(r.prod)}</td><td>${sw(r.vc, r.vn)}</td>
    <td>${r.ada} / ${r.min} pcs${r.part ? '<div class="tm">sesuai filter · total ' + r.tot + ' pcs</div>' : ''}</td><td><span class="tag">${esc(r.src)}</span></td><td>${thLbl(r.tahap)}</td><td>${esc(r.adm || '-')}</td>
    <td>${reqStat(r)}</td>
    <td class="nw"><button class="btn ghost sm" data-redit="${r.id}">Edit</button> <button class="btn ghost sm" data-del="${r.id}">Hapus</button></td></tr>${histRow(r)}`;
const pgTbl = list => { // satu hari -> grup per tahap + asal barang; tiap grup punya tombol Download & Edit
  const gs = new Map();
  list.forEach(r => { const k = igKey(r); (gs.get(k) || gs.set(k, []).get(k)).push(r) });
  return [...gs.entries()].sort((x, y) => (x[1][0].tahap || 99) - (y[1][0].tahap || 99) || String(x[1][0].src).localeCompare(String(y[1][0].src)) || String(x[1][0].adm || '').localeCompare(String(y[1][0].adm || ''))).map(([k, L]) => {
    L = L.slice().sort((p, q) => p.ts - q.ts || (p.id < q.id ? -1 : 1));
    const R = igRange(L), st = igStat(L), kk = 'ig' + k;
    return `<details class="gp" data-k="${esc(kk)}" ${openState[kk] ? 'open' : ''}><summary>
      <span class="gi"><span class="gn"><b>Pengajuan</b> <span class="gjm">${R.txt}</span></span><small class="gtm gdt">${igLong(L[0].ts)}</small>
        <span class="gt">${L[0].tahap ? '<span class="tag">' + thLbl(L[0].tahap) + '</span>' : ''}<span class="tag">${esc(L[0].src)}</span><span class="tag">${L.length} barang · ${NF(sumK2(L, r => r.min))} pcs</span><span class="tag">${esc(admList(L).join(', ') || '-')}</span><span class="tag ${st === 'Selesai' ? 'in' : 'out'}">${st}</span></span></span>
      <span class="ga">${(() => { const sd = window.sjSent && sjSent(L[0]); return `<button class="btn sm igprint${sd ? ' sent' : ''}" data-igprint="${esc(k)}" type="button" title="${sd ? 'Sudah terkirim ke Picker Gudang; barang susulan otomatis ikut masuk' : 'Kirim grup ini ke Picker Gudang untuk di-print sekaligus'}">${sd ? '✓ Terkirim' : 'Print'}</button>` })()}<button class="btn ghost sm" data-igxls="${esc(k)}" type="button" title="Download grup ini sebagai Excel">Download Excel</button><button class="btn ghost sm" data-igpdf="${esc(k)}" type="button" title="Download grup ini sebagai PDF">Download PDF</button><button class="btn ghost sm" data-igedit="${esc(k)}" type="button">Edit</button></span></summary>
      <div class="gpb"><div class="tw"><table><thead><tr><th>No</th><th>Tanggal</th><th>SKU</th><th>Produk</th><th>Varian</th><th>Ada / Diminta</th><th>Asal</th><th>Pengajuan</th><th>Admin</th><th>Status</th><th></th></tr></thead><tbody>${L.map(pgRow).join('')}</tbody>${pgFoot(L)}</table></div></div></details>`;
  }).join('');
};
function renderReqs() { // hari ini tampil di atas; hari-hari sebelumnya otomatis masuk riwayat per tahun > bulan (tertutup)
  const all = pgFiltered(), today = dayWIB(Date.now()), filt = PGF.some(x => $(x).value);
  const tr = all.filter(r => dayWIB(r.ts) === today), hr = all.filter(r => dayWIB(r.ts) !== today), g = {};
  hr.forEach(r => { const d = dayWIB(r.ts), y = d.slice(0, 4), m = d.slice(5, 7); ((g[y] = g[y] || {})[m] = g[y][m] || []).push(r) });
  const isOpen = (k, dflt) => k in openState ? openState[k] : (filt || dflt);
  let html = sumPg(all) + '<div class="dayh">Hari ini <span class="tag">' + tr.length + ' data</span></div>' + (tr.length ? pgTbl(tr) : '<div class="empty">Belum ada pengajuan hari ini.</div>');
  if (hr.length) {
    html += '<div class="dayh" style="margin-top:24px">Riwayat <span class="tag">' + hr.length + ' data</span></div>' + Object.keys(g).sort().reverse().map(y => {
      const ms = Object.keys(g[y]).sort().reverse(), cnt = ms.reduce((s, m) => s + g[y][m].length, 0), ky = 'ry' + y;
      return `<details class="yr" data-k="${ky}" ${isOpen(ky, y === today.slice(0, 4)) ? 'open' : ''}><summary>${y} <span class="tag">${cnt} data</span></summary>` +
        ms.map(m => { const km = 'rm' + y + m; return `<details class="mo" data-k="${km}" ${isOpen(km, false) ? 'open' : ''}><summary>${BLN[+m - 1]} ${y} <span class="tag">${g[y][m].length} data</span></summary>${dayBlocks(g[y][m], dayWIB, 'rd', isOpen, d => false, pgTbl)}</details>` }).join('') + '</details>';
    }).join('');
  }
  $('#pgGrp').innerHTML = html;
}
$('#pgGrp').addEventListener('click', e => { if (e.target.closest('button')) return; const s = e.target.closest('summary'); if (s) { const d = s.parentElement; openState[d.dataset.k] = !d.open } });
$('#pgGrp').onclick = e => {
  const pb = e.target.closest('[data-igprint]');
  if (pb) { const L = igItems(pb.dataset.igprint); if (!L.length || !window.sjSend) return;
    if (sjSent(L[0])) return toast('Grup ini sudah terkirim ke Picker Gudang. Barang susulan otomatis ikut masuk (berwarna kuning).');
    sjSend(L[0]); toast('Terkirim ke Picker Gudang: ' + L[0].src + ' · ' + (L[0].tahap ? thLbl(L[0].tahap) : 'tanpa tahap') + ' · ' + L.length + ' barang'); renderReqs(); return }
  const gb = e.target.closest('[data-igxls],[data-igpdf],[data-igedit]');
  if (gb) return gb.dataset.igxls ? igExcel(gb.dataset.igxls) : gb.dataset.igpdf ? igPdf(gb.dataset.igpdf) : openIgEdit(gb.dataset.igedit);
  const hb = e.target.closest('[data-hist]');
  if (hb) { // buka/tutup daftar jam input produk yang sama
    const id = hb.dataset.hist; openHist[id] = !openHist[id];
    const row = $('#pgGrp').querySelector('tr.hrow[data-for="' + id + '"]'); if (row) row.hidden = !openHist[id];
    hb.classList.toggle('on', !!openHist[id]); return;
  }
  const he = e.target.closest('[data-hedit]'); if (he) return openHEdit(he.dataset.hedit, +he.dataset.ts);
  const hd = e.target.closest('[data-hdel]'); if (hd) return delHEntry(hd.dataset.hdel, +hd.dataset.ts);
  if (e.target.dataset.redit) return openREdit(e.target.dataset.redit);
  const id = e.target.dataset.del; if (!id) return;
  const r0 = reqs.find(r => r.id === id); if (!r0) return;
  askYN('Yakin menghapus pengajuan ' + r0.prod + (r0.vn ? ' · ' + r0.vn : '') + ' (' + r0.min + ' pcs)?', () => {
    const r = reqs.find(x => x.id === id); if (!r) return;
    const lop = logH('PENGAJUAN', 'hapus', r.prod + (r.vn ? ' · ' + r.vn : '') + ' · ' + r.min + ' pcs · ' + r.src, [{ c: 'requests', b: cl(r), a: null }]);
    reqs = reqs.filter(x => x.id !== id); commit([['requests', 'del', id], lop]); renderReqs();
  });
};

/* ---------- edit pengajuan (popup) ---------- */
let rRec = null, rList = [], rAddNew = false;
const rSwatch = () => { const v = rList[$('#rVar').value]; $('#rSw').style.background = v ? v.c : 'transparent' };
function fillRVar(name, vn, vc) {
  const p = products.find(x => x.name === name);
  rList = p ? p.variants.slice() : [];
  let idx = rList.findIndex(v => v.n === vn && v.c === vc);
  if (vn && idx < 0) { rList.unshift({ n: vn, c: vc }); idx = 0 }
  $('#rVar').innerHTML = '<option value="">— tanpa varian —</option>' + rList.map((v, i) => `<option value="${i}">${esc(v.n)}</option>`).join('');
  $('#rVar').value = idx >= 0 ? idx : ''; rSwatch();
}
function openREdit(id) {
  const r = rRec = reqs.find(x => x.id === id); if (!r) return;
  rSearch.set(r.prod);
  fillRVar(r.prod, r.vn, r.vc);
  $('#rAda').value = r.ada; $('#rMin').value = r.min; $('#rSrc').value = r.src; $('#rAdm').value = r.adm || ''; $('#rTh').value = r.tahap || '';
  rAddNew = false; $('#rVarName').value = ''; $('#rVarCol').value = '#4a7bd0'; rNewUI();
  const nh = reqHist(r).length;
  $('#rD').value = ymd(r.ts); $('#rT').value = hm(r.ts); $('#rD').disabled = $('#rT').disabled = nh > 1; $('#rCode').value = '';
  $('#rDTHint').textContent = nh > 1 ? 'Produk ini digabung dari ' + nh + ' input. Ubah tanggal / jam per input lewat tombol ' + nh + '× lalu Edit.' : 'Mengubah tanggal / jam wajib memasukkan kode 6 digit.';
  msg('#rMsg', ''); $('#rmdl').hidden = false;
}
function rNewUI() { // isian warna ketik <-> pilih dari daftar warna (produk baru / tanpa varian: wajib ketik warna)
  const p = rProdObj(), forced = !p || !p.variants.length, typed = forced || rAddNew;
  $('#rNew').hidden = !typed; $('#rVsel').hidden = typed; $('#rToggle').hidden = forced;
  $('#rToggle').textContent = rAddNew ? 'Pilih dari daftar warna' : '+ Warna baru';
}
const rProdObj = () => products.find(x => normName(x.name) === normName(rSearch.text()));
function rSelChanged() { // nama produk berubah (ketik / pilih saran)
  const p = rProdObj(); rAddNew = false;
  if (p) { const same = rRec && p.name === rRec.prod; fillRVar(p.name, same ? rRec.vn : '', same ? rRec.vc : '') }
  else { rList = []; $('#rVar').innerHTML = ''; rSwatch() }
  rNewUI();
}
const rSearch = psearch($('#rProdBox'), () => products, p => { if (p) rSelChanged() }, () => rSelChanged());
$('#rToggle').onclick = () => { rAddNew = !rAddNew; rNewUI() };
$('#rVarName').oninput = e => {
  const s = e.target.selectionStart; e.target.value = e.target.value.toUpperCase(); e.target.setSelectionRange(s, s);
  const c = toHex(e.target.value); if (c) $('#rVarCol').value = c;
};
const closeREdit = () => { $('#rmdl').hidden = true; rRec = null };
$('#rVar').onchange = rSwatch;
$('#rCancel').onclick = closeREdit;
$('#rmdl').onclick = e => { if (e.target.id === 'rmdl') closeREdit() };
$('#rSave').onclick = () => {
  const r = reqs.find(x => x.id === rRec.id) || rRec, m = parseInt($('#rMin').value, 10), name = normName(rSearch.text());
  if (!name) return msg('#rMsg', 'Isi nama produk.');
  if (!(m >= 1)) return msg('#rMsg', 'Isi jumlah diminta dengan angka.');
  const rth = parseInt($('#rTh').value, 10);
  if (r.tahap && !rth) return msg('#rMsg', 'Pilih tahap pengajuan (wajib).');
  if (rth && (rth !== r.tahap || $('#rSrc').value !== (r.src || '') || $('#rAdm').value !== (r.adm || '')) && !tahapOk(rth, $('#rAdm').value, $('#rSrc').value, dayWIB(r.ts), r.id)) return msg('#rMsg', tahapErr(rth, $('#rAdm').value, $('#rSrc').value).replace('hari ini', 'pada hari pengajuan ini'));
  if (m < r.ada) return msg('#rMsg', 'Jumlah diminta tidak boleh kurang dari barang yang sudah ada (' + r.ada + ').');
  if (!$('#rSrc').value) return msg('#rMsg', 'Pilih asal barang.');
  const bR = cl(r), bRec = records.filter(x => x.rid === r.id).map(cl), rT = $('#rT').value.trim();
  const dtCh = !$('#rD').disabled && ($('#rD').value !== ymd(r.ts) || rT !== hm(r.ts));
  if (dtCh) {
    if (!$('#rD').value || !T24.test(rT)) return msg('#rMsg', 'Isi tanggal dan jam (format 24 jam, mis. 14:30).');
    if (!codeOk('#rCode')) return msg('#rMsg', 'Mengubah tanggal / jam wajib memakai kode 6 digit yang benar.');
  }
  let p = rProdObj(), v = null, np = null;
  const ops = [];
  if (!p || !p.variants.length || rAddNew) { // warna diketik
    const vt = normName($('#rVarName').value);
    if (!vt) return msg('#rMsg', 'Warna wajib diisi: ketik nama warna.');
    if (!p) np = p = { id: uid(), name, variants: [] }; // nama produk baru (belum ada di database)
    v = p.variants.find(x => normName(x.n) === vt);
    if (!v) { v = { n: vt, c: $('#rVarCol').value }; p.variants.push(v); ops.push(['products', 'set', p]) }
  } else {
    v = rList[$('#rVar').value];
    if (!v) return msg('#rMsg', 'Warna wajib diisi: pilih dari daftar atau klik "+ Warna baru".');
  }
  if (np) products.push(np);
  Object.assign(r, { pid: p.id, prod: p.name, vn: v.n, vc: v.c, min: m, src: $('#rSrc').value, adm: $('#rAdm').value }); if (rth) r.tahap = rth;
  if (dtCh) { r.ts = new Date($('#rD').value + 'T' + rT).getTime(); if (Array.isArray(r.hist) && r.hist.length === 1) r.hist = [{ ts: r.ts, n: r.min }] }
  ops.push(['requests', 'set', r]);
  records.filter(x => x.rid === r.id).forEach(x => { Object.assign(x, { prod: r.prod, vn: r.vn, vc: r.vc, min: r.min, src: r.src, adm: r.adm }); if (r.tahap) x.tahap = r.tahap; ops.push(['records', 'set', x]) });
  ops.push(logH('PENGAJUAN', 'edit', bR.prod + (bR.vn ? ' · ' + bR.vn : ''), histDocs(bR, bRec, r)));
  if (!commit(ops)) return msg('#rMsg', 'Penyimpanan penuh.');
  closeREdit(); renderReqs(); renderProducts();
};

/* ---------- edit / hapus per input (jam input produk yang sama) ---------- */
// n === null: hapus input; selain itu ubah jumlah (n) dan waktu (nts). Mengembalikan {err} atau {ops}.
function histApply(r, ts, n, nts) {
  const E = reqEntries(r).map(x => ({ ts: x.ts, n: x.n })), i = E.findIndex(x => x.ts === ts);
  if (i < 0) return { err: 'Input tidak ditemukan.' };
  if (n === null) { if (E.length < 2) return { err: 'Ini satu-satunya input. Gunakan tombol Hapus pada baris pengajuan.' }; E.splice(i, 1) }
  else { if (E.some((x, k) => k !== i && x.ts === nts)) return { err: 'Waktu itu sudah dipakai input lain, ubah menitnya.' }; E[i] = { ts: nts, n } }
  E.sort((a, b) => a.ts - b.ts);
  const total = E.reduce((s, x) => s + x.n, 0);
  if (total < r.ada) return { err: 'Total diminta menjadi ' + total + ' pcs, lebih kecil dari barang yang sudah ada (' + r.ada + ').' };
  r.hist = E; r.min = total; r.ts = E[0].ts;
  const ops = [['requests', 'set', r]];
  records.forEach(x => { if (x.rid === r.id) { x.min = total; ops.push(['records', 'set', x]) } });
  return { ops };
}
let hRef = null;
function openHEdit(id, ts) {
  const r = reqs.find(x => x.id === id), h = r && reqEntries(r).find(x => x.ts === ts); if (!h) return;
  hRef = { id, ts };
  $('#hInfo').textContent = r.prod + (r.vn ? ' · ' + r.vn : '') + ' · asal ' + r.src;
  $('#hN').value = h.n; $('#hD').value = ymd(h.ts); $('#hT').value = hm(h.ts);
  $('#hCode').value = ''; msg('#hMsg', ''); $('#hmdl').hidden = false;
}
const closeH = () => { $('#hmdl').hidden = true; hRef = null };
$('#hCancel').onclick = closeH;
$('#hmdl').onclick = e => { if (e.target.id === 'hmdl') closeH() };
$('#hSave').onclick = () => {
  const r = reqs.find(x => x.id === hRef.id); if (!r) return closeH();
  const n = parseInt($('#hN').value, 10), d = $('#hD').value, t = $('#hT').value.trim();
  if (!(n >= 1)) return msg('#hMsg', 'Isi jumlah diajukan dengan angka.');
  if (!d || !T24.test(t)) return msg('#hMsg', 'Isi tanggal dan jam (format 24 jam, mis. 14:30).');
  const hCh = d !== ymd(hRef.ts) || t !== hm(hRef.ts), nts = hCh ? new Date(d + 'T' + t).getTime() : hRef.ts;
  if (hCh && !codeOk('#hCode')) return msg('#hMsg', 'Mengubah tanggal / jam wajib memakai kode 6 digit yang benar.');
  const bR = cl(r), bRec = records.filter(x => x.rid === r.id).map(cl);
  const res = histApply(r, hRef.ts, n, nts);
  if (res.err) return msg('#hMsg', res.err);
  res.ops.push(logH('PENGAJUAN', 'edit', r.prod + (r.vn ? ' · ' + r.vn : '') + ' · input ' + tsFmt(hRef.ts), histDocs(bR, bRec, r)));
  if (!commit(res.ops)) return msg('#hMsg', 'Penyimpanan penuh.');
  closeH(); renderReqs();
};
function delHEntry(id, ts) {
  const r = reqs.find(x => x.id === id), h = r && reqEntries(r).find(x => x.ts === ts); if (!h) return;
  askYN('Yakin menghapus input ' + tsFmt(ts) + ' (' + h.n + ' pcs)? Total diminta berkurang ' + h.n + ' pcs.', () => {
    const r2 = reqs.find(x => x.id === id); if (!r2) return;
    const bR = cl(r2), bRec = records.filter(x => x.rid === r2.id).map(cl);
    const res = histApply(r2, ts, null); if (res.err) return alert(res.err);
    res.ops.push(logH('PENGAJUAN', 'hapus', r2.prod + (r2.vn ? ' · ' + r2.vn : '') + ' · input ' + tsFmt(ts) + ' (' + h.n + ' pcs)', histDocs(bR, bRec, r2)));
    commit(res.ops); renderReqs();
  });
}

/* ---------- export pengajuan ---------- */
const SL = '\u00A0'.repeat(8) + '/ '; // kolom Ada dikosongkan, garis miring tetap ada
// urutan export: abjad A-Z menurut nama produk, lalu varian (warna), lalu waktu
const azSort = (a, b) => String(a.prod).localeCompare(String(b.prod), 'id', { sensitivity: 'base', numeric: true })
  || String(a.vn || '').localeCompare(String(b.vn || ''), 'id', { sensitivity: 'base', numeric: true }) || a.ts - b.ts;
// kolom Ada / Diminta di export Pengajuan: hari ini dikosongkan (diisi manual), hari sebelumnya diisi jumlah barang yang sudah ada
const adaTxt = r => dayWIB(r.ts) === dayWIB(Date.now()) ? SL + r.min + ' pcs' : (r.ada || 0) + ' / ' + r.min + ' pcs';
// riwayat jam input pengajuan: setiap submit (termasuk yang digabung) dicatat {ts, n}. Data lama: hanya waktu pertama.
const reqHist = r => (r.hist && r.hist.length) ? r.hist : [{ ts: r.ts, n: r.min }];
// entri per input: {ts, n: jumlah diajukan, a: jumlah ada}. "Ada" dialokasikan berurutan dari input terlama; jika jumlah diminta diedit, selisih dimasukkan ke input terakhir.
function reqEntries(r) {
  const E = reqHist(r).map(h => ({ ts: h.ts, n: h.n })), sum = E.reduce((s, h) => s + h.n, 0);
  E[E.length - 1].n = Math.max(0, E[E.length - 1].n + (r.min - sum));
  let left = r.ada || 0;
  return E.map(h => { const a = Math.min(h.n, left); left -= a; return { ts: h.ts, n: h.n, a } });
}
// tampilan pengajuan sesuai filter tanggal & jam: jika produk diajukan lebih dari sekali, hanya input yang masuk rentang yang diambil
function pgView(r, f, t) {
  if (f === null && t === null) return r;
  const E = reqEntries(r), M = E.filter(h => (f === null || h.ts >= f) && (t === null || h.ts <= t));
  if (!M.length) return null;
  if (M.length === E.length) return r;
  return Object.assign({}, r, { ts: M[0].ts, min: M.reduce((s, h) => s + h.n, 0), ada: M.reduce((s, h) => s + h.a, 0), hist: M.map(h => ({ ts: h.ts, n: h.n })), part: true, tot: r.min });
}
const inTime = (r, f, t) => reqHist(r).some(h => (f === null || h.ts >= f) && (t === null || h.ts <= t)); // salah satu jam input masuk rentang filter
const reqStat = r => r.ada >= r.min ? 'Selesai' : r.ada ? 'Sebagian' : 'Menunggu';
function pgFiltered() { // dipakai oleh daftar di layar DAN export
  skuC = null;
  const f = dtv(dtVal('#xFrom')), t = dtv(dtVal('#xTo', true), true), s = $('#xSrc').value, th = $('#xTh').value, am = admF('#xAdm'),
    q = $('#xProd').value.trim().toLowerCase(), st = $('#xSt').value, out = [];
  reqs.forEach(r => {
    if (!mine(r) || (s && r.src !== s) || (am && (r.adm || '') !== am) || (th && String(r.tahap) !== th) || (q && !rowQ(r, q))) return;
    const v = pgView(r, f, t); // filter tanggal & jam: hanya input yang sesuai rentang
    if (v && (!st || reqStat(v) === st)) out.push(v);
  });
  return out.sort((x, y) => x.ts - y.ts);
}
// nama admin untuk header & nama file: sesuai filter, atau nama admin yang ada di data
const admList = rows => [...new Set(rows.map(r => r.adm).filter(Boolean))];
const admHead = rows => admList(rows).join(', ') || '-';
function fileName(asal, adm, form, ext) { // KODE ASAL BARANG (tanpa filter: REPORT)-NAMA ADMIN-DDMMYY-FORM DOWNLOAD-JJ.MM
  const d = dayWIB(Date.now()).split('-');
  const jam = new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hour12: false }).replace(':', '.'); // jam export (WIB), mis. 15.00
  return [asal || 'REPORT', adm || 'SEMUA', d[2] + d[1] + d[0].slice(2), form, jam].join('-').toUpperCase().replace(/[\\/:*?"<>|]+/g, '') + '.' + ext;
}
const admFile = rows => { const l = admList(rows); return l.length === 1 ? l[0] : 'SEMUA' };
function pgHead(rows) {
  const f = dtVal('#xFrom'), t = dtVal('#xTo', true);
  const tgl = !f && !t ? 'Semua tanggal' : f && t ? fDT(f) + ' s/d ' + fDT(t) : f ? 'Mulai ' + fDT(f) : 'Sampai ' + fDT(t);
  return { title: 'Permintaan Pengajuan Barang', tgl: 'Tanggal & Jam Pengajuan: ' + tgl, asal: 'Asal Barang: ' + ($('#xSrc').value || 'Semua'), adm: 'Nama Admin: ' + admHead(rows || []) };
}
// Export Pengajuan: format sama dengan export Purchase. Tiap grup (hari + tahap + asal barang + admin) = satu header + satu tabel sendiri,
// urut: asal barang -> hari -> Tahap 1, 2, 3, ...; ganti asal barang = mulai lagi dari Tahap 1. Antar tabel diberi jarak 5 baris kosong.
const PG_COLS = ['No', 'Tanggal', 'SKU', 'Produk', 'Varian', 'Ada / Diminta', 'Asal', 'Pengajuan', 'Status'];
function pgSections(rows) {
  skuC = null;
  const m = new Map(); rows.forEach(r => { const k = igKey(r); (m.get(k) || m.set(k, []).get(k)).push(r) });
  const si = x => { const i = SRC.indexOf(x); return i < 0 ? SRC.length : i };
  return [...m.values()].map(L => {
    L = L.slice().sort(azSort);
    const t0 = Math.min(...L.map(r => r.ts)), t1 = Math.max(...L.map(r => r.ts)), srcs = [...new Set(L.map(r => r.src))];
    return { t0, src: srcs.length === 1 ? srcs[0] : '', th: L[0].tahap ? String(L[0].tahap) : '', tahap: Number(L[0].tahap) || 99, L,
      head: ['Permintaan Pengajuan Barang', 'Tanggal & Jam: ' + dLong(t0) + ' - ' + dLong(t1), 'Asal Barang: ' + srcs.join(', ') + '     Nama Admin: ' + admHead(L), 'Pengajuan : ' + (L[0].tahap ? thLbl(L[0].tahap) : '-')],
      rows: L.map((r, i) => [i + 1, tsFmt(r.ts), skuTxt(r), r.prod, r.vn || '-', adaTxt(r), r.src, thLbl(r.tahap), '\u2610']),
      subs: L.map(r => reqHist(r).length > 1 ? reqEntries(r).map(x => [tsFmt(x.ts), x.a, x.n]) : null) };
  }).sort((a, b) => si(a.src) - si(b.src) || String(a.src).localeCompare(String(b.src)) || dayWIB(a.t0).localeCompare(dayWIB(b.t0)) || a.tahap - b.tahap || a.t0 - b.t0);
}
function pgLog(rows, S, fmtName, fn) {
  logDl({ form: 'PENGAJUAN', fmt: fmtName, fname: fn, src: $('#xSrc').value, th: $('#xTh').value,
    subs: S.reduce((a, s) => a.concat(s.subs), []), title: 'Permintaan Pengajuan Barang',
    tgl: S.length + ' grup · ' + dLong(S[0].t0) + ' - ' + dLong(Math.max(...rows.map(r => r.ts))), cols: PG_COLS, rows: S.reduce((a, s) => a.concat(s.rows), []) });
}
$('#pgXls').onclick = () => {
  if (!window.XLSX) return alert('Library Excel gagal dimuat. Pastikan terhubung ke internet.');
  const rows = pgFiltered();
  if (!rows.length) return alert('Tidak ada pengajuan pada filter itu.');
  const S = pgSections(rows), aoa = [], merges = [];
  S.forEach((s, i) => {
    if (i) for (let n = 0; n < 5; n++) aoa.push([]);
    s.head.forEach(h => { merges.push({ s: { r: aoa.length, c: 0 }, e: { r: aoa.length, c: 8 } }); aoa.push([h]) });
    aoa.push(PG_COLS); s.rows.forEach(x => aoa.push(x));
  });
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!merges'] = merges; ws['!cols'] = [5, 17, 18, 28, 16, 18, 10, 11, 8].map(w => ({ wch: w }));
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Pengajuan');
  const fn = fileName($('#xSrc').value, admFile(rows), 'PENGAJUAN', 'xlsx'); XLSX.writeFile(wb, fn);
  pgLog(rows, S, 'Excel', fn);
};
$('#pgPdf').onclick = () => {
  if (!window.jspdf) return alert('Library PDF gagal dimuat. Pastikan terhubung ke internet.');
  const rows = pgFiltered(); if (!rows.length) return alert('Tidak ada pengajuan pada filter itu.');
  const S = pgSections(rows), doc = new jspdf.jsPDF({ orientation: 'landscape' }), H = doc.internal.pageSize.getHeight();
  let y = 15;
  S.forEach((s, i) => {
    if (i) y += 30; // jarak 5 baris
    if (y + 50 > H - 10) { doc.addPage(); y = 15 }
    doc.setFontSize(16); doc.setFont(undefined, 'bold'); doc.text(s.head[0], 14, y);
    doc.setFontSize(10); doc.setFont(undefined, 'normal');
    s.head.slice(1).forEach((h, j) => doc.text(h, 14, y + 7 + j * 6));
    doc.autoTable({ startY: y + 7 + 3 * 6 + 3, headStyles: { fillColor: [74, 123, 208] }, head: [PG_COLS], body: s.rows.map(x => x.slice(0, 8).concat('')),
      didDrawCell: d => {
        if (d.section === 'body' && d.column.index === 8) { // kotak centang kosong
          const z = 4.5; doc.setDrawColor(60); doc.setLineWidth(.3);
          doc.rect(d.cell.x + (d.cell.width - z) / 2, d.cell.y + (d.cell.height - z) / 2, z, z);
        }
      } });
    y = doc.lastAutoTable.finalY;
  });
  const fn = fileName($('#xSrc').value, admFile(rows), 'PENGAJUAN', 'pdf'); doc.save(fn);
  pgLog(rows, S, 'PDF', fn);
};
const PGF = ['#xFromD', '#xFromT', '#xToD', '#xToT', '#xSrc', '#xAdm', '#xTh', '#xProd', '#xSt'];
function setPgToday() { $('#xFromD').value = $('#xToD').value = $('#xFromT').value = $('#xToT').value = '' } // filter tanggal kosong = semua data
setPgToday();
PGF.forEach(x => { $(x).addEventListener('input', renderReqs); $(x).addEventListener('change', renderReqs) });
$('#xReset').onclick = () => {
  setPgToday(); ['#xSrc', '#xAdm', '#xTh', '#xProd', '#xSt'].forEach(x => $(x).value = '');
  $('#xProd')._upd && $('#xProd')._upd(); renderReqs();
};

/* ---------- GRUP PENGAJUAN di bawah form Input: per hari > per tahap; hari yang lewat otomatis masuk Riwayat ---------- */
const igKey = r => dayWIB(r.ts) + '|' + (r.tahap || 0) + '|' + (r.src || '') + '|' + (r.adm || ''); // hari + tahap + asal barang + nama admin
const igItems = k => reqs.filter(r => mine(r) && igKey(r) === k);
const igLong = t => { const d = dayWIB(t).split('-'); return +d[2] + ' ' + BLN[+d[1] - 1] + ' ' + d[0] };
const igRange = L => { const a = Math.min(...L.map(r => r.ts)), b = Math.max(...L.map(r => r.ts)); return { a, b, txt: hm(a) === hm(b) ? hm(a) : hm(a) + ' – ' + hm(b) } };
const igStat = L => L.every(r => r.ada >= r.min) ? 'Selesai' : L.some(r => r.ada > 0) ? 'Sebagian' : 'Menunggu';
// export per grup: satu header + satu tabel (format sama dengan export menu Pengajuan)
const IG_COLS = ['No', 'Tanggal', 'SKU', 'Produk', 'Varian', 'Ada / Diminta', 'Asal', 'Pengajuan', 'Status'];
function igData(k) {
  skuC = null;
  const L = igItems(k).sort(azSort); if (!L.length) return null;
  const R = igRange(L), srcs = [...new Set(L.map(r => r.src))];
  return { L, src: srcs.length === 1 ? srcs[0] : '', th: L[0].tahap ? String(L[0].tahap) : '',
    head: ['Permintaan Pengajuan Barang', 'Tanggal & Jam: ' + igLong(R.a) + '   ' + R.txt.replace(' – ', ' - '), 'Asal Barang: ' + srcs.join(', ') + '     Nama Admin: ' + admHead(L), 'Pengajuan : ' + (L[0].tahap ? thLbl(L[0].tahap) : '-')],
    rows: L.map((r, i) => [i + 1, tsFmt(r.ts), skuTxt(r), r.prod, r.vn || '-', adaTxt(r), r.src, thLbl(r.tahap), '\u2610']),
    subs: L.map(r => reqHist(r).length > 1 ? reqEntries(r).map(x => [tsFmt(x.ts), x.a, x.n]) : null) };
}
function igLog(D, fm, fn) { logDl({ form: 'PENGAJUAN', fmt: fm, fname: fn, src: D.src, th: D.th, subs: D.subs, title: D.head[0], tgl: D.head[1] + ' | ' + D.head[3], cols: IG_COLS, rows: D.rows }) }
function igExcel(k) {
  if (!window.XLSX) return alert('Library Excel gagal dimuat. Pastikan terhubung ke internet.');
  const D = igData(k); if (!D) return;
  const aoa = D.head.map(h => [h]).concat([IG_COLS], D.rows), ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!merges'] = [0, 1, 2, 3].map(r => ({ s: { r, c: 0 }, e: { r, c: 8 } })); ws['!cols'] = [5, 17, 18, 28, 16, 18, 10, 11, 8].map(w => ({ wch: w }));
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Pengajuan');
  const fn = fileName(D.src, admFile(D.L), 'PENGAJUAN', 'xlsx'); XLSX.writeFile(wb, fn); igLog(D, 'Excel', fn);
}
function igPdf(k) {
  if (!window.jspdf) return alert('Library PDF gagal dimuat. Pastikan terhubung ke internet.');
  const D = igData(k); if (!D) return;
  const doc = new jspdf.jsPDF({ orientation: 'landscape' });
  doc.setFontSize(16); doc.text(D.head[0], 14, 15);
  doc.setFontSize(10); doc.text(D.head[1], 14, 22); doc.text(D.head[2], 14, 28); doc.text(D.head[3], 14, 34);
  doc.autoTable({ startY: 39, headStyles: { fillColor: [74, 123, 208] }, head: [IG_COLS], body: D.rows.map(x => x.slice(0, 8).concat('')),
    didDrawCell: d => { if (d.section === 'body' && d.column.index === 8) { const s = 4.5; doc.setDrawColor(60); doc.setLineWidth(.3); doc.rect(d.cell.x + (d.cell.width - s) / 2, d.cell.y + (d.cell.height - s) / 2, s, s) } } });
  const fn = fileName(D.src, admFile(D.L), 'PENGAJUAN', 'pdf'); doc.save(fn); igLog(D, 'PDF', fn);
}
// Edit grup: daftar barang pada grup itu; tiap barang diedit lewat popup edit pengajuan yang sudah ada
let igEd = null;
function openIgEdit(k) {
  const L = igItems(k).sort((a, b) => a.ts - b.ts); if (!L.length) return;
  igEd = k; $('#igInfo').textContent = 'Pengajuan ' + (L[0].tahap ? thLbl(L[0].tahap) + ' · ' : '') + L[0].src + ' · Admin ' + (L[0].adm || '-') + ' · ' + igLong(L[0].ts) + ' · ' + L.length + ' barang. Pilih barang yang ingin diedit.';
  $('#igList').innerHTML = L.map(r => `<div class="gpi"><span>${r.vc ? sw(r.vc, r.vn) + ' ' : ''}<b>${esc(r.prod)}</b>${r.vn ? ' · ' + esc(r.vn) : ''} · ${r.ada} / ${r.min} pcs <small class="tm">${hm(r.ts)}</small></span><button class="btn ghost sm" data-ige="${r.id}" type="button">Edit barang</button></div>`).join('');
  $('#igmdl').hidden = false;
}
const closeIgEdit = () => { $('#igmdl').hidden = true; igEd = null };
$('#igClose').onclick = closeIgEdit;
$('#igmdl').onclick = e => { if (e.target.id === 'igmdl') closeIgEdit(); const b = e.target.closest('[data-ige]'); if (b) { const id = b.dataset.ige; closeIgEdit(); openREdit(id) } };
/* ---------- INPUT ---------- */
let blocks = [], pics = []; // pics: foto surat jalan di form Input (maks. 5)
const MAXPIC = 5;
// cakupan pengajuan di menu Input: bawaan hanya hari ini (WIB). Jika filter tanggal & jam diisi, pengajuan pada rentang itu muncul lagi.
const IN_DT = ['#iFromD', '#iFromT', '#iToD', '#iToT'];
const inRange = () => ({ f: dtv(dtVal('#iFrom')), t: dtv(dtVal('#iTo', true), true) });
const inDateOn = () => { const { f, t } = inRange(); return f !== null || t !== null };
const inReqs = () => { const { f, t } = inRange(); return f === null && t === null ? todayReqs() : reqs.filter(r => mine(r) && inTime(r, f, t)) };
const inInfo = r => { const h = reqHist(r); return (r.tahap ? ' · Tahap ' + r.tahap : '') + (inDateOn() ? ' · ' + tsFmt(r.ts) : '') + (h.length > 1 ? ' · Diinput ' + h.length + '× (' + h.map(x => hm(x.ts)).join(' → ') + ')' : '') };
const openProducts = () => { // pencarian di menu Input: nama produk atau SKU
  skuC = null; const m = new Map();
  inReqs().filter(r => r.ada < r.min).forEach(r => { const o = m.get(r.pid) || m.set(r.pid, { id: r.pid, name: r.prod, sku: '' }).get(r.pid), k = skuOf(r); if (k && !o.sku.includes(k)) o.sku += (o.sku ? ' ' : '') + k });
  return [...m.values()];
};

function addBlock() {
  const el = document.createElement('div'); el.className = 'blk';
  el.innerHTML = '<div class="bh"><label>Cari Produk (dari menu Pengajuan)</label><button class="btn ghost sm x" type="button">Hapus</button></div><div class="ps"></div><div class="rows"></div>';
  $('#blocks').appendChild(el);
  const b = { el, prod: null };
  b.s = psearch(el.querySelector('.ps'), openProducts, p => {
    if (p && blocks.some(o => o !== b && o.prod && String(o.prod.id) === String(p.id))) {
      b.s.reset(); return msg('#inMsg', 'Produk itu sudah dipilih di blok lain.');
    }
    b.prod = p; msg('#inMsg', ''); b.render();
  });
  b.render = () => {
    const R = el.querySelector('.rows');
    if (!b.prod) { R.innerHTML = ''; return }
    const rs = inReqs().filter(r => String(r.pid) === String(b.prod.id) && r.ada < r.min);
    R.innerHTML = rs.length ? rs.map(r => `<div class="ln" data-id="${r.id}">
      ${r.vc ? sw(r.vc, r.vn) : ''}
      <div class="inf">${r.vn ? '' : '<b>Satuan (tanpa varian)</b>'}
        <span>Diajukan <b>${r.min}</b> pcs · sudah ada ${r.ada} · <span class="tag">${esc(r.src)}</span> · Admin: <b>${esc(r.adm || '-')}</b>${inInfo(r)}</span></div>
      <input type="number" min="0" max="${r.min - r.ada}" inputmode="numeric" placeholder="Ada (0 boleh)">
      <div class="st">-</div></div>`).join('')
      : '<div class="empty">Tidak ada pengajuan terbuka untuk produk ini.</div>';
  };
  el.querySelector('.rows').oninput = lineInput;
  el.querySelector('.x').onclick = () => {
    el.remove(); blocks = blocks.filter(o => o !== b); if (!blocks.length) addBlock();
  };
  blocks.push(b);
}
function refreshBlocks() {
  blocks.forEach(b => {
    if (b.prod && !openProducts().some(p => String(p.id) === String(b.prod.id))) b.s.reset(); else b.render();
  });
  renderAuto();
}
$('#addBlk').onclick = addBlock;

/* input angka "Ada" pada satu baris pengajuan (dipakai mode cari produk dan mode filter admin/asal) */
let autoVals = {}, autoSig = '';
function setLnStatus(ln, r, v) {
  const s = ln.querySelector('.st');
  if (v === '' || v == null) { s.className = 'st'; s.textContent = '-'; return }
  const ok = r.ada + v === r.min;
  s.className = 'st ' + (ok ? 'ok' : 'bad'); s.textContent = ok ? '✓' : '✕';
}
function lineInput(e) {
  const ln = e.target.closest('.ln'); if (!ln) return;
  const r = reqs.find(x => x.id === ln.dataset.id), i = e.target, auto = !!ln.closest('#auto');
  if (!r) return;
  if (i.value === '') { if (auto) delete autoVals[r.id]; setLnStatus(ln, r, ''); return }
  let v = parseInt(i.value, 10); if (isNaN(v) || v < 0) v = 0;
  v = Math.min(v, r.min - r.ada); i.value = v;
  if (auto) autoVals[r.id] = v;
  setLnStatus(ln, r, v);
}

/* mode filter: pilih nama admin dan/atau asal barang -> semua pengajuan hari ini tampil sebagai daftar isian */
const autoMode = () => !!($('#inTh').value || $('#inSrc').value || admF('#inAdm') || inDateOn());
const autoReqs = () => {
  const a = $('#inTh').value, s = $('#inSrc').value, am = admF('#inAdm');
  return inReqs().filter(r => r.ada < r.min && (!a || String(r.tahap) === a) && (!s || r.src === s) && (!am || (r.adm || '') === am))
    .sort((x, y) => x.ts - y.ts || (x.id < y.id ? -1 : 1)); // urut sesuai waktu pengisian form pengajuan (terlama di atas)
};
function renderAuto(force) {
  skuC = null;
  const on = autoMode();
  $('#auto').hidden = !on; $('#autoQBox').hidden = !on; $('#blocks').hidden = on; $('#addBlk').hidden = on;
  if (!on) { autoSig = ''; $('#autoQ').value = ''; $('#autoQ')._upd && $('#autoQ')._upd(); return }
  const rs = autoReqs(), sig = $('#inTh').value + '|' + $('#inSrc').value + '|' + admF('#inAdm') + '|' + inDateOn() + '|' + JSON.stringify(rs.map(r => [r.id, r.ada, r.min]));
  if (!force && sig === autoSig) return; // tidak ada perubahan data: jangan hapus isian yang sedang diketik
  autoSig = sig;
  $('#auto').innerHTML = rs.length
    ? '<div class="hint">' + rs.length + ' barang diajukan ' + (inDateOn() ? 'pada rentang tanggal & jam yang dipilih' : 'hari ini') + '. Isi jumlah "Ada" (boleh 0), kolom yang dikosongkan akan dilewati.</div>' + sumIn(rs) + rs.map(r => `<div class="ln" data-id="${r.id}">
      ${r.vc ? sw(r.vc, r.vn) : ''}
      <div class="inf"><b class="pn">${esc(r.prod)}${r.vn ? ' · ' + esc(r.vn) : ''}</b>${skuOf(r) ? ' <small class="tm">' + esc(skuOf(r)) + '</small>' : ''}
        <span>Diajukan <b>${r.min}</b> pcs · sudah ada ${r.ada} · <span class="tag">${esc(r.src)}</span> · Admin: <b>${esc(r.adm || '-')}</b>${inInfo(r)}</span></div>
      <input type="number" min="0" max="${r.min - r.ada}" inputmode="numeric" placeholder="Ada (0 boleh)" value="${autoVals[r.id] != null ? Math.min(autoVals[r.id], r.min - r.ada) : ''}">
      <div class="st">-</div></div>`).join('')
    : '<div class="empty">Tidak ada pengajuan terbuka ' + (inDateOn() ? 'pada rentang tanggal & jam itu' : 'hari ini') + ' untuk filter ini.</div>';
  $('#auto').querySelectorAll('.ln').forEach(ln => {
    const r = reqs.find(x => x.id === ln.dataset.id), raw = ln.querySelector('input').value;
    if (r && raw !== '') setLnStatus(ln, r, parseInt(raw, 10));
  });
  applyAutoQ();
}
$('#auto').addEventListener('input', lineInput);
$('#inTh').onchange = $('#inSrc').onchange = $('#inAdm').onchange = () => { msg('#inMsg', ''); renderAuto(true) };
// cari produk di dalam daftar hasil filter (baris yang tidak cocok disembunyikan; isian yang sudah diketik tetap tersimpan & ikut ter-submit)
function applyAutoQ() {
  const q = $('#autoQ').value.trim().toLowerCase(), lns = $('#auto').querySelectorAll('.ln');
  let vis = 0;
  lns.forEach(ln => { const ok = !q || tokOk(normName(ln.querySelector('.pn').parentElement.textContent), q); ln.hidden = !ok; if (ok) vis++ });
  $('#autoCnt').textContent = !lns.length || !q ? '' : vis ? vis + ' dari ' + lns.length + ' barang cocok.' : 'Tidak ada barang yang cocok dengan pencarian.';
}
caps($('#autoQ')); addClear($('#autoQ')); $('#autoQ').addEventListener('input', applyAutoQ);
const onInDate = () => { msg('#inMsg', ''); refreshBlocks() };
IN_DT.forEach(x => { $(x).addEventListener('input', onInDate); $(x).addEventListener('change', onInDate) });
$('#inReset').onclick = () => { // reset filter admin, asal, tanggal & jam (isian jumlah yang sudah diketik tidak dihapus)
  $('#inTh').value = ''; $('#inSrc').value = ''; $('#inAdm').value = ''; IN_DT.forEach(x => $(x).value = ''); msg('#inMsg', ''); refreshBlocks(); renderAuto(true);
};

function compress(f, cb) {
  const r = new FileReader();
  r.onload = () => {
    const im = new Image();
    im.onload = () => {
      const k = Math.min(1, 900 / Math.max(im.width, im.height)), c = document.createElement('canvas');
      c.width = im.width * k; c.height = im.height * k;
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      cb(c.toDataURL('image/jpeg', .65));
    };
    im.src = r.result;
  };
  r.readAsDataURL(f);
}
/* komponen foto: kamera + upload */
const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));
let camStream = null;
function stopCam() { if (camStream) camStream.getTracks().forEach(t => t.stop()); camStream = null; $('#cam').hidden = true }
$('#camClose').onclick = stopCam;
function webcam(done) {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return alert('Kamera tidak tersedia di browser ini. Gunakan tombol Upload.');
  navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false }).then(s => {
    camStream = s; const v = $('#camV'); v.srcObject = s; $('#cam').hidden = false;
    $('#camSnap').onclick = () => {
      if (!v.videoWidth) return;
      const k = Math.min(1, 900 / Math.max(v.videoWidth, v.videoHeight)), c = document.createElement('canvas');
      c.width = v.videoWidth * k; c.height = v.videoHeight * k; c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
      const d = c.toDataURL('image/jpeg', .65); stopCam(); done(d);
    };
  }).catch(() => alert('Kamera tidak bisa diakses (izin ditolak atau kamera tidak ada). Gunakan tombol Upload.'));
}
function photoField(root, cb) {
  const pv = root.querySelector('.pv'), clr = root.querySelector('[data-clr]'), cam = root.querySelector('.fCam'), up = root.querySelector('.fUp');
  const set = d => { pv.src = d || ''; pv.style.display = d ? 'block' : 'none'; clr.hidden = !d };
  const got = e => { const f = e.target.files[0]; e.target.value = ''; if (f) compress(f, d => { set(d); cb(d) }) };
  cam.onchange = up.onchange = got;
  root.querySelector('[data-up]').onclick = () => up.click();
  root.querySelector('[data-cam]').onclick = () => isMobile ? cam.click() : webcam(d => { set(d); cb(d) });
  clr.onclick = () => { set(''); cb('') };
  return { set };
}
/* foto surat jalan di form Input: maksimal 5, tiap foto ada tombol x untuk menghapus */
const inGal = $('#inGal'), inUp = $('#in .fUp'), inCam = $('#in .fCam');
function renderPics() {
  inGal.innerHTML = pics.map((d, i) => `<div class="pth"><img src="${d}" alt="Foto ${i + 1}" data-pi="${i}"><button class="px" type="button" data-px="${i}" title="Hapus foto ini" aria-label="Hapus foto ${i + 1}">×</button></div>`).join('');
  $('#inPcnt').textContent = pics.length ? '(' + pics.length + ' / ' + MAXPIC + ')' : '';
  const full = pics.length >= MAXPIC; $('#in [data-cam]').disabled = $('#in [data-up]').disabled = full;
}
inGal.onclick = e => {
  const x = e.target.closest('[data-px]'), im = e.target.closest('[data-pi]');
  if (x) { pics.splice(+x.dataset.px, 1); renderPics() } else if (im) { $('#lb img').src = im.src; $('#lb').hidden = false }
};
function addPics(files) { // foto diproses satu per satu agar urutannya sesuai pilihan
  const room = MAXPIC - pics.length, list = [...files].filter(f => /^image\//.test(f.type) || !f.type);
  if (!list.length) return;
  if (list.length > room) alert('Maksimal ' + MAXPIC + ' foto. ' + (room > 0 ? 'Hanya ' + room + ' foto pertama yang dipakai.' : 'Hapus salah satu foto (tombol x) untuk menambah yang baru.'));
  const take = list.slice(0, Math.max(0, room));
  (function next(i) { if (i >= take.length) return renderPics(); compress(take[i], d => { if (pics.length < MAXPIC) pics.push(d); renderPics(); next(i + 1) }) })(0);
}
inUp.onchange = inCam.onchange = e => { const fs = e.target.files; addPics(fs); e.target.value = '' };
$('#in [data-up]').onclick = () => { if (pics.length < MAXPIC) inUp.click() };
$('#in [data-cam]').onclick = () => { if (pics.length >= MAXPIC) return; isMobile ? inCam.click() : webcam(d => { pics.push(d); renderPics() }) };
renderPics();
function resetInput() {
  $('#sj').value = ''; pics = []; renderPics();
  $('#blocks').innerHTML = ''; blocks = []; addBlock(); msg('#inMsg', '');
  autoVals = {}; renderAuto(true);
}
$('#inSubmit').onclick = () => {
  const lines = [], roots = autoMode() ? [$('#auto')] : blocks.map(b => b.el), scope = new Set(inReqs().map(x => x.id)); // mode filter: ambil dari daftar otomatis
  roots.forEach(root => root.querySelectorAll('.ln').forEach(ln => {
    const r = reqs.find(x => x.id === ln.dataset.id), raw = ln.querySelector('input').value.trim();
    if (raw === '') return; // kosong = dilewati; angka 0 tetap dicatat (barang tidak ada)
    const v = Math.max(0, Math.min(parseInt(raw, 10) || 0, r ? r.min - r.ada : 0));
    if (r && scope.has(r.id)) lines.push([r, v]);
  }));
  if (!lines.length) return msg('#inMsg', 'Isi jumlah barang ada (boleh 0) minimal pada satu produk/varian.');
  const ts = Date.now(), sj = $('#sj').value.trim(), pids = pics.map(() => uid()), pid = pids[0] || '', gid = uid(), ops = []; // gid = penanda satu kali submit Input (dikelompokkan di menu Purchase)
  pids.forEach((id, i) => { photos[id] = pics[i]; ops.push(['photos', 'set', { id, d: pics[i] }]) });
  lines.forEach(([r, v]) => {
    r.ada += v;
    const rec = { id: uid(), ts, sj, prod: r.prod, vn: r.vn, vc: r.vc, ada: r.ada, min: r.min, src: r.src, adm: r.adm || '', pid, pids: pids.slice(), rid: r.id, got: v, tahap: r.tahap || 0, gid }; // got = jumlah yang diterima pada input ini (boleh 0); ada = total kumulatif
    records.unshift(rec); ops.push(['requests', 'set', r], ['records', 'set', rec]);
  });
  if (!commit(ops)) return msg('#inMsg', 'Penyimpanan penuh. Coba kurangi jumlah foto atau hapus data lama.');
  resetInput(); go('pu');
};

/* ---------- PURCHASE ---------- */
const FIL = ['#dFromD', '#dFromT', '#dToD', '#dToT', '#fqSj', '#fqProd', '#fqSrc', '#fqAdm', '#fqSt', '#fqVar', '#fqTh'];
function filtered() {
  puInfo(); skuC = null;
  const f = dtv(dtVal('#dFrom')), t = dtv(dtVal('#dTo', true), true), j = $('#fqSj').value.toLowerCase(), q = $('#fqProd').value.toLowerCase(),
    s = $('#fqSrc').value, st = $('#fqSt').value, v = $('#fqVar').value, th = $('#fqTh').value, am = admF('#fqAdm');
  return records.filter(r => mine(r) && (f === null || r.ts >= f) && (t === null || r.ts <= t) &&
    (!j || (r.sj || '').toLowerCase().includes(j)) && (!q || rowQ(r, q)) &&
    (!s || r.src === s) && (!am || (r.adm || '') === am) && (!th || String(r.tahap) === th) && (!v || r.vc === v) && (!st || (st === 'ok') === isFull(r)));
}
const openState = {};
// Kolom "ada" di data purchase menyimpan jumlah KUMULATIF per pengajuan. Untuk tampilan & export dipakai jumlah masuk per input
// (mis. 3 lalu 7 dari 10 -> tulis 3 / 10 dan 7 / 10, bukan 3 / 10 lalu 10 / 10), dan status Lengkap bila total seluruh input sudah mencapai jumlah diminta.
let PI = null;
function puInfo() {
  const by = {}, got = {}, full = {};
  records.forEach(r => { if (r.rid) (by[r.rid] = by[r.rid] || []).push(r) });
  Object.keys(by).forEach(k => {
    const L = by[k].slice().sort((a, b) => a.ts - b.ts || (a.id < b.id ? -1 : 1)); let prev = 0, mx = 0;
    L.forEach(r => { const a = Number(r.ada) || 0; got[r.id] = Math.max(0, a - prev); prev = a; mx = Math.max(mx, a) });
    L.forEach(r => { full[r.id] = mx >= (Number(r.min) || 0) });
  });
  return PI = { got, full };
}
const gotOf = r => { const p = PI || puInfo(); return r.id in p.got ? p.got[r.id] : (Number(r.ada) || 0) };
const isFull = r => { const p = PI || puInfo(); return r.id in p.full ? p.full[r.id] : r.ada === r.min };
// kunci grup Purchase: hari + tahap + asal barang, jadi input satu-satu pada hari yang sama tetap masuk satu grup
const gKey = r => dayWIB(r.ts) + '|' + (Number(r.tahap) || 0) + '|' + String(r.src || '').trim().toUpperCase() + '|' + UN(r.adm); // satu grup = satu hari + satu tahap + satu asal barang + satu nama admin // hari + tahap + asal barang + nama admin
const gItems = k => records.filter(r => mine(r) && gKey(r) === k);
// nomor urut per BULAN berdasarkan urutan masuk (terlama = 1), mulai dari 1 lagi setiap ganti bulan; tidak berubah oleh filter
const seqMap = () => {
  const m = {}, c = {};
  records.filter(mine).sort((a, b) => a.ts - b.ts || (a.id < b.id ? -1 : 1)).forEach(r => { const k = ymd(r.ts).slice(0, 7); m[r.id] = c[k] = (c[k] || 0) + 1 });
  return m;
};
function renderTable() {
  puInfo(); skuC = null;
  const seq = seqMap();
  const cols = [...new Map(records.filter(r => r.vc && mine(r)).map(r => [r.vc, r.vn])).entries()], cur = $('#fqVar').value;
  $('#fqVar').innerHTML = '<option value="">Semua</option>' + cols.map(([c, n]) => `<option value="${c}">${esc(n)}</option>`).join('');
  $('#fqVar').value = cur;
  const rows = filtered(), filt = FIL.some(s => $(s).value), now = dayWIB(Date.now());
  const photoCell = pid => !pid || photos[pid] === '' ? '-' : photos[pid] ? `<img class="thumb" src="${photos[pid]}" alt="Surat jalan">` : `<button class="btn ghost sm" data-photo="${esc(pid)}" type="button">📷 Lihat</button>`;
  const rowHtml = r => `<tr>
    <td>${seq[r.id]}</td><td class="nw">${hm(r.ts)}</td><td>${esc(r.sj || '-')}</td><td class="nw">${esc(skuTxt(r))}</td><td>${esc(r.prod)}</td><td>${sw(r.vc, r.vn)}</td>
    <td>${gotOf(r)} / ${r.min} pcs</td><td>${stat(isFull(r) ? 1 : 0, 1)}</td><td><span class="tag">${esc(r.src)}</span></td>
    <td class="nw"><button class="btn ghost sm" data-edit="${r.id}" type="button">Edit</button> <button class="btn ghost sm dng" data-del="${r.id}" type="button" title="Hapus satu barang ini saja">Hapus barang</button></td></tr>`;
  const tbl = list => { // satu kali Input (satu tahap) = satu grup; klik untuk membuka daftar barangnya
    const gs = new Map();
    list.forEach(r => { const k = gKey(r); (gs.get(k) || gs.set(k, []).get(k)).push(r) });
    return [...gs.entries()].sort((a, b) => (a[1][0].tahap || 99) - (b[1][0].tahap || 99) || String(a[1][0].src).localeCompare(String(b[1][0].src)) || String(a[1][0].adm || '').localeCompare(String(b[1][0].adm || ''))).map(([k, L]) => {
      L = L.slice().sort((a, b) => seq[a.id] - seq[b.id]);
      const ts0 = Math.min(...L.map(r => r.ts)), srcs = [...new Set(L.map(r => r.src))], adms = admList(L), pid = (L.find(r => r.pid) || {}).pid || '', sjs = [...new Set(L.map(r => r.sj).filter(Boolean))];
      const full = L.every(isFull), tot = sumK2(L, gotOf), kk = 'g' + k;
      return `<details class="gp" data-k="${esc(kk)}" ${openState[kk] ? 'open' : ''}><summary>
        <span class="gi"><span class="gn"><b>Purchase</b> <small class="gtm">${hm(ts0) === hm(Math.max(...L.map(r => r.ts))) ? hm(ts0) : hm(ts0) + ' – ' + hm(Math.max(...L.map(r => r.ts)))}</small></span> · ${L.length} barang · ${NF(tot)} pcs
          <span class="gt">${sjs.length ? '<span class="tag">SJ ' + esc(sjs.join(', ')) + '</span>' : ''}${L[0].tahap ? '<span class="tag">' + thLbl(L[0].tahap) + '</span>' : ''}${srcs.map(s => '<span class="tag">' + esc(s) + '</span>').join('')}<span class="tag">${esc(adms.join(', ') || '-')}</span><span class="tag ${full ? 'in' : 'out'}">${full ? 'Lengkap' : 'Kurang'}</span></span></span>
        <span class="ga"><button class="btn ghost sm" data-gdl="${esc(k)}" type="button" title="Download grup ini sebagai Excel">Download Excel</button><button class="btn ghost sm" data-gpdf="${esc(k)}" type="button" title="Download grup ini sebagai PDF">Download PDF</button><button class="btn ghost sm" data-gedit="${esc(k)}" type="button">Edit</button>${canMove() ? `<button class="btn ghost sm" data-gmove="${esc(k)}" type="button" title="Pindahkan grup ini ke tanggal lain">📅 Pindah tanggal</button>` : ''}<button class="btn sm dng gsep" data-gdel="${esc(k)}" type="button" title="Hapus SEMUA barang dalam grup ini">Hapus grup</button></span></summary>
        <div class="gpb"><div class="gph">Foto surat jalan: ${(() => { const ps = [...new Set([].concat(...L.map(recPids)))]; return ps.length ? ps.map(p => '<span>' + esc((L.find(r => recPids(r).includes(p)) || {}).sj || '') + ' ' + photoCell(p) + '</span>').join(' ') : '-' })()}</div>
        <div class="tw"><table><thead><tr><th>No</th><th>Jam</th><th>No. SJ</th><th>SKU</th><th>Produk</th><th>Varian</th><th>Ada / Diminta</th><th>Status</th><th>Asal</th><th></th></tr></thead><tbody>${L.map(rowHtml).join('')}</tbody></table></div></div></details>`;
    }).join('');
  };
  const isOpen = (k, cur) => k in openState ? openState[k] : (filt || cur);
  const g = {};
  rows.forEach(r => { const d = dayWIB(r.ts), y = d.slice(0, 4), m = d.slice(5, 7); ((g[y] = g[y] || {})[m] = g[y][m] || []).push(r) });
  $('#grp').innerHTML = (rows.length ? sumBar([stag('Total grup', NF(new Set(rows.map(gKey)).size)), stag('Total data', NF(rows.length)), stag('Total item', NF(sumK2(latestRec(rows), r => r.ada)) + ' pcs')]) : '') + (rows.length ? Object.keys(g).sort().reverse().map(y => {
    const ms = Object.keys(g[y]).sort().reverse(), cnt = ms.reduce((s, m) => s + g[y][m].length, 0), ky = 'y' + y;
    return `<details class="yr" data-k="${ky}" ${isOpen(ky, y === now.slice(0, 4)) ? 'open' : ''}><summary>${y} <span class="tag">${cnt} data</span></summary>` +
      ms.map(m => { const km = 'm' + y + m; return `<details class="mo" data-k="${km}" ${isOpen(km, y + '-' + m === now.slice(0, 7)) ? 'open' : ''}><summary>${BLN[+m - 1]} ${y} <span class="tag">${g[y][m].length} data</span></summary>${dayBlocks(g[y][m], dayWIB, 'd', isOpen, d => d === now, tbl)}</details>` }).join('') + '</details>';
  }).join('') : '<div class="empty">Belum ada data purchase.</div>');
}
$('#grp').addEventListener('click', e => { if (e.target.closest('button')) return; const s = e.target.closest('summary'); if (s) { const d = s.parentElement; openState[d.dataset.k] = !d.open } });
FIL.forEach(s => $(s).oninput = renderTable);
$('#fToggle').onclick = () => $('#fl').classList.toggle('open');
$('#reset').onclick = () => { FIL.forEach(s => $(s).value = ''); [$('#fqProd'), $('#fqSj')].forEach(i => i._upd && i._upd()); renderTable() };
$('#grp').onclick = e => {
  const t = e.target.closest('button') || e.target;
  if (t.dataset.gmove) return openMove(t.dataset.gmove);
  if (t.dataset.gdl) return puExcel(gItems(t.dataset.gdl));
  if (t.dataset.gpdf) return puPdf(gItems(t.dataset.gpdf));
  if (t.dataset.gedit) return openGEdit(t.dataset.gedit);
  if (t.dataset.gdel) return delGroup(t.dataset.gdel);
  if (t.dataset.edit) openEdit(t.dataset.edit);
  if (t.dataset.del) {
    const id0 = t.dataset.del, r0 = records.find(x => x.id === id0); if (!r0) return;
    askYN('Yakin menghapus data purchase ' + r0.prod + (r0.vn ? ' · ' + r0.vn : '') + ' (' + r0.ada + ' pcs)?', () => {
      const r = records.find(x => x.id === id0); if (!r) return;
      const lop = logH('PURCHASE', 'hapus', r.prod + (r.vn ? ' · ' + r.vn : '') + ' · ' + r.ada + ' / ' + r.min + ' pcs · ' + r.src + (r.sj ? ' · SJ ' + r.sj : ''), [{ c: 'records', b: cl(r), a: null }]);
      records = records.filter(x => x !== r);
      const ops = [['records', 'del', r.id], lop];
      recPids(r).forEach(p => { if (!records.some(x => recPids(x).includes(p)) && !hKeep(p)) { ops.push(['photos', 'del', p]); delete photos[p] } });
      commit(ops); renderTable();
    });
  }
  if (t.classList.contains('thumb')) { $('#lb img').src = t.src; $('#lb').hidden = false }
  const pb = t.closest && t.closest('[data-photo]');
  if (pb) { // foto diambil dari server hanya saat diminta (hemat kuota baca)
    const pid = pb.dataset.photo; pb.disabled = true; pb.textContent = 'Memuat...';
    photoLoad(pid, d => { if (d) { $('#lb img').src = d; $('#lb').hidden = false; renderTable() } else { pb.disabled = false; pb.textContent = 'Foto tidak ditemukan' } });
  }
};
$('#lb').onclick = () => $('#lb').hidden = true;

/* ---------- aksi per grup Purchase: Download / Edit / Hapus ---------- */
const gLab = L => L.length + ' barang (' + L.slice(0, 3).map(r => r.prod + (r.vn ? ' · ' + r.vn : '')).join(', ') + (L.length > 3 ? ', dst.' : '') + ')';
function delGroup(k) {
  const L0 = gItems(k); if (!L0.length) return; puInfo();
  askYN('HAPUS SEMUA BARANG DALAM GRUP INI? ' + L0.length + ' barang akan terhapus sekaligus: ' + L0.map(r => r.prod + (r.vn ? ' · ' + r.vn : '') + ' (' + gotOf(r) + ' pcs)').join('; ') + '. Untuk menghapus satu barang saja, buka grupnya lalu pakai tombol "Hapus barang".', () => {
    const L = gItems(k); if (!L.length) return;
    const lop = logH('PURCHASE', 'hapus', 'Grup input · ' + gLab(L) + (L[0].sj ? ' · SJ ' + L[0].sj : ''), L.map(r => ({ c: 'records', b: cl(r), a: null })));
    const ids = new Set(L.map(r => r.id)), pids = [...new Set([].concat(...L.map(recPids)))], ops = L.map(r => ['records', 'del', r.id]);
    ops.push(lop); records = records.filter(r => !ids.has(r.id));
    pids.forEach(p => { if (!records.some(x => recPids(x).includes(p)) && !hKeep(p)) { ops.push(['photos', 'del', p]); delete photos[p] } });
    commit(ops); renderTable();
  });
}
let gEd = null;
function gpItems() {
  if (!gEd) return;
  puInfo();
  const L = gItems(gEd.k).sort((a, b) => a.ts - b.ts || a.prod.localeCompare(b.prod, 'id'));
  $('#gpList').innerHTML = L.map(r => `<div class="gpi"><span>${r.vc ? sw(r.vc, r.vn) + ' ' : ''}<b>${esc(r.prod)}</b>${r.vn ? ' · ' + esc(r.vn) : ''} · ${gotOf(r)} / ${r.min} pcs <small class="tm">${hm(r.ts)}${r.sj ? ' · SJ ' + esc(r.sj) : ''}</small></span><button class="btn ghost sm" data-gpe="${r.id}" type="button">Edit barang</button></div>`).join('');
}
function openGEdit(k) {
  const L = gItems(k); if (!L.length) return;
  gEd = { k };
  $('#gpInfo').textContent = 'Purchase ' + (L[0].tahap ? thLbl(L[0].tahap) + ' · ' : '') + L[0].src + ' · Admin ' + (L[0].adm || '-') + ' · ' + dLong(L[0].ts) + ' · ' + L.length + ' barang. Pilih barang yang ingin diedit (jumlah, No. Surat Jalan, tanggal / jam, foto).';
  gpItems(); $('#gpmdl').hidden = false;
}
const closeGEdit = () => { $('#gpmdl').hidden = true; gEd = null };
$('#gpCancel').onclick = closeGEdit;
$('#gpmdl').onclick = e => { if (e.target.id === 'gpmdl') closeGEdit(); const b = e.target.closest('[data-gpe]'); if (b) { const id = b.dataset.gpe; closeGEdit(); openEdit(id) } };

/* ---------- pindahkan satu grup Purchase ke tanggal lain (khusus Owner / Dev, wajib kode) ---------- */
let mvKey = '';
const canMove = () => !!me && roleList().some(r => r === 'Owner' || r === 'Dev');
const mvItems = () => gItems(mvKey); // semua barang di grup itu, tidak terpengaruh filter
function openMove(k) {
  if (!canMove()) return;
  mvKey = k; const L = mvItems(); if (!L.length) return;
  $('#mvInfo').textContent = 'Grup ' + (L[0].tahap ? thLbl(L[0].tahap) + ' · ' : '') + L[0].src + ' · Admin ' + (L[0].adm || '-') + ' · ' + dLong(L[0].ts) + ' · ' + L.length + ' barang. Jam tetap sama.';
  $('#mvDate').value = ''; $('#mvCode').value = ''; msg('#mvMsg', ''); $('#mvmdl').hidden = false;
}
const closeMove = () => { $('#mvmdl').hidden = true };
$('#mvCancel').onclick = closeMove;
$('#mvmdl').onclick = e => { if (e.target.id === 'mvmdl') closeMove() };
$('#mvSave').onclick = () => {
  const d = $('#mvDate').value, L = mvItems();
  if (!d) return msg('#mvMsg', 'Pilih tanggal tujuan.');
  if (!codeOk('#mvCode')) return msg('#mvMsg', 'Kode 6 digit salah.');
  if (!L.length || !canMove()) return closeMove();
  if (d === ymd(L[0].ts)) return msg('#mvMsg', 'Tanggal tujuan sama dengan tanggal asal.');
  puInfo();
  // "ada" tersimpan kumulatif per pengajuan: catat jumlah masuk tiap baris lebih dulu agar totalnya tetap benar bila urutan waktunya berubah
  const rids = new Set(L.map(r => r.rid).filter(Boolean)), touched = new Map(L.map(r => [r.id, r]));
  records.forEach(r => { if (rids.has(r.rid)) touched.set(r.id, r) });
  const before = new Map([...touched.values()].map(r => [r.id, cl(r)])), got = new Map([...touched.values()].map(r => [r.id, gotOf(r)]));
  L.forEach(r => { r.ts = new Date(d + 'T' + hm(r.ts)).getTime() });
  rids.forEach(rid => { let sum = 0; records.filter(r => r.rid === rid).sort((a, b) => a.ts - b.ts || (a.id < b.id ? -1 : 1)).forEach(r => { sum += got.get(r.id); r.ada = sum }) });
  const changed = [...touched.values()].filter(r => r.ts !== before.get(r.id).ts || r.ada !== before.get(r.id).ada);
  const ops = changed.map(r => ['records', 'set', r]);
  ops.push(logH('PURCHASE', 'edit', 'Pindah tanggal grup ' + dayWIB(before.get(L[0].id).ts).split('-').reverse().join('/') + ' → ' + d.split('-').reverse().join('/') + ' · ' + gLab(L), changed.map(r => ({ c: 'records', b: before.get(r.id), a: cl(r) }))));
  if (!commit(ops)) return msg('#mvMsg', 'Penyimpanan penuh.');
  openState['g' + gKey(L[0])] = true; openState['d' + d] = true; openState['y' + d.slice(0, 4)] = true; openState['m' + d.slice(0, 4) + d.slice(5, 7)] = true;
  closeMove(); renderTable();
};

/* ---------- edit (popup) ---------- */
let eRec = null, eFoto, eList = [];
const photoWait = {}; // foto satu per satu: photos[pid] === undefined (belum diambil), '' (tidak ada), atau data gambar
function photoLoad(pid, cb) {
  if (!pid) return cb('');
  if (photos[pid] !== undefined) return cb(photos[pid]);
  if (!db) return cb('');
  (photoWait[pid] = photoWait[pid] || []).push(cb); if (photoWait[pid].length > 1) return;
  db.collection('photos').doc(pid).get().then(s => s.exists ? s.data().d || '' : '').catch(e => { failSync(e); return null })
    .then(d => { const q = photoWait[pid]; delete photoWait[pid]; if (d !== null) photos[pid] = d; q.forEach(f => f(d || '')) });
}
const eSwatch = () => { const v = eList[$('#eVar').value]; $('#eSw').style.background = v ? v.c : 'transparent' };
function fillEVar(name, vn, vc) {
  const p = products.find(x => x.name === name);
  eList = p ? p.variants.slice() : [];
  let idx = eList.findIndex(v => v.n === vn && v.c === vc);
  if (vn && idx < 0) { eList.unshift({ n: vn, c: vc }); idx = 0 }
  $('#eVar').innerHTML = '<option value="">— tanpa varian —</option>' + eList.map((v, i) => `<option value="${i}">${esc(v.n)}</option>`).join('');
  $('#eVar').value = idx >= 0 ? idx : ''; eSwatch();
}
function openEdit(id) {
  const r = eRec = records.find(x => x.id === id); eFoto = undefined;
  const names = products.map(p => p.name); if (!names.includes(r.prod)) names.unshift(r.prod);
  $('#eProd').innerHTML = names.map(n => `<option>${esc(n)}</option>`).join(''); $('#eProd').value = r.prod;
  fillEVar(r.prod, r.vn, r.vc);
  $('#eDate').value = ymd(r.ts); $('#eTime').value = hm(r.ts); $('#eAdm').value = r.adm || ''; $('#eSj').value = r.sj || ''; $('#eAda').value = r.ada; $('#eMin').value = r.min; $('#eSrc').value = r.src;
  { const n = recPids(r).length, nt = $('#eFotoNote'); nt.hidden = n < 2; nt.textContent = n > 1 ? 'Rekaman ini punya ' + n + ' foto; yang tampil di sini foto pertama. Mengganti / menghapus di sini hanya memengaruhi foto pertama, foto lainnya tetap ada.' : '' }
  ePF.set(photos[r.pid]);
  if (r.pid && photos[r.pid] === undefined) photoLoad(r.pid, d => { if (eRec === r && eFoto === undefined && !$('#mdl').hidden) ePF.set(d) });
  $('#eCode').value = ''; msg('#eMsg', ''); $('#mdl').hidden = false;
}
$('#eProd').onchange = () => fillEVar($('#eProd').value, '', '');
$('#eVar').onchange = eSwatch;
const ePF = photoField($('#mdl'), d => { eFoto = d });
const closeEdit = () => { $('#mdl').hidden = true; eRec = null };
$('#eCancel').onclick = closeEdit;
$('#eSave').onclick = () => {
  const a = parseInt($('#eAda').value, 10), m = parseInt($('#eMin').value, 10), d = $('#eDate').value;
  if (!d) return msg('#eMsg', 'Isi tanggal.');
  if ($('#eTime').value && !T24.test($('#eTime').value)) return msg('#eMsg', 'Isi jam dengan format 24 jam, mis. 14:30.');
  if (isNaN(a) || a < 0 || !(m >= 1)) return msg('#eMsg', 'Isi quantity dengan angka yang benar.');
  if (a > m) return msg('#eMsg', 'Barang ada tidak boleh melebihi barang diminta.');
  const r = records.find(x => x.id === eRec.id) || eRec, v = eList[$('#eVar').value], oldP = recPids(r).slice(), ops = [];
  const sibs = records.filter(x => x.rid && x.rid === r.rid && x.id !== r.id), mx = Math.max(a, ...sibs.map(x => x.ada));
  if (r.rid && m < mx) return msg('#eMsg', 'Diminta tidak boleh kurang dari barang ada pada penerimaan terkait (' + mx + ').');
  if ((d !== ymd(r.ts) || ($('#eTime').value.trim() || hm(r.ts)) !== hm(r.ts)) && !codeOk('#eCode')) return msg('#eMsg', 'Mengubah tanggal / jam wajib memakai kode 6 digit yang benar.');
  const bRec = cl(r), bRq = cl(r.rid && reqs.find(x => x.id === r.rid)), bSib = sibs.map(cl);
  Object.assign(r, { ts: new Date(d + 'T' + ($('#eTime').value || hm(r.ts))).getTime(), sj: $('#eSj').value.trim(), prod: $('#eProd').value, vn: v ? v.n : '', vc: v ? v.c : '', ada: a, min: m, src: $('#eSrc').value, adm: $('#eAdm').value });
  if (a !== bRec.ada) delete r.got;
  const rq = r.rid && reqs.find(x => x.id === r.rid);
  if (rq) { // sinkron ke form Pengajuan
    const f = { prod: r.prod, vn: r.vn, vc: r.vc, min: r.min, src: r.src, adm: r.adm }, pp = products.find(x => x.name === r.prod);
    Object.assign(rq, f, { ada: mx }); if (pp) rq.pid = pp.id; ops.push(['requests', 'set', rq]);
    sibs.forEach(x => { Object.assign(x, f); ops.push(['records', 'set', x]) });
  }
  if (eFoto !== undefined) {
    const nid = eFoto ? uid() : ''; if (nid) { photos[nid] = eFoto; ops.push(['photos', 'set', { id: nid, d: eFoto }]) }
    r.pids = (nid ? [nid] : []).concat(oldP.slice(1)); r.pid = r.pids[0] || '';
  }
  ops.push(['records', 'set', r]);
  ops.push(logH('PURCHASE', 'edit', bRec.prod + (bRec.vn ? ' · ' + bRec.vn : '') + (bRec.sj ? ' · SJ ' + bRec.sj : ''),
    [{ c: 'records', b: bRec, a: cl(r) }].concat(bRq ? [{ c: 'requests', b: bRq, a: cl(reqs.find(x => x.id === bRq.id)) }] : [], bSib.map(b => ({ c: 'records', b, a: cl(records.find(x => x.id === b.id)) })))));
  oldP.forEach(p => { if (!recPids(r).includes(p) && !records.some(x => recPids(x).includes(p)) && !hKeep(p)) { ops.push(['photos', 'del', p]); delete photos[p] } });
  if (!commit(ops)) return msg('#eMsg', 'Penyimpanan penuh. Coba foto yang lebih kecil.');
  closeEdit(); renderTable(); renderReqs();
};
$('#mdl').onclick = e => { if (e.target.id === 'mdl') closeEdit() };

/* ---------- export ---------- */
const stDesc = r => isFull(r) ? 'Lengkap' : 'Kurang';
function puHead(rows) {
  const f = dtVal('#dFrom'), t = dtVal('#dTo', true);
  const tgl = !f && !t ? 'Semua tanggal' : f && t ? fDT(f) + ' s/d ' + fDT(t) : f ? 'Mulai ' + fDT(f) : 'Sampai ' + fDT(t);
  return { title: 'Laporan Purchase', tgl: 'Tanggal & Jam: ' + tgl, asal: 'Asal Barang: ' + ($('#fqSrc').value || 'Semua'), adm: 'Nama Admin: ' + admHead(rows) };
}
// Export Purchase: SETIAP GRUP (satu kali Input) = satu header + satu tabel sendiri; antar tabel diberi jarak 5 baris kosong
const PU_COLS = ['No.', 'Tanggal', 'No. Surat Jalan', 'SKU', 'Nama Produk', 'Varian', 'Ada / Diminta', 'Status', 'Asal'];
const dLong = t => { const d = new Date(t); return d.getDate() + ' ' + BLN[d.getMonth()] + ' ' + d.getFullYear() };
function puSections(rows) {
  puInfo(); skuC = null;
  const m = new Map(); rows.forEach(r => { const k = gKey(r); (m.get(k) || m.set(k, []).get(k)).push(r) });
  return [...m.values()].map(L => {
    L = L.slice().sort(azSort);
    const t0 = Math.min(...L.map(r => r.ts)), t1 = Math.max(...L.map(r => r.ts)), srcs = [...new Set(L.map(r => r.src))];
    return { t0, src: srcs.length === 1 ? srcs[0] : '', th: L[0].tahap ? String(L[0].tahap) : '',
      head: ['Laporan Purchase', 'Tanggal & Jam: ' + dLong(t0) + ' - ' + dLong(t1), 'Asal Barang: ' + srcs.join(', ') + '     Nama Admin: ' + admHead(L), 'Pengajuan : ' + (L[0].tahap ? thLbl(L[0].tahap) : '-')],
      rows: L.map((r, i) => [i + 1, tsFmt(r.ts), r.sj || '-', skuTxt(r), r.prod, r.vn || '-', gotOf(r) + ' / ' + r.min + ' pcs', stDesc(r), r.src]) };
  }).sort((a, b) => { // urut: asal barang (Kode A, Kode B, Aling, ...) -> hari -> Tahap 1, 2, 3, ...; ganti asal barang = mulai lagi dari Tahap 1
    const si = x => { const i = SRC.indexOf(x.src); return i < 0 ? SRC.length : i };
    return si(a) - si(b) || String(a.src).localeCompare(String(b.src)) || dayWIB(a.t0).localeCompare(dayWIB(b.t0)) || (Number(a.th) || 99) - (Number(b.th) || 99) || a.t0 - b.t0;
  });
}
function puLog(rows, S, fmtName, fn) {
  const srcs = [...new Set(rows.map(r => r.src))], ths = [...new Set(S.map(s => s.th))];
  logDl({ form: 'PURCHASE', fmt: fmtName, fname: fn, src: srcs.length === 1 ? srcs[0] : '', th: ths.length === 1 ? ths[0] : '', title: 'Laporan Purchase', tgl: S.length + ' grup · ' + dLong(S[0].t0) + ' - ' + dLong(Math.max(...rows.map(r => r.ts))), cols: PU_COLS, rows: S.reduce((a, s) => a.concat(s.rows), []) });
}
const puFn = (rows, ext) => { const srcs = [...new Set(rows.map(r => r.src))]; return fileName(srcs.length === 1 ? srcs[0] : '', admFile(rows), 'PURCHASE', ext) };
function puExcel(rows) {
  if (!window.XLSX) return alert('Library Excel gagal dimuat. Pastikan terhubung ke internet.');
  if (!rows.length) return alert('Tidak ada data untuk diexport.');
  const S = puSections(rows), aoa = [], merges = [];
  S.forEach((s, i) => {
    if (i) for (let n = 0; n < 5; n++) aoa.push([]);
    s.head.forEach(h => { merges.push({ s: { r: aoa.length, c: 0 }, e: { r: aoa.length, c: 8 } }); aoa.push([h]) });
    aoa.push(PU_COLS); s.rows.forEach(x => aoa.push(x));
  });
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!merges'] = merges; ws['!cols'] = [6, 18, 20, 16, 30, 16, 16, 10, 10].map(w => ({ wch: w }));
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Purchase');
  const fn = puFn(rows, 'xlsx'); XLSX.writeFile(wb, fn); puLog(rows, S, 'Excel', fn);
}
function puPdf(rows) {
  if (!window.jspdf) return alert('Library PDF gagal dimuat. Pastikan terhubung ke internet.');
  if (!rows.length) return alert('Tidak ada data untuk diexport.');
  const S = puSections(rows), doc = new jspdf.jsPDF({ orientation: 'landscape' }), H = doc.internal.pageSize.getHeight();
  let y = 15;
  S.forEach((s, i) => {
    if (i) y += 30; // jarak 5 baris
    if (y + 50 > H - 10) { doc.addPage(); y = 15 }
    doc.setFontSize(16); doc.setFont(undefined, 'bold'); doc.text(s.head[0], 14, y);
    doc.setFontSize(10); doc.setFont(undefined, 'normal');
    s.head.slice(1).forEach((h, j) => doc.text(h, 14, y + 7 + j * 6));
    doc.autoTable({ startY: y + 7 + 3 * 6 + 3, headStyles: { fillColor: [74, 123, 208] }, head: [PU_COLS], body: s.rows });
    y = doc.lastAutoTable.finalY;
  });
  const fn = puFn(rows, 'pdf'); doc.save(fn); puLog(rows, S, 'PDF', fn);
}
$('#xXls').onclick = () => puExcel(filtered());
/* ---------- UPLOAD PURCHASE (khusus Owner): drag & drop banyak Excel / PDF hasil export Purchase -> pilih tanggal -> dikelompokkan -> submit ---------- */
const srcCanon = s => { const t = String(s == null ? '' : s).trim().replace(/\s+/g, ' '); return SRC.find(x => UN(x) === UN(t)) || t };
function puParseRows(rows, sh) { // rows = baris sheet / hasil baca PDF -> {items, bad}
  const items = [], bad = []; let src = '', adm = '', tahap = 0, cols = null;
  rows.forEach((r, i) => {
    const c0 = String(r[0] == null ? '' : r[0]).trim(), ln = i + 1;
    if (/^asal barang\s*:/i.test(c0)) { const m = c0.match(/^asal barang\s*:\s*(.*?)\s*(?:nama admin\s*:\s*(.*))?$/i); src = m ? srcCanon(m[1]) : ''; adm = m && m[2] ? UN(m[2]) : ''; return }
    if (/^pengajuan\s*:/i.test(c0)) { const m = c0.match(/(\d+)/); tahap = m ? +m[1] : 0; return }
    const low = r.map(x => String(x == null ? '' : x).trim().toLowerCase());
    if (low.includes('nama produk') && low.includes('varian')) { cols = { tgl: low.indexOf('tanggal'), sj: low.findIndex(x => x.includes('surat jalan')), prod: low.indexOf('nama produk'), vn: low.indexOf('varian'), q: low.findIndex(x => x.includes('ada')), asal: low.indexOf('asal') }; return }
    if (!cols) return;
    const prod = normName(r[cols.prod]); if (!prod) return;
    const tg = String(r[cols.tgl] == null ? '' : r[cols.tgl]).trim(), m = tg.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})(?:\s+(\d{1,2}):(\d{2}))?/);
    const q = String(r[cols.q] == null ? '' : r[cols.q]).match(/(\d+)\s*\/\s*(\d+)/);
    if (!m || !q) return bad.push({ ln, sh, why: !m ? 'tanggal "' + tg + '" tidak terbaca' : 'kolom Ada / Diminta tidak terbaca', prod });
    const ts = Date.UTC(+m[3], +m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0)) - 7 * 36e5, sj = String(cols.sj >= 0 && r[cols.sj] != null ? r[cols.sj] : '').trim(), vn = normName(r[cols.vn]);
    items.push({ ts, sj: sj === '-' ? '' : sj, prod, vn: vn === '-' ? '' : vn, got: +q[1], min: +q[2], src: srcCanon(cols.asal >= 0 && r[cols.asal] ? r[cols.asal] : src), adm, tahap, ln, sh });
  });
  return { items, bad };
}
async function puPdfRows(file) { // PDF export Purchase -> baris seperti sheet Excel (kolom ditentukan dari posisi x judul kolom)
  if (!window.pdfjsLib) throw new Error('pdf.js tidak dimuat');
  try { pdfjsLib.GlobalWorkerOptions.workerSrc = MG_WORKER } catch (e) {}
  const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise, out = []; let X = null, lastRow = null;
  for (let p = 1; p <= pdf.numPages; p++) {
    const tc = await (await pdf.getPage(p)).getTextContent(), ls = [];
    tc.items.forEach(it => { if (!String(it.str).trim()) return; const y = it.transform[5]; let l = ls.find(q => Math.abs(q.y - y) <= 2.5); if (!l) ls.push(l = { y, a: [] }); l.a.push({ x: it.transform[4], s: String(it.str).trim() }) });
    ls.sort((a, b) => b.y - a.y).forEach(l => {
      l.a.sort((a, b) => a.x - b.x); const txt = l.a.map(o => o.s).join(' '), low = txt.toLowerCase();
      if (low.includes('nama produk') && low.includes('varian')) {
        const f = re => { const o = l.a.find(o => re.test(o.s.toLowerCase())); return o ? o.x : null };
        X = { x0: l.a[0].x, tgl: f(/^tanggal/), sj: f(/surat|^no\. s/), sku: f(/^sku/), prod: f(/produk/), vn: f(/^varian/), q: f(/^ada/), st: f(/^status/), asal: f(/^asal/) };
        out.push(['No.', 'Tanggal', 'No. Surat Jalan', 'Nama Produk', 'Varian', 'Ada / Diminta', 'Status', 'Asal']); lastRow = null; return;
      }
      if (/^(asal barang|pengajuan)\s*:/i.test(txt)) { out.push([txt]); lastRow = null; return }
      if (!X) return;
      const pts = [['x0', 0], ['tgl', 1], ['sj', 2], ['sku', 8], ['prod', 3], ['vn', 4], ['q', 5], ['st', 6], ['asal', 7]].filter(([k]) => X[k] != null);
      const cells = ['', '', '', '', '', '', '', '', ''];
      l.a.forEach(o => { let c = 0; pts.forEach(([k, ci]) => { if (X[k] <= o.x + 2) c = ci }); cells[c] = (cells[c] ? cells[c] + ' ' : '') + o.s });
      if (/^\d+$/.test(cells[0]) && /\d{1,2}[-\/]\d{1,2}[-\/]\d{4}/.test(cells[1])) { out.push(cells); lastRow = cells }
      else if (lastRow && !cells[0] && !cells[1]) [3, 4].forEach(ci => { if (cells[ci]) lastRow[ci] = (lastRow[ci] ? lastRow[ci] + ' ' : '') + cells[ci] }); // sel yang terbungkus ke baris bawah
    });
  }
  return out;
}
const PUU = { files: [], bad: [] };
const puDay = ts => dayWIB(ts);
function puAdjusted() { // semua baris dengan tanggal sesuai pilihan; jam tetap dari file
  const o = [];
  PUU.files.forEach(f => f.items.forEach(it => { const tod = (it.ts + 7 * 36e5) % 864e5; o.push(Object.assign({}, it, { ts: f.day ? Date.parse(f.day + 'T00:00:00+07:00') + tod : it.ts })) }));
  return o;
}
function puImportPlan(items, dry) { // dry = hanya hitung ringkasan, tidak mengubah data
  const RQ = dry ? reqs.map(x => Object.assign({}, x)) : reqs, RC = dry ? records.slice() : records, ops = [], pOps = new Map(), G = new Map(), myName = me ? me.name : '', gids = {};
  let nRec = 0, nReq = 0, dup = 0;
  items.slice().sort((a, b) => a.ts - b.ts).forEach(it => {
    const adm = it.adm && !/[,;]/.test(it.adm) ? it.adm : myName, day = dayWIB(it.ts), th = it.tahap || 0, gk0 = [day, adm, it.src, th].join('|');
    const g = G.get(gk0) || (G.set(gk0, { day, adm, src: it.src, th, n: 0, dup: 0, ex: 0, nw: 0 }), G.get(gk0));
    let q = RQ.find(r => normName(r.prod) === it.prod && (r.vn || '') === it.vn && (r.src || '') === it.src && (r.adm || '') === adm && (Number(r.tahap) || 0) === th && dayWIB(r.ts) === day);
    if (q && RC.some(x => x.rid === q.id && x.ts === it.ts && (x.sj || '') === it.sj && (Number(x.got) || 0) === it.got)) { dup++; g.dup++; return } // sudah pernah diupload
    if (q) g.ex++; else {
      const e = dry ? { p: { id: '', name: it.prod }, vc: '' } : ensureProd(it.prod, it.vn); if (e.changed) pOps.set(e.p.id, e.p);
      const m = Math.max(it.min, it.got, 1);
      q = { id: uid(), ts: it.ts, pid: e.p.id, prod: e.p.name, vn: it.vn, vc: e.vc, min: m, ada: 0, src: it.src, adm, tahap: th, hist: [{ ts: it.ts, n: m }] };
      RQ.unshift(q); nReq++; g.nw++;
    }
    g.n++;
    const v = Math.max(0, Math.min(it.got, q.min - q.ada)); q.ada += v;
    const gk = it.ts + '|' + it.sj, gid = gids[gk] = gids[gk] || uid();
    const rec = { id: uid(), ts: it.ts, sj: it.sj, prod: q.prod, vn: q.vn, vc: q.vc, ada: q.ada, min: q.min, src: q.src, adm, pid: '', pids: [], rid: q.id, got: v, tahap: th, gid };
    RC.unshift(rec); nRec++; ops.push(['requests', 'set', q], ['records', 'set', rec]);
  });
  pOps.forEach(p => ops.unshift(['products', 'set', p]));
  return { ops, nRec, nReq, dup, groups: [...G.values()].sort((a, b) => a.day.localeCompare(b.day) || a.src.localeCompare(b.src) || a.adm.localeCompare(b.adm) || a.th - b.th) };
}
function puRep() {
  const box = $('#puRep'); if (!hasRole('Owner')) { box.innerHTML = ''; return }
  if (!PUU.files.length) { box.innerHTML = PUU.bad.length ? '<div class="msg">' + esc(PUU.bad.join('; ')) + '</div>' : ''; return }
  const P = puImportPlan(puAdjusted(), true), total = PUU.files.reduce((a, f) => a + f.items.length, 0);
  let h = `<h4>1. Tanggal untuk tiap file</h4><div class="tw"><table style="min-width:520px"><thead><tr><th>File</th><th>Baris</th><th>Masuk ke tanggal</th><th></th></tr></thead><tbody>${PUU.files.map((f, i) => `<tr><td>${esc(f.name)}${f.bad ? ` <span class="tag del">${NF(f.bad)} baris tidak terbaca</span>` : ''}</td><td>${NF(f.items.length)}</td><td><input type="date" data-pud="${i}" value="${f.day}" style="width:auto"></td><td><button class="btn ghost sm dng" type="button" data-purm="${i}">Buang</button></td></tr>`).join('')}</tbody></table></div>`;
  h += `<h4 style="margin-top:14px">2. Pengelompokan (admin · asal barang · tahap)</h4><div class="tw"><table style="min-width:620px"><thead><tr><th>Tanggal</th><th>Admin</th><th>Asal</th><th>Tahap</th><th>Data</th><th>Keterangan</th></tr></thead><tbody>${P.groups.map(g => `<tr><td>${g.day.split('-').reverse().join('-')}</td><td>${esc(g.adm || '-')}</td><td>${esc(g.src || '-')}</td><td>${g.th ? 'Tahap ' + g.th : '-'}</td><td><b>${NF(g.n)}</b>${g.dup ? ` <span class="tag ed">${NF(g.dup)} sudah ada</span>` : ''}</td><td>${g.nw && g.ex ? 'Sebagian masuk pengajuan yang ada, sebagian pengajuan baru' : g.nw ? '<span class="tag">Grup baru</span>' : g.ex ? '<span class="tag in">Masuk grup yang sudah ada</span>' : '-'}</td></tr>`).join('')}</tbody></table></div>`;
  h += `<p class="hint">${NF(total)} baris terbaca · ${NF(P.nRec)} akan disimpan · ${NF(P.dup)} dilewati karena sudah ada · ${NF(P.nReq)} pengajuan baru akan dibuat (tampil juga di menu Pengajuan).</p><div class="scx"><button class="btn" data-pusave type="button"${P.nRec ? '' : ' disabled'}>Submit ${NF(P.nRec)} data</button><button class="btn ghost" data-puclr type="button">Batal / kosongkan</button></div>`;
  box.innerHTML = '<div class="mgrep" style="margin-top:14px">' + h + '</div>';
}
async function puFiles(files) {
  if (!hasRole('Owner')) return;
  files = [...files].filter(f => /\.(xlsx|xls|csv|pdf)$/i.test(f.name)); if (!files.length) return msg('#puMsg', 'Gunakan file Excel (.xlsx / .xls) atau PDF hasil export menu Purchase.');
  if (files.some(f => !/\.pdf$/i.test(f.name)) && !window.XLSX) return msg('#puMsg', 'Library Excel gagal dimuat. Pastikan terhubung ke internet.');
  let k = 0; PUU.bad = [];
  for (const f of files) {
    msg('#puMsg', 'Membaca ' + f.name + ' (' + (++k) + '/' + files.length + ')...', true); await new Promise(r => setTimeout(r, 30));
    try {
      let r;
      if (/\.pdf$/i.test(f.name)) r = puParseRows(await puPdfRows(f), 'PDF');
      else { const wb = XLSX.read(await f.arrayBuffer(), { type: 'array' }); r = { items: [], bad: [] }; wb.SheetNames.forEach(sh => { const x = puParseRows(XLSX.utils.sheet_to_json(wb.Sheets[sh], { header: 1, raw: true, defval: '' }), sh); r.items = r.items.concat(x.items); r.bad = r.bad.concat(x.bad) }) }
      if (!r.items.length) { PUU.bad.push(f.name + ': tidak ada baris Purchase yang terbaca (harus file hasil export menu Purchase)'); continue }
      const cnt = {}; r.items.forEach(it => { const d = dayWIB(it.ts); cnt[d] = (cnt[d] || 0) + 1 });
      PUU.files.push({ name: f.name, items: r.items, bad: r.bad.length, day: Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0] });
    } catch (err) { console.error(err); PUU.bad.push(f.name + ': file tidak bisa dibaca') }
  }
  msg('#puMsg', PUU.files.length ? 'Pilih tanggal tiap file, periksa pengelompokan, lalu klik Submit.' : PUU.bad.join('; '), !!PUU.files.length); puRep();
}
function puSubmit() {
  if (!hasRole('Owner')) return;
  const P = puImportPlan(puAdjusted());
  if (!P.nRec) { msg('#puMsg', 'Tidak ada data baru (semua sudah ada).'); return puRep() }
  if (!commit(P.ops)) return msg('#puMsg', 'Penyimpanan penuh.');
  PUU.files = []; PUU.bad = []; PI = null; refresh(); puRep();
  msg('#puMsg', '✓ ' + NF(P.nRec) + ' data Purchase masuk ke menu Purchase' + (P.nReq ? ' (' + NF(P.nReq) + ' pengajuan baru juga tampil di menu Pengajuan)' : '') + (P.dup ? ', ' + NF(P.dup) + ' dilewati karena sudah ada' : '') + '.', true);
}
$$('[data-pupick]').forEach(b => b.onclick = () => $('#puFile').click());
$('#puFile').onchange = e => { const f = [...e.target.files]; e.target.value = ''; puFiles(f) };
$('#puDrop').addEventListener('dragover', e => { e.preventDefault(); $('#puDrop').classList.add('over') });
$('#puDrop').addEventListener('dragleave', () => $('#puDrop').classList.remove('over'));
$('#puDrop').addEventListener('drop', e => { e.preventDefault(); $('#puDrop').classList.remove('over'); puFiles(e.dataTransfer.files) });
$('#puRep').addEventListener('change', e => { const d = e.target.closest('[data-pud]'); if (d && d.value) { PUU.files[+d.dataset.pud].day = d.value; puRep() } });
$('#puRep').addEventListener('click', e => {
  if (e.target.closest('[data-pusave]')) return puSubmit();
  if (e.target.closest('[data-puclr]')) { PUU.files = []; PUU.bad = []; msg('#puMsg', ''); return puRep() }
  const rm = e.target.closest('[data-purm]'); if (rm) { PUU.files.splice(+rm.dataset.purm, 1); puRep() }
});

$('#xPdf').onclick = () => puPdf(filtered());

/* ---------- DOWNLOAD (riwayat export) ---------- */
// Setiap export dicatat beserta isi datanya (snapshot). Tabel berlapis disimpan sebagai teks JSON karena Firestore tidak menerima array di dalam array.
function logDl(o) {
  try {
    const rec = { id: uid(), ts: Date.now(), fname: o.fname, fmt: o.fmt, form: o.form, adm: me ? me.name : '', src: o.src || 'Semua', th: o.th || '',
      data: JSON.stringify({ title: o.title, tgl: o.tgl, cols: o.cols, rows: o.rows, subs: o.subs }) };
    downloads.unshift(rec); commit([['downloads', 'set', rec]]);
    if ($('#dl').classList.contains('on')) renderDl();
  } catch (e) { console.error('catat download', e) }
}
const DLF = ['#dlFromD', '#dlFromT', '#dlToD', '#dlToT', '#dlTh', '#dlSrc', '#dlAdm', '#dlFmt', '#dlForm', '#dlFile'];
function dlFiltered() { // dipakai oleh daftar di layar DAN export; terbaru di atas
  const f = dtv(dtVal('#dlFrom')), t = dtv(dtVal('#dlTo', true), true), th = $('#dlTh').value, s = $('#dlSrc').value, am = admF('#dlAdm'),
    m = $('#dlFmt').value, fm = $('#dlForm').value, q = $('#dlFile').value.trim().toLowerCase();
  return downloads.filter(r => mine(r) && (f === null || r.ts >= f) && (t === null || r.ts <= t) && (!th || r.th === th) && (!s || r.src === s) && (!am || (r.adm || '') === am)
    && (!m || r.fmt === m) && (!fm || r.form === fm) && (!q || String(r.fname).toLowerCase().includes(q))).sort((x, y) => y.ts - x.ts);
}
const dlTbl = list => `<div class="tw"><table><thead><tr><th>No</th><th>Waktu Download</th><th>Nama File</th><th>Format</th><th>Admin</th><th>Asal</th><th></th></tr></thead><tbody>${list.map((r, i) => `<tr>
    <td>${i + 1}</td><td>${fmt(r.ts)}${tm(r.ts)}</td><td>${esc(r.fname)}</td><td><span class="tag">${esc(r.fmt)}</span></td><td>${esc(r.adm || '-')}</td><td><span class="tag">${esc(r.src)}</span></td><td class="nw"><button class="btn ghost sm" data-dledit="${r.id}">Edit</button> <button class="btn ghost sm" data-dldel="${r.id}">Hapus</button></td></tr>`).join('')}</tbody></table></div>`;
function renderDl() { // hari ini di atas; hari sebelumnya masuk Riwayat per tahun > bulan > tanggal (tertutup)
  const all = dlFiltered(), today = dayWIB(Date.now()), filt = DLF.some(x => $(x).value);
  const tr = all.filter(r => dayWIB(r.ts) === today), hr = all.filter(r => dayWIB(r.ts) !== today), g = {};
  hr.forEach(r => { const d = dayWIB(r.ts), y = d.slice(0, 4), m = d.slice(5, 7); ((g[y] = g[y] || {})[m] = g[y][m] || []).push(r) });
  const isOpen = (k, dflt) => k in openState ? openState[k] : (filt || dflt);
  let html = sumDl(all) + '<div class="dayh">Hari ini <span class="tag">' + tr.length + ' data</span></div>' + (tr.length ? dlTbl(tr) : '<div class="empty">Belum ada download hari ini.</div>');
  if (hr.length) {
    html += '<div class="dayh" style="margin-top:24px">Riwayat <span class="tag">' + hr.length + ' data</span></div>' + Object.keys(g).sort().reverse().map(y => {
      const ms = Object.keys(g[y]).sort().reverse(), cnt = ms.reduce((s, m) => s + g[y][m].length, 0), ky = 'ly' + y;
      return `<details class="yr" data-k="${ky}" ${isOpen(ky, y === today.slice(0, 4)) ? 'open' : ''}><summary>${y} <span class="tag">${cnt} data</span></summary>` +
        ms.map(m => { const km = 'lm' + y + m; return `<details class="mo" data-k="${km}" ${isOpen(km, false) ? 'open' : ''}><summary>${BLN[+m - 1]} ${y} <span class="tag">${g[y][m].length} data</span></summary>${dayBlocks(g[y][m], dayWIB, 'ld', isOpen, d => false, dlTbl)}</details>` }).join('') + '</details>';
    }).join('');
  }
  $('#dlGrp').innerHTML = html;
}
$('#dlGrp').addEventListener('click', e => { const s = e.target.closest('summary'); if (s) { const d = s.parentElement; openState[d.dataset.k] = !d.open } });
DLF.forEach(x => { $(x).addEventListener('input', renderDl); $(x).addEventListener('change', renderDl) });
$('#dlReset').onclick = () => { DLF.forEach(x => $(x).value = ''); $('#dlFile')._upd && $('#dlFile')._upd(); renderDl() };
// hapus riwayat download: wajib kode verifikasi
const DL_CODE = '030201';
let dDel = null;
const closeD = () => { $('#dmdl').hidden = true; dDel = null };
$('#dlGrp').addEventListener('click', e => {
  const ed = e.target.closest('[data-dledit]'); if (ed) return openLEdit(ed.dataset.dledit);
  const b = e.target.closest('[data-dldel]'); if (!b) return;
  const r = downloads.find(x => x.id === b.dataset.dldel); if (!r) return;
  dDel = r.id; $('#dInfo').textContent = r.fname; $('#dCode').value = ''; msg('#dMsg', ''); $('#dmdl').hidden = false; $('#dCode').focus();
});
function doDelDl() {
  if (!dDel) return;
  if ($('#dCode').value.trim() !== DL_CODE) return msg('#dMsg', 'Kode verifikasi salah.');
  const id = dDel, r0 = downloads.find(x => x.id === id), ops = [['downloads', 'del', id]];
  if (r0) ops.push(logH('DOWNLOAD', 'hapus', r0.fname + ' (' + r0.fmt + ')', [{ c: 'downloads', b: cl(r0), a: null }]));
  downloads = downloads.filter(x => x.id !== id);
  commit(ops); closeD(); renderDl();
}
$('#dOk').onclick = doDelDl; $('#dCancel').onclick = closeD;
$('#dCode').addEventListener('keydown', e => { if (e.key === 'Enter') doDelDl() });
$('#dmdl').addEventListener('mousedown', e => { if (e.target === $('#dmdl')) closeD() });
const dlData = r => { try { return JSON.parse(r.data) || {} } catch (e) { return {} } };
// header tiap file: Nama Admin & Asal Barang, lalu info file
const dlHead = (r, d) => ['Nama Admin: ' + (r.adm || '-'), 'Asal Barang: ' + r.src, 'File: ' + r.fname + ' (' + r.fmt + ') - diunduh ' + tsFmt(r.ts), (d.title || '') + (d.tgl ? ' - ' + d.tgl : '')];
// export gabungan: file terlama -> terbaru; tiap file = header + isi data file tersebut, lalu terpotong ke file berikutnya
// baris isi + baris data yang termerge (jam input) tepat di bawah baris induknya
const dlRows = (d, pre) => {
  const out = [];
  (d.rows || []).forEach((x, i) => {
    out.push({ v: x, sub: false });
    ((d.subs || [])[i] || []).forEach(z => out.push({ v: x.map((_, c) => c === 1 ? z[0] : c === 2 ? pre + x[2] : c === 3 ? x[3] : c === 4 ? z[1] + ' / ' + z[2] + ' pcs' : c === 5 ? x[5] : c === 6 ? x[6] : ''), sub: true }));
  });
  return out;
};
async function dlExcelJS(rows, fn) { // Excel bergaya: data termerge berwarna & berukuran 2/3
  const wb = new ExcelJS.Workbook(), ws = wb.addWorksheet('Riwayat Download'), wd = [];
  const SF = { name: 'Calibri', size: 7.5, color: { argb: 'FF3A66B4' } }, FILL = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDCEBF9' } };
  rows.forEach((r, i) => {
    const d = dlData(r), cols = d.cols || [], n = Math.max(1, cols.length);
    if (i) { ws.addRow([]); ws.addRow([]) }
    dlHead(r, d).forEach(t => { const w = ws.addRow([t]); if (n > 1) ws.mergeCells(w.number, 1, w.number, n); w.font = { bold: true } });
    ws.addRow([]);
    const hr = ws.addRow(cols); hr.font = { bold: true }; hr.eachCell(c => { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9EBF9' } } });
    const fl = dlRows(d, '\u21B3 ');
    [{ v: cols }].concat(fl).forEach(o => o.v.forEach((v, c) => { wd[c] = Math.min(40, Math.max(wd[c] || 6, String(v == null ? '' : v).length + 2)) }));
    fl.forEach(o => {
      const w = ws.addRow(o.v);
      if (o.sub) { w.height = 12; w.eachCell({ includeEmpty: true }, (c, k) => { if (k <= n) { c.fill = FILL; c.font = SF } }) }
    });
  });
  wd.forEach((w, c) => ws.getColumn(c + 1).width = w);
  const buf = await wb.xlsx.writeBuffer();
  const url = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const a = document.createElement('a'); a.href = url; a.download = fn; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 3000);
}
$('#dlXls').onclick = async () => {
  const rows = dlFiltered().reverse();
  if (!rows.length) return alert('Tidak ada riwayat download pada filter itu.');
  const fn = fileName($('#dlSrc').value, '', 'RIWAYAT DOWNLOAD', 'xlsx');
  if (window.ExcelJS) { try { return await dlExcelJS(rows, fn) } catch (e) { console.error(e); alert('Export bergaya gagal, memakai format Excel biasa (tanpa warna).') } }
  if (!window.XLSX) return alert('Library Excel gagal dimuat. Pastikan terhubung ke internet.');
  const aoa = [], merges = [], wd = [];
  rows.forEach((r, i) => { // cadangan: tanpa warna/ukuran
    const d = dlData(r), cols = d.cols || [], n = Math.max(1, cols.length), fl = dlRows(d, '\u21B3 ');
    if (i) aoa.push([], []);
    dlHead(r, d).forEach(t => { if (n > 1) merges.push({ s: { r: aoa.length, c: 0 }, e: { r: aoa.length, c: n - 1 } }); aoa.push([t]) });
    aoa.push([], cols);
    [{ v: cols }].concat(fl).forEach(o => o.v.forEach((v, c) => { wd[c] = Math.min(40, Math.max(wd[c] || 6, String(v == null ? '' : v).length + 2)) }));
    fl.forEach(o => aoa.push(o.v));
  });
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!merges'] = merges; ws['!cols'] = wd.map(w => ({ wch: w }));
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Riwayat Download');
  XLSX.writeFile(wb, fn);
};
$('#dlPdf').onclick = () => {
  if (!window.jspdf) return alert('Library PDF gagal dimuat. Pastikan terhubung ke internet.');
  const rows = dlFiltered().reverse(); if (!rows.length) return alert('Tidak ada riwayat download pada filter itu.');
  const doc = new jspdf.jsPDF({ orientation: 'landscape' });
  rows.forEach((r, i) => {
    const d = dlData(r), H = dlHead(r, d), fl = dlRows(d, '- ');
    if (i) doc.addPage();
    doc.setFontSize(12); doc.setFont(undefined, 'bold'); doc.text(H[0] + '     ' + H[1], 14, 15);
    doc.setFont(undefined, 'normal'); doc.setFontSize(10); doc.text(H[2], 14, 22); doc.text(H[3], 14, 28);
    doc.autoTable({
      startY: 33, headStyles: { fillColor: [74, 123, 208] },
      head: [d.cols || []], body: fl.map(o => o.v.map(v => v === '\u2610' ? '' : v)),
      didParseCell: c => { // data termerge: warna beda, ukuran 2/3 dari baris induk
        if (c.section === 'body' && fl[c.row.index] && fl[c.row.index].sub) { c.cell.styles.fontSize = 10 * 2 / 3; c.cell.styles.textColor = [58, 102, 180]; c.cell.styles.fillColor = [220, 235, 249]; c.cell.styles.cellPadding = 1.2 }
      },
      didDrawCell: c => {
        if (c.section !== 'body' || ((fl[c.row.index] || { v: [] }).v[c.column.index]) !== '\u2610') return;
        const z = 4.5; doc.setDrawColor(60); doc.setLineWidth(.3);
        doc.rect(c.cell.x + (c.cell.width - z) / 2, c.cell.y + (c.cell.height - z) / 2, z, z);
      }
    });
  });
  doc.save(fileName($('#dlSrc').value, '', 'RIWAYAT DOWNLOAD', 'pdf'));
};

/* ---------- RIWAYAT (edit & hapus, bisa dipulihkan) ---------- */
const EDIT_CODE = '030201';
const codeOk = id => $(id).value.trim() === EDIT_CODE;
const cl = o => o ? JSON.parse(JSON.stringify(o)) : null;
const hKeep = pid => hlog.some(h => (h.pids || []).includes(pid)); // foto yang masih dipakai riwayat jangan dihapus
const FLD = { ts: 'Waktu', prod: 'Produk', vn: 'Varian', min: 'Diminta', ada: 'Ada', src: 'Asal', tahap: 'Tahap', adm: 'Admin', sj: 'No. SJ', pid: 'Foto', hist: 'Rincian input', fname: 'Nama file', resi: 'Resi', oid: 'ID Pesanan', tiket: 'No Tiket', desk: 'Deskripsi', dueT: 'Tipe due', due: 'Due Date', status: 'Status', toko: 'Toko', mp: 'Marketplace', ket: 'Keterangan', komp: 'Kompensasi', name: 'Nama', qty: 'Qty', cond: 'Kondisi', note: 'Catatan' };
const fv = (k, v) => v == null || v === '' ? '-' : k === 'ts' ? tsFmt(v) : k === 'pid' ? 'ada' : typeof v === 'object' ? '' : String(v);
function diffTxt(b, a) { // ringkasan perubahan: "Diminta: 10 → 15; Waktu: ... → ..."
  const out = [];
  Object.keys(FLD).forEach(k => { if (JSON.stringify(b[k]) !== JSON.stringify(a[k])) out.push(k === 'hist' ? 'Rincian input diubah' : FLD[k] + ': ' + fv(k, b[k]) + ' → ' + fv(k, a[k])) });
  return out.join('; ');
}
// docs: [{c: koleksi, b: kondisi sebelum (atau null), a: kondisi sesudah (atau null jika dihapus)}]. Mengembalikan op untuk dimasukkan ke commit().
function logH(menu, act, label, docs) {
  docs = docs.filter(d => d && (d.b || d.a));
  const m = docs[0], e = { id: uid(), ts: Date.now(), menu, act, adm: me ? me.name : '', label, th: String(((m && (m.b || m.a)) || {}).tahap || ''), diff: m && m.b && m.a ? diffTxt(m.b, m.a) : '', docs: JSON.stringify(docs), rest: 0,
    pids: [].concat(...docs.filter(d => d.c === 'records' && d.b).map(d => recPids(d.b))) };
  hlog.unshift(e);
  return ['hlog', 'set', e];
}
const histDocs = (bR, bRec, r) => [{ c: 'requests', b: bR, a: cl(r) }].concat(bRec.map(b => ({ c: 'records', b, a: cl(records.find(x => x.id === b.id)) })));
/* ---------- catatan "terakhir diedit" di popup menu Retur (hanya Owner & Developer) ---------- */
const touch = r => { r.ed = Date.now(); r.edBy = me ? me.name : ''; return r }; // dipanggil hanya saat pengguna benar-benar mengubah data
function lastEdit(c, r) { // dari datanya sendiri; edit lama (sebelum ada catatan ini) dicari di Riwayat
  if (r.ed) return { ts: r.ed, by: r.edBy };
  let out = null;
  hlog.forEach(h => {
    if (h.act !== 'edit' || (out && out.ts >= h.ts) || !String(h.docs).includes(r.id)) return;
    try { if (JSON.parse(h.docs).some(d => d.c === c && d.b && d.a && d.a.id === r.id)) out = { ts: h.ts, by: h.adm } } catch (e) { }
  });
  return out;
}
function editNote(sel, c, list) {
  const el = $(sel); if (!el) return;
  el.hidden = !(me && hasRole('Owner') && list.length); if (el.hidden) return;
  const key = el.dataset.key = c + list.map(r => r.id).join();
  const L = list.map(r => lastEdit(c, r)).filter(Boolean).sort((a, b) => b.ts - a.ts)[0];
  if (!L && c !== 'codfail') { lazyEnsure('hlog'); if (!lazyReady('hlog')) { el.textContent = '✎ Memeriksa riwayat edit…'; setTimeout(() => { if (el.dataset.key === key) editNote(sel, c, list) }, 600); return } }
  el.textContent = L ? '✎ Terakhir diedit: ' + tsFmt(L.ts).replace(' ', ' pukul ') + (L.by ? ' oleh ' + L.by : '') : '✎ Belum ada catatan edit';
}
// popup kecil untuk baris Barang Retur & COD Gagal
let enCur = null;
function openEditInfo(c, r, title, onEdit) {
  if (!me || !hasRole('Owner') || !r) return;
  enCur = onEdit; $('#enTitle').textContent = title; $('#enmdl').hidden = false; editNote('#enNote', c, [r]);
}
const closeEn = () => { $('#enmdl').hidden = true; enCur = null };
$('#enClose').onclick = closeEn; $('#enmdl').addEventListener('mousedown', e => { if (e.target === $('#enmdl')) closeEn() });
$('#enEdit').onclick = () => { const f = enCur; closeEn(); f && f() };
// popup Yakin / Batal
let yCb = null;
function askYN(text, cb) { $('#yText').textContent = text; yCb = cb; $('#ymdl').hidden = false }
$('#yYes').onclick = () => { $('#ymdl').hidden = true; const f = yCb; yCb = null; f && f() };
$('#yNo').onclick = () => { $('#ymdl').hidden = true; yCb = null };
$('#ymdl').addEventListener('mousedown', e => { if (e.target === $('#ymdl')) { $('#ymdl').hidden = true; yCb = null } });
// popup kode 6 digit
let kCb = null;
function askCode(title, info, cb) { $('#kTitle').textContent = title; $('#kInfo').textContent = info; $('#kCode').value = ''; msg('#kMsg', ''); kCb = cb; $('#kmdl').hidden = false; $('#kCode').focus() }
function kGo() { if (!codeOk('#kCode')) return msg('#kMsg', 'Kode salah.'); $('#kmdl').hidden = true; const f = kCb; kCb = null; f && f() }
$('#kOk').onclick = kGo; $('#kCancel').onclick = () => { $('#kmdl').hidden = true; kCb = null };
$('#kCode').addEventListener('keydown', e => { if (e.key === 'Enter') kGo() });
// edit waktu download
let lEd = null;
function openLEdit(id) {
  const r = downloads.find(x => x.id === id); if (!r) return;
  lEd = id; $('#lInfo').textContent = r.fname; $('#lD').value = ymd(r.ts); $('#lT').value = hm(r.ts); $('#lCode').value = ''; msg('#lMsg', ''); $('#lmdl').hidden = false;
}
const closeL = () => { $('#lmdl').hidden = true; lEd = null };
$('#lCancel').onclick = closeL; $('#lmdl').addEventListener('mousedown', e => { if (e.target === $('#lmdl')) closeL() });
$('#lSave').onclick = () => {
  const r = downloads.find(x => x.id === lEd); if (!r) return closeL();
  const d = $('#lD').value, t = $('#lT').value.trim();
  if (!d || !T24.test(t)) return msg('#lMsg', 'Isi tanggal dan jam (format 24 jam, mis. 14:30).');
  if (d === ymd(r.ts) && t === hm(r.ts)) return closeL();
  if (!codeOk('#lCode')) return msg('#lMsg', 'Mengubah tanggal / jam wajib memakai kode 6 digit yang benar.');
  const b = cl(r); r.ts = new Date(d + 'T' + t).getTime();
  commit([['downloads', 'set', r], logH('DOWNLOAD', 'edit', r.fname, [{ c: 'downloads', b, a: cl(r) }])]); closeL(); renderDl();
};
// halaman Riwayat
const RWF = ['#rwFromD', '#rwFromT', '#rwToD', '#rwToT', '#rwMenu', '#rwAct', '#rwTh', '#rwSt', '#rwQ'];
function rwFiltered() {
  const f = dtv(dtVal('#rwFrom')), t = dtv(dtVal('#rwTo', true), true), m = $('#rwMenu').value, a = $('#rwAct').value, th = $('#rwTh').value, st = $('#rwSt').value, q = $('#rwQ').value.trim().toLowerCase();
  return hlog.filter(h => mine(h) && (f === null || h.ts >= f) && (t === null || h.ts <= t) && (!m || h.menu === m) && (!a || h.act === a) && (!th || h.th === th)
    && (!st || (st === 'pulih' ? !!h.rest : !h.rest)) && (!q || (h.label + ' ' + (h.diff || '')).toLowerCase().includes(q))).sort((x, y) => y.ts - x.ts);
}
const rwTbl = list => `<div class="tw"><table><thead><tr><th>No</th><th>Waktu</th><th>Menu</th><th>Aksi</th><th>Admin</th><th>Rincian</th><th>Status</th><th></th></tr></thead><tbody>${list.map((h, i) => `<tr>
  <td>${i + 1}</td><td>${fmt(h.ts)}${tm(h.ts)}</td><td><span class="tag">${esc(h.menu)}</span></td><td><span class="tag ${h.act === 'hapus' ? 'del' : 'ed'}">${h.act === 'hapus' ? 'Dihapus' : 'Diedit'}</span></td><td>${esc(h.adm || '-')}</td>
  <td><b>${esc(h.label)}</b>${h.diff ? '<div class="tm">' + esc(h.diff) + '</div>' : ''}</td><td>${h.rest ? '<span class="tag">Dipulihkan ' + fmt(h.rest) + '</span>' : '-'}</td>
  <td class="nw">${h.rest ? '' : `<button class="btn ghost sm" data-rwrest="${h.id}">Pulihkan</button> `}<button class="btn ghost sm" data-rwdel="${h.id}">Hapus</button></td></tr>`).join('')}</tbody></table></div>`;
function renderRw() {
  const all = rwFiltered(), today = dayWIB(Date.now()), filt = RWF.some(x => $(x).value);
  const tr = all.filter(r => dayWIB(r.ts) === today), hr = all.filter(r => dayWIB(r.ts) !== today), g = {};
  hr.forEach(r => { const d = dayWIB(r.ts), y = d.slice(0, 4), m = d.slice(5, 7); ((g[y] = g[y] || {})[m] = g[y][m] || []).push(r) });
  const isOpen = (k, dflt) => k in openState ? openState[k] : (filt || dflt);
  let html = sumRw(all) + '<div class="dayh">Hari ini <span class="tag">' + tr.length + ' data</span></div>' + (tr.length ? rwTbl(tr) : '<div class="empty">Belum ada perubahan / penghapusan hari ini.</div>');
  if (hr.length) {
    html += '<div class="dayh" style="margin-top:24px">Riwayat <span class="tag">' + hr.length + ' data</span></div>' + Object.keys(g).sort().reverse().map(y => {
      const ms = Object.keys(g[y]).sort().reverse(), cnt = ms.reduce((s, m) => s + g[y][m].length, 0), ky = 'wy' + y;
      return `<details class="yr" data-k="${ky}" ${isOpen(ky, y === today.slice(0, 4)) ? 'open' : ''}><summary>${y} <span class="tag">${cnt} data</span></summary>` +
        ms.map(m => { const km = 'wm' + y + m; return `<details class="mo" data-k="${km}" ${isOpen(km, false) ? 'open' : ''}><summary>${BLN[+m - 1]} ${y} <span class="tag">${g[y][m].length} data</span></summary>${dayBlocks(g[y][m], dayWIB, 'wd', isOpen, d => false, rwTbl)}</details>` }).join('') + '</details>';
    }).join('');
  }
  $('#rwGrp').innerHTML = html;
}
function applyDocs(docs) { // kembalikan tiap dokumen ke kondisi "sebelum"
  const ops = [];
  docs.forEach(d => {
    if (d.c === 'sjs') { if (!d.b && d.a) return; if (d.b && window.sjRestore) window.sjRestore(d.b.id, d.b.u, d.b.ids); return } // surat jalan (Gudang Sukses / Picker): dipulihkan lewat gudangsukses.js
    const arr = d.c === 'requests' ? reqs : d.c === 'records' ? records : d.c === 'downloads' ? downloads : d.c === 'returns' ? returns : d.c === 'pstock' ? pstock : d.c === 'rgoods' ? rgoods : d.c === 'seclog' ? secLog : null; if (!arr) return;
    if (!d.b) { if (d.a) { const j = arr.findIndex(x => x.id === d.a.id); if (j >= 0) arr.splice(j, 1); ops.push([d.c, 'del', d.a.id]) } return } // data yang dibuat oleh perubahan itu dibatalkan
    const i = arr.findIndex(x => x.id === d.b.id), o = cl(d.b);
    if (d.a && (d.c === 'returns' || d.c === 'rgoods')) touch(o);
    i >= 0 ? arr[i] = o : arr.push(o); ops.push([d.c, 'set', o]);
  });
  if (!db && docs.some(d => d.c === 'seclog')) store.set('pp_seclog', secLog); // mode lokal
  return ops;
}
function restoreH(id) {
  const h = hlog.find(x => x.id === id); if (!h || h.rest) return;
  let docs; try { docs = JSON.parse(h.docs) } catch (e) { return alert('Data riwayat rusak, tidak bisa dipulihkan.') }
  const ops = applyDocs(docs); h.rest = Date.now(); ops.push(['hlog', 'set', h]);
  commit(ops); renderRw(); renderReqs(); renderTable(); renderDl(); renderBd(); refresh();
}
function purgeH(id) {
  const h = hlog.find(x => x.id === id); if (!h) return;
  hlog = hlog.filter(x => x.id !== id);
  const ops = [['hlog', 'del', id]];
  (h.pids || []).forEach(p => { if (p && !records.some(x => recPids(x).includes(p)) && !hKeep(p)) { ops.push(['photos', 'del', p]); delete photos[p] } });
  commit(ops); renderRw();
}
$('#rwGrp').addEventListener('click', e => {
  const s = e.target.closest('summary'); if (s) { const d = s.parentElement; openState[d.dataset.k] = !d.open; return }
  const r = e.target.closest('[data-rwrest]'), d = e.target.closest('[data-rwdel]');
  const h = hlog.find(x => x.id === (r ? r.dataset.rwrest : d && d.dataset.rwdel)); if (!h) return;
  if (r) askCode('Pulihkan data', (h.act === 'hapus' ? 'Data yang dihapus akan dikembalikan: ' : 'Data dikembalikan ke kondisi sebelum diedit (perubahan setelahnya tertimpa): ') + h.label, () => restoreH(h.id));
  if (d) askCode('Hapus riwayat', 'Riwayat ini dihapus permanen dan tidak bisa dipulihkan lagi: ' + h.label, () => purgeH(h.id));
});
RWF.forEach(x => { $(x).addEventListener('input', renderRw); $(x).addEventListener('change', renderRw) });
$('#rwReset').onclick = () => { RWF.forEach(x => $(x).value = ''); $('#rwQ')._upd && $('#rwQ')._upd(); renderRw() };
$$('[data-rwgo]').forEach(b => b.onclick = () => { RWF.forEach(x => $(x).value = ''); $('#rwMenu').value = b.dataset.rwgo; go('rw') });

/* ---------- RETUR (form) & LAPORAN RETUR ---------- */
const stCls = t => ({ 'On Progress': 'prog', Failed: 'fail', Done: 'done', Review: 'rev' }[t] || 'prog');
const dueTxt = r => r.dueT === 'Tanggal' && r.due ? r.due.split('-').reverse().join('-') : 'Cek Berkala';
const dueLate = r => r.dueT === 'Tanggal' && r.due && r.due < dayWIB(Date.now()) && r.status !== 'Done' && r.status !== 'Failed';
const showDue = (sel, wrap, inp, focus) => { const on = $(sel).value === 'Tanggal'; $(wrap).hidden = !on; if (!on) $(inp).value = ''; else if (focus) { $(inp).focus(); try { $(inp).showPicker() } catch (e) { } } };
$('#tDueT').onchange = () => showDue('#tDueT', '#tDueW', '#tDue', true);
$('#tmDueT').onchange = () => showDue('#tmDueT', '#tmDueW', '#tmDue', true);
$('#tSubmit').onclick = () => {
  const resi = UC($('#tResi').value), oid = UC($('#tOid').value), dueT = $('#tDueT').value, due = $('#tDue').value;
  if (!resi) return msg('#tMsg', 'RESI PENGEMBALIAN wajib diisi.');
  if (!oid) return msg('#tMsg', 'ID PESANAN wajib diisi.');
  if (dueT === 'Tanggal' && !due) return msg('#tMsg', 'Pilih tanggal due date.');
  if (returns.some(x => x.resi === resi && x.oid === oid)) return msg('#tMsg', 'Resi dan ID pesanan ini sudah pernah diinput (lihat Laporan Retur).');
  const rec = { id: uid(), ts: Date.now(), resi, oid, tiket: UC($('#tTiket').value), desk: $('#tDesk').value.trim(), dueT, due: dueT === 'Tanggal' ? due : '',
    status: $('#tStatus').value, toko: $('#tToko').value.trim(), mp: $('#tMp').value, ket: $('#tKet').value.trim(), komp: 0, adm: me ? me.name : '' };
  returns.unshift(rec);
  if (!commit([['returns', 'set', rec]])) return msg('#tMsg', 'Penyimpanan penuh.');
  ['#tResi', '#tOid', '#tTiket', '#tDesk', '#tToko', '#tKet', '#tDue'].forEach(x => $(x).value = '');
  $('#tDueT').value = 'Cek Berkala'; $('#tStatus').value = 'On Progress'; $('#tMp').value = ''; showDue('#tDueT', '#tDueW', '#tDue');
  msg('#tMsg', 'Tersimpan: ' + resi + ' sudah masuk ke menu Laporan Retur.', true); renderBd();
};
/* ---------- input massal retur (Excel / CSV) ---------- */
$('#tTpl').onclick = () => {
  const csv = 'Resi,ID Pesanan,No Tiket,Marketplace,Due Date,Status,Nama Toko,Deskripsi,Keterangan\n'
    + 'SPXID0001,2611ABCDE1,,Shopee,2026-11-20,On Progress,Toko Contoh,Barang rusak,Menunggu konfirmasi seller\n'
    + 'JNT0002,2611ABCDE2,TKT-123,Tiktokshop,Cek Berkala,Review,Toko Contoh,,\n';
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv' })); a.download = 'template-retur.csv'; a.click();
};
const MPS = ['Shopee', 'Tiktokshop', 'Lazada'], STS = ['On Progress', 'Failed', 'Done', 'Review'];
const MON = { jan: 1, januari: 1, january: 1, feb: 2, februari: 2, february: 2, mar: 3, maret: 3, march: 3, apr: 4, april: 4, mei: 5, may: 5, jun: 6, juni: 6, june: 6, jul: 7, juli: 7, july: 7, agu: 8, agt: 8, agustus: 8, aug: 8, august: 8, sep: 9, sept: 9, september: 9, okt: 10, oktober: 10, oct: 10, october: 10, nov: 11, november: 11, des: 12, desember: 12, dec: 12, december: 12 };
const impStr = v => v instanceof Date ? ymd(v.getTime() + 12 * 36e5) : String(v == null ? '' : v).trim();
const impClean = v => { const s = impStr(v); return /^[-–—]+$/.test(s) ? '' : s }; // "-" dianggap kosong
function impDue(v) { // -> {dueT, due} atau null bila format tidak dikenali
  const mk = (y, mo, d) => { const t = new Date(Date.UTC(y, mo - 1, d)); return t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d ? { dueT: 'Tanggal', due: y + '-' + p2(mo) + '-' + p2(d) } : null };
  if (v instanceof Date) return { dueT: 'Tanggal', due: ymd(v.getTime() + 12 * 36e5) };
  if (typeof v === 'number') return { dueT: 'Tanggal', due: new Date(Math.round((v - 25569) * 864e5)).toISOString().slice(0, 10) }; // nomor seri Excel
  const s = String(v == null ? '' : v).trim();
  if (!s || /^[-–—]+$/.test(s) || /cek\s*berkala/i.test(s)) return { dueT: 'Cek Berkala', due: '' };
  let m = s.match(/(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/); if (m) return mk(+m[1], +m[2], +m[3]);
  m = s.match(/(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})/); if (m) return mk(+m[3], +m[2], +m[1]);
  m = s.match(/(\d{1,2})\s+([A-Za-z]+)\.?,?\s+(\d{4})/); // mis. "Monday, 09 November 2026" / "9 Nov 2026"
  if (m && MON[m[2].toLowerCase()]) return mk(+m[3], MON[m[2].toLowerCase()], +m[1]);
  return null;
}
function impStatus(v) { // kotak centang Excel: dicentang (TRUE) = Done, kosong (FALSE) = On Progress
  if (v === true) return 'Done'; if (v === false) return 'On Progress';
  const s = impStr(v).toLowerCase().replace(/\s+/g, ' ');
  if (!s || s === 'false') return 'On Progress';
  if (s === 'true' || s === 'v' || s === '✓' || s === 'selesai') return 'Done';
  return STS.find(x => x.toLowerCase() === s) || null;
}
function impCols(hdr) { // judul kolom dicocokkan longgar (huruf besar/kecil & variasi nama tidak masalah)
  const idx = {};
  hdr.forEach((h, i) => {
    const n = String(h == null ? '' : h).trim().toLowerCase().replace(/\s+/g, ' '); if (!n) return;
    const set = k => { if (idx[k] === undefined) idx[k] = i };
    if (/resi/.test(n)) set('resi');
    else if (/id\s*pesanan|order\s*id|id\s*order|^oid$/.test(n)) set('oid');
    else if (/tiket/.test(n)) set('tiket');
    else if (/marketplace/.test(n)) set('mp');
    else if (/due/.test(n)) set('due');
    else if (/status/.test(n)) set('st');
    else if (/toko/.test(n)) set('toko');
    else if (/deskripsi/.test(n)) set('desk');
    else if (/keterangan/.test(n)) set('ket');
  });
  return idx;
}
$('#tImpFile').onchange = e => {
  const inp = e.target, f = inp.files[0]; if (!f) return;
  if (!window.XLSX) { inp.value = ''; return msg('#tImpMsg', 'Library Excel gagal dimuat. Pastikan terhubung ke internet.') }
  msg('#tImpMsg', 'Membaca file...', true);
  const rd = new FileReader();
  rd.onerror = () => { inp.value = ''; msg('#tImpMsg', 'File tidak bisa dibuka oleh browser.') };
  rd.onload = () => {
    try {
      const wb = XLSX.read(rd.result, { type: 'array', cellDates: true });
      const all = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '', blankrows: false });
      let hi = -1, idx = {};
      for (let i = 0; i < Math.min(all.length, 15); i++) { const c = impCols(all[i]); if (c.resi !== undefined && c.oid !== undefined) { hi = i; idx = c; break } }
      if (hi < 0) throw new Error('Judul kolom "Resi" dan "ID Pesanan" tidak ditemukan di 15 baris pertama sheet pertama');
      const body = all.slice(hi + 1);
      let tokoNote = '';
      if (idx.toko === undefined) { // kolom tanpa judul yang berisi nama toko (kolom "SEND" diabaikan)
        const used = new Set(Object.values(idx)), cand = [];
        for (let c = 0; c < all[hi].length; c++) {
          if (used.has(c)) continue;
          const vals = body.map(r => impStr(r[c])).filter(Boolean); if (!vals.length) continue;
          if (vals.filter(v => /^send$/i.test(v)).length >= vals.length * .8) continue;
          cand.push([c, vals.length]);
        }
        if (cand.length) { cand.sort((a, b) => b[1] - a[1]); idx.toko = cand[0][0]; tokoNote = ' Kolom tanpa judul dipakai sebagai Nama Toko.' }
      }
      const defMp = $('#tImpMp').value, g = (r, k) => idx[k] === undefined ? '' : r[idx[k]];
      const have = new Set(returns.map(x => x.resi + '|' + x.oid)), now = Date.now(), recs = [], bad = [];
      let dup = 0;
      body.forEach((r, i) => {
        const resi = UC(impClean(g(r, 'resi'))), oid = UC(impClean(g(r, 'oid'))), tiket = UC(impClean(g(r, 'tiket')));
        const toko = impClean(g(r, 'toko')).slice(0, 60), desk = impClean(g(r, 'desk')), ket = impClean(g(r, 'ket'));
        if (!resi && !oid && !tiket && !desk && !ket && !toko) return; // baris kosong
        const ln = 'baris ' + (hi + i + 2);
        if (!resi || !oid) return bad.push(ln + ': Resi / ID Pesanan kosong');
        const mpRaw = impClean(g(r, 'mp')), mp = mpRaw ? MPS.find(x => x.toLowerCase() === mpRaw.toLowerCase().replace(/\s+/g, '')) : defMp;
        if (mpRaw && !mp) return bad.push(ln + ': marketplace "' + mpRaw + '" tidak dikenal');
        const st = impStatus(g(r, 'st')); if (!st) return bad.push(ln + ': status "' + impStr(g(r, 'st')) + '" tidak dikenal');
        const dd = impDue(g(r, 'due')); if (!dd) return bad.push(ln + ': due date "' + impStr(g(r, 'due')) + '" tidak terbaca');
        const key = resi + '|' + oid; if (have.has(key)) { dup++; return } have.add(key);
        recs.push({ id: uid(), ts: now + recs.length, resi, oid, tiket, desk, dueT: dd.dueT, due: dd.due, status: st, toko, mp: mp || '', ket, komp: 0, adm: me ? me.name : '' });
      });
      const extra = (dup ? ', ' + dup + ' dilewati (resi + ID pesanan sudah ada)' : '') + (bad.length ? ', ' + bad.length + ' baris ditolak' : '');
      const badTxt = bad.length ? ' ' + bad.slice(0, 4).join('; ') + (bad.length > 4 ? '; dst.' : '') : '';
      if (!recs.length) { inp.value = ''; return msg('#tImpMsg', 'Tidak ada data baru yang bisa diimpor' + extra + '.' + badTxt + tokoNote) }
      const nDone = recs.filter(x => x.status === 'Done').length;
      if (!confirm('Impor ' + recs.length + ' retur ke Laporan Retur?\n\n' + nDone + ' berstatus Done, ' + (recs.length - nDone) + ' On Progress' + (defMp ? '\nMarketplace diisi: ' + defMp : '') + (dup ? '\n' + dup + ' dilewati (sudah ada)' : '') + (bad.length ? '\n' + bad.length + ' baris ditolak' : ''))) { inp.value = ''; return msg('#tImpMsg', 'Impor dibatalkan.') }
      returns = recs.slice().reverse().concat(returns); // mode lokal menyimpan array `returns`, jadi perbarui dulu baru commit
      if (!commit(recs.map(x => ['returns', 'set', x]))) { inp.value = ''; return msg('#tImpMsg', 'Penyimpanan penuh.') }
      renderBd();
      msg('#tImpMsg', recs.length + ' retur berhasil diimpor ke Laporan Retur' + extra + '.' + badTxt + tokoNote, !bad.length);
    } catch (err) { console.error(err); msg('#tImpMsg', 'Gagal memproses file: ' + (err && err.message || err)) }
    inp.value = '';
  };
  rd.readAsArrayBuffer(f);
};
// Laporan Retur
const BDF = ['#bdFromD', '#bdFromT', '#bdToD', '#bdToT', '#bdSt', '#bdMp', '#bdAdm', '#bdDue', '#bdDueFrom', '#bdDueTo', '#bdToko', '#bdQ'];
function bdFiltered() {
  const f = dtv(dtVal('#bdFrom')), t = dtv(dtVal('#bdTo', true), true), st = $('#bdSt').value, mp = $('#bdMp').value, am = retAdmF('#bdAdm'), du = $('#bdDue').value, df = $('#bdDueFrom').value, dto = $('#bdDueTo').value,
    tk = $('#bdToko').value.trim().toLowerCase(), q = $('#bdQ').value.trim().toLowerCase();
  return returns.filter(r => mine(r) && (f === null || r.ts >= f) && (t === null || r.ts <= t) && (!st || r.status === st) && (!mp || r.mp === mp) && (!am || (r.adm || '') === am) && (!du || r.dueT === du) && ((!df && !dto) || (r.dueT === 'Tanggal' && r.due && (!df || r.due >= df) && (!dto || r.due <= dto)))
    && (!tk || (r.toko || '').toLowerCase().includes(tk)) && (!q || [r.resi, r.oid, r.tiket, r.desk, r.ket].join(' ').toLowerCase().includes(q))).sort((x, y) => y.ts - x.ts);
}
const bdTbl = list => `<div class="tw"><table style="min-width:1400px"><thead><tr><th>No</th><th>Tanggal Input</th><th>Resi Pengembalian</th><th>ID Pesanan</th><th>No Tiket</th><th>Deskripsi</th><th>Due Date</th><th>Status</th><th>Nama Toko</th><th>Marketplace</th><th>Keterangan</th><th>Kompensasi</th><th>Admin</th><th></th></tr></thead><tbody>${list.map((r, i) => `<tr data-bdrow="${r.id}" title="Klik untuk melihat detail">
  <td>${i + 1}</td><td class="nw">${fmt(r.ts)}${tm(r.ts)}</td><td><b>${esc(r.resi)}</b></td><td>${esc(r.oid)}</td><td>${esc(r.tiket || '-')}</td><td><div class="wrapc">${esc(r.desk || '-')}</div></td>
  <td class="nw${dueLate(r) ? ' late' : ''}">${esc(dueTxt(r))}${dueLate(r) ? '<div class="tm late">lewat jatuh tempo</div>' : ''}</td><td><span class="sb ${stCls(r.status)}">${esc(r.status)}</span></td><td>${esc(r.toko || '-')}</td>
  <td>${r.mp ? '<span class="tag">' + esc(r.mp) + '</span>' : '-'}</td><td><div class="wrapc">${esc(r.ket || '-')}</div></td><td class="nw"><span class="${(r.komp || 0) < 0 ? 'late' : ''}">${rp(r.komp)}</span></td><td>${esc(r.adm || '-')}</td>
  <td class="nw"><button class="btn ghost sm" data-bdedit="${r.id}">Edit</button> <button class="btn ghost sm" data-bddel="${r.id}">Hapus</button></td></tr>`).join('')}</tbody></table></div>`;
function renderBd() {
  const all = bdFiltered(), today = dayWIB(Date.now()), filt = BDF.some(x => $(x).value);
  const tr = all.filter(r => dayWIB(r.ts) === today), hr = all.filter(r => dayWIB(r.ts) !== today), g = {};
  hr.forEach(r => { const d = dayWIB(r.ts), y = d.slice(0, 4), m = d.slice(5, 7); ((g[y] = g[y] || {})[m] = g[y][m] || []).push(r) });
  const isOpen = (k, dflt) => k in openState ? openState[k] : (filt || dflt);
  let html = sumBd(all) + '<div class="dayh">Hari ini <span class="tag">' + tr.length + ' data</span></div>' + (tr.length ? bdTbl(tr) : '<div class="empty">Belum ada retur yang diinput hari ini.</div>');
  if (hr.length) {
    html += '<div class="dayh" style="margin-top:24px">Riwayat <span class="tag">' + hr.length + ' data</span></div>' + Object.keys(g).sort().reverse().map(y => {
      const ms = Object.keys(g[y]).sort().reverse(), cnt = ms.reduce((s, m) => s + g[y][m].length, 0), ky = 'by' + y;
      return `<details class="yr" data-k="${ky}" ${isOpen(ky, y === today.slice(0, 4)) ? 'open' : ''}><summary>${y} <span class="tag">${cnt} data</span></summary>` +
        ms.map(m => { const km = 'bm' + y + m; return `<details class="mo" data-k="${km}" ${isOpen(km, false) ? 'open' : ''}><summary>${BLN[+m - 1]} ${y} <span class="tag">${g[y][m].length} data</span></summary>${dayBlocks(g[y][m], dayWIB, 'bk', isOpen, d => false, bdTbl)}</details>` }).join('') + '</details>';
    }).join('');
  }
  $('#bdGrp').innerHTML = html;
  renderNotif();
}
BDF.forEach(x => { $(x).addEventListener('input', renderBd); $(x).addEventListener('change', renderBd) });
$('#bdReset').onclick = () => { BDF.forEach(x => $(x).value = ''); [$('#bdQ'), $('#bdToko')].forEach(i => i._upd && i._upd()); renderBd() };
/* saran ketikan: pencarian (resi / ID pesanan / tiket / deskripsi / keterangan) dan nama toko */
function bdSuggest(inp, items) { // items(q) -> [{l: label, t: teks}]
  const l = document.createElement('div'); l.className = 'list sug'; inp.parentNode.appendChild(l);
  let cur = [];
  const show = () => {
    cur = items(inp.value.trim().toLowerCase());
    l.innerHTML = cur.map((x, i) => `<div data-i="${i}">${x.l ? '<span class="tag sl">' + esc(x.l) + '</span>' : ''}${esc(x.t.length > 70 ? x.t.slice(0, 70) + '…' : x.t)}</div>`).join('');
    l.classList.toggle('open', cur.length > 0);
  };
  inp.addEventListener('input', show); inp.addEventListener('focus', show);
  inp.addEventListener('blur', () => setTimeout(() => l.classList.remove('open'), 150));
  inp.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === 'Escape') l.classList.remove('open') });
  l.addEventListener('mousedown', e => e.preventDefault()); // memilih saran tidak menghilangkan fokus
  l.addEventListener('click', e => {
    const d = e.target.closest('[data-i]'); if (!d) return;
    inp.value = cur[+d.dataset.i].t; inp.dispatchEvent(new Event('input', { bubbles: true })); l.classList.remove('open');
  });
}
function bdQItems(q) {
  if (!q) return [];
  const F = [['resi', 'Resi'], ['oid', 'ID Pesanan'], ['tiket', 'Tiket'], ['desk', 'Deskripsi'], ['ket', 'Keterangan']], out = [], seen = new Set();
  for (const r of returns.slice().sort((a, b) => b.ts - a.ts)) {
    for (const [k, lb] of F) { const v = String(r[k] || ''); if (v && v.toLowerCase().includes(q) && !seen.has(lb + v)) { seen.add(lb + v); out.push({ l: lb, t: v }) } }
    if (out.length >= 10) break;
  }
  return out.slice(0, 10);
}
function bdTokoItems(q) {
  const m = new Map(); returns.forEach(r => { const t = (r.toko || '').trim(); if (t && !m.has(t.toLowerCase())) m.set(t.toLowerCase(), t) });
  return [...m.values()].filter(t => t.toLowerCase().includes(q)).sort((a, b) => a.localeCompare(b)).slice(0, 30).map(t => ({ l: '', t }));
}
// input Kompensasi: titik ribuan otomatis (format Indonesia), koma hanya untuk desimal, boleh minus di depan
function kompFmt(v) {
  v = String(v == null ? '' : v).replace(/[^\d,\-]/g, '');
  const neg = v.charAt(0) === '-', c = v.replace(/-/g, '').indexOf(','), t = v.replace(/-/g, '');
  let ip = c < 0 ? t : t.slice(0, c), dp = c < 0 ? null : t.slice(c + 1).replace(/,/g, '');
  ip = ip.replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (neg ? '-' : '') + ip + (dp === null ? '' : ',' + dp);
}
$('#tmKomp').addEventListener('input', e => {
  const el = e.target, pos = el.selectionStart, keep = el.value.slice(0, pos).replace(/[^\d,\-]/g, '').length;
  el.value = kompFmt(el.value);
  let n = 0, i = 0; while (i < el.value.length && n < keep) { if (/[\d,\-]/.test(el.value[i])) n++; i++ }
  try { el.setSelectionRange(i, i) } catch (x) { }
});
// edit & hapus
let tEd = null;
function openTEdit(id) {
  const r = returns.find(x => x.id === id); if (!r) return; tEd = id;
  $('#tmD').value = ymd(r.ts); $('#tmT').value = hm(r.ts); $('#tmCode').value = ''; $('#tmResi').value = r.resi; $('#tmOid').value = r.oid; $('#tmTiket').value = r.tiket || '';
  $('#tmDesk').value = r.desk || ''; $('#tmDueT').value = r.dueT || 'Cek Berkala'; $('#tmDue').value = r.due || ''; showDue('#tmDueT', '#tmDueW', '#tmDue');
  $('#tmSt').value = r.status; $('#tmToko').value = r.toko || ''; $('#tmMp').value = r.mp || ''; $('#tmKet').value = r.ket || ''; $('#tmKomp').value = kompFmt(r.komp == null ? '' : String(r.komp).replace('.', ',')); msg('#tmMsg', ''); editNote('#tmEd', 'returns', [r]); $('#tmdl').hidden = false;
}
const closeT = () => { $('#tmdl').hidden = true; tEd = null };
$('#tmCancel').onclick = closeT; $('#tmdl').addEventListener('mousedown', e => { if (e.target === $('#tmdl')) closeT() });
$('#tmSave').onclick = () => {
  const r = returns.find(x => x.id === tEd); if (!r) return closeT();
  const resi = UC($('#tmResi').value), oid = UC($('#tmOid').value), dueT = $('#tmDueT').value, due = $('#tmDue').value, d = $('#tmD').value, t = $('#tmT').value.trim();
  if (!resi) return msg('#tmMsg', 'RESI PENGEMBALIAN wajib diisi.');
  if (!oid) return msg('#tmMsg', 'ID PESANAN wajib diisi.');
  if (dueT === 'Tanggal' && !due) return msg('#tmMsg', 'Pilih tanggal due date.');
  if (!d || !T24.test(t)) return msg('#tmMsg', 'Isi tanggal dan jam (format 24 jam, mis. 14:30).');
  if (returns.some(x => x.id !== r.id && x.resi === resi && x.oid === oid)) return msg('#tmMsg', 'Resi dan ID pesanan yang sama sudah ada.');
  const kRaw = $('#tmKomp').value.trim().replace(/\./g, '').replace(',', '.'), komp = kRaw === '' ? 0 : Number(kRaw);
  if (!isFinite(komp)) return msg('#tmMsg', 'Kompensasi harus berupa angka (boleh minus atau 0).');
  const dtCh = d !== ymd(r.ts) || t !== hm(r.ts);
  if (dtCh && !codeOk('#tmCode')) return msg('#tmMsg', 'Mengubah tanggal / jam wajib memakai kode 6 digit yang benar.');
  const b = cl(r);
  Object.assign(r, { resi, oid, tiket: UC($('#tmTiket').value), desk: $('#tmDesk').value.trim(), dueT, due: dueT === 'Tanggal' ? due : '', status: $('#tmSt').value, toko: $('#tmToko').value.trim(), mp: $('#tmMp').value, ket: $('#tmKet').value.trim(), komp });
  if (dtCh) r.ts = new Date(d + 'T' + t).getTime();
  if (JSON.stringify(b) !== JSON.stringify(r)) touch(r);
  if (!commit([['returns', 'set', r], logH('RETUR', 'edit', b.resi + ' · ' + b.oid, [{ c: 'returns', b, a: cl(r) }])])) return msg('#tmMsg', 'Penyimpanan penuh.');
  closeT(); renderBd();
};
$('#bdGrp').addEventListener('click', e => {
  const s = e.target.closest('summary'); if (s) { const d = s.parentElement; openState[d.dataset.k] = !d.open; return }
  const ed = e.target.closest('[data-bdedit]'), dl = e.target.closest('[data-bddel]');
  if (ed) return openTEdit(ed.dataset.bdedit);
  if (dl) {
    const id = dl.dataset.bddel, r0 = returns.find(x => x.id === id); if (!r0) return;
    askYN('Yakin menghapus retur ' + r0.resi + ' (ID pesanan ' + r0.oid + ')?', () => {
      const r = returns.find(x => x.id === id); if (!r) return;
      const lop = logH('RETUR', 'hapus', r.resi + ' · ' + r.oid + (r.toko ? ' · ' + r.toko : ''), [{ c: 'returns', b: cl(r), a: null }]);
      returns = returns.filter(x => x.id !== id); commit([['returns', 'del', id], lop]); renderBd();
    });
  }
  const row = e.target.closest('tr[data-bdrow]'); // klik baris (di luar tombol) -> popup detail
  if (row && !e.target.closest('button')) openTDetail(row.dataset.bdrow);
});
// popup detail retur: tampilan detail semua kolom, pilihan Edit atau Keluar
let tdId = null;
function openTDetail(id) {
  const r = returns.find(x => x.id === id); if (!r) return; tdId = id;
  const late = dueLate(r);
  const rows = [
    ['Tanggal Input', esc(tsFmt(r.ts))], ['Resi Pengembalian', '<b>' + esc(r.resi) + '</b>'], ['ID Pesanan', esc(r.oid)], ['No Tiket', esc(r.tiket || '-')],
    ['Marketplace', r.mp ? '<span class="tag">' + esc(r.mp) + '</span>' : '-'], ['Nama Toko', esc(r.toko || '-')],
    ['Due Date', '<span class="' + (late ? 'late' : '') + '">' + esc(dueTxt(r)) + (late ? ' (lewat jatuh tempo)' : '') + '</span>'],
    ['Status', '<span class="sb ' + stCls(r.status) + '">' + esc(r.status) + '</span>'],
    ['Deskripsi', esc(r.desk || '-')], ['Keterangan', esc(r.ket || '-')], ['Kompensasi', '<span class="' + ((r.komp || 0) < 0 ? 'late' : '') + '">' + rp(r.komp) + '</span>'], ['Admin', esc(r.adm || '-')]
  ];
  $('#tdBody').innerHTML = '<div class="dl2">' + rows.map(([k, v]) => '<div class="k">' + k + '</div><div class="v">' + v + '</div>').join('') + '</div><div class="edn" id="tdEd" hidden></div>';
  editNote('#tdEd', 'returns', [r]);
  $('#tdWa').hidden = !hasRole('Owner'); // tombol reminder WhatsApp hanya untuk Owner
  $('#tdmdl').hidden = false;
}
const closeTD = () => { $('#tdmdl').hidden = true; tdId = null };
$('#tdClose').onclick = closeTD;
$('#tdmdl').addEventListener('mousedown', e => { if (e.target === $('#tdmdl')) closeTD() });
$('#tdEdit').onclick = () => { const id = tdId; closeTD(); if (id) openTEdit(id) };

/* ---------- notifikasi due date (khusus role Retur & Owner) ---------- */
// H-2 kuning, H-1 merah, hari H merah pekat. Retur yang sudah Done / Failed tidak diingatkan. Klik notifikasi -> popup detail retur tersebut.
const ntHide = new Set(); // notifikasi yang ditutup (silang) sampai halaman dimuat ulang
const dueDiff = r => { // selisih hari (WIB) antara due date dan hari ini; null bila bukan due date bertanggal
  if (r.dueT !== 'Tanggal' || !r.due) return null;
  const t = dayWIB(Date.now());
  return Math.round((Date.UTC(+r.due.slice(0, 4), +r.due.slice(5, 7) - 1, +r.due.slice(8, 10)) - Date.UTC(+t.slice(0, 4), +t.slice(5, 7) - 1, +t.slice(8, 10))) / 864e5);
};
function renderNotif() {
  const box = $('#notif'); if (!box) return;
  if (!hasRole('Retur') && !hasRole('Owner')) { box.innerHTML = ''; return }
  const L = returns.filter(r => r.status !== 'Done' && r.status !== 'Failed').map(r => ({ r, d: dueDiff(r) }))
    .filter(x => x.d !== null && x.d >= 0 && x.d <= 2 && !ntHide.has(x.r.id + ':' + x.d)).sort((a, b) => a.d - b.d || a.r.ts - b.r.ts);
  box.innerHTML = L.map(({ r, d }) => `<div class="nt ${d === 2 ? 'y' : d === 1 ? 'r' : 'rr'}" data-nt="${r.id}"><div class="ntt"><b>${d === 0 ? 'HARI H · Deadline hari ini' : 'H-' + d + ' · Deadline ' + (d === 1 ? 'besok' : '2 hari lagi')}</b><span>${esc(r.toko || '-')} · Resi ${esc(r.resi)} · ID ${esc(r.oid)} · ${esc(dueTxt(r))}</span></div><button class="ntx" data-ntx="${r.id}:${d}" type="button" aria-label="Tutup notifikasi">×</button></div>`).join('') + (L.length > 1 ? `<button class="ntall" data-ntall type="button">Tutup semua (${L.length})</button>` : '');
}
$('#notif').addEventListener('click', e => {
  if (e.target.closest('[data-ntall]')) { $('#notif').querySelectorAll('[data-ntx]').forEach(b => ntHide.add(b.dataset.ntx)); return renderNotif() } // tutup semua
  const x = e.target.closest('[data-ntx]'); if (x) { ntHide.add(x.dataset.ntx); return renderNotif() }
  const n = e.target.closest('[data-nt]'); if (n) openTDetail(n.dataset.nt);
});

/* ---------- reminder WhatsApp (khusus Owner) ---------- */
let waNums = store.get('pp_wa', []); // nomor yang pernah dipakai, terbaru di depan; tersinkron lewat dokumen settings/wa bila memakai Firebase
let waId = null;
const waNorm = s => { let d = String(s || '').replace(/\D/g, ''); if (d.startsWith('00')) d = d.slice(2); if (d.startsWith('0')) d = '62' + d.slice(1); else if (d.startsWith('8')) d = '62' + d; return d };
function waSave(list) { waNums = list.slice(0, 10); store.set('pp_wa', waNums); if (db) commit([['settings', 'set', { id: 'wa', nums: waNums, upd: Date.now() }]]) }
function waChips() {
  $('#waChips').innerHTML = waNums.length ? '<div class="hint2">Nomor yang pernah dipakai (klik untuk memakai):</div><div class="wch">' + waNums.map(n => `<span class="wc"><button type="button" data-wan="${n}">+${n}</button><button type="button" class="wcx" data-wadel="${n}" aria-label="Hapus nomor">×</button></span>`).join('') + '</div>' : '';
  $('#waList').innerHTML = waNums.map(n => `<option value="+${n}">`).join('');
}
const waText = r => ['Reminder Banding', '', 'Nama Toko : ' + (r.toko || '-'), 'ID Pesanan : ' + r.oid, 'No. Tiket Pelaporan : ' + (r.tiket || '-'), 'No Resi : ' + r.resi, 'Deskripsi : ' + (r.desk || '-'), 'Deadline : ' + dueTxt(r)].join('\n');
$('#tdWa').onclick = () => {
  if (!hasRole('Owner')) return;
  const r = returns.find(x => x.id === tdId); if (!r) return;
  waId = r.id; $('#waNum').value = ''; msg('#waMsg', ''); waChips(); $('#wamdl').hidden = false; $('#waNum').focus();
};
const closeWa = () => { $('#wamdl').hidden = true; waId = null };
$('#waCancel').onclick = closeWa;
$('#wamdl').addEventListener('mousedown', e => { if (e.target === $('#wamdl')) closeWa() });
$('#waChips').addEventListener('click', e => {
  const n = e.target.closest('[data-wan]'), d = e.target.closest('[data-wadel]');
  if (n) $('#waNum').value = '+' + n.dataset.wan;
  if (d) { waSave(waNums.filter(x => x !== d.dataset.wadel)); waChips() }
});
function waGo() {
  if (!hasRole('Owner')) return;
  const r = returns.find(x => x.id === waId); if (!r) return closeWa();
  const n = waNorm($('#waNum').value);
  if (!/^\d{9,15}$/.test(n)) return msg('#waMsg', 'Masukkan nomor WhatsApp yang benar, mis. 0812xxxxxxxx atau +62812xxxxxxxx.');
  waSave([n].concat(waNums.filter(x => x !== n)));
  window.open('https://wa.me/' + n + '?text=' + encodeURIComponent(waText(r)), '_blank');
  closeWa();
}
$('#waOk').onclick = waGo;
$('#waNum').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); waGo() } });
// export Laporan Retur
function bdHead(rows) {
  const f = dtVal('#bdFrom'), t = dtVal('#bdTo', true);
  const tgl = !f && !t ? 'Semua tanggal' : f && t ? fDT(f) + ' s/d ' + fDT(t) : f ? 'Mulai ' + fDT(f) : 'Sampai ' + fDT(t);
  return { title: 'Laporan Retur', tgl: 'Tanggal & Jam Input: ' + tgl, asal: 'Marketplace: ' + ($('#bdMp').value || 'Semua') + '     Total Kompensasi: ' + rp(sumK2(rows || [], r => r.komp)), adm: 'Nama Admin: ' + admHead(rows || []) };
}
const bdAsc = () => bdFiltered().sort((a, b) => a.ts - b.ts);
$('#bdXls').onclick = () => {
  if (!window.XLSX) return alert('Library Excel gagal dimuat. Pastikan terhubung ke internet.');
  const rows = bdAsc(); if (!rows.length) return alert('Tidak ada data untuk diexport.');
  const H = bdHead(rows);
  const aoa = [[H.title], [H.tgl], [H.asal], [H.adm], [], ['No', 'Tanggal', 'Jam', 'Resi Pengembalian', 'ID Pesanan', 'No Tiket', 'Deskripsi', 'Due Date', 'Status', 'Nama Toko', 'Marketplace', 'Keterangan', 'Kompensasi (Rp)', 'Admin']]
    .concat(rows.map((r, i) => [i + 1, ymd(r.ts), hm(r.ts), r.resi, r.oid, r.tiket || '', r.desk || '', dueTxt(r), r.status, r.toko || '', r.mp || '', r.ket || '', Number(r.komp) || 0, r.adm || '']));
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!merges'] = [0, 1, 2, 3].map(r => ({ s: { r, c: 0 }, e: { r, c: 13 } }));
  ws['!cols'] = [5, 12, 8, 20, 20, 16, 30, 14, 12, 18, 13, 36, 16, 14].map(w => ({ wch: w }));
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Laporan Retur');
  const fn = fileName($('#bdMp').value, admFile(rows), 'LAPORAN RETUR', 'xlsx'); XLSX.writeFile(wb, fn);
  logDl({ form: 'BANDING', fmt: 'Excel', fname: fn, src: $('#bdMp').value, title: H.title, tgl: H.tgl, cols: aoa[5], rows: aoa.slice(6) });
};
$('#bdPdf').onclick = () => {
  if (!window.jspdf) return alert('Library PDF gagal dimuat. Pastikan terhubung ke internet.');
  const rows = bdAsc(); if (!rows.length) return alert('Tidak ada data untuk diexport.');
  const H = bdHead(rows), doc = new jspdf.jsPDF({ orientation: 'landscape' });
  const cols = ['No', 'Tanggal', 'Resi', 'ID Pesanan', 'No Tiket', 'Deskripsi', 'Due Date', 'Status', 'Toko', 'Marketplace', 'Keterangan', 'Kompensasi', 'Admin'];
  const body = rows.map((r, i) => [i + 1, tsFmt(r.ts), r.resi, r.oid, r.tiket || '-', r.desk || '-', dueTxt(r), r.status, r.toko || '-', r.mp || '-', r.ket || '-', rp(r.komp), r.adm || '-']);
  doc.setFontSize(16); doc.text(H.title, 14, 15);
  doc.setFontSize(10); doc.text(H.tgl, 14, 22); doc.text(H.asal + '     ' + H.adm, 14, 28);
  doc.autoTable({ startY: 33, styles: { fontSize: 7 }, headStyles: { fillColor: [74, 123, 208] }, head: [cols], body });
  const fn = fileName($('#bdMp').value, admFile(rows), 'LAPORAN RETUR', 'pdf'); doc.save(fn);
  logDl({ form: 'BANDING', fmt: 'PDF', fname: fn, src: $('#bdMp').value, title: H.title, tgl: H.tgl, cols, rows: body });
};

/* ---------- PRODUK ---------- */
/* ---------- STOK PRODUK (Database Produk) ---------- */
// Qty = jumlah barang "ada" yang sudah tercatat di Purchase. Tiap penerimaan menyimpan jumlah kumulatif pengajuannya, jadi ambil yang terbaru per pengajuan.
function stockRows() {
  const byRid = {}, loose = [];
  records.forEach(r => { if (r.rid) { const o = byRid[r.rid]; if (!o || (Number(r.ada) || 0) > (Number(o.ada) || 0) || ((Number(r.ada) || 0) === (Number(o.ada) || 0) && r.ts > o.ts)) byRid[r.rid] = r } else loose.push(r) });
  const m = new Map();
  const add = (prod, vn0, vc, qty, ts) => { const pn = normName(prod), vn = normName(vn0), k = pn + '|' + vn, g = m.get(k) || { prod: pn, vn, vc, qty: 0, last: 0 }; g.qty += Number(qty) || 0; g.last = Math.max(g.last, ts || 0); if (!g.vc) g.vc = vc; m.set(k, g) };
  Object.values(byRid).concat(loose).forEach(r => add(r.prod, r.vn, r.vc, r.ada, r.ts));
  pstock.forEach(e => add(e.prod, e.vn, e.vc, e.qty, e.ts)); // stok yang diupload manual / massal
  rgoods.forEach(e => { if (gdUse(e)) add(e.name, e.vn, gdColor(e.name, normName(e.vn)), e.qty, e.ts) }); // barang retur Baik / Kurang (dan pengambilannya dari gudang)
  return [...m.values()].sort((a, b) => a.prod.localeCompare(b.prod) || a.vn.localeCompare(b.vn));
}
const tokOk = (text, q) => normName(q).split(' ').filter(Boolean).every(t => text.includes(t));
const nfm = n => Number(n || 0).toLocaleString('id-ID');
const stOpen = {}; // produk (nama) -> daftar varian sedang dibuka
/* ---------- UPLOAD STOK (manual & massal) + edit/hapus ---------- */
// pastikan produk & varian ada di database produk (dibuat otomatis jika belum); changed = produk perlu disimpan
function ensureProd(name, vn, col) {
  let p = products.find(x => normName(x.name) === name), changed = false, v = null;
  if (!p) { p = { id: uid(), name, variants: [] }; products.push(p); changed = true }
  if (vn) { v = p.variants.find(x => normName(x.n) === vn); if (!v) { v = { n: vn, c: col || toHex(vn) || '#4a7bd0' }; p.variants.push(v); changed = true } }
  return { p, vc: v ? v.c : '', changed };
}
caps($('#sgName')); caps($('#sgVar'));
$('#sgName').addEventListener('input', () => brLists(normName($('#sgName').value)));
// popup edit bersama: kind 'pstock' (upload stok) atau 'rgoods' (barang retur)
let sgCur = null;
function openSg(kind, id) {
  const r = (kind === 'pstock' ? pstock : rgoods).find(x => x.id === id); if (!r) return;
  sgCur = { kind, id, out: kind === 'rgoods' && r.qty < 0 };
  $('#sgTitle').textContent = kind === 'pstock' ? 'Edit Upload Stok' : sgCur.out ? 'Edit Pengeluaran Gudang' : 'Edit Barang Masuk Gudang';
  $('#sgName').value = kind === 'pstock' ? r.prod : r.name; $('#sgVar').value = r.vn || ''; $('#sgQty').value = Math.abs(r.qty); $('#sgName').disabled = $('#sgVar').disabled = sgCur.out;
  $('#sgCondW').hidden = kind === 'pstock' || sgCur.out; $('#sgCond').value = r.cond || 'Baik'; $('#sgKet').value = (sgCur.out ? r.note : r.ket) || '';
  brLists(normName($('#sgName').value)); msg('#sgMsg', ''); editNote('#sgEd', 'rgoods', kind === 'rgoods' ? [r] : []); $('#sgmdl').hidden = false;
}
const closeSg = () => { $('#sgmdl').hidden = true; sgCur = null };
$('#sgCancel').onclick = closeSg; $('#sgmdl').addEventListener('mousedown', e => { if (e.target === $('#sgmdl')) closeSg() });
$('#sgSave').onclick = () => {
  if (!sgCur) return;
  const isP = sgCur.kind === 'pstock', r = (isP ? pstock : rgoods).find(x => x.id === sgCur.id); if (!r) return closeSg();
  const name = normName($('#sgName').value), vn = normName($('#sgVar').value), q = parseInt($('#sgQty').value, 10), ket = $('#sgKet').value.trim(), cond = $('#sgCond').value;
  if (!name) return msg('#sgMsg', 'Nama wajib diisi.');
  if (!(q >= 1)) return msg('#sgMsg', 'Qty minimal 1.');
  const ops = [], b0 = cl(r);
  if (isP) {
    const pr = ensureProd(name, vn); if (pr.changed) ops.push(['products', 'set', pr.p]);
    Object.assign(r, { prod: name, vn, vc: pr.vc, qty: q, ket }); ops.push(['pstock', 'set', r]);
  } else if (sgCur.out) { // pengeluaran: hanya qty & keterangan
    const sim = rgoods.map(x => x.id === r.id ? Object.assign({}, x, { qty: -q }) : x);
    if (gdAvail(sim, r.name, r.vn || '') < 0) return msg('#sgMsg', 'Qty pengeluaran melebihi stok yang tersedia di gudang.');
    Object.assign(r, { qty: -q, note: ket }); ops.push(['rgoods', 'set', r]);
  } else {
    const oName = r.name, oVn = r.vn || '', sim = rgoods.map(x => x.id === r.id ? Object.assign({}, x, { name, vn, qty: q, cond }) : x); // jangan sampai stok gudang jadi minus
    if (gdAvail(sim, oName, oVn) < 0 || gdAvail(sim, name, vn) < 0) return msg('#sgMsg', 'Perubahan ini membuat stok gudang minus karena sebagian barang sudah dikeluarkan.');
    if (!RBAD.includes(cond)) { const pr = ensureProd(name, vn); if (pr.changed) ops.push(['products', 'set', pr.p]) }
    Object.assign(r, { name, vn, qty: q, cond, ket }); ops.push(['rgoods', 'set', r]);
  }
  if (!isP && JSON.stringify(b0) !== JSON.stringify(r)) touch(r);
  ops.push(logH(isP ? 'UPLOAD STOK' : 'BARANG GUDANG', 'edit', (!isP && b0.qty < 0 ? 'Pengeluaran ' : '') + (isP ? b0.prod : b0.name) + (b0.vn ? ' · ' + b0.vn : '') + ' · ' + Math.abs(b0.qty) + ' pcs', [{ c: isP ? 'pstock' : 'rgoods', b: b0, a: cl(r) }]));
  if (!commit(ops)) return msg('#sgMsg', 'Penyimpanan penuh.');
  closeSg(); refresh(); renderProducts();
};

/* ---------- BARANG RETUR (form) & BARANG GUDANG ---------- */
// rgoods = riwayat gerak barang: qty positif = masuk (form Barang Retur), qty negatif = keluar (diambil dari gudang)
const RBAD = ['Rusak', 'Lecet']; // kondisi ini hanya masuk Barang Retur (tidak ke Barang Gudang & Database Produk)
const gdUse = e => e.qty < 0 || !RBAD.includes(e.cond); // data lama tanpa kondisi dianggap layak pakai
const gdAvail = (list, name, vn) => list.filter(e => e.name === name && (e.vn || '') === (vn || '') && gdUse(e)).reduce((s, e) => s + (Number(e.qty) || 0), 0);
function gdStock() {
  const m = new Map();
  rgoods.filter(gdUse).forEach(e => { const k = e.name + '|' + (e.vn || ''), g = m.get(k) || { name: e.name, vn: e.vn || '', qty: 0, last: 0 }; g.qty += Number(e.qty) || 0; g.last = Math.max(g.last, e.ts); m.set(k, g) });
  return [...m.values()].sort((a, b) => a.name.localeCompare(b.name) || a.vn.localeCompare(b.vn));
}
const gdColor = (name, vn) => { const p = products.find(x => normName(x.name) === name), v = p && (p.variants || []).find(x => normName(x.n) === vn); return v ? v.c : '' };
function brLists(nm) { // saran nama & varian saat mengetik (form Barang Retur, Upload Stok, popup edit)
  const names = [...new Set(products.map(p => normName(p.name)).concat(rgoods.map(e => e.name), pstock.map(e => normName(e.prod))))].sort();
  $('#brNames').innerHTML = names.map(n => `<option value="${esc(n)}">`).join('');
  nm = typeof nm === 'string' ? nm : normName($('#brName').value); const p = products.find(x => normName(x.name) === nm);
  const vs = [...new Set((p ? p.variants.map(v => normName(v.n)) : []).concat(rgoods.filter(e => e.name === nm && e.vn).map(e => e.vn), pstock.filter(e => normName(e.prod) === nm && e.vn).map(e => e.vn)))].sort();
  $('#brVars').innerHTML = vs.map(v => `<option value="${esc(v)}">`).join('');
}
caps($('#brName')); caps($('#brVar')); $('#brName').addEventListener('input', () => brLists());
function brCondHint() {
  const c = $('#brCond').value;
  $('#brCondHint').textContent = !c ? '' : RBAD.includes(c) ? 'Kondisi ' + c + ': hanya masuk ke Barang Retur (tidak masuk Barang Gudang dan Database Produk).' : 'Kondisi ' + c + ': masuk ke Barang Retur, Barang Gudang, dan Database Produk.';
}
$('#brCond').addEventListener('change', brCondHint);
$('#brSubmit').onclick = () => {
  const name = normName($('#brName').value), vn = normName($('#brVar').value), q = parseInt($('#brQty').value, 10);
  if (!name) return msg('#brMsg', 'Nama Barang wajib diisi.');
  if (!(q >= 1)) return msg('#brMsg', 'Qty minimal 1.');
  const cond = $('#brCond').value, ket = $('#brKet').value.trim();
  if (!cond) return msg('#brMsg', 'Pilih kondisi produk.');
  const bad = RBAD.includes(cond), e = { id: uid(), ts: Date.now(), name, vn, qty: q, kind: 'in', cond, ket, note: '', adm: me ? me.name : '' }, ops = [['rgoods', 'set', e]];
  if (!bad) { const pr = ensureProd(name, vn); if (pr.changed) ops.push(['products', 'set', pr.p]) } // Baik / Kurang: produk & varian juga masuk database produk
  rgoods.unshift(e);
  if (!commit(ops)) return msg('#brMsg', 'Penyimpanan penuh.');
  ['#brName', '#brVar', '#brQty', '#brKet'].forEach(x => $(x).value = ''); $('#brCond').selectedIndex = 0; brCondHint(); brLists(''); renderBr(); // form kosong lagi, dropdown kembali ke default
  msg('#brMsg', 'Tersimpan: ' + q + ' pcs ' + name + (vn ? ' · ' + vn : '') + ' (' + cond + ') ' + (bad ? 'masuk ke Barang Retur saja.' : 'masuk ke Barang Retur, Barang Gudang, dan Database Produk.'), true);
};

/* ---------- BARANG RETUR BERMASALAH (daftar + filter, edit, hapus) ---------- */
const BRF = ['#brFromD', '#brFromT', '#brToD', '#brToT', '#brFCond', '#brFAdm', '#brFQ'];
const brCondOf = e => e.cond || 'Baik'; // data lama tanpa kondisi dianggap layak pakai
function brFiltered() {
  const f = dtv(dtVal('#brFrom')), t = dtv(dtVal('#brTo', true), true), c = $('#brFCond').value, q = $('#brFQ').value, am = retAdmF('#brFAdm');
  return rgoods.filter(e => e.qty > 0 && e.src !== 'gd' && mine(e) && (f === null || e.ts >= f) && (t === null || e.ts <= t) && (!c || brCondOf(e) === c) && (!am || (e.adm || '') === am)
    && (!q.trim() || tokOk(e.name + ' ' + (e.vn || '') + ' ' + String(e.ket || '').toUpperCase(), q))).sort((x, y) => y.ts - x.ts);
}
function renderBr() {
  const L = brFiltered(), V = L.slice(0, 200), bad = L.filter(e => RBAD.includes(brCondOf(e)));
  $('#brList').innerHTML = sumBar([stag('Total data', NF(L.length)), stag('Total item', NF(sumK2(L, e => e.qty)) + ' pcs')]) + (V.length
    ? `<div class="tw"><table style="min-width:860px"><thead><tr><th>No</th><th>Waktu</th><th>Nama Barang</th><th>Varian</th><th>Qty</th><th>Kondisi</th><th>Keterangan</th><th>Admin</th><th></th></tr></thead><tbody>${V.map((e, i) => `<tr data-brrow="${e.id}">
      <td>${i + 1}</td><td class="nw">${fmt(e.ts)}${tm(e.ts)}</td><td><b>${esc(e.name)}</b></td><td>${e.vn ? sw(gdColor(e.name, e.vn), e.vn) + ' ' + esc(e.vn) : '-'}</td><td>${nfm(e.qty)} pcs</td>
      <td><span class="tag ${RBAD.includes(brCondOf(e)) ? 'out' : 'in'}">${esc(brCondOf(e))}</span></td><td><div class="wrapc">${esc(e.ket || '-')}</div></td><td>${esc(e.adm || '-')}</td>
      <td class="nw"><button class="btn ghost sm" data-bredit="${e.id}" type="button">Edit</button> <button class="btn ghost sm" data-brdel="${e.id}" type="button">Hapus</button></td></tr>`).join('')}</tbody></table></div>` + (L.length > V.length ? '<div class="hint2">Menampilkan 200 terbaru dari ' + nfm(L.length) + ' data. Gunakan filter untuk mempersempit.</div>' : '')
    : '<div class="empty">' + (rgoods.some(e => e.qty > 0 && e.src !== 'gd') ? 'Data tidak ditemukan.' : 'Belum ada barang retur yang diinput.') + '</div>');
}
caps($('#brFQ')); addClear($('#brFQ'));
BRF.forEach(x => { $(x).addEventListener('input', renderBr); $(x).addEventListener('change', renderBr) });
$('#brFReset').onclick = () => { BRF.forEach(x => $(x).value = ''); $('#brFQ')._upd && $('#brFQ')._upd(); renderBr() };
$('#brList').addEventListener('click', e => {
  const ed = e.target.closest('[data-bredit]'), dl = e.target.closest('[data-brdel]');
  if (ed) return openSg('rgoods', ed.dataset.bredit);
  const row = !e.target.closest('button') && e.target.closest('tr[data-brrow]');
  if (row) { const r = rgoods.find(x => x.id === row.dataset.brrow); return r && openEditInfo('rgoods', r, r.name + (r.vn ? ' · ' + r.vn : ''), () => openSg('rgoods', r.id)) }
  if (dl) {
    const id = dl.dataset.brdel, r0 = rgoods.find(x => x.id === id); if (!r0) return;
    askYN('Yakin menghapus barang retur ' + r0.name + (r0.vn ? ' · ' + r0.vn : '') + ' (' + r0.qty + ' pcs, ' + brCondOf(r0) + ')?' + (gdUse(r0) ? ' Stok di Barang Gudang dan Database Produk ikut berkurang.' : ''), () => {
      const r = rgoods.find(x => x.id === id); if (!r) return;
      const left = rgoods.filter(x => x.id !== id);
      if (gdAvail(left, r.name, r.vn || '') < 0) return alert('Tidak bisa dihapus: sebagian barang ini sudah dikeluarkan dari gudang, stok akan menjadi minus. Hapus / ubah pengeluarannya dulu.');
      const lop = logH('BARANG GUDANG', 'hapus', 'Barang retur ' + r.name + (r.vn ? ' · ' + r.vn : '') + ' · ' + r.qty + ' pcs · ' + brCondOf(r), [{ c: 'rgoods', b: cl(r), a: null }]);
      rgoods = left; commit([['rgoods', 'del', id], lop]); refresh();
    });
  }
});
function renderGd() {
  const q = $('#gdSearch').value, showAll = $('#gdAll').checked, all = gdStock();
  const L = all.filter(g => (showAll || g.qty > 0) && tokOk(g.name + ' ' + g.vn, q));
  const sum = sumBar([stag('Total data', NF(L.length)), stag('Total item', NF(L.reduce((s, g) => s + Math.max(0, g.qty), 0)) + ' pcs')]);
  const found = q.trim() && L.some(g => g.qty > 0) ? '<div class="gdhint">✅ Ada barang retur yang cocok. Pakai stok ini dulu sebelum mengajukan barang baru. Klik barisnya untuk mengambil.</div>' : '';
  const none = q.trim() && !L.some(g => g.qty > 0) ? '<div class="gdhint warn">Tidak ada stok retur yang cocok dengan pencarian ini. Silakan ajukan barang baru.</div>' : '';
  $('#gdList').innerHTML = sum + found + none + (L.length
    ? `<div class="tw"><table style="min-width:720px"><thead><tr><th>No</th><th>Nama Barang</th><th>Varian</th><th>Qty Tersedia</th><th>Update Terakhir</th><th></th></tr></thead><tbody>${L.map((g, i) => `<tr data-gdk="${encodeURIComponent(g.name + '|' + g.vn)}">
      <td>${i + 1}</td><td><b>${esc(g.name)}</b></td><td>${g.vn ? sw(gdColor(g.name, g.vn), g.vn) + ' ' + esc(g.vn) : '-'}</td><td><span class="tag ${g.qty > 0 ? 'in' : 'out'}">${nfm(g.qty)} pcs</span></td><td class="nw">${fmt(g.last)}${tm(g.last)}</td><td class="nw"><button class="btn ghost sm" data-gdgedit="${encodeURIComponent(g.name + '|' + g.vn)}" type="button">Edit</button> <button class="btn ghost sm" data-gdgdel="${encodeURIComponent(g.name + '|' + g.vn)}" type="button">Hapus</button></td></tr>`).join('')}</tbody></table></div>`
    : (q.trim() ? '' : '<div class="empty">Belum ada barang di gudang. Barang retur yang diinput lewat menu Barang Retur akan muncul di sini.</div>'));
}
caps($('#gdSearch')); $('#gdSearch').addEventListener('input', renderGd); $('#gdAll').addEventListener('change', renderGd);
let gdCur = null;
$('#gdList').addEventListener('click', e => {
  const be = e.target.closest('[data-gdgedit]'), bd = e.target.closest('[data-gdgdel]');
  if (be) return openGe(decodeURIComponent(be.dataset.gdgedit));
  if (bd) return delGe(decodeURIComponent(bd.dataset.gdgdel));
  const tr = e.target.closest('tr[data-gdk]'); if (!tr) return;
  const [name, vn] = decodeURIComponent(tr.dataset.gdk).split('|'); gdCur = { name, vn }; $('#gdOutQty').value = ''; $('#gdOutNote').value = ''; msg('#gdMsg', ''); renderGdDetail(); $('#gdmdl').hidden = false;
});
/* ---------- INPUT BARANG GUDANG (satuan & massal): isi No. SKU atau Nama Produk ---------- */
// Bila No. SKU ada di Database Produk, nama produk & varian mengikuti produk itu. Tanpa SKU (atau SKU tidak dikenal), nama (dan varian) yang diketik dipakai.
// Disimpan sebagai catatan masuk di rgoods (kondisi Baik, src 'gd'): tampil di Barang Gudang, ikut stok Database Produk, tidak muncul di daftar Barang Retur.
function gdiResolve(skuRaw, nameRaw, vnRaw) { // -> { name, vn, sku } atau { err }
  const sku = pdSkuKey(skuRaw), name = normName(nameRaw), vn = normName(vnRaw);
  if (!sku && !name) return { err: 'Isi No. SKU atau Nama Produk.' };
  if (sku) {
    const f = skuFind(sku);
    if (f) return { name: normName(f.p.name), vn: f.v ? normName(f.v.n) : '', sku };
    if (!name) return { err: 'No. SKU ' + sku + ' tidak ditemukan di Database Produk. Isi Nama Produk bila tetap ingin disimpan.' };
  }
  return { name, vn, sku: '' };
}
const gdiEntry = (r, q, ts, n) => ({ id: uid() + (n || 0).toString(36), ts, name: r.name, vn: r.vn, qty: q, kind: 'in', cond: 'Baik', ket: 'Input barang gudang' + (r.sku ? ' · SKU ' + r.sku : ''), note: '', src: 'gd', adm: me ? me.name : '' });
caps($('#gdISku')); caps($('#gdIName')); caps($('#gdIVar'));
$('#gdIName').addEventListener('input', () => brLists(normName($('#gdIName').value)));
$('#gdISku').addEventListener('input', () => { // petunjuk produk dari SKU yang diketik
  const f = skuFind($('#gdISku').value), el = $('#gdIHint');
  el.textContent = f ? 'Produk: ' + f.p.name + (f.v ? ' · ' + f.v.n : '') : (pdSkuKey($('#gdISku').value) ? 'SKU belum ada di Database Produk.' : '');
});
$('#gdISave').onclick = () => {
  const r = gdiResolve($('#gdISku').value, $('#gdIName').value, $('#gdIVar').value); if (r.err) return msg('#gdIMsg', r.err);
  const q = parseInt($('#gdIQty').value, 10); if (!(q >= 1)) return msg('#gdIMsg', 'Qty minimal 1.');
  const e = gdiEntry(r, q, Date.now()), ops = [['rgoods', 'set', e]], pr = ensureProd(r.name, r.vn); // produk / varian baru ikut masuk Database Produk
  if (pr.changed) ops.push(['products', 'set', pr.p]);
  rgoods.unshift(e);
  if (!commit(ops)) { rgoods = rgoods.filter(x => x !== e); return msg('#gdIMsg', 'Penyimpanan penuh.') }
  ['#gdISku', '#gdIName', '#gdIVar', '#gdIQty'].forEach(x => $(x).value = ''); $('#gdIHint').textContent = ''; brLists(''); renderGd();
  msg('#gdIMsg', 'Tersimpan: ' + q + ' pcs ' + r.name + (r.vn ? ' · ' + r.vn : '') + ' masuk ke Barang Gudang.', true); $('#gdISku').focus();
};
$('#gdTpl').onclick = () => {
  const csv = 'SKU,Produk,Varian,Qty\nBKFIZR-100001,,,5\n,BAK KOPLING KHARISMA,BLACK,10\nBKKHSM-100002,BAK KOPLING KHARISMA,RED,3\n';
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv' })); a.download = 'template-barang-gudang.csv'; a.click();
};
$('#gdImpFile').onchange = e => {
  const f = e.target.files[0]; if (!f) return;
  if (!window.XLSX) return msg('#gdImpMsg', 'Library Excel gagal dimuat. Pastikan terhubung ke internet.');
  const rd = new FileReader();
  rd.onload = () => {
    try {
      const wb = XLSX.read(rd.result, { type: 'array' }), rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' });
      const ts = Date.now(), ents = [], pOps = new Map(), errs = []; let n = 0, pcs = 0;
      rows.forEach((row, i) => {
        const k = {}; Object.keys(row).forEach(x => k[x.trim().toLowerCase()] = row[x]);
        const sku = k.sku || k['no. sku'] || k['no sku'] || k['no.sku'] || '', name = k.produk || k['nama produk'] || k['nama barang'] || k.nama || '', vn = k.varian || k.warna || '', qr = k.qty || k.jumlah || k.stok || '';
        if (!String(sku).trim() && !String(name).trim() && !String(vn).trim() && String(qr).trim() === '') return; // baris kosong
        const r = gdiResolve(sku, name, vn), q = parseInt(String(qr).replace(/[^\d-]/g, ''), 10);
        if (r.err) return errs.push('baris ' + (i + 2) + ': ' + r.err.replace(/ Isi Nama Produk bila tetap ingin disimpan\./, ''));
        if (!(q >= 1)) return errs.push('baris ' + (i + 2) + ': Qty tidak valid');
        const pr = ensureProd(r.name, r.vn); if (pr.changed) pOps.set(pr.p.id, pr.p);
        ents.push(gdiEntry(r, q, ts, ++n)); pcs += q;
      });
      if (ents.length) {
        const ops = ents.map(x => ['rgoods', 'set', x]).concat(Array.from(pOps.values()).map(p => ['products', 'set', p]));
        rgoods.unshift(...ents.slice().reverse());
        if (!commit(ops)) { const ids = new Set(ents.map(x => x.id)); rgoods = rgoods.filter(x => !ids.has(x.id)); return msg('#gdImpMsg', 'Penyimpanan penuh.') }
        brLists(''); renderGd();
      }
      msg('#gdImpMsg', (ents.length ? NF(ents.length) + ' baris disimpan (' + NF(pcs) + ' pcs masuk ke Barang Gudang)' : 'Tidak ada baris yang disimpan') + (errs.length ? '; ' + NF(errs.length) + ' baris dilewati: ' + errs.slice(0, 5).join('; ') + (errs.length > 5 ? '; dst' : '') : '') + '.', !!ents.length);
    } catch (err) { msg('#gdImpMsg', 'File tidak bisa dibaca. Gunakan format .xlsx atau .csv.') }
    $('#gdImpFile').value = '';
  };
  rd.readAsArrayBuffer(f);
};
// edit / hapus satu barang gudang secara keseluruhan (semua catatan nama + varian itu)
let geCur = null;
const geEntries = c => rgoods.filter(e => e.name === c.name && (e.vn || '') === c.vn);
function openGe(key) {
  const [name, vn] = key.split('|'); geCur = { name, vn };
  $('#geName').value = name; $('#geVar').value = vn; $('#geQty').value = Math.max(0, gdAvail(rgoods, name, vn));
  brLists(name); msg('#geMsg', ''); $('#gemdl').hidden = false;
}
const closeGe = () => { $('#gemdl').hidden = true; geCur = null };
$('#geCancel').onclick = closeGe; $('#gemdl').addEventListener('mousedown', e => { if (e.target === $('#gemdl')) closeGe() });
caps($('#geName')); caps($('#geVar')); $('#geName').addEventListener('input', () => brLists(normName($('#geName').value)));
$('#geSave').onclick = () => {
  if (!geCur) return;
  const name = normName($('#geName').value), vn = normName($('#geVar').value), q = parseInt($('#geQty').value, 10);
  if (!name) return msg('#geMsg', 'Nama barang wajib diisi.');
  if (isNaN(q) || q < 0) return msg('#geMsg', 'Qty tersedia harus angka 0 atau lebih.');
  const ops = [], renamed = name !== geCur.name || vn !== geCur.vn;
  const ldocs = [], oldLbl = geCur.name + (geCur.vn ? ' · ' + geCur.vn : '');
  if (renamed) geEntries(geCur).forEach(e => { const b = cl(e); e.name = name; e.vn = vn; touch(e); ops.push(['rgoods', 'set', e]); ldocs.push({ c: 'rgoods', b, a: cl(e) }) }); // nama / varian diganti di semua catatan
  const diff = q - gdAvail(rgoods, name, vn); // selisih qty dicatat sebagai koreksi stok
  if (diff) {
    const e = diff > 0 ? { id: uid(), ts: Date.now(), name, vn, qty: diff, kind: 'in', cond: 'Baik', ket: 'Koreksi stok', note: '', adm: me ? me.name : '' } : { id: uid(), ts: Date.now(), name, vn, qty: diff, kind: 'out', note: 'Koreksi stok', adm: me ? me.name : '' };
    rgoods.unshift(e); ops.push(['rgoods', 'set', e]); ldocs.push({ c: 'rgoods', b: null, a: cl(e) });
  }
  if (!ops.length) return closeGe();
  ops.push(logH('BARANG GUDANG', 'edit', oldLbl + (renamed ? ' → ' + name + (vn ? ' · ' + vn : '') : '') + (diff ? ' · koreksi qty ' + (diff > 0 ? '+' : '') + diff : ''), ldocs));
  if (q > 0 && (renamed || diff > 0)) { const pr = ensureProd(name, vn); if (pr.changed) ops.push(['products', 'set', pr.p]) }
  if (!commit(ops)) return msg('#geMsg', 'Penyimpanan penuh.');
  closeGe(); refresh(); renderProducts();
};
function delGe(key) {
  const [name, vn] = key.split('|'), c = { name, vn }, all = geEntries(c); if (!all.length) return;
  askYN('Yakin menghapus SELURUH data barang gudang ' + name + (vn ? ' · ' + vn : '') + ' (' + nfm(Math.max(0, gdAvail(rgoods, name, vn))) + ' pcs tersedia, ' + all.length + ' catatan)? Stok di Database Produk dari barang ini juga hilang dan tidak bisa dipulihkan.', () => {
    const ids = new Set(all.map(e => e.id)), lop = logH('BARANG GUDANG', 'hapus', name + (vn ? ' · ' + vn : '') + ' · seluruh barang (' + all.length + ' catatan)', all.map(e => ({ c: 'rgoods', b: cl(e), a: null })));
    rgoods = rgoods.filter(e => !ids.has(e.id));
    commit([...ids].map(id => ['rgoods', 'del', id]).concat([lop])); if (gdCur && gdCur.name === name && gdCur.vn === vn) closeGd(); refresh();
  });
}
function renderGdDetail() {
  if (!gdCur) return;
  const ev = rgoods.filter(e => e.name === gdCur.name && (e.vn || '') === gdCur.vn && gdUse(e)).sort((a, b) => b.ts - a.ts), qty = ev.reduce((s, e) => s + (Number(e.qty) || 0), 0);
  $('#gdTitle').textContent = gdCur.name + (gdCur.vn ? ' · ' + gdCur.vn : ''); $('#gdQty').textContent = nfm(qty);
  $('#gdInT').textContent = nfm(ev.filter(e => e.qty > 0).reduce((s, e) => s + e.qty, 0)); $('#gdOutT').textContent = nfm(-ev.filter(e => e.qty < 0).reduce((s, e) => s + e.qty, 0)); $('#gdNum').textContent = nfm(ev.length);
  if (!ev.length) return closeGd();
  $('#gdHist').innerHTML = `<table style="min-width:640px"><thead><tr><th>Waktu</th><th>Jenis</th><th>Qty</th><th>Kondisi</th><th>Admin</th><th>Keterangan</th><th></th></tr></thead><tbody>${ev.map(e => `<tr><td class="nw">${fmt(e.ts)}${tm(e.ts)}</td><td><span class="tag ${e.qty > 0 ? 'in' : 'out'}">${e.qty > 0 ? 'Masuk' : 'Keluar'}</span></td><td>${e.qty > 0 ? '+' : ''}${nfm(e.qty)}</td><td>${e.qty > 0 && e.cond ? esc(e.cond) : '-'}</td><td>${esc(e.adm || '-')}</td><td><div class="wrapc">${esc((e.qty > 0 ? e.ket : e.note) || '-')}</div></td><td class="nw"><button class="btn ghost sm" data-gdedit="${e.id}" type="button">Edit</button> <button class="btn ghost sm" data-gddel="${e.id}" type="button">Hapus</button></td></tr>`).join('')}</tbody></table>`;
  $('#gdOut').disabled = $('#gdOutQty').disabled = qty <= 0;
}
const closeGd = () => { $('#gdmdl').hidden = true; gdCur = null };
$('#gdHist').addEventListener('click', e => { // edit / hapus riwayat gerak barang langsung dari popup
  const ed = e.target.closest('[data-gdedit]'), dl = e.target.closest('[data-gddel]');
  if (ed) return openSg('rgoods', ed.dataset.gdedit);
  if (dl) {
    const id = dl.dataset.gddel, r0 = rgoods.find(x => x.id === id); if (!r0) return;
    askYN('Yakin menghapus ' + (r0.qty > 0 ? 'barang masuk ' : 'pengeluaran ') + r0.name + (r0.vn ? ' · ' + r0.vn : '') + ' (' + Math.abs(r0.qty) + ' pcs)?', () => {
      const left = rgoods.filter(x => x.id !== id);
      if (gdAvail(left, r0.name, r0.vn || '') < 0) return alert('Tidak bisa dihapus: sebagian barang ini sudah dikeluarkan dari gudang, stok akan menjadi minus. Hapus / ubah pengeluarannya dulu.');
      const lop = logH('BARANG GUDANG', 'hapus', (r0.qty > 0 ? 'Barang masuk ' : 'Pengeluaran ') + r0.name + (r0.vn ? ' · ' + r0.vn : '') + ' · ' + Math.abs(r0.qty) + ' pcs', [{ c: 'rgoods', b: cl(r0), a: null }]);
      rgoods = left; commit([['rgoods', 'del', id], lop]); refresh();
    });
  }
});
$('#gdClose').onclick = closeGd; $('#gdmdl').addEventListener('mousedown', e => { if (e.target === $('#gdmdl')) closeGd() });
$('#gdOut').onclick = () => {
  if (!gdCur) return;
  const avail = () => rgoods.filter(e => e.name === gdCur.name && (e.vn || '') === gdCur.vn && gdUse(e)).reduce((s, e) => s + (Number(e.qty) || 0), 0), q = parseInt($('#gdOutQty').value, 10);
  if (!(q >= 1)) return msg('#gdMsg', 'Isi jumlah yang diambil (minimal 1).');
  if (q > avail()) return msg('#gdMsg', 'Stok hanya tersedia ' + avail() + ' pcs.');
  const { name, vn } = gdCur;
  askYN('Yakin mengeluarkan ' + q + ' pcs ' + name + (vn ? ' · ' + vn : '') + ' dari Barang Gudang?', () => {
    if (q > avail()) return msg('#gdMsg', 'Stok sudah berubah, hanya tersedia ' + avail() + ' pcs.');
    const e = { id: uid(), ts: Date.now(), name, vn, qty: -q, kind: 'out', note: $('#gdOutNote').value.trim(), adm: me ? me.name : '' };
    rgoods.unshift(e); commit([['rgoods', 'set', e]]); $('#gdOutQty').value = ''; $('#gdOutNote').value = ''; msg('#gdMsg', q + ' pcs dikeluarkan dari gudang.', true); renderGdDetail(); renderGd();
  });
};
// pengajuan: ingatkan jika barang yang sama masih ada di Barang Gudang
function gdHint() {
  const el = $('#pgGd'); if (!el) return;
  const nm = pgProd ? normName(pgProd.name) : normName(pgSearch.text()), vn = pgVar ? normName(pgVar.n) : '';
  let L = nm && (pgProd || nm.length >= 3) ? gdStock().filter(g => g.qty > 0 && (pgProd ? g.name === nm : g.name.includes(nm)) && (!vn || g.vn === vn)) : [];
  if (!L.length) { el.hidden = true; return }
  el.innerHTML = '📦 Barang retur masih tersedia di Barang Gudang: ' + L.slice(0, 6).map(g => '<b>' + esc(g.name) + (g.vn ? ' · ' + esc(g.vn) : '') + '</b> ' + nfm(g.qty) + ' pcs').join('; ') + (L.length > 6 ? ' dan lainnya' : '') + '.' + (can('gd') ? ' <button type="button" class="lnk" data-gdgo="' + esc(nm) + '">Cek Barang Gudang</button>' : '');
  el.hidden = false;
}
$('#pgGd').onclick = e => { const b = e.target.closest('[data-gdgo]'); if (b) { $('#gdSearch').value = b.dataset.gdgo; go('gd') } };

/* ---------- DATABASE PRODUK (SKU, Nama Produk, Varian, Barcode, QR) ---------- */
// Struktur data: produk { id, name, variants: [{ n, c, sku }], sku } ; produk tanpa varian menyimpan SKU di p.sku
const PD_CODE = '030201';
const PD_COL = { titanium: '#878681', 'ice blue': '#99c9e8' };
const CN = { merah: 'red', biru: 'blue', hijau: 'green', kuning: 'yellow', hitam: 'black', putih: 'white', abu: 'gray', 'abu-abu': 'gray', oranye: 'orange', jingga: 'orange', ungu: 'purple', coklat: 'brown', cokelat: 'brown', 'hijau tua': 'darkgreen', 'biru tua': 'navy', 'biru muda': 'lightblue', 'merah muda': 'pink', 'abu abu': 'gray', emas: 'gold', perak: 'silver', krem: '#f5f0dc', tosca: 'turquoise', army: '#4b5320', mocca: '#8b6b4a' };
function toHex(s) {
  s = String(s || '').trim().toLowerCase(); if (!s) return null; s = CN[s] || s;
  const x = document.createElement('canvas').getContext('2d');
  x.fillStyle = '#010203'; x.fillStyle = s;
  return x.fillStyle === '#010203' && s !== '#010203' ? null : x.fillStyle;
}

const pdColor = v => { const f = String(v || '').split('/')[0].trim().toLowerCase(); return PD_COL[f] || toHex(f) || '#9aa5b1' };
function pdRows() {
  const out = [];
  products.forEach(p => {
    const vs = p.variants || [];
    if (vs.length) vs.forEach((v, i) => out.push({ p, i, sku: v.sku || '', name: p.name, vn: v.n, c: v.c }));
    else out.push({ p, i: -1, sku: p.sku || '', name: p.name, vn: '', c: '' });
  });
  return out;
}
const pdSkuKey = s => String(s || '').trim().toUpperCase();
// tambah satu SKU ke produk (produk baru dibuat bila nama belum ada); kembalikan { p } atau { err }
function pdAdd(sku, name, vn) {
  let p = products.find(x => normName(x.name) === name); const isNew = !p;
  if (!p) p = { id: uid(), name, variants: [] };
  if (vn) {
    const ev = p.variants.find(v => normName(v.n) === vn);
    if (ev) { // varian sudah ada: bila belum punya SKU, cukup isi SKU-nya (tidak membuat data ganda)
      if (ev.sku) return { err: 'Varian ' + vn + ' sudah ada pada produk ' + name + '.' };
      ev.sku = sku; if (p.inp) p.inp = false; return { p, filled: true };
    }
    if (!p.variants.length && p.sku) return { err: 'Produk ' + name + ' sudah ada tanpa varian (SKU ' + p.sku + '). Edit dulu produk itu.' };
    p.variants.push({ n: vn, c: pdColor(vn), sku });
  } else {
    if (p.variants.length || p.sku) return { err: 'Produk ' + name + ' sudah ada. Isi varian untuk SKU baru.' };
    p.sku = sku;
  }
  if (isNew) products.push(p);
  if (p.inp) p.inp = false; // sudah punya SKU: pindah dari List Produk Inputan ke Database Produk
  return { p };
}
let pdShow = 50;
function pdDraw() {
  $$('#pList svg[data-bc]').forEach(s => { try { JsBarcode(s, s.dataset.bc, { format: 'CODE128', width: 1, height: 30, displayValue: false, margin: 0 }) } catch (e) { s.replaceWith('-') } });
  $$('#pList [data-qr]').forEach(d => { try { const q = qrcode(0, 'M'); q.addData(d.dataset.qr); q.make(); d.innerHTML = q.createSvgTag({ cellSize: 2, margin: 0, scalable: true }) } catch (e) { d.textContent = '-' } });
}
// label "New" dari sinkron Online & Sukses: biru hari ke 1-3, hitam hari ke 4-7
const newAtOf = r => (r.i >= 0 ? r.p.variants[r.i] : r.p).newAt || 0;
function newBadge(r) {
  const at = newAtOf(r), d = (Date.now() - at) / 864e5;
  return at && d < 7 ? ` <span style="background:${d < 3 ? '#1d6fe0' : '#000'};color:#fff;padding:2px 8px;border-radius:20px;font-size:11px;font-weight:700;white-space:nowrap">New</span>` : '';
}
function renderProducts() {
  const q = normName($('#pSearch').value), all = pdRows().filter(r => !r.p.inp);
  const L = q ? all.filter(r => (r.sku + ' ' + r.name + ' ' + r.vn).toUpperCase().includes(q)) : all, V = [...L].sort((a, b) => (newBadge(b) ? newAtOf(b) : 0) - (newBadge(a) ? newAtOf(a) : 0)).slice(0, pdShow); // yang New paling atas
  const code = r => r.sku ? `<svg data-bc="${esc(r.sku)}"></svg>` : '-', qr = r => r.sku ? `<div class="pqr" data-qr="${esc(r.sku)}"></div>` : '-';
  $('#pList').innerHTML = sumBar([stag('Total SKU', NF(all.length)), q ? stag('Hasil pencarian', NF(L.length)) : '']) +
    (L.length ? `<div class="tw"><table style="min-width:820px"><thead><tr><th>No.</th><th>No. SKU</th><th>Nama Produk</th><th>Varian</th><th>Barcode</th><th>QR</th><th></th></tr></thead><tbody>${V.map((r, k) => `<tr>
      <td>${k + 1}</td><td class="nw"><b>${r.sku ? esc(r.sku) : '-'}</b></td><td>${esc(r.name)}${newBadge(r)}</td>
      <td>${r.vn ? sw(r.c, r.vn) + ' ' + esc(r.vn) : '-'}</td><td>${code(r)}</td><td>${qr(r)}</td>
      <td class="nw"><button class="btn ghost sm" data-pe="${esc(r.p.id)}" data-pi="${r.i}">Edit</button> <button class="btn ghost sm" data-pd="${esc(r.p.id)}" data-pi="${r.i}">Hapus</button></td></tr>`).join('')}</tbody></table></div>`
      + (L.length > V.length ? `<button class="btn ghost sm" type="button" data-pmore="1" style="margin-top:12px">Tampilkan ${Math.min(50, L.length - V.length)} lagi (${V.length} dari ${L.length})</button>` : '')
      : '<div class="empty">' + (all.length ? 'Produk tidak ditemukan.' : 'Belum ada produk.') + '</div>');
  pdDraw(); renderInp();
}
// List Produk Inputan: produk baru dari Form Pengajuan; hanya Owner yang boleh menghapus
function renderInp() {
  const box = $('#pInpList'); if (!box) return;
  const L = products.filter(p => p.inp).sort((a, b) => (b.ts || 0) - (a.ts || 0)), own = hasRole('Owner');
  box.innerHTML = sumBar([stag('Total produk inputan', NF(L.length))]) + (L.length
    ? `<div class="tw"><table style="min-width:620px"><thead><tr><th>No.</th><th>Nama Produk</th><th>Varian</th><th>Diinput oleh</th><th>Tanggal</th>${own ? '<th></th>' : ''}</tr></thead><tbody>${L.map((p, k) => `<tr>
      <td>${k + 1}</td><td><b>${esc(p.name)}</b></td><td>${(p.variants || []).length ? p.variants.map(v => sw(v.c, v.n) + ' ' + esc(v.n)).join('<br>') : '-'}</td>
      <td>${p.by ? esc(p.by) : '-'}</td><td class="nw">${p.ts ? esc(new Date(p.ts).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', dateStyle: 'medium', timeStyle: 'short' })) : '-'}</td>
      ${own ? `<td class="nw"><button class="btn ghost sm" data-idel="${esc(p.id)}" type="button">Hapus</button></td>` : ''}</tr>`).join('')}</tbody></table></div>`
    : '<div class="empty">Belum ada produk inputan.</div>');
}
$('#pInpList').onclick = e => {
  const b = e.target.closest('[data-idel]'); if (!b || !hasRole('Owner')) return;
  const p = products.find(x => String(x.id) === b.dataset.idel && x.inp); if (!p) return;
  if (!confirm('Hapus produk inputan "' + p.name + '"? Data pengajuan dan purchase lama tetap tersimpan.')) return;
  products = products.filter(x => x !== p); commit([['products', 'del', p.id]]); renderProducts();
};
let pSearchT = 0; // tunda gambar ulang saat mengetik (barcode & QR tidak digambar tiap huruf)
$('#pSearch').oninput = () => { clearTimeout(pSearchT); pSearchT = setTimeout(() => { pdShow = 50; renderProducts() }, 250) };
caps($('#pSearch')); caps($('#pName')); caps($('#pVar')); caps($('#pSku')); caps($('#pESku')); caps($('#pEName')); caps($('#pEVar'));

// input satuan
$('#saveP').onclick = () => {
  const sku = pdSkuKey($('#pSku').value), name = normName($('#pName').value), vn = normName($('#pVar').value);
  if (!sku) return msg('#pMsg', 'Isi No. SKU.');
  if (!name) return msg('#pMsg', 'Isi nama produk.');
  if (pdRows().some(r => pdSkuKey(r.sku) === sku)) return msg('#pMsg', 'No. SKU ' + sku + ' sudah ada di database.');
  const r = pdAdd(sku, name, vn); if (r.err) return msg('#pMsg', r.err);
  if (!commit([['products', 'set', r.p]])) return msg('#pMsg', 'Penyimpanan penuh.');
  $('#pSku').value = $('#pName').value = $('#pVar').value = '';
  msg('#pMsg', 'Produk tersimpan beserta Barcode dan QR.', true); renderProducts(); $('#pSku').focus();
};
// input massal
$('#tpl').onclick = () => {
  const csv = 'SKU,Produk,Varian\nBKFIZR-100001,BAK KOPLING FIZR,\nBKKHSM-100001,BAK KOPLING KHARISMA,BLACK\nBKKHSM-100002,BAK KOPLING KHARISMA,RED\n';
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv' })); a.download = 'template-produk.csv'; a.click();
};
$('#impFile').onchange = e => {
  const f = e.target.files[0]; if (!f) return;
  if (!window.XLSX) return msg('#impMsg', 'Library Excel gagal dimuat. Pastikan terhubung ke internet.');
  const rd = new FileReader();
  rd.onload = () => {
    try {
      const wb = XLSX.read(rd.result, { type: 'array' });
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' });
      const have = new Set(pdRows().map(r => pdSkuKey(r.sku)).filter(Boolean)), touched = new Set();
      let ok = 0, dup = 0, bad = 0;
      rows.forEach(row => {
        const k = {}; Object.keys(row).forEach(x => k[x.trim().toLowerCase()] = row[x]);
        const sku = pdSkuKey(k.sku || k['no. sku'] || k['no sku']), name = normName(k.produk || k['nama produk'] || k.nama || ''), vn = normName(k.varian || k.warna || '');
        if (!sku || !name) { bad++; return }
        if (have.has(sku)) { dup++; return }
        const r = pdAdd(sku, name, vn); if (r.err) { bad++; return }
        have.add(sku); touched.add(r.p); ok++;
      });
      if (ok && !commit([...touched].map(p => ['products', 'set', p]))) return msg('#impMsg', 'Penyimpanan penuh.');
      renderProducts();
      msg('#impMsg', `${ok} SKU ditambahkan` + (dup ? `, ${dup} dilewati (SKU sudah ada)` : '') + (bad ? `, ${bad} baris dilewati (SKU/nama kosong atau varian kembar)` : '') + '.', true);
    } catch (err) { msg('#impMsg', 'File tidak bisa dibaca. Gunakan format .xlsx atau .csv.') }
    $('#impFile').value = '';
  };
  rd.readAsArrayBuffer(f);
};
// Kosongkan seluruh Database Produk (List Produk Inputan tidak ikut terhapus)
$('#pClear').onclick = () => {
  const base = products.filter(p => !p.inp);
  if (!base.length) return alert('Database Produk sudah kosong.');
  const code = prompt('Masukkan kode verifikasi untuk MENGHAPUS SEMUA data Database Produk:'); if (code === null) return;
  if (code.trim() !== PD_CODE) return alert('Kode verifikasi salah.');
  if (!confirm('Hapus SEMUA ' + base.length + ' produk dari Database Produk? List Produk Inputan tidak ikut terhapus. Data pengajuan dan purchase lama tetap tersimpan. Tindakan ini tidak bisa dibatalkan.')) return;
  products = products.filter(p => p.inp);
  commit(base.map(p => ['products', 'del', p.id])); pdShow = 50; renderProducts();
  msg('#impMsg', 'Database Produk dikosongkan (' + base.length + ' produk dihapus). Silakan upload data baru.', true);
};

// edit / hapus (kode verifikasi)
let pERec = null;
function pdFind(id, i) { const p = products.find(x => String(x.id) === String(id)); return p ? { p, i: +i } : null }
// pindahkan data Pengajuan & Purchase yang memakai produk/varian lama ke nama/varian baru
function pdSyncRefs(p, oldName, oldVn, t, name, vn, c) {
  const ops = [], ids = new Set(), fix = x => { x.prod = name; x.vn = vn; x.vc = c; x.pid = t.id };
  reqs.forEach(x => { if (String(x.pid) === String(p.id) && (x.vn || '') === oldVn) { ids.add(x.id); fix(x); ops.push(['requests', 'set', x]) } });
  records.forEach(x => { if ((x.vn || '') === oldVn && (ids.has(x.rid) || (!reqs.some(q => q.id === x.rid) && x.prod === oldName))) { x.prod = name; x.vn = vn; x.vc = c; ops.push(['records', 'set', x]) } });
  return ops;
}
function pdEditRow(p, i, sku, name, vn) {
  const v = i >= 0 ? p.variants[i] : null, oldName = p.name, oldVn = v ? v.n : '';
  const ex = name !== p.name ? products.find(x => x !== p && normName(x.name) === name) : null;
  const total = p.variants.length || 1, inPlace = !ex && (name === p.name || total <= 1);
  const t = inPlace ? p : ex || { id: uid(), name, variants: [] };
  // validasi
  if (t === p) {
    if (vn && p.variants.some((x, j) => j !== i && normName(x.n) === vn)) return { err: 'Varian ' + vn + ' sudah ada pada produk ini.' };
    if (!vn && total > 1) return { err: 'Produk ini punya beberapa varian. Isi nama varian untuk SKU ini.' };
  } else if (ex) {
    if (vn && ex.variants.some(x => normName(x.n) === vn)) return { err: 'Varian ' + vn + ' sudah ada pada produk ' + name + '.' };
    if (!vn && (ex.variants.length || ex.sku)) return { err: 'Produk ' + name + ' sudah ada. Isi varian untuk SKU ini.' };
    if (vn && !ex.variants.length && ex.sku) return { err: 'Produk ' + name + ' sudah ada tanpa varian. Edit dulu produk itu.' };
  }
  const c = !vn ? '' : v && vn === oldVn ? v.c : pdColor(vn), ops = [];
  if (t === p) {
    p.name = name;
    if (v && vn) { v.n = vn; v.c = c; v.sku = sku }
    else if (v && !vn) { p.variants = []; p.sku = sku }
    else if (!v && vn) { p.variants = [{ n: vn, c, sku }]; p.sku = '' }
    else p.sku = sku;
    ops.push(['products', 'set', p]);
  } else {
    if (v) p.variants.splice(i, 1); else p.sku = '';
    if (vn) t.variants.push({ n: vn, c, sku }); else t.sku = sku;
    if (!ex) products.push(t);
    if (!p.variants.length && !p.sku) { products = products.filter(x => x !== p); ops.push(['products', 'del', p.id]) } else ops.push(['products', 'set', p]);
    ops.push(['products', 'set', t]);
  }
  if (name !== oldName || vn !== oldVn) ops.push(...pdSyncRefs(p, oldName, oldVn, t, name, vn, c));
  return { ops };
}
$('#pList').onclick = e => {
  if (e.target.closest('[data-pmore]')) { pdShow += 50; return renderProducts() }
  const be = e.target.closest('[data-pe]'), bd = e.target.closest('[data-pd]');
  if (be) return openPEdit(be.dataset.pe, be.dataset.pi);
  if (!bd) return;
  const f = pdFind(bd.dataset.pd, bd.dataset.pi); if (!f) return;
  const code = prompt('Masukkan kode verifikasi untuk menghapus:'); if (code === null) return;
  if (code.trim() !== PD_CODE) return alert('Kode verifikasi salah.');
  if (!confirm('Hapus produk ini dari Database Produk? Data pengajuan dan purchase lama tetap tersimpan.')) return;
  const { p, i } = f;
  if (i >= 0) p.variants.splice(i, 1); else p.sku = '';
  if (!p.variants.length) { products = products.filter(x => x !== p); commit([['products', 'del', p.id]]) } else commit([['products', 'set', p]]);
  renderProducts();
};
function openPEdit(id, i) {
  const f = pdFind(id, i); if (!f) return;
  const { p } = f, v = f.i >= 0 ? p.variants[f.i] : null;
  pERec = f; $('#pESku').value = v ? v.sku || '' : p.sku || ''; $('#pEName').value = p.name; $('#pEVar').value = v ? v.n : ''; $('#pECode').value = '';
  msg('#pEMsg', ''); $('#pmdl').hidden = false;
}
const closePE = () => { $('#pmdl').hidden = true; pERec = null };
$('#pECancel').onclick = closePE;
$('#pmdl').onclick = e => { if (e.target.id === 'pmdl') closePE() };
$('#pESave').onclick = () => {
  if (!pERec) return closePE();
  const sku = pdSkuKey($('#pESku').value), name = normName($('#pEName').value), vn = normName($('#pEVar').value);
  if ($('#pECode').value.trim() !== PD_CODE) return msg('#pEMsg', 'Kode verifikasi salah.');
  if (!sku) return msg('#pEMsg', 'Isi No. SKU.');
  if (!name) return msg('#pEMsg', 'Isi nama produk.');
  const { p, i } = pERec;
  if (pdRows().some(r => !(r.p === p && r.i === i) && pdSkuKey(r.sku) === sku)) return msg('#pEMsg', 'No. SKU ' + sku + ' sudah dipakai produk lain.');
  const r = pdEditRow(p, i, sku, name, vn); if (r.err) return msg('#pEMsg', r.err);
  if (!commit(r.ops)) return msg('#pEMsg', 'Penyimpanan penuh.');
  closePE(); renderProducts(); renderReqs(); renderTable();
};

/* ---------- tombol ke atas ---------- */
const toTop = $('#toTop');
toTop.onclick = () => window.scrollTo(0, 0);
const toTopVis = () => { toTop.hidden = (window.scrollY || document.documentElement.scrollTop) < 200 };
window.addEventListener('scroll', toTopVis, { passive: true }); toTopVis();

/* ---------- mulai ---------- */
[$('#pSearch'), $('#fqProd'), $('#fqSj'), $('#xProd'), $('#dlFile'), $('#rwQ'), $('#bdQ'), $('#bdToko')].forEach(addClear);
$$('.tm24').forEach(time24);
bdSuggest($('#bdQ'), bdQItems); bdSuggest($('#bdToko'), bdTokoItems);
let curDay = dayWIB(Date.now());
const dayCheck = () => {
  const d = dayWIB(Date.now());
  if (d !== curDay) { // ganti hari: filter tanggal yang masih di "hari kemarin" ikut pindah ke hari baru
    if ($('#xFromD').value === curDay) $('#xFromD').value = d;
    if ($('#xToD').value === curDay) $('#xToD').value = d;
    curDay = d; renderReqs(); refreshBlocks(); renderNotif(); if ($('#dl').classList.contains('on')) renderDl();
  }
};
setInterval(dayCheck, 30000); document.addEventListener('visibilitychange', dayCheck);
/* ---------- login admin ---------- */
function sha256(str) { // hash password (SHA-256, JavaScript murni, sama di semua perangkat)
  const b = unescape(encodeURIComponent(str)), K = [], H = []; let n = 2;
  while (K.length < 64) { let p = true; for (let d = 2; d * d <= n; d++) if (n % d === 0) { p = false; break }
    if (p) { if (H.length < 8) H.push(Math.floor(Math.pow(n, .5) % 1 * 4294967296) | 0); K.push(Math.floor(Math.pow(n, 1 / 3) % 1 * 4294967296) | 0) } n++ }
  const l = b.length, w = new Array((((l + 8) >> 6) + 1) * 16).fill(0), R = (x, c) => (x >>> c) | (x << (32 - c));
  for (let i = 0; i < l; i++) w[i >> 2] |= b.charCodeAt(i) << (24 - (i % 4) * 8);
  w[l >> 2] |= 0x80 << (24 - (l % 4) * 8); w[w.length - 1] = l * 8;
  for (let j = 0; j < w.length; j += 16) {
    const W = w.slice(j, j + 16); let [a, b2, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      if (i >= 16) { const x = W[i - 15], y = W[i - 2]; W[i] = (W[i - 16] + (R(x, 7) ^ R(x, 18) ^ (x >>> 3)) + W[i - 7] + (R(y, 17) ^ R(y, 19) ^ (y >>> 10))) | 0 }
      const t1 = (h + (R(e, 6) ^ R(e, 11) ^ R(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + W[i]) | 0, t2 = ((R(a, 2) ^ R(a, 13) ^ R(a, 22)) + ((a & b2) ^ (a & c) ^ (b2 & c))) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b2; b2 = a; a = (t1 + t2) | 0;
    }
    [a, b2, c, d, e, f, g, h].forEach((v, i) => H[i] = (H[i] + v) | 0);
  }
  return H.map(v => (v >>> 0).toString(16).padStart(8, '0')).join('');
}
const pwHash = (u, p) => sha256('pp1:' + u + ':' + p);
/* Login toleran: salah ketik yang umum di HP (spasi di awal/akhir dari autofill/keyboard, huruf pertama otomatis kapital,
   CapsLock) tidak lagi membuat login gagal. Berlaku untuk akun lama maupun baru. */
const normUser = t => String(t == null ? '' : t).normalize('NFKC').replace(/[\u200B-\u200D\uFEFF]/g, '').replace(/\s+/g, '').toLowerCase();
function pwVariants(p) {
  p = String(p == null ? '' : p).normalize('NFKC').replace(/[\u200B-\u200D\uFEFF]/g, '');
  const sw = x => x.replace(/[a-zA-Z]/g, c => c === c.toLowerCase() ? c.toUpperCase() : c.toLowerCase());
  const t = p.trim(), ns = p.replace(/\s+/g, '');
  const cap = x => x.charAt(0).toUpperCase() + x.slice(1), low1 = x => x.charAt(0).toLowerCase() + x.slice(1);
  const L = [p, t, ns, cap(t), low1(t), t.toLowerCase(), t.toUpperCase(), sw(t), cap(ns), low1(ns), ns.toLowerCase()];
  return [...new Set(L)].filter(Boolean);
}
const pwMatch = (a, u, p) => !!a && pwVariants(p).some(v => a.pass === pwHash(u, v));
// Akun khusus pemilik: role Owner (akses ke semua halaman), dibuat otomatis jika belum ada, tidak bisa dihapus / diganti rolenya lewat menu.
// Yang disimpan di sini hanya hash password awal; segera ganti password setelah login pertama (gembok > Admin & Akses > Reset password).
const SUPER = { username: 'rievvv__', name: 'ARIEF', pass: '3c98a7738fcda20074e51df572e6d78ca2fe7a29112dd25b6cb97f44c60d9fea' };
// Akun khusus kedua: role Dev (hak akses & fungsi sama persis seperti Owner). Dibuat otomatis, dilindungi (tidak bisa dihapus / diganti role & namanya lewat menu).
const DEV = { username: 'riev__', name: 'AII', pass: '765fc8d176c73d3b21ccec3a755a0b54a7dab2d62f97a30239eecf2e8908f38b' };
const SYS_ACC = [{ u: SUPER, role: 'Owner' }, { u: DEV, role: 'Dev' }]; // semua akun khusus
const isSys = u => SYS_ACC.some(x => x.u.username === u);
const SUPER_OLD = ['riev_']; // akun khusus versi sebelumnya: dihapus otomatis (passwordnya sudah tidak aman)
const withTimeout = (p, ms = 12000) => Promise.race([p, new Promise((_, no) => setTimeout(() => no({ code: 'timeout', message: 'server tidak merespon' }), ms))]);
async function adminGet(u) {
  if (db) { const s = await withTimeout(db.collection('admins').doc(u).get({ source: 'server' })); return s.exists ? s.data() : null }
  return store.get('pp_admins', {})[u] || null;
}
/* Akun baru SELALU disimpan di project Data LAMA (bukan Data BARU). Saat sedang di Data BARU, dipakai koneksi cadangan ke project LAMA. */
function projDb(name) { // koneksi ke project tertentu (project yang sedang aktif memakai koneksi utama)
  if (name === PROJ) return db;
  let a = firebase.apps.find(x => x.name === name);
  if (!a) { a = firebase.initializeApp(FIREBASE_PROJECTS[name], name); try { a.firestore().settings({ experimentalAutoDetectLongPolling: true, merge: true }) } catch (e) { } }
  return a.firestore();
}
const lamaDb = () => projDb('lama');
function switchToProj(name, m) { // pindah project dengan sesi login akun ini, lalu muat ulang
  try { localStorage.setItem('pp_session_' + name, JSON.stringify({ username: m.username, name: m.name, role: m.role, roles: m.roles })); localStorage.setItem('pp_proj', name) } catch (e) { return false }
  toast('Akun ada di Data ' + (name === 'lama' ? 'Lama' : 'Baru') + '. Memuat ulang...', 3000); setTimeout(() => location.reload(), 600); return true;
}
const switchToLama = m => switchToProj('lama', m);
async function adminCreate(rec, target) { // target: 'lama' (bawaan) atau 'baru' = project tempat akun disimpan
  target = target === 'baru' ? 'baru' : 'lama';
  if (db) { // tanpa transaction (transaction sering gagal di jaringan yang membatasi koneksi Firestore)
    const other = target === 'lama' ? 'baru' : 'lama', ref = projDb(target).collection('admins').doc(rec.username);
    if ((await withTimeout(ref.get({ source: 'server' }))).exists) throw new Error('exists');
    try { if ((await withTimeout(projDb(other).collection('admins').doc(rec.username).get({ source: 'server' }))).exists) throw new Error('exists') } catch (e) { if (e && e.message === 'exists') throw e } // jangan kembar dengan akun di project satunya (bila terjangkau)
    await withTimeout(ref.set(rec));
  } else {
    const a = store.get('pp_admins', {}); if (a[rec.username]) throw new Error('exists');
    a[rec.username] = rec; store.set('pp_admins', a); admins.push(rec);
  }
}
/* ---------- DATA SCANNER (khusus Owner & Packing) ---------- */
// Satu dokumen = satu hari (WIB), maksimal SC_CH baris. Data disimpan sebagai larik paralel r (resi), t (jam scan, ms), p (PIC), e (ekspedisi):
// hemat kuota tulis (puluhan ribu scan hanya jadi beberapa dokumen) dan sesuai aturan Firestore (larik bersarang tidak boleh).
const SC_CH = 4000, SC_STEP = 200, WIB_MS = 7 * 36e5;
const scT = t => new Date(t + WIB_MS).toISOString().slice(11, 19); // jam scan HH:MM:SS (WIB)
const scDtv = (s, end) => s ? Date.parse(s + (end ? ':59.999' : ':00') + '+07:00') : null; // tanggal+jam filter dibaca sebagai WIB
const scAll = () => {
  if (scCache) return scCache;
  const o = []; scans.forEach(d => { const r = d.r || [], t = d.t || [], p = d.p || [], e = d.e || []; for (let i = 0; i < r.length; i++) o.push({ resi: String(r[i]), ts: t[i], pic: p[i] || '', e: (window.djKirimOf && djKirimOf(String(r[i]))) || e[i] || '' }) }); // ekspedisi = Jasa Kirim di Data Penjualan (bila resi ada di sana)
  return scCache = o.sort((a, b) => b.ts - a.ts);
};
const SC_MON = { jan: 1, feb: 2, mar: 3, apr: 4, mei: 5, may: 5, jun: 6, jul: 7, agu: 8, aug: 8, ags: 8, sep: 9, okt: 10, oct: 10, nov: 11, des: 12, dec: 12 };
function scTs(v, defDay) { // nilai sel Excel / teks -> timestamp (ms), jam dibaca sebagai WIB; null jika tidak terbaca
  if (v instanceof Date) return isNaN(v) ? null : v.getTime();
  if (typeof v === 'number') {
    if (!isFinite(v) || v <= 0) return null;
    if (v < 1) return defDay ? Date.parse(defDay + 'T00:00:00+07:00') + Math.round(v * 86400) * 1000 : null; // hanya jam
    return Math.round((v - 25569) * 86400) * 1000 - WIB_MS;
  }
  const x = String(v == null ? '' : v).trim(); if (!x) return null;
  if (/^\d+(\.\d+)?$/.test(x) && +x > 1) return scTs(+x, defDay);
  const pm = /pm/i.test(x), am = /am/i.test(x);
  let y, mo, d, h = 0, mi = 0, se = 0, a;
  if ((a = x.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})(?:[T\s,]+(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?)?/))) { y = +a[1]; mo = +a[2]; d = +a[3]; h = +(a[4] || 0); mi = +(a[5] || 0); se = +(a[6] || 0) }
  else if ((a = x.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})(?:[T\s,]+(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?)?/))) { d = +a[1]; mo = +a[2]; y = +a[3]; h = +(a[4] || 0); mi = +(a[5] || 0); se = +(a[6] || 0) }
  else if ((a = x.match(/^(\d{1,2})[-\/\s.]+([A-Za-z]{3,9})\.?[-\/\s.,]+(\d{4})(?:[T\s,]+(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?)?/)) && SC_MON[a[2].slice(0, 3).toLowerCase()]) { d = +a[1]; mo = SC_MON[a[2].slice(0, 3).toLowerCase()]; y = +a[3]; h = +(a[4] || 0); mi = +(a[5] || 0); se = +(a[6] || 0) } // "27 Nov 2026 18:39" (nama bulan Indonesia / Inggris)
  else if ((a = x.match(/^(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?/))) { if (!defDay) return null; y = +defDay.slice(0, 4); mo = +defDay.slice(5, 7); d = +defDay.slice(8, 10); h = +a[1]; mi = +a[2]; se = +(a[3] || 0) }
  else return null;
  if (pm && h < 12) h += 12; if (am && h === 12) h = 0;
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || h > 23 || mi > 59 || se > 59) return null;
  return Date.UTC(y, mo - 1, d, h, mi, se) - WIB_MS;
}
const scResi = v => (typeof v === 'number' ? (Number.isInteger(v) ? v.toLocaleString('fullwide', { useGrouping: false }) : String(v)) : String(v == null ? '' : v)).replace(/[\s'"`]+/g, '').toUpperCase();
// ---- format Excel per ekspedisi: B/C/D = JNT, F/G/H = LAZADA, J/K/L = SPX, N/O/P = MIX / CARGO  (resi, jam scan, PIC) ----
const SC_EKS = [[1, 2, 3, 'JNT'], [5, 6, 7, 'LAZADA'], [9, 10, 11, 'SPX'], [13, 14, 15, 'MIX']];
const SC_EKH = ['JNT', 'LAZADA', 'SPX', 'MIX', 'CARGO'], SC_HDR = new Set(SC_EKH.concat(['NO', 'PIC', 'OPERATOR', 'C']));
const scPic = v => UN(v).replace(/\s*-\s*/g, '-'); // "YANA - RANI" / "YANA- RANI" -> "YANA-RANI"
const scDT = ts => dayWIB(ts).split('-').reverse().join('-') + ' ' + scT(ts);
const scEksOrd = e => { const i = SC_EKS.findIndex(x => x[3] === e); return i < 0 ? 99 : i };
const scCmp = (a, b) => scEksOrd(a.e) - scEksOrd(b.e) || (a.e || '').localeCompare(b.e || '') || (a.pic || '').localeCompare(b.pic || '') || a.ts - b.ts;
const scIsEks = rows => SC_EKS.filter(g => rows.slice(0, 3).some(r => SC_EKH.includes(UN(r[g[0]])))).length >= 2; // judul JNT / LAZADA / SPX / MIX ada di baris atas
const scIsNew = rows => rows.slice(0, 6).some(r => /resi/i.test(String(r[1] || '')) && /waktu|jam/i.test(String(r[2] || ''))); // format baru: A No., B No Resi, C Waktu Scan, D PIC, E Ekspedisi
const scIsLog = rows => rows.slice(0, 6).some(r => /^akun$/i.test(String(r[0] || '').trim()) && /aksi/i.test(String(r[3] || ''))); // format Activity Log: A Akun, B IP, C Modul, D Aksi, E Waktu
const scLogResi = v => { const m = String(v == null ? '' : v).match(/Pesanan:\s*([^\s,\]]+)/i); return m ? m[1] : '' }; // nomor setelah "Pesanan: "
function scParseSheet(rows, f, sh, defDay) { // satu sheet -> daftar baris mentah {f, sh, ln, e, resi, ts, pic, nt, bad, sd}
  const out = [], days = {}, lg = scIsLog(rows), nw = !lg && scIsNew(rows), eks = !lg && !nw && scIsEks(rows);
  const add = (ln, e, rr, rt, rp) => {
    const resi = scResi(rr), blankT = rt === '' || rt == null, ts = blankT ? null : scTs(rt, defDay);
    const it = { f, sh, ln, e, resi, ts, pic: scPic(rp), nt: false, bad: '', sd: '' };
    if (!resi) it.bad = 'Resi kosong';
    else if (blankT) it.nt = true;
    else if (ts === null) it.bad = 'Jam scan "' + String(rt).slice(0, 25) + '" tidak terbaca';
    if (ts !== null) { const d = dayWIB(ts); days[d] = (days[d] || 0) + 1 }
    out.push(it);
  };
  rows.forEach((r, i) => {
    const ln = i + 1;
    if (lg) { // Activity Log (baris dengan kata MEJA di kolom A dilewati): PIC = A, No. Resi = angka setelah "Pesanan: " di D, Waktu Scan = E, Ekspedisi dikosongkan (tampil "-")
      if (/^akun$/i.test(String(r[0] || '').trim())) return; // baris judul
      if (/MEJA/i.test(String(r[0] || ''))) return; // akun MEJA (mis. MEJA2@..., MEJA3@...) tidak ikut masuk hasil data
      if ((r[3] === '' || r[3] == null) && (r[4] === '' || r[4] == null)) return;
      add(ln, '', scLogResi(r[3]), r[4], r[0]);
    }
    else if (nw) {
      const rr = r[1], rt = r[2];
      if (typeof rr === 'string' && /resi/i.test(rr)) return; // baris judul
      if ((rr === '' || rr == null) && (rt === '' || rt == null)) return;
      add(ln, UN(r[4]), rr, rt, r[3]);
    }
    else if (eks) SC_EKS.forEach(([ci, ti, pi, name]) => {
      const rr = r[ci], rt = r[ti];
      if (rr === '' || rr == null) { if (rt !== '' && rt != null && scTs(rt, defDay) !== null) add(ln, name, rr, rt, r[pi]); return } // ada jam tapi resi kosong
      if (typeof rr === 'string' && SC_HDR.has(UN(rr))) return; // sel judul (JNT, LAZADA, SPX, MIX, CARGO, NO, PIC, ...)
      add(ln, name, rr, rt, r[pi]);
    });
    else { // file 3 kolom lama: A = Resi, B = Jam Scan, C = PIC (tanpa ekspedisi)
      if (i === 0 && scTs(r[1], defDay) === null) return;
      const rr = r[0], rt = r[1], rp = r[2];
      if ((rr === '' || rr == null) && (rt === '' || rt == null) && !String(rp == null ? '' : rp).trim()) return;
      add(ln, '', rr, rt, rp);
    }
  });
  const sd = Object.keys(days).sort((a, b) => days[b] - days[a])[0] || ''; // tanggal terbanyak di sheet ini
  out.forEach(it => it.sd = sd);
  return out;
}
const SCU = { items: [], res: null, opt: { notime: 'reject' }, saved: false, errs: [] };
let SC_NEW = new Set(); // kunci "ts|resi" data yang baru saja disimpan (disorot hijau di tabel)
function scEval() { // beri status tiap baris: new / multi (resi sama, jam beda) / dbdup / dup / bad
  const dbSeen = new Set(), dbResi = new Map();
  scAll().forEach(r => { dbSeen.add(r.resi + '|' + r.ts); const s = dbResi.get(r.resi); if (s) s.add(r.ts); else dbResi.set(r.resi, new Set([r.ts])) });
  const up = new Map(), upResi = new Map(), rows = [], n = { new: 0, multi: 0, dbdup: 0, dup: 0, bad: 0 };
  SCU.items.forEach(it => {
    const x = { it, ts: it.ts, st: '', note: '' };
    if (it.bad) { x.st = 'bad'; x.note = it.bad }
    else if (x.ts === null) {
      if (SCU.opt.notime === 'day' && it.sd) { x.ts = Date.parse(it.sd + 'T00:00:00+07:00'); x.note = 'Jam scan kosong, dicatat 00:00:00 pada tanggal sheet' }
      else { x.st = 'bad'; x.note = 'Jam scan kosong' }
    }
    if (!x.st) {
      const k = it.resi + '|' + x.ts;
      if (dbSeen.has(k)) { x.st = 'dbdup'; x.note = 'Sudah ada di database' }
      else if (up.has(k)) { const p = up.get(k); x.st = 'dup'; x.note = 'Sama dengan ' + p.f + ' · sheet ' + p.sh + ' baris ' + p.ln }
      else {
        up.set(k, it);
        const o = dbResi.get(it.resi), u = upResi.get(it.resi);
        if (o || u) { x.st = 'multi'; x.note = (x.note ? x.note + '. ' : '') + 'Resi sama sudah tercatat dengan jam scan lain' } else x.st = 'new';
        if (u) u.add(x.ts); else upResi.set(it.resi, new Set([x.ts]));
      }
    }
    n[x.st]++; rows.push(x);
  });
  SCU.res = { rows, n, total: rows.length };
}
/*SC-PURE-END*/
async function scEnsureDays(days) { // false bila data lama tidak bisa diambil (penyimpanan harus dibatalkan)
  const cut = db ? winCut('scans') : 0; if (!cut) return true;
  const need = [...new Set(days)].filter(d => d && Date.parse(d + 'T00:00:00+07:00') < cut); if (!need.length) return true;
  try {
    const got = await withTimeout(Promise.all(need.map(d => db.collection('scans').where('day', '==', d).get({ source: 'server' }))), 30000);
    scans = scans.filter(x => !need.includes(x.day)).concat(...got.map(s => s.docs.map(x => x.data()))); scCache = null; return true;
  } catch (e) { console.error('scans lama', e); return false }
}
function scPlan(rows) { // gabungkan baris baru ke dokumen per hari; hasilnya belum disimpan
  const by = {}; rows.forEach(r => { (by[dayWIB(r.ts)] = by[dayWIB(r.ts)] || []).push(r) });
  const docs = {}, ops = []; let added = 0, dup = 0;
  Object.keys(by).sort().forEach(day => {
    const old = scans.filter(d => d.day === day), cur = [], seen = new Set();
    old.forEach(d => (d.r || []).forEach((rs, i) => { const o = { resi: String(rs), ts: d.t[i], pic: (d.p || [])[i] || '', e: (d.e || [])[i] || '' }; cur.push(o); seen.add(o.resi + '|' + o.ts) }));
    const fresh = by[day].filter(r => { const k = r.resi + '|' + r.ts; if (seen.has(k)) { dup++; return false } seen.add(k); return true });
    if (!fresh.length) return;
    added += fresh.length;
    const all = cur.concat(fresh).sort((a, b) => a.ts - b.ts), nd = [];
    for (let i = 0, n = 0; i < all.length; i += SC_CH, n++) {
      const c = all.slice(i, i + SC_CH);
      nd.push({ id: 'sc_' + day + '_' + n, day, ts: c[0].ts, n: c.length, r: c.map(x => x.resi), t: c.map(x => x.ts), p: c.map(x => x.pic), e: c.map(x => x.e || ''), adm: me ? me.name : '' });
    }
    docs[day] = nd; nd.forEach(d => ops.push(['scans', 'set', d]));
    old.filter(d => !nd.some(x => x.id === d.id)).forEach(d => ops.push(['scans', 'del', d.id]));
  });
  return { docs, ops, added, dup };
}

/* ---- upload: baca semua file & sheet -> laporan status -> simpan ---- */
function scReset() { SCU.items = []; SCU.res = null; SCU.saved = false; SCU.errs = []; SC_NEW = new Set(); $('#scNoTime').disabled = false; scRep() }
const SC_EKN = 'CARGO|GTL|JNE|J&T|LEX|SPX|JNT|LAZADA|MIX|ANTERAJA|SICEPAT|NINJA|IDE|WAHANA';
async function scReadPdf(file) { // PDF -> baris [No., Resi, Waktu, PIC, Ekspedisi]
  if (!window.pdfjsLib) throw new Error('pdf.js tidak dimuat');
  try { pdfjsLib.GlobalWorkerOptions.workerSrc = MG_WORKER } catch (e) {}
  const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const rows = [['No.', 'No. Resi', 'Waktu Scan', 'PIC', 'Ekspedisi']], re = /^(\d+)\s+(.+?)\s*(\d{2}\/\d{2}\/\d{4})\s+(\d{1,2}:\d{2}:\d{2})\s+(.*)$/, ek = new RegExp('^(.*?)\\s+(' + SC_EKN + ')(?:\\s|$)', 'i');
  for (let p = 1; p <= pdf.numPages; p++) {
    const tc = await (await pdf.getPage(p)).getTextContent(), ls = [];
    tc.items.forEach(it => { if (!String(it.str).trim()) return; const y = it.transform[5], x = it.transform[4]; let l = ls.find(q => Math.abs(q.y - y) <= 2.5); if (!l) ls.push(l = { y, a: [] }); l.a.push({ x, s: it.str }) });
    ls.sort((a, b) => b.y - a.y).forEach(l => {
      const line = l.a.sort((a, b) => a.x - b.x).map(o => o.s.trim()).join(' ').replace(/\s+/g, ' ').trim(), m = line.match(re); if (!m) return;
      const k = m[5].match(ek);
      rows.push([m[1], m[2].replace(/\s+/g, ''), m[3] + ' ' + m[4], k ? k[1].trim() : m[5].trim(), k ? k[2].toUpperCase() : '']);
    });
  }
  return rows;
}
async function scFiles(files) {
  if (!can('sc')) return;
  files = files.filter(f => /\.(xlsx|xls|csv|pdf)$/i.test(f.name)); if (!files.length) return msg('#scMsg', 'Gunakan file PDF atau Excel (.xlsx / .xls / .csv).');
  if (!window.XLSX) return msg('#scMsg', 'Library Excel gagal dimuat. Pastikan terhubung ke internet.');
  if (SCU.saved) scReset(); // laporan sebelumnya sudah disimpan: mulai laporan baru
  const defDay = $('#scDefD').value || dayWIB(Date.now()); let k = 0;
  for (const f of files) {
    msg('#scMsg', 'Membaca ' + f.name + ' (' + (++k) + '/' + files.length + ')...', true);
    await new Promise(r => setTimeout(r, 30)); // beri kesempatan layar menampilkan pesan
    try {
      if (/\.pdf$/i.test(f.name)) { for (const it of scParseSheet(await scReadPdf(f), f.name, 'PDF', defDay)) SCU.items.push(it); continue }
      const wb = XLSX.read(await f.arrayBuffer(), { type: 'array' });
      wb.SheetNames.forEach(sh => {
        const rows = XLSX.utils.sheet_to_json(wb.Sheets[sh], { header: 1, raw: true, defval: '' });
        for (const it of scParseSheet(rows, f.name, sh, defDay)) SCU.items.push(it);
      });
    } catch (err) { console.error(err); SCU.errs.push(f.name + ': file tidak bisa dibaca') }
  }
  if (!SCU.items.length) { scRep(); return msg('#scMsg', 'Tidak ada baris data yang terbaca.' + (SCU.errs.length ? ' ' + SCU.errs.join('; ') : '')) }
  if (!(await scEnsureDays(SCU.items.map(i => i.ts !== null ? dayWIB(i.ts) : i.sd)))) { SCU.items = []; return msg('#scMsg', 'Data scan lama tidak bisa diambil dari server. Periksa internet lalu upload lagi.') }
  scEval(); scRep();
  const n = SCU.res.n;
  msg('#scMsg', 'Selesai membaca: ' + NF(SCU.res.total) + ' baris. Siap disimpan ' + NF(n.new + n.multi) + ', double ' + NF(n.dbdup + n.dup) + ', ditolak ' + NF(n.bad) + '. Periksa laporan di bawah, lalu klik "Simpan".', true);
}
const scKpi = (l, v, s, t) => `<div class="kc ${t || ''}"><span>${l}</span><b>${v}</b><small>${s || ''}</small></div>`;
function scRep() {
  const box = $('#scRep'); if (!SCU.items.length || !SCU.res) { box.innerHTML = SCU.errs.length ? '<div class="msg">' + esc(SCU.errs.join('; ')) + '</div>' : ''; return }
  const R = SCU.res, n = R.n, ok = n.new + n.multi, sv = SCU.saved, rows = R.rows, isOk = x => x.st === 'new' || x.st === 'multi', isDup = x => x.st === 'dbdup' || x.st === 'dup';
  const bad = rows.filter(x => x.st === 'bad'), jk = bad.filter(x => x.note === 'Jam scan kosong').length, nt = rows.filter(x => isOk(x) && x.it.nt).length;
  const okL = sv ? 'Berhasil disimpan' : 'Siap disimpan';
  let h = `<div class="mgk">${scKpi('Baris terbaca', NF(R.total), NF(uniq(SCU.items.map(i => i.f + '|' + i.sh))) + ' sheet')}${scKpi(okL, NF(ok), sv ? '✓ tersimpan di Data Scanner' + (nt ? ' · ' + NF(nt) + ' tanpa jam (00:00:00)' : '') : 'belum disimpan' + (nt ? ' · ' + NF(nt) + ' tanpa jam (00:00:00)' : ''), 'ok')}${scKpi('Double dilewati', NF(n.dbdup + n.dup), NF(n.dbdup) + ' sudah ada di database · ' + NF(n.dup) + ' dobel antar file / sheet', n.dbdup + n.dup ? 'mid' : 'ok')}${scKpi('Resi sama, jam beda', NF(n.multi), 'tetap disimpan, mohon dicek', n.multi ? 'mid' : 'ok')}${scKpi('Ditolak', NF(n.bad), jk ? NF(jk) + ' jam scan kosong' + (bad.length - jk ? ' · ' + NF(bad.length - jk) + ' lainnya' : '') : bad.length ? 'resi / jam tidak terbaca' : 'tidak ada', n.bad ? 'bad' : 'ok')}</div>`;
  // ringkasan Ekspedisi -> PIC
  const eg = {}; rows.forEach(x => {
    const e = x.it.e || '-', p = x.it.pic || '-', g = eg[e] = eg[e] || { n: 0, ok: 0, dup: 0, bad: 0, p: {} }, o = g.p[p] = g.p[p] || { n: 0, ok: 0, dup: 0, bad: 0 };
    [g, o].forEach(a => { a.n++; if (isOk(x)) a.ok++; else if (isDup(x)) a.dup++; else a.bad++ });
  });
  const cell = a => `<td>${NF(a.n)}</td><td><b>${NF(a.ok)}</b></td><td>${a.dup ? '<span class="tag ed">' + NF(a.dup) + '</span>' : '0'}</td><td>${a.bad ? '<span class="tag del">' + NF(a.bad) + '</span>' : '0'}</td>`;
  h += `<h4>Ringkasan per Ekspedisi &amp; PIC</h4><div class="tw"><table style="min-width:520px"><thead><tr><th>Ekspedisi / PIC</th><th>Terbaca</th><th>${okL}</th><th>Double</th><th>Ditolak</th></tr></thead><tbody>` +
    Object.keys(eg).sort((a, b) => scEksOrd(a) - scEksOrd(b) || a.localeCompare(b)).map(e => `<tr class="scg"><td>${esc(e)}</td>${cell(eg[e])}</tr>` + Object.keys(eg[e].p).sort((a, b) => a.localeCompare(b)).map(p => `<tr class="scr"><td>${esc(p)}</td>${cell(eg[e].p[p])}</tr>`).join('')).join('') + '</tbody></table></div>';
  // per file / sheet
  const sg = {}; rows.forEach(x => { const k = x.it.f + ' · sheet ' + x.it.sh, o = sg[k] = sg[k] || { n: 0, ok: 0, dup: 0, bad: 0 }; o.n++; if (isOk(x)) o.ok++; else if (isDup(x)) o.dup++; else o.bad++ });
  h += `<details style="margin-top:10px"><summary>Per file &amp; sheet (${NF(Object.keys(sg).length)})</summary><div class="tw"><table style="min-width:520px"><thead><tr><th>File · Sheet</th><th>Terbaca</th><th>${okL}</th><th>Double</th><th>Ditolak</th></tr></thead><tbody>${Object.keys(sg).map(k => `<tr><td>${esc(k)}</td>${cell(sg[k])}</tr>`).join('')}</tbody></table></div></details>`;
  // daftar baris bermasalah
  const line = x => `<div class="mgbad">${esc(x.it.e || '-')} · <b>${esc(x.it.resi || '(kosong)')}</b> · ${x.ts == null ? '-' : scDT(x.ts)} · ${esc(x.it.pic || '-')}<small>${esc(x.note)} (${esc(x.it.f)} · sheet ${esc(x.it.sh)} baris ${x.it.ln})</small></div>`;
  const lst = (a, t) => a.length ? `<details style="margin-top:8px"><summary>${t} (${NF(a.length)})</summary>${a.slice(0, 60).map(line).join('')}${a.length > 60 ? '<p class="hint">+ ' + NF(a.length - 60) + ' baris lain.</p>' : ''}</details>` : '';
  h += lst(rows.filter(x => x.st === 'dbdup'), 'Double: sudah ada di database') + lst(rows.filter(x => x.st === 'dup'), 'Double: sama dengan baris lain di file / sheet') + lst(rows.filter(x => x.st === 'multi'), 'Resi sama, jam scan beda (tetap disimpan)') + lst(bad, 'Ditolak');
  h += `<div class="scx">${sv ? '<button class="btn ghost" data-scclr type="button">Tutup laporan</button>' : `<button class="btn" data-scsave type="button"${ok ? '' : ' disabled'}>Simpan ${NF(ok)} data</button><button class="btn ghost" data-scclr type="button">Batal / kosongkan</button>`}</div>`;
  box.innerHTML = `<div class="mgrep" style="margin-top:14px">${h}</div>`;
}
let scSaving = false;
async function scSave() {
  if (!can('sc') || !SCU.res || SCU.saved) return;
  const rows = SCU.res.rows.filter(x => x.st === 'new' || x.st === 'multi').map(x => ({ resi: x.it.resi, ts: x.ts, pic: x.it.pic, e: x.it.e }));
  if (!rows.length) return msg('#scMsg', 'Tidak ada data baru yang bisa disimpan.');
  if (scSaving) return; scSaving = true;
  const ready = await scEnsureDays(rows.map(r => dayWIB(r.ts))); scSaving = false;
  if (!ready) return msg('#scMsg', 'Data scan lama tidak bisa diambil dari server, jadi belum disimpan. Periksa internet lalu coba lagi.');
  if (SCU.saved) return;
  const P = scPlan(rows), before = scans;
  if (!P.added) return msg('#scMsg', 'Tidak ada data baru yang bisa disimpan (semua sudah ada).');
  scans = scans.filter(d => !(d.day in P.docs)).concat(...Object.values(P.docs)); scCache = null;
  if (!commit(P.ops)) { scans = before; scCache = null; return msg('#scMsg', 'Penyimpanan penuh.') }
  SC_NEW = new Set(rows.map(r => r.ts + '|' + r.resi)); SCU.saved = true; $('#scNoTime').disabled = true;
  scRep(); renderSc();
  msg('#scMsg', '✓ ' + NF(P.added) + ' data scan berhasil disimpan ke menu Data Scanner' + (rows.length > P.added ? ' (' + NF(rows.length - P.added) + ' dilewati karena sudah ada)' : '') + '. Baris baru disorot hijau di tabel Data Scanner.', true);
}
$$('[data-scpick]').forEach(b => b.onclick = () => $('#scFile').click());
$('#scFile').onchange = e => { const f = [...e.target.files]; e.target.value = ''; scFiles(f) };
$('#scDrop').addEventListener('dragover', e => { e.preventDefault(); $('#scDrop').classList.add('over') });
$('#scDrop').addEventListener('dragleave', () => $('#scDrop').classList.remove('over'));
$('#scDrop').addEventListener('drop', e => { e.preventDefault(); $('#scDrop').classList.remove('over'); scFiles([...e.dataTransfer.files]) });
$('#scNoTime').onchange = e => { SCU.opt.notime = e.target.value; if (SCU.items.length && !SCU.saved) { scEval(); scRep() } };
$('#scRep').addEventListener('click', e => {
  if (e.target.closest('[data-scsave]')) return scSave();
  if (e.target.closest('[data-scclr]')) { const was = SCU.saved; scReset(); msg('#scMsg', ''); if (was) renderSc() }
});

/* ---- edit & hapus satu baris ---- */
// identitas baris = jam scan (ms) + resi; unik karena resi + jam yang sama selalu dianggap double
const scSplitK = k => { const p = k.indexOf('|'); return [+k.slice(0, p), k.slice(p + 1)] };
function scLoc(ts, resi) { for (const d of scans) { const r = d.r || [], t = d.t || []; for (let i = 0; i < r.length; i++) if (t[i] === ts && String(r[i]) === resi) return { d, i } } return null }
function scNorm(d) { const r = (d.r || []).slice(), n = r.length, pad = a => Array.from({ length: n }, (_, i) => (a || [])[i] == null ? '' : a[i]); return Object.assign({}, d, { r, t: (d.t || []).slice(), p: pad(d.p), e: pad(d.e), n }) }
function scRemoveFrom(d, i) { const c = scNorm(d); ['r', 't', 'p', 'e'].forEach(k => c[k].splice(i, 1)); c.n = c.r.length; if (!c.n) return null; c.ts = Math.min.apply(null, c.t); return c }
function scEditRow(ts0, resi0, nw) { // mengembalikan teks galat, atau '' jika berhasil
  const loc = scLoc(ts0, resi0); if (!loc) return 'Data tidak ditemukan (mungkin sudah diubah atau dihapus).';
  if ((nw.resi !== resi0 || nw.ts !== ts0) && scLoc(nw.ts, nw.resi)) return 'Sudah ada data dengan resi dan jam scan yang sama.';
  const before = scans, day0 = loc.d.day, day1 = dayWIB(nw.ts), ops = []; let next = scans.slice();
  if (day0 === day1) { // tanggal tetap: ubah di dokumen yang sama
    const c = scNorm(loc.d); c.r[loc.i] = nw.resi; c.t[loc.i] = nw.ts; c.p[loc.i] = nw.pic; c.e[loc.i] = nw.e; c.ts = Math.min.apply(null, c.t);
    next = next.map(x => x === loc.d ? c : x); ops.push(['scans', 'set', c]);
  } else { // pindah tanggal: keluarkan dari dokumen lama, masukkan ke dokumen hari baru
    const c = scRemoveFrom(loc.d, loc.i); next = next.filter(x => x !== loc.d);
    if (c) { next.push(c); ops.push(['scans', 'set', c]) } else ops.push(['scans', 'del', loc.d.id]);
    const ix = x => +String(x.id).split('_').pop() || 0, tg = next.filter(x => x.day === day1).sort((a, b) => ix(a) - ix(b)), last = tg[tg.length - 1];
    if (last && (last.r || []).length < SC_CH) { const z = scNorm(last); z.r.push(nw.resi); z.t.push(nw.ts); z.p.push(nw.pic); z.e.push(nw.e); z.n = z.r.length; z.ts = Math.min.apply(null, z.t); next = next.map(x => x === last ? z : x); ops.push(['scans', 'set', z]) }
    else { const z = { id: 'sc_' + day1 + '_' + (tg.length ? ix(last) + 1 : 0), day: day1, ts: nw.ts, n: 1, r: [nw.resi], t: [nw.ts], p: [nw.pic], e: [nw.e], adm: me ? me.name : '' }; next.push(z); ops.push(['scans', 'set', z]) }
  }
  scans = next; scCache = null;
  if (!commit(ops)) { scans = before; scCache = null; return 'Penyimpanan penuh.' }
  return '';
}
function scDelRow(ts, resi) {
  const loc = scLoc(ts, resi); if (!loc) return false;
  const c = scRemoveFrom(loc.d, loc.i), before = scans;
  scans = scans.filter(x => x !== loc.d).concat(c ? [c] : []); scCache = null;
  if (!commit([c ? ['scans', 'set', c] : ['scans', 'del', loc.d.id]])) { scans = before; scCache = null; return false }
  return true;
}
function scDelMany(keys) { // hapus banyak baris sekaligus (keys = Set "ts|resi"); mengembalikan jumlah yang terhapus, -1 jika gagal
  const before = scans, ops = []; let n = 0;
  const next = scans.map(d => {
    const r = d.r || [], t = d.t || [], idx = []; for (let i = 0; i < r.length; i++) if (keys.has(t[i] + '|' + String(r[i]))) idx.push(i);
    if (!idx.length) return d;
    n += idx.length; const c = scNorm(d);
    for (let j = idx.length - 1; j >= 0; j--) ['r', 't', 'p', 'e'].forEach(k => c[k].splice(idx[j], 1));
    c.n = c.r.length;
    if (!c.n) { ops.push(['scans', 'del', d.id]); return null }
    c.ts = Math.min.apply(null, c.t); ops.push(['scans', 'set', c]); return c;
  }).filter(Boolean);
  if (!n) return 0;
  scans = next; scCache = null;
  if (!commit(ops)) { scans = before; scCache = null; return -1 }
  return n;
}
let scEdK = null;
function scOpenEdit(ts, resi) {
  const loc = scLoc(ts, resi); if (!loc) return alert('Data tidak ditemukan. Mungkin sudah diubah atau dihapus.');
  scEdK = { ts, resi };
  $('#scEResi').value = resi; $('#scED').value = dayWIB(ts); $('#scET').value = scT(ts); $('#scEE').value = (loc.d.e || [])[loc.i] || ''; $('#scEP').value = (loc.d.p || [])[loc.i] || '';
  msg('#scEMsg', ''); $('#scmdl').hidden = false; $('#scEResi').focus();
}
$('#scET').addEventListener('input', e => { const d = e.target.value.replace(/\D/g, '').slice(0, 6); e.target.value = d.length > 4 ? d.slice(0, 2) + ':' + d.slice(2, 4) + ':' + d.slice(4) : d.length > 2 ? d.slice(0, 2) + ':' + d.slice(2) : d });
$('#scECancel').onclick = () => { $('#scmdl').hidden = true; scEdK = null };
$('#scmdl').addEventListener('mousedown', e => { if (e.target === $('#scmdl')) { $('#scmdl').hidden = true; scEdK = null } });
$('#scEOk').onclick = async () => {
  if (!scEdK) return;
  const resi = scResi($('#scEResi').value), d = $('#scED').value, t = $('#scET').value.trim(), e = UN($('#scEE').value), pic = scPic($('#scEP').value);
  if (!resi) return msg('#scEMsg', 'No Resi wajib diisi.');
  if (!d) return msg('#scEMsg', 'Pilih tanggal scan.');
  const m = t.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/); if (!m || +m[1] > 23 || +m[2] > 59 || +(m[3] || 0) > 59) return msg('#scEMsg', 'Jam scan harus format 24 jam HH:MM:SS, mis. 14:30:05.');
  const ts = scTs(d + ' ' + m[1] + ':' + m[2] + ':' + (m[3] || '00')); if (ts === null) return msg('#scEMsg', 'Tanggal / jam scan tidak valid.');
  const k = scEdK; if (!(await scEnsureDays([dayWIB(ts)]))) return msg('#scEMsg', 'Data tanggal itu tidak bisa diambil dari server. Coba lagi.');
  if (scEdK !== k) return;
  const er = scEditRow(k.ts, k.resi, { resi, ts, pic, e }); if (er) return msg('#scEMsg', er);
  SC_NEW.delete(scEdK.ts + '|' + scEdK.resi); $('#scmdl').hidden = true; scEdK = null; renderSc(); msg('#scMsg', 'Data scan berhasil diperbarui.', true);
};
[$('#scEResi'), $('#scED'), $('#scET'), $('#scEE'), $('#scEP')].forEach(x => x.addEventListener('keydown', e => { if (e.key === 'Enter') $('#scEOk').click() }));


/* ---------- SCAN (Packing): scan Barcode / QR -> masuk Data Scanner ---------- */
let snSetK = null, snSet = null;
function scHas(resi) { // resi sudah ada di Data Scanner (siapa pun yang menyimpan)?
  if (snSetK !== scans) { snSet = new Set(); scans.forEach(d => (d.r || []).forEach(x => snSet.add(String(x)))); snSetK = scans }
  return snSet.has(resi);
}
function scAddOne(resi, ts, pic, e) {
  const before = scans, day = dayWIB(ts), ix = x => +String(x.id).split('_').pop() || 0, tg = scans.filter(x => x.day === day).sort((a, b) => ix(a) - ix(b)), last = tg[tg.length - 1];
  let z, next;
  if (last && (last.r || []).length < SC_CH) { z = scNorm(last); z.r.push(resi); z.t.push(ts); z.p.push(pic); z.e.push(e); z.n = z.r.length; z.ts = Math.min.apply(null, z.t); next = scans.map(x => x === last ? z : x) }
  else { z = { id: 'sc_' + day + '_' + (tg.length ? ix(last) + 1 : 0), day, ts, n: 1, r: [resi], t: [ts], p: [pic], e: [e], adm: me ? me.name : '' }; next = scans.concat([z]) }
  scans = next; scCache = null;
  if (!commit([['scans', 'set', z]])) { scans = before; scCache = null; return false }
  return true;
}
let snBeepC = null;
function snTone(f, t0, dur, type) { const c = snBeepC, o = c.createOscillator(), g = c.createGain(), t = c.currentTime + t0; o.type = type; o.frequency.value = f; o.connect(g); g.connect(c.destination); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(.4, t + .01); g.gain.setValueAtTime(.4, t + dur - .02); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.start(t); o.stop(t + dur + .02) }
function snBeep(bad) { // berhasil: "pip" pendek nada tinggi; gagal / duplikat: "tetot" dua nada rendah
  try {
    snBeepC = snBeepC || new (window.AudioContext || window.webkitAudioContext)(); if (snBeepC.state === 'suspended') snBeepC.resume();
    if (bad) { snTone(330, 0, .16, 'square'); snTone(220, .2, .32, 'square'); if (navigator.vibrate) navigator.vibrate([120, 80, 220]) }
    else snTone(1500, 0, .11, 'sine');
  } catch (e) {}
}
function snSubmit(raw) {
  const inp = $('#snIn'), resi = scResi(raw);
  const fail = t => { msg('#snMsg', t); $('#snMsg').classList.add('bad'); snBeep(true); inp.value = ''; inp.focus() };
  if (!resi) return;
  if (!me) return fail('Masuk dengan akun terlebih dulu agar hasil scan tercatat atas nama Anda.');
  if (scHas(resi)) { if (window.snInfo) snInfo(resi, true); return fail('Barcode dan QR ini telah ada, harap scan Barcode atau QR yang lain') }
  const ts = Date.now();
  if (!scAddOne(resi, ts, scPic(me.name), '')) return fail('Penyimpanan penuh, data tidak tersimpan.');
  $('#snMsg').classList.remove('bad'); msg('#snMsg', '✓ ' + resi + ' tersimpan.', true); snBeep(false); if (window.snInfo) snInfo(resi, false);
  inp.value = ''; inp.focus(); renderSn(); if ($('#sc').classList.contains('on')) renderSc();
}
function renderSn() {
  const el = $('#snList'); if (!el) return;
  const today = dayWIB(Date.now()), pic = me ? scPic(me.name) : null;
  const L = pic === null ? [] : scAll().filter(r => r.pic === pic && dayWIB(r.ts) === today);
  if (!L.length) { el.innerHTML = '<div class="empty">Belum ada hasil scan Anda hari ini.</div>'; return }
  el.innerHTML = '<div class="dayh">Hari ini <span class="tag">' + NF(L.length) + ' data</span></div><div class="tw"><table style="min-width:420px"><thead><tr><th>No</th><th>No Resi</th><th>Waktu Scan</th><th>PIC</th></tr></thead><tbody>' +
    L.slice(0, 500).map((r, i) => `<tr><td>${L.length - i}</td><td><b>${esc(r.resi)}</b></td><td class="nw">${scDT(r.ts)}</td><td>${esc(r.pic || '-')}</td></tr>`).join('') + '</tbody></table></div>' + (L.length > 500 ? '<p class="hint">Menampilkan 500 terbaru. Selengkapnya ada di Data Scanner.</p>' : '');
}
$('#snIn').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); snSubmit($('#snIn').value) } });
// kamera (butuh BarcodeDetector: Chrome / Edge / Android)
let snStream = null, snTimer = null;
function snCamStop() { clearInterval(snTimer); snTimer = null; if (snStream) snStream.getTracks().forEach(t => t.stop()); snStream = null; const v = $('#snVid'); if (v) v.srcObject = null; $('#snCamBox').hidden = true; $('#snCam').hidden = false }
$('#snCam').onclick = async () => {
  try { snBeepC = snBeepC || new (window.AudioContext || window.webkitAudioContext)(); if (snBeepC.state === 'suspended') snBeepC.resume() } catch (e) {} // izinkan suara (harus dari ketukan)
  if (!('BarcodeDetector' in window) || !navigator.mediaDevices) return msg('#snMsg', 'Browser ini belum mendukung scan lewat kamera. Pakai Chrome (Android / komputer) atau alat scanner.');
  if (snStream) return;
  try {
    const det = new BarcodeDetector(), v = $('#snVid'); let busy = false, lastV = '', lastT = 0;
    snStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', aspectRatio: 1 } }); v.srcObject = snStream; await v.play();
    $('#snCamBox').hidden = false; $('#snCam').hidden = true; $('#snMsg').classList.remove('bad'); msg('#snMsg', 'Arahkan kamera ke Barcode / QR.');
    snTimer = setInterval(async () => {
      if (busy) return; busy = true;
      try { const r = await det.detect(v); if (r.length) { const val = r[0].rawValue, n = Date.now(); if (val !== lastV || n - lastT > 2500) { lastV = val; lastT = n; snSubmit(val) } } } catch (e) {}
      busy = false;
    }, 250);
  } catch (e) { snCamStop(); msg('#snMsg', 'Kamera tidak bisa dibuka. Izinkan akses kamera atau pakai alat scanner.') }
};
$('#snCamStop').onclick = snCamStop;
/* ---- tampilan tabel ---- */
const SCF = ['#scFromD', '#scFromT', '#scToD', '#scToT', '#scPic', '#scEks', '#scQ', '#scDup'];
function scFiltered() {
  const dm = scDupMap(), dup = $('#scDup').value;
  const f = scDtv(dtVal('#scFrom')), t = scDtv(dtVal('#scTo', true), true), pic = $('#scPic').value, eks = $('#scEks').value, toks = $('#scQ').value.trim().toUpperCase().split(/[\s,;]+/).filter(Boolean);
  return scAll().filter(r => (f === null || r.ts >= f) && (t === null || r.ts <= t) && (!pic || r.pic === pic) && (!eks || r.e === eks) && (!toks.length || toks.some(k => r.resi.includes(k))) && (!dup || (dup === 'd' ? dm.get(r.resi) > 1 : dm.get(r.resi) === 1)));
}
const scDupN = L => { const dm = scDupMap(), s = new Set(); L.forEach(r => { if (dm.get(r.resi) > 1) s.add(r.resi) }); return s.size };
const sumSc = L => sumBar([stag('Total scan', NF(L.length)), stag('Resi double', NF(scDupN(L)), scDupN(L) ? 'ed' : '')]);
let scDupC = null, scDupK = null;
function scDupTag(L) { const dm = scDupMap(), s = new Set(); L.forEach(r => { if (dm.get(r.resi) > 1) s.add(r.resi) }); return s.size ? ' <span class="tag ed">' + NF(s.size) + ' resi double</span>' : ' <span class="tag">0 resi double</span>' }
function scDupMap() { const a = scAll(); if (scDupK === a && scDupC) return scDupC; const m = new Map(); a.forEach(r => m.set(r.resi, (m.get(r.resi) || 0) + 1)); scDupK = a; return scDupC = m }
function scTbl(list) {
  const dm = scDupMap();
  const day = dayWIB(list[0].ts), lim = scLim[day] || SC_STEP, rest = list.length - lim, grp = $('#scSort').value !== 'time' && $('#scDup').value !== 'd';
  const L = grp ? list.slice().sort(scCmp) : $('#scDup').value === 'd' ? list.slice().sort((a, b) => a.resi < b.resi ? -1 : a.resi > b.resi ? 1 : a.ts - b.ts) : list, cnt = {}; let last = null, no = 0, rows = '';
  if (grp) L.forEach(r => { const k = (r.e || '-') + '|' + (r.pic || '-'); cnt[k] = (cnt[k] || 0) + 1 });
  L.slice(0, lim).forEach((r, i) => {
    if (grp) { const k = (r.e || '-') + '|' + (r.pic || '-'); if (k !== last) { last = k; no = 0; rows += `<tr class="scg"><td colspan="5">${esc(r.e || '-')} <span class="tag">PIC: ${esc(r.pic || '-')}</span> <span class="tag">${NF(cnt[k])} data</span></td><td class="nw" style="text-align:right"><button class="btn ghost sm dng" type="button" data-scdpic="${day}" data-e="${esc(r.e || '')}" data-p="${esc(r.pic || '')}">Hapus</button></td></tr>` } }
    no = grp ? no + 1 : i + 1;
    const k = r.ts + '|' + r.resi, nw = SC_NEW.has(k);
    const dn = dm.get(r.resi) || 1;
    rows += `<tr${nw ? ' class="mgfill"' : dn > 1 ? ' class="scdup"' : ''}><td>${no}</td><td><b>${esc(r.resi)}</b>${nw ? ' <span class="tag in">Baru</span>' : ''}${dn > 1 ? ' <span class="tag ed" title="No. Resi ini muncul ' + dn + ' kali di Data Scanner">Double ' + dn + 'x</span>' : ''}</td><td class="nw">${scDT(r.ts)}</td><td>${esc(r.pic || '-')}</td><td>${esc(r.e || '-')}</td><td class="nw"><button class="btn ghost sm" type="button" data-scedit="${esc(k)}">Edit</button> <button class="btn ghost sm dng" type="button" data-scrd="${esc(k)}">Hapus</button></td></tr>`;
  });
  return `<div class="sch"><button class="btn ghost sm" data-scdel="${day}" type="button">Hapus semua data tanggal ini</button></div><div class="tw"><table style="min-width:720px"><thead><tr><th>No</th><th>No Resi</th><th>Waktu Scan</th><th>PIC</th><th>Ekspedisi</th><th>Aksi</th></tr></thead><tbody>${rows}</tbody></table></div>` +
    (rest > 0 ? `<div class="sch"><button class="btn ghost sm" data-scmore="${day}" type="button">Tampilkan ${Math.min(SC_STEP, rest)} lagi</button><button class="btn ghost sm" data-scmore="${day}" data-all="1" type="button">Tampilkan semua (${NF(rest)} tersisa)</button></div>` : '');
}
function renderSc() {
  const all0 = scAll(), picSel = $('#scPic'), pv = picSel.value, pics = [...new Set(all0.map(r => r.pic).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  picSel.innerHTML = '<option value="">Semua</option>' + pics.map(x => `<option>${esc(x)}</option>`).join(''); picSel.value = pics.includes(pv) ? pv : '';
  const eksSel = $('#scEks'), ev = eksSel.value, eks = [...new Set(all0.map(r => r.e).filter(Boolean))].sort((a, b) => scEksOrd(a) - scEksOrd(b) || a.localeCompare(b));
  eksSel.innerHTML = '<option value="">Semua</option>' + eks.map(x => `<option>${esc(x)}</option>`).join(''); eksSel.value = eks.includes(ev) ? ev : '';
  $('#scEL').innerHTML = SC_EKS.map(g => g[3]).concat(eks.filter(x => !SC_EKS.some(g => g[3] === x))).map(x => `<option value="${esc(x)}">`).join('');
  $('#scPL').innerHTML = pics.map(x => `<option value="${esc(x)}">`).join('');
  const all = scFiltered(), today = dayWIB(Date.now()), filt = SCF.some(x => $(x).value), g = {};
  const tr = all.filter(r => dayWIB(r.ts) === today), hr = all.filter(r => dayWIB(r.ts) !== today);
  hr.forEach(r => { const d = dayWIB(r.ts), y = d.slice(0, 4), m = d.slice(5, 7); ((g[y] = g[y] || {})[m] = g[y][m] || []).push(r) });
  const isOpen = (k, dflt) => k in openState ? openState[k] : (filt || dflt);
  let html = sumSc(all) + '<div class="dayh">Hari ini <span class="tag">' + NF(tr.length) + ' data</span>' + scDupTag(tr) + '</div>' + (tr.length ? scTbl(tr) : '<div class="empty">' + (all0.length && filt ? 'Tidak ada data hari ini yang cocok dengan filter.' : 'Belum ada data scan hari ini.') + '</div>');
  if (hr.length) {
    html += '<div class="dayh" style="margin-top:24px">Riwayat <span class="tag">' + NF(hr.length) + ' data</span></div>' + Object.keys(g).sort().reverse().map(y => {
      const ms = Object.keys(g[y]).sort().reverse(), cnt = ms.reduce((n, m) => n + g[y][m].length, 0), ky = 'sy' + y;
      return `<details class="yr" data-k="${ky}" ${isOpen(ky, y === today.slice(0, 4)) ? 'open' : ''}><summary>${y} <span class="tag">${NF(cnt)} data</span></summary>` +
        ms.map(m => { const km = 'sm' + y + m; return `<details class="mo" data-k="${km}" ${isOpen(km, false) ? 'open' : ''}><summary>${BLN[+m - 1]} ${y} <span class="tag">${NF(g[y][m].length)} data</span></summary>${dayBlocks(g[y][m], dayWIB, 'sd', isOpen, d => false, scTbl, scDupTag)}</details>` }).join('') + '</details>';
    }).join('');
  } else if (!tr.length && !all.length && all0.length) html += '<div class="empty">Tidak ada data yang cocok dengan filter / pencarian.</div>';
  if (!all0.length) html += '<div class="empty">Belum ada data scanner. Upload file Excel di atas.</div>';
  $('#scGrp').innerHTML = html;
}
$('#scGrp').addEventListener('click', e => {
  const s = e.target.closest('summary'); if (s) { const d = s.parentElement; openState[d.dataset.k] = !d.open; return }
  const mo = e.target.closest('[data-scmore]'), dl = e.target.closest('[data-scdel]'), ed = e.target.closest('[data-scedit]'), rd = e.target.closest('[data-scrd]'), dp = e.target.closest('[data-scdpic]');
  if (dp) { // hapus semua data satu PIC (dalam ekspedisi & tanggal yang sama, sesuai filter yang sedang tampil)
    const day = dp.dataset.scdpic, ek = dp.dataset.e || '-', pc = dp.dataset.p || '-';
    const L = scFiltered().filter(r => dayWIB(r.ts) === day && (r.e || '-') === ek && (r.pic || '-') === pc);
    if (!L.length) return renderSc();
    return askYN('Hapus SEMUA ' + NF(L.length) + ' data scan PIC ' + pc + (ek !== '-' ? ' (' + ek + ')' : '') + ' tanggal ' + day.split('-').reverse().join('-') + '? Data yang sudah dihapus tidak bisa dipulihkan.', () => {
      const n = scDelMany(new Set(L.map(r => r.ts + '|' + r.resi)));
      if (n < 0) return alert('Gagal menghapus.');
      L.forEach(r => SC_NEW.delete(r.ts + '|' + r.resi)); renderSc(); msg('#scMsg', '✓ ' + NF(n) + ' data scan PIC ' + pc + ' berhasil dihapus.', true);
    });
  }
  if (mo) { const d = mo.dataset.scmore; scLim[d] = mo.dataset.all ? 1e9 : (scLim[d] || SC_STEP) + SC_STEP; return renderSc() }
  if (ed) { const [ts, resi] = scSplitK(ed.dataset.scedit); return scOpenEdit(ts, resi) }
  if (rd) {
    const [ts, resi] = scSplitK(rd.dataset.scrd), loc = scLoc(ts, resi); if (!loc) return renderSc();
    return askYN('Hapus data scan resi ' + resi + ' (' + scDT(ts) + ')? Data yang sudah dihapus tidak bisa dipulihkan.', () => {
      if (!scDelRow(ts, resi)) return alert('Gagal menghapus.');
      SC_NEW.delete(ts + '|' + resi); renderSc();
    });
  }
  if (dl) {
    const day = dl.dataset.scdel, docs = scans.filter(x => x.day === day), n = docs.reduce((a, x) => a + (x.r || []).length, 0);
    askYN('Hapus SEMUA ' + NF(n) + ' data scan tanggal ' + day.split('-').reverse().join('-') + '? Data yang sudah dihapus tidak bisa dipulihkan (upload ulang file Excel bila perlu).', () => {
      const before = scans; scans = scans.filter(x => x.day !== day); scCache = null;
      if (!commit(docs.map(x => ['scans', 'del', x.id]))) { scans = before; scCache = null; return alert('Gagal menghapus.') }
      renderSc();
    });
  }
});
let scTm = null;
SCF.forEach(x => { $(x).addEventListener('input', () => { clearTimeout(scTm); scTm = setTimeout(renderSc, 180) }); $(x).addEventListener('change', renderSc) });
$('#scSort').addEventListener('change', renderSc);
$('#scReset').onclick = () => { SCF.forEach(x => $(x).value = ''); renderSc() };
function scItems(q) { // saran ketikan resi
  if (!q || /\s/.test(q)) return []; const out = [], seen = new Set();
  for (const r of scAll()) { if (r.resi.toLowerCase().includes(q) && !seen.has(r.resi)) { seen.add(r.resi); out.push({ l: 'Resi', t: r.resi }); if (out.length >= 10) break } }
  return out;
}
bdSuggest($('#scQ'), scItems);
$('#scPdf').onclick = () => {
  if (!window.jspdf) return alert('Library PDF gagal dimuat. Pastikan terhubung ke internet.');
  const rows = scFiltered().slice().sort($('#scDup').value === 'd' ? (a, b) => a.resi < b.resi ? -1 : a.resi > b.resi ? 1 : a.ts - b.ts : $('#scSort').value !== 'time' ? scCmp : (a, b) => a.ts - b.ts); if (!rows.length) return alert('Tidak ada data untuk diexport.');
  const dc = scDupMap(), doc = new jspdf.jsPDF({ orientation: 'portrait' });
  doc.setFontSize(14); doc.text('Data Scanner', 14, 14); doc.setFontSize(9); doc.text(NF(rows.length) + ' data · dicetak ' + scDT(Date.now()), 14, 20);
  doc.autoTable({ startY: 24, headStyles: { fillColor: [74, 123, 208] }, styles: { fontSize: 8 }, head: [['No', 'No Resi', 'Waktu Scan', 'PIC', 'Ekspedisi', 'Ket.']],
    body: rows.map((r, i) => [i + 1, r.resi, scDT(r.ts), r.pic, r.e, dc.get(r.resi) > 1 ? 'Double (' + dc.get(r.resi) + 'x)' : '']),
    didParseCell: d => { if (d.section === 'body' && d.row.raw[5]) d.cell.styles.fillColor = [255, 244, 214] } });
  doc.save('Data Scanner ' + dayWIB(Date.now()) + '.pdf');
};
$('#scXls').onclick = () => {
  if (!window.XLSX) return alert('Library Excel gagal dimuat. Pastikan terhubung ke internet.');
  const rows = scFiltered().slice().sort($('#scDup').value === 'd' ? (a, b) => a.resi < b.resi ? -1 : a.resi > b.resi ? 1 : a.ts - b.ts : $('#scSort').value !== 'time' ? scCmp : (a, b) => a.ts - b.ts); if (!rows.length) return alert('Tidak ada data untuk diexport.');
  const aoa = [['No', 'No Resi', 'Waktu Scan', 'PIC', 'Ekspedisi']].concat(rows.map((r, i) => [i + 1, r.resi, scDT(r.ts), r.pic, r.e]));
  const ws = XLSX.utils.aoa_to_sheet(aoa); ws['!cols'] = [{ wch: 6 }, { wch: 26 }, { wch: 21 }, { wch: 22 }, { wch: 12 }];
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Data Scanner');
  const d = dayWIB(Date.now()).split('-'); XLSX.writeFile(wb, 'DATA SCANNER-' + d[2] + d[1] + d[0].slice(2) + '.xlsx');
};

/* ---------- ROLE & HAK AKSES ---------- */
const ROLES = ['Admin', 'Gudang', 'Picker', 'Adm. Sukses', 'Packing', 'Owner', 'Retur', 'Security', 'Tamu']; // Tamu = masuk tanpa akun
const PAGES = { pg: 'Pengajuan', in: 'Input Barang Masuk', pu: 'Purchase', dl: 'Download', rw: 'Riwayat', pr: 'Database Produk', gd: 'Barang Gudang', rt: 'Input Retur', bd: 'Laporan Retur', br: 'Barang Retur', scn: 'Scan (Packing)', sc: 'Data Scanner', dj: 'Data Penjualan', cf: 'COD Gagal', gs: 'Gudang Sukses', pk: 'Picker Gudang', us: 'Upload Surat Jalan', ow: 'Dashboard Khusus (gembok)', hg: 'Admin › Hitungan', sq: 'Security' };
const DEF_PERMS = {
  Admin: ['dl', 'rw', 'pr', 'gd', 'rt', 'bd', 'br', 'cf', 'dj', 'ow', 'hg'],
  Gudang: ['pr', 'gd', 'gs', 'us'],
  Picker: ['pg', 'in', 'pu', 'gd', 'gs', 'pk', 'us'],
  'Adm. Sukses': ['gs', 'pk', 'us'],
  Packing: ['gd', 'scn', 'sc'],
  Owner: ['pg', 'in', 'pu', 'dl', 'rw', 'pr', 'gd', 'rt', 'bd', 'br', 'cf', 'scn', 'sc', 'dj', 'ow', 'hg', 'gs', 'pk', 'us', 'sq'],
  Dev: ['pg', 'in', 'pu', 'dl', 'rw', 'pr', 'gd', 'rt', 'bd', 'br', 'cf', 'scn', 'sc', 'dj', 'ow', 'hg', 'gs', 'pk', 'us', 'sq'], // sama seperti Owner
  Retur: ['rt', 'bd', 'br', 'cf', 'gd'],
  Security: ['sq'],
  Tamu: ['dl', 'rw', 'pr', 'gd']
};
const OLD_KEYS = ['pg', 'in', 'pu', 'dl', 'rw', 'pr', 'rt', 'bd', 'ow']; // halaman yang sudah ada saat pengaturan role lama disimpan
const DEF_DESC = {
  Admin: 'Mengelola data: download, riwayat, produk, retur, COD gagal, data penjualan, dan Admin › Hitungan.',
  Gudang: 'Mengelola database produk, barang gudang, dan surat jalan di Gudang Sukses (print).',
  Picker: 'Mengakses Pengajuan, Input Barang Masuk, Purchase, Gudang Sukses, dan Picker Gudang; mengambil barang sesuai pengajuan.',
  'Adm. Sukses': 'Mengelola surat jalan di Gudang Sukses (print A4) dan Picker Gudang.',
  Packing: 'Scan packing dan mengelola Data Scanner (upload & cari resi).',
  Owner: 'Pemilik: akses penuh termasuk Dashboard Khusus (kontrol admin, role, dan analisa).',
  Dev: 'Developer: akses penuh, fungsi dan fitur sama seperti Owner.',
  Retur: 'Menginput retur / pengembalian, mencatat barang retur ke gudang, dan memantau Laporan Retur marketplace.',
  Security: 'Mengisi izin keluar kantor karyawan (timer, alasan) dan melihat rekap izin di menu Security.',
  Tamu: 'Masuk tanpa akun; nama admin tidak tercatat.'
};
let rolesCfg = null, roleDirty = false; // pengaturan role yang disimpan pemilik (menimpa default)
const permsOf = r => { // halaman baru (belum ada saat pengaturan disimpan) ikut aturan default role sampai pemilik menyimpan ulang
  const c = rolesCfg && rolesCfg.perms && rolesCfg.perms[r]; if (!c) return DEF_PERMS[r] || [];
  const seen = rolesCfg.seen || OLD_KEYS, list = c.concat((DEF_PERMS[r] || []).filter(k => k !== 'us' && !seen.includes(k) && !c.includes(k)));
  if (!seen.includes('us') && list.includes('gs')) list.push('us'); // Upload Surat Jalan belum pernah disimpan: ikut Gudang Sukses role itu
  return list;
};
const descAll = () => roleList().map(r => roleList().length > 1 ? r + ': ' + descOf(r) : descOf(r)).join(' | ');
const descOf = r => (rolesCfg && rolesCfg.desc && rolesCfg.desc[r]) || DEF_DESC[r] || '';
const defRole = () => (rolesCfg && rolesCfg.defRole) || 'Admin';
const signupRoles = () => { const base = ROLES.filter(r => r !== 'Owner' && r !== 'Tamu'), l = rolesCfg && Array.isArray(rolesCfg.signup) ? base.filter(r => rolesCfg.signup.includes(r)) : base; return l.length ? l : [defRole()] }; // role yang boleh dipilih saat mendaftar (Owner & Tamu tidak pernah bisa dipilih sendiri)
// satu akun boleh punya beberapa role: a.roles = ['Gudang','Packing']; a.role (role pertama) tetap disimpan agar kompatibel dengan data lama
const rolesOf = a => { const l = (a && Array.isArray(a.roles) ? a.roles : []).filter(r => ROLES.includes(r) && r !== 'Tamu'); return l.length ? l : [(a && a.role) || 'Admin'] };
const roleList = () => { if (!me) return ['Tamu']; if (me.username === SUPER.username) return ['Owner']; if (me.username === DEV.username) return ['Dev']; const a = admins.find(x => x.username === me.username); if (a) return rolesOf(a); return db && !me.role && !(me.roles && me.roles.length) ? [] : rolesOf(me) }; // role belum diketahui = belum ada akses (jangan dianggap Admin)
const hasRole = r => roleList().includes(r) || (r === 'Owner' && roleList().includes('Dev')); // Dev = Owner di semua pemeriksaan role
const roleName = () => roleList().join(' + ');
const myAcc = () => me ? (admins.find(x => x.username === me.username) || me) : null;
// akses = role (gabungan bila role ganda), lalu ditimpa pengaturan PER AKUN: a.deny = halaman yang diblokir, a.allow = halaman yang diizinkan khusus akun ini
const baseCan = (a, k) => rolesOf(a).some(r => permsOf(r).includes(k));
// Upload Surat Jalan yang belum diatur khusus untuk akun ini mengikuti pengecualian Gudang Sukses akun itu
const ovKey = (a, k) => k === 'us' && !(a.deny || []).includes(k) && !(a.allow || []).includes(k) ? 'gs' : k;
const effCan = (a, k) => { const o = ovKey(a, k); return (a.deny || []).includes(o) ? false : (a.allow || []).includes(o) ? true : baseCan(a, k) };
const can = k => {
  if (k === 'pf') return !!me;
  if (HR_MODE && !HR_PAGES.includes(k)) return false; // web Hitungan & Retur hanya menu itu
  if (k === 'hs') return can('dl') || can('rw');
  if (k === 'us' && PROJ !== 'baru') return false; // Upload Surat Jalan hanya ada di Data BARU
  if (k === 'sq' && PROJ === 'lama') return false; // menu Security hanya ada di Data BARU
  if (hasRole('Owner')) return true; // Owner & Dev selalu boleh semua halaman
  const a = myAcc(); if (a && (a.deny || a.allow)) { const o = ovKey(a, k); if ((a.deny || []).includes(o)) return false; if ((a.allow || []).includes(o)) return true }
  return roleList().some(r => permsOf(r).includes(k));
};
// halaman awal mengikuti tugas utama; menu Retur hanya jadi halaman awal untuk role Retur
const HOME = [['Owner', 'pg'], ['Dev', 'pg'], ['Picker', 'pg'], ['Adm. Sukses', 'gs'], ['Packing', 'scn'], ['Gudang', 'pr'], ['Retur', 'rt'], ['Security', 'sq'], ['Admin', 'pr']];
const firstPage = () => { const mine = roleList(), h = HOME.find(([r, p]) => mine.includes(r) && can(p)); return h ? h[1] : ['pg', 'in', 'pu', 'scn', 'pr', 'gd', 'sc', 'dj', 'hg', 'dl', 'rw', 'rt', 'bd', 'br', 'cf', 'gs', 'pk', 'us', 'sq'].find(can) };
let superDone = false;
async function ensureSuper() { // dibuat sekali per sesi bila belum ada; bila ada, dipastikan tetap role-nya (password yang sudah diganti tidak ditimpa)
  if (superDone) return; superDone = true;
  try {
    const old = admins.filter(a => SUPER_OLD.includes(a.username) && a.sys);
    if (db) for (const o of old) await withTimeout(db.collection('admins').doc(o.username).delete());
    for (const { u, role } of SYS_ACC) {
      const rec = { username: u.username, name: u.name, pass: u.pass, ts: Date.now(), role, sys: true };
      const cur = admins.find(a => a.username === u.username);
      if (db) {
        const ref = db.collection('admins').doc(u.username);
        if (!cur || !cur.sys) await withTimeout(ref.set(rec)); // belum ada, atau username-nya sempat didaftarkan orang lain: ambil alih
        else if (cur.role !== role || cur.name !== u.name || (cur.roles && cur.roles.length)) { const n = Object.assign({}, cur, { role, name: u.name }); delete n.roles; await withTimeout(ref.set(n)) }
      } else {
        const o = store.get('pp_admins', {}), c = o[u.username];
        if (!c || !c.sys) o[u.username] = rec; else { c.role = role; c.name = u.name; delete c.roles }
        store.set('pp_admins', o); admins = Object.values(o);
      }
    }
    if (!db) { const o = store.get('pp_admins', {}); old.forEach(x => delete o[x.username]); store.set('pp_admins', o); admins = Object.values(o) }
  } catch (e) { console.error('akun khusus', e); superDone = false }
}
function syncMe() { // data akun berubah (mis. role diganti pemilik) -> ikut diperbarui di perangkat ini
  if (me) { const a = admins.find(x => x.username === me.username); if (a) {
    me.name = UN(a.name); me.roles = rolesOf(a); me.role = me.roles[0];
    store.set('pp_session', { username: me.username, name: me.name, role: me.role, roles: me.roles }); // HP menyimpan role TERBARU, bukan role saat login
  } }
  applyRole();
}
function applyRole() {
  // (data Scanner / Riwayat / Download tidak lagi dimuat otomatis saat Owner login: dimuat saat menunya dibuka, lihat PAGE_DATA)
  $$('nav button[data-t]').forEach(b => b.style.display = can(b.dataset.t) ? '' : 'none');
  $$('.ng').forEach(g => g.style.display = g.dataset.p.split(',').some(can) ? '' : 'none');
  $('#lockBtn').style.display = can('ow') ? '' : 'none';
  renderWho(); renderNotif();
  const cur = ($('.sec.on') || {}).id;
  if (!cur || PGAUTO || PGBOOT) { const sv = pageSaved(); if (sv) { PGBOOT = false; if (sv !== cur) { go(sv); return } } } // refresh: kembali ke menu yang sedang dibuka
  if (!cur || !can(cur)) { const f = firstPage(); if (f) go(f, true); else { $$('.sec').forEach(x => x.classList.remove('on')); $('#pt').textContent = 'Tidak ada akses'; $('#ps').textContent = 'Role kamu belum diberi halaman. Hubungi pemilik.' } }
}

const authMsg = (t, ok) => msg('#aMsg', t, ok);
function authErr(e, base) { // tampilkan penyebab sebenarnya, bukan selalu "periksa internet"
  const c = (e && e.code) || '';
  if (c.includes('permission')) return base + ' Ditolak Rules Firestore: di Firebase Console > Firestore > Rules, izinkan koleksi "admins" (allow read, write: if true;) lalu Publish.';
  if (c === 'timeout' || c.includes('unavailable')) return base + ' Server Firebase tidak merespon (cek internet, VPN/ad-blocker, atau Firestore Database belum dibuat).';
  if (c.includes('not-found')) return base + ' Firestore Database belum dibuat di project Firebase.';
  return base + ' Detail: ' + (c || (e && e.message) || 'tidak diketahui');
}
function fillSignup() { // pilihan role & data untuk pendaftaran (bawaan: role default, Data LAMA)
  const rs = signupRoles(), cur = $('#sRole').value, dr = rs.includes(defRole()) ? defRole() : rs[0];
  $('#sRole').innerHTML = rs.filter(r => r !== 'Security' || $('#sData').value === 'baru').map(r => `<option${(rs.includes(cur) ? cur : dr) === r ? ' selected' : ''}>${r}</option>`).join('');
  $('#sRoleInfo').textContent = descOf($('#sRole').value);
}
function authTab(t) {
  if (t === 'up') fillSignup();
  $$('.atabs button').forEach(b => b.classList.toggle('on', b.dataset.a === t));
  $('#fLogin').hidden = t !== 'in'; $('#fSignup').hidden = t !== 'up'; authMsg('');
}
function showAuth(t) { $('#auth').hidden = false; authTab(t || 'in') }
function renderWho() {
  $('#who').textContent = me ? '👤 ' + me.name + ' · ' + roleName() : '👤 Tamu';
  $('#who').title = (me ? 'Role ' + roleName() + ': ' : 'Tamu: ') + descAll() + (me ? ' (klik untuk keluar)' : ' (klik untuk masuk / daftar)');
}
function setMe(m) { me = m; store.set('pp_session', m ? { username: m.username, name: m.name, role: m.role, roles: m.roles } : { guest: true }); $('#auth').hidden = true; renderWho(); applyRole(); refresh() }
$$('.atabs button').forEach(b => b.onclick = () => authTab(b.dataset.a));
$('#sData').onchange = fillSignup; $('#sRole').onchange = () => $('#sRoleInfo').textContent = descOf($('#sRole').value);
$('#who').onclick = () => {
  if (!me) return showAuth('in');
  if (!confirm('Keluar dari akun ' + me.name + '?')) return;
  store.set('pp_session', null); me = null; renderWho(); refresh(); showAuth('in');
};
$('#guestBtn').onclick = () => setMe(null); // masuk tanpa akun: nama admin tidak terisi
$('#fLogin').onsubmit = async e => {
  e.preventDefault();
  const raw = $('#lUser').value, u = normUser(raw), p = $('#lPass').value;
  if (!u || !p) return authMsg('Isi username dan password.');
  try {
    const sysAcc = SYS_ACC.find(x => x.u.username === u);
    if (sysAcc && db) { // akun khusus: dibuat saat itu juga bila belum ada (password yang sudah diganti tidak ditimpa)
      const ref = db.collection('admins').doc(u), sn = await withTimeout(ref.get({ source: 'server' }));
      if (!sn.exists || !sn.data().sys) await withTimeout(ref.set({ username: u, name: sysAcc.u.name, pass: sysAcc.u.pass, ts: Date.now(), role: sysAcc.role, sys: true }));
    }
    // cari akun: username kecil tanpa spasi dulu, lalu variasi lain (data lama yang tersimpan dengan huruf besar / spasi)
    let a = await adminGet(u), key = u;
    if (!a) for (const k of [...new Set([raw.trim(), raw.trim().toLowerCase(), raw.trim().toUpperCase()])]) { if (!k || k === u) continue; const x = await adminGet(k); if (x) { a = x; key = k; break } }
    if (!a && db) { // akun bisa tersimpan di project satunya (Data Lama <-> Data Baru): cari di sana, bila cocok langsung pindah project
      const other = PROJ === 'lama' ? 'baru' : 'lama'; let x = null; try { x = (await withTimeout(projDb(other).collection('admins').doc(u).get({ source: 'server' }))).data() || null } catch (e) { }
      if (x && pwMatch(x, u, p) && switchToProj(other, { username: x.username || u, name: UN(x.name), role: rolesOf(x)[0], roles: rolesOf(x) })) { $('#lPass').value = ''; return }
    }
    if (!a) return authMsg('Username tidak ditemukan. Periksa penulisannya (huruf kecil, tanpa spasi).');
    const uu = [...new Set([a.username, key, u])].find(x => x && pwMatch(a, x, p));
    if (!uu) return authMsg('Password salah. Klik ikon 👁 untuk melihat yang Anda ketik.');
    $('#lPass').value = ''; setMe({ username: a.username || key, name: UN(a.name), role: rolesOf(a)[0], roles: rolesOf(a) });
  } catch (err) { console.error('login', err); authMsg(authErr(err, 'Tidak bisa terhubung ke server.')) }
};
$('#lEye').onclick = () => { const i = $('#lPass'), sh = i.type === 'password'; i.type = sh ? 'text' : 'password'; $('#lEye').textContent = sh ? '🙈' : '👁' };
$('#fSignup').onsubmit = async e => {
  e.preventDefault();
  const name = UN($('#sName').value), u = normUser($('#sUser').value), p = $('#sPass').value.trim();
  if (!name) return authMsg('Isi nama.');
  if (!/^[a-z0-9._-]{3,20}$/.test(u)) return authMsg('Username 3-20 karakter: huruf kecil, angka, titik, strip, atau garis bawah.');
  if (p.length < 4) return authMsg('Password minimal 4 karakter.');
  if (isSys(u)) return authMsg('Username sudah dipakai, pilih yang lain.');
  try {
    const okR = signupRoles(), role = okR.includes($('#sRole').value) ? $('#sRole').value : okR[0], target = $('#sData').value === 'baru' ? 'baru' : 'lama';
    await adminCreate({ username: u, name, pass: pwHash(u, p), ts: Date.now(), role, roles: [role] }, target);
    $('#sPass').value = '';
    if (db && target !== PROJ && switchToProj(target, { username: u, name, role, roles: [role] })) return; // akun tersimpan di project lain -> masuk ke project itu
    setMe({ username: u, name, role, roles: [role] });
  } catch (err) {
    console.error('signup', err);
    authMsg(err && err.message === 'exists' ? 'Username sudah dipakai, pilih yang lain.' : authErr(err, 'Gagal mendaftar.'));
  }
};
{ const s = store.get('pp_session', null);
  if (s && s.username) me = { username: s.username, name: UN(s.name), role: s.role, roles: s.roles };
  renderWho(); if (!s) showAuth('in'); }

/* ---------- DASHBOARD KHUSUS PEMILIK (ikon gembok) ---------- */
const OW_CODE = '030201';
let owOk = false, owTab = 'sum', owMore = {}, owSort = 'pcs';
const nf = n => Number(n || 0).toLocaleString('id-ID');
const pc = (a, b) => b ? Math.round(a / b * 100) : 0;
const tone = p => p >= 80 ? 'ok' : p >= 50 ? 'mid' : 'bad';
const pbar = p => `<div class="pb ${tone(p)}"><i style="width:${Math.min(100, p)}%"></i></div>`;
const kpi = (l, v, s, t) => `<div class="kc ${t || ''}"><span>${l}</span><b>${v}</b><small>${s || ''}</small></div>`;
const sumK = (a, k) => a.reduce((s, x) => s + (x[k] || 0), 0);
const dayTxt = d => d == null ? '-' : d < 1 ? '< 1 hari' : d.toFixed(1).replace('.', ',') + ' hari';
const avgL = g => g.L.length ? g.L.reduce((a, b) => a + b, 0) / g.L.length : null;
const NO_ADM = '(Tamu / tanpa nama)';

function owRange() {
  const p = $('#owPer').value, now = Date.now();
  $('#owFromW').hidden = $('#owToW').hidden = p !== 'custom';
  if (p === '7') return [now - 7 * 864e5, null];
  if (p === '30') return [now - 30 * 864e5, null];
  if (p === 'month') { const d = new Date(); return [new Date(d.getFullYear(), d.getMonth(), 1).getTime(), null] }
  if (p === 'custom') { const a = $('#owFrom').value, b = $('#owTo').value; return [a ? new Date(a + 'T00:00:00').getTime() : null, b ? new Date(b + 'T23:59:59.999').getTime() : null] }
  return [null, null];
}
const inR = (ts, f, t) => (f === null || ts >= f) && (t === null || ts <= t);
function owData() {
  const [f, t] = owRange(), s = $('#owSrc').value, now = Date.now();
  const rs = reqs.filter(r => !s || r.src === s);
  const R = rs.map(r => pgView(r, f, t)).filter(Boolean);
  const E = []; // satu entri per input pengajuan yang masuk periode
  rs.forEach(r => reqEntries(r).forEach(e => { if (inR(e.ts, f, t)) E.push(Object.assign({ r }, e)) }));
  const recMax = {}; records.forEach(x => { if (x.rid && (!recMax[x.rid] || x.ts > recMax[x.rid])) recMax[x.rid] = x.ts });
  const lead = r => r.ada >= r.min && recMax[r.id] ? Math.max(0, (recMax[r.id] - r.ts) / 864e5) : null;
  return { f, t, s, now, rs, R, E, lead };
}
function grp(R, keyFn, lead, init) {
  const m = new Map();
  R.forEach(r => {
    const k = keyFn(r);
    if (!m.has(k)) m.set(k, Object.assign({ k, n: 0, freq: 0, min: 0, ada: 0, done: 0, L: [] }, init ? init(r) : {}));
    const g = m.get(k), l = lead(r);
    g.n++; g.freq += reqHist(r).length; g.min += r.min; g.ada += r.ada; if (r.ada >= r.min) g.done++; if (l != null) g.L.push(l);
  });
  return [...m.values()];
}
function trendSvg(E, f, t) {
  const end = t || Date.now(); let start = f !== null ? f : (E.length ? Math.min(...E.map(e => e.ts)) : end - 29 * 864e5);
  start = Math.max(start, end - 44 * 864e5);
  const days = [], last = new Date(dayWIB(end) + 'T00:00:00Z').getTime();
  for (let d = new Date(dayWIB(start) + 'T00:00:00Z').getTime(); d <= last; d += 864e5) days.push(new Date(d).toISOString().slice(0, 10));
  const m = {}; days.forEach(d => m[d] = { n: 0, a: 0 });
  E.forEach(e => { const d = dayWIB(e.ts); if (m[d]) { m[d].n += e.n; m[d].a += e.a } });
  const mx = Math.max(1, ...days.map(d => m[d].n)), W = 700, H = 200, pl = 40, pb = 24, ph = H - pb - 8, bw = (W - pl) / days.length, st = Math.ceil(days.length / 9);
  let g = [0, .5, 1].map(k => { const y = 8 + ph - ph * k; return `<line x1="${pl}" x2="${W}" y1="${y}" y2="${y}" class="gl"/><text x="${pl - 6}" y="${y + 4}" text-anchor="end" class="tx">${nf(Math.round(mx * k))}</text>` }).join('');
  days.forEach((d, i) => {
    const x = pl + i * bw + 1, w = Math.max(2, bw - 2), hn = ph * m[d].n / mx, ha = ph * m[d].a / mx;
    g += `<g><title>${d.split('-').reverse().join('-')}: diajukan ${nf(m[d].n)} pcs, terpenuhi ${nf(m[d].a)} pcs</title><rect x="${x}" y="${8 + ph - hn}" width="${w}" height="${hn}" class="bn"/><rect x="${x}" y="${8 + ph - ha}" width="${w}" height="${ha}" class="ba"/></g>`;
    if (i % st === 0) g += `<text x="${x + w / 2}" y="${H - 6}" text-anchor="middle" class="tx">${d.slice(8)}/${d.slice(5, 7)}</text>`;
  });
  return `<svg viewBox="0 0 ${W} ${H}" class="ch" role="img" aria-label="Grafik pengajuan harian">${g}</svg>`;
}
const WD = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const wdOf = ts => new Date(dayWIB(ts) + 'T00:00:00Z').getUTCDay();
function momentum(D) { // 7 hari terakhir vs 7 hari sebelumnya (tidak terpengaruh filter periode)
  const m = {};
  D.rs.forEach(r => reqEntries(r).forEach(e => {
    const age = D.now - e.ts; if (age < 0 || age >= 14 * 864e5) return;
    const o = m[r.prod] = m[r.prod] || { k: r.prod, cur: 0, prev: 0 };
    age < 7 * 864e5 ? o.cur += e.n : o.prev += e.n;
  }));
  return Object.values(m);
}
function tabSum(D) {
  const { R, E, lead, f, t } = D, min = sumK(R, 'min'), ada = sumK(R, 'ada'), lines = R.length;
  const done = R.filter(r => r.ada >= r.min).length, part = R.filter(r => r.ada > 0 && r.ada < r.min).length, wait = R.filter(r => !r.ada).length;
  const L = R.map(lead).filter(x => x != null), al = L.length ? L.reduce((a, b) => a + b, 0) / L.length : null;
  const nProd = new Set(R.map(r => r.prod)).size, dl = downloads.filter(x => inR(x.ts, f, t)).length, fr = pc(ada, min);
  const wd = [0, 0, 0, 0, 0, 0, 0]; E.forEach(e => wd[wdOf(e.ts)] += e.n);
  const wmx = Math.max(1, ...wd), S = grp(R, r => r.src, lead).sort((a, b) => b.min - a.min);
  return `<div class="kpis">${kpi('Total diajukan', nf(min) + ' pcs', lines + ' baris pengajuan · ' + nProd + ' produk')}${kpi('Terpenuhi', nf(ada) + ' pcs', fr + '% dari yang diajukan', tone(fr))}${kpi('Belum terpenuhi', nf(min - ada) + ' pcs', 'backlog pengadaan', min - ada ? 'bad' : 'ok')}${kpi('Pengajuan lengkap', nf(done) + ' / ' + nf(lines), pc(done, lines) + '% baris selesai', tone(pc(done, lines)))}${kpi('Rata-rata waktu penuhi', dayTxt(al), L.length + ' pengajuan selesai')}${kpi('Download file', nf(dl), 'Excel / PDF pada periode ini')}</div>
  <div class="card"><h3>Status pengajuan</h3><div class="stk"><i class="ok" style="flex:${done}" title="Selesai"></i><i class="mid" style="flex:${part}" title="Sebagian"></i><i class="bad" style="flex:${wait}" title="Menunggu"></i></div>
  <div class="lg"><span><i class="ok"></i>Selesai ${nf(done)}</span><span><i class="mid"></i>Sebagian ${nf(part)}</span><span><i class="bad"></i>Menunggu ${nf(wait)}</span></div></div>
  <div class="card"><h3>Tren pengajuan harian</h3><p class="hint">Batang biru muda = pcs diajukan, hijau = pcs yang sudah terpenuhi dari pengajuan hari itu (maks. 45 hari terakhir pada periode).</p>${trendSvg(E, f, t)}</div>
  <div class="cols2"><div class="card"><h3>Hari tersibuk</h3><p class="hint">Total pcs diajukan per hari dalam seminggu.</p>${wd.map((v, i) => [i, v]).sort((a, b) => ((a[0] + 6) % 7) - ((b[0] + 6) % 7)).map(([i, v]) => `<div class="hb"><span>${WD[i]}</span><div class="pb"><i style="width:${pc(v, wmx)}%"></i></div><b>${nf(v)}</b></div>`).join('')}</div>
  <div class="card"><h3>Per asal barang</h3><p class="hint">Kecepatan & keandalan tiap sumber.</p><div class="tw"><table class="ot"><thead><tr><th>Asal</th><th>Diajukan</th><th>Terpenuhi</th><th>Waktu penuhi</th></tr></thead><tbody>${S.map(g => `<tr><td><span class="tag">${esc(g.k)}</span></td><td>${nf(g.min)}</td><td>${pc(g.ada, g.min)}%${pbar(pc(g.ada, g.min))}</td><td>${dayTxt(avgL(g))}</td></tr>`).join('') || '<tr><td colspan="4" class="empty">Belum ada data.</td></tr>'}</tbody></table></div></div></div>`;
}
function tabProd(D) {
  const { R, lead } = D, P = grp(R, r => r.prod, lead).sort(owSort === 'freq' ? (a, b) => b.freq - a.freq || b.min - a.min : (a, b) => b.min - a.min || b.freq - a.freq);
  const V = grp(R, r => r.prod + '|' + (r.vn || '-'), lead, r => ({ prod: r.prod, vn: r.vn || '-', vc: r.vc })).sort((a, b) => b.min - a.min);
  const crit = P.filter(p => p.min > p.ada).sort((a, b) => (b.min - b.ada) - (a.min - a.ada)).slice(0, 10);
  const names = new Set(R.map(r => r.prod)), dead = products.filter(p => !names.has(p.name));
  const lim = (k, a) => owMore[k] ? a : a.slice(0, 10), more = (k, a) => a.length > 10 ? `<button class="lnk" data-owmore="${k}">${owMore[k] ? 'Tampilkan 10 teratas saja' : 'Tampilkan semua (' + a.length + ')'}</button>` : '';
  return `<div class="card"><div class="owh"><h3>Produk paling sering diajukan</h3><select data-owsort style="width:auto"><option value="pcs"${owSort === 'pcs' ? ' selected' : ''}>Urut: total pcs</option><option value="freq"${owSort === 'freq' ? ' selected' : ''}>Urut: sering diajukan</option></select></div>
  <p class="hint">Dari yang terbanyak sampai tersedikit. "Sering diajukan" = berapa kali produk diinput; "Terpenuhi" = pcs yang sudah diterima.</p>
  <div class="tw"><table class="ot"><thead><tr><th>#</th><th>Produk</th><th>Diajukan (kali)</th><th>Diminta</th><th>Terpenuhi</th><th>% Terpenuhi</th><th>Baris lengkap</th><th>Kurang</th></tr></thead><tbody>${lim('p', P).map((p, i) => `<tr><td>${i + 1}</td><td><b>${esc(p.k)}</b></td><td>${nf(p.freq)}×</td><td>${nf(p.min)} pcs</td><td>${nf(p.ada)} pcs</td><td>${pc(p.ada, p.min)}%${pbar(pc(p.ada, p.min))}</td><td>${p.done} / ${p.n}</td><td>${nf(p.min - p.ada)}</td></tr>`).join('') || '<tr><td colspan="8" class="empty">Belum ada data.</td></tr>'}</tbody></table></div>${more('p', P)}</div>
  <div class="card"><h3>Warna / varian terlaris</h3><div class="tw"><table class="ot"><thead><tr><th>#</th><th>Produk · Warna</th><th>Diminta</th><th>Terpenuhi</th></tr></thead><tbody>${lim('v', V).map((v, i) => `<tr><td>${i + 1}</td><td><span class="sw" style="background:${esc(v.vc || '#ccc')};width:14px;height:14px;margin-right:6px"></span><b>${esc(v.prod)}</b> · ${esc(v.vn)}</td><td>${nf(v.min)} pcs</td><td>${pc(v.ada, v.min)}%${pbar(pc(v.ada, v.min))}</td></tr>`).join('') || '<tr><td colspan="4" class="empty">Belum ada data.</td></tr>'}</tbody></table></div>${more('v', V)}</div>
  <div class="cols2"><div class="card"><h3>Perlu perhatian (kekurangan terbesar)</h3><p class="hint">Produk dengan pcs belum terpenuhi paling banyak.</p>${crit.map(p => `<div class="hb"><span>${esc(p.k)}</span><div class="pb bad"><i style="width:${pc(p.min - p.ada, crit[0].min - crit[0].ada)}%"></i></div><b>${nf(p.min - p.ada)}</b></div>`).join('') || '<div class="empty">Semua pengajuan sudah terpenuhi 🎉</div>'}</div>
  <div class="card"><h3>Produk tanpa pengajuan</h3><p class="hint">Ada di daftar produk, tetapi tidak pernah diajukan pada periode ini (${dead.length}).</p>${dead.slice(0, 30).map(p => `<span class="tag" style="display:inline-block;margin:0 6px 6px 0">${esc(p.name)}</span>`).join('') || '<div class="empty">Semua produk pernah diajukan.</div>'}${dead.length > 30 ? '<div class="hint2">dan ' + (dead.length - 30) + ' produk lainnya</div>' : ''}</div></div>`;
}
function tabAdm(D) {
  const { f, t, R } = D, A = {};
  const get = n => A[n] = A[n] || { name: n, acc: null, req: 0, pcs: 0, ada: 0, rec: 0, dl: 0, last: 0 };
  admins.forEach(a => { let k = a.name; if (A[k] && A[k].acc) k = a.name + ' (@' + a.username + ')'; get(k).acc = a }); // nama kembar tetap tampil terpisah
  reqs.forEach(r => { const o = get(r.adm || NO_ADM); o.last = Math.max(o.last, ...reqHist(r).map(h => h.ts)) });
  records.forEach(r => { const o = get(r.adm || NO_ADM); o.last = Math.max(o.last, r.ts); if (inR(r.ts, f, t)) o.rec++ });
  downloads.forEach(r => { const o = get(r.adm || NO_ADM); o.last = Math.max(o.last, r.ts); if (inR(r.ts, f, t)) o.dl++ });
  R.forEach(r => { const o = get(r.adm || NO_ADM); o.req++; o.pcs += r.min; o.ada += r.ada });
  const L = Object.values(A).sort((a, b) => (!!b.acc - !!a.acc) || b.pcs - a.pcs || a.name.localeCompare(b.name));
  return `<div class="card"><h3>Kontrol Admin</h3><p class="hint">Semua admin yang terdaftar beserta aktivitasnya pada periode terpilih. <b>Hapus akses</b> membuat akun tidak bisa login lagi (data yang pernah diinput tetap tersimpan). <b>Reset password</b> mengganti password admin dengan yang baru.</p>
  <div class="tw"><table class="ot" style="min-width:900px"><thead><tr><th>Admin</th><th>Role</th><th>Terdaftar</th><th>Pengajuan</th><th>Pcs diajukan</th><th>% Terpenuhi</th><th>Input purchase</th><th>Download</th><th>Aktivitas terakhir</th><th></th></tr></thead><tbody>${L.map(o => `<tr><td><b>${esc(o.name)}</b>${o.acc ? '<div class="tm">@' + esc(o.acc.username) + '</div>' : '<div class="tm">tanpa akun</div>'}</td><td>${o.acc ? roleSel(o.acc) : '-'}</td><td>${o.acc && o.acc.ts ? fmt(o.acc.ts) : '-'}</td><td>${nf(o.req)}</td><td>${nf(o.pcs)}</td><td>${o.pcs ? pc(o.ada, o.pcs) + '%' + pbar(pc(o.ada, o.pcs)) : '-'}</td><td>${nf(o.rec)}</td><td>${nf(o.dl)}</td><td>${o.last ? fmt(o.last) + tm(o.last) : '-'}</td><td class="nw">${o.acc ? `<button class="btn ghost sm" data-owreset="${esc(o.acc.username)}">Reset password</button> ${isSys(o.acc.username) ? '<span class="tag">Akun khusus</span>' : `<button class="btn sm" style="background:var(--bad)" data-owdel="${esc(o.acc.username)}">Hapus akses</button>`}` : ''}</td></tr>`).join('') || '<tr><td colspan="10" class="empty">Belum ada admin.</td></tr>'}</tbody></table></div></div>` + tabAkses() + tabRole();
}
const roleSel = a => { if (a.username === DEV.username) return '<span class="tag">Dev</span>'; const cur = rolesOf(a), off = isSys(a.username); return `<div class="rchk" data-owrole="${esc(a.username)}">${ROLES.filter(r => r !== 'Tamu').map(r => `<label class="rc"><input type="checkbox" value="${r}"${cur.includes(r) ? ' checked' : ''}${off ? ' disabled' : ''}>${r}</label>`).join('')}</div>` };

// ---- akses PER AKUN: tiap sel = boleh / tidak boleh membuka halaman; dasarnya role akun, centang yang berbeda dari role disimpan sebagai pengecualian akun itu ----
function tabAkses() {
  const L = admins.slice().sort((x, y) => (isSys(y.username) - isSys(x.username)) || x.name.localeCompare(y.name)), ks = Object.keys(PAGES);
  const cell = (a, k) => {
    const full = isSys(a.username) || rolesOf(a).some(r => r === 'Owner' || r === 'Dev'), eff = full || effCan(a, k), ov = !full && ((a.deny || []).includes(k) || (a.allow || []).includes(k));
    const lock = full;
    return `<td class="acx${ov ? ' ov' : ''}" title="${ov ? 'Pengecualian akun ini (berbeda dari role)' : 'Mengikuti role'}"><input type="checkbox" data-ac="${esc(a.username)}|${k}"${eff ? ' checked' : ''}${lock ? ' disabled' : ''}></td>`;
  };
  const rows = L.map(a => { const nOv = (a.deny || []).length + (a.allow || []).length; return `<tr><td class="acn"><b>${esc(a.name)}</b><div class="tm">@${esc(a.username)} · ${esc(rolesOf(a).join(' + '))}</div>${nOv ? `<button type="button" class="lnk" data-acreset="${esc(a.username)}">Kembalikan ke role (${nOv} pengecualian)</button>` : ''}</td>${ks.map(k => cell(a, k)).join('')}</tr>` }).join('');
  return `<div class="card"><h3>Akses per Akun</h3><p class="hint">Atur menu mana saja yang boleh dibuka <b>tiap akun</b>. Centang = boleh, kosong = tidak boleh. Kotak berlatar kuning = pengecualian khusus akun itu (berbeda dari role-nya); perubahan langsung tersimpan. Owner &amp; Developer selalu penuh. Menu <b>Upload Surat Jalan</b> dan <b>Security</b> hanya aktif di Data BARU. Pembatasan berlaku di tampilan aplikasi.</p>
  <div class="tw"><table class="ot acm"><thead><tr><th class="acn">Akun</th>${ks.map(k => `<th class="acx" title="${esc(PAGES[k])}">${esc(PAGES[k])}</th>`).join('')}</tr></thead><tbody>${rows || `<tr><td colspan="${ks.length + 1}" class="empty">Belum ada akun.</td></tr>`}</tbody></table></div></div>`;
}
async function setAccess(u, k, on) { // simpan pengecualian satu halaman untuk satu akun (bila sama dengan role, pengecualian dihapus)
  if (isSys(u)) return renderOw();
  const a = admins.find(x => x.username === u); if (!a || !PAGES[k]) return;
  const al = (a.allow || []).filter(x => x !== k), dn = (a.deny || []).filter(x => x !== k), base = effCan(Object.assign({}, a, { allow: al, deny: dn }), k); // nilai akun ini bila halaman ini tidak diatur khusus
  if (on && !base) al.push(k); else if (!on && base) dn.push(k);
  const rec = Object.assign({}, a); if (al.length) rec.allow = al; else delete rec.allow; if (dn.length) rec.deny = dn; else delete rec.deny;
  await saveAcc(rec);
}
async function saveAcc(rec) {
  try {
    if (db) await withTimeout(db.collection('admins').doc(rec.username).set(rec));
    else { const o = store.get('pp_admins', {}); o[rec.username] = rec; store.set('pp_admins', o) }
    admins = admins.map(x => x.username === rec.username ? rec : x); syncMe(); if (!roleDirty) renderOw();
  } catch (err) { console.error(err); alert('Gagal menyimpan akses: ' + authErr(err, '')); if (!roleDirty) renderOw() }
}
async function setRole(u, roles) {
  if (isSys(u)) return renderOw();
  const a = admins.find(x => x.username === u); if (!a) return;
  if (!roles.length) { alert('Minimal satu role harus dipilih.'); return renderOw() }
  const rec = Object.assign({}, a, { roles, role: roles[0] });
  try {
    if (db) await withTimeout(db.collection('admins').doc(u).set(rec));
    else { const o = store.get('pp_admins', {}); o[u] = rec; store.set('pp_admins', o) }
    admins = admins.map(x => x.username === u ? rec : x); syncMe(); if (!roleDirty) renderOw();
  } catch (err) { console.error(err); alert('Gagal mengganti role: ' + authErr(err, '')); renderOw() }
}
function tabRole() {
  const cnt = r => r === 'Tamu' ? 'tanpa akun' : admins.filter(a => rolesOf(a).includes(r)).length + ' akun';
  return `<div class="card"><h3>Role &amp; Hak Akses</h3><p class="hint">Centang halaman yang boleh dibuka tiap role. Role tiap akun dipilih di tabel <b>Kontrol Admin</b> di atas; satu akun boleh punya <b>beberapa role</b> (aksesnya digabung), dan pengecualian per akun diatur di <b>Akses per Akun</b>. Owner selalu bisa membuka semua halaman (kolomnya terkunci). Tamu = masuk tanpa akun. Pembatasan ini berlaku di tampilan aplikasi.</p>
  <div class="tw"><table class="ot" style="min-width:820px"><thead><tr><th>Halaman</th>${ROLES.map(r => `<th style="text-align:center">${r}<div class="tm">${cnt(r)}</div></th>`).join('')}</tr></thead><tbody>${Object.keys(PAGES).map(k => `<tr><td><b>${PAGES[k]}</b></td>${ROLES.map(r => { const on = r === 'Owner' || permsOf(r).includes(k); return `<td style="text-align:center"><input type="checkbox" data-rp="${r}|${k}"${on ? ' checked' : ''}${r === 'Owner' ? ' disabled' : ''}></td>` }).join('')}</tr>`).join('')}</tbody></table></div></div>
  <div class="card"><h3>Tugas tiap role</h3><p class="hint">Teks ini tampil sebagai keterangan saat nama akun di pojok atas diarahkan kursor.</p>${ROLES.map(r => `<label>${r}</label><textarea data-rdesc="${r}" rows="2">${esc(descOf(r))}</textarea>`).join('')}
  <label>Role yang boleh dipilih saat mendaftar</label><div class="rchk" id="owSu">${ROLES.filter(r => r !== 'Owner' && r !== 'Tamu').map(r => `<label class="rc"><input type="checkbox" data-rsu="${r}"${signupRoles().includes(r) ? ' checked' : ''}>${r}</label>`).join('')}</div>
  <label>Role bawaan (terpilih otomatis di form pendaftaran)</label><select id="owDef">${ROLES.filter(r => r !== 'Tamu').map(r => `<option${defRole() === r ? ' selected' : ''}>${r}</option>`).join('')}</select>
  <div class="foot"><button class="btn ghost" data-rolereset type="button">Kembalikan default</button><button class="btn" data-rolesave type="button">Simpan role &amp; akses</button></div></div>`;
}
function saveRoles() {
  const perms = {}, desc = {}; ROLES.forEach(r => perms[r] = []);
  $$('#owBody [data-rp]').forEach(c => { const [r, k] = c.dataset.rp.split('|'); if (c.checked || (r === 'Owner' && k === 'ow')) perms[r].push(k) });
  perms.Owner = Object.keys(PAGES); // Owner selalu penuh
  $$('#owBody [data-rdesc]').forEach(t => desc[t.dataset.rdesc] = t.value.trim());
  const signup = $$('#owBody [data-rsu]').filter(c => c.checked).map(c => c.dataset.rsu);
  rolesCfg = { id: 'roles', perms, desc, defRole: $('#owDef').value || 'Admin', signup: signup.length ? signup : [$('#owDef').value || 'Admin'], seen: Object.keys(PAGES), upd: Date.now() };
  commit([['settings', 'set', rolesCfg]]); roleDirty = false; applyRole(); renderOw(); alert('Role & hak akses tersimpan.');
}
function resetRoles() {
  if (!confirm('Kembalikan semua role ke pengaturan default?')) return;
  rolesCfg = null; commit([['settings', 'del', 'roles']]); roleDirty = false; applyRole(); renderOw();
}
function owReco(D) {
  const { R, E, lead } = D, out = [], add = (t, h, x) => out.push({ t, h, x });
  const P = grp(R, r => r.prod, lead).sort((a, b) => b.min - a.min);
  if (!P.length) return [{ t: 'info', h: 'Belum ada data', x: 'Tidak ada pengajuan pada periode / filter ini, jadi belum ada yang bisa dianalisa.' }];
  const tot = sumK(P, 'min'), tAda = sumK(P, 'ada'), fr = pc(tAda, tot), lst = a => a.map(p => `<b>${esc(p.k)}</b> (${nf(p.min)} pcs, ${pc(p.ada, p.min)}% terpenuhi)`).join('; ');
  const stars = P.slice(0, Math.max(1, Math.ceil(P.length * .3))).filter(p => pc(p.ada, p.min) >= 80).slice(0, 5);
  if (stars.length) add('good', 'Produk andalan: dorong promosi & jaga stok', lst(stars) + '. Permintaan tinggi dan pasokan lancar, aman untuk dipromosikan lebih agresif karena barangnya tersedia.');
  const med = P[Math.floor(P.length / 2)].min;
  const crit = P.filter(p => p.min >= Math.max(med, 1) && pc(p.ada, p.min) < 50).sort((a, b) => (b.min - b.ada) - (a.min - a.ada)).slice(0, 5);
  if (crit.length) add('bad', 'Permintaan tinggi tetapi pasokan tertahan', lst(crit) + '. Prioritaskan pengadaan / cari pemasok tambahan, dan tahan promosi produk ini sampai stok aman supaya tidak mengecewakan pelanggan.');
  const top3 = P.slice(0, 3), sh = pc(sumK(top3, 'min'), tot);
  if (P.length > 3 && sh >= 60) add('warn', 'Permintaan terlalu bergantung pada sedikit produk', `3 produk teratas (${top3.map(p => esc(p.k)).join(', ')}) menyumbang ${sh}% dari seluruh pcs diajukan. Risiko tinggi bila pasokan terganggu: kembangkan produk pendamping atau bundling agar permintaan lebih merata.`);
  if (fr < 70) add('bad', 'Tingkat pemenuhan keseluruhan rendah', `Baru ${fr}% dari ${nf(tot)} pcs yang diajukan terpenuhi (kurang ${nf(tot - tAda)} pcs). Evaluasi proses pembelian & pemasok sebelum menambah kampanye penjualan.`);
  else if (fr >= 90) add('good', 'Pemenuhan stok sangat baik', `${fr}% pengajuan terpenuhi. Ada ruang untuk menaikkan target penjualan.`);
  const S = grp(R, r => r.src, lead).filter(g => g.L.length >= 2).sort((a, b) => avgL(b) - avgL(a));
  if (S.length > 1) add('warn', 'Sumber barang paling lambat', `<b>${esc(S[0].k)}</b> rata-rata ${dayTxt(avgL(S[0]))} untuk memenuhi pengajuan, versus <b>${esc(S[S.length - 1].k)}</b> ${dayTxt(avgL(S[S.length - 1]))}. Pertimbangkan memesan lebih awal dari sumber yang lambat atau mengalihkan item permintaan tinggi ke sumber yang lebih cepat.`);
  const wd = [0, 0, 0, 0, 0, 0, 0]; E.forEach(e => wd[wdOf(e.ts)] += e.n);
  const bi = wd.indexOf(Math.max(...wd)); if (wd[bi] > 0) add('info', 'Hari permintaan tertinggi: ' + WD[bi], `${pc(wd[bi], sumK(E, 'n'))}% pengajuan masuk pada hari ${WD[bi]}. Jadwalkan penambahan stok dan kampanye sehari sebelumnya agar siap saat permintaan naik.`);
  const top = P[0], vs = grp(R.filter(r => r.prod === top.k), r => r.vn || '-', lead).sort((a, b) => b.min - a.min);
  if (vs.length > 1) add('info', 'Warna terlaris untuk ' + top.k, `<b>${esc(vs[0].k)}</b> (${pc(vs[0].min, top.min)}% dari permintaan ${esc(top.k)}). Alokasikan stok terbesar pada warna ini, dan gunakan warna kurang laku (${esc(vs[vs.length - 1].k)}) sebagai bahan promo bundling.`);
  const M = momentum(D), up = M.filter(m => m.cur >= 5 && m.cur > m.prev * 1.3).sort((a, b) => b.cur - b.prev - (a.cur - a.prev)).slice(0, 4), dn = M.filter(m => m.prev >= 5 && m.cur < m.prev * .7).sort((a, b) => (b.prev - b.cur) - (a.prev - a.cur)).slice(0, 4);
  const mt = m => `<b>${esc(m.k)}</b> (${nf(m.prev)} → ${nf(m.cur)} pcs)`;
  if (up.length) add('good', 'Permintaan naik (7 hari terakhir vs 7 hari sebelumnya)', up.map(mt).join('; ') + '. Tambah stok lebih awal dan manfaatkan momentum dengan promosi.');
  if (dn.length) add('warn', 'Permintaan menurun (7 hari terakhir vs 7 hari sebelumnya)', dn.map(mt).join('; ') + '. Tahan restock besar, pertimbangkan diskon / bundling atau cari tahu penyebab penurunannya.');
  const names = new Set(R.map(r => r.prod)), dead = products.filter(p => !names.has(p.name));
  if (dead.length) add('warn', `${dead.length} produk tidak pernah diajukan pada periode ini`, dead.slice(0, 8).map(p => esc(p.name)).join(', ') + (dead.length > 8 ? ' dan lainnya' : '') + '. Jangan restock dulu; jalankan promo / bundling atau pertimbangkan menghentikan produk yang terus sepi.');
  return out;
}
function tabReco(D) {
  const ic = { good: '✅', bad: '🚨', warn: '⚠️', info: '💡' };
  return `<div class="card"><h3>Rekomendasi kebijakan pemasaran</h3><p class="hint">Dihitung otomatis dari data pengajuan &amp; pemenuhan pada periode dan filter di atas. Catatan: pengajuan barang adalah <b>indikator permintaan internal</b>, bukan data penjualan ke pelanggan. Cocokkan dengan data penjualan sebelum mengambil keputusan besar.</p>${owReco(D).map(o => `<div class="rec ${o.t}"><b>${ic[o.t]} ${o.h}</b><p>${o.x}</p></div>`).join('')}</div>`;
}
/* ---------- tab GRAFIK: diagram batang mendatar yang rinci ---------- */
function topN(a, n, f) { return a.slice().sort((x, y) => (y[f || 'a'] || 0) - (x[f || 'a'] || 0)).slice(0, n) }
function aggBy(arr, kf, vf) { const m = new Map(); arr.forEach(x => { const k = kf(x); if (k == null || k === '') return; let o = m.get(k); if (!o) m.set(k, o = { k, a: 0, b: 0, n: 0 }); const v = vf(x); o.a += v[0] || 0; o.b += v[1] || 0; o.n++ }); return [...m.values()] }
const monLbl = k => BLN[+k.slice(5, 7) - 1] + ' ' + k.slice(0, 4);
const byKey = a => a.slice().sort((x, y) => x.k < y.k ? -1 : x.k > y.k ? 1 : 0);
// items: [{k: label, a: nilai utama, b: nilai kedua (opsional), t: warna 'ok'|'bad'|'mid', txt: teks nilai bebas}]
function hch(title, hint, items, o) {
  o = o || {}; let rows = items.filter(x => o.keep || x.a || x.b);
  if (!o.fixed) rows = rows.slice().sort((x, y) => (y.a || 0) - (x.a || 0));
  if (o.max) rows = rows.slice(0, o.max);
  const mx = Math.max(1, ...rows.map(x => Math.max(x.a || 0, x.b || 0))), ta = rows.reduce((s, x) => s + (x.a || 0), 0), tb = rows.reduce((s, x) => s + (x.b || 0), 0), u = o.unit ? ' ' + o.unit : '', bc = o.bc || 'ok';
  const lg = o.lb ? `<div class="lg"><span><i style="background:var(--pri)"></i>${o.la}</span><span><i class="${bc}"></i>${o.lb}</span></div>` : '';
  const tot = o.notot ? '' : sumBar([stag('Total ' + (o.la || 'data'), NF(ta) + u), o.lb ? stag('Total ' + o.lb, NF(tb) + u) : '']);
  const w = v => v ? Math.max(1.5, v / mx * 100) : 0;
  return `<div class="card hcard"><h3>${title}</h3><p class="hint">${hint}</p>${tot}${lg}<div class="hcw">` + (rows.length ? rows.map(x => `<div class="hc"><span class="hl2" title="${esc(x.k)}">${esc(x.k)}</span><div class="hbars"><div class="hbar ${x.t || ''}" style="width:${w(x.a)}%"></div>${o.lb ? `<div class="hbar ${bc}" style="width:${w(x.b)}%"></div>` : ''}</div><b class="hv">${x.txt != null ? x.txt : NF(x.a) + (o.lb ? ' / ' + NF(x.b) + ' <small>(' + pct(x.b, x.a) + '%)</small>' : '') + u}</b></div>`).join('') : '<div class="empty">Belum ada data pada periode / filter ini.</div>') + '</div></div>';
}
const shd = t => `<h3 class="sh">${t}</h3>`;
const hrWIB = ts => (new Date(ts).getUTCHours() + 7) % 24;
// Diagram garis: pengajuan seharusnya (diminta) vs pengajuan berhasil (terpenuhi) vs jumlah barang retur, per hari (per bulan bila rentang > 62 hari)
function lineChart(D) {
  const { E, f, t } = D, rgs = returns.filter(x => inR(x.ts, f, t)); // total retur = jumlah data yang masuk di Laporan Retur
  const end = t || Date.now(), tsAll = E.map(e => e.ts).concat(rgs.map(x => x.ts));
  const start = f !== null ? f : (tsAll.length ? Math.min(...tsAll) : end - 29 * 864e5);
  const days = [], last = new Date(dayWIB(end) + 'T00:00:00Z').getTime();
  for (let d = new Date(dayWIB(start) + 'T00:00:00Z').getTime(); d <= last; d += 864e5) days.push(new Date(d).toISOString().slice(0, 10));
  const mon = days.length > 62, kOf = d => mon ? d.slice(0, 7) : d, keys = [...new Set(days.map(kOf))], m = {};
  keys.forEach(k => m[k] = { n: 0, a: 0, r: 0 });
  E.forEach(e => { const o = m[kOf(dayWIB(e.ts))]; if (o) { o.n += e.n || 0; o.a += e.a || 0 } });
  rgs.forEach(x => { const o = m[kOf(dayWIB(x.ts))]; if (o) o.r += 1 });
  const tn = keys.reduce((s, k) => s + m[k].n, 0), ta = keys.reduce((s, k) => s + m[k].a, 0), tr = keys.reduce((s, k) => s + m[k].r, 0);
  const head = `<div class="card hcard"><h3>Perbandingan: pengajuan seharusnya vs berhasil vs barang retur</h3><p class="hint">Per ${mon ? 'bulan' : 'hari'}, mengikuti Periode di atas. <b>Seharusnya</b> = pcs yang diminta di pengajuan; <b>Berhasil</b> = pcs pengajuan yang terpenuhi; <b>Barang retur</b> = jumlah data yang masuk di menu Laporan Retur pada tanggal input (retur tidak punya asal barang, jadi tidak ikut filter Asal Barang).</p>`;
  if (!tn && !ta && !tr) return head + '<div class="empty">Belum ada data pada periode / filter ini.</div></div>';
  const mx = Math.max(1, ...keys.map(k => Math.max(m[k].n, m[k].a, m[k].r))), W = 700, H = 270, pl = 44, pr = 14, pt = 12, pb = 28, ph = H - pt - pb, pw = W - pl - pr, N = keys.length;
  const X = i => pl + (N === 1 ? pw / 2 : i * pw / (N - 1)), Y = v => pt + ph - ph * v / mx, st = Math.ceil(N / 9), step = N === 1 ? pw : pw / (N - 1);
  const lbl = k => mon ? monLbl(k) : k.slice(8) + '/' + k.slice(5, 7), tip = k => mon ? monLbl(k) : k.split('-').reverse().join('-');
  let g = [0, .25, .5, .75, 1].map(q => { const y = Y(mx * q); return `<line x1="${pl}" x2="${W - pr}" y1="${y}" y2="${y}" class="gl"/><text x="${pl - 6}" y="${y + 4}" text-anchor="end" class="tx">${nf(Math.round(mx * q))}</text>` }).join('');
  [['n', 'l1', 'd1'], ['a', 'l2', 'd2'], ['r', 'l3', 'd3']].forEach(([f2, lc, dc]) => {
    g += `<polyline class="${lc}" points="${keys.map((k, i) => X(i).toFixed(1) + ',' + Y(m[k][f2]).toFixed(1)).join(' ')}"/>`;
    g += keys.map((k, i) => `<circle class="${dc}" cx="${X(i).toFixed(1)}" cy="${Y(m[k][f2]).toFixed(1)}" r="${N > 40 ? 2 : 3.5}"/>`).join('');
  });
  keys.forEach((k, i) => {
    g += `<g><title>${tip(k)}: seharusnya ${nf(m[k].n)} pcs, berhasil ${nf(m[k].a)} pcs, barang retur ${nf(m[k].r)} laporan</title><rect x="${X(i) - step / 2}" y="${pt}" width="${step}" height="${ph}" fill="transparent"/></g>`;
    if (i % st === 0) g += `<text x="${X(i)}" y="${H - 8}" text-anchor="middle" class="tx">${lbl(k)}</text>`;
  });
  return head + sumBar([stag('Total seharusnya', nf(tn) + ' pcs'), stag('Total berhasil', nf(ta) + ' pcs (' + pc(ta, tn) + '%)', 'in'), stag('Total barang retur', nf(tr) + ' laporan', 'del')]) +
    `<div class="lg"><span><i style="background:var(--pri)"></i>Pengajuan seharusnya</span><span><i class="ok"></i>Pengajuan berhasil</span><span><i class="bad"></i>Barang retur (laporan)</span></div>` +
    `<svg viewBox="0 0 ${W} ${H}" class="ch" role="img" aria-label="Diagram garis pengajuan seharusnya, pengajuan berhasil, dan jumlah laporan retur">${g}</svg></div>`;
}
function tabChart(D) {
  const { R, E, lead, f, t } = D, fin = x => inR(x.ts, f, t), H = [];
  const rets = returns.filter(fin), rgs = rgoods.filter(x => x.qty > 0 && x.src !== 'gd' && fin(x)), stock = stockRows();
  H.push(`<div class="card hcard"><h3>Grafik</h3><p class="hint">Mengikuti Periode dan Asal Barang di atas (Stok Produk selalu seluruh waktu; Retur tidak punya asal barang).</p></div>`);
  H.push(shd('Perbandingan'));
  H.push(lineChart(D));
  H.push(shd('Pengajuan'));
  const P = grp(R, r => r.prod, lead);
  H.push(hch('Produk teratas: diminta vs terpenuhi (pcs)', '10 produk dengan pcs diminta terbanyak.', P.map(g => ({ k: g.k, a: g.min, b: g.ada })), { la: 'Diminta', lb: 'Terpenuhi', unit: 'pcs', max: 10 }));
  H.push(hch('Status pengajuan (jumlah baris)', 'Selesai = ada ≥ diminta; Sebagian = sudah ada sebagian; Menunggu = belum ada.', [{ k: 'Selesai', a: R.filter(r => r.ada >= r.min).length, t: 'ok' }, { k: 'Sebagian', a: R.filter(r => r.ada > 0 && r.ada < r.min).length, t: 'mid' }, { k: 'Menunggu', a: R.filter(r => !r.ada).length, t: 'bad' }], { fixed: true, keep: true, la: 'Baris' }));
  const hA = Array(24).fill(0), hB = Array(24).fill(0); E.forEach(e => { const i = hrWIB(e.ts); hA[i] += e.n; hB[i] += e.a });
  H.push(hch('Pengajuan per jam input, WIB (pcs)', 'Jam berapa pengajuan paling sering diinput (hanya jam yang ada isinya).', hA.map((v, i) => ({ k: p2(i) + ':00 - ' + p2(i) + ':59', a: v, b: hB[i] })), { fixed: true, la: 'Diajukan', lb: 'Terpenuhi', unit: 'pcs' }));
  const wdA = [0, 0, 0, 0, 0, 0, 0], wdB = [0, 0, 0, 0, 0, 0, 0]; E.forEach(e => { wdA[wdOf(e.ts)] += e.n; wdB[wdOf(e.ts)] += e.a });
  H.push(hch('Pengajuan per hari dalam seminggu (pcs)', 'Hari mana permintaan paling ramai.', [1, 2, 3, 4, 5, 6, 0].map(i => ({ k: WD[i], a: wdA[i], b: wdB[i] })), { fixed: true, keep: true, la: 'Diajukan', lb: 'Terpenuhi', unit: 'pcs' }));
  H.push(hch('Per asal barang: diminta vs terpenuhi (pcs)', 'Perbandingan tiap sumber barang.', grp(R, r => r.src, lead).map(g => ({ k: g.k, a: g.min, b: g.ada })), { la: 'Diminta', lb: 'Terpenuhi', unit: 'pcs' }));
  H.push(shd('Retur'));
  H.push(hch('Status retur', 'Jumlah laporan retur per status.', [['On Progress', ''], ['Review', 'mid'], ['Done', 'ok'], ['Failed', 'bad']].map(([k, tc]) => ({ k, a: rets.filter(r => r.status === k).length, t: tc })), { fixed: true, keep: true, la: 'Laporan' }));
  H.push(hch('Per marketplace', 'Jumlah retur dan yang sudah Done.', aggBy(rets, r => r.mp || '(tanpa marketplace)', r => [1, r.status === 'Done' ? 1 : 0]), { la: 'Retur', lb: 'Done' }));
  H.push(hch('Barang retur per kondisi (pcs)', 'Baik / Kurang masuk gudang; Rusak / Lecet hanya tercatat di Barang Retur.', ['Baik', 'Kurang', 'Rusak', 'Lecet'].map(c => ({ k: c, a: sumK2(rgs.filter(x => brCondOf(x) === c), x => x.qty), t: RBAD.includes(c) ? 'bad' : 'ok' })), { fixed: true, keep: true, la: 'Qty', unit: 'pcs' }));
  H.push(shd('Stok'));
  H.push(hch('Stok per produk (pcs, seluruh waktu)', '10 produk dengan stok terbanyak (varian digabung).', aggBy(stock, g => g.prod, g => [g.qty]), { la: 'Stok', unit: 'pcs', max: 10 }));
  return H.join('');
}
/* ---------- GABUNG DATA (menu gembok): gabungkan beberapa file PDF / Excel hasil export menjadi satu laporan ---------- */
const MG = { files: [], opts: { mode: 'sections', sort: 'date', dedupe: true }, busy: 0 };
const MG_WORKER = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
const mgDate = s => { const m = String(s || '').match(/(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})(?:\D+(\d{1,2})[:.](\d{2}))?/); return m ? new Date(+m[3], +m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0)).getTime() : null };
const mgUniq = a => [...new Set(a.filter(Boolean))];
const mgT = t => t == null ? 1e18 : t;

// Baris mentah (hasil baca Excel / PDF) -> daftar bagian tabel. Pola: beberapa baris judul, lalu baris judul kolom (kolom pertama "No."), lalu baris data.
function mgSections(rows, fname) {
  const out = []; let pend = [], cur = null, hdr = false; // hdr = masih di area judul kolom (judul bisa terpotong 2 baris, mis. "Ada /" + "Diminta")
  rows.forEach(raw => {
    const r = raw.map(c => String(c == null ? '' : c).replace(/\s+/g, ' ').trim()), n = r.filter(Boolean).length;
    if (!n) { cur = null; pend = []; return } // baris kosong = pemisah antar tabel
    if (/^no\.?$/i.test(r[0]) && n >= 3) { // baris judul kolom
      let e = r.length; while (e && !r[e - 1]) e--;
      hdr = true;
      if (cur && !pend.length) return; // judul kolom berulang di halaman PDF berikutnya: tabel yang sama berlanjut
      cur = { file: fname, cols: r.slice(0, e), head: pend.slice(-6), rows: [] }; pend = []; out.push(cur); return;
    }
    if (cur && hdr && !r[0]) {
      if (!cur.rows.length) { r.forEach((x, i) => { if (x && i < cur.cols.length) cur.cols[i] = (cur.cols[i] + ' ' + x).trim() }); return } // sambungan judul kolom
      if (r.every((x, i) => !x || (cur.cols[i] || '').endsWith(x))) return; // sambungan judul yang berulang di halaman berikutnya
    }
    hdr = false;
    if (cur) {
      if (/^\d+$/.test(r[0]) && n >= 2) { const c = r.slice(0, cur.cols.length); while (c.length < cur.cols.length) c.push(''); cur.rows.push({ c }); return }
      if (!r[0] && cur.rows.length) { // lanjutan teks sel yang turun ke baris berikutnya
        const l = cur.rows[cur.rows.length - 1].c; r.forEach((x, i) => { if (x && i < l.length) l[i] = (l[i] + ' ' + x).trim() }); return;
      }
      cur = null;
    }
    pend.push(r.filter(Boolean).join(' ')); // baris teks judul (Laporan Purchase, Tanggal & Jam, Asal Barang, Pengajuan)
  });
  out.forEach(mgMeta);
  return out.filter(s => s.rows.length);
}
function mgMeta(s) {
  const pick = re => { for (const h of s.head) { const m = h.match(re); if (m) return m[1].trim() } return '' };
  s.tglTxt = pick(/^Tanggal[^:]*:\s*(.*)$/i);
  s.asal = pick(/Asal Barang\s*:\s*(.*?)\s*(?:Nama Admin\s*:|$)/i);
  s.adm = pick(/Nama Admin\s*:\s*(.*)$/i);
  s.th = pick(/^Pengajuan\s*:\s*(.*)$/i);
  s.title = s.head.find(h => !/^(Tanggal[^:]*|Asal Barang|Nama Admin|Pengajuan)\s*:/i.test(h)) || (s.cols.some(c => /surat jalan/i.test(c)) ? 'Laporan Purchase' : 'Laporan Gabungan');
  const di = s.cols.findIndex(c => /^tanggal/i.test(c)), si = s.cols.findIndex(c => /^asal$/i.test(c));
  s.rows.forEach(r => { r.ts = di >= 0 ? mgDate(r.c[di]) : null });
  if (!s.asal && si >= 0) s.asal = mgUniq(s.rows.map(r => r.c[si])).join(', ');
  const T = s.rows.map(r => r.ts).filter(x => x != null);
  s.t0 = T.length ? Math.min(...T) : null; s.t1 = T.length ? Math.max(...T) : null;
  s.num = /^no\.?$/i.test(s.cols[0]);
}

// ---- pembaca file ----
function mgFromXls(buf, name, ext) {
  if (!window.XLSX) throw new Error('Library Excel gagal dimuat. Pastikan terhubung ke internet.');
  const wb = ext === 'csv' ? XLSX.read(new TextDecoder('utf-8').decode(buf), { type: 'string' }) : XLSX.read(buf, { type: 'array' });
  let S = [];
  wb.SheetNames.forEach(n => { S = S.concat(mgSections(XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: false, defval: '' }), name)) });
  return S;
}
// PDF teks (hasil export aplikasi ini): kata dikelompokkan per baris lewat posisi Y, lalu per kolom lewat posisi X judul kolom
function mgPdfRows(pages) { // pages: [[{s, x, y, w}]] -> baris mentah
  const rows = []; let colX = null;
  pages.forEach(items => {
    items = items.filter(i => i.s && i.s.trim()).map(i => ({ s: i.s.trim(), x: i.x, y: i.y, w: i.w || 0 })).sort((a, b) => b.y - a.y || a.x - b.x);
    const lines = [];
    items.forEach(it => { const L = lines[lines.length - 1]; if (L && Math.abs(L.y - it.y) <= 2.5) L.it.push(it); else lines.push({ y: it.y, it: [it] }) });
    lines.forEach(L => {
      const m = [];
      L.it.sort((a, b) => a.x - b.x).forEach(it => { const p = m[m.length - 1]; if (p && it.x - (p.x + p.w) < 1.2) { p.s += (it.x - (p.x + p.w) > 0.4 ? ' ' : '') + it.s; p.w = it.x + it.w - p.x } else m.push(Object.assign({}, it)) });
      if (/^no\.?$/i.test(m[0].s) && m.length >= 3) { colX = m.map(i => i.x); rows.push(m.map(i => i.s)); return }
      if (!colX) { rows.push([m.map(i => i.s).join(' ')]); return }
      const r = colX.map(() => '');
      m.forEach(it => { let c = 0; colX.forEach((x, i) => { if (x <= it.x + 2) c = i }); r[c] = (r[c] ? r[c] + ' ' : '') + it.s });
      rows.push(r);
    });
  });
  return rows;
}
async function mgFromPdf(buf, name) {
  if (!window.pdfjsLib) throw new Error('Library pembaca PDF gagal dimuat. Pastikan terhubung ke internet.');
  pdfjsLib.GlobalWorkerOptions.workerSrc = MG_WORKER;
  const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(buf) }).promise, pages = [];
  for (let p = 1; p <= pdf.numPages; p++) {
    const tc = await (await pdf.getPage(p)).getTextContent();
    pages.push(tc.items.map(i => ({ s: i.str, x: i.transform[4], y: i.transform[5], w: i.width })));
  }
  return mgSections(mgPdfRows(pages), name);
}
async function mgReadFile(file) {
  const ext = (file.name.split('.').pop() || '').toLowerCase(), buf = await file.arrayBuffer();
  if (ext === 'pdf') return mgFromPdf(buf, file.name);
  if (ext === 'xlsx' || ext === 'xls' || ext === 'csv') return mgFromXls(buf, file.name, ext);
  throw new Error('Format .' + ext + ' tidak didukung. Gunakan PDF, Excel (.xlsx / .xls), atau CSV.');
}
async function mgAdd(list) {
  for (const f of list) {
    const rec = { name: f.name, sections: [], err: '' };
    MG.busy++; mgRender();
    try {
      rec.sections = await mgReadFile(f);
      if (!rec.sections.length) rec.err = 'Tabel tidak ditemukan. Gunakan file hasil export Purchase / Pengajuan (kolom pertama "No."). PDF hasil scan atau foto tidak bisa dibaca.';
    } catch (e) { console.error('gabung', e); rec.err = (e && e.message) || String(e) }
    MG.busy--; MG.files.push(rec); try { mgEnrich() } catch (e) { console.error('cocokkan', e) } mgRender();
  }
}

// ---- isi kolom "Ada" yang kosong (export Pengajuan) dari data Pengajuan / Input / Purchase / Riwayat ----
// Hanya diisi bila cocok PERSIS satu pengajuan (produk, varian, asal, tahap, admin, jam input, dan jumlah diminta) dan angkanya sama dengan data Purchase. Selain itu dibiarkan kosong + dilaporkan.
const mgNorm = s => String(s || '').replace(/\s+/g, ' ').trim().toUpperCase();
const mgVn = s => { s = mgNorm(s); return s === '-' ? '' : s };
const mgTh = s => { const m = String(s || '').match(/(\d+)/); return m ? +m[1] : 0 };
const mgMin = t => Math.floor(t / 60000);
function mgPool() {
  const out = [], seen = new Set(), live = new Map(reqs.map(r => [r.id, r])), rec = {};
  records.forEach(x => { if (x.rid) rec[x.rid] = Math.max(rec[x.rid] || 0, Number(x.ada) || 0) });
  const add = (s, r, from) => {
    const k = [mgNorm(s.prod), mgVn(s.vn), mgNorm(s.src), Number(s.tahap) || 0].join('|'), u = r.id + '#' + k + '#' + mgNorm(s.adm);
    if (seen.has(u)) return; seen.add(u);
    out.push({ k, adm: mgNorm(s.adm), r, from, rec: from === 'Riwayat (dihapus)' ? null : (rec[r.id] || 0) });
  };
  reqs.forEach(r => add(r, r, 'Pengajuan'));
  const gone = new Map(); // pengajuan yang sudah dihapus: ambil kondisi terakhir dari Riwayat
  hlog.slice().sort((a, b) => a.ts - b.ts).forEach(e => {
    let D; try { D = JSON.parse(e.docs) } catch (x) { return }
    D.forEach(d => {
      if (d.c !== 'requests') return;
      [d.b, d.a].forEach(s => { if (s && s.id && s.prod && live.has(s.id)) add(s, live.get(s.id), 'Riwayat (nama lama)') }); // nama / asal lama pada pengajuan yang masih ada
      const s = e.act === 'hapus' ? d.b : (d.a || d.b);
      if (s && s.id && s.prod && !live.has(s.id)) gone.set(s.id, s);
    });
  });
  gone.forEach(s => add(s, s, 'Riwayat (dihapus)'));
  const idx = new Map(); out.forEach(c => { (idx.get(c.k) || idx.set(c.k, []).get(c.k)).push(c) });
  return idx;
}
function mgFillSec(s, idx) {
  const C = s.cols, f = re => C.findIndex(c => re.test(c)), qi = f(/ada\s*\/\s*diminta/i), pi = f(/produk/i), vi = f(/^varian/i), si = f(/^asal$/i), ti = f(/^pengajuan$/i), di = f(/^tanggal/i);
  s.qi = qi; if (qi < 0 || pi < 0 || di < 0) return;
  const admF = s.adm && s.adm !== '-' && !s.adm.includes(',') ? mgNorm(s.adm) : '';
  s.rows.forEach(r => {
    if (r.fx) r.c[qi] = r.fx.orig; // pencocokan ulang: mulai dari isi asli file
    const m = String(r.c[qi]).match(/^\/\s*(\d+)\s*(?:pcs)?$/i);
    if (!m) { r.fx = null; return }
    const min = +m[1], fx = r.fx = { orig: r.c[qi], st: 'none', note: '' };
    if (r.ts == null) { fx.note = 'Tanggal pada baris tidak terbaca'; return }
    const src = si >= 0 ? r.c[si] : s.asal, th = ti >= 0 ? mgTh(r.c[ti]) : mgTh(s.th), rm = mgMin(r.ts);
    const cands = (idx.get([mgNorm(r.c[pi]), mgVn(vi >= 0 ? r.c[vi] : ''), mgNorm(src), th].join('|')) || []).filter(c => !admF || c.adm === admF);
    const hit = new Map(); // id pengajuan -> {c, a: Set jumlah ada}
    cands.forEach(c => {
      const E = reqEntries(c.r), put = a => { const h = hit.get(c.r.id) || hit.set(c.r.id, { c, a: new Set() }).get(c.r.id); h.a.add(a) };
      E.forEach((e, j) => {
        if (mgMin(e.ts) !== rm) return;
        let n = 0, a = 0;
        for (let k = j; k < E.length; k++) { n += E[k].n; a += E[k].a; if (n === min) { put(a); break } if (n > min) break }
      });
      if (mgMin(c.r.ts) === rm && Number(c.r.min) === min) put(Number(c.r.ada) || 0); // pengajuan utuh (jam input pertama)
    });
    if (!hit.size) { fx.note = 'Tidak ada pengajuan yang cocok (produk, varian, asal, tahap, jam input, dan jumlah diminta ' + min + ')'; return }
    if (hit.size > 1) { fx.st = 'ambig'; fx.note = hit.size + ' pengajuan sama persis (kemungkinan beda admin / dobel), tidak dipilihkan'; return }
    const h = [...hit.values()][0];
    if (h.a.size > 1) { fx.st = 'ambig'; fx.note = 'Angka ada tidak tunggal pada data pengajuan'; return }
    const a = [...h.a][0], tot = Number(h.c.r.ada) || 0;
    if (h.c.rec !== null && h.c.rec !== tot) { fx.st = 'conflict'; fx.note = 'Data Pengajuan menunjukkan ada ' + tot + ', tetapi Purchase mencatat ' + h.c.rec + '. Periksa manual'; return }
    r.c[qi] = a + ' / ' + min + ' pcs'; fx.st = 'ok'; fx.from = h.c.from; fx.note = 'Dari ' + h.c.from;
  });
}
function mgEnrich() {
  const idx = mgPool();
  MG.files.forEach(f => f.sections.forEach(s => mgFillSec(s, idx)));
}

// ---- penggabungan ----
function mgBuild() {
  const o = MG.opts, S = [];
  MG.files.forEach((f, fi) => f.sections.forEach((s, si) => S.push({ s, fi, si })));
  S.sort(o.sort === 'date' ? (a, b) => mgT(a.s.t0) - mgT(b.s.t0) || a.fi - b.fi || a.si - b.si : (a, b) => a.fi - b.fi || a.si - b.si);
  const sig = s => s.cols.join('|').toLowerCase(), G = new Map(), f_name = i => MG.files[i].name;
  S.forEach(({ s, fi }) => {
    const k = o.mode === 'sections' ? 'k' + G.size : o.mode === 'group' ? [sig(s), s.asal, s.adm, s.th].join('#') : sig(s);
    let g = G.get(k); if (!g) G.set(k, g = { cols: s.cols, num: s.num, qi: s.qi, parts: [], rows: [] });
    g.parts.push(s); s.rows.forEach(r => g.rows.push({ c: r.c, ts: r.ts, fi, adm: s.adm, th: s.th, fx: r.fx, fname: f_name(fi) }));
  });
  let dups = 0, total = 0; const seen = new Map();
  const sections = [...G.values()].map(g => {
    if (o.dedupe) g.rows = g.rows.filter(r => { // baris sama persis yang muncul di file lain dibuang (di file yang sama dibiarkan)
      const k = sig(g) + '#' + r.adm + '#' + r.th + '#' + r.c.slice(g.num ? 1 : 0).join('|'), f0 = seen.get(k);
      if (f0 === undefined) { seen.set(k, r.fi); return true }
      if (f0 === r.fi) return true; dups++; return false;
    });
    return g;
  }).filter(g => g.rows.length);
  sections.forEach(g => {
    if (o.mode !== 'sections' && o.sort === 'date') g.rows.sort((a, b) => mgT(a.ts) - mgT(b.ts)); // urutan stabil: baris dengan jam sama tetap berurut seperti aslinya
    if (g.num) g.rows = g.rows.map((r, i) => Object.assign({}, r, { c: [String(i + 1)].concat(r.c.slice(1)) }));
    const P = g.parts, t = g.rows.map(r => r.ts).filter(x => x != null);
    g.srcs = mgUniq(P.flatMap(p => (p.asal || '').split(/\s*,\s*/))); g.adms = mgUniq(P.map(p => p.adm));
    const tgl = P.length === 1 && P[0].tglTxt ? P[0].tglTxt : t.length ? dLong(Math.min(...t)) + ' - ' + dLong(Math.max(...t)) : (mgUniq(P.map(p => p.tglTxt)).join(' ; ') || '-');
    g.head = [P[0].title, 'Tanggal & Jam: ' + tgl, 'Asal Barang: ' + (g.srcs.join(', ') || '-') + '     Nama Admin: ' + (g.adms.join(', ') || '-')];
    if (P.some(p => p.th)) g.head.push('Pengajuan : ' + (mgUniq(P.map(p => p.th)).join(', ') || '-'));
    total += g.rows.length;
  });
  return { sections, dups, total };
}
const mgFn = (R, ext) => { const A = mgUniq(R.sections.flatMap(s => s.srcs)), M = mgUniq(R.sections.flatMap(s => s.adms)); return fileName(A.length === 1 ? A[0] : '', M.length === 1 ? M[0] : 'SEMUA', 'GABUNG', ext) };
function mgExcel() { // format sama dengan export Purchase: tiap bagian = judul + tabel, jarak 5 baris kosong
  if (!window.XLSX) return alert('Library Excel gagal dimuat. Pastikan terhubung ke internet.');
  const R = mgBuild(); if (!R.sections.length) return alert('Belum ada data untuk diexport.');
  const aoa = [], merges = [], W = [];
  R.sections.forEach((s, i) => {
    if (i) for (let n = 0; n < 5; n++) aoa.push([]);
    s.head.forEach(h => { merges.push({ s: { r: aoa.length, c: 0 }, e: { r: aoa.length, c: s.cols.length - 1 } }); aoa.push([h]) });
    aoa.push(s.cols); s.rows.forEach(r => aoa.push(r.c));
    s.cols.forEach((c, j) => { W[j] = Math.max(W[j] || 0, c.length, ...s.rows.map(r => (r.c[j] || '').length)) });
  });
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!merges'] = merges; ws['!cols'] = W.map(w => ({ wch: Math.min(40, Math.max(8, w + 2)) }));
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Gabungan');
  XLSX.writeFile(wb, mgFn(R, 'xlsx'));
}
function mgPdf() {
  if (!window.jspdf) return alert('Library PDF gagal dimuat. Pastikan terhubung ke internet.');
  const R = mgBuild(); if (!R.sections.length) return alert('Belum ada data untuk diexport.');
  const doc = new jspdf.jsPDF({ orientation: 'landscape' }), H = doc.internal.pageSize.getHeight();
  let y = 15;
  R.sections.forEach((s, i) => {
    if (i) y += 30; // jarak 5 baris
    if (y + 50 > H - 10) { doc.addPage(); y = 15 }
    doc.setFontSize(16); doc.setFont(undefined, 'bold'); doc.text(s.head[0], 14, y);
    doc.setFontSize(10); doc.setFont(undefined, 'normal');
    s.head.slice(1).forEach((h, j) => doc.text(h, 14, y + 7 + j * 6));
    doc.autoTable({ startY: y + 7 + (s.head.length - 1) * 6 + 3, headStyles: { fillColor: [74, 123, 208] }, head: [s.cols], body: s.rows.map(r => r.c) });
    y = doc.lastAutoTable.finalY;
  });
  doc.save(mgFn(R, 'pdf'));
}

// ---- tampilan ----
function tabMerge() {
  const o = MG.opts, sl = (a, b) => a === b ? ' selected' : '';
  return `<div id="mgRoot">
  <div class="card">
    <h3>Gabung Data</h3>
    <p class="hint">Upload dua file atau lebih (PDF atau Excel) hasil export Purchase / Pengajuan, pilih cara gabungnya, lalu export ke PDF atau Excel dengan format laporan yang sama seperti export Purchase. PDF harus PDF teks hasil export aplikasi ini; PDF hasil scan atau foto tidak bisa dibaca.</p>
    <div class="mgdrop" id="mgDrop"><b>Tarik file ke sini</b><span>atau</span><button class="btn sm" type="button" data-mgpick>Pilih file</button><small>PDF, XLSX, XLS, CSV. Boleh pilih banyak file sekaligus.</small><input type="file" id="mgFile" accept=".pdf,.xlsx,.xls,.csv" multiple hidden></div>
    <div id="mgList"></div>
  </div>
  <div class="card">
    <h3>Pilihan gabung</h3>
    <div class="exf">
      <div><label>Cara gabung</label><select id="mgMode"><option value="sections"${sl(o.mode, 'sections')}>Tiap bagian tetap terpisah (berurutan, seperti file aslinya)</option><option value="group"${sl(o.mode, 'group')}>Satukan bagian dengan Asal + Admin + Pengajuan yang sama</option><option value="one"${sl(o.mode, 'one')}>Satu tabel saja (semua baris digabung)</option></select></div>
      <div><label>Urutan</label><select id="mgSort"><option value="date"${sl(o.sort, 'date')}>Tanggal (terlama dulu)</option><option value="file"${sl(o.sort, 'file')}>Urutan file yang diupload</option></select></div>
      <div><label>Data dobel</label><select id="mgDup"><option value="1"${sl(o.dedupe ? '1' : '0', '1')}>Buang baris yang sama persis antar file</option><option value="0"${sl(o.dedupe ? '1' : '0', '0')}>Biarkan semua baris</option></select></div>
    </div>
  </div>
  <div class="card">
    <h3>Hasil gabungan</h3>
    <div id="mgPrev"></div>
    <div class="mgx"><button class="btn" type="button" data-mgx="xls">Export Excel</button><button class="btn" type="button" data-mgx="pdf">Export PDF</button><button class="btn ghost" type="button" data-mgx="fill">Cocokkan ulang kolom Ada</button><button class="btn ghost" type="button" data-mgx="clr">Kosongkan semua file</button></div>
  </div>
  </div>`;
}
function mgRender() {
  const L = $('#mgList'), P = $('#mgPrev'); if (!L || !P) return;
  const cnt = f => f.sections.reduce((a, s) => a + s.rows.length, 0);
  L.innerHTML = MG.files.map((f, i) => `<div class="mgf${f.err ? ' bad' : ''}"><div><b>${esc(f.name)}</b><small>${f.err ? esc(f.err) : f.sections.length + ' bagian tabel, ' + NF(cnt(f)) + ' baris'}</small></div><button class="btn ghost sm dng" type="button" data-mgdel="${i}">Hapus</button></div>`).join('') + (MG.busy ? '<p class="hint">Membaca file...</p>' : '');
  const R = mgBuild(), ok = R.sections.length > 0;
  $$('#mgRoot [data-mgx="xls"],#mgRoot [data-mgx="pdf"]').forEach(b => b.disabled = !ok);
  $$('#mgRoot [data-mgx="clr"],#mgRoot [data-mgx="fill"]').forEach(b => b.disabled = !MG.files.length);
  if (!ok) { P.innerHTML = '<p class="hint">Belum ada hasil. Upload file di atas, hasilnya langsung tampil di sini.</p>'; return }
  let left = 200;
  const FX = []; MG.files.forEach(f => f.sections.forEach(s => s.rows.forEach(r => { if (r.fx) FX.push({ f: f.name, s, r }) })));
  const okN = FX.filter(x => x.r.fx.st === 'ok').length, bad = FX.filter(x => x.r.fx.st !== 'ok'), pi = s => s.cols.findIndex(c => /produk/i.test(c)), vi = s => s.cols.findIndex(c => /^varian/i.test(c));
  const rep = !FX.length ? '' : `<div class="mgrep"><b>Kolom "Ada" yang kosong di file: ${NF(FX.length)} baris</b><div>Terisi otomatis dan cocok persis: <b>${NF(okN)}</b> (disorot hijau). Dibiarkan kosong karena belum pasti: <b>${NF(bad.length)}</b>.</div>${reqs.length ? '' : '<div class="hint">Data Pengajuan belum termuat. Tunggu sinkron lalu klik "Cocokkan ulang kolom Ada".</div>'}${bad.length ? '<details><summary>Lihat baris yang tidak diisi</summary>' + bad.slice(0, 60).map(x => '<div class="mgbad">' + esc(x.f) + ' · ' + esc(x.r.c[pi(x.s)] || '') + (x.r.c[vi(x.s)] && x.r.c[vi(x.s)] !== '-' ? ' ' + esc(x.r.c[vi(x.s)]) : '') + ' · ' + esc(x.r.c[1] || '') + '<small>' + esc(x.r.fx.note) + '</small></div>').join('') + (bad.length > 60 ? '<p class="hint">+ ' + (bad.length - 60) + ' baris lain.</p>' : '') + '</details>' : ''}</div>`;
  P.innerHTML = rep + `<div class="mgk">${kpi('File terbaca', MG.files.filter(f => f.sections.length).length)}${kpi('Bagian tabel', R.sections.length)}${kpi('Total baris', NF(R.total))}${kpi('Dobel dibuang', NF(R.dups), '', R.dups ? 'mid' : 'ok')}</div>` +
    R.sections.map(s => {
      const take = s.rows.slice(0, Math.max(0, left)); left -= take.length;
      return `<div class="mgsec"><div class="mgh"><b>${esc(s.head[0])}</b>${s.head.slice(1).map(h => '<div>' + esc(h) + '</div>').join('')}</div><div class="tw"><table class="mgt"><thead><tr>${s.cols.map(c => '<th>' + esc(c) + '</th>').join('')}</tr></thead><tbody>${take.map(r => '<tr>' + r.c.map((x, j) => '<td' + (r.fx && r.fx.st === 'ok' && j === s.qi ? ' class="mgfill" title="' + esc(r.fx.note) + '"' : '') + '>' + esc(x) + '</td>').join('') + '</tr>').join('')}</tbody></table></div>${take.length < s.rows.length ? '<p class="hint">+ ' + NF(s.rows.length - take.length) + ' baris lain tidak ditampilkan di pratinjau, tetap ikut diexport.</p>' : ''}</div>`;
    }).join('');
}
{
  const ow = $('#owBody');
  ow.addEventListener('change', e => {
    const t = e.target;
    if (t.id === 'mgFile') { const fs = [...t.files]; t.value = ''; mgAdd(fs) }
    if (t.id === 'mgMode') { MG.opts.mode = t.value; mgRender() }
    if (t.id === 'mgSort') { MG.opts.sort = t.value; mgRender() }
    if (t.id === 'mgDup') { MG.opts.dedupe = t.value === '1'; mgRender() }
  });
  ow.addEventListener('click', e => {
    if (e.target.closest('[data-mgpick]')) $('#mgFile').click();
    const d = e.target.closest('[data-mgdel]'); if (d) { MG.files.splice(+d.dataset.mgdel, 1); mgRender() }
    const x = e.target.closest('[data-mgx]');
    if (x) { const k = x.dataset.mgx; if (k === 'xls') mgExcel(); else if (k === 'pdf') mgPdf(); else if (k === 'fill') { mgEnrich(); mgRender() } else { MG.files = []; mgRender() } }
  });
  ow.addEventListener('dragover', e => { const z = e.target.closest('#mgDrop'); if (z) { e.preventDefault(); z.classList.add('over') } });
  ow.addEventListener('dragleave', e => { const z = e.target.closest('#mgDrop'); if (z) z.classList.remove('over') });
  ow.addEventListener('drop', e => { const z = e.target.closest('#mgDrop'); if (z) { e.preventDefault(); z.classList.remove('over'); mgAdd([...e.dataTransfer.files]) } });
}

function renderOw() {
  if (!owOk) return;
  if ((owTab === 'daily' || owTab === 'anom') && document.activeElement && document.activeElement.closest && document.activeElement.closest('#owBody input')) return; // jangan hapus nomor WhatsApp yang sedang diketik
  $$('.otabs button').forEach(b => b.classList.toggle('on', b.dataset.o === owTab));
  const fx = $('#ow .exf'); if (fx) fx.style.display = (owTab === 'merge' || owTab === 'anom' || owTab === 'daily') ? 'none' : ''; // filter periode tidak berlaku untuk Gabung Data
  if (owTab === 'merge') { if (!$('#mgRoot')) $('#owBody').innerHTML = tabMerge(); mgRender(); return } // jangan digambar ulang tiap data masuk, supaya file yang sudah diupload tidak hilang
  const D = owData();
  $('#owBody').innerHTML = { sum: tabSum, prod: tabProd, adm: tabAdm, rec: tabReco, merge: tabMerge, daily: window.tabDaily }[owTab || 'sum'](D);
}
// ---- gerbang kode & kontrol akses ----
function openOw() { if (owOk) return go('ow'); $('#gCode').value = ''; msg('#gMsg', ''); $('#gmdl').hidden = false; $('#gCode').focus() }
function tryOw() {
  if ($('#gCode').value.trim() !== OW_CODE) return msg('#gMsg', 'Kode salah.');
  owOk = true; $('#gmdl').hidden = true; go('ow');
}
function lockOw() { owOk = false; MG.files = []; $('#owBody').innerHTML = ''; go('pg') }
$('#lockBtn').onclick = openOw; $('#gOk').onclick = tryOw; $('#gCancel').onclick = () => $('#gmdl').hidden = true;
$('#gCode').addEventListener('keydown', e => { if (e.key === 'Enter') tryOw() });
$('#owLock').onclick = lockOw;
$$('.otabs button').forEach(b => b.onclick = () => { owTab = b.dataset.o; roleDirty = false; renderOw() });
['#owPer', '#owFrom', '#owTo', '#owSrc'].forEach(x => { $(x).addEventListener('input', renderOw); $(x).addEventListener('change', renderOw) });
function forceLogout(note) { store.set('pp_session', null); me = null; renderWho(); applyRole(); refresh(); showAuth('in'); authMsg(note || '') }
let rpUser = null;
$('#owBody').addEventListener('click', e => {
  const m = e.target.closest('[data-owmore]'), r = e.target.closest('[data-owreset]'), d = e.target.closest('[data-owdel]');
  if (m) { owMore[m.dataset.owmore] = !owMore[m.dataset.owmore]; renderOw() }
  if (r) { rpUser = r.dataset.owreset; $('#rpInfo').textContent = '@' + rpUser; $('#rpPass').value = ''; msg('#rpMsg', ''); $('#rpmdl').hidden = false; $('#rpPass').focus() }
  if (d) delAccess(d.dataset.owdel);
});
$('#owBody').addEventListener('change', e => {
  const s = e.target.closest('[data-owsort]'); if (s) { owSort = s.value; renderOw() }
  const ac = e.target.closest('[data-ac]'); if (ac) { const [u, k] = ac.dataset.ac.split('|'); setAccess(u, k, ac.checked) }
  const rs = e.target.closest('[data-owrole]'); if (rs) setRole(rs.dataset.owrole, [...rs.querySelectorAll('input:checked')].map(c => c.value));
  if (e.target.closest('[data-rp],[data-rdesc],#owDef,[data-rsu]')) roleDirty = true;
});
$('#owBody').addEventListener('input', e => { if (e.target.closest('[data-rdesc]')) roleDirty = true });
$('#owBody').addEventListener('click', e => { const rr = e.target.closest('[data-acreset]'); if (rr) { const a = admins.find(x => x.username === rr.dataset.acreset); if (a && confirm('Kembalikan akses @' + a.username + ' mengikuti rolenya?')) { const rec = Object.assign({}, a); delete rec.allow; delete rec.deny; saveAcc(rec) } }
  if (e.target.closest('[data-rolesave]')) saveRoles(); if (e.target.closest('[data-rolereset]')) resetRoles() });
async function delAccess(u) {
  if (isSys(u)) return alert('Akun khusus ini dilindungi dan tidak bisa dihapus.');
  const a = admins.find(x => x.username === u); if (!a) return;
  if (!confirm('Hapus akses admin "' + a.name + '" (@' + u + ')?\nAkun ini tidak bisa login lagi. Data yang pernah diinput tetap tersimpan.')) return;
  try {
    if (db) await withTimeout(db.collection('admins').doc(u).delete());
    else { const o = store.get('pp_admins', {}); delete o[u]; store.set('pp_admins', o) }
    admins = admins.filter(x => x.username !== u);
    if (me && me.username === u) forceLogout('Akses akun ini telah dihapus.');
    renderOw(); fillAdm();
  } catch (err) { console.error(err); alert('Gagal menghapus akses: ' + authErr(err, '')) }
}
async function doReset() {
  const p = $('#rpPass').value.trim(), a = admins.find(x => x.username === rpUser);
  if (!a) return $('#rpmdl').hidden = true;
  if (p.length < 4) return msg('#rpMsg', 'Password minimal 4 karakter.');
  const rec = Object.assign({}, a, { pass: pwHash(a.username, p) });
  try {
    if (db) await withTimeout(db.collection('admins').doc(a.username).set(rec));
    else { const o = store.get('pp_admins', {}); o[a.username] = rec; store.set('pp_admins', o); admins = admins.map(x => x.username === a.username ? rec : x) }
    $('#rpmdl').hidden = true; alert('Password @' + a.username + ' berhasil diganti.');
  } catch (err) { console.error(err); msg('#rpMsg', authErr(err, 'Gagal mengganti password.')) }
}
$('#rpOk').onclick = doReset; $('#rpCancel').onclick = () => $('#rpmdl').hidden = true;
$('#rpPass').addEventListener('keydown', e => { if (e.key === 'Enter') doReset() });
// akun yang aksesnya dihapus langsung dikeluarkan di perangkat mana pun
// (pengecekan ini sudah digabung ke listener admins di startSync, agar koleksi admins tidak dibaca dua kali)

pgVarUI(); addBlock(); startSync();
if (!db) ensureSuper(); // mode lokal
if (!db && admFixN) { commit(); store.set('pp_admins', Object.fromEntries(admins.map(a => [a.username, a]))) } // simpan nama admin yang sudah dikapitalkan (mode lokal)
applyRole();
/* filter selalu kosong saat halaman dibuka atau di-refresh (browser suka mengembalikan isian filter / nama admin terakhir setelah refresh) */
const FIL_SEL = '.exf input,.exf select,#fl input,#fl select,.inh input,.inh select,.bds input,#pSearch,#gdSearch';
$$(FIL_SEL).forEach(el => el.setAttribute('autocomplete', 'off')); // autocomplete=off: browser tidak menyimpan isian ini untuk dipulihkan saat refresh berikutnya
function clearFilters() {
  $$(FIL_SEL).forEach(el => {
    if (el.type === 'file' || el.type === 'checkbox' || el.type === 'button') return;
    if (el.tagName === 'SELECT') el.selectedIndex = 0; else el.value = '';
    el._upd && el._upd();
  });
  refresh();
}
clearFilters();
window.addEventListener('load', () => setTimeout(clearFilters, 0)); // pemulihan isian oleh browser bisa terjadi setelah script ini berjalan
window.addEventListener('pageshow', e => { if (e.persisted) clearFilters() });
/* penutup popup welcome dipasang di index.html, agar tetap bisa ditutup walau script lain error */