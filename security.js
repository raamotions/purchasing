/* SECURITY: izin keluar kantor karyawan.
   - Kotak per karyawan: abu-abu = di dalam kantor, hijau = izin keluar (countdown HH:MM:SS), merah = telat (hitung naik).
   - Klik kotak abu-abu -> isi timer (menit) + alasan (opsional) -> OK. Klik kotak hijau/merah -> "Apakah si ... sudah kembali?" -> Sudah = masuk data di bawah.
   - Kotak (+) menambah karyawan. Filter: nama karyawan + tanggal dari / sampai (menghitung berapa kali izin).
   - Waktu Izin yang dicatat = waktu BERJALAN sejak izin sampai kembali (timer 10 menit, kembali setelah 2 menit -> 00:02:00);
     bila kembali melewati waktu, tetap tampil waktu berjalan + keterangan "Telat HH:MM:SS" berwarna merah. Waktu yang diberi (plan) & sisa tetap tersimpan di datanya.
   - Tombol Hapus (rekap izin & karyawan) hanya terlihat oleh Owner & Developer.
   - Data: koleksi Firestore "secemp" (karyawan + status izin yang sedang berjalan, dibagi ke semua perangkat) dan "seclog" (rekap izin).
     Mode lokal: localStorage "pp_secemp" / "pp_seclog". */
