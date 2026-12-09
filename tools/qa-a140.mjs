#!/usr/bin/env node
// qa-a140.mjs — číselné kontroly „plánu jistoty" A-140 v2 (geometrie + SVG půdorys).
// Spuštění: node tools/qa-a140.mjs  (exit 1 = selhání)
import { a140Geometry, A140 } from '../web/js/geometry/a140-geometry.js';
import { renderA140PlanSVG } from '../web/js/drawings/svg-a140.js';

let pass = 0, fail = 0;
const check = (name, ok, detail = '') => {
  if (ok) pass++; else fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`);
};
const near = (v, t, tol) => Math.abs(v - t) <= tol;
const r3 = (v) => Number(v.toFixed(3));
const ang = (x0, y0, x1, y1) => Math.atan2(Math.abs(y1 - y0), Math.abs(x1 - x0)) * 180 / Math.PI;
const PX = 236.2;                       // list 2710a: 1:50 při 300 dpi

const g = a140Geometry();
check('šířka na vnějších hranách uší = 6,95 m [DENK]', near(g.checks.widthOuterM, 6.95, 1e-9));
check('šířka z listu (2083…3715 px) = 6,95 m ± 0,05', near((3715 - 2083) / PX, 6.95, 0.05), r3((3715 - 2083) / PX));
check('úhel mezi směry palby = 140° (180° − 2×20°)', near(g.checks.fireAngleBetweenDeg, 140, 1e-9), r3(g.checks.fireAngleBetweenDeg));
for (const s of ['L', 'R']) {
  const d = g.fire[s];
  const a = Math.atan2(-d[1], Math.abs(d[0])) * 180 / Math.PI;
  check(`osa palby ${s}: ~20° k čelu, směr ven a dopředu`, near(a, 20, 1e-9) && d[1] < 0 && (s === 'R' ? d[0] > 0 : d[0] < 0), r3(a));
}
const fanL = ang(1965, 2349, 2171, 2423), fanR = ang(3623, 2393, 3820, 2321);
const lamL = ang(2083, 2669, 2880, 2959), lamR = ang(2850, 2957, 3715, 2636);
check('paprsky vějíře na listu 19,8° / 20,1° = sklon osy palby (±1°)', Math.abs(fanL - 20) <= 1 && Math.abs(fanR - 20) <= 1, `${r3(fanL)}° / ${r3(fanR)}°`);
check('čáry 20° na listu 20,0° / 20,3° (±1°)', Math.abs(lamL - 20) <= 1 && Math.abs(lamR - 20) <= 1, `${r3(lamL)}° / ${r3(lamR)}°`);
check('vnitřní šířka = 4,19 m; list 984 px = 4,17 m (± 0,05)', near(g.checks.innerWidthM, 4.19, 1e-9) && near(984 / PX, g.checks.innerWidthM, 0.05), `${r3(g.checks.innerWidthM)} / ${r3(984 / PX)}`);
const flatSheet = [(3482 - 2320) / PX, (3482 - 2250) / PX];
check('rovné čelo 5,10 m leží v rozmezí listu 4,92–5,22 m', A140.flatFrontM >= flatSheet[0] && A140.flatFrontM <= flatSheet[1], `${r3(flatSheet[0])}–${r3(flatSheet[1])}`);
const fanX = [(2900 - 2171) / PX, (3623 - 2900) / PX], fanF = [(2480 - 2423) / PX, (2480 - 2393) / PX];
check('počátek paprsku vějíře 3,07 m od osy (list 3,06–3,09)', A140.fanStartM >= Math.min(...fanX) - 1e-9 && A140.fanStartM <= Math.max(...fanX) + 1e-9, r3(fanX[0]) + '–' + r3(fanX[1]));
check('počátek paprsku 0,30 m před čelem (list 0,24–0,37)', A140.fanStartForwardM >= fanF[0] && A140.fanStartForwardM <= fanF[1], r3(fanF[0]) + '–' + r3(fanF[1]));
const wideD = [(2669 - 2480) / PX, (2636 - 2480) / PX];
check('nejširší body v hloubce 0,73 m (list 0,66–0,80)', A140.widestDepthM >= wideD[1] && A140.widestDepthM <= wideD[0], r3(wideD[1]) + '–' + r3(wideD[0]));
const apexSheet = [2959 + (2900 - 2880) * (2959 - 2669) / (2880 - 2083), 2957 - (2900 - 2850) * (2957 - 2636) / (3715 - 2850)];
const apexM = apexSheet.map((y) => (y - 2480) / PX);
check('průsečík čar 20° na ose: model 1,99 m, list 1,94–2,06 m', g.checks.lambdaApexDepthM >= Math.min(...apexM) && g.checks.lambdaApexDepthM <= Math.max(...apexM), `${r3(g.checks.lambdaApexDepthM)} / ${r3(apexM[0])}–${r3(apexM[1])}`);

// obrys a místnosti
const simple = (pts) => {
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const hit = (a, b, c, d) => {
    const d1 = cross(c, d, a), d2 = cross(c, d, b), d3 = cross(a, b, c), d4 = cross(a, b, d);
    return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
  };
  let k = 0;
  for (let i = 0; i < pts.length; i++) for (let j = i + 2; j < pts.length; j++) {
    if (i === 0 && j === pts.length - 1) continue;
    if (hit(pts[i], pts[(i + 1) % pts.length], pts[j], pts[(j + 1) % pts.length])) k++;
  }
  return k === 0;
};
check('potvrzený obrys je jednoduchý mnohoúhelník (8 vrcholů)', simple(g.solid) && g.solid.length === 8);
check('obě uši jsou jednoduché mnohoúhelníky uvnitř šířky 6,95 m', ['L', 'R'].every((s) => simple(g.ears[s]) && g.ears[s].every(([x]) => Math.abs(x) <= g.halfW + 1e-9)));
const inside = (r) => r.x0 >= -g.halfIn - 1e-9 && r.x1 <= g.halfIn + 1e-9 && r.y0 >= A140.frontWallM - 1e-9 && r.y1 <= A140.frontWallM + A140.interiorDepthM + 1e-9;
check('místnosti leží uvnitř interiéru', Object.values(g.rooms).every(inside));
check('členění 2×střelecká + 2×0,50 + 0,65 = vnitřní šířka', near(2 * g.gunWM + 2 * A140.compartmentM + A140.corridorM, g.checks.innerWidthM, 1e-9), `${r3(g.gunWM)} / ${r3(g.checks.innerWidthM)} m`);
check('vchod 0,65 m uprostřed zadní stěny', g.door.x0 === -0.325 && g.door.x1 === 0.325 && g.door.y1 === A140.depthM);
for (const s of ['L', 'R']) {
  const a = g.guns[s];
  check(`osa palby ${s} začíná ve střelecké místnosti`, a.from[1] > A140.frontWallM && a.from[1] < A140.frontWallM + A140.roomDepthM && Math.abs(a.from[0]) > A140.corridorM / 2 + A140.compartmentM);
}

// SVG
const svg = renderA140PlanSVG();
check('SVG půdorysu je uzavřený dokument bez NaN', svg.startsWith('<svg') && svg.trim().endsWith('</svg>') && !/NaN|undefined/.test(svg));
check('SVG nese označení jistoty i seznam nepotvrzeného', svg.includes('plán jistoty') && svg.includes('NEPOTVRZENO'));
check('SVG obsahuje klíčové údaje 6,95 / 3,45 / 140° / 20°', ['6,95', '3,45', '140°', '20°'].every((t) => svg.includes(t)));

console.log(`\nA-140 v2 QA: ${pass} PASS, ${fail} FAIL`);
process.exit(fail ? 1 : 0);
