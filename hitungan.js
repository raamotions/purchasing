/* Admin > Hitungan (khusus Owner; hak akses bisa diatur di Dashboard Khusus).
   Tab Tiktok / Shopee. Acuan Hitung (ikon pensil) disimpan di settings/hitung (hitData[pf]); riwayat di koleksi hitrec (hitRecs). */
let hgPf = null, hgDraft = null, hgP = null, hgShown = 7;
const HG_NAME = { tiktok: 'Tiktok', shopee: 'Shopee' };
const HG_DEF = {
  admin: 8, ongkir: 7.5, aff: 8, kemasan: 1250, gx: 3.5, pph: 0.5,
  tiers: [{ max: 1, nc: 3000, cb: 3200 }, { max: 2, nc: 3200, cb: 3500 }, { max: 3, nc: 5000, cb: 5300 }, { max: 4, nc: 7000, cb: 7500 }, { max: 5, nc: 7000, cb: 7500 }],
  stores: ['SUKSES ACC MOTORSHOP (SUKSES ACC1)', 'SUKSES AKSESORIS MOTOR', 'SHINESANZ SHOP', 'PUSAT VARIASI MOTOR', 'JFM MOTOR'].map((n, i) => ({ id: 'st' + (i + 1), name: n, cb: false }))
};
// Shopee (dari Excel HARGA NORMAL UP ROI, sheet SHOPEE dan SHOPEE VORTEX -> Kaylie). "Camp." = angka saat Campaign aktif.
const HG_DEF_SP = {
  kemasan: 1250,
  rules: {
    standar: { kecil: { admin: 8.5, ongkir: 9.5, ongkirC: 8, cb: 4.5, aff: 0, affC: 0 }, besar: { admin: 8.5, ongkir: 10.5, ongkirC: 9, cb: 4.5, aff: 5, affC: 1 } },
    kaylie: { kecil: { admin: 12.5, ongkir: 9.5, ongkirC: 8, cb: 4.5, aff: 2, affC: 0 }, besar: { admin: 12.5, ongkir: 10.5, ongkirC: 9, cb: 4.5, aff: 5, affC: 1 } }
  },
  stores: ['SUKSES ACC MOTOR', 'SHINESANZ_MOTOR (SANTIX2)', 'SHINESANZ MOTOR', 'FORTUNE STAR SHOP', 'JFM MOTOR (JFM 2)', 'PUSAT VARIASI MOTOR', 'GORILLA MOTOR', 'KAYLIE MOTOR', 'MARIO RACING', 'RODA DUA STORE'].map((n, i) => ({ id: 'ss' + (i + 1), name: n, size: 'kecil', rule: n === 'KAYLIE MOTOR' ? 'kaylie' : 'standar', cb: false }))
};
const HG_RN = { standar: 'Standar', kaylie: 'Kaylie' }, HG_ZN = { kecil: 'Kecil', besar: 'Besar' };
const hgClone = o => JSON.parse(JSON.stringify(o));
const hgCfg = pf => {
  const c = hitData && hitData[pf];
  if (pf === 'shopee') return c && c.rules ? c : hgClone(HG_DEF_SP);
  return Object.assign({ gx: HG_DEF.gx, pph: HG_DEF.pph }, c && c.tiers ? c : hgClone(HG_DEF));
};
const hgDec = v => { const n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(n) && n > 0 ? n : 0 };
const hgInt = v => parseInt(String(v == null ? '' : v).replace(/\D/g, ''), 10) || 0;
const hgRp = n => 'Rp ' + Math.round(n).toLocaleString('id-ID');
const hgNum = (v, int) => v ? (int ? Number(v).toLocaleString('id-ID') : String(v).replace('.', ',')) : '';
// hanya angka: desimal (persen / ROI / Kg) atau bulat berformat ribuan (rupiah)
const hgSanDec = el => { let v = el.value.replace(',', '.').replace(/[^\d.]/g, ''); const i = v.indexOf('.'); if (i >= 0) v = v.slice(0, i + 1) + v.slice(i + 1).replace(/\./g, ''); if (v !== el.value) el.value = v };
const hgSanInt = el => { const d = el.value.replace(/\D/g, '').replace(/^0+(?=\d)/, ''), f = d ? Number(d).toLocaleString('id-ID') : ''; if (f !== el.value) el.value = f };
const HG_DEC = ['#hgAdmin', '#hgOngkir', '#hgAff', '#hgCashP', '#hgRoi', '#hgAp', '#hgKg', '#hgCamp'], HG_INT = ['#hgKemasan', '#hgKirim', '#hgUang', '#hgAr', '#hgAj'];
const hgStore = () => hgCfg(hgPf).stores.find(t => t.id === $('#hgToko').value) || null;

