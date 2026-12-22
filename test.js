/* Rule checks: node test.js */
const L = require('./logic.js'), A = require('assert'); let n = 0; const t = (a, b, m) => { A.deepStrictEqual(a, b, m); n++; };
const B = b => L.band(b).name;
[[22.9, 'Normal'], [22.96, 'Pre-obese'], [23, 'Pre-obese'], [27.4, 'Pre-obese'], [27.5, 'Obese I'], [32.4, 'Obese I'], [32.5, 'Obese II'], [37.4, 'Obese II'], [37.5, 'Obese III']].forEach(x => t(B(x[0]), x[1], 'band ' + x[0]));
t(L.drugEligible(30, '').ok, true); t(L.drugEligible(29.9, '').ok, false); t(L.drugEligible(27, 'htn').ok, true); t(L.drugEligible(26.9, 'htn').ok, false); t(L.drugEligible(28, 'oa').ok, false);
t(L.bariatric(37.5, 40, '').ok, true); t(L.bariatric(33, 40, '').ok, false); t(L.bariatric(33, 40, 't2dm').ok, true); t(L.bariatric(40, 66, '').ok, false);
const p = { ID: 'a', Sex: 'M', Age: '45', Height: '170', Weight: '100', EnrolDate: '2026-01-01', Comorb: '', Safety: '', Meds: '' };
// names typed by hand
[['Orlistat', 'orli'], ['xenical 120', 'orli'], ['Semaglutide 2.4 mg pen (Wegovy)', 'sema24'], ['Semaglutide 1 mg pen (Ozempic)', 'sema1'], ['Rybelsus', 'oral'], ['Phentermine/topiramate', 'phentop'], ['duromine', 'phen'], ['Contrave', 'nb'], ['Metformin', null], ['Mounjaro', 'tirz']].forEach(x => t(L.agentOf(x[0]), x[1], x[0]));
Object.values(L.DRUGS)[0].forEach(n => t(!!L.agentOf(n), true, n));
t(L.medKeys('Gliclazide MR | 60 mg | OD | Continued | \nInsugen N | 10 u | ON | Continued | \nBisoprolol | 5 mg | OD | Stopped | '), 'ins|su'); t(L.medKeys('Atenolol |  |  |  | '), 'bb'); t(L.medKeys('Alcohol wipes |  |  |  | '), '');
t(L.rowsOf('Meds', L.rowsTo('Meds', [{ name: 'A|b\nc', dose: '1' }, { name: '' }])), [{ name: 'A b c', dose: '1', freq: '', status: '', since: '' }]);
t(L.weekMin('Brisk walking | 30 | 5 | Moderate\nStrength training | 40 | 2 | Moderate\nSepak takraw | 60 | 1 | Vigorous'), 210);
const M = (n, st = 'Continued', dose = '', since = '') => L.rowsTo('Meds', [{ name: n, dose, status: st, since }]);
t(L.safety('sema24', { ...p, Safety: 'mtc' }).stop.length, 1); t(L.safety('sema24', { ...p, eGFR: '14' }).stop.length, 1); t(L.safety('sema24', { ...p, eGFR: '15' }).stop.length, 0); t(L.safety('phen', { ...p, Comorb: 'cvd' }).stop.length, 1); t(L.safety('orli', { ...p, Safety: 'malab' }).stop.length, 1); t(L.safety('orli', { ...p, Safety: 'mtc' }).stop.length, 0);
t(L.safety('nb', { ...p, Meds: M('Tramadol') }).stop.length, 1); t(L.safety('nb', { ...p, Safety: 'seiz' }).stop.length, 1); t(L.safety('nb', { ...p, SBP: '170' }).stop.length, 1); t(L.safety('phentop', { ...p, Safety: 'glau' }).stop.length, 1); t(L.safety('phentop', { ...p, Safety: 'preg' }).stop.length, 1); t(L.safety('tirz', { ...p, Meds: M('Vildagliptin') }).adjust.length, 1);
t(L.titration('sema24', '2026-01-01').map(x => x.from), ['2026-01-01', '2026-01-29', '2026-02-26', '2026-03-26', '2026-04-23']);
t(L.doseAdvice('sema24', '0.5', 30, '0', '').act, 'up'); t(L.doseAdvice('sema24', '0.5', 20, '0', '').act, 'keep'); t(L.doseAdvice('sema24', '0.5', 30, '2', '').act, 'back'); t(L.doseAdvice('orli', '', null, 0, 'mood').act, 'stop'); t(L.doseAdvice('orli', 120, 40, '2', ''), null);
const v = (Date, Weight, o = {}) => ({ PID: 'a', Date, Weight: '' + Weight, Point: L.pointFor('2026-01-01', Date), ...o }), W = 'Semaglutide 2.4 mg pen (Wegovy)', q = { ...p, Meds: M(W, 'Started', '0.25 mg', '2026-01-01') };
t(L.drugResponse(q, [v('2026-04-01', 96, { Meds: M(W, 'Increased', '1 mg', '2026-03-01') })]).flag, true); t(L.drugResponse(q, [v('2026-04-01', 95)]).flag, false); t(L.drugResponse(q, [v('2026-04-01', 96, { Meds: M(W, 'Stopped') })]), null); t(L.drugResponse({ ...p, Meds: M('Duromine', 'Started', '15 mg', '2026-01-01') }, [v('2026-04-20', 90)]).flag, true); t(L.current(q, [v('2026-04-01', 96, { Meds: M(W, 'Increased', '1 mg', '2026-03-01') })]).start, '2026-01-01');
// programme
t(['2026-01-10', '2026-02-01', '2026-03-02', '2026-03-03', '2026-07-03', '2026-10-01', '2027-01-01', '2027-06-01'].map(d => L.pointFor('2026-01-01', d)), ['Extra', 'M1', 'M1', 'M3', 'M6', 'M9', 'M12', 'Extra']);
t(L.programme(p, [v('2026-02-01', 99)], '2026-06-01').map(x => x.state), ['done', 'missed', 'open', 'later', 'later']);
t(L.nextDue(p, [], '2026-01-05'), '2026-01-31'); t(L.nextDue(p, [v('2026-02-01', 99)], '2026-02-02'), '2026-04-02'); t(L.nextDue(q, [v('2026-02-01', 99)], '2026-02-02'), '2026-03-03'); t(L.nextDue(p, [v('2026-06-01', 97, { AEs: 'abdo' })], '2026-06-02'), '2026-06-08'); t(L.nextDue(p, [v('2026-02-01', 99, { NextDate: '2026-02-20' })], '2026-02-02'), '2026-02-20'); t(L.nextDue(p, [v('2027-01-02', 90)], '2027-01-03'), '2027-04-03');
t(L.readiness({ Stage: 'Contemplation', Importance: '8', Confidence: '4' }).length, 2); t(L.readiness({ Confidence: '0' }).length, 1);
t(L.nutrition(p, 100, 1.375, 500).kcal, 2050); t(L.nutrition({ ...p, Sex: 'F', Height: '150', Age: '70' }, 60, 1.2, 750).kcal, 1200); t(!!L.nutrition({ ...p, Safety: 'ed' }, 100, 1.375, 500).block, true); t(!!L.nutrition({ ...p, Safety: 'preg' }, 100, 1.375, 500).block, true);
const m = L.muscle('24', 170, 35, 66, 'M'); t(m.smi, 8.3); t(m.low, true); t(L.muscle('24', 170, 35, 40, 'M').low, null); t(Math.round(L.lossQuality({ Weight: '100', FatMass: '40' }, { Weight: '90', FatMass: '33' }).share), 30);
t(L.exercise({ ...p, Meds: M('Insulin') + '\n' + M('Atenolol'), SBP: '165' }, '', 0).warn.length, 3);
const c = L.cohort([{ ...p, Status: 'Active', Screened: 'bp|glu|lipid' }, { ...p, ID: 'b', Status: 'Active', Screened: 'bp' }, { ...p, ID: 'c', Status: 'Active' }], [v('2026-07-01', 95, { Screened: 'osa|liver' }), v('2026-03-01', 80), { ...v('2026-07-05', 97), PID: 'b' }], [], '2026-12-01');
t([c.ob, c.six, c.hit, c.sixDue, c.scr], [3, 2, 1, 3, 1]);
t(L.wilson(5, 10).map(x => Math.round(x)), [24, 76]); t(L.checkPatient({ ...p, Notes: '900101-14-5555' }, '2026-12-01').length, 1); t(L.checkPatient({ ...p, Barriers: 'time|900101145555' }, '2026-12-01').length, 1); t(L.checkPatient({ ...p, UpdatedAt: '1797907547312' }, '2026-12-01').length, 0); t(L.checkPatient({ ...p, Age: '17' }, '2026-12-01').length > 0, true);
// steps
const T = (d, s) => ({ Date: d, Steps: '' + s }), st = [T('2026-06-01', 4000), T('2026-06-02', 5000), T('2026-06-03', 6000), T('2026-06-05', 7000), T('2026-05-20', 99999)];
t(L.stepAvg(st, '2026-06-08').avg, 5500); t(L.stepAvg(st, '2026-06-02').avg, null); t(L.stepAvg(st, '2026-07-01'), null); t(L.stepWeeks(st, '2026-06-07', 2).map(w => w.avg), [null, 5500]);
// InBody text
const IB = require('./inbody.js'), sheet = `ID Height Age Gender Test Date / Time
D-1027 158.0cm 44 Female 15.10.2026 09:46
Total Body Water (L) 33.1 ( 26.3 ~ 32.1 )
Body Fat Mass (kg) 37.4 ( 10.6 ~ 17.0 )
Weight (kg) 82.5 ( 45.3 ~ 61.3 )
Weight (kg) 55 70 85 100 115 130 145 160
SMM (kg) 70 80 90 100 110 120
24.9
PBF Percent Body Fat (%) 45.3
Weight Control -26.0 kg
Fat Control -26.0 kg
Basal Metabolic Rate 1,344 kcal
Visceral Fat Level 17
SMI 7.4 kg/m2
Weight (kg) 85.1 84.0 82.5`, r = IB.parse(sheet);
t([r.values.Weight, r.values.FatMass, r.values.PBF, r.values.SMM, r.values.BMR, r.values.SMI, r.values.VFA], [82.5, 37.4, 45.3, 24.9, 1344, 7.4, undefined]); t(r.person, { Height: 158, Sex: 'F', Age: 44 }); t(r.date.iso, '2026-10-15'); t(r.sure.PBF, true);
t(IB.parse('Weight 825\nBody Fat Mass 37.4\nPBF 45.3').values.Weight, 82.5); // lost decimal point put right
const w2 = IB.parse('Weight 82.5\nBody Fat Mass 31.4\nPBF 45.3'); t(w2.sure.PBF, undefined); t(w2.notes.length, 1); t(IB.parse('nothing here').values, {}); t(IB.parse('Test Date 03/04/2026').date, { iso: '2026-04-03', unsure: true });
t(IB.mismatch({ Height: 170, Sex: 'M', Age: 60 }, { Height: '158', Sex: 'F' }, 44, 82, 60).length, 4); t(IB.mismatch({ Height: 158, Sex: 'F', Age: 44 }, { Height: '158', Sex: 'F' }, 44, 82, 82.5).length, 0);
console.log(n + ' checks passed');
