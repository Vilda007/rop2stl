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
let total = 0;
const slopeCases = [
  ['rovny', 'flat'],
  ['lomeny_levy', 'flat'],
  ['lomeny_levy', 'stepped'],
  ['lomeny_pravy', 'flat'],
  ['lomeny_pravy', 'stepped'],
];
for (const [slopeMode, baseMode] of slopeCases) {
  for (const row of VARIANTY_A) {
    for (const provedeni of ['N', 'Z']) {
      for (const mode of ['exterior', 'interior']) {
        total++;
        const spec = computeA180Spec({
          provedeni, mode, scaleDenom: 87, angleDeg: row.angleDeg, slopeMode, baseMode,
          details: { embrasureSteps: true, grenadeChute: true, periscopes: true, roofCurb: true, roofPins: true, grassMound: true, earthMound: true, doorsGrille: mode === 'interior' },
          equipment: { tables: mode === 'interior', ventilator: mode === 'interior', lining: mode === 'interior', crates: mode === 'interior', crew: mode === 'interior' },
        });
        const { parts } = buildA180Model(spec);
        let ok = true;
        const bad = [];
        for (const [k, p] of Object.entries(parts)) {
          if (p.qa && !p.qa.watertight) { ok = false; bad.push(`${k}(b=${p.qa.boundaryEdges},nm=${p.qa.nonManifoldEdges},v=${p.qa.volume?.toFixed(2)})`); }
          if (p.combinedQa && !p.combinedQa.watertight) { ok = false; bad.push(`${k}.combined(b=${p.combinedQa.boundaryEdges},nm=${p.combinedQa.nonManifoldEdges})`); }
          if (p.assembledQa && !p.assembledQa.watertight) { ok = false; bad.push(`${k}.asm(b=${p.assembledQa.boundaryEdges},nm=${p.assembledQa.nonManifoldEdges})`); }
        }
        const mainMesh = parts.exterior ? parts.exterior.mesh : parts.korpus.mesh;
        let xMin = Infinity, xMax = -Infinity, zMin = Infinity, zMax = -Infinity;
        let zMinUpperHalf = Infinity;
        for (const v of mainMesh.verts) {
          if (v[0] < xMin) xMin = v[0]; if (v[0] > xMax) xMax = v[0];
          if (v[2] < zMin) zMin = v[2]; if (v[2] > zMax) zMax = v[2];
          if (slopeMode === 'lomeny_levy' && v[0] > 0.5 && v[2] < zMinUpperHalf) zMinUpperHalf = v[2];
          if (slopeMode === 'lomeny_pravy' && v[0] < -0.5 && v[2] < zMinUpperHalf) zMinUpperHalf = v[2];
        }
        const wActual = xMax - xMin;
        const wExp = provedeni === 'Z' ? row.faceWidthZM : row.faceWidthM;
        if (Math.abs(wActual - wExp) > 0.04) {
          ok = false; bad.push(`width ${wActual.toFixed(2)} != ${wExp.toFixed(2)}`);
        }
        if (Math.abs(zMin) > 1e-4) {
          ok = false; bad.push(`zMin=${zMin.toFixed(3)} != 0`);
        }
        // Check stepped vs flat foundation under upper firing chamber!
        const sl = spec.variant.slope;
        if (sl.isLomeny) {
          if (sl.steppedBase && zMinUpperHalf < 0.99) {
            ok = false; bad.push(`steppedBase upperZMin=${zMinUpperHalf.toFixed(2)} < 0.99`);
          }
          if (!sl.steppedBase && zMinUpperHalf > 0.02) {
            ok = false; bad.push(`flatBase upperZMin=${zMinUpperHalf.toFixed(2)} > 0.02`);
          }
          if (mode === 'exterior') {
            const zExp = spec.dimsM.hTotal + sl.dropM;
            if (zMax < zExp) { ok = false; bad.push(`zMax=${zMax.toFixed(2)} < ${zExp.toFixed(2)}`); }
          }
        }
        // 3D raycast pass-through along BOTH angled firing axes at their EXACT stepped elevations!
        if (mode === 'interior') {
          const { left, right } = spec.variant.wings;
          const zBase = spec.dimsM.zEmbrAxis;
          const zL = slopeMode === 'lomeny_pravy' ? zBase + 1.00 : zBase;
          const zR = slopeMode === 'lomeny_levy'  ? zBase + 1.00 : zBase;
          for (const [name, wg, zA] of [['L', left, zL], ['R', right, zR]]) {
            const orig = [wg.embrInXY[0] - 0.15 * wg.u[0], wg.embrInXY[1] - 0.15 * wg.u[1], zA];
            const hits = raycastMesh(parts.korpus.mesh, orig, [wg.u[0], wg.u[1], 0]);
            if (hits.length !== 0) {
              ok = false; bad.push(`ray_${name}(z=${zA.toFixed(2)})_hits=${hits.length}(${hits.slice(0,2).map(h=>h.toFixed(2)).join(',')})`);
            }
          }
          // Regression check: lomený (ll/lp) MUST have 100% flat horizontal lower & upper chamber floors (0 sloped floor triangles inside room!)
          if (sl.isLomeny) {
            const poly = spec.roomPolyCCW;
            const inRoom = (px, py) => {
              let inside = false;
              for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
                const xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
                if (((yi > py) !== (yj > py)) && (px < ((xj - xi) * (py - yi)) / (yj - yi) + xi)) inside = !inside;
              }
              return inside;
            };
            let slopedFloorTris = 0;
            const km = parts.korpus.mesh;
            for (const [ia, ib, ic] of km.faces) {
              const a = km.verts[ia], b = km.verts[ib], c = km.verts[ic];
              const avgX = (a[0] + b[0] + c[0]) / 3, avgY = (a[1] + b[1] + c[1]) / 3;
              const minZ = Math.min(a[2], b[2], c[2]), maxZ = Math.max(a[2], b[2], c[2]);
              if (minZ < 0.45 || maxZ > 1.55 || !inRoom(avgX, avgY)) continue;
              const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
              const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
              const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
              const len = Math.hypot(nx, ny, nz);
              if (len > 1e-9 && (nz / len) > 0.3 && (nz / len) < 0.999) slopedFloorTris++;
            }
            if (slopedFloorTris > 0) {
              ok = false; bad.push(`slopedFloorTris=${slopedFloorTris}`);
            }
            if (!parts.sliceShell || !parts.sliceShell.qa.watertight) {
              ok = false; bad.push(`sliceShell_not_wt`);
            }
          }
        }
        if (!ok) {
          fails++;
          console.log(`FAIL ${slopeMode.padEnd(12)} ${baseMode.padEnd(7)} ${row.id}-${provedeni} ${mode.padEnd(8)} [${bad.join('; ')}]`);
        }
      }
    }
  }
}
console.log(fails === 0 ? `ALL ${total} A-XXX CONFIGURATIONS (rovný + lomený ll/lp × jednotný/stupňovitý základ) PASS ✓` : `FAILED: ${fails}/${total}`);
process.exit(fails === 0 ? 0 : 1);
