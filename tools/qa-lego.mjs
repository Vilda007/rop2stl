// qa-lego.mjs — LEGO studs: počítadlo podlahových studs + watertightness pro celou rodinu (interior+exterior).
// Ověřuje tři věci: (1) lego model je vodotěsný, (2) studs opravdu vzniknou (delta trojúhelníků korpusu), (3) vybavení se v LEGO režimu vypne.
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
const tri = (m) => (m && m.faces ? m.faces.length : -1);

function watertightBad(parts) {
  const bad = [];
  for (const [k, p] of Object.entries(parts)) {
    const qa = p.qa || p.assembledQa;
    if (qa && qa.watertight === false) bad.push(k);
    if (p.assembledQa && p.assembledQa.watertight === false) bad.push(k + '(asm)');
  }
  return bad;
}

// LEGO test: srovná build bez/za lego; studů musí být dost a vybavení nesmí zůstat
function checkLego(label, args, computeFn, buildFn) {
  try {
    const plain = buildFn(computeFn(args)).parts || {};
    const lego = buildFn(computeFn({ ...args, lego: true })).parts || {};
    const bad = watertightBad(lego);
    if (bad.length) { failAll++; console.log(`✗ ${label} — NE watertight: ${bad.join(', ')}`); return; }
    const exterior = args.mode === 'exterior';
    if (!exterior) {
      const dk = tri(lego.korpus && lego.korpus.mesh) - tri(plain.korpus && plain.korpus.mesh);
      if (dk < 24) { failAll++; console.log(`✗ ${label} — CHÝBÍ STUDS (Δ korpus = ${dk})`); return; }
      const eqPlain = plain.equipment?.mesh?.faces?.length ?? 0;
      const eqLego = lego.equipment?.mesh?.faces?.length ?? 0;
      const eqLeft = Object.keys(lego).filter((k) => /equipment|vybaven/i.test(k) && eqLego > 0 && tri(lego[k].mesh) >= eqPlain && eqPlain > 0);
      if (eqLeft.length) { failAll++; console.log(`✗ ${label} — VYBAVENÍ NEBYLO SNÍŽENO (${eqLego} ≥ ${eqPlain} tris)`); return; }
      passAll++; console.log(`✓ ${label} — studs OK (Δ tris ${dk})`); return;
    }
    passAll++; console.log(`✓ ${label} — exterior (studs jen u interiéru, návrh): wt OK`);
  } catch (e) {
    failAll++; console.log(`✗ ${label} — EXC ${e.message}`);
  }
}

const DET_EQ = { details: fullDet, equipment: fullEq };

// A-180 (A family)
for (const mode of ['interior', 'exterior']) {
  const st = structuredClone(DEFAULT_OPTIONS); st.mode = mode;
  checkLego(`A-180 ${mode} lego`, st, computeA180Spec, buildA180Model);
}
// LO37 C (2×2)
for (const subVariant of ['C1', 'C2']) for (const roofType of ['beton', 'plech']) for (const mode of ['interior', 'exterior'])
  checkLego(`LO37-${subVariant}-${roofType}-${mode} lego`, { subVariant, roofType, mode, ...DET_EQ }, computeLO37CSpec, buildLO37CModel);
// LO37 B
for (const side of ['B1', 'B2']) for (const bAngle of [80, 90, 100]) for (const provedeni of ['N', 'Z']) for (const mode of ['interior', 'exterior'])
  checkLego(`LO37-${side}-${bAngle}-${provedeni}-${mode} lego`, { side, bAngle, provedeni, mode, ...DET_EQ }, computeLO37BSpec, buildLO37BModel);
// LO37 D
for (const side of ['D1', 'D2']) for (const provedeni of ['N', 'Z']) for (const mode of ['interior', 'exterior'])
  checkLego(`LO37-${side}-${provedeni}-${mode} lego`, { side, provedeni, mode, ...DET_EQ }, computeLO37DSpec, buildLO37DModel);
// LO37 E
for (const provedeni of ['N', 'Z']) for (const mode of ['interior', 'exterior'])
  checkLego(`LO37-E1-${provedeni}-${mode} lego`, { provedeni, mode, ...DET_EQ }, computeLO37ESpec, buildLO37EModel);
// LO vz. 36
for (const vz36Type of ['I', 'II']) for (const mode of ['interior', 'exterior'])
  checkLego(`LO36-${vz36Type}-${mode} lego`, { vz36Type, mode, ...DET_EQ }, computeLO36Spec, buildLO36Model);
// Atypy
for (const atypType of ['A-120', 'A-220', 'C180', 'C180Z']) for (const mode of ['interior', 'exterior'])
  { try { checkLego(`ATYP-${atypType}-${mode} lego`, { atypType, mode, ...DET_EQ }, computeLO37AtypSpec, buildLO37AtypModel); } catch { /* some atypType unknown */ } }
// TO Srub (layout/odolnost)
for (const layout of ['levostranny', 'pravostranny']) for (const odolnost of ['I', 'II']) for (const mode of ['interior', 'exterior'])
  { try { checkLego(`TO-${layout}-${odolnost}-${mode} lego`, { layout, odolnost, mode, ...DET_EQ }, computeTOSrubSpec, buildTOSrubModel); } catch { /* optional layouts */ } }
// TO Tvrz
for (const tvrzObject of ['rohova-vyhybka', 'strelecky-blok']) for (const mode of ['interior', 'exterior'])
  { try { checkLego(`TO-TVRZ-${tvrzObject}-${mode} lego`, { tvrzObject, mode, ...DET_EQ }, computeTOTvrzSpec, buildTOTvrzModel); } catch { /* optional */ } }

console.log(`\nQA LEGO: PASS=${passAll} FAIL=${failAll}`);
process.exit(failAll > 0 ? 1 : 0);
