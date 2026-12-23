#!/usr/bin/env node
// qa-mound-geometry.mjs — Comprehensive 3D QA for roof turf (`parts.grass`), frontal/side
// earth embankments (`parts.mound`), seamless `grass <-> mound` continuity, and organic
// 3D turf texture (`details.moundTexture`) across ALL 10 ŘOP2STL fortification engines:
//   1. 100% watertight 2-manifold (`boundaryEdges === 0`, `nonManifoldEdges === 0`, `volume > 0`)
//      across all 4 `(grassMound, earthMound)` state combos AND `moundTexture: false/true`.
//   2. Exact 3D Manifold CSG zero-collision (`<= 0.05 mm³` overlap):
//      - `grass` vs `strecha` / `korpus` / `horniPatro`
//      - `mound` vs `korpus` / `horniPatro` / `strecha`
//      - `grass` vs `mound` (seamless meeting without overlapping solids)
//   3. Zero-gap proximity & state-dependent continuity:
//      - `mound` hugs concrete outer walls (min 3D vertex-to-concrete distance tight, never detached)
//      - When both `grassMound` & `earthMound` are ON, `mound` rises smoothly to meet `grass`
//        with tight seam proximity (no floating gap between roof turf and frontal glacis)
//      - Flat print-bed bottom (`minZ` preserved strictly flat even with `moundTexture: true`)
//   4. Dense 3D Möller–Trumbore firing-arc ray-fan check:
//      - Casts 3D rays across every embrasure's horizontal firing sector × downward elevations
//        (0°, -3°, -6°) and asserts ZERO hits on `parts.mound` and `parts.grass`!

import { ENGINE_REGISTRY } from '../web/js/engines/registry.js';
import { TO_KONKRETNI_SWITCHERS } from '../web/js/engines/to-konkretni.js';
import { loadManifold, createCsgScope, mbToManifold } from '../web/js/mesh/csg-manifold.js';

const wasm = await loadManifold();

let passed = 0;
let failed = 0;

function check(cond, msg) {
  if (cond) {
    passed++;
  } else {
    failed++;
    console.error(`  ✗ FAIL: ${msg}`);
  }
}

function bboxesOverlap(a, b, pad = 1e-4) {
  if (!a || !b) return false;
  return (
    a.min[0] <= b.max[0] + pad && a.max[0] + pad >= b.min[0] &&
    a.min[1] <= b.max[1] + pad && a.max[1] + pad >= b.min[1] &&
    a.min[2] <= b.max[2] + pad && a.max[2] + pad >= b.min[2]
  );
}

// Fast Möller–Trumbore ray-triangle hit test (returns true if ANY triangle hit with t in [tMin, tMax])
function rayHitsMesh(mb, origin, dir, tMin = 0.06, tMax = 25.0) {
  if (!mb || !mb.faces || !mb.faces.length) return false;
  const [ox, oy, oz] = origin;
  const len = Math.hypot(dir[0], dir[1], dir[2]) || 1;
  const dx = dir[0] / len, dy = dir[1] / len, dz = dir[2] / len;
  const verts = mb.verts;
  const EPS = 1e-8;
  for (let fi = 0; fi < mb.faces.length; fi++) {
    const [i0, i1, i2] = mb.faces[fi];
    const v0 = verts[i0], v1 = verts[i1], v2 = verts[i2];
    const e1x = v1[0] - v0[0], e1y = v1[1] - v0[1], e1z = v1[2] - v0[2];
    const e2x = v2[0] - v0[0], e2y = v2[1] - v0[1], e2z = v2[2] - v0[2];
    const px = dy * e2z - dz * e2y;
    const py = dz * e2x - dx * e2z;
    const pz = dx * e2y - dy * e2x;
    const det = e1x * px + e1y * py + e1z * pz;
    if (det > -EPS && det < EPS) continue;
    const inv = 1.0 / det;
    const tx = ox - v0[0], ty = oy - v0[1], tz = oz - v0[2];
    const u = (tx * px + ty * py + tz * pz) * inv;
    if (u < -1e-6 || u > 1 + 1e-6) continue;
    const qx = ty * e1z - tz * e1y;
    const qy = tz * e1x - tx * e1z;
    const qz = tx * e1y - ty * e1x;
    const v = (dx * qx + dy * qy + dz * qz) * inv;
    if (v < -1e-6 || u + v > 1 + 1e-6) continue;
    const t = (e2x * qx + e2y * qy + e2z * qz) * inv;
    if (t >= tMin && t <= tMax) return true;
  }
  return false;
}

