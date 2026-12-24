// qa-lo-all.mjs — Watertightness, signed volume & SVG QA across LO vz. 37 (C, B, D, E, Atypy), LO vz. 36, and TO (Srub, Tvrze).
import { computeLO37CSpec, buildLO37CModel, renderLO37CPlanSVG, renderLO37CSection1SVG, renderLO37CSection2SVG } from '../web/js/engines/lo37-c.js';
import { computeLO37BSpec, buildLO37BModel, renderLO37BPlanSVG, renderLO37BSection1SVG, renderLO37BSection2SVG } from '../web/js/engines/lo37-b.js';
import { computeLO37DSpec, buildLO37DModel, renderLO37DPlanSVG, renderLO37DSection1SVG, renderLO37DSection2SVG } from '../web/js/engines/lo37-d.js';
import { computeLO37ESpec, buildLO37EModel, renderLO37EPlanSVG, renderLO37ESection1SVG, renderLO37ESection2SVG } from '../web/js/engines/lo37-e.js';
import { computeLO36Spec,  buildLO36Model,  renderLO36PlanSVG,  renderLO36Section1SVG,  renderLO36Section2SVG }  from '../web/js/engines/lo36.js';
import { computeLO37AtypSpec, buildLO37AtypModel, renderLO37AtypPlanSVG, renderLO37AtypSection1SVG, renderLO37AtypSection2SVG } from '../web/js/engines/lo37-atyp.js';
import { computeTOSrubSpec, buildTOSrubModel, renderTOSrubPlanSVG, renderTOSrubSection1SVG, renderTOSrubSection2SVG } from '../web/js/engines/to-srub.js';
import { computeTOTvrzSpec, buildTOTvrzModel, renderTOTvrzPlanSVG, renderTOTvrzSection1SVG, renderTOTvrzSection2SVG } from '../web/js/engines/to-tvrz.js';
import { computeTOKonkretniSpec, buildTOKonkretniModel, renderTOKonkretniPlanSVG, renderTOKonkretniSection1SVG, renderTOKonkretniSection2SVG } from '../web/js/engines/to-konkretni.js';
import { addGunTableAndMG } from '../web/js/mesh/lo-shared.js';
import { MeshBuilder } from '../web/js/geometry/polygon-ops.js';

import { computeA180Spec } from '../web/js/geometry/lo37-a.js';
import { buildA180Model } from '../web/js/mesh/a180-builder.js';

let total = 0, fails = 0;

