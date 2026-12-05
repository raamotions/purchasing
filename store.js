/* Online & Sukses — penyimpanan data & login
   Dua mode (otomatis):
   - LOKAL    : firebase-config.js kosong -> data tersimpan di browser perangkat ini (untuk coba-coba).
   - FIREBASE : firebase-config.js diisi  -> login (Firebase Auth) & data (Firestore) dibagi ke semua orang.
*/
(function (root) {
  'use strict';
  const E = root.Engine;
  const SEED_TS = 1700000000000;
  const emailOf = u => `${u}@onlinesukses.app`;
  const now = () => Date.now();

  /* ---------- hash password (mode lokal) ---------- */
  const enc = new TextEncoder();
  const toHex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
  async function hashPw(pw, salt) {
    if (root.crypto && root.crypto.subtle) {
      const key = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
      const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: enc.encode(salt), iterations: 100000, hash: 'SHA-256' }, key, 256);
      return toHex(bits);
    }
    let h = 2166136261; const s = salt + pw;      // cadangan bila bukan HTTPS
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return 'f' + (h >>> 0).toString(16);
  }
  const rnd = () => toHex(crypto.getRandomValues(new Uint8Array(12)));

  function sortItems(arr) {
    return arr.sort((a, b) => (b.createdAt - a.createdAt) || ((a.seq || 0) - (b.seq || 0)));
  }
  function err(code, message) { const e = new Error(message); e.code = code; return e; }

  const ROLES = { online: 'Online Adm', sukses: 'Sukses Adm', owner: 'Owner' };
  const MSG_PENDING = 'Akun kamu belum di-ACC Owner (atau sudah dihapus). Hubungi Owner, lalu coba masuk lagi.';
  /* Kode Owner (mode lokal) disimpan sebagai hash, bukan teks. Di mode Firebase kode diperiksa oleh Rules. */
  const OWNER_HASHES = ['7020bee91d7f944f1b325c31e483eec78120b7e76f2578c7521b0d885edc2f8e', 'ff2c0ff29'];
  const ownerOk = async code => OWNER_HASHES.includes(await hashPw(String(code || ''), 'os-owner'));
  const cleanRole = r => (r === 'online' || r === 'sukses') ? r : null;

  /* =====================================================================
     MODE LOKAL
     ===================================================================== */
  function LocalStore() {
    const K = { users: 'os_users', session: 'os_session', items: 'os_items' };
    const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
    const write = (k, v) => localStorage.setItem(k, JSON.stringify(v));
    let listeners = new Set(), optListeners = new Set(), userListeners = new Set(), authCb = null, lastUser = null;
    K.options = 'os_options'; K.chat = 'os_chat';
    const chatL = new Set();
    const readChat = () => read(K.chat, []).sort((a, b) => a.createdAt - b.createdAt);
    const emitChat = () => { const l = readChat(); chatL.forEach(f => f(l)); };

    const emit = () => { const l = sortItems(read(K.items, [])); listeners.forEach(f => f(l)); };
    const curUser = () => { const ses = read(K.session, null); const u = ses && read(K.users, {})[ses.username]; return u && u.approved === true ? ses.username : null; };
    const usersList = () => Object.entries(read(K.users, {})).map(([username, u]) => ({ id: username, username, name: u.name, role: u.role || null, approved: u.approved === true, createdAt: u.createdAt || 0 }))
      .sort((a, b) => (a.approved - b.approved) || (b.createdAt - a.createdAt));
    const usersEmit = () => { const l = usersList(); userListeners.forEach(f => f(l)); };
    const mustOwner = () => { const ses = read(K.session, null), u = ses && read(K.users, {})[ses.username]; if (!u || u.role !== 'owner' || u.approved !== true) throw err('perm', 'Hanya Owner yang boleh melakukan ini.'); return ses.username; };
    const emitOpt = () => { const l = read(K.options, []); optListeners.forEach(f => f(l)); };
    window.addEventListener('storage', e => { if (e.key === K.items) emit(); if (e.key === K.options) emitOpt(); if (e.key === K.chat) emitChat(); });

    return {
      mode: 'local',
      async init(onAuth) {
        authCb = onAuth;
        const check = () => {
          const ses = read(K.session, null), u = ses && read(K.users, {})[ses.username];
          if (u && u.approved === true) { lastUser = ses.username; const cur = { username: ses.username, name: u.name, role: u.role }; onAuth(cur); }
          else { if (ses) localStorage.removeItem(K.session); onAuth(null); }
        };
        check();
        window.addEventListener('storage', e => { if (e.key === K.users || e.key === K.session) { usersEmit(); if (curUser() == null && lastUser) check(); } });
      },
      async signUp(name, username, password, role, ownerCode) {
        const users = read(K.users, {});
        if (users[username]) throw err('exists', 'Username sudah dipakai, pilih yang lain.');
        const isOwner = role === 'owner';
        if (isOwner) { if (!(await ownerOk(ownerCode))) throw err('ownercode', 'Kode Owner salah.'); }
        else if (!cleanRole(role)) throw err('norole', 'Pilih role dulu: Online Adm atau Sukses Adm.');
        const salt = rnd();
        users[username] = { name, salt, hash: await hashPw(password, salt), role: isOwner ? 'owner' : role, approved: isOwner, createdAt: now() };
        write(K.users, users);
        if (isOwner) { write(K.session, { username }); lastUser = username; authCb({ username, name, role: 'owner' }); return { pending: false }; }
        usersEmit(); return { pending: true };
      },
      checkOwnerCode: ownerOk,
      async signIn(username, password) {
        const u = read(K.users, {})[username];
        if (!u || (await hashPw(password, u.salt)) !== u.hash) throw err('bad', 'Username atau password salah.');
        if (u.approved !== true) throw err('pending', MSG_PENDING);
        write(K.session, { username }); lastUser = username; authCb({ username, name: u.name, role: u.role });
      },
      async signOut() { localStorage.removeItem(K.session); lastUser = null; authCb(null); },

      /* ----- khusus Owner (Ruang Kerja) ----- */
      subscribeUsers(cb) { userListeners.add(cb); cb(usersList()); return () => userListeners.delete(cb); },
      async setApproved(u, yes) {
        const me = mustOwner(); if (u.username === me) throw err('self', 'Akun Owner yang sedang dipakai tidak bisa diubah.');
        const all = read(K.users, {}); if (!all[u.username]) throw err('missing', 'Akun tidak ditemukan.');
        all[u.username].approved = !!yes; write(K.users, all); usersEmit();
      },
      async setRole(u, role) {
        const me = mustOwner(); if (u.username === me) throw err('self', 'Role akun sendiri tidak bisa diubah.');
        if (!cleanRole(role)) throw err('norole', 'Role tidak dikenal.');
        const all = read(K.users, {}); if (!all[u.username]) throw err('missing', 'Akun tidak ditemukan.');
        all[u.username].role = role; write(K.users, all); usersEmit();
      },
      async resetPassword(u, pw) {
        mustOwner(); if (String(pw).length < 6) throw err('weak', 'Password minimal 6 karakter.');
        const all = read(K.users, {}); if (!all[u.username]) throw err('missing', 'Akun tidak ditemukan.');
        const salt = rnd(); all[u.username].salt = salt; all[u.username].hash = await hashPw(pw, salt); write(K.users, all);
      },
      async deleteUser(u) {
        const me = mustOwner(); if (u.username === me) throw err('self', 'Akun Owner yang sedang dipakai tidak bisa dihapus.');
        const all = read(K.users, {}); delete all[u.username]; write(K.users, all); usersEmit();
      },
      async changeOwnPassword(oldPw, newPw) {
        const ses = read(K.session, null), all = read(K.users, {}), u = ses && all[ses.username];
        if (!u) throw err('perm', 'Belum masuk.');
        if ((await hashPw(oldPw, u.salt)) !== u.hash) throw err('bad', 'Password lama salah.');
        if (String(newPw).length < 6) throw err('weak', 'Password minimal 6 karakter.');
        const salt = rnd(); u.salt = salt; u.hash = await hashPw(newPw, salt); write(K.users, all);
      },
      /* ----- ruang diskusi (lokal) ----- */
      subscribeChat(cb) { chatL.add(cb); cb(readChat()); return () => chatL.delete(cb); },
      async sendChat(m, file) {
        const id = rnd(), msg = { ...m, id, createdAt: now() };
        if (file) { try { const f = read('os_chatfiles', {}); f[id] = file; write('os_chatfiles', f); } catch (e) { throw err('full', 'Penyimpanan perangkat penuh.'); } msg.hasFile = true; }
        const l = readChat(); l.push(msg); write(K.chat, l.slice(-200)); emitChat();
      },
      async getChatFile(id) { const f = read('os_chatfiles', {})[id]; if (!f) throw err('missing', 'Berkas tidak ditemukan.'); return f; },
      async deleteChat(m) {
        write(K.chat, readChat().filter(x => x.id !== m.id));
        const f = read('os_chatfiles', {}); delete f[m.id]; write('os_chatfiles', f); emitChat();
      },
      subscribe(cb) { listeners.add(cb); cb(sortItems(read(K.items, []))); return () => listeners.delete(cb); },

      subscribeOptions(cb) { optListeners.add(cb); cb(read(K.options, [])); return () => optListeners.delete(cb); },
      async saveOption(o) { const l = read(K.options, []).filter(x => x.id !== o.id); l.push(o); write(K.options, l); emitOpt(); },
      async deleteOption(id) { write(K.options, read(K.options, []).filter(x => x.id !== id)); emitOpt(); },

      async addItems(list, user) {
        const items = read(K.items, []); const out = [];
        for (const raw of list) {
          const it = { ...raw, by: user.name, byUser: user.username, createdAt: now(), updatedAt: now(), seq: 0, id: rnd() };
          let n = E.impNumber(it.imp);
          if (n != null) {
            const taken = new Set(items.map(x => E.impNumber(x.imp)));
            if (taken.has(n)) { it.impChanged = n; n = E.nextImp(items); }
            it.imp = n;
          }
          items.push(it); out.push(it);
        }
        write(K.items, items); emit(); return out;
      },
      async updateItem(id, patch, user) {
        const items = read(K.items, []); const i = items.findIndex(x => x.id === id);
        if (i < 0) throw err('missing', 'Data tidak ditemukan.');
        const n = E.impNumber(patch.imp);
        if (n != null && items.some(x => x.id !== id && E.impNumber(x.imp) === n)) throw err('dup', `IMP/${n} sudah dipakai produk lain.`);
        items[i] = { ...items[i], ...patch, imp: n, updatedAt: now(), editedBy: user.name };
        write(K.items, items); emit();
      },
      async deleteItem(id) { write(K.items, read(K.items, []).filter(x => x.id !== id)); emit(); },
      async importSeed(seed, user) {
        const items = read(K.items, []);
        seed.forEach((s, i) => items.push({ ...s, id: rnd(), by: 'Data awal Excel', byUser: user.username, createdAt: SEED_TS, updatedAt: SEED_TS, seq: i, disc: 8 }));
        write(K.items, items); emit();
      }
    };
  }

  /* =====================================================================
     MODE FIREBASE
     ===================================================================== */
  async function FirebaseStore(cfg) {
    const V = '10.14.1', base = `https://www.gstatic.com/firebasejs/${V}/`;
    const [A, Au, Fs] = await Promise.all([
      import(base + 'firebase-app.js'), import(base + 'firebase-auth.js'), import(base + 'firebase-firestore.js')
    ]);
    const app = A.initializeApp(cfg);
    const auth = Au.getAuth(app);
    let db;
    try { db = Fs.initializeFirestore(app, { localCache: Fs.persistentLocalCache() }); }
    catch (e) { db = Fs.getFirestore(app); }
    const itemsCol = Fs.collection(db, 'items');
    let live = [];

    const fbErr = e => {
      const c = e && e.code || '';
      if (/email-already-in-use/.test(c)) return err('exists', 'Username sudah dipakai, pilih yang lain.');
      if (/invalid-credential|user-not-found|wrong-password|invalid-login/.test(c)) return err('bad', 'Username atau password salah.');
      if (/weak-password/.test(c)) return err('weak', 'Password terlalu lemah (minimal 6 karakter).');
      if (/network/.test(c)) return err('net', 'Tidak ada koneksi internet. Coba lagi.');
      if (/operation-not-allowed|configuration-not-found/.test(c)) return err('cfg', 'Aktifkan Authentication › Email/Password di Firebase Console.');
      if (/too-many-requests/.test(c)) return err('many', 'Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.');
      if (/permission-denied/.test(c)) return err('perm', 'Ditolak oleh aturan Firestore. Periksa Rules di Firebase Console.');
      return err('other', (e && e.message) || 'Terjadi kesalahan.');
    };
    const clean = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
    const fromDoc = d => ({ id: d.id, ...d.data() });
    const usersCol = Fs.collection(db, 'users');
    let hold = 0, cbAuth = null, unsubProf = null, curRole = null;
    const stopProf = () => { if (unsubProf) { unsubProf(); unsubProf = null; } curRole = null; };
    /* masuk hanya bila profil ada & sudah di-ACC; pantau terus (dicabut ACC/dihapus -> otomatis keluar) */
    async function enter(u) {
      stopProf();
      if (!u) return cbAuth(null);
      let p = null;
      try { const d = await Fs.getDoc(Fs.doc(db, 'users', u.uid)); p = d.exists() ? d.data() : null; }
      catch (e) { return cbAuth(null); }
      if (!p || p.approved !== true) { await Au.signOut(auth).catch(() => {}); return cbAuth(null); }
      curRole = p.role;
      cbAuth({ username: p.username || (u.email || '').split('@')[0], name: p.name, role: p.role, uid: u.uid });
      unsubProf = Fs.onSnapshot(Fs.doc(db, 'users', u.uid), d => {
        const q = d.exists() ? d.data() : null;
        if (!q || q.approved !== true) { stopProf(); Au.signOut(auth).catch(() => {}); return; }
        if (q.role !== curRole) { curRole = q.role; cbAuth({ username: q.username, name: q.name, role: q.role, uid: u.uid }); }
      }, () => {});
    }
    const authAux = () => { const ex = A.getApps().find(x => x.name === 'aux'); return Au.getAuth(ex || A.initializeApp(cfg, 'aux')); };

    return {
      mode: 'firebase',
      async init(onAuth) {
        cbAuth = onAuth;
        Au.onAuthStateChanged(auth, u => { if (hold) return; enter(u); });
      },
      async signUp(name, username, password, role, ownerCode) {
        const isOwner = role === 'owner';
        if (!isOwner && !cleanRole(role)) throw err('norole', 'Pilih role dulu: Online Adm atau Sukses Adm.');
        hold++;
        let c = null, enterAfter = null;
        try {
          try { const m = await Fs.getDoc(Fs.doc(db, 'logins', username)); if (m.exists()) throw err('exists', 'Username sudah dipakai, pilih yang lain.'); }
          catch (e) { if (e.code === 'exists') throw e; }
          try { c = await Au.createUserWithEmailAndPassword(auth, emailOf(username), password); }
          catch (e) {
            if (!/email-already-in-use/.test(e && e.code || '')) throw fbErr(e);
            /* akun lama yang profilnya dihapus Owner: boleh daftar ulang bila password-nya benar */
            try { c = await Au.signInWithEmailAndPassword(auth, emailOf(username), password); } catch (e2) { throw err('exists', 'Username sudah dipakai, pilih yang lain.'); }
            let had = true; try { had = (await Fs.getDoc(Fs.doc(db, 'users', c.user.uid))).exists(); } catch (e3) { /* anggap ada */ }
            if (had) { await Au.signOut(auth); throw err('exists', 'Username sudah dipakai, pilih yang lain.'); }
          }
          const uid = c.user.uid;
          if (isOwner) {
            try { await Fs.setDoc(Fs.doc(db, 'ownerClaims', uid), { key: String(ownerCode || '') }); }
            catch (e) { try { await c.user.delete(); } catch (x) { await Au.signOut(auth); } throw err('ownercode', 'Kode Owner salah.'); }
          }
          try { await Fs.setDoc(Fs.doc(db, 'users', uid), { name, username, role: isOwner ? 'owner' : role, approved: isOwner, createdAt: now() }); }
          catch (e) { try { await c.user.delete(); } catch (x) { await Au.signOut(auth); } throw fbErr(e); }
          if (isOwner) enterAfter = c.user; else await Au.signOut(auth);
        } catch (e) { throw e.code && /^(exists|ownercode|norole|bad|weak|net|cfg|many|perm|other)$/.test(e.code) ? e : fbErr(e); }
        finally { hold--; }
        if (enterAfter) { await enter(enterAfter); return { pending: false }; }
        return { pending: true };
      },
      async signIn(username, password) {
        hold++; let ok = null;
        try {
          let email = emailOf(username);
          try { const m = await Fs.getDoc(Fs.doc(db, 'logins', username)); if (m.exists() && m.data().email) email = m.data().email; } catch (e) { /* pakai bawaan */ }
          let c;
          try { c = await Au.signInWithEmailAndPassword(auth, email, password); } catch (e) { throw fbErr(e); }
          let p = null;
          try { const d = await Fs.getDoc(Fs.doc(db, 'users', c.user.uid)); p = d.exists() ? d.data() : null; } catch (e) { await Au.signOut(auth); throw fbErr(e); }
          if (!p || p.approved !== true) { await Au.signOut(auth); throw err('pending', MSG_PENDING); }
          ok = c.user;
        } finally { hold--; }
        await enter(ok);
      },
      async signOut() { await Au.signOut(auth); },

      /* ----- khusus Owner (Ruang Kerja) ----- */
      subscribeUsers(cb) {
        return Fs.onSnapshot(usersCol, snap => cb(snap.docs.map(fromDoc).map(x => ({ ...x, approved: x.approved === true, role: x.role || null, createdAt: x.createdAt || 0 }))
          .sort((a, b) => (a.approved - b.approved) || (b.createdAt - a.createdAt))), e => console.error(e));
      },
      async setApproved(u, yes) {
        if (auth.currentUser && u.id === auth.currentUser.uid) throw err('self', 'Akun Owner yang sedang dipakai tidak bisa diubah.');
        try { await Fs.updateDoc(Fs.doc(db, 'users', u.id), { approved: !!yes }); } catch (e) { throw fbErr(e); }
      },
      async setRole(u, role) {
        if (auth.currentUser && u.id === auth.currentUser.uid) throw err('self', 'Role akun sendiri tidak bisa diubah.');
        if (!cleanRole(role)) throw err('norole', 'Role tidak dikenal.');
        try { await Fs.updateDoc(Fs.doc(db, 'users', u.id), { role }); } catch (e) { throw fbErr(e); }
      },
      /* Firebase tak mengizinkan mengganti password orang lain dari aplikasi, jadi dibuatkan akun masuk baru
         (alamat internal acak) lalu username diarahkan ke sana; profil & ACC dipindahkan. */
      async resetPassword(u, pw) {
        if (String(pw).length < 6) throw err('weak', 'Password minimal 6 karakter.');
        if (auth.currentUser && u.id === auth.currentUser.uid) throw err('self', 'Untuk password sendiri pakai "Ubah password saya".');
        const email = `${u.username}.${rnd().slice(0, 8)}@onlinesukses.app`;
        let newUid;
        try { const ax = authAux(); const c = await Au.createUserWithEmailAndPassword(ax, email, pw); newUid = c.user.uid; await Au.signOut(ax); }
        catch (e) { throw fbErr(e); }
        try {
          await Fs.setDoc(Fs.doc(db, 'users', newUid), clean({ name: u.name, username: u.username, role: u.role, approved: u.approved === true, createdAt: u.createdAt || now(), resetAt: now() }));
          await Fs.setDoc(Fs.doc(db, 'logins', u.username), { email, uid: newUid });
          await Fs.deleteDoc(Fs.doc(db, 'users', u.id));
        } catch (e) { throw fbErr(e); }
      },
      async deleteUser(u) {
        if (auth.currentUser && u.id === auth.currentUser.uid) throw err('self', 'Akun Owner yang sedang dipakai tidak bisa dihapus.');
        try { await Fs.deleteDoc(Fs.doc(db, 'users', u.id)); await Fs.deleteDoc(Fs.doc(db, 'logins', u.username)); } catch (e) { throw fbErr(e); }
      },
      async changeOwnPassword(oldPw, newPw) {
        const cu = auth.currentUser; if (!cu) throw err('perm', 'Belum masuk.');
        if (String(newPw).length < 6) throw err('weak', 'Password minimal 6 karakter.');
        try { await Au.reauthenticateWithCredential(cu, Au.EmailAuthProvider.credential(cu.email, oldPw)); }
        catch (e) { const f = fbErr(e); throw f.code === 'bad' ? err('bad', 'Password lama salah.') : f; }
        try { await Au.updatePassword(cu, newPw); } catch (e) { throw fbErr(e); }
      },
      /* ----- ruang diskusi ----- */
      subscribeChat(cb) {
        const q = Fs.query(Fs.collection(db, 'chat'), Fs.orderBy('createdAt', 'desc'), Fs.limit(100));
        return Fs.onSnapshot(q, snap => cb(snap.docs.map(fromDoc).reverse()), e => console.error(e));
      },
      async sendChat(m, file) {
        const uid = auth.currentUser && auth.currentUser.uid, ref = Fs.doc(Fs.collection(db, 'chat'));
        try {
          if (file) { await Fs.setDoc(Fs.doc(db, 'chatfiles', ref.id), { ...file, by: uid, createdAt: now() }); m = { ...m, hasFile: true }; }
          await Fs.setDoc(ref, clean({ ...m, byUid: uid, createdAt: now() }));
        } catch (e) { throw fbErr(e); }
      },
      async getChatFile(id) {
        try { const d = await Fs.getDoc(Fs.doc(db, 'chatfiles', id)); if (!d.exists()) throw err('missing', 'Berkas tidak ditemukan.'); return d.data(); }
        catch (e) { throw e.code === 'missing' ? e : fbErr(e); }
      },
      async deleteChat(m) {
        try { await Fs.deleteDoc(Fs.doc(db, 'chat', m.id)); } catch (e) { throw fbErr(e); }
        if (m.hasFile) { try { await Fs.deleteDoc(Fs.doc(db, 'chatfiles', m.id)); } catch (e) { /* abaikan */ } }
      },
      subscribe(cb) {
        return Fs.onSnapshot(itemsCol, snap => { live = sortItems(snap.docs.map(fromDoc)); cb(live); },
          e => { console.error(e); cb(live, fbErr(e)); });
      },

      subscribeOptions(cb) {
        return Fs.onSnapshot(Fs.collection(db, 'options'), snap => cb(snap.docs.map(fromDoc)), e => console.error(e));
      },
      async saveOption(o) { try { await Fs.setDoc(Fs.doc(db, 'options', o.id), clean(o)); } catch (e) { throw fbErr(e); } },
      async deleteOption(id) { try { await Fs.deleteDoc(Fs.doc(db, 'options', id)); } catch (e) { throw fbErr(e); } },

      async addItems(list, user) {
        const out = [];
        for (const raw of list) {
          const it = clean({ ...raw, by: user.name, byUser: user.username, createdAt: now(), updatedAt: now(), seq: 0 });
          delete it.impChanged;
          let n = E.impNumber(it.imp);
          if (n == null) {
            try { const ref = Fs.doc(itemsCol); await Fs.setDoc(ref, it); out.push({ id: ref.id, ...it }); }
            catch (e) { throw fbErr(e); }
            continue;
          }
          const asked = n; let changed = null, tries = 0;
          for (;;) {
            const used = new Set([...live, ...out].map(x => E.impNumber(x.imp)));
            if (used.has(n)) { changed = asked; n = E.nextImp([...live, ...out]); }
            const ref = Fs.doc(db, 'items', 'imp-' + n);
            try {
              await Fs.runTransaction(db, async tx => {
                if ((await tx.get(ref)).exists()) throw err('taken', 'taken');
                tx.set(ref, { ...it, imp: n });
              });
              out.push({ id: ref.id, ...it, imp: n, impChanged: changed }); break;
            } catch (e) {
              if (e.code !== 'taken') throw fbErr(e);
              changed = asked; n += 1;
              if (++tries > 40) throw err('busy', 'Gagal mendapat nomor IMP kosong, coba lagi.');
            }
          }
        }
        return out;
      },
      async updateItem(id, patch, user) {
        const n = E.impNumber(patch.imp);
        if (n != null && live.some(x => x.id !== id && E.impNumber(x.imp) === n)) throw err('dup', `IMP/${n} sudah dipakai produk lain.`);
        try { await Fs.updateDoc(Fs.doc(db, 'items', id), clean({ ...patch, imp: n == null ? null : n, updatedAt: now(), editedBy: user.name })); }
        catch (e) { throw fbErr(e); }
      },
      async deleteItem(id) { try { await Fs.deleteDoc(Fs.doc(db, 'items', id)); } catch (e) { throw fbErr(e); } },
      async importSeed(seed, user) {
        try {
          const used = new Set();
          for (let i = 0; i < seed.length; i += 400) {
            const batch = Fs.writeBatch(db);
            seed.slice(i, i + 400).forEach((s, j) => {
              const k = E.impNumber(s.imp);
              const ref = (k != null && !used.has(k)) ? Fs.doc(db, 'items', 'imp-' + k) : Fs.doc(itemsCol);
              if (k != null) used.add(k);
              batch.set(ref, clean({ ...s, by: 'Data awal Excel', byUser: user.username, createdAt: SEED_TS, updatedAt: SEED_TS, seq: i + j, disc: 8 }));
            });
            await batch.commit();
          }
        } catch (e) { throw fbErr(e); }
      }
    };
  }

  async function createStore() {
    const cfg = root.FIREBASE_CONFIG;
    if (cfg && cfg.apiKey && cfg.projectId) {
      try { return await FirebaseStore(cfg); }
      catch (e) { console.error('Firebase gagal dimuat, memakai mode lokal', e); const s = LocalStore(); s.fallback = true; return s; }
    }
    return LocalStore();
  }

  root.createStore = createStore;
  root.ROLES = ROLES;
})(window);
