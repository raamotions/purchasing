/* ========== COD GAGAL (menu Retur) ==========
   Dimuat setelah script.js: memakai helper & data milik script.js (commit, msg, esc, dayWIB, openState, snBeep, dst).
   Data: koleksi Firestore "codfail" (1 dokumen per resi yang discan) dan dokumen settings/cfdata (manifest + data BigSeller). */
const CF_EKS = ['J&T', 'SPX', 'GTL', 'SI CEPAT', 'CARGO', 'JNE', 'LEX'];
const CF_ST = ['Baik', 'Barang ditukar', 'Rusak', 'Kurang', 'Salah barang', 'Punya Kantor', 'Lost Scan', 'Di Luar Karung', 'Karung Kantor'];
const CF_MAN = ['Punya Kantor', 'Lost Scan', 'Di Luar Karung', 'Karung Kantor']; // status yang membuka kolom No. Manifest untuk diketik manual
const cfYlCls = st => st === 'Punya Kantor' ? 'cfwait' : st === 'Lost Scan' ? 'cfwarn' : ''; // Punya Kantor & Lost Scan: baris kuning (semua ekspedisi, termasuk J&T)
const CF_COLS = ['No', 'Tgl Transaksi', 'Nomor Resi Pengembalian', 'Nama Toko', 'Check Status', 'Check Deskripsi', 'Ket. Karung', 'Tgl Check', 'Waktu Check'];
const CF_W = [6, 14, 26, 28, 18, 22, 14, 14, 9];
const CF_H = { // nama kolom Excel BigSeller (huruf kecil)
  toko: ['toko bigseller', 'nama toko', 'toko'],
  pes: ['nomor pesanan', 'no pesanan', 'no. pesanan', 'id pesanan'],
  resi: ['nomor resi', 'no resi', 'no. resi'],
  ret: ['nomor resi pesanan pengembalian', 'nomor resi pengembalian', 'no resi pengembalian', 'no. resi pengembalian']
};
const cfDt = ts => dayWIB(ts).split('-').reverse().join('/'); // 27/11/2026
const cfTm = ts => new Date(ts).toLocaleTimeString('en-GB', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }); // 15:32
const cfFine = () => !(window.matchMedia && matchMedia('(pointer:coarse)').matches); // true = ada mouse/keyboard (bukan layar sentuh)

/* ---------- pilihan ---------- */
$('#cfMEks').innerHTML = [['SPX', 'SPX'], ['J&T', 'J&T Express'], ['CARGO', 'Cargo']].map(o => `<option value="${esc(o[0])}">${esc(o[1])}</option>`).join(''); // dropdown Ekspedisi Manifest
['#cfFE'].forEach(id => $(id).innerHTML = '<option value="">Semua</option>' + CF_EKS.map(e => `<option>${esc(e)}</option>`).join(''));
$('#cfMEks').value = store.get('cf_eks', '') || 'SPX'; if (!$('#cfMEks').value) $('#cfMEks').value = 'SPX'; // ekspedisi scan = Ekspedisi manifest
$('#cfKrg').value = store.get('cf_krg', 36);
$('#cfMD').value = dayWIB(Date.now()); // tanggal manifest (bisa diganti, mis. 25 / 26)
caps($('#cfResi'));

/* ---------- data manifest & BigSeller ---------- */
const cfM = () => (cfData && cfData.mf) || [];
const cfB = () => (cfData && cfData.bs) || [];
let cfBsK = null, cfBsM = null;
const cfKey = v => String(v == null ? '' : v).toUpperCase().replace(/[^A-Z0-9]/g, ''); // kunci pencocokan seragam: spasi, strip, titik, dll. tidak membedakan nomor
const cfEksByResi = r => { const t = String(r || '').toUpperCase(); return t.startsWith('SPX') ? 'SPX' : t.startsWith('JY') ? 'J&T' : /^(570|201)/.test(t) ? 'CARGO' : '' };
function cfBsMap() { // resi / resi pengembalian -> {toko, pes, resi, ret}
  const a = cfB(); if (cfBsK === a && cfBsM) return cfBsM;
  const m = new Map();
  a.forEach(s => { const p = s.split('\t'), o = { toko: p[0] || '', pes: p[1] || '', resi: p[2] || '', ret: p[3] || '', d: p[4] || '', e: p[5] || '', st: p[6] || '', ds: p[7] || '', mn: p[8] || '' }; const ek = o.e || cfEksByResi(o.resi); if (cfKey(o.resi)) m.set(cfKey(o.resi), o); if (cfKey(o.ret) && ek !== 'J&T' && ek !== 'CARGO') m.set(cfKey(o.ret), o) }); // J&T & Cargo: hanya kolom Z yang dicocokkan, kolom AE tidak
  cfBsK = a; return cfBsM = m;
}
const cfEntry = r => cfBsMap().get(cfKey(r)) || null;
// Toko yang diambil dari kolom B (Toko BigSeller). Baris toko lain dibuang. Pencocokan tidak peduli huruf besar/kecil, spasi, garis bawah.
// Nama dalam kurung (alias BigSeller) dan variasi ejaan yang ada di file ikut didaftarkan.
const BS_TOKO = [
  'Sukses Acc Motorshop', 'Sukses Acc1', 'Sukses Aksesoris Motor', 'Shinesanz Shop', 'Pusat Variasi Motor', 'JFM Motor', // TikTok
  'Sukses Acc Motor', 'Shinesanz_Motor', 'Santix2', 'Shinesanz Motor', 'Fortune Star Shop', 'JFM 2', 'Pusat Variasi Motorsport', 'Gorilla Motor', 'Kaylie Motor', 'Mario Racing', 'Roda Dua Store', 'Roda Dua Stores', // Shopee
  'Shinesanz', 'PVM', 'PVM Speed', // Lazada
  'shinesanzz shop1', // ditambahkan atas permintaan (toko milik sendiri)
  'Sukses Aksesoris Motor2' // ditambahkan atas permintaan
];
const cfNorm = t => String(t == null ? '' : t).toLowerCase().replace(/[^a-z0-9]+/g, '');
const BS_TOKO_SET = new Set(BS_TOKO.map(cfNorm));
const cfTokoOk = t => BS_TOKO_SET.has(cfNorm(t));
// Toko untuk data BigSeller J&T (kolom B): hanya nama yang MIRIP dengan daftar ini (huruf besar/kecil, spasi, tanda baca, angka di belakang nama tidak dipermasalahkan)
const BS_TOKO_JNT = ['Sukses Acc Motorshop', 'Sukses Acc1', 'Sukses Aksesoris Motor', 'Shinesanz Shop', 'Pusat Variasi Motor', 'JFM Motor'].map(cfNorm);
function cfLev(a, b) { let d = Array.from({ length: b.length + 1 }, (_, j) => j); for (let i = 1; i <= a.length; i++) { const p = d.slice(); d[0] = i; for (let j = 1; j <= b.length; j++) d[j] = Math.min(p[j] + 1, d[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)) } return d[b.length] }
const cfTokoJnt = t => { const n = cfNorm(t); if (!n) return false; return BS_TOKO_JNT.some(k => n === k || (k.length >= 8 && (n.includes(k) || (n.length >= 8 && k.includes(n)))) || 1 - cfLev(n, k) / Math.max(n.length, k.length) >= 0.8) };
const cfTokoOkE = (t, e) => e === 'J&T' ? cfTokoJnt(t) : cfTokoOk(t); // aturan toko mengikuti ekspedisinya
let cfBsEks = ''; // pilihan tombol SPX / J&T / Cargo di bawah upload BigSeller ('' = otomatis dari awalan No. Resi)
const BS_AE_COL = 30, BS_X_COL = 23; // AE = Nomor Resi Pesanan Pengembalian, X = Jasa Kirim
const cfSpxAe = v => { const t = String(v == null ? '' : v).trim().toUpperCase(); return t === '' || t.startsWith('SPXID') };
const cfJntExp = v => cfNorm(v) === 'jtexpress'; // kolom X = J&T Express
const cfJntCargo = v => cfNorm(v) === 'jtcargo'; // kolom X = J&T Cargo
const BS_DATE_COL = 37; // kolom AL (Waktu Sampai Gudang) = acuan tanggal data BigSeller
const CF_BLN = { jan: 1, feb: 2, mar: 3, apr: 4, mei: 5, may: 5, jun: 6, jul: 7, agu: 8, agt: 8, aug: 8, sep: 9, okt: 10, oct: 10, nov: 11, des: 12, dec: 12 };
const cfP2 = n => (n < 10 ? '0' : '') + n;
function cfParseDt(v) { // nilai sel Excel / teks -> 'YYYY-MM-DD' (atau '' bila tidak terbaca)
  if (v == null || v === '') return '';
  if (v instanceof Date) return isNaN(v) ? '' : v.getFullYear() + '-' + cfP2(v.getMonth() + 1) + '-' + cfP2(v.getDate());
  if (typeof v === 'number') { if (v < 20000 || v > 80000) return ''; return new Date(Math.round((v - 25569) * 86400000)).toISOString().slice(0, 10) }
  const t = String(v).trim().toLowerCase();
  let m = t.match(/(\d{1,2})[\s\-\/]+([a-z]{3,})\.?[\s\-\/,]+(\d{4})/); // 26 Nov 2026 15:36
  if (m && CF_BLN[m[2].slice(0, 3)]) return m[3] + '-' + cfP2(CF_BLN[m[2].slice(0, 3)]) + '-' + cfP2(+m[1]);
  m = t.match(/(\d{4})-(\d{1,2})-(\d{1,2})/); if (m) return m[1] + '-' + cfP2(+m[2]) + '-' + cfP2(+m[3]);
  m = t.match(/(\d{1,2})[\/.](\d{1,2})[\/.](\d{4})/); if (m) return m[3] + '-' + cfP2(+m[2]) + '-' + cfP2(+m[1]);
  return '';
}
const cfDay = d => d ? d.split('-').reverse().join('/') : ''; // 2026-11-26 -> 26/11/2026
function cfCount(arr, f) { // "25/11: 120 · 26/11: 80"
  const o = {}; arr.forEach(x => { const d = f(x) || ''; o[d] = (o[d] || 0) + 1 });
  return Object.keys(o).sort().map(d => (d ? cfDay(d).slice(0, 5) : 'tanpa tgl') + ': ' + NF(o[d])).join(' · ');
}
const cfToko = r => (cfEntry(r) || {}).toko || '';
function cfSave(mf, bs, fz) {
  const nd = { id: 'cfdata', mf, bs, fz: fz || (cfData && cfData.fz) || [], upd: Date.now(), adm: me ? me.name : '' };
  if (JSON.stringify(nd).length > 900000) return false; // batas dokumen Firestore 1 MB
  const before = cfData; cfData = nd;
  if (!commit([['settings', 'set', nd]])) { cfData = before; return false }
  return true;
}
// Sekali jalan: data BigSeller lama dikosongkan agar bisa diupload ulang per tanggal. Penanda disimpan di dokumen settings/cfreset (terpisah dari data, jadi aman walau ada perangkat lama)
const CF_RST = 'v2'; let cfRstBusy = false, cfRstT = 0;
async function cfBsResetOnce() {
  if (cfRstBusy || store.get('cf_reset', '') === CF_RST || Date.now() - cfRstT < 60000) return;
  if (!lazyReady('codfail')) return; // tunggu data scan COD selesai dimuat dulu
  cfRstBusy = true; cfRstT = Date.now();
  try {
    let n = 0;
    if (db) {
      const rd = await db.collection('settings').doc('cfreset').get({ source: 'server' });
      if (rd.exists && rd.data().v === CF_RST) { store.set('cf_reset', CF_RST); return }
      const cd = await db.collection('settings').doc('cfdata').get({ source: 'server' }); // baca data asli di server, bukan salinan lokal yang mungkin belum lengkap
      if (cd.exists) { const d = cd.data(); n = (d.bs || []).length; if (n) { const nd = Object.assign({}, d, { bs: [], upd: Date.now(), adm: me ? me.name : '' }); cfData = nd; commit([['settings', 'set', nd]]) } }
      commit([['settings', 'set', { id: 'cfreset', v: CF_RST, ts: Date.now(), adm: me ? me.name : '' }]]);
    } else { n = cfB().length; if (n) cfSave(cfM(), []) }
    const ch = []; codfail.forEach(r => { if ('bm' in r || 'bn' in r || 'tk' in r || 'bsr' in r) { delete r.bm; delete r.bn; delete r.tk; delete r.bsr; ch.push(r) } }); // salinan data BigSeller pada data scan ikut dibersihkan
    if (ch.length) commit(ch.map(r => ['codfail', 'set', r]));
    store.set('cf_reset', CF_RST);
    if (n) msg('#cfBMsg', 'Data BigSeller lama (' + NF(n) + ' baris) sudah dikosongkan. Silakan upload ulang per tanggal.', true);
    renderCf(true);
  } catch (e) { /* offline / kuota habis: dicoba lagi nanti */ } finally { cfRstBusy = false }
}
function cfParseManifest(t) { // ambil semua nomor resi dari teks (huruf + angka, minimal 8 karakter, wajib ada angka)
  const out = [], seen = new Set();
  (String(t).toUpperCase().match(/[A-Z0-9]{8,32}/g) || []).forEach(x => {
    if (!/\d/.test(x)) return;
    if (/^\d+$/.test(x)) { if (x.length < 10) return; if (x.length <= 13 && /^(08|62)/.test(x)) return } // bukan tanggal / nomor HP
    if (seen.has(x)) return; seen.add(x); out.push(x);
  });
  return out;
}
$('#cfMGo').onclick = () => {
  const toks = cfParseManifest($('#cfMtx').value), d0 = $('#cfMD').value, d = $('#cfMD2').value || d0; // gabungan: dari d0 sampai d; resi dikumpulkan di tanggal terakhir (d)
  if (!d0) return msg('#cfMMsg', 'Pilih tanggal manifest dulu.');
  if (d < d0) return msg('#cfMMsg', 'Tanggal "sampai" tidak boleh sebelum tanggal "dari".');
  if (!toks.length) return msg('#cfMMsg', 'Tidak ada nomor resi yang terbaca dari teks itu.');
  const e = $('#cfMEks').value, mf = cfM().map(x => Object.assign({ r: x.r, e: x.e || '', d: x.d || '', d0: x.d0 || '' }, x.ok ? { ok: 1 } : {}, x.st ? { st: x.st } : {})), idx = new Map(mf.map((x, i) => [x.r, i]));
  let add = 0, dup = 0;
  toks.forEach(r => { if (idx.has(r)) { dup++; const x = mf[idx.get(r)]; if (!x.e && e) x.e = e; if (!x.d) { x.d = d; x.d0 = d0 !== d ? d0 : '' } } else { idx.set(r, mf.length); mf.push({ r, e, d, d0: d0 !== d ? d0 : '' }); add++ } });
  if (!cfSave(mf, cfB())) return msg('#cfMMsg', 'Gagal menyimpan (data terlalu besar atau penyimpanan penuh).');
  const moved = cfRelocate();
  $('#cfMtx').value = ''; msg('#cfMMsg', 'Manifest tanggal ' + (d0 !== d ? cfDay(d0) + ' s/d ' + cfDay(d) : cfDay(d)) + ': ' + NF(toks.length) + ' resi terbaca, ' + NF(add) + ' baru, ' + NF(dup) + ' sudah ada (tanggal lama dipertahankan).' + (d0 !== d ? ' Resi dikumpulkan di tanggal terakhir (' + cfDay(d) + ') sampai data BigSeller diupload.' : '') + (moved ? ' ' + NF(moved) + ' data scan dipindah ke grup hari sesuai tanggal manifest.' : ''), true); renderCf(true);
};
async function cfReadBs(files) {
  files = Array.from(files || []); if (!files.length) return;
  if (!window.XLSX) return msg('#cfBMsg', 'Library Excel gagal dimuat. Pastikan terhubung ke internet.');
  msg('#cfBMsg', 'Membaca file...', true);
  const map = new Map(); cfB().forEach(s => { const p = s.split('\t'); map.set(p[3] || p[2] || p[1], s) });
  const eksSel = cfBsEks; // tombol SPX / J&T / Cargo di bawah upload; kosong = otomatis dari awalan No. Resi
  let read = 0, add = 0, upd = 0, nod = 0, skip = 0, skipE = 0; const bad = [], perD = [], skipN = {}, perE = {};
  try {
    for (const fl of files) {
      const wb = XLSX.read(await fl.arrayBuffer(), { type: 'array' }); let found = false;
      wb.SheetNames.forEach(sn => {
        const a = XLSX.utils.sheet_to_json(wb.Sheets[sn], { header: 1, raw: true, defval: '' });
        let hi = -1, ix = {};
        for (let i = 0; i < Math.min(a.length, 15) && hi < 0; i++) {
          const h = a[i].map(x => String(x).trim().replace(/\s+/g, ' ').toLowerCase()), f1 = names => h.findIndex(x => names.includes(x));
          const ret = f1(CF_H.ret), res = f1(CF_H.resi);
          if (ret >= 0 || res >= 0) { hi = i; ix = { toko: f1(CF_H.toko), pes: f1(CF_H.pes), resi: res, ret } }
        }
        if (hi < 0) return; found = true;
        for (let i = hi + 1; i < a.length; i++) {
          const r = a[i], g = k => k >= 0 ? r[k] : '';
          const resi = scResi(g(ix.resi)), ret = scResi(g(ix.ret)), toko = String(g(ix.toko) || '').trim(), pes = String(g(ix.pes) || '').trim();
          const eks = eksSel || cfEksByResi(resi); // otomatis dari awalan kolom Z: SPXxxxx = SPX, JYxxxx = J&T, 570xxxx / 201xxxx = Cargo
          const jc = eks === 'J&T' || eks === 'CARGO'; // J&T & Cargo: yang dicocokkan dengan manifest hanya kolom Z (Nomor Resi); kolom AE tidak dipakai
          if (jc ? !resi : (!resi && !ret)) continue;
          if (!cfTokoOkE(toko, eks)) { skip++; const nm = toko || '(kosong)'; skipN[nm] = (skipN[nm] || 0) + 1; continue } // bukan toko yang diambil
          if (eks === 'SPX' && !cfSpxAe(r[BS_AE_COL])) { skipE++; continue } // SPX: kolom AE kosong atau berawalan SPXID (ID / CM tidak ikut)
          if (eks === 'J&T' && !cfJntExp(r[BS_X_COL])) { skipE++; continue } // J&T: kolom X = J&T Express saja; kolom AE tidak dipakai (tidak disaring, tidak dicocokkan dengan kolom Z)
          if (eks === 'CARGO' && !(resi.startsWith('201') || (cfJntCargo(r[BS_X_COL]) && resi.startsWith('570')))) { skipE++; continue } // Cargo: kolom X = J&T Cargo dan nomor di kolom Z berawalan 570
          const dt = cfParseDt(r[BS_DATE_COL]); if (!dt) nod++; perD.push({ d: dt });
          read++; perE[eks || 'Lainnya'] = (perE[eks || 'Lainnya'] || 0) + 1; const rt = jc ? '' : ret, key = rt || resi || pes, s = [toko, pes, resi, rt, dt, eks].join('\t');
          let s2 = s; if (map.has(key)) { const op = map.get(key).split('\t'); if (op[6] || op[7] || op[8]) s2 = s + '\t' + (op[6] || '') + '\t' + (op[7] || '') + '\t' + (op[8] || ''); if (map.get(key).split('\t').slice(0, 6).join('\t') !== s) upd++ } else add++; // status / deskripsi / manifest manual yang sudah diisi tetap terjaga saat upload ulang
          map.set(key, s2);
        }
      });
      if (!found) bad.push(fl.name);
    }
  } catch (e) { console.error(e); return msg('#cfBMsg', 'File tidak bisa dibaca. Pastikan file Excel dari BigSeller.') }
  const skipTxt = skip ? ' Dilewati ' + NF(skip) + ' baris dari toko lain: ' + Object.keys(skipN).sort((a, b) => skipN[b] - skipN[a]).slice(0, 8).map(k => k + ' (' + skipN[k] + ')').join(', ') + (Object.keys(skipN).length > 8 ? ', dst' : '') + '.' : '';
  const RULE = { SPX: 'kolom AE kosong atau SPXID', 'J&T': 'toko mirip daftar J&T, kolom X = J&T Express, dicocokkan lewat kolom Z (kolom AE tidak dipakai)', CARGO: 'kolom X = J&T Cargo dan kolom Z berawalan 570' };
  const fl = Object.keys(perE).map(k => k + ' ' + NF(perE[k])).join(' · ');
  const eksTxt = (eksSel ? ' Filter ' + (eksSel === 'CARGO' ? 'Cargo' : eksSel) + ' (' + RULE[eksSel] + '): ' + NF(skipE) + ' baris dilewati.' : ' Ekspedisi tidak dipilih: otomatis dari awalan No. Resi (SPX → folder SPX, JY → folder J&T, 570 / 201 → folder Cargo; J&T & Cargo hanya kolom Z, kolom AE tidak dipakai)' + (skipE ? '; ' + NF(skipE) + ' baris dilewati karena tidak sesuai aturan ekspedisinya' : '') + '.') + (fl ? ' Masuk ke: ' + fl + '.' : '');
  if (!read && (skip || skipE)) return msg('#cfBMsg', 'Tidak ada baris yang lolos penyaringan.' + skipTxt + eksTxt);
  if (!read) return msg('#cfBMsg', 'Kolom "Nomor Resi" / "Nomor Resi Pesanan Pengembalian" tidak ditemukan' + (bad.length ? ' di: ' + bad.join(', ') : '') + '.');
  const keep = Array.from(map.values()).filter(s => { const p = s.split('\t'); return cfTokoOkE(p[0], p[5]) }), purged = map.size - keep.length; // data lama dari toko lain ikut dibuang
  if (!cfSave(cfM(), keep)) return msg('#cfBMsg', 'Gagal menyimpan (data terlalu besar atau penyimpanan penuh).');
  const moved = cfRelocate();
  msg('#cfBMsg', NF(read) + ' baris dibaca: ' + NF(add) + ' baru, ' + NF(upd) + ' diperbarui. Per tanggal (kolom AL): ' + cfCount(perD, o => o.d) + (nod ? ' (' + NF(nod) + ' baris tanpa tanggal di kolom AL)' : '') + '.' + eksTxt + skipTxt + (moved ? ' ' + NF(moved) + ' data scan dipindah ke grup hari sesuai tanggal manifest / kolom AL.' : '') + (purged ? ' ' + NF(purged) + ' baris lama dari toko lain dibuang.' : '') + (bad.length ? ' File tanpa kolom resi dilewati: ' + bad.join(', ') + '.' : ''), true);
  cfBsEks = ''; cfBsEksPaint(); // pilihan dikosongkan lagi: upload berikutnya harus memilih lagi (atau otomatis dari awalan No. Resi)
  renderCf(true);
}
(() => {
  const d = $('#cfBsDrop');
  ['dragenter', 'dragover'].forEach(ev => d.addEventListener(ev, e => { e.preventDefault(); d.classList.add('over') }));
  ['dragleave', 'drop'].forEach(ev => d.addEventListener(ev, e => { e.preventDefault(); d.classList.remove('over') }));
  d.addEventListener('drop', e => cfReadBs(e.dataTransfer.files));
  $('#cfBsPick').onclick = () => $('#cfBsFile').click();
  $('#cfBsFile').onchange = e => { cfReadBs(e.target.files); e.target.value = '' };
})();
/* ---------- perbandingan manifest vs scan ---------- */
function cfMatch() { // scan <-> manifest (semua tanggal). Resi lain pada pesanan yang sama ikut dianggap cocok
  const byKey = new Map(), used = new Set(), mof = new Map(); // mof: data scan -> nomor manifest yang cocok
  codfail.forEach(s => byKey.set(cfKey(s.resi), s));
  codfail.forEach(s => { if (s.mm && s.mr) byKey.set(cfKey(s.mr), s) }); // Lost Scan: nomor manifest yang diketik manual
  codfail.forEach(s => { const en = cfEntry(s.resi); if (en) [en.resi, en.ret].forEach(k => { if (cfKey(k) && !byKey.has(cfKey(k))) byKey.set(cfKey(k), s) }) });
  cfM().forEach(m => { const s = byKey.get(cfKey(m.r)); if (s) { used.add(s); if (!mof.has(s)) mof.set(s, m.r) } });
  return { byKey, used, mof };
}
function cfBsPending() { // baris BigSeller yang belum discan dan tidak ada di manifest (yang ada di manifest sudah tampil sebagai manifest belum discan)
  const ms = new Set(cfM().map(m => cfKey(m.r))), ss = new Set(codfail.map(s => cfKey(s.resi)).concat(codfail.filter(s => s.mr).map(s => cfKey(s.mr)))), seen = new Set(), out = [];
  cfBsMap().forEach(en => {
    if (seen.has(en)) return; seen.add(en);
    if ([en.resi, en.ret].some(k => cfKey(k) && (ms.has(cfKey(k)) || ss.has(cfKey(k))))) return;
    out.push(en);
  });
  return out;
}
function cfRenderCmp() {
  return; // daftar Manifest vs Scan (kuning) tidak ditampilkan lagi di bawah Proses Manifest
  const el = $('#cfCmp'), d1 = '', d2 = '', fe = '', mf = cfM();
  if (!mf.length && !codfail.length) { el.innerHTML = '<div class="empty">Belum ada manifest atau data scan.</div>'; return }
  const inR = d => (!d1 && !d2) || (!!d && (!d1 || d >= d1) && (!d2 || d <= d2)); // rentang tanggal manifest
  const { byKey, used } = cfMatch(), pend = [], okr = [];
  mf.forEach(m => {
    const s = byKey.get(cfKey(m.r)), en = cfEntry(m.r) || (s && cfEntry(s.resi)) || null, md = m.d || '';
    if (!inR(md || (en && en.d) || '') || (fe && m.e && m.e !== fe)) return;
    if (s) okr.push({ m, s, en, md }); else if (m.e !== 'J&T') pend.push({ m, s, en, md }); // manifest J&T langsung tampil di grup harian
  });
  const dk = x => x.md || (x.en && x.en.d) || '';
  pend.sort((a, b) => dk(a).localeCompare(dk(b))); // belum discan: tertua di paling atas
  const extra = codfail.filter(s => !used.has(s) && (!fe || s.eks === fe) && !s.dm && inR(s.day || dayWIB(s.ts)));
  const tr = (cls, i, man, md, scn, en, st, del, d0) => `<tr class="${cls}"><td>${i}</td><td>${man ? '<b>' + esc(man) + '</b>' : '-'}</td><td class="nw">${esc(d0 && md && d0 !== md ? cfDay(d0).slice(0, 5) + ' - ' + cfDay(md) : (cfDay(md) || '-'))}</td><td>${scn ? '<b>' + esc(scn) + '</b>' : '-'}</td><td>${esc((en && en.toko) || '-')}</td><td>${esc((en && en.pes) || '-')}</td><td class="nw">${esc((en && cfDay(en.d)) || '-')}</td><td class="nw">${st}</td><td>${del || ''}</td></tr>`;
  const delB = m => `<button class="btn ghost sm" data-cfmdel="${esc(m)}" title="Hapus dari manifest">×</button>`;
  const sec = {}, put = (eks, kind, fn, md) => { const k = eks || 'Tanpa ekspedisi'; (sec[k] = sec[k] || { w: [], x: [] })[kind].push(kind === 'w' ? { fn, md: md || '' } : fn) };
  pend.forEach(x => put(x.m.e || (x.en && x.en.e) || '', 'w', i => tr('cfwait', i, x.m.r, x.md, '', x.en, 'Belum discan', delB(x.m.r), x.m.d0).replace('<tr class="cfwait">', `<tr class="cfwait cfpinr" data-cfpin="${esc(x.m.r)}" data-d="${esc(x.md || (x.en && x.en.d) || '')}" data-e="${esc(x.m.e || (x.en && x.en.e) || '')}" title="Klik untuk scan sekarang">`), x.md || (x.en && x.en.d) || '')); // belum discan: tetap di atas sampai cocok
  extra.forEach(s => put(s.eks || '', 'x', i => tr('cfplain', i, '', '', s.resi, cfEntry(s.resi), 'Tidak ada di manifest', `<button class="btn ghost sm" data-cfxdis="${esc(s.id)}" title="Hilangkan dari daftar ini (data scan tetap ada di grup)">×</button>`))); // tidak sesuai: tetap masuk grup, juga tetap di atas sampai di-x
  // yang sudah cocok otomatis keluar dari daftar ini dan hanya tampil di grup hasil scan
  const eo = k => { const i = CF_EKS.indexOf(k); return i < 0 ? 99 : i };
  const body = Object.keys(sec).sort((a, b) => eo(a) - eo(b) || a.localeCompare(b)).map(k => { // satu bagian per ekspedisi, masing-masing bisa di-minimize
    let i = 0, lastD = null; const S = sec[k], dn = {}; S.w.forEach(w => dn[w.md] = (dn[w.md] || 0) + 1);
    const rows = S.w.map(w => { let h = ''; if (w.md !== lastD) { lastD = w.md; h = `<tr><td colspan="9" style="background:#e6f1fc;font-weight:700">Manifest tanggal ${esc(cfDay(w.md) || '-')} · ${NF(dn[w.md])} resi belum discan</td></tr>` } return h + w.fn(++i) }).join('') + S.x.map(f => f(++i)).join(''), key = 'cfm' + k, open = key in openState ? openState[key] : true;
    return `<details class="dy kg" data-k="${esc(key)}"${open ? ' open' : ''}><summary><div class="cfgh"><div class="cft"><b>${esc(k)}</b>${S.w.length ? ` <span class="tag cfyl">${NF(S.w.length)} belum discan</span> <span class="tag">${esc(cfCount(S.w, w => w.md))}</span>` : ''}${S.x.length ? ` <span class="tag">${NF(S.x.length)} tidak ada di manifest</span>` : ''}</div></div></summary><div class="tw"><table style="min-width:900px"><thead><tr><th>No</th><th>Manifest</th><th>Tgl Manifest</th><th>Data Scan</th><th>Nama Toko</th><th>No. Pesanan</th><th>Tgl BigSeller</th><th>Status</th><th></th></tr></thead><tbody>${rows}</tbody></table></div></details>`;
  }).join('');
  el.innerHTML = body || (okr.length ? '<div class="empty">Semua data yang discan sudah cocok dan masuk ke grup hasil scan.</div>' : '<div class="empty">Tidak ada data pada filter ini.</div>');
}
$('#cfCmp').addEventListener('click', e => {
  const sm = e.target.closest('summary'); if (sm && !e.target.closest('button')) { const dt = sm.parentElement; openState[dt.dataset.k] = !dt.open; return } // ingat bagian ekspedisi yang di-minimize
  const xd = e.target.closest('[data-cfxdis]');
  if (xd) { const s = codfail.find(z => z.id === xd.dataset.cfxdis); if (s) { s.dm = 1; commit([['codfail', 'set', s]]); renderCf(true) } return }
  const b = e.target.closest('[data-cfmdel]'); if (!b) return;
  const mf = cfM().filter(x => x.r !== b.dataset.cfmdel).map(x => Object.assign({ r: x.r, e: x.e || '', d: x.d || '', d0: x.d0 || '' }, x.ok ? { ok: 1 } : {}, x.st ? { st: x.st } : {}));
  if (cfSave(mf, cfB())) renderCf(true);
});