function testOne(label, spec, buildFn, svgFns) {
  total++;
  const { parts } = buildFn(spec);
  const bad = [];
  for (const [k, p] of Object.entries(parts)) {
    if (p.qa && !p.qa.watertight) bad.push(`${k}(b=${p.qa.boundaryEdges},nm=${p.qa.nonManifoldEdges},v=${p.qa.volume?.toFixed(2)})`);
    if (p.combinedQa && !p.combinedQa.watertight) bad.push(`${k}.comb(b=${p.combinedQa.boundaryEdges},nm=${p.combinedQa.nonManifoldEdges})`);
  }
  for (const [idx, fn] of svgFns.entries()) {
    const s = fn(spec);
    if (/NaN|undefined|width="-/.test(s)) bad.push(`svg[${idx}]`);
  }
  if (bad.length) {
    fails++;
    console.log(`FAIL ${label}: ${bad.join('; ')}`);
  }
}

const fullDet = { embrasureSteps: true, periscopes: true, roofCurb: true, roofPins: true, grassMound: true, earthMound: true };
const fullEq  = { tables: true, ventilator: true, lining: true, crates: true, crew: true };

// 1. LO vz. 37 typ C (8 configs: C1/C2 × plech/beton × exterior/interior)
for (const subVariant of ['C1', 'C2']) {
  for (const roofType of ['plech', 'beton']) {
    for (const mode of ['exterior', 'interior']) {
      testOne(`LO37-${subVariant}-${roofType} ${mode}`, computeLO37CSpec({ subVariant, roofType, mode, details: fullDet, equipment: fullEq }), buildLO37CModel, [renderLO37CPlanSVG, renderLO37CSection1SVG, renderLO37CSection2SVG]);
    }
  }
}

// 2. LO vz. 37 typ B (24 configs)
for (const side of ['B1', 'B2']) {
  for (const bAngle of [80, 90, 100]) {
    for (const provedeni of ['N', 'Z']) {
      for (const mode of ['exterior', 'interior']) {
        testOne(`LO37-${side}-${bAngle}-${provedeni} ${mode}`, computeLO37BSpec({ side, bAngle, provedeni, mode, details: fullDet, equipment: fullEq }), buildLO37BModel, [renderLO37BPlanSVG, renderLO37BSection1SVG, renderLO37BSection2SVG]);
      }
    }
  }
}

// 3. LO vz. 37 typ D (8 configs)
for (const side of ['D1', 'D2']) {
  for (const provedeni of ['N', 'Z']) {
    for (const mode of ['exterior', 'interior']) {
      testOne(`LO37-${side}-${provedeni} ${mode}`, computeLO37DSpec({ side, provedeni, mode, details: fullDet, equipment: fullEq }), buildLO37DModel, [renderLO37DPlanSVG, renderLO37DSection1SVG, renderLO37DSection2SVG]);
    }
  }
}

// 4. LO vz. 37 typ E (4 configs)
for (const provedeni of ['N', 'Z']) {
  for (const mode of ['exterior', 'interior']) {
    testOne(`LO37-E${provedeni} ${mode}`, computeLO37ESpec({ provedeni, mode, details: fullDet, equipment: fullEq }), buildLO37EModel, [renderLO37EPlanSVG, renderLO37ESection1SVG, renderLO37ESection2SVG]);
  }
}

// 5. LO vz. 36 (12 ZVV Praha + 34 regional Bratislava/Brno configs = 46 configs)
for (const vz36Type of ['A', 'B', 'C']) {
  for (const grade of ['I', 'II']) {
    for (const mode of ['exterior', 'interior']) {
      testOne(`LO36-${vz36Type}-${grade} ${mode}`, computeLO36Spec({ vz36Type, grade, mode, details: fullDet, equipment: fullEq }), buildLO36Model, [renderLO36PlanSVG, renderLO36Section1SVG, renderLO36Section2SVG]);
    }
  }
}
for (const vz36Type of [
  '36-B', '36-C1', '36-C2',
  'Brno-A-90', 'Brno-A-110', 'Brno-A-110-135', 'Brno-A-150', 'Brno-A-200-220',
  'Brno-B-110', 'Brno-B-110-135', 'Brno-B-150', 'Brno-B-200-220', 'Brno-B-d', 'Brno-B-4',
  'Brno-C-160', 'Brno-C-180-200', 'Brno-D',
]) {
  for (const mode of ['exterior', 'interior']) {
    testOne(`LO36-REG-${vz36Type} ${mode}`, computeLO36Spec({ vz36Type, grade: 'II', mode, details: fullDet, equipment: fullEq }), buildLO36Model, [renderLO36PlanSVG, renderLO36Section1SVG, renderLO36Section2SVG]);
  }
}

// 5b. LO vz. 37 Atypy (incl. H-40-A120/PAO & G-kpuv/H-bs2/Z1-24a/Z2-25a)
for (const [atypType, provs] of [
  ['A-sikmy', ['N', 'Z']], ['A-dvoupatrovy', ['N', 'Z']], ['A-160X', ['N']], ['C-180', ['N']],
  ['K-pozorovatelna', ['N']], ['Brno-1-31', ['N']], ['H-40-A120', ['N']], ['H-40-A120-PAO', ['N']],
  ['G-kpuv', ['N']], ['H-bs2', ['N']], ['Z1-24a', ['N']], ['Z2-25a', ['N']],
]) {
  for (const provedeni of provs) {
    for (const mode of ['exterior', 'interior']) {
      testOne(`LO37-ATYP-${atypType}-${provedeni} ${mode}`, computeLO37AtypSpec({ atypType, provedeni, mode, details: fullDet, equipment: fullEq }), buildLO37AtypModel, [renderLO37AtypPlanSVG, renderLO37AtypSection1SVG, renderLO37AtypSection2SVG]);
    }
  }
}

// 5c. TO — Samostatný pěchotní srub (54 configs)
for (const layout of ['oboustranny', 'pravostranny', 'levostranny']) {
  for (const odolnost of ['I', 'II', 'III']) {
    for (const zvony of ['2z', '1z1k', '2z1k']) {
      for (const mode of ['exterior', 'interior']) {
        testOne(`TO-SRUB-${layout}-${odolnost}-${zvony} ${mode}`, computeTOSrubSpec({ layout, odolnost, zvony, mode, scaleDenom: 160, details: fullDet, equipment: fullEq }), buildTOSrubModel, [renderTOSrubPlanSVG, renderTOSrubSection1SVG, renderTOSrubSection2SVG]);
      }
    }
  }
}

// 5d. TO — Dělostřelecké tvrze, věže a zvony (12 configs)
for (const cfg of [
  { tvrzObject: 'vez-ro', turretPos: 'vysunuta' },
  { tvrzObject: 'vez-ro', turretPos: 'zasunuta' },
  { tvrzObject: 'del-srub' },
  { tvrzObject: 'vchodovy' },
  { tvrzObject: 'zvon', zvonMount: 's-betonem' },
  { tvrzObject: 'zvon', zvonMount: 'samostatny' },
]) {
  for (const mode of ['exterior', 'interior']) {
    testOne(`TO-TVRZ-${cfg.tvrzObject}-${cfg.turretPos || cfg.zvonMount || 'std'} ${mode}`, computeTOTvrzSpec({ ...cfg, mode, details: fullDet, equipment: fullEq }), buildTOTvrzModel, [renderTOTvrzPlanSVG, renderTOTvrzSection1SVG, renderTOTvrzSection2SVG]);
  }
}

// 5e. TO — Konkrétní historické objekty dle archivních plánů (16 configs)
for (const cfg of [
  { toObject: 'ts-20' },
  { toObject: 'ks-14' },
  { toObject: 'ks-15' },
  { toObject: 'ts-70' },
  { toObject: 'ts-71' },
  { toObject: 'ts-73' },
  { toObject: 'ts-72', turretPos: 'vysunuta' },
  { toObject: 'ts-72', turretPos: 'zasunuta' },
  { toObject: 'ts-76a' },
  { toObject: 'ts-80' },
  { toObject: 'mjs-13a' },
  { toObject: 'stm-s33' },
]) {
  for (const mode of ['exterior', 'interior']) {
    testOne(`TO-KONKRETNI-${cfg.toObject}-${cfg.turretPos || 'std'} ${mode}`, computeTOKonkretniSpec({ ...cfg, mode, scaleDenom: 160, details: { ...fullDet, earthMound: true }, equipment: fullEq }), buildTOKonkretniModel, [renderTOKonkretniPlanSVG, renderTOKonkretniSection1SVG, renderTOKonkretniSection2SVG]);
  }
}

// 6. Osy hlavně — Vilda 11.12.2026: „hlaveň by měla procházet středem otvoru střílny“
const barrelSpecs = [
  ['LO37-C1-beton', computeLO37CSpec({ subVariant: 'C1', roofType: 'beton', mode: 'exterior', details: fullDet, equipment: fullEq })],
  ['LO37-C2-plech', computeLO37CSpec({ subVariant: 'C2', roofType: 'plech', mode: 'interior', details: fullDet, equipment: fullEq })],
  ['LO37-B1-90-N', computeLO37BSpec({ side: 'B1', bAngle: 90, provedeni: 'N', mode: 'exterior', details: fullDet, equipment: fullEq })],
  ['LO37-B2-100-Z', computeLO37BSpec({ side: 'B2', bAngle: 100, provedeni: 'Z', mode: 'interior', details: fullDet, equipment: fullEq })],
  ['LO37-D1-N', computeLO37DSpec({ side: 'D1', provedeni: 'N', mode: 'exterior', details: fullDet, equipment: fullEq })],
  ['LO37-E-Z', computeLO37ESpec({ provedeni: 'Z', mode: 'interior', details: fullDet, equipment: fullEq })],
  ['LO36-A-I', computeLO36Spec({ vz36Type: 'A', grade: 'I', mode: 'exterior', details: fullDet, equipment: fullEq })],
  ['LO36-B-II', computeLO36Spec({ vz36Type: 'B', grade: 'II', mode: 'exterior', details: fullDet, equipment: fullEq })],
  ['LO36-C-I', computeLO36Spec({ vz36Type: 'C', grade: 'I', mode: 'interior', details: fullDet, equipment: fullEq })],
  ['LO37-ATYP-C180', computeLO37AtypSpec({ atypType: 'C-180', provedeni: 'N', mode: 'interior', details: fullDet, equipment: fullEq })],
];
for (const [label, spec] of barrelSpecs) {
  const ems = spec.embrasures || (spec.embrasure ? [spec.embrasure] : []);
  const hF = (spec.dimsM && spec.dimsM.hFloor != null) ? spec.dimsM.hFloor : 0.40;
  for (const em of ems) {
    total++;
    const metal = new MeshBuilder(1e-5), wood = new MeshBuilder(1e-5);
    const { zAxis } = addGunTableAndMG(metal, wood, em.inXY, em.fireDir, hF, spec.mmPerM, false, em.z);
    const rTube = 0.024;                 // hlaveň nejtěsněji: r koncový 0,018 (těžká 0,024) + rezerva 0,03
    const steps = em.steps || [];
    const hMin = Math.min(...(steps.length ? steps.map(x => x.h) : []), em.innerH ?? Infinity);
    const centered = Math.abs(zAxis - em.z) < 1e-9;
    const fits = rTube + 0.03 <= (Number.isFinite(hMin) ? hMin / 2 : 1e9);
    if (centered && fits) {
      console.log(`  ✓ ${label} střílna [${em.inXY[0].toFixed(2)}, ${em.inXY[1].toFixed(2)}]: hlaveň na ose otvoru (z ${zAxis.toFixed(3)}; nejužší krok ${(hMin).toFixed(2)} m)`);
    } else {
      fails++;
      console.log(`FAIL ${label} střílna [${em.inXY[0].toFixed(2)}, ${em.inXY[1].toFixed(2)}]: zAxis ${zAxis.toFixed(3)} vs osa otvoru ${em.z.toFixed(3)} (st ${steps.map(x => x.d).join('/')})`);
    }
  }
}

// 7. A-sikmy: kontrola návaznosti šikmé podlahy (10 %) na nábytek/osádku v pravé místnosti (0 levitujících prvků)
{
  total++;
  const sik = computeLO37AtypSpec({ atypType: 'A-sikmy', provedeni: 'N', mode: 'interior', details: fullDet, equipment: fullEq });
  const { parts } = buildLO37AtypModel(sik);
  let eqZMinR = 1e9, flZMinR = 1e9;
  for (const v of parts.equipment.mesh.verts) if (v[0] > 1.5 && v[2] < eqZMinR) eqZMinR = v[2];
  // Pravá vnitřní stěna/podlaha A-180 leží kolem x ≈ 2,325 m (hFloor 0,50 + (2,325 - (-4,35))*0,10 ≈ 1,17 m)
  for (const v of parts.korpus.mesh.verts) if (v[0] > 2.1 && v[0] < 2.5 && v[1] < -0.7 && v[1] > -3.0 && v[2] > 0.5 && v[2] < 1.5 && v[2] < flZMinR) flZMinR = v[2];
  const gap = Math.abs(eqZMinR - flZMinR);
  if (gap < 0.20) {
    console.log(`  ✓ LO37-ATYP-A-sikmy šikmá podlaha v pravé místnosti sedí pod vybavením (podlaha ${flZMinR.toFixed(2)} m, výbava ${eqZMinR.toFixed(2)} m)`);
  } else {
    fails++;
    console.log(`FAIL LO37-ATYP-A-sikmy: mezera pod vybavením ${gap.toFixed(3)} m (podlaha ${flZMinR.toFixed(2)}, výbava ${eqZMinR.toFixed(2)})`);
  }
  // 7b. A-sikmy: vodorovný (nezkosený) práh a nadpraží vchodu R238 i pravoúhlá křídla R238/R239 (0° i 85°)
  for (const openDeg of [0, 85]) {
    total++;
    const sDoor = computeLO37AtypSpec({
      atypType: 'A-sikmy', provedeni: 'N', mode: 'interior', scaleDenom: 48,
      doorOpenDeg: openDeg, grilleOpenDeg: openDeg,
      details: { ...fullDet, doorsGrille: true }, equipment: fullEq,
    });
    const rDoor = buildLO37AtypModel(sDoor);
    const km = rDoor.parts.korpus.mesh;
    let maxDZ238 = 0, r238Cnt = 0;
    for (const [ia, ib, ic] of km.faces) {
      const va = km.verts[ia], vb = km.verts[ib], vc = km.verts[ic];
      const cx = (va[0] + vb[0] + vc[0]) / 3, cy = (va[1] + vb[1] + vc[1]) / 3, cz = (va[2] + vb[2] + vc[2]) / 3;
      if (Math.abs(cx) < 0.15 && cy < -2.96 && cy > -3.44 && cz > 0.8 && cz < 2.8) {
        const ux = vb[0] - va[0], uy = vb[1] - va[1], uz = vb[2] - va[2];
        const vx = vc[0] - va[0], vy = vc[1] - va[1], vz = vc[2] - va[2];
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        const l = Math.hypot(nx, ny, nz);
        if (l > 1e-9 && Math.abs(nz / l) > 0.5) {
          r238Cnt++;
          maxDZ238 = Math.max(maxDZ238, Math.max(va[2], vb[2], vc[2]) - Math.min(va[2], vb[2], vc[2]));
        }
      }
    }
    let slopedDoorFaces = 0;
    const dm = rDoor.parts.doorsGrille.assembledMesh;
    for (const [ia, ib, ic] of dm.faces) {
      const va = dm.verts[ia], vb = dm.verts[ib], vc = dm.verts[ic];
      const ux = vb[0] - va[0], uy = vb[1] - va[1], uz = vb[2] - va[2];
      const vx = vc[0] - va[0], vy = vc[1] - va[1], vz = vc[2] - va[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz);
      if (l > 1e-9 && Math.abs(nz / l) > 0.5 && Math.abs(nz / l) < 0.9999) slopedDoorFaces++;
    }
    if (r238Cnt >= 4 && maxDZ238 < 1e-4 && slopedDoorFaces === 0 && rDoor.parts.korpus.qa.watertight && rDoor.parts.doorsGrille.assembledQa.watertight) {
      console.log(`  ✓ LO37-ATYP-A-sikmy (${openDeg}°): vchod R238 vodorovný (maxDZ=${maxDZ238.toFixed(5)} m) a dveře R238/R239 pravoúhlé (0 šikmých ploch)`);
    } else {
      fails++;
      console.log(`FAIL LO37-ATYP-A-sikmy (${openDeg}°): r238Cnt=${r238Cnt} maxDZ=${maxDZ238.toFixed(4)} slopedDoorFaces=${slopedDoorFaces}`);
    }
  }
}

// 8. Průchozí otvory v dílu trávy/záhozu pro zapnuté periskopy, zvony a věž RO (jinak díl nejde nasadit!)
function countVerticalHits(mesh, px, py) {
  let hits = 0;
  for (const [ia, ib, ic] of mesh.faces) {
    const a = mesh.verts[ia], b = mesh.verts[ib], c = mesh.verts[ic];
    const v0x = b[0] - a[0], v0y = b[1] - a[1];
    const v1x = c[0] - a[0], v1y = c[1] - a[1];
    const det = v0x * v1y - v0y * v1x;
    if (Math.abs(det) < 1e-12) continue;
    const dx = px - a[0], dy = py - a[1];
    const u = (dx * v1y - dy * v1x) / det;
    const v = (v0x * dy - v0y * dx) / det;
    if (u >= -1e-9 && v >= -1e-9 && u + v <= 1 + 1e-9) hits++;
  }
  return hits;
}
{
  const holeCases = [
    ['LO37-B1', () => { const s = computeLO37BSpec({ side: 'B1', bAngle: 90, provedeni: 'N', mode: 'exterior', details: { grassMound: true, periscopes: true } }); const r = buildLO37BModel(s); return { grass: r.parts.grass, pts: s.periscopes.map(p => [p.x, p.y]) }; }],
    ['LO37-B2', () => { const s = computeLO37BSpec({ side: 'B2', bAngle: 90, provedeni: 'N', mode: 'exterior', details: { grassMound: true, periscopes: true } }); const r = buildLO37BModel(s); return { grass: r.parts.grass, pts: s.periscopes.map(p => [p.x, p.y]) }; }],
    ['LO37-C-beton', () => { const s = computeLO37CSpec({ subVariant: 'C1', roofType: 'beton', mode: 'exterior', details: { grassMound: true, periscopes: true } }); const r = buildLO37CModel(s); return { grass: r.parts.grass, pts: s.periscopes.map(p => [p.x, p.y]) }; }],
    ['LO37-D1', () => { const s = computeLO37DSpec({ side: 'D1', provedeni: 'N', mode: 'exterior', details: { grassMound: true, periscopes: true } }); const r = buildLO37DModel(s); return { grass: r.parts.grass, pts: s.periscopes.map(p => [p.x, p.y]) }; }],
    ['LO37-D2', () => { const s = computeLO37DSpec({ side: 'D2', provedeni: 'N', mode: 'exterior', details: { grassMound: true, periscopes: true } }); const r = buildLO37DModel(s); return { grass: r.parts.grass, pts: s.periscopes.map(p => [-p.x, p.y]) }; }],
    ['LO37-E', () => { const s = computeLO37ESpec({ provedeni: 'N', mode: 'exterior', details: { grassMound: true, periscopes: true } }); const r = buildLO37EModel(s); return { grass: r.parts.grass, pts: s.periscopes.map(p => [p.x, p.y]) }; }],
    ['ATYP-A-sikmy', () => { const s = computeLO37AtypSpec({ atypType: 'A-sikmy', provedeni: 'N', mode: 'exterior', details: { grassMound: true, periscopes: true } }); const r = buildLO37AtypModel(s); return { grass: r.parts.grass, pts: s.periscopes.map(p => [p.x, p.y]) }; }],
    ['ATYP-K-poz', () => { const s = computeLO37AtypSpec({ atypType: 'K-pozorovatelna', mode: 'exterior', details: { grassMound: true, periscopes: true } }); const r = buildLO37AtypModel(s); return { grass: r.parts.grass, pts: s.periscopes.map(p => [p.x, p.y]) }; }],
    ['TO-SRUB', () => { const s = computeTOSrubSpec({ layout: 'oboustranny', odolnost: 'II', zvony: '2z1k', mode: 'exterior', details: { grassMound: true, periscopes: true } }); const r = buildTOSrubModel(s); return { grass: r.parts.grass, pts: [...s.bells.map(b => [b.x, b.y]), [-2.40, s.coords.yRearIn + 0.95], [2.40, s.coords.yRearIn + 0.95]] }; }],
    ['TO-TVRZ-vez-ro', () => { const s = computeTOTvrzSpec({ tvrzObject: 'vez-ro', mode: 'exterior', details: { grassMound: true, periscopes: true } }); const r = buildTOTvrzModel(s); return { grass: r.parts.grass, pts: [[0, s.coords.wellY], [s.coords.bellPos.x, s.coords.bellPos.y], [-4.80, -12.20]] }; }],
    ['TO-TVRZ-del-srub', () => { const s = computeTOTvrzSpec({ tvrzObject: 'del-srub', mode: 'exterior', details: { grassMound: true, periscopes: true } }); const r = buildTOTvrzModel(s); return { grass: r.parts.grass, pts: [...s.bells.map(b => [b.x, b.y]), [-4.0, -10.50], [4.0, -10.50]] }; }],
    ['TO-TVRZ-vchodovy', () => { const s = computeTOTvrzSpec({ tvrzObject: 'vchodovy', mode: 'exterior', details: { grassMound: true, periscopes: true } }); const r = buildTOTvrzModel(s); return { grass: r.parts.grass, pts: s.bells.map(b => [b.x, b.y]) }; }],
  ];
  for (const [label, fn] of holeCases) {
    total++;
    const { grass, pts } = fn();
    const qa = grass.qa;
    const bad = pts.filter(([x, y]) => countVerticalHits(grass.mesh, x, y) !== 0);
    if (qa.watertight && bad.length === 0 && pts.length > 0) {
      console.log(`  ✓ ${label} tráva s otvory: vodotěsná, všech ${pts.length} otvorů průchozích`);
    } else {
      fails++;
      console.log(`FAIL ${label} tráva s otvory: wt=${qa.watertight} (bnd=${qa.boundaryEdges}, nm=${qa.nonManifoldEdges}), uzavřených=${bad.length}/${pts.length}`);
    }
  }
}

// 9. C-180: 3D ray-cast nepřerušované 180° půlkruhové štěrbinové střílny (-75°..+75°) + kontrola nadpraží a parapetu
{
  const countRayHits = (mesh, orig, dir) => {
    let hits = 0;
    const EPS = 1e-9;
    for (const [ia, ib, ic] of mesh.faces) {
      const a = mesh.verts[ia], b = mesh.verts[ib], c = mesh.verts[ic];
      const e1x = b[0] - a[0], e1y = b[1] - a[1], e1z = b[2] - a[2];
      const e2x = c[0] - a[0], e2y = c[1] - a[1], e2z = c[2] - a[2];
      const px = dir[1] * e2z - dir[2] * e2y;
      const py = dir[2] * e2x - dir[0] * e2z;
      const pz = dir[0] * e2y - dir[1] * e2x;
      const det = e1x * px + e1y * py + e1z * pz;
      if (Math.abs(det) < EPS) continue;
      const inv = 1 / det;
      const tx = orig[0] - a[0], ty = orig[1] - a[1], tz = orig[2] - a[2];
      const u = (tx * px + ty * py + tz * pz) * inv;
      if (u < 0 || u > 1) continue;
      const qx = ty * e1z - tz * e1y;
      const qy = tz * e1x - tx * e1z;
      const qz = tx * e1y - ty * e1x;
      const v = (dir[0] * qx + dir[1] * qy + dir[2] * qz) * inv;
      if (v < 0 || u + v > 1) continue;
      const t = (e2x * qx + e2y * qy + e2z * qz) * inv;
      if (t > 0.05) hits++;
    }
    return hits;
  };
  const sC = computeLO37AtypSpec({ atypType: 'C-180', mode: 'exterior', details: { grassMound: true, roofCurb: true } });
  const rC = buildLO37AtypModel(sC);
  const yc = sC.coords.yCenter;
  const zFire = sC.dimsM.zFireAxis; // 1.70 m (střed 180° štěrbiny 1.59..1.84/1.90 m!)
  const slitAngles = [-75, -45, 0, +45, +75];
  let slitBad = 0;
  for (const deg of slitAngles) {
    const rad = ((90 - deg) * Math.PI) / 180;
    const dir = [Math.cos(rad), Math.sin(rad), 0];
    const hOpen = countRayHits(rC.parts.exterior.mesh, [0, yc, zFire], dir);
    const hVisor = countRayHits(rC.parts.exterior.mesh, [0, yc, 2.10], dir);
    const hParapet = countRayHits(rC.parts.exterior.mesh, [0, yc, 1.40], dir);
    if (hOpen !== 0 || hVisor < 2 || hParapet < 2) slitBad++;
  }
  total++;
  if (slitBad === 0 && rC.parts.grass.qa.watertight) {
    console.log(`  ✓ ATYP-C-180 půlkruhová 180° štěrbinová střílna: všech ${slitAngles.length} azimutů (-75°..+75°) volně průstřelných (0 zásahů), nadpraží i parapet plné, tráva vodotěsná`);
  } else {
    fails++;
    console.log(`FAIL ATYP-C-180 180° štěrbinová střílna: slitBad=${slitBad}/${slitAngles.length}, grassWT=${rC.parts.grass.qa.watertight}`);
  }
}

// 10. R239 Inner Armored Door Orientation & 0°/90° Swing Audit across ALL LO vz. 37 engines:
//     When looking from outside into vestibule (+Y), R239 is on RIGHT (+X) [except left-only D2 / A-lp],
//     hinged at REAR wall (u týlové stěny, y ≈ yRearIn), opening inward toward the rear wall!
{
  const r239Cases = [
    ['A-180-N',       (d) => { const s = computeA180Spec({ angleDeg: 180, provedeni: 'N', mode: 'interior', scaleDenom: 48, details: { doorsGrille: true }, doorOpenDeg: d }); return { s, r: buildA180Model(s), expectRight: true }; }],
    ['A-120-N',       (d) => { const s = computeA180Spec({ angleDeg: 120, provedeni: 'N', mode: 'interior', scaleDenom: 48, details: { doorsGrille: true }, doorOpenDeg: d }); return { s, r: buildA180Model(s), expectRight: true }; }],
    ['A-220-Z',       (d) => { const s = computeA180Spec({ angleDeg: 220, provedeni: 'Z', mode: 'interior', scaleDenom: 48, details: { doorsGrille: true }, doorOpenDeg: d }); return { s, r: buildA180Model(s), expectRight: true }; }],
    ['A-180-ll',      (d) => { const s = computeA180Spec({ angleDeg: 180, provedeni: 'N', slopeMode: 'lomeny_levy', mode: 'interior', scaleDenom: 48, details: { doorsGrille: true }, doorOpenDeg: d }); return { s, r: buildA180Model(s), expectRight: true }; }],
    ['A-180-lp',      (d) => { const s = computeA180Spec({ angleDeg: 180, provedeni: 'N', slopeMode: 'lomeny_pravy', mode: 'interior', scaleDenom: 48, details: { doorsGrille: true }, doorOpenDeg: d }); return { s, r: buildA180Model(s), expectRight: false }; }],
    ['ATYP-A-sikmy',  (d) => { const s = computeLO37AtypSpec({ atypType: 'A-sikmy', provedeni: 'N', mode: 'interior', scaleDenom: 48, details: { doorsGrille: true }, doorOpenDeg: d }); return { s, r: buildLO37AtypModel(s), expectRight: true }; }],
    ['ATYP-H40-A120', (d) => { const s = computeLO37AtypSpec({ atypType: 'H-40-A120', provedeni: 'N', mode: 'interior', scaleDenom: 48, details: { doorsGrille: true }, doorOpenDeg: d }); return { s, r: buildLO37AtypModel(s), expectRight: true }; }],
    ['ATYP-H40-PAO',  (d) => { const s = computeLO37AtypSpec({ atypType: 'H-40-A120-PAO', provedeni: 'N', mode: 'interior', scaleDenom: 48, details: { doorsGrille: true }, doorOpenDeg: d }); return { s, r: buildLO37AtypModel(s), expectRight: true }; }],
    ['ATYP-LI27',     (d) => { const s = computeLO37AtypSpec({ atypType: 'A-dvoupatrovy', provedeni: 'Z', mode: 'interior', scaleDenom: 48, details: { doorsGrille: true }, doorOpenDeg: d }); return { s, r: buildLO37AtypModel(s), expectRight: true }; }],
    ['LO37-B1-90-N',  (d) => { const s = computeLO37BSpec({ side: 'B1', bAngle: 90, provedeni: 'N', mode: 'interior', scaleDenom: 48, details: { doorsGrille: true }, doorOpenDeg: d }); return { s, r: buildLO37BModel(s), expectRight: true }; }],
    ['LO37-B2-90-N',  (d) => { const s = computeLO37BSpec({ side: 'B2', bAngle: 90, provedeni: 'N', mode: 'interior', scaleDenom: 48, details: { doorsGrille: true }, doorOpenDeg: d }); return { s, r: buildLO37BModel(s), expectRight: true }; }],
    ['LO37-B1-80-Z',  (d) => { const s = computeLO37BSpec({ side: 'B1', bAngle: 80, provedeni: 'Z', mode: 'interior', scaleDenom: 48, details: { doorsGrille: true }, doorOpenDeg: d }); return { s, r: buildLO37BModel(s), expectRight: true }; }],
    ['LO37-D1-N',     (d) => { const s = computeLO37DSpec({ side: 'D1', provedeni: 'N', mode: 'interior', scaleDenom: 48, details: { doorsGrille: true }, doorOpenDeg: d }); return { s, r: buildLO37DModel(s), expectRight: true }; }],
    ['LO37-D2-N',     (d) => { const s = computeLO37DSpec({ side: 'D2', provedeni: 'N', mode: 'interior', scaleDenom: 48, details: { doorsGrille: true }, doorOpenDeg: d }); return { s, r: buildLO37DModel(s), expectRight: false }; }],
    ['LO37-EN',       (d) => { const s = computeLO37ESpec({ provedeni: 'N', mode: 'interior', scaleDenom: 48, details: { doorsGrille: true }, doorOpenDeg: d }); return { s, r: buildLO37EModel(s), expectRight: true }; }],
    ['LO37-EZ',       (d) => { const s = computeLO37ESpec({ provedeni: 'Z', mode: 'interior', scaleDenom: 48, details: { doorsGrille: true }, doorOpenDeg: d }); return { s, r: buildLO37EModel(s), expectRight: true }; }],
  ];
  for (const [label, fn] of r239Cases) {
    total++;
    const c0 = fn(0), c90 = fn(90);
    const s = c0.s;
    const p239 = s.doors.r239Pivot;
    const xEntr = s.coords.xEntrCenter != null ? s.coords.xEntrCenter : 0;
    const mirrorX = s.mirrored ? -1 : 1;
    const pWorldX = mirrorX * p239.x;
    const xEntrWorld = mirrorX * xEntr;
    const yRearIn = s.coords.yRearIn;
    const rightSideOk = c0.expectRight ? (pWorldX > xEntrWorld) : (pWorldX < xEntrWorld);
    const rearHingeOk = Math.abs(p239.y - yRearIn) < 0.18;
    const wtOk = c0.r.parts.doorsGrille?.qa?.watertight && c0.r.parts.doorsGrille?.assembledQa?.watertight
              && c90.r.parts.doorsGrille?.qa?.watertight && c90.r.parts.doorsGrille?.assembledQa?.watertight
              && (c0.r.parts.horniPatro || c0.r.parts.korpus).qa.watertight
              && (c90.r.parts.horniPatro || c90.r.parts.korpus).qa.watertight;
    // Check that 90°-opened leaf extends into the room along rear wall (x past hinge toward room, y near yRearIn)
    const leafVerts90 = c90.r.parts.doorsGrille.assembledMesh.verts.filter(v =>
      c0.expectRight ? (v[0] > pWorldX - 0.12) : (v[0] < pWorldX + 0.12)
    );
    const minY90 = Math.min(...leafVerts90.map(v => v[1]));
    const maxY90 = Math.max(...leafVerts90.map(v => v[1]));
    const maxX90 = c0.expectRight ? Math.max(...leafVerts90.map(v => v[0])) : Math.min(...leafVerts90.map(v => v[0]));
    const spanXOk = c0.expectRight ? (maxX90 > pWorldX + 0.40) : (maxX90 < pWorldX - 0.40);
    const flatRearOk = (maxY90 - minY90) < 0.25 && Math.abs(minY90 - yRearIn) < 0.20;
    if (rightSideOk && rearHingeOk && wtOk && spanXOk && flatRearOk) {
      console.log(`  ✓ R239 ${label}: panty u týlu (${p239.x.toFixed(2)}, ${p239.y.toFixed(2)}), 90° ke stěně OK`);
    } else {
      fails++;
      console.log(`FAIL R239 ${label}: rightSide=${rightSideOk} rearHinge=${rearHingeOk} wt=${wtOk} spanX=${spanXOk} flatRear=${flatRearOk} (minY90=${minY90.toFixed(2)}, maxY90=${maxY90.toFixed(2)}, maxX90=${maxX90.toFixed(2)})`);
    }
  }
}

// 11. LO vz. 37 typ C (C1 / C2): vějířovité schody na výkresech (Půdorys, Řez I–I', Řez II–II') dle SSOT a Denkschrift 1941
{
  for (const subVariant of ['C1', 'C2']) {
    total++;
    const s = computeLO37CSpec({ subVariant, roofType: 'plech', mode: 'interior' });
    const plan = renderLO37CPlanSVG(s);
    const sec1 = renderLO37CSection1SVG(s);
    const sec2 = renderLO37CSection2SVG(s);
    // Plan: 3 radial riser lines radiating from single pivot point (NOT parallel vertical lines!)
    const riserMatches = [...plan.matchAll(/<line class="stair-riser" x1="([0-9.]+)" y1="([0-9.]+)" x2="([0-9.]+)" y2="([0-9.]+)"/g)];
    const samePivot = riserMatches.length === 3
      && riserMatches.every(m => m[1] === riserMatches[0][1] && m[2] === riserMatches[0][2])
      && riserMatches.every(m => Math.abs(Number(m[3]) - Number(m[1])) > 5);
    const hasFanLabel = plan.includes('4 vějíř. schody');
    // Section 1: rear doorway elevation + stair bands visible inside firing room
    const sec1HasDoor = sec1.includes('>vchod</text>');
    // Section 2: stepped stair polygon + open doorway without lintel (yD1 === yKorp)
    const sec2HasSteps = /<polygon points="[^"]+" fill="url\(#hatch-sec2\)" stroke="#d9a441" stroke-width="1\.3"\/>/.test(sec2);
    const sec2HasSill = sec2.includes('práh 0,96');
    const sec2NoLintel = /<rect x="349\.2" y="144\.2" width="27\.2" height="132\.6" fill="#141920" stroke="#e8e6e3"/.test(sec2);
    if (samePivot && hasFanLabel && sec1HasDoor && sec2HasSteps && sec2HasSill && sec2NoLintel) {
      console.log(`  ✓ LO37-${subVariant} výkresy schodů: 3 vějířové hrany z pivotu (${riserMatches[0][1]}, ${riserMatches[0][2]}), Řez I–I' + stupňovitý Řez II–II' bez překladu OK`);
    } else {
      fails++;
      console.log(`FAIL LO37-${subVariant} výkresy schodů: risers=${riserMatches.length} samePivot=${samePivot} fanLbl=${hasFanLabel} sec1Door=${sec1HasDoor} sec2Steps=${sec2HasSteps} sill=${sec2HasSill} noLintel=${sec2NoLintel}`);
    }
  }
}

// 12. Ověření reálných 3D rozměrů (bounding box exterior meshe v m vs. rozměry z výkresů/plánů)
// Zabraňuje nechtěnému „ujetí“ velikosti objektu při následných úpravách geometrie.
{
  const bboxM = (mesh) => {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [x, y, z] of mesh.verts) {
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (z < z0) z0 = z; if (z > z1) z1 = z;
    }
    return { w: x1 - x0, d: y1 - y0, h: z1 - z0 };
  };
  const noExtra = { periscopes: false, grassMound: false, earthMound: false };
  const dimChecks = [
    ['LO37-A-180-N',         computeA180Spec({ angleDeg: 180, provedeni: 'N', mode: 'exterior', details: noExtra }), buildA180Model,       { w: 8.70, d: 3.45, h: 3.10 }],
    ['LO37-C1-beton',        computeLO37CSpec({ subVariant: 'C1', roofType: 'beton', mode: 'exterior', details: noExtra }), buildLO37CModel, null],
    ['LO37-D1-N',            computeLO37DSpec({ side: 'D1', provedeni: 'N', mode: 'exterior', details: noExtra }), buildLO37DModel,      null],
    ['LO37-E-N',             computeLO37ESpec({ provedeni: 'N', mode: 'exterior', details: noExtra }), buildLO37EModel,                  null],
    ['LO36-A-I',             computeLO36Spec({ vz36Type: 'A', grade: 'I', mode: 'exterior', details: noExtra }), buildLO36Model,         null],
    ['ATYP-C-180',           computeLO37AtypSpec({ atypType: 'C-180', mode: 'exterior', details: noExtra }), buildLO37AtypModel,         { w: 3.50, d: 3.00, h: 2.80 }],
    ['ATYP-K-pozorovatelna', computeLO37AtypSpec({ atypType: 'K-pozorovatelna', mode: 'exterior', details: noExtra }), buildLO37AtypModel, null],
    ['ATYP-Brno-1-31',       computeLO37AtypSpec({ atypType: 'Brno-1-31', mode: 'exterior', details: noExtra }), buildLO37AtypModel,     { w: 2.45, d: 3.80, h: 2.85 }],
    ['ATYP-H-40-A120',       computeLO37AtypSpec({ atypType: 'H-40-A120', mode: 'exterior', details: noExtra }), buildLO37AtypModel,     { w: 7.64, d: 5.01, h: 3.10 }],
  ];
  for (const [label, spec, builder, refExp] of dimChecks) {
    total++;
    const { parts } = builder(spec);
    const b = bboxM(parts.exterior.mesh);
    const exp = refExp || { w: spec.dimsM.wEars || spec.dimsM.wBody, d: spec.dimsM.dTotal, h: spec.dimsM.hTotal };
    const tol = 0.06;
    const ok = Math.abs(b.w - exp.w) <= tol && Math.abs(b.d - exp.d) <= tol && Math.abs(b.h - exp.h) <= tol;
    if (ok) {
      console.log(`  ✓ ${label} 3D rozměry OK: ${b.w.toFixed(2)} × ${b.d.toFixed(2)} × ${b.h.toFixed(2)} m (oček. ${exp.w.toFixed(2)} × ${exp.d.toFixed(2)} × ${exp.h.toFixed(2)} m)`);
    } else {
      fails++;
      console.log(`FAIL ${label} 3D rozměry: zjištěno ${b.w.toFixed(2)} × ${b.d.toFixed(2)} × ${b.h.toFixed(2)} m, očekáváno ${exp.w.toFixed(2)} × ${exp.d.toFixed(2)} × ${exp.h.toFixed(2)} m`);
    }
  }
}

