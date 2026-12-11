// qa-to-srub.mjs — QA pro TO pěchotní srub (dvě patra, odolnosti, zvony); 2026-12-11 Oprava Vildova TODO.
import { computeTOSrubSpec, buildTOSrubModel, renderTOSrubPlanSVG, renderTOSrubPlanLowerSVG } from '../web/js/engines/to-srub.js';
import { MeshBuilder } from '../web/js/geometry/polygon-ops.js';

let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => {
  if (cond) { pass++; console.log(`  \u2713 ${name}${extra ? ' \u2014 ' + extra : ''}`); }
  else { fail++; console.log(`  \u2717 ${name}${extra ? ' \u2014 ' + extra : ''}`); }
};

const LAYOUTS = ['oboustranny', 'pravostranny', 'levostranny'];
const GRADES = ['I', 'II', 'III'];
const ZVONY = ['2z', '1z1k', '2z1k'];
const EPS = 0.02;

for (const layout of LAYOUTS) {
  for (const odolnost of GRADES) {
    for (const zvony of ZVONY) {
      const tag = `${layout}/${odolnost}/${zvony}`;
      const spec = computeTOSrubSpec({ layout, odolnost, zvony, scaleDenom: 160, mode: 'exterior' });
      const t = spec.opts.provedeni ?? odolnost;
      const ext = buildTOSrubModel(computeTOSrubSpec({ layout, odolnost, zvony, mode: 'exterior' })).parts;
      const inte = buildTOSrubModel(computeTOSrubSpec({ layout, odolnost, zvony, mode: 'interior' })).parts;
      const dM = spec.dimsM;
      let allWt = true;
      for (const p of Object.values(ext)) if (p.mesh && !p.mesh.verifyManifold().watertight) allWt = false;
      for (const p of Object.values(inte)) if (p.mesh && !p.mesh.verifyManifold().watertight) allWt = false;
      ok(`${tag} v\u0161echny d\u00edly vodot\u011bsn\u00e9`, allWt);

      const wExp = spec.hasLeft && spec.hasRight ? 22.4 : (16.2 + 1.2 - 1.4 + (Math.abs((spec.hasRight ? 11.2 : 5.6) - (spec.hasLeft ? -11.2 : -5.6))));
      const wAct = dM.wEars;
      ok(`${tag} \u0161\u00ed\u0159ka p\u016fdorysu`, Math.abs(wAct - (spec.hasLeft && spec.hasRight ? 22.4 : 16.8)) < 0.01, `${wAct.toFixed(2)} m`);
      const dExp = dM.tFront + 7.95 + dM.tRear;
      ok(`${tag} hloubka dle odolnosti (${dExp.toFixed(2)} m)`, Math.abs(dM.dTotal - dExp) < EPS, `${dM.dTotal.toFixed(2)} m`);
      ok(`${tag} nad ter\u00e9nem ${(3.9 + ['I','II','III'].indexOf(odolnost) * 0.5).toFixed(2)}`, Math.abs(dM.hTotal - (3.9 + GRADES.indexOf(odolnost) * 0.5)) < EPS, `${dM.hTotal} m`);
      ok(`${tag} dol\u00ed patro pod ter\u00e9nem`, Math.abs(dM.zLowerBot + 2.9) < EPS && Math.abs(dM.zCut + 0.35) < EPS);
      ok(`${tag} dv\u011b podla\u017e\u00ed (strop doln\u00edho ${2.4 - dM.zLowerBot - dM.hLower})`, Math.abs((dM.zLowerTop - dM.zLowerBot - dM.tBase - dM.hLower) - 0) < 1e-9);

      // zbraně: osa střílen na 1,28 nad podlahou bojového patra (== nad terénem)
      const embs = spec.embrasures.filter(e => e.kind !== 'LK');
      ok(`${tag} osy hlavn\u00edch zbran\u00ed 1,28 m n. t.`, embs.length >= 2 && embs.every(e => Math.abs(e.z - 1.28) < EPS), `${embs.map(e => e.id + ':' + e.z.toFixed(2)).join(' ')}`);
      // vchod v týlu
      const door = { z: dM.doorOuterSillZ, h: dM.doorOuterH };
      ok(`${tag} vchod do t\u00fdlu 1,88 m / sill 0,06`, Math.abs(door.h - 1.88) < EPS && Math.abs(door.z - 0.06) < EPS);
      // zvony na stropnici
      ok(`${tag} zvony vrchol\u00ed na stropnici`, spec.bells.every(b => b.rOuter > 0.5));
      const expBells = { '2z': 2, '1z1k': 2, '2z1k': 3 }[zvony];
      ok(`${tag} po\u010det panc\u00e9\u0159ov\u00fdch prvk\u016f ${expBells}`, spec.bells.length === expBells);
      // 3dílný vertikální split dvoupatrového srubu: 1. dolní patro (korpus), 2. horní patro (vč. stropu dolního patra), 3. stropnice!
      const zSplit = dM.zLowerTop - dM.tSlabLow;
      let kzMin = 1e9, kzMax = -1e9;
      for (const v of inte.korpus.mesh.verts) { kzMin = Math.min(kzMin, v[2]); kzMax = Math.max(kzMax, v[2]); }
      ok(`${tag} 1. dolní patro od základů po zSplit`, Math.abs(kzMin - dM.zBaseBot) < 0.06 && kzMax >= zSplit - 0.02 && kzMax <= zSplit + 0.50, `z [${kzMin.toFixed(2)}, ${kzMax.toFixed(2)}]`);
      let hzMin = 1e9, hzMax = -1e9;
      for (const v of (inte.horniPatro?.mesh.verts || [])) { hzMin = Math.min(hzMin, v[2]); hzMax = Math.max(hzMax, v[2]); }
      ok(`${tag} 2. horní patro vč. stropu dolního patra`, Boolean(inte.horniPatro && inte.horniPatro.mesh.verifyManifold().watertight) && Math.abs(hzMin - zSplit) < 0.04 && Math.abs(hzMax - dM.hKorpus) < 0.50, `z [${hzMin.toFixed(2)}, ${hzMax.toFixed(2)}]`);
      ok(`${tag} 3. stropnice oddělená`, Boolean(inte.strecha && inte.strecha.mesh.verifyManifold().watertight));
    }
  }
}