/* ---------- form & scan ---------- */
let cfNew = false; // true = scan berikutnya masuk karung baru
function cfOpenGroup(eks, krg, day) { // karung hari ini (ekspedisi & isi sama) yang belum penuh
  const g = {};
  codfail.forEach(r => { if ((r.day || dayWIB(r.ts)) === day && r.eks === eks && +r.krg === krg && r.kid) { const o = g[r.kid] = g[r.kid] || { kid: r.kid, n: 0, t: 0 }; o.n++; o.t = Math.max(o.t, r.ts) } });
  return Object.values(g).filter(o => o.n < krg).sort((a, b) => b.t - a.t)[0] || null;
}
function cfTargetDay(resi) { // hari grup untuk resi ini: tanggal BigSeller (kolom AL) bila sudah ada, kalau belum tanggal manifest (terakhir); '' = tidak ada
  const en = cfEntry(resi), ks = [resi, en && en.resi, en && en.ret].filter(Boolean), m = cfM().find(x => x.d && ks.some(k => cfKey(k) === cfKey(x.r)));
  return (en && en.d) || (m && m.d) || '';
}
function cfPlace(r, day) { // masukkan r ke karung ekspedisinya pada hari 'day': pakai karung terakhir; bila penuh, isinya otomatis ditambah 1. Kembalian: baris lain yang ikut berubah
  const gs = cfGroups(codfail.filter(z => z !== r)).filter(g => g.day === day && g.eks === r.eks), ch = [];
  r.day = day;
  if (!gs.length) { r.kid = 'k' + uid(); return ch }
  const isFull = g => g.krg > 0 && g.rows.length >= g.krg, byT = (a, b) => b.t1 - a.t1, g = gs.filter(x => !isFull(x)).sort(byT)[0] || gs.sort(byT)[0];
  let kid = g.rows[0].kid; if (!kid) { kid = 'k' + uid(); g.rows.forEach(z => { z.kid = kid; ch.push(z) }) }
  let krg = g.krg; if (isFull(g) || !krg) { krg = g.rows.length + 1; g.rows.forEach(z => { z.krg = krg; if (!ch.includes(z)) ch.push(z) }) }
  r.kid = kid; r.krg = krg; return ch;
}
function cfRelocate() { // scan dipindah ke grup hari sesuai BigSeller / manifest. Karung dipertahankan; bila isinya beda tanggal, karung terbelah per tanggal (yang diedit manual tidak disentuh)
  const ch = new Set(); let nmv = 0;
  cfGroups(codfail).forEach(g => {
    const mv = [], stay = [];
    g.rows.forEach(r => { const d = r.mv ? '' : cfTargetDay(r.resi); ((d && d !== (r.day || dayWIB(r.ts))) ? mv : stay).push({ r, d }) });
    if (!mv.length) return; nmv += mv.length;
    const byD = {}; mv.forEach(x => (byD[x.d] = byD[x.d] || []).push(x.r));
    const days = Object.keys(byD);
    if (!stay.length && days.length === 1) { byD[days[0]].forEach(r => { r.day = days[0]; ch.add(r) }); return } // seluruh karung pindah utuh
    days.forEach(d => { const nk = 'k' + uid(), L = byD[d]; L.forEach(r => { r.day = d; r.kid = nk; r.krg = L.length; ch.add(r) }) }); // satu karung per tanggal tujuan
    if (stay.length) { const sk = g.rows[0].kid && !byD[g.day] ? g.rows[0].kid : 'k' + uid(); stay.forEach(x => { x.r.kid = x.r.kid || sk; x.r.krg = stay.length; ch.add(x.r) }) }
  });
  if (ch.size) commit(Array.from(ch).map(r => ['codfail', 'set', r]));
  return nmv;
}
function cfInfo() {
  const eks = $('#cfMEks').value, krg = parseInt($('#cfKrg').value, 10), el = $('#cfInfo');
  if (!eks || !(krg > 0)) { el.textContent = 'Pilih Ekspedisi manifest dan isi jumlah isi karung.'; return }
  const o = cfNew ? null : cfOpenGroup(eks, krg, dayWIB(Date.now()));
  const fg = !o && !cfNew ? cfFullGroup(eks, krg, dayWIB(Date.now())) : null;
  if (fg) { el.innerHTML = `Karung <b>${esc(eks)}</b> penuh (<b>${fg.n}/${krg}</b> PCS). Scan berikutnya akan menanyakan karung baru.`; return }
  el.innerHTML = o ? `Karung aktif: <b>${esc(eks)}</b> · terisi <b>${o.n}/${krg}</b> PCS` : `Scan berikutnya masuk <b>karung baru</b> ${esc(eks)} (0/${krg} PCS)`;
}
$('#cfMEks').addEventListener('change', () => { store.set('cf_eks', $('#cfMEks').value); cfNew = false; cfInfo() });
$('#cfKrg').addEventListener('input', () => { const v = parseInt($('#cfKrg').value, 10); if (v > 0) store.set('cf_krg', v); cfNew = false; cfInfo() });
$('#cfNewK').onclick = () => { $('#cfNewMdl').hidden = false; $('#cfNewOk').focus() }; // konfirmasi dulu
const cfNewClose = () => { $('#cfNewMdl').hidden = true };
$('#cfNewC').onclick = cfNewClose;
$('#cfNewMdl').addEventListener('mousedown', e => { if (e.target === $('#cfNewMdl')) cfNewClose() });
$('#cfNewOk').onclick = () => { cfNewClose(); cfNew = true; cfInfo(); msg('#cfMsg', 'Scan berikutnya masuk karung baru.', true) };

