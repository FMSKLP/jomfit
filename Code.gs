/**
 * JOMFIT: Google Apps Script backend. Lives inside one Google Sheet.
 *
 * SETUP (once)
 * 1. New Google Sheet > Extensions > Apps Script > paste this file > Save.
 * 2. Choose the function `setup` > Run > approve. It creates every tab and shows
 *    a random clinic passcode in the Execution log. Write it down.
 * 3. Deploy > New deployment > Web app. Execute as: Me. Who has access: Anyone.
 *    Paste the /exec URL and the passcode into the page's Settings.
 * After any code change: Deploy > Manage deployments > Edit > Version: New version.
 * To change the passcode: run `newPasscode`, or Project Settings > Script properties.
 */
const TZ = 'Asia/Kuala_Lumpur';
// the same entry columns are used at enrolment and at every visit
const ENTRY = ['Weight', 'Waist', 'SBP', 'DBP', 'HbA1c', 'FBS', 'LDL', 'TG', 'ALT', 'eGFR', 'Screened', 'Stage', 'Importance', 'Confidence', 'Motivators', 'Barriers', 'Goal', 'GoalMet', 'Behaviour', 'Binge',
  'DietHabits', 'DietPlan', 'DietAdh', 'ActLevel', 'Deficit', 'Kcal', 'DietNote', 'Activities', 'ExAdh', 'ExPlan', 'StrengthDays', 'Steps', 'Grip', 'STS', 'ExCaution', 'Meds', 'AEs', 'GI', 'Safety', 'Referrals', 'NextDate', 'Notes', 'StepsFrom'];
const TABS = {
  Patients: ['ID', 'CreatedAt', 'UpdatedAt', 'By', 'Status', 'Cohort', 'Consent', 'EnrolDate', 'RegNo', 'Initials', 'Sex', 'Age', 'Ethnicity', 'Height', 'Comorb'].concat(ENTRY, ['StepKey']),
  Visits: ['ID', 'CreatedAt', 'UpdatedAt', 'By', 'PID', 'Date', 'Point', 'Mode'].concat(ENTRY),
  Steps: ['ID', 'CreatedAt', 'PID', 'Date', 'Steps', 'Source'],
  InBody: ['ID', 'CreatedAt', 'UpdatedAt', 'By', 'PID', 'Date', 'Status', 'Weight', 'FatMass', 'PBF', 'SMM', 'ASM', 'VFA', 'BMR', 'Notes', 'Photo']
};
const ACTION_TAB = { patient: 'Patients', visit: 'Visits', inbody: 'InBody' };

function setup() {
  const ss = SpreadsheetApp.getActive();
  ss.setSpreadsheetTimeZone(TZ);
  Object.keys(TABS).forEach(function (t) { makeTab_(ss, t, TABS[t]); });
  makeTab_(ss, 'Log', ['Time', 'Action', 'Record', 'By']);
  photoFolder_();
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('PASSCODE')) newPasscode();
  else console.log('Passcode unchanged. Run newPasscode to replace it.');
  if (!ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'rebuildAll'; }))
    ScriptApp.newTrigger('rebuildAll').timeBased().everyHours(1).create();
  rebuildAll();
}
function onOpen() { SpreadsheetApp.getUi().createMenu('JOMFIT').addItem('Refresh Dashboard and All records now', 'rebuildAll').addToUi(); }
function rebuildAll() { rebuildDashboard(); rebuildRecords(); }
function makeTab_(ss, name, cols) {
  const sh = ss.getSheetByName(name) || ss.insertSheet(name);
  if (sh.getMaxColumns() < cols.length) sh.insertColumnsAfter(sh.getMaxColumns(), cols.length - sh.getMaxColumns());
  sh.getRange(1, 1, sh.getMaxRows(), cols.length).setNumberFormat('@'); // text: keeps leading zeros and ISO dates
  sh.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold').setBackground('#E1EFE6');
  sh.setFrozenRows(1);
  return sh;
}
function newPasscode() {
  const p = Utilities.getUuid().replace(/-/g, '').slice(0, 10);
  PropertiesService.getScriptProperties().setProperty('PASSCODE', p);
  console.log('CLINIC PASSCODE: ' + p);
}