// ongkos kirim dari berat (Kg) + toko Cashback / Non Cashback; null = berat di luar acuan
function hgKirim() {
  const kg = hgDec($('#hgKg').value), st = hgStore(); if (!kg) return 0;
  const t = hgCfg(hgPf).tiers.find(x => kg <= x.max); if (!t) return null;
  return st && st.cb ? t.cb : t.nc;
}

// ===== LOGIKA HARGA JUAL =====
// TIKTOK (mengikuti Detail Penyelesaian Pembayaran TikTok): semua biaya persen dihitung dari "Total Pendapatan" (harga setelah diskon penjual):
//   Harga per pcs = (Uang x Minimum Pemesanan + Kemasan + Pengiriman) / (1 - total %) / Minimum Pemesanan, total % = Admin + Ongkir + Affiliasi + Growth Xtra + PPh 22 + 100/ROI
// SHOPEE (sama dengan Excel HARGA NORMAL UP ROI): total % = Admin + Ongkir + Cashback + Affiliasi (+ 100/ROI bila diisi)
//   Harga per pcs = (Uang x Minimum Pemesanan + Kemasan + Pengiriman) / (1 - total %) / Minimum Pemesanan
// Campaign: harga tayang = Harga / (1 - Campaign%); platform memotong Campaign% lagi => kembali ke Harga (biaya tetap dihitung dari Harga).
// Additional (% / Rp.) menambah Uang Diinginkan; Adjustment menggantikan Harga Jual.
// Ongkir tidak dibatasi (TikTok maks Rp60.000, Shopee maks Rp20.000) agar ada selisih aman.
function hgCalc() {
  const sp = hgPf === 'shopee', k = sp ? hgInt($('#hgKirim').value) : hgKirim(); if (k === null) return { err: 'Berat di atas 5 Kg' };
  if (hgInt($('#hgMin').value) < 1) return { err: 'Minimum Pemesanan minimal 1' };
  const c = hgCfg(hgPf);
  const p = { admin: hgDec($('#hgAdmin').value), ongkir: hgDec($('#hgOngkir').value), cash: sp ? hgDec($('#hgCashP').value) : 0, aff: hgDec($('#hgAff').value), camp: hgDec($('#hgCamp').value), roi: hgDec($('#hgRoi').value), kemasan: hgInt($('#hgKemasan').value), uang: hgInt($('#hgUang').value), kirim: k, minim: hgInt($('#hgMin').value), gx: sp ? 0 : hgDec(c.gx), pph: sp ? 0 : hgDec(c.pph) };
  if (p.camp >= 100) return { err: 'Campaign harus di bawah 100%' };
  const pct = p.admin + p.ongkir + p.cash + p.aff + p.gx + p.pph + (p.roi > 0 ? 100 / p.roi : 0), d = 1 - pct / 100;
  if (d <= 0) return { err: 'Total biaya melebihi 100%' };
  const adj = $('#hgCc').checked && $('#hgAj').value.trim();
  if (!p.uang && !adj) return { v: 0, p };
  let u = p.uang;
  if ($('#hgCa').checked) u += u * hgDec($('#hgAp').value) / 100;
  if ($('#hgCb').checked) u += hgInt($('#hgAr').value);
  p.ue = Math.round(u);
  // Uang x Minimum Pemesanan dulu, lalu logika biasa; hasil Harga Jual dibagi Minimum Pemesanan (harga per pcs)
  let L = (u * p.minim + p.kemasan + p.kirim) / d / p.minim / (1 - p.camp / 100); // harga tayang per pcs
  if (adj) L = hgInt($('#hgAj').value);
  L = Math.ceil(L - 1e-9);
  const hd = Math.round(L * (1 - p.camp / 100)), tot = hd * p.minim; // harga setelah diskon Campaign
  return { v: L, hd, net: Math.round((tot - tot * pct / 100 - p.kemasan - p.kirim) / p.minim), p };
}
let hgVal = 0, hgTm = null;
function hgShow() {
  if (hgPf === 'tiktok') { const k = hgKirim(), st = hgStore(); $('#hgKirim').value = k ? k.toLocaleString('id-ID') : ''; $('#hgKirimL').textContent = 'Pengiriman' + (st ? st.cb ? ' (CB)' : ' (NC)' : '') } else $('#hgKirimL').textContent = 'Pengiriman';
  const r = hgCalc(), o = $('#hgOut');
  hgVal = r.v || 0; $('#hgOutV').textContent = r.err ? r.err : hgVal ? hgRp(hgVal) : '-';
  $('#hgOutS').textContent = r.err ? 'Periksa angka' : 'Klik untuk menyalin'; o.classList.remove('ok');
  $('#hgEst').textContent = r.v ? (r.p.camp ? 'Setelah diskon Campaign ' + String(r.p.camp).replace('.', ',') + '%: ' + hgRp(r.hd) + ' · ' : '') + 'Estimasi bersih: ' + hgRp(r.net) : '';
}
$('#hgOut').onclick = async () => {
  if (!hgVal) return;
  const t = String(hgVal);
  try { await navigator.clipboard.writeText(t) } catch (e) { const a = document.createElement('textarea'); a.value = t; document.body.appendChild(a); a.select(); try { document.execCommand('copy') } catch (x) {} a.remove() }
  $('#hgOutS').textContent = 'Tersalin: ' + t; $('#hgOut').classList.add('ok'); clearTimeout(hgTm); hgTm = setTimeout(hgShow, 1800);
};
HG_DEC.forEach(s => $(s).addEventListener('input', e => { hgSanDec(e.target); if (e.target.id === 'hgCamp') hgModeCheck(); hgShow() }));
HG_INT.forEach(s => $(s).addEventListener('input', e => { hgSanInt(e.target); hgShow() }));
// Minimum Pemesanan (Tiktok & Shopee): hanya angka, tidak boleh 0; kembali ke 1 bila dikosongkan
$('#hgMin').addEventListener('input', e => { hgSanInt(e.target); if (!hgInt(e.target.value)) e.target.value = ''; hgShow() });
$('#hgMin').addEventListener('blur', e => { if (!hgInt(e.target.value)) { e.target.value = '1'; hgShow() } });
// Additional (%) dan Additional Rp.: hanya boleh satu. Adjustment berdiri sendiri, boleh digabung dengan salah satu Additional
const HG_OPT = [['#hgCa', '#hgAW', '#hgAp'], ['#hgCb', '#hgBW', '#hgAr'], ['#hgCc', '#hgCW', '#hgAj']];
HG_OPT.forEach(([c, w, i]) => $(c).onchange = () => {
  if (c !== '#hgCc') HG_OPT.slice(0, 2).forEach(([c2, w2, i2]) => { if (c2 !== c) { $(c2).checked = false; $(w2).hidden = true; $(i2).value = '' } });
  $(w).hidden = !$(c).checked; if (!$(c).checked) $(i).value = ''; else $(i).focus(); hgShow();
});

