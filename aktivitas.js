/* PEMAKAIAN BACA FIREBASE (khusus Owner & Developer, di menu Profil).
   Pencatatan aktivitas karyawan (menit aktif per jam, posisi menu, kehadiran) SUDAH DIHAPUS: tidak ada lagi tulisan berkala ke koleksi "activity"
   dan tidak ada pemantau realtime-nya, supaya hemat kuota Firebase. Yang tersisa hanya kartu statistik baca per koleksi. */
(function () {
  'use strict';
  const DAY = 864e5;
  const boss = () => !!me && hasRole('Owner');
  const onPf = () => { const e = $('#pf'); return !!(e && e.classList.contains('on')) };

  const NFm = n => Number(n || 0).toLocaleString('id-ID');
  function renderLocal() { // hitungan baca di perangkat INI (tidak butuh server, jadi tetap tampil walau kuota habis)
    const el = $('#rdLocal'); if (!el) return;
    const c = RDL.c || {}, ks = Object.keys(c).sort((x, y) => c[y] - c[x]), tot = ks.reduce((a, k) => a + c[k], 0);
    el.innerHTML = `<b>Perangkat ini, hari ini: ${NFm(tot)} baca</b>` + (ks.length ? ' · ' + ks.map(k => `${esc(k)} ${NFm(c[k])}`).join(' · ') : ' · belum ada');
  }
  async function loadReads() {
    renderLocal();
    const box = $('#rdBody'); if (!box) return;
    if (!db) { box.innerHTML = '<div class="empty">Mode lokal: tidak ada statistik.</div>'; return }
    box.textContent = 'Memuat…';
    try {
      const day = $('#rdDay').value, s = await db.collection('readstat').doc(day).get(), d = s.exists ? s.data() : null;
      if (!d) { box.innerHTML = '<div class="empty">Belum ada data untuk hari ini. Statistik dikirim tiap 10 menit oleh perangkat yang sedang membuka web.</div>'; return }
      const c = d.c || {}, sz = d.sz || {}, u = d.u || {}, td = 'style="padding:4px 6px;border-bottom:1px solid rgba(128,128,128,.25)"';
      const rows = Object.keys(c).sort((x, y) => c[y] - c[x]).map(k => `<tr><td ${td}>${esc(k)}</td><td ${td} align="right"><b>${NFm(c[k])}</b></td><td ${td} align="right">${sz[k] != null ? NFm(sz[k]) : '-'}</td></tr>`).join('');
      const us = Object.keys(u).sort((x, y) => u[y] - u[x]).slice(0, 8).map(k => `${esc(k)}: ${NFm(u[k])}`).join(' · ');
      box.innerHTML = `<div class="aksum"><span class="tag">Total perkiraan ${NFm(d.t)} baca</span><span class="tag">Batas gratis 50.000/hari</span>${d.pf ? `<span class="tag">${NFm(d.pf)} sesi tanpa cache lokal</span>` : ''}</div>
        <div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:.9rem"><thead><tr><th ${td} align="left">Koleksi</th><th ${td} align="right">Baca (perkiraan)</th><th ${td} align="right">Isi koleksi (dokumen)</th></tr></thead><tbody>${rows}</tbody></table></div>
        ${us ? `<p class="hint">Per akun (perkiraan): ${us}</p>` : ''}`;
    } catch (e) { box.innerHTML = '<div class="empty">Gagal memuat statistik: ' + esc(e.code || e.message || e) + '</div>' }
  }
  function mountReads(after) {
    if ($('#rdCard')) return;
    const el = document.createElement('div'); el.className = 'card'; el.id = 'rdCard';
    const off = winOff();
    el.innerHTML = `<div class="aktop"><div><h3>Pemakaian Baca Firebase</h3><p class="hint">Perkiraan dokumen yang dibaca dari server per koleksi (gabungan semua perangkat). Dipakai untuk mencari menu yang boros kuota.</p></div>
      <select id="rdDay" aria-label="Pilih hari"><option value="${dayWIB(Date.now())}">Hari ini</option><option value="${dayWIB(Date.now() - DAY)}">Kemarin</option></select></div>
      <p class="hint" id="rdLocal" style="margin:4px 0 8px"></p>
      <div id="rdBody"></div>
      <p class="hint" style="margin-top:8px">Penyimpanan lokal perangkat ini: <b>${lsPct()}%</b> terpakai${lsPct() >= 85 ? ' (hampir penuh: hapus data situs bila aplikasi sering macet)' : ''}.</p>
      <div class="row" style="margin-top:10px;gap:8px;flex-wrap:wrap"><button type="button" class="btn" id="rdReload">Muat ulang statistik</button><button type="button" class="btn" id="rdWin">${off ? 'Semua data lama dimuat di perangkat ini (otomatis kembali dibatasi dalam 2 jam). Klik untuk membatasi sekarang' : 'Data dibatasi (Picker 4 bulan, Packing & COD Gagal 2 bulan). Klik untuk memuat semua data lama selama 2 jam di perangkat ini'}</button></div>`;
    after.after(el);
    $('#rdDay').onchange = loadReads; $('#rdReload').onclick = loadReads;
    $('#rdWin').onclick = () => { try { localStorage.setItem('pp_winoff', off ? '0' : String(Date.now())) } catch (e) { } location.reload() };
    loadReads();
  }


  function mount() {
    const pf = $('#pf'), ak = $('#akCard'); if (ak) ak.remove(); // sisa kartu aktivitas versi lama
    if (!boss()) { const c = $('#rdCard'); if (c) c.remove(); return }
    if (pf && pf.firstElementChild) mountReads(pf.firstElementChild);
  }

  const _go = window.go;
  window.go = function (t) { _go(t); if (onPf()) mount() };
  const _rw = window.renderWho;
  window.renderWho = function () { _rw.apply(this, arguments); try { if (!me) { const c = $('#rdCard'); if (c) c.remove() } else if (onPf()) mount() } catch (e) { console.error('pemakaian', e) } };
  if (onPf()) mount();
})();