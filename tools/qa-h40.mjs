// qa-h40.mjs — numeric QA for H-40/16/A-120 (chodbička + protiatomová šachta)
import { computeLO37AtypSpec, buildLO37AtypModel, renderLO37AtypPlanSVG, renderLO37AtypSection1SVG, renderLO37AtypSection2SVG } from '../web/js/engines/lo37-atyp.js';

let pass = 0, fail = 0;
const ok = (cond, label) => { if (cond) { pass++; } else { fail++; console.log('FAIL:', label); } };

function crossYv(mesh, x, z, yBand) {
  const t = [];
  for (const f of mesh.faces) {
    const a = mesh.verts[f[0]], b = mesh.verts[f[1]], c = mesh.verts[f[2]];
    const p = [a, b, c].sort((u, v) => u[2] - v[2]);
    if (p[0][2] === p[2][2]) continue;
    if (z < p[0][2] || z > p[2][2]) continue;
    const pts = [];
    for (let i = 0; i < 3; i++) {
      const q = p[i], r = p[(i + 1) % 3];
      if ((q[2] - z) * (r[2] - z) < 0 || (q[2] === z && q !== r)) {
        const dz = r[2] - q[2];
        const u = Math.abs(dz) < 1e-12 ? 0 : (z - q[2]) / dz;
        pts.push([q[0] + u * (r[0] - q[0]), q[1] + u * (r[1] - q[1])]);
      }
    }
    if (pts.length !== 2) continue;
    const x0 = Math.min(pts[0][0], pts[1][0]), x1 = Math.max(pts[0][0], pts[1][0]);
    if (x <= x0 || x >= x1) continue;
    const pa = pts[0][0] <= pts[1][0] ? pts[0] : pts[1];
    const pb = pts[0][0] <= pts[1][0] ? pts[1] : pts[0];
    const u = (x - pa[0]) / (pb[0] - pa[0]);
    const y = pa[1] + u * (pb[1] - pa[1]);
    if (y >= yBand[0] && y <= yBand[1]) t.push(y);
  }
  t.sort((A, B) => A - B);
  return t.length;
}

for (const mode of ['interior']) {
  const spec = computeLO37AtypSpec({ atypType: 'H-40-A120', provedeni: 'N', mode, scaleDenom: 87, details: { grassMound: false } });
  ok(spec.atypType === 'H-40-A120', 'spec.atypType ' + mode);
  ok(spec.variant.id === 'H-40/16/A-120', 'variant id ' + mode);
  const { parts } = buildLO37AtypModel(spec);
  for (const [k, p] of Object.entries(parts)) {
    ok(p.qa.watertight && p.qa.boundaryEdges === 0 && p.qa.nonManifoldEdges === 0, `${mode} part ${k} watertight`);
    if (p.combinedQa) ok(p.combinedQa.watertight, `${mode} part ${k} combined watertight`);
  }
  const K = parts.korpus.mesh;
  const ys = K.verts.map(v => v[1]);
  const ymin = Math.min(...ys), zmax = Math.max(...K.verts.map(v => v[2]));
  ok(ymin < -8.2 && ymin > -8.5, `${mode} shaft back wall y≈−8.35 (got ${ymin.toFixed(2)})`);
  // pasáž: v ose trasy (x 0, z 1,2) nesmí být žádný překřížený objem v pásu tunelu −6,5..−3,0
  const blocked = crossYv(K, 0.005, 1.2, [-6.45, -3.0]);
  ok(blocked === 0, `${mode} corridor passage open (crossings in tunnel band = ${blocked})`);
  const sv = crossYv(K, 0.005, 2.05, [-7.95, -6.75]);
  ok(sv === 0, `${mode} shaft void open at z 2.05 (crossings = ${sv})`);
  const metalSub = (parts.chodbi.submeshes || []).find(x => x.key === 'metal');
  const mz = metalSub ? Math.max(...Array.from(metalSub.positionsMm).filter((_, i) => i % 3 === 2)) / spec.mmPerM : 0;
  ok(mz > 3.6 && mz < 4.4, `${mode} metal sub includes vent pipe top z≈3.9 (got ${mz.toFixed(2)} m)`);
  const comb = parts.chodbi.combinedMesh || parts.chodbi.mesh;
  const combZmax = Math.max(...comb.verts.map(v => v[2]));
  ok(combZmax > 3.6 && combZmax < 4.4, `${mode} chodbi combined reaches pipe top (got ${combZmax.toFixed(2)})`);
  ok(combZmax > 3.6 && combZmax < 4.4, `${mode} vent pipe top via combined (got ${combZmax.toFixed(2)})`);
  // plán/rezy
  const svgs = [renderLO37AtypPlanSVG(spec), renderLO37AtypSection1SVG(spec), renderLO37AtypSection2SVG(spec)];
  for (let i = 0; i < 3; i++) ok(svgs[i].startsWith('<svg') && svgs[i].includes('H-40'), `${mode} svg${i}`);
}

console.log(`QA H-40: PASS=${pass} FAIL=${fail}`);
process.exit(fail ? 1 : 0);