// ===== pilih toko, produk (Database Produk), variasi =====
function hgFillToko(keep) {
  const L = hgCfg(hgPf).stores, s = $('#hgToko'), sp = hgPf === 'shopee';
  s.innerHTML = '<option value="">' + (L.length ? 'Pilih toko' : 'Belum ada toko, klik ✏️') + '</option>' + L.map(x => `<option value="${esc(x.id)}">${esc(x.name)}${sp ? ' · ' + HG_ZN[x.size || 'kecil'] + (x.rule === 'kaylie' ? ' · Kaylie' : '') : ''}${x.cb ? ' · CB' : ''}</option>`).join('');
  s.value = keep && L.some(x => x.id === keep) ? keep : '';
}
let hgMode = 'normal'; // normal / camp (Campaign diisi)
// Shopee: persen mengikuti ukuran toko (Kecil/Besar), aturan (Standar/Kaylie), Cashback toko, dan mode Campaign (seperti Excel)
function hgApplyRates() {
  if (hgPf !== 'shopee') return;
  const st = hgStore(), rl = st && hgCfg('shopee').rules[st.rule || 'standar'], r = rl && rl[st.size || 'kecil'], cp = hgMode === 'camp', set = (id, v) => { $(id).value = hgNum(v) };
  set('#hgAdmin', r && r.admin); set('#hgOngkir', r && (cp ? r.ongkirC : r.ongkir)); set('#hgCashP', r && st.cb ? r.cb : 0); set('#hgAff', r && (cp ? r.affC : r.aff));
}
function hgModeCheck() { const m = hgDec($('#hgCamp').value) > 0 ? 'camp' : 'normal'; if (m !== hgMode) { hgMode = m; hgApplyRates() } }
function hgFillBiaya() { // angka dasar dari Acuan Hitung (tetap bisa diubah di form)
  const c = hgCfg(hgPf); $('#hgKemasan').value = hgNum(c.kemasan, true);
  if (hgPf === 'shopee') return hgApplyRates();
  $('#hgAdmin').value = hgNum(c.admin); $('#hgOngkir').value = hgNum(c.ongkir); $('#hgAff').value = hgNum(c.aff);
}
$('#hgToko').onchange = () => { hgApplyRates(); hgShow() };
// Sumber pencarian: daftar Online & Sukses (nama + SKU terbaru). Database Produk hanya cadangan bila perangkat ini belum tersambung.
const hgOs = () => window.osKatalog ? window.osKatalog() : null;
const hgOpts = () => hgOs() || products.filter(p => !p.inp);
window.hgSumber = () => {
  const el = $('#hgSrc'); if (!el) return;
  el.textContent = hgOs() ? 'Nama barang & SKU mengikuti Online & Sukses.'
    : '⚠️ Belum tersambung ke Online & Sukses, nama barang masih dari Database Produk lama. Hubungkan di web utama › Database Produk.';
};
$('#hgProd').insertAdjacentHTML('afterend', '<p class="hint" id="hgSrc" style="margin:4px 0 8px"></p>');
const hgSearch = psearch($('#hgProd'), hgOpts, (p, typed) => {
  hgP = p; const s = $('#hgVar'), v = p ? p.variants || [] : [];
  s.innerHTML = !p ? '<option value="">Pilih produk dulu</option>' : v.length ? '<option value="">Pilih variasi</option>' + v.map((x, i) => `<option value="${i}">${esc(x.n)}</option>`).join('') : '<option value="">Tanpa varian</option>';
  s.disabled = !v.length;
  const t = String(typed || '').trim().toUpperCase(), i = t ? v.findIndex(x => String(x.sku || '').toUpperCase() === t) : -1;
  if (i >= 0) s.value = String(i); // cari lewat SKU: variasi langsung terpilih
});

