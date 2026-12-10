/* Admin > Hitungan (khusus Owner; hak akses bisa diatur di Dashboard Khusus).
   Tab Tiktok / Shopee. Acuan Hitung (ikon pensil) disimpan di settings/hitung (hitData[pf]); riwayat di koleksi hitrec (hitRecs). */
let hgPf = null, hgDraft = null, hgP = null, hgShown = 7;
const HG_NAME = { tiktok: 'Tiktok', shopee: 'Shopee' };
const HG_DEF = {
  admin: 8, ongkir: 7.5, aff: 8, kemasan: 1250, gx: 3.5, pph: 0.5,
  tiers: [{ max: 1, nc: 3000, cb: 3200 }, { max: 2, nc: 3200, cb: 3500 }, { max: 3, nc: 5000, cb: 5300 }, { max: 4, nc: 7000, cb: 7500 }, { max: 5, nc: 7000, cb: 7500 }],
  stores: ['SUKSES ACC MOTORSHOP (SUKSES ACC1)', 'SUKSES AKSESORIS MOTOR', 'SHINESANZ SHOP', 'PUSAT VARIASI MOTOR', 'JFM MOTOR'].map((n, i) => ({ id: 'st' + (i + 1), name: n, cb: false }))
};
const hgCfg = pf => { const c = hitData && hitData[pf]; return Object.assign({ gx: HG_DEF.gx, pph: HG_DEF.pph }, c && c.tiers ? c : JSON.parse(JSON.stringify(HG_DEF))) };
const hgDec = v => { const n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(n) && n > 0 ? n : 0 };
const hgInt = v => parseInt(String(v == null ? '' : v).replace(/\D/g, ''), 10) || 0;
const hgRp = n => 'Rp ' + Math.round(n).toLocaleString('id-ID');
const hgNum = (v, int) => v ? (int ? Number(v).toLocaleString('id-ID') : String(v).replace('.', ',')) : '';
// hanya angka: desimal (persen / ROI / Kg) atau bulat berformat ribuan (rupiah)
const hgSanDec = el => { let v = el.value.replace(',', '.').replace(/[^\d.]/g, ''); const i = v.indexOf('.'); if (i >= 0) v = v.slice(0, i + 1) + v.slice(i + 1).replace(/\./g, ''); if (v !== el.value) el.value = v };
const hgSanInt = el => { const d = el.value.replace(/\D/g, '').replace(/^0+(?=\d)/, ''), f = d ? Number(d).toLocaleString('id-ID') : ''; if (f !== el.value) el.value = f };
const HG_DEC = ['#hgAdmin', '#hgOngkir', '#hgAff', '#hgRoi', '#hgAp', '#hgKg', '#hgCamp'], HG_INT = ['#hgKemasan', '#hgUang', '#hgAr', '#hgAj'];
const hgStore = () => hgCfg(hgPf).stores.find(t => t.id === $('#hgToko').value) || null;

// ongkos kirim dari berat (Kg) + toko Cashback / Non Cashback; null = berat di luar acuan
function hgKirim() {
  const kg = hgDec($('#hgKg').value), st = hgStore(); if (!kg) return 0;
  const t = hgCfg(hgPf).tiers.find(x => kg <= x.max); if (!t) return null;
  return st && st.cb ? t.cb : t.nc;
}

