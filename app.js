/* Patients, programme and entry screens. Patient data stays in memory; only the sheet address is remembered on this device. */
{
  const L = self.L, C = self.C, F = self.F, D = self.D, ART = self.ART, esc = C.esc, $ = id => document.getElementById(id), today = () => L.iso(new Date());
  const kv = (box, k, v) => { try { const s = self[box]; if (v === undefined) return s.getItem('obesity_' + k) || ''; s.setItem('obesity_' + k, v); } catch (e) { return ''; } };
  const ls = (k, v) => kv('localStorage', k, v), ss = (k, v) => kv('sessionStorage', k, v);
  const S = { url: ls('url'), pass: ss('pass'), by: ls('by'), P: [], V: [], I: [], T: [], scan: null, view: 'patients', pid: null, tab: 'prog', kind: null, step: 0, part: 0, draft: null, dirty: false, q: '', show: 'Active', lang: 'ms', busy: false };
  const LINKS = [['Clinical Fitness Toolkit', 'https://claude.ai/artifact/FtzUwZhJQjBXwbLsbtYEcs', 'BMR, energy needs, METs and FITT-VP detail'], ['RAFIQ', 'https://claude.ai/artifact/LS3F7unpKvUTCTs2zCjQaX', 'Ramadan plan for patients with diabetes who intend to fast'], ['Cardiometabolic Prescribing Compass', 'https://claude.ai/artifact/1RySSgQonFZmy29mUDBrRJ', 'Diabetes, hypertension and lipid prescribing']];
  const demo = () => !S.url, f1 = D.f1, sg = D.sg, nice = D.nice, uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2)).slice(0, 18);
  const P = () => S.P.find(p => p.ID === S.pid), byDate = (a, b) => a.Date < b.Date ? -1 : 1, visits = id => S.V.filter(v => v.PID === id && v.Mode !== 'Removed').sort(byDate), scans = id => S.I.filter(v => v.PID === id && v.Status !== 'Removed').sort(byDate);
  let tt; const toast = (m, bad) => { const t = $('toast'); t.textContent = m; t.className = bad ? 'bad' : ''; t.hidden = false; clearTimeout(tt); tt = setTimeout(() => { t.hidden = true; }, bad ? 7000 : 2600); };
  const copy = async t => { try { await navigator.clipboard.writeText(t); toast('Copied'); } catch (e) { toast('Copy was blocked. Select the text and copy it by hand.', true); } };
  const framed = (() => { try { return self !== top; } catch (e) { return true; } })();
  const note = (t, k = '', head) => `<div class="n ${k}">${head ? `<b>${esc(head)}</b>` : ''}${Array.isArray(t) ? (t.length > 1 ? `<ul>${t.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : esc(t[0])) : esc(t)}</div>`;
  self.A = { S, L, demo, framed, visits, scans, steps: id => S.T.filter(s => s.PID === id), note, copy, today, flags };
  F.bind(() => S.draft || {}, () => [...S.P, ...S.V]);

  /* ---------- data ---------- */
  async function call(body) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), body.photo || body.action === 'photo' ? 120000 : 45000);
    try { const r = await fetch(S.url, { method: 'POST', body: JSON.stringify({ pass: S.pass, by: S.by, ...body }), signal: c.signal }); return await r.json(); }
    catch (e) { return { ok: false, error: 'Could not reach the clinic sheet. Check the internet and the address in Connection.' }; } finally { clearTimeout(t); }
  }
  async function load() {
    $('demo').hidden = !demo(); look();
    if (demo()) { const d = demoData(today()); S.P = d.P; S.V = d.V; S.I = d.I; S.T = d.T; $('sync').textContent = 'Demo data'; return render(); }
    if (!S.pass) { S.P = S.V = S.I = S.T = []; $('sync').textContent = 'Locked'; render(); return connect(); }
    $('sync').textContent = 'Loading…'; const r = await call({ action: 'list' });
    if (!r.ok) { $('sync').textContent = 'Not connected'; toast(r.error, true); if (r.auth) { S.pass = ''; ss('pass', ''); connect(); } return render(); }
    S.P = r.patients; S.V = r.visits; S.I = r.inbody; S.T = r.steps || []; $('sync').textContent = 'Updated ' + new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }); render();
  }
  const store = { patient: 'P', visit: 'V', inbody: 'I' };
  const put = (kind, row) => { const a = S[store[kind]], i = a.findIndex(x => x.ID === row.ID); if (i < 0) a.push(row); else a[i] = row; };
  async function save(kind, row, photo) {
    if (S.busy) return false; S.busy = true; const bs = document.querySelectorAll('[data-save]'); bs.forEach(b => { b.disabled = true; b.textContent = 'Saving…'; });
    let ok = true;
    if (demo()) put(kind, { ...row, ...(photo ? { Photo: 'demo', demoPhoto: photo } : {}), UpdatedAt: String(Date.now()) });
    else { const r = await call({ action: 'save', kind, row, ...(photo ? { photo } : {}) }); if (r.ok) put(kind, r.row); else { ok = false; if (r.conflict) { put(kind, r.row); S.draft = null; S.kind = null; S.dirty = false; } toast(r.error, true); if (r.conflict) render(); } }
    S.busy = false; bs.forEach(b => { b.disabled = false; b.textContent = b.dataset.save; });
    if (ok) { S.dirty = false; toast(demo() ? 'Saved in this demo only' : 'Saved to the clinic sheet'); } return ok;
  }

  /* ---------- patients list ---------- */
  function flags(p) {
    const vs = visits(p.ID), a = []; if (p.Status !== 'Active') return a;
    const last = vs[vs.length - 1], r = L.drugResponse(p, vs), td = today(), due = L.nextDue(p, vs, td);
    if (last && L.REDFLAG.some(k => L.has(last.AEs, k))) a.push(['b', 'Red flag at last visit', 0]);
    if (r && r.flag) a.push(['w', 'Review medicine response', 1]);
    if (due < td) a.push(['w', 'Overdue ' + L.days(due, td) + ' days', 2]);
    if (L.isObese(L.bmi(p.Weight, p.Height)) && !L.screenedCore(p, vs)) a.push(['w', 'Screening incomplete', 3]);
    return a;
  }
  function vPatients() {
    const q = S.q.toLowerCase(), all = S.P.filter(p => p.Status !== 'Removed'), td = today();
    let rows = all.filter(p => !q || [p.RegNo, p.Initials].join(' ').toLowerCase().includes(q)).map(p => ({ p, f: flags(p), vs: visits(p.ID) }));
    const act = rows.filter(r => r.f.length).length;
    rows = rows.filter(r => S.show === 'All' || (S.show === 'Action' ? r.f.length : r.p.Status === 'Active')).sort((a, b) => S.show === 'Action' ? a.f[0][2] - b.f[0][2] : a.p.EnrolDate < b.p.EnrolDate ? 1 : -1);
    return `<div class="hero">${ART.scene}<div><h1>Jom, selangkah demi selangkah</h1><p>${all.length} walking with us${q ? '' : `, ${act} need a hand today`}</p></div></div><div class="top"><h1>Patients</h1><div class="row"><input id="q" type="search" value="${esc(S.q)}" placeholder="Registration no. or initials" aria-label="Find a patient" style="width:240px"><select id="show" aria-label="Show" style="width:auto">${[['Active', 'Active patients'], ['Action', 'Needs action'], ['All', 'Everyone']].map(o => `<option value="${o[0]}" ${S.show === o[0] ? 'selected' : ''}>${o[1]}</option>`).join('')}</select><button class="pri" data-act="new">Enrol a patient</button></div></div>
    <div class="card">${rows.length ? `<table class="stack"><thead><tr><th>Patient</th><th>Enrolled</th><th>Programme</th><th>BMI at start</th><th>Weight change</th><th>To do</th></tr></thead><tbody>${rows.slice(0, 200).map(({ p, f, vs }) => { const w = vs.filter(v => L.num(v.Weight)), b = L.bmi(p.Weight, p.Height), done = L.programme(p, vs, td).filter(x => x.v).length; return `<tr data-open="${esc(p.ID)}"><td data-l="Patient"><button class="lnk">${esc(p.RegNo || p.ID)}</button> ${esc(p.Initials)} <span class="mute">${esc(p.Sex)}${esc(p.Age)}</span></td><td data-l="Enrolled">${nice(p.EnrolDate)}</td><td data-l="Programme">${done} of 5 follow-ups</td><td data-l="BMI at start">${f1(b)} ${esc(L.band(b)?.name || '')}</td><td data-l="Weight change">${w.length ? sg(L.pct(w[w.length - 1].Weight, p.Weight)) + '%' : 'No visit yet'}</td><td data-l="To do">${f.length ? f.map(x => `<span class="pill ${x[0]}">${esc(x[1])}</span>`).join(' ') : p.Status !== 'Active' ? esc(p.Status) : 'Due ' + nice(L.nextDue(p, vs, td))}</td></tr>`; }).join('')}</tbody></table>${rows.length > 200 ? '<p class="mute">Showing the first 200. Search to narrow the list.</p>' : ''}` : `<p style="margin:0">${all.length ? 'No patients match.' : 'No patients yet. Enrol the first one to begin.'}</p>`}</div>`;
  }

  /* ---------- one patient ---------- */
  const TABS = [['prog', 'Programme'], ['ib', 'InBody'], ['steps', 'Steps'], ['hand', 'Patient plan']];
  function vPatient() {
    if (S.kind === 'patient' || S.kind === 'visit') return vEntry();
    const p = P(), vs = visits(p.ID), st = { done: x => nice(x.v.Date), open: () => 'Due now', late: x => 'Due since ' + nice(x.due), missed: () => 'Missed', later: x => 'Due ' + nice(x.due) };
    return `<div class="top" style="margin-bottom:12px"><div><p style="margin:0"><a href="#patients" data-act="back">All patients</a></p><h1>${esc(p.RegNo || p.ID)} ${esc(p.Initials)}</h1><p class="mute" style="margin:0">${p.Sex === 'M' ? 'Male' : 'Female'}, ${esc(p.Age)} at enrolment. ${esc(p.Status)}.</p></div></div>
    <div class="prog noprint"><button class="done" data-point="Enrol"><b>${ART.ICON.flag}Enrolment</b><span>${nice(p.EnrolDate)}</span></button>${L.programme(p, vs, today()).map(x => `<button class="${x.state}" data-point="${x.k}"><b>${x.v ? ART.ICON.flag : ''}${x.name}</b><span>${st[x.state](x)}</span></button>`).join('')}<button data-point="Extra"><b>Extra visit</b><span>Any time</span></button></div>
    <div class="tabs" role="tablist">${TABS.map(t => `<button role="tab" data-tab="${t[0]}" aria-selected="${S.tab === t[0]}">${t[1]}</button>`).join('')}</div>${{ prog: tProg, ib: tIB, steps: tSteps, hand: tHand }[S.tab](p, vs)}`;
  }
  const pName = k => k === 'Enrol' ? 'Enrolment' : (L.POINTS.find(x => x[0] === k) || [0, 'Extra visit'])[1];
  function tProg(p, vs) {
    const rs = L.records(p, vs), w = rs.filter(r => L.num(r.Weight)), last = w[w.length - 1], c = w.length > 1 ? L.pct(last.Weight, p.Weight) : null, b0 = L.bmi(p.Weight, p.Height), b1 = L.bmi(last.Weight, p.Height), cur = L.current(p, vs), r = L.drugResponse(p, vs), lr = rs[rs.length - 1], td = today(), due = L.nextDue(p, vs, td), out = [];
    const red = L.REDFLAG.filter(k => L.has(lr.AEs, k)); if (red.length) out.push(note(L.doseAdvice('orli', '', null, 0, lr.AEs).txt, 'b', 'Recorded on ' + nice(lr.Date)));
    if (r) out.push(note(`${sg(r.c)}% since starting. ${r.txt}`, r.flag ? 'w' : '', cur.name));
    if (L.isObese(b0) && !L.screenedCore(p, vs)) { const s = L.screenedAll(p, vs); out.push(note(L.SCREEN_CORE.filter(k => !L.has(s, k)).map(k => F.label('Screened', k)), 'w', 'Core screening still to do')); }
    const goal = rs.filter(x => x.Goal).pop(); if (goal) out.push(note(goal.Goal, '', 'Current goal'));
    const rd = L.readiness(lr); if (rd.length) out.push(note(rd, '', 'Readiness'));
    const el = L.drugEligible(b1, p.Comorb), ba = L.bariatric(b1, p.Age, p.Comorb); if (el.ok && !cur) out.push(note(el.why + '. An option to add to nutrition and activity, not to replace them.', '', 'Meets CPG criteria for a weight-loss medicine')); if (ba.ok && !rs.some(x => L.has(x.Referrals, 'bari'))) out.push(note(ba.why + '. Consider referral if 6 months of non-surgical treatment is not enough.', '', 'Meets BMI criteria for bariatric referral'));
    if (L.has(p.Comorb, 't2dm')) out.push(`<div class="n"><b>Fasting in Ramadan?</b>Plan diabetes medicines in <a href="${LINKS[1][1]}" target="_blank" rel="noopener">RAFIQ</a>.</div>`);
    setTimeout(() => { const m = Math.max(3, Math.ceil(L.days(p.EnrolDate, last.Date) / 30.4)), st = m > 6 ? 3 : 1, xt = []; for (let i = 0; i <= m; i += st) xt.push([i, i ? i + ' mo' : 'Start']); C.line('wchart', [{ color: 'var(--acc)', pts: w.map(v => ({ x: L.days(p.EnrolDate, v.Date) / 30.4, y: +v.Weight, tip: `${pName(v.Point)}, ${nice(v.Date)}: ${v.Weight} kg (${sg(L.pct(v.Weight, p.Weight))}%)` })) }], { H: 200, ref: +(p.Weight * .95).toFixed(1), refName: '5% loss', label: 'Weight in kilograms over time', xticks: xt }); });
    const row = (n, fn, cls = '') => `<tr><td><b>${n}</b></td>${rs.map(x => `<td class="${cls}">${esc(fn(x)) || '<span class="mute">–</span>'}</td>`).join('')}</tr>`;
    return `${badgeRow(p, vs, true)}<div class="two"><div><div class="card"><h2>Weight (kg)</h2><div id="wchart"></div></div></div><div><div class="card"><div class="big">${c == null ? '–' : sg(c)}<small>%</small></div><p style="margin:6px 0 0"><b>BMI ${f1(b1)}</b> ${esc(L.band(b1)?.name || '')}${c == null ? '' : `, from ${f1(b0)}`}. ${p.Status === 'Active' ? `Next visit ${nice(due)}${due < td ? ' <span class="pill w">Overdue</span>' : ''}` : ''}</p></div>${out.join('') || note('Nothing needs action today.')}</div></div>
    <div class="card"><h2>Programme record</h2><div class="scroll"><table style="min-width:${160 + rs.length * 150}px"><thead><tr><th></th>${rs.map(x => `<th>${pName(x.Point)}<br><button class="lnk" data-edit="${x.Point === 'Enrol' ? 'patient' : 'visit'}:${esc(x.ID)}">${nice(x.Date)}</button></th>`).join('')}</tr></thead><tbody>
    ${row('Weight', x => x.Weight ? `${x.Weight} kg${x.Point === 'Enrol' ? '' : ` (${sg(L.pct(x.Weight, p.Weight))}%)`}` : '')}${row('Waist', x => x.Waist ? x.Waist + ' cm' : '')}${row('BP', x => x.SBP ? x.SBP + '/' + (x.DBP || '?') : '')}${row('HbA1c', x => x.HbA1c ? x.HbA1c + '%' : '')}
    ${row('Readiness', x => [x.Stage, x.Importance !== '' && x.Importance != null ? 'importance ' + x.Importance : '', x.Confidence !== '' && x.Confidence != null ? 'confidence ' + x.Confidence : ''].filter(Boolean).join(', '))}${row('Goal met', x => x.GoalMet)}
    ${row('Nutrition', x => [x.DietAdh ? 'Plan followed: ' + x.DietAdh.toLowerCase() : '', F.names('DietPlan', x.DietPlan).join(', ')].filter(Boolean).join('. '))}${row('Activity', x => [L.weekMin(x.Activities) ? L.weekMin(x.Activities) + ' min a week' : '', L.rowsOf('Activities', x.Activities).map(a => a.name).join(', ')].filter(Boolean).join(': '))}
    ${row('Steps a day', x => x.Steps ? (+x.Steps).toLocaleString() + (x.StepsFrom ? ' (' + x.StepsFrom + ')' : '') : '')}${row('Medicines', x => L.rowsOf('Meds', x.Meds).map(m => [m.name, m.dose, m.freq].filter(Boolean).join(' ') + (m.status && m.status !== 'Continued' ? ` (${m.status.toLowerCase()})` : '')).join('; '))}${row('Side effects', x => F.names('AEs', x.AEs).join(', '))}${row('Notes', x => x.Notes)}</tbody></table></div></div>`;
  }

  // small wins, only from what is on record. No weight badge where calorie targets are switched off.
  function badges(p, vs, en) {
    const rs = L.records(p, vs), w = rs.filter(r => L.num(r.Weight)).pop(), a = rs.filter(r => r.Activities).pop(), g = rs.filter(r => r.GoalMet).pop(), safeW = !L.has(safe(rs[rs.length - 1].Safety, (rs.filter(r => r.Binge).pop() || {}).Binge), 'ed') && !L.has(rs[rs.length - 1].Safety, 'preg'), c = L.pct(w.Weight, p.Weight), out = [];
    if (safeW && c <= -10) out.push(en ? '10% goal reached' : 'Sasaran 10% tercapai'); else if (safeW && c <= -5) out.push(en ? '5% goal reached' : 'Sasaran 5% tercapai');
    if (a && L.weekMin(a.Activities) >= 150) out.push(en ? '150 minutes a week' : '150 minit seminggu'); if (g && g.GoalMet === 'Yes') out.push(en ? 'Last goal met' : 'Sasaran lepas dicapai');
    const n = L.programme(p, vs, today()).filter(x => x.v).length; if (n) out.push(en ? `${n} follow-up${n > 1 ? 's' : ''} done` : `${n} temu janji susulan selesai`); return out;
  }
  const badgeRow = (p, vs, en) => { const b = badges(p, vs, en); return b.length ? `<div class="badges">${b.map(x => `<span>${ART.ICON.star}${x}</span>`).join('')}</div>` : ''; };

  /* ---------- entry: one short step at a time ---------- */
  const STEPS = {
    id: ['Patient', ['RegNo', 'Initials', 'Sex', 'Age']], cond: ['Conditions', ['Comorb', 'Screened', 'Safety']], meas: ['Measurements', ['Weight', 'Waist', 'SBP', 'HbA1c']],
    ready: ['Readiness', ['Stage', 'Importance', 'Confidence', 'Goal', 'Barriers']], nutr: ['Nutrition', ['DietHabits', 'DietPlan', 'DietAdh', 'Kcal']], act: ['Activity', ['Activities', 'Steps', 'StrengthDays']], med: ['Medicines', ['Meds', 'AEs']]
  };
  const ORDER = { patient: ['id', 'meas', 'cond', 'ready', 'nutr', 'act', 'med'], visit: ['meas', 'ready', 'nutr', 'act', 'med'] };
  const stepKey = () => ORDER[S.kind][S.step], isEnrol = () => S.kind === 'patient', day = d => d.Date || d.EnrolDate;
  // the patient as known today: enrolment facts, latest results, and what is on the form
  function ctx(d) {
    if (isEnrol()) return { ...d, Safety: safe(d.Safety, d.Binge) };
    const p = P(), prev = visits(p.ID).filter(v => v.ID !== d.ID && v.Date <= d.Date), rs = [p, ...prev, d], late = k => rs.map(r => r[k]).filter(x => x !== '' && x != null).pop();
    return { ...p, Weight: late('Weight'), SBP: late('SBP'), DBP: late('DBP'), eGFR: late('eGFR'), Meds: d.Meds, Safety: safe(d.Safety, late('Binge')), Screened: rs.map(r => r.Screened).filter(Boolean).join('|'), ActLevel: late('ActLevel'), Deficit: late('Deficit'), ExCaution: d.ExCaution };
  }
  const safe = (s, binge) => binge === 'Positive' && !L.has(s, 'ed') ? [s, 'ed'].filter(Boolean).join('|') : s;
  function vEntry() {
    const d = S.draft, en = isEnrol(), p = P(), steps = ORDER[S.kind], k = stepKey(), nx = ahead(), last = !nx, pts = partsOf(k), name = en ? (p ? 'Edit enrolment' : 'Enrol a patient') : pName(d.Point);
    return `<div class="top" style="margin-bottom:10px"><div><h1 style="font-size:30px;margin:0">${name}${p ? ` <span class="mute" style="font:400 17px var(--ui)">${esc(p.RegNo || p.ID)} ${esc(p.Initials)}</span>` : ''}</h1></div>${en ? '' : `<div class="row"><label class="row sm">Visit date <input id="f-Date" data-k="Date" type="date" value="${esc(d.Date)}" style="width:auto"></label><select id="f-Mode" data-k="Mode" aria-label="Visit type" style="width:auto">${['Clinic', 'Virtual', 'Phone', ...(S.V.some(v => v.ID === d.ID) ? ['Removed'] : [])].map(m => `<option value="${m}" ${d.Mode === m ? 'selected' : ''}>${m === 'Removed' ? 'Entered in error' : m}</option>`).join('')}</select></div>`}</div>
    <div class="steps" role="group" aria-label="Steps">${steps.map((s, i) => `<button data-step="${i}" class="c-${s} ${has(s) ? 'has' : ''}" ${i === S.step ? 'aria-current="step"' : ''}>${ART.ICON[s]}${STEPS[s][0]}</button>`).join('')}</div>
    <div class="entry c-${k}" id="form"><div>${pts.length ? `<div class="seg parts" role="group" aria-label="Parts of this step">${pts.map((x, i) => `<button data-part="${i}" aria-pressed="${i === S.part}">${x}</button>`).join('')}</div>` : ''}${PANEL[k](d)}</div><div id="live"></div></div>
    <div class="save">${behind() ? '<button data-act="prev">Back</button>' : ''}${last ? '' : `<button class="${en && !p ? 'pri' : ''}" data-act="next">Next: ${nx[2]}</button>`}<button class="${en && !p && !last ? '' : 'pri'}" data-save="Save" data-act="save">Save</button><button data-act="cancel">Cancel</button><span class="mute sm">Leave blank what you do not need</span></div>`;
  }
  const has = s => STEPS[s][1].some(k => { const v = S.draft[k]; return v !== '' && v != null; });
  const adhere = ['Most days', 'Some days', 'Rarely'];
  // each step is split into parts short enough to fit one screen
  const PARTS = { cond: ['Conditions', 'Screening', 'Safety check'], ready: ['Readiness', 'Goal and support'], act: ['Activity', 'Fitness and checks'], nutr: ['Eating habits', 'Eating plan', 'Energy target'], med: () => isEnrol() ? ['Medicines', 'Referrals and next visit'] : ['Medicines', 'Side effects', 'Safety check', 'Referrals and next visit'], meas: () => isEnrol() ? [] : ['Measurements', 'Screening today'] };
  const partsOf = k => typeof PARTS[k] === 'function' ? PARTS[k]() : PARTS[k] || [];
  const card = h => `<div class="card">${h}</div>`, pick = (k, ...a) => card(a[Math.min(S.part, a.length - 1)]());
  const ahead = () => { const n = partsOf(stepKey()); if (S.part + 1 < n.length) return [S.step, S.part + 1, n[S.part + 1]]; const o = ORDER[S.kind]; return S.step + 1 < o.length ? [S.step + 1, 0, STEPS[o[S.step + 1]][0]] : null; };
  const behind = () => S.part ? [S.step, S.part - 1] : S.step ? [S.step - 1, Math.max(0, partsOf(ORDER[S.kind][S.step - 1]).length - 1)] : null;
  const PANEL = {
    id: () => `<div class="card"><div class="f">${F.inp('EnrolDate', 'Enrolment date', { type: 'date' })}${F.inp('RegNo', 'Clinic registration no.', { type: 'search' })}${F.inp('Initials', 'Initials', { type: 'search' })}${F.inp('Age', 'Age (years)')}</div><div style="margin-top:12px">${F.one('Sex', 'Sex', [['F', 'Female'], ['M', 'Male']])}${F.one('Ethnicity', 'Ethnicity', ['Malay', 'Chinese', 'Indian', 'Sabah or Sarawak native', 'Other'])}${F.one('Consent', 'Consent to use data', ['Yes', 'No', 'Pending'])}</div><div class="f">${F.sel('Cohort', 'Group', [['Programme', 'This programme'], ['Pre-tool audit', 'Audit of care before the tool']])}${F.sel('Status', 'Status', ['Active', 'Completed', 'Left', 'Transferred', ...(P() ? [['Removed', 'Entered in error']] : [])])}</div></div>`,
    meas: d => { const v = isEnrol() ? null : [P(), ...visits(d.PID).filter(x => x.ID !== d.ID && x.Date < d.Date)], ph = k => v ? { ph: (v.filter(x => L.num(x[k]) != null).pop() || {})[k] || '' } : {}; if (S.part) return card(F.chips('Screened', 'Screening done at this visit', 'whatever the result')); return `<div class="card"><div class="f" style="grid-template-columns:repeat(auto-fill,minmax(120px,1fr))">${isEnrol() ? F.inp('Height', 'Height (cm)') : ''}${[['Weight', 'Weight (kg)'], ['Waist', 'Waist (cm)'], ['SBP', 'Systolic BP'], ['DBP', 'Diastolic BP'], ['HbA1c', 'HbA1c (%)'], ['FBS', 'FBS (mmol/L)'], ['LDL', 'LDL (mmol/L)'], ['TG', 'TG (mmol/L)'], ['ALT', 'ALT (U/L)'], ['eGFR', 'eGFR']].map(x => F.inp(x[0], x[1], ph(x[0]))).join('')}</div>${v ? '<p class="sm mute" style="margin:10px 0 0">Grey numbers are the last results, for reference only.</p>' : ''}</div>`; },
    cond: () => pick('cond', () => F.chips('Comorb', 'Conditions'), () => F.chips('Screened', 'Screened for', 'tick when done, whatever the result'), () => F.chips('Safety', 'Safety check', 'matters before some medicines')),
    ready: () => pick('ready', () => `${F.one('Stage', 'Stage of change', ['Precontemplation', 'Contemplation', 'Preparation', 'Action', 'Maintenance', 'Relapse'])}<div class="half" style="gap:0 24px">${F.scale('Importance', 'Importance', '0 not at all, 10 very')}${F.scale('Confidence', 'Confidence', '0 none, 10 full')}</div>${isEnrol() ? F.chips('Motivators', 'Reasons to change') : F.one('GoalMet', 'Last goal met?' + (lastGoal() ? ' "' + lastGoal() + '"' : ''), ['Yes', 'Partly', 'No'])}${F.chips('Barriers', 'What gets in the way')}`,
      () => `<div class="f">${F.inp('Goal', 'One goal until next visit: what, how much, by when', { w: 1, type: 'search', max: 160, ph: 'e.g. Walk 20 minutes after dinner, 5 days a week' })}</div><div style="margin-top:14px">${F.chips('Behaviour', 'Behaviour support')}${F.one('Binge', 'Binge eating screen', ['Negative', 'Positive'])}</div>`),
    nutr: () => pick('nutr', () => `${isEnrol() ? '' : F.one('DietAdh', 'Followed the eating plan', adhere)}${F.chips('DietHabits', 'Eating habits to work on')}`, () => F.chips('DietPlan', 'Agreed eating plan'), () => `<div class="f">${F.sel('ActLevel', 'Usual activity', [['1.2', 'Sedentary'], ['1.375', 'Lightly active'], ['1.55', 'Moderately active'], ['1.725', 'Very active']])}${F.sel('Deficit', 'Daily deficit', [['500', '500 kcal'], ['750', '750 kcal']])}${F.inp('Kcal', 'Agreed kcal a day', { ph: 'optional' })}${F.inp('DietNote', 'Diet comment', { type: 'search', max: 300 })}</div>`),
    act: () => pick('act', () => `${isEnrol() ? '' : F.one('ExAdh', 'Followed the activity plan', adhere)}<p class="lab">Activity in a usual week</p>${F.rows('Activities')}<div class="f" style="margin-top:12px">${F.inp('ExPlan', 'Activity agreed until next visit', { type: 'search', max: 160, w: 1 })}</div>`,
      () => `<div class="f">${F.inp('StrengthDays', 'Strength days a week')}${F.inp('Steps', 'Steps a day')}${F.inp('Grip', 'Grip strength (kg)')}${F.inp('STS', 'Sit-to-stands in 30 s')}</div>${S.draft.StepsFrom ? `<p class="sm mute" style="margin:8px 0 0">Steps filled in from the patient's ${esc(S.draft.StepsFrom)} entries. Change it if it looks wrong.</p>` : ''}<div style="margin-top:14px">${F.chips('ExCaution', 'Check before exercise')}</div>`),
    med: () => { const meds = () => `<p class="lab" style="margin-bottom:4px">All medicines${isEnrol() ? '' : ' <small>carried over from the last visit; update what changed</small>'}</p>${F.rows('Meds')}`, end = () => `${F.chips('Referrals', 'Referrals')}<div class="f">${F.inp('NextDate', 'Next visit', { type: 'date' })}${F.inp('Notes', 'Notes (no names or IC numbers)', { type: 'search', max: 600, w: 1 })}</div>`;
      return isEnrol() ? pick('med', meds, end) : pick('med', meds, () => `${F.chips('AEs', 'Side effects and warning symptoms')}${F.one('GI', 'Stomach symptoms', [['0', 'None'], ['1', 'Mild'], ['2', 'Moderate'], ['3', 'Severe']])}`, () => F.chips('Safety', 'Safety check today', 'carried over; update what changed'), end); }
  };
  const lastGoal = () => { const d = S.draft; return (L.records(P(), visits(d.PID).filter(v => v.ID !== d.ID && v.Date < d.Date)).filter(x => x.Goal).pop() || {}).Goal; };
  const LIVE = {
    id: () => note('Use the clinic registration number. Never enter an IC number or full name.'),
    meas: d => {
      const c = ctx(d), b = L.bmi(d.Weight, c.Height), out = []; if (b == null) return note(isEnrol() ? 'Enter height and weight to see the BMI class.' : 'Enter the weight to see progress.');
      const wc = c.Sex ? L.waistHigh(d.Waist, c.Sex) : null, base = isEnrol() ? null : P().Weight, prev = isEnrol() ? null : [P(), ...visits(d.PID)].map(v => ({ ...v, Date: v.Date || v.EnrolDate })).filter(v => v.ID !== d.ID && v.Date < d.Date && L.num(v.Weight)).pop();
      out.push(`<div class="card">${base ? `<div class="big">${sg(L.pct(d.Weight, base))}<small>%</small></div><p>since enrolment</p>` : `<div class="big">${f1(b)}</div>`}<p style="margin:0">${base ? `<b>BMI ${f1(b)}</b> ` : ''}<b>${esc(L.band(b).name)}</b>${wc == null ? '' : wc ? '. Waist above the cut-off' : '. Waist below the cut-off'}${!base && b >= 23 ? `.<br>First goal, 5%: <b>${f1(d.Weight * .95)} kg</b>` : ''}</p></div>`);
      if (prev) { const k = (+prev.Weight - d.Weight) / (L.days(prev.Date, d.Date) / 7); if (Math.abs(+prev.Weight - d.Weight) > +prev.Weight * .15) out.push(note('More than 15% different from the last weight. Check the entry.', 'w')); else if (k > 1) out.push(note(`Losing ${f1(k)} kg a week. The CPG goal is up to 1 kg: check intake, fluids and gallbladder symptoms.`, 'w', 'Fast weight loss')); }
      if (+d.SBP >= 180 || +d.DBP >= 110) out.push(note('Repeat the reading and follow the hypertension pathway today.', 'b', 'Severely raised BP')); return out.join('');
    },
    cond: d => { const b = L.bmi(d.Weight, d.Height), out = [], miss = L.SCREEN_CORE.filter(k => !L.has(d.Screened, k)); if (b >= 23 && miss.length) out.push(note(miss.map(k => F.label('Screened', k)), 'w', 'Core screening still to do')); if (b != null) { const el = L.drugEligible(b, d.Comorb), ba = L.bariatric(b, d.Age, d.Comorb); out.push(note(el.why + '.', '', el.ok ? 'Meets criteria for a weight-loss medicine' : 'Weight-loss medicine not indicated')); if (ba.ok) out.push(note(ba.why + '.', '', 'Meets BMI criteria for bariatric referral')); } if (L.has(d.Safety, 'suic')) out.push(note('Assess risk today and follow the clinic pathway.', 'b', 'Severe depression or suicidal thoughts')); return out.join('') || note('Tap everything that applies. Type anything that is not listed.'); },
    ready: d => { const r = L.readiness(d); return (r.length ? note(r, '', 'How to talk today') : note('Choose a stage of change to see how to approach the conversation.')) + (d.Binge === 'Positive' ? note('Refer for mental health assessment. Calorie targets are switched off for this patient.', 'w', 'Positive binge eating screen') : '') + (d.Goal && !/\d/.test(d.Goal) ? note('Add a number or a day so you can both tell whether it was met.', '', 'Make the goal measurable') : ''); },
    nutr: d => { const c = ctx(d), nu = L.nutrition(c, +c.Weight, +(d.ActLevel || 1.375), +(d.Deficit || 500)), M = c.Sex === 'M', k = L.num(d.Kcal); return `<div class="card">${nu.block ? note(nu.block, 'w') : `<div class="pic">${ART.plate}<div><div class="big">${nu.kcal.toLocaleString()}</div>kcal a day</div></div><p class="sm" style="margin:8px 0">Estimated need ${nu.tee.toLocaleString()} kcal, less ${esc(d.Deficit || 500)}${nu.floored ? `, raised to the ${nu.lo.toLocaleString()} kcal minimum` : ''}. The CPG also accepts ${nu.lo.toLocaleString()} to ${nu.hi.toLocaleString()} kcal.</p><p class="sm" style="margin:0">${nu.protein ? `Protein about <b>${nu.protein[0]} to ${nu.protein[1]} g a day</b> (international advice, not the CPG).` : 'Protein: set by the dietitian, because of kidney disease.'}</p>`}</div>${k && nu.block ? note('No calorie target is advised for this patient. Clear it or ask the dietitian.', 'w') : k && k < 800 ? note('Under 800 kcal is a very low calorie diet: only under a medical team with a dietitian (CPG).', 'b') : k && k < (M ? 1500 : 1200) ? note('Below the CPG range. Agree this with the dietitian.', 'w') : ''}${L.has(d.DietPlan, 'if') && /ins|su/.test(L.medKeys(c.Meds)) ? note('On insulin or a sulphonylurea: review doses before any fasting plan.', 'w', 'Fasting and hypoglycaemia') : ''}`; },
    act: d => { const c = ctx(d), m = L.weekMin(d.Activities), e = L.exercise(c, d.ExCaution, m), i = m < 150 ? 0 : m < 200 ? 1 : 2, r = e.rows[i]; return `<div class="card"><div class="pic">${ART.ring(m, 150)}<div><div class="big">${m}</div>min a week</div></div><p style="margin:6px 0">${m >= 150 ? 'Meets the 150-minute minimum. ' : `${150 - m} min short of 150. `}${m ? L.expectLoss(m) + '.' : ''}</p><p class="sm" style="margin:0"><b>Next:</b> ${m >= 300 ? 'keep this up' : r[3].toLowerCase()}, ${r[1]}. ${r[4]}. Strength ${r[5]}.</p></div>${e.warn.length ? note(e.warn, 'w', 'Before exercise') : ''}`; },
    med: d => {
      const c = ctx(d), out = [], ms = L.activeMeds(d.Meds), wl = ms.filter(m => L.agentOf(m.name)).sort((x, y) => L.safety(L.agentOf(y.name), c).stop.length - L.safety(L.agentOf(x.name), c).stop.length), b = L.bmi(c.Weight, c.Height), b0 = isEnrol() ? b : L.bmi(P().Weight, c.Height), red = L.REDFLAG.some(k => L.has(d.AEs, k));
      if (red) out.push(note(L.doseAdvice('orli', '', null, 0, d.AEs).txt, 'b', 'Assess today'));
      wl.forEach(m => {
        const k = L.agentOf(m.name), a = L.AGENTS[k], s = L.safety(k, c), dose = parseFloat(m.dose), ok = L.drugEligible(b, c.Comorb).ok || L.drugEligible(b0, c.Comorb).ok || a.use === 'Type 2 diabetes';
        out.push(`<div class="card"><h2>${esc(m.name)}</h2><p class="sm mute">${esc(a.use)}</p>${s.stop.length ? note(s.stop, 'b', 'Contraindicated: do not start; stop and review if taking') : ''}${ok ? '' : note(L.drugEligible(b, c.Comorb).why + '.', 'w', 'Outside CPG weight criteria')}${s.caution.length ? note(s.caution, 'w', 'Check') : ''}${s.adjust.length ? note(s.adjust, '', 'Other medicines') : ''}`);
        if (a.steps.length && a.cls !== 'orli' && dose && !a.steps.includes(dose)) out.push(note(`${dose} mg is not a usual step (${a.steps.join(', ')} mg). Check the dose.`, 'w'));
        const ad = red || s.stop.length ? null : L.doseAdvice(k, dose, m.since && day(d) >= m.since ? L.days(m.since, day(d)) : null, d.GI, ''); if (ad) out.push(note(ad.txt, ['hold', 'back'].includes(ad.act) ? 'w' : '', 'Dose')); out.push('</div>');
      });
      if (wl.length > 1) out.push(note('Two weight-loss medicines are active. Check that this is intended.', 'w'));
      if (!isEnrol()) { const p = P(), r = L.drugResponse(p, [...visits(p.ID).filter(v => v.ID !== d.ID), d].filter(v => v.Date).sort(byDate)); if (r && d.Weight) out.push(note(`${sg(r.c)}% since starting. ${r.txt}`, r.flag ? 'w' : '', 'Medicine response')); }
      if (L.has(d.AEs, 'hypo')) out.push(note('Review sulphonylurea or insulin dose today.', 'w', 'Hypoglycaemia'));
      const ob = L.obesogenic(d.Meds); if (ob.length) out.push(note(ob.join(', ') + '. Do not stop suddenly; ask whether an alternative suits.', 'w', 'Can raise weight'));
      if (!wl.length) { const el = L.drugEligible(b, c.Comorb); out.push(note(el.why + (el.ok ? '. Optional, and only with nutrition and activity.' : '.'), '', el.ok ? 'Meets criteria for a weight-loss medicine' : 'Weight-loss medicine not indicated')); }
      out.push(note('Built-in checks cover the weight-loss medicines and common interactions only. Check the leaflet for anything typed in.')); return out.join('');
    }
  };

  /* ---------- InBody report from a photo ---------- */
  const dropScan = () => { if (S.scan && S.scan.url) URL.revokeObjectURL(S.scan.url); S.scan = null; };
  // the copy that goes to Drive: at most 1600 px, with covered parts painted black for good
  function shot() {
    const s = S.scan, b = s.bmp, k = Math.min(1, 1600 / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0, c.width, c.height); x.fillStyle = '#000';
    s.rects.forEach(r => x.fillRect(Math.min(r[0], r[2]) * c.width, Math.min(r[1], r[3]) * c.height, Math.abs(r[2] - r[0]) * c.width, Math.abs(r[3] - r[1]) * c.height)); return c;
  }
  function drawShot() { const el = $('ibShot'); if (!el || !S.scan || !S.scan.bmp) return; const c = shot(); el.width = c.width; el.height = c.height; el.getContext('2d').drawImage(c, 0, 0); el.style.touchAction = S.scan.cover ? 'none' : 'auto'; el.style.cursor = S.scan.cover ? 'crosshair' : 'auto'; }
  let drag = null; const spot = e => { const b = $('ibShot').getBoundingClientRect(), f = v => Math.max(0, Math.min(1, v)); return [f((e.clientX - b.left) / b.width), f((e.clientY - b.top) / b.height)]; };
  document.addEventListener('pointerdown', e => { if (e.target.id !== 'ibShot' || !S.scan || !S.scan.cover) return; e.preventDefault(); const p = spot(e); drag = [...p, ...p]; S.scan.rects.push(drag); });
  document.addEventListener('pointermove', e => { if (drag && S.scan) { [drag[2], drag[3]] = spot(e); drawShot(); } });
  addEventListener('pointerup', () => { if (drag && S.scan && (Math.abs(drag[2] - drag[0]) < .01 || Math.abs(drag[3] - drag[1]) < .004)) S.scan.rects.pop(); if (drag) { drag = null; drawShot(); } }); addEventListener('pointercancel', () => { drag = null; });
  async function openPhoto(id) {
    const r = S.I.find(x => x.ID === id), p = S.P.find(x => x.ID === r.PID); toast('Getting the photo…'); const a = r.demoPhoto ? { ok: true, photo: r.demoPhoto, name: `${p.RegNo}_InBody_${r.Date}.jpg` } : await call({ action: 'photo', id }); if (!a.ok) return toast(a.error, true); $('toast').hidden = true;
    const src = 'data:image/jpeg;base64,' + a.photo, d = $('dlg'); d.innerHTML = `<h2>InBody report, ${nice(r.Date)}</h2><img src="${esc(src)}" alt="InBody report" style="width:100%;max-height:60vh;object-fit:contain"><div class="row" style="margin-top:12px">${framed ? '' : `<a class="btn pri" download="${esc(a.name)}" href="${esc(src)}">Download</a>`}<button data-act="closedlg">Close</button><button id="rmPhoto">Remove photo</button></div>`; d.showModal();
    $('rmPhoto').onclick = async e => { const b = e.target; if (b.textContent !== 'Remove it for good?') { b.textContent = 'Remove it for good?'; return; } b.disabled = true; const z = demo() ? { ok: true, row: { ...r, Photo: '', demoPhoto: '' } } : await call({ action: 'delphoto', id }); d.close(); if (!z.ok) return toast(z.error, true); put('inbody', z.row); render(); toast('Photo removed'); };
  }
  const IBK = ['Weight', 'FatMass', 'PBF', 'SMM', 'ASM', 'VFA', 'BMR'], IBN = { Weight: 'weight', FatMass: 'fat mass', PBF: 'body fat %', SMM: 'skeletal muscle', ASM: 'arms + legs lean', VFA: 'visceral fat area', BMR: 'BMR' };
  function fillScan(text) {
    const p = P(), r = self.IB.parse(text), v = r.values, got = {}, d = S.draft; if (v.SMI && +p.Height) v.ASM = +(v.SMI * (p.Height / 100) ** 2).toFixed(1);
    IBK.forEach(k => { d[k] = v[k] != null ? String(v[k]) : ''; if (v[k] != null) got[k] = r.sure[k] ? 'chkd' : 'look'; }); d.Status = 'Done'; if (r.date && r.date.iso <= today()) d.Date = r.date.iso;
    const notes = [...r.notes]; if (r.date && r.date.unsure) notes.push('The day and month could be the other way round: check the date.'); if (!r.date) notes.push('No test date found: check the date.'); if (v.SMI) notes.push(`Arms + legs lean was worked out from the report's muscle index (${v.SMI} kg/m²).`);
    Object.assign(S.scan, { busy: false, got, notes, miss: IBK.filter(k => !got[k]).map(k => IBN[k]), wrong: self.IB.mismatch(r.person, p, +p.Age + Math.floor(L.days(p.EnrolDate, d.Date) / 365.25), +lastW(p), v.Weight) }); S.dirty = true; render();
  }
  async function photo(file) {
    dropScan(); const me = S.scan = { url: URL.createObjectURL(file), busy: true, rects: [], keep: true }; render();
    try { me.bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) { if (S.scan === me) { dropScan(); render(); toast('This picture could not be opened. Use a JPG or PNG photo.', true); } return; }
    try { const t = await self.IB.read(file, pc => { const e = $('scanPc'); if (e && S.scan === me) e.textContent = pc + '%'; }); if (S.scan === me) fillScan(t); }
    catch (e) { if (S.scan === me) { S.draft.Status = 'Done'; Object.assign(me, { busy: false, got: {}, notes: [], miss: [], wrong: [], fail: e.message }); S.paste = true; render(); } }
  }
  function scanBox() {
    const s = S.scan, n = s && s.got ? Object.keys(s.got).length : 0;
    return `<div class="card tint c-meas noprint"><h2><span class="ic">${ART.ICON.meas}</span>Fill in from the report</h2><div class="row"><label class="btn pri">Take or choose a photo<input type="file" id="ibPhoto" accept="image/*"></label><button data-act="paste">Paste text instead</button></div><p class="sm mute" style="margin:10px 0 0">The values are read on this device. A copy of the photo is saved to the clinic's Google Drive only when you save, if you keep that box ticked. Lay the sheet flat in good light and fill the frame.</p>
    ${S.paste ? `<div style="margin-top:12px"><label><span class="sm">Text copied from the report (iPhone: hold on the photo, Select All, Copy)</span><textarea id="ibText"></textarea></label><button data-act="readtext" style="margin-top:8px">Read this text</button></div>` : ''}
    ${s && s.busy ? `<p style="margin:14px 0 0" role="status"><b>Reading the report <span id="scanPc"></span></b><br><span class="sm mute">The first one takes longer while the reader loads.</span></p>` : ''}
    ${s && s.got ? `<div style="margin-top:14px">${s.wrong.length ? note(s.wrong, 'b', "This may be another patient's report") : ''}${n ? note(`Found ${n} of 7 values. Green boxes agree with each other; check amber ones closely.${s.miss.length ? ' Not found: ' + s.miss.join(', ') + '.' : ''}`) : note(s.fail || 'No values could be read. Try a sharper, straighter photo, or type them in.', 'w')}${n && s.notes.length ? note(s.notes, 'w') : ''}</div>` : ''}</div>`;
  }

  /* ---------- steps from the patient's phone ---------- */
  const stepUrl = p => { const id = (/\/s\/([\w-]+)\/exec/.exec(S.url) || [])[1]; return new URL('steps.html', location.href.split('#')[0]).href + '#k=' + p.StepKey + '&u=' + (id || 'demo'); };
  const qrSvg = t => { const q = self.qrcode(0, 'M'); q.addData(t); q.make(); return q.createSvgTag({ cellSize: 4, margin: 16, scalable: true }); };
  function tSteps(p) {
    const l = S.T.filter(s => s.PID === p.ID).sort(byDate), td = today(), a = L.stepAvg(l, td), wk = L.stepWeeks(l, td, 12), base = L.num(p.Steps), w1 = wk.filter(w => w.avg != null), url = p.StepKey ? stepUrl(p) : '';
    setTimeout(() => C.line('stchart', [{ color: 'var(--acc)', pts: wk.map((w, i) => w.avg == null ? null : { x: i, y: w.avg, tip: `Week to ${nice(w.to)}: ${w.avg.toLocaleString()} a day (${w.n} days sent)` }).filter(Boolean) }], { zero: true, label: 'Average daily steps by week', xticks: [[0, nice(wk[0].to)], [11, 'This week']], ...(base ? { ref: base, refName: 'At enrolment' } : {}) }));
    return `<div class="two c-act"><div><div class="card"><h2>Average daily steps by week</h2>${w1.length ? '<div id="stchart"></div><p class="sm mute" style="margin:6px 0 0">A week needs at least 4 days of steps to count.</p>' : '<p class="mute" style="margin:0">No full week of steps yet.</p>'}</div>
    ${l.length ? `<div class="card"><h2>Last 14 days sent</h2>${C.bars(l.slice(-14).reverse().map(s => ({ name: nice(s.Date), v: +s.Steps, txt: (+s.Steps).toLocaleString(), tip: `${nice(s.Date)}: ${(+s.Steps).toLocaleString()} steps, ${s.Source === 'iPhone' ? 'sent by iPhone' : 'typed by the patient'}` })), Math.max(...l.slice(-14).map(s => +s.Steps), 1))}</div>` : ''}</div>
    <div><div class="card"><div class="big">${a && a.avg != null ? a.avg.toLocaleString() : '–'}</div><p style="margin:4px 0 0">steps a day${a ? `, ${a.n} day${a.n > 1 ? 's' : ''} sent in the week to ${nice(a.to)}` : ''}${a && a.avg == null ? '. Needs 4 days.' : ''}${a && a.avg != null && base ? `<br><b>${sg((a.avg - base) / base * 100, 0)}%</b> from ${base.toLocaleString()} at enrolment` : ''}</p></div>
    <div class="card"><h2>Patient's step page</h2>${p.Status !== 'Active' ? note('Only active patients can send steps.', 'w') : url ? `<div class="qr">${qrSvg(url)}<div><p>Patient scans this once and saves the page on their phone.</p><p class="sm mute" style="margin:0">Works with any watch or phone. The link can only add steps; it cannot show any record.</p></div></div><pre class="doc" id="stepTxt" style="margin-top:12px;overflow-wrap:anywhere">${esc(`JOMFIT: langkah saya / my steps\n\nSetiap minggu, buka pautan ini dan masukkan jumlah langkah harian anda.\nOnce a week, open this link and enter your daily steps.\n\n${url}\n\nJangan kongsi pautan ini. Please keep this link to yourself.`)}</pre><div class="row noprint" style="margin-top:10px"><button data-act="copystep">Copy message</button>${framed ? '' : '<button data-act="print">Print</button>'}<button data-act="newkey">Replace link</button></div>` : '<p>Make a private link and QR code for this patient. No name or number appears in it.</p><button class="pri" data-act="newkey">Make step link</button>'}<p class="sm noprint" style="margin:12px 0 0"><a href="steps.html#demo">See the page patients get</a></p></div>
    ${url && p.Status === 'Active' ? `<details class="card noprint"><summary><b>iPhone: send steps automatically (optional)</b></summary><ol class="sm" style="padding-left:20px"><li>On the patient's iPhone open <b>Shortcuts</b>, tap + for a new shortcut.</li><li>Add <b>Find Health Samples</b>: Type is Steps, Start Date is yesterday. If they wear a watch, add Source is that watch, so steps are not counted twice.</li><li>Add <b>Calculate Statistics</b>: Sum of Health Samples.</li><li>Add <b>Adjust Date</b>: subtract 1 day from Current Date. Then <b>Format Date</b>: Custom, <code>yyyy-MM-dd</code>.</li><li>Add <b>Get Contents of URL</b> with the address below. Method POST, Request Body JSON, with text fields <code>action</code> = steps, <code>key</code> = the key below, <code>src</code> = shortcut, <code>date</code> = Formatted Date, <code>steps</code> = Statistics Result.</li><li>In <b>Automation</b>, run it daily at 9 am without asking.</li></ol><pre class="doc" style="overflow-wrap:anywhere">${esc(S.url || '(your /exec address)')}\n${esc(p.StepKey)}</pre><p class="sm mute" style="margin:8px 0 0">On the first day, compare the number here with the Health app.</p></details>` : ''}</div></div>`;
  }
  function newKey() {
    const p = P(), make = async () => { $('dlg').close(); const k = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join(''); if (await save('patient', { ...p, StepKey: k })) render(); };
    if (!p.StepKey) return make(); const d = $('dlg'); d.innerHTML = '<h2>Replace this link?</h2><p>The old link and QR code will stop working. Steps already sent are kept.</p><div class="row"><button class="pri" id="mk">Replace link</button><button data-act="closedlg">Keep the old one</button></div>'; d.showModal(); $('mk').onclick = make;
  }

  /* ---------- InBody ---------- */
  function tIB(p) {
    const a = scans(p.ID), done = a.filter(x => x.Status === 'Done'), open = a.filter(x => x.Status === 'Requested').pop();
    if (S.kind !== 'inbody' || !S.draft) { S.kind = 'inbody'; S.draft = open ? { ...open, Status: 'Done', Date: today() } : { ID: uid(), PID: p.ID, Date: today(), Status: 'Requested' }; }
    const q = done.length > 1 ? L.lossQuality(done[0], done[done.length - 1]) : null, lt = done[done.length - 1], m = lt ? L.muscle(lt.ASM, +p.Height, L.bmi(lt.Weight, p.Height), +p.Age + Math.floor(L.days(p.EnrolDate, lt.Date) / 365.25), p.Sex) : null;
    setTimeout(drawShot); setTimeout(() => [['ibF', 'FatMass', 'Fat mass'], ['ibM', 'SMM', 'Skeletal muscle mass']].forEach(z => { const pt = done.filter(x => L.num(x[z[1]]) != null), X = x => L.days(p.EnrolDate, x.Date); C.line(z[0], [{ color: 'var(--acc)', pts: pt.map(x => ({ x: X(x), y: +x[z[1]], tip: `${nice(x.Date)}: ${x[z[1]]} kg` })) }], { H: 160, label: z[2] + ' over time', xticks: pt.length ? [[X(pt[0]), nice(pt[0].Date)], ...(pt.length > 1 ? [[X(pt[pt.length - 1]), nice(pt[pt.length - 1].Date)]] : [])] : [] }); }));
    const g = (S.scan && S.scan.got) || {};
    return `<div class="two"><div>${scanBox()}<div class="card" id="form"><h2>${open ? 'Enter the result' : 'Refer or enter a result'}</h2>${F.one('Status', 'Status', [['Requested', 'Referral sent'], ['Done', 'Result received'], ['Not done', 'Did not attend']])}<div class="f" style="grid-template-columns:repeat(auto-fill,minmax(130px,1fr))">${F.inp('Date', 'Date', { type: 'date' })}${[['Weight', 'Weight (kg)'], ['FatMass', 'Fat mass (kg)'], ['PBF', 'Body fat (%)'], ['SMM', 'Skeletal muscle (kg)'], ['ASM', 'Arms + legs lean (kg)'], ['VFA', 'Visceral fat (cm²)'], ['BMR', 'BMR (kcal)']].map(x => F.inp(x[0], x[1], { cls: g[x[0]] })).join('')}</div>${S.scan && S.scan.got ? `${S.scan.bmp ? `<h3>The photo</h3><div class="row noprint" style="margin-bottom:8px"><button type="button" data-act="cover" aria-pressed="${!!S.scan.cover}" class="${S.scan.cover ? 'pri' : ''}">${S.scan.cover ? 'Done covering' : 'Cover name and IC'}</button><button type="button" data-act="uncover">Undo last cover</button>${S.scan.cover ? '<span class="sm">Drag across the photo.</span>' : ''}</div><canvas id="ibShot" style="width:100%;border-radius:10px;border:1px solid var(--line)" role="img" aria-label="Photo of the InBody report"></canvas><div class="ck" style="grid-template-columns:1fr"><label><input type="checkbox" id="ibKeep" ${S.scan.keep ? 'checked' : ''}>Save this photo to the clinic's Google Drive</label>${S.scan.keep ? `<label><input type="checkbox" id="ibCov" ${S.scan.cov ? 'checked' : ''}>The name and IC number are covered or not shown</label>` : ''}</div>` : ''}<div class="ck" style="grid-template-columns:1fr"><label><input type="checkbox" id="scanOk" ${S.scan.ok ? 'checked' : ''}>I have compared every value with this patient's report</label></div>` : ''}<p class="sm mute" style="margin:10px 0">Arms + legs lean is the sum of the four limb values in Segmental Lean Analysis, needed for the low-muscle check.</p><button class="pri" data-save="Save InBody record" data-act="save">Save InBody record</button></div>
    ${done.length ? `<div class="half" style="margin-bottom:16px"><div class="card"><h2>Fat mass (kg)</h2><div id="ibF"></div></div><div class="card"><h2>Skeletal muscle (kg)</h2><div id="ibM"></div></div></div>` : ''}
    ${a.length ? `<div class="card"><h2>History</h2><table class="stack"><thead><tr><th>Date</th><th>Status</th><th>Weight</th><th>Fat</th><th>Fat %</th><th>Muscle</th><th>Report</th><th></th></tr></thead><tbody>${a.map(x => `<tr><td data-l="Date">${nice(x.Date)}</td><td data-l="Status">${esc(x.Status)}</td><td data-l="Weight">${esc(x.Weight)}</td><td data-l="Fat">${esc(x.FatMass)}</td><td data-l="Fat %">${esc(x.PBF)}</td><td data-l="Muscle">${esc(x.SMM)}</td><td data-l="Report">${x.Photo ? `<button class="lnk" data-photo="${esc(x.ID)}">Photo</button>` : ''}</td><td><button class="lnk" data-edit="inbody:${esc(x.ID)}">Edit</button></td></tr>`).join('')}</tbody></table></div>` : ''}</div>
    <div>${q ? (q.share == null ? note('Weight loss is under 2 kg, too small to split into fat and lean.') : note(`Of ${f1(q.dW)} kg lost, ${f1(q.dF)} kg was fat and ${f1(q.dL)} kg was fat-free (${f1(q.share, 0)}%).` + (q.share > 25 ? ' Over a quarter is fat-free: review protein, strength training and speed of loss. A rule of thumb; body water affects it.' : ''), q.share > 25 ? 'w' : '', 'What was lost')) : ''}${m ? note(`${m.txt} Index ${m.smi} kg/m²; adjusted for BMI ${m.abmi}.`, m.low ? 'w' : '', 'Muscle mass') : ''}
    <div class="card"><h2>Referral letter</h2>${note('Do not refer if the patient has a pacemaker or other implanted electronic device, or is pregnant.', 'w')}<pre class="doc" id="refTxt">${esc(letter(p))}</pre><div class="row noprint" style="margin-top:12px"><button data-act="copyref">Copy letter</button>${framed ? '' : '<button data-act="print">Print</button>'}</div></div></div></div>`;
  }
  const lastW = p => { const v = visits(p.ID).filter(x => L.num(x.Weight)).pop(); return v ? v.Weight : p.Weight; };
  const letter = p => { const w = lastW(p), c = L.current(p, visits(p.ID)); return `Date: ${nice(today())}
Re: Body composition analysis (InBody)

Registration no: ${p.RegNo || '________'}
Sex and age: ${p.Sex === 'M' ? 'Male' : 'Female'}, ${p.Age}
Height ${p.Height} cm, weight ${w} kg, BMI ${f1(L.bmi(w, p.Height))} kg/m²
Conditions: ${F.names('Comorb', p.Comorb).join(', ') || 'none recorded'}
Weight-loss medicine: ${c ? c.name : 'none'}

Please perform an InBody assessment for our obesity clinic. Kindly send the full result sheet, including body fat mass, body fat %, skeletal muscle mass, segmental lean analysis and visceral fat area.

Implanted electronic device or pregnancy: [  ] No   [  ] Yes, do not perform

For comparable results, please test at a similar time each visit, with an empty bladder, light clothing, and no exercise or large meal beforehand.

Referring doctor: ____________________   Clinic: ____________________`; };

  /* ---------- patient plan ---------- */
  function tHand(p, vs) {
    const en = S.lang === 'en';
    return `<div class="card"><div class="row noprint" style="margin-bottom:12px"><button data-lang="ms" aria-pressed="${!en}" class="${en ? '' : 'pri'}">Bahasa Melayu</button><button data-lang="en" aria-pressed="${en}" class="${en ? 'pri' : ''}">English</button><button data-act="copyhand">Copy</button>${framed ? '' : '<button data-act="print">Print</button>'}<span class="mute sm">Anything you typed in appears as typed.</span></div><div class="hand">${handCards(p, vs, en)}</div><pre class="doc" id="handTxt" hidden>${esc(handout(p, vs, en))}</pre></div>`;
  }
  // the same text as the copied version, set as cards
  function handCards(p, vs, en) {
    const [head, ...bl] = handout(p, vs, en).split('\n\n'), [t, tag] = head.split('\n'), K = [['nutr', /^(Food|Pemakanan)/], ['act', /^(Movement|Aktiviti)/], ['med', /^(My medicines|Ubat saya|Eat small meals|Makan sedikit)/], ['ready', /^(My goal|Sasaran saya)/], ['meas', /^(First weight|Sasaran berat)/]];
    return `<div class="hero wide">${ART.scene}<div><h1>${esc(tag.split(': ')[1].replace(/^./, c => c.toUpperCase()))}</h1><p>${esc(t)}</p></div></div>${badgeRow(p, vs, en) ? `<div class="wide">${badgeRow(p, vs, en)}</div>` : ''}` + bl.map(b => { const k = (K.find(x => x[1].test(b)) || ['id'])[0], l = b.split('\n'), h = l.length > 1 && !/[.]$/.test(l[0]) ? l.shift() : k === 'meas' ? l[0].split(':')[0] : k === 'id' ? l[0].split(':')[0] : en ? 'Weight-loss injection or tablet: be careful' : 'Ubat penurunan berat badan: berhati-hati', body = l.join('\n').replace(h + ': ', ''); return `<section class="c-${k}"><h3><span class="ic">${ART.ICON[k === 'id' ? 'flag' : k]}</span>${esc(h)}</h3><p>${esc(body)}</p></section>`; }).join('');
  }
  function handout(p, vs, en) {
    const rs = L.records(p, vs), late = k => (rs.filter(r => r[k] !== '' && r[k] != null).pop() || {})[k], c = { ...p, Safety: safe(rs[rs.length - 1].Safety, late('Binge')), Meds: late('Meds'), eGFR: late('eGFR'), SBP: late('SBP'), DBP: late('DBP') }, w = +lastW(p), nu = L.nutrition(c, w, +(late('ActLevel') || 1.375), +(late('Deficit') || 500)), kcal = nu.block ? null : +late('Kcal') >= nu.lo ? +late('Kcal') : nu.kcal, lang = en ? 'en' : 'ms';
    const ms = L.activeMeds(late('Meds')).filter(m => m.status !== 'Held'), glp = ms.some(m => { const k = L.agentOf(m.name); return k && L.AGENTS[k].cls === 'glp'; }), plan = F.names('DietPlan', nu.block ? '' : late('DietPlan'), lang), beh = F.LIST.Behaviour.filter(b => b[2] && L.has(late('Behaviour'), b[0]) && !(nu.block && b[0] !== 'self')).map(b => en ? b[1] : b[2]), mn = L.weekMin(late('Activities')), ex = L.exercise(c, late('ExCaution'), mn), dt = d => { const x = L.parse(d); return x ? x.toLocaleDateString(en ? 'en-GB' : 'ms-MY', { day: 'numeric', month: 'long', year: 'numeric' }) : '________'; }, li = a => a.map(x => '- ' + x).join('\n');
    const fq = { OD: 'sekali sehari', BD: 'dua kali sehari', TDS: 'tiga kali sehari', ON: 'waktu malam', Weekly: 'seminggu sekali', PRN: 'bila perlu' }, fe = { OD: 'once a day', BD: 'twice a day', TDS: 'three times a day', ON: 'at night', Weekly: 'once a week', PRN: 'when needed' };
    const med = li(ms.map(m => [m.name, m.dose, (en ? fe : fq)[m.freq] || m.freq].filter(Boolean).join(', '))), T = en ? {
      t: 'MY HEALTH PLAN', tag: 'JOMFIT: step by step, together', g: 'My goal until next visit', wt: `First weight goal: ${f1(p.Weight * .95)} kg. Small, steady steps count.`, f: 'Food', k: `About ${kcal && kcal.toLocaleString()} kcal a day.`, f0: 'Eat regular meals. Your care team will plan your food with you.', a: 'Movement', a1: `${ex.start < 150 ? `Start with ${ex.start} minutes a week and build up to 150 minutes or more.` : 'Aim for 150 to 300 minutes a week.'} Do strength exercise 2 days a week.`, a2: 'Stop and get help if you have chest pain, faint or cannot catch your breath.', m: 'My medicines', m1: 'Do not change doses yourself.', gl: 'Eat small meals and stop when full. Nausea often settles.\nStop the weight-loss injection or tablet and go to hospital now if you have:\n- severe tummy pain that does not go away\n- vomiting and cannot keep water down\n- yellow eyes, or tummy pain with fever\nSee us urgently if your vision changes or you feel very low.\nTell us straight away if you may be pregnant.', n: 'Next visit' } : {
      t: 'PELAN KESIHATAN SAYA', tag: 'JOMFIT: Jom, selangkah demi selangkah', g: 'Sasaran saya sehingga temu janji seterusnya', wt: `Sasaran berat pertama: ${f1(p.Weight * .95)} kg. Langkah kecil yang berterusan amat bermakna.`, f: 'Pemakanan', k: `Kira-kira ${kcal && kcal.toLocaleString()} kcal sehari.`, f0: 'Makan mengikut waktu. Pasukan klinik akan merancang pemakanan bersama anda.', a: 'Aktiviti fizikal', a1: `${ex.start < 150 ? `Mulakan dengan ${ex.start} minit seminggu dan tambah sehingga 150 minit atau lebih.` : 'Sasarkan 150 hingga 300 minit seminggu.'} Buat senaman kekuatan otot 2 hari seminggu.`, a2: 'Berhenti dan dapatkan bantuan jika sakit dada, pengsan atau sesak nafas.', m: 'Ubat saya', m1: 'Jangan ubah dos sendiri.', gl: 'Makan sedikit demi sedikit dan berhenti apabila kenyang. Rasa loya biasanya berkurangan.\nBerhenti mengambil ubat penurunan berat badan dan pergi ke hospital segera jika:\n- sakit perut yang teruk dan tidak hilang\n- muntah sehingga tidak boleh minum air\n- mata kuning, atau sakit perut bersama demam\nJumpa kami segera jika penglihatan berubah atau anda berasa sangat murung.\nBeritahu kami segera jika anda mungkin hamil.', n: 'Temu janji seterusnya' };
    return [`${T.t}   (${p.RegNo || ''})\n${T.tag.replace('JOMFIT', self.APP.name)}`, late('Goal') ? `${T.g}\n${late('Goal')}` : '', nu.block ? '' : T.wt, `${T.f}\n${[nu.block ? T.f0 : T.k, li([...plan, ...beh])].filter(Boolean).join('\n')}`, `${T.a}\n${[late('ExPlan'), T.a1, T.a2].filter(Boolean).join('\n')}`, ms.length ? `${T.m}\n${med}\n${T.m1}${glp ? '\n\n' + T.gl : ''}` : '', `${T.n}: ${dt(L.nextDue(p, vs, today()))}`].filter(Boolean).join('\n\n');
  }

  /* ---------- connection ---------- */
  function connect() {
    const d = $('dlg'); d.innerHTML = `<form id="cform" autocomplete="off"><h2>Clinic sheet connection</h2><p class="sm mute">The web app address is remembered on this device. The passcode is forgotten when the browser closes.</p><label><span class="sm">Web app address (ends in /exec)</span><input id="c-url" type="url" value="${esc(S.url)}" placeholder="https://script.google.com/macros/s/…/exec"></label><p></p><label><span class="sm">Clinic passcode</span><input id="c-pass" type="password" autocomplete="off"></label><p></p><label><span class="sm">Your initials (saved with each entry)</span><input id="c-by" type="text" maxlength="12" value="${esc(S.by)}"></label><p></p>${framed ? note('This preview cannot reach Google Sheets. Connect from the GitHub page instead.', 'w') : ''}<p id="c-err" class="sm" style="color:var(--bad)"></p><div class="row"><button class="pri" ${framed ? 'disabled' : ''}>Connect</button><button type="button" data-act="closedlg">Close</button>${S.url ? '<button type="button" data-act="disconnect">Use demo data</button>' : ''}</div></form>`;
    if (!d.open) d.showModal();
  }

  /* ---------- render and events ---------- */
  const live = () => { const el = $('live'); if (el) el.innerHTML = LIVE[stepKey()](S.draft); const b = document.querySelector('.steps [aria-current]'); if (b) b.classList.toggle('has', has(stepKey())); };
  function render(up) {
    C.reset(); const y = scrollY;
    $('main').innerHTML = S.pid ? (S.kind === 'patient' || P() ? vPatient() : '<p>Patient not found.</p>') : { patients: vPatients, dashboard: D.dash, abstract: D.abstract, guide: () => D.guide(LINKS) }[S.view]();
    document.querySelectorAll('#nav a').forEach(a => { if (a.hash === '#' + S.view) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    live(); const cs = document.querySelector('.steps [aria-current]'); if (cs) cs.parentNode.scrollLeft = cs.offsetLeft - cs.parentNode.offsetLeft - 40; scrollTo(0, up ? 0 : y); if (up) $('main').focus({ preventScroll: true });
  }
  self.A.render = render;
  const look = v => { if (v) ls('look', v); const n = ls('look') || self.APP.theme; document.documentElement.dataset.look = n; document.querySelectorAll('[data-theme-pick]').forEach(b => b.setAttribute('aria-pressed', b.dataset.themePick === n)); };
  function guard(then) {
    if (!S.dirty) return then(); const d = $('dlg');
    d.innerHTML = `<h2>Leave without saving?</h2><p>The changes on this form have not been saved.</p><div class="row"><button class="pri" data-act="closedlg">Keep editing</button><button id="drop">Discard changes</button></div>`; d.showModal();
    $('drop').onclick = () => { d.close(); S.dirty = false; then(); };
  }
  const go = (o, keep) => guard(() => { dropScan(); Object.assign(S, { draft: null, kind: null, step: 0, part: 0 }, o); render(!keep); });
  const stepFill = (id, d) => { const a = L.stepAvg(S.T.filter(s => s.PID === id), d); return a && a.avg != null ? { Steps: String(a.avg), StepsFrom: a.auto ? 'iPhone' : 'step page' } : {}; };
  function openPoint(k) {
    const p = P(), vs = visits(p.ID); if (k === 'Enrol') return go({ kind: 'patient', draft: { ...p } });
    const had = k !== 'Extra' && vs.find(v => v.Point === k); if (had) return go({ kind: 'visit', draft: { ...had } });
    const rs = L.records(p, vs), last = rs[rs.length - 1], m = (rs.filter(r => r.Meds).pop() || {}).Meds;
    // carried forward: what is still true until someone changes it. Measurements and answers always start blank.
    go({ kind: 'visit', draft: { ID: uid(), PID: p.ID, Point: k, Date: today(), Mode: 'Clinic', ...stepFill(p.ID, today()), Meds: L.rowsTo('Meds', L.activeMeds(m).map(x => ({ ...x, status: x.status === 'Held' ? 'Held' : 'Continued' }))), Safety: last.Safety || '', ExCaution: last.ExCaution || '', DietPlan: last.DietPlan || '', ActLevel: last.ActLevel || '1.375', Deficit: last.Deficit || '500' } });
  }
  async function submit() {
    const kind = S.kind, d = { ...S.draft }, err = []; ['Meds', 'Activities'].forEach(k => { if (d[k]) d[k] = L.rowsTo(k, L.rowsOf(k, d[k])); });
    const bad = (m, step) => err.push([m, step]), p = P();
    const NUMS = { Height: 0, Age: 0, Weight: 0, Waist: 0, SBP: 0, DBP: 0, HbA1c: 0, FBS: 0, LDL: 0, TG: 0, ALT: 0, eGFR: 0, Kcal: 0, Steps: 0, StrengthDays: 0, Grip: 0, STS: 0, FatMass: 0, PBF: 0, SMM: 0, ASM: 0, VFA: 0, BMR: 0 };
    Object.keys(NUMS).forEach(k => { const v = String(d[k] ?? '').trim().replace(/(\d),(\d{3})\b/g, '$1$2').replace(',', '.'); if (k in d) d[k] = v; if (v && L.num(v) == null) bad(`${k} should be a number, but "${v}" was typed.`); });
    if (kind === 'patient') {
      L.checkPatient(d, today()).forEach(m => bad(m, /date|Sex|Age|adult|IC/.test(m) ? 0 : 1));
      if (p && visits(d.ID).some(v => v.Date < d.EnrolDate)) bad('Enrolment date is after an existing visit.', 0);
      if (demo() && d.RegNo && S.P.some(x => x.ID !== d.ID && x.RegNo === d.RegNo && x.Status !== 'Removed')) bad('This registration number is already enrolled.', 0);
    } else {
      const w = L.num(d.Weight); if (!d.Date) bad('Date is needed.'); else if (d.Date > today()) bad('Date is in the future.'); else if (kind === 'visit' && d.Date <= p.EnrolDate) bad('The visit must be after enrolment.');
      if (w != null && (w < 30 || w > 350)) bad('Weight looks wrong.', 0); if (L.icLike(d)) bad('One entry looks like an IC number. Remove it.');
      if (kind === 'inbody' && d.Status === 'Done' && (w == null || L.num(d.FatMass) == null)) bad('Weight and fat mass are needed for a result.'); if (kind === 'inbody' && w && L.num(d.FatMass) >= w) bad('Fat mass cannot be more than weight.');
      if (kind === 'visit' && d.NextDate && d.NextDate <= d.Date) bad('Next visit must be after this visit.', 4);
    }
    if (kind !== 'inbody' && d.Mode !== 'Removed' && d.Status !== 'Removed') { const c = ctx(d); L.rowsOf('Meds', d.Meds).forEach(m => { const k = L.agentOf(m.name); if (k && ['Started', 'Increased'].includes(m.status) && L.safety(k, c).stop.length) bad(`${m.name}: ${L.safety(k, c).stop[0]} Change it to Held or Stopped, or correct the safety check.`, ORDER[kind].indexOf('med')); }); }
    if (kind === 'inbody' && S.scan && !$('scanOk')?.checked) bad('Compare the values with the report, then tick the box.');
    if (kind === 'inbody' && S.scan && S.scan.bmp && S.scan.keep && !S.scan.cov) bad('Cover the name and IC number, then tick the box. Or untick saving the photo.');
    if (err.length) { if (err[0][1] != null && (err[0][1] !== S.step || S.part) && kind !== 'inbody') { S.step = err[0][1]; S.part = 0; render(true); } return toast(err[0][0], true); }
    if (kind === 'inbody' && S.scan && !/photo/.test(d.Notes || '')) d.Notes = [d.Notes, S.scan.bmp && !S.scan.fail ? 'Read from photo, checked by staff' : 'Read from pasted text, checked by staff'].filter(Boolean).join('. ');
    delete d.demoPhoto; const pic = kind === 'inbody' && S.scan && S.scan.bmp && S.scan.keep ? shot().toDataURL('image/jpeg', .82).split(',')[1] : null;
    if (!(await save(kind, d, pic))) return; dropScan(); const gone = kind === 'patient' && d.Status === 'Removed';
    Object.assign(S, { draft: null, kind: null, step: 0, pid: gone ? null : kind === 'patient' ? d.ID : S.pid, tab: kind === 'inbody' ? 'ib' : 'prog' }); render(true);
  }
  const ACT = {
    new: () => go({ pid: 'new', kind: 'patient', draft: { ID: uid(), Status: 'Active', Cohort: 'Programme', Consent: '', EnrolDate: today(), ActLevel: '1.375', Deficit: '500' } }), back: () => go({ pid: null, view: 'patients' }), save: submit, cancel: () => go(S.pid === 'new' ? { pid: null } : {}),
    next: () => { [S.step, S.part] = ahead(); render(true); }, prev: () => { [S.step, S.part] = behind(); render(true); }, cover: () => { S.scan.cover = !S.scan.cover; render(); }, uncover: () => { S.scan.rects.pop(); drawShot(); }, copystep: () => copy($('stepTxt').textContent), newkey: newKey, paste: () => { S.paste = !S.paste; render(); }, readtext: () => { const t = $('ibText').value; if (!t.trim()) return toast('Paste the text first.', true); if (!S.scan || !S.scan.bmp) { dropScan(); S.scan = {}; } S.paste = false; delete S.scan.fail; fillScan(t); }, copyref: () => copy($('refTxt').textContent), copyhand: () => copy($('handTxt').textContent), print: () => print(), refresh: load, csv: () => D.csv(), closedlg: () => $('dlg').close(), copyabs: () => { if (!demo()) copy(D.absText()); },
    disconnect: () => { S.url = S.pass = ''; ls('url', ''); ss('pass', ''); $('dlg').close(); S.pid = null; load(); }
  };
  document.addEventListener('click', e => {
    const tp = e.target.closest('[data-theme-pick]'); if (tp) return look(tp.dataset.themePick);
    const f = e.target.closest('[data-chip],[data-one],[data-addbtn],[data-addrow],[data-del],[data-grp]'); if (f) { if (F.click(f)) { S.dirty = true; live(); } return; }
    const t = e.target.closest('[data-act],[data-tab],[data-lang],[data-edit],[data-point],[data-step],[data-part],[data-photo],[data-open],#nav a'); if (!t) return; const d = t.dataset;
    if (d.act) { e.preventDefault(); return ACT[d.act](); }
    if (d.step) { S.step = +d.step; S.part = 0; return render(true); } if (d.part) { S.part = +d.part; return render(true); } if (d.point) return openPoint(d.point); if (d.tab) return go({ tab: d.tab }, true); if (d.lang) { S.lang = d.lang; return render(); }
    if (d.edit) { const [k, id] = d.edit.split(':'), r = S[store[k]].find(x => x.ID === id); return go({ kind: k, draft: { ...r } }); }
    if (d.photo) return openPhoto(d.photo);
    if (d.open) return go({ pid: d.open, tab: 'prog' });
    e.preventDefault(); go({ pid: null, view: t.hash.slice(1) }); if (!S.dirty) try { history.replaceState(null, '', t.hash); } catch (x) { }
  });
  document.addEventListener('input', e => { const t = e.target; if (t.dataset.k || t.dataset.row) { if (S.draft && F.input(t)) { S.dirty = true; if (t.dataset.k === 'Steps') S.draft.StepsFrom = ''; if (S.scan && S.scan.got) delete S.scan.got[t.dataset.k]; live(); } } else if (t.id === 'q') { S.q = t.value; const p = t.selectionStart; render(); $('q').focus(); $('q').setSelectionRange(p, p); } });
  document.addEventListener('change', e => { const t = e.target; if (S.scan && ['ibKeep', 'ibCov', 'scanOk'].includes(t.id)) { S.scan[{ ibKeep: 'keep', ibCov: 'cov', scanOk: 'ok' }[t.id]] = t.checked; if (t.id === 'ibKeep') render(); return; } if (t.id === 'ibPhoto') { const f = t.files[0]; t.value = ''; return f && photo(f); } if (t.dataset.f) { D.F[t.dataset.f] = t.value; render(); $(t.id)?.focus(); } else if (t.id === 'show') { S.show = t.value; render(); } else if (t.id === 'consentOnly') { D.consentOnly = t.checked; render(); } });
  document.addEventListener('keydown', e => { const k = e.target.dataset && e.target.dataset.add; if (k && e.key === 'Enter') { e.preventDefault(); if (F.add(k, e.target.value)) { S.dirty = true; live(); } } });
  document.addEventListener('submit', e => {
    e.preventDefault(); const u = $('c-url').value.trim(), p = $('c-pass').value.trim(); if (!/^https:\/\/script\.google\.com\/.+\/exec$/.test(u)) { $('c-err').textContent = 'The address should start with https://script.google.com and end in /exec.'; return; } if (!p) { $('c-err').textContent = 'Enter the clinic passcode.'; return; }
    S.url = u; S.pass = p; S.by = $('c-by').value.trim(); ls('url', u); ls('by', S.by); ss('pass', p); $('dlg').close(); Object.assign(S, { pid: null, q: '', draft: null, kind: null, dirty: false }); load();
  });
  $('connBtn').onclick = () => guard(connect);
  addEventListener('beforeunload', e => { if (S.dirty) e.preventDefault(); });
  const VIEWS = ['patients', 'dashboard', 'abstract', 'guide'], hv = () => location.hash.slice(1);
  addEventListener('hashchange', () => { if (VIEWS.includes(hv()) && hv() !== S.view) go({ pid: null, view: hv() }); }); if (VIEWS.includes(hv())) S.view = hv();
  load();
}