// ===== tab Tiktok / Shopee (gaya sama seperti SPX / J&T / Cargo di COD Gagal) =====
function hgOpen(pf) {
  hgPf = pf; $$('#hgTabs .cftab').forEach(t => t.classList.toggle('on', t.dataset.hgpf === pf));
  const sp = pf === 'shopee'; $('#hgForm').classList.toggle('sp', sp); $('#hgKirim').readOnly = !sp; $('#hgKirim').tabIndex = sp ? 0 : -1;
  $('#hgNote').textContent = sp ? 'Persen mengikuti ukuran toko (Kecil/Besar) dan aturannya di ✏️. Saat Campaign diisi, Ongkir dan Affiliasi memakai angka Campaign.' : 'Biaya dihitung dari Total Pendapatan TikTok (setelah diskon penjual). Growth Xtra dan PPh 22 diatur di ✏️.';
  ['#hgUang', '#hgAp', '#hgAr', '#hgAj', '#hgKg', '#hgCamp', '#hgRoi', '#hgKirim', '#hgCashP'].forEach(x => $(x).value = ''); HG_OPT.forEach(([c, w]) => { $(c).checked = false; $(w).hidden = true });
  $('#hgMin').value = '1'; hgMode = 'normal'; hgSearch.reset(); msg('#hgMsg', ''); hgFillToko(''); hgFillBiaya(); hgShow(); hgShown = 7; hgHist();
}
window.renderHg = () => { hgSumber(); hgOpen(hgPf || 'tiktok') };
$$('[data-hgpf]').forEach(b => b.onclick = () => hgOpen(b.dataset.hgpf));

