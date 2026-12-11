// qa-lo-all.mjs — Watertightness, signed volume & SVG QA across LO vz. 37 (C, B, D, E, Atypy), LO vz. 36, and TO (Srub, Tvrze).
import { computeLO37CSpec, buildLO37CModel, renderLO37CPlanSVG, renderLO37CSection1SVG, renderLO37CSection2SVG } from '../web/js/engines/lo37-c.js';
import { computeLO37BSpec, buildLO37BModel, renderLO37BPlanSVG, renderLO37BSection1SVG, renderLO37BSection2SVG } from '../web/js/engines/lo37-b.js';
import { computeLO37DSpec, buildLO37DModel, renderLO37DPlanSVG, renderLO37DSection1SVG, renderLO37DSection2SVG } from '../web/js/engines/lo37-d.js';
import { computeLO37ESpec, buildLO37EModel, renderLO37EPlanSVG, renderLO37ESection1SVG, renderLO37ESection2SVG } from '../web/js/engines/lo37-e.js';
import { computeLO36Spec,  buildLO36Model,  renderLO36PlanSVG,  renderLO36Section1SVG,  renderLO36Section2SVG }  from '../web/js/engines/lo36.js';
import { computeLO37AtypSpec, buildLO37AtypModel, renderLO37AtypPlanSVG, renderLO37AtypSection1SVG, renderLO37AtypSection2SVG } from '../web/js/engines/lo37-atyp.js';
import { computeTOSrubSpec, buildTOSrubModel, renderTOSrubPlanSVG, renderTOSrubSection1SVG, renderTOSrubSection2SVG } from '../web/js/engines/to-srub.js';
import { computeTOTvrzSpec, buildTOTvrzModel, renderTOTvrzPlanSVG, renderTOTvrzSection1SVG, renderTOTvrzSection2SVG } from '../web/js/engines/to-tvrz.js';
import { addGunTableAndMG } from '../web/js/mesh/lo-shared.js';
import { MeshBuilder } from '../web/js/geometry/polygon-ops.js';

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

// 5. LO vz. 36 (12 configs)
for (const vz36Type of ['A', 'B', 'C']) {
  for (const grade of ['I', 'II']) {
    for (const mode of ['exterior', 'interior']) {
      testOne(`LO36-${vz36Type}-${grade} ${mode}`, computeLO36Spec({ vz36Type, grade, mode, details: fullDet, equipment: fullEq }), buildLO36Model, [renderLO36PlanSVG, renderLO36Section1SVG, renderLO36Section2SVG]);
    }
  }
}

// 5b. LO vz. 37 Atypy (12 configs)
for (const [atypType, provs] of [['A-sikmy', ['N', 'Z']], ['A-dvoupatrovy', ['N', 'Z']], ['C-180', ['N']], ['K-pozorovatelna', ['N']]]) {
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
}

console.log(fails === 0 ? `ALL ${total} CONFIGURATIONS (LO vz. 37 C/B/D/E/Atypy + vz. 36 + TO Srub/Tvrze, vč. os hlavně) PASS ✓` : `FAILED: ${fails}/${total}`);
process.exit(fails === 0 ? 0 : 1);
