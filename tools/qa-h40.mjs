// qa-h40.mjs — comprehensive numeric QA for H-40/16/A-120 (3-segment štola 80/180 + exit shaft)
import { computeLO37AtypSpec, buildLO37AtypModel, renderLO37AtypPlanSVG, renderLO37AtypSection1SVG, renderLO37AtypSection2SVG } from '../web/js/engines/lo37-atyp.js';
import { legalizeModel } from '../web/js/mesh/legalize.js';
import { sliceModelIntoLegoPieces } from '../web/js/mesh/legalize-slice.js';

let pass = 0, fail = 0;
const ok = (cond, label) => { if (cond) { pass++; } else { fail++; console.log('FAIL:', label); } };

// Cast a horizontal ray from P0 along unit vector (dx, dy) at height z, returning hit distances t > 0
function rayHitsXY(mesh, ox, oy, oz, dx, dy) {
  const hits = [];
  for (const f of mesh.faces) {
    const a = mesh.verts[f[0]], b = mesh.verts[f[1]], c = mesh.verts[f[2]];
    const minZ = Math.min(a[2], b[2], c[2]), maxZ = Math.max(a[2], b[2], c[2]);
    if (oz < minZ || oz > maxZ) continue;
    // Möller–Trumbore ray-triangle intersection along [dx, dy, 0]
    const e1x = b[0] - a[0], e1y = b[1] - a[1], e1z = b[2] - a[2];
    const e2x = c[0] - a[0], e2y = c[1] - a[1], e2z = c[2] - a[2];
    const hx = dy * e2z, hy = -dx * e2z, hz = dx * e2y - dy * e2x; // D x E2 where D=(dx,dy,0)
    const det = e1x * hx + e1y * hy + e1z * hz;
    if (Math.abs(det) < 1e-10) continue;
    const invDet = 1 / det;
    const sx = ox - a[0], sy = oy - a[1], sz = oz - a[2];
    const u = (sx * hx + sy * hy + sz * hz) * invDet;
    if (u < 0 || u > 1) continue;
    const qx = sy * e1z - sz * e1y;
    const qy = sz * e1x - sx * e1z;
    const qz = sx * e1y - sy * e1x;
    const v = (dx * qx + dy * qy) * invDet;
    if (v < 0 || u + v > 1) continue;
    const t = (e2x * qx + e2y * qy + e2z * qz) * invDet;
    if (t > 1e-4) hits.push(t);
  }
  hits.sort((A, B) => A - B);
  return hits;
}

// Count vertical ray hits at (ox, oy) strictly inside [zMin, zMax]
function verticalHitsZ(mesh, ox, oy, zMin, zMax) {
  const hits = [];
  for (const f of mesh.faces) {
    const a = mesh.verts[f[0]], b = mesh.verts[f[1]], c = mesh.verts[f[2]];
    const area2 = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (Math.abs(area2) < 1e-10) continue;
    const u = ((b[1] - c[1]) * (ox - c[0]) + (c[0] - b[0]) * (oy - c[1])) / area2;
    if (u < 0 || u > 1) continue;
    const v = ((c[1] - a[1]) * (ox - c[0]) + (a[0] - c[0]) * (oy - c[1])) / area2;
    if (v < 0 || u + v > 1) continue;
    const z = u * a[2] + v * b[2] + (1 - u - v) * c[2];
    if (z >= zMin && z <= zMax) hits.push(z);
  }
  return hits;
}