/* ---------- web API ---------- */
function doGet() { return json_({ ok: true, app: 'JOMFIT' }); }
function doPost(e) {
  let q;
  try { q = JSON.parse(e.postData.contents); } catch (x) { return json_({ ok: false, error: 'Bad request' }); }
  if (q.action === 'steps') return json_(steps_(q)); // patients: no passcode, can only add their own steps
  const cache = CacheService.getScriptCache(), fails = Number(cache.get('fails') || 0);
  if (fails >= 20) return json_({ ok: false, error: 'Too many wrong passcodes. Try again in 10 minutes.' });
  const pass = PropertiesService.getScriptProperties().getProperty('PASSCODE');
  if (!pass || String(q.pass || '') !== pass) { cache.put('fails', String(fails + 1), 600); return json_({ ok: false, error: 'Wrong passcode', auth: true }); }
  const lock = LockService.getScriptLock();
  let held = false;
  try {
    if (q.action === 'list') return json_({ ok: true, patients: list_('Patients'), visits: list_('Visits'), inbody: list_('InBody'), steps: recentSteps_() });
    if (q.action === 'photo') return json_(getPhoto_(q.id));
    if (q.action !== 'save' && q.action !== 'delphoto') return json_({ ok: false, error: 'Unknown action' });
    const tab = q.action === 'delphoto' ? 'InBody' : ACTION_TAB[q.kind];
    if (!tab) return json_({ ok: false, error: 'Unknown record type' });
    lock.waitLock(20000); held = true;
    if (q.action === 'delphoto') return json_(delPhoto_(q.id, String(q.by || '').slice(0, 20)));
    if (tab === 'InBody') return json_(saveInbody_(q.row || {}, q.photo, String(q.by || '').slice(0, 20)));
    return json_(save_(tab, q.row || {}, String(q.by || '').slice(0, 20)));
  } catch (x) {
    return json_({ ok: false, error: String(x && x.message || x) });
  } finally { if (held) lock.releaseLock(); }
}
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function tab_(name) {
  const sh = SpreadsheetApp.getActive().getSheetByName(name);
  if (!sh) throw new Error('Run setup first');
  return sh;
}
function list_(name) {
  const sh = tab_(name), last = sh.getLastRow(), cols = TABS[name];
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, cols.length).getDisplayValues().filter(function (r) { return r[0]; })
    .map(function (r) { const o = {}; cols.forEach(function (c, i) { o[c] = r[i]; }); return o; });
}
// a cell that starts with = + - or @ could run as a formula, so it gets a leading space
function cell_(v) { v = v == null ? '' : String(v).trim().slice(0, 4000); return /^[=+\-@]/.test(v) && isNaN(Number(v)) ? ' ' + v : v; }
function now_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss'); }