// ===== submit -> riwayat =====
$('#hgSubmit').onclick = () => {
  const st = hgStore(), r = hgCalc();
  if (!st) return msg('#hgMsg', 'Pilih nama toko.');
  if (!hgP) return msg('#hgMsg', 'Pilih nama produk dari hasil pencarian.');
  const vs = hgP.variants || [], vi = $('#hgVar').value;
  if (vs.length && vi === '') return msg('#hgMsg', 'Pilih variasi.');
  if (hgPf === 'tiktok' && !hgDec($('#hgKg').value)) return msg('#hgMsg', 'Isi berat (Kg).');
  if (r.err) return msg('#hgMsg', r.err + '.');
  if (!r.v) return msg('#hgMsg', 'Isi Uang Diinginkan.');
  const mode = $('#hgCa').checked ? 'pct' : $('#hgCb').checked ? 'rp' : '', val = mode === 'pct' ? hgDec($('#hgAp').value) : mode === 'rp' ? hgInt($('#hgAr').value) : 0, adj = $('#hgCc').checked && $('#hgAj').value.trim() ? hgInt($('#hgAj').value) : 0;
  const rec = { id: uid(), ts: Date.now(), pf: hgPf, toko: st.name, cb: !!st.cb, prod: hgP.name, vn: vs.length ? vs[+vi].n : '', kg: hgDec($('#hgKg').value), admin: r.p.admin, ongkir: r.p.ongkir, aff: r.p.aff, kemasan: r.p.kemasan, kirim: r.p.kirim, roi: r.p.roi, camp: r.p.camp, gx: r.p.gx, pph: r.p.pph, cash: r.p.cash, mn: r.p.minim, sz: hgPf === 'shopee' ? st.size || 'kecil' : '', rl: hgPf === 'shopee' ? st.rule || 'standar' : '', uang: r.p.uang, ue: r.p.ue, mode, val, adj, harga: r.v, hd: r.hd, net: r.net, by: me ? me.name : '' };
  hitRecs.unshift(rec);
  if (!commit([['hitrec', 'set', rec]])) { hitRecs.shift(); return msg('#hgMsg', 'Penyimpanan penuh.') }
  const keep = $('#hgToko').value;
  ['#hgUang', '#hgAp', '#hgAr', '#hgAj', '#hgKg', '#hgCamp', '#hgKirim'].forEach(s => $(s).value = ''); HG_OPT.forEach(([c, w]) => { $(c).checked = false; $(w).hidden = true });
  $('#hgMin').value = '1'; hgMode = 'normal'; hgSearch.reset(); hgFillBiaya(); hgShow(); hgHist(); msg('#hgMsg', 'Tersimpan ke riwayat.', true);
};

