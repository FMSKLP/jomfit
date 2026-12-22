/* Reads an InBody result sheet from a photo, on this device only. Values are suggestions: staff check them before saving. */
(function (root) {
  'use strict';
  const NUM = /\d+(?:\.\d+)?/g;
  const tidyLine = s => s.replace(/(\d),(\d{3})\b(?!\.)/g, '$1$2').replace(/(\d),(\d)/g, '$1.$2').replace(/(\d)\s*\.\s*(\d)/g, '$1.$2').replace(/[|_]/g, ' ');
  const nums = s => (s.replace(/\([^)]*[~\-–][^)]*\)?/g, ' ').match(NUM) || []);
  const LABEL = {
    Weight: [/\bweight\b/i, /control|target|ideal|normal|under|over|lean|segmental|ratio/i, 30, 300],
    FatMass: [/body\s*fat\s*mass|\bBFM\b/i, /control|segmental/i, 2, 200],
    PBF: [/\bP\.?B\.?F\b|percent(age)?\s*(of\s*)?body\s*fat|body\s*fat\s*(%|percent)/i, /control|segmental/i, 3, 75],
    SMM: [/\bSMM\b|skeletal\s*muscle\s*mass(?!\s*index)/i, /control|index/i, 8, 80],
    VFA: [/visceral\s*fat\s*area|\bVFA\b/i, /level/i, 5, 400],
    BMR: [/basal\s*metab\w*\s*rate|\bBMR\b/i, /control/i, 600, 4000],
    SMI: [/\bSMI\b|skeletal\s*muscle\s*(mass\s*)?index/i, /control/i, 3, 15]
  };
  // possible values with a score: table rows with a normal range are the surest, history rows are read from the right (newest)
  function find(lines, k) {
    const [yes, no, lo, hi] = LABEL[k], out = [];
    lines.forEach((ln, i) => {
      const m = yes.exec(ln); if (!m || no.test(ln.slice(Math.max(0, m.index - 12), m.index + m[0].length + 9))) return;
      const add = (s, base) => {
        let v = nums(s); const dec = v.filter(x => x.includes('.')); if (dec.length) v = dec; else if (k !== 'BMR' && k !== 'VFA' && v.length > 3) return false; // a printed scale, not a value
        const range = /\(\s*\d[^)]*[~\-–]/.test(s), got = [];
        v.forEach((x, j) => { [[+x, 0], ...(!x.includes('.') && x.length >= 2 && k !== 'BMR' ? [[+x / 10, -1]] : [])].forEach(([n, pen]) => { if (n >= lo && n <= hi) got.push({ v: n, s: base + pen + (range && j === 0 ? 3 : 0) + (v.length > 2 ? (j === v.length - 1 ? 1 : -1) : v.length === 1 ? 2 : j === 0 ? 1 : 0) }); }); });
        out.push(...got); return got.length > 0;
      };
      if (!add(ln.slice(m.index + m[0].length), 2) && lines[i + 1] && !Object.values(LABEL).some(l => l[0].test(lines[i + 1]))) add(lines[i + 1], 0);
    });
    const best = {}; out.forEach(o => { if (!best[o.v] || best[o.v].s < o.s) best[o.v] = { ...o, n: (best[o.v]?.n || 0) + 1 }; else best[o.v].n++; });
    return Object.values(best).map(o => ({ v: o.v, s: o.s + (o.n > 1 ? 1.5 : 0) })).sort((a, b) => b.s - a.s).slice(0, 8);
  }
  const pad = n => String(n).padStart(2, '0');
  function dateOf(t) {
    const at = t.search(/test\s*date/i), s = at >= 0 ? t.slice(at) + ' ' + t : t; let m = /\b(20\d\d)\s*[.\-\/]\s*(\d{1,2})\s*[.\-\/]\s*(\d{1,2})\b/.exec(s), y, mo, d, unsure = false; const n = /\b(\d{1,2})\s*[.\-\/]\s*(\d{1,2})\s*[.\-\/]\s*(20\d\d)\b/.exec(s);
    if (m && (!n || m.index <= n.index)) [y, mo, d] = [+m[1], +m[2], +m[3]]; else if (n) { [d, mo, y] = [+n[1], +n[2], +n[3]]; if (mo > 12) [d, mo] = [mo, d]; else if (d <= 12 && d !== mo) unsure = true; } else return null;
    const x = new Date(y, mo - 1, d); return x.getMonth() === mo - 1 && x.getDate() === d ? { iso: `${y}-${pad(mo)}-${pad(d)}`, unsure } : null;
  }
  /* text -> {values, sure, person, date, notes} */
  function parse(text) {
    const lines = String(text || '').split(/\r?\n/).map(tidyLine).filter(s => s.trim()), all = lines.join('\n'), C = {}; Object.keys(LABEL).forEach(k => { C[k] = find(lines, k); });
    const val = {}, sure = {}, notes = []; let top = null;
    // body fat % must equal fat mass / weight: use that to pick between readings
    C.Weight.forEach(w => C.FatMass.forEach(f => C.PBF.forEach(p => { if (Math.abs(f.v / w.v * 100 - p.v) <= .6) { const s = w.s + f.s + p.s; if (!top || s > top.s) top = { s, w: w.v, f: f.v, p: p.v }; } })));
    if (top) { val.Weight = top.w; val.FatMass = top.f; val.PBF = top.p; sure.Weight = sure.FatMass = sure.PBF = true; } else ['Weight', 'FatMass', 'PBF'].forEach(k => { if (C[k][0]) val[k] = C[k][0].v; });
    if (!top && val.Weight && val.FatMass && val.PBF) notes.push('Weight, fat mass and body fat % do not agree with each other, so at least one was misread.');
    const lean = val.Weight && val.FatMass ? val.Weight - val.FatMass : null, smm = C.SMM.filter(x => !lean || (x.v < lean * .66 && x.v > lean * .4))[0]; if (smm) val.SMM = smm.v;
    ['VFA', 'BMR', 'SMI'].forEach(k => { if (C[k][0]) val[k] = C[k][0].v; });
    // InBody works BMR out as 370 + 21.6 x fat-free mass
    if (val.BMR && lean) { const near = C.BMR.find(x => Math.abs(x.v - (370 + 21.6 * lean)) < 25); if (near) { val.BMR = near.v; sure.BMR = true; } }
    if (!val.VFA && /visceral\s*fat\s*level/i.test(all)) notes.push('This report gives a visceral fat level, not an area, so that box is left blank.');
    const person = {}, h = /\b(1[2-9]\d(?:\.\d)?|2[01]\d(?:\.\d)?)\s*cm\b/i.exec(all), g = /\b(female|male|perempuan|lelaki)\b/i.exec(all); if (h) person.Height = +h[1]; if (g) person.Sex = /^(f|p)/i.test(g[1]) ? 'F' : 'M';
    const al = lines.find(l => g && l.includes(g[1])), a = al && (al.replace(/\d+(\.\d+)?\s*cm/i, ' ').slice(0, al.length).match(/(?:^|[^\d.\/:-])([1-9]\d)(?![\d.\/:-])/) || [])[1]; if (a) person.Age = +a;
    return { values: val, sure, person, date: dateOf(all), notes };
  }
  /* Does the sheet look like this patient's? */
  function mismatch(person, p, ageNow, lastWeight, w) {
    const e = []; if (person.Height && +p.Height && Math.abs(person.Height - p.Height) > 3) e.push(`height ${person.Height} cm on the report, ${p.Height} cm on record`);
    if (person.Sex && p.Sex && person.Sex !== p.Sex) e.push(`${person.Sex === 'F' ? 'female' : 'male'} on the report`); if (person.Age && ageNow && Math.abs(person.Age - ageNow) > 2) e.push(`age ${person.Age} on the report, about ${ageNow} on record`);
    if (w && lastWeight && Math.abs(w - lastWeight) > lastWeight * .15) e.push(`weight ${w} kg on the report, ${lastWeight} kg at the last visit`); return e;
  }

  /* ---------- photo to text ---------- */
  const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('load')); document.head.append(s); });
  let engine;
  async function start(tell) {
    if (!root.Tesseract) await script('ocr/tesseract.min.js'); if (!root.OCR_ENG) await script('ocr/eng.js');
    const base = new URL('ocr/', document.baseURI).href, data = Uint8Array.from(atob(root.OCR_ENG), c => c.charCodeAt(0));
    const w = await root.Tesseract.createWorker([{ code: 'eng', data }], 1, { workerPath: base + 'worker.min.js', corePath: base.replace(/\/$/, ''), cacheMethod: 'none', logger: m => { if (m.status === 'recognizing text') tell(Math.round(m.progress * 100)); }, errorHandler: () => { } });
    await w.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1', user_defined_dpi: '220' }); return w;
  }
  // even out shadows: each pixel is compared with the brightness around it
  function clean(img) {
    const k = Math.min(2.5, 2200 / Math.max(img.width, 1)), W = Math.round(img.width * k), H = Math.round(img.height * k), c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, W, H);
    const d = x.getImageData(0, 0, W, H), p = d.data, g = new Uint8Array(W * H), S = new Float64Array((W + 1) * (H + 1)); for (let i = 0; i < g.length; i++) g[i] = p[i * 4] * .3 + p[i * 4 + 1] * .59 + p[i * 4 + 2] * .11;
    for (let y = 0; y < H; y++) { let r = 0; for (let i = 0; i < W; i++) { r += g[y * W + i]; S[(y + 1) * (W + 1) + i + 1] = S[y * (W + 1) + i + 1] + r; } }
    const R = 40; for (let y = 0; y < H; y++) for (let i = 0; i < W; i++) { const a = Math.max(0, i - R), b = Math.min(W, i + R), t = Math.max(0, y - R), e = Math.min(H, y + R), m = (S[e * (W + 1) + b] - S[t * (W + 1) + b] - S[e * (W + 1) + a] + S[t * (W + 1) + a]) / ((b - a) * (e - t)), v = Math.max(0, Math.min(255, (g[y * W + i] / m - .45) / .45 * 255)), q = (y * W + i) * 4; p[q] = p[q + 1] = p[q + 2] = v; }
    x.putImageData(d, 0, 0); return c;
  }
  async function read(file, tell) {
    let img; try { img = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) { throw new Error('This picture could not be opened. Use a JPG or PNG photo.'); }
    const limit = (p, s) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('slow')), s * 1000))]);
    try { engine = engine || start(tell); const w = await limit(engine, 90), r = await limit(w.recognize(clean(img)), 90); return r.data.text; } catch (e) { engine = null; throw new Error('The photo reader could not start here. Paste the text from the report, or type the values.'); }
  }
  const api = { parse, mismatch, read }; if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.IB = api;
})(typeof self !== 'undefined' ? self : this);