/* ---------- InBody photos: kept in your own Drive, beside this Sheet ---------- */
function photoFolder_() {
  const props = PropertiesService.getScriptProperties(), id = props.getProperty('PHOTO_FOLDER');
  if (id) { try { const f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (x) { } }
  const up = DriveApp.getFileById(SpreadsheetApp.getActive().getId()).getParents(), f = (up.hasNext() ? up.next() : DriveApp.getRootFolder()).createFolder('JOMFIT InBody reports');
  props.setProperty('PHOTO_FOLDER', f.getId());
  return f;
}
function inbodyRow_(id) { return list_('InBody').filter(function (r) { return r.ID === id; })[0]; }
function saveInbody_(row, photo, by) {
  const old = inbodyRow_(row.ID); let file = null;
  row.Photo = old ? old.Photo : ''; // the page cannot point a record at another file
  if (photo) {
    const s = String(photo); if (s.length > 7e6 || !/^[A-Za-z0-9+\/=]+$/.test(s)) return { ok: false, error: 'The photo is too large or could not be read.' };
    const b = Utilities.base64Decode(s); if ((b[0] & 255) !== 255 || (b[1] & 255) !== 216) return { ok: false, error: 'The photo is not a JPG picture.' };
    const p = list_('Patients').filter(function (x) { return x.ID === row.PID; })[0]; if (!p) return { ok: false, error: 'Patient not found' };
    file = photoFolder_().createFile(Utilities.newBlob(b, 'image/jpeg', (String(p.RegNo || p.ID).replace(/[^\w-]+/g, '-') + '_InBody_' + String(row.Date || '').replace(/[^\d-]/g, '') + '.jpg')));
    row.Photo = file.getId();
  }
  let r; try { r = save_('InBody', row, by); } catch (x) { r = { ok: false, error: String(x && x.message || x) }; }
  if (file && !r.ok) file.setTrashed(true);
  if (file && r.ok && old && old.Photo) trash_(old.Photo);
  return r;
}
function trash_(id) { try { DriveApp.getFileById(id).setTrashed(true); } catch (x) { } }
function getPhoto_(id) {
  const r = inbodyRow_(String(id || '')); if (!r || !r.Photo) return { ok: false, error: 'No photo is stored for this result.' };
  try { const f = DriveApp.getFileById(r.Photo); if (f.isTrashed()) throw 0; return { ok: true, name: f.getName(), photo: Utilities.base64Encode(f.getBlob().getBytes()) }; } catch (x) { return { ok: false, error: 'The photo was removed from Google Drive.' }; }
}
function delPhoto_(id, by) {
  const r = inbodyRow_(String(id || '')); if (!r) return { ok: false, error: 'Record not found' };
  if (r.Photo) trash_(r.Photo); r.Photo = ''; return save_('InBody', r, by);
}

/* ---------- patients' step page ---------- */
function daysAgo_(n) { return Utilities.formatDate(new Date(Date.now() - n * 864e5), TZ, 'yyyy-MM-dd'); }
function recentSteps_() {
  const from = daysAgo_(400), ids = {}; list_('Patients').forEach(function (p) { if (p.Status !== 'Removed') ids[p.ID] = 1; });
  return list_('Steps').filter(function (s) { return s.Date >= from && ids[s.PID]; }).map(function (s) { return { PID: s.PID, Date: s.Date, Steps: s.Steps, Source: s.Source }; });
}
// Replies with a count only. It never returns names, results or earlier steps.
function steps_(q) {
  const cache = CacheService.getScriptCache(), key = String(q.key || ''), bad = Number(cache.get('badkeys') || 0);
  if (bad >= 200) return { ok: false, error: 'busy' };
  const p = /^[a-f0-9]{32}$/.test(key) ? list_('Patients').filter(function (x) { return x.StepKey === key; })[0] : null;
  if (!p) { cache.put('badkeys', String(bad + 1), 600); return { ok: false, error: 'link' }; }
  if (p.Status !== 'Active') return { ok: false, error: 'closed' };
  const used = Number(cache.get('k' + key) || 0); if (used >= 30) return { ok: false, error: 'busy' }; cache.put('k' + key, String(used + 1), 3600);
  const lo = daysAgo_(35), hi = daysAgo_(0), good = {};
  (Array.isArray(q.days) ? q.days.slice(0, 40) : [{ date: q.date, steps: q.steps }]).forEach(function (d) {
    const day = String(d && d.date || '').slice(0, 10), raw = String(d && d.steps != null ? d.steps : '').replace(/[,\s]/g, ''), n = Math.round(Number(raw));
    if (/^\d{4}-\d{2}-\d{2}$/.test(day) && day >= lo && day <= hi && raw !== '' && n >= 0 && n <= 100000) good[day] = n;
  });
  const days = Object.keys(good); if (!days.length) return { ok: false, error: 'values' };
  const src = q.src === 'shortcut' ? 'iPhone' : 'typed', lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const sh = tab_('Steps'), last = sh.getLastRow(), cols = TABS.Steps, rows = last < 2 ? [] : sh.getRange(2, 1, last - 1, cols.length).getDisplayValues(), fresh = [];
    days.forEach(function (day) {
      const at = rows.findIndex(function (r) { return r[2] === p.ID && r[3] === day; }), v = [at < 0 ? Utilities.getUuid().slice(0, 18) : rows[at][0], now_(), p.ID, day, String(good[day]), src];
      if (at < 0) fresh.push(v); else sh.getRange(at + 2, 1, 1, cols.length).setNumberFormat('@').setValues([v]);
    });
    if (fresh.length) { if (last + fresh.length > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 500); sh.getRange(last + 1, 1, fresh.length, cols.length).setNumberFormat('@').setValues(fresh); }
  } finally { lock.releaseLock(); }
  return { ok: true, saved: days.length };
}

