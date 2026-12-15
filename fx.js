/* MESIN ANIMASI TEMA.
   File ini dipakai dua cara: (1) sebagai Web Worker, sehingga animasi berjalan di jalur terpisah dan TIDAK ikut berhenti
   saat aplikasi sibuk memuat / menggambar data; (2) cadangan di halaman biasa bila HP tidak mendukung OffscreenCanvas. */
(function (scope) {
  'use strict';
  var isWorker = typeof document === 'undefined';
  var rnd = function (a, b) { return a + Math.random() * (b - a) }, pick = function (a) { return a[Math.floor(Math.random() * a.length)] };
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)) };
  var PI2 = Math.PI * 2;
  function makeCanvas(w, h) {
    if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
    var c = document.createElement('canvas'); c.width = w; c.height = h; return c;
  }

  function createEngine(cv) {
    var cx = cv.getContext('2d'), W = 0, H = 0, dpr = 1, raf = 0, last = 0, fx = null, run = false, name = '', santa = null, slow = 0, frames = 0;
    var next = scope.requestAnimationFrame ? function (f) { return scope.requestAnimationFrame(f) } : function (f) { return setTimeout(function () { f(performance.now()) }, 16) };
    var cancel = scope.requestAnimationFrame ? function (id) { scope.cancelAnimationFrame(id) } : clearTimeout;
  /* ---- pink: love-love turun perlahan ---- */
  function heart(x, y, s, rot, c, a) {
    var k = s / 2; cx.save(); cx.translate(x, y); cx.rotate(rot); cx.globalAlpha = a; cx.fillStyle = c; cx.beginPath();
    cx.moveTo(0, k * 0.9); cx.bezierCurveTo(-k * 1.6, -k * 0.2, -k * 0.8, -k * 1.5, 0, -k * 0.6);
    cx.bezierCurveTo(k * 0.8, -k * 1.5, k * 1.6, -k * 0.2, 0, k * 0.9); cx.fill(); cx.restore();
  }
  function fxPink() {
    var P = [], n = Math.round(clamp(W / 40, 14, 34)), cols = ['#ff6fa5', '#ff9ec4', '#e0508a', '#ffb3d1', '#f2428a'];
    var mk = function (top) { return { x: rnd(0, W), y: top ? rnd(-60, -10) : rnd(0, H), s: rnd(9, 24), v: rnd(24, 48), sw: rnd(0, PI2), sa: rnd(10, 22), a: rnd(0.35, 0.8), c: pick(cols) } };
    for (var i = 0; i < n; i++) P.push(mk(false));
    return { step: function (dt) {
      for (var i = 0; i < P.length; i++) {
        var p = P[i]; p.y += p.v * dt; p.sw += dt * 0.9;
        heart(p.x + Math.sin(p.sw) * p.sa, p.y, p.s, Math.sin(p.sw) * 0.35, p.c, p.a);
        if (p.y > H + 30) P[i] = mk(true);
      }
    } };
  }

  /* ---- christmas: salju + siluet Santa terbang ---- */
  function fxXmas() {
    var S = [], n = Math.round(clamp(W / 13, 40, 110));
    var mk = function (top) { return { x: rnd(0, W), y: top ? rnd(-20, -4) : rnd(0, H), r: rnd(1.4, 4), v: rnd(22, 52), sw: rnd(0, PI2), sa: rnd(6, 18) } };
    for (var i = 0; i < n; i++) S.push(mk(false));
    var sn = { on: false, x: 0, y: 0, w: 220, v: 0, t: 0 }, wait = 2.5, tw = [];
    return { step: function (dt) {
      var i, p;
      cx.lineWidth = 0.8; cx.fillStyle = 'rgba(255,255,255,.95)'; cx.strokeStyle = 'rgba(110,150,185,.6)';
      cx.beginPath();
      for (i = 0; i < S.length; i++) {
        p = S[i]; p.y += p.v * dt; p.sw += dt * 0.7; var x = p.x + Math.sin(p.sw) * p.sa;
        cx.moveTo(x + p.r, p.y); cx.arc(x, p.y, p.r, 0, PI2);
        if (p.y > H + 8) S[i] = mk(true);
      }
      cx.fill(); cx.stroke();
      wait -= dt;
      if (!sn.on && wait <= 0) { sn.on = true; sn.w = clamp(W * 0.17, 150, 260); sn.x = -sn.w; sn.t = 0; sn.v = (W + sn.w * 2) / 20; sn.y0 = H * rnd(0.1, 0.28) }
      if (sn.on) {
        sn.t += dt; sn.x += sn.v * dt; sn.y = sn.y0 + Math.sin(sn.t * 1.3) * 16;
        var h = sn.w * 110 / 330, tilt = Math.cos(sn.t * 1.3) * 0.05;
        if (Math.random() < dt * 14) tw.push({ x: sn.x + rnd(0, sn.w * 0.3), y: sn.y + h * rnd(0.5, 0.9), l: 1 });
        if (santa) { cx.save(); cx.globalAlpha = 0.7; cx.translate(sn.x + sn.w / 2, sn.y + h / 2); cx.rotate(tilt); cx.drawImage(santa, -sn.w / 2, -h / 2, sn.w, h); cx.restore() }
        if (sn.x > W + 10) { sn.on = false; wait = rnd(9, 16) }
      }
      for (i = tw.length - 1; i >= 0; i--) {
        var q = tw[i]; q.l -= dt * 0.9; q.y += 10 * dt; if (q.l <= 0) { tw.splice(i, 1); continue }
        cx.globalAlpha = q.l * 0.9; cx.fillStyle = '#f4c542'; cx.beginPath(); cx.arc(q.x, q.y, 1.8 * q.l + 0.4, 0, PI2); cx.fill(); cx.globalAlpha = 1;
      }
    } };
  }

  /* ---- kembang api (dipakai gold & chinese new year) ---- */
  function fireworks(pal, gapMin, gapMax, maxRockets, maxSparks) {
    var R = [], S = [], timer = rnd(0.4, 1);
    return function (dt) {
      var i;
      timer -= dt;
      if (timer <= 0 && R.length < maxRockets && S.length < maxSparks) {
        var ty = H * rnd(0.12, 0.42), t = rnd(0.9, 1.3);
        R.push({ x: rnd(W * 0.12, W * 0.88), y: H + 8, vy: -(H - ty) / t, ty: ty, c: pick(pal) }); timer = rnd(gapMin, gapMax);
      }
      cx.lineCap = 'round';
      for (i = R.length - 1; i >= 0; i--) {
        var r = R[i]; r.y += r.vy * dt;
        cx.globalAlpha = 0.85; cx.strokeStyle = r.c; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(r.x, r.y); cx.lineTo(r.x, r.y + 16); cx.stroke();
        if (r.y <= r.ty) {
          var n = Math.round(rnd(46, 66)), c2 = pick(pal), sp = rnd(120, 190);
          for (var k = 0; k < n; k++) { var a = k / n * PI2 + rnd(-0.05, 0.05), v = sp * rnd(0.5, 1); S.push({ x: r.x, y: r.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: rnd(1, 1.6), m: 1.6, c: k % 3 ? r.c : c2 }); }
          R.splice(i, 1);
        }
      }
      for (i = S.length - 1; i >= 0; i--) {
        var s = S[i]; s.l -= dt; if (s.l <= 0) { S.splice(i, 1); continue }
        s.vx *= 1 - 1.3 * dt; s.vy = s.vy * (1 - 1.3 * dt) + 95 * dt; s.x += s.vx * dt; s.y += s.vy * dt;
        cx.globalAlpha = clamp(s.l / 0.9, 0, 1) * (0.7 + Math.random() * 0.3); cx.fillStyle = s.c; cx.beginPath(); cx.arc(s.x, s.y, 1.2 + clamp(s.l, 0, 1) * 1.1, 0, PI2); cx.fill();
      }
      cx.globalAlpha = 1;
    };
  }
  function fxGold() {
    var C = [], n = Math.round(clamp(W / 42, 14, 30)), cols = ['#e6b422', '#b9bcc6', '#e0245e', '#ff8c00', '#f4d03f'];
    var mk = function (top) { return { x: rnd(0, W), y: top ? rnd(-20, -5) : rnd(0, H), w: rnd(6, 10), h: rnd(3, 5), v: rnd(36, 68), sw: rnd(0, PI2), sa: rnd(10, 24), sp: rnd(2, 5), r: rnd(0, PI2), c: pick(cols) } };
    for (var i = 0; i < n; i++) C.push(mk(false));
    var fw = fireworks(['#e6a800', '#ff8c00', '#e0245e', '#d4a017', '#c026d3'], 1.1, 2.3, 2, 140);
    return { step: function (dt) {
      fw(dt);
      for (var i = 0; i < C.length; i++) {
        var p = C[i]; p.y += p.v * dt; p.sw += dt * 1.1; p.r += dt * p.sp;
        cx.save(); cx.translate(p.x + Math.sin(p.sw) * p.sa, p.y); cx.rotate(Math.sin(p.sw) * 0.6); cx.scale(1, Math.cos(p.r)); cx.globalAlpha = 0.85; cx.fillStyle = p.c; cx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); cx.restore();
        if (p.y > H + 12) C[i] = mk(true);
      }
    } };
  }

  /* ---- chinese new year: lampion terbang, kembang api, kambing api berjalan ---- */
  var LW = 38, lSprite = null; // ukuran acuan stempel lampion
  function lantern(x, y, w, sw, a) {
    if (!lSprite) {
      var side = Math.ceil(LW * 3.4), main = cx;
      lSprite = makeCanvas(side * 2, side * 2); cx = lSprite.getContext('2d'); cx.scale(2, 2); paintLantern(side / 2, side / 2, LW); cx = main;
    }
    var size = Math.ceil(LW * 3.4) * w / LW;
    cx.save(); cx.translate(x, y); cx.rotate(Math.sin(sw) * 0.07); cx.globalAlpha = a; cx.drawImage(lSprite, -size / 2, -size / 2, size, size); cx.restore();
  }
  function paintLantern(x, y, w) {
    var h = w * 1.15; cx.save(); cx.translate(x, y);
    var gr = cx.createRadialGradient(0, 0, 2, 0, 0, w * 1.6); gr.addColorStop(0, 'rgba(255,190,80,.5)'); gr.addColorStop(1, 'rgba(255,190,80,0)');
    cx.fillStyle = gr; cx.fillRect(-w * 1.7, -w * 1.7, w * 3.4, w * 3.4);
    cx.strokeStyle = '#d4a017'; cx.lineWidth = 1.2; cx.beginPath(); cx.moveTo(0, -h / 2 - 7); cx.lineTo(0, -h / 2); cx.stroke();
    cx.fillStyle = '#d4121f'; cx.beginPath(); cx.ellipse(0, 0, w / 2, h / 2, 0, 0, PI2); cx.fill();
    cx.strokeStyle = 'rgba(255,214,110,.6)'; cx.lineWidth = 1; cx.beginPath(); cx.ellipse(0, 0, w * 0.2, h / 2, 0, 0, PI2); cx.stroke();
    cx.fillStyle = '#e9b52a'; cx.fillRect(-w * 0.22, -h / 2 - 3, w * 0.44, 5); cx.fillRect(-w * 0.22, h / 2 - 2, w * 0.44, 5);
    cx.strokeStyle = '#e9b52a'; cx.lineWidth = 1.4; cx.beginPath(); cx.moveTo(0, h / 2 + 3); cx.lineTo(0, h / 2 + 12); cx.stroke();
    cx.beginPath(); cx.arc(0, h / 2 + 13, 2, 0, PI2); cx.fillStyle = '#e9b52a'; cx.fill(); cx.restore();
  }
  function flame(x, y, h, w, t, i) {
    var tip = Math.sin(t * 9 + i * 1.7) * w * 0.7;
    cx.beginPath(); cx.moveTo(x - w, y); cx.quadraticCurveTo(x - w * 0.5, y - h * 0.55, x + tip, y - h);
    cx.quadraticCurveTo(x + w * 0.5, y - h * 0.5, x + w, y); cx.closePath(); cx.fill();
  }
  function goat(x, y, dir, s, ph, t) {
    var bob = Math.sin(ph * 2) * 1.2, i;
    cx.save(); cx.translate(x, y); cx.scale(dir * s, s); cx.lineCap = 'round'; cx.lineJoin = 'round';
    var leg = function (hx, off, col) {
      var a = Math.sin(ph + off) * 0.55, lift = Math.max(0, Math.cos(ph + off)) * 3, kx = hx + Math.sin(a) * 9, ky = -20 + bob + Math.cos(a) * 9;
      cx.strokeStyle = col; cx.lineWidth = 4.6; cx.beginPath(); cx.moveTo(hx, -20 + bob); cx.lineTo(kx, ky); cx.lineTo(kx + Math.sin(a * 0.5) * 6, -2 - lift); cx.stroke();
      cx.strokeStyle = '#e9b52a'; cx.lineWidth = 3; cx.beginPath(); cx.moveTo(kx + Math.sin(a * 0.5) * 6, -3 - lift); cx.lineTo(kx + Math.sin(a * 0.5) * 6, -1.5 - lift); cx.stroke();
    };
    leg(14, Math.PI, '#5b0f0a'); leg(-16, 0, '#5b0f0a');
    var bg = cx.createLinearGradient(0, -40, 0, -16); bg.addColorStop(0, '#d33a1f'); bg.addColorStop(1, '#7a130c');
    cx.fillStyle = bg; cx.beginPath(); cx.ellipse(0, -28 + bob, 24, 12, 0, 0, PI2); cx.fill();
    cx.beginPath(); cx.moveTo(14, -35 + bob); cx.lineTo(25, -50 + bob); cx.lineTo(33, -45 + bob); cx.lineTo(23, -24 + bob); cx.closePath(); cx.fill();
    cx.beginPath(); cx.ellipse(33, -47 + bob, 9, 5.5, 0.35, 0, PI2); cx.fill();
    cx.beginPath(); cx.moveTo(38, -43 + bob); cx.lineTo(41, -33 + bob); cx.lineTo(34, -41 + bob); cx.fill();
    cx.beginPath(); cx.ellipse(26, -53 + bob, 5, 2.3, -0.6, 0, PI2); cx.fill();
    cx.beginPath(); cx.moveTo(-23, -32 + bob); cx.lineTo(-30, -38 + bob); cx.lineTo(-25, -28 + bob); cx.fill();
    cx.fillStyle = '#ffe27a'; cx.beginPath(); cx.arc(34, -49 + bob, 1.4, 0, PI2); cx.fill();
    cx.strokeStyle = '#f2c14e'; cx.lineWidth = 3.2; cx.beginPath(); cx.moveTo(30, -52 + bob); cx.quadraticCurveTo(28, -68 + bob, 14, -65 + bob); cx.moveTo(34, -52 + bob); cx.quadraticCurveTo(36, -66 + bob, 25, -68 + bob); cx.stroke();
    leg(16, 0, '#7d140d'); leg(-14, Math.PI, '#7d140d');
    var cols = ['rgba(255,80,20,.9)', 'rgba(255,164,27,.92)', 'rgba(255,226,122,.95)'];
    for (var L = 0; L < 3; L++) {
      cx.fillStyle = cols[L];
      for (i = 0; i < 6; i++) flame(-16 + i * 6.4, -38 + bob, (16 - L * 4.5) + Math.sin(t * 7 + i) * 3, 4.2 - L * 1, t, i);
      flame(14, -64 + bob, 11 - L * 3 + Math.sin(t * 8) * 2, 3 - L * 0.6, t, 9); flame(-29, -37 + bob, 12 - L * 3.5 + Math.sin(t * 8 + 2) * 2, 3.2 - L * 0.7, t, 4);
    }
    cx.restore();
  }
  function fxCny() {
    var Ls = [], n = Math.round(clamp(W / 190, 3, 8)), fw = fireworks(['#ff3b30', '#f5b301', '#ff7a00', '#ff4d94', '#d4121f'], 2.4, 4.4, 1, 90);
    var mk = function (init) { return { x: rnd(0.04, 0.96) * W, y: init ? rnd(0, H) : H + 60, w: rnd(24, 38), v: rnd(14, 26), sw: rnd(0, PI2), sa: rnd(10, 22), a: rnd(0.75, 0.95) } };
    for (var i = 0; i < n; i++) Ls.push(mk(true));
    var G = { x: W * 0.1, dir: 1, ph: 0, t: 0 }, E = [];
    return { step: function (dt) {
      var i, p;
      fw(dt);
      for (i = 0; i < Ls.length; i++) { p = Ls[i]; p.y -= p.v * dt; p.sw += dt * 0.8; lantern(p.x + Math.sin(p.sw) * p.sa, p.y, p.w, p.sw, p.a); if (p.y < -70) Ls[i] = mk(false) }
      var s = clamp(W / 1300, 0.85, 1.25), sp = 26;
      G.t += dt; G.ph += dt * 3.4; G.x += G.dir * sp * dt;
      if (G.x > W - 70) G.dir = -1; else if (G.x < 70) G.dir = 1;
      if (Math.random() < dt * 18) E.push({ x: G.x + G.dir * rnd(-16, 14) * s, y: H - 6 - 40 * s, vy: -rnd(24, 46), vx: rnd(-8, 8), l: 1 });
      goat(G.x, H - 4, G.dir, s, G.ph, G.t);
      for (i = E.length - 1; i >= 0; i--) { var e = E[i]; e.l -= dt * 1.1; if (e.l <= 0) { E.splice(i, 1); continue } e.x += e.vx * dt; e.y += e.vy * dt; cx.globalAlpha = e.l; cx.fillStyle = e.l > 0.5 ? '#ffb02e' : '#ff5a1f'; cx.beginPath(); cx.arc(e.x, e.y, 1.7 * e.l + 0.4, 0, PI2); cx.fill() }
      cx.globalAlpha = 1;
    } };
  }
    var FX = { pink: fxPink, xmas: fxXmas, gold: fxGold, cny: fxCny };

    function applySize() { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cx.setTransform(dpr, 0, 0, dpr, 0, 0) }
    function loop(t) {
      raf = next(loop);
      var gap = t - last, dt = Math.min(0.05, gap / 1000 || 0.016); last = t;
      // HP kurang kuat (rata-rata di bawah ~40 fps): turunkan resolusi kanvas sekali
      if (dpr > 1 && gap < 250) { slow += gap; if (++frames === 120) { if (slow / frames > 25) { dpr = 1; applySize() } slow = frames = 0 } }
      cx.clearRect(0, 0, W, H); if (fx) fx.step(dt);
    }
    function halt() { if (raf) cancel(raf); raf = 0 }
    function play() { if (raf || !run || !fx) return; last = performance.now(); raf = next(loop) }
    return {
      msg: function (m) {
        if (m.santa) santa = m.santa;
        if (m.size) { W = m.size.w; H = m.size.h; dpr = m.size.dpr; applySize() }
        if ('theme' in m && m.theme !== name) { name = m.theme; halt(); cx.clearRect(0, 0, W, H); fx = FX[name] ? FX[name]() : null }
        if ('run' in m) { run = m.run; if (!run) { halt(); if (m.clear) cx.clearRect(0, 0, W, H) } }
        play();
      }
    };
  }

  if (isWorker) {
    var engine = null;
    scope.onmessage = function (e) { var m = e.data; if (m.canvas) engine = createEngine(m.canvas); if (engine) engine.msg(m) };
  } else scope.createFxEngine = createEngine;
})(self);