// ===== riwayat (grup harian) =====
let hgQt = 0;
$('#hgQ').addEventListener('input', e => { const s = e.target.selectionStart; e.target.value = e.target.value.toUpperCase(); e.target.setSelectionRange(s, s); clearTimeout(hgQt); hgQt = setTimeout(() => { hgShown = 7; hgHist() }, 200) });
const hgOpenDays = new Set();
window.hgHist = () => {
  const box = $('#hgHist'); if (!box || !hgPf) return;
  const q = normName($('#hgQ').value), L = hitRecs.filter(r => (r.pf || 'tiktok') === hgPf && (!q || normName(r.prod + ' ' + r.vn).includes(q)));
  if (!L.length) { box.innerHTML = '<div class="empty">' + (q ? 'Barang tidak ditemukan.' : 'Belum ada riwayat.') + '</div>'; return }
  const g = new Map(); L.forEach(r => { const d = dayWIB(r.ts); (g.get(d) || g.set(d, []).get(d)).push(r) });
  const days = [...g.keys()].sort().reverse(), today = dayWIB(Date.now()), V = days.slice(0, hgShown);
  box.innerHTML = V.map(d => `<details class="hg-day" data-d="${d}"${d === today || hgOpenDays.has(d) || q ? ' open' : ''}><summary><b>${dayLbl(d)}${d === today ? ' (Hari ini)' : ''}</b> <span>${g.get(d).length} hitungan</span></summary>
    <div class="tw"><table style="min-width:760px"><thead><tr><th>Jam</th><th>Toko</th><th>Nama Barang</th><th>Kg</th><th>Pengiriman</th><th>Uang Diinginkan</th><th>Harga Jual</th><th>Oleh</th><th></th></tr></thead><tbody>${g.get(d).map(r => `<tr>
      <td class="nw">${new Date(r.ts + 25200000).toISOString().slice(11, 16)}</td><td>${esc(r.toko)}${r.sz ? ' <small>(' + HG_ZN[r.sz] + (r.rl === 'kaylie' ? ' · Kaylie' : '') + ')</small>' : ''}${r.cb ? ' <small>(CB)</small>' : ''}</td><td><b>${esc(r.prod)}</b>${r.vn || r.mn > 1 ? '<br><small>' + esc(r.vn || '') + (r.mn > 1 ? (r.vn ? ' · ' : '') + 'min ' + r.mn : '') + '</small>' : ''}</td>
      <td>${r.kg ? String(r.kg).replace('.', ',') : '-'}</td><td class="nw">${hgRp(r.kirim)}</td><td class="nw">${hgRp(r.ue || r.uang)}</td><td class="nw"><b>${hgRp(r.harga)}</b></td><td>${r.by ? esc(r.by) : '-'}</td>
      <td><button class="btn ghost sm" data-hgdel="${esc(r.id)}" type="button">Hapus</button></td></tr>`).join('')}</tbody></table></div></details>`).join('')
    + (days.length > V.length ? `<button class="btn ghost sm" type="button" data-hgmore="1" style="margin-top:12px">Tampilkan hari sebelumnya (${V.length} dari ${days.length})</button>` : '');
};
$('#hgHist').addEventListener('toggle', e => { const d = e.target.dataset && e.target.dataset.d; if (d) e.target.open ? hgOpenDays.add(d) : hgOpenDays.delete(d) }, true);
$('#hgHist').onclick = e => {
  if (e.target.closest('[data-hgmore]')) { hgShown += 7; return hgHist() }
  const b = e.target.closest('[data-hgdel]'); if (!b) return;
  const r = hitRecs.find(x => x.id === b.dataset.hgdel); if (!r || !confirm('Hapus hitungan ' + r.prod + (r.vn ? ' · ' + r.vn : '') + ' dari riwayat?')) return;
  hitRecs = hitRecs.filter(x => x !== r); commit([['hitrec', 'del', r.id]]); hgHist();
};