// 13. Ray-cast průchodnosti střílen, průzorů a vstupních šachet/chodeb u 21 nových typů LO 1936/37
{
  const countRayHits = (mesh, o, d, maxT = Infinity) => {
    let hits = 0;
    for (const f of mesh.faces) {
      const a = mesh.verts[f[0]], b = mesh.verts[f[1]], c = mesh.verts[f[2]];
      const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const p = [d[1] * e2[2] - d[2] * e2[1], d[2] * e2[0] - d[0] * e2[2], d[0] * e2[1] - d[1] * e2[0]];
      const det = e1[0] * p[0] + e1[1] * p[1] + e1[2] * p[2];
      if (Math.abs(det) < 1e-9) continue;
      const inv = 1 / det, tv = [o[0] - a[0], o[1] - a[1], o[2] - a[2]];
      const u = (tv[0] * p[0] + tv[1] * p[1] + tv[2] * p[2]) * inv;
      if (u < -1e-6 || u > 1 + 1e-6) continue;
      const q = [tv[1] * e1[2] - tv[2] * e1[1], tv[2] * e1[0] - tv[0] * e1[2], tv[0] * e1[1] - tv[1] * e1[0]];
      const v = (d[0] * q[0] + d[1] * q[1] + d[2] * q[2]) * inv;
      if (v < -1e-6 || u + v > 1 + 1e-6) continue;
      const t = (e2[0] * q[0] + e2[1] * q[1] + e2[2] * q[2]) * inv;
      if (t > 0.01 && t < maxT) hits++;
    }
    return hits;
  };
  const checks = [
    ...['G-kpuv', 'H-bs2', 'Z1-24a', 'Z2-25a'].map(a => [a, computeLO37AtypSpec({ atypType: a, provedeni: 'N', mode: 'interior', details: fullDet, equipment: fullEq }), buildLO37AtypModel]),
    ...[
      '36-B', '36-C1', '36-C2',
      'Brno-A-90', 'Brno-A-110', 'Brno-A-110-135', 'Brno-A-150', 'Brno-A-200-220',
      'Brno-B-110', 'Brno-B-110-135', 'Brno-B-150', 'Brno-B-200-220', 'Brno-B-d', 'Brno-B-4',
      'Brno-C-160', 'Brno-C-180-200', 'Brno-D',
    ].map(v => [v, computeLO36Spec({ vz36Type: v, grade: 'II', mode: 'interior', details: fullDet, equipment: fullEq }), buildLO36Model]),
  ];
  for (const [label, spec, builder] of checks) {
    total++;
    const korp = builder(spec).parts.korpus.mesh;
    let ok = true;
    if (label !== 'H-bs2' && (!spec.embrasures || spec.embrasures.length === 0)) ok = false;
    for (const em of spec.embrasures || []) {
      if (countRayHits(korp, [em.inXY[0] - em.fireDir[0] * 0.35, em.inXY[1] - em.fireDir[1] * 0.35, em.z], [em.fireDir[0], em.fireDir[1], 0]) > 0) ok = false;
    }
    for (const sl of spec.slits || []) {
      if (countRayHits(korp, [sl.inXY[0] - sl.fireDir[0] * 0.35, sl.inXY[1] - sl.fireDir[1] * 0.35, spec.dimsM.hFloor + 1.25], [sl.fireDir[0], sl.fireDir[1], 0]) > 0) ok = false;
    }
    const doorCheckList = Array.isArray(spec.doors) ? spec.doors : (spec.doorOpenings || []);
    for (const dr of doorCheckList) {
      const dx = dr.outXY[0] - dr.inXY[0], dy = dr.outXY[1] - dr.inXY[1], L = Math.hypot(dx, dy) || 1;
      const maxD = spec.shaft ? (spec.shaft.isStairwell ? 2.5 : 0.90) : (label === '36-B' ? 1.50 : 2.0);
      const zRay = spec.shaft?.isStairwell ? dr.sillZ + 1.15 : dr.sillZ + 0.50;
      if (countRayHits(korp, [dr.inXY[0] - (dx / L) * 0.20, dr.inXY[1] - (dy / L) * 0.20, zRay], [dx / L, dy / L, 0], maxD) > 0) ok = false;
    }
    if (label === '36-B' && countRayHits(korp, [1.2, -3.45, 0.9], [-1, 0, 0], 1.5) > 0) ok = false;
    if (label === 'H-bs2' && (countRayHits(korp, [0.15, -4.30, 0.85], [0, 1, 0], 2.0) > 0 || countRayHits(korp, [2.325, -4.30, 0.85], [0, 1, 0], 2.0) > 0)) ok = false;
    if (label === 'Z1-24a' && countRayHits(korp, [1.10, -4.99, 1.0], [-1, 0, 0], 1.2) > 0) ok = false;
    if (label === '36-C1') {
      // Diagonal inner doorway between vestibule (+0.25, -2.95) -> combat room (+0.78, -2.42)
      if (countRayHits(korp, [0.25, -2.95, 0.95], [Math.SQRT1_2, Math.SQRT1_2, 0], 0.95) > 0) ok = false;
      const sD = computeLO36Spec({ vz36Type: '36-C1', mode: 'interior', scaleDenom: 48, details: { ...fullDet, doorsGrille: true }, doorOpenDeg: 90, grilleOpenDeg: 90 });
      const bD = buildLO36Model(sD);
      if (!bD.parts.doorsGrille?.qa?.watertight || !bD.parts.doorsGrille?.assembledQa?.watertight || !bD.parts.korpus.qa.watertight) ok = false;
    }
    if (label === '36-C2') {
      // Diagonal inner doorway (+0.45, -3.22) -> (+0.95, -2.72) & vestibule loophole (-0.85, -3.93) -> (-0.15, -3.93)
      if (countRayHits(korp, [0.45, -3.22, 0.95], [Math.SQRT1_2, Math.SQRT1_2, 0], 0.95) > 0) ok = false;
      if (countRayHits(korp, [-0.85, -3.93, 1.56], [1, 0, 0], 0.65) > 0) ok = false;
      const sD = computeLO36Spec({ vz36Type: '36-C2', mode: 'interior', scaleDenom: 48, details: { ...fullDet, doorsGrille: true }, doorOpenDeg: 90, grilleOpenDeg: 90 });
      const bD = buildLO36Model(sD);
      if (!bD.parts.doorsGrille?.qa?.watertight || !bD.parts.doorsGrille?.assembledQa?.watertight || !bD.parts.korpus.qa.watertight) ok = false;
    }
    if (label === '36-B') {
      const sD = computeLO36Spec({ vz36Type: '36-B', mode: 'interior', scaleDenom: 48, details: { ...fullDet, doorsGrille: true }, doorOpenDeg: 90, grilleOpenDeg: 90 });
      const bD = buildLO36Model(sD);
      if (!bD.parts.doorsGrille?.qa?.watertight || !bD.parts.doorsGrille?.assembledQa?.watertight || !bD.parts.korpus.qa.watertight) ok = false;
    }
    if (ok) {
      console.log(`  ✓ RAY-PASS ${label}: střílny (${(spec.embrasures || []).length}), průzory (${(spec.slits || []).length}) i průchody čisté`);
    } else {
      fails++;
      console.log(`FAIL RAY-PASS ${label}`);
    }
  }
}

console.log(fails === 0 ? `ALL ${total} CONFIGURATIONS (LO vz. 37 C/B/D/E/Atypy + vz. 36 + TO Srub/Tvrze, vč. os hlavně, otvorů v trávě a dveří R239) PASS ✓` : `FAILED: ${fails}/${total}`);
process.exit(fails === 0 ? 0 : 1);
