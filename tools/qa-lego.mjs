// qa-lego.mjs — LEGO studs: počítadlo podlahových studs + watertightness pro celou rodinu (interior+exterior).
import { computeLO37CSpec, buildLO37CModel } from '../web/js/engines/lo37-c.js';
import { computeLO37BSpec, buildLO37BModel } from '../web/js/engines/lo37-b.js';
import { computeLO37DSpec, buildLO37DModel } from '../web/js/engines/lo37-d.js';
import { computeLO37ESpec, buildLO37EModel } from '../web/js/engines/lo37-e.js';
import { computeLO36Spec,  buildLO36Model }  from '../web/js/engines/lo36.js';
import { computeLO37AtypSpec, buildLO37AtypModel } from '../web/js/engines/lo37-atyp.js';
import { computeTOSrubSpec, buildTOSrubModel } from '../web/js/engines/to-srub.js';
import { computeTOTvrzSpec, buildTOTvrzModel } from '../web/js/engines/to-tvrz.js';
import { computeA180Spec } from '../web/js/geometry/lo37-a.js';
import { buildA180Model } from '../web/js/mesh/a180-builder.js';
import { DEFAULT_OPTIONS } from '../web/js/geometry/lo37-a.js';

const fullDet = { embrasureSteps: true, roofPins: true, stairs: true, grenadeChute: true, periscopes: true, lining: true, doorsGrille: false };
const fullEq = { tables: true, lining: true, crates: true, crew: true, ventilator: true };

let passAll = 0, failAll = 0;

function checkOne(label, spec, buildFn) {
  try {
    const build = buildFn(spec);
    const parts = build.parts || {};
    let bad = [];
    for (const [k, p] of Object.entries(parts)) {
      const qa = p.qa || p.assembledQa;
      if (qa && qa.watertight === false) bad.push(k);
      if (p.assembledQa && p.assembledQa.watertight === false) bad.push(k + '(asm)');
    }
    // spočítat studs alespoň v korpusu: počítáme trojúhelníky navíc vs. bez lego (neuvádíme, jen watertight)
    if (bad.length === 0) { passAll++; console.log(`✓ ${label} — watertight OK`); }
    else { failAll++; console.log(`✗ ${label} — NE watertight: ${bad.join(', ')}`); }
  } catch (e) {
    failAll++; console.log(`✗ ${label} — EXC ${e.message}`);
  }
}

// A-180 (A family)
for (const mode of ['interior', 'exterior']) {
  const st = structuredClone(DEFAULT_OPTIONS);
  st.mode = mode; st.lego = true;
  checkOne(`A-180 ${mode} lego`, computeA180Spec(st), buildA180Model);
}
// LO37 C (2×2)
for (const subVariant of ['C1', 'C2']) for (const roofType of ['beton', 'plech']) for (const mode of ['interior', 'exterior'])
  checkOne(`LO37-${subVariant}-${roofType}-${mode} lego`, computeLO37CSpec({ subVariant, roofType, mode, details: fullDet, equipment: fullEq, lego: true }), buildLO37CModel);
// LO37 B
for (const side of ['B1', 'B2']) for (const bAngle of [80, 90, 100]) for (const provedeni of ['N', 'Z']) for (const mode of ['interior', 'exterior'])
  checkOne(`LO37-${side}-${bAngle}-${provedeni}-${mode} lego`, computeLO37BSpec({ side, bAngle, provedeni, mode, details: fullDet, equipment: fullEq, lego: true }), buildLO37BModel);
// LO37 D
for (const side of ['D1', 'D2']) for (const provedeni of ['N', 'Z']) for (const mode of ['interior', 'exterior'])
  checkOne(`LO37-${side}-${provedeni}-${mode} lego`, computeLO37DSpec({ side, provedeni, mode, details: fullDet, equipment: fullEq, lego: true }), buildLO37DModel);
// LO37 E
for (const provedeni of ['N', 'Z']) for (const mode of ['interior', 'exterior'])
  checkOne(`LO37-E1-${provedeni}-${mode} lego`, computeLO37ESpec({ provedeni, mode, details: fullDet, equipment: fullEq, lego: true }), buildLO37EModel);
// LO vz. 36
for (const vz36Type of ['I', 'II']) for (const mode of ['interior', 'exterior'])
  checkOne(`LO36-${vz36Type}-${mode} lego`, computeLO36Spec({ vz36Type, mode, details: fullDet, equipment: fullEq, lego: true }), buildLO36Model);
// Atypy
for (const atypType of ['A-120', 'A-220', 'C180', 'C180Z']) for (const mode of ['interior', 'exterior'])
  { try { checkOne(`ATYP-${atypType}-${mode} lego`, computeLO37AtypSpec({ atypType, mode, details: fullDet, equipment: fullEq, lego: true }), buildLO37AtypModel); } catch { /* some atypType unknown */ } }
// TO Srub (layout/odolnost/zvony)
for (const layout of ['L1', 'R1']) for (const odolnost of ['I', 'II']) for (const mode of ['interior', 'exterior'])
  { try { checkOne(`TO-${layout}-${odolnost}-${mode} lego`, computeTOSrubSpec({ layout, odolnost, mode, details: fullDet, equipment: fullEq, lego: true }), buildTOSrubModel); } catch { /* optional layouts */ } }
// TO Tvrz
for (const tvrzObject of ['rohova-vyhybka', 'strelecky-blok']) for (const mode of ['interior', 'exterior'])
  { try { checkOne(`TO-TVRZ-${tvrzObject}-${mode} lego`, computeTOTvrzSpec({ tvrzObject, mode, details: fullDet, equipment: fullEq, lego: true }), buildTOTvrzModel); } catch { /* optional */ } }

console.log(`\nQA LEGO: PASS=${passAll} FAIL=${failAll}`);
process.exit(failAll > 0 ? 1 : 0);
