// qa-h40.mjs — comprehensive numeric QA for H-40/16/A-120 (both 1937 open 80/180 portal & postwar PAO shaft + hinged steel hatch)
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
    const e1x = b[0] - a[0], e1y = b[1] - a[1], e1z = b[2] - a[2];
    const e2x = c[0] - a[0], e2y = c[1] - a[1], e2z = c[2] - a[2];
    const hx = dy * e2z, hy = -dx * e2z, hz = dx * e2y - dy * e2x;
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

function refVolMm3(spec, parts) {
  const s3 = spec.mmPerM ** 3;
  let v = 0;
  if (spec.opts.mode === 'exterior') {
    if (parts.exterior?.mesh) v += parts.exterior.mesh.verifyManifold().volume * s3;
  } else if (parts.sliceShell?.mesh) {
    v += parts.sliceShell.mesh.verifyManifold().volume * s3;
  } else {
    for (const k of ['korpus', 'strecha']) {
      if (parts[k]?.mesh) v += parts[k].mesh.verifyManifold().volume * s3;
    }
  }
  if (parts.poklop?.mesh) v += parts.poklop.mesh.verifyManifold().volume * s3;
  return v;
}

console.log('=== 1. H-40-A120 (1937 ORIGINAL: CONSTANT 80×180 GALLERY -> OPEN NORTH PORTAL) ===');
for (const mode of ['interior', 'exterior']) {
  const spec = computeLO37AtypSpec({ atypType: 'H-40-A120', provedeni: 'N', mode, scaleDenom: 87, details: { grassMound: false } });
  ok(spec.atypType === 'H-40-A120', `1937 spec.atypType ${mode}`);
  ok(spec.variant.id === 'H-40/16/A-120', `1937 variant id ${mode}`);
  ok(spec.stola && !spec.stola.isPao && Math.abs(spec.stola.voidW - 0.80) < 1e-6 && Math.abs(spec.stola.voidH - 1.80) < 1e-6, `1937 ${mode} SSOT stola 80/180`);

  const { parts } = buildLO37AtypModel(spec);
  ok(!parts.poklop, `1937 ${mode} has NO PAO poklop`);
  for (const [k, p] of Object.entries(parts)) {
    ok(p.qa.watertight && p.qa.boundaryEdges === 0 && p.qa.nonManifoldEdges === 0, `1937 ${mode} part ${k} watertight`);
    if (p.combinedQa) ok(p.combinedQa.watertight && p.combinedQa.boundaryEdges === 0 && p.combinedQa.nonManifoldEdges === 0, `1937 ${mode} part ${k} combined watertight`);
  }

  const mainMesh = mode === 'interior' ? parts.korpus.mesh : parts.exterior.mesh;
  const xs = mainMesh.verts.map(v => v[0]), ys = mainMesh.verts.map(v => v[1]);
  const chZs = parts.chodbi.mesh.verts.map(v => v[2]);
  const xmin = Math.min(...xs), xmax = Math.max(...xs), ymin = Math.min(...ys), chZMax = Math.max(...chZs);
  ok(ymin > -4.65 && ymin < -4.35, `1937 ${mode} stola rear wall y≈−4.49 (got ${ymin.toFixed(2)})`);
  ok(xmin < -3.15 && xmax > 4.35 && xmax < 4.60, `1937 ${mode} stola on right flank xmax≈4.47 (got ${xmax.toFixed(2)})`);
  ok(chZMax > 2.40 && chZMax <= 2.52, `1937 ${mode} gallery roof ends at z≈2.48 with no shaft/pipe (got ${chZMax.toFixed(2)})`);

  // Průchodnost všech 3 úseků štoly + otevřený severní portál u pravé střílny (z = 1,40 m)
  const zTest = 1.40;
  const h1 = mode === 'interior'
    ? rayHitsXY(mainMesh, 0.005, -3.10, zTest, 0, -1).filter(t => t < 0.75)
    : rayHitsXY(parts.chodbi.mesh, 0.005, -3.46, zTest, 0, -1).filter(t => t < 0.39);
  ok(h1.length === 0, `1937 ${mode} R238->seg1 open (hits=${h1.length})`);

  const h2 = rayHitsXY(mainMesh, -0.30, -3.85, zTest, 1, 0).filter(t => t < 2.15);
  ok(h2.length === 0, `1937 ${mode} seg1 (+X) open (hits=${h2.length})`);

  const d2x = 3.80 - 1.94, d2y = -2.55 - (-3.85), d2L = Math.hypot(d2x, d2y);
  const h3 = rayHitsXY(mainMesh, 1.94, -3.85, zTest, d2x / d2L, d2y / d2L).filter(t => t < d2L);
  ok(h3.length === 0, `1937 ${mode} seg2 diagonal open (hits=${h3.length})`);

  // 3. úsek míří rovně na sever skrz prostý otevřený portál (y = -2.55 ven za yNorthOut = -1.33 -> t < 1.50 m)
  const h4Comb = rayHitsXY(parts.chodbi.combinedMesh, 3.80, -2.55, zTest, 0, 1).filter(t => t < 1.50);
  const h4Main = rayHitsXY(mainMesh, 3.80, -2.55, zTest, 0, 1).filter(t => t < 1.50);
  ok(h4Comb.length === 0 && h4Main.length === 0, `1937 ${mode} open north 80×180 portal unobstructed (comb=${h4Comb.length}, main=${h4Main.length})`);

  // Žádná svislá šachta: svislý paprsek v (3.80, -1.95) musí narazit do plné stropnice štoly (z ≈ 2.34..2.48)
  const svRoof = verticalHitsZ(parts.chodbi.combinedMesh, 3.80, -1.95, 2.30, 2.60);
  ok(svRoof.length >= 1, `1937 ${mode} closed gallery roof overhead (hits=${svRoof.length})`);

  // Pravá střílna R245: 60° vějíř volný!
  const thrX = 2.459, thrY = -1.329;
  let fanBlocked = 0;
  for (let deg = 2; deg <= 58; deg += 4) {
    const rad = (deg * Math.PI) / 180;
    if (rayHitsXY(parts.chodbi.combinedMesh, thrX, thrY, 1.80, Math.cos(rad), Math.sin(rad)).length > 0) fanBlocked++;
  }
  ok(fanBlocked === 0, `1937 ${mode} right embrasure 60deg firing fan unobstructed (blockedRays=${fanBlocked})`);

  const svgs = [renderLO37AtypPlanSVG(spec), renderLO37AtypSection1SVG(spec), renderLO37AtypSection2SVG(spec)];
  ok(svgs[0].startsWith('<svg') && svgs[0].includes('ŠTOLA 80/180') && !svgs[0].includes('POKLOP'), `1937 ${mode} plan SVG shows stola without poklop`);
  ok(svgs[1].startsWith('<svg') && svgs[1].includes('80/180') && !svgs[1].includes('POKLOP PAO'), `1937 ${mode} sec1 SVG shows open stola`);
  ok(svgs[2].startsWith('<svg') && svgs[2].includes('80/180') && svgs[2].includes('H-40'), `1937 ${mode} sec2 SVG shows H-40 80/180`);
}