for (const mode of ['interior', 'exterior']) {
  const spec = computeLO37AtypSpec({ atypType: 'H-40-A120', provedeni: 'N', mode, scaleDenom: 87, details: { grassMound: false } });
  ok(spec.atypType === 'H-40-A120', `spec.atypType ${mode}`);
  ok(spec.variant.id === 'H-40/16/A-120', `variant id ${mode}`);
  ok(spec.stola && Math.abs(spec.stola.voidW - 0.80) < 1e-6 && Math.abs(spec.stola.voidH - 1.80) < 1e-6, `${mode} SSOT stola 80/180`);

  const { parts } = buildLO37AtypModel(spec);
  for (const [k, p] of Object.entries(parts)) {
    ok(p.qa.watertight && p.qa.boundaryEdges === 0 && p.qa.nonManifoldEdges === 0, `${mode} part ${k} watertight`);
    if (p.combinedQa) ok(p.combinedQa.watertight && p.combinedQa.boundaryEdges === 0 && p.combinedQa.nonManifoldEdges === 0, `${mode} part ${k} combined watertight`);
  }

  const mainMesh = mode === 'interior' ? parts.korpus.mesh : parts.exterior.mesh;
  const xs = mainMesh.verts.map(v => v[0]), ys = mainMesh.verts.map(v => v[1]), zs = mainMesh.verts.map(v => v[2]);
  const xmin = Math.min(...xs), xmax = Math.max(...xs), ymin = Math.min(...ys), zmax = Math.max(...zs);
  ok(ymin > -4.65 && ymin < -4.35, `${mode} stola rear wall y≈−4.49 (got ${ymin.toFixed(2)})`);
  ok(xmin < -3.15 && xmax > 4.35 && xmax < 4.60, `${mode} stola & shaft on right flank xmax≈4.47 (got ${xmax.toFixed(2)})`);
  ok(zmax > 3.60 && zmax < 4.20, `${mode} vent pipe top z≈3.92 (got ${zmax.toFixed(2)})`);

  // Průchodnost všech 3 úseků štoly (ve výšce z = 1,40 m) + svislá šachta
  const zTest = 1.40;
  // 1) z R238 ven do 1. úseku (y -3.10 -> -3.85 při x = 0.005 v interiéru; v exteriéru je R238 zaslepená kapsa, ověřujeme vstup štoly)
  const h1 = mode === 'interior'
    ? rayHitsXY(mainMesh, 0.005, -3.10, zTest, 0, -1).filter(t => t < 0.75)
    : rayHitsXY(parts.chodbi.mesh, 0.005, -3.46, zTest, 0, -1).filter(t => t < 0.39);
  ok(h1.length === 0, `${mode} R238->seg1 open (hits=${h1.length})`);
  // 2) 1. úsek doprava podél týlu (x = -0.30 -> +1.65 při y = -3.85)
  const h2 = rayHitsXY(mainMesh, -0.30, -3.85, zTest, 1, 0).filter(t => t < 1.95);
  ok(h2.length === 0, `${mode} seg1 (+X) open (hits=${h2.length})`);
  // 3) 2. úsek šikmo kolem pravého zkosení ([1.72, -3.85] -> [3.80, -2.55])
  const d2x = 3.80 - 1.72, d2y = -2.55 - (-3.85), d2L = Math.hypot(d2x, d2y);
  const h3 = rayHitsXY(mainMesh, 1.72, -3.85, zTest, d2x / d2L, d2y / d2L).filter(t => t < d2L);
  ok(h3.length === 0, `${mode} seg2 diagonal open (hits=${h3.length})`);
  // 4) 3. úsek dopředu do šachty (y = -2.55 -> -1.65 při x = 3.80)
  const h4 = rayHitsXY(mainMesh, 3.80, -2.55, zTest, 0, 1).filter(t => t < 0.90);
  ok(h4.length === 0, `${mode} seg3->shaft (+Y) open (hits=${h4.length})`);
  // 5) Svislá šachta volně průchozí vzhůru (x = 3.80, y = -1.95, z = 0.65 .. 3.50)
  const sv = verticalHitsZ(parts.chodbi.combinedMesh, 3.80, -1.95, 0.65, 3.50);
  ok(sv.length === 0, `${mode} vertical exit shaft open to sky (hits=${sv.length})`);

  // Pravá střílna R245: žádný paprsek v 60° palebném vějíři (0°..+60°) nesmí zasáhnout šachtu ani trubku!
  const thrX = 2.459, thrY = -1.329;
  let fanBlocked = 0;
  for (let deg = 2; deg <= 58; deg += 4) {
    const rad = (deg * Math.PI) / 180;
    const hits = rayHitsXY(parts.chodbi.combinedMesh, thrX, thrY, 1.80, Math.cos(rad), Math.sin(rad));
    if (hits.length > 0) fanBlocked++;
  }
  ok(fanBlocked === 0, `${mode} right embrasure 60deg firing fan unobstructed (blockedRays=${fanBlocked})`);

  // Výkresy SVG (Půdorys, Řez I-I', Řez II-II')
  const svgs = [renderLO37AtypPlanSVG(spec), renderLO37AtypSection1SVG(spec), renderLO37AtypSection2SVG(spec)];
  ok(svgs[0].startsWith('<svg') && svgs[0].includes('ŠTOLA 80/180') && svgs[0].includes('ŠACHTA'), `${mode} plan SVG shows stola & shaft`);
  ok(svgs[1].startsWith('<svg') && svgs[1].includes('ŠACHTA') && svgs[1].includes('H-40'), `${mode} sec1 SVG shows shaft`);
  ok(svgs[2].startsWith('<svg') && svgs[2].includes('80/180') && svgs[2].includes('H-40'), `${mode} sec2 SVG shows stola 80/180`);
}

// Legalizuj! Mode 1 & Mode 2 při 1:48
for (const mode of ['interior', 'exterior']) {
  const spec48 = computeLO37AtypSpec({ atypType: 'H-40-A120', provedeni: 'N', mode, scaleDenom: 48 });
  const built48 = buildLO37AtypModel(spec48);
  const k1 = legalizeModel(spec48, built48.parts);
  ok(k1.totalBricks > 200, `Legalizuj Mode 1 (${mode} 1:48): bricks=${k1.totalBricks}`);

  const s3 = spec48.mmPerM ** 3;
  let origVol = 0;
  for (const k of (mode === 'exterior' ? ['exterior'] : ['korpus', 'strecha'])) {
    if (built48.parts[k]?.mesh) origVol += built48.parts[k].mesh.verifyManifold().volume * s3;
  }
  const k2 = sliceModelIntoLegoPieces(spec48, built48.parts);
  const sliceVol = k2.pieces.reduce((a, p) => a + p.qa.volume, 0);
  const volPct = (sliceVol / origVol) * 100;
  const badPieces = k2.pieces.filter(p => !p.qa.watertight).length;
  const unsup = k2.pieces.filter(p => p.iz > 0 && p.botSockets < 1).length;
  const unsupComp = k2.pieces.filter(p => p.iz > 0 && p.components && p.components.some(c => c.botSockets < 1)).length;
  ok(badPieces === 0 && volPct >= 95 && volPct <= 105 && unsup === 0 && unsupComp === 0 && k2.interlockAudit.unresolved === 0,
    `Legalizuj Mode 2 (${mode} 1:48): pcs=${k2.totalPieces}, vol=${volPct.toFixed(1)}%, bad=${badPieces}, unsup=${unsup}, unsupComp=${unsupComp}, unresolved=${k2.interlockAudit.unresolved}`);
}

console.log(`QA H-40: PASS=${pass} FAIL=${fail}`);
process.exit(fail ? 1 : 0);
