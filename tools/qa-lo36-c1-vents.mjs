// qa-lo36-c1-vents.mjs — QA pro vchodové a ventilační detaily LO vz. 36 36-C1 + 36-C2
// (plán anotovaný Vildou 25.12.2026; 36-C2 analogie dle Vildy 25.12. 23:55):
// průzor obrany vchodu, nasák s mříží, 2× odvod zplodin s mříží, periskop.
// Dokazy otvorů ray-crossingem (skill: hole-check); mřížky jen interiér, LEGO bez pásů.
import { computeLO36Spec, buildLO36Model, renderLO36PlanSVG } from '../web/js/engines/lo36.js';

let total = 0, fails = 0;
function assert(label, ok, detail = '') {
  total++;
  if (ok) console.log(`  PASS ${label}`);
  else { fails++; console.log(`  FAIL ${label}${detail ? ' — ' + detail : ''}`); }
}

// Möller–Trumbore: počet průsečíků segmentu (p0→p1) s mesherem (POZOR: quad = 2 trojúhelníky!)
function crossings(mesh, p0, p1) {
  let n = 0;
  const u = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
  const eps = 1e-9;
  for (const [i0, i1, i2] of mesh.faces) {
    const a = mesh.verts[i0], b = mesh.verts[i1], c = mesh.verts[i2];
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const pv = [u[1] * e2[2] - u[2] * e2[1], u[2] * e2[0] - u[0] * e2[2], u[0] * e2[1] - u[1] * e2[0]];
    const det = e1[0] * pv[0] + e1[1] * pv[1] + e1[2] * pv[2];
    if (Math.abs(det) < eps) continue;
    const tv = [p0[0] - a[0], p0[1] - a[1], p0[2] - a[2]];
    const invDet = 1 / det;
    const uu = (tv[0] * pv[0] + tv[1] * pv[1] + tv[2] * pv[2]) * invDet;
    if (uu < -1e-7 || uu > 1 + 1e-7) continue;
    const q = [(tv[1] * e1[2] - tv[2] * e1[1]), (tv[2] * e1[0] - tv[0] * e1[2]), (tv[0] * e1[1] - tv[1] * e1[0])];
    const vv = (u[0] * q[0] + u[1] * q[1] + u[2] * q[2]) * invDet;
    if (vv < 0 || uu + vv > 1) continue;
    const t = (e2[0] * q[0] + e2[1] * q[1] + e2[2] * q[2]) * invDet;
    if (t >= -1e-6 && t <= 1 + 1e-6) n++;
  }
  return n;
}

function metalFacesIn(mesh, box) {
  let n = 0;
  for (const [i0, i1, i2] of mesh.faces) {
    const vs = [mesh.verts[i0], mesh.verts[i1], mesh.verts[i2]];
    if (vs.every(([x, y, z]) => x >= box.x0 && x <= box.x1 && y >= box.y0 && y <= box.y1 && z >= box.z0 && z <= box.z1)) n++;
  }
  return n;
}

// Popisy testovaných objektů (C1 + C2, polohy dle plánů Vildy 25.12.2026)
const VARIANTS = [
  {
    type: '36-C1',
    vents: [
      { id: 'vydech-tul', inXY: [-2.17, -4.00], outXY: [-2.17, -4.32], z0: 1.70, z1: 1.90, grilleBox: { x0: -2.43, x1: -1.89, y0: -4.315, y1: -4.255, z0: 1.68, z1: 1.92 } },
      { id: 'vydech-diag', inXY: [+1.81, -2.53], outXY: [+2.05, -2.77], z0: 1.65, z1: 1.95, grilleBox: { x0: 1.62, x1: 2.25, y0: -2.95, y1: -2.45, z0: 1.63, z1: 1.97 } },
    ],
    loophole: { rayY: -3.31, z0: 1.40, above: 1.75 },
    nasak: { rayX: -0.17, yIn: -2.62, yOut: -2.24, midZ: 1.87, above: 2.12, grilleBox: { x0: -0.305, x1: 0.055, y0: -2.585, y1: -2.520, z0: 1.70, z1: 2.04 } },
  },
  {
    type: '36-C2',
    vents: [
      { id: 'vydech-tul', inXY: [-2.42, -4.45], outXY: [-2.42, -4.80], z0: 1.70, z1: 1.90, grilleBox: { x0: -2.68, x1: -2.14, y0: -4.797, y1: -4.737, z0: 1.68, z1: 1.92 } },
      { id: 'vydech-diag', inXY: [+2.04, -2.86], outXY: [+2.29, -3.11], z0: 1.65, z1: 1.95, grilleBox: { x0: 1.90, x1: 2.62, y0: -3.42, y1: -2.92, z0: 1.63, z1: 1.97 } },
    ],
    loophole: { rayX: -0.85, rayX2: -0.35, rayY: -3.93, z0: 1.56, above: 1.80, alongX: true },
    nasak: { rayX: -0.16, yIn: -2.85, yOut: -2.46, midZ: 1.87, above: 2.12, grilleBox: { x0: -0.305, x1: 0.09, y0: -2.815, y1: -2.750, z0: 1.70, z1: 2.04 } },
  },
];

