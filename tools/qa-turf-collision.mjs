#!/usr/bin/env node
// qa-turf-collision.mjs — Exact 3D CSG (manifold-3d WASM) collision QA: zához (tráva) vs střecha (plech/klenba/beton).
// (Vilda 18.12. 17:41: „díl záhozu sedí NA střeše VŽDY BEZ KOLIZE; při kolizi se upravuje pouze zához, nikdy beton.“)
//
// Uses exact 3D Manifold solid intersection (`measureSolidOverlap`) + `minGap` across all 10 engines
// instead of approximate 2D ray-sampling buckets.

import { ENGINE_REGISTRY } from '../web/js/engines/registry.js';
import { loadManifold, measureSolidOverlap } from '../web/js/mesh/csg-manifold.js';

const wasm = await loadManifold();

const cases = [
  // LO vz. 37 C — wavy corrugated steel roof + flat concrete roof
  { id: 'LO37-C1-plech 1:87',     eng: 'lo37-c',       opts: { subVariant: 'C1', roofType: 'plech', mode: 'interior', scaleDenom: 87, details: { grassMound: true, roofPins: true } } },
  { id: 'LO37-C1-plech 1:60',     eng: 'lo37-c',       opts: { subVariant: 'C1', roofType: 'plech', mode: 'interior', scaleDenom: 60, details: { grassMound: true, roofPins: true } } },
  { id: 'LO37-C2-plech 1:87',     eng: 'lo37-c',       opts: { subVariant: 'C2', roofType: 'plech', mode: 'interior', scaleDenom: 87, details: { grassMound: true, roofPins: true } } },
  { id: 'LO37-C1-beton 1:87',     eng: 'lo37-c',       opts: { subVariant: 'C1', roofType: 'beton', mode: 'interior', scaleDenom: 87, details: { grassMound: true, periscopes: true } } },
  // LO vz. 37 A family (rovny, N/Z, lomeny ll/lp)
  { id: 'LO37-A180-N 1:87',       eng: 'lo37-a',       opts: { angleDeg: 180, provedeni: 'N', mode: 'interior', scaleDenom: 87, details: { grassMound: true, periscopes: true } } },
  { id: 'LO37-A180-Z 1:87',       eng: 'lo37-a',       opts: { angleDeg: 180, provedeni: 'Z', mode: 'interior', scaleDenom: 87, details: { grassMound: true, periscopes: true } } },
  { id: 'LO37-A120-N 1:87',       eng: 'lo37-a',       opts: { angleDeg: 120, provedeni: 'N', mode: 'interior', scaleDenom: 87, details: { grassMound: true, periscopes: true } } },
  { id: 'LO37-A180-ll-flat 1:87', eng: 'lo37-a',       opts: { angleDeg: 180, provedeni: 'N', slopeMode: 'lomeny_levy', baseMode: 'flat', mode: 'interior', scaleDenom: 87, details: { grassMound: true, periscopes: true } } },
  { id: 'LO37-A180-lp-flat 1:87', eng: 'lo37-a',       opts: { angleDeg: 180, provedeni: 'N', slopeMode: 'lomeny_pravy', baseMode: 'flat', mode: 'interior', scaleDenom: 87, details: { grassMound: true, periscopes: true } } },
  // LO vz. 37 B / D / E & LO vz. 36
  { id: 'LO37-B1-90-N 1:87',      eng: 'lo37-b',       opts: { side: 'B1', bAngle: 90, provedeni: 'N', mode: 'interior', scaleDenom: 87, details: { grassMound: true, periscopes: true } } },
  { id: 'LO37-D1-N 1:87',         eng: 'lo37-d',       opts: { side: 'D1', provedeni: 'N', mode: 'interior', scaleDenom: 87, details: { grassMound: true, periscopes: true } } },
  { id: 'LO37-E-N 1:87',          eng: 'lo37-e',       opts: { provedeni: 'N', mode: 'interior', scaleDenom: 87, details: { grassMound: true, periscopes: true } } },
  { id: 'LO36-A-I 1:87',          eng: 'lo36',         opts: { vz36Type: 'A', grade: 'I', mode: 'interior', scaleDenom: 87, details: { grassMound: true } } },
  { id: 'LO36-B-I 1:87',          eng: 'lo36',         opts: { vz36Type: 'B', grade: 'I', mode: 'interior', scaleDenom: 87, details: { grassMound: true } } },
  // LO vz. 37 Atypy
  { id: 'ATYP-A-sikmy 1:87',      eng: 'lo37-atyp',    opts: { atypType: 'A-sikmy', provedeni: 'N', mode: 'interior', scaleDenom: 87, details: { grassMound: true, periscopes: true } } },
  { id: 'ATYP-LI27-A140Z 1:87',   eng: 'lo37-atyp',    opts: { atypType: 'A-dvoupatrovy', provedeni: 'Z', mode: 'interior', scaleDenom: 87, details: { grassMound: true, periscopes: true } } },
  { id: 'ATYP-K-pozor 1:87',      eng: 'lo37-atyp',    opts: { atypType: 'K-pozorovatelna', provedeni: 'N', mode: 'interior', scaleDenom: 87, details: { grassMound: true, periscopes: true } } },
  { id: 'ATYP-H40-A120 1:87',     eng: 'lo37-atyp',    opts: { atypType: 'H-40-A120', provedeni: 'N', mode: 'interior', scaleDenom: 87, details: { grassMound: true, periscopes: true } } },
  // TO Srub, Konkretni, Tvrze
  { id: 'TO-Srub-II-2z 1:160',    eng: 'to-srub',      opts: { layout: 'oboustranny', odolnost: 'II', zvony: '2z', mode: 'interior', scaleDenom: 160, details: { grassMound: true, periscopes: true } } },
  { id: 'TO-TS20 1:160',          eng: 'to-konkretni', opts: { toObject: 'ts-20', mode: 'interior', scaleDenom: 160, details: { grassMound: true, periscopes: true } } },
  { id: 'TO-TS73 1:160',          eng: 'to-konkretni', opts: { toObject: 'ts-73', mode: 'interior', scaleDenom: 160, details: { grassMound: true, periscopes: true } } },
  { id: 'TO-TS28 1:100',          eng: 'to-konkretni', opts: { toObject: 'ts-28', mode: 'interior', scaleDenom: 100, details: { grassMound: true, periscopes: true } } },
  { id: 'TO-DelSrub 1:160',       eng: 'to-tvrz',      opts: { tvrzObject: 'del-srub', mode: 'interior', scaleDenom: 160, details: { grassMound: true, periscopes: true } } },
  { id: 'TO-Vchodovy 1:160',      eng: 'to-tvrz',      opts: { tvrzObject: 'vchodovy', mode: 'interior', scaleDenom: 160, details: { grassMound: true, periscopes: true } } },
];