function save_(name, row, by) {
  const sh = tab_(name), cols = TABS[name], all = list_(name);
  if (!row.ID || !/^[\w-]{4,40}$/.test(row.ID)) throw new Error('Missing record ID');
  if (name !== 'Patients' && !list_('Patients').some(function (p) { return p.ID === row.PID; })) throw new Error('Patient not found');
  const old = all.filter(function (r) { return r.ID === row.ID; })[0];
  if (old && row.UpdatedAt !== old.UpdatedAt) return { ok: false, conflict: true, row: old, error: 'Someone else changed this record. The latest version is now loaded; please re-enter your change.' };
  if (name === 'Patients' && row.RegNo && all.some(function (r) { return r.ID !== row.ID && r.RegNo && r.RegNo.toUpperCase() === String(row.RegNo).trim().toUpperCase() && r.Cohort === row.Cohort && r.Status !== 'Removed'; }))
    return { ok: false, error: 'This registration number is already enrolled.' };
  const o = {};
  cols.forEach(function (c) { o[c] = cell_(row[c] != null ? row[c] : (old ? old[c] : '')); });
  o.CreatedAt = old ? old.CreatedAt : now_(); o.UpdatedAt = now_(); o.By = by;
  const vals = [cols.map(function (c) { return o[c]; })];
  let r;
  if (old) { const ids = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getDisplayValues(); for (let i = 0; i < ids.length; i++) if (ids[i][0] === row.ID) { r = i + 2; break; } }
  else { r = sh.getLastRow() + 1; if (r > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 200); }
  sh.getRange(r, 1, 1, cols.length).setNumberFormat('@').setValues(vals);
  tab_('Log').appendRow([o.UpdatedAt, old ? 'edit ' + name : 'add ' + name, row.ID, by]);
  return { ok: true, row: o };
}