/* ---------- edit: pindah resi antar karung ---------- */
let cfEdIds = [], cfSel = new Set(), cfKgK = null;
const cfRecs = ids => ids.map(id => codfail.find(z => z.id === id)).filter(Boolean);
function cfEdClose() { $('#cfEdMdl').hidden = true; cfEdIds = [] }
function cfEdFill() { // daftar karung mengikuti tanggal yang dipilih
  const rs = cfRecs(cfEdIds); if (!rs.length) return;
  const r = rs[0], day = $('#cfEDay').value, gs = day ? cfGroups(codfail).filter(g => g.day === day) : [], cur = rs.length === 1 ? gs.find(g => g.rows.includes(r)) : null;
  $('#cfEK').innerHTML = gs.map(g => `<option value="${esc(g.k)}">${esc(g.eks)} · Karung ${g.n} (${NF(g.rows.length)}/${NF(g.krg)} PCS)${cur && g.k === cur.k ? ' - sekarang' : ''}</option>`).join('') + `<option value="__new">+ Karung baru (${esc(r.eks || '-')})</option>`;
  const pick = cur || gs.find(g => !(g.krg > 0 && g.rows.length >= g.krg)); $('#cfEK').value = pick ? pick.k : '__new';
}
function cfEdOpen(ids) {
  const rs = cfRecs([].concat(ids)); if (!rs.length) return;
  cfEdIds = rs.map(r => r.id); $('#cfEResi').textContent = rs.length === 1 ? rs[0].resi : NF(rs.length) + ' resi dipilih'; $('#cfEDay').value = rs[0].day || dayWIB(rs[0].ts); cfEdFill(); msg('#cfEMsg', ''); editNote('#cfEEd', 'codfail', rs); $('#cfEdMdl').hidden = false;
}
$('#cfEDay').addEventListener('input', cfEdFill); $('#cfEDay').addEventListener('change', cfEdFill);
$('#cfECancel').onclick = cfEdClose;
$('#cfEdMdl').addEventListener('mousedown', e => { if (e.target === $('#cfEdMdl')) cfEdClose() });
$('#cfEOk').onclick = () => {
  const rs = cfRecs(cfEdIds); if (!rs.length) return cfEdClose();
  const v = $('#cfEK').value, day = $('#cfEDay').value; if (!day) return msg('#cfEMsg', 'Pilih tanggalnya dulu.');
  const gs = cfGroups(codfail).filter(g => g.day === day);
  if (rs.length === 1) { const own = rs[0].day || dayWIB(rs[0].ts), cur = gs.find(g => g.rows.includes(rs[0])); if (day === own && cur && v === cur.k) return cfEdClose() } // tidak ada perubahan
  const snap = new Map(), keep = z => { if (!snap.has(z)) snap.set(z, { kid: z.kid, eks: z.eks, krg: z.krg, day: z.day, mv: z.mv }) }, changed = new Set();
  let grown = 0;
  if (v === '__new') {
    const byE = {}; rs.forEach(r => (byE[r.eks] = byE[r.eks] || []).push(r));
    Object.keys(byE).forEach(e => { const L = byE[e], nk = 'k' + uid(), krg = Math.max(+L[0].krg || 0, L.length); L.forEach(r => { keep(r); r.kid = nk; r.krg = krg; r.day = day; r.mv = 1; changed.add(r) }) });
  } else {
    const g = gs.find(x => x.k === v); if (!g) return msg('#cfEMsg', 'Karung tujuan tidak ditemukan.');
    let kid = g.rows[0].kid; if (!kid) { kid = 'k' + uid(); g.rows.forEach(z => { keep(z); z.kid = kid; changed.add(z) }) } // karung data lama diberi ID
    const need = g.rows.length + rs.filter(r => !g.rows.includes(r)).length, krg = need > g.krg ? need : g.krg;
    if (krg !== g.krg) { grown = krg; g.rows.forEach(z => { keep(z); z.krg = krg; changed.add(z) }) } // karung penuh: isinya otomatis bertambah
    rs.forEach(r => { keep(r); r.kid = kid; r.eks = g.eks; r.krg = krg; r.day = day; r.mv = 1; changed.add(r) });
  }
  rs.forEach(touch);
  if (!commit(Array.from(changed).map(z => ['codfail', 'set', z]))) { snap.forEach((o, z) => Object.assign(z, o)); return msg('#cfEMsg', 'Penyimpanan penuh, perubahan tidak tersimpan.') }
  cfEdClose(); cfNew = false; cfSel.clear(); openState['cfd' + day] = true;
  msg('#cfMsg', (rs.length === 1 ? 'Resi ' + rs[0].resi : NF(rs.length) + ' resi') + ' dipindahkan ke ' + cfDay(day) + '.' + (grown ? ' Karung tujuan diperluas menjadi ' + NF(grown) + '/' + NF(grown) + ' PCS.' : ''), true); renderCf(true);
};
/* edit karung: tanggal dan jumlah isi */
function cfKgOpen(k) {
  const g = cfGroups(codfail).find(x => x.k === k); if (!g) return;
  cfKgK = k; $('#cfKgInfo').textContent = g.eks + ' · Karung ' + g.n + ' (' + NF(g.rows.length) + ' resi)'; $('#cfKgDay').value = g.day; $('#cfKgKrg').value = g.krg; msg('#cfKgMsg', ''); editNote('#cfKgEd', 'codfail', g.rows); $('#cfKgMdl').hidden = false;
}
const cfKgClose = () => { $('#cfKgMdl').hidden = true; cfKgK = null };
$('#cfKgCancel').onclick = cfKgClose;
$('#cfKgMdl').addEventListener('mousedown', e => { if (e.target === $('#cfKgMdl')) cfKgClose() });
$('#cfKgOk').onclick = () => {
  const g = cfGroups(codfail).find(x => x.k === cfKgK); if (!g) return cfKgClose();
  const day = $('#cfKgDay').value, krg = parseInt($('#cfKgKrg').value, 10);
  if (!day) return msg('#cfKgMsg', 'Pilih tanggalnya dulu.');
  if (!(krg > 0)) return msg('#cfKgMsg', 'Isi jumlah karung (angka lebih dari 0).');
  if (krg < g.rows.length) return msg('#cfKgMsg', 'Jumlah karung tidak boleh kurang dari jumlah resi di dalamnya (' + NF(g.rows.length) + ').');
  const kid = g.rows[0].kid || 'k' + uid(), snap = g.rows.map(z => [z, { kid: z.kid, krg: z.krg, day: z.day, mv: z.mv }]);
  const ubah = day !== g.day || krg !== g.krg;
  g.rows.forEach(z => { z.kid = kid; z.krg = krg; z.day = day; z.mv = 1; if (ubah) touch(z) });
  if (!commit(g.rows.map(z => ['codfail', 'set', z]))) { snap.forEach(([z, o]) => Object.assign(z, o)); return msg('#cfKgMsg', 'Penyimpanan penuh, perubahan tidak tersimpan.') }
  cfKgClose(); openState['cfd' + day] = true; msg('#cfMsg', 'Karung diperbarui: ' + cfDay(day) + ', isi ' + NF(krg) + ' PCS.', true); renderCf(true);
};
/* pilih massal */
const cfIsRec = k => !/^[mbf]\|/.test(k);
function cfSelOk(k) { // tanda masih berlaku (datanya belum terhapus)
  if (k.startsWith('m|')) return cfM().some(m => m.r === k.slice(2));
  if (k.startsWith('b|')) return cfB().some(s => { const p = s.split('\t'); return (p[3] || p[2] || p[1]) === k.slice(2) });
  if (k.startsWith('f|')) return cfFz().some(f => cfKey(f.r) === k.slice(2));
  return codfail.some(z => z.id === k);
}
function cfBulkBar() {
  cfSel = new Set(Array.from(cfSel).filter(cfSelOk));
  $('#cfBulk').hidden = !cfSel.size; $('#cfBulkN').textContent = NF(cfSel.size) + ' resi ditandai';
  ['#cfBulkOk', '#cfBulkNo', '#cfBulkFz'].forEach(i => { const e = $(i); if (e) e.hidden = cfTab !== 'J&T' }); // khusus folder J&T
  $('#cfGrp').classList.toggle('cfsm', cfSel.size > 0); cfPaintSel(); // kotak centang baru muncul (di laptop) setelah ada yang ditandai
}
function cfPaintSel() {
  $$('#cfGrp tr[data-cfk]').forEach(tr => { const on = cfSel.has(tr.dataset.cfk); tr.classList.toggle('cfsl', on); const c = tr.querySelector('[data-cfsel]'); if (c) c.checked = on });
  $$('#cfGrp [data-cfselk]').forEach(h => { const rs = h.closest('table').querySelectorAll('tr[data-cfk]'); h.checked = rs.length > 0 && Array.from(rs).every(t => cfSel.has(t.dataset.cfk)) });
}
function cfToggle(id, force) { const on = force != null ? force : !cfSel.has(id); on ? cfSel.add(id) : cfSel.delete(id); cfBulkBar() }
function cfSplit() { // pisahkan tanda: resi scan, manifest J&T, data BigSeller, cek fisik
  const s = Array.from(cfSel), p = ch => s.filter(k => k.startsWith(ch + '|')).map(k => k.slice(2));
  return { rec: s.filter(cfIsRec), man: p('m'), bs: p('b'), fz: p('f') };
}
const cfFzKeyOf = tr => tr.dataset.fzk || ((tr.querySelector('td[data-fz]') || { dataset: {} }).dataset.fz || '');
$('#cfBulkMove').onclick = () => {
  const S = cfSplit(); if (!S.rec.length) return msg('#cfMsg', 'Yang bisa dipindahkan hanya resi yang sudah discan (masuk karung). Tandai resi scan dulu.');
  cfEdOpen(S.rec);
};
$('#cfBulkClr').onclick = () => { cfSel.clear(); cfRenderGrp() };
function cfBulkDelete() {
  const S = cfSplit(), rs = cfRecs(S.rec), nv = S.man.length + S.bs.length + S.fz.length, n = rs.length + nv; if (!n) return;
  const L = []; if (rs.length) L.push('• ' + NF(rs.length) + ' resi scan'); if (S.man.length) L.push('• ' + NF(S.man.length) + ' manifest J&T'); if (S.bs.length) L.push('• ' + NF(S.bs.length) + ' data Big Seller'); if (S.fz.length) L.push('• ' + NF(S.fz.length) + ' Cek Fisik');
  if (!confirm('Hapus ' + NF(n) + ' data yang ditandai?\n\n' + L.join('\n') + '\n\nTindakan ini tidak bisa dibatalkan.')) return;
  if (nv) {
    const ms = new Set(S.man), bs = new Set(S.bs), fs = new Set(S.fz);
    const nm = S.man.length ? cfM().filter(m => !ms.has(m.r)) : cfM(), nb = S.bs.length ? cfB().filter(s => { const p = s.split('\t'); return !bs.has(p[3] || p[2] || p[1]) }) : cfB(), nf = S.fz.length ? cfFz().filter(f => !fs.has(cfKey(f.r))) : undefined;
    if (!cfSave(nm, nb, nf)) return alert('Gagal menghapus data manifest / Big Seller / Cek Fisik.');
  }
  if (rs.length) {
    const ids = new Set(rs.map(r => r.id)), before = codfail; codfail = codfail.filter(r => !ids.has(r.id));
    if (!commit(rs.map(r => ['codfail', 'del', r.id]))) { codfail = before; return alert('Gagal menghapus data scan.') }
  }
  cfSel.clear(); msg('#cfMsg', NF(n) + ' data dihapus.', true); renderCf(true);
}
function cfBulkFzDel() { // hapus Cek Fisik pada baris yang ditandai (resi / manifest-nya sendiri tidak ikut terhapus)
  const keys = new Set(); Array.from($$('#cfGrp tr[data-cfk]')).forEach(tr => { if (cfSel.has(tr.dataset.cfk)) { const k = cfFzKeyOf(tr); if (k) keys.add(k) } });
  if (!keys.size) return msg('#cfMsg', 'Baris yang ditandai tidak punya data Cek Fisik.');
  if (!confirm('Hapus Cek Fisik pada ' + NF(keys.size) + ' resi yang ditandai?\n\nResi / manifest-nya sendiri tidak ikut terhapus.')) return;
  if (!cfSave(cfM(), cfB(), cfFz().filter(f => !keys.has(cfKey(f.r))))) return alert('Gagal menghapus Cek Fisik.');
  cfSel.clear(); msg('#cfMsg', 'Cek Fisik ' + NF(keys.size) + ' resi dihapus.', true); renderCf(true);
}
function cfBulkMark(on) { // Sesuai / Batal Sesuai pada resi J&T yang ditandai
  const S = cfSplit(), jr = new Set(Array.from($$('#cfGrp tr[data-jtreal]')).map(t => t.dataset.cfk)), rk = S.rec.filter(id => jr.has(id));
  if (!rk.length && !S.man.length) return msg('#cfMsg', 'Tidak ada resi J&T (manifest / hasil scan) pada yang ditandai.');
  if (!(cfJtMark(S.man, on) && cfRecMark(rk, on))) return alert('Gagal menyimpan tanda.');
  cfSel.clear(); msg('#cfMsg', NF(rk.length + S.man.length) + ' resi ' + (on ? 'ditandai Sesuai.' : 'dibatalkan tanda Sesuai-nya.'), true); renderCf(true);
}
$('#cfBulkDel').onclick = cfBulkDelete;
$('#cfBulkFz').onclick = cfBulkFzDel;
$('#cfBulkOk').onclick = () => cfBulkMark(true);
$('#cfBulkNo').onclick = () => cfBulkMark(false);
/* popup hasil scan kamera: kamera berhenti membaca selama popup tampil */
let cfHold = false, cfPopT = null, cfTorchOn = false, cfPin = null; // cfPin: resi yang dipilih dari daftar untuk di-scan sekarang
const cfPop = document.createElement('div'); cfPop.id = 'cfPop'; cfPop.hidden = true; document.body.appendChild(cfPop);
const cfPopClose = () => { clearTimeout(cfPopT); cfPop.hidden = true; cfHold = false };
function cfPopShow(kind, title, text, sticky, warn) { // kind: ok | bad | dup
  clearTimeout(cfPopT); cfHold = true;
  cfPop.className = 'cfp-' + kind;
  cfPop.innerHTML = `<div class="cfp-box"><div class="cfp-ic">${kind === 'ok' ? '✓' : kind === 'bad' ? '✕' : '!'}</div><div class="cfp-t">${esc(title)}</div><div class="cfp-d">${esc(text).replace(/\n/g, '<br>')}</div>${warn ? `<div class="cfp-w">${esc(warn)}</div>` : ''}<button class="btn" type="button" id="cfPopOk">OK</button></div>`;
  cfPop.hidden = false; $('#cfPopOk').onclick = cfPopClose;
  if (!sticky) cfPopT = setTimeout(cfPopClose, 1400);
}
cfPop.addEventListener('mousedown', e => { if (e.target === cfPop) cfPopClose() });
const cfAskEl = document.createElement('div'); cfAskEl.id = 'cfAsk'; cfAskEl.hidden = true; document.body.appendChild(cfAskEl);
const cfPinEl = document.createElement('div'); cfPinEl.id = 'cfPinBar'; cfPinEl.hidden = true; $('#cfInfo').after(cfPinEl);
function cfPinBar() {
  if (!cfPin) { cfPinEl.hidden = true; return }
  const g = cfGroups(codfail).filter(z => z.day === cfPin.day && z.eks === cfPin.eks).sort((a, b) => b.t1 - a.t1)[0];
  cfPinEl.innerHTML = `Menunggu scan <b>${esc(cfPin.r)}</b> · masuk grup ${esc(cfDay(cfPin.day) || 'hari ini')}${cfPin.eks ? ' · ' + esc(cfPin.eks) : ''}${g ? ' · Karung ' + g.n : ''} <button class="btn ghost sm" type="button" id="cfPinX">Batal</button>`;
  cfPinEl.hidden = false; $('#cfPinX').onclick = () => { cfPin = null; cfPinBar() };
}
// Scan Sekarang: No. Manifest langsung tercatat sudah discan (tanpa kamera), sama seperti diketik manual; masuk grup & karung sesuai tanggal manifestnya
function cfScanNow(p, krg, eks) {
  const en = cfEntry(p.r), r = scResi(p.r);
  if (krg) $('#cfKrg').value = krg;
  cfPin = { r: p.r, keys: [r, p.r, en && en.resi, en && en.ret].filter(Boolean), day: p.day, eks: p.eks || eks };
  cfSubmit(p.r, null, true);
  cfPin = null; cfPinBar();
}
function cfAsk(p) { // p: {r, day, eks, toko}
  // jumlah karung & ekspedisi hanya ditanyakan bila belum diketahui
  const g = cfGroups(codfail).filter(z => z.day === (p.day || dayWIB(Date.now())) && z.eks === p.eks).sort((a, b) => b.t1 - a.t1)[0];
  const krg = parseInt($('#cfKrg').value, 10) || (g && g.krg) || 0, needE = !p.eks && !$('#cfMEks').value;
  cfAskEl.innerHTML = `<div class="cfp-box"><div class="cfp-t" style="color:#1c3550">Scan sekarang?</div><div class="cfp-d"><b>${esc(p.r)}</b>${p.toko ? '<br>' + esc(p.toko) : ''}<br>Langsung tercatat sudah discan di grup ${esc(cfDay(p.day) || 'hari ini')}${p.eks ? ' · ' + esc(p.eks) : ''}.</div>${needE ? `<label>Ekspedisi</label><select id="cfAskE">${$('#cfMEks').innerHTML}</select>` : ''}${krg > 0 ? '' : '<label>Jumlah Karung (PCS)</label><input id="cfAskK" type="number" min="1" inputmode="numeric">'}<div class="cfp-b"><button class="btn ghost" type="button" id="cfAskX">Batal</button><button class="btn ghost" type="button" id="cfAskCp">Salin No.</button><button class="btn" type="button" id="cfAskGo">Scan Sekarang</button></div></div>`;
  cfAskEl.hidden = false; const close = () => { cfAskEl.hidden = true };
  $('#cfAskX').onclick = close;
  $('#cfAskCp').onclick = () => navigator.clipboard.writeText(p.r).then(() => toast('Nomor ' + p.r + ' disalin'), () => toast('Gagal menyalin nomor'));
  $('#cfAskGo').onclick = () => {
    const k = krg || parseInt($('#cfAskK').value, 10), e = needE ? $('#cfAskE').value : '';
    if (!(k > 0)) return $('#cfAskK').focus();
    if (needE && !e) return $('#cfAskE').focus();
    close(); cfScanNow(p, k, e);
  };
}
cfAskEl.addEventListener('mousedown', e => { if (e.target === cfAskEl) cfAskEl.hidden = true });
document.addEventListener('keydown', e => { if (e.key === 'Escape') { cfAskEl.hidden = true; if (!cfPop.hidden) cfPopClose() } });
function cfPinClick(e) {
  const tr = e.target.closest('tr[data-cfpin]'); if (!tr || e.target.closest('button,select,input,a')) return;
  if (cfSel.size && e.currentTarget.id === 'cfGrp') return; // sedang menandai banyak: ketukan = tandai / lepas tanda
  const en = cfEntry(tr.dataset.cfpin); cfAsk({ r: tr.dataset.cfpin, day: tr.dataset.d || '', eks: tr.dataset.e || '', toko: (en && en.toko) || '' });
}
$('#cfGrp').addEventListener('click', cfPinClick); $('#cfCmp').addEventListener('click', cfPinClick);