// Extract canonical firing embrasure ray specs [{ label, origin: [x,y,z], dirXY: [dx,dy], halfDeg }]
function extractEmbrasureRays(engineId, spec) {
  const rays = [];
  if (engineId === 'lo37-a' || (engineId === 'lo37-atyp' && spec.embrasures && spec.embrasures.left)) {
    const zSill = (spec.dimsM?.hFloor ?? 0.30) + 1.25;
    for (const side of ['left', 'right']) {
      const em = spec.embrasures?.[side];
      if (!em || !em.outerCenter || !em.fireDir) continue;
      rays.push({ label: side, origin: [em.outerCenter[0], em.outerCenter[1], zSill], dirXY: em.fireDir, halfDeg: 28 });
    }
  } else if (Array.isArray(spec.embrasures)) {
    for (let i = 0; i < spec.embrasures.length; i++) {
      const em = spec.embrasures[i];
      const outXY = em.outXY || em.outerXY || em.outerCenter || em.pos;
      const fireDir = em.fireDir || em.dir;
      if (!outXY || !fireDir) continue;
      const z = em.z ?? em.zMid ?? ((spec.dimsM?.hFloor ?? 0.30) + 1.25);
      const halfDeg = em.halfAngleDeg ?? (spec.atypType === 'C-180' ? 80 : (engineId.startsWith('to-') ? 20 : 28));
      rays.push({ label: em.label || `S${i + 1}`, origin: [outXY[0], outXY[1], z], dirXY: fireDir, halfDeg });
    }
  }
  return rays;
}

function checkFiringArcsClear(tag, engineId, spec, parts) {
  const rays = extractEmbrasureRays(engineId, spec);
  const targets = [
    ['mound', parts.mound?.mesh],
    ['grass', parts.grass?.mesh],
  ].filter(([, m]) => m && m.faces && m.faces.length);
  if (!rays.length || !targets.length) return;

  const isC180 = spec.atypType === 'C-180';
  const elevDegs = isC180 ? [0, -2] : [0, -3, -6];

  for (const r of rays) {
    const baseAng = Math.atan2(r.dirXY[1], r.dirXY[0]);
    const steps = Math.max(4, Math.round(r.halfDeg / 5));
    let hitInfo = null;
    outerLoop:
    for (let s = -steps; s <= steps; s++) {
      const az = baseAng + ((r.halfDeg * s) / steps) * (Math.PI / 180);
      const cx = Math.cos(az), sy = Math.sin(az);
      for (const elDeg of elevDegs) {
        const el = elDeg * (Math.PI / 180);
        const dir = [cx * Math.cos(el), sy * Math.cos(el), Math.sin(el)];
        const orig = [r.origin[0] + cx * 0.08, r.origin[1] + sy * 0.08, r.origin[2]];
        for (const [partName, mb] of targets) {
          if (rayHitsMesh(mb, orig, dir, 0.04, 24.0)) {
            hitInfo = `${partName} hit by ${r.label} at az=${((r.halfDeg * s) / steps).toFixed(1)}° el=${elDeg}°`;
            break outerLoop;
          }
        }
      }
    }
    check(!hitInfo, `${tag}: palebný vějíř ${r.label} volný (${hitInfo || '0 zásahů'})`);
  }
}

