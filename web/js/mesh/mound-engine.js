// mound-engine.js — Unified contour-hugging earth embankment (`zához před čelem / boky`),
// seamless roof turf (`zához stropnice`), firing-arc exclusion, and watertight organic turf/soil
// surface relief (`Textura záhozu`) for ALL 10 ŘOP2STL fortification engines (LO vz. 37, LO vz. 36, TO).
//
// Core geometric guarantees:
//  1. 100% Watertight 2-Manifold STL (`boundaryEdges === 0`, `nonManifoldEdges === 0`) on every part.
//  2. ZERO visible gap horizontally AND vertically: inner embankment walls follow exact concrete
//     contours including angled facets, rounded corners, and vertical roof fillets (`rRoof` / 45° chamfer).
//  3. ZERO 3D CSG collision (`0.000 mm³`) against concrete, armored bells, periscopes, and between
//     separate printable `parts.grass` & `parts.mound` parts.
//  4. State-aware continuity:
//       - `grassMound` only  -> roof turf domes smoothly down to `zDeck` on open banked edges.
//       - `earthMound` only  -> embankment hugs wall + roof bevel up to `zDeck` with horizontal tangent.
//       - BOTH enabled       -> roof turf extends flush to banked edge(s) at `zSeam`, where embankment
//                               meets it cleanly with matching height & smooth continuous slope.
//  5. ZERO sharp top edges: multi-layer smooth cosine/elliptical crest + rounded plan shoulders.
//  6. Firing-arc exclusion: every embankment vertex is strictly clamped outside all embrasure firing
//     cones (or strictly below depressed sill height when banking beneath a 180° slot).
//  7. Toggleable `moundTexture`: red-green watertight triangle subdivision + deterministic world-space
//     3D FBM soil/turf micro-relief, locked flat at Z=0, locked flush at concrete/cutouts, and
//     matched across the shared `grass <-> mound` seam!

import { MeshBuilder, ensureCCW, ensureCW } from '../geometry/polygon-ops.js?v=LATEST';

// ============================================================================
// 1. 2D GEOMETRY & CONTOUR CHAIN UTILITIES
// ============================================================================

function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
function smoothstep(t) {
  const u = clamp(t, 0, 1);
  return u * u * (3 - 2 * u);
}

export function pointInPoly2D(px, py, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
    if (((yi > py) !== (yj > py)) && (px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-15) + xi)) {
      inside = !inside;
    }
  }
  return inside;
}

export function minDistToPolyEdges(px, py, poly) {
  let best = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const l2 = dx * dx + dy * dy;
    const t = l2 > 1e-12 ? clamp(((px - a[0]) * dx + (py - a[1]) * dy) / l2, 0, 1) : 0;
    const d = Math.hypot(px - (a[0] + t * dx), py - (a[1] + t * dy));
    if (d < best) best = d;
  }
  return best;
}

export function minDistToPolyline(px, py, chain) {
  let best = Infinity;
  for (let i = 0; i < chain.length - 1; i++) {
    const a = chain[i], b = chain[i + 1];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const l2 = dx * dx + dy * dy;
    const t = l2 > 1e-12 ? clamp(((px - a[0]) * dx + (py - a[1]) * dy) / l2, 0, 1) : 0;
    const d = Math.hypot(px - (a[0] + t * dx), py - (a[1] + t * dy));
    if (d < best) best = d;
  }
  return best;
}

function projectPointOnPoly(polyCCW, target) {
  let bestIdx = 0, bestU = 0, bestD2 = Infinity, bestPt = polyCCW[0];
  const n = polyCCW.length;
  for (let i = 0; i < n; i++) {
    const a = polyCCW[i], b = polyCCW[(i + 1) % n];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const l2 = dx * dx + dy * dy;
    const u = l2 > 1e-12 ? clamp(((target[0] - a[0]) * dx + (target[1] - a[1]) * dy) / l2, 0, 1) : 0;
    const px = a[0] + u * dx, py = a[1] + u * dy;
    const d2 = (target[0] - px) ** 2 + (target[1] - py) ** 2;
    if (d2 < bestD2) { bestD2 = d2; bestIdx = i; bestU = u; bestPt = [px, py]; }
  }
  return { idx: bestIdx, u: bestU, pt: bestPt };
}

/**
 * Extract a contiguous CCW sub-chain from `outerPolyCCW` starting at the closest point to
 * `startTarget` and walking CCW to the closest point to `endTarget`.
 * Outward normal of every segment (a -> b) is (+dy, -dx)/len, pointing AWAY from the bunker!
 */
export function extractContourChain(outerPolyCCW, startTarget, endTarget) {
  const poly = ensureCCW(outerPolyCCW);
  const n = poly.length;
  const s0 = projectPointOnPoly(poly, startTarget);
  const s1 = projectPointOnPoly(poly, endTarget);
  const out = [s0.pt];
  if (s0.idx === s1.idx && s1.u > s0.u + 1e-4) {
    out.push(s1.pt);
    return out;
  }
  let cur = (s0.idx + 1) % n;
  for (let guard = 0; guard <= n; guard++) {
    const p = poly[cur];
    if (Math.hypot(p[0] - out[out.length - 1][0], p[1] - out[out.length - 1][1]) > 1e-4) {
      out.push([p[0], p[1]]);
    }
    if (cur === s1.idx) break;
    cur = (cur + 1) % n;
  }
  if (Math.hypot(s1.pt[0] - out[out.length - 1][0], s1.pt[1] - out[out.length - 1][1]) > 1e-4) {
    out.push(s1.pt);
  }
  return out;
}

/**
 * Resample a 2D polyline so no segment exceeds `maxStep` while preserving all original vertices
 * and removing near-duplicate points (`< minStep`).
 */