// kontrola vybavení dolního i horního patra (oddělené díly equipmentLower + equipment) + vytahovací pancíře
const eqSpec = computeTOSrubSpec({ mode: 'interior', odolnost: 'II', zvony: '2z1k', details: { removableArmor: true } });
const eqParts = buildTOSrubModel(eqSpec).parts;
if (eqParts.equipmentLower && eqParts.equipment) {
  let lz = 1e9, hz = -1e9;
  for (const v of eqParts.equipmentLower.mesh.verts) { if (v[2] < lz) lz = v[2]; }
  for (const v of eqParts.equipment.mesh.verts) { if (v[2] > hz) hz = v[2]; }
  ok('vybavení obou pater oddělené (dolní technika + horní výzbroj)', lz < -1.4 && hz > 1.0, `z [${lz.toFixed(2)}, ${hz.toFixed(2)}]`);
} else {
  ok('vybavení obou pater oddělené (dolní technika + horní výzbroj)', false);
}
ok('vytahovací pancéřové prvky (parts.pancir vodotěsný)', Boolean(eqParts.pancir && eqParts.pancir.mesh.verifyManifold().watertight && eqParts.strecha.mesh.verifyManifold().watertight));

// ==== PODLAŽNÍ DÍLY (prohlédnutí/tisk patra po jednom, čepy jako u střechy) ====
for (const layout of LAYOUTS) {
  for (const odolnost of GRADES) {
    for (const which of ['dolni', 'horni']) {
      const tag = `PIECE ${layout}/${odolnost}/${which}`;
      const spec = computeTOSrubSpec({ layout, odolnost, zvony: '2z', scaleDenom: 160, mode: 'interior', podlazi: which, details: { grassMound: true, periscopes: true } });
      const dM = spec.dimsM;
      const res = buildTOSrubModel(spec);
      const { parts } = res;
      ok(`${tag} vrací spec (dimsMm pro app-object.js)`, Boolean(res.spec && res.spec.dimsMm));
      let allWt = true, cnt = 0;
      for (const pa of Object.values(parts)) {
        cnt++;
        if (!pa.mesh.verifyManifold().watertight) allWt = false;
        if (pa.combinedMesh && !pa.combinedMesh.verifyManifold().watertight) allWt = false;
      }
      ok(`${tag} vodotěsné díly (${cnt} částí)`, allWt);
      let zmin = 1e9, zmax = -1e9;
      for (const v of parts.korpus.mesh.verts) { zmin = Math.min(zmin, v[2]); zmax = Math.max(zmax, v[2]); }
      if (which === 'dolni') {
        const zSp = dM.zLowerTop - dM.tSlabLow;
        ok(`${tag} sahá od dna po zSplit (${zSp.toFixed(2)} m), otevřený s čepy nahoře`, Math.abs(zmin - dM.zBaseBot) < 0.05 && zmax >= zSp - 0.02 && zmax <= zSp + 0.50, `z [${zmin.toFixed(2)}, ${zmax.toFixed(2)}]`);
        ok(`${tag} nemá stropnici (strop = součást bojového patra)`, !parts.strecha);
      } else {
        ok(`${tag} začíná spodní stranou stropu dolního patra (s čepy pro stropnici)`, Math.abs(zmin - (0 - 0.5)) < 0.03 && zmax >= dM.hKorpus - 0.02 && zmax <= dM.hKorpus + 0.48, `z [${zmin.toFixed(2)}, ${zmax.toFixed(2)}]`);
        ok(`${tag} má stropnici (oddělávací)`, Boolean(parts.strecha));
      }
      if (parts.equipment) {
        const { xInLeft, xInRight, yFrontIn, yRearIn } = spec.coords;
        let exMin = 1e9, exMax = -1e9, eyMin = 1e9, eyMax = -1e9;
        for (const v of parts.equipment.mesh.verts) {
          if (v[0] < exMin) exMin = v[0]; if (v[0] > exMax) exMax = v[0];
          if (v[1] < eyMin) eyMin = v[1]; if (v[1] > eyMax) eyMax = v[1];
        }
        const allowL = (which === 'horni' && spec.hasLeft) ? 1.25 : 0.06;
        const allowR = (which === 'horni' && spec.hasRight) ? 1.25 : 0.06;
        ok(`${tag} vybavení uvnitř stěn`, exMin >= xInLeft - allowL && exMax <= xInRight + allowR && eyMin >= yRearIn - 0.06 && eyMax <= yFrontIn + 0.06, `x[${exMin.toFixed(2)},${exMax.toFixed(2)}] y[${eyMin.toFixed(2)},${eyMax.toFixed(2)}]`);
      }
    }
  }
}

