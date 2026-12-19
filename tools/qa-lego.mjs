// qa-lego.mjs — LEČO studs: počítadlo podlahových studs + watertightness pro celou rodinu (interior+exterior).
// Ověřuje tři věci: (1) LEČO model je vodotěsný, (2) studs opravdu vzniknou (delta trojúhelníků korpusu), (3) vybavení se v LEČO režimu vypne.
import { computeLO37CSpec, buildLO37CModel } from '../web/js/engines/lo37-c.js';
import { computeLO37BSpec, buildLO37BModel } from '../web/js/engines/lo37-b.js';
import { computeLO37DSpec, buildLO37DModel } from '../web/js/engines/lo37-d.js';
import { computeLO37ESpec, buildLO37EModel } from '../web/js/engines/lo37-e.js';
import { computeLO36Spec,  buildLO36Model }  from '../web/js/engines/lo36.js';
import { computeLO37AtypSpec, buildLO37AtypModel } from '../web/js/engines/lo37-atyp.js';
import { computeTOSrubSpec, buildTOSrubModel } from '../web/js/engines/to-srub.js';
import { computeTOTvrzSpec, buildTOTvrzModel } from '../web/js/engines/to-tvrz.js';
import { computeTOKonkretniSpec, buildTOKonkretniModel } from '../web/js/engines/to-konkretni.js';
import { computeA180Spec } from '../web/js/geometry/lo37-a.js';
import { buildA180Model } from '../web/js/mesh/a180-builder.js';
import { DEFAULT_OPTIONS } from '../web/js/geometry/lo37-a.js';

const fullDet = { embrasureSteps: true, roofPins: true, stairs: true, grenadeChute: true, periscopes: true, lining: true, doorsGrille: false, grassMound: true };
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

// LEGO test: srovná build bez/za lego; kontroluje podlahu, spoj korpus↔střecha, spoj střecha↔tráva i výstupky na trávě!
function checkLego(label, args, computeFn, buildFn) {
  try {
    const plain = buildFn(computeFn(args)).parts || {};
    const lego = buildFn(computeFn({ ...args, lego: true })).parts || {};
    const bad = watertightBad(lego);
    if (bad.length) { failAll++; console.log(`✗ ${label} — NE watertight: ${bad.join(', ')}`); return; }
    const exterior = args.mode === 'exterior';
    const isCorrugatedC = args.roofType === 'plech';
    const dg = lego.grass && plain.grass ? (tri(lego.grass.mesh) - tri(plain.grass.mesh)) : 0;
    if (!exterior) {
      const dk = tri(lego.korpus && lego.korpus.mesh) - tri(plain.korpus && plain.korpus.mesh);
      const tinyScale = (args.scaleDenom || 87) >= 150;
      if (!tinyScale && dk < 24) { failAll++; console.log(`✗ ${label} — CHYBÍ STUDS na korpusu (Δ korpus = ${dk})`); return; }
      const eqPlain = plain.equipment?.mesh?.faces?.length ?? 0;
      const eqLego = lego.equipment?.mesh?.faces?.length ?? 0;
      const eqLeft = Object.keys(lego).filter((k) => /equipment|vybaven/i.test(k) && eqLego > 0 && tri(lego[k].mesh) >= eqPlain && eqPlain > 0);
      if (eqLeft.length) { failAll++; console.log(`✗ ${label} — VYBAVENÍ NEBYLO SNÍŽENO (${eqLego} ≥ ${eqPlain} tris)`); return; }
      if (!isCorrugatedC && lego.grass && dg < 48) {
        failAll++; console.log(`✗ ${label} — CHYBÍ LEČO spoje/výstupky na trávě (Δ tráva = ${dg})`); return;
      }
      const ds = lego.strecha && plain.strecha ? (tri(lego.strecha.mesh) - tri(plain.strecha.mesh)) : 0;
      if (!isCorrugatedC && lego.strecha && ds < 24) {
        failAll++; console.log(`✗ ${label} — CHYBÍ LEČO spoje na střeše (Δ střecha = ${ds})`); return;
      }
      passAll++; console.log(`✓ ${label} — LEČO OK (Δ korpus ${dk}, Δ střecha ${ds}, Δ tráva ${dg})`); return;
    }
    if (!isCorrugatedC && lego.grass && dg < 48) {
      failAll++; console.log(`✗ ${label} — CHYBÍ LEČO spoje/výstupky na trávě v exteriéru (Δ tráva = ${dg})`); return;
    }
    const de = lego.exterior && plain.exterior ? (tri(lego.exterior.mesh) - tri(plain.exterior.mesh)) : 0;
    if (!isCorrugatedC && de < 24) {
      failAll++; console.log(`✗ ${label} — CHYBÍ LEČO výstupky na střeše v exteriéru (Δ ext = ${de})`); return;
    }
    passAll++; console.log(`✓ ${label} — exterior LEČO OK (Δ ext ${de}, Δ tráva ${dg})`);
  } catch (e) {
    failAll++; console.log(`✗ ${label} — EXC ${e.message}`);
  }
}

