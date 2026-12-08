#!/usr/bin/env node
// render-a-variants.mjs — generování STL + SVG výkresů pro rovné varianty A-140/160/200/220
// ze SSOT web/js/geometry/lo37-a.js (VARIANTY_A, commit 1124f29) + [DENK] 502f877.
// Úkol cron 8.12.2026: A-180 (pilotní) se NEDOTÝKÁ, A-120 se NEGENERUJE (pending-verify).
// Osádka: figurky se NEUMÍŠTÍ — pozice v SSOT spec.crew jsou validované jen pro A-180
// (střelec závisí na rozevření); bez validated per-variant pozic => equipment.crew=false (TODO Vilda).
// Strop rovných nezesílených: hRoof=0.60 m [KST/VUA] (Z=1.00) — jako v SSOT.
import fs from 'node:fs';
import path from 'node:path';
import { computeA180Spec, VARIANTY_A } from '../web/js/geometry/lo37-a.js';
import { buildA180Model } from '../web/js/mesh/a180-builder.js';
import { meshToBinarySTL } from '../web/js/mesh/stl-exporter.js';
import { renderPlanSVG, renderSection1SVG, renderSection2SVG } from '../web/js/drawings/svg-a180.js';

const TARGETS = ['A-140', 'A-160', 'A-200', 'A-220'];
const outDir = 'renders';
fs.mkdirSync(outDir, { recursive: true });

const report = { generated: new Date().toISOString(), variants: [] };
let fail = 0;

