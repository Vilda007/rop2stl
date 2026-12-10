#!/usr/bin/env node
// render-a-variants.mjs — generování STL + SVG výkresů pro všechny rovné varianty A-120/140/160/200/220
// ze SSOT web/js/geometry/lo37-a.js (ověřené parametry [DENK 1941] + [KST 1937 1:25 PO 11/12]).
import fs from 'node:fs';
import path from 'node:path';
import { computeA180Spec, VARIANTY_A } from '../web/js/geometry/lo37-a.js';
import { buildA180Model } from '../web/js/mesh/a180-builder.js';
import { meshToBinarySTL } from '../web/js/mesh/stl-exporter.js';
import { renderPlanSVG, renderSection1SVG, renderSection2SVG } from '../web/js/drawings/svg-a180.js';

const TARGETS = ['A-120', 'A-140', 'A-160', 'A-200', 'A-220'];
const outDir = 'renders';
fs.mkdirSync(outDir, { recursive: true });

const report = { generated: new Date().toISOString(), variants: [] };
let fail = 0;

for (const row of VARIANTY_A) {
  if (!TARGETS.includes(row.id)) continue;
  const v = row.id.replace('A-', 'a').toLowerCase();
  const spec = computeA180Spec({
    provedeni: 'N', mode: 'interior', scaleDenom: 87,
    angleDeg: row.angleDeg,
    details: { embrasureSteps: true, grenadeChute: true, periscopes: true, roofCurb: true, roofPins: true, grassMound: false, doorsGrille: true },
    equipment: { tables: true, ventilator: true, lining: true, crates: true, crew: true },
  });
  const build = buildA180Model(spec);

  const bboxes = {};
  for (const [name, part] of Object.entries(build.parts)) {
    const qa = part.qa;
    const watertight = qa && qa.watertight
      && (part.assembledQa ? part.assembledQa.watertight : true)
      && (part.combinedQa && name === 'korpus' ? part.combinedQa.watertight : true);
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

  const d = spec.dimsM;
  const { left, right } = spec.variant.wings;
  const dotLR = left.u[0] * right.u[0] + left.u[1] * right.u[1];
  const angActual = (Math.acos(Math.max(-1, Math.min(1, dotLR))) * 180) / Math.PI;
  const expectedBetween = row.angleDeg <= 180 ? row.angleDeg : (360 - row.angleDeg);
  const checks = [
    ['wEars', Math.abs(d.wEars - row.faceWidthM) < 1e-6],
    ['dTotal', Math.abs(d.dTotal - row.depthM) < 1e-6],
    ['angleDeg', spec.variant.angleDeg === row.angleDeg],
    ['firingAxesAngleExact', Math.abs(angActual - expectedBetween) < 0.01],
    ['hRoof = 0.60 (rovné N)', Math.abs(d.hRoof - 0.60) < 1e-9],
    ['korpus bbox W ≈ wEars', Math.abs(bboxes.korpus.xM - row.faceWidthM) < 0.03],
    ['crew = 7', spec.crew.count === 7 && spec.crew.positions.length === 7],
  ];
  for (const [name, ok] of checks) {
    if (!ok) { console.error(`FAIL: ${row.id} sanity ${name}`); fail++; }
  }

  const extBuild = buildA180Model(computeA180Spec({
    provedeni: 'N', mode: 'exterior', scaleDenom: 87, angleDeg: row.angleDeg,
    details: { embrasureSteps: true, grenadeChute: true, periscopes: true, roofCurb: true, roofPins: true, grassMound: false, doorsGrille: false },
    equipment: { tables: false, ventilator: false, lining: false, crates: false, crew: false },
  }));
  fs.writeFileSync(path.join(outDir, `${v}-n-1_87-exterier.stl`),
    meshToBinarySTL(extBuild.parts.exterior.mesh, spec.mmPerM));
  fs.writeFileSync(path.join(outDir, `${v}-n-1_87-korpus.stl`),
    meshToBinarySTL(build.parts.korpus.combinedMesh, spec.mmPerM));
  fs.writeFileSync(path.join(outDir, `${v}-n-1_87-strecha.stl`),
    meshToBinarySTL(build.parts.strecha.mesh, spec.mmPerM));
  fs.writeFileSync(path.join(outDir, `${v}-n-1_87-mriz-dvere.stl`),
    meshToBinarySTL(build.parts.doorsGrille.mesh, spec.mmPerM));

  const svgPlan = renderPlanSVG(spec), svgS1 = renderSection1SVG(spec), svgS2 = renderSection2SVG(spec);
  for (const [f, s] of [[`${v}-n-pudorys.svg`, svgPlan], [`${v}-n-rez1.svg`, svgS1], [`${v}-n-rez2.svg`, svgS2]]) {
    if (/NaN|undefined/.test(s)) { console.error(`FAIL: ${row.id} ${f} obsahuje NaN/undefined`); fail++; }
    fs.writeFileSync(path.join(outDir, f), s);
  }

  report.variants.push({
    id: row.id, angleDeg: row.angleDeg, betaDeg: row.betaDeg, frontMode: row.frontMode,
    faceWidthM: row.faceWidthM, faceWidthZM: row.faceWidthZM, depthM: row.depthM,
    status: row.status, source: 'SSOT lo37-a.js VARIANTY_A [DENK 1941 + KST 1937 PO 11/12]',
    dimsM: spec.dimsM, parts: bboxes,
    files: [
      `${v}-n-1_87-exterier.stl`, `${v}-n-1_87-korpus.stl`, `${v}-n-1_87-strecha.stl`, `${v}-n-1_87-mriz-dvere.stl`,
      `${v}-n-pudorys.svg`, `${v}-n-rez1.svg`, `${v}-n-rez2.svg`,
    ],
    sanity: Object.fromEntries(checks.map(([k, ok]) => [k, ok])),
  });
  console.log(`OK ${row.id}: čelo ${row.faceWidthM} m (Z ${row.faceWidthZM} m), úhel ${row.angleDeg}° (β=${row.betaDeg >= 0 ? '+' : ''}${row.betaDeg}°), ${row.frontMode} — STL+SVG exportováno`);
}

report.ok = fail === 0;
fs.writeFileSync(path.join(outDir, 'a-variants-sanity.json'), JSON.stringify(report, null, 2));
console.log(fail === 0 ? `RENDER A-VARIANTS: ALL PASS (${TARGETS.length} variant)` : `RENDER A-VARIANTS: FAIL (${fail})`);
process.exit(fail === 0 ? 0 : 1);
