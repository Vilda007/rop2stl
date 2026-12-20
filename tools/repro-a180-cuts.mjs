#!/usr/bin/env node
// repro-a180-cuts.mjs — repro hlášení č. 9: a-180 (Z, 1:48) slice kit — study u x/y seamů dílků
// Dočasné diagnostické QA (necommituje se; cílový test vznikne dle nálezu).
import { computeA180Spec, DEFAULT_OPTIONS } from '../web/js/geometry/lo37-a.js';
import { buildA180Model } from '../web/js/mesh/a180-builder.js';
import { sliceModelIntoLegoPieces } from '../web/js/mesh/legalize-slice.js';
import { loadManifold } from '../web/js/mesh/csg-manifold.js';

const st = structuredClone(DEFAULT_OPTIONS);
st.mode = 'interior';
st.scaleDenom = 48;
console.log('DEFAULT_OPTIONS keys:', Object.keys(DEFAULT_OPTIONS));
console.log('provedeni default:', DEFAULT_OPTIONS.provedeni ?? DEFAULT_OPTIONS.provezeni ?? '(není)');
if ('provedeni' in DEFAULT_OPTIONS) st.provedeni = 'Z';
if ('provezeni' in DEFAULT_OPTIONS) st.provezeni = 'Z';

const spec = computeA180Spec(st);
console.log('spec mmPerM:', spec.mmPerM, '| name:', spec.name || spec.id);
const model = buildA180Model(spec); const parts = model.parts; console.log('part keys:', Object.keys(parts).join(','));
console.log('parts:', Object.keys(parts).join(', '));

const csg = await loadManifold();
const kit = sliceModelIntoLegoPieces(spec, parts, { studDiamMm: 5.00, sockDiamMm: 5.20, roofStuds: false, csg });
console.log('totalPieces:', kit.totalPieces, '| usedWasm:', kit.usedWasm, '| nLayers:', kit.nLayers);

// sběr vzorů hranic (cut roviny) per z-vrstva
const layers = new Map();
for (const p of kit.pieces) {
  if (!layers.has(p.iz)) layers.set(p.iz, []);
  layers.get(p.iz).push(p);
}
const EPS = 1e-6;
// TIGHT check: stud/socket ring (r) crossing the OWNING piece's bbox edge = half-stud na seamu
let suspect = 0;
const R_STUD = 2.50, R_SOCK = 2.60;
for (const [iz, ps] of layers) {
  for (const p of ps) {
    const edges = [[p.bbox.minX, 'x-', p.bbox], [p.bbox.maxX, 'x+', p.bbox], [p.bbox.minY, 'y-', p.bbox], [p.bbox.maxY, 'y+', p.bbox]];
    for (const st of (p.topJointPts || []).map(pt => ({ pt, r: R_STUD, kind: 'top' })).concat((p.botJointPts || []).map(pt => ({ pt, r: R_SOCK, kind: 'bot' })))) {
      const [gx, gy] = st.pt;
      for (const [plane, axis] of edges) {
        const c = axis.startsWith('x') ? gx : gy;
        if (Math.abs(c - plane) < st.r + 0.02) {
          suspect++;
          console.log(`HALF-STUD ${p.code} iz=${iz} ${st.kind} @(${gx.toFixed(2)},${gy.toFixed(2)}) r=${st.r} edge ${axis}=${plane.toFixed(3)} d=${Math.abs(c-plane).toFixed(3)}`);
        }
      }
    }
  }
  console.log(`vrstva iz=${iz}: kusů=${ps.length}`);
}
console.log('SUSPECT studů u vnitřních seamů:', suspect);
