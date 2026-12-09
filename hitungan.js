/* Admin > Hitungan (khusus Owner; hak akses bisa diatur di Dashboard Khusus).
   Folder Tiktok / Shopee -> form hitungan harga jual. Acuan Hitung per toko disimpan di settings/hitung (hitData). */
let hgPf = null, hgDraft = [];
const HG_NAME = { tiktok: 'Tiktok', shopee: 'Shopee' };
const hgDec = v => { const n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(n) && n > 0 ? n : 0 };
const hgInt = v => parseInt(String(v == null ? '' : v).replace(/\D/g, ''), 10) || 0;
const hgRp = n => 'Rp ' + Math.round(n).toLocaleString('id-ID');
const hgStores = pf => (hitData && hitData[pf] && hitData[pf].stores) || [];
// hanya angka: desimal (persen / ROI) atau bulat berformat ribuan (rupiah)
const hgSanDec = el => { let v = el.value.replace(',', '.').replace(/[^\d.]/g, ''); const i = v.indexOf('.'); if (i >= 0) v = v.slice(0, i + 1) + v.slice(i + 1).replace(/\./g, ''); if (v !== el.value) el.value = v };
const hgSanInt = el => { const d = el.value.replace(/\D/g, '').replace(/^0+(?=\d)/, ''); const f = d ? Number(d).toLocaleString('id-ID') : ''; if (f !== el.value) el.value = f };
const HG_DEC = ['#hgAdmin', '#hgOngkir', '#hgAff', '#hgRoi', '#hgAp'], HG_INT = ['#hgKemasan', '#hgUang', '#hgAr', '#hgAj'];

// ===== LOGIKA HARGA JUAL (SEMENTARA, ganti dengan rumus final) =====
// Anggapan sementara: biaya admin, ongkir, affiliasi, dan iklan (100 / ROI) adalah % dari harga jual;
// harga = (uang diinginkan + kemasan) / (1 - total %).
function hgBase(p) {
  const pot = p.admin + p.ongkir + p.aff + (p.roi > 0 ? 100 / p.roi : 0), d = 1 - pot / 100;
  if (d <= 0) return null;
  return (p.uang + p.kemasan) / d;
}
// ====================================================================
function hgCalc() {
  const p = { admin: hgDec($('#hgAdmin').value), ongkir: hgDec($('#hgOngkir').value), aff: hgDec($('#hgAff').value), roi: hgDec($('#hgRoi').value), kemasan: hgInt($('#hgKemasan').value), uang: hgInt($('#hgUang').value) };
  let v = hgBase(p);
  if (v === null) return { err: 'Total biaya melebihi 100%' };
  if ($('#hgCa').checked) v += v * hgDec($('#hgAp').value) / 100;
  if ($('#hgCb').checked) v += hgInt($('#hgAr').value);
  if ($('#hgCc').checked && $('#hgAj').value.trim()) v = hgInt($('#hgAj').value); // Adjustment menggantikan Harga Jual
  return { v: Math.ceil(v - 1e-9) };
}
let hgVal = 0, hgTm = null;
function hgShow() {
  const r = hgCalc(), o = $('#hgOut');
  hgVal = r.v || 0; $('#hgOutV').textContent = r.err ? r.err : hgVal ? hgRp(hgVal) : '-';
  $('#hgOutS').textContent = r.err ? 'Periksa angka biaya' : 'Klik untuk menyalin'; o.classList.remove('ok');
}
$('#hgOut').onclick = async () => {
  if (!hgVal) return;
  const t = String(hgVal);
  try { await navigator.clipboard.writeText(t) } catch (e) { const a = document.createElement('textarea'); a.value = t; document.body.appendChild(a); a.select(); try { document.execCommand('copy') } catch (x) {} a.remove() }
  $('#hgOutS').textContent = 'Tersalin: ' + t; $('#hgOut').classList.add('ok'); clearTimeout(hgTm); hgTm = setTimeout(hgShow, 1800);
};
HG_DEC.forEach(s => $(s).addEventListener('input', e => { hgSanDec(e.target); hgShow() }));
HG_INT.forEach(s => $(s).addEventListener('input', e => { hgSanInt(e.target); hgShow() }));
[['#hgCa', '#hgAW', '#hgAp'], ['#hgCb', '#hgBW', '#hgAr'], ['#hgCc', '#hgCW', '#hgAj']].forEach(([c, w, i]) => $(c).onchange = () => {
  $(w).hidden = !$(c).checked; if (!$(c).checked) $(i).value = ''; else $(i).focus(); hgShow();
});