console.log('\n=== 2. H-40-A120-PAO (POSTWAR PAO: EXIT SHAFT + STEPPED SEAT + HINGED STEEL HATCH) ===');
for (const mode of ['interior', 'exterior']) {
  for (const hatchOpenDeg of [0, 55, 115]) {
    const spec = computeLO37AtypSpec({ atypType: 'H-40-A120-PAO', provedeni: 'N', mode, scaleDenom: 87, hatchOpenDeg, details: { grassMound: false } });
    ok(spec.atypType === 'H-40-A120-PAO' && spec.stola.isPao === true, `PAO ${mode} ${hatchOpenDeg}° spec`);
    const { parts } = buildLO37AtypModel(spec);
    ok(parts.poklop && parts.poklop.mesh && parts.poklop.assembledMesh, `PAO ${mode} ${hatchOpenDeg}° has parts.poklop`);

    for (const [k, p] of Object.entries(parts)) {
      ok(p.qa.watertight && p.qa.boundaryEdges === 0 && p.qa.nonManifoldEdges === 0, `PAO ${mode} ${hatchOpenDeg}° part ${k} watertight`);
      if (p.combinedQa) ok(p.combinedQa.watertight && p.combinedQa.boundaryEdges === 0 && p.combinedQa.nonManifoldEdges === 0, `PAO ${mode} ${hatchOpenDeg}° ${k} combined watertight`);
      if (p.assembledQa) ok(p.assembledQa.watertight && p.assembledQa.boundaryEdges === 0 && p.assembledQa.nonManifoldEdges === 0, `PAO ${mode} ${hatchOpenDeg}° ${k} assembled watertight`);
    }

    // Flat print orientation check for poklop.mesh (minZ === 0)
    const pMinZ = Math.min(...parts.poklop.mesh.verts.map(v => v[2]));
    ok(Math.abs(pMinZ) < 1e-4, `PAO ${mode} ${hatchOpenDeg}° poklop flat print mesh rests on Z=0 (minZ=${pMinZ.toFixed(5)})`);

    if (hatchOpenDeg === 0 || hatchOpenDeg === 115) {
      const mainMesh = mode === 'interior' ? parts.korpus.mesh : parts.exterior.mesh;
      const zmax = Math.max(...mainMesh.verts.map(v => v[2]));
      ok(zmax > 3.60 && zmax < 4.20, `PAO ${mode} ${hatchOpenDeg}° vent pipe top z≈3.92 (got ${zmax.toFixed(2)})`);

      // Open vertical shaft without hatch blocking concrete/chodbi
      const svShaft = verticalHitsZ(parts.chodbi.combinedMesh, 3.80, -1.95, 0.65, 3.50);
      ok(svShaft.length === 0, `PAO ${mode} ${hatchOpenDeg}° concrete shaft open vertically (hits=${svShaft.length})`);

      // Hatch cover vs open test on poklop.assembledMesh
      const svHatch = verticalHitsZ(parts.poklop.assembledMesh, 3.72, -1.95, 2.0, 3.80);
      if (hatchOpenDeg === 0) {
        ok(svHatch.length >= 2, `PAO ${mode} 0° closed hatch covers vertical shaft (hits=${svHatch.length})`);
      } else {
        ok(svHatch.length === 0, `PAO ${mode} 115° open hatch clears vertical shaft (hits=${svHatch.length})`);
      }

      // 60° firing fan clear of shaft & closed hatch
      const thrX = 2.459, thrY = -1.329;
      let fanBlocked = 0;
      for (let deg = 2; deg <= 58; deg += 4) {
        const rad = (deg * Math.PI) / 180;
        if (rayHitsXY(parts.chodbi.combinedMesh, thrX, thrY, 1.80, Math.cos(rad), Math.sin(rad)).length > 0) fanBlocked++;
        if (rayHitsXY(parts.poklop.assembledMesh, thrX, thrY, 1.80, Math.cos(rad), Math.sin(rad)).length > 0) fanBlocked++;
      }
      ok(fanBlocked === 0, `PAO ${mode} ${hatchOpenDeg}° right embrasure 60deg firing fan unobstructed (blocked=${fanBlocked})`);
    }
  }

  const specPao = computeLO37AtypSpec({ atypType: 'H-40-A120-PAO', provedeni: 'N', mode, scaleDenom: 87 });
  const svgsPao = [renderLO37AtypPlanSVG(specPao), renderLO37AtypSection1SVG(specPao), renderLO37AtypSection2SVG(specPao)];
  ok(svgsPao[0].includes('ŠACHTA+POKLOP') && svgsPao[0].includes('PAO'), `PAO ${mode} plan SVG shows ŠACHTA+POKLOP PAO`);
  ok(svgsPao[1].includes('POKLOP PAO') && svgsPao[1].includes('H-40'), `PAO ${mode} sec1 SVG shows POKLOP PAO`);
  ok(svgsPao[2].includes('80/180') && svgsPao[2].includes('H-40'), `PAO ${mode} sec2 SVG shows 80/180`);
}

