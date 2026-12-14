/* Deteksi Anomali & Ringkasan Harian (tab di Dashboard Khusus: Owner & Dev).
   Semua dihitung di perangkat dari data yang sudah dimuat aplikasi (tidak menambah pembacaan Firestore).
   Tab ditempel ke renderOw() lewat window.tabAnom / window.tabDaily. */
(() => {
  const DAY = 864e5, SEV = { high: 'Tinggi', mid: 'Sedang', low: 'Rendah' }, SO = { high: 0, mid: 1, low: 2 };
  const copyTxt = (t, ok, bad) => { const fb = () => { const x = document.createElement('textarea'); x.value = t; x.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(x); x.select(); let r = false; try { r = document.execCommand('copy') } catch (e) { } x.remove(); r ? ok() : bad() }; if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(ok, fb); else fb() };
  const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v) } catch (e) { return d } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch (e) { } };
  const med = a => { if (!a.length) return 0; const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2 };
  const lbl = r => normName(r.prod) + (r.vn ? ' · ' + normName(r.vn) : '');
  const firstTs = r => Math.min(...reqHist(r).map(h => h.ts)), lastTs = r => Math.max(...reqHist(r).map(h => h.ts));
  const stamp = t => fmt(t) + ' ' + hm(t);
  const openRet = r => r.status !== 'Done' && r.status !== 'Failed';
  const WDN = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const today = () => dayWIB(Date.now());
  const addDay = (d, n) => new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) + n * DAY).toISOString().slice(0, 10);
  const dayLong = d => { const x = new Date(d + 'T00:00:00Z'); return WDN[x.getUTCDay()] + ', ' + x.getUTCDate() + ' ' + MON[x.getUTCMonth()] + ' ' + x.getUTCFullYear() };

  /* =============== DETEKSI ANOMALI =============== */
  function anomalies() {
    const now = Date.now(), out = [], add = o => out.push(o);
    const safe = (name, fn) => { try { fn() } catch (e) { console.error('anomali:' + name, e) } };

    // 1. jumlah pengajuan jauh di atas kebiasaan produk itu sendiri
    safe('lonjak', () => {
      const by = new Map();
      reqs.forEach(r => reqEntries(r).forEach(e => { const k = normName(r.prod); if (!by.has(k)) by.set(k, []); by.get(k).push({ n: e.n, ts: e.ts, r }) }));
      by.forEach((L, k) => {
        if (L.length < 6) return; // butuh cukup riwayat sebagai pembanding
        L.forEach(x => {
          if (now - x.ts > 7 * DAY || x.n <= 0) return;
          const m = med(L.filter(y => y !== x).map(y => y.n));
          if (m > 0 && x.n >= 3 * m && x.n - m >= 10) add({ id: 'lonjak:' + x.r.id + ':' + x.ts, sev: x.n >= 5 * m ? 'high' : 'mid', cat: 'Jumlah pengajuan', ts: x.ts, adms: [x.r.adm], title: k + (x.r.vn ? ' · ' + normName(x.r.vn) : '') + ': ' + nf(x.n) + ' pcs dalam sekali input', detail: 'Biasanya sekitar ' + nf(Math.round(m)) + ' pcs per input (dibanding ' + (L.length - 1) + ' input lain). Diinput ' + stamp(x.ts) + ' oleh ' + (x.r.adm || NO_ADM) + '. Pastikan tidak salah ketik (mis. nol kelebihan).' });
        });
      });
    });

    // 2. input ganda: dua input jumlah sama dalam < 10 menit, atau dua pengajuan terbuka yang identik
    safe('ganda', () => {
      reqs.forEach(r => {
        const E = reqEntries(r).sort((a, b) => a.ts - b.ts);
        for (let i = 1; i < E.length; i++) {
          if (now - E[i].ts > 14 * DAY || E[i].n <= 0 || E[i].n !== E[i - 1].n || E[i].ts - E[i - 1].ts >= 10 * 60000) continue;
          add({ id: 'dobel:' + r.id + ':' + E[i].ts, sev: 'mid', cat: 'Input ganda', ts: E[i].ts, adms: [r.adm], title: lbl(r) + ': ' + nf(E[i].n) + ' pcs diinput dua kali', detail: 'Dua input dengan jumlah sama hanya berjarak ' + Math.max(1, Math.round((E[i].ts - E[i - 1].ts) / 60000)) + ' menit (' + hm(E[i - 1].ts) + ' dan ' + hm(E[i].ts) + ', ' + fmt(E[i].ts) + ') oleh ' + (r.adm || NO_ADM) + '. Mungkin tombol kirim tertekan dua kali.' });
        }
      });
      const g = new Map();
      reqs.filter(r => r.ada < r.min).forEach(r => { const k = [normName(r.prod), normName(r.vn), r.src || '', r.tahap || 0].join('|'); if (!g.has(k)) g.set(k, []); g.get(k).push(r) });
      g.forEach((L, k) => { if (L.length > 1) add({ id: 'kembar:' + L.map(r => r.id).sort().join(','), sev: 'mid', cat: 'Input ganda', ts: Math.max(...L.map(lastTs)), title: lbl(L[0]) + ': ' + L.length + ' baris pengajuan identik yang sama-sama belum selesai', detail: 'Produk, varian, asal, dan tahap sama. Kemungkinan satu pengajuan terinput berulang; pertimbangkan digabung atau dihapus salah satu.', list: L.map(r => ({ adm: r.adm, t: 'Diminta ' + nf(r.min) + ' · ada ' + nf(r.ada) + ' · ' + stamp(firstTs(r)) + ' · ' + (r.adm || NO_ADM) })) }) });
    });

    // 3. barang yang diterima melebihi yang diajukan
    safe('lebih', () => {
      reqs.forEach(r => {
        if (!(r.min > 0) || r.ada - r.min < 5 || r.ada < r.min * 1.2 || now - lastTs(r) > 30 * DAY) return;
        add({ id: 'lebih:' + r.id + ':' + r.ada, sev: r.ada >= r.min * 2 ? 'high' : 'mid', cat: 'Penerimaan melebihi', ts: lastTs(r), adms: [r.adm], title: lbl(r) + ': diterima ' + nf(r.ada) + ' dari diajukan ' + nf(r.min), detail: 'Kelebihan ' + nf(r.ada - r.min) + ' pcs (' + Math.round(r.ada / r.min * 100) + '%). Cek input Purchase atau jumlah pengajuannya.' });
      });
    });

    // 4. pengajuan macet
    safe('macet', () => {
      const L = reqs.filter(r => r.ada < r.min && now - firstTs(r) > 7 * DAY).sort((a, b) => firstTs(a) - firstTs(b));
      if (!L.length) return;
      const old = L.filter(r => now - firstTs(r) > 14 * DAY).length;
      add({ id: 'macet:' + L.length + ':' + old, sev: old ? 'mid' : 'low', cat: 'Pengajuan macet', ts: firstTs(L[L.length - 1]), title: L.length + ' pengajuan belum terpenuhi lebih dari 7 hari' + (old ? ' (' + old + ' di antaranya lebih dari 14 hari)' : ''), detail: 'Total kekurangan ' + nf(L.reduce((s, r) => s + (r.min - r.ada), 0)) + ' pcs. Yang terlama ditampilkan dulu.', list: L.slice(0, 40).map(r => ({ adm: r.adm, t: lbl(r) + ' · kurang ' + nf(r.min - r.ada) + ' pcs · ' + Math.floor((now - firstTs(r)) / DAY) + ' hari · ' + (r.adm || NO_ADM) })) });
    });

    // 5. retur
    safe('retur-lewat', () => {
      const L = returns.filter(r => openRet(r) && dueDiff(r) !== null && dueDiff(r) < 0).sort((a, b) => dueDiff(a) - dueDiff(b));
      if (L.length) add({ id: 'lewat:' + L.map(r => r.id).join(',').length + ':' + L.length, sev: 'high', cat: 'Retur lewat deadline', ts: now, title: L.length + ' retur melewati due date tetapi belum Done / Failed', detail: 'Segera ditindaklanjuti atau diubah statusnya jika sudah selesai.', list: L.slice(0, 40).map(r => ({ adm: r.adm, t: (r.toko || '-') + ' · resi ' + r.resi + ' · ID ' + r.oid + ' · due ' + dueTxt(r) + ' (lewat ' + Math.abs(dueDiff(r)) + ' hari) · ' + r.status })) });
    });
    safe('retur-ganda', () => {
      const g = new Map();
      returns.forEach(r => { const k = String(r.resi || '').trim().toUpperCase(); if (!k) return; if (!g.has(k)) g.set(k, []); g.get(k).push(r) });
      g.forEach((L, k) => { if (L.length > 1 && now - Math.max(...L.map(r => r.ts)) <= 30 * DAY) add({ id: 'resigand:' + k + ':' + L.length, sev: 'mid', cat: 'Retur ganda', ts: Math.max(...L.map(r => r.ts)), title: 'Resi ' + k + ' tercatat ' + L.length + ' kali di Retur', detail: 'Kemungkinan input dobel (kompensasi bisa terhitung dua kali).', list: L.map(r => ({ adm: r.adm, t: stamp(r.ts) + ' · ID ' + r.oid + ' · ' + r.status + ' · ' + rp(r.komp) + ' · ' + (r.adm || NO_ADM) })) }) });
    });
    safe('retur-komp', () => {
      const v = returns.map(r => Number(r.komp) || 0).filter(x => x > 0);
      if (v.length < 5) return;
      const m = med(v);
      returns.forEach(r => { const k = Number(r.komp) || 0; if (k >= 3 * m && k >= 100000 && now - r.ts <= 30 * DAY) add({ id: 'komp:' + r.id + ':' + k, sev: 'mid', cat: 'Kompensasi besar', ts: r.ts, adms: [r.adm], title: 'Kompensasi ' + rp(k) + ' · resi ' + r.resi, detail: 'Sekitar ' + (k / m).toFixed(1).replace('.', ',') + 'x median kompensasi retur (' + rp(Math.round(m)) + '). Toko ' + (r.toko || '-') + ', diinput ' + stamp(r.ts) + ' oleh ' + (r.adm || NO_ADM) + '.' }) });
    });
    safe('retur-lonjak', () => {
      const t0 = today(), per = {};
      returns.forEach(r => { const d = dayWIB(r.ts); per[d] = (per[d] || 0) + 1 });
      let s = 0; for (let i = 1; i <= 14; i++) s += per[addDay(t0, -i)] || 0;
      const mean = s / 14, t = per[t0] || 0;
      if (t >= 5 && t >= 2 * Math.max(mean, 1)) add({ id: 'lonjakretur:' + t0 + ':' + t, sev: 'mid', cat: 'Lonjakan retur', ts: now, title: 'Retur hari ini ' + t + ' (rata-rata 14 hari terakhir ' + mean.toFixed(1).replace('.', ',') + ' per hari)', detail: 'Lebih dari dua kali lipat biasanya. Periksa apakah ada produk atau toko yang bermasalah.' });
    });

    // 6. barang retur rusak / lecet berulang pada produk yang sama
    safe('rusak', () => {
      const g = new Map();
      rgoods.forEach(e => { if (e.kind === 'in' && e.src !== 'gd' && RBAD.includes(e.cond) && (Number(e.qty) || 0) > 0 && now - e.ts <= 14 * DAY) { const k = e.name + (e.vn ? ' · ' + e.vn : ''); const o = g.get(k) || { n: 0, q: 0, ts: 0, a: new Set() }; o.a.add(e.adm); o.n++; o.q += Number(e.qty) || 0; o.ts = Math.max(o.ts, e.ts); g.set(k, o) } });
      g.forEach((o, k) => { if (o.n >= 3 || o.q >= 5) add({ id: 'rusak:' + k + ':' + o.n + ':' + o.q, sev: o.q >= 10 ? 'high' : 'mid', cat: 'Barang retur rusak', ts: o.ts, adms: [...o.a], title: k + ': ' + nf(o.q) + ' pcs rusak / lecet (' + o.n + ' catatan) dalam 14 hari', detail: 'Produk yang sama berulang kali kembali dalam kondisi buruk. Cek kualitas barang, kemasan, atau pengiriman.' }) });
    });

    // 7. stok minus
    safe('minus', () => {
      const a = gdStock().filter(x => x.qty < 0), b = stockRows().filter(x => x.qty < 0);
      if (a.length) add({ id: 'minus-gd:' + a.map(x => x.name + x.vn + x.qty).join('|'), sev: 'high', cat: 'Stok minus', ts: now, title: a.length + ' item Barang Gudang bernilai minus', detail: 'Pengeluaran lebih besar dari stok tercatat. Lakukan koreksi stok atau cek pengambilan yang salah.', list: a.slice(0, 20).map(x => ({ t: x.name + (x.vn ? ' · ' + x.vn : '') + ' · ' + nf(x.qty) + ' pcs' })) });
      if (b.length) add({ id: 'minus-db:' + b.map(x => x.prod + x.vn + x.qty).join('|'), sev: 'high', cat: 'Stok minus', ts: now, title: b.length + ' produk di Database Produk bernilai minus', detail: 'Jumlah stok tercatat negatif. Cek Upload Stok / penerimaan Purchase.', list: b.slice(0, 20).map(x => ({ t: x.prod + (x.vn ? ' · ' + x.vn : '') + ' · ' + nf(x.qty) + ' pcs' })) });
    });

    // 8. data tanpa nama admin (masuk sebagai Tamu)
    safe('tamu', () => {
      let n = 0; reqs.forEach(r => { if (!r.adm) reqEntries(r).forEach(e => { if (now - e.ts <= 7 * DAY) n++ }) });
      records.forEach(r => { if (!r.adm && now - r.ts <= 7 * DAY) n++ });
      returns.forEach(r => { if (!r.adm && now - r.ts <= 7 * DAY) n++ });
      if (n) add({ id: 'tamu:' + n, sev: 'low', cat: 'Tanpa nama admin', ts: now, title: n + ' input 7 hari terakhir tidak memiliki nama admin', detail: 'Masuk sebagai Tamu, sehingga tidak bisa dilacak siapa yang menginput.' });
    });

    return out.sort((a, b) => SO[a.sev] - SO[b.sev] || b.ts - a.ts);
  }
  window.anomalies = anomalies;

  let anF = 'all', anIgn = false;
  const ignList = () => new Set(lsGet('pp_anom_ign', []));
  window.tabAnom = () => {
    const all = anomalies(), ign = ignList(), live = all.filter(a => !ign.has(a.id)), c = s => live.filter(a => a.sev === s).length;
    const L = (anIgn ? all : live).filter(a => anF === 'all' || a.sev === anF);
    const chip = (k, t) => `<button type="button" class="anc${anF === k ? ' on' : ''}" data-anf="${k}">${t}</button>`;
    return `<div class="kpis">${kpi('Tinggi', c('high'), 'perlu dicek segera', c('high') ? 'bad' : 'ok')}${kpi('Sedang', c('mid'), 'sebaiknya dicek', c('mid') ? 'mid' : 'ok')}${kpi('Rendah', c('low'), 'catatan', 'ok')}${kpi('Diabaikan', all.length - live.length, 'disembunyikan di perangkat ini')}</div>
    <div class="card"><h3>Deteksi Anomali</h3><p class="hint">Aplikasi memeriksa otomatis data yang tampak janggal: jumlah pengajuan melonjak dibanding kebiasaan produk, input ganda, penerimaan melebihi pengajuan, pengajuan macet, retur lewat deadline atau ganda, kompensasi besar, barang retur rusak berulang, dan stok minus. Ini <b>petunjuk untuk dicek</b>, bukan kesalahan pasti. Klik <b>Abaikan</b> bila sudah dicek / wajar (muncul lagi hanya jika datanya berubah).</p>
      <div class="anfs">${chip('all', 'Semua')}${chip('high', 'Tinggi')}${chip('mid', 'Sedang')}${chip('low', 'Rendah')}<label class="anch"><input type="checkbox" id="anIgn"${anIgn ? ' checked' : ''}> tampilkan yang diabaikan</label></div>
      ${L.map(a => `<div class="an ${a.sev}${ign.has(a.id) ? ' ig' : ''}"><div class="anh"><span class="tag ansv ${a.sev}">${SEV[a.sev]}</span><span class="tag">${esc(a.cat)}</span><b>${esc(a.title)}</b></div><div class="and">${esc(a.detail)}</div>${a.list && a.list.length ? `<details><summary>Lihat rincian (${a.list.length})</summary><ul>${a.list.map(x => '<li>' + esc(x.t) + '</li>').join('')}</ul></details>` : ''}<div class="ana">${ign.has(a.id) ? `<button class="btn ghost sm" type="button" data-anun="${esc(a.id)}">Tampilkan lagi</button>` : `<button class="btn ghost sm" type="button" data-anign="${esc(a.id)}">Abaikan</button>`}</div></div>`).join('') || '<div class="empty">Tidak ada anomali pada kategori ini. 👍</div>'}
    </div>` + empCard();
  };

  /* =============== RINGKASAN HARIAN =============== */
  let dsDay = null; // null = hari ini
  const curDay = () => dsDay || today();
  function metrics(day, adm) {
    const ok = x => !adm || x.adm === adm;
    const m = { day, req: 0, reqPcs: 0, prods: new Set(), top: {}, recN: 0, recPcs: 0, retN: 0, retKomp: 0, rgGood: 0, rgBad: 0, scan: 0, dl: 0 };
    reqs.forEach(r => ok(r) && reqEntries(r).forEach(e => { if (dayWIB(e.ts) === day) { m.req++; m.reqPcs += e.n; const k = normName(r.prod); m.prods.add(k); m.top[k] = (m.top[k] || 0) + e.n } }));
    records.forEach(r => { if (ok(r) && dayWIB(r.ts) === day) { m.recN++; m.recPcs += Number(r.got) || 0 } });
    returns.forEach(r => { if (ok(r) && dayWIB(r.ts) === day) { m.retN++; m.retKomp += Number(r.komp) || 0 } });
    rgoods.forEach(e => { if (ok(e) && e.kind === 'in' && e.src !== 'gd' && (Number(e.qty) || 0) > 0 && dayWIB(e.ts) === day) { RBAD.includes(e.cond) ? m.rgBad += Number(e.qty) : m.rgGood += Number(e.qty) } });
    scans.forEach(d => { if (ok(d) && d.day === day) m.scan += Number(d.n) || (d.r ? d.r.length : 0) });
    downloads.forEach(d => { if (ok(d) && dayWIB(d.ts) === day) m.dl++ });
    return m;
  }
  function snapshot() { // kondisi saat ini (bukan per hari)
    const now = Date.now(), open = reqs.filter(r => r.ada < r.min);
    const due = { h0: [], h1: [], h2: [], late: [] };
    returns.filter(openRet).forEach(r => { const d = dueDiff(r); if (d === null) return; if (d < 0) due.late.push(r); else if (d === 0) due.h0.push(r); else if (d === 1) due.h1.push(r); else if (d === 2) due.h2.push(r) });
    const an = anomalies().filter(a => !ignList().has(a.id));
    return { open, openPcs: open.reduce((s, r) => s + (r.min - r.ada), 0), old7: open.filter(r => now - firstTs(r) > 7 * DAY).length, due, an, high: an.filter(a => a.sev === 'high').length, mid: an.filter(a => a.sev === 'mid').length };
  }
  const topN = (m, n) => Object.entries(m.top).sort((a, b) => b[1] - a[1]).slice(0, n);
  function summaryText(day) {
    const m = metrics(day), s = snapshot(), L = [];
    L.push('*RINGKASAN HARIAN*', dayLong(day), '');
    L.push('*Pengajuan*: ' + m.req + ' input · ' + nf(m.reqPcs) + ' pcs · ' + m.prods.size + ' produk');
    const t = topN(m, 3); if (t.length) L.push('Terbanyak: ' + t.map(([k, v]) => k + ' (' + nf(v) + ')').join(', '));
    L.push('*Purchase diterima*: ' + m.recN + ' catatan · ' + nf(m.recPcs) + ' pcs');
    L.push('*Belum terpenuhi (saat ini)*: ' + s.open.length + ' baris · ' + nf(s.openPcs) + ' pcs' + (s.old7 ? ' · ' + s.old7 + ' lebih dari 7 hari' : ''));
    L.push('', '*Retur masuk*: ' + m.retN + (m.retKomp ? ' · kompensasi ' + rp(m.retKomp) : ''));
    L.push('*Deadline retur*: hari ini ' + s.due.h0.length + ' · besok ' + s.due.h1.length + ' · H-2 ' + s.due.h2.length + ' · lewat ' + s.due.late.length);
    L.push('*Barang retur masuk gudang*: ' + nf(m.rgGood + m.rgBad) + ' pcs (baik ' + nf(m.rgGood) + ', rusak/lecet ' + nf(m.rgBad) + ')');
    L.push('*Scan packing*: ' + nf(m.scan) + ' resi');
    L.push('', '*Anomali*: ' + s.high + ' tinggi · ' + s.mid + ' sedang');
    s.an.filter(a => a.sev === 'high').slice(0, 3).forEach(a => L.push('• ' + a.title));
    return L.join('\n');
  }
  const vs = (a, b, lab) => { if (!b && !a) return 'sama-sama 0'; if (!b) return lab.toLowerCase() + ' 0'; const p = Math.round((a - b) / b * 100); return (p >= 0 ? '▲ ' : '▼ ') + Math.abs(p) + '% vs ' + lab.toLowerCase() };
  window.tabDaily = () => {
    const day = curDay(), m = metrics(day), pv = metrics(addDay(day, -1)), s = snapshot(), isT = day === today();
    const dueRow = (lab, cls, arr) => `<div class="dsr ${cls}"><b>${lab}</b><span>${arr.length ? arr.slice(0, 5).map(r => esc((r.toko || '-') + ' · ' + r.resi)).join('<br>') + (arr.length > 5 ? '<br>+' + (arr.length - 5) + ' lainnya' : '') : '-'}</span><em>${arr.length}</em></div>`;
    const tp = topN(m, 5), mx = tp.length ? tp[0][1] : 1;
    const off = lsGet('pp_ds_off', false);
    return `<div class="card"><h3>Ringkasan Harian</h3><p class="hint">Rangkuman aktivitas satu hari dari data yang ada di aplikasi, siap dikirim ke WhatsApp. Bagian <b>kondisi saat ini</b> (belum terpenuhi, deadline retur, anomali) selalu menunjukkan keadaan sekarang. Ringkasan <b>kemarin</b> juga muncul otomatis sekali sehari saat Owner / Dev pertama membuka aplikasi.</p>
      <div class="exf"><div><label>Tanggal</label><input type="date" id="dsDate" value="${day}"></div><div class="dsb"><button class="btn ghost sm" type="button" data-dsd="today">Hari ini</button> <button class="btn ghost sm" type="button" data-dsd="yest">Kemarin</button></div></div>
      <div class="hint2">${esc(dayLong(day))}${isT ? ' · berjalan sampai sekarang' : ''}</div></div>
    <div class="kpis">${kpi('Pengajuan masuk', nf(m.reqPcs) + ' pcs', m.req + ' input · ' + m.prods.size + ' produk · ' + vs(m.reqPcs, pv.reqPcs, 'Hari sebelumnya'))}${kpi('Purchase diterima', nf(m.recPcs) + ' pcs', m.recN + ' catatan · ' + vs(m.recPcs, pv.recPcs, 'Hari sebelumnya'))}${kpi('Belum terpenuhi', s.open.length + ' baris', nf(s.openPcs) + ' pcs · ' + s.old7 + ' lebih dari 7 hari', s.old7 ? 'mid' : s.open.length ? '' : 'ok')}${kpi('Retur masuk', nf(m.retN), (m.retKomp ? 'kompensasi ' + rp(m.retKomp) + ' · ' : '') + vs(m.retN, pv.retN, 'Hari sebelumnya'), m.retN && m.retN >= 2 * Math.max(1, pv.retN) ? 'mid' : '')}${kpi('Barang retur ke gudang', nf(m.rgGood + m.rgBad) + ' pcs', 'baik ' + nf(m.rgGood) + ' · rusak/lecet ' + nf(m.rgBad), m.rgBad ? 'mid' : '')}${kpi('Scan packing', nf(m.scan) + ' resi', vs(m.scan, pv.scan, 'Hari sebelumnya'))}${kpi('Anomali', s.high + ' tinggi · ' + s.mid + ' sedang', 'buka tab Anomali untuk rincian', s.high ? 'bad' : s.mid ? 'mid' : 'ok')}</div>
    <div class="cols2"><div class="card"><h3>Deadline retur (saat ini)</h3><p class="hint">Retur yang belum Done / Failed.</p>${dueRow('Lewat deadline', 'late', s.due.late)}${dueRow('Hari ini', 'h0', s.due.h0)}${dueRow('Besok (H-1)', 'h1', s.due.h1)}${dueRow('H-2', 'h2', s.due.h2)}</div>
    <div class="card"><h3>Produk paling banyak diajukan</h3><p class="hint">Pada tanggal terpilih.</p>${tp.map(([k, v]) => `<div class="hb"><span>${esc(k)}</span><div class="pb"><i style="width:${pc(v, mx)}%"></i></div><b>${nf(v)}</b></div>`).join('') || '<div class="empty">Belum ada pengajuan pada tanggal ini.</div>'}</div></div>
    <div class="card"><h3>Kirim / salin</h3><p class="hint">Teks di bawah bisa disalin atau langsung dibuka di WhatsApp (pesan tinggal dikirim). Pengiriman otomatis tanpa dibuka manual tidak bisa dilakukan dari aplikasi tanpa server.</p>
      <textarea id="dsTxt" class="dstx" rows="12" readonly>${esc(summaryText(day))}</textarea>
      <label>Nomor WhatsApp tujuan</label><input id="dsWa" type="tel" inputmode="tel" list="waList" autocomplete="off" placeholder="0812xxxxxxxx atau +62812xxxxxxxx" value="${waNums[0] ? '+' + waNums[0] : ''}">
      <div class="msg" id="dsMsg"></div>
      <div class="acts"><button class="btn ghost" type="button" data-dscopy>Salin teks</button><button class="btn wa" type="button" data-dswa>Kirim ke WhatsApp</button></div>
      <label class="anch" style="margin-top:14px"><input type="checkbox" id="dsOff"${off ? ' checked' : ''}> jangan tampilkan ringkasan kemarin otomatis saat membuka aplikasi</label></div>` + empCard();
  };

  /* =============== KIRIM KE KARYAWAN (per akun) =============== */
  const admMap = () => Object.assign({}, store.get('pp_waadm', {}), window.waAdmMap || {});
  const saveAdmMap = m => { window.waAdmMap = m; store.set('pp_waadm', m); if (db) commit([['settings', 'set', { id: 'waadm', map: m, upd: Date.now() }]]) };
  function anomFor(name) { // temuan milik satu admin (yang belum diabaikan)
    const ign = ignList(), out = [];
    anomalies().filter(a => !ign.has(a.id)).forEach(a => {
      if (a.list && a.list.length) { const l = a.list.filter(x => x.adm === name); if (l.length) out.push(Object.assign({}, a, { list: l })) }
      else if (a.adms && a.adms.includes(name)) out.push(a);
    });
    return out;
  }
  function empText(name, day) {
    const m = metrics(day, name), A = anomFor(name), L = [];
    L.push('Halo *' + name + '*, ini rekap akunmu ' + dayLong(day) + ':', '');
    L.push('• Pengajuan: ' + m.req + ' input · ' + nf(m.reqPcs) + ' pcs');
    L.push('• Purchase diinput: ' + m.recN + ' catatan · ' + nf(m.recPcs) + ' pcs');
    if (m.retN) L.push('• Retur diinput: ' + m.retN);
    if (m.rgGood + m.rgBad) L.push('• Barang retur ke gudang: ' + nf(m.rgGood + m.rgBad) + ' pcs (rusak/lecet ' + nf(m.rgBad) + ')');
    if (!A.length) L.push('', 'Tidak ada data janggal dari akunmu. Terima kasih 👍');
    else {
      L.push('', '*Mohon recheck ' + A.length + ' temuan berikut dari akunmu:*');
      A.forEach((a, i) => {
        L.push('', (i + 1) + '. [' + SEV[a.sev].toUpperCase() + '] ' + a.cat + ' — ' + (a.list && a.list.length ? a.list.length + ' data milikmu' : a.title), '   ' + a.detail);
        (a.list || []).slice(0, 10).forEach(x => L.push('   - ' + x.t));
        if (a.list && a.list.length > 10) L.push('   - dan ' + (a.list.length - 10) + ' lainnya');
      });
      L.push('', 'Mohon diperbaiki di aplikasi, atau balas jika datanya memang sudah benar. Terima kasih.');
    }
    return L.join('\n');
  }
  function empCard() {
    const day = curDay(), names = new Set(admins.filter(a => !isSys(a.username)).map(a => UN(a.name)));
    anomalies().forEach(a => { (a.adms || []).concat((a.list || []).map(x => x.adm)).forEach(n => { if (n) names.add(n) }) });
    const map = admMap(), rows = [...names].sort().map(n => ({ n, A: anomFor(n), m: metrics(day, n) }));
    return `<div class="card"><h3>Kirim ke karyawan</h3><p class="hint">Setiap karyawan menerima rekap <b>akunnya sendiri</b> (${esc(dayLong(day))}) beserta temuan anomali yang berasal dari inputannya, supaya bisa langsung recheck. Isi nomor WhatsApp sekali; nomor tersimpan untuk berikutnya. Tombol WhatsApp membuka chat dengan pesan terisi, tinggal tekan kirim.</p>
      <div class="tw"><table class="ot" style="min-width:760px"><thead><tr><th>Karyawan</th><th>Aktivitas</th><th>Temuan</th><th>Nomor WhatsApp</th><th></th></tr></thead><tbody>${rows.map(({ n, A, m }) => `<tr><td><b>${esc(n)}</b></td><td>${m.req} pengajuan · ${m.recN} purchase</td><td>${A.length ? `<span class="tag ansv ${A.some(a => a.sev === 'high') ? 'high' : 'mid'}">${A.length} temuan</span>` : '<span class="tag">Bersih</span>'}</td><td><input class="dsemp" data-emp="${esc(n)}" type="tel" inputmode="tel" autocomplete="off" placeholder="0812xxxxxxxx" value="${esc(map[n] ? '+' + map[n] : '')}"></td><td class="nw"><button class="btn ghost sm" type="button" data-empcopy="${esc(n)}">Salin</button> <button class="btn wa sm" type="button" data-empwa="${esc(n)}">WhatsApp</button></td></tr><tr class="empp"><td colspan="5"><details><summary>Lihat pesan untuk ${esc(n)}</summary><pre class="dspre">${esc(empText(n, day))}</pre></details></td></tr>`).join('') || '<tr><td colspan="5" class="empty">Belum ada karyawan terdaftar.</td></tr>'}</tbody></table></div><div class="msg" id="empMsg"></div></div>`;
  }

  /* =============== interaksi tab =============== */
  const body = $('#owBody');
  body.addEventListener('click', e => {
    const f = e.target.closest('[data-anf]'), ig = e.target.closest('[data-anign]'), un = e.target.closest('[data-anun]'), d = e.target.closest('[data-dsd]');
    if (f) { anF = f.dataset.anf; return renderOw() }
    if (ig) { const s = ignList(); s.add(ig.dataset.anign); lsSet('pp_anom_ign', [...s].slice(-500)); return renderOw() }
    if (un) { const s = ignList(); s.delete(un.dataset.anun); lsSet('pp_anom_ign', [...s]); return renderOw() }
    if (d) { dsDay = d.dataset.dsd === 'yest' ? addDay(today(), -1) : null; return renderOw() }
    const ec = e.target.closest('[data-empcopy]'), ew = e.target.closest('[data-empwa]');
    if (ec) { const t = empText(ec.dataset.empcopy, curDay()); copyTxt(t, () => msg('#empMsg', 'Pesan untuk ' + ec.dataset.empcopy + ' disalin.', true), () => msg('#empMsg', 'Gagal menyalin. Buka "Lihat pesan" lalu salin manual.')) }
    if (ew) {
      const n = ew.dataset.empwa, inp = [...body.querySelectorAll('[data-emp]')].find(x => x.dataset.emp === n), wn = waNorm(inp ? inp.value : '');
      if (!/^\d{9,15}$/.test(wn)) return msg('#empMsg', 'Isi nomor WhatsApp ' + n + ' dulu, mis. 0812xxxxxxxx.');
      const mp = admMap(); mp[n] = wn; saveAdmMap(mp);
      window.open('https://wa.me/' + wn + '?text=' + encodeURIComponent(empText(n, curDay())), '_blank');
    }

    if (e.target.closest('[data-dscopy]')) {
      const t = $('#dsTxt').value, ok = () => msg('#dsMsg', 'Teks disalin.', true);
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(ok, () => { $('#dsTxt').select(); document.execCommand('copy'); ok() });
      else { $('#dsTxt').select(); try { document.execCommand('copy'); ok() } catch (x) { msg('#dsMsg', 'Salin manual: blok teks lalu salin.') } }
    }
    if (e.target.closest('[data-dswa]')) {
      const n = waNorm($('#dsWa').value);
      if (!/^\d{9,15}$/.test(n)) return msg('#dsMsg', 'Masukkan nomor WhatsApp yang benar, mis. 0812xxxxxxxx atau +62812xxxxxxxx.');
      waSave([n].concat(waNums.filter(x => x !== n)));
      window.open('https://wa.me/' + n + '?text=' + encodeURIComponent($('#dsTxt').value), '_blank');
    }
  });
  body.addEventListener('change', e => {
    if (e.target.id === 'anIgn') { anIgn = e.target.checked; renderOw() }
    if (e.target.id === 'dsDate') { dsDay = e.target.value && e.target.value !== today() ? e.target.value : null; renderOw() }
    if (e.target.id === 'dsOff') lsSet('pp_ds_off', e.target.checked);
    if (e.target.dataset && e.target.dataset.emp) { const wn = waNorm(e.target.value), mp = admMap(); if (!e.target.value.trim()) delete mp[e.target.dataset.emp]; else if (/^\d{9,15}$/.test(wn)) mp[e.target.dataset.emp] = wn; else return; saveAdmMap(mp) }
  });

  /* =============== ringkasan kemarin otomatis (sekali sehari, Owner / Dev) =============== */
  const mdl = document.createElement('div');
  mdl.className = 'modal'; mdl.id = 'dsmdl'; mdl.hidden = true; mdl.style.zIndex = 60;
  mdl.innerHTML = '<div class="box"><h3 id="dsmT">Ringkasan Harian</h3><div id="dsmB"></div><label class="anch"><input type="checkbox" id="dsmOff"> jangan tampilkan lagi otomatis</label><div class="acts"><button class="btn ghost" type="button" id="dsmX">Tutup</button><button class="btn" type="button" id="dsmGo">Buka Ringkasan Harian</button></div></div>';
  document.body.appendChild(mdl);
  const closeM = () => { if ($('#dsmOff').checked) lsSet('pp_ds_off', true); mdl.hidden = true };
  $('#dsmX').onclick = closeM;
  mdl.addEventListener('mousedown', e => { if (e.target === mdl) closeM() });
  $('#dsmGo').onclick = () => { closeM(); owTab = 'daily'; dsDay = addDay(today(), -1); openOw() };
  function autoShow() {
    if (!me || !hasRole('Owner') || lsGet('pp_ds_off', false) || lsGet('pp_ds_seen', '') === today()) return false;
    if (!$('#auth').hidden || !(reqs.length || returns.length || records.length)) return false;
    if ([...document.querySelectorAll('.modal')].some(x => x !== mdl && !x.hidden && x.offsetParent !== null)) return false; // tunggu popup lain (mis. Welcome) ditutup dulu
    const y = addDay(today(), -1), m = metrics(y), s = snapshot();
    const row = (a, b) => `<div class="dsr"><b>${a}</b><span>${b}</span></div>`;
    $('#dsmT').textContent = 'Ringkasan kemarin · ' + dayLong(y);
    $('#dsmB').innerHTML = row('Pengajuan', m.req + ' input · ' + nf(m.reqPcs) + ' pcs') + row('Purchase diterima', nf(m.recPcs) + ' pcs') + row('Retur masuk', nf(m.retN)) + row('Barang retur ke gudang', nf(m.rgGood + m.rgBad) + ' pcs') + row('Scan packing', nf(m.scan) + ' resi')
      + '<div class="hint2" style="margin-top:12px">Kondisi sekarang</div>' + row('Belum terpenuhi', s.open.length + ' baris · ' + nf(s.openPcs) + ' pcs') + row('Deadline retur', 'hari ini ' + s.due.h0.length + ' · besok ' + s.due.h1.length + ' · lewat ' + s.due.late.length) + row('Anomali', s.high + ' tinggi · ' + s.mid + ' sedang');
    $('#dsmOff').checked = false; mdl.hidden = false; lsSet('pp_ds_seen', today()); return true;
  }
  const tm0 = setInterval(() => { try { if (autoShow() || lsGet('pp_ds_seen', '') === today()) clearInterval(tm0) } catch (e) { console.error(e) } }, 4000);
})();