export function resampleChain(pts, maxStep = 0.35, minStep = 0.025) {
  if (!pts || pts.length < 2) return pts ? pts.slice() : [];
  const clean = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const prev = clean[clean.length - 1];
    if (Math.hypot(pts[i][0] - prev[0], pts[i][1] - prev[1]) >= minStep || i === pts.length - 1) {
      clean.push(pts[i]);
    }
  }
  if (clean.length < 2) return clean;
  const out = [clean[0]];
  for (let i = 0; i < clean.length - 1; i++) {
    const a = clean[i], b = clean[i + 1];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const subs = Math.max(1, Math.ceil(len / maxStep));
    for (let k = 1; k <= subs; k++) {
      const t = k / subs;
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}

// ============================================================================
// 2. FIRING-ARC EXCLUSION MATH (GUARANTEED ZERO FIRING COLLISION)
// ============================================================================

/**
 * Normalize an embrasure firing-arc record:
 *   { originXY: [ox, oy], dir: [ux, uy], halfAngleRad, zSill, marginM }
 */
export function makeFiringArc(originXY, dir, halfAngleDeg = 30, zSill = 1.40, marginM = 0.14) {
  const len = Math.hypot(dir[0], dir[1]) || 1;
  return {
    originXY: [originXY[0], originXY[1]],
    dir: [dir[0] / len, dir[1] / len],
    halfAngleRad: (halfAngleDeg * Math.PI) / 180,
    zSill,
    marginM,
  };
}

/**
 * Signed distance from 2D point P to a firing wedge (negative = INSIDE firing sector, positive = SAFE outside).
 */
export function firingArcClearance2D(px, py, arc) {
  const vx = px - arc.originXY[0];
  const vy = py - arc.originXY[1];
  const ux = arc.dir[0], uy = arc.dir[1];
  const fwd = vx * ux + vy * uy;
  const side = -vx * uy + vy * ux; // perpendicular (+ = CCW from dir)
  if (fwd <= -0.05) return Math.hypot(vx, vy); // behind embrasure origin
  const sinA = Math.sin(arc.halfAngleRad);
  const cosA = Math.cos(arc.halfAngleRad);
  // Distance outside the +halfAngle ray (unit normal pointing outside wedge is (-sinA, cosA) in (fwd, side))
  const dPlus = -fwd * sinA + side * cosA;
  // Distance outside the -halfAngle ray (unit normal pointing outside wedge is (-sinA, -cosA))
  const dMinus = -fwd * sinA - side * cosA;
  return Math.max(dPlus, dMinus);
}

/**
 * Given a ray `P(d) = origin + d * nDir` at height `z`, return the largest safe distance
 * `dSafe <= dDesired` such that NO point along `[0, dSafe]` violates any firing arc in `firingArcs`!
 */
export function clampOutwardByFiringArcs(origin, nDir, dDesired, z, firingArcs, minD = 0.015) {
  if (!firingArcs || !firingArcs.length || dDesired <= minD) return dDesired;
  let dMax = dDesired;
  const depressionTan = Math.tan((10 * Math.PI) / 180); // 10° max downward weapon depression
  for (const arc of firingArcs) {
    const margin = arc.marginM != null ? arc.marginM : 0.14;
    // Check vertical clearance at endpoint first; if strictly below depressed sill across the segment, safe!
    const distStart = Math.hypot(origin[0] - arc.originXY[0], origin[1] - arc.originXY[1]);
    const distEnd = Math.hypot(origin[0] + dMax * nDir[0] - arc.originXY[0], origin[1] + dMax * nDir[1] - arc.originXY[1]);
    const maxDist = Math.max(distStart, distEnd);
    const zDepressedSill = arc.zSill - 0.14 - maxDist * depressionTan;
    if (z < zDepressedSill) continue;

    // Sample & binary-search along segment [0, dMax] for exact first breach of `clearance < margin`
    const c0 = firingArcClearance2D(origin[0], origin[1], arc);
    if (c0 < margin) {
      dMax = minD;
      break;
    }
    const steps = 10;
    let firstBad = -1;
    for (let s = 1; s <= steps; s++) {
      const d = (dMax * s) / steps;
      const c = firingArcClearance2D(origin[0] + d * nDir[0], origin[1] + d * nDir[1], arc);
      if (c < margin) { firstBad = s; break; }
    }
    if (firstBad >= 0) {
      let lo = (dMax * (firstBad - 1)) / steps;
      let hi = (dMax * firstBad) / steps;
      for (let it = 0; it < 7; it++) {
        const mid = 0.5 * (lo + hi);
        if (firingArcClearance2D(origin[0] + mid * nDir[0], origin[1] + mid * nDir[1], arc) < margin) hi = mid;
        else lo = mid;
      }
      dMax = Math.max(minD, lo);
    }
    // Plynulý náběh reachu blízko okraje wedge (blend; Vilda 25.12.: zához = hromada hlíny, ŽÁDNÉ převisy):
    // binární hranice výše dává svislou stěnu (skok plný reach → minD na sousedních stanicích v ringu)
    // -> reach se snižuje hladce od cT = margin+blendM k cT = margin; tvrdá mezera (≥ margin) zůstává.
    const blendM = (arc.blendM != null) ? arc.blendM : 0.9;
    const Px = origin[0] + dMax * nDir[0], Py = origin[1] + dMax * nDir[1];
    const cT = firingArcClearance2D(Px, Py, arc);
    if (cT < margin + blendM) {
      const u = Math.max(0, Math.min(1, (cT - margin) / blendM));
      const sT = u * u * (3 - 2 * u);
      const target = margin + Math.max(0.05, dMax - margin) * sT;
      dMax = Math.min(dMax, target);
    }
  }
  return dMax;
}

// ============================================================================
// 3. WATERTIGHT RED-GREEN SUBDIVISION & 3D ORGANIC TURF/SOIL RELIEF
// ============================================================================

function hash3(ix, iy, iz) {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(iz, 2147483647);
  n = (n ^ (n >>> 13)) | 0;
  n = Math.imul(n, 1274126177);
  n = (n ^ (n >>> 16)) >>> 0;
  return n / 4294967295;
}

function fade5(t) { return t * t * t * (t * (t * 6 - 15) + 10); }

function valueNoise3D(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = fade5(x - ix), fy = fade5(y - iy), fz = fade5(z - iz);
  const lerp = (a, b, t) => a + (b - a) * t;
  const c000 = hash3(ix, iy, iz),     c100 = hash3(ix + 1, iy, iz);
  const c010 = hash3(ix, iy + 1, iz), c110 = hash3(ix + 1, iy + 1, iz);
  const c001 = hash3(ix, iy, iz + 1), c101 = hash3(ix + 1, iy, iz + 1);
  const c011 = hash3(ix, iy + 1, iz + 1), c111 = hash3(ix + 1, iy + 1, iz + 1);
  const x00 = lerp(c000, c100, fx), x10 = lerp(c010, c110, fx);
  const x01 = lerp(c001, c101, fx), x11 = lerp(c011, c111, fx);
  return lerp(lerp(x00, x10, fy), lerp(x01, x11, fy), fz) * 2 - 1; // [-1, +1]
}

/**
 * Deterministic multi-octave organic soil/turf FBM relief in world meters.
 * Uses pure (x, y, z) world coordinates so separate `parts.grass` & `parts.mound`
 * share identical relief across their common seam!
 */
export function turfFbm3D(x, y, z, scaleM = 1.0) {
  const s = 1 / Math.max(0.25, scaleM);
  const n1 = valueNoise3D(x * 0.72 * s + 11.3, y * 0.72 * s - 7.1, z * 0.45 * s + 3.7);
  const n2 = valueNoise3D(x * 1.85 * s - 4.9,  y * 1.85 * s + 13.4, z * 1.10 * s - 2.2);
  const n3 = valueNoise3D(x * 4.10 * s + 21.7, y * 4.10 * s + 5.8,  z * 2.40 * s + 9.1);
  return n1 * 0.56 + n2 * 0.30 + n3 * 0.14; // approx [-1, +1]
}

/**
 * Exact watertight red-green triangle subdivision of a closed 2-manifold MeshBuilder.
 * Splits every edge longer than `maxEdgeM` (on eligible faces) using a shared edge-midpoint cache,
 * propagating splits consistently across ALL adjacent triangles so boundaryEdges & nonManifoldEdges
 * remain mathematically ZERO!
 */
export function subdivideMeshWatertight(mb, maxEdgeM = 0.32, rounds = 2, isFaceEligible = null) {
  let verts = mb.verts.map(v => [v[0], v[1], v[2]]);
  let faces = mb.faces.map(f => [f[0], f[1], f[2]]);
  const maxE2 = maxEdgeM * maxEdgeM;

  for (let round = 0; round < rounds; round++) {
    const edgeMid = new Map();
    const eKey = (u, v) => (u < v ? `${u}_${v}` : `${v}_${u}`);

    // Mark all edges exceeding maxEdgeM on eligible faces
    let anySplit = false;
    for (let fi = 0; fi < faces.length; fi++) {
      const [a, b, c] = faces[fi];
      if (isFaceEligible && !isFaceEligible(verts[a], verts[b], verts[c])) continue;
      const pairs = [[a, b], [b, c], [c, a]];
      for (const [u, v] of pairs) {
        const k = eKey(u, v);
        if (edgeMid.has(k)) continue;
        const p = verts[u], q = verts[v];
        const d2 = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2;
        if (d2 > maxE2) {
          const midIdx = verts.length;
          verts.push([(p[0] + q[0]) * 0.5, (p[1] + q[1]) * 0.5, (p[2] + q[2]) * 0.5]);
          edgeMid.set(k, midIdx);
          anySplit = true;
        }
      }
    }
    if (!anySplit) break;

    const nextFaces = [];
    for (let fi = 0; fi < faces.length; fi++) {
      const [a, b, c] = faces[fi];
      const mab = edgeMid.get(eKey(a, b));
      const mbc = edgeMid.get(eKey(b, c));
      const mca = edgeMid.get(eKey(c, a));
      const nSplit = (mab !== undefined ? 1 : 0) + (mbc !== undefined ? 1 : 0) + (mca !== undefined ? 1 : 0);
      if (nSplit === 0) {
        nextFaces.push([a, b, c]);
      } else if (nSplit === 3) {
        nextFaces.push([a, mab, mca], [mab, b, mbc], [mca, mbc, c], [mab, mbc, mca]);
      } else if (nSplit === 1) {
        if (mab !== undefined) nextFaces.push([a, mab, c], [mab, b, c]);
        else if (mbc !== undefined) nextFaces.push([a, b, mbc], [a, mbc, c]);
        else nextFaces.push([a, b, mca], [mca, b, c]);
      } else {
        // Exactly 2 edges split: rotate so the two split edges are (v0,v1) and (v1,v2), unsplit is (v2,v0)
        let v0, v1, v2, m01, m12;
        if (mab !== undefined && mbc !== undefined) { v0 = a; v1 = b; v2 = c; m01 = mab; m12 = mbc; }
        else if (mbc !== undefined && mca !== undefined) { v0 = b; v1 = c; v2 = a; m01 = mbc; m12 = mca; }
        else { v0 = c; v1 = a; v2 = b; m01 = mca; m12 = mab; }
        nextFaces.push([m01, v1, m12]);
        // Split remaining quad (v0, m01, m12, v2) along shorter diagonal
        const dA = (verts[v0][0] - verts[m12][0]) ** 2 + (verts[v0][1] - verts[m12][1]) ** 2 + (verts[v0][2] - verts[m12][2]) ** 2;
        const dB = (verts[v2][0] - verts[m01][0]) ** 2 + (verts[v2][1] - verts[m01][1]) ** 2 + (verts[v2][2] - verts[m01][2]) ** 2;
        if (dA <= dB) nextFaces.push([v0, m01, m12], [v0, m12, v2]);
        else nextFaces.push([v0, m01, v2], [m01, m12, v2]);
      }
    }
    faces = nextFaces;
  }

  const out = new MeshBuilder(mb.eps || 1e-5);
  for (const [a, b, c] of faces) {
    const va = verts[a], vb = verts[b], vc = verts[c];
    const i0 = out.addVertex(va[0], va[1], va[2]);
    const i1 = out.addVertex(vb[0], vb[1], vb[2]);
    const i2 = out.addVertex(vc[0], vc[1], vc[2]);
    out.addTri(i0, i1, i2);
  }
  return out;
}

/**
 * Apply organic soil/turf micro-relief (`Textura záhozu`) to a watertight `MeshBuilder` (`grass` or `mound`).
 * Strictly preserves:
 *   - 100% watertight 2-manifold topology
 *   - Flat bottom bed (`z <= zLockBottom + 0.008`)
 *   - Zero penetration into concrete (`concretePolyCCW` or `innerWallDistFn`)
 *   - Crisp clearance around cutouts (`cutouts`: periscopes, bells, vents)
 *   - Zero firing-arc intrusion (`firingArcs`)
 *   - Identical vertical Z-relief across shared `grass <-> mound` seams!
 */
export function applyTurfTextureToMesh(mb, opts = {}) {
  if (!mb || !mb.faces.length) return mb;
  const {
    zLockBottom = 0,
    ampM = 0.042,            // 4.2 cm organic soil/turf amplitude (LO ~3.5-4.5 cm, TO ~6-9 cm)
    noiseScaleM = 1.0,       // wavelength multiplier (1.0 for LO, ~1.8 for TO)
    maxEdgeM = 0.34,         // adaptive subdivision edge target
    subdivRounds = 2,
    concretePolyCCW = null,  // concrete outer poly to protect (for mounds)
    roofBoundaryCCW = null,  // roof grass outer ring to protect near curbs
    seamChains = null,       // banked seam chains where grass & mound meet (kept flush vertically!)
    cutouts = null,          // [{ x, y, r, poly? }, ...]
    firingArcs = null,
    positiveOnly = true,     // displace outward/upward only -> GUARANTEED 0.000 mm³ concrete overlap!
  } = opts;

  // Subdivide ONLY upper/sloped exposed faces (keep flat bottom cap minimal unless adjacent edges split)
  const sub = subdivideMeshWatertight(mb, maxEdgeM, subdivRounds, (va, vb, vc) => {
    const zMin = Math.min(va[2], vb[2], vc[2]);
    if (zMin <= zLockBottom + 0.006 && Math.max(va[2], vb[2], vc[2]) <= zLockBottom + 0.008) return false;
    // Compute face normal z
    const ex = vb[0] - va[0], ey = vb[1] - va[1], ez = vb[2] - va[2];
    const fx = vc[0] - va[0], fy = vc[1] - va[1], fz = vc[2] - va[2];
    const nx = ey * fz - ez * fy, ny = ez * fx - ex * fz, nz = ex * fy - ey * fx;
    const len = Math.hypot(nx, ny, nz) || 1;
    // Skip downward-facing faces and nearly vertical inner concrete-mating faces
    return (nz / len) > -0.15;
  });

  // Compute area-weighted vertex normals & detect any vertex touching bottom / downward-facing / cutout-wall faces
  const nv = sub.verts.length;
  const vnx = new Float64Array(nv);
  const vny = new Float64Array(nv);
  const vnz = new Float64Array(nv);
  const locked = new Uint8Array(nv);

  for (const [a, b, c] of sub.faces) {
    const va = sub.verts[a], vb = sub.verts[b], vc = sub.verts[c];
    const ex = vb[0] - va[0], ey = vb[1] - va[1], ez = vb[2] - va[2];
    const fx = vc[0] - va[0], fy = vc[1] - va[1], fz = vc[2] - va[2];
    const nx = ey * fz - ez * fy, ny = ez * fx - ex * fz, nz = ex * fy - ey * fx;
    const area2 = Math.hypot(nx, ny, nz);
    if (area2 < 1e-12) continue;
    const unz = nz / area2;
    if (unz < -0.35) {
      // Bottom cap or underside overhang facing concrete: lock vertices so Z=0 & concrete contact stay exact!
      locked[a] = 1; locked[b] = 1; locked[c] = 1;
    }
    vnx[a] += nx; vny[a] += ny; vnz[a] += nz;
    vnx[b] += nx; vny[b] += ny; vnz[b] += nz;
    vnx[c] += nx; vny[c] += ny; vnz[c] += nz;
  }

  const out = new MeshBuilder(sub.eps || 1e-5);
  const newVerts = sub.verts.map((v, i) => {
    const [x, y, z] = v;
    if (locked[i] || z <= zLockBottom + 0.010) return [x, y, z];

    const nl = Math.hypot(vnx[i], vny[i], vnz[i]) || 1;
    let nx = vnx[i] / nl, ny = vny[i] / nl, nz = vnz[i] / nl;
    if (nz < -0.05) return [x, y, z];

    // Weight ramp from bottom Z
    let w = smoothstep((z - (zLockBottom + 0.010)) / Math.max(0.06, ampM * 2.5));

    // Check if near shared grass<->mound seam: if so, keep displacement strictly vertical (+Z)
    // using 2D world noise so both sides move in exact lockstep with zero gap!
    let onSeam = false;
    if (seamChains && seamChains.length) {
      for (const sc of seamChains) {
        if (minDistToPolyline(x, y, sc) < 0.06) { onSeam = true; break; }
      }
    }

    // Protect concrete perimeter contact (for embankments hugging concrete walls)
    if (concretePolyCCW && !onSeam) {
      const dC = minDistToPolyEdges(x, y, concretePolyCCW);
      const insideC = pointInPoly2D(x, y, concretePolyCCW);
      if (insideC) {
        // Vertex sits over the concrete roof fillet: push ONLY upward (+Z) and fade near fillet edge
        w *= smoothstep((z - (zLockBottom + 0.08)) / 0.15);
        nx = 0; ny = 0; nz = 1;
      } else {
        w *= smoothstep((dC - 0.025) / 0.18);
      }
    }

    // Protect curbed roof turf boundary (except along open banked seam!)
    if (roofBoundaryCCW && !onSeam) {
      const dB = minDistToPolyEdges(x, y, roofBoundaryCCW);
      w *= smoothstep((dB - 0.015) / 0.14);
    }

    // Protect periscope / bell / turret / vent cutouts (zero collision!)
    if (cutouts && cutouts.length) {
      for (const c of cutouts) {
        if (!c) continue;
        if (Array.isArray(c.poly) && c.poly.length >= 3) {
          if (pointInPoly2D(x, y, c.poly)) { w = 0; break; }
          const dP = minDistToPolyEdges(x, y, c.poly);
          w *= smoothstep((dP - 0.02) / 0.14);
        } else if (c.r > 0) {
          const dR = Math.hypot(x - c.x, y - c.y) - c.r;
          w *= smoothstep((dR - 0.02) / 0.14);
        }
        if (w <= 1e-4) break;
      }
    }

    // Protect firing arcs (never bulge into any firing wedge!)
    if (firingArcs && firingArcs.length && w > 1e-4) {
      for (const arc of firingArcs) {
        const dA = firingArcClearance2D(x, y, arc);
        const margin = (arc.marginM != null ? arc.marginM : 0.14);
        if (dA < margin + 0.14) {
          w *= smoothstep((dA - margin) / 0.14);
        }
        if (w <= 1e-4) break;
      }
    }

    if (w <= 1e-4) return [x, y, z];

    // Deterministic world-space FBM relief
    const rawN = onSeam ? turfFbm3D(x, y, 0, noiseScaleM) : turfFbm3D(x, y, z, noiseScaleM);
    const disp = positiveOnly
      ? (0.5 + 0.5 * rawN) * ampM * w
      : rawN * ampM * 0.65 * w;

    if (onSeam) {
      return [x, y, z + disp];
    }
    // Bias displacement slightly upward (+Z) so overhangs never exceed 45° on FDM!
    const bx = nx * 0.72, by = ny * 0.72, bz = Math.max(0.25, nz * 0.85 + 0.25);
    const bl = Math.hypot(bx, by, bz) || 1;
    return [x + (bx / bl) * disp, y + (by / bl) * disp, z + (bz / bl) * disp];
  });

  for (const [a, b, c] of sub.faces) {
    const va = newVerts[a], vb = newVerts[b], vc = newVerts[c];
    const i0 = out.addVertex(va[0], va[1], va[2]);
    const i1 = out.addVertex(vb[0], vb[1], vb[2]);
    const i2 = out.addVertex(vc[0], vc[1], vc[2]);
    out.addTri(i0, i1, i2);
  }
  return out;
}

// ============================================================================
// 4. CONTOUR-HUGGING EMBANKMENT BUILDER (`buildContourEmbankment`)
// ============================================================================

/**
 * Compute outward unit normals and miter vectors along a CCW outer-wall chain `pts[0..M]`.
 * Because `pts` runs CCW around the bunker, outward normal of edge (a -> b) is (+dy, -dx)/len.
 */
function computeChainFrames(pts) {
  const M = pts.length - 1;
  const edgeN = [];
  const edgeLen = [];
  const cumS = [0];
  for (let j = 0; j < M; j++) {
    const dx = pts[j + 1][0] - pts[j][0];
    const dy = pts[j + 1][1] - pts[j][1];
    const len = Math.hypot(dx, dy) || 1e-6;
    edgeLen.push(len);
    edgeN.push([dy / len, -dx / len]);
    cumS.push(cumS[j] + len);
  }
  const totalL = cumS[M] || 1;

  // Vertex miter vectors (for exact inward concrete-fillet tracking) & smoothed outward normals (for outer earth slope)
  const miters = [];
  const isConvex = [];
  const outN = [];
  for (let j = 0; j <= M; j++) {
    if (j === 0) {
      miters.push([edgeN[0][0], edgeN[0][1]]);
      outN.push([edgeN[0][0], edgeN[0][1]]);
      isConvex.push(true);
    } else if (j === M) {
      miters.push([edgeN[M - 1][0], edgeN[M - 1][1]]);
      outN.push([edgeN[M - 1][0], edgeN[M - 1][1]]);
      isConvex.push(true);
    } else {
      const n0 = edgeN[j - 1], n1 = edgeN[j];
      const sx = n0[0] + n1[0], sy = n0[1] + n1[1];
      const sLen = Math.hypot(sx, sy);
      // Cross of consecutive edges (e0 x e1 > 0 => convex CCW turn)
      const cross = (pts[j][0] - pts[j - 1][0]) * (pts[j + 1][1] - pts[j][1])
                  - (pts[j][1] - pts[j - 1][1]) * (pts[j + 1][0] - pts[j][0]);
      isConvex.push(cross >= -1e-4);
      if (sLen < 1e-4) {
        miters.push([n0[0], n0[1]]);
        outN.push([n0[0], n0[1]]);
      } else {
        const ux = sx / sLen, uy = sy / sLen;
        const dot = Math.max(0.48, ux * n0[0] + uy * n0[1]);
        const scale = Math.min(1.65, 1 / dot);
        miters.push([ux * scale, uy * scale]);
        outN.push([ux, uy]);
      }
    }
  }

  // Smooth outward normals gently across 2 passes so the outer earth slope never creases on faceted arcs
  let smN = outN.map(n => [n[0], n[1]]);
  for (let pass = 0; pass < 2; pass++) {
    const next = smN.map(n => [n[0], n[1]]);
    for (let j = 1; j < M; j++) {
      const x = smN[j - 1][0] * 0.22 + smN[j][0] * 0.56 + smN[j + 1][0] * 0.22;
      const y = smN[j - 1][1] * 0.22 + smN[j][1] * 0.56 + smN[j + 1][1] * 0.22;
      const l = Math.hypot(x, y) || 1;
      next[j] = [x / l, y / l];
    }
    smN = next;
  }

  // Tangents at endpoints pointing along chain direction
  const tStart = [(pts[1][0] - pts[0][0]) / edgeLen[0], (pts[1][1] - pts[0][1]) / edgeLen[0]];
  const tEnd   = [(pts[M][0] - pts[M - 1][0]) / edgeLen[M - 1], (pts[M][1] - pts[M - 1][1]) / edgeLen[M - 1]];

  return { M, cumS, totalL, miters, smN, isConvex, tStart, tEnd };
}

/**
 * Add one 100% watertight, contour-hugging, smooth-crested earth embankment lobe along a CCW
 * outer concrete chain `chainPts` into `moundMb`.
 *
 * Returns `{ seamChain }` — the exact 2D line at crest level where `parts.grass` meets `parts.mound`
 * when `hasRoofTurf === true`!
 */
export function addContourEmbankmentLobe(moundMb, opts) {
  const {
    chainPts,                 // CCW polyline along concrete outer wall
    outerPolyCCW = null,      // full outer concrete polygon (prevents any self/concrete intrusion)
    zGround = 0,              // base Z (Z=0 for LO, zCut for TO)
    zWallTop,                 // top of vertical concrete wall (hTotal - rRoof)
    zDeck,                    // concrete roof deck height at banked edge (hTotal - drop or hTotal)
    rRoof = 0.40,             // roof fillet radius (quarter-circle, or 45° chamfer if chamferRoof=true)
    chamferRoof = false,      // true for LO vz. 36 45° chamfered roof
    hasRoofTurf = false,      // true when details.grassMound === true
    zTurfSeam = null,         // target crest height along banked edge when hasRoofTurf=true
    runM = 2.8,               // max horizontal earth run at ground level
    firingArcs = [],          // array of makeFiringArc(...)
    endTaperM = null,         // [taperStartM, taperEndM]
    maxStepM = 0.36,          // chain resampling step
    endArcSegs = 4,           // rounded quarter-ellipse shoulder segments at each end
    wallEps = 0.008,          // 8 mm real (~0.16 mm at 1:48) outward mating clearance -> 0.000 mm³ CSG overlap!
    filletMaskFn = null,      // optional (pt, sFrac) -> [0..1] controlling where embankment wraps rRoof fillet
    maxHeightFn = null,       // optional (pt, sFrac) -> max Z (e.g. for sloped ll/lp or below 180° slits)
    hugFillet = true,         // true: follow concrete roof bevel inward from zWallTop to zDeck!
    seamReachM = 0,           // optional extra horizontal reach ABOVE zDeck+0.008 to meet inset roof turf edge-to-edge!
    seamReachMaxM = null,     // optional hard cap on TOTAL inward inset in the seam band (turf-rim protection; T-S 27 ts-27 overlap fix 25.12.2026)
  } = opts;

  const pts = resampleChain(chainPts, maxStepM, 0.03);
  if (pts.length < 2) return { seamChain: [] };
  const { M, cumS, totalL, miters, smN, isConvex, tStart, tEnd } = computeChainFrames(pts);

  const taperStart = Array.isArray(endTaperM) ? endTaperM[0] : Math.min(totalL * 0.28, Math.max(0.55, runM * 0.38));
  const taperEnd   = Array.isArray(endTaperM) ? endTaperM[1] : Math.min(totalL * 0.28, Math.max(0.55, runM * 0.38));
  const effSeamZ   = zTurfSeam != null ? zTurfSeam : (zDeck + 0.14);

  // Precompute per-station weights, fillet factors, and local crest height zCrest[j]
  const wEnd = new Float64Array(M + 1);
  const wFilletRaw = new Float64Array(M + 1);
  const wFillet = new Float64Array(M + 1);
  const zCrest = new Float64Array(M + 1);
  const baseRun = new Float64Array(M + 1);

  // Detect any station too close to a concave turn so inward fillet inset never self-intersects!
  const nearConcave = new Uint8Array(M + 1);
  for (let j = 0; j <= M; j++) {
    if (!isConvex[j]) {
      for (let dj = -2; dj <= 2; dj++) {
        const idx = j + dj;
        if (idx >= 0 && idx <= M) nearConcave[idx] = 1;
      }
    }
  }

  for (let j = 0; j <= M; j++) {
    const s = cumS[j];
    const sFrac = s / totalL;
    const w0 = taperStart > 1e-3 ? smoothstep(s / taperStart) : 1;
    const w1 = taperEnd > 1e-3 ? smoothstep((totalL - s) / taperEnd) : 1;
    const w = w0 * w1;
    wEnd[j] = w;

    // Raw fillet hug weight: 0 at concave corners & endpoints, smooth 1 strictly inside banked open roof edges
    const fBase = (hugFillet && !nearConcave[j] && rRoof > 0.02)
      ? smoothstep(Math.min(s, totalL - s) / Math.max(0.32, rRoof * 1.25))
      : 0;
    const fCustom = filletMaskFn ? clamp(filletMaskFn(pts[j], sFrac), 0, 1) : 1;
    wFilletRaw[j] = fBase * fCustom;
  }

  // Erode wFillet by 1 station from any zero-fillet (curbed/ear) neighbor + smooth over 2 passes
  // so no diagonal quad EVER bridges from ins=0 across a concrete curb corner into ins>0!
  for (let j = 0; j <= M; j++) {
    const prev0 = j > 0 && wFilletRaw[j - 1] <= 0.01;
    const next0 = j < M && wFilletRaw[j + 1] <= 0.01;
    wFillet[j] = (prev0 || next0) ? 0 : wFilletRaw[j];
  }
  for (let pass = 0; pass < 2; pass++) {
    const tmp = Float64Array.from(wFillet);
    for (let j = 1; j < M; j++) {
      if (wFillet[j] <= 0.01) continue;
      tmp[j] = Math.min(wFillet[j], wFillet[j - 1] * 0.25 + wFillet[j] * 0.50 + wFillet[j + 1] * 0.25);
    }
    wFillet.set(tmp);
  }

  for (let j = 0; j <= M; j++) {
    const s = cumS[j];
    const sFrac = s / totalL;
    const w = wEnd[j];
    let zC;
    if (hasRoofTurf) {
      const zBankTarget = zWallTop + (effSeamZ - zWallTop) * (0.12 + 0.88 * wFillet[j]);
      zC = zGround + (zBankTarget - zGround) * (0.62 + 0.38 * w);
      zC = Math.max(zGround + 0.25, Math.min(effSeamZ, zC));
    } else {
      const zTarget = zWallTop + (zDeck - zWallTop) * wFillet[j];
      zC = zGround + (zTarget - zGround) * (0.62 + 0.38 * w);
      zC = Math.max(zGround + 0.22, Math.min(zDeck, zC));
    }
    if (maxHeightFn) {
      const lim = maxHeightFn(pts[j], sFrac);
      if (Number.isFinite(lim)) zC = Math.min(zC, lim);
    }
    zCrest[j] = Math.max(zGround + 0.18, zC);
    baseRun[j] = runM * (0.16 + 0.84 * (0.25 + 0.75 * w));
  }

  // Exact multi-zone vertical parameterization with UNIFORM z(k) across all stations through the
  // vertical wall AND concrete roof fillet (`zGround -> zWallTop -> zDeck`)!
  const wallSteps = 6;
  const filletSteps = (hugFillet && rRoof > 0.02 && zDeck > zWallTop + 0.01) ? 6 : 0;
  const seamSteps = hasRoofTurf ? 3 : 1;
  const zLayers = wallSteps + filletSteps + seamSteps;

  // Conservative concrete fillet inset at station j for elevation z:
  // Stays strictly OUTSIDE/ABOVE the concrete quarter-circle/chamfer loft on every triangle (`0.000 mm³` overlap!)
  // while keeping visual contact within ~1 FDM layer (~0.25 mm at 1:48).
  const concreteInsetAt = (j, z) => {
    const wf = wFillet[j];
    if (wf <= 1e-4 || z <= zWallTop + 0.018) return 0;
    const zDropEff = Math.max(0.02, zDeck - zWallTop);
    const rVert = (wf >= 0.99) ? zDropEff : Math.max(rRoof, zDropEff);
    const u = clamp((z - zWallTop - 0.018) / rVert, 0, 1);
    const insFull = chamferRoof
      ? (rRoof * u)
      : (rRoof * (1 - Math.sqrt(Math.max(0, 1 - u * u))));
    const sagMargin = chamferRoof ? 0.020 : (rRoof * 0.065 + 0.018);
    let ins = Math.max(0, insFull * wf * 0.94 - sagMargin);
    // Above concrete roof deck (z > zDeck + 0.008), glide smoothly inward by `seamReachM`
    // to meet inset roof turf edge-to-edge with zero concrete overlap and zero visible seam gap!
    if (hasRoofTurf && seamReachM > 0 && wf > 0.5 && z > zDeck + 0.008) {
      const zSpan = Math.max(0.04, effSeamZ - (zDeck + 0.008));
      const tSeam = smoothstep((z - (zDeck + 0.008)) / zSpan);
      const insBefore = ins;
      ins += seamReachM * wf * tSeam;
      if (seamReachMaxM != null && seamReachMaxM > 0) {
        // Násep smí vjet dovnitř jen do úrovně okraje trávníku (turf inset) − mezera: jinak nad střechou prořízne
        // okraj trávníku (T-S 27: 1–4 mm³ sliver na rohu po zarovnání obrysu CAD, c0f0ef2). Fillet inset zůstává!
        ins = Math.min(ins, Math.max(insBefore, seamReachMaxM));
      }
    }
    return ins;
  };

  // Wherever wFillet > 0, keep station crest >= zDeck so adjacent fillet quads stay strictly horizontal!
  for (let j = 0; j <= M; j++) {
    if (wFillet[j] > 1e-3 && !maxHeightFn) {
      zCrest[j] = Math.max(zCrest[j], zDeck);
    }
  }

  const evalZ = (j, k) => {
    if (k === 0) return zGround;
    const zC = zCrest[j];
    if (maxHeightFn) {
      const f = k / zLayers;
      return zGround + (zC - zGround) * Math.sin(f * Math.PI * 0.5);
    }
    const zW = Math.min(zWallTop, zC);
    const zD = Math.min(zDeck, zC);
    if (k <= wallSteps) {
      const f = k / wallSteps;
      return zGround + (zW - zGround) * f;
    }
    if (k <= wallSteps + filletSteps) {
      const f = (k - wallSteps) / Math.max(1, filletSteps);
      if (zD <= zW + 1e-4) return zW;
      return zW + (zD - zW) * Math.sin(f * Math.PI * 0.5);
    }
    const f = (k - wallSteps - filletSteps) / Math.max(1, seamSteps);
    if (zC <= zD + 1e-4) return zC;
    return zD + (zC - zD) * Math.sin(f * Math.PI * 0.5);
  };

  const rings3D = [];
  const pInGrid = [];
  const pOutGrid = [];
  const startShGrid = [];
  const endShGrid = [];

  for (let k = 0; k <= zLayers; k++) {
    const pInRow = new Array(M + 1);
    const pOutRow = new Array(M + 1);

    for (let j = 0; j <= M; j++) {
      const z = evalZ(j, k);
      const hNorm = clamp((z - zGround) / Math.max(0.05, zCrest[j] - zGround), 0, 1);
      const cosProfile = Math.sqrt(Math.max(0, 1 - hNorm * hNorm));

      const ins = concreteInsetAt(j, z);
      // When curving INWARD over roof fillet (`ins > 0`), move strictly along UNIT normal `smN[j]`
      // (never miter-scaled!) so convex corners like A-220 knees or D1 corners never overshoot into concrete!
      let inX, inY;
      if (ins > 1e-5) {
        inX = pts[j][0] + smN[j][0] * (-ins + wallEps);
        inY = pts[j][1] + smN[j][1] * (-ins + wallEps);
      } else {
        inX = pts[j][0] + miters[j][0] * wallEps;
        inY = pts[j][1] + miters[j][1] * wallEps;
        if (outerPolyCCW) {
          for (let bump = 0; bump < 6; bump++) {
            if (!pointInPoly2D(inX, inY, outerPolyCCW) && minDistToPolyEdges(inX, inY, outerPolyCCW) >= wallEps * 0.75) break;
            inX += smN[j][0] * 0.008;
            inY += smN[j][1] * 0.008;
          }
        }
      }
      pInRow[j] = [inX, inY, z];

      const dTop = hasRoofTurf ? (0.04 + 0.05 * wFillet[j]) : 0.036;
      const slopeFactor = Math.pow(cosProfile, 1.08);
      const toeFlare = 1 + 0.12 * Math.pow(1 - hNorm, 3.0);
      const dDes = dTop + Math.max(0.03, baseRun[j] - dTop) * slopeFactor * toeFlare;

      const dSafe = clampOutwardByFiringArcs([inX, inY], smN[j], dDes, zCrest[j], firingArcs, Math.min(dTop, 0.022));
      let ox = inX + smN[j][0] * dSafe;
      let oy = inY + smN[j][1] * dSafe;

      if (outerPolyCCW && dSafe > 0.03 && pointInPoly2D(ox, oy, outerPolyCCW)) {
        ox = pts[j][0] + smN[j][0] * (wallEps + 0.03);
        oy = pts[j][1] + smN[j][1] * (wallEps + 0.03);
      }
      pOutRow[j] = [ox, oy, z];
    }

    // Gentle 2-pass lateral smoothing along the outer slope (`j = 1..M-1`)
    for (let pass = 0; pass < 2; pass++) {
      const nextOut = pOutRow.map(p => [p[0], p[1], p[2]]);
      for (let j = 1; j < M; j++) {
        const cx = pOutRow[j - 1][0] * 0.20 + pOutRow[j][0] * 0.60 + pOutRow[j + 1][0] * 0.20;
        const cy = pOutRow[j - 1][1] * 0.20 + pOutRow[j][1] * 0.60 + pOutRow[j + 1][1] * 0.20;
        const z = pOutRow[j][2];
        let ok = true;
        if (outerPolyCCW && (pointInPoly2D(cx, cy, outerPolyCCW) || minDistToPolyEdges(cx, cy, outerPolyCCW) < wallEps)) ok = false;
        if (ok && firingArcs && firingArcs.length) {
          const depTan = Math.tan((10 * Math.PI) / 180);
          for (const arc of firingArcs) {
            const dist = Math.hypot(cx - arc.originXY[0], cy - arc.originXY[1]);
            if (z >= arc.zSill - 0.14 - dist * depTan) {
              if (firingArcClearance2D(cx, cy, arc) < (arc.marginM != null ? arc.marginM : 0.14)) {
                ok = false; break;
              }
            }
          }
        }
        if (ok) {
          const dxI = cx - pInRow[j][0], dyI = cy - pInRow[j][1];
          if (dxI * smN[j][0] + dyI * smN[j][1] < 0.018) ok = false;
        }
        if (ok) { nextOut[j][0] = cx; nextOut[j][1] = cy; }
      }
      for (let j = 1; j < M; j++) pOutRow[j] = nextOut[j];
    }

    pInGrid.push(pInRow);
    pOutGrid.push(pOutRow);
  }

  // Rounded quarter-ellipse end shoulders (strictly clear of concrete & firing arcs,
  // and GUARANTEED non-collinear so bottom/top shoulder fans NEVER drop a degenerate triangle!).
  const isShoulderPtSafe = (sx, sy, z) => {
    if (outerPolyCCW && (pointInPoly2D(sx, sy, outerPolyCCW) || minDistToPolyEdges(sx, sy, outerPolyCCW) < wallEps + 0.015)) {
      return false;
    }
    if (firingArcs && firingArcs.length) {
      const depTan = Math.tan((10 * Math.PI) / 180);
      for (const arc of firingArcs) {
        const dist = Math.hypot(sx - arc.originXY[0], sy - arc.originXY[1]);
        if (z >= arc.zSill - 0.14 - dist * depTan) {
          if (firingArcClearance2D(sx, sy, arc) < (arc.marginM != null ? arc.marginM : 0.14)) {
            return false;
          }
        }
      }
    }
    return true;
  };

  const buildEndShoulderGrid = (endIdx, tanOutOfChain, forward) => {
    // Pick the largest bulge scale in [1.0, 0.65, 0.35, 0.15, 0.06] that is safe across ALL layers
    // AND produces a strictly non-degenerate perpendicular offset at bottom & top caps.
    // If no positive bulge is safe (e.g. a wall or firing cone sits flush against this end),
    // omit intermediate shoulder vertices across all layers -> clean perpendicular end plane, 0 boundary edges!
    const scales = [1.0, 0.65, 0.35, 0.15, 0.06];
    let chosenGrid = null;
    for (const sc of scales) {
      let allSafe = true;
      const grid = [];
      for (let k = 0; k <= zLayers; k++) {
        const pIn = pInGrid[k][endIdx];
        const pOut = pOutGrid[k][endIdx];
        const dx = pOut[0] - pIn[0], dy = pOut[1] - pIn[1];
        const rad = Math.hypot(dx, dy);
        const hN = clamp((pIn[2] - zGround) / Math.max(0.1, zDeck - zGround), 0, 1);
        const bulg = Math.min(rad * 0.30, 0.24 * (1 - hN * 0.72)) * sc;
        // Require a real perpendicular offset relative to segment (pIn -> pOut) so fan tris are non-degenerate
        const crossUnit = Math.abs((dx * tanOutOfChain[1] - dy * tanOutOfChain[0]) / Math.max(1e-9, rad));
        if (bulg * crossUnit < 0.004) { allSafe = false; break; }
        const ptsSh = [];
        for (let s = 1; s < endArcSegs; s++) {
          const u = s / endArcSegs;
          const ang = (Math.PI * 0.5) * u;
          const fRad = forward ? Math.sin(ang) : Math.cos(ang);
          const fTan = Math.sin(Math.PI * u) * 0.5;
          const sx = pIn[0] + dx * fRad + tanOutOfChain[0] * bulg * fTan;
          const sy = pIn[1] + dy * fRad + tanOutOfChain[1] * bulg * fTan;
          if (!isShoulderPtSafe(sx, sy, pIn[2])) { allSafe = false; break; }
          ptsSh.push([sx, sy, pIn[2]]);
        }
        if (!allSafe) break;
        grid.push(ptsSh);
      }
      if (allSafe) { chosenGrid = grid; break; }
    }
    if (!chosenGrid) {
      chosenGrid = Array.from({ length: zLayers + 1 }, () => []);
    }
    return chosenGrid;
  };

  const startShAll = buildEndShoulderGrid(0, [-tStart[0], -tStart[1]], true);
  const endShAll   = buildEndShoulderGrid(M, [tEnd[0], tEnd[1]], false);

  for (let k = 0; k <= zLayers; k++) {
    const pInRow = pInGrid[k], pOutRow = pOutGrid[k];
    const shStart = startShAll[k], shEnd = endShAll[k];
    startShGrid.push(shStart);
    endShGrid.push(shEnd);
    const ring = [];
    for (let j = M; j >= 0; j--) ring.push(pInRow[j]);
    for (const p of shStart) ring.push(p);
    for (let j = 0; j <= M; j++) ring.push(pOutRow[j]);
    for (const p of shEnd) ring.push(p);
    rings3D.push(ring);
  }

  // Check signed area of bottom ring (CCW around earth solid)
  const bot2D = rings3D[0].map(p => [p[0], p[1]]);
  let area2 = 0;
  for (let i = 0; i < bot2D.length; i++) {
    const a = bot2D[i], b = bot2D[(i + 1) % bot2D.length];
    area2 += a[0] * b[1] - b[0] * a[1];
  }
  const flip = area2 < 0;

  const emitTri = (p0, p1, p2) => {
    const [a, b, c] = flip ? [p0, p2, p1] : [p0, p1, p2];
    const i0 = moundMb.addVertex(a[0], a[1], a[2]);
    const i1 = moundMb.addVertex(b[0], b[1], b[2]);
    const i2 = moundMb.addVertex(c[0], c[1], c[2]);
    moundMb.addTri(i0, i1, i2);
  };
  const emitQuad = (p0, p1, p2, p3) => {
    if (!flip) moundMb.addQuadPts(p0, p1, p2, p3);
    else moundMb.addQuadPts(p0, p3, p2, p1);
  };

  // 1. Flat Z = zGround bottom cap built with EXACT structured quad strip + shoulder fans
  //    (ZERO earcut -> 100% mathematically guaranteed 0 boundary edges on ANY curved/concave chain!)
  const botIn = pInGrid[0];
  const botOut = pOutGrid[0];
  const botShS = startShGrid[0];
  const botShE = endShGrid[0];
  for (let j = 0; j < M; j++) {
    emitQuad(botIn[j], botIn[j + 1], botOut[j + 1], botOut[j]);
  }
  if (botShS.length > 0) {
    const seqS = [...botShS, botOut[0]];
    for (let r = 0; r < seqS.length - 1; r++) {
      emitTri(botIn[0], seqS[r + 1], seqS[r]);
    }
  }
  if (botShE.length > 0) {
    const seqE = [botOut[M], ...botShE];
    for (let r = 0; r < seqE.length - 1; r++) {
      emitTri(botIn[M], seqE[r + 1], seqE[r]);
    }
  }

  // 2. Side loft walls (k = 0 .. zLayers - 1)
  const nRing = rings3D[0].length;
  for (let k = 0; k < zLayers; k++) {
    const rA = rings3D[k], rB = rings3D[k + 1];
    for (let i = 0; i < nRing; i++) {
      const i2 = (i + 1) % nRing;
      emitQuad(rA[i], rA[i2], rB[i2], rB[i]);
    }
  }

  // 3. Exact non-planar top crest strip (matching every top edge 1-to-1 -> 0 boundary edges!)
  const topIn = pInGrid[zLayers];
  const topOut = pOutGrid[zLayers];
  const topShS = startShGrid[zLayers];
  const topShE = endShGrid[zLayers];
  for (let j = 0; j < M; j++) {
    emitQuad(topIn[j + 1], topIn[j], topOut[j], topOut[j + 1]);
  }
  if (topShS.length > 0) {
    const seqS = [...topShS, topOut[0]];
    for (let r = 0; r < seqS.length - 1; r++) {
      emitTri(topIn[0], seqS[r], seqS[r + 1]);
    }
  }
  if (topShE.length > 0) {
    const seqE = [topOut[M], ...topShE];
    for (let r = 0; r < seqE.length - 1; r++) {
      emitTri(topIn[M], seqE[r], seqE[r + 1]);
    }
  }

  // Return the 2D crest mating seam chain (for grass<->mound texture locking)
  const seamChain = topIn.map(p => [p[0], p[1]]);
  return { seamChain };
}

/**
 * Automatically extract all contiguous blind (non-firing, non-entrance, non-ditch) wall chains
 * from a CCW outer concrete polygon `outerPolyCCW` for TO casemates & fortress objects!
 * Trims `trimEndsM` off each end so rounded shoulders never encroach on adjacent embrasures or ditches.
 */
export function extractSafeBlindChains(outerPolyCCW, opts = {}) {
  const poly = ensureCCW(outerPolyCCW);
  const n = poly.length;
  if (n < 3) return [];
  const {
    firingArcs = [],
    avoidCircles = [],    // [{ x, y, r }, ...] (embrasures, doors, ditches)
    normalFilter = null,  // (nOut, midPt) => boolean
    minChainLen = 2.6,
    trimEndsM = 0.45,
  } = opts;

  const pass = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const a = poly[i], b = poly[(i + 1) % n];
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
    if (len < 1e-4) continue;
    const nOut = [dy / len, -dx / len];
    const mid = [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5];
    if (normalFilter && !normalFilter(nOut, mid)) continue;
    let blocked = false;
    for (const c of avoidCircles) {
      if (!c || !(c.r > 0)) continue;
      // Distance from point c to segment a-b
      const t = clamp(((c.x - a[0]) * dx + (c.y - a[1]) * dy) / (len * len), 0, 1);
      const px = a[0] + t * dx, py = a[1] + t * dy;
      if (Math.hypot(c.x - px, c.y - py) < c.r) { blocked = true; break; }
    }
    if (blocked) continue;
    for (const arc of firingArcs) {
      const testPt = [mid[0] + nOut[0] * 0.55, mid[1] + nOut[1] * 0.55];
      if (firingArcClearance2D(testPt[0], testPt[1], arc) < 0.30) { blocked = true; break; }
    }
    if (!blocked) pass[i] = 1;
  }

  // Find a failing edge to start grouping without splitting a wrap-around chain
  let startEdge = -1;
  for (let i = 0; i < n; i++) { if (!pass[i]) { startEdge = i; break; } }
  const rawChains = [];
  if (startEdge === -1) {
    // All edges passed — split at most-rear vertex
    rawChains.push([...poly, poly[0]]);
  } else {
    let cur = [];
    for (let step = 1; step <= n; step++) {
      const i = (startEdge + step) % n;
      if (pass[i]) {
        if (!cur.length) cur.push(poly[i]);
        cur.push(poly[(i + 1) % n]);
      } else if (cur.length >= 2) {
        rawChains.push(cur);
        cur = [];
      }
    }
    if (cur.length >= 2) rawChains.push(cur);
  }

  // Trim `trimEndsM` from each end of each chain and filter by `minChainLen`
  const trimPoly = (pts, trimStart, trimEnd) => {
    const cum = [0];
    for (let i = 0; i < pts.length - 1; i++) {
      cum.push(cum[i] + Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]));
    }
    const L = cum[cum.length - 1];
    if (L < trimStart + trimEnd + minChainLen) return null;
    const s0 = trimStart, s1 = L - trimEnd;
    const atS = (s) => {
      for (let i = 0; i < pts.length - 1; i++) {
        if (s <= cum[i + 1] + 1e-9) {
          const segL = Math.max(1e-9, cum[i + 1] - cum[i]);
          const u = clamp((s - cum[i]) / segL, 0, 1);
          return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * u, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * u];
        }
      }
      return pts[pts.length - 1];
    };
    const out = [atS(s0)];
    for (let i = 1; i < pts.length - 1; i++) {
      if (cum[i] > s0 + 0.05 && cum[i] < s1 - 0.05) out.push(pts[i]);
    }
    out.push(atS(s1));
    return out;
  };

  const outChains = [];
  for (const ch of rawChains) {
    const trimmed = trimPoly(ch, trimEndsM, trimEndsM);
    if (trimmed && trimmed.length >= 2) outChains.push(trimmed);
  }
  return outChains;
}

