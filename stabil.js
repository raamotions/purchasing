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
  let dirty = false;
  document.addEventListener('visibilitychange', () => { if (!document.hidden && dirty) { dirty = false; window.refreshSoon() } });
  function tryRefresh() {
    if (document.hidden) { dirty = true; timer = 0; return } // tab tidak terlihat: tidak perlu menggambar ulang, cukup saat dibuka lagi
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
  css.textContent = '#pList svg[data-bc]{display:block;width:180px!important;min-width:180px;height:40px!important}#pList svg[data-bc],#pList [data-qr]{cursor:zoom-in}#pList [data-qr]{width:52px;min-height:52px}' +
    // latar jadi lapisan tersendiri (dikerjakan kartu grafis), tidak digambar ulang tiap scroll
    'body{background-attachment:scroll!important}' +
    'body::before{content:"";position:fixed;inset:0;z-index:-2;pointer-events:none;transform:translateZ(0);background:var(--bgfx,var(--bg))}' +
    'body[data-thbg]::before{background:inherit;background-attachment:scroll!important}';
  document.head.appendChild(css);
  // ketuk Barcode / QR di Database Produk untuk memperbesar (agar mudah di-scan)
  addEventListener('click', e => {
    const hit = e.target.closest && e.target.closest('#pList svg[data-bc], #pList [data-qr]');
    if (!hit) return;
    const bc = hit.matches('svg[data-bc]'), pic = (bc ? hit : hit.querySelector('svg'));
    if (!pic) return;
    const box = document.createElement('div'), card = document.createElement('div'), copy = pic.cloneNode(true), txt = document.createElement('b');
    box.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;cursor:zoom-out';
    card.style.cssText = 'background:#fff;color:#000;padding:24px 12px;border-radius:12px;text-align:center;width:min(94vw,540px)';
    copy.removeAttribute('data-bc');
    copy.style.cssText = bc ? 'display:block;width:100%;height:140px' : 'display:block;width:260px;height:260px;margin:0 auto';
    txt.textContent = bc ? hit.dataset.bc : hit.dataset.qr; txt.style.cssText = 'display:block;margin-top:12px;word-break:break-all';
    card.append(copy, txt); box.append(card); box.onclick = () => box.remove(); document.body.append(box);
  });
  if (document.querySelector('#pr.on')) window.renderProducts();
})();