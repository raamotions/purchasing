/* Stabil & ringan: tampilan tidak melompat saat data masuk, Barcode/QR digambar hanya saat terlihat. */
(function () {
  // ---- 1. simpan posisi geser & bagian yang dibuka, lalu kembalikan setelah digambar ulang
  const PARTS = '.tw, details, textarea';
  const keyed = () => {
    const n = {}, out = new Map();
    document.querySelectorAll(PARTS).forEach(el => {
      const box = el.closest('.sec, .modal'), sum = el.tagName === 'DETAILS' && el.querySelector('summary');
      const tr = el.closest('tr'), first = tr && tr.querySelector('td');
      const base = [box && box.id, el.tagName, el.id, sum ? sum.textContent.trim() : '', first ? first.textContent.trim() : ''].join('|');
      n[base] = (n[base] || 0) + 1; out.set(base + '#' + n[base], el);
    });
    return out;
  };
  let depth = 0;
  function keep(fn) {
    return function () {
      if (depth) return fn.apply(this, arguments);
      const before = [...keyed()].map(([k, el]) => [k, el.scrollLeft, el.scrollTop, el.open]);
      depth++;
      try { return fn.apply(this, arguments); }
      finally {
        depth--;
        const now = keyed();
        before.forEach(([k, x, y, open]) => {
          const el = now.get(k); if (!el) return;
          if (open) el.open = true;
          if (x) el.scrollLeft = x;
          if (y) el.scrollTop = y;
        });
      }
    };
  }
  ['refresh', 'renderProducts', 'renderOw', 'renderTable', 'renderReqs', 'renderGd', 'renderBr', 'renderDl', 'renderRw', 'renderBd', 'renderSc', 'renderSn', 'renderCf']
    .forEach(n => { if (typeof window[n] === 'function') window[n] = keep(window[n]); });

  // ---- 2. data dari server: tunggu sampai pengguna selesai menggeser / mengetik / memilih
  let touched = 0, timer = 0, since = 0;
  ['touchstart', 'touchmove', 'wheel', 'pointerdown', 'scroll', 'keydown'].forEach(ev =>
    addEventListener(ev, () => { touched = Date.now(); }, { capture: true, passive: true }));
  function tryRefresh() {
    const a = document.activeElement, field = a && a.matches('input, textarea, select');
    const waited = Date.now() - since;
    const busy = Date.now() - touched < 1500 || (field && (a.closest('#ow') || waited < 8000));
    if (busy) { timer = setTimeout(tryRefresh, 700); return; }
    timer = 0; window.refresh();
  }
  window.refreshSoon = () => { if (timer) return; since = Date.now(); timer = setTimeout(tryRefresh, 600); };

  // ---- 3. Barcode & QR: gambar hanya untuk baris yang tampil di layar
  if ('IntersectionObserver' in window && typeof window.pdDraw === 'function') {
    const draw = tr => {
      tr.querySelectorAll('svg[data-bc]').forEach(s => { try { JsBarcode(s, s.dataset.bc, { format: 'CODE128', width: 2, height: 56, displayValue: false, margin: 0, marginLeft: 20, marginRight: 20, background: '#ffffff' }); s.setAttribute('preserveAspectRatio', 'none'); } catch (e) { s.replaceWith('-'); } });
      tr.querySelectorAll('[data-qr]').forEach(d => { try { const q = qrcode(0, 'M'); q.addData(d.dataset.qr); q.make(); d.innerHTML = q.createSvgTag({ cellSize: 2, margin: 0, scalable: true }); } catch (e) { d.textContent = '-'; } });
    };
    const io = new IntersectionObserver(list => list.forEach(x => { if (x.isIntersecting) { io.unobserve(x.target); draw(x.target); } }), { rootMargin: '500px' });
    window.pdDraw = () => { io.disconnect(); document.querySelectorAll('#pList tbody tr').forEach(tr => io.observe(tr)); };
  }

  // ---- 4. tampilan: ukuran tetap untuk Barcode/QR + latar tidak digambar ulang saat scroll di HP
  const css = document.createElement('style');
  css.textContent = '#pList svg[data-bc]{display:block;width:460px!important;min-width:460px;height:56px!important}@media(max-width:700px){#pList svg[data-bc]{width:300px!important;min-width:300px}}#pList [data-qr]{width:52px;min-height:52px}' +
    // latar jadi lapisan tersendiri (dikerjakan kartu grafis), tidak digambar ulang tiap scroll
    'body{background-attachment:scroll!important}' +
    'body::before{content:"";position:fixed;inset:0;z-index:-2;pointer-events:none;transform:translateZ(0);background:var(--bgfx,var(--bg))}' +
    'body[data-thbg]::before{background:inherit;background-attachment:scroll!important}' +
    'html.gulir #thFx{display:none}';
  // animasi tema disembunyikan sementara selama scroll
  let stop = 0;
  addEventListener('scroll', () => { document.documentElement.classList.add('gulir'); clearTimeout(stop); stop = setTimeout(() => document.documentElement.classList.remove('gulir'), 250); }, { capture: true, passive: true });
  document.head.appendChild(css);
  if (document.querySelector('#pr.on')) window.renderProducts();
})();