let secEmp = [], secLog = []; // diisi listener Firestore (lazyOn di script.js) atau localStorage (mode lokal)
(function () {
  'use strict';
  const KE = 'pp_secemp', KL = 'pp_seclog';
  const SF = ['#sqQ', '#sqFrom', '#sqTo'];
  let cur = null, tick = 0; // cur = karyawan yang sedang dibuka di popup
  const $s = id => document.getElementById(id);
  const onSq = () => { const e = $s('sq'); return !!(e && e.classList.contains('on')) };

  function loadLocal() { if (db) return; secEmp = store.get(KE, []); secLog = store.get(KL, []) }
  function save(c, obj) { if (db) return commit([[c, 'set', obj]]); return store.set(c === 'secemp' ? KE : KL, c === 'secemp' ? secEmp : secLog) }
  function drop(c, id) { if (db) return commit([[c, 'del', id]]); return store.set(c === 'secemp' ? KE : KL, c === 'secemp' ? secEmp : secLog) }

  /* ---------- format waktu ---------- */
  const p2 = n => String(n).padStart(2, '0');
  const hms = s => { s = Math.max(0, Math.floor(s)); return p2(Math.floor(s / 3600)) + ':' + p2(Math.floor(s % 3600 / 60)) + ':' + p2(s % 60) };
  // diff (ms) = sisa waktu; > 0 masih ada sisa, < 0 sudah telat
  const diffOf = o => o.at + o.secs * 1000 - Date.now();
  const lateS = d => Math.floor(-d / 1000);          // detik telat (>= 1 baru dianggap telat)
  const stateOf = o => { if (!o) return 'in'; return lateS(diffOf(o)) >= 1 ? 'late' : 'out' };
  const cdText = o => { const d = diffOf(o); return d > 0 ? hms(Math.ceil(d / 1000)) : lateS(d) >= 1 ? '+' + hms(lateS(d)) : '00:00:00' };

  /* ---------- kotak karyawan ---------- */
  const boxHtml = e => {
    const st = stateOf(e.out);
    if (st === 'in') return `<button type="button" class="sq-box in" data-sqe="${esc(e.id)}"><b class="sq-nm">${esc(e.name)}</b><span class="sq-st">Di kantor</span></button>`;
    return `<button type="button" class="sq-box ${st}" data-sqe="${esc(e.id)}"><b class="sq-nm">${esc(e.name)}</b><span class="sq-cd" data-sqcd="${esc(e.id)}">${cdText(e.out)}</span><span class="sq-st">${st === 'late' ? 'Telat, belum kembali' : 'Sedang izin keluar'}</span>${e.out.reason ? `<small class="sq-rs">${esc(e.out.reason)}</small>` : ''}</button>`;
  };
  function renderGrid() {
    const g = $s('sqGrid'); if (!g) return;
    const list = secEmp.slice().sort((a, b) => (a.name || '').localeCompare(b.name || '', 'id', { numeric: true }));
    g.innerHTML = list.map(boxHtml).join('') + `<button type="button" class="sq-box sq-add" id="sqAdd" aria-label="Tambah karyawan" title="Tambah karyawan">+</button>`;
    const n = list.filter(e => e.out).length;
    const inf = $s('sqInfo'); if (inf) inf.textContent = list.length ? `${list.length} karyawan · ${list.length - n} di kantor · ${n} izin keluar` : 'Belum ada karyawan. Klik kotak + untuk menambah.';
  }
  // countdown berjalan: hanya mengubah teks (popup & isian tidak ikut tergambar ulang)
  function tickOnce() {
    if (!onSq()) return;
    let changed = false;
    secEmp.forEach(e => {
      if (!e.out) return;
      const b = document.querySelector(`[data-sqe="${CSS.escape(e.id)}"]`); if (!b) return;
      const st = stateOf(e.out);
      if (!b.classList.contains(st)) changed = true; // beralih hijau -> merah
      const c = b.querySelector('[data-sqcd]'); if (c) c.textContent = cdText(e.out);
    });
    if (changed) renderGrid();
  }
  function startTick() { if (tick) return; tick = setInterval(tickOnce, 1000) }

  /* ---------- tabel data izin ---------- */
  // waktu BERJALAN (bukan sisa): data baru punya 'used'; data lama dihitung dari plan - sisa (atau plan + telat)
  const usedS = r => r.used != null ? r.used : (r.late ? (r.plan || 0) + (r.lateS || 0) : Math.max(0, (r.plan || 0) - (r.remS || 0)));
  const wait = r => hms(usedS(r)) + (r.late ? `<div><b class="sq-late">Telat ${hms(r.lateS)}</b></div>` : '');
  const canDel = () => !!me && hasRole('Owner'); // hapus rekap izin: Owner & Dev (tercatat di History, bisa dipulihkan)
  const tbl = list => { const dl = canDel(); return `<div class="tw"><table style="min-width:560px"><thead><tr><th style="width:60px">No.</th><th>Nama Karyawan</th><th>Waktu Izin</th><th>Alasan</th>${dl ? '<th style="width:90px"></th>' : ''}</tr></thead><tbody>${list.map((r, i) =>
    `<tr><td>${i + 1}</td><td><b>${esc(r.name)}</b><div class="tm">${hm(r.at)} – ${hm(r.ts)}</div></td><td>${wait(r)}</td><td>${r.reason ? esc(r.reason) : '<span class="tm">-</span>'}</td>${dl ? `<td class="nw"><button type="button" class="btn ghost sm sq-del" data-sqdel="${esc(r.id)}">Hapus</button></td>` : ''}</tr>`).join('')}</tbody></table></div>` };
  function filtered() {
    const q = $s('sqQ').value.trim().toLowerCase(), f = $s('sqFrom').value, t = $s('sqTo').value;
    return secLog.filter(r => (!q || (r.name || '').toLowerCase().includes(q)) && (!f || dayWIB(r.ts) >= f) && (!t || dayWIB(r.ts) <= t)).sort((a, b) => b.ts - a.ts);
  }
  const sqOpen = {};
  function renderLog() {
    const el = $s('sqGrp'); if (!el) return;
    const all = filtered(), today = dayWIB(Date.now()), filt = SF.some(x => $s(x.slice(1)).value);
    const tr = all.filter(r => dayWIB(r.ts) === today), hr = all.filter(r => dayWIB(r.ts) !== today), g = {};
    hr.forEach(r => { const d = dayWIB(r.ts), y = d.slice(0, 4), m = d.slice(5, 7); ((g[y] = g[y] || {})[m] = g[y][m] || []).push(r) });
    const isOpen = (k, dflt) => k in sqOpen ? sqOpen[k] : (filt || dflt);
    const late = all.filter(r => r.late).length;
    let html = sumBar([stag('Total izin', NF(all.length) + '×'), stag('Telat', NF(late) + '×', late ? 'del' : ''), $s('sqQ').value.trim() ? stag('Karyawan', esc($s('sqQ').value.trim().toUpperCase())) : '']) +
      '<div class="dayh">Hari ini <span class="tag">' + tr.length + ' data</span></div>' + (tr.length ? tbl(tr) : '<div class="empty">Belum ada izin keluar yang tercatat hari ini.</div>');
    if (hr.length) {
      html += '<div class="dayh" style="margin-top:24px">Riwayat <span class="tag">' + hr.length + ' data</span></div>' + Object.keys(g).sort().reverse().map(y => {
        const ms = Object.keys(g[y]).sort().reverse(), cnt = ms.reduce((s, m) => s + g[y][m].length, 0), ky = 'sy' + y;
        return `<details class="yr" data-k="${ky}" ${isOpen(ky, y === today.slice(0, 4)) ? 'open' : ''}><summary>${y} <span class="tag">${cnt} data</span></summary>` +
          ms.map(m => { const km = 'sm' + y + m; return `<details class="mo" data-k="${km}" ${isOpen(km, false) ? 'open' : ''}><summary>${BLN[+m - 1]} ${y} <span class="tag">${g[y][m].length} data</span></summary>${dayBlocks(g[y][m], dayWIB, 'sd', isOpen, d => false, tbl)}</details>` }).join('') + '</details>';
      }).join('');
    }
    el.innerHTML = html;
  }
  window.renderSq = function () { loadLocal(); renderGrid(); renderLog(); startTick() };

  /* ---------- popup ---------- */
  const open = id => { $s(id).hidden = false };
  const close = id => { $s(id).hidden = true };
  function openOut(e) { // karyawan di kantor -> izin keluar
    cur = e.id; $s('sqoDel').hidden = !canDel(); $s('sqoTitle').textContent = e.name; $s('sqoMin').value = ''; $s('sqoWhy').value = ''; msg('#sqoMsg', ''); open('sqomdl'); setTimeout(() => $s('sqoMin').focus(), 50);
  }
  function openBack(e) { // karyawan sedang izin -> sudah kembali?
    cur = e.id; $s('sqbText').textContent = 'Apakah si ' + e.name + ' sudah kembali?'; open('sqbmdl');
  }
  function doOut() {
    const e = secEmp.find(x => x.id === cur); if (!e || e.out) return close('sqomdl');
    const mnt = parseInt($s('sqoMin').value, 10);
    if (!(mnt > 0) || mnt > 1440) return msg('#sqoMsg', 'Isi timer dalam menit (1 - 1440).');
    e.out = { at: Date.now(), secs: mnt * 60, reason: $s('sqoWhy').value.trim(), by: me ? me.name : '' };
    save('secemp', e); close('sqomdl'); renderGrid(); toast(e.name + ' izin keluar ' + mnt + ' menit.');
  }
  function doBack() {
    const e = secEmp.find(x => x.id === cur); if (!e || !e.out) return close('sqbmdl');
    const o = e.out, now = Date.now(), d = o.at + o.secs * 1000 - now, ls = lateS(d), late = ls >= 1;
    const rec = { id: uid(), eid: e.id, name: e.name, at: o.at, ts: now, plan: o.secs, used: Math.round((now - o.at) / 1000), late, lateS: late ? ls : 0, remS: late ? 0 : Math.max(0, Math.ceil(d / 1000)), reason: o.reason || '', by: o.by || '', backBy: me ? me.name : '' };
    secLog.unshift(rec); e.out = null;
    if (db) commit([['seclog', 'set', rec], ['secemp', 'set', e]]); else { save('seclog', rec); save('secemp', e) }
    close('sqbmdl'); renderGrid(); renderLog(); toast(e.name + ' sudah kembali' + (late ? ' (telat ' + hms(ls) + ').' : '.'));
  }
  function doAdd() {
    const nm = UN($s('sqaName').value); if (!nm) return msg('#sqaMsg', 'Isi nama karyawan.');
    if (secEmp.some(x => (x.name || '') === nm)) return msg('#sqaMsg', 'Nama itu sudah ada.');
    const e = { id: uid(), name: nm, ts: Date.now(), out: null };
    secEmp.push(e); save('secemp', e); close('samdl'); renderGrid();
  }
  function doDel() {
    if (!canDel()) return;
    const e = secEmp.find(x => x.id === cur); if (!e) return;
    close('sqomdl');
    askYN('Hapus karyawan ' + e.name + ' dari daftar Security? Rekap izin yang sudah tercatat tetap ada.', () => { secEmp = secEmp.filter(x => x.id !== e.id); drop('secemp', e.id); renderGrid() });
  }

  /* ---------- event ---------- */
  $s('sqGrid').addEventListener('click', ev => {
    if (ev.target.closest('#sqAdd')) { $s('sqaName').value = ''; msg('#sqaMsg', ''); open('samdl'); setTimeout(() => $s('sqaName').focus(), 50); return }
    const b = ev.target.closest('[data-sqe]'); if (!b) return;
    const e = secEmp.find(x => x.id === b.dataset.sqe); if (!e) return;
    e.out ? openBack(e) : openOut(e);
  });
  $s('sqoOk').onclick = doOut; $s('sqoNo').onclick = () => close('sqomdl'); $s('sqoDel').onclick = doDel;
  $s('sqoMin').addEventListener('keydown', ev => { if (ev.key === 'Enter') doOut() });
  $s('sqoWhy').addEventListener('keydown', ev => { if (ev.key === 'Enter') doOut() });
  $s('sqbYes').onclick = doBack; $s('sqbNo').onclick = () => close('sqbmdl');
  $s('sqaOk').onclick = doAdd; $s('sqaNo').onclick = () => close('samdl');
  $s('sqaName').addEventListener('keydown', ev => { if (ev.key === 'Enter') doAdd() });
  $s('sqGrp').addEventListener('click', ev => {
    const s = ev.target.closest('summary'); if (s) { const d = s.parentElement; sqOpen[d.dataset.k] = !d.open; return }
    const b = ev.target.closest('[data-sqdel]'); if (!b || !canDel()) return;
    const r = secLog.find(x => x.id === b.dataset.sqdel); if (!r) return;
    askYN('Hapus izin ' + r.name + ' (' + fmt(r.ts) + ' ' + hm(r.at) + ' – ' + hm(r.ts) + ')? Data masuk menu History dan bisa dipulihkan dari sana.', () => {
      const ops = [logH('SECURITY', 'hapus', r.name + ' · izin keluar ' + fmt(r.ts) + ' ' + hm(r.at) + ' – ' + hm(r.ts) + (' · lama ' + hms(usedS(r)) + (r.late ? ' · telat ' + hms(r.lateS) : '')) + (r.reason ? ' · ' + r.reason : ''), [{ c: 'seclog', b: r, a: null }])];
      secLog = secLog.filter(x => x.id !== r.id);
      if (db) commit(ops.concat([['seclog', 'del', r.id]])); else { commit(ops); store.set(KL, secLog) }
      renderLog(); toast('Data izin ' + r.name + ' dihapus.');
    });
  });
  SF.forEach(x => { const el = $s(x.slice(1)); el.addEventListener('input', renderLog); el.addEventListener('change', renderLog) });
  $s('sqReset').onclick = () => { SF.forEach(x => $s(x.slice(1)).value = ''); renderLog() };
  // daftar nama untuk saran pencarian
  const dl = $s('sqNames'); const upd = () => { dl.innerHTML = secEmp.map(e => `<option value="${esc(e.name)}">`).join('') };
  $s('sqQ').addEventListener('focus', upd);
})();