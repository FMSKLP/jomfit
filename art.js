/* Original drawings: step icons, the journey scene, the plate and the progress ring */
(function () {
  'use strict';
  const sv = (b, s = '') => `<svg viewBox="0 0 24 24" aria-hidden="true" ${s}>${b}</svg>`, P = 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
  const ICON = {
    id: sv(`<g ${P}><circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 4-7 8-7s7 2 8 7"/></g>`),
    meas: sv(`<g ${P}><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M7 11a5 5 0 0 1 10 0zM12 11l2-3"/></g>`),
    cond: sv(`<g ${P}><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2.5h6V4M8.5 13l2.5 2.5 4.5-5"/></g>`),
    ready: sv(`<g ${P}><path d="M12 21c-4.5 0-7-3-7-6.5C5 10 9 8.5 9.5 3c4 2 5 5 4.5 7.5 1-.5 1.7-1.5 2-2.5 2 2 3 4.2 3 6.5 0 3.5-2.5 6.5-7 6.5z"/></g>`),
    nutr: sv(`<g ${P}><path d="M12 8c-2-2-7-1.5-7 4.5C5 17 8 21 10 21c1 0 1.3-.5 2-.5s1 .5 2 .5c2 0 5-4 5-8.5C19 6.5 14 6 12 8zM12 8c0-3 1.5-5 4-5.5"/></g>`),
    act: sv(`<g ${P}><path d="M3 16V8l3 1.5c1.5.8 3 .3 3.5-1.5l6 5c1 .8 5.5.8 5.5 4v1.5H3zM3 16h18M11 11l1.5-1.5M13.5 13l1.5-1.5"/></g>`),
    med: sv(`<g ${P}><rect x="1.8" y="7.5" width="20.4" height="9" rx="4.5" transform="rotate(-45 12 12)"/><path d="M8.8 8.8l6.4 6.4"/></g>`),
    flag: sv(`<path d="M6 22V3" ${P}/><path d="M6 3.5l13 4-13 5z" fill="currentColor"/>`),
    star: sv('<path fill="currentColor" d="M12 2l3 6.5 7 .9-5.2 4.8 1.4 7L12 17.7 5.8 21.2l1.4-7L2 9.4l7-.9z"/>')
  };
  // a walker facing right: x, ground y, size, shirt, trousers, skin, hair or tudung colour, tudung?, body width
  const walker = (x, y, s, a, b, k, h, tud, w = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><ellipse cx="0" cy="1" rx="${20 * w}" ry="3.5" fill="#0B4F3A" opacity=".22"/>
    <path d="M-3-34L-13-4M4-34L13-5" stroke="${b}" stroke-width="${10 * w}" stroke-linecap="round"/><path d="M-15-2h9M10-3h9" stroke="#fff" stroke-width="6" stroke-linecap="round"/>
    <path d="M-7-60L-19-42" stroke="${a}" stroke-width="7" stroke-linecap="round"/><rect x="${-13 * w}" y="-70" width="${26 * w}" height="42" rx="${12 * w}" fill="${a}"/><path d="M6-60L20-49L25-58" fill="none" stroke="${a}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><circle cx="26" cy="-60" r="4" fill="${k}"/>
    ${tud ? `<path d="M-13-60C-15-86-8-97 1-97S15-86 14-62C6-56-6-56-13-60z" fill="${h}"/><ellipse cx="4" cy="-82" rx="8" ry="9" fill="${k}"/>` : `<circle cx="2" cy="-82" r="11" fill="${k}"/><path d="M-10-80C-12-96 8-100 13-87C6-90-2-90-4-82z" fill="${h}"/>`}<path d="M5-78q3 2.5 5 0" fill="none" stroke="#5B2A1A" stroke-width="1.5" stroke-linecap="round"/></g>`;
  const palm = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 0C3-25 0-45 6-66" stroke="#9A5B2B" stroke-width="6" fill="none" stroke-linecap="round"/>${[[-34, -62], [-24, -84], [8, -92], [36, -82], [42, -60]].map(p => `<path d="M6-66Q${p[0] * .4} ${p[1] - 12} ${p[0]} ${p[1]}Q${p[0] * .5} ${p[1] + 12} 6-66" fill="#0E9F6E"/>`).join('')}</g>`;
  const flag = (x, y, n, c) => `<g transform="translate(${x} ${y})"><path d="M0 0V-46" stroke="#fff" stroke-width="4" stroke-linecap="round"/><path d="M0-46H36L28-34L36-22H0z" fill="${c}"/><text x="14" y="-28.5" text-anchor="middle" style="font:700 15px var(--ui);fill:#fff">${n}</text></g>`;
  const scene = `<svg class="scene" viewBox="0 0 1200 220" preserveAspectRatio="xMaxYMax slice" role="img" aria-label="People of different ages and sizes walking together past flags for 1, 3, 6, 9 and 12 months">
    <circle cx="1060" cy="70" r="38" fill="#FFD43B"/><circle cx="1060" cy="70" r="54" fill="#FFD43B" opacity=".3"/>
    <g fill="#fff" opacity=".9"><path d="M610 62a16 16 0 0 1 30-7 13 13 0 0 1 24 7zM860 46a13 13 0 0 1 25-6 11 11 0 0 1 20 6z"/></g>
    <path d="M0 220V160C150 110 300 175 470 138S760 90 920 132s200 0 280-22V220z" fill="#7FDCA4"/><path d="M0 220V188C180 150 360 196 560 168S900 150 1200 172V220z" fill="#27B777"/>
    <path d="M430 220C560 190 800 214 1200 186V220z" fill="#FFE3A3"/>
    ${palm(1165, 182, .95)}${palm(470, 196, .7)}
    ${[[560, 200, '1', '#C2257A'], [700, 200, '3', '#6741D9'], [840, 200, '6', '#1C64D8'], [980, 197, '9', '#C7400A'], [1110, 192, '12', '#00806F']].map(f => flag(...f)).join('')}
    ${walker(630, 214, .92, '#FF6B4A', '#24477A', '#D9A074', '#7A2E8E', true, 1.35)}${walker(770, 214, .98, '#1C8FE3', '#3B3B58', '#B97A50', '#2A1B14', false, 1.45)}${walker(910, 213, .9, '#FFB81C', '#0F6E5C', '#EBC09A', '#1E1713', false, 1.05)}${walker(1040, 210, .9, '#E33E7F', '#4A2F6B', '#8D5A3A', '#9BA3AE', false, 1.25)}</svg>`;
  // quarter, quarter, half: the Malaysian plate idea
  const plate = `<svg class="plate" viewBox="0 0 120 120" role="img" aria-label="Plate: half vegetables and fruit, a quarter rice or noodles, a quarter protein"><circle cx="60" cy="60" r="58" fill="#fff" stroke="#CFE3D6" stroke-width="3"/><path d="M57 14A46 46 0 0 0 57 106z" fill="#37B24D"/><path d="M63 14A46 46 0 0 1 106 57H63z" fill="#FFD43B"/><path d="M63 63H106A46 46 0 0 1 63 106z" fill="#F76707"/>
    <g fill="#fff"><path d="M36 42c-9 1-13 8-11 16 8 0 13-6 11-16zM40 66c-9 1-13 8-11 16 8 0 13-6 11-16z"/><circle cx="46" cy="52" r="4.5" fill="#F03E3E"/><circle cx="47" cy="90" r="4.5" fill="#F03E3E"/><path d="M71 47a11 9 0 0 1 22 0z"/><path d="M70 81c5-7 14-7 19 0 -5 7-14 7-19 0zM87 81l7-5v10z"/></g></svg>`;
  const ring = (v, max) => { const r = 44, c = 2 * Math.PI * r, f = Math.min(1, v / max); return `<svg class="ring" viewBox="0 0 104 104" role="img" aria-label="${v} of ${max} minutes"><circle cx="52" cy="52" r="${r}" fill="none" stroke="var(--accs)" stroke-width="13"/><circle cx="52" cy="52" r="${r}" fill="none" stroke="var(--acc)" stroke-width="13" stroke-linecap="${f ? 'round' : 'butt'}" stroke-dasharray="${c * f} ${c}" transform="rotate(-90 52 52)"/><g transform="translate(34 34) scale(1.5)" color="var(--acc)">${f >= 1 ? ICON.star.replace('<svg', '<svg width="24" height="24"') : ICON.act.replace('<svg', '<svg width="24" height="24"')}</g></svg>`; };
  self.ART = { ICON, scene, plate, ring };
})();
