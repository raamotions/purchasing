/* PROFIL & CHAT (partner)
   Koleksi Firestore baru:
   - partners  : satu dokumen per pasangan (id = "userA|userB" urut abjad). status: pending | accepted, reads: {username: ts terakhir dibaca}
   - chat      : satu dokumen per pesan (teks / foto / suara / dokumen; ditarik = del:true)
   - chatblob  : isi file (base64) dipotong per ~700 KB, id = "<idPesan>_<nomor>" (dibaca hanya saat foto/suara/dokumen dibuka)
   Memakai data akun yang sudah ada (koleksi admins), tanpa mengubah sistem login. */
(function () {
  'use strict';
  const BASE_TITLE = document.title;
  const APPS = [['My Online', 'https://raamotions.github.io/My-Online/'], ['Online & Sukses', 'https://raamotions.github.io/Online-Sukses/']];
  const MAXF = 2 * 1024 * 1024, CHUNK = 700000, MAXREC = 180; // batas file 2 MB, rekaman suara 3 menit

  /* ---------- judul halaman (dipakai go()) ---------- */
  TT.pf = ['Profil', 'Data akun, partner, dan pindah ke aplikasi lainnya'];
  TT.chat = ['Chat', 'Kirim pesan, foto, suara, dan dokumen ke partner'];

  /* ---------- helper ---------- */
  const cidOf = (a, b) => [a, b].sort().join('|');
  const admOf = u => admins.find(a => a.username === u);
  const nameOf = u => { const a = admOf(u); return a ? UN(a.name) : String(u).toUpperCase() };
  const rolesFor = u => u === SUPER.username ? ['Owner'] : (admOf(u) ? rolesOf(admOf(u)) : []);
  const roleTags = u => rolesFor(u).map(r => `<span class="tag">${esc(r)}</span>`).join(' ');
  const ini = u => esc((nameOf(u).trim()[0] || '?').toUpperCase());
  const avatar = u => `<span class="pav">${ini(u)}</span>`;
  const onPage = id => { const e = $('#' + id); return !!(e && e.classList.contains('on')) };
  const sizeTxt = n => n >= 1048576 ? (n / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
  const durTxt = s => Math.floor(s / 60) + ':' + p2(Math.round(s % 60));
  const dayLbl = t => ymd(t) === ymd(Date.now()) ? 'Hari ini' : fmt(t);

  /* ---------- state ---------- */
  let uName = null, unsubP = null, unsubM = null, pts = [], msgs = [], byC = new Map();
  let seenM = new Set(), seenP = new Set(), firstM = true, firstP = true, cur = null, chErr = '', st0 = 0;
  const finds = { pf: '', chat: '' }, marked = {}, nodes = new Map();
  let nodesFor = null, lastDay = '';

  const accepted = () => pts.filter(p => p.status === 'accepted');
  const other = p => p.users.find(x => x !== uName);
  const ptWith = u => pts.find(p => p.id === cidOf(uName, u));
  const incoming = () => pts.filter(p => p.status === 'pending' && p.b === uName);
  const outgoing = () => pts.filter(p => p.status === 'pending' && p.a === uName);
  const lastRead = p => (p.reads && p.reads[uName]) || 0;
  const unreadOf = p => (byC.get(p.id) || []).filter(m => m.from !== uName && !m.del && m.ts > lastRead(p)).length;
  const totalUnread = () => accepted().reduce((n, p) => n + unreadOf(p), 0);

  /* ---------- suara notifikasi (dibuat dengan WebAudio, tanpa file) ---------- */
  let AC = null;
  const acGet = () => { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume() } catch (e) {} return AC };
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev => addEventListener(ev, acGet, { passive: true })); // browser baru mengizinkan suara setelah ada sentuhan / klik
  function beep() {
    try {
      const c = acGet(); if (!c) return; const t = c.currentTime;
      [[880, 0], [1318, .15]].forEach(([f, d]) => {
        const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(.3, t + d + .02); g.gain.exponentialRampToValueAtTime(.0001, t + d + .3);
        o.connect(g); g.connect(c.destination); o.start(t + d); o.stop(t + d + .32);
      });
      if (navigator.vibrate) navigator.vibrate(120);
    } catch (e) {}
  }
  let toastT = 0;
  function toast(txt, fn) {
    let el = $('#chToast'); if (!el) { el = document.createElement('div'); el.id = 'chToast'; el.className = 'chtoast'; document.body.appendChild(el) }
    el.textContent = txt; el.hidden = false; el.onclick = () => { el.hidden = true; if (fn) fn() };
    clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true }, 5000);
  }

  /* ---------- langganan data (hanya milik akun yang sedang masuk) ---------- */
  function stop() {
    if (unsubP) unsubP(); if (unsubM) unsubM(); unsubP = unsubM = null;
    pts = []; msgs = []; byC = new Map(); seenM = new Set(); seenP = new Set(); firstM = firstP = true; cur = null; chErr = ''; nodes.clear(); nodesFor = null;
  }
  const fail = e => { chErr = 'Gagal memuat data partner / chat: ' + ((e && (e.code || e.message)) || e) + '. Jika Rules Firestore membatasi koleksi, izinkan koleksi "partners", "chat", dan "chatblob" (allow read, write: if true;) lalu Publish.'; renderAll() };
  function chSync() {
    const key = (me && me.username && db) ? me.username : null;
    if (key === uName) return;
    stop(); uName = key;
    if (!key) { renderAll(); return }
    unsubP = db.collection('partners').where('users', 'array-contains', key).onSnapshot(s => {
      chErr = ''; const arr = s.docs.map(d => d.data());
      if (firstP) { arr.forEach(p => seenP.add(p.id)); firstP = false }
      else arr.forEach(p => {
        if (!seenP.has(p.id)) { seenP.add(p.id); if (p.status === 'pending' && p.b === uName) { beep(); if (document.hidden) sysNotify('Ajakan partner', nameOf(p.a) + ' mengajak kamu jadi partner', '', 'req-' + p.a); else toast(nameOf(p.a) + ' mengajak kamu jadi partner', () => go('pf')) } }
      });
      pts = arr; renderAll();
    }, fail);
    unsubM = db.collection('chat').where('users', 'array-contains', key).onSnapshot(s => {
      chErr = ''; const arr = s.docs.map(d => d.data());
      if (firstM) { arr.forEach(m => seenM.add(m.id)); firstM = false }
      else arr.forEach(m => {
        if (seenM.has(m.id)) return; seenM.add(m.id);
        if (m.from !== uName && !m.del && Date.now() - m.ts < 120000) newMsg(m);
      });
      msgs = arr; byC = new Map();
      arr.forEach(m => { if (!byC.has(m.cid)) byC.set(m.cid, []); byC.get(m.cid).push(m) });
      byC.forEach(l => l.sort((a, b) => a.ts - b.ts));
      renderAll();
    }, fail);
  }
  function newMsg(m) {
    const viewing = onPage('chat') && cur === m.from && !document.hidden;
    if (document.hidden) sysNotify(nameOf(m.from), preview(m), m.from, 'chat-' + m.from); // layar HP / laptop
    if (!viewing) { beep(); if (!document.hidden) toast(nameOf(m.from) + ': ' + preview(m), () => { go('chat'); open(m.from) }) }
    else beep();
  }

  /* ---------- notifikasi sistem & angka di ikon aplikasi ---------- */
  const ntOK = () => 'Notification' in window;
  const ntPerm = () => ntOK() ? Notification.permission : 'unsupported';
  async function sysNotify(title, body, u, tag) {
    if (ntPerm() !== 'granted') return;
    const o = { body, icon: 'icon-192.png', badge: 'icon-192.png', tag, renotify: true, data: { u: u || '' } };
    try { const r = navigator.serviceWorker && await navigator.serviceWorker.getRegistration(); if (r) { await r.showNotification(title, o); return } } catch (e) {}
    try { const n = new Notification(title, o); n.onclick = () => { window.focus(); if (u) { pendingOpen = u; tryOpen() } n.close() } } catch (e) {}
  }
  function appBadge(n) { try { const r = n > 0 ? (navigator.setAppBadge && navigator.setAppBadge(n)) : (navigator.clearAppBadge && navigator.clearAppBadge()); if (r && r.catch) r.catch(() => {}) } catch (e) {} }
  async function askNotif() { try { await Notification.requestPermission() } catch (e) {} renderNt(); if (ntPerm() === 'granted') sysNotify('Notifikasi aktif', 'Kamu akan diberi tahu saat ada pesan baru.', '', 'test') }
  function renderNt() {
    const p = ntPerm(), ios = /iphone|ipad|ipod/i.test(navigator.userAgent), pwa = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
    let h;
    if (p === 'unsupported') h = '<div class="hint">' + (ios && !pwa ? 'Di iPhone / iPad, notifikasi hanya bisa dipakai setelah web dipasang ke Layar Utama (Safari → Bagikan → Tambah ke Layar Utama), lalu dibuka dari ikonnya.' : 'Browser ini tidak mendukung notifikasi.') + '</div>';
    else if (p === 'granted') h = '<span class="tag in">Notifikasi aktif</span> <button class="btn ghost sm" type="button" data-nt="test">Coba notifikasi</button>';
    else if (p === 'denied') h = '<div class="msg bad" style="margin:0">Notifikasi diblokir. Buka pengaturan situs / aplikasi di browser, ubah Notifikasi menjadi Izinkan, lalu muat ulang halaman.</div>';
    else h = '<button class="btn" type="button" data-nt="ask">🔔 Aktifkan notifikasi</button>';
    ['#pfNt', '#chNt'].forEach(id => { const e = $(id); if (e) e.innerHTML = id === '#chNt' ? (p === 'default' ? '<div class="chbn"><span>Aktifkan notifikasi agar pesan baru muncul di layar HP / laptop.</span><button class="btn sm" type="button" data-nt="ask">Aktifkan</button></div>' : '') : h });
  }
  let pendingOpen = null;
  function tryOpen() {
    if (!pendingOpen || !uName || firstP) return;
    const u = pendingOpen; pendingOpen = null; const p = ptWith(u);
    if (p && p.status === 'accepted') open(u); else if (!onPage('chat')) go('chat');
  }
  { const h = /^#chat=(.+)$/.exec(location.hash || ''); if (h) { pendingOpen = decodeURIComponent(h[1]); try { history.replaceState(null, '', location.pathname + location.search) } catch (e) {} } }
  if (navigator.serviceWorker) navigator.serviceWorker.addEventListener('message', e => { const d = e.data || {}; if (d.chatOpen) { pendingOpen = d.chatOpen; tryOpen() } });
  document.addEventListener('click', e => { const b = e.target.closest('[data-nt]'); if (!b) return; if (b.dataset.nt === 'ask') askNotif(); else sysNotify('Tes notifikasi', 'Notifikasi berjalan dengan baik.', '', 'test') });

  /* ---------- lencana merah ---------- */
  function badges() {
    const un = uName ? totalUnread() : 0, rq = uName ? incoming().length : 0, all = un + rq;
    const set = (id, n) => { const e = $(id); if (!e) return; e.hidden = !n; e.textContent = n > 99 ? '99+' : n };
    set('#chBdg', un); set('#pfBdg', rq); set('#bgBdg', all);
    document.title = (un ? '(' + un + ') ' : '') + BASE_TITLE; appBadge(all);
  }
  function renderAll() {
    badges(); tryOpen();
    if (onPage('pf')) renderPf();
    if (onPage('chat')) { renderChat(); renderRoom(); markRead() }
  }

  /* ---------- aksi partner ---------- */
  async function invite(u) {
    if (!db || !uName) return; u = String(u).toLowerCase();
    if (u === uName || !admOf(u) || ptWith(u)) return;
    try { await db.collection('partners').doc(cidOf(uName, u)).set({ id: cidOf(uName, u), a: uName, b: u, users: [uName, u], status: 'pending', ts: Date.now(), reads: {} }) }
    catch (e) { alert('Gagal mengirim undangan: ' + ((e && (e.code || e.message)) || e)) }
  }
  const accept = id => db.collection('partners').doc(id).update({ status: 'accepted', ats: Date.now() }).catch(e => alert('Gagal: ' + ((e && e.message) || e)));
  const drop = id => db.collection('partners').doc(id).delete().catch(e => alert('Gagal: ' + ((e && e.message) || e)));

  function userCard(u) {
    const p = ptWith(u); let act;
    if (!p) act = `<button class="plus" type="button" data-pt="invite" data-u="${esc(u)}" title="Tambahkan sebagai partner" aria-label="Tambahkan sebagai partner">+</button>`;
    else if (p.status === 'accepted') act = `<span class="tag in">Partner</span><button class="ib" type="button" data-pt="chat" data-u="${esc(u)}" title="Kirim pesan" aria-label="Kirim pesan">💬</button>`;
    else if (p.a === uName) act = `<span class="tag ed">Menunggu persetujuan</span><button class="btn ghost sm" type="button" data-pt="drop" data-id="${esc(p.id)}">Batalkan</button>`;
    else act = `<button class="btn sm" type="button" data-pt="accept" data-id="${esc(p.id)}">Terima</button><button class="btn ghost sm" type="button" data-pt="drop" data-id="${esc(p.id)}">Tolak</button>`;
    return `<div class="prow">${avatar(u)}<div class="pin"><b>${esc(nameOf(u))}</b><small>@${esc(u)}</small><div class="ptags">${roleTags(u)}</div></div><div class="pact">${act}</div></div>`;
  }
  function foundHTML(where) {
    const q = finds[where]; if (!q) return '';
    if (!db || !uName) return '';
    if (q === uName) return '<div class="msg bad">Itu akun kamu sendiri.</div>';
    if (!admOf(q)) return '<div class="msg bad">Username "' + esc(q) + '" tidak ditemukan.</div>';
    return userCard(q);
  }
  function find(where) {
    finds[where] = ($(where === 'pf' ? '#pfQ' : '#chQ').value || '').trim().toLowerCase().replace(/^@/, '');
    $(where === 'pf' ? '#pfFound' : '#chFound').innerHTML = finds[where] ? foundHTML(where) : '<div class="msg bad">Ketik username teman.</div>';
  }
  const reqRows = () => incoming().map(p => userCard(p.a)).join('') + outgoing().map(p => userCard(p.b)).join('');

  /* ---------- halaman PROFIL ---------- */
  function buildPf() {
    $('#pf').innerHTML =
      `<div class="card"><h3>Profil Saya</h3><div id="pfErr"></div><div id="pfAcc"></div></div>
       <div class="card"><h3>Notifikasi</h3><p class="hint">Pesan baru muncul sebagai notifikasi di layar HP / laptop dan angka merah di ikon aplikasi (selama aplikasi masih terbuka atau berjalan di latar belakang).</p><div id="pfNt"></div></div>
       <div class="card"><h3>Jumlah Partner <span class="tag" id="pfCnt">0</span></h3><div id="pfReq"></div><div id="pfPts"></div></div>
       <div class="card"><h3>Cari Partner</h3><p class="hint">Isi username temanmu lalu tekan Cari. Ketuk tombol + untuk mengirim undangan; setelah dia menerima, kalian bisa saling chat.</p>
         <div class="chs"><input id="pfQ" placeholder="Username teman" autocomplete="off" autocapitalize="none"><button class="btn" id="pfFind" type="button">Cari</button></div><div id="pfFound"></div></div>
       <div class="card"><h3>Menuju App Lainnya</h3><p class="hint">Pindah ke aplikasi lain dengan sekali ketuk.</p><div class="apps">${APPS.map(a => `<a class="btn ghost" href="${a[1]}">${esc(a[0])} ↗</a>`).join('')}</div></div>`;
    $('#pfFind').onclick = () => find('pf');
    $('#pfQ').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); find('pf') } };
  }
  function renderPfAcc(force) {
    const box = $('#pfAcc'); if (!box) return;
    if (!force && box.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return;
    if (!me) { box.innerHTML = '<div class="empty">Masuk dengan akun untuk melihat profil.</div>'; return }
    const own = me.username === SUPER.username;
    box.innerHTML = `<label>Nama</label><div class="chs"><input id="pfName" maxlength="40" autocomplete="off" value="${esc(me.name || '')}"${own ? ' disabled' : ''}><button class="btn" id="pfSave" type="button"${own ? ' disabled' : ''}>Simpan</button></div>
      ${own ? '<div class="hint2">Nama akun pemilik bersifat tetap.</div>' : ''}
      <label>Username</label><input value="@${esc(me.username)}" disabled>
      <label>Role</label><div class="ptags" style="margin-top:2px">${roleTags(me.username) || '<span class="tag">-</span>'}</div>
      <div class="msg" id="pfMsg"></div><button class="btn ghost sm" id="pfOut" type="button">Keluar dari akun</button>`;
    const sv = $('#pfSave'); if (sv) sv.onclick = saveName;
    $('#pfOut').onclick = () => $('#who').click();
  }
  async function saveName() {
    const n = UN($('#pfName').value); if (!n) return msg('#pfMsg', 'Nama tidak boleh kosong.');
    try {
      if (db) await withTimeout(db.collection('admins').doc(me.username).update({ name: n }));
      else { const o = store.get('pp_admins', {}); if (o[me.username]) { o[me.username].name = n; store.set('pp_admins', o); admins = Object.values(o) } }
      me.name = n; store.set('pp_session', { username: me.username, name: n, role: me.role, roles: me.roles }); renderWho();
      $('#pfName').value = n; msg('#pfMsg', 'Nama disimpan.', true);
    } catch (e) { msg('#pfMsg', 'Gagal menyimpan: ' + ((e && (e.code || e.message)) || e)) }
  }
  function renderPf() {
    if (!$('#pfAcc')) buildPf();
    renderPfAcc(); renderNt();
    $('#pfErr').innerHTML = chErr ? `<div class="msg bad">${esc(chErr)}</div>` : '';
    if (!db) { $('#pfPts').innerHTML = '<div class="empty">Fitur partner membutuhkan koneksi Firebase (saat ini mode lokal).</div>'; $('#pfReq').innerHTML = ''; $('#pfCnt').textContent = '0'; return }
    const ac = accepted(); $('#pfCnt').textContent = ac.length;
    const rq = reqRows();
    $('#pfReq').innerHTML = rq ? '<label>Undangan</label>' + rq + '<hr class="phr">' : '';
    $('#pfPts').innerHTML = ac.length ? ac.map(p => userCard(other(p))).join('') : '<div class="empty">Belum ada partner. Cari username temanmu di bawah.</div>';
    const f = $('#pfFound'); if (f && finds.pf && f.dataset.k !== '1') f.innerHTML = foundHTML('pf');
  }

  /* ---------- halaman CHAT ---------- */
  function buildChat() {
    $('#chat').innerHTML =
      `<div id="chNt"></div><div id="chErr"></div>
       <div class="card chw" id="chW">
        <div class="chl">
          <div class="chs chsp"><input id="chQ" placeholder="Cari username untuk jadi partner" autocomplete="off" autocapitalize="none"><button class="btn sm" id="chFind" type="button">Cari</button></div>
          <div id="chFound"></div><div id="chReq"></div><div id="chPts"></div>
        </div>
        <div class="chr">
          <div class="chh" id="chHead"></div>
          <div class="chm" id="chMsgs"></div>
          <div class="chst" id="chSt"></div>
          <div class="chb" id="chBar">
            <div class="chrec" id="chRec" hidden><span class="rdot"></span><b id="chRecT">0:00</b><span class="grow"></span><button class="btn ghost sm" id="chRecX" type="button">Batal</button><button class="btn sm" id="chRecOk" type="button">Kirim</button></div>
            <div class="chin" id="chIn">
              <button class="ib" id="chImg" type="button" title="Kirim foto" aria-label="Kirim foto">🖼️</button>
              <button class="ib" id="chFile" type="button" title="Kirim dokumen" aria-label="Kirim dokumen">📎</button>
              <textarea id="chTx" rows="1" placeholder="Tulis pesan..." maxlength="2000"></textarea>
              <button class="ib" id="chMic" type="button" title="Rekam pesan suara" aria-label="Rekam pesan suara">🎤</button>
              <button class="btn" id="chSend" type="button" aria-label="Kirim">➤</button>
            </div>
            <input type="file" id="chImgF" accept="image/*" hidden><input type="file" id="chFileF" hidden>
          </div>
        </div>
       </div>`;
    $('#chFind').onclick = () => find('chat');
    $('#chQ').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); find('chat') } };
    const tx = $('#chTx');
    tx.oninput = () => { tx.style.height = 'auto'; tx.style.height = Math.min(120, tx.scrollHeight) + 'px' };
    tx.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && matchMedia('(pointer:fine)').matches) { e.preventDefault(); sendText() } };
    $('#chSend').onclick = sendText;
    $('#chImg').onclick = () => $('#chImgF').click();
    $('#chFile').onclick = () => $('#chFileF').click();
    $('#chImgF').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) sendImage(f) };
    $('#chFileF').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) sendFile(f) };
    $('#chMic').onclick = recStart;
    $('#chRecX').onclick = () => recStop(false);
    $('#chRecOk').onclick = () => recStop(true);
    $('#chMsgs').onclick = bubbleClick;
  }
  function preview(m) {
    if (m.del) return 'Pesan ditarik';
    const pre = m.from === uName ? 'Kamu: ' : '';
    if (m.type === 'image') return pre + '🖼️ Foto';
    if (m.type === 'audio') return pre + '🎤 Pesan suara';
    if (m.type === 'file') return pre + '📄 ' + (m.name || 'Dokumen');
    return pre + String(m.text || '').slice(0, 60);
  }
  function renderChat() {
    if (!$('#chW')) buildChat();
    renderNt();
    $('#chErr').innerHTML = chErr ? `<div class="msg bad" style="margin:0 0 12px">${esc(chErr)}</div>` : '';
    if (!db || !uName) { $('#chPts').innerHTML = '<div class="empty">Chat membutuhkan koneksi Firebase (saat ini mode lokal).</div>'; $('#chReq').innerHTML = ''; return }
    const rq = reqRows(); $('#chReq').innerHTML = rq ? '<div class="chsec">Undangan</div>' + rq : '';
    const f = $('#chFound'); if (finds.chat) f.innerHTML = foundHTML('chat');
    const rows = accepted().map(p => { const o = other(p), l = byC.get(p.id) || []; return { p, o, last: l[l.length - 1], un: unreadOf(p) } })
      .sort((a, b) => ((b.last && b.last.ts) || b.p.ats || 0) - ((a.last && a.last.ts) || a.p.ats || 0));
    $('#chPts').innerHTML = rows.length ? '<div class="chsec">Partner</div>' + rows.map(r =>
      `<button type="button" class="chrow${r.o === cur ? ' on' : ''}" data-pt="open" data-u="${esc(r.o)}">${avatar(r.o)}<span class="pin"><b>${esc(nameOf(r.o))}</b><small>${r.last ? esc(preview(r.last)) : 'Mulai percakapan'}</small></span>${r.last ? `<span class="chtm">${hm(r.last.ts)}</span>` : ''}${r.un ? `<span class="bdg">${r.un > 99 ? '99+' : r.un}</span>` : ''}</button>`).join('')
      : '<div class="empty">Belum ada partner.<br>Cari username temanmu di atas, lalu ketuk +.</div>';
  }
  function open(u) {
    if (!uName) return; const p = ptWith(u); if (!p || p.status !== 'accepted') return;
    cur = u; if (!onPage('chat')) go('chat'); renderChat(); renderRoom(true); markRead();
    if (matchMedia('(pointer:fine)').matches) { const t = $('#chTx'); if (t) t.focus() }
  }
  function renderRoom(force) {
    const W = $('#chW'); if (!W) return;
    const p = cur && ptWith(cur); if (!p || p.status !== 'accepted') cur = null;
    W.classList.toggle('inroom', !!cur);
    const M = $('#chMsgs'), H = $('#chHead'), B = $('#chBar');
    B.hidden = !cur;
    if (!cur) { H.innerHTML = ''; H.hidden = true; M.innerHTML = '<div class="empty chnone">Pilih partner untuk mulai chat.</div>'; nodes.clear(); nodesFor = null; return }
    H.hidden = false;
    H.innerHTML = `<button class="ib chback" type="button" data-pt="back" aria-label="Kembali">←</button>${avatar(cur)}<span class="pin"><b>${esc(nameOf(cur))}</b><small>@${esc(cur)} · ${esc(rolesFor(cur).join(' + '))}</small></span>`;
    if (nodesFor !== cur) { M.innerHTML = ''; nodes.clear(); nodesFor = cur; lastDay = ''; force = true }
    const list = byC.get(p.id) || [], near = force || M.scrollHeight - M.scrollTop - M.clientHeight < 140, rd = (p.reads && p.reads[cur]) || 0;
    const ids = new Set(list.map(m => m.id));
    nodes.forEach((n, id) => { if (!ids.has(id)) { n.remove(); nodes.delete(id) } });
    list.forEach(m => {
      let n = nodes.get(m.id);
      if (!n) {
        const d = ymd(m.ts);
        if (d !== lastDay) { lastDay = d; const s = document.createElement('div'); s.className = 'chday'; s.textContent = dayLbl(m.ts); M.appendChild(s) }
        n = document.createElement('div'); n.dataset.mid = m.id; n._del = null; n._rd = null;
        n.innerHTML = '<div class="chbody"></div><div class="chmeta"></div>'; M.appendChild(n); nodes.set(m.id, n);
      }
      n.className = 'chb2 ' + (m.from === uName ? 'me' : 'ot');
      if (n._del !== !!m.del) { n._del = !!m.del; fillBody(n, m) }
      const r = m.from === uName && rd >= m.ts;
      if (n._rd !== r || !n._meta) { n._rd = r; n._meta = 1; n.querySelector('.chmeta').innerHTML = hm(m.ts) + (m.from === uName && !m.del ? (r ? ' <span class="rdc">✓✓</span>' : ' ✓') + ' · <a data-act="unsend" data-id="' + esc(m.id) + '">Tarik</a>' : '') }
    });
    if (near) M.scrollTop = M.scrollHeight;
  }
  const textHTML = t => t ? '<div class="cht">' + esc(t).replace(/\n/g, '<br>') + '</div>' : '';
  function fillBody(n, m) {
    const b = n.querySelector('.chbody');
    if (m.del) { b.innerHTML = '<i class="chdel">🚫 Pesan ini telah ditarik</i>'; return }
    if (m.type === 'image') { b.innerHTML = '<div class="chimg" data-act="zoom" data-id="' + esc(m.id) + '"><span>Memuat foto…</span></div>' + textHTML(m.text); loadImg(b.firstChild, m) }
    else if (m.type === 'audio') b.innerHTML = `<div class="chau" data-id="${esc(m.id)}"><button class="chplay" type="button" data-act="play" data-id="${esc(m.id)}" aria-label="Putar">▶</button><span>Pesan suara · ${durTxt(m.dur || 0)}</span></div>`;
    else if (m.type === 'file') b.innerHTML = `<button class="chfile" type="button" data-act="file" data-id="${esc(m.id)}"><span class="fi">📄</span><span><b>${esc(m.name || 'Dokumen')}</b><small>${sizeTxt(m.size || 0)} · ketuk untuk membuka</small></span></button>` + textHTML(m.text);
    else b.innerHTML = textHTML(m.text);
  }

  /* ---------- isi file (foto / suara / dokumen) ---------- */
  const blobs = new Map();
  function getBlob(m) {
    if (blobs.has(m.id)) return blobs.get(m.id);
    const p = (async () => {
      const parts = await Promise.all(Array.from({ length: m.nb }, (_, i) => withTimeout(db.collection('chatblob').doc(m.id + '_' + i).get(), 30000)));
      if (parts.some(d => !d.exists)) throw new Error('File sudah tidak tersedia');
      const bin = atob(parts.map(d => d.data().d).join('')), u8 = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      return URL.createObjectURL(new Blob([u8], { type: m.mime || 'application/octet-stream' }));
    })();
    blobs.set(m.id, p); p.catch(() => blobs.delete(m.id)); return p;
  }
  const msgById = id => msgs.find(m => m.id === id);
  function loadImg(el, m) {
    getBlob(m).then(u => { el.innerHTML = '<img alt="Foto" src="' + u + '">' }).catch(() => { el.innerHTML = '<span>Foto gagal dimuat. Ketuk untuk coba lagi.</span>'; el.dataset.act = 'retry' });
  }
  function bubbleClick(e) {
    const a = e.target.closest('[data-act]'); if (!a) return; const m = msgById(a.dataset.id); if (!m) return;
    const act = a.dataset.act;
    if (act === 'unsend') { if (confirm('Tarik pesan ini? Pesan akan hilang untuk kedua pihak.')) unsend(m) }
    else if (act === 'retry') { a.dataset.act = 'zoom'; a.innerHTML = '<span>Memuat foto…</span>'; loadImg(a, m) }
    else if (act === 'zoom') { if (a.querySelector('img')) zoom(a.querySelector('img').src) }
    else if (act === 'play') {
      const box = a.parentElement; a.disabled = true; a.textContent = '…';
      getBlob(m).then(u => { box.innerHTML = '<audio controls autoplay preload="auto" src="' + u + '"></audio>' }).catch(() => { a.disabled = false; a.textContent = '▶'; st('Pesan suara gagal dimuat.') });
    } else if (act === 'file') {
      a.disabled = true;
      getBlob(m).then(u => { const l = document.createElement('a'); l.href = u; l.download = m.name || 'dokumen'; document.body.appendChild(l); l.click(); l.remove() }).catch(() => st('Dokumen gagal dimuat.')).then(() => { a.disabled = false });
    }
  }
  function zoom(src) {
    const o = document.createElement('div'); o.className = 'chlb'; o.innerHTML = '<img alt="Foto" src="' + src + '">'; o.onclick = () => o.remove(); document.body.appendChild(o);
  }
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { const o = $('.chlb'); if (o) o.remove() } });
  async function unsend(m) {
    try {
      const b = db.batch(); b.update(db.collection('chat').doc(m.id), { del: true, text: '', name: '', mime: '', nb: 0 });
      for (let i = 0; i < (m.nb || 0); i++) b.delete(db.collection('chatblob').doc(m.id + '_' + i));
      await b.commit(); blobs.delete(m.id);
    } catch (e) { st('Gagal menarik pesan: ' + ((e && (e.code || e.message)) || e)) }
  }

  /* ---------- kirim pesan ---------- */
  function st(t) { const e = $('#chSt'); if (!e) return; e.textContent = t || ''; clearTimeout(st0); if (t) st0 = setTimeout(() => { e.textContent = '' }, 6000) }
  const blobB64 = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = () => no(new Error('File tidak bisa dibaca')); r.readAsDataURL(b) });
  async function send(o) {
    if (!db || !uName || !cur) return;
    const id = uid() + Math.random().toString(36).slice(2, 5), to = cur;
    const m = { id, cid: cidOf(uName, to), users: [uName, to], from: uName, to, ts: Date.now(), type: o.type, text: o.text || '', name: o.name || '', mime: o.mime || '', size: o.size || 0, dur: o.dur || 0, nb: 0, del: false };
    const b = db.batch();
    if (o.b64) { m.nb = Math.ceil(o.b64.length / CHUNK); for (let i = 0; i < m.nb; i++) b.set(db.collection('chatblob').doc(id + '_' + i), { mid: id, i, d: o.b64.slice(i * CHUNK, (i + 1) * CHUNK) }) }
    b.set(db.collection('chat').doc(id), m);
    if (o.blob) blobs.set(id, Promise.resolve(URL.createObjectURL(o.blob))); // milik sendiri: tidak perlu dibaca ulang dari server
    seenM.add(id);
    st(o.b64 ? 'Mengirim…' : '');
    try { await b.commit(); st('') } catch (e) { blobs.delete(id); st('Gagal mengirim: ' + ((e && (e.code || e.message)) || e)) }
  }
  function sendText() {
    const tx = $('#chTx'), t = tx.value.trim(); if (!t || !cur) return;
    tx.value = ''; tx.style.height = 'auto'; send({ type: 'text', text: t });
  }
  async function sendImage(f) {
    if (!cur) return;
    if (!/^image\//.test(f.type)) return st('Pilih file gambar.');
    try {
      st('Memproses foto…');
      const jpg = await new Promise((ok, no) => {
        const img = new Image(), u = URL.createObjectURL(f);
        img.onload = () => {
          const s = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight)), w = Math.round(img.naturalWidth * s), h = Math.round(img.naturalHeight * s), c = document.createElement('canvas');
          c.width = w; c.height = h; c.getContext('2d').drawImage(img, 0, 0, w, h); URL.revokeObjectURL(u);
          c.toBlob(b => b ? ok(b) : no(new Error('Foto gagal diproses')), 'image/jpeg', .72);
        };
        img.onerror = () => no(new Error('Foto tidak bisa dibaca')); img.src = u;
      });
      if (jpg.size > MAXF) return st('Foto terlalu besar (maksimal 2 MB).');
      const tx = $('#chTx'), cap = tx.value.trim(); tx.value = ''; tx.style.height = 'auto';
      await send({ type: 'image', text: cap, mime: 'image/jpeg', name: 'foto.jpg', size: jpg.size, b64: await blobB64(jpg), blob: jpg });
    } catch (e) { st((e && e.message) || 'Foto gagal dikirim.') }
  }
  async function sendFile(f) {
    if (!cur) return;
    if (f.size > MAXF) return st('Dokumen terlalu besar (maksimal 2 MB).');
    try { await send({ type: 'file', name: f.name, mime: f.type || 'application/octet-stream', size: f.size, b64: await blobB64(f), blob: f }) }
    catch (e) { st((e && e.message) || 'Dokumen gagal dikirim.') }
  }

  /* ---------- pesan suara ---------- */
  let rec = null;
  function recUI(on) { $('#chRec').hidden = !on; $('#chIn').hidden = on }
  async function recStart() {
    if (rec || !cur) return;
    if (!navigator.mediaDevices || !window.MediaRecorder) return st('Perekaman suara tidak didukung di browser ini.');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mt = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg;codecs=opus'].find(t => MediaRecorder.isTypeSupported(t)) || '';
      const mr = new MediaRecorder(stream, mt ? { mimeType: mt, audioBitsPerSecond: 24000 } : { audioBitsPerSecond: 24000 });
      const r = rec = { mr, stream, chunks: [], t0: Date.now(), send: false, to: cur };
      r.timer = setInterval(() => { const s = (Date.now() - r.t0) / 1000; $('#chRecT').textContent = durTxt(s); if (s >= MAXREC) recStop(true) }, 250);
      mr.ondataavailable = e => { if (e.data && e.data.size) r.chunks.push(e.data) };
      mr.onstop = async () => {
        clearInterval(r.timer); stream.getTracks().forEach(t => t.stop()); if (rec === r) rec = null; recUI(false);
        if (!r.send || cur !== r.to) return;
        const type = (mr.mimeType || mt || 'audio/webm'), b = new Blob(r.chunks, { type });
        if (b.size < 800) return st('Rekaman terlalu pendek.');
        if (b.size > MAXF) return st('Rekaman terlalu besar.');
        await send({ type: 'audio', mime: type.split(';')[0], size: b.size, dur: Math.max(1, Math.round((Date.now() - r.t0) / 1000)), b64: await blobB64(b), blob: b });
      };
      $('#chRecT').textContent = '0:00'; recUI(true); mr.start();
    } catch (e) { st('Mikrofon tidak bisa diakses. Izinkan akses mikrofon pada browser.') }
  }
  function recStop(sendIt) { if (!rec) return; rec.send = !!sendIt; try { rec.mr.stop() } catch (e) { recUI(false); rec = null } }

  /* ---------- tandai dibaca ---------- */
  function markRead() {
    if (!db || !uName || !cur || !onPage('chat') || document.hidden) return;
    const p = ptWith(cur); if (!p) return;
    const l = (byC.get(p.id) || []).filter(m => m.from !== uName); if (!l.length) return;
    const t = l[l.length - 1].ts; if (t <= lastRead(p) || marked[p.id] >= t) return;
    marked[p.id] = t;
    db.collection('partners').doc(p.id).set({ reads: { [uName]: t } }, { merge: true }).catch(() => { delete marked[p.id] });
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) markRead() });

  /* ---------- klik tombol di halaman Profil & Chat ---------- */
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-pt]'); if (!b || !b.closest('#pf,#chat')) return;
    const k = b.dataset.pt, u = b.dataset.u, id = b.dataset.id;
    if (k === 'invite') invite(u);
    else if (k === 'accept') accept(id);
    else if (k === 'drop') { if (confirm('Batalkan / tolak undangan partner ini?')) drop(id) }
    else if (k === 'open') open(u);
    else if (k === 'chat') { go('chat'); open(u) }
    else if (k === 'back') { cur = null; renderChat(); renderRoom() }
  });

  /* ---------- sambungan ke aplikasi utama ---------- */
  const _go = window.go;
  window.go = function (t) {
    _go(t);
    if (t === 'pf') { if (!$('#pfAcc')) buildPf(); renderPfAcc(true); renderPf() }
    if (t === 'chat') { renderChat(); renderRoom(true); markRead() }
  };
  const _rw = window.renderWho;
  window.renderWho = function () { _rw.apply(this, arguments); try { chSync(); badges(); if (onPage('pf')) renderPfAcc() } catch (e) { console.error('chat', e) } };
  setInterval(chSync, 2500); chSync(); badges();
})();