// ============================================================================
// 5. SMOOTH DOMED ROOF TURF WITH OPTIONAL OPEN-SEAM EXTENSION & TEXTURE
// ============================================================================

/**
 * Smooth domed top profile factor for multi-ring roof turf caps (7 layers, horizontal tangent at crown!).
 * Keeps LEGO mode flat when `isLego = true`.
 */
export function buildSmoothDomeRings(baseRings, zBot, zCrown, isLego = false) {
  const n = baseRings.length - 1;
  const effRise = Math.max(0.05, zCrown - zBot);
  return baseRings.map((pts, i) => {
    const t = n > 0 ? i / n : 1;
    // Quarter-ellipse dome profile: smooth steep rise from edge, zero slope (horizontal tangent) at crown!
    const z = isLego
      ? (zBot + effRise * Math.sin(t * Math.PI * 0.5))
      : (zBot + effRise * Math.pow(Math.sin(t * Math.PI * 0.5), 0.78));
    return { z, pts };
  });
}

/**
 * Given a roof turf base polygon `basePoly` and an inset polygon `insetPoly` (same vertex count!),
 * blend each vertex toward `basePoly` along any edge that lies near one of `seamChains` (banked edges
 * meeting `parts.mound`), so `parts.grass` extends FLUSH to the banked seam when `earthMound === true`
 * while still smoothly doming inward along curbed/exposed edges!
 */