// ===== LOGIKA HARGA JUAL (mengikuti Detail Penyelesaian Pembayaran TikTok) =====
// Semua biaya persen TikTok dihitung dari "Total Pendapatan" (harga setelah diskon penjual), jadi:
//   Uang Diinginkan (bersih) = Harga - Harga x (Admin + Ongkir + Affiliasi + Growth Xtra + PPh 22 + 100/ROI)% - Kemasan - Pengiriman
//   Harga (setelah diskon) = (Uang + Kemasan + Pengiriman) / (1 - total %)
// Campaign: harga tayang dinaikkan = Harga / (1 - Campaign%), TikTok memotong Campaign% lagi => kembali ke Harga (biaya tetap dihitung dari Harga).
// Ongkir 7,5% (komisi dinamis) sengaja tidak dibatasi Rp60.000 agar ada selisih aman.
function hgCalc() {
  const k = hgKirim(); if (k === null) return { err: 'Berat di atas 5 Kg' };
  const c = hgCfg(hgPf);
  const p = { admin: hgDec($('#hgAdmin').value), ongkir: hgDec($('#hgOngkir').value), aff: hgDec($('#hgAff').value), camp: hgDec($('#hgCamp').value), roi: hgDec($('#hgRoi').value), kemasan: hgInt($('#hgKemasan').value), uang: hgInt($('#hgUang').value), kirim: k, gx: hgDec(c.gx), pph: hgDec(c.pph) };
  if (p.camp >= 100) return { err: 'Campaign harus di bawah 100%' };
  const pct = p.admin + p.ongkir + p.aff + p.gx + p.pph + (p.roi > 0 ? 100 / p.roi : 0), d = 1 - pct / 100;
  if (d <= 0) return { err: 'Total biaya melebihi 100%' };
  const adj = $('#hgCc').checked && $('#hgAj').value.trim();
  if (!p.uang && !adj) return { v: 0, p };
  let u = p.uang; // Additional (% / Rp.) menambah Uang Diinginkan, bukan Harga Jual
  if ($('#hgCa').checked) u += u * hgDec($('#hgAp').value) / 100;
  if ($('#hgCb').checked) u += hgInt($('#hgAr').value);
  p.ue = Math.round(u);
  let L = (u + p.kemasan + p.kirim) / d / (1 - p.camp / 100); // harga tayang
  if (adj) L = hgInt($('#hgAj').value); // Adjustment menggantikan Harga Jual
  L = Math.ceil(L - 1e-9);
  const hd = Math.round(L * (1 - p.camp / 100)); // harga setelah diskon Campaign = Total Pendapatan di TikTok
  return { v: L, hd, net: Math.round(hd - hd * pct / 100 - p.kemasan - p.kirim), p };
}
let hgVal = 0, hgTm = null;
function hgShow() {
  const k = hgKirim(), st = hgStore();
  $('#hgKirim').value = k ? k.toLocaleString('id-ID') : ''; $('#hgKirimL').textContent = 'Pengiriman' + (st ? st.cb ? ' (CB)' : ' (NC)' : '');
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
HG_DEC.forEach(s => $(s).addEventListener('input', e => { hgSanDec(e.target); hgShow() }));
HG_INT.forEach(s => $(s).addEventListener('input', e => { hgSanInt(e.target); hgShow() }));
// Additional (%), Additional Rp., Adjustment: hanya boleh satu
const HG_OPT = [['#hgCa', '#hgAW', '#hgAp'], ['#hgCb', '#hgBW', '#hgAr'], ['#hgCc', '#hgCW', '#hgAj']];
HG_OPT.forEach(([c, w, i]) => $(c).onchange = () => {
  HG_OPT.forEach(([c2, w2, i2]) => { if (c2 !== c) { $(c2).checked = false; $(w2).hidden = true; $(i2).value = '' } });
  $(w).hidden = !$(c).checked; if (!$(c).checked) $(i).value = ''; else $(i).focus(); hgShow();
});

// ===== pilih toko, produk (Database Produk), variasi =====
function hgFillToko(keep) {
  const L = hgCfg(hgPf).stores, s = $('#hgToko');
  s.innerHTML = '<option value="">' + (L.length ? 'Pilih toko' : 'Belum ada toko, klik ✏️') + '</option>' + L.map(x => `<option value="${esc(x.id)}">${esc(x.name)}${x.cb ? ' · CB' : ''}</option>`).join('');
  s.value = keep && L.some(x => x.id === keep) ? keep : '';
}
function hgFillBiaya() { // angka dasar dari Acuan Hitung (tetap bisa diubah di form)
  const c = hgCfg(hgPf);
  $('#hgAdmin').value = hgNum(c.admin); $('#hgOngkir').value = hgNum(c.ongkir); $('#hgAff').value = hgNum(c.aff); $('#hgKemasan').value = hgNum(c.kemasan, true);
}
$('#hgToko').onchange = hgShow;
const hgSearch = psearch($('#hgProd'), () => products.filter(p => !p.inp), p => {
  hgP = p; const s = $('#hgVar'), v = p ? p.variants || [] : [];
  s.innerHTML = !p ? '<option value="">Pilih produk dulu</option>' : v.length ? '<option value="">Pilih variasi</option>' + v.map((x, i) => `<option value="${i}">${esc(x.n)}</option>`).join('') : '<option value="">Tanpa varian</option>';
  s.disabled = !v.length;
});

// ===== tab Tiktok / Shopee (gaya sama seperti SPX / J&T / Cargo di COD Gagal) =====
function hgOpen(pf) {
  hgPf = pf; $$('#hgTabs .cftab').forEach(t => t.classList.toggle('on', t.dataset.hgpf === pf));
  const tt = pf === 'tiktok'; $('#hgForm').hidden = !tt; $('#hgSoon').hidden = tt; $('#hgHistCard').hidden = !tt;
  if (!tt) return;
  ['#hgUang', '#hgAp', '#hgAr', '#hgAj', '#hgKg', '#hgCamp', '#hgRoi'].forEach(s => $(s).value = ''); HG_OPT.forEach(([c, w]) => { $(c).checked = false; $(w).hidden = true });
  hgSearch.reset(); msg('#hgMsg', ''); hgFillToko(''); hgFillBiaya(); hgShow(); hgShown = 7; hgHist();
}
window.renderHg = () => hgOpen(hgPf || 'tiktok');
$$('[data-hgpf]').forEach(b => b.onclick = () => hgOpen(b.dataset.hgpf));

// ===== submit -> riwayat =====
$('#hgSubmit').onclick = () => {
  const st = hgStore(), r = hgCalc();
  if (!st) return msg('#hgMsg', 'Pilih nama toko.');
  if (!hgP) return msg('#hgMsg', 'Pilih nama produk dari hasil pencarian.');
  const vs = hgP.variants || [], vi = $('#hgVar').value;
  if (vs.length && vi === '') return msg('#hgMsg', 'Pilih variasi.');
  if (!hgDec($('#hgKg').value)) return msg('#hgMsg', 'Isi berat (Kg).');
  if (r.err) return msg('#hgMsg', r.err + '.');
  if (!r.v) return msg('#hgMsg', 'Isi Uang Diinginkan.');
  const mode = $('#hgCa').checked ? 'pct' : $('#hgCb').checked ? 'rp' : $('#hgCc').checked && $('#hgAj').value.trim() ? 'adj' : '', val = mode === 'pct' ? hgDec($('#hgAp').value) : mode === 'rp' ? hgInt($('#hgAr').value) : mode === 'adj' ? hgInt($('#hgAj').value) : 0;
  const rec = { id: uid(), ts: Date.now(), pf: hgPf, toko: st.name, cb: !!st.cb, prod: hgP.name, vn: vs.length ? vs[+vi].n : '', kg: hgDec($('#hgKg').value), admin: r.p.admin, ongkir: r.p.ongkir, aff: r.p.aff, kemasan: r.p.kemasan, kirim: r.p.kirim, roi: r.p.roi, camp: r.p.camp, gx: r.p.gx, pph: r.p.pph, uang: r.p.uang, ue: r.p.ue, mode, val, harga: r.v, hd: r.hd, net: r.net, by: me ? me.name : '' };
  hitRecs.unshift(rec);
  if (!commit([['hitrec', 'set', rec]])) { hitRecs.shift(); return msg('#hgMsg', 'Penyimpanan penuh.') }
  const keep = $('#hgToko').value;
  ['#hgUang', '#hgAp', '#hgAr', '#hgAj', '#hgKg', '#hgCamp'].forEach(s => $(s).value = ''); HG_OPT.forEach(([c, w]) => { $(c).checked = false; $(w).hidden = true });
  hgSearch.reset(); hgFillBiaya(); hgShow(); hgHist(); msg('#hgMsg', 'Tersimpan ke riwayat.', true);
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
      <td class="nw">${new Date(r.ts + 25200000).toISOString().slice(11, 16)}</td><td>${esc(r.toko)}${r.cb ? ' <small>(CB)</small>' : ''}</td><td><b>${esc(r.prod)}</b>${r.vn ? '<br><small>' + esc(r.vn) + '</small>' : ''}</td>
      <td>${String(r.kg).replace('.', ',')}</td><td class="nw">${hgRp(r.kirim)}</td><td class="nw">${hgRp(r.ue || r.uang)}</td><td class="nw"><b>${hgRp(r.harga)}</b></td><td>${r.by ? esc(r.by) : '-'}</td>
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
function hgmDraw() {
  const d = hgDraft, F = [['admin', 'Admin (%)', 'dec'], ['ongkir', 'Ongkir (%)', 'dec'], ['aff', 'Affiliasi (%)', 'dec'], ['kemasan', 'Kemasan (Rp.)', 'int'], ['gx', 'Growth Xtra (%)', 'dec'], ['pph', 'PPh 22 (%)', 'dec']];
  $('#hgmList').innerHTML = `<h4 class="hg-h">Biaya</h4><div class="hg-st"><div class="g4">${F.map(([k, l, t]) => `<div><label>${l}</label><input data-c="${k}" data-t="${t}" inputmode="${t === 'int' ? 'numeric' : 'decimal'}" value="${hgNum(d[k], t === 'int')}" autocomplete="off"></div>`).join('')}</div></div>
    <h4 class="hg-h">Pengiriman per berat (Rp.)</h4><div class="hg-st"><div class="g3t"><b>Berat</b><b>Non Cashback</b><b>Cashback</b>${d.tiers.map((t, i) => `<span>${i ? d.tiers[i - 1].max : 0} – ${t.max} Kg</span><input data-ti="${i}" data-tk="nc" data-t="int" inputmode="numeric" value="${hgNum(t.nc, true)}"><input data-ti="${i}" data-tk="cb" data-t="int" inputmode="numeric" value="${hgNum(t.cb, true)}">`).join('')}</div></div>
    <h4 class="hg-h">Toko</h4><div class="hg-st">${d.stores.map((s, i) => `<div class="hg-sr" data-i="${i}"><input data-sn="1" value="${esc(s.name)}" placeholder="Nama toko" autocomplete="off"><label class="chk"><input type="checkbox" data-sc="1"${s.cb ? ' checked' : ''}> Cashback</label><button type="button" class="btn ghost sm" data-hgdel="${i}">✕</button></div>`).join('') || '<div class="empty">Belum ada toko.</div>'}<button type="button" class="btn ghost sm" id="hgmAdd" style="margin-top:8px">+ Tambah Toko</button></div>`;
}
function hgmRead() { // salin isian ke draft
  $$('#hgmList [data-c]').forEach(i => hgDraft[i.dataset.c] = i.dataset.t === 'int' ? hgInt(i.value) : hgDec(i.value));
  $$('#hgmList [data-ti]').forEach(i => hgDraft.tiers[+i.dataset.ti][i.dataset.tk] = hgInt(i.value));
  $$('#hgmList .hg-sr').forEach(r => { const s = hgDraft.stores[+r.dataset.i]; s.name = r.querySelector('[data-sn]').value.trim().toUpperCase(); s.cb = r.querySelector('[data-sc]').checked });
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
const hgOpenAcuan = () => { hgDraft = JSON.parse(JSON.stringify(hgCfg(hgPf))); $('#hgmPf').textContent = '· ' + HG_NAME[hgPf]; msg('#hgmMsg', ''); hgmDraw(); $('#hgmdl').hidden = false };
$('#hgmList').addEventListener('input', e => { const i = e.target; if (i.dataset.t === 'int') hgSanInt(i); else if (i.dataset.t === 'dec') hgSanDec(i) });
$('#hgmList').onclick = e => {
  if (e.target.id === 'hgmAdd') { hgmRead(); hgDraft.stores.push({ id: uid(), name: '', cb: false }); hgmDraw(); const n = $$('#hgmList [data-sn]'); return n[n.length - 1].focus() }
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
  hgmClose(); if (hgPf === 'tiktok') { hgFillToko(cur); hgFillBiaya(); hgShow() }
};