// ---- výkresy: půdorysy obou pater ----
for (const layout of LAYOUTS) {
  const spec = computeTOSrubSpec({ layout, odolnost: 'II', zvony: '2z', scaleDenom: 160, mode: 'exterior' });
  const up = renderTOSrubPlanSVG(spec);
  const low = renderTOSrubPlanLowerSVG(spec);
  ok(`VÝKRES ${layout} horní patro — nadpis`, up.includes('PŮDORYS HORNÍHO (BOJOVÉHO) PATRA'));
  ok(`VÝKRES ${layout} dolní patro — nadpis`, low.includes('PŮDORYS DOLNÍHO PATRA'));
  ok(`VÝKRES ${layout} dolní schod v týlu`, low.includes('SCHODIŠTĚ'));
  const partCount = (low.match(/wallRect/g) || []).length; // funkce se volá v šabloně → počítá výsledné recty
  ok(`VÝKRES ${layout} dolní vybavení (WC+agregát)`, low.includes('>WC<') && low.includes('>AGREGÁT<'));
  const lowBare = renderTOSrubPlanLowerSVG(computeTOSrubSpec({ layout, odolnost: 'II', zvony: '2z', scaleDenom: 160, mode: 'exterior', equipment: { tables: false, crates: false } }));
  ok(`VÝKRES ${layout} bez vybavení — žádné WC`, !lowBare.includes('>WC<') && !lowBare.includes('>AGREGÁT<'));
}

console.log(`\nQA TO SRUB: PASS=${pass} FAIL=${fail}`);
if (fail > 0) process.exit(1);