/* ---------- karung penuh: scan berikutnya menanyakan karung baru / lanjut ---------- */
function cfFullGroup(eks, krg, day) { // karung terakhir ekspedisi ini hari ini, jumlahnya sama dengan kolom & sudah penuh (tidak ada karung terbuka)
  if (cfOpenGroup(eks, krg, day)) return null;
  const g = {};
  codfail.forEach(r => { if ((r.day || dayWIB(r.ts)) === day && r.eks === eks && r.kid) { const o = g[r.kid] = g[r.kid] || { kid: r.kid, n: 0, t: 0, krg: +r.krg }; o.n++; o.t = Math.max(o.t, r.ts) } });
  const last = Object.values(g).sort((a, b) => b.t - a.t)[0];
  return last && last.krg === krg && last.n >= krg ? last : null;
}
const cfOvM = ['cfOvMdl', 'cfOvNewMdl', 'cfOvSureMdl'];
let cfOvCb = null;
function cfOvShow(id) { cfOvM.forEach(m => { $('#' + m).hidden = m !== id }); cfHold = !!id }
function cfOvDone(d) { cfOvShow(''); const f = cfOvCb; cfOvCb = null; if (f) f(d); while (cfWait.length && !cfOvCb) cfSubmit(cfWait.shift()) } // d = keputusan, atau null bila dibatalkan
function cfOverAsk(c, cb) {
  cfOvCb = cb;
  $('#cfOvEks').innerHTML = $('#cfMEks').innerHTML; $('#cfOvEks').value = c.eks; $('#cfOvKrg').value = c.krg;
  $('#cfOvTxt').innerHTML = `Karung <b>${esc(c.eks)}</b> sudah terisi <b>${NF(c.fg.n)}/${NF(c.krg)}</b> PCS. Resi <b>${esc(c.resi)}</b> akan menjadi yang ke-<b>${NF(c.fg.n + 1)}</b>.`;
  $('#cfOvSureTxt').innerHTML = `Resi <b>${esc(c.resi)}</b> akan tetap dimasukkan ke karung <b>${esc(c.eks)}</b> yang ada, sehingga hitungannya menjadi <b>${NF(c.fg.n + 1)}/${NF(c.fg.n + 1)}</b> PCS.`;
  $('#cfOvYes').onclick = () => { $('#cfOvNewMsg').textContent = ''; cfOvShow('cfOvNewMdl'); $('#cfOvKrg').focus() };
  $('#cfOvNo').onclick = () => cfOvShow('cfOvSureMdl');
  $('#cfOvNewBack').onclick = () => cfOvShow('cfOvMdl');
  $('#cfOvSureNo').onclick = () => cfOvShow('cfOvMdl');
  $('#cfOvSureOk').onclick = () => cfOvDone({ mode: 'extend', kid: c.fg.kid });
  $('#cfOvNewOk').onclick = () => {
    const k = parseInt($('#cfOvKrg').value, 10), e = $('#cfOvEks').value;
    if (!(k > 0)) return msg('#cfOvNewMsg', 'Isi jumlah karung baru (angka lebih dari 0).');
    if (!e) return msg('#cfOvNewMsg', 'Pilih ekspedisi.');
    $('#cfKrg').value = k; store.set('cf_krg', k); $('#cfMEks').value = e; store.set('cf_eks', e); // kolom jumlah karung & ekspedisi ikut data karung baru
    cfOvDone({ mode: 'new' });
  };
  cfOvShow('cfOvMdl'); $('#cfOvYes').focus();
}
// ketukan di luar popup sengaja diabaikan: dulu membatalkan scan tanpa disadari
document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && cfOvM.some(m => !$('#' + m).hidden)) cfOvDone(null) });

const cfWait = []; // scan yang masuk selagi popup karung penuh belum dijawab
function cfSubmit(raw, ov, direct) { // direct: dari tombol Scan Sekarang (hasil selalu tampil sebagai popup). ov: keputusan dari popup karung penuh {mode:'new'} atau {mode:'extend', kid}
  const inp = $('#cfResi'), resi = scResi(raw), mm = $('#cfMsg'), cam = !!cfStream || !!direct;
  const back = () => { inp.value = ''; if (!cfStream && cfFine()) inp.focus() };
  const fail = (t, kind) => { msg('#cfMsg', t); mm.classList.add('bad'); snBeep(true); if (navigator.vibrate) navigator.vibrate([90, 50, 90]); if (cam) cfPopShow(kind === 'dup' ? 'dup' : 'bad', kind === 'dup' ? 'DUPLIKAT' : 'GAGAL', t, true); back() };
  if (!resi) return;
  if (cfOvCb && !ov) { if (!cfWait.includes(resi)) cfWait.push(resi); snBeep(true); inp.value = ''; return msg('#cfMsg', resi + ' antre (' + cfWait.length + '). Jawab dulu popup karung penuh.') }
  mm.classList.remove('bad');
  if (!me) return fail('Masuk dengan akun terlebih dulu agar hasil scan tercatat atas nama Anda.');
  const pin = cfPin && cfPin.keys.includes(resi) ? cfPin : null; // resi yang dipilih dari daftar: masuk grup & karung yang sama
  const eks = (pin && pin.eks) || $('#cfMEks').value || ((cfM().find(m => cfKey(m.r) === cfKey(resi)) || {}).e) || '', krg = parseInt($('#cfKrg').value, 10);
  if (!eks) return fail('Pilih Ekspedisi manifest dulu.');
  if (!(krg > 0)) return fail('Isi jumlah isi karung (angka lebih dari 0).');
  if (codfail.some(x => cfKey(x.resi) === cfKey(resi))) return fail('Resi ' + resi + ' sudah pernah discan.', 'dup');
  const ts = Date.now(), today = dayWIB(ts), td = pin ? pin.day : cfTargetDay(resi), past = !!pin || (!!td && td !== today); // resi nyangkut (manifest / BigSeller): masuk grup hari manifest / BigSeller-nya
  const day = past ? (td || today) : today;
  if (!past && !cfNew && !ov) { const fg = cfFullGroup(eks, krg, day); if (fg) { cfOverAsk({ resi, eks, krg, fg }, d => { if (d) cfSubmit(raw, d); else { msg('#cfMsg', 'Scan ' + resi + ' dibatalkan.'); back() } }); return } } // karung penuh: tanya dulu sebelum scan berikutnya disimpan
  const og = (past || (ov && ov.mode === 'extend')) ? null : ((cfNew && !past) || (ov && ov.mode === 'new')) ? null : cfOpenGroup(eks, krg, day);
  let kid = og ? og.kid : 'k' + uid(), krgRec = krg, grown = [], oldK = [];
  if (ov && ov.mode === 'extend') { kid = ov.kid; grown = codfail.filter(x => x.kid === kid); krgRec = grown.length + 1; oldK = grown.map(z => z.krg); grown.forEach(z => { z.krg = krgRec }) } // lanjut karung lama: isinya jadi n+1 (mis. 21/21)
  const rec = { id: 'cf_' + uid(), ts, day, resi, eks, krg: krgRec, kid, st: 'Baik', ds: '', adm: me.name };
  const extra = past ? cfPlace(rec, day) : grown; // karung hari itu: pakai yang terakhir, bila penuh isinya bertambah
  codfail.push(rec);
  if (db) cfOutSave(Object.assign(cfOut(), { [rec.id]: Object.assign({}, rec) }));
  if (!commit([['codfail', 'set', rec]].concat(extra.map(z => ['codfail', 'set', z])))) { codfail.pop(); grown.forEach((z, i) => { z.krg = oldK[i] }); return fail('Penyimpanan penuh, data tidak tersimpan.') }
  if (ov && ov.mode === 'extend') { $('#cfKrg').value = krgRec; store.set('cf_krg', krgRec) } // kolom Jumlah Karung ikut 21 supaya scan berikutnya mengacu ke karung ini
  if (!past) cfNew = false;
  if (pin) { cfPin = null; cfPinBar() }
  const kid2 = rec.kid, krg2 = rec.krg, n = codfail.filter(x => x.kid === kid2).length, inMf = cfM().some(m => cfKey(m.r) === cfKey(resi)) || (() => { const en = cfEntry(resi); return !!en && cfM().some(m => cfKey(m.r) === cfKey(en.resi) || cfKey(m.r) === cfKey(en.ret)) })();
  const info = eks + ' · ' + n + '/' + krg2 + ' PCS' + (n >= krg2 ? ' (karung penuh)' : '') + (past ? ' · grup ' + cfDay(day) : '');
  if (cfM().length && !inMf) { msg('#cfMsg', '⚠ ' + resi + ' tersimpan, tapi TIDAK ADA di manifest.'); mm.classList.add('bad'); snBeep(true); if (navigator.vibrate) navigator.vibrate([90, 50, 90]); if (cam) cfPopShow('dup', 'CEK RESI', resi + '\n' + info, true, '⚠ Tersimpan, tapi TIDAK ADA di manifest. Pastikan barcode yang discan adalah No. Resi.') }
  else { msg('#cfMsg', '✓ ' + resi + ' tersimpan · ' + info, true); snBeep(false); if (navigator.vibrate) navigator.vibrate(60); if (cam) cfPopShow('ok', 'BERHASIL', resi + '\n' + info, false) }
  cfTab = cfCat(eks); store.set('cf_tab', cfTab); // tab pindah ke ekspedisi yang baru discan supaya hasilnya langsung terlihat
  openState['cfd' + day] = true; back(); renderCf(true);
}
// alat scanner: tetap terbaca walau kursor tidak di kolom resi (mis. popup sedang terbuka atau layar baru disentuh)
let cfGun = '', cfGunT = 0;
document.addEventListener('keydown', e => {
  if (!$('#cf').classList.contains('on') || e.ctrlKey || e.metaKey || e.altKey || e.target.matches('input,textarea,select')) return;
  const now = Date.now(); if (now - cfGunT > 80) cfGun = ''; cfGunT = now; // ketikan scanner sangat cepat
  if (e.key === 'Enter') { if (cfGun.length >= 8) { e.preventDefault(); e.stopPropagation(); cfSubmit(cfGun) } cfGun = '' }
  else if (e.key.length === 1) cfGun += e.key;
}, true);
// penanda scan yang belum sampai server (baris tetap hijau, data aman di perangkat ini)
const cfOutEl = document.createElement('div'); cfOutEl.className = 'msg'; cfOutEl.style.textAlign = 'center'; $('#cfMsg').after(cfOutEl);
function cfOutInfo() { const n = Object.keys(cfOut()).length; cfOutEl.textContent = n ? '⏳ ' + n + ' scan sedang / menunggu dikirim ke server. Tersimpan di perangkat ini; jangan hapus data browser.' : '' }
cfOutInfo();
$('#cfResi').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); cfSubmit($('#cfResi').value) } });
$('#cfAdd').onclick = () => cfSubmit($('#cfResi').value);
let cfStream = null, cfTimer = null;
function cfCamStop() {
  clearInterval(cfTimer); cfTimer = null;
  if (cfStream) cfStream.getTracks().forEach(t => t.stop()); cfStream = null;
  const v = $('#cfVid'); if (v) { v.srcObject = null; v.hidden = true }
  $('#cfFr').hidden = true; $('#cfCam').hidden = false; $('#cfStopW').hidden = true; cfTorchOn = false; cfPopClose(); const tb = $('#cfTorch'); if (tb) tb.hidden = true;
}
$('#cfCam').onclick = async () => {
  try { snBeepC = snBeepC || new (window.AudioContext || window.webkitAudioContext)(); if (snBeepC.state === 'suspended') snBeepC.resume() } catch (e) { } // izinkan suara (harus dari ketukan)
  if (!('BarcodeDetector' in window) || !navigator.mediaDevices) return msg('#cfMsg', 'Browser ini belum mendukung scan lewat kamera. Ketik No. Resi di kolom atas atau pakai alat scanner.');
  if (cfStream) return;
  try {
    let fm = []; try { fm = (await BarcodeDetector.getSupportedFormats()).filter(f => f !== 'unknown') } catch (e) { } // semua jenis kode: QR dan Barcode (Code 128, Code 39, EAN, dst.)
    const det = fm.length ? new BarcodeDetector({ formats: fm }) : new BarcodeDetector(), v = $('#cfVid'), cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true });
    let busy = false, lastV = '', lastHit = 0;
    cfStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false }); // resolusi tinggi: Barcode garis halus butuh detail
    const tk = cfStream.getVideoTracks()[0], cap = (tk.getCapabilities && tk.getCapabilities()) || {};
    if (cap.focusMode && cap.focusMode.includes('continuous')) tk.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => { });
    const tb = $('#cfTorch'); if (tb) { tb.hidden = !cap.torch; tb.onclick = () => { cfTorchOn = !cfTorchOn; tk.applyConstraints({ advanced: [{ torch: cfTorchOn }] }).catch(() => { }) } }
    v.srcObject = cfStream; await v.play();
    v.hidden = false; $('#cfFr').hidden = false; $('#cfCam').hidden = true; $('#cfStopW').hidden = false; $('#cfMsg').classList.remove('bad'); msg('#cfMsg', 'Arahkan kamera ke Barcode / QR.');
    cfTimer = setInterval(async () => {
      if (busy || cfHold || !v.videoWidth) return; busy = true; // popup hasil tampil: kamera berhenti membaca
      try {
        const side = Math.min(v.videoWidth, v.videoHeight); cv.width = cv.height = side; cx.drawImage(v, (v.videoWidth - side) / 2, (v.videoHeight - side) / 2, side, side, 0, 0, side, side); // area yang terlihat di kotak 1:1
        const r = await det.detect(cv), now = Date.now();
        if (r.length) { lastHit = now; const val = r[0].rawValue; if (val && val !== lastV) { lastV = val; cfSubmit(val) } } // kode yang sama baru dibaca lagi setelah sempat keluar dari bingkai
        else if (now - lastHit > 900) lastV = '';
      } catch (e) { }
      busy = false;
    }, 150);
  } catch (e) { cfCamStop(); msg('#cfMsg', 'Kamera tidak bisa dibuka. Izinkan akses kamera atau ketik No. Resi.') }
};
$('#cfCamStop').onclick = cfCamStop;