for (const V of VARIANTS) {
  for (const mode of ['interior', 'exterior']) {
    console.log(`=== ${V.type} ${mode} ===`);
    const spec = computeLO36Spec({ vz36Type: V.type, grade: 'II', mode, details: { periscopes: true, embrasureSteps: true, roofPins: true }, equipment: {} });
    const { parts } = buildLO36Model(spec);
    const bad = [];
    for (const [k, p] of Object.entries(parts)) {
      if (p.qa && !p.qa.watertight) bad.push(`${k}(b=${p.qa.boundaryEdges},nm=${p.qa.nonManifoldEdges})`);
      if (p.combinedQa && !p.combinedQa.watertight) bad.push(`${k}.comb(b=${p.combinedQa.boundaryEdges})`);
    }
    assert('watertightness vše dílů', bad.length === 0, bad.join('; '));
    const svg = renderLO36PlanSVG(spec);
    assert('plan SVG bez NaN/undefined', !/NaN|undefined|width="-/.test(svg));

    const korp = (parts.korpus || parts.exterior).mesh;
    for (const vt of V.vents) {
      const ux = vt.outXY[0] - vt.inXY[0], uy = vt.outXY[1] - vt.inXY[1];
      const L = Math.hypot(ux, uy) || 1;
      const dir = [ux / L, uy / L];
      const midZ = (vt.z0 + vt.z1) / 2;
      const nM = crossings(korp, [vt.inXY[0] - dir[0] * 0.08, vt.inXY[1] - dir[1] * 0.08, midZ], [vt.outXY[0] + dir[0] * 0.08, vt.outXY[1] + dir[1] * 0.08, midZ]);
      assert(`${vt.id}: otvor průchodný (mid ≤ 8)`, nM <= 8, `n=${nM}`);
      const nExpect = mode === 'interior' ? 2 : 1;
      const nL = crossings(korp, [vt.inXY[0] - dir[0] * 0.08, vt.inXY[1] - dir[1] * 0.08, vt.z1 + 0.12], [vt.outXY[0] + dir[0] * 0.08, vt.outXY[1] + dir[1] * 0.08, vt.z1 + 0.12]);
      assert(`${vt.id}: nadpraží plné (${nExpect})`, nL === nExpect, `n=${nL}`);
      if (mode === 'interior') {
        const nb = metalFacesIn(korp, vt.grilleBox);
        assert(`${vt.id}: mřížové pásy (≥6)`, nb >= 6, `faces=${nb}`);
      }
    }
    if (mode === 'interior') {
      const lp = V.loophole;
      const rayIn = lp.alongX ? [[lp.rayX, lp.rayY, lp.z0], [lp.rayX2, lp.rayY, lp.z0]] : [[-0.82, lp.rayY, lp.z0], [-0.42, lp.rayY, lp.z0]];
      const nOpen = crossings(korp, rayIn[0], rayIn[1]);
      const nAbove = crossings(korp, rayIn[0].map((v, i) => (i === 2 ? lp.above : v)), rayIn[1].map((v, i) => (i === 2 ? lp.above : v)));
      assert('průzor: otvor průchodný (0)', nOpen === 0, `n=${nOpen}`);
      assert('průzor: nad otvorem pevná stěna (2)', nAbove === 2, `n=${nAbove}`);
      const nk = V.nasak;
      const nNas = crossings(korp, [nk.rayX, nk.yIn, nk.midZ], [nk.rayX, nk.yOut, nk.midZ]);
      const nNasA = crossings(korp, [nk.rayX, nk.yIn, nk.above], [nk.rayX, nk.yOut, nk.above]);
      assert('nasák: otvor průchodný (≤4 = 1 pás ×2 quady)', nNas <= 4, `n=${nNas}`);
      assert('nasák: nadpraží plné (2)', nNasA === 2, `n=${nNasA}`);
      const nbN = metalFacesIn(korp, nk.grilleBox);
      assert('nasák: mřížové pásy (≥6)', nbN >= 6, `faces=${nbN}`);
      const nP = metalFacesIn(parts.strecha.mesh, { x0: spec.periscopes[0].x - 0.21, x1: spec.periscopes[0].x + 0.21, y0: spec.periscopes[0].y - 0.22, y1: spec.periscopes[0].y + 0.22, z0: spec.dimsM.hKorpus + 0.3, z1: spec.dimsM.hTotal + 0.8 });
      assert('periskop: kovová trubka+dóm (≥40)', nP >= 40, `faces=${nP}`);
    }
  }
}
console.log('=== LEGO režim (mřížky se nekreslí) ===');
for (const V of VARIANTS) {
  const spec = computeLO36Spec({ vz36Type: V.type, grade: 'II', mode: 'interior', lego: true, details: { periscopes: true }, equipment: {} });
  const { parts } = buildLO36Model(spec);
  const bad = parts.korpus.qa && !parts.korpus.qa.watertight;
  assert(`${V.type}: lego watertight`, !bad, (parts.korpus.qa.boundaryEdges || 0) + 'b');
  const nb = metalFacesIn(parts.korpus.mesh, V.nasak.grilleBox);
  assert(`${V.type}: lego bez mřížových pásů (0)`, nb === 0, `faces=${nb}`);
}
console.log(fails ? `\n=== QA LO36 C-detaily: ${fails}/${total} FAIL ===` : `\n=== QA LO36 C-detaily: ALL PASS (${total}) ===`);
process.exit(fails ? 1 : 0);