const DET_EQ = { details: fullDet, equipment: fullEq };

// A-180 (A family: 1:87 + 1:72 + 1:48 minifig + 1:160 + lomený ll/lp)
for (const scaleDenom of [87, 72, 48, 160]) for (const mode of ['interior', 'exterior']) {
  const st = structuredClone(DEFAULT_OPTIONS); st.mode = mode; st.scaleDenom = scaleDenom; st.details.grassMound = true;
  checkLego(`A-180 1:${scaleDenom} ${mode} lego`, st, computeA180Spec, buildA180Model);
}
for (const slopeVariant of ['ll', 'lp']) {
  const st = structuredClone(DEFAULT_OPTIONS); st.mode = 'interior'; st.slopeVariant = slopeVariant; st.details.grassMound = true;
  checkLego(`A-180 ${slopeVariant} interior lego`, st, computeA180Spec, buildA180Model);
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
// Atypy (všechny 4 reálné varianty!)
for (const atypType of ['A-sikmy', 'A-dvoupatrovy', 'A-160X', 'C-180', 'K-pozorovatelna', 'Brno-1-31']) for (const mode of ['interior', 'exterior'])
  checkLego(`ATYP-${atypType}-${mode} lego`, { atypType, mode, ...DET_EQ }, computeLO37AtypSpec, buildLO37AtypModel);
// TO Srub (všechny 3 layouty × odolnosti I/II + rozdělená patra dolni/horni)
for (const layout of ['oboustranny', 'levostranny', 'pravostranny']) for (const odolnost of ['I', 'II']) for (const mode of ['interior', 'exterior'])
  checkLego(`TO-${layout}-${odolnost}-${mode} lego`, { layout, odolnost, mode, scaleDenom: 160, ...DET_EQ }, computeTOSrubSpec, buildTOSrubModel);
for (const podlazi of ['dolni', 'horni'])
  checkLego(`TO-oboustranny-II-${podlazi} lego`, { layout: 'oboustranny', odolnost: 'II', mode: 'interior', podlazi, scaleDenom: 160, ...DET_EQ }, computeTOSrubSpec, buildTOSrubModel);
// TO Tvrz (všechny 4 reálné tvrzové objekty — u zvonu malá šachta bez LEGO podlahy)
for (const tvrzObject of ['vez-ro', 'del-srub', 'vchodovy']) for (const mode of ['interior', 'exterior'])
  checkLego(`TO-TVRZ-${tvrzObject}-${mode} lego`, { tvrzObject, mode, scaleDenom: 160, ...DET_EQ }, computeTOTvrzSpec, buildTOTvrzModel);
// TO Konkrétní historické objekty (všech 7 dle dokumentace · 1:160 s trávou)
const DET_EQ_TO = { details: { ...fullDet, earthMound: true }, equipment: fullEq };
for (const toObject of ['ts-20', 'ts-73', 'ts-72', 'ts-76a', 'ts-80', 'mjs-13a', 'stm-s33', 'ks-14', 'ks-15', 'ts-70', 'ts-71']) for (const mode of ['interior', 'exterior'])
  checkLego(`TO-KONKRETNI-${toObject}-${mode} lego`, { toObject, mode, scaleDenom: 160, ...DET_EQ_TO }, computeTOKonkretniSpec, buildTOKonkretniModel);

console.log(`\nQA LEČO: PASS=${passAll} FAIL=${failAll}`);
process.exit(failAll > 0 ? 1 : 0);