/* ---------- hasil scan (dikelompokkan per tanggal > karung) ---------- */
function cfGroups(list) {
  const g = new Map();
  list.forEach(r => {
    const d = r.day || dayWIB(r.ts), k = r.kid || ('x' + d + '|' + r.eks + '|' + r.krg);
    let o = g.get(k); if (!o) { o = { k, eks: r.eks || '-', krg: +r.krg || 0, day: d, rows: [] }; g.set(k, o) }
    o.rows.push(r);
  });
  const arr = Array.from(g.values()), cnt = {};
  arr.forEach(o => { o.rows.sort((a, b) => a.ts - b.ts); o.t0 = o.rows[0].ts; o.t1 = o.rows[o.rows.length - 1].ts; o.pos = {}; o.rows.forEach((r, i) => o.pos[r.id] = i + 1) });
  arr.sort((a, b) => a.t0 - b.t0).forEach(o => { const c = o.day + '|' + o.eks; cnt[c] = (cnt[c] || 0) + 1; o.n = cnt[c] });
  return arr;
}
let cfLast = [], cfUsedSet = new Set(), cfMof = new Map();
function cfFiltered() { // kelompok dengan baris yang lolos filter
  const f = $('#cfFD').value, t = $('#cfTD').value, fe = $('#cfFE').value, toks = $('#cfQ').value.trim().toUpperCase().split(/[\s,;]+/).filter(Boolean), out = [];
  cfGroups(codfail).forEach(g => {
    const rows = g.rows.filter(r => { const d = r.day || dayWIB(r.ts); return (!f || d >= f) && (!t || d <= t) && (!fe || r.eks === fe) && (!toks.length || toks.some(k => r.resi.includes(k))) });
    if (rows.length) out.push(Object.assign({}, g, { all: g.rows.length, full: g.rows, rows }));
  });
  return out;
}
const cfTokoR = r => { const t = cfToko(r.resi) || r.tk || '', en = cfEntry(r.resi); return cfTokoOkE(t, (en && en.e) || r.eks) ? t : '' }; // hanya nama toko dalam daftar aturan (BS_TOKO); selain itu kosong -> tampil '-' // nama toko: dari BigSeller, atau salinan yang sudah tersimpan di data scan
function cfBsCount(day, eks) { // jumlah data BigSeller pada hari & ekspedisi itu
  const seen = new Set(); let n = 0;
  cfBsMap().forEach(en => { if (seen.has(en)) return; seen.add(en); if (en.d === day && (!en.e || en.e === eks)) n++ });
  return n;
}
function cfSnap() { // simpan hasil pencocokan (cocok manifest, nama toko, jumlah BigSeller) pada data scan: Grup Harian tetap sama walau manifest / BigSeller dihapus
  const hasM = cfM().length > 0, M = hasM ? cfMatch() : null, used = M ? M.used : new Set(), ch = [], bc = {};
  codfail.forEach(r => {
    let d = false; const day = r.day || dayWIB(r.ts);
    if (hasM && !r.mn) { r.mn = 1; d = true }
    if (used.has(r) && !r.mf) { r.mf = 1; d = true }
    if (used.has(r) && M.mof.get(r) && !r.mm && r.mr !== M.mof.get(r)) { r.mr = M.mof.get(r); d = true } // nomor manifest yang cocok
    if (r.eks === 'J&T' && used.has(r) && !r.okc) { r.okc = 1; d = true; const mj = cfM().find(x => x.r === M.mof.get(r)); if (mj && mj.ok) r.ok = 1 } // tanda Sesuai pada manifest J&T ikut terbawa saat resinya discan (sekali saja)
    const en0 = cfEntry(r.resi); if (en0 && r.bsr !== (en0.ret || en0.resi)) { r.bsr = en0.ret || en0.resi; d = true } // nomor resi BigSeller
    const tk = cfToko(r.resi); if (tk && r.tk !== tk) { r.tk = tk; d = true }
    if (cfEntry(r.resi) && !r.bm) { r.bm = 1; d = true } // ada di data BigSeller (termasuk yang 'Punya Kantor')
    const key = day + '|' + r.eks; if (!(key in bc)) bc[key] = cfBsCount(day, r.eks);
    if (bc[key] > 0 && r.bn !== bc[key]) { r.bn = bc[key]; d = true }
    if (d) ch.push(r);
  });
  if (ch.length) commit(ch.map(r => ['codfail', 'set', r]));
}
const cfMatched = r => !!(r.mf || cfUsedSet.has(r));
const cfRowCls = r => cfYlCls(r.st) ? cfYlCls(r.st) : r.eks === 'J&T' && r.ok ? 'cfok' : (!cfMatched(r) && (cfEntry(r.resi) || r.bm)) ? 'cfbad' : (r.st || 'Baik') !== 'Baik' ? 'cfwarn' : cfMatched(r) ? 'cfok' : ''; // hijau = cocok manifest, putih = tidak ada di manifest, merah = ada di BigSeller tapi manifest kosong (J&T: hijau juga bila ditandai Sesuai)
const cfManOf = r => r.mr || cfMof.get(r) || (cfMatched(r) ? r.resi : ''); // No. Manifest
const cfBsOf = r => { const en = cfEntry(r.resi); return en ? (en.ret || en.resi) : (r.bsr || '') }; // No. Resi Big Seller
const cfBsKey = en => en.ret || en.resi || en.pes;
function cfGrpHtml(g, nested, idx, filt, pend) {
  pend = pend || []; // data BigSeller sesuai aturan tapi tidak ada di manifest: merah, paling atas karung
  const full = g.krg > 0 && g.all >= g.krg;
  const rows = cfBsRows(pend, g.eks === 'J&T') + g.rows.map(r => `<tr data-cfrow="${esc(r.id)}" data-cfk="${esc(r.id)}"${r.eks === 'J&T' ? ' data-jtreal="1"' : ''} class="${(cfRowCls(r) + (cfSel.has(r.id) ? ' cfsl' : '')).trim()}"><td class="cfckc"><input type="checkbox" class="cfck" data-cfsel="${esc(r.id)}"${cfSel.has(r.id) ? ' checked' : ''}></td><td class="cfno">${g.pos[r.id]}</td>${CF_MAN.includes(r.st) ? `<td><input data-cfmn="${esc(r.id)}" value="${esc(cfManOf(r))}" placeholder="Ketik No. Manifest" autocomplete="off" autocapitalize="characters" style="min-width:170px;text-transform:uppercase"></td>` : `<td>${cfManOf(r) ? '<b>' + esc(cfManOf(r)) + '</b>' : '-'}</td>`}<td>${cfBsOf(r) ? '<b>' + esc(cfBsOf(r)) + '</b>' : '-'}</td>${g.eks === 'J&T' ? cfFzCell([r.resi, r.mr, cfBsOf(r)], r.day || dayWIB(r.ts)) : ''}<td>${esc(cfTokoR(r) || '-')}</td>` +
    (r.eks === 'J&T' ? cfKetCell(cfKetReal(r)) : '') + `<td><select data-cfst="${esc(r.id)}">${(CF_ST.includes(r.st || 'Baik') ? CF_ST : CF_ST.concat([r.st])).map(s => `<option${s === (r.st || 'Baik') ? ' selected' : ''}>${esc(s)}</option>`).join('')}</select></td>` +
    (g.eks === 'J&T' ? '' : `<td><input data-cfds="${esc(r.id)}" value="${esc(r.ds || '')}" placeholder="Deskripsi" autocomplete="off"></td>`) +
    `<td class="nw">${g.krg}PCS</td><td class="nw">${cfDt(r.ts)}</td><td class="nw">${cfTm(r.ts)}</td><td class="nw"><button class="btn ghost sm" data-cfedit="${esc(r.id)}">Edit</button> <button class="btn ghost sm" data-cfdel="${esc(r.id)}">Hapus</button></td></tr>`).join('');
  const mm = r => r.mf || cfUsedSet.has(r), kantor = g.full.filter(r => r.st === 'Punya Kantor').length, hasM = cfM().length > 0;
  const cocok = g.full.filter(r => r.st !== 'Punya Kantor' && mm(r)).length, salah = g.full.filter(r => r.st !== 'Punya Kantor' && (hasM || r.mn) && !mm(r)).length, belum = Math.max(0, g.krg - g.all);
  const bn = cfBsCount(g.day, g.eks) || Math.max(0, ...g.full.map(r => r.bn || 0)); // jumlah data BigSeller (0 bila belum pernah diupload)
  const bm = bn ? g.full.filter(r => r.bm || cfEntry(r.resi)).length : g.full.length; // yang discan & ada di BigSeller (Punya Kantor ikut dihitung); belum ada BigSeller: semua yang discan
  const tg = (t, c) => `<span class="tag${c ? ' ' + c : ''}">${t}</span>`;
  const head = `<div class="cfgh"><div class="cft"><b>${esc(g.eks)}</b> · Karung ${g.n} ${tg('Cocok ' + NF(cocok) + '/' + NF(g.krg), full ? 'cfokt' : '')}${tg('Data Big Seller ' + NF(bn ? bm : 0) + '/' + NF(bn))}${tg('Belum terscan ' + NF(belum) + '/' + NF(g.krg), belum ? 'cfyl' : '')}</div>` +
    `<div class="cfbtns"><button class="btn ghost sm" data-cfx="pdf" data-k="${esc(g.k)}" type="button">PDF</button><button class="btn ghost sm" data-cfx="xls" data-k="${esc(g.k)}" type="button">Excel</button><button class="btn ghost sm" data-cfkg="${esc(g.k)}" type="button">Edit Jumlah Karung</button></div></div>`;
  const tbl = `<div class="tw"><table style="min-width:1060px"><thead><tr><th class="cfckc"><input type="checkbox" class="cfck" data-cfselk="${esc(g.k)}" title="Tandai semua resi di karung ini"${g.rows.length && g.rows.every(r => cfSel.has(r.id)) ? ' checked' : ''}></th>${cfTh(g.eks === 'J&T')}</tr></thead><tbody>${rows}</tbody></table></div>`;
  if (!nested) return head + tbl;
  const kk = 'cfk' + g.k, open = kk in openState ? openState[kk] : (filt || idx === 0 || !full || pend.length > 0); // lebih dari 1 karung dalam sehari: tiap karung jadi sub-grup
  return `<details class="dy kg" data-k="${esc(kk)}"${open ? ' open' : ''}><summary>${head}</summary>${tbl}</details>`;
}
const cfBsDay = s => s.split('\t')[4] || dayWIB(Date.now()); // data BigSeller tanpa tanggal dihitung sebagai hari ini
const cfBsDayN = d => cfB().filter(s => cfBsDay(s) === d).length;
function cfBsPendF() { // data BigSeller belum discan, mengikuti filter hasil scan
  const f = $('#cfFD').value, t = $('#cfTD').value, fe = $('#cfFE').value, toks = $('#cfQ').value.trim().toUpperCase().split(/[\s,;]+/).filter(Boolean), today = dayWIB(Date.now());
  return cfBsPending().map(en => ({ en, d: en.d || today })).filter(x => (!f || x.d >= f) && (!t || x.d <= t) && (!fe || !x.en.e || x.en.e === fe) && (!toks.length || toks.some(k => (x.en.resi + ' ' + x.en.ret).toUpperCase().includes(k))));
}
const cfTh = (jt, short) => '<th>No.</th><th>No. Manifest</th><th>No. Resi Big Seller</th>' + (jt ? '<th>Cek Fisik</th>' : '') + '<th>Nama Toko</th>' + (jt ? '<th>KET.</th>' : '') + '<th>Check Status</th>' + (short || jt ? '' : '<th>Check Deskripsi</th>') + '<th>Ket. Karung</th><th>Tgl Check</th>' + (short ? '' : '<th>Waktu</th>') + '<th></th>';
const cfCkAll = k => `<th class="cfckc"><input type="checkbox" class="cfck" data-cfselk="${esc(k)}" title="Tandai semua di tabel ini"></th>`;

