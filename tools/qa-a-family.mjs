import { computeA180Spec, VARIANTY_A } from '../web/js/geometry/lo37-a.js';
import { buildA180Model } from '../web/js/mesh/a180-builder.js';

function raycastMesh(meshBuilder, origin, dir) {
  const [ox, oy, oz] = origin;
  const len = Math.hypot(dir[0], dir[1], dir[2]);
  const dx = dir[0] / len, dy = dir[1] / len, dz = dir[2] / len;
  const hits = [];
  const EPS = 1e-8;
  for (const [i0, i1, i2] of meshBuilder.faces) {
    const a = meshBuilder.verts[i0], b = meshBuilder.verts[i1], c = meshBuilder.verts[i2];
    const e1x = b[0]-a[0], e1y = b[1]-a[1], e1z = b[2]-a[2];
    const e2x = c[0]-a[0], e2y = c[1]-a[1], e2z = c[2]-a[2];
    const px = dy*e2z - dz*e2y, py = dz*e2x - dx*e2z, pz = dx*e2y - dy*e2x;
    const det = e1x*px + e1y*py + e1z*pz;
    if (Math.abs(det) < EPS) continue;
    const inv = 1 / det;
    const tx = ox-a[0], ty = oy-a[1], tz = oz-a[2];
    const u = (tx*px + ty*py + tz*pz) * inv;
    if (u < 0 || u > 1) continue;
    const qx = ty*e1z - tz*e1y, qy = tz*e1x - tx*e1z, qz = tx*e1y - ty*e1x;
    const v = (dx*qx + dy*qy + dz*qz) * inv;
    if (v < 0 || u + v > 1) continue;
    const t = (e2x*qx + e2y*qy + e2z*qz) * inv;
    if (t > EPS) hits.push(t);
  }
  return hits.sort((x, y) => x - y);
}

let fails = 0;
for (const row of VARIANTY_A) {
  for (const provedeni of ['N', 'Z']) {
    for (const mode of ['exterior', 'interior']) {
      const spec = computeA180Spec({
        provedeni, mode, scaleDenom: 87, angleDeg: row.angleDeg,
        details: { embrasureSteps: true, grenadeChute: true, periscopes: true, roofCurb: true, roofPins: true, grassMound: true, earthMound: true, doorsGrille: mode === 'interior' },
        equipment: { tables: mode === 'interior', ventilator: mode === 'interior', lining: mode === 'interior', crates: mode === 'interior', crew: mode === 'interior' },
      });
      const { parts } = buildA180Model(spec);
      let ok = true;
      const bad = [];
      for (const [k, p] of Object.entries(parts)) {
        if (p.qa && !p.qa.watertight) { ok = false; bad.push(`${k}(b=${p.qa.boundaryEdges},nm=${p.qa.nonManifoldEdges},v=${p.qa.volume?.toFixed(2)})`); }
        if (p.combinedQa && !p.combinedQa.watertight) { ok = false; bad.push(`${k}.combined(b=${p.combinedQa.boundaryEdges},nm=${p.combinedQa.nonManifoldEdges})`); }
      }
      // Measure X width of outer korpus/exterior
      const mainMesh = parts.exterior ? parts.exterior.mesh : parts.korpus.mesh;
      let xMin = Infinity, xMax = -Infinity, yMin = Infinity, yMax = -Infinity;
      for (const v of mainMesh.verts) {
        if (v[0] < xMin) xMin = v[0]; if (v[0] > xMax) xMax = v[0];
        if (v[1] < yMin) yMin = v[1]; if (v[1] > yMax) yMax = v[1];
      }
      const wActual = xMax - xMin;
      const wExp = provedeni === 'Z' ? row.faceWidthZM : row.faceWidthM;
      if (Math.abs(wActual - wExp) > 0.04) {
        ok = false; bad.push(`width ${wActual.toFixed(2)} != ${wExp.toFixed(2)}`);
      }
      // 3D raycast pass-through along BOTH angled firing axes on interior korpus!
      if (mode === 'interior') {
        const { left, right } = spec.variant.wings;
        const zA = spec.dimsM.zEmbrAxis;
        for (const [name, wg] of [['L', left], ['R', right]]) {
          const orig = [wg.embrInXY[0] - 0.15 * wg.u[0], wg.embrInXY[1] - 0.15 * wg.u[1], zA];
          const hits = raycastMesh(parts.korpus.mesh, orig, [wg.u[0], wg.u[1], 0]);
          if (hits.length !== 0) {
            ok = false; bad.push(`ray_${name}_hits=${hits.length}(${hits.slice(0,3).map(h=>h.toFixed(2)).join(',')})`);
          }
        }
      }
      const status = ok ? 'PASS' : `FAIL [${bad.join('; ')}]`;
      if (!ok) fails++;
      console.log(`${row.id}-${provedeni} ${mode.padEnd(8)} W=${wActual.toFixed(2)}m (exp ${wExp.toFixed(2)}) D=${(yMax-yMin).toFixed(2)}m  -> ${status}`);
    }
  }
}
console.log(fails === 0 ? '\nALL 24 A-XXX CONFIGURATIONS PASS ✓' : `\nFAILED: ${fails}`);
process.exit(fails === 0 ? 0 : 1);