/* ---------- All records tab: everything keyed in, in plain words, one row per visit or scan ---------- */
const LABELS = {"Comorb":{"t2dm":"Type 2 diabetes","pre":"Prediabetes","htn":"Hypertension","lip":"Dyslipidaemia","osa":"Obstructive sleep apnoea","mets":"Metabolic syndrome","mafld":"Fatty liver (MAFLD)","cvd":"Cardiovascular disease","ckd":"Chronic kidney disease","oa":"Osteoarthritis / back pain","pcos":"PCOS","asthma":"Asthma","gerd":"GERD","dep":"Depression / anxiety"},"Screened":{"bp":"Blood pressure","glu":"Glucose / HbA1c","lipid":"Lipid profile","osa":"Sleep apnoea (STOP-BANG)","liver":"Fatty liver (LFT ± ultrasound)","joint":"Joint / back pain","gerd":"Reflux symptoms","cancer":"Age-appropriate cancer screening","mood":"Mood and binge eating","eye":"Eye check (if diabetes)"},"Safety":{"preg":"Pregnant or planning pregnancy","bf":"Breastfeeding","mtc":"Personal/family medullary thyroid cancer or MEN2","hyper":"Previous allergy to this medicine","t1dm":"Type 1 diabetes","panc":"Previous pancreatitis","gb":"Gallstones / gallbladder disease","retino":"Diabetic retinopathy","gp":"Gastroparesis / severe GI disease","ed":"Eating disorder or positive binge-eating screen","suic":"Severe depression or suicidal thoughts","frail":"Frail or sarcopenic","uhtn":"Uncontrolled hypertension","hthy":"Hyperthyroidism","seiz":"Seizure disorder","malab":"Malabsorption or cholestasis","glau":"Glaucoma","maoi":"On an MAO inhibitor"},"AEs":{"nausea":"Nausea","vomit":"Vomiting","diar":"Diarrhoea","const":"Constipation","reflux":"Reflux","hypo":"Hypoglycaemia","palp":"Palpitations","fatigue":"Fatigue","hair":"Hair thinning","oily":"Oily stool","abdo":"Severe or persistent abdominal pain","jaund":"Right upper pain, fever or jaundice","vision":"New visual change","mood":"Low mood or suicidal thoughts"},"ExCaution":{"card":"Heart disease, chest pain or breathlessness","bphi":"BP 160/100 or higher","joint":"Knee, hip or back pain","neuro":"Neuropathy or foot ulcer","pdr":"Proliferative retinopathy","hypo":"Insulin or sulphonylurea user","bb":"On a beta-blocker","falls":"Falls risk or age over 65"},"Motivators":{"health":"Better health","family":"Family","energy":"More energy","look":"Appearance","meds":"Fewer medicines","pain":"Less pain","fert":"Fertility","work":"Work or fitness test"},"Barriers":{"time":"No time","work":"Shift work","cost":"Cost","stress":"Stress","crave":"Cravings","family":"Family meals","pain":"Pain","sleep":"Poor sleep","place":"Nowhere to exercise","past":"Past attempts failed"},"Behaviour":{"self":"Food and activity diary","weigh":"Weigh once a week","stim":"Keep tempting food out of reach","solve":"Problem solving","refr":"Cognitive reframing","relap":"Relapse plan","cbt":"Refer for CBT"},"DietHabits":{"drink":"Sugary drinks","fried":"Fried food","rice":"Large rice or noodle portion","snack":"Frequent snacks","late":"Late-night eating","out":"Eats out most days","skip":"Skips meals","veg":"Few vegetables","kuih":"Kuih and desserts"},"DietPlan":{"plate":"Quarter-quarter-half plate","nosugar":"No sugary drinks","halfrice":"Half the usual rice","protein":"Protein at each meal","veg":"More vegetables","cook":"Cook at home","nolate":"No food after 8 pm","lowcarb":"Lower carbohydrate","lowfat":"Lower fat","mr":"Meal replacement","if":"Intermittent fasting"},"Referrals":{"diet":"Dietitian","physio":"Physiotherapist","psych":"Psychologist or psychiatrist","bari":"Bariatric surgery","endo":"Endocrinologist","sleep":"Sleep study","eye":"Eye check"}};
const POINT_NAMES = { Enrol: 'Enrolment', M1: '1 month', M3: '3 months', M6: '6 months', M9: '9 months', M12: '1 year', Extra: 'Extra visit' };
function rebuildRecords() {
  const n_ = function (v) { return v === '' || v == null || isNaN(Number(v)) ? null : Number(v); };
  const say = function (c, v) { return LABELS[c] ? String(v || '').split('|').filter(String).map(function (k) { return LABELS[c][k] || k; }).join(', ') : c === 'Meds' || c === 'Activities' ? String(v || '').split('\n').map(function (l) { return l.split('|').map(function (x) { return x.trim(); }).filter(String).join(', '); }).join('\n') : v == null ? '' : v; };
  const who = ['RegNo', 'Initials', 'Status', 'Cohort', 'Consent', 'Sex', 'Age', 'Ethnicity', 'Height', 'Comorb'], scan = ['FatMass', 'PBF', 'SMM', 'ASM', 'VFA', 'BMR'], NAMES = { RegNo: 'Registration no.', Cohort: 'Group', Comorb: 'Conditions', Meds: 'Medicines', AEs: 'Side effects', DietPlan: 'Eating plan', DietHabits: 'Eating habits', DietAdh: 'Followed eating plan', ExAdh: 'Followed activity plan', ExMin: 'Activity', GI: 'Stomach symptoms (0-3)', STS: 'Sit-to-stands in 30 s', ExCaution: 'Exercise checks', FatMass: 'InBody fat mass (kg)', PBF: 'InBody body fat (%)', SMM: 'InBody skeletal muscle (kg)', ASM: 'InBody arms + legs lean (kg)', VFA: 'InBody visceral fat (cm2)', BMR: 'InBody BMR (kcal)', NextDate: 'Next visit', StepsFrom: 'Steps came from' };
  const head = who.concat(['Visit', 'Date', 'BMI', 'Weight change (%)'], ENTRY, scan, ['InBody photo', 'Entered by', 'Last saved']), V = list_('Visits'), I = list_('InBody'), out = [head.map(function (c) { return NAMES[c] || c; })];
  list_('Patients').filter(function (p) { return p.Status !== 'Removed'; }).sort(function (a, b) { return a.EnrolDate < b.EnrolDate ? -1 : 1; }).forEach(function (p) {
    const h = n_(p.Height), w0 = n_(p.Weight), rows = [Object.assign({}, p, { Point: 'Enrol', Date: p.EnrolDate })].concat(V.filter(function (v) { return v.PID === p.ID && v.Mode !== 'Removed'; }), I.filter(function (x) { return x.PID === p.ID; }).map(function (x) { return Object.assign({}, x, { Point: 'InBody', scanStatus: x.Status }); })).sort(function (a, b) { return a.Date < b.Date ? -1 : a.Date > b.Date ? 1 : 0; });
    rows.forEach(function (r) {
      const w = n_(r.Weight);
      out.push(who.map(function (c) { return say(c, p[c]); }).concat([r.Point === 'InBody' ? 'InBody: ' + (r.scanStatus === 'Done' ? 'result' : String(r.scanStatus).toLowerCase()) : POINT_NAMES[r.Point] || r.Point, r.Date, h && w ? Math.round(w / Math.pow(h / 100, 2) * 10) / 10 : '', w0 && w && r.Point !== 'Enrol' ? Math.round((w - w0) / w0 * 1000) / 10 : ''], ENTRY.map(function (c) { return say(c, r[c]); }), scan.map(function (c) { return r[c] || ''; }), [r.Photo ? 'https://drive.google.com/file/d/' + r.Photo + '/view' : '', r.By || '', r.UpdatedAt || '']));
    });
  });
  const ss = SpreadsheetApp.getActive(), sh = ss.getSheetByName('All records') || ss.insertSheet('All records', 1), w = head.length;
  if (sh.getMaxColumns() < w) sh.insertColumnsAfter(sh.getMaxColumns(), w - sh.getMaxColumns());
  if (sh.getMaxRows() < out.length) sh.insertRowsAfter(sh.getMaxRows(), out.length - sh.getMaxRows());
  sh.clear(); sh.getRange(1, 1, out.length, w).setNumberFormat('@').setValues(out.map(function (r) { return r.map(String); }));
  sh.getRange(1, 1, 1, w).setFontWeight('bold').setBackground('#E1EFE6'); sh.setFrozenRows(1); sh.setFrozenColumns(1);
}

