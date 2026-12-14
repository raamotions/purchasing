/* PROFIL: dibuka dengan menekan (ikon - Nama - Role) di pojok kanan atas.
   Isi: foto (ganti), nama (bisa diedit), username (tetap), role, menuju aplikasi lain, ganti password, keluar. */
(function () {
  'use strict';
  const APPS = [['My Online', 'https://raamotions.github.io/My-Online/'], ['Online & Sukses', 'https://raamotions.github.io/Online-Sukses/']];
  TT.pf = ['Profil', 'Data akun dan pengaturan'];
  const admOf = u => admins.find(a => a.username === u);
  const photoOf = u => { const a = admOf(u); return (a && a.photo) || '' };
  const onPf = () => { const e = $('#pf'); return !!(e && e.classList.contains('on')) };
  const initial = () => esc(((me && me.name || '?').trim()[0] || '?').toUpperCase());

  /* ---------- ikon - Nama - Role di pojok kanan atas ---------- */
  function paintWho() {
    const w = $('#who'); if (!w || !me) return;
    const p = photoOf(me.username);
    w.innerHTML = (p ? '<img class="wav" alt="" src="' + esc(p) + '">' : '<span class="wav">' + initial() + '</span>') + esc(me.name) + ' · ' + esc(roleName());
    w.title = 'Buka profil (' + roleName() + ')';
  }
  const _rw = window.renderWho;
  window.renderWho = function () { _rw.apply(this, arguments); try { paintWho(); if (onPf()) renderAcc() } catch (e) { console.error('profil', e) } };
  const w0 = $('#who'), oldClick = w0.onclick;
  w0.onclick = function (e) { return me ? go('pf') : oldClick.call(this, e) }; // belum masuk: tetap membuka form masuk / daftar

  /* ---------- halaman ---------- */
  function build() {
    $('#pf').innerHTML =
      `<div class="card"><h3>Profil Saya</h3><div id="pfAcc"></div></div>
       <div class="card"><h3>Menuju App Lainnya</h3><p class="hint">Pindah ke aplikasi lain dengan sekali ketuk.</p><div class="apps">${APPS.map(a => `<a class="btn ghost" href="${a[1]}">${esc(a[0])} ↗</a>`).join('')}</div></div>
       <div class="card pfend">
         <button class="btn ghost" id="pfPwBtn" type="button">🔑 Ganti Password</button>
         <div id="pfPwBox" hidden>
           <label>Password lama</label><input type="password" id="pwOld" autocomplete="current-password">
           <label>Password baru (minimal 4 karakter)</label><input type="password" id="pwNew" autocomplete="new-password">
           <label>Ulangi password baru</label><input type="password" id="pwNew2" autocomplete="new-password">
           <div class="msg" id="pwMsg"></div>
           <div class="pfbtns"><button class="btn" id="pwSave" type="button">Simpan Password</button><button class="btn ghost" id="pwCancel" type="button">Batal</button></div>
         </div>
         <button class="btn out" id="pfOut" type="button">Keluar</button>
       </div>`;
    $('#pfPwBtn').onclick = () => { $('#pfPwBox').hidden = !$('#pfPwBox').hidden; msg('#pwMsg', ''); if (!$('#pfPwBox').hidden) $('#pwOld').focus() };
    $('#pwCancel').onclick = () => { $('#pfPwBox').hidden = true; ['#pwOld', '#pwNew', '#pwNew2'].forEach(i => $(i).value = ''); msg('#pwMsg', '') };
    $('#pwSave').onclick = savePw;
    ['#pwOld', '#pwNew', '#pwNew2'].forEach(i => $(i).addEventListener('keydown', e => { if (e.key === 'Enter') savePw() }));
    $('#pfOut').onclick = logout;
  }
  function renderAcc(force) {
    const box = $('#pfAcc'); if (!box) return;
    if (!force && box.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return; // jangan menimpa nama yang sedang diketik
    if (!me) { box.innerHTML = '<div class="empty">Masuk dengan akun untuk melihat profil.</div>'; return }
    const own = me.username === SUPER.username, p = photoOf(me.username);
    box.innerHTML = `<div class="pfph">${p ? '<img class="pfav" alt="Foto profil" src="' + esc(p) + '">' : '<span class="pfav">' + initial() + '</span>'}
        <div class="pfbtns"><button class="btn ghost sm" id="pfPhotoBtn" type="button">Ganti Foto</button>${p ? '<button class="btn ghost sm" id="pfPhotoDel" type="button">Hapus Foto</button>' : ''}</div>
        <input type="file" id="pfPhoto" accept="image/*" hidden></div>
      <div class="msg" id="pfPhMsg" style="min-height:0;margin:4px 0 0"></div>
      <label>Nama</label><div class="chs"><input id="pfName" maxlength="40" autocomplete="off" value="${esc(me.name || '')}"${own ? ' disabled' : ''}><button class="btn" id="pfSave" type="button"${own ? ' disabled' : ''}>Simpan</button></div>
      ${own ? '<div class="hint2">Nama akun pemilik bersifat tetap.</div>' : ''}
      <label>Username</label><input value="@${esc(me.username)}" disabled>
      <label>Role</label><div class="ptags">${roleList().map(r => `<span class="tag">${esc(r)}</span>`).join(' ')}</div>
      <div class="msg" id="pfMsg"></div>`;
    $('#pfPhotoBtn').onclick = () => $('#pfPhoto').click();
    $('#pfPhoto').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) setPhoto(f) };
    const d = $('#pfPhotoDel'); if (d) d.onclick = () => savePhoto('');
    const sv = $('#pfSave'); if (sv) { sv.onclick = saveName; $('#pfName').onkeydown = e => { if (e.key === 'Enter') saveName() } }
  }

  /* ---------- simpan data akun ---------- */
  async function patchAdmin(patch) { // db: ubah dokumen akun; mode lokal: ubah penyimpanan lokal
    const u = me.username;
    if (db) await withTimeout(db.collection('admins').doc(u).update(patch));
    else { const o = store.get('pp_admins', {}); if (o[u]) { Object.assign(o[u], patch); store.set('pp_admins', o); admins = Object.values(o) } }
    const a = admOf(u); if (a) Object.assign(a, patch);
  }
  async function saveName() {
    const n = UN($('#pfName').value); if (!n) return msg('#pfMsg', 'Nama tidak boleh kosong.');
    try {
      await patchAdmin({ name: n });
      me.name = n; store.set('pp_session', { username: me.username, name: n, role: me.role, roles: me.roles }); renderWho();
      $('#pfName').value = n; msg('#pfMsg', 'Nama disimpan.', true);
    } catch (e) { msg('#pfMsg', authErr(e, 'Gagal menyimpan nama.')) }
  }
  const toAvatar = f => new Promise((ok, no) => { // potong persegi di tengah, 256 x 256, JPEG kecil (sekitar 20 KB)
    const img = new Image(), u = URL.createObjectURL(f);
    img.onload = () => {
      const s = Math.min(img.naturalWidth, img.naturalHeight), c = document.createElement('canvas'); c.width = c.height = 256;
      c.getContext('2d').drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, 256, 256);
      URL.revokeObjectURL(u); ok(c.toDataURL('image/jpeg', .82));
    };
    img.onerror = () => no(new Error('File bukan gambar yang bisa dibaca.')); img.src = u;
  });
  async function setPhoto(f) {
    if (!/^image\//.test(f.type)) return msg('#pfPhMsg', 'Pilih file gambar (JPG / PNG).');
    try { msg('#pfPhMsg', 'Menyimpan foto...', true); await savePhoto(await toAvatar(f)) } catch (e) { msg('#pfPhMsg', (e && e.message) || 'Foto gagal diproses.') }
  }
  async function savePhoto(data) {
    try { await patchAdmin({ photo: data }); renderWho(); renderAcc(true); msg('#pfPhMsg', data ? 'Foto profil diganti.' : 'Foto profil dihapus.', true) }
    catch (e) { msg('#pfPhMsg', authErr(e, 'Gagal menyimpan foto.')) }
  }
  async function savePw() {
    const o = $('#pwOld').value, n = $('#pwNew').value.trim(), n2 = $('#pwNew2').value.trim();
    if (!o || !n || !n2) return msg('#pwMsg', 'Isi semua kolom password.');
    if (n.length < 4) return msg('#pwMsg', 'Password baru minimal 4 karakter.');
    if (n !== n2) return msg('#pwMsg', 'Ulangi password baru tidak sama.');
    if (n === o) return msg('#pwMsg', 'Password baru harus berbeda dari yang lama.');
    try {
      const u = me.username, a = await adminGet(u);
      if (!a || !pwMatch(a, u, o)) return msg('#pwMsg', 'Password lama salah.');
      const rec = Object.assign({}, a, { pass: pwHash(u, n) });
      if (db) await withTimeout(db.collection('admins').doc(u).set(rec));
      else { const all = store.get('pp_admins', {}); all[u] = rec; store.set('pp_admins', all); admins = Object.values(all) }
      ['#pwOld', '#pwNew', '#pwNew2'].forEach(i => $(i).value = ''); $('#pfPwBox').hidden = true; msg('#pwMsg', '');
      msg('#pfMsg', 'Password berhasil diganti.', true);
    } catch (e) { console.error(e); msg('#pwMsg', authErr(e, 'Gagal mengganti password.')) }
  }
  function logout() {
    if (!me || !confirm('Keluar dari akun ' + me.name + '?')) return;
    store.set('pp_session', null); me = null; renderWho(); refresh(); try { go(firstPage()) } catch (e) {} showAuth('in');
  }

  /* ---------- sambungan ke go() ---------- */
  const _go = window.go;
  window.go = function (t) { _go(t); if (t === 'pf') { if (!$('#pfAcc')) build(); renderAcc(true) } };
  paintWho();
})();