// ===== dropdown toko =====
function hgFillToko(keep) {
  const L = hgStores(hgPf), s = $('#hgToko');
  s.innerHTML = '<option value="">' + (L.length ? 'Pilih toko' : 'Belum ada toko, klik ✏️') + '</option>' + L.map(x => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('');
  s.value = keep && L.some(x => x.id === keep) ? keep : '';
  hgApply();
}
function hgApply() { // isi angka dari Acuan Hitung toko terpilih
  const x = hgStores(hgPf).find(t => t.id === $('#hgToko').value);
  const set = (id, v, int) => { $(id).value = v ? (int ? Number(v).toLocaleString('id-ID') : String(v)) : '' };
  set('#hgAdmin', x && x.admin); set('#hgOngkir', x && x.ongkir); set('#hgAff', x && x.aff); set('#hgKemasan', x && x.kemasan, true); set('#hgRoi', x && x.roi);
  hgShow();
}
$('#hgToko').onchange = hgApply;

// ===== folder & tampilan =====
function hgOpen(pf) {
  hgPf = pf; $('#hgHome').hidden = true; $('#hgBox').hidden = false; $('#hgTitle').textContent = 'Hitungan ' + HG_NAME[pf];
  const tt = pf === 'tiktok'; $('#hgForm').hidden = !tt; $('#hgSoon').hidden = tt;
  if (!tt) return;
  ['#hgUang', '#hgAp', '#hgAr', '#hgAj'].forEach(s => $(s).value = ''); ['#hgCa', '#hgCb', '#hgCc'].forEach(s => $(s).checked = false); ['#hgAW', '#hgBW', '#hgCW'].forEach(s => $(s).hidden = true);
  hgFillToko('');
}
window.renderHg = () => { hgPf = null; $('#hgBox').hidden = true; $('#hgHome').hidden = false };
$$('[data-hgpf]').forEach(b => b.onclick = () => hgOpen(b.dataset.hgpf));
$('#hgBack').onclick = () => renderHg();

// ===== edit Acuan Hitung (ikon pensil) =====
const HG_F = [['admin', 'Biaya Admin (%)', 'dec'], ['ongkir', 'Biaya Ongkir (%)', 'dec'], ['aff', 'Affiliasi (%)', 'dec'], ['kemasan', 'Biaya Kemasan (Rp.)', 'int'], ['roi', 'ROI', 'dec']];
function hgmDraw() {
  $('#hgmList').innerHTML = hgDraft.length ? hgDraft.map((x, i) => `<div class="hg-st" data-i="${i}"><div class="g">
    <div class="w"><label>Nama Toko</label><input data-k="name" value="${esc(x.name || '')}" autocomplete="off"></div>
    ${HG_F.map(([k, l, t]) => `<div><label>${l}</label><input data-k="${k}" data-t="${t}" inputmode="${t === 'int' ? 'numeric' : 'decimal'}" value="${x[k] ? (t === 'int' ? Number(x[k]).toLocaleString('id-ID') : esc(x[k])) : ''}" autocomplete="off"></div>`).join('')}
    </div><button type="button" class="btn sm x" data-hgdel="${i}">Hapus toko</button></div>`).join('') : '<div class="empty">Belum ada toko.</div>';
}
function hgmRead() { // salin isian ke draft
  $$('#hgmList .hg-st').forEach(r => { const x = hgDraft[+r.dataset.i]; r.querySelectorAll('input').forEach(i => { const k = i.dataset.k; x[k] = k === 'name' ? i.value.trim() : i.dataset.t === 'int' ? hgInt(i.value) : hgDec(i.value) }) });
}
$('#hgPen').onclick = () => {
  hgDraft = JSON.parse(JSON.stringify(hgStores(hgPf))); $('#hgmPf').textContent = '· ' + HG_NAME[hgPf]; msg('#hgmMsg', ''); hgmDraw(); $('#hgmdl').hidden = false;
};
$('#hgmList').addEventListener('input', e => { const i = e.target; if (i.dataset.t === 'int') hgSanInt(i); else if (i.dataset.t === 'dec') hgSanDec(i) });
$('#hgmAdd').onclick = () => { hgmRead(); hgDraft.push({ id: uid(), name: '', admin: 0, ongkir: 0, aff: 0, kemasan: 0, roi: 0 }); hgmDraw(); const n = $$('#hgmList [data-k="name"]'); n[n.length - 1].focus() };
$('#hgmList').onclick = e => { const b = e.target.closest('[data-hgdel]'); if (!b) return; hgmRead(); hgDraft.splice(+b.dataset.hgdel, 1); hgmDraw() };
const hgmClose = () => { $('#hgmdl').hidden = true };
$('#hgmCancel').onclick = hgmClose;
$('#hgmdl').onclick = e => { if (e.target.id === 'hgmdl') hgmClose() };
$('#hgmSave').onclick = () => {
  hgmRead();
  const names = new Set();
  for (const x of hgDraft) {
    if (!x.name) return msg('#hgmMsg', 'Nama toko tidak boleh kosong.');
    const k = x.name.toUpperCase(); if (names.has(k)) return msg('#hgmMsg', 'Nama toko ' + x.name + ' dobel.'); names.add(k);
  }
  const cur = $('#hgToko').value, d = Object.assign({ id: 'hitung', tiktok: { stores: [] }, shopee: { stores: [] } }, hitData || {});
  d[hgPf] = { stores: hgDraft }; d.upd = Date.now(); hitData = d;
  if (!commit([['settings', 'set', hitData]])) return msg('#hgmMsg', 'Penyimpanan penuh.');
  hgmClose(); hgFillToko(cur);
};
