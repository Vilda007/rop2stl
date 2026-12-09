// svg-a140.js — půdorys LO vz. 37 typ A-140 (rovný), „plán jistoty" v2 (9.12.2026).
// Jediný zdroj geometrie: web/js/geometry/a140-geometry.js. Plně se kreslí jen potvrzené prvky;
// nepotvrzené (uši, boky za nimi, zadní rohy) jsou čárkované a popsány. Styl jako svg-a180.js.
import { a140Geometry } from '../geometry/a140-geometry.js';

const S = 56;                  // px na metr
const W = 760, H = 592;
const CX = 380, YF = 196;      // osa x = 0; y modelu 0 = vnější líc rovného čela

function n(v) { return v.toFixed(1); }
function fmt(v) { return v.toFixed(2).replace('.', ','); }
const MONO = 'JetBrains Mono, monospace';

export function renderA140PlanSVG(opts = {}) {
  const g = opts.geometry || a140Geometry(opts.params);
  const p = g.params;
  const sx = (x) => CX + x * S;
  const sy = (y) => YF + y * S;
  const poly = (pts) => 'M ' + pts.map((q) => `${n(sx(q[0]))},${n(sy(q[1]))}`).join(' L ') + ' Z';
  const rectPath = (r) => poly([[r.x0, r.y0], [r.x1, r.y0], [r.x1, r.y1], [r.x0, r.y1]]);
  const e = [];
  const text = (x, y, t, fill, size = 9, anchor = 'middle', extra = '') =>
    e.push(`<text x="${n(x)}" y="${n(y)}" text-anchor="${anchor}" fill="${fill}" font-size="${size}" font-family="${MONO}" ${extra} stroke="#0f1216" stroke-width="2.6" paint-order="stroke" stroke-linejoin="round">${t}</text>`);

  e.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Půdorys A-140, plán jistoty">`);
  e.push(`<defs><pattern id="a140-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="#3a3122"/><line x1="0" y1="0" x2="0" y2="8" stroke="#d9a441" stroke-width="1.1" opacity="0.55"/></pattern>
<pattern id="a140-grid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="#1b2029" stroke-width="0.6"/></pattern>
<marker id="a140-arrow" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto" markerUnits="userSpaceOnUse"><path d="M0,0 L7,4 L0,8 Z" fill="#6b9ac4"/></marker></defs>`);
  e.push(`<rect width="${W}" height="${H}" fill="#0f1216"/>`);
  e.push(`<rect width="${W}" height="${H}" fill="url(#a140-grid)"/>`);
  e.push(`<text x="16" y="24" fill="#e8e6e3" font-size="13" font-weight="600" font-family="Inter, system-ui, sans-serif">PŮDORYS — A-140 (rovný) · plán jistoty v2</text>`);
  e.push(`<text x="16" y="40" fill="#8f9aa8" font-size="10" font-family="${MONO}">1 m = ${S} px · čelo nahoru · plně = potvrzeno, čárkovaně = NEPOTVRZENO · měření: docs/ANALYZA-A-typu.md</text>`);
  e.push(`<text x="${CX}" y="60" text-anchor="middle" fill="#d97762" font-size="10.5" font-weight="600" font-family="Inter, sans-serif">▲ SMĚR K NEPŘÍTELI</text>`);
  text(CX, sy(-0.5), '140° mezi směry palby obou střel = A-140 · každá osa ~20° k čelu [list 19,8° / 20,1°]', '#6b9ac4', 9.5);

  // --- kóty ---
  const dimH = (xa, xb, ym, label, fill) => {
    const y = sy(ym);
    e.push(`<line x1="${n(sx(xa))}" y1="${n(y)}" x2="${n(sx(xb))}" y2="${n(y)}" stroke="${fill}" stroke-width="1"/>`);
    for (const x of [xa, xb]) e.push(`<line x1="${n(sx(x) - 3)}" y1="${n(y + 3)}" x2="${n(sx(x) + 3)}" y2="${n(y - 3)}" stroke="${fill}" stroke-width="1.2"/>`);
    text(CX, y - 4, label, fill, 9.5);
  };
  dimH(-g.halfW, g.halfW, -1.0, `6,95 m na vnějších hranách uší [DENK]`, '#d9a441');
  dimH(-g.flatHalfM, g.flatHalfM, -0.70, `rovné čelo ${fmt(p.flatFrontM)} m [list 5,0–5,25]`, '#9aa5b4');
  for (const sg of [-1, 1]) {
    e.push(`<line x1="${n(sx(sg * g.flatHalfM))}" y1="${n(sy(0))}" x2="${n(sx(sg * g.flatHalfM))}" y2="${n(sy(-0.74))}" stroke="#9aa5b4" stroke-width="0.6" opacity="0.6"/>`);
    e.push(`<line x1="${n(sx(sg * g.halfW))}" y1="${n(sy(p.widestDepthM))}" x2="${n(sx(sg * g.halfW))}" y2="${n(sy(-1.04))}" stroke="#d9a441" stroke-width="0.6" opacity="0.5" stroke-dasharray="4 3"/>`);
  }
  const dx = sx(3.85);
  e.push(`<line x1="${n(dx)}" y1="${n(sy(0))}" x2="${n(dx)}" y2="${n(sy(p.depthM))}" stroke="#d9a441" stroke-width="1"/>`);
  for (const ym of [0, p.depthM]) {
    e.push(`<line x1="${n(dx - 3)}" y1="${n(sy(ym) + 3)}" x2="${n(dx + 3)}" y2="${n(sy(ym) - 3)}" stroke="#d9a441" stroke-width="1.2"/>`);
    e.push(`<line x1="${n(sx(sg(ym)))}" y1="${n(sy(ym))}" x2="${n(dx)}" y2="${n(sy(ym))}" stroke="#d9a441" stroke-width="0.5" opacity="0.5"/>`);
  }
  function sg(y) { return y === 0 ? g.flatHalfM : g.bodyHalf; }
  e.push(`<text x="${n(dx + 13)}" y="${n(sy(p.depthM / 2))}" text-anchor="middle" fill="#d9a441" font-size="9.5" font-family="${MONO}" transform="rotate(-90 ${n(dx + 13)} ${n(sy(p.depthM / 2))})">3,45 m [DENK]</text>`);

  // --- čáry z listu, jež nejsou obrysem (tečkovaně) ---
  for (const side of ['L', 'R']) {
    const lm = g.lambda[side], fn = g.fan[side];
    e.push(`<line x1="${n(sx(lm.from[0]))}" y1="${n(sy(lm.from[1]))}" x2="${n(sx(lm.to[0]))}" y2="${n(sy(lm.to[1]))}" stroke="#8f9aa8" stroke-width="1" stroke-dasharray="8 3 2 3"/>`);
    e.push(`<line x1="${n(sx(fn.from[0]))}" y1="${n(sy(fn.from[1]))}" x2="${n(sx(fn.to[0]))}" y2="${n(sy(fn.to[1]))}" stroke="#d97762" stroke-width="1.1" stroke-dasharray="8 3 2 3"/>`);
  }

  // --- beton (potvrzený obrys) mínus místnosti a vchod ---
  const holes = [...Object.values(g.rooms).map(rectPath), rectPath(g.door)];
  e.push(`<path d="${poly(g.solid)} ${holes.join(' ')}" fill="url(#a140-hatch)" fill-rule="evenodd" stroke="#d9a441" stroke-width="1.8" stroke-linejoin="round"/>`);

  // --- uši: čárkovaně, tvar NEPOTVRZEN ---
  for (const side of ['L', 'R']) {
    e.push(`<path d="${poly(g.ears[side])}" fill="none" stroke="#e07a5f" stroke-width="1.3" stroke-dasharray="5 4"/>`);
  }
  text(sx(3.0), sy(1.3), 'ucho (stejně zrcadlově vlevo):', '#e07a5f', 8, 'start');
  text(sx(3.0), sy(1.3) + 11, `tvar NEPOTVRZEN — špička ${fmt(p.fanStartM)} m od osy,`, '#e07a5f', 8, 'start');
  text(sx(3.0), sy(1.3) + 22, `nejširší bod ${fmt(g.halfW)} m v hloubce ${fmt(p.widestDepthM)} m`, '#e07a5f', 8, 'start');

  // --- osy palby ---
  for (const side of ['L', 'R']) {
    const a = g.guns[side];
    e.push(`<line x1="${n(sx(a.from[0]))}" y1="${n(sy(a.from[1]))}" x2="${n(sx(a.to[0]))}" y2="${n(sy(a.to[1]))}" stroke="#6b9ac4" stroke-width="1.3" stroke-dasharray="7 4" marker-end="url(#a140-arrow)"/>`);
    text(sx(side === 'L' ? -4.2 : 4.2), sy(0.72), 'osa palby ~20°', '#6b9ac4', 8.5);
    text(sx(side === 'L' ? -4.05 : 4.05), sy(-0.74), 'vějíř [list]', '#d97762', 8);
  }

  // --- popisky ---
  const lbl = (r, t) => text(sx((r.x0 + r.x1) / 2), sy((r.y0 + r.y1) / 2) + 3, t, '#9fd3a8', 8);
  for (const r of [g.rooms.gunL, g.rooms.gunR]) {
    text(sx((r.x0 + r.x1) / 2), sy((r.y0 + r.y1) / 2) - 3, 'střelecká', '#9fd3a8', 8);
    text(sx((r.x0 + r.x1) / 2), sy((r.y0 + r.y1) / 2) + 7, 'místnost', '#9fd3a8', 8);
  }
  lbl(g.rooms.compL, 'K'); lbl(g.rooms.compR, 'K');
  {
    const r = g.rooms.corridor;
    e.push(`<text x="${n(sx(0))}" y="${n(sy((r.y0 + r.y1) / 2))}" text-anchor="middle" fill="#9fd3a8" font-size="8" font-family="${MONO}" stroke="#0f1216" stroke-width="2.6" paint-order="stroke" transform="rotate(-90 ${n(sx(0))} ${n(sy((r.y0 + r.y1) / 2))})">chodbička</text>`);
  }
  lbl(g.rooms.rearCorridor, 'týlová chodbička 0,65');
  text(sx(0), sy(p.depthM) + 15, 'vchod 0,65 [DENK]', '#e07a5f', 9);
  text(sx(0), sy(p.frontWallM / 2) + 3, `čelní stěna ${fmt(p.frontWallM)} m`, '#e8e6e3', 8.5);
  text(sx(-g.halfIn - 0.33), sy(2.6) , `bok ${fmt(g.sideWallM)}`, '#e8e6e3', 7.5);
  text(sx(g.halfIn + 0.33), sy(2.6), `bok ${fmt(g.sideWallM)}`, '#e8e6e3', 7.5);
  text(sx(0), sy(p.depthM - p.rearWallM / 2) + 3, `zadní stěna ${fmt(p.rearWallM)} m`, '#e8e6e3', 7.5);

  // --- prameny a míra jistoty ---
  const bx = 14, by = sy(p.depthM) + 26, bw = W - 28, bh = H - by - 10;
  e.push(`<rect x="${bx}" y="${n(by)}" width="${bw}" height="${n(bh)}" rx="4" fill="#1a1610" stroke="#b8860b" stroke-width="0.8"/>`);
  const lines = [
    ['PLÁN JISTOTY — co je potvrzeno a co ne', '#ffd66e'],
    ['POTVRZENO: 6,95 m · 3,45 m · čelní stěna 0,80 · zadní 0,50 · vchod 0,65 = [DENK]', '#d8c9a0'],
    ['  rovné čelo 5,0–5,25 m · vnitřní šířka 4,19 m · paprsky vějíře 19,8° / 20,1° k čelu · čáry 20° z nejširších bodů = [VUA list 2710a]', '#d8c9a0'],
    ['  členění interiéru 1,00 + 0,50 + 0,65 = [KST A120N]', '#d8c9a0'],
    ['VÝPOČET: střelecké místnosti ≈ 1,27 m (z vnitřní šířky 4,19 m) · bok 0,65 m · šipky os palby udávají jen směr (poloha střílny není známa)', '#d8c9a0'],
    ['NEPOTVRZENO (čárkovaně): tvar a délka uší — čelní plocha ucha na listu nakreslena není', '#e07a5f'],
    ['  průběh boků za ušima a tvar zadních rohů — čistý výkres naznačuje zkosení ~41°', '#e07a5f'],
    ['  poloha a tvar střílen · tloušťka boku 0,65 m podle listu (KST A120N udává 0,60)', '#e07a5f'],
    ['Čárkovaně tečkovaně: šedé čáry = čáry 20° z listu (význam nejasný), oranžové = paprsky vějíře', '#9aa5b4'],
    ['3D model a řezy karty zůstávají zatím podle A-180.', '#9aa5b4'],
  ];
  lines.forEach(([t2, col], i) => text(bx + 8, by + 15 + i * 13.5, t2, col, 7.6, 'start', i === 0 ? 'font-weight="600"' : ''));

  e.push('</svg>');
  return e.join('\n');
}
