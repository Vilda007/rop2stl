// qa-lo36-c1-vents.mjs — QA pro vchodové a ventilační detaily LO vz. 36 36-C1
// (plán anotovaný Vildou 25.12.2026): průzor obrany vchodu, nasák s mříží,
// 2× odvod zplodin s mříží, periskop. Dokazy otvorů ray-crossingem (skill: hole-check).
import { computeLO36Spec, buildLO36Model, renderLO36PlanSVG } from '../web/js/engines/lo36.js';

let total = 0, fails = 0;
function assert(label, ok, detail = '') {
  total++;
  if (ok) console.log(`  PASS ${label}`);
  else { fails++; console.log(`  FAIL ${label}${detail ? ' — ' + detail : ''}`); }
}

// Möller–Trumbore: počet průsečíků segmentu (p0→p1) s mesherem
function crossings(mesh, p0, p1) {
  let n = 0;
  const u = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
  const L = Math.hypot(u[0], u[1], u[2]);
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
    const qv = [tv[0] * e1[0] + tv[1] * e1[1] + tv[2] * e1[2]];
    const q = [(tv[1] * e1[2] - tv[2] * e1[1]) , (tv[2] * e1[0] - tv[0] * e1[2]), (tv[0] * e1[1] - tv[1] * e1[0])];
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

const vents = [
  { id: 'vydech-tul', inXY: [-2.17, -4.00], outXY: [-2.17, -4.32], w: 0.45, z0: 1.70, z1: 1.90, grilleBox: { x0: -2.43, x1: -1.89, y0: -4.315, y1: -4.255, z0: 1.68, z1: 1.92 } },
  { id: 'vydech-diag', inXY: [+1.81, -2.53], outXY: [+2.05, -2.77], w: 0.30, z0: 1.65, z1: 1.95, grilleBox: { x0: 1.62, x1: 2.25, y0: -2.95, y1: -2.45, z0: 1.63, z1: 1.97 } },
];

for (const mode of ['interior', 'exterior']) {
  console.log(`=== 36-C1 ${mode} ===`);
  const spec = computeLO36Spec({ vz36Type: '36-C1', grade: 'II', mode, details: { periscopes: true, embrasureSteps: true, roofPins: true }, equipment: {} });
  const { parts } = buildLO36Model(spec);
  const bad = [];
  for (const [k, p] of Object.entries(parts)) {
    if (p.qa && !p.qa.watertight) bad.push(`${k}(b=${p.qa.boundaryEdges},nm=${p.qa.nonManifoldEdges})`);
    if (p.combinedQa && !p.combinedQa.watertight) bad.push(`${k}.comb(b=${p.combinedQa.boundaryEdges})`);
  }
  assert('watertightness vše dílů', bad.length === 0, bad.join('; '));

  const svg = renderLO36PlanSVG(spec);
  assert('plan SVG bez NaN/undefined/záporných width', !/NaN|undefined|width="-/.test(svg));

  const korp = parts.korpus ? parts.korpus.mesh : parts.exterior.mesh;
  for (const vt of vents) {
    const ux = vt.outXY[0] - vt.inXY[0], uy = vt.outXY[1] - vt.inXY[1];
    const L = Math.hypot(ux, uy) || 1;
    const tx = -uy / L, ty = ux / L; // tangent
    const dir = [ux / L, uy / L];
    // střed osy otvoru: paprsek z interiéru skrz zeď — otevřeno (mříž = pár překážek) NEBO 2×nBars (pásy); zakázané: zavřená zeď (>6)
    const midZ = (vt.z0 + vt.z1) / 2;
    const pIn = [vt.inXY[0] - dir[0] * 0.08, vt.inXY[1] - dir[1] * 0.08, midZ];
    const pOut = [vt.outXY[0] + dir[0] * 0.08, vt.outXY[1] + dir[1] * 0.08, midZ];
    const nMid = crossings(korp, pIn, pOut);
    // nadpraží 12 cm nad otvorem: interiér = 2 plochy (vnitřní+vnější), exteriér = 1 (pevný solid)
    const nExpectLintel = mode === 'interior' ? 2 : 1;
    const pInL = [vt.inXY[0] - dir[0] * 0.08, vt.inXY[1] - dir[1] * 0.08, vt.z1 + 0.12];
    const pOutL = [vt.outXY[0] + dir[0] * 0.08, vt.outXY[1] + dir[1] * 0.08, vt.z1 + 0.12];
    const nLintel = crossings(korp, pInL, pOutL);
    assert(`${vt.id}: otvor průchodný (mid crossings ≤ 8, mříž)`, nMid <= 8, `nMid=${nMid}`);
    assert(`${vt.id}: nadpraží plné (${nExpectLintel})`, nLintel === nExpectLintel, `nLintel=${nLintel}`);
    if (mode === 'interior') {
      const nBars = metalFacesIn(korp, vt.grilleBox);
      assert(`${vt.id}: mřížové pásy přítomny (≥6 triku)`, nBars >= 6, `faces=${nBars}`);
    }
  }
  if (mode === 'interior') {
    // Průzor obrany vchodu v přepážce (x = -0.59, otevření y -3.40..-3.22, z 1.25..1.55): paprsek +X (do vestibulu k mříži)
    const nOpen = crossings(korp, [-0.82, -3.31, 1.40], [-0.42, -3.31, 1.40]);
    const nAbove = crossings(korp, [-0.82, -3.31, 1.75], [-0.42, -3.31, 1.75]);
    assert('průzor: otvor průchodný (0)', nOpen === 0, `nOpen=${nOpen}`);
    assert('průzor: nad otvorem pevná stěna (2)', nAbove === 2, `nAbove=${nAbove}`);
    // Nasák: otvor skrz příčku z vstupní chodbičky (střed x -0.17; paprsek -Y → +Y)
    const nNasak = crossings(korp, [-0.17, -2.62, 1.87], [-0.17, -2.24, 1.87]);
    const nNasakAbove = crossings(korp, [-0.17, -2.62, 2.12], [-0.17, -2.24, 2.12]);
    assert('nasák: otvor průchodný (≤4 = 1 pás ×2 quady)', nNasak <= 4, `nNasak=${nNasak}`);
    assert('nasák: nadpraží plné (2)', nNasakAbove === 2, `above=${nNasakAbove}`);
    const nBarsNasak = metalFacesIn(korp, { x0: -0.305, x1: 0.055, y0: -2.585, y1: -2.520, z0: 1.70, z1: 2.04 });
    assert('nasák: mřížové pásy přítomny (≥6)', nBarsNasak >= 6, `faces=${nBarsNasak}`);
    // Periskop: kovová trubka na střeše + stropní výseč (dolní hranice střechy pod 2.25)
    const nPipe = metalFacesIn(parts.strecha.mesh, { x0: -0.42, x1: 0.02, y0: -2.22, y1: -1.78, z0: 2.55, z1: 3.60 });
    assert('periskop: kovová trubka+dóm (≥40 triku)', nPipe >= 40, `faces=${nPipe}`);
  }
  // LEGO režim: stejný model, bez mříží (kolizní pravidlo)
}
console.log('=== LEGO režim (mřížky se nekreslí) ===');
{
  const spec = computeLO36Spec({ vz36Type: '36-C1', grade: 'II', mode: 'interior', lego: true, details: { periscopes: true }, equipment: {} });
  const { parts } = buildLO36Model(spec);
  const korp = parts.korpus.mesh;
  let bad = parts.korpus.qa && !parts.korpus.qa.watertight;
  assert('lego watertight', !bad, parts.korpus.qa.boundaryEdges + 'b');
  const nBars = metalFacesIn(korp, { x0: -0.32, x1: -0.02, y0: -2.585, y1: -2.520, z0: 1.70, z1: 2.04 });
  assert('lego: bez mřížových pásů (0)', nBars === 0, `faces=${nBars}`);
}
console.log(fails ? `\n=== QA LO36 C1 detaily: ${fails}/${total} FAIL ===` : `\n=== QA LO36 C1 detaily: ALL PASS (${total}) ===`);
process.exit(fails ? 1 : 0);
