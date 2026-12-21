/* AKTIVITAS KARYAWAN.
   - Setiap akun yang login mencatat menit aktif per jam (web terlihat di layar DAN disentuh / diketik dalam 2 menit terakhir).
   - Disimpan di koleksi "activity", satu dokumen per akun, dikirim paling sering 1x per menit dan hanya saat aktif (hemat kuota).
   - Posisi: menu / fitur / alat yang sedang dibuka tiap akun (mis. Retur › COD Gagal · Kamera scan aktif) ikut tercatat dan tampil di bawah label "Sedang on".
   - Kartu "Karyawan & Aktivitas" di menu Profil hanya untuk Owner & Developer, diperbarui realtime. */
(function () {
  'use strict';
  // dijarangkan agar hemat kuota TULIS Firebase (sebelumnya SEND 1 menit, BEAT 2 menit -> ribuan tulisan per hari)
  const IDLE = 2 * 60000, SEND = 5 * 60000, BEAT = 4 * 60000, GONE = 9.5 * 60000, KEEP = 7, COL = 'activity', LKEY = 'pp_activity';
  const HOUR = 36e5, DAY = 864e5;
  const hourWIB = t => new Date(t + 7 * HOUR).getUTCHours();
  const hh = h => String(h).padStart(2, '0');
  const jam = t => { const d = new Date(t + 7 * HOUR); return hh(d.getUTCHours()) + ':' + hh(d.getUTCMinutes()) };

  /* ---------- kehadiran: web sedang terbuka di layar atau tidak (dicatat per perangkat) ---------- */
  let devId = '';
  try { devId = localStorage.getItem('pp_dev') || ''; if (!devId) localStorage.setItem('pp_dev', devId = 'd' + Math.random().toString(36).slice(2, 10)) } catch (e) { devId = 'd' + Math.random().toString(36).slice(2, 10) }
  let beatUser = '', lastBeat = 0;

  /* ---------- posisi: sedang di menu / fitur / alat apa ---------- */
  const txt = el => el ? el.textContent.replace(/[▾\s]+/g, ' ').trim() : '';
  const shown = el => !!el && !el.hidden && !el.closest('[hidden]');
  function place() {
    try {
      const sec = document.querySelector('.sec.on'); if (!sec) return null;
      const t = sec.id, nb = document.querySelector('nav button[data-t="' + t + '"]');
      let item = ''; try { item = TT[t][0] } catch (e) { } // TT = const di script.js (bukan properti window)
      item = item || txt(nb) || t;
      let grp = ''; document.querySelectorAll('.ng').forEach(g => { if (g.dataset.p.split(',').includes(t)) grp = txt(g.firstElementChild) });
      const more = [];
      if (t === 'cf') { let tab = ''; try { tab = cfTab } catch (e) { } if (tab) more.push('Tab ' + tab); if (shown(document.getElementById('cfVid'))) more.push('Kamera scan retur aktif') }
      if (t === 'gs' || t === 'pk') { try { more.push('Folder ' + gsTabOf(t)) } catch (e) { } }
      if (t === 'scn' && shown(document.getElementById('snCamBox'))) more.push('Kamera scan aktif');
      if (t === 'hg') { const b = document.querySelector('#hgTabs .on'); if (b) more.push('Platform ' + txt(b)) }
      const m = Array.from(document.querySelectorAll('.modal')).filter(x => !x.hidden && x.id !== 'lmdl').pop();
      if (m) { const h = txt(m.querySelector('h3')); if (h) more.push('Membuka ' + h) }
      return { m: grp || item, f: item, t: more.join(' · '), s: (grp ? grp + ' › ' : '') + item + (more.length ? ' · ' + more.join(' · ') : '') };
    } catch (e) { return null }
  }
  const wpatch = (w, now) => ({ where: w.s, wm: w.m, wf: w.f, wt: w.t, whereAt: now });
  let wherePut = '', whereT = 0;
  function sendWhere(force) {
    if (!me || document.hidden) return;
    const w = place(); if (!w || (w.s === wherePut && !force)) return;
    wherePut = w.s; const u = me.username, now = Date.now(), patch = Object.assign({ u }, wpatch(w, now));
    if (db) db.collection(COL).doc(u).set(patch, { merge: true }).catch(e => console.warn('aktivitas', e));
    else { const all = store.get(LKEY, {}), cur = all[u] || { u, days: {} }; Object.assign(cur, patch); all[u] = cur; store.set(LKEY, all) }
  }
  let whereAt = 0;
  const whereSoon = () => { clearTimeout(whereT); whereT = setTimeout(() => { whereAt = Date.now(); sendWhere(false) }, Math.max(1500, 90000 - (Date.now() - whereAt))) }; // paling sering 1x per 90 detik agar hemat tulis
  new MutationObserver(whereSoon).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['hidden'] });
  document.addEventListener('click', e => { if (e.target.closest('.cftab,[data-hgpf],nav button,[data-sjg]')) whereSoon() }, true);
  function hadir(u, on) {
    const now = Date.now(); beatUser = on ? u : ''; lastBeat = on ? now : 0;
    const patch = { u, seen: now };
    if (on) { const w = place(); if (w) { Object.assign(patch, wpatch(w, now)); wherePut = w.s } }
    if (db) {
      patch.dev = { [devId]: on ? now : firebase.firestore.FieldValue.delete() };
      db.collection(COL).doc(u).set(patch, { merge: true }).catch(e => console.warn('aktivitas', e));
    } else {
      const all = store.get(LKEY, {}), cur = all[u] || { u, days: {} };
      cur.seen = now; cur.dev = cur.dev || {}; if (on) cur.dev[devId] = now; else delete cur.dev[devId];
      all[u] = cur; store.set(LKEY, all);
    }
  }
  const isOn = d => Object.values(d.dev || {}).some(t => Date.now() - t < GONE);
  function beat() {
    if (beatUser && (!me || me.username !== beatUser)) hadir(beatUser, false); // keluar / ganti akun
    if (me && !document.hidden && (beatUser !== me.username || Date.now() - lastBeat >= BEAT)) hadir(me.username, true);
  }
  // (tidak lagi menulis "offline" saat tab ditutup / pindah: status otomatis hilang sendiri setelah GONE, jadi hemat tulis)

  /* ---------- pencatatan ---------- */
  let lastInput = Date.now(), pend = {}, lastSend = 0, openAt = Date.now(), sentOpen = '';
  ['pointerdown', 'keydown', 'touchstart', 'wheel', 'scroll', 'input'].forEach(ev => addEventListener(ev, () => { lastInput = Date.now() }, { capture: true, passive: true }));

  function tick() {
    beat();
    if (!me || document.hidden) return;
    const now = Date.now();
    if (now - lastInput < IDLE) {
      // satu menit hanya dihitung sekali, walau web dibuka di beberapa tab
      const key = 'pp_actm_' + me.username, min = String(Math.floor(now / 60000));
      let seen = null; try { seen = localStorage.getItem(key); if (seen !== min) localStorage.setItem(key, min) } catch (e) { }
      if (seen !== min) {
        const k = me.username + '|' + dayWIB(now) + '|h' + hh(hourWIB(now));
        pend[k] = (pend[k] || 0) + 1;
      }
    }
    if (sentOpen !== me.username || (Object.keys(pend).length && now - lastSend >= SEND)) flush();
  }

  function flush() {
    if (!me) return;
    const u = me.username, now = Date.now(), opening = sentOpen !== u;
    const mine = Object.keys(pend).filter(k => k.startsWith(u + '|'));
    const days = {};
    mine.forEach(k => { const [, d, h] = k.split('|'); (days[d] = days[d] || {})[h] = pend[k]; delete pend[k] });
    const doc = { u, last: now };
    if (opening) doc.open = openAt;
    sentOpen = u; lastSend = now;
    if (db) {
      const FV = firebase.firestore.FieldValue;
      Object.values(days).forEach(o => Object.keys(o).forEach(h => o[h] = FV.increment(o[h])));
      if (opening) for (let i = KEEP; i < KEEP + 14; i++) days[dayWIB(now - i * DAY)] = FV.delete(); // buang data lebih dari 7 hari
      if (Object.keys(days).length) doc.days = days;
      db.collection(COL).doc(u).set(doc, { merge: true }).catch(e => console.warn('aktivitas', e));
    } else {
      const all = store.get(LKEY, {}), cur = all[u] || { u, days: {} };
      Object.assign(cur, doc);
      Object.entries(days).forEach(([d, o]) => Object.entries(o).forEach(([h, n]) => { const x = cur.days[d] = cur.days[d] || {}; x[h] = (x[h] || 0) + n }));
      Object.keys(cur.days).filter(d => d < dayWIB(now - (KEEP - 1) * DAY)).forEach(d => delete cur.days[d]);
      all[u] = cur; store.set(LKEY, all);
    }
  }
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenAt = Date.now(); if (Object.keys(pend).length && Date.now() - lastSend >= 60000) flush() }
    else { // pindah tab sebentar tidak dianggap "membuka ulang" (menghindari tulisan berulang)
      const away = Date.now() - hiddenAt; lastInput = Date.now();
      if (hiddenAt && away > 10 * 60000) { openAt = Date.now(); sentOpen = ''; wherePut = '' }
      tick();
    }
  });
  setInterval(tick, 5000); setTimeout(tick, 1500);

  /* ---------- tampilan untuk Owner & Developer ---------- */
  let data = {}, unsub = null, err = '', selDay = '', pick = {}, wh = {};
  const boss = () => !!me && hasRole('Owner');
  const onPf = () => { const e = $('#pf'); return !!(e && e.classList.contains('on')) };

  function listen() {
    if (!db) { data = store.get(LKEY, {}); return }
    if (unsub) return;
    unsub = db.collection(COL).onSnapshot(s => { if (window.rdAdd && !s.metadata.fromCache) rdAdd('activity', s.docChanges().length, s.size); data = {}; s.docs.forEach(d => data[d.id] = d.data()); err = ''; draw() },
      e => { err = 'Data aktivitas tidak bisa dibaca. Periksa Rules Firestore: koleksi "activity" harus diizinkan. (' + (e.code || e.message) + ')'; unsub = null; draw() });
  }
  function stopListen() { if (unsub) { unsub(); unsub = null } }

  const ago = t => {
    const m = Math.floor((Date.now() - t) / 60000);
    return m < 1 ? 'baru saja' : m < 60 ? m + ' menit lalu' : m < 1440 ? Math.floor(m / 60) + ' jam lalu' : Math.floor(m / 1440) + ' hari lalu';
  };
  const when = t => t ? `${fmt(t)} ${jam(t)} <small>(${ago(t)})</small>` : '<small>Belum pernah tercatat</small>';
  const dur = m => m >= 60 ? Math.floor(m / 60) + ' j ' + (m % 60) + ' m' : m + ' mnt';

  function where(d) {
    if (!d.wm) return `<div class="akwh">${d.where ? '📍 ' + esc(d.where) : 'Posisi belum tercatat (menunggu karyawan pindah menu atau membuka ulang web).'}</div>`;
    const row = (k, v) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`;
    return `<dl class="akwh akwl">${row('Menu', d.wm)}${row('Fitur', d.wf || '-')}${row('Tools', d.wt || 'Tidak ada tools aktif')}${d.whereAt ? `<div><dt>Sejak</dt><dd>${jam(d.whereAt)} <small>(${ago(d.whereAt)})</small></dd></div>` : ''}</dl>`;
  }

  function card(a) {
    const d = data[a.username] || {}, hours = (d.days && d.days[selDay]) || {};
    const v = Array.from({ length: 24 }, (_, h) => Math.min(60, hours['h' + hh(h)] || 0));
    const total = v.reduce((s, n) => s + n, 0), online = isOn(d), dipakai = Math.max(d.last || 0, d.seen || 0);
    const sel = pick[a.username], nowH = selDay === dayWIB(Date.now()) ? hourWIB(Date.now()) : -1;
    const av = a.photo ? `<img class="akav" alt="" src="${esc(a.photo)}">` : `<span class="akav">${esc((a.name || '?')[0])}</span>`;
    return `<article class="akc">
      <div class="akh"><span class="akpp">${av}<i class="akdot${online ? ' on' : ''}"></i></span><div class="akn"><b>${esc(a.name)}</b><small>@${esc(a.username)}</small></div><div class="akso"><span class="akst${online ? ' on' : ''}"><i class="akdot${online ? ' on' : ''}"></i>${online ? 'Sedang on' : 'Tidak di web'}</span>${online ? `<button type="button" class="akq${wh[a.username] ? ' sel' : ''}" data-q="${esc(a.username)}" aria-label="Sedang di menu apa" aria-expanded="${wh[a.username] ? 'true' : 'false'}" title="Lihat posisi">?</button>` : ''}</div></div>
      ${online && wh[a.username] ? where(d) : ''}
      <div class="akr">${rolesOf(a).map(r => `<span class="tag">${esc(r)}</span>`).join('')}</div>
      <dl class="akd"><div><dt>Terakhir buka web</dt><dd>${when(d.open)}</dd></div><div><dt>Terakhir dipakai</dt><dd>${online ? 'Sekarang' : when(dipakai)}</dd></div></dl>
      <div class="akt"><span>Aktif per jam</span><b>Total ${dur(total)}</b></div>
      <div class="akbars" role="img" aria-label="Menit aktif per jam, total ${total} menit">${v.map((n, h) => `<button type="button" class="akb${h === nowH ? ' now' : ''}${h === sel ? ' sel' : ''}" data-u="${esc(a.username)}" data-h="${h}" title="${hh(h)}.00: ${n} menit"><i style="height:${n ? Math.max(6, n / 60 * 100) : 0}%"></i></button>`).join('')}</div>
      <div class="akx"><span>00</span><span>06</span><span>12</span><span>18</span><span>23</span></div>
      <div class="akv">${sel == null ? 'Ketuk batang untuk melihat menitnya' : `Jam ${hh(sel)}.00 – ${hh(sel)}.59: <b>${v[sel]} menit</b>`}</div>
    </article>`;
  }

  function draw() {
    const box = $('#akGrid'); if (!box || !onPf() || !boss()) return;
    const last = a => { const d = data[a.username] || {}; return isOn(d) ? Infinity : Math.max(d.last || 0, d.seen || 0) };
    const list = admins.filter(a => !isSys(a.username)).sort((a, b) => last(b) - last(a) || String(a.name).localeCompare(String(b.name)));
    const on = list.filter(a => isOn(data[a.username] || {})).length;
    $('#akSum').innerHTML = `<span class="tag">${list.length} karyawan</span><span class="tag">${on} online</span>`;
    $('#akErr').textContent = err;
    box.innerHTML = list.length ? list.map(card).join('') : '<div class="empty">Belum ada akun karyawan.</div>';
  }


  /* ---------- kartu "Pemakaian Baca Firebase" (Owner & Developer) ---------- */
  const NFm = n => Number(n || 0).toLocaleString('id-ID');
  async function loadReads() {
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
      <div id="rdBody"></div>
      <div class="row" style="margin-top:10px;gap:8px;flex-wrap:wrap"><button type="button" class="btn" id="rdReload">Muat ulang statistik</button><button type="button" class="btn" id="rdWin">${off ? 'Semua data lama dimuat di perangkat ini (otomatis kembali dibatasi dalam 2 jam). Klik untuk membatasi sekarang' : 'Data dibatasi 30 hari (penjualan 45 hari). Klik untuk memuat semua data lama selama 2 jam di perangkat ini'}</button></div>`;
    after.after(el);
    $('#rdDay').onchange = loadReads; $('#rdReload').onclick = loadReads;
    $('#rdWin').onclick = () => { try { localStorage.setItem('pp_winoff', off ? '0' : String(Date.now())) } catch (e) { } location.reload() };
    loadReads();
  }

  function mount() {
    const pf = $('#pf'); let el = $('#akCard');
    if (!boss()) { if (el) el.remove(); stopListen(); return }
    if (!el && pf.firstElementChild) {
      el = document.createElement('div'); el.className = 'card'; el.id = 'akCard';
      el.innerHTML = `<div class="aktop"><div><h3>Karyawan &amp; Aktivitas</h3><p class="hint">Menit aktif tiap jam (WIB), diperbarui otomatis sekitar tiap 1 menit.${db ? '' : ' Mode lokal: hanya data dari perangkat ini.'}</p></div>
        <select id="akDay" aria-label="Pilih hari"></select></div><div class="aksum" id="akSum"></div><div class="msg" id="akErr"></div><div class="akgrid" id="akGrid"></div>`;
      pf.firstElementChild.after(el);
      $('#akDay').onchange = e => { selDay = e.target.value; pick = {}; draw() };
      $('#akGrid').onclick = e => { const q = e.target.closest('.akq'); if (q) { wh[q.dataset.q] = !wh[q.dataset.q]; draw(); return } const b = e.target.closest('.akb'); if (b) { pick[b.dataset.u] = +b.dataset.h; draw() } };
    }
    if (!el) return;
    mountReads(el);
    const opts = Array.from({ length: KEEP }, (_, i) => dayWIB(Date.now() - i * DAY));
    if (!opts.includes(selDay)) selDay = opts[0];
    $('#akDay').innerHTML = opts.map((d, i) => `<option value="${d}"${d === selDay ? ' selected' : ''}>${i === 0 ? 'Hari ini' : i === 1 ? 'Kemarin' : d.split('-').reverse().join('-')}</option>`).join('');
    listen(); draw();
  }

  const _go = window.go;
  window.go = function (t) { _go(t); whereSoon(); if (onPf()) mount(); else stopListen() };
  const _rw = window.renderWho;
  window.renderWho = function () { _rw.apply(this, arguments); try { if (!me) { stopListen(); const c = $('#akCard'); if (c) c.remove(); sentOpen = '' } else if (onPf()) mount() } catch (e) { console.error('aktivitas', e) } };
  setInterval(() => { if (onPf() && boss() && !document.hidden) { if (!db) data = store.get(LKEY, {}); draw() } }, 20000);
  if (onPf()) mount();
})();