// ===== edit Acuan Hitung (ikon pensil) =====
function hgmDrawTt() {
  const d = hgDraft, F = [['admin', 'Admin (%)', 'dec'], ['ongkir', 'Ongkir (%)', 'dec'], ['aff', 'Affiliasi (%)', 'dec'], ['kemasan', 'Kemasan (Rp.)', 'int'], ['gx', 'Growth Xtra (%)', 'dec'], ['pph', 'PPh 22 (%)', 'dec']];
  $('#hgmList').innerHTML = `<h4 class="hg-h">Biaya</h4><div class="hg-st"><div class="g4">${F.map(([k, l, t]) => `<div><label>${l}</label><input data-c="${k}" data-t="${t}" inputmode="${t === 'int' ? 'numeric' : 'decimal'}" value="${hgNum(d[k], t === 'int')}" autocomplete="off"></div>`).join('')}</div></div>
    <h4 class="hg-h">Pengiriman per berat (Rp.)</h4><div class="hg-st"><div class="g3t"><b>Berat</b><b>Non Cashback</b><b>Cashback</b>${d.tiers.map((t, i) => `<span>${i ? d.tiers[i - 1].max : 0} – ${t.max} Kg</span><input data-ti="${i}" data-tk="nc" data-t="int" inputmode="numeric" value="${hgNum(t.nc, true)}"><input data-ti="${i}" data-tk="cb" data-t="int" inputmode="numeric" value="${hgNum(t.cb, true)}">`).join('')}</div></div>
    <h4 class="hg-h">Toko</h4><div class="hg-st">${d.stores.map((s, i) => `<div class="hg-sr" data-i="${i}"><input data-sn="1" value="${esc(s.name)}" placeholder="Nama toko" autocomplete="off"><label class="chk"><input type="checkbox" data-sc="1"${s.cb ? ' checked' : ''}> Cashback</label><button type="button" class="btn ghost sm" data-hgdel="${i}">✕</button></div>`).join('') || '<div class="empty">Belum ada toko.</div>'}<button type="button" class="btn ghost sm" id="hgmAdd" style="margin-top:8px">+ Tambah Toko</button></div>`;
}
const HG_RC = [['admin', 'Admin'], ['ongkir', 'Ongkir'], ['ongkirC', 'Ongkir Camp.'], ['cb', 'Cashback'], ['aff', 'Afiliasi'], ['affC', 'Afil. Camp.']];
function hgmDrawSp() {
  const d = hgDraft, sel = (o, cur, at) => `<select ${at}>${Object.entries(o).map(([k, v]) => `<option value="${k}"${k === cur ? ' selected' : ''}>${v}</option>`).join('')}</select>`;
  $('#hgmList').innerHTML = `<h4 class="hg-h">Biaya</h4><div class="hg-st"><div class="g4"><div><label>Kemasan (Rp.)</label><input data-c="kemasan" data-t="int" inputmode="numeric" value="${hgNum(d.kemasan, true)}" autocomplete="off"></div></div></div>
    <h4 class="hg-h">Aturan persen (%)</h4><p class="hint" style="margin:0 0 6px">"Camp." = angka yang dipakai saat Campaign diisi. Cashback hanya dipakai untuk toko yang dicentang Cashback.</p>
    <div class="hg-st sc"><div class="hg-rt"><b>Aturan</b>${HG_RC.map(([, l]) => `<b>${l}</b>`).join('')}${Object.keys(HG_RN).map(r => ['kecil', 'besar'].map(z => `<b>${HG_RN[r]} · ${HG_ZN[z]}</b>${HG_RC.map(([k]) => `<input data-r="${r}" data-z="${z}" data-k="${k}" data-t="dec" inputmode="decimal" value="${hgNum(d.rules[r][z][k])}" autocomplete="off">`).join('')}`).join('')).join('')}</div></div>
    <h4 class="hg-h">Toko</h4><div class="hg-st">${d.stores.map((s, i) => `<div class="hg-sr" data-i="${i}"><input data-sn="1" value="${esc(s.name)}" placeholder="Nama toko" autocomplete="off">${sel(HG_ZN, s.size || 'kecil', 'data-sz="1"')}${sel(HG_RN, s.rule || 'standar', 'data-sr="1"')}<label class="chk"><input type="checkbox" data-sc="1"${s.cb ? ' checked' : ''}> Cashback</label><button type="button" class="btn ghost sm" data-hgdel="${i}">✕</button></div>`).join('') || '<div class="empty">Belum ada toko.</div>'}<button type="button" class="btn ghost sm" id="hgmAdd" style="margin-top:8px">+ Tambah Toko</button></div>`;
}
const hgmDraw = () => hgPf === 'shopee' ? hgmDrawSp() : hgmDrawTt();
function hgmRead() { // salin isian ke draft
  $$('#hgmList [data-r]').forEach(i => hgDraft.rules[i.dataset.r][i.dataset.z][i.dataset.k] = hgDec(i.value));
  $$('#hgmList [data-c]').forEach(i => hgDraft[i.dataset.c] = i.dataset.t === 'int' ? hgInt(i.value) : hgDec(i.value));
  $$('#hgmList [data-ti]').forEach(i => hgDraft.tiers[+i.dataset.ti][i.dataset.tk] = hgInt(i.value));
  $$('#hgmList .hg-sr').forEach(r => { const s = hgDraft.stores[+r.dataset.i]; s.name = r.querySelector('[data-sn]').value.trim().toUpperCase(); s.cb = r.querySelector('[data-sc]').checked; const z = r.querySelector('[data-sz]'); if (z) { s.size = z.value; s.rule = r.querySelector('[data-sr]').value } });
}
// ikon pensil: latar diburamkan + kata sandi 4 digit dulu
const HG_PIN = '1122';
const hgPinClose = () => { $('#hgpin').hidden = true; $('#hgPinIn').value = '' };
$('#hgPen').onclick = () => { msg('#hgPinMsg', ''); $('#hgPinIn').value = ''; $('#hgpin').hidden = false; $('#hgPinIn').focus() };
const hgPinGo = () => {
  if ($('#hgPinIn').value !== HG_PIN) { $('#hgPinIn').value = ''; return msg('#hgPinMsg', 'Kata sandi salah.') }
  hgPinClose(); hgOpenAcuan();
};
$('#hgPinIn').addEventListener('input', e => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 4); if (e.target.value.length === 4) hgPinGo() });
$('#hgPinIn').addEventListener('keydown', e => { if (e.key === 'Enter') hgPinGo() });
$('#hgPinOk').onclick = hgPinGo; $('#hgPinCancel').onclick = hgPinClose;
$('#hgpin').onclick = e => { if (e.target.id === 'hgpin') hgPinClose() };
const hgOpenAcuan = () => { hgDraft = hgClone(hgCfg(hgPf)); $('#hgmPf').textContent = '· ' + HG_NAME[hgPf]; msg('#hgmMsg', ''); hgmDraw(); $('#hgmdl').hidden = false };
$('#hgmList').addEventListener('input', e => { const i = e.target; if (i.dataset.t === 'int') hgSanInt(i); else if (i.dataset.t === 'dec') hgSanDec(i) });
$('#hgmList').onclick = e => {
  if (e.target.id === 'hgmAdd') { hgmRead(); hgDraft.stores.push(hgPf === 'shopee' ? { id: uid(), name: '', size: 'kecil', rule: 'standar', cb: false } : { id: uid(), name: '', cb: false }); hgmDraw(); const n = $$('#hgmList [data-sn]'); return n[n.length - 1].focus() }
  const b = e.target.closest('[data-hgdel]'); if (!b) return; hgmRead(); hgDraft.stores.splice(+b.dataset.hgdel, 1); hgmDraw();
};
const hgmClose = () => { $('#hgmdl').hidden = true };
$('#hgmCancel').onclick = hgmClose;
$('#hgmdl').onclick = e => { if (e.target.id === 'hgmdl') hgmClose() };
$('#hgmSave').onclick = () => {
  hgmRead(); const names = new Set();
  for (const x of hgDraft.stores) { if (!x.name) return msg('#hgmMsg', 'Nama toko tidak boleh kosong.'); if (names.has(x.name)) return msg('#hgmMsg', 'Nama toko ' + x.name + ' dobel.'); names.add(x.name) }
  const cur = $('#hgToko').value, d = Object.assign({ id: 'hitung' }, hitData || {}); d[hgPf] = hgDraft; d.upd = Date.now(); hitData = d;
  if (!commit([['settings', 'set', hitData]])) return msg('#hgmMsg', 'Penyimpanan penuh.');
  hgmClose(); hgFillToko(cur); hgFillBiaya(); hgShow();
};