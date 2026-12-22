/* Entry form parts: tap-to-pick chips that accept typed additions, 0 to 10 scales, and add-a-row lists */
(function () {
  'use strict';
  const L = self.L, esc = self.C.esc;
  // [stored value, English, Malay]. Anything typed in is stored as typed.
  const LIST = {
    Comorb: L.COMORB, Screened: L.SCREEN, Safety: L.SAFETY, AEs: L.AES, ExCaution: L.EXCAUTION,
    Motivators: [['health', 'Better health'], ['family', 'Family'], ['energy', 'More energy'], ['look', 'Appearance'], ['meds', 'Fewer medicines'], ['pain', 'Less pain'], ['fert', 'Fertility'], ['work', 'Work or fitness test']],
    Barriers: [['time', 'No time'], ['work', 'Shift work'], ['cost', 'Cost'], ['stress', 'Stress'], ['crave', 'Cravings'], ['family', 'Family meals'], ['pain', 'Pain'], ['sleep', 'Poor sleep'], ['place', 'Nowhere to exercise'], ['past', 'Past attempts failed']],
    Behaviour: [['self', 'Food and activity diary', 'Diari makanan dan aktiviti'], ['weigh', 'Weigh once a week', 'Timbang seminggu sekali'], ['stim', 'Keep tempting food out of reach', 'Jauhkan makanan yang menggoda'], ['solve', 'Problem solving'], ['refr', 'Cognitive reframing'], ['relap', 'Relapse plan'], ['cbt', 'Refer for CBT']],
    DietHabits: [['drink', 'Sugary drinks'], ['fried', 'Fried food'], ['rice', 'Large rice or noodle portion'], ['snack', 'Frequent snacks'], ['late', 'Late-night eating'], ['out', 'Eats out most days'], ['skip', 'Skips meals'], ['veg', 'Few vegetables'], ['kuih', 'Kuih and desserts']],
    DietPlan: [['plate', 'Quarter-quarter-half plate', 'Pinggan suku-suku separuh'], ['nosugar', 'No sugary drinks', 'Tiada minuman manis'], ['halfrice', 'Half the usual rice', 'Kurangkan nasi separuh'], ['protein', 'Protein at each meal', 'Protein setiap waktu makan'], ['veg', 'More vegetables', 'Lebih banyak sayur'], ['cook', 'Cook at home', 'Masak di rumah'], ['nolate', 'No food after 8 pm', 'Tidak makan selepas 8 malam'], ['lowcarb', 'Lower carbohydrate', 'Kurangkan karbohidrat'], ['lowfat', 'Lower fat', 'Kurangkan lemak'], ['mr', 'Meal replacement', 'Pengganti makanan'], ['if', 'Intermittent fasting', 'Puasa berselang']],
    Referrals: [['diet', 'Dietitian'], ['physio', 'Physiotherapist'], ['psych', 'Psychologist or psychiatrist'], ['bari', 'Bariatric surgery'], ['endo', 'Endocrinologist'], ['sleep', 'Sleep study'], ['eye', 'Eye check']]
  };
  const ACTS = ['Brisk walking', 'Jogging', 'Cycling', 'Swimming', 'Aerobics or zumba', 'Badminton', 'HIIT', 'Strength training', 'Resistance bands', 'Stretching', 'Balance exercise', 'Housework'];
  const FREQ = ['OD', 'BD', 'TDS', 'ON', 'Weekly', 'PRN'];
  const FORM = { grp: 'Weight loss' };
  let draft = () => ({}), pool = () => [];
  const label = (k, v, lang) => { const x = (LIST[k] || []).find(a => a[0] === v); return x ? (lang === 'ms' && x[2]) || x[1] : v; };
  const names = (k, s, lang) => String(s || '').split('|').filter(Boolean).map(v => label(k, v, lang));
  // additions typed before, for any patient, most used first
  const extra = k => { const n = {}, own = new Set(LIST[k].map(x => x[0])); pool().forEach(r => String(r[k] || '').split('|').forEach(v => { if (v && !own.has(v)) n[v] = (n[v] || 0) + 1; })); return Object.keys(n).sort((a, b) => n[b] - n[a]); };

  function chips(k, title, hint) {
    const cur = String(draft()[k] || '').split('|').filter(Boolean), more = [...new Set([...cur.filter(v => !LIST[k].some(x => x[0] === v)), ...extra(k).slice(0, 8)])], all = [...LIST[k].map(x => [x[0], x[1]]), ...more.map(v => [v, v])];
    return `<div data-box="${k}"><p class="lab" id="l-${k}">${esc(title)}${hint ? ` <small>${esc(hint)}</small>` : ''}</p><div class="chips" role="group" aria-labelledby="l-${k}">${all.map(([v, n]) => `<button type="button" data-chip="${k}" data-v="${esc(v)}" aria-pressed="${cur.includes(v)}">${esc(n)}</button>`).join('')}<span class="add"><input id="a-${k}" data-add="${k}" maxlength="60" placeholder="Add your own" aria-label="Add your own: ${esc(title)}" autocomplete="off"><button type="button" data-addbtn="${k}">Add</button></span></div></div>`;
  }
  const one = (k, title, opts) => `<div data-box="${k}"><p class="lab" id="l-${k}">${esc(title)}</p><div class="chips" role="group" aria-labelledby="l-${k}">${opts.map(o => { const [v, n] = Array.isArray(o) ? o : [o, o]; return `<button type="button" data-one="${k}" data-v="${esc(v)}" aria-pressed="${String(draft()[k] ?? '') === String(v)}">${esc(n)}</button>`; }).join('')}</div></div>`;
  const scale = (k, title, hint) => `<div data-box="${k}"><p class="lab" id="l-${k}">${esc(title)} <small>${esc(hint)}</small></p><div class="scale" role="group" aria-labelledby="l-${k}">${Array.from({ length: 11 }, (_, i) => `<button type="button" data-one="${k}" data-v="${i}" aria-pressed="${String(draft()[k] ?? '') === String(i)}">${i}</button>`).join('')}</div></div>`;
  const inp = (k, t, o = {}) => `<label class="${o.w ? 'w' : ''} ${o.cls || ''}"><span>${esc(t)}</span><input id="f-${k}" data-k="${k}" type="${o.type || 'text'}" ${o.type ? '' : 'inputmode="decimal"'} value="${esc(draft()[k])}" ${o.ph ? `placeholder="${esc(o.ph)}"` : ''} ${o.list ? `list="${o.list}"` : ''} maxlength="${o.max || 60}" autocomplete="off"></label>`;
  const sel = (k, t, opts) => `<label><span>${esc(t)}</span><select id="f-${k}" data-k="${k}">${opts.map(x => { const [v, n] = Array.isArray(x) ? x : [x, x]; return `<option value="${esc(v)}" ${String(draft()[k] ?? '') === String(v) ? 'selected' : ''}>${esc(n)}</option>`; }).join('')}</select></label>`;

  function rows(k) {
    const list = L.rowsOf(k, draft()[k]), med = k === 'Meds', H = med ? ['Medicine', 'Dose', 'How often', 'Today', 'On this dose since'] : ['Activity', 'Minutes each time', 'Times a week', 'Intensity'];
    const known = med ? [...Object.values(L.DRUGS).flat(), ...pool().flatMap(r => L.rowsOf(k, r[k]).map(x => x.name))] : [...ACTS, ...pool().flatMap(r => L.rowsOf(k, r[k]).map(x => x.name))];
    const mine = [...new Set(known)].filter(x => !(med ? Object.values(L.DRUGS).flat() : ACTS).includes(x)).slice(0, 8), quick = med ? (FORM.grp === 'Added here' ? mine : L.DRUGS[FORM.grp]) : [...ACTS, ...mine];
    const cell = (i, c, t, o = {}) => `<input id="r-${k}-${i}-${c}" data-row="${k}" data-i="${i}" data-c="${c}" type="${o.type || 'text'}" value="${esc(list[i][c])}" aria-label="${esc(t)}" placeholder="${esc(o.ph || t)}" ${o.list ? `list="${o.list}"` : ''} ${o.num ? 'inputmode="numeric"' : ''} maxlength="60" autocomplete="off">`;
    const pick = (i, c, t, opts) => `<select id="r-${k}-${i}-${c}" data-row="${k}" data-i="${i}" data-c="${c}" aria-label="${esc(t)}">${opts.map(o => `<option ${list[i][c] === o ? 'selected' : ''}>${o}</option>`).join('')}</select>`;
    return `<div data-box="${k}">${med ? `<div class="seg" role="group" aria-label="Medicine group">${[...Object.keys(L.DRUGS), ...(mine.length ? ['Added here'] : [])].map(g => `<button type="button" data-grp="${g}" aria-pressed="${FORM.grp === g}">${g}</button>`).join('')}</div>` : ''}<div class="chips">${quick.map(n => `<button type="button" data-addrow="${k}" data-v="${esc(n)}">${esc(n)}</button>`).join('')}<span class="add"><input id="a-${k}" data-add="${k}" list="dl-${k}" maxlength="60" placeholder="${med ? 'Any other medicine' : 'Any other activity'}" aria-label="${med ? 'Any other medicine' : 'Any other activity'}" autocomplete="off"><button type="button" data-addbtn="${k}">Add</button></span></div>
    ${list.length ? `<div class="rw hd ${k}">${H.map(h => `<span>${h}</span>`).join('')}<span></span></div>` : `<p class="mute sm" style="margin:0">${med ? 'No medicines listed. Tap one, or type its name.' : 'No activity listed. Tap one, or type it.'}</p>`}
    ${list.map((r, i) => `<div class="rw ${k}">${med ? cell(i, 'name', 'Medicine', { list: 'dl-Meds' }) + cell(i, 'dose', 'Dose', { ph: 'e.g. 500 mg' }) + cell(i, 'freq', 'How often', { list: 'dl-freq', ph: 'e.g. BD' }) + pick(i, 'status', 'Today', ['Started', 'Continued', 'Increased', 'Reduced', 'Held', 'Stopped']) + cell(i, 'since', 'On this dose since', { type: 'date' }) : cell(i, 'name', 'Activity', { list: 'dl-Activities' }) + cell(i, 'min', 'Minutes each time', { num: 1 }) + cell(i, 'perWeek', 'Times a week', { num: 1 }) + pick(i, 'intensity', 'Intensity', ['Light', 'Moderate', 'Vigorous'])}<button type="button" data-del="${k}" data-i="${i}" aria-label="Remove ${esc(r.name)}">×</button></div>`).join('')}
    <datalist id="dl-${k}">${[...new Set(known)].map(x => `<option value="${esc(x)}">`).join('')}</datalist>${med ? `<datalist id="dl-freq">${FREQ.map(x => `<option value="${x}">`).join('')}</datalist>` : ''}</div>`;
  }
  const setRows = (k, list) => { draft()[k] = list.map(r => L.COLS[k].map(c => L.tidy(r[c])).join(' | ')).join('\n'); };
  const redraw = k => { const b = document.querySelector(`[data-box="${k}"]`); if (b) b.outerHTML = FORM.drawn[k](); };
  function add(k, v) {
    v = L.tidy(v); if (!v) return false;
    if (L.COLS[k]) { const r = L.rowsOf(k, draft()[k]); r.push(k === 'Meds' ? { name: v, status: 'Started', since: draft().Date || draft().EnrolDate } : { name: v, intensity: 'Moderate' }); setRows(k, r); redraw(k); const f = document.getElementById(`r-${k}-${r.length - 1}-${k === 'Meds' ? 'dose' : 'min'}`); if (f) f.focus(); return true; }
    const hit = LIST[k].find(x => x[1].toLowerCase() === v.toLowerCase()), key = hit ? hit[0] : v, cur = String(draft()[k] || '').split('|').filter(Boolean); if (!cur.includes(key)) cur.push(key);
    draft()[k] = cur.join('|'); redraw(k); const f = document.getElementById('a-' + k); if (f) f.focus(); return true;
  }
  /* returns true when the event changed the draft */
  function click(t) {
    const d = draft();
    if (t.dataset.chip) { const k = t.dataset.chip, v = t.dataset.v, cur = String(d[k] || '').split('|').filter(Boolean), i = cur.indexOf(v); if (i < 0) cur.push(v); else cur.splice(i, 1); d[k] = cur.join('|'); t.setAttribute('aria-pressed', i < 0); return true; }
    if (t.dataset.one) { const k = t.dataset.one, on = String(d[k] ?? '') === t.dataset.v; d[k] = on ? '' : t.dataset.v; t.parentNode.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', !on && b === t)); return true; }
    if (t.dataset.addbtn) { const i = document.getElementById('a-' + t.dataset.addbtn); if (!add(t.dataset.addbtn, i.value)) i.focus(); return true; }
    if (t.dataset.addrow) return add(t.dataset.addrow, t.dataset.v);
    if (t.dataset.del) { const k = t.dataset.del, r = L.rowsOf(k, d[k]); r.splice(+t.dataset.i, 1); setRows(k, r); redraw(k); return true; }
    if (t.dataset.grp) { FORM.grp = t.dataset.grp; redraw('Meds'); return false; }
    return false;
  }
  function input(t) {
    const d = draft(); if (t.dataset.k) { d[t.dataset.k] = t.inputMode === 'decimal' ? t.value.trim().replace(/(\d),(\d{3})\b/g, '$1$2').replace(',', '.') : t.value; return true; }
    if (t.dataset.row) { const k = t.dataset.row, i = +t.dataset.i, c = t.dataset.c, r = L.rowsOf(k, d[k]); r[i][c] = t.value; if (k === 'Meds' && c === 'dose' && ['Continued', 'Held'].includes(r[i].status) && d.Date) { r[i].since = d.Date; const s = document.getElementById(`r-Meds-${i}-since`); if (s) s.value = d.Date; } setRows(k, r.map(x => ({ ...x, name: x.name || ' ' }))); return true; }
    return false;
  }
  const draw = (k, fn) => { FORM.drawn[k] = fn; return fn(); };
  FORM.drawn = {};
  Object.assign(FORM, { LIST, chips: (k, t, h) => draw(k, () => chips(k, t, h)), rows: k => draw(k, () => rows(k)), one, scale, inp, sel, add, click, input, label, names, bind: (d, p) => { draft = d; pool = p; } });
  self.F = FORM;
})();