/* ---------- J&T: kolom KET. (ikon + info) dan dropdown Check Status ---------- */
function cfKetInfo(M, B, F) { // M manifest, B data Big Seller, F cek fisik
  if (M && B && F) return { ok: 1, t: 'Data Manifest, Big Seller dan Cek Fisik Sesuai' };
  const miss = []; if (!M) miss.push('Manifest'); if (!B) miss.push('Data Big Seller'); if (!F) miss.push('Cek Fisik');
  return { ok: 0, t: 'Tidak ada di ' + (miss.length > 1 ? miss.slice(0, -1).join(', ') + ' maupun ' + miss[miss.length - 1] : miss[0]) };
}
const cfKetCell = k => `<td class="cfket"><span class="cfki ${k.ok ? 'ok' : 'bad'}" tabindex="0" role="button" data-cfket="${esc(k.t)}" aria-label="${esc(k.t)}">${k.ok ? '✓' : '⚠'}</span></td>`;
const cfKetReal = r => cfKetInfo(cfMatched(r), !!(cfEntry(r.resi) || r.bm), !!cfFzOf([r.resi, r.mr, cfBsOf(r)], r.day || dayWIB(r.ts)));
const cfStOpts = v => (CF_ST.includes(v || 'Baik') ? CF_ST : CF_ST.concat([v])).map(s => `<option${s === (v || 'Baik') ? ' selected' : ''}>${esc(s)}</option>`).join('');
function cfBsRows(list, jt) { // data BigSeller (sesuai aturan ekspedisi) yang tidak ada di manifest dan belum discan: merah
  return list.map((x, i) => { const k = esc(cfBsKey(x.en)), yc = cfYlCls(x.en.st); return `<tr class="${yc || 'cfbad'} cfpinr" data-cfk="b|${k}" data-cfpin="${esc(x.en.ret || x.en.resi)}" data-d="${esc(x.d)}" data-e="${esc(x.en.e || '')}" title="Klik untuk scan sekarang"><td class="cfckc"><input type="checkbox" class="cfck" data-cfsel="b|${k}"></td><td class="cfno">B${i + 1}</td><td>${CF_MAN.includes(x.en.st) ? `<input data-cfbf="mn" data-cfbk="${k}" value="${esc(x.en.mn || '')}" placeholder="Ketik No. Manifest" autocomplete="off" autocapitalize="characters" style="min-width:170px;text-transform:uppercase">` : '-'}</td><td><b>${esc(x.en.ret || x.en.resi)}</b></td>${jt ? cfFzCell([x.en.resi, x.en.ret], x.d) : ''}<td>${esc(x.en.toko || '-')}</td>${jt ? cfKetCell(cfKetInfo(false, true, !!cfFzOf([x.en.resi, x.en.ret], x.d))) + `<td><select data-cfbf="st" data-cfbk="${k}">${cfStOpts(x.en.st)}</select></td>` : '<td class="nw">Belum discan</td>'}${jt ? '' : '<td>-</td>'}<td>-</td><td class="nw">${esc(cfDay(x.d))}</td><td>-</td><td class="nw"><button class="btn ghost sm" data-cfbse="${k}" type="button">Edit</button> <button class="btn ghost sm" data-cfbsd="${k}" type="button">Hapus</button></td></tr>` }).join('');
}
function cfBsKgHtml(d, e, pd) { // lebih dari satu karung (atau belum ada karung): karung tersendiri untuk data BigSeller yang tidak ada di manifest
  const key = 'cfb' + d + '|' + e, open = key in openState ? openState[key] : true;
  return `<details class="dy kg" data-k="${esc(key)}"${open ? ' open' : ''}><summary><div class="cfgh"><div class="cft"><b>${esc(e)}</b> · Data Big Seller yang tidak ada di Manifest <span class="tag ed">${NF(pd.length)} resi</span></div></div></summary><div class="tw"><table style="min-width:1060px"><thead><tr>${cfCkAll(key)}${cfTh(e === 'J&T')}</tr></thead><tbody>${cfBsRows(pd, e === 'J&T')}</tbody></table></div></details>`;
}
function cfDayBody(d, gs, pend, filt, jt, sp, fz) { // isi satu hari: dipisah per ekspedisi
  const eg = {}, slot = e => eg[e] = eg[e] || { gs: [], pd: [] };
  gs.forEach(g => slot(g.eks || '-').gs.push(g)); pend.forEach(x => slot(x.en.e || 'Tanpa ekspedisi').pd.push(x)); if (jt && jt.length) slot('J&T').jt = jt; if (fz && fz.length) slot('J&T').fz = fz; (sp || []).forEach(x => { const o = slot(x.e || 'Tanpa ekspedisi'); (o.sp = o.sp || []).push(x) });
  const eo = k => { const i = CF_EKS.indexOf(k); return i < 0 ? 99 : i };
  return Object.keys(eg).sort((a, b) => eo(a) - eo(b) || a.localeCompare(b)).map(e => cfEksHtml(d, e, eg[e], filt)).join('');
}
function cfEksHtml(d, e, B, filt) { // satu ekspedisi di dalam satu hari: manifest kuning (belum discan) di atas, lalu karung
  const ks = B.gs.sort((a, b) => b.t1 - a.t1), pd = B.pd, jt = B.jt || [], sp = B.sp || [], fz = B.fz || [];
  return (sp.length ? cfSpKgHtml(d, e, sp) : '') + ks.map((g, i) => cfGrpHtml(g, true, i, filt, ks.length === 1 ? pd : null)).join('') + (ks.length !== 1 && pd.length ? cfBsKgHtml(d, e, pd) : '') + (jt.length ? cfJtKgHtml(d, jt) : '') + (fz.length ? cfFzBlock(fz, d) : ''); // satu karung: data BigSeller tanpa manifest langsung di paling atas karung itu (merah)
}
const CF_TABS = ['SPX', 'J&T', 'Cargo']; // tab (seperti map) di bagian grup harian
const cfCat = e => e === 'SPX' ? 'SPX' : e === 'J&T' ? 'J&T' : e === 'CARGO' ? 'Cargo' : 'Lainnya'; // GTL, SI CEPAT, JNE, LEX & tanpa ekspedisi = Lainnya
let cfTab = store.get('cf_tab', 'SPX'); if (!CF_TABS.includes(cfTab)) cfTab = 'SPX';
function cfRenderGrp() {
  cfSnap();
  const GA = cfFiltered(), el = $('#cfGrp'); cfLast = GA; const MM = cfM().length ? cfMatch() : null; cfUsedSet = MM ? MM.used : new Set(); cfMof = MM ? MM.mof : new Map();
  const bsA = cfBsPendF(), jpA = cfJtPendF(), spA = cfSpPendF(), cnt = {}; CF_TABS.forEach(t => cnt[t] = 0);
  GA.forEach(g => { const c = cfCat(g.eks); if (c in cnt) cnt[c] += g.rows.length }); bsA.forEach(x => { const c = cfCat(x.en.e || ''); if (c in cnt) cnt[c]++ }); jpA.forEach(() => cnt['J&T']++); spA.forEach(x => { const c = cfCat(x.e); if (c in cnt) cnt[c]++ }); const fzDay = x => x.f.d || x.f.d0 || dayWIB(x.f.ts), fzF = $('#cfFD').value, fzT = $('#cfTD').value, fzFe = $('#cfFE').value, fzTk = $('#cfQ').value.trim().toUpperCase().split(/[\s,;]+/).filter(Boolean);
  const fzA = cfFzUnmatched().filter(x => { const dd = fzDay(x); return (!fzF || dd >= fzF) && (!fzT || dd <= fzT) && (!fzFe || fzFe === 'J&T') && (!fzTk.length || fzTk.some(k => x.f.r.toUpperCase().includes(k))) }); cnt['J&T'] += fzA.length;
  const tabs = `<div class="cftabs">${CF_TABS.map(t => `<button type="button" class="cftab${t === cfTab ? ' on' : ''}" data-cftab="${esc(t)}">${esc(t)}<span>${NF(cnt[t])}</span></button>`).join('')}</div>`;
  const G = GA.filter(g => cfCat(g.eks) === cfTab), bsP = bsA.filter(x => cfCat(x.en.e || '') === cfTab), jp = cfTab === 'J&T' ? jpA : [], sp = spA.filter(x => cfCat(x.e) === cfTab), fz = cfTab === 'J&T' ? fzA : []; // hanya data ekspedisi pada tab yang dibuka
  $('#cfTabs').innerHTML = tabs; $('#cfFz').hidden = cfTab !== 'J&T';
  if (!GA.length && !bsA.length && !jpA.length && !spA.length && !fzA.length) { el.innerHTML = '<div class="empty">Belum ada hasil scan.</div>'; cfBulkBar(); return }
  if (!G.length && !bsP.length && !jp.length && !sp.length && !fz.length) { el.innerHTML = '<div class="empty">Belum ada data ' + esc(cfTab) + '.</div>'; cfBulkBar(); return }
  const today = dayWIB(Date.now()), filt = ['#cfFD', '#cfTD', '#cfFE', '#cfQ'].some(x => $(x).value), all = [].concat(...G.map(g => g.rows)), days = {};
  G.forEach(g => (days[g.day] = days[g.day] || []).push(g));
  const pd = {}, jd = {}, sd = {}, fzd = {}; fz.forEach(x => { const dd = fzDay(x); (fzd[dd] = fzd[dd] || []).push(x); days[dd] = days[dd] || [] }); sp.forEach(x => { (sd[x.d] = sd[x.d] || []).push(x); days[x.d] = days[x.d] || [] }); bsP.forEach(x => { (pd[x.d] = pd[x.d] || []).push(x); days[x.d] = days[x.d] || [] }); jp.forEach(x => { (jd[x.d] = jd[x.d] || []).push(x); days[x.d] = days[x.d] || [] });
  let html = sumBar([stag('Total scan', NF(all.length)), stag('Jumlah karung', NF(G.length))].concat(bsP.length ? [stag('BigSeller tanpa manifest', NF(bsP.length))] : []).concat(jp.length ? [stag('Manifest J&T', NF(jp.length))] : []).concat(sp.length ? [stag('Manifest belum terscan', NF(sp.length))] : []).concat(cTags(countBy(all, r => r.eks), '')));
  Object.keys(days).sort().reverse().forEach(d => {
    const gs = days[d].sort((a, b) => b.t1 - a.t1), n = gs.reduce((s, g) => s + g.rows.length, 0) + (sd[d] || []).length + (fzd[d] || []).length, nb = cfBsDayN(d), k = 'cfd' + d, open = k in openState ? openState[k] : (filt || d === today || !!pd[d] || !!jd[d] || !!sd[d] || !!fzd[d]), pn = (pd[d] || []).length, nj = (jd[d] || []).length + (sd[d] || []).length + (fzd[d] || []).length;
    html += `<details class="dy" data-k="${k}"${open ? ' open' : ''}><summary>${dayLbl(d)} <span class="tag">${NF(n)} data</span>${(n || nb || nj) ? `<button class="btn ghost sm cfdx" type="button" data-cfdday="${d}" title="Hapus tanggal ini (data scan dan data BigSeller bertanggal ini)">Hapus</button>` : ''}</summary>${cfDayBody(d, gs, pd[d] || [], filt, jd[d] || [], sd[d] || [], fzd[d] || [])}</details>`;
  });
  el.innerHTML = html; cfBulkBar();
}
function renderCf(force) {
  if (!$('#cf')) return;
  cfBsResetOnce();
  cfRenderCmp(); cfInfo();
  const a = document.activeElement;
  if (force || !(a && $('#cfGrp').contains(a) && /^(INPUT|SELECT)$/.test(a.tagName))) cfRenderGrp(); // jangan ganggu saat sedang mengetik / memilih
}
$('#cfTabs').addEventListener('click', e => { // pindah tab ekspedisi
  const tb = e.target.closest('[data-cftab]'); if (!tb) return;
  e.preventDefault(); cfTab = tb.dataset.cftab; store.set('cf_tab', cfTab); cfSel.clear(); cfRenderGrp();
});
$('#cfGrp').addEventListener('click', e => {
  const dd = e.target.closest('[data-cfdday]');
  if (dd) { // hapus semua data scan pada satu hari (satu-satunya cara menghapus data yang sudah masuk grup, selain Hapus per resi)
    e.preventDefault(); e.stopPropagation();
    const d = dd.dataset.cfdday, list = codfail.filter(r => (r.day || dayWIB(r.ts)) === d), nb = cfBsDayN(d), jl = cfJtPend().concat(cfSpPend()).filter(x => x.d === d), jset = new Set(jl.map(x => x.m.r)), fzl = cfFzUnmatched().filter(u => (u.f.d || u.f.d0 || dayWIB(u.f.ts)) === d), fzs = new Set(fzl.map(u => cfKey(u.f.r)));
    if (!list.length && !nb && !jl.length && !fzl.length) return;
    if (!confirm('Hapus tanggal ' + dayLbl(d) + '?\n\n• ' + NF(list.length) + ' resi scan (semua karung)\n• ' + NF(nb) + ' data BigSeller bertanggal ini' + (jl.length ? '\n• ' + NF(jl.length) + ' manifest belum discan pada tanggal ini' : '') + (fzl.length ? '\n• ' + NF(fzl.length) + ' Cek Fisik (upload teks No. Resi) tidak ada di manifest' : '') + '\n\nTindakan ini tidak bisa dibatalkan.')) return;
    const ids = new Set(list.map(r => r.id)), before = codfail, bsBefore = cfData;
    if ((nb || jl.length || fzl.length) && !cfSave(jl.length ? cfM().filter(m => !jset.has(m.r)) : cfM(), nb ? cfB().filter(s => cfBsDay(s) !== d) : cfB(), fzl.length ? cfFz().filter(f => !fzs.has(cfKey(f.r))) : undefined)) return alert('Gagal menghapus data BigSeller / manifest.');
    if (list.length) {
      codfail = codfail.filter(r => !ids.has(r.id));
      if (!commit(list.map(r => ['codfail', 'del', r.id]))) { codfail = before; if (nb) { cfData = bsBefore; commit([['settings', 'set', bsBefore]]) } return alert('Gagal menghapus data scan.') }
    }
    msg('#cfMsg', 'Tanggal ' + dayLbl(d) + ' dihapus (' + NF(list.length) + ' resi scan, ' + NF(nb) + ' data BigSeller).', true); renderCf(true); return;
  }
  const x = e.target.closest('[data-cfx]');
  if (x) { const g = cfLast.find(z => z.k === x.dataset.k); if (!g) return; return x.dataset.cfx === 'xls' ? cfXlsx([g], cfName(g, 'xlsx')) : cfPdf([g], cfName(g, 'pdf')) }
  const kg = e.target.closest('[data-cfkg]'); if (kg) { e.preventDefault(); return cfKgOpen(kg.dataset.cfkg) }
  if (cfSel.size && !e.target.closest('button,select,input,a,summary')) { const tr = e.target.closest('tr[data-cfk]'); if (tr) { cfToggle(tr.dataset.cfk); return } } // sudah ada yang ditandai: ketuk / klik baris = tandai atau lepas tanda
  if (e.target.closest('input.cfck')) return; // centang tidak membuka / menutup grup
  const s = e.target.closest('summary'); if (s) { const d = s.parentElement; openState[d.dataset.k] = !d.open; return }
  const ed = e.target.closest('[data-cfedit]'); if (ed) return cfEdOpen(ed.dataset.cfedit);
  const row = !e.target.closest('button,select,input,a,summary,.cfckc') && e.target.closest('tr[data-cfrow]');
  if (row) { const r = codfail.find(z => z.id === row.dataset.cfrow); return r && openEditInfo('codfail', r, 'Resi ' + r.resi, () => cfEdOpen(r.id)) }
  const b = e.target.closest('[data-cfdel]');
  if (b) {
    const r = codfail.find(z => z.id === b.dataset.cfdel); if (!r) return;
    if (!confirm('Hapus resi ' + r.resi + ' dari daftar COD Gagal?')) return;
    codfail = codfail.filter(z => z !== r); commit([['codfail', 'del', r.id]]); renderCf(true);
  }
});
$('#cfGrp').addEventListener('change', e => {
  const sc = e.target.closest('[data-cfsel],[data-cfselk]');
  if (sc) {
    const tb = sc.closest('table'), rowsCk = Array.from(tb.querySelectorAll('[data-cfsel]')), hd = tb.querySelector('[data-cfselk]');
    if (sc.dataset.cfselk) rowsCk.forEach(b => { b.checked = sc.checked; sc.checked ? cfSel.add(b.dataset.cfsel) : cfSel.delete(b.dataset.cfsel) });
    else { sc.checked ? cfSel.add(sc.dataset.cfsel) : cfSel.delete(sc.dataset.cfsel); if (hd) hd.checked = rowsCk.every(b => b.checked) }
    cfBulkBar(); return;
  }
  const mr = e.target.closest('[data-cfmrn]');
  if (mr) { // ubah No. Manifest pada baris manifest J&T (status Lost Scan / Punya Kantor dst.)
    const old = mr.dataset.cfmrn, v = scResi(mr.value); if (!v || v === old) { mr.value = old; return }
    if (cfM().some(x => x.r !== old && cfKey(x.r) === cfKey(v))) { alert('No. Manifest ' + v + ' sudah ada.'); mr.value = old; return }
    if (!cfSave(cfM().map(x => x.r === old ? Object.assign({}, x, { r: v }) : x), cfB())) { alert('Gagal menyimpan No. Manifest.'); mr.value = old; return }
    renderCf(true); return;
  }
  const bf = e.target.closest('[data-cfbf]');
  if (bf) { // baris Big Seller tanpa manifest: Check Status / Check Deskripsi / No. Manifest manual
    const i = cfBsIdx(bf.dataset.cfbk); if (i < 0) return;
    const bs = cfB().slice(), p = bs[i].split('\t'), f = bf.dataset.cfbf; while (p.length < 9) p.push('');
    if (f === 'st') { p[6] = bf.value === 'Baik' ? '' : bf.value; if (!CF_MAN.includes(bf.value)) p[8] = '' }
    else if (f === 'ds') p[7] = bf.value.replace(/\s+/g, ' ').trim();
    else p[8] = scResi(bf.value);
    bs[i] = p.join('\t');
    if (!cfSave(cfM(), bs)) { alert('Gagal menyimpan.'); return }
    renderCf(true); return;
  }
  const mn = e.target.closest('[data-cfmn]');
  if (mn) { const r = codfail.find(z => z.id === mn.dataset.cfmn); if (!r) return; const v = scResi(mn.value); if (v) { r.mr = v; r.mm = 1 } else { delete r.mr; delete r.mm } touch(r); commit([['codfail', 'set', r]]); cfRenderGrp(); return }
  const ms = e.target.closest('[data-cfmst]');
  if (ms) { const rr = ms.dataset.cfmst, v = ms.value; if (!cfSave(cfM().map(x => { if (x.r !== rr) return x; const o = Object.assign({}, x); if (v && v !== 'Baik') o.st = v; else delete o.st; return o }), cfB())) alert('Gagal menyimpan Check Status.'); return }
  const st = e.target.closest('[data-cfst]'), ds = e.target.closest('[data-cfds]'), el = st || ds; if (!el) return;
  const r = codfail.find(z => z.id === (el.dataset.cfst || el.dataset.cfds)); if (!r) return;
  if (st) { r.st = st.value; if (!CF_MAN.includes(r.st) && r.mm) { delete r.mr; delete r.mm } } else r.ds = ds.value.trim(); // keluar dari status manual: isian manifest manual dilepas
  touch(r);
  commit([['codfail', 'set', r]]);
  if (st) cfRenderGrp(); // warna baris dan keterangan di atas grup ikut berubah
});
['#cfFD', '#cfTD', '#cfFE', '#cfQ'].forEach(id => { $(id).addEventListener('input', cfRenderGrp); $(id).addEventListener('change', cfRenderGrp) });
$('#cfFReset').onclick = () => { ['#cfFD', '#cfTD', '#cfFE', '#cfQ'].forEach(id => $(id).value = ''); cfRenderGrp() };