export function blendRingToBankedSeams(basePoly, insetPoly, seamChains, seamTolM = 0.28, earDiscs = null) {
  if (!seamChains || !seamChains.length || basePoly.length !== insetPoly.length) return insetPoly;
  return insetPoly.map((pIn, i) => {
    // Body v zóně ucha zvonu NETAHAT k seamu: jde o hranu notchu/vyjížďky — přitažení
    // by ji zdeformovalo a v konvexních rozích protlačilo vnitřní líc valu (ts-27 GM).
    if (earDiscs && earDiscs.length) {
      let inEar = false;
      for (const d of earDiscs) {
        if (Math.hypot(pIn[0] - d.x, pIn[1] - d.y) < d.r + 1.20) { inEar = true; break; }
      }
      if (inEar) return pIn;
    }
    const pBase = basePoly[i];
    let minD = Infinity;
    for (const sc of seamChains) {
      const d = minDistToPolyline(pBase[0], pBase[1], sc);
      if (d < minD) minD = d;
    }
    if (minD >= seamTolM) return pIn;
    // Keep vertex anchored close to banked seam edge so roof turf meets mound flush with zero valley!
    const keep = 1 - smoothstep(minD / seamTolM);
    return [
      // 0.85 (dříve 0.88): na resamplovaných rings se přitažený oblouk v konvexních
      // rozích protne vnitřní líc valu o vlásek (ts-27: GM 1.03/4.40 mm³) — 3 % méně
      // přitažení vrací vůli a seam zůstává vizuálně flush.
      pIn[0] + (pBase[0] - pIn[0]) * keep * 0.85,
      pIn[1] + (pBase[1] - pIn[1]) * keep * 0.88,
    ];
  });
}