const MAX_OVERLAP_MM3 = 0.05;
let fail = 0;
let run = 0;

console.log('=== QA TURF COLLISION (EXACT 3D MANIFOLD CSG ACROSS ALL 10 ENGINES) ===');
for (const tc of cases) {
  const engine = ENGINE_REGISTRY[tc.eng];
  const mergedOpts = {
    ...(engine.defaults || {}),
    ...tc.opts,
    details: { ...((engine.defaults && engine.defaults.details) || {}), ...(tc.opts.details || {}) },
  };
  const spec = engine.computeSpec(mergedOpts);
  const { parts } = engine.buildModel(spec, wasm);
  const roof = parts.strecha?.mesh || parts.korpus?.mesh;
  const grass = parts.grass?.mesh;
  if (!roof || !grass) {
    console.log(`  SKIP ${tc.id.padEnd(24)} (missing roof or grass part)`);
    continue;
  }
  run++;
  const res = measureSolidOverlap(wasm, roof, grass, spec.mmPerM, { searchGapMm: 10.0 });
  const ok = res.overlapMm3 < MAX_OVERLAP_MM3;
  if (!ok) fail++;
  const gapStr = res.overlapMm3 > 0
    ? `overlap=${res.overlapMm3.toFixed(3)} mm³ span=(${res.overlapSpanMm.map(v => v.toFixed(2)).join('×')} mm)`
    : `overlap=0.000 mm³ minGap=${res.minGapMm.toFixed(3)} mm`;
  console.log(`  ${ok ? 'OK  ' : 'FAIL'} ${tc.id.padEnd(24)} ${gapStr}`);
}

console.log(fail ? `\nQA TURF COLLISION: FAILED ${fail}/${run}` : `\nQA TURF COLLISION: ALL PASS (${run}/${run})`);
process.exit(fail ? 1 : 0);
