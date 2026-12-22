/* Web terpisah untuk Hitungan & Retur (link: index.html?s=hr) dengan Firebase sendiri. */

// 1) Config Firebase khusus Hitungan & Retur. Ganti jadi null untuk kembali ke cara lama.
const FIREBASE_HR = {
  apiKey: "AIzaSyC9UaDv_MyQpu1uAD7QeSC1OAN9vbBFAZw",
  authDomain: "purchase-2.firebaseapp.com",
  projectId: "purchase-2",
  storageBucket: "purchase-2.firebasestorage.app",
  messagingSenderId: "734536258691",
  appId: "1:734536258691:web:c990ceed9b0996ebb637b6"
};
// 2) Sandi 4 digit untuk masuk
const HR_PIN = '1122';

const HR_ON = !!FIREBASE_HR && (() => { try { return localStorage.getItem('pp_proj') !== 'lama' } catch (e) { return true } })(); // Data LAMA tidak dipisah
const HR_MODE = HR_ON && new URLSearchParams(location.search).get('s') === 'hr';
const HR_PAGES = ['hg', 'rt', 'bd', 'br', 'cf'];

// Data ini disimpan di Firebase HR. Sisanya (akun, produk, stok gudang, dll.) tetap di Firebase utama.
function hrRouter(main) {
  if (!HR_ON) return main;
  const hr = firebase.initializeApp(FIREBASE_HR, 'hr').firestore();
  hr.settings({ experimentalAutoDetectLongPolling: true, merge: true });
  const COLS = ['returns', 'codfail', 'hitrec'], DOCS = ['cfdata', 'cfreset', 'hitung'];
  const settings = {
    doc: id => (DOCS.includes(id) ? hr : main).collection('settings').doc(id),
    onSnapshot(opt, next, fail) { // gabungan pengaturan dari dua Firebase
      let a = null, b = null;
      const emit = () => {
        if (!a) return;
        const docs = a.docs.filter(d => !DOCS.includes(d.id)).concat(b ? b.docs.filter(d => DOCS.includes(d.id)) : []);
        const ch = a.docChanges().concat(b ? b.docChanges() : []);
        next({ docs, size: docs.length, docChanges: () => ch, metadata: { fromCache: a.metadata.fromCache || !b || b.metadata.fromCache, hasPendingWrites: a.metadata.hasPendingWrites || !!(b && b.metadata.hasPendingWrites) } });
      };
      const u1 = main.collection('settings').onSnapshot(opt, s => { a = s; emit() }, fail);
      const u2 = hr.collection('settings').onSnapshot(opt, s => { b = s; emit() }, fail);
      return () => { u1(); u2() };
    }
  };
  return {
    collection: c => c === 'settings' ? settings : (COLS.includes(c) ? hr : main).collection(c),
    batch() { // satu batch per Firebase
      const m = new Map(), of = ref => { if (!m.has(ref.firestore)) m.set(ref.firestore, ref.firestore.batch()); return m.get(ref.firestore) };
      return {
        set(r, ...x) { of(r).set(r, ...x); return this },
        update(r, ...x) { of(r).update(r, ...x); return this },
        delete(r) { of(r).delete(r); return this },
        commit: () => Promise.all([...m.values()].map(b => b.commit()))
      };
    },
    enablePersistence: o => { hr.enablePersistence(o).catch(() => { }); return main.enablePersistence(o) },
    enableNetwork: () => { hr.enableNetwork(); return main.enableNetwork() },
    runTransaction: f => main.runTransaction(f)
  };
}

/* menu: sandi lalu pindah web */
if (HR_ON) addEventListener('DOMContentLoaded', () => {
  if (HR_MODE) {
    document.title = 'Hitungan & Retur';
    const back = document.createElement('button');
    back.type = 'button'; back.textContent = '← Web utama';
    back.onclick = () => { location.href = location.pathname };
    document.getElementById('nav').prepend(back);
    const want = new URLSearchParams(location.search).get('p');
    if (HR_PAGES.includes(want)) { // buka menu yang tadi diklik, setelah akun & hak akses termuat
      let n = 0;
      const t = setInterval(() => {
        if (me && can(want)) { clearInterval(t); go(want); history.replaceState(null, '', location.pathname + '?s=hr') }
        else if (++n > 50) clearInterval(t);
      }, 200);
    }
    return;
  }
  const box = document.createElement('div');
  box.className = 'modal hg-pin'; box.hidden = true;
  box.innerHTML = '<div class="box"><h3>🔒 Masuk Hitungan &amp; Retur</h3><p class="hint">Masukkan kata sandi 4 digit.</p><input type="password" inputmode="numeric" maxlength="4" autocomplete="off" placeholder="••••" style="text-align:center;letter-spacing:8px;font-size:22px"><div class="msg"></div><div class="acts"><button class="btn ghost" type="button">Batal</button></div></div>';
  document.body.appendChild(box);
  const inp = box.querySelector('input'), note = box.querySelector('.msg');
  let target = '';
  box.querySelector('button').onclick = () => { box.hidden = true };
  inp.oninput = () => {
    inp.value = inp.value.replace(/\D/g, '').slice(0, 4);
    if (inp.value.length < 4) return;
    if (inp.value === HR_PIN) location.href = location.pathname + '?s=hr&p=' + target;
    else { inp.value = ''; note.textContent = 'Kata sandi salah.' }
  };
  document.addEventListener('click', e => {
    const b = e.target.closest('nav button[data-t]');
    if (!b || !HR_PAGES.includes(b.dataset.t)) return;
    e.preventDefault(); e.stopPropagation();
    target = b.dataset.t; inp.value = ''; note.textContent = ''; box.hidden = false; inp.focus();
  }, true);
});