// Minimum 3D distance between sampled vertices of mesh A and mesh B (tight contact check)
function minVertDist3D(mbA, mbB, maxSample = 500) {
  if (!mbA?.verts?.length || !mbB?.verts?.length) return Infinity;
  const sA = Math.max(1, Math.floor(mbA.verts.length / maxSample));
  const sB = Math.max(1, Math.floor(mbB.verts.length / maxSample));
  let best2 = Infinity;
  for (let i = 0; i < mbA.verts.length; i += sA) {
    const a = mbA.verts[i];
    for (let j = 0; j < mbB.verts.length; j += sB) {
      const b = mbB.verts[j];
      const d2 = (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
      if (d2 < best2) best2 = d2;
    }
  }
  return Math.sqrt(best2);
}

function maxVertDelta(mbA, mbB) {
  if (!mbA?.verts?.length || !mbB?.verts?.length) return 0;
  if (mbA.verts.length !== mbB.verts.length) return 1;
  let maxD = 0;
  for (let i = 0; i < mbA.verts.length; i++) {
    const a = mbA.verts[i], b = mbB.verts[i];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    if (d > maxD) maxD = d;
  }
  return maxD;
}

function runEngineCase(label, engineId, baseOpts, opts = {}) {
  const { expectGrass = true, expectMound = true, fullCombos = false } = opts;
  const eng = ENGINE_REGISTRY[engineId];

  const configs = fullCombos
    ? [
        { tag: 'grassOnly', grassMound: true, earthMound: false, moundTexture: false },
        { tag: 'moundOnly', grassMound: false, earthMound: true, moundTexture: false },
        { tag: 'both',      grassMound: true, earthMound: true, moundTexture: false },
        { tag: 'both+tex',  grassMound: true, earthMound: true, moundTexture: true },
      ]
    : [
        { tag: 'both',      grassMound: true, earthMound: true, moundTexture: false },
        { tag: 'both+tex',  grassMound: true, earthMound: true, moundTexture: true },
      ];

  let zMaxMoundOnly = null;
  let zMaxMoundBoth = null;
  let plainGrassMb = null, texGrassMb = null;
  let plainMoundMb = null, texMoundMb = null;
  let minZPlainM = null, minZTexM = null;

  for (const c of configs) {
    const tag = `${label}[${c.tag}]`;
    const spec = eng.computeSpec({
      ...baseOpts,
      details: { ...(baseOpts.details || {}), grassMound: c.grassMound, earthMound: c.earthMound, moundTexture: c.moundTexture },
    });
    const res = eng.buildModel(spec);
    const parts = res.parts || {};
    const g = parts.grass;
    const m = parts.mound;
    const mmPerM = spec.mmPerM || 10;

    // Cache Manifold instances once per build with AABB pre-filtering
    const scope = createCsgScope();
    const mfCache = new Map();
    const getMf = (key, part) => {
      if (!part?.mesh?.faces?.length) return null;
      if (!mfCache.has(key)) mfCache.set(key, mbToManifold(wasm, part.mesh, mmPerM, scope));
      return mfCache.get(key);
    };
    const ovMm3 = (kA, pA, kB, pB) => {
      if (!pA?.mesh?.faces?.length || !pB?.mesh?.faces?.length) return 0;
      if (!bboxesOverlap(pA.qa?.bbox, pB.qa?.bbox)) return 0;
      const mA = getMf(kA, pA), mB = getMf(kB, pB);
      if (!mA || !mB) return 0;
      const inter = mA.intersect(mB);
      const vol = inter.volume();
      inter.delete();
      return vol;
    };

    try {
      if (c.grassMound && expectGrass) {
        check(Boolean(g && g.mesh && g.mesh.faces.length > 0), `${tag}: parts.grass existuje`);
        if (g) {
          check(g.qa.watertight && g.qa.boundaryEdges === 0 && g.qa.nonManifoldEdges === 0 && g.qa.volume > 0,
            `${tag}: grass vodotěsný (b=${g.qa.boundaryEdges} n=${g.qa.nonManifoldEdges} V=${g.qa.volume.toFixed(3)})`);
          const ovGS = ovMm3('g', g, 's', parts.strecha);
          const ovGK = ovMm3('g', g, 'k', parts.korpus);
          const ovGH = ovMm3('g', g, 'h', parts.horniPatro);
          check(ovGS <= 0.05 && ovGK <= 0.05 && ovGH <= 0.05,
            `${tag}: grass 0 kolizí s betonem (GS=${ovGS.toFixed(2)} GK=${ovGK.toFixed(2)} GH=${ovGH.toFixed(2)} mm³)`);
          if (c.tag === 'both') plainGrassMb = g.mesh;
          if (c.tag === 'both+tex') texGrassMb = g.mesh;
        }
      }

      if (c.earthMound && expectMound) {
        check(Boolean(m && m.mesh && m.mesh.faces.length > 0), `${tag}: parts.mound existuje`);
        if (m) {
          check(m.qa.watertight && m.qa.boundaryEdges === 0 && m.qa.nonManifoldEdges === 0 && m.qa.volume > 0,
            `${tag}: mound vodotěsný (b=${m.qa.boundaryEdges} n=${m.qa.nonManifoldEdges} V=${m.qa.volume.toFixed(3)})`);
          const ovMK = ovMm3('m', m, 'k', parts.korpus);
          const ovMH = ovMm3('m', m, 'h', parts.horniPatro);
          const ovMS = ovMm3('m', m, 's', parts.strecha);
          check(ovMK <= 0.05 && ovMH <= 0.05 && ovMS <= 0.05,
            `${tag}: mound 0 kolizí s betonem (MK=${ovMK.toFixed(2)} MH=${ovMH.toFixed(2)} MS=${ovMS.toFixed(2)} mm³)`);

          const refBody = parts.horniPatro?.mesh || parts.korpus?.mesh;
          if (refBody) {
            const dConcrete = minVertDist3D(m.mesh, refBody, 450);
            check(dConcrete <= 0.65, `${tag}: mound přiléhá k betonu (minVertDist=${dConcrete.toFixed(3)} m)`);
          }

          if (c.tag === 'moundOnly') zMaxMoundOnly = m.qa.bbox.max[2];
          if (c.tag === 'both') {
            zMaxMoundBoth = m.qa.bbox.max[2];
            plainMoundMb = m.mesh;
            minZPlainM = m.qa.bbox.min[2];
          }
          if (c.tag === 'both+tex') {
            texMoundMb = m.mesh;
            minZTexM = m.qa.bbox.min[2];
          }
        }
      }

      if (c.grassMound && c.earthMound && g && m) {
        const ovGM = ovMm3('g', g, 'm', m);
        check(ovGM <= 0.05, `${tag}: grass <-> mound 0 kolizí (GM=${ovGM.toFixed(2)} mm³)`);
        if (spec.atypType !== 'C-180') {
          const dGM = minVertDist3D(g.mesh, m.mesh, 450);
          check(dGM <= 0.88, `${tag}: grass <-> mound navazují (minVertDist=${dGM.toFixed(3)} m)`);
        }
      }
    } finally {
      scope.dispose();
    }

    if (c.tag === 'both+tex' || c.tag === 'moundOnly') {
      checkFiringArcsClear(tag, engineId, spec, parts);
    }
  }

  if (expectMound && plainMoundMb && texMoundMb) {
    const changed = texMoundMb.faces.length > plainMoundMb.faces.length || maxVertDelta(plainMoundMb, texMoundMb) > 0.005;
    check(changed, `${label}: moundTexture mění povrch náspu (${plainMoundMb.faces.length} -> ${texMoundMb.faces.length} tri)`);
    check(Math.abs(minZTexM - minZPlainM) < 1e-4, `${label}: moundTexture drží plochou základnu Z=${minZPlainM.toFixed(3)} m`);
  }
  if (expectGrass && plainGrassMb && texGrassMb) {
    const dG = maxVertDelta(plainGrassMb, texGrassMb);
    const changed = texGrassMb.faces.length > plainGrassMb.faces.length || dG > 0.005;
    check(changed, `${label}: moundTexture mění povrch trávníku (${plainGrassMb.faces.length} -> ${texGrassMb.faces.length} tri, dV=${dG.toFixed(3)} m)`);
  }
  if (fullCombos && zMaxMoundOnly !== null && zMaxMoundBoth !== null) {
    check(zMaxMoundBoth >= zMaxMoundOnly - 1e-3,
      `${label}: mound+grass navazuje výše/plynule (${zMaxMoundOnly.toFixed(2)} -> ${zMaxMoundBoth.toFixed(2)} m)`);
  }
}

const t0 = Date.now();
console.log('=== QA MOUND GEOMETRY, SEAM CONTINUITY, FIRING ARCS & TEXTURE (ALL 10 ENGINES) ===\n');

console.log('[1/10] LO vz. 37 typ A (A-120, A-180, A-220, N/Z, rovny/ll/lp)...');
runEngineCase('lo37-a:A-180-N', 'lo37-a', { variant: 'A-180', provedeni: 'N', scaleDenom: 72 }, { fullCombos: true });
runEngineCase('lo37-a:A-120-N', 'lo37-a', { variant: 'A-120', provedeni: 'N', scaleDenom: 72 });
runEngineCase('lo37-a:A-220-Z', 'lo37-a', { variant: 'A-220', provedeni: 'Z', scaleDenom: 72 });
runEngineCase('lo37-a:A-180-ll', 'lo37-a', { variant: 'A-180', provedeni: 'N', slopeMode: 'lomeny_levy', scaleDenom: 72 });
runEngineCase('lo37-a:A-180-lp', 'lo37-a', { variant: 'A-180', provedeni: 'N', slopeMode: 'lomeny_pravy', scaleDenom: 72 });

console.log('[2/10] LO vz. 37 typ B (B1/B2 × 80/90/100 × N/Z)...');
runEngineCase('lo37-b:B1-90-N',  'lo37-b', { side: 'B1', bAngle: 90,  provedeni: 'N', scaleDenom: 72 }, { fullCombos: true });
runEngineCase('lo37-b:B2-100-Z', 'lo37-b', { side: 'B2', bAngle: 100, provedeni: 'Z', scaleDenom: 72 });

console.log('[3/10] LO vz. 37 typ C (C1/C2 × plech/beton)...');
runEngineCase('lo37-c:C1-plech', 'lo37-c', { subVariant: 'C1', roofType: 'plech', scaleDenom: 72 }, { fullCombos: true });
runEngineCase('lo37-c:C2-beton', 'lo37-c', { subVariant: 'C2', roofType: 'beton', scaleDenom: 72 });

console.log('[4/10] LO vz. 37 typ D (D1/D2 × N/Z)...');
runEngineCase('lo37-d:D1-N', 'lo37-d', { side: 'D1', provedeni: 'N', scaleDenom: 72 }, { fullCombos: true });
runEngineCase('lo37-d:D2-Z', 'lo37-d', { side: 'D2', provedeni: 'Z', scaleDenom: 72 });

console.log('[5/10] LO vz. 37 typ E (EN/EZ)...');
runEngineCase('lo37-e:EN', 'lo37-e', { provedeni: 'N', scaleDenom: 72 }, { fullCombos: true });
runEngineCase('lo37-e:EZ', 'lo37-e', { provedeni: 'Z', scaleDenom: 72 });

console.log('[6/10] LO vz. 36 (A/B/C × I/II)...');
runEngineCase('lo36:A-I',  'lo36', { vz36Type: 'A', grade: 'I',  scaleDenom: 72 }, { fullCombos: true });
runEngineCase('lo36:B-II', 'lo36', { vz36Type: 'B', grade: 'II', scaleDenom: 72 });
runEngineCase('lo36:C-I',  'lo36', { vz36Type: 'C', grade: 'I',  scaleDenom: 72 });

console.log('[7/10] LO vz. 37 Atypy (všech 8 atypů)...');
for (const atypType of ['A-sikmy', 'C-180', 'A-dvoupatrovy', 'K-pozorovatelna', 'H-40-A120', 'H-40-A120-PAO', 'A-160X', 'Brno-1-31']) {
  runEngineCase(`lo37-atyp:${atypType}`, 'lo37-atyp', { atypType, provedeni: 'N', scaleDenom: 72 }, { fullCombos: atypType === 'A-160X' });
}

console.log('[8/10] TO — Samostatný pěchotní srub (oboustranný, pravostranný, levostranný)...');
runEngineCase('to-srub:oboustranny',  'to-srub', { layout: 'oboustranny',  resistance: 'II', floors: 2, scaleDenom: 100 }, { fullCombos: true });
runEngineCase('to-srub:pravostranny', 'to-srub', { layout: 'pravostranny', resistance: 'II', floors: 2, scaleDenom: 100 }, { fullCombos: true });
runEngineCase('to-srub:levostranny',  'to-srub', { layout: 'levostranny',  resistance: 'II', floors: 2, scaleDenom: 100 });

console.log('[9/10] TO — Konkrétní historické objekty (všech 13 objektů)...');
for (const opt of TO_KONKRETNI_SWITCHERS[0].options) {
  const id = opt.value;
  runEngineCase(`to-konk:${id}`, 'to-konkretni', { toObject: id, scaleDenom: 100 }, {
    expectGrass: id !== 'ts-76a',
    fullCombos: id === 'ts-28' || id === 'ts-20',
  });
}

console.log('[10/10] TO — Dělostřelecké tvrze (vez-ro, del-srub, vchodovy)...');
runEngineCase('to-tvrz:vez-ro',   'to-tvrz', { tvrzObject: 'vez-ro',   scaleDenom: 100 }, { fullCombos: true });
runEngineCase('to-tvrz:del-srub', 'to-tvrz', { tvrzObject: 'del-srub', scaleDenom: 100 });
runEngineCase('to-tvrz:vchodovy', 'to-tvrz', { tvrzObject: 'vchodovy', scaleDenom: 100 });

const sec = ((Date.now() - t0) / 1000).toFixed(1);
console.log(`\n=============================================================`);
console.log(`QA MOUND GEOMETRY (${sec}s): ${passed} PASS / ${failed} FAIL`);
console.log(`=============================================================`);
process.exit(failed > 0 ? 1 : 0);