/* ---------- export (format tabel: No, Tgl Transaksi, Nomor Resi Pengembalian, ...) ---------- */
const cfRowsOf = g => g.rows.map((r, i) => [i + 1, cfDt(r.ts), r.resi, cfTokoR(r), r.st || 'Baik', r.ds || '', g.krg + 'PCS', cfDt(r.ts), cfTm(r.ts)]);
const cfDmy = () => { const d = dayWIB(Date.now()).split('-'); return d[2] + d[1] + d[0].slice(2) };
const cfName = (g, ext) => 'COD GAGAL-' + (g ? g.eks.replace(/[^A-Za-z0-9]+/g, '') + '-K' + g.n + '-' : '') + (g ? g.day.slice(8) + g.day.slice(5, 7) + g.day.slice(2, 4) : cfDmy()) + '.' + ext;
function cfSaveBlob(blob, fn) {
  const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = fn; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 3000);
}
async function cfXlsx(groups, fn) {
  if (!groups.length) return alert('Tidak ada data untuk diexport.');
  if (!window.ExcelJS) return alert('Library Excel gagal dimuat. Pastikan terhubung ke internet.');
  try {
    const wb = new ExcelJS.Workbook(), used = new Set(), K = { argb: 'FF000000' };
    const bd = { top: { style: 'thin', color: K }, bottom: { style: 'thin', color: K }, left: { style: 'medium', color: K }, right: { style: 'medium', color: K } };
    const PINK = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFC7CE' } };
    groups.forEach(g => {
      let nm = (g.eks + ' ' + g.day.slice(8) + '-' + g.day.slice(5, 7) + ' K' + g.n).replace(/[\\\/\?\*\[\]:]/g, '').slice(0, 31), i = 1;
      while (used.has(nm.toLowerCase())) nm = nm.slice(0, 27) + ' (' + (++i) + ')';
      used.add(nm.toLowerCase());
      const ws = wb.addWorksheet(nm);
      CF_W.forEach((w, c) => ws.getColumn(c + 1).width = w);
      [CF_COLS].concat(cfRowsOf(g)).forEach((v, ri) => {
        const row = ws.addRow(v); row.height = ri ? 15.75 : 30;
        row.eachCell({ includeEmpty: true }, (c, ci) => {
          c.font = { name: 'Arial', size: 10, color: { argb: ci === 3 ? 'FF9C0006' : 'FF000000' } };
          c.border = bd; c.alignment = { vertical: 'middle', horizontal: 'left', wrapText: !ri };
          if (ci === 3) c.fill = PINK;
        });
      });
    });
    cfSaveBlob(new Blob([await wb.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), fn);
  } catch (e) { console.error(e); alert('Export Excel gagal: ' + (e.message || e)) }
}
function cfPdf(groups, fn) {
  if (!groups.length) return alert('Tidak ada data untuk diexport.');
  if (!window.jspdf) return alert('Library PDF gagal dimuat. Pastikan terhubung ke internet.');
  try {
    const doc = new jspdf.jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    groups.forEach((g, i) => {
      if (i) doc.addPage();
      doc.setFontSize(9); doc.setTextColor(90); doc.text(g.eks + ' - Karung ' + g.n + ' - ' + cfDt(g.t0) + ' - ' + g.rows.length + '/' + g.krg + ' PCS', 10, 8);
      doc.autoTable({
        startY: 11, margin: { left: 10, right: 10, top: 10, bottom: 10 }, theme: 'grid',
        styles: { fontSize: 8, cellPadding: 1.4, lineColor: [0, 0, 0], lineWidth: 0.2, textColor: [0, 0, 0], halign: 'left', valign: 'middle' },
        headStyles: { fillColor: [255, 255, 255], textColor: [0, 0, 0], fontStyle: 'normal' },
        columnStyles: { 2: { fillColor: [255, 199, 206], textColor: [156, 0, 6] } },
        head: [CF_COLS], body: cfRowsOf(g)
      });
    });
    doc.save(fn);
  } catch (e) { console.error(e); alert('Export PDF gagal: ' + (e.message || e)) }
}
const cfAllG = () => cfFiltered().sort((a, b) => a.t0 - b.t0);
$('#cfXls').onclick = () => cfXlsx(cfAllG(), cfName(null, 'xlsx'));
$('#cfPdf').onclick = () => cfPdf(cfAllG(), cfName(null, 'pdf'));
/* ---------- tandai banyak sekaligus: HP = tahan baris, laptop = klik kanan > Tandai ---------- */
let cfLP = 0, cfLPt = null, cfLPx = 0, cfLPy = 0;
const cfLPcancel = () => { clearTimeout(cfLPt); cfLPt = null };
function cfLPdown(e) {
  if (e.pointerType === 'mouse' || e.button > 0) return;
  const tr = e.target.closest('tr[data-cfk],tr[data-cfpin]'); if (!tr || e.target.closest('button,select,input,a,summary')) return;
  cfLPx = e.clientX; cfLPy = e.clientY; cfLPcancel();
  cfLPt = setTimeout(() => { cfLPt = null; cfLP = Date.now(); if (tr.dataset.cfk) cfToggle(tr.dataset.cfk); else cfPinMenu(tr, cfLPx, cfLPy, true); if (navigator.vibrate) navigator.vibrate(18) }, 450); // tahan ~0,5 detik
}
[$('#cfGrp'), $('#cfCmp')].forEach(el => {
  el.addEventListener('pointerdown', cfLPdown);
  el.addEventListener('pointermove', e => { if (cfLPt && Math.hypot(e.clientX - cfLPx, e.clientY - cfLPy) > 10) cfLPcancel() });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => el.addEventListener(ev, cfLPcancel));
  el.addEventListener('click', e => { if (Date.now() - cfLP < 800) { e.preventDefault(); e.stopPropagation() } }, true); // jari dilepas setelah menahan: jangan dianggap ketukan
});
const cfCtx = document.createElement('div'); cfCtx.id = 'cfCtx'; cfCtx.hidden = true; document.body.appendChild(cfCtx);
const cfCtxClose = () => { cfCtx.hidden = true };
let cfCtxRow = null;
function cfCtxOpen(html, x, y, touch) {
  cfCtx.innerHTML = html; cfCtx.hidden = false; const w = cfCtx.offsetWidth, h = cfCtx.offsetHeight;
  cfCtx.style.left = Math.max(8, Math.min(touch ? x - w / 2 : x, innerWidth - w - 8)) + 'px'; // HP: menu muncul di bawah jari agar tidak tertutup
  cfCtx.style.top = Math.max(8, Math.min(touch ? y + 28 : y, innerHeight - h - 8)) + 'px';
}
function cfRowMenu(tr, x, y) { // klik kanan (laptop): tandai + aksi untuk baris ini dan untuk semua yang ditandai
  const key = tr.dataset.cfk, on = cfSel.has(key), n = cfSel.size, S = cfSplit(), B = (k, t) => `<button type="button" data-cx="${k}">${t}</button>`;
  const isM = key.startsWith('m|'), isB = key.startsWith('b|'), isF = key.startsWith('f|'), real = cfIsRec(key), jtr = tr.hasAttribute('data-jtreal');
  cfCtx.dataset.id = key; cfCtxRow = tr;
  let h = B('tog', on ? 'Hapus tanda' : 'Tandai') + B('all', 'Tandai semua di tabel ini');
  if (n) {
    h += '<hr>' + B('bdel', 'Hapus yang ditandai (' + NF(n) + ')');
    if (S.rec.length) h += B('bmove', 'Pindahkan yang ditandai (' + NF(S.rec.length) + ')');
    if (cfTab === 'J&T') h += B('bok', 'Sesuai yang ditandai') + B('bno', 'Batal Sesuai yang ditandai') + B('bfz', 'Hapus Cek Fisik yang ditandai');
  }
  h += '<hr>';
  if (jtr || isM) h += B('ok', 'Sesuai') + B('no', 'Batal Sesuai');
  if (isM || isB) h += B('pin', 'Scan resi ini');
  if (real) h += B('edit', 'Edit') + B('del', 'Hapus');
  if (isB) h += B('bse', 'Edit tanggal') + B('bsd', 'Hapus');
  if (isM) h += B('mdel', 'Hapus dari manifest');
  if (isF) h += B('fzdel', 'Hapus Cek Fisik');
  else if ((jtr || isM || isB) && cfFzKeyOf(tr)) h += B('fzdel', 'Hapus Cek Fisik resi ini');
  cfCtxOpen(h, x, y, false);
}
function cfPinMenu(tr, x, y, touch) { // resi merah / kuning yang belum discan: scan resi ini, edit, hapus
  cfCtx.dataset.id = ''; cfCtxRow = tr;
  const bs = !!tr.querySelector('[data-cfbse]'), mf = !!tr.querySelector('[data-cfmdel]');
  cfCtxOpen('<button type="button" data-cx="pin">Scan resi ini</button>' + ((bs || mf) ? '<hr>' : '') + (bs ? '<button type="button" data-cx="bse">Edit tanggal</button><button type="button" data-cx="bsd">Hapus</button>' : '') + (mf ? '<button type="button" data-cx="mdel">Hapus dari manifest</button>' : ''), x, y, touch);
}
[$('#cfGrp'), $('#cfCmp')].forEach(el => el.addEventListener('contextmenu', e => {
  const tr = e.target.closest('tr[data-cfk],tr[data-cfpin]'); if (!tr || e.target.closest('input,select,textarea')) return;
  e.preventDefault();
  if (Date.now() - cfLP < 1500 || e.pointerType === 'touch' || (window.matchMedia && matchMedia('(pointer:coarse)').matches)) return; // HP: tahan = tandai / menu, menu bawaan browser dimatikan
  if (tr.dataset.cfk) cfRowMenu(tr, e.clientX, e.clientY); else cfPinMenu(tr, e.clientX, e.clientY, false);
}));
cfCtx.addEventListener('click', e => {
  const b = e.target.closest('[data-cx]'); if (!b) return;
  const x = b.dataset.cx, key = cfCtx.dataset.id || '', tr = cfCtxRow; cfCtxClose();
  if (x === 'bdel') return cfBulkDelete();
  if (x === 'bmove') return $('#cfBulkMove').click();
  if (x === 'bok') return cfBulkMark(true);
  if (x === 'bno') return cfBulkMark(false);
  if (x === 'bfz') return cfBulkFzDel();
  if (!tr || !tr.isConnected) return;
  if (!tr.dataset.cfk) { // menu tabel Manifest vs Scan (#cfCmp)
    if (x === 'pin') return cfPinStart({ r: tr.dataset.cfpin, day: tr.dataset.d || '', eks: tr.dataset.e || '' });
    const bt = tr.querySelector({ bse: '[data-cfbse]', bsd: '[data-cfbsd]', mdel: '[data-cfmdel]' }[x]); if (bt) bt.click(); return;
  }
  const btn = s => { const z = tr.querySelector(s); if (z) z.click() };
  if (x === 'tog') return cfToggle(key);
  if (x === 'all') { const tb = tr.closest('table'); if (tb) tb.querySelectorAll('tr[data-cfk]').forEach(t => cfSel.add(t.dataset.cfk)); return cfBulkBar() }
  if (x === 'pin') { const r = tr.dataset.cfpin || (key.startsWith('m|') ? key.slice(2) : ''); return r && cfPinStart({ r, day: tr.dataset.d || '', eks: tr.dataset.e || (key.startsWith('m|') ? 'J&T' : '') }) }
  if (x === 'bse') return btn('[data-cfbse]');
  if (x === 'bsd') return btn('[data-cfbsd]');
  if (x === 'mdel') return btn('[data-cfmdel]');
  if (x === 'edit') return btn('[data-cfedit]');
  if (x === 'del') return btn('[data-cfdel]');
  if (x === 'ok' || x === 'no') { const on = x === 'ok', good = key.startsWith('m|') ? cfJtMark([key.slice(2)], on) : cfRecMark([key], on); if (!good) alert('Gagal menyimpan tanda.'); return renderCf(true) }
  if (x === 'fzdel') { const fk = cfFzKeyOf(tr); if (fk && cfSave(cfM(), cfB(), cfFz().filter(z => cfKey(z.r) !== fk))) renderCf(true) }
});
document.addEventListener('mousedown', e => { if (!cfCtx.hidden && !cfCtx.contains(e.target)) cfCtxClose() });
document.addEventListener('touchstart', e => { if (!cfCtx.hidden && !cfCtx.contains(e.target)) cfCtxClose() }, { passive: true });
document.addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (!cfCtx.hidden) return cfCtxClose(); if (cfSel.size && $('#cf').classList.contains('on')) { cfSel.clear(); cfBulkBar() } });
window.addEventListener('scroll', cfCtxClose, true); window.addEventListener('resize', cfCtxClose);

/* ---------- edit / hapus data BigSeller yang tampil di grup harian ---------- */
let cfBsEdK = null;
const cfBsIdx = k => cfB().findIndex(s => { const p = s.split('\t'); return (p[3] || p[2] || p[1]) === k });
$('#cfGrp').addEventListener('click', e => {
  const be = e.target.closest('[data-cfbse]'), bd = e.target.closest('[data-cfbsd]'); if (!be && !bd) return;
  e.preventDefault(); const k = (be || bd)[be ? 'dataset' : 'dataset'][be ? 'cfbse' : 'cfbsd'], i = cfBsIdx(k); if (i < 0) return;
  if (bd) {
    if (!confirm('Hapus data BigSeller ' + k + ' dari grup harian?')) return;
    const bs = cfB().slice(); bs.splice(i, 1);
    if (!cfSave(cfM(), bs)) return alert('Gagal menyimpan.');
    return renderCf(true);
  }
  const p = cfB()[i].split('\t'); cfBsEdK = k; $('#cfBsInfo').textContent = k + (p[0] ? ' · ' + p[0] : ''); $('#cfBsDay').value = p[4] || dayWIB(Date.now()); msg('#cfBsEMsg', ''); $('#cfBsMdl').hidden = false;
});
const cfBsClose = () => { $('#cfBsMdl').hidden = true; cfBsEdK = null };
$('#cfBsCancel').onclick = cfBsClose;
$('#cfBsMdl').addEventListener('mousedown', e => { if (e.target === $('#cfBsMdl')) cfBsClose() });
$('#cfBsOk').onclick = () => {
  const day = $('#cfBsDay').value, i = cfBsEdK ? cfBsIdx(cfBsEdK) : -1; if (i < 0) return cfBsClose();
  if (!day) return msg('#cfBsEMsg', 'Pilih tanggalnya dulu.');
  const bs = cfB().slice(), p = bs[i].split('\t'); while (p.length < 6) p.push(''); p[4] = day; bs[i] = p.join('\t');
  if (!cfSave(cfM(), bs)) return msg('#cfBsEMsg', 'Gagal menyimpan.');
  cfBsClose(); cfRelocate(); openState['cfd' + day] = true; renderCf(true);
};

/* ---------- info alasan "tidak sesuai" (klik / arahkan kursor ke tag ⚠ di judul karung) ---------- */
function cfWhyList(g) { // alasan per resi yang tidak sesuai di karung ini
  const hasM = cfM().length > 0, mm = r => r.mf || cfUsedSet.has(r);
  const bn = cfBsCount(g.day, g.eks) || Math.max(0, ...g.full.map(r => r.bn || 0)), out = [];
  g.full.forEach(r => {
    if (r.st === 'Punya Kantor' || !((hasM || r.mn) && !mm(r))) return;
    const inBs = !!(cfEntry(r.resi) || r.bm), why = [];
    if (!hasM) why.push('Data manifest sudah tidak ada (terhapus), jadi resi tidak bisa dicocokkan');
    else if (CF_MAN.includes(r.st)) why.push(r.mr ? 'No. Manifest yang diketik (' + r.mr + ') tidak ditemukan di data manifest' : 'Status ' + r.st + ': No. Manifest belum diisi');
    else why.push('No. Resi ini tidak ada di data manifest');
    if (!inBs) why.push(bn ? 'Data BigSeller tidak ada (resi tidak ditemukan di BigSeller)' : 'Data BigSeller tanggal ini belum diupload');
    else why.push('Ada di BigSeller, tetapi manifest-nya kosong');
    out.push({ resi: r.resi, why });
  });
  return out;
}
let cfWhyEl = null, cfWhyPin = false;
function cfWhyHide() { if (cfWhyEl) cfWhyEl.hidden = true; cfWhyPin = false }
function cfWhyShow(tag, pin) {
  const g = cfLast.find(z => z.k === tag.dataset.cfwhy); if (!g) return;
  const L = cfWhyList(g), belum = Math.max(0, g.krg - g.all), MAX = 30;
  if (!cfWhyEl) { cfWhyEl = document.createElement('div'); cfWhyEl.id = 'cfWhy'; cfWhyEl.hidden = true; document.body.appendChild(cfWhyEl) }
  cfWhyEl.innerHTML = '<b>Kenapa tidak sesuai?</b>' +
    '<div class="cfwl">' + L.slice(0, MAX).map(x => '<div class="cfwi"><b>' + esc(x.resi) + '</b>' + x.why.map(w => '<div>• ' + esc(w) + '</div>').join('') + '</div>').join('') + (L.length > MAX ? '<div class="cfwi">+ ' + NF(L.length - MAX) + ' resi lainnya</div>' : '') + '</div>' +
    (belum ? '<div class="cfwf">' + NF(belum) + ' resi lagi di karung ini belum discan (dihitung terpisah, bukan tidak sesuai).</div>' : '');
  cfWhyEl.hidden = false; cfWhyPin = !!pin;
  const r = tag.getBoundingClientRect(), w = cfWhyEl.offsetWidth, h = cfWhyEl.offsetHeight;
  let x = Math.min(Math.max(8, r.left), window.innerWidth - w - 8), y = r.bottom + 6;
  if (y + h > window.innerHeight - 8) y = Math.max(8, r.top - h - 6);
  cfWhyEl.style.left = x + 'px'; cfWhyEl.style.top = y + 'px';
}
$('#cfGrp').addEventListener('click', e => { // fase capture: jangan sampai ikut membuka / menutup grup
  const t = e.target.closest('[data-cfwhy]'); if (!t) return;
  e.preventDefault(); e.stopPropagation();
  if (cfWhyEl && !cfWhyEl.hidden && cfWhyPin) cfWhyHide(); else cfWhyShow(t, true);
}, true);
$('#cfGrp').addEventListener('keydown', e => { const t = e.target.closest && e.target.closest('[data-cfwhy]'); if (t && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); cfWhyShow(t, true) } });
$('#cfGrp').addEventListener('mouseover', e => { if (!window.matchMedia('(hover:hover)').matches || cfWhyPin) return; const t = e.target.closest('[data-cfwhy]'); if (t) cfWhyShow(t, false) });
$('#cfGrp').addEventListener('mouseout', e => { if (!cfWhyPin && e.target.closest('[data-cfwhy]')) cfWhyHide() });
document.addEventListener('click', e => { if (cfWhyEl && !cfWhyEl.hidden && !e.target.closest('[data-cfwhy],#cfWhy')) cfWhyHide() });
document.addEventListener('keydown', e => { if (e.key === 'Escape') cfWhyHide() });
window.addEventListener('scroll', () => { if (!cfWhyPin) cfWhyHide() }, true);

/* ---------- info ikon KET. (arahkan kursor / ketuk) ---------- */
let cfKetEl = null, cfKetPin = false, cfKetCur = null;
function cfKetHide() { if (cfKetEl) cfKetEl.hidden = true; cfKetPin = false; cfKetCur = null }
function cfKetShow(t, pin) {
  if (!cfKetEl) { cfKetEl = document.createElement('div'); cfKetEl.id = 'cfKetTip'; cfKetEl.hidden = true; document.body.appendChild(cfKetEl) }
  cfKetEl.textContent = t.dataset.cfket; cfKetEl.hidden = false; cfKetPin = !!pin; cfKetCur = t;
  const r = t.getBoundingClientRect(), w = cfKetEl.offsetWidth, h = cfKetEl.offsetHeight;
  let x = Math.min(Math.max(8, r.left + r.width / 2 - w / 2), window.innerWidth - w - 8), y = r.bottom + 6;
  if (y + h > window.innerHeight - 8) y = Math.max(8, r.top - h - 6);
  cfKetEl.style.left = x + 'px'; cfKetEl.style.top = y + 'px';
}
$('#cfGrp').addEventListener('click', e => { // fase capture: tidak ikut menandai baris / membuka grup
  const t = e.target.closest('[data-cfket]'); if (!t) return;
  e.preventDefault(); e.stopPropagation();
  if (cfKetEl && !cfKetEl.hidden && cfKetPin && cfKetCur === t) cfKetHide(); else cfKetShow(t, true);
}, true);
$('#cfGrp').addEventListener('keydown', e => { const t = e.target.closest && e.target.closest('[data-cfket]'); if (t && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); cfKetShow(t, true) } });
$('#cfGrp').addEventListener('mouseover', e => { if (!window.matchMedia('(hover:hover)').matches || cfKetPin) return; const t = e.target.closest('[data-cfket]'); if (t) cfKetShow(t, false) });
$('#cfGrp').addEventListener('mouseout', e => { if (!cfKetPin && e.target.closest('[data-cfket]')) cfKetHide() });
document.addEventListener('click', e => { if (cfKetEl && !cfKetEl.hidden && !e.target.closest('[data-cfket]')) cfKetHide() });
document.addEventListener('keydown', e => { if (e.key === 'Escape') cfKetHide() });
window.addEventListener('scroll', cfKetHide, true);
/* ---------- J&T: manifest telat & tanggal tidak beraturan. Manifest langsung masuk grup harian (tanggal awal - akhir manifest);
   setelah data BigSeller diupload otomatis dicocokkan lewat nomor di kolom Z dan pindah ke tanggal BigSeller (biru);
   ditandai Sesuai (hijau) / Batal per baris atau satu karung. Belum sesuai tetap merah. ---------- */
