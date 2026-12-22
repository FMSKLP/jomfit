/* Clinical rules. Pure functions only: no page access, so they can be tested with `node test.js`.
   CPG = Malaysian CPG Management of Obesity, 2nd ed. (2023). Anything not from the CPG says so. */
(function (root) {
  'use strict';
  const num = v => (v === '' || v == null || isNaN(+v)) ? null : +v;
  const has = (list, k) => String(list || '').split('|').includes(k);
  const DAY = 864e5;
  const parse = s => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
  const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
  const days = (a, b) => Math.round((parse(b) - parse(a)) / DAY);
  const round = (x, n = 1) => x == null ? null : Math.round(x * 10 ** n) / 10 ** n;

  /* ---------- option lists ---------- */
  const COMORB = [['t2dm', 'Type 2 diabetes'], ['pre', 'Prediabetes'], ['htn', 'Hypertension'], ['lip', 'Dyslipidaemia'], ['osa', 'Obstructive sleep apnoea'],
    ['mets', 'Metabolic syndrome'], ['mafld', 'Fatty liver (MAFLD)'], ['cvd', 'Cardiovascular disease'], ['ckd', 'Chronic kidney disease'], ['oa', 'Osteoarthritis / back pain'],
    ['pcos', 'PCOS'], ['asthma', 'Asthma'], ['gerd', 'GERD'], ['dep', 'Depression / anxiety']];
  // CPG Table 4-4 lists only these four as risk factors that lower the drug threshold to BMI 27
  const DRUG_RISK = ['t2dm', 'htn', 'lip', 'osa'];
  const SCREEN = [['bp', 'Blood pressure'], ['glu', 'Glucose / HbA1c'], ['lipid', 'Lipid profile'], ['osa', 'Sleep apnoea (STOP-BANG)'], ['liver', 'Fatty liver (LFT ± ultrasound)'],
    ['joint', 'Joint / back pain'], ['gerd', 'Reflux symptoms'], ['cancer', 'Age-appropriate cancer screening'], ['mood', 'Mood and binge eating'], ['eye', 'Eye check (if diabetes)']];
  const SCREEN_CORE = ['bp', 'glu', 'lipid', 'osa', 'liver'];
  const SAFETY = [['preg', 'Pregnant or planning pregnancy'], ['bf', 'Breastfeeding'], ['mtc', 'Personal/family medullary thyroid cancer or MEN2'], ['hyper', 'Previous allergy to this medicine'],
    ['t1dm', 'Type 1 diabetes'], ['panc', 'Previous pancreatitis'], ['gb', 'Gallstones / gallbladder disease'], ['retino', 'Diabetic retinopathy'], ['gp', 'Gastroparesis / severe GI disease'],
    ['ed', 'Eating disorder or positive binge-eating screen'], ['suic', 'Severe depression or suicidal thoughts'], ['frail', 'Frail or sarcopenic'],
    ['uhtn', 'Uncontrolled hypertension'], ['hthy', 'Hyperthyroidism'], ['seiz', 'Seizure disorder'], ['malab', 'Malabsorption or cholestasis'], ['glau', 'Glaucoma'], ['maoi', 'On an MAO inhibitor']];
  // Medicine rows are free text, so what they mean for safety is read from the name
  const MEDKEY = [['ins', 'Insulin', /insulin|insugen|mixtard|novomix|novorapid|lantus|toujeo|levemir|glargine|detemir|degludec|aspart|lispro|actrapid|insulatard|humulin|ryzodeg/i], ['su', 'Sulphonylurea', /gli(clazide|benclamide|mepiride|pizide)|diamicron|daonil|amaryl/i], ['dpp', 'DPP-4 inhibitor', /gliptin/i], ['sglt', 'SGLT2 inhibitor', /gliflozin/i],
    ['tzd', 'Thiazolidinedione', /glitazone/i], ['ocp', 'Oral contraceptive', /contracept|\bocp\b|\bcoc\b|marvelon|microgynon|yasmin|norethisterone/i], ['prog', 'Progestin', /progest|depo.?provera|dmpa|norethisterone/i], ['thyrox', 'Levothyroxine', /thyroxine/i], ['warf', 'Warfarin', /warfarin/i],
    ['aed', 'Anticonvulsant', /valpro|epilim|carbamazepine|phenytoin|lamotrigine|levetiracetam|vigabatrin/i], ['cyc', 'Cyclosporine', /c[iy]closporin/i], ['arv', 'Antiretroviral', /tenofovir|lamivudine|dolutegravir|efavirenz|emtricitabine|teldy|\btld\b|ritonavir|antiretrovir/i], ['steroid', 'Steroid', /pred|cortisone|dexameth/i],
    ['antipsy', 'Antipsychotic', /olanzapine|quetiapine|clozapine|risperidone|antipsychotic/i], ['mirt', 'Antidepressant', /mirtazapine|sertraline|fluoxetine|escitalopram|paroxetine|fluvoxamine/i], ['gaba', 'Gabapentin / pregabalin', /gabapentin|pregabalin/i], ['bb', 'Beta-blocker', /[a-z]olol\b|carvedilol/i], ['opi', 'Opioid', /morphine|tramadol|codeine|oxycodone|fentanyl|methadone|buprenorphine|dihydrocodeine/i], ['maoi', 'MAO inhibitor', /selegiline|moclobemide|phenelzine|rasagiline/i]];
  // CPG Table 2-2, only the medicines it names
  const OBESOGENIC = [/insulin|insugen|mixtard|novomix|novorapid|lantus|toujeo|levemir/i, /gli(clazide|benclamide|mepiride|pizide)/i, /repaglinide|nateglinide/i, /glitazone/i, /mirtazapine|sertraline|fluoxetine|escitalopram|paroxetine|fluvoxamine|phenelzine/i, /gabapentin|pregabalin|carbamazepine|valpro|epilim|lithium|vigabatrin/i, /cetirizine|cyproheptadine/i, /olanzapine|quetiapine|clozapine|risperidone|thioridazine/i, /terazosin/i, /metoprolol|atenolol|propranolol/i, /prednisolone|hydrocortisone/i, /progest|dmpa|depo.?provera|norethisterone/i];
  const DRUGS = { 'Weight loss': ['Orlistat', 'Phentermine', 'Phentermine/topiramate', 'Naltrexone/bupropion', 'Liraglutide 3 mg pen (Saxenda)', 'Semaglutide 2.4 mg pen (Wegovy)', 'Tirzepatide (Mounjaro)'], Diabetes: ['Metformin', 'Metformin XR', 'Gliclazide MR', 'Vildagliptin', 'Dapagliflozin', 'Empagliflozin', 'Semaglutide 1 mg pen (Ozempic)', 'Dulaglutide', 'Insulin'], 'BP and lipids': ['Amlodipine', 'Perindopril', 'Losartan', 'Telmisartan', 'Hydrochlorothiazide', 'Bisoprolol', 'Atorvastatin', 'Simvastatin', 'Rosuvastatin', 'Ezetimibe'], Other: ['Levothyroxine', 'Oral contraceptive', 'Multivitamin'] };
  const EXCAUTION = [['card', 'Heart disease, chest pain or breathlessness'], ['bphi', 'BP 160/100 or higher'], ['joint', 'Knee, hip or back pain'], ['neuro', 'Neuropathy or foot ulcer'], ['pdr', 'Proliferative retinopathy'], ['hypo', 'Insulin or sulphonylurea user'], ['bb', 'On a beta-blocker'], ['falls', 'Falls risk or age over 65']];
  const AES = [['nausea', 'Nausea'], ['vomit', 'Vomiting'], ['diar', 'Diarrhoea'], ['const', 'Constipation'], ['reflux', 'Reflux'], ['hypo', 'Hypoglycaemia'], ['palp', 'Palpitations'], ['fatigue', 'Fatigue'], ['hair', 'Hair thinning'], ['oily', 'Oily stool'],
    ['abdo', 'Severe or persistent abdominal pain'], ['jaund', 'Right upper pain, fever or jaundice'], ['vision', 'New visual change'], ['mood', 'Low mood or suicidal thoughts']];
  const REDFLAG = ['abdo', 'jaund', 'vision', 'mood'];
  // CPG Table 4-5 medicines, plus tirzepatide and diabetes-dose semaglutide. `re` finds them in the typed name; order matters.
  const AGENTS = {
    phentop: { n: 'Phentermine/topiramate', re: /phentermine.*topiramate|qsymia/i, cls: 'phentop', steps: [], step: 0, use: 'Obesity' },
    phen: { n: 'Phentermine', re: /phentermine|duromine/i, cls: 'phen', steps: [15, 30], step: 28, every: 'daily', use: 'Obesity, 3 months at most' },
    nb: { n: 'Naltrexone/bupropion', re: /naltrexone|bupropion|contrave|mysimba/i, cls: 'nb', steps: [], step: 0, use: 'Obesity. Follow the product leaflet for dosing' },
    orli: { n: 'Orlistat', re: /orlistat|xenical/i, cls: 'orli', steps: [120], step: 0, every: 'three times daily', use: 'Obesity. 120 mg three times daily' },
    lira3: { n: 'Liraglutide 3 mg', re: /saxenda|liraglutide/i, cls: 'glp', steps: [0.6, 1.2, 1.8, 2.4, 3], step: 7, every: 'daily', use: 'Obesity' },
    sema1: { n: 'Semaglutide up to 1 mg', re: /ozempic|semaglutide 1 ?mg/i, cls: 'glp', steps: [0.25, 0.5, 1], step: 28, every: 'weekly', use: 'Type 2 diabetes' },
    oral: { n: 'Oral semaglutide', re: /rybelsus|oral semaglutide/i, cls: 'glp', steps: [], step: 30, use: 'Type 2 diabetes. Follow the product leaflet for dosing' },
    sema24: { n: 'Semaglutide 2.4 mg', re: /wegovy|semaglutide/i, cls: 'glp', steps: [0.25, 0.5, 1, 1.7, 2.4], step: 28, every: 'weekly', use: 'Obesity' },
    tirz: { n: 'Tirzepatide', re: /tirzepatide|mounjaro|zepbound/i, cls: 'glp', steps: [2.5, 5, 7.5, 10, 12.5, 15], step: 28, every: 'weekly', use: 'Not in the 2023 CPG: confirm the current Malaysian indication' }
  };

  /* ---------- typed-in lists ---------- */
  // rows are kept as readable text in one cell: "Orlistat | 120 mg | TDS | Started | 2027-01-02" one per line
  const COLS = { Meds: ['name', 'dose', 'freq', 'status', 'since'], Activities: ['name', 'min', 'perWeek', 'intensity'] };
  const tidy = v => String(v == null ? '' : v).replace(/[|\r\n]+/g, ' ').trim();
  const rowsOf = (k, s) => String(s || '').split('\n').filter(x => x.trim()).map(x => { const a = x.split('|'), o = {}; COLS[k].forEach((c, i) => { o[c] = (a[i] || '').trim(); }); return o; });
  const rowsTo = (k, rows) => rows.filter(r => tidy(r.name)).map(r => COLS[k].map(c => tidy(r[c])).join(' | ')).join('\n');
  const activeMeds = s => rowsOf('Meds', s).filter(m => m.status !== 'Stopped');
  const agentOf = name => { const e = Object.entries(AGENTS).find(([, a]) => a.re.test(name || '')); return e ? e[0] : null; };
  const medKeys = s => { const n = activeMeds(s).map(m => m.name); return MEDKEY.filter(k => n.some(x => k[2].test(x))).map(k => k[0]).join('|'); };
  const obesogenic = s => activeMeds(s).map(m => m.name).filter(n => OBESOGENIC.some(r => r.test(n)));
  const weekMin = s => rowsOf('Activities', s).filter(a => !/strength|resist|weights|band|stretch|flexib|balance|yoga/i.test(a.name)).reduce((n, a) => n + (num(a.min) || 0) * (num(a.perWeek) || 0), 0);

  /* ---------- programme ---------- */
  // windows meet halfway, so every visit from day 14 belongs to exactly one point
  const POINTS = [['M1', '1 month', 30, 14, 60], ['M3', '3 months', 91, 61, 137], ['M6', '6 months', 183, 138, 228], ['M9', '9 months', 274, 229, 319], ['M12', '1 year', 365, 320, 410]];
  const pointFor = (start, date) => { const d = days(start, date), p = POINTS.find(x => d >= x[3] && d <= x[4]); return p ? p[0] : 'Extra'; };
  function programme(p, visits, today) {
    const now = days(p.EnrolDate, today);
    return POINTS.map(([k, name, target, lo, hi]) => { const v = visits.filter(x => x.Point === k).pop(), due = addDays(p.EnrolDate, target); return { k, name, due, v, state: v ? 'done' : now > hi ? 'missed' : now > target ? 'late' : now >= lo ? 'open' : 'later' }; });
  }

  /* ---------- body size ---------- */
  const BANDS = [[0, 18.5, 'Underweight', 'uw'], [18.5, 23, 'Normal', 'nl'], [23, 27.5, 'Pre-obese', 'po'], [27.5, 32.5, 'Obese I', 'o1'], [32.5, 37.5, 'Obese II', 'o2'], [37.5, 999, 'Obese III', 'o3']];
  const bmi = (w, h) => (num(w) > 0 && num(h) > 0) ? num(w) / (num(h) / 100) ** 2 : null;
  // classify on the value rounded to 0.1, the precision the CPG table is written in
  const band = b => { if (b == null) return null; const r = round(b, 1); const x = BANDS.find(z => r >= z[0] && r < z[1]); return x ? { name: x[2], key: x[3] } : null; };
  const isObese = b => b != null && round(b, 1) >= 27.5;
  const waistHigh = (wc, sex) => num(wc) == null ? null : num(wc) >= (sex === 'M' ? 90 : 80);

  /* ---------- eligibility ---------- */
  function drugEligible(b, comorb) {
    const r = round(b, 1); if (r == null) return { ok: false, why: 'Needs height and weight' };
    const risk = DRUG_RISK.filter(k => has(comorb, k));
    if (r >= 30) return { ok: true, why: 'BMI 30 or above' };
    if (r >= 27 && risk.length) return { ok: true, why: 'BMI 27 or above with ' + risk.map(k => COMORB.find(c => c[0] === k)[1].toLowerCase()).join(', ') };
    return { ok: false, why: r >= 27 ? 'BMI 27 to 29.9 needs diabetes, hypertension, dyslipidaemia or sleep apnoea' : 'BMI below 27' };
  }
  function bariatric(b, age, comorb) {
    const r = round(b, 1); if (r == null) return { ok: false };
    if (num(age) == null || num(age) < 18 || num(age) > 65) return { ok: false, why: 'Outside age 18 to 65' };
    if (r >= 37.5) return { ok: true, why: 'BMI 37.5 or above' };
    // CV risk: the consensus names metabolic syndrome or CV risk
    if (r >= 32.5 && ['mets', 't2dm', 'htn', 'lip', 'cvd'].some(k => has(comorb, k))) return { ok: true, why: 'BMI 32.5 or above with metabolic syndrome or cardiovascular risk, if medical therapy and lifestyle were not enough' };
    return { ok: false };
  }

  /* Returns {stop:[], caution:[], adjust:[]} for the chosen medicine */
  function safety(agentKey, p) {
    const a = AGENTS[agentKey], s = p.Safety, m = medKeys(p.Meds), stop = [], caution = [], adjust = [];
    if (!a) return { stop, caution, adjust };
    const egfr = num(p.eGFR), S = k => has(s, k), M = k => has(m, k);
    if (num(p.Age) != null && num(p.Age) < 18) stop.push('Under 18: this adult pathway does not apply.');
    if (S('preg')) stop.push('Pregnant or planning pregnancy.');
    if (S('bf')) stop.push('Breastfeeding.');
    if (S('hyper')) stop.push('Previous allergy to this medicine.');
    if (p.Sex === 'F' && num(p.Age) >= 18 && num(p.Age) <= 55 && !S('preg')) caution.push('If she could become pregnant: confirm a negative pregnancy test and agree contraception before starting.');
    if (a.cls === 'glp') {
      if (S('mtc')) stop.push('Personal or family medullary thyroid cancer or MEN2 (boxed warning).');
      if (S('t1dm')) stop.push('Type 1 diabetes: not for this pathway, needs specialist input.');
      if (S('panc')) stop.push('Previous pancreatitis: do not start in this pathway; specialist decision.');
      if (egfr != null && egfr < 15 && agentKey !== 'lira3') stop.push('eGFR below 15: ' + (agentKey === 'tirz' ? 'very limited experience' : 'CPG lists semaglutide as contraindicated') + '. Specialist decision.');
      if (egfr != null && egfr < 30 && (egfr >= 15 || agentKey === 'lira3')) caution.push('eGFR below 30: vomiting or diarrhoea can worsen kidney function. Discuss first and check renal profile.');
      if (S('gp')) caution.push('Gastroparesis or severe GI disease: usually avoid, since these medicines slow the stomach.');
      if (S('gb')) caution.push('Gallbladder disease: risk rises with rapid weight loss.');
      if (S('retino') || (has(p.Comorb, 't2dm') && /semaglutide/i.test(a.n) && !has(p.Screened, 'eye'))) caution.push('Diabetes: check the eyes before starting. With retinopathy, co-manage with ophthalmology.');
      if (M('su')) adjust.push('Sulphonylurea: review and usually reduce the dose at the start to avoid hypoglycaemia.');
      if (M('ins')) adjust.push('Insulin: review and usually reduce the dose at the start; more glucose checks while titrating. Do not stop insulin abruptly.');
      if (M('dpp')) adjust.push('DPP-4 inhibitor: stop it when the GLP-1 medicine starts.');
      if (M('sglt')) adjust.push('SGLT2 inhibitor: teach sick-day rules, since poor intake or vomiting raises ketoacidosis risk.');
      if (M('ocp') && agentKey === 'tirz') adjust.push('Oral contraceptive with tirzepatide: add a barrier method for 4 weeks after starting and after each dose increase, or use a non-oral method.');
    }
    if (a.cls === 'orli') {
      if (S('malab')) stop.push('Chronic malabsorption or cholestasis.');
      ['thyrox', 'warf', 'aed', 'cyc', 'arv'].filter(M).forEach(k => caution.push(MEDKEY.find(x => x[0] === k)[1] + ': orlistat can change absorption or effect. CPG lists drug interactions as a contraindication; check with the pharmacist first.'));
      adjust.push('Fat-soluble vitamins: give a multivitamin if used beyond 12 months.');
    }
    const pressor = () => { if (S('uhtn') || num(p.SBP) >= 160 || num(p.DBP) >= 100) stop.push('Uncontrolled hypertension.'); };
    if (a.cls === 'phentop') {
      if (S('hthy')) stop.push('Hyperthyroidism.');
      if (S('glau')) stop.push('Glaucoma.');
      if (S('maoi') || M('maoi')) stop.push('On an MAO inhibitor.');
      if (p.Sex === 'F') caution.push('Causes birth defects: pregnancy test before starting and every month, with effective contraception.');
      caution.push('Watch heart rate, mood and suicidal thoughts.');
    }
    if (a.cls === 'nb') {
      pressor();
      if (S('seiz')) stop.push('Seizure disorder.');
      if (S('ed')) stop.push('Anorexia or bulimia is a contraindication: get a mental health assessment first.');
      if (S('maoi') || M('maoi')) stop.push('On an MAO inhibitor.');
      if (S('glau')) stop.push('Glaucoma.');
      if (M('opi')) stop.push('On an opioid: naltrexone can cause sudden withdrawal.');
      caution.push('Ask about alcohol or drug withdrawal and long-term opioid use: both are contraindications. Watch BP, mood and suicidal thoughts.');
    }
    if (a.cls === 'phen') {
      if (has(p.Comorb, 'cvd')) stop.push('Cardiovascular disease.');
      pressor();
      if (S('hthy')) stop.push('Hyperthyroidism.');
      if (S('seiz')) stop.push('Seizure disorder.');
      if (S('maoi') || M('maoi')) stop.push('On an MAO inhibitor.');
      if (has(p.Comorb, 'dep')) stop.push('Anxiety disorder is a contraindication: clarify the diagnosis first.');
      caution.push('Short-term only, 3 months at most. Risk of dependence.');
    }
    if (S('ed') && a.cls !== 'nb') caution.push('Eating disorder or positive binge-eating screen: get a mental health assessment before starting.');
    if (S('suic')) caution.push('Severe depression or suicidal thoughts: assess and treat this first.');
    if (S('frail')) caution.push('Frail or sarcopenic: protect muscle first; avoid rapid weight loss.');
    return { stop, caution, adjust };
  }

  function titration(agentKey, start) {
    const a = AGENTS[agentKey]; if (!a || !a.steps.length || !parse(start)) return [];
    return a.steps.map((dose, i) => ({ dose, from: addDays(start, i * a.step), last: i === a.steps.length - 1 }));
  }

  /* What to do with the dose today. Suggestion only. */
  function doseAdvice(agentKey, dose, daysOnDose, gi, aes) {
    const a = AGENTS[agentKey]; if (!a) return null;
    const red = REDFLAG.filter(k => has(aes, k));
    if (red.length) return { act: 'stop', txt: 'Red flag: assess today, and withhold any weight-loss medicine until then. ' + red.map(k => ({ abdo: 'Abdominal pain: check for pancreatitis.', jaund: 'Possible gallbladder disease: examine, LFT and ultrasound.', vision: 'Visual change: urgent eye review.', mood: 'Low mood or suicidal thoughts: full risk assessment now.' })[k]).join(' ') };
    if (a.cls !== 'glp') return null;
    if (+gi >= 3) return { act: 'hold', txt: 'Severe stomach symptoms: hold the dose, check hydration and renal profile, then restart lower once settled.' };
    if (+gi === 2) return { act: 'back', txt: 'Moderate stomach symptoms: do not increase. Stay on this dose or go back one step until settled.' };
    const i = a.steps.indexOf(+dose); if (i < 0) return null;
    if (i === a.steps.length - 1) return { act: 'keep', txt: 'Top dose reached. Continue if it is working and tolerated.' };
    if (daysOnDose == null) return { act: 'keep', txt: 'Record when this dose started to see the next step.' };
    if (daysOnDose < a.step) return { act: 'keep', txt: 'Only ' + daysOnDose + ' days on this dose. Next step possible after ' + a.step + ' days.' };
    return { act: 'up', txt: 'May increase to ' + a.steps[i + 1] + ' mg ' + a.every + ' if more effect is needed. The lowest dose that meets the goal is acceptable.' };
  }

  /* ---------- response ---------- */
  const pct = (w, w0) => (num(w) && num(w0)) ? (num(w) - num(w0)) / num(w0) * 100 : null;
  // visit nearest to the target day, inside the programme window
  function at(p, visits, key) {
    const [, , target, lo, hi] = POINTS.find(x => x[0] === key); let best = null;
    visits.forEach(v => { if (!num(v.Weight)) return; const d = days(p.EnrolDate, v.Date); if (d < lo || d > hi) return; if (!best || Math.abs(d - target) < Math.abs(best.d - target)) best = { v, d }; });
    return best ? pct(best.v.Weight, p.Weight) : null;
  }
  // enrolment and visits as one timeline, oldest first
  const records = (p, visits) => [{ ...p, Date: p.EnrolDate, Point: 'Enrol' }, ...visits.slice().sort((a, b) => a.Date < b.Date ? -1 : 1)];
  /* The weight-loss medicine in use at the latest record that lists medicines */
  function current(p, visits) {
    const rs = records(p, visits), last = rs.filter(r => r.Meds).pop(); if (!last) return null;
    const m = activeMeds(last.Meds).find(x => agentOf(x.name)); if (!m) return null;
    const key = agentOf(m.name), dates = []; let broke = false;
    rs.slice().reverse().forEach(r => { if (broke || !r.Meds) return; const x = activeMeds(r.Meds).find(y => agentOf(y.name) === key); if (!x) { broke = true; return; } dates.push(x.since && x.since <= r.Date ? x.since : r.Date); });
    return { key, a: AGENTS[key], name: m.name, dose: num(parseFloat(m.dose)), since: m.since, start: dates.sort()[0] };
  }
  /* CPG: under 5% loss 3 months after starting a medicine = stop or change */
  function drugResponse(p, visits) {
    const c0 = current(p, visits); if (!c0) return null;
    const w = records(p, visits).filter(v => num(v.Weight)), before = w.filter(v => v.Date <= c0.start).pop() || w[0], after = w.filter(v => v.Date > c0.start).pop();
    if (!after) return null;
    const d = days(c0.start, after.Date), c = pct(after.Weight, before.Weight), st = c0.a.steps, part = c0.a.cls === 'glp' && st.length && c0.dose < st[st.length - 1];
    if (c0.a.cls === 'phen' && d > 91) return { d, c, flag: true, txt: 'Phentermine beyond 3 months: stop. It is for short-term use only.' };
    if (d < 84) return { d, c, flag: false, txt: 'Response is judged 3 months after starting (now day ' + d + ').' };
    if (c <= -5) return { d, c, flag: false, txt: 'Responder: 5% or more lost since starting the medicine.' };
    return { d, c, flag: true, txt: 'Under 5% lost at 3 months or more. CPG: stop and consider another medicine or approach.' + (part ? ' The full dose was not reached, so check the dose, adherence and side effects before deciding.' : '') };
  }
  /* Next due: the date agreed at the last visit; otherwise the next programme point. Sooner after a red flag (7 days)
     or troublesome stomach symptoms (14 days): our choice. Monthly while a new weight-loss medicine is under 3 months old: CPG. */
  function nextDue(p, visits, today) {
    const rs = records(p, visits), last = rs[rs.length - 1]; if (last.NextDate && last.NextDate > last.Date) return last.NextDate;
    if (REDFLAG.some(k => has(last.AEs, k))) return addDays(last.Date, 7);
    if (+last.GI >= 2) return addDays(last.Date, 14);
    const pr = programme(p, visits, today || last.Date).find(x => !x.v && x.state !== 'missed' && x.due > addDays(last.Date, -30)), pt = pr ? pr.due : addDays(last.Date, 91), c = current(p, visits);
    const mth = c && days(c.start, last.Date) < 80 ? addDays(last.Date, 30) : null;
    return mth && mth < pt ? mth : pt;
  }

  /* ---------- steps ---------- */
  // mean of the 7 days ending at the latest entry on or before `date`; needs 4 days, none older than 2 weeks
  function stepAvg(list, date) {
    const l = list.filter(s => s.Date <= date && num(s.Steps) != null).sort((a, b) => a.Date < b.Date ? 1 : -1); if (!l.length || days(l[0].Date, date) > 14) return null;
    const w = l.filter(s => days(s.Date, l[0].Date) < 7), auto = w.some(s => s.Source === 'iPhone'); return { n: w.length, to: l[0].Date, avg: w.length >= 4 ? Math.round(w.reduce((s, x) => s + +x.Steps, 0) / w.length) : null, auto };
  }
  const stepWeeks = (list, end, k) => Array.from({ length: k }, (_, i) => { const to = addDays(end, -7 * (k - 1 - i)), w = list.filter(s => s.Date <= to && days(s.Date, to) < 7); return { to, n: w.length, avg: w.length >= 4 ? Math.round(w.reduce((s, x) => s + +x.Steps, 0) / w.length) : null }; });

  /* ---------- readiness ---------- */
  // how to talk today, from stage of change and the two 0 to 10 scales used in motivational interviewing
  function readiness(r) {
    const imp = num(r.Importance), con = num(r.Confidence), out = [];
    const S = { Precontemplation: 'Not ready yet. Ask permission to talk about weight, listen, offer information. Do not push a plan.', Contemplation: 'In two minds. Explore good and less good things about changing; draw out their own reasons.', Preparation: 'Getting ready. Agree one small goal and a start date.', Action: 'Making changes. Praise effort, solve problems, keep self-monitoring going.', Maintenance: 'Keeping going. Plan for high-risk situations.', Relapse: 'A lapse is common, not a failure. Find the trigger and restart with one small step.' };
    if (S[r.Stage]) out.push(S[r.Stage]);
    if (imp != null && imp < 7) out.push('Importance ' + imp + '/10: ask "Why ' + imp + ' and not lower?" to bring out their reasons.');
    if (con != null && con < 7) out.push('Confidence ' + con + '/10: make the goal smaller, and ask what would move it one point up.');
    return out;
  }

  /* ---------- nutrition ---------- */
  const ree = (w, h, age, sex) => 10 * w + 6.25 * h - 5 * age + (sex === 'M' ? 5 : -161); // Mifflin-St Jeor, same as the Clinical Fitness Toolkit
  function nutrition(p, w, act, deficit) {
    const block = [];
    if (has(p.Safety, 'ed')) block.push('Eating disorder or positive binge-eating screen: no calorie target is shown. Refer for assessment first.');
    if (has(p.Safety, 'preg') || has(p.Safety, 'bf')) block.push('Pregnancy or breastfeeding: no calorie deficit. Refer to the dietitian.');
    if (num(p.Age) < 18) block.push('Under 18: not covered by this adult tool.');
    if (has(p.Safety, 'frail')) block.push('Frail or sarcopenic: let the dietitian set the energy target.');
    if (round(bmi(w, p.Height), 1) < 23) block.push('BMI is below 23: no calorie deficit.');
    if (block.length) return { block };
    const h = num(p.Height), age = num(p.Age); if (!(w && h && age && p.Sex)) return { block: ['Needs sex, age, height and weight.'] };
    const r = ree(w, h, age, p.Sex), tee = r * act, M = p.Sex === 'M', lo = M ? 1500 : 1200, hi = M ? 1800 : 1500;
    const raw = Math.round((tee - deficit) / 50) * 50, kcal = Math.max(raw, lo);
    const ref = 22.5 * (h / 100) ** 2, adj = w > ref * 1.2 ? ref + 0.25 * (w - ref) : w;
    const egfr = num(p.eGFR), ckd = has(p.Comorb, 'ckd') || (egfr != null && egfr < 60);
    return { ree: Math.round(r), tee: Math.round(tee), kcal, floored: raw < lo, lo, hi, protein: ckd ? null : [Math.round(adj * 1.2), Math.round(adj * 1.5)] };
  }

  /* ---------- exercise ---------- */
  function exercise(p, caut, mins) {
    mins = num(mins) || 0; const warn = [];
    // what is already on record counts even if nobody ticked the box
    const auto = { card: has(p.Comorb, 'cvd'), bphi: num(p.SBP) >= 160 || num(p.DBP) >= 100, joint: has(p.Comorb, 'oa'), hypo: has(medKeys(p.Meds), 'ins') || has(medKeys(p.Meds), 'su'), bb: has(medKeys(p.Meds), 'bb'), falls: num(p.Age) > 65 || has(p.Safety, 'frail') };
    const C = k => has(caut, k) || !!auto[k];
    if (C('card')) warn.push('Medical review before anything beyond gentle walking. Stop for chest pain or marked breathlessness.');
    if (C('bphi')) warn.push('BP 160/100 or higher: control it before vigorous or heavy resistance work.');
    if (C('neuro')) warn.push('Neuropathy: daily foot checks and proper shoes; non-weight-bearing if there is an ulcer.');
    if (C('pdr')) warn.push('Proliferative retinopathy: no straining, jarring or head-down exercise until treated.');
    if (C('hypo')) warn.push('Insulin or sulphonylurea: check glucose before exercise and carry fast sugar.');
    if (C('bb')) warn.push('Beta-blocker: use the talk test, not heart rate.');
    const low = C('joint') || C('neuro'), start = mins < 30 ? 60 : mins < 150 ? Math.min(150, Math.round((mins + 30) / 10) * 10) : Math.round(mins / 10) * 10;
    const type = low ? 'Static cycling, swimming, water walking or seated aerobics' : 'Brisk walking, cycling or swimming';
    const res = 'All major muscle groups' + (C('falls') ? ', plus balance work 3 days a week' : '') + (C('pdr') ? ', light bands only' : '');
    return { warn, start, rows: [
      ['Weeks 1 to 4', '3 to 5 days', C('card') ? 'Light, after medical review' : 'Light to moderate, can talk', start + ' min a week', type, '2 days, 1 set of 10 to 12'],
      ['Weeks 5 to 12', '5 days', 'Moderate, can talk but not sing', 'Build to ' + Math.max(150, start) + ' min a week', type, '2 days, 2 to 3 sets'],
      ['From week 13', '5 to 7 days', C('card') || C('bphi') ? 'Moderate' : 'Moderate; add vigorous if cleared', '200 to 300 min a week', type, '2 to 3 days, add load'] ], res };
  }
  // CPG Table 4-1 (Donnelly 2009)
  const expectLoss = m => { m = num(m); return m == null ? '' : m < 150 ? 'Little or no weight loss expected from activity alone' : m < 225 ? 'About 2 to 3 kg expected from activity' : 'About 5 to 7.5 kg expected from activity'; };

  /* ---------- InBody ---------- */
  // AWGS 2025 bioimpedance cut-offs. ASM = appendicular skeletal muscle mass (sum of both arms and legs), kg.
  function muscle(asm, h, b, age, sex) {
    asm = num(asm); age = num(age); if (!asm || !h || !b || age == null) return null;
    const M = sex === 'M', smi = asm / (h / 100) ** 2, abmi = asm / b;
    if (age < 50) return { smi: round(smi, 1), abmi: round(abmi, 2), low: null, txt: 'No AWGS 2025 cut-off below age 50. Follow the trend.' };
    const c = age >= 65 ? (M ? [7.0, 0.83] : [5.7, 0.57]) : (M ? [7.5, 0.90] : [5.7, 0.63]);
    const lowH = smi < c[0], lowB = abmi < c[1];
    return { smi: round(smi, 1), abmi: round(abmi, 2), cut: c, low: lowH || lowB, txt: (lowH || lowB) ? 'Low muscle mass by AWGS 2025 (' + (lowB ? 'BMI-adjusted' : 'height-adjusted') + '). Check grip strength before calling it sarcopenia.' : 'Muscle mass above the AWGS 2025 cut-offs.' };
  }
  function lossQuality(first, last) {
    const w0 = num(first.Weight), w1 = num(last.Weight), f0 = num(first.FatMass), f1 = num(last.FatMass); if ([w0, w1, f0, f1].some(x => x == null)) return null;
    const dW = w0 - w1, dF = f0 - f1, dL = dW - dF; if (dW < 2) return { dW, dF, dL, share: null };
    return { dW, dF, dL, share: dL / dW * 100 };
  }

  /* ---------- cohort ---------- */
  const screenedAll = (p, visits) => [p, ...(visits || [])].map(r => r.Screened).filter(Boolean).join('|');
  const screenedCore = (p, visits) => { const s = screenedAll(p, visits); return SCREEN_CORE.every(k => has(s, k)); };
  const wilson = (x, n) => { if (!n) return null; const z = 1.959964, q = x / n, d = 1 + z * z / n, c = (q + z * z / (2 * n)) / d, h = z * Math.sqrt(q * (1 - q) / n + z * z / (4 * n * n)) / d; return [Math.max(0, (c - h) * 100), Math.min(100, (c + h) * 100)]; };
  const median = a => { a = a.filter(x => x != null).sort((x, y) => x - y); const n = a.length; if (!n) return null; const q = f => { const i = (n - 1) * f, l = Math.floor(i); return a[l] + (a[Math.min(l + 1, n - 1)] - a[l]) * (i - l); }; return { n, med: q(.5), q1: q(.25), q3: q(.75) }; };
  const mean = a => { a = a.filter(x => x != null); const n = a.length; if (!n) return null; const m = a.reduce((s, x) => s + x, 0) / n; return { n, m, sd: n > 1 ? Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (n - 1)) : null }; };

  function cohort(patients, visits, inbody, today) {
    const V = {}, I = {}; visits.forEach(v => (V[v.PID] = V[v.PID] || []).push(v)); inbody.forEach(v => (I[v.PID] = I[v.PID] || []).push(v));
    Object.values(V).concat(Object.values(I)).forEach(a => a.sort((x, y) => x.Date < y.Date ? -1 : 1));
    const rows = patients.map(p => {
      const vs = V[p.ID] || [], ib = (I[p.ID] || []).filter(x => x.Status === 'Done'), b0 = bmi(p.Weight, p.Height), last = vs.filter(v => num(v.Weight)).pop();
      const el = drugEligible(b0, p.Comorb), due = p.Status === 'Active' ? nextDue(p, vs, today) : null;
      return { p, vs, ib, ibAll: I[p.ID] || [], b0, band: band(b0), obese: isObese(b0), el, bari: bariatric(b0, p.Age, p.Comorb), cur: current(p, vs), core: screenedCore(p, vs),
        ...Object.fromEntries(POINTS.map(x => [x[0], at(p, vs, x[0])])), prog: programme(p, vs, today), rec: records(p, vs), last, now: last ? pct(last.Weight, p.Weight) : null, due, overdue: due && today > due ? days(due, today) : 0, age: days(p.EnrolDate, today) };
    });
    const ob = rows.filter(r => r.obese), six = ob.filter(r => r.M6 != null), sixDue = ob.filter(r => r.age > POINTS[2][4] || r.M6 != null), hit = six.filter(r => r.M6 <= -5).length, scr = ob.filter(r => r.core).length;
    const pairs = rows.filter(r => r.ib.length > 1).map(r => ({ r, q: lossQuality(r.ib[0], r.ib[r.ib.length - 1]) })).filter(x => x.q);
    return { rows, n: rows.length, ob: ob.length, six: six.length, hit, sixDue: sixDue.length, scr, elig: rows.filter(r => r.el.ok).length, treated: rows.filter(r => r.el.ok && r.cur).length, pairs };
  }

  const icLike = r => Object.keys(r).filter(k => !['ID', 'PID', 'CreatedAt', 'UpdatedAt', 'StepKey'].includes(k)).some(k => /\b\d{6}-?\d{2}-?\d{4}\b/.test(String(r[k] || '')));
  /* Validation shared by the forms: [message] */
  function checkPatient(p, today) {
    const e = [], r = (k, lo, hi, t) => { const v = num(p[k]); if (v != null && (v < lo || v > hi)) e.push(t + ' looks wrong (expected ' + lo + ' to ' + hi + ').'); };
    if (!p.EnrolDate) e.push('Enrolment date is needed.'); else if (p.EnrolDate > today) e.push('Enrolment date is in the future.');
    if (!p.Sex) e.push('Sex is needed.'); if (num(p.Age) == null) e.push('Age is needed.'); else if (num(p.Age) < 18) e.push('This tool is for adults aged 18 and over.');
    if (num(p.Height) == null) e.push('Height is needed.'); if (num(p.Weight) == null) e.push('Weight is needed.');
    r('Age', 18, 110, 'Age'); r('Height', 120, 220, 'Height'); r('Weight', 30, 350, 'Weight'); r('Waist', 40, 220, 'Waist'); r('SBP', 70, 260, 'Systolic BP'); r('DBP', 40, 160, 'Diastolic BP'); r('HbA1c', 3, 20, 'HbA1c'); r('eGFR', 1, 200, 'eGFR'); r('LDL', 0.2, 15, 'LDL'); r('ALT', 1, 3000, 'ALT');
    if (icLike(p)) e.push('That looks like an IC number. Use the clinic registration number instead.');
    return e;
  }

  const api = { num, has, parse, iso, addDays, days, round, COMORB, DRUG_RISK, SCREEN, SCREEN_CORE, SAFETY, MEDKEY, DRUGS, COLS, rowsOf, rowsTo, activeMeds, agentOf, medKeys, obesogenic, weekMin, POINTS, pointFor, programme, records, current, stepAvg, stepWeeks, readiness, screenedAll, tidy, icLike, EXCAUTION, AES, REDFLAG, AGENTS, BANDS, bmi, band, isObese, waistHigh, drugEligible, bariatric, safety, titration, doseAdvice, drugResponse, pct, nextDue, ree, nutrition, exercise, expectLoss, muscle, lossQuality, screenedCore, wilson, median, mean, cohort, checkPatient };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.L = api;
})(typeof self !== 'undefined' ? self : this);
