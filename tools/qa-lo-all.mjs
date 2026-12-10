// qa-lo-all.mjs — Watertightness, signed volume & SVG QA across LO vz. 37 C, B, D, E and LO vz. 36.
import { computeLO37CSpec, buildLO37CModel, renderLO37CPlanSVG, renderLO37CSection1SVG, renderLO37CSection2SVG } from '../web/js/engines/lo37-c.js';
import { computeLO37BSpec, buildLO37BModel, renderLO37BPlanSVG, renderLO37BSection1SVG, renderLO37BSection2SVG } from '../web/js/engines/lo37-b.js';
import { computeLO37DSpec, buildLO37DModel, renderLO37DPlanSVG, renderLO37DSection1SVG, renderLO37DSection2SVG } from '../web/js/engines/lo37-d.js';
import { computeLO37ESpec, buildLO37EModel, renderLO37EPlanSVG, renderLO37ESection1SVG, renderLO37ESection2SVG } from '../web/js/engines/lo37-e.js';
import { computeLO36Spec,  buildLO36Model,  renderLO36PlanSVG,  renderLO36Section1SVG,  renderLO36Section2SVG }  from '../web/js/engines/lo36.js';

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

console.log(fails === 0 ? `ALL ${total} LO CONFIGURATIONS (C + B + D + E + vz. 36) PASS ✓` : `FAILED: ${fails}/${total}`);
process.exit(fails === 0 ? 0 : 1);