const cfFrom = () => { const c = db ? winCut('codfail') : 0; return c ? dayWIB(c + 86400000) : '' }; // tanggal paling lama yang data scan-nya dimuat
function cfJtPend() { // nomor manifest J&T yang belum punya data scan
  const { byKey } = cfMatch(), out = [];
  cfM().forEach(m => { if (m.e !== 'J&T' || byKey.get(cfKey(m.r))) return; const en = cfEntry(m.r); out.push({ m, en, d: (en && en.d) || m.d || dayWIB(Date.now()) }) });
  const from = cfFrom(); return out.filter(x => x.d >= from);
}
function cfJtPendF() { // mengikuti filter hasil scan
  const f = $('#cfFD').value, t = $('#cfTD').value, fe = $('#cfFE').value, toks = $('#cfQ').value.trim().toUpperCase().split(/[\s,;]+/).filter(Boolean);
  return cfJtPend().filter(x => (!f || x.d >= f) && (!t || x.d <= t) && (!fe || fe === 'J&T') && (!toks.length || toks.some(k => x.m.r.includes(k))));
}
/* ---------- SPX / Cargo: manifest langsung masuk grup harian (kuning) sampai discan. Tanggal = tanggal manifest;
   setelah data BigSeller diupload, pindah mengikuti tanggal BigSeller (kolom AL). Yang cocok dengan hasil scan jadi hijau di karung. ---------- */
const cfEksOfM = (m, en) => m.e || (en && en.e) || (/^SPX/.test(m.r) ? 'SPX' : /^JY/.test(m.r) ? 'J&T' : /^(570|201)/.test(m.r) ? 'CARGO' : '');
function cfSpPend() { // nomor manifest bukan J&T yang belum punya data scan
  const { byKey } = cfMatch(), out = [];
  cfM().forEach(m => { if (m.e === 'J&T' || byKey.get(cfKey(m.r))) return; const en = cfEntry(m.r), e = cfEksOfM(m, en); if (e === 'J&T') return; out.push({ m, en, e, d: (en && en.d) || m.d || dayWIB(Date.now()) }) });
  const from = cfFrom(); return out.filter(x => x.d >= from);
}
function cfSpPendF() { // mengikuti filter hasil scan
  const f = $('#cfFD').value, t = $('#cfTD').value, fe = $('#cfFE').value, toks = $('#cfQ').value.trim().toUpperCase().split(/[\s,;]+/).filter(Boolean);
  return cfSpPend().filter(x => (!f || x.d >= f) && (!t || x.d <= t) && (!fe || x.e === fe) && (!toks.length || toks.some(k => x.m.r.includes(k))));
}
function cfSpKgHtml(d, e, list) { // satu blok kuning per rentang tanggal manifest
  const by = {}; list.forEach(x => (by[cfJtRange(x.m)] = by[cfJtRange(x.m)] || []).push(x));
  return Object.keys(by).map(rg => {
    const L = by[rg], key = 'cfs' + d + '|' + e + '|' + rg, open = key in openState ? openState[key] : true;
    const rows = L.map((x, i) => `<tr class="cfwait cfpinr" data-cfk="m|${esc(x.m.r)}" data-cfsp="${esc(x.m.r)}" data-cfpin="${esc(x.m.r)}" data-d="${esc(x.d)}" data-e="${esc(x.e)}" title="Klik untuk scan sekarang"><td class="cfckc"><input type="checkbox" class="cfck" data-cfsel="m|${esc(x.m.r)}"></td><td class="cfno">${i + 1}</td><td><b>${esc(x.m.r)}</b></td><td>${x.en ? '<b>' + esc(x.en.ret || x.en.resi) + '</b>' : '-'}</td><td>${esc((x.en && x.en.toko) || '-')}</td><td>Belum discan</td><td>-</td><td class="nw">${esc(cfDay(x.d))}</td><td class="nw"><button class="btn ghost sm" data-cfmdel="${esc(x.m.r)}" title="Hapus dari manifest" type="button">×</button></td></tr>`).join('');
    return `<details class="dy kg" data-k="${esc(key)}"${open ? ' open' : ''}><summary><div class="cfgh"><div class="cft"><b>${esc(e === 'CARGO' ? 'Cargo' : e || '-')}</b> · Manifest ${esc(rg)} <span class="tag cfyl">${NF(L.length)} belum terscan</span></div></div></summary><div class="tw"><table style="min-width:900px"><thead><tr>${cfCkAll(key)}${cfTh(false, true)}</tr></thead><tbody>${rows}</tbody></table></div></details>`;
  }).join('');
}
const cfJtFz = x => !!cfFzOf([x.m.r, x.en && x.en.resi], x.d); // sudah ada di upload teks No. Resi (Cek Fisik)
const cfJtCls = x => (x.m.ok || cfJtFz(x)) ? 'cfok' : 'cfwait'; // kuning = belum dicek, hijau = sesuai
const cfJtRange = m => (m.d0 && m.d && m.d0 !== m.d) ? cfDay(m.d0) + ' - ' + cfDay(m.d) : cfDay(m.d || '');
function cfJtKgHtml(d, list) { // satu karung per rentang tanggal manifest
  const by = {}; list.forEach(x => (by[cfJtRange(x.m)] = by[cfJtRange(x.m)] || []).push(x));
  return Object.keys(by).map(rg => {
    const L = by[rg], ok = L.filter(x => x.m.ok || cfJtFz(x)).length, rd = L.length - ok, key = 'cfj' + d + '|' + rg, open = key in openState ? openState[key] : true;
    const rows = L.map((x, i) => `<tr class="${cfYlCls(x.m.st) || cfJtCls(x)} cfjtr" data-cfk="m|${esc(x.m.r)}" data-cfjt="${esc(x.m.r)}" data-d="${esc(x.d)}"><td class="cfckc"><input type="checkbox" class="cfck" data-cfsel="m|${esc(x.m.r)}"></td><td class="cfno">${i + 1}</td><td>${CF_MAN.includes(x.m.st) ? `<input data-cfmrn="${esc(x.m.r)}" value="${esc(x.m.r)}" placeholder="Ketik No. Manifest" autocomplete="off" autocapitalize="characters" style="min-width:170px;text-transform:uppercase">` : '<b>' + esc(x.m.r) + '</b>'}</td><td>${x.en ? '<b>' + esc(x.en.resi) + '</b>' : '-'}</td>${cfFzCell([x.m.r, x.en && x.en.resi], x.d)}<td>${esc((x.en && x.en.toko) || '-')}</td>${cfKetCell(cfKetInfo(true, !!x.en, !!cfFzOf([x.m.r, x.en && x.en.resi], x.d)))}<td><select data-cfmst="${esc(x.m.r)}">${cfStOpts(x.m.st)}</select></td><td>-</td><td class="nw">${esc(cfDay(x.d))}</td><td class="nw"><button class="btn ghost sm" data-cfmdel="${esc(x.m.r)}" type="button">Hapus</button></td></tr>`).join('');
    return `<details class="dy kg" data-k="${esc(key)}"${open ? ' open' : ''}><summary><div class="cfgh"><div class="cft"><b>J&amp;T</b> · Manifest ${esc(rg)} <span class="tag">${NF(L.length)} resi</span>${ok ? ` <span class="tag cfokt">${NF(ok)} sesuai</span>` : ''}${rd ? ` <span class="tag cfyl">${NF(rd)} belum dicek</span>` : ''}</div><div class="cfbtns"><button class="btn ghost sm" data-cfjtall="ok" type="button" title="Tandai SELURUH karung ini Sesuai">Sesuai</button><button class="btn ghost sm" data-cfjtall="no" type="button" title="Batalkan tanda Sesuai pada SELURUH karung ini">Batal</button></div></div></summary><div class="tw"><table style="min-width:900px"><thead><tr>${cfCkAll(key)}${cfTh(true, true)}</tr></thead><tbody>${rows}</tbody></table></div></details>`;
  }).join('');
}
function cfJtMark(keys, on) { // tandai nomor manifest J&T (baris yang belum discan)
  if (!keys.length) return true; const S = new Set(keys);
  return cfSave(cfM().map(x => { const o = { r: x.r, e: x.e || '', d: x.d || '', d0: x.d0 || '' }; if (S.has(x.r) ? on : x.ok) o.ok = 1; if (x.st) o.st = x.st; return o }), cfB());
}
function cfRecMark(ids, on) { // tandai resi J&T yang sudah discan
  const rs = cfRecs(ids); if (!rs.length) return true;
  rs.forEach(r => { if (!!r.ok !== on) touch(r); if (on) r.ok = 1; else delete r.ok });
  return commit(rs.map(r => ['codfail', 'set', r]));
}
$('#cfGrp').addEventListener('click', e => { // tombol "Sesuai semua / Batal semua" di judul karung; hapus manifest
  const ma = e.target.closest('[data-cfjtall]');
  if (ma) {
    e.preventDefault(); e.stopPropagation();
    const box = ma.closest('details'); if (!box) return;
    const vk = Array.from(box.querySelectorAll('tr[data-cfjt]')).map(t => t.dataset.cfjt), rk = Array.from(box.querySelectorAll('tr[data-jtreal]')).map(t => t.dataset.cfrow), on = ma.dataset.cfjtall === 'ok';
    if (!(cfJtMark(vk, on) && cfRecMark(rk, on))) alert('Gagal menyimpan tanda.');
    return renderCf(true);
  }
  const md = e.target.closest('[data-cfmdel]');
  if (md && md.closest('tr[data-cfjt],tr[data-cfsp]')) {
    e.preventDefault(); const r = md.dataset.cfmdel; if (!confirm('Hapus ' + r + ' dari manifest?')) return;
    if (cfSave(cfM().filter(x => x.r !== r), cfB())) renderCf(true); return;
  }
});

/* ---------- Cek Fisik J&T: No. Resi yang dicek langsung di gudang (boleh banyak) ----------
   Cocok dengan manifest / data BigSeller (menurut nomor) -> kolom "Cek Fisik" pada baris yang sama di grup harian.
   Tidak cocok -> terkumpul di bagian paling atas folder J&T. Rentang tanggal (opsional) membatasi baris yang dianggap cocok. */
const cfFz = () => (cfData && cfData.fz) || [];
let cfFzK = null, cfFzM = null;
const cfFzMap = () => { const a = cfFz(); if (cfFzK === a && cfFzM) return cfFzM; const m = new Map(); a.forEach(x => m.set(cfKey(x.r), x)); cfFzK = a; return cfFzM = m };
const cfFzIn = (f, day) => (!f.d0 || !day || day >= f.d0) && (!f.d || !day || day <= f.d);
function cfFzOf(keys, day) { const M = cfFzMap(); for (const k of keys) { const f = k && M.get(cfKey(k)); if (f && cfFzIn(f, day)) return f } return null }
const cfFzCell = (keys, day) => { const f = cfFzOf(keys, day); return '<td' + (f ? ' data-fz="' + esc(cfKey(f.r)) + '"' : '') + '>' + (f ? '<b>' + esc(f.r) + '</b>' : '-') + '</td>' };
function cfFzUnmatched() { // cek fisik yang tidak ada padanannya di manifest / data BigSeller / data scan (pada rentang tanggalnya)
  if (!cfFz().length) return [];
  const { byKey } = cfMatch(), mm = new Map(cfM().map(m => [cfKey(m.r), m])), out = [];
  cfFz().forEach(f => {
    const k = cfKey(f.r), rec = byKey.get(k), m = mm.get(k), en = cfEntry(k); let day = '', found = true;
    if (rec) day = rec.day || dayWIB(rec.ts); else if (m) day = (cfEntry(m.r) && cfEntry(m.r).d) || m.d || ''; else if (en) day = en.d || ''; else found = false;
    if ((f.d || f.d0) && (f.d || f.d0) < cfFrom()) return; // cek fisik lama
    if (!(found && cfFzIn(f, day))) out.push({ f, found, day });
  });
  return out;
}
function cfFzBlock(list, d) { // upload teks No. Resi yang tidak ada di manifest: baris putih di grup harian (tanggal = sampai / dari / hari upload)
  if (!list.length) return '';
  const rows = list.map((x, i) => `<tr data-cfk="f|${esc(cfKey(x.f.r))}" data-fzk="${esc(cfKey(x.f.r))}"><td class="cfckc"><input type="checkbox" class="cfck" data-cfsel="f|${esc(cfKey(x.f.r))}"></td><td class="cfno">${i + 1}</td><td>-</td><td>-</td><td><b>${esc(x.f.r)}</b></td><td>-</td>${cfKetCell({ ok: 0, t: x.found ? 'Ada di manifest / Big Seller tapi di luar rentang tanggal (tgl ' + cfDay(x.day) + ')' : 'Tidak ada di Manifest maupun Data Big Seller' })}<td class="nw">${esc(x.f.d0 || x.f.d ? (x.f.d0 ? cfDay(x.f.d0) : '...') + ' - ' + (x.f.d ? cfDay(x.f.d) : '...') : 'Semua tanggal')}</td><td class="nw">${esc(cfDay(dayWIB(x.f.ts)))} ${esc(cfTm(x.f.ts))}</td><td class="nw"><button class="btn ghost sm" data-cffzdel="${esc(cfKey(x.f.r))}" type="button">Hapus</button></td></tr>`).join('');
  const key = 'cffz' + (d || ''), open = key in openState ? openState[key] : true;
  return `<details class="dy kg" data-k="${key}"${open ? ' open' : ''}><summary><div class="cfgh"><div class="cft"><b>J&amp;T</b> · Cek Fisik yang tidak ada di Manifest <span class="tag">${NF(list.length)} resi</span></div></div></summary><div class="tw"><table style="min-width:1000px"><thead><tr>${cfCkAll(key)}<th>No.</th><th>No. Manifest</th><th>No. Resi Big Seller</th><th>Cek Fisik</th><th>Nama Toko</th><th>KET.</th><th>Rentang Tanggal</th><th>Waktu Input</th><th></th></tr></thead><tbody>${rows}</tbody></table></div></details>`;
}
$('#cfFzGo').onclick = () => {
  const toks = cfParseManifest($('#cfFzTx').value);
  if (!toks.length) return msg('#cfFzMsg', 'Tidak ada nomor resi yang terbaca. Isi No. Resi di kolom di atas.');
  const d0 = $('#cfFzD0').value, d1 = $('#cfFzD1').value;
  if (d0 && d1 && d0 > d1) return msg('#cfFzMsg', 'Tanggal dari harus sebelum tanggal sampai.');
  const fz = cfFz().map(x => Object.assign({}, x)), idx = new Map(fz.map((x, i) => [cfKey(x.r), i])), ts = Date.now(); let upd = 0;
  toks.forEach(r => { const k = cfKey(r); if (idx.has(k)) { const x = fz[idx.get(k)]; x.d0 = d0; x.d = d1; upd++ } else { idx.set(k, fz.length); fz.push({ r, d0, d: d1, ts, adm: me ? me.name : '' }) } });
  if (!cfSave(cfM(), cfB(), fz)) return msg('#cfFzMsg', 'Gagal menyimpan (data terlalu besar atau penyimpanan penuh).');
  $('#cfFzTx').value = '';
  const uk = new Set(cfFzUnmatched().map(u => cfKey(u.f.r))), bad = toks.filter(r => uk.has(cfKey(r))).length;
  msg('#cfFzMsg', NF(toks.length) + ' resi: ' + NF(toks.length - bad) + ' cocok (masuk grup harian), ' + NF(bad) + ' tidak ada di manifest (putih, di grup harian tanggalnya).' + (upd ? ' ' + NF(upd) + ' sudah ada, rentang tanggalnya diperbarui.' : ''), true);
  renderCf(true);
};
$('#cfGrp').addEventListener('click', e => {
  const b = e.target.closest('[data-cffzdel]'); if (!b) return;
  e.preventDefault(); if (!confirm('Hapus Cek Fisik resi ini?')) return;
  if (cfSave(cfM(), cfB(), cfFz().filter(x => cfKey(x.r) !== b.dataset.cffzdel))) renderCf(true);
});
/* ---------- ekspedisi data BigSeller: otomatis dari awalan No. Resi (tombol pilihan dihapus) ---------- */
function cfBsEksPaint() { }
/* ---------- klik nomor resi / manifest = langsung tersalin (tanpa ikon salin) ---------- */
(function () {
  const HD = /resi|manifest|cek fisik/i, TOK = /^[A-Za-z0-9][A-Za-z0-9\-_.\/]{5,}$/;
  const cellOf = e => { // sel angka resi/manifest di tabel COD Gagal; kolom ditentukan dari judul kolomnya
    const t = e.target; if (!t || !t.closest || t.closest('button,input,select,textarea,a,summary,label,[data-cfwhy],[data-cfket]')) return null;
    const td = t.closest('td'); if (!td) return null;
    const tb = td.closest('table'), th = tb && tb.tHead && tb.tHead.rows[0] && tb.tHead.rows[0].cells[td.cellIndex];
    if (!th || !HD.test(th.textContent)) return null;
    const v = td.textContent.trim(); return TOK.test(v) ? { td, v } : null;
  };
  const legacy = (v, ok) => { const a = document.createElement('textarea'); a.value = v; a.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(a); a.select(); let r = false; try { r = document.execCommand('copy') } catch (x) { } a.remove(); if (r) ok() };
  const copy = v => { const ok = () => toast('Nomor ' + v + ' disalin'); try { navigator.clipboard.writeText(v).then(ok, () => legacy(v, ok)) } catch (x) { legacy(v, ok) } };
  [$('#cfGrp'), $('#cfCmp')].forEach(el => {
    if (!el) return;
    el.addEventListener('click', e => { // fase capture: lebih dulu daripada "scan sekarang" / buka-tutup grup
      if (cfSel.size || Date.now() - cfLP < 800) return; // mode tandai banyak baris tetap seperti biasa
      if (e.target.closest('tr[data-cfpin]') && !e.target.closest('button,select,input,a')) return; // belum discan: ketukan di mana pun membuka "Scan sekarang"
      const c = cellOf(e); if (!c) return;
      e.preventDefault(); e.stopPropagation(); copy(c.v);
    }, true);
    el.addEventListener('mouseover', e => { const c = e.target.closest('tr[data-cfpin]') ? null : cellOf(e); if (c && !c.td.title) { c.td.style.cursor = 'pointer'; c.td.title = 'Klik untuk menyalin nomor' } });
  });
})();