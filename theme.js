/* TEMA TAMPILAN: ikon tema (pojok kiri bawah, layar PC), 6 pilihan tema, animasi latar (bisa dihidup/matikan lewat tombol di dekat profil).
   Pengaturan disimpan di perangkat ini (localStorage): ui_theme, ui_anim, ui_bg. */
(function () {
  'use strict';
  var doc = document, root = doc.documentElement;
  var g = function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : v } catch (e) { return d } };
  var sv = function (k, v) { try { localStorage.setItem(k, v); return true } catch (e) { return false } };
  var rnd = function (a, b) { return a + Math.random() * (b - a) }, pick = function (a) { return a[Math.floor(Math.random() * a.length)] };
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)) };
  var PI2 = Math.PI * 2;

  var THEMES = [
    { id: 'default', name: 'Biru Langit', sw: 'linear-gradient(135deg,#4a7bd0 50%,#d4eafa 50%)', fx: false },
    { id: 'pink', name: 'Pink Love', sw: 'linear-gradient(135deg,#e0508a 50%,#fde3ee 50%)', fx: true },
    { id: 'xmas', name: 'Christmas Snow', sw: 'linear-gradient(135deg,#c0392b 50%,#1e7a4c 50%)', fx: true },
    { id: 'gold', name: 'Gold New Year', sw: 'linear-gradient(135deg,#17140b 40%,#d4a017 40%)', fx: true },
    { id: 'cny', name: 'Chinese New Year', sw: 'linear-gradient(135deg,#c8102e 50%,#e9a21b 50%)', fx: true },
    { id: 'custom', name: 'Custom (foto sendiri)', sw: 'linear-gradient(135deg,#6a7a90 50%,#c9d3e0 50%)', fx: false }
  ];
  var byId = function (id) { for (var i = 0; i < THEMES.length; i++) if (THEMES[i].id === id) return THEMES[i]; return THEMES[0] };
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var theme = byId(g('ui_theme', 'default')).id;
  var anim = g('ui_anim', reduce ? '0' : '1');

  /* ================= pengendali animasi (mesinnya ada di fx.js) ================= */
  var FX_SRC = 'fx.js?v=1';
  var cv, engine = null, worker = null, size = null, santaImg = null;
  var FX = { pink: 1, xmas: 1, gold: 1, cny: 1 };
  function send(m) {
    if (worker) worker.postMessage(m); else if (engine) engine.msg(m);
  }
  function measure(force) {
    var w = window.innerWidth, h = window.innerHeight;
    // di HP, bilah alamat browser yang muncul / hilang saat digeser mengubah tinggi layar: jangan reset kanvas karenanya
    if (!force && size && w === size.w && h <= size.h && size.h - h < 180) return false;
    size = { w: w, h: h, dpr: Math.min(window.devicePixelRatio || 1, w < 900 ? 1.25 : 1.5) };
    cv.style.width = w + 'px'; cv.style.height = h + 'px'; return true;
  }
  function newCanvas() {
    var old = cv; cv = doc.createElement('canvas'); cv.id = 'thFx'; cv.setAttribute('aria-hidden', 'true');
    if (old) old.replaceWith(cv); else doc.body.appendChild(cv);
  }
  function loadScript(done) {
    if (window.createFxEngine) return done();
    var s = doc.createElement('script'); s.src = FX_SRC; s.onload = done; doc.head.appendChild(s);
  }
  function fallback() { // HP lama: animasi digambar di halaman seperti sebelumnya
    worker = null; newCanvas(); measure(true);
    loadScript(function () { engine = window.createFxEngine(cv); send({ size: size }); if (santaImg) { santaImg = null; loadSanta() } sync() });
  }
  function ensureEngine() {
    if (worker || engine || fallback.used) return;
    measure(true);
    if (window.Worker && cv.transferControlToOffscreen && window.OffscreenCanvas) {
      try {
        worker = new Worker(FX_SRC);
        worker.onerror = function () { worker.terminate(); fallback.used = true; fallback() };
        var off = cv.transferControlToOffscreen();
        worker.postMessage({ canvas: off, size: size }, [off]); return;
      } catch (e) { if (worker) worker.terminate() }
    }
    fallback.used = true; fallback();
  }
  function sync() { // samakan mesin animasi dengan tema & tombol ON/OFF saat ini
    var on = !!FX[theme] && anim === '1';
    if (on) ensureEngine();
    send({ theme: FX[theme] ? theme : '', run: on && !doc.hidden, clear: !on });
    if (on && theme === 'xmas') loadSanta();
  }
  function loadSanta() {
    if (santaImg) return;
    var f = '#22344a', rein = function (dx) { return '<g transform="translate(' + dx + ',0)"><ellipse cx="175" cy="64" rx="21" ry="10" fill="' + f + '"/><path d="M190 60L199 40L207 44L199 66Z" fill="' + f + '"/><ellipse cx="207" cy="41" rx="9" ry="5.5" transform="rotate(-18 207 41)" fill="' + f + '"/><path d="M204 35L199 19L193 15M199 25L206 19M206 37L210 24L216 21" stroke="' + f + '" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M158 70L146 84L140 82M164 72L172 86L180 84M186 70L198 82L205 79M178 72L188 88L196 90" stroke="' + f + '" stroke-width="3.2" fill="none" stroke-linecap="round"/><path d="M155 60L146 54" stroke="' + f + '" stroke-width="3" stroke-linecap="round"/></g>' };
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 330 110"><g fill="' + f + '"><path d="M14 60Q8 42 28 42L98 52L108 64Q100 86 70 86L22 86Q10 86 14 60Z"/><circle cx="62" cy="33" r="8.5"/><path d="M52 31Q60 6 78 21L70 32Z"/><circle cx="80" cy="21" r="4.2"/><ellipse cx="60" cy="56" rx="16" ry="19"/><ellipse cx="30" cy="50" rx="15" ry="17"/><path d="M26 34Q30 28 36 34Z"/></g><path d="M4 95H100Q120 95 115 80" stroke="' + f + '" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M30 86V95M80 86V95" stroke="' + f + '" stroke-width="3"/>' + rein(0) + rein(95) + '<path d="M104 58L160 60M200 60L252 60" stroke="' + f + '" stroke-width="1.4"/></svg>';
    santaImg = new Image();
    santaImg.onload = function () { // SVG dijadikan bitmap dulu, karena Worker tidak bisa membaca SVG
      var c = doc.createElement('canvas'); c.width = 660; c.height = 220; c.getContext('2d').drawImage(santaImg, 0, 0, 660, 220);
      if (window.createImageBitmap) createImageBitmap(c).then(function (b) { send({ santa: b }) }); else send({ santa: c });
    };
    santaImg.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }
  /* ================= antarmuka ================= */
  var btn, pop, animBtn, msgEl;
  function say(t, bad) { if (msgEl) { msgEl.textContent = t || ''; msgEl.style.color = bad ? 'var(--bad)' : 'var(--mute)' } }
  function bgInline() {
    var b = doc.body; if (!b) return; var img = g('ui_bg', '');
    if (theme === 'custom' && img) { b.style.background = 'url("' + img + '") center / cover no-repeat fixed'; b.dataset.thbg = '1' }
    else { b.style.background = ''; delete b.dataset.thbg }
  }
  function paint() {
    root.setAttribute('data-theme', theme); root.setAttribute('data-anim', anim === '1' ? 'on' : 'off'); bgInline();
    var t = byId(theme);
    if (pop) {
      Array.prototype.forEach.call(pop.querySelectorAll('.thi'), function (b) { b.classList.toggle('on', b.dataset.th === theme) });
      pop.querySelector('#thCus').hidden = theme !== 'custom';
      pop.querySelector('#thDel').hidden = !g('ui_bg', '');
    }
    if (animBtn) { animBtn.hidden = !t.fx; animBtn.textContent = '✨ Animasi: ' + (anim === '1' ? 'ON' : 'OFF'); animBtn.setAttribute('aria-pressed', anim === '1' ? 'true' : 'false') }
    if (cv) sync();
  }
  function setTheme(id) { theme = byId(id).id; sv('ui_theme', theme); paint() }
  function openPop(on) { pop.hidden = !on; btn.setAttribute('aria-expanded', on ? 'true' : 'false') }

  function toDataUrl(file) {
    return new Promise(function (ok, no) {
      var img = new Image(), u = URL.createObjectURL(file);
      img.onload = function () {
        var out = null;
        [1920, 1400, 1000].some(function (mx) {
          var k = Math.min(1, mx / Math.max(img.naturalWidth, img.naturalHeight)), c = doc.createElement('canvas');
          c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          var d = c.toDataURL('image/jpeg', 0.82); if (d.length < 3500000) { out = d; return true } return false;
        });
        URL.revokeObjectURL(u); out ? ok(out) : no(new Error('Foto terlalu besar.'));
      };
      img.onerror = function () { no(new Error('File bukan gambar yang bisa dibaca.')) }; img.src = u;
    });
  }

  function build() {
    newCanvas();
    btn = doc.createElement('button'); btn.id = 'thBtn'; btn.type = 'button'; btn.title = 'Tema tampilan'; btn.setAttribute('aria-label', 'Tema tampilan'); btn.setAttribute('aria-expanded', 'false'); btn.textContent = '🎨';
    pop = doc.createElement('div'); pop.id = 'thPop'; pop.hidden = true;
    pop.innerHTML = '<div class="thh">Tema Tampilan</div>' + THEMES.map(function (t) { return '<button type="button" class="thi" data-th="' + t.id + '"><span class="thsw" style="background:' + t.sw + '"></span><span class="thn">' + t.name + '</span><i>✓</i></button>' }).join('') +
      '<div id="thCus" hidden><button type="button" class="thb" id="thUp">📷 Pilih foto latar</button><button type="button" class="thb" id="thDel" hidden>Hapus foto</button><input type="file" id="thFile" accept="image/*" hidden><div class="thm" id="thMsg"></div></div>' +
      '<div class="thf">Animasi bisa dihidup / matikan lewat tombol ✨ di dekat profil.</div>';
    doc.body.appendChild(btn); doc.body.appendChild(pop); msgEl = pop.querySelector('#thMsg');
    var who = doc.getElementById('who');
    animBtn = doc.createElement('button'); animBtn.id = 'thAnim'; animBtn.type = 'button'; animBtn.className = 'who'; animBtn.hidden = true; animBtn.title = 'Hidupkan / matikan animasi tema';
    if (who && who.parentNode) who.parentNode.insertBefore(animBtn, who); else doc.body.appendChild(animBtn);

    btn.onclick = function (e) { e.stopPropagation(); openPop(pop.hidden) };
    pop.addEventListener('click', function (e) {
      e.stopPropagation(); var b = e.target.closest('.thi'); if (b) setTheme(b.dataset.th);
    });
    doc.addEventListener('click', function (e) { if (!pop.hidden && !e.target.closest('#thPop,#thBtn')) openPop(false) });
    doc.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !pop.hidden) openPop(false) });
    animBtn.onclick = function () { anim = anim === '1' ? '0' : '1'; sv('ui_anim', anim); paint() };
    pop.querySelector('#thUp').onclick = function () { pop.querySelector('#thFile').click() };
    pop.querySelector('#thFile').onchange = function (e) {
      var f = e.target.files[0]; e.target.value = ''; if (!f) return;
      if (!/^image\//.test(f.type)) return say('Pilih file gambar (JPG / PNG).', true);
      say('Memproses foto...');
      toDataUrl(f).then(function (d) { if (!sv('ui_bg', d)) return say('Penyimpanan perangkat penuh, coba foto yang lebih kecil.', true); say('Foto latar dipasang.'); paint() })
        .catch(function (er) { say((er && er.message) || 'Foto gagal diproses.', true) });
    };
    pop.querySelector('#thDel').onclick = function () { try { localStorage.removeItem('ui_bg') } catch (e) {} say('Foto latar dihapus.'); paint() };
    var rz = 0; window.addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(function () { if ((worker || engine) && measure()) send({ size: size }) }, 150) });
    doc.addEventListener('visibilitychange', function () { send({ run: !doc.hidden && !!FX[theme] && anim === '1' }) });
    paint();
  }
  if (doc.body) build(); else doc.addEventListener('DOMContentLoaded', build);
})();