for (const row of VARIANTY_A) {
  if (!TARGETS.includes(row.id)) continue;
  const v = row.id.replace('A-', 'a').toLowerCase();
  const spec = computeA180Spec({
    provedeni: 'N', mode: 'interior', scaleDenom: 87,
    angleDeg: row.angleDeg, faceWidthM: row.faceWidthM, depthM: row.depthM,
    details: { embrasureSteps: true, grenadeChute: true, periscopes: true, roofCurb: true, roofPins: true, grassMound: false, doorsGrille: true },
    equipment: { tables: true, ventilator: true, lining: true, crates: true, crew: false }, // crew TODO — pozice validovány jen pro A-180
  });
  const build = buildA180Model(spec);

  const bboxes = {};
  for (const [name, part] of Object.entries(build.parts)) {
    const qa = part.qa;
    const watertight = qa && qa.watertight && (part.assembledQa ? part.assembledQa.watertight : true) && (part.combinedQa && name === 'korpus' ? part.combinedQa.watertight : true);
    if (!watertight) { console.error(`FAIL: ${row.id} ${name} není vodotěsný`); fail++; }
    const verts = (part.combinedMesh || part.mesh).verts;
    let xs = [Infinity, -Infinity], ys = [Infinity, -Infinity], zs = [Infinity, -Infinity];
    for (const [x, y, z] of verts) {
      xs[0] = Math.min(xs[0], x); xs[1] = Math.max(xs[1], x);
      ys[0] = Math.min(ys[0], y); ys[1] = Math.max(ys[1], y);
      zs[0] = Math.min(zs[0], z); zs[1] = Math.max(zs[1], z);
    }
    bboxes[name] = {
      xM: +(xs[1] - xs[0]).toFixed(4), yM: +(ys[1] - ys[0]).toFixed(4), zM: +(zs[1] - zs[0]).toFixed(4),
      triangles: qa ? qa.triangles : null, watertight: !!watertight,
    };
  }

  // sanity: čelo, hloubka, výška odpovídají parametrům VARIANTY_A
  const d = spec.dimsM;
  const checks = [
    ['wEars', Math.abs(d.wEars - row.faceWidthM) < 1e-9],
    ['dTotal', Math.abs(d.dTotal - row.depthM) < 1e-9],
    ['angleDeg', spec.variant.angleDeg === row.angleDeg],
    ['hRoof = 0.60 (rovné N)', Math.abs(d.hRoof - 0.60) < 1e-9],
    ['korpus bbox W = wEars', Math.abs(bboxes.korpus.xM - row.faceWidthM) < 1e-6],
    ['crew = 7 (počet, bez umístění)', spec.crew.count === 7],
  ];
  // Lom čela [KST]: křídla se shearují o (halfWEars−halfWBody)·tan(tilt) → bbox D = depth + |shear|
  const tilt = spec.variant.frontWingTiltDeg;
  const shearTip = (row.faceWidthM / 2 - d.wBody / 2) * Math.abs(Math.tan((tilt * Math.PI) / 180));
  checks.push(['frontWingTilt dle [KST]', Math.abs(tilt - (row.angleDeg === 160 ? 20 : (row.angleDeg - 180) / 2)) < 1e-9]);
  // bbox D: shear křídla posouvá čelní hranu ven o ≤ shearTip (rohový filét uši je snižuje) → mezová kontrola:
  checks.push(['bbox D ∈ [depth, depth+shearTip]', bboxes.korpus.yM >= row.depthM - 2e-3 && bboxes.korpus.yM <= row.depthM + shearTip + 2e-3]);
  checks.push(['shear uvnitř hloubky ucha (bez self-intersektu)', shearTip < d.tFront + 1e-9]);
  for (const [name, ok] of checks) {
    if (!ok) { console.error(`FAIL: ${row.id} sanity ${name}`); fail++; }
  }

  // STL exporty (identický soubor jako pilotní A-180)
  const extSpecBase = {
    provedeni: 'N', mode: 'exterior', scaleDenom: 87,
    angleDeg: row.angleDeg, faceWidthM: row.faceWidthM, depthM: row.depthM,
    details: { embrasureSteps: true, grenadeChute: true, periscopes: true, roofCurb: true, roofPins: true, grassMound: false, doorsGrille: false },
    equipment: { tables: false, ventilator: false, lining: false, crates: false, crew: false },
  };
  const extBuild = buildA180Model(computeA180Spec(extSpecBase));
  fs.writeFileSync(path.join(outDir, `${v}-n-1_87-exterier.stl`),
    meshToBinarySTL(extBuild.parts.exterior.mesh, spec.mmPerM));
  fs.writeFileSync(path.join(outDir, `${v}-n-1_87-korpus.stl`),
    meshToBinarySTL(build.parts.korpus.combinedMesh, spec.mmPerM));
  fs.writeFileSync(path.join(outDir, `${v}-n-1_87-strecha.stl`),
    meshToBinarySTL(build.parts.strecha.mesh, spec.mmPerM));
  fs.writeFileSync(path.join(outDir, `${v}-n-1_87-mriz-dvere.stl`),
    meshToBinarySTL(build.parts.doorsGrille.mesh, spec.mmPerM));

  // SVG výkresy
  const svgPlan = renderPlanSVG(spec), svgS1 = renderSection1SVG(spec), svgS2 = renderSection2SVG(spec);
  for (const [f, s] of [[`${v}-n-pudorys.svg`, svgPlan], [`${v}-n-rez1.svg`, svgS1], [`${v}-n-rez2.svg`, svgS2]]) {
    if (/NaN|undefined/.test(s)) { console.error(`FAIL: ${row.id} ${f} obsahuje NaN/undefined`); fail++; }
    fs.writeFileSync(path.join(outDir, f), s);
  }

  report.variants.push({
    id: row.id, angleDeg: row.angleDeg, faceWidthM: row.faceWidthM, depthM: row.depthM,
    status: row.status, source: 'SSOT lo37-a.js VARIANTY_A [DENK 502f877]',
    stropN: '0.60 m [KST/VUA rovné nezesílené]', crew: { count: spec.crew.count, placed: false, note: 'pozice validovány jen pro A-180 — TODO per-variant placement' },
    dimsM: spec.dimsM, parts: bboxes, files: TARGETS.includes(row.id) ? ['exterier', 'korpus', 'strecha', 'mriz-dvere', 'pudorys.svg', 'rez1.svg', 'rez2.svg'].map(f => `${v}-n-1_87-*/${v}-n-${f.startsWith('pudorys') || f.startsWith('rez') ? '' : ''}${f}`) : [],
    sanity: Object.fromEntries(checks.map(([k, ok]) => [k, ok])),
  });
  // zjednodušený výpis souborů
  report.variants[report.variants.length - 1].files = [
    `${v}-n-1_87-exterier.stl`, `${v}-n-1_87-korpus.stl`, `${v}-n-1_87-strecha.stl`, `${v}-n-1_87-mriz-dvere.stl`,
    `${v}-n-pudorys.svg`, `${v}-n-rez1.svg`, `${v}-n-rez2.svg`,
  ];
  console.log(`OK ${row.id}: čelo ${row.faceWidthM} m, hloubka ${row.depthM} m, úhel ${row.angleDeg}° — STL+SVG exportováno`);
}

report.ok = fail === 0;
fs.writeFileSync(path.join(outDir, 'a-variants-sanity.json'), JSON.stringify(report, null, 2));
console.log(fail === 0 ? `RENDER A-VARIANTS: ALL PASS (${TARGETS.length} variant)` : `RENDER A-VARIANTS: FAIL (${fail})`);
process.exit(fail === 0 ? 0 : 1);