console.log('\n=== 3. LEČALIZUJ! MODE 1 & MODE 2 AT 1:48 FOR BOTH VARIANTS ===');
for (const atypType of ['H-40-A120', 'H-40-A120-PAO']) {
  for (const mode of ['interior', 'exterior']) {
    const spec48 = computeLO37AtypSpec({ atypType, provedeni: 'N', mode, scaleDenom: 48 });
    const built48 = buildLO37AtypModel(spec48);

    const k1 = legalizeModel(spec48, built48.parts);
    ok(k1.totalBricks > 200 && k1.interlockAudit.zeroConn === 0, `Lečalizuj Mode 1 (${atypType} ${mode} 1:48): bricks=${k1.totalBricks}, zeroConn=${k1.interlockAudit.zeroConn}`);

    const origVol = refVolMm3(spec48, built48.parts);
    const k2 = sliceModelIntoLegoPieces(spec48, built48.parts);
    const sliceVol = k2.pieces.reduce((a, p) => a + p.qa.volume, 0);
    const volPct = (sliceVol / origVol) * 100;
    const badPieces = k2.pieces.filter(p => !p.qa.watertight).length;
    const a = k2.interlockAudit;
    const hasHatch = k2.pieces.some(p => p.role === 'hatch' && p.code === 'PK01' && p.qa.watertight);
    const hatchOk = atypType === 'H-40-A120-PAO' ? hasHatch : !hasHatch;
    const structCount = k2.pieces.filter(p => p.role !== 'periscope' && p.role !== 'hatch').length;
    ok(badPieces === 0 && volPct >= 95 && volPct <= 105 && a.zeroConn === 0 && a.unmatedCovered === 0 && hatchOk && k2.coneLogosPlaced === structCount,
      `Lečalizuj Mode 2 (${atypType} ${mode} 1:48): pcs=${k2.totalPieces}, logos=${k2.coneLogosPlaced}/${structCount}, vol=${volPct.toFixed(1)}%, bad=${badPieces}, zero=${a.zeroConn}, unm=${a.unmatedCovered}, hatchOk=${hatchOk}`);
  }
}

console.log(`QA H-40: PASS=${pass} FAIL=${fail}`);
process.exit(fail ? 1 : 0);
