/* Small SVG charts drawn at the width they are given */
(function () {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const jobs = new Map();
  const ro = new ResizeObserver(es => es.forEach(e => { const j = jobs.get(e.target); if (j && e.target.clientWidth) j(e.target); }));
  function mount(id, draw) { const el = document.getElementById(id); if (!el) return; jobs.set(el, draw); ro.observe(el); draw(el); }
  const reset = () => { jobs.forEach((_, el) => ro.unobserve(el)); jobs.clear(); };
  const nice = (lo, hi, n = 4) => { const s = (hi - lo) / n || 1, m = 10 ** Math.floor(Math.log10(s)), k = [1, 2, 2.5, 5, 10].find(x => x * m >= s) * m, a = []; for (let v = Math.floor(lo / k) * k; v < hi + k * .999; v += k) a.push(+v.toFixed(6)); return a; };
  /* series: [{name,color,pts:[{x,y,tip}]}]; o: {xticks:[[x,label]], y0, unit, ref, H, zero} */
  function line(id, series, o = {}) {
    mount(id, el => {
      const W = el.clientWidth || 500, H = o.H || 240, l = 46, r = 14, t = 12, b = 28, all = series.flatMap(s => s.pts); if (!all.length) { el.innerHTML = '<p class="mute">No data yet.</p>'; return; }
      let lo = Math.min(...all.map(p => p.y)), hi = Math.max(...all.map(p => p.y)); if (o.zero) { hi = Math.max(0, hi); lo = Math.min(lo, 0); } if (o.ref != null) lo = Math.min(lo, o.ref); if (hi - lo < 2) { hi += 1; lo -= 1; }
      const T = nice(lo, hi), y0 = T[0], y1 = T[T.length - 1], xs = o.xticks ? o.xticks.map(a => a[0]) : all.map(p => p.x), xa = Math.min(...xs, ...all.map(p => p.x)), xb = Math.max(...xs, ...all.map(p => p.x)), X = x => l + (xb === xa ? .5 : (x - xa) / (xb - xa)) * (W - l - r), Y = y => t + (y1 - y) / (y1 - y0) * (H - t - b);
      let g = T.map(v => `<line x1="${l}" x2="${W - r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--grid)"/><text x="${l - 8}" y="${Y(v) + 4}" text-anchor="end">${v}${o.unit || ''}</text>`).join('');
      g += (o.xticks || []).map(([x, n], i, a) => `<text x="${X(x)}" y="${H - 6}" text-anchor="${i === a.length - 1 ? 'end' : i ? 'middle' : 'start'}">${esc(n)}</text>`).join('');
      if (o.ref != null) g += `<line x1="${l}" x2="${W - r}" y1="${Y(o.ref)}" y2="${Y(o.ref)}" stroke="var(--ink)" stroke-dasharray="4 4"/><text x="${l + 6}" y="${Y(o.ref) + 16}">${esc(o.refName || '')}</text>`;
      g += series.map(s => `<polyline fill="none" stroke="${s.color}" stroke-width="2" stroke-linejoin="round" points="${s.pts.map(p => X(p.x) + ',' + Y(p.y)).join(' ')}"/>` + s.pts.map(p => `<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="5" fill="${s.color}" stroke="var(--sf)" stroke-width="2"/><circle cx="${X(p.x)}" cy="${Y(p.y)}" r="15" fill="transparent" tabindex="0" data-tip="${esc(p.tip)}"/>`).join('')).join('');
      el.innerHTML = `<svg height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.label || '')}">${g}</svg>`;
    });
  }
  /* one bar per patient, sorted; bars below ref are filled strongly */
  function waterfall(id, rows, o = {}) {
    mount(id, el => {
      if (!rows.length) { el.innerHTML = '<p class="mute">No follow-up weights yet.</p>'; return; }
      const W = el.clientWidth || 500, H = 240, l = 46, r = 8, t = 10, b = 10, lo = Math.min(-6, ...rows.map(a => a.y)), hi = Math.max(1, ...rows.map(a => a.y)), T = nice(lo, hi), y0 = T[0], y1 = T[T.length - 1], Y = y => t + (y1 - y) / (y1 - y0) * (H - t - b), bw = (W - l - r) / rows.length, gap = bw > 6 ? 2 : bw > 3 ? 1 : 0;
      let g = T.map(v => `<line x1="${l}" x2="${W - r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--grid)"/><text x="${l - 8}" y="${Y(v) + 4}" text-anchor="end">${v}%</text>`).join('');
      g += rows.map((a, i) => { const y = Math.min(Y(0), Y(a.y)), h = Math.max(1, Math.abs(Y(a.y) - Y(0))); return `<rect x="${l + i * bw}" y="${y}" width="${Math.max(1, bw - gap)}" height="${h}" fill="var(--acc)" opacity="${a.y <= -5 ? 1 : .38}"/><rect x="${l + i * bw}" y="${t}" width="${bw}" height="${H - t - b}" fill="transparent" data-tip="${esc(a.tip)}"/>`; }).join('');
      g += `<line x1="${l}" x2="${W - r}" y1="${Y(-5)}" y2="${Y(-5)}" stroke="var(--ink)" stroke-dasharray="4 4" pointer-events="none"/>`;
      el.innerHTML = `<svg height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.label || '')}">${g}</svg>`;
    });
  }
  const bars = (rows, max) => rows.map(r => `<div class="hb" data-tip="${esc(r.tip || r.name + ': ' + r.txt)}"><span>${esc(r.name)}</span><div><i style="width:${max ? Math.max(0, r.v / max * 100) : 0}%"></i></div><span>${esc(r.txt)}</span></div>`).join('');
  const tip = document.getElementById('tip');
  const show = (e, x, y) => { const n = e.target.closest && e.target.closest('[data-tip]'); if (!n) { tip.hidden = true; return; } tip.textContent = n.dataset.tip; tip.hidden = false; const w = tip.offsetWidth; tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, x + 12)) + 'px'; tip.style.top = Math.max(8, y - tip.offsetHeight - 12) + 'px'; };
  addEventListener('pointermove', e => show(e, e.clientX, e.clientY)); addEventListener('focusin', e => { const b = e.target.getBoundingClientRect(); show(e, b.x, b.y); }); addEventListener('scroll', () => { tip.hidden = true; }, true);
  self.C = { esc, line, waterfall, bars, reset };
})();