/* ---------- dashboard tab: refreshed hourly, or run by hand ---------- */
function rebuildDashboard() {
  const ss = SpreadsheetApp.getActive(), P = list_('Patients').filter(function (p) { return p.Status !== 'Removed' && p.Cohort === 'Programme'; }), V = list_('Visits').filter(function (v) { return v.Mode !== 'Removed'; }), I = list_('InBody').filter(function (x) { return x.Status === 'Done'; });
  const n_ = function (v) { return v === '' || v == null || isNaN(Number(v)) ? null : Number(v); };
  const has = function (s, k) { return String(s || '').split('|').indexOf(k) >= 0; };
  const day = function (a, b) { return Math.round((new Date(b + 'T00:00:00Z') - new Date(a + 'T00:00:00Z')) / 864e5); };
  const today = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  const pct = function (a, b) { return b ? Math.round(a / b * 1000) / 10 + '%' : 'no data yet'; };
  const bands = { 'Below 23': 0, 'Pre-obese 23.0-27.4': 0, 'Obese I 27.5-32.4': 0, 'Obese II 32.5-37.4': 0, 'Obese III 37.5+': 0 }, months = {};
  const traj = { '1 month': [30, 14, 60, []], '3 months': [91, 61, 137, []], '6 months': [183, 138, 228, []], '9 months': [274, 229, 319, []], '1 year': [365, 320, 410, []] };
  let ob = 0, scr = 0, six = 0, hit = 0, sixDue = 0, elig = 0, treated = 0; const act = { n: 0, a: 0, b: 0 }, diet = { n: 0, y: 0 }, conf = { n: 0, a: 0, b: 0 };
  const WEIGHT_MED = /orlistat|xenical|phentermine|duromine|naltrexone|bupropion|liraglutide|saxenda|semaglutide|wegovy|ozempic|rybelsus|tirzepatide|mounjaro/i;
  P.forEach(function (p) {
    const h = n_(p.Height), w0 = n_(p.Weight); if (!h || !w0) return;
    const b = Math.round(w0 / Math.pow(h / 100, 2) * 10) / 10;
    bands[b < 23 ? 'Below 23' : b < 27.5 ? 'Pre-obese 23.0-27.4' : b < 32.5 ? 'Obese I 27.5-32.4' : b < 37.5 ? 'Obese II 32.5-37.4' : 'Obese III 37.5+']++;
    const m = p.EnrolDate.slice(0, 7); months[m] = (months[m] || 0) + 1;
    const e = b >= 30 || (b >= 27 && ['t2dm', 'htn', 'lip', 'osa'].some(function (k) { return has(p.Comorb, k); }));
    const vs = V.filter(function (v) { return v.PID === p.ID; }).sort(function (x, y) { return x.Date < y.Date ? -1 : 1; }), recs = [p].concat(vs), mine = vs.filter(function (v) { return n_(v.Weight); }); let m6 = null;
    const lm = recs.filter(function (r) { return r.Meds; }).pop(), onMed = lm && lm.Meds.split('\n').some(function (m) { return WEIGHT_MED.test(m.split('|')[0]) && !/\| Stopped( \||$)/.test(m); });
    if (e) { elig++; if (onMed) treated++; }
    const mins = function (r) { return r && r.Activities ? r.Activities.split('\n').reduce(function (s, x) { const a = x.split('|'); return /strength|resist|weights|band|stretch|flexib|balance|yoga/i.test(a[0]) ? s : s + (n_((a[1] || '').trim()) || 0) * (n_((a[2] || '').trim()) || 0); }, 0) : 0; };
    const av = vs.filter(function (v) { return v.Activities; }).pop(); if (av) { act.n++; if (mins(p) >= 150) act.a++; if (mins(av) >= 150) act.b++; }
    const dv = vs.filter(function (v) { return v.DietAdh; }).pop(); if (dv) { diet.n++; if (dv.DietAdh === 'Most days') diet.y++; }
    const cv = vs.filter(function (v) { return v.Confidence !== ''; }).pop(); if (cv && p.Confidence !== '') { conf.n++; conf.a += Number(p.Confidence); conf.b += Number(cv.Confidence); }
    Object.keys(traj).forEach(function (k) {
      const t = traj[k]; let best = null;
      mine.forEach(function (v) { const d = day(p.EnrolDate, v.Date); if (d >= t[1] && d <= t[2] && (!best || Math.abs(d - t[0]) < Math.abs(best[0] - t[0]))) best = [d, (n_(v.Weight) - w0) / w0 * 100]; });
      if (best) { t[3].push(best[1]); if (k === '6 months') m6 = best[1]; }
    });
    if (b >= 27.5) {
      ob++; if (['bp', 'glu', 'lipid', 'osa', 'liver'].every(function (k) { return recs.some(function (r) { return has(r.Screened, k); }); })) scr++;
      if (m6 != null) { six++; if (m6 <= -5) hit++; }
      if (m6 != null || day(p.EnrolDate, today) > 228) sixDue++;
    }
  });
  const ibP = {}; I.forEach(function (x) { ibP[x.PID] = 1; });
  const out = [['JOMFIT dashboard', '', ''], ['Updated ' + now_(), '', ''], ['', '', ''], ['Measure', 'Result', 'Count'],
    ['Patients enrolled', P.length, ''], ['With obesity (BMI 27.5 or above)', ob, ''],
    ['CPG indicator 1: lost 5% or more at 6 months (target 50%)', pct(hit, six), hit + ' of ' + six + ' seen at 6 months'],
    ['  Same, counting those not seen at 6 months as not achieved', pct(hit, sixDue), hit + ' of ' + sixDue],
    ['CPG indicator 2: screened for complications (target 85%)', pct(scr, ob), scr + ' of ' + ob],
    ['Readiness: mean confidence, enrolment to latest (0-10)', conf.n ? (conf.a / conf.n).toFixed(1) + ' to ' + (conf.b / conf.n).toFixed(1) : 'no data yet', conf.n + ' patients'],
    ['Nutrition: followed the eating plan most days', pct(diet.y, diet.n), diet.y + ' of ' + diet.n], ['Activity: 150 min a week at enrolment', pct(act.a, act.n), act.a + ' of ' + act.n], ['Activity: 150 min a week at latest visit', pct(act.b, act.n), act.b + ' of ' + act.n],
    ['Medicines: eligible patients using one', pct(treated, elig), treated + ' of ' + elig], ['Patients with an InBody result', Object.keys(ibP).length, ''], ['', '', '']];
  const c1 = out.length + 1; out.push(['BMI class at enrolment', 'Patients', '']); Object.keys(bands).forEach(function (k) { out.push([k, bands[k], '']); }); out.push(['', '', '']);
  const c2 = out.length + 1; out.push(['Mean weight change (%)', 'Mean', 'Patients']); Object.keys(traj).forEach(function (k) { const a = traj[k][3]; out.push([k, a.length ? Math.round(a.reduce(function (s, x) { return s + x; }, 0) / a.length * 10) / 10 : '', a.length]); }); out.push(['', '', '']);
  const c3 = out.length + 1; out.push(['Enrolment month', 'Patients', '']); const mk = Object.keys(months).sort(); (mk.length ? mk : ['none yet']).forEach(function (k) { out.push([k, months[k] || 0, '']); });
  const sh = ss.getSheetByName('Dashboard') || ss.insertSheet('Dashboard', 0);
  sh.getCharts().forEach(function (c) { sh.removeChart(c); }); sh.clear();
  sh.getRange(1, 1, out.length, 1).setNumberFormat('@');
  sh.getRange(1, 1, out.length, 3).setValues(out);
  sh.getRange(1, 1).setFontSize(16).setFontWeight('bold');
  [4, c1, c2, c3].forEach(function (r) { sh.getRange(r, 1, 1, 3).setFontWeight('bold').setBackground('#E1EFE6'); });
  sh.setColumnWidth(1, 430); sh.setColumnWidth(2, 110); sh.setColumnWidth(3, 190);
  const chart = function (type, r, len, title, row) { sh.insertChart(sh.newChart().setChartType(type).addRange(sh.getRange(r, 1, len, 2)).setNumHeaders(1).setPosition(row, 5, 0, 0).setOption('title', title).setOption('legend', { position: 'none' }).setOption('colors', ['#13603F']).setOption('width', 520).setOption('height', 260).build()); };
  chart(Charts.ChartType.COLUMN, c1, 6, 'BMI class at enrolment', 1);
  chart(Charts.ChartType.LINE, c2, 6, 'Mean weight change (%)', 15);
  chart(Charts.ChartType.COLUMN, c3, Math.max(mk.length, 1) + 1, 'Enrolment by month', 29);
}
