/* HISTORY: gabungan menu Download + Riwayat dalam satu daftar.
   - Baris "Download"  = setiap Export Excel / PDF (koleksi downloads), bisa Edit waktu / Hapus.
   - Baris "Diedit / Dihapus" = riwayat perubahan & penghapusan (koleksi hlog), bisa Dipulihkan / Hapus.
   Memakai ulang semua fungsi lama (restoreH, purgeH, openLEdit, kode 6 digit, export Excel / PDF). */
(function () {
  'use strict';
  TT.hs = ['History', 'Riwayat download, perubahan, dan penghapusan data dalam satu daftar'];
  const HF = ['#hsFromD', '#hsFromT', '#hsToD', '#hsToT', '#hsMenu', '#hsAct', '#hsTh', '#hsSrc', '#hsAdm', '#hsFmt', '#hsSt', '#hsQ'];
  const FORM = { PENGAJUAN: 'Pengajuan', PURCHASE: 'Purchase', BANDING: 'Laporan Retur' };
  const onHs = () => { const e = $('#hs'); return !!(e && e.classList.contains('on')) };

  function entries() {
    const d = downloads.filter(mine).map(r => ({ k: 'dl', id: r.id, ts: r.ts, menu: 'DOWNLOAD', act: 'download', adm: r.adm, th: r.th, src: r.src, fmt: r.fmt, r,
      text: [r.fname, FORM[r.form] || r.form, r.fmt, r.src].join(' ') }));
    const h = hlog.filter(mine).map(x => ({ k: 'h', id: x.id, ts: x.ts, menu: x.menu, act: x.act, adm: x.adm, th: x.th, r: x, text: (x.label || '') + ' ' + (x.diff || '') }));
    return d.concat(h);
  }
  function hsFiltered() {
    const f = dtv(dtVal('#hsFrom')), t = dtv(dtVal('#hsTo', true), true), m = $('#hsMenu').value, a = $('#hsAct').value, th = $('#hsTh').value, s = $('#hsSrc').value,
      am = admF('#hsAdm'), fm = $('#hsFmt').value, st = $('#hsSt').value, q = $('#hsQ').value.trim().toLowerCase();
    return entries().filter(e => (f === null || e.ts >= f) && (t === null || e.ts <= t) && (!m || e.menu === m) && (!a || e.act === a) && (!th || e.th === th)
      && (!s || (e.k === 'dl' && e.src === s)) && (!am || (e.adm || '') === am) && (!fm || (e.k === 'dl' && e.fmt === fm))
      && (!st || (e.k === 'h' && (st === 'pulih' ? !!e.r.rest : !e.r.rest))) && (!q || e.text.toLowerCase().includes(q))).sort((x, y) => y.ts - x.ts);
  }
  // Export Excel / PDF memakai logika Download yang sudah ada, hanya untuk baris Download sesuai filter History
  window.dlFiltered = () => hsFiltered().filter(e => e.k === 'dl').map(e => e.r);

  const row = (e, i) => {
    const w = `<td>${i + 1}</td><td>${fmt(e.ts)}${tm(e.ts)}</td>`;
    if (e.k === 'dl') {
      const r = e.r;
      return `<tr>${w}<td><span class="tag">DOWNLOAD</span></td><td><span class="tag in">Download</span></td><td>${esc(r.adm || '-')}</td>
  <td><b>${esc(r.fname)}</b><div class="tm">${esc(FORM[r.form] || r.form || '')} · ${esc(r.fmt)} · Asal: ${esc(r.src || '-')}</div></td><td>-</td>
  <td class="nw"><button class="btn ghost sm" data-dledit="${r.id}">Edit</button> <button class="btn ghost sm" data-dldel="${r.id}">Hapus</button></td></tr>`;
    }
    const h = e.r;
    return `<tr>${w}<td><span class="tag">${esc(h.menu)}</span></td><td><span class="tag ${h.act === 'hapus' ? 'del' : 'ed'}">${h.act === 'hapus' ? 'Dihapus' : 'Diedit'}</span></td><td>${esc(h.adm || '-')}</td>
  <td><b>${esc(h.label)}</b>${h.diff ? '<div class="tm">' + esc(h.diff) + '</div>' : ''}</td><td>${h.rest ? '<span class="tag">Dipulihkan ' + fmt(h.rest) + '</span>' : '-'}</td>
  <td class="nw">${h.rest ? '' : `<button class="btn ghost sm" data-rwrest="${h.id}">Pulihkan</button> `}<button class="btn ghost sm" data-rwdel="${h.id}">Hapus</button></td></tr>`;
  };
  const tbl = list => `<div class="tw"><table><thead><tr><th>No</th><th>Waktu</th><th>Menu</th><th>Aksi</th><th>Admin</th><th>Rincian</th><th>Status</th><th></th></tr></thead><tbody>${list.map(row).join('')}</tbody></table></div>`;

  function renderHs() {
    const el = $('#hsGrp'); if (!el) return;
    const all = hsFiltered(), today = dayWIB(Date.now()), filt = HF.some(x => $(x).value);
    const tr = all.filter(r => dayWIB(r.ts) === today), hr = all.filter(r => dayWIB(r.ts) !== today), g = {};
    hr.forEach(r => { const d = dayWIB(r.ts), y = d.slice(0, 4), m = d.slice(5, 7); ((g[y] = g[y] || {})[m] = g[y][m] || []).push(r) });
    const isOpen = (k, dflt) => k in openState ? openState[k] : (filt || dflt);
    const n = a => all.filter(e => e.act === a).length;
    let html = sumBar([stag('Total data', NF(all.length)), stag('Download', NF(n('download'))), stag('Diedit', NF(n('edit'))), stag('Dihapus', NF(n('hapus')))]) +
      '<div class="dayh">Hari ini <span class="tag">' + tr.length + ' data</span></div>' + (tr.length ? tbl(tr) : '<div class="empty">Belum ada aktivitas hari ini.</div>');
    if (hr.length) {
      html += '<div class="dayh" style="margin-top:24px">Riwayat <span class="tag">' + hr.length + ' data</span></div>' + Object.keys(g).sort().reverse().map(y => {
        const ms = Object.keys(g[y]).sort().reverse(), cnt = ms.reduce((s, m) => s + g[y][m].length, 0), ky = 'hy' + y;
        return `<details class="yr" data-k="${ky}" ${isOpen(ky, y === today.slice(0, 4)) ? 'open' : ''}><summary>${y} <span class="tag">${cnt} data</span></summary>` +
          ms.map(m => { const km = 'hm' + y + m; return `<details class="mo" data-k="${km}" ${isOpen(km, false) ? 'open' : ''}><summary>${BLN[+m - 1]} ${y} <span class="tag">${g[y][m].length} data</span></summary>${dayBlocks(g[y][m], dayWIB, 'hd', isOpen, d => false, tbl)}</details>` }).join('') + '</details>';
      }).join('');
    }
    el.innerHTML = html;
  }

  /* ---------- aksi di daftar (sama seperti menu Download & Riwayat lama) ---------- */
  $('#hsGrp').addEventListener('click', e => {
    const s = e.target.closest('summary'); if (s) { const d = s.parentElement; openState[d.dataset.k] = !d.open; return }
    const ed = e.target.closest('[data-dledit]'); if (ed) return openLEdit(ed.dataset.dledit);
    const dd = e.target.closest('[data-dldel]');
    if (dd) {
      const r = downloads.find(x => x.id === dd.dataset.dldel); if (!r) return;
      dDel = r.id; $('#dInfo').textContent = r.fname; $('#dCode').value = ''; msg('#dMsg', ''); $('#dmdl').hidden = false; $('#dCode').focus(); return;
    }
    const rs = e.target.closest('[data-rwrest]'), rd = e.target.closest('[data-rwdel]');
    const h = hlog.find(x => x.id === (rs ? rs.dataset.rwrest : rd && rd.dataset.rwdel)); if (!h) return;
    if (rs) askCode('Pulihkan data', (h.act === 'hapus' ? 'Data yang dihapus akan dikembalikan: ' : 'Data dikembalikan ke kondisi sebelum diedit (perubahan setelahnya tertimpa): ') + h.label, () => restoreH(h.id));
    if (rd) askCode('Hapus riwayat', 'Riwayat ini dihapus permanen dan tidak bisa dipulihkan lagi: ' + h.label, () => purgeH(h.id));
  });
  HF.forEach(x => { $(x).addEventListener('input', renderHs); $(x).addEventListener('change', renderHs) });
  $('#hsReset').onclick = () => { HF.forEach(x => $(x).value = ''); renderHs() };
  $('#hsXls').onclick = () => $('#dlXls').click();
  $('#hsPdf').onclick = () => $('#dlPdf').click();

  /* ---------- sambungan ke aplikasi utama ---------- */
  const wrap = (name, after) => { const o = window[name]; window[name] = function () { const r = o.apply(this, arguments); try { after() } catch (e) { console.error(name, e) } return r } };
  ['renderDl', 'renderRw', 'refresh'].forEach(n => wrap(n, () => { if (onHs()) renderHs() }));
  const _go = window.go;
  window.go = function (t) {
    if (t === 'dl') t = 'hs';
    else if (t === 'rw') { const m = $('#rwMenu').value; HF.forEach(x => $(x).value = ''); $('#hsMenu').value = m; t = 'hs' } // tombol "Riwayat" di Pengajuan / Purchase / Retur
    _go(t); if (t === 'hs') renderHs();
  };
})();
