// lo-shared.js — Shared watertight 3D mesh & CAD SVG helpers for LO vz. 37 (B, C, D, E) and LO vz. 36.
// Reuses polygon-ops.js & bottom-stamp.js so every bunker type shares identical visual quality,
// material colors, 100% manifold guarantees, and crisp CAD styling with A-180.

import {
  MeshBuilder, ensureCCW, ensureCW,
  LEGO_PLATE_MIN_H, LEGO_RIM_MARGIN,
  computeLegoRimPoints, computeLegoRimDepths, addLegoStudCap, addLegoSocketCap,
} from '../geometry/polygon-ops.js?v=LATEST';
import { addBottomCapWithStamp, STAMP_URL } from '../geometry/bottom-stamp.js?v=LATEST';
import { addSoldierFromLibrary, makeCrewSubmesh } from './crew-library.js?v=LATEST';
export { makeCrewSubmesh };
import {
  applyTurfTextureToMesh,
  buildSmoothDomeRings,
  blendRingToBankedSeams,
} from './mound-engine.js?v=LATEST';

export const MATERIAL_COLORS = {
  concrete:      0x8e969f,
  concreteRoof:  0x9ba3ad,
  woodLining:    0xc9964c,
  woodFurniture: 0x7d5332,
  metal:         0x434b54,
  crew:          0x556b45,
  grass:         0x6ea354,
};

export function mergeAll(list) {
  const out = new MeshBuilder(1e-5);
  for (const m of list) {
    if (m && m.faces.length > 0) out.mergeFrom(m, 1.0);
    if (m && m._crewMatMbs) {
      if (!out._crewMatMbs) out._crewMatMbs = {};
      for (const [mk, mmb] of Object.entries(m._crewMatMbs)) {
        if (!mmb || !mmb.faces.length) continue;
        let dst = out._crewMatMbs[mk];
        if (!dst) { dst = new MeshBuilder(1e-5); out._crewMatMbs[mk] = dst; }
        dst.mergeFrom(mmb, 1.0);
      }
    }
  }
  return out;
}

export function findSegmentContaining(pts, tx, ty, tol = 0.05) {
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const len2 = dx * dx + dy * dy;
    if (len2 < 1e-10) continue;
    const u = ((tx - a[0]) * dx + (ty - a[1]) * dy) / len2;
    if (u <= 0.001 || u >= 0.999) continue;
    const px = a[0] + u * dx, py = a[1] + u * dy;
    if (Math.hypot(tx - px, ty - py) <= tol) {
      return { idx: i, a, b, len: Math.sqrt(len2), u };
    }
  }
  return null;
}

export function openingRingOnSegment(a, b, u0, u1, z0, z1) {
  const p0 = [a[0] + (b[0] - a[0]) * u0, a[1] + (b[1] - a[1]) * u0];
  const p1 = [a[0] + (b[0] - a[0]) * u1, a[1] + (b[1] - a[1]) * u1];
  return [
    [p0[0], p0[1], z0],
    [p1[0], p1[1], z0],
    [p1[0], p1[1], z1],
    [p0[0], p0[1], z1],
  ];
}

export function centeredRectRing(centerXY, dirU, normalIn, depth, w, zMid, h) {
  const cx = centerXY[0] + normalIn[0] * depth;
  const cy = centerXY[1] + normalIn[1] * depth;
  const hw = w / 2, hh = h / 2;
  return [
    [cx - dirU[0] * hw, cy - dirU[1] * hw, zMid - hh],
    [cx + dirU[0] * hw, cy + dirU[1] * hw, zMid - hh],
    [cx + dirU[0] * hw, cy + dirU[1] * hw, zMid + hh],
    [cx - dirU[0] * hw, cy - dirU[1] * hw, zMid + hh],
  ];
}

/**
 * Inset a simple CCW 2D polygon inward by `dist` using exact adjacent-edge line intersections.
 * Safely clamps inset so convex/beveled rings never invert or self-intersect.
 */
export function insetPolygonCCW(polyCCW, dist) {
  if (dist <= 1e-6) return polyCCW.map(p => [p[0], p[1]]);
  const pts = ensureCCW(polyCCW);
  const n = pts.length;
  const lines = [];
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    // Inward unit normal for CCW edge a->b is (-dy/len, dx/len)
    const nx = -dy / len, ny = dx / len;
    lines.push({
      p0: [a[0] + nx * dist, a[1] + ny * dist],
      p1: [b[0] + nx * dist, b[1] + ny * dist],
    });
  }
  const out = [];
  for (let i = 0; i < n; i++) {
    const L1 = lines[(i - 1 + n) % n];
    const L2 = lines[i];
    const x1 = L1.p0[0], y1 = L1.p0[1], x2 = L1.p1[0], y2 = L1.p1[1];
    const x3 = L2.p0[0], y3 = L2.p0[1], x4 = L2.p1[0], y4 = L2.p1[1];
    const den = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4);
    if (Math.abs(den) < 1e-9) {
      out.push([L2.p0[0], L2.p0[1]]);
    } else {
      const t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / den;
      out.push([x1 + t * (x2 - x1), y1 + t * (y2 - y1)]);
    }
  }
  return ensureCCW(out);
}

/**
 * Round sharp corners of a CCW polygon with circular fillet arcs.
 * Each corner gets `arcSegs` segments (keeping constant vertex count when rounding is fixed).
 */
export function roundPolygonCorners(polyCCW, cornerRadii, arcSegs = 4) {
  const pts = ensureCCW(polyCCW);
  const n = pts.length;
  const out = [];
  for (let i = 0; i < n; i++) {
    const r = Array.isArray(cornerRadii) ? (cornerRadii[i] || 0) : cornerRadii;
    const prev = pts[(i - 1 + n) % n];
    const curr = pts[i];
    const next = pts[(i + 1) % n];
    if (r <= 1e-4) {
      out.push([curr[0], curr[1]]);
      continue;
    }
    const v1x = prev[0] - curr[0], v1y = prev[1] - curr[1];
    const v2x = next[0] - curr[0], v2y = next[1] - curr[1];
    const l1 = Math.hypot(v1x, v1y), l2 = Math.hypot(v2x, v2y);
    if (l1 < 1e-5 || l2 < 1e-5) { out.push([curr[0], curr[1]]); continue; }
    const u1x = v1x / l1, u1y = v1y / l1;
    const u2x = v2x / l2, u2y = v2y / l2;
    const cross = u1x * u2y - u1y * u2x;
    const dot = Math.max(-1, Math.min(1, u1x * u2x + u1y * u2y));
    const ang = Math.acos(dot);
    if (Math.abs(cross) < 1e-4 || ang < 0.05 || ang > Math.PI - 0.05) {
      out.push([curr[0], curr[1]]);
      continue;
    }
    const tanHalf = Math.tan(ang / 2);
    const maxCut = Math.min(l1, l2) * 0.42;
    const cut = Math.min(r / tanHalf, maxCut);
    const effR = cut * tanHalf;
    const pStart = [curr[0] + u1x * cut, curr[1] + u1y * cut];
    const pEnd   = [curr[0] + u2x * cut, curr[1] + u2y * cut];
    // Bisector points inward toward center of arc
    const bx = u1x + u2x, by = u1y + u2y;
    const bLen = Math.hypot(bx, by) || 1;
    const centerDist = effR / Math.sin(ang / 2);
    const cx = curr[0] + (bx / bLen) * centerDist;
    const cy = curr[1] + (by / bLen) * centerDist;
    const a0 = Math.atan2(pStart[1] - cy, pStart[0] - cx);
    let a1 = Math.atan2(pEnd[1] - cy, pEnd[0] - cx);
    let da = a1 - a0;
    while (da > Math.PI) da -= 2 * Math.PI;
    while (da < -Math.PI) da += 2 * Math.PI;
    for (let k = 0; k <= arcSegs; k++) {
      const a = a0 + (da * k) / arcSegs;
      out.push([cx + effR * Math.cos(a), cy + effR * Math.sin(a)]);
    }
  }
  return ensureCCW(out);
}

/**
 * Watertight 5-step dark-gray cast-steel embrasure insert (R245 / standard ŘOP embrasure).
 * Builds clean stepped recess frame + backplate (closed in exterior mode, pass-through in interior mode).
 */
export function addSteppedEmbrasureInsert(metalMb, centerXY, dirU, normalIn, zMid, wallT, steps, outerW, outerH, closedBack = true) {
  const rings = [];
  const d0 = 0.008;
  rings.push(centeredRectRing(centerXY, dirU, normalIn, d0, outerW, zMid, outerH));
  let prevD = d0;
  for (let i = 0; i < steps.length; i++) {
    const st = steps[i];
    const dStep = Math.max(prevD + 0.015, Math.min(wallT * 0.78, wallT * st.d));
    const wPrev = i === 0 ? outerW - 0.04 : steps[i - 1].w;
    const hPrev = i === 0 ? outerH - 0.04 : steps[i - 1].h;
    rings.push(centeredRectRing(centerXY, dirU, normalIn, dStep, wPrev, zMid, hPrev));
    rings.push(centeredRectRing(centerXY, dirU, normalIn, dStep + 0.006, st.w, zMid, st.h));
    prevD = dStep + 0.006;
  }
  const last = steps[steps.length - 1];
  const dBack = Math.min(wallT - 0.02, prevD + 0.09);
  rings.push(centeredRectRing(centerXY, dirU, normalIn, dBack, last.w, zMid, last.h));

  // Build watertight hollow cast-steel collar between outer box [outerW x outerH] and stepped inner throat!
  // Simplest 100% manifold solid: 4 stepped cheek/lintel/sill slabs + optional dark backplate in exterior mode!
  const addFrameSlab = (dA, dB, wIn, hIn, wOut, hOut) => {
    const midD = (dA + dB) / 2;
    const lenD = Math.max(0.01, dB - dA);
    const ang = Math.atan2(dirU[1], dirU[0]);
    const hSide = Math.max(0.01, (wOut - wIn) / 2);
    const vSide = Math.max(0.01, (hOut - hIn) / 2);
    // Top & bottom slabs (full outerW)
    const cTop = [centerXY[0] + normalIn[0] * midD, centerXY[1] + normalIn[1] * midD];
    metalMb.addRotatedBox(cTop[0], cTop[1], wOut, lenD, ang, zMid + hIn / 2, zMid + hOut / 2);
    metalMb.addRotatedBox(cTop[0], cTop[1], wOut, lenD, ang, zMid - hOut / 2, zMid - hIn / 2);
    // Left & right cheek slabs strictly between top & bottom (non-overlapping!)
    const offU = wIn / 2 + hSide / 2;
    for (const sgn of [-1, +1]) {
      const cx = cTop[0] + dirU[0] * sgn * offU;
      const cy = cTop[1] + dirU[1] * sgn * offU;
      metalMb.addRotatedBox(cx, cy, hSide, lenD, ang, zMid - hIn / 2 + 0.002, zMid + hIn / 2 - 0.002);
    }
  };

  let curD = 0.006;
  for (let i = 0; i < steps.length; i++) {
    const st = steps[i];
    const nextD = Math.max(curD + 0.02, Math.min(wallT * 0.80, wallT * (i + 1 < steps.length ? steps[i + 1].d : Math.min(0.84, st.d + 0.14))));
    addFrameSlab(curD, nextD - 0.002, st.w, st.h, outerW - 0.012, outerH - 0.012);
    curD = nextD;
  }
  if (closedBack) {
    const ang = Math.atan2(dirU[1], dirU[0]);
    const cBack = [centerXY[0] + normalIn[0] * (curD + 0.025), centerXY[1] + normalIn[1] * (curD + 0.025)];
    metalMb.addRotatedBox(cBack[0], cBack[1], outerW - 0.02, 0.04, ang, zMid - outerH / 2 + 0.01, zMid + outerH / 2 - 0.01);
  }
}

/**
 * Watertight asymmetric cast-steel entrance embrasure insert (horizontal [xL, xR] + optional vertical [zB, zT] steps).
 */
export function addAsymmetricSteelEmbrasureInsert(metalMb, centerXY, dirU, normalIn, zCenter, wallThick, steps, outerU0, outerU1, outerH) {
  const addAsymFrame = (d0, d1, oU0, oU1, oZB, oZT, iU0, iU1, iZB, iZT) => {
    if (Math.abs(d1 - d0) < 1e-4) return;
    const u0I = Math.max(iU0, oU0 + 0.010);
    const u1I = Math.min(iU1, oU1 - 0.010);
    const zBI = Math.max(iZB, oZB + 0.010);
    const zTI = Math.min(iZT, oZT - 0.010);
    if (u1I <= u0I + 0.005 || zTI <= zBI + 0.005) return;

    const mkRing = (d, uA, uB, zB, zT) => {
      const cx = centerXY[0] + normalIn[0] * d;
      const cy = centerXY[1] + normalIn[1] * d;
      return [
        [cx + dirU[0] * uA, cy + dirU[1] * uA, zCenter + zB],
        [cx + dirU[0] * uB, cy + dirU[1] * uB, zCenter + zB],
        [cx + dirU[0] * uB, cy + dirU[1] * uB, zCenter + zT],
        [cx + dirU[0] * uA, cy + dirU[1] * uA, zCenter + zT],
      ];
    };

    const oF = mkRing(d0, oU0, oU1, oZB, oZT);
    const iF = mkRing(d0, u0I, u1I, zBI, zTI);
    const oB = mkRing(d1, oU0, oU1, oZB, oZT);
    const iB = mkRing(d1, u0I, u1I, zBI, zTI);

    for (let c = 0; c < 4; c++) {
      const c2 = (c + 1) % 4;
      metalMb.addQuadPts(oF[c], oF[c2], iF[c2], iF[c]);
      metalMb.addQuadPts(iB[c], iB[c2], oB[c2], oB[c]);
      metalMb.addQuadPts(oF[c], oB[c], oB[c2], oF[c2]);
      metalMb.addQuadPts(iF[c], iF[c2], iB[c2], iB[c]);
    }
  };

  const signX = dirU[0] >= 0 ? 1 : -1;
  for (let i = 0; i < steps.length; i++) {
    const st = steps[i];
    const d0 = wallThick * st.d - (i > 0 ? 0.002 : 0);
    const d1 = wallThick * (i + 1 < steps.length ? steps[i + 1].d : Math.min(0.92, st.d + 0.14));
    const sh = i * 0.002;
    const uA = signX > 0 ? st.xL : -st.xR;
    const uB = signX > 0 ? st.xR : -st.xL;
    const zB = st.zB != null ? st.zB : -(st.h / 2);
    const zT = st.zT != null ? st.zT : +(st.h / 2);
    addAsymFrame(d0, d1, outerU0 + sh, outerU1 - sh, -outerH / 2 + sh, outerH / 2 - sh, uA, uB, zB, zT);
  }
}

/**
 * Build a cleanly inset + corner-rounded CCW ring from an unrounded base polygon.
 * Guarantees constant vertex count and ZERO self-intersecting arcs even when `ins > cornerRadius`!
 */
export function buildInsetRoundedRing(rawPolyCCW, cornerRadii, ins = 0, arcSegs = 4) {
  const base = ins > 1e-6 ? insetPolygonCCW(rawPolyCCW, ins) : ensureCCW(rawPolyCCW);
  const radii = Array.isArray(cornerRadii)
    ? cornerRadii.map(r => (r > 1e-4 ? Math.max(0.03, r - ins * 0.35) : 0))
    : (cornerRadii > 1e-4 ? Math.max(0.03, cornerRadii - ins * 0.35) : 0);
  return roundPolygonCorners(base, radii, arcSegs);
}

function isRingNonSelfIntersecting(pts) {
  const n = pts.length;
  if (n < 3) return false;
  let a2 = 0;
  for (let i = 0; i < n; i++) {
    const p = pts[i], q = pts[(i + 1) % n];
    a2 += p[0] * q[1] - q[0] * p[1];
  }
  if (a2 <= 0.25) return false;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      if (segsIntersect2D(a, b, pts[j], pts[(j + 1) % n])) return false;
    }
  }
  return true;
}

function buildSafeRoofPlateauRings(rawPoly, cornerRadii, rRoof, extraInset, taper, layers, arcSegs) {
  const direct = [];
  let directOk = true;
  for (let i = 0; i <= layers; i++) {
    const t = i / layers;
    const pts = buildInsetRoundedRing(rawPoly, cornerRadii, rRoof + extraInset + taper * t, arcSegs);
    if (rawPoly.length >= 16 && !isRingNonSelfIntersecting(pts)) { directOk = false; break; }
    direct.push(pts);
  }
  if (directOk && direct.every(p => p.length === direct[0].length)) return direct;

  // Fallback for dense curved outlines (e.g. T-S 27 / T-S 28): simplify topOuter before insetting
  const topOuter = ensureCCW(buildInsetRoundedRing(rawPoly, cornerRadii, rRoof, arcSegs));
  for (const minEdge of [0.40, 0.58, 0.80, 1.10]) {
    const simp = ensureCCW(cleanSimpleRing2D(topOuter, minEdge));
    if (simp.length < 4 || !isSimplePoly2D(simp)) continue;
    const base = ensureCCW(insetPolygonCCW(simp, extraInset));
    if (!isSimplePoly2D(base)) continue;
    const out = [base];
    let ok = true;
    for (let i = 1; i <= layers; i++) {
      const p = ensureCCW(insetPolygonCCW(base, taper * (i / layers)));
      if (!isSimplePoly2D(p) || p.length !== base.length) { ok = false; break; }
      out.push(p);
    }
    if (ok) return out;
    // Radial contraction fallback keeping exact vertex count & guaranteed simplicity
    let cx = 0, cy = 0;
    for (const p of base) { cx += p[0]; cy += p[1]; }
    cx /= base.length; cy /= base.length;
    const radOut = [base];
    for (let i = 1; i <= layers; i++) {
      const sc = 1 - 0.05 * (i / layers);
      radOut.push(base.map(([x, y]) => [cx + (x - cx) * sc, cy + (y - cy) * sc]));
    }
    return radOut;
  }
  return direct.length === layers + 1 ? direct : Array.from({ length: layers + 1 }, () => topOuter);
}

/**
 * Compute LEGO grid stud/socket centers on the flat roof/grass plateau (strictly inside grass top ring
 * and strictly clear of periscope/bell/turret/vent cutouts).
 */
export function computeRoofLegoStuds(rawPoly, cornerRadii, rRoof, extraInset = 0.08, arcSegs = 4, mmPerM = 11.49, cutouts = [], opts = {}) {
  const rings = buildSafeRoofPlateauRings(rawPoly, cornerRadii, rRoof, extraInset, 0.22, 1, arcSegs);
  const topRing = rings[rings.length - 1];
  return computeLegoRimPoints(topRing, [], mmPerM, { marginMm: LEGO_RIM_MARGIN, excludeCircles: cutouts, ...opts });
}

/**
 * Add korpus top rim cap (hKorpus) with EITHER welded LEGO studs (when lego=true and rim studs fit)
 * OR traditional 4 alignment frustum pins (details.roofPins). Returns the exact LEGO stud points used.
 */
export function addKorpusTopRimWithJoints(korpC, outerCCW, holeCWs, hKorpus, hRoof, spec, pins = spec.pins, rimOpts = {}) {
  const { lego, details } = spec.opts;
  const mmPerM = spec.mmPerM;
  const rimPts = lego ? computeLegoRimPoints(outerCCW, holeCWs, mmPerM, rimOpts) : [];
  if (rimPts.length > 0) {
    const { studHMm } = computeLegoRimDepths(hRoof, mmPerM);
    addLegoStudCap(korpC, outerCCW, holeCWs, hKorpus, rimPts, mmPerM, studHMm);
    return rimPts;
  }
  korpC.addHorizontalCap(outerCCW, holeCWs, hKorpus, true);
  if (details.roofPins && pins && pins.list) {
    for (const p of pins.list) {
      korpC.addFrustum(p.x, p.y, pins.r, pins.r * 0.84, hKorpus - 0.02, hKorpus + pins.h, 12);
    }
  }
  return [];
}

/**
 * Add roof underside cap (hKorpus) with EITHER matching recessed female LEGO sockets (when lego=true & rimPts non-empty)
 * OR traditional 4 female pin sockets (details.roofPins).
 */
export function addRoofBottomWithJoints(roofC, outerCCW, hKorpus, hRoof, spec, rimPts = [], pins = spec.pins, extraHolesCW = []) {
  const { lego, details } = spec.opts;
  const mmPerM = spec.mmPerM;
  const curbDrop = (details && details.roofCurb && spec.curb && spec.curb.drop) ? spec.curb.drop : ((details && details.roofCurb) ? 0.14 : 0);
  const hRoofSafe = Math.max(0.18, hRoof - curbDrop);
  const periHolesCW = addPeriscopeRoofSockets(
    roofC,
    outerCCW,
    hKorpus,
    hRoofSafe,
    spec,
    extraHolesCW,
    (details && details.roofPins && pins && pins.list) ? pins.list : [],
    (lego && rimPts) ? rimPts : []
  );
  const allExtraHoles = periHolesCW.length ? [...extraHolesCW, ...periHolesCW] : extraHolesCW;
  if (lego && rimPts && rimPts.length > 0) {
    const { sockHMm } = computeLegoRimDepths(hRoof, mmPerM);
    addLegoSocketCap(roofC, outerCCW, allExtraHoles, hKorpus, rimPts, mmPerM, sockHMm);
    return;
  }
  if (details.roofPins && pins && pins.list) {
    const holeRingsCW = [];
    const rHole = pins.r + pins.clearR;
    const zSock = hKorpus + pins.h + pins.clearH;
    for (const p of pins.list) {
      const rc = [];
      for (let k = 0; k < 12; k++) {
        const a = (2 * Math.PI * k) / 12;
        rc.push([p.x + rHole * Math.cos(a), p.y + rHole * Math.sin(a)]);
      }
      const rcw = ensureCW(rc);
      holeRingsCW.push(rcw);
      for (let k = 0; k < 12; k++) roofC.addVerticalWall(rcw[k], rcw[(k + 1) % 12], hKorpus, zSock);
      roofC.addHorizontalCap(rc, [], zSock, false);
    }
    roofC.addHorizontalCap(outerCCW, [...holeRingsCW, ...allExtraHoles], hKorpus, false);
  } else {
    roofC.addHorizontalCap(outerCCW, allExtraHoles, hKorpus, false);
  }
}

/**
 * Add rounded quarter-circle concrete roof loft on top of any unrounded CCW polygon `rawPoly`
 * + `cornerRadii` from `zWallTop` up to `zTop`. Optional `legoOpts` welds LEGO studs; `topHolesCW` punches circular sockets!
 */
function segsIntersect2D(a, b, c, d) {
  const ccw = (p, q, r) => (r[1] - p[1]) * (q[0] - p[0]) - (q[1] - p[1]) * (r[0] - p[0]);
  const d1 = ccw(a, b, c), d2 = ccw(a, b, d), d3 = ccw(c, d, a), d4 = ccw(c, d, b);
  return ((d1 > 1e-10 && d2 < -1e-10) || (d1 < -1e-10 && d2 > 1e-10)) &&
         ((d3 > 1e-10 && d4 < -1e-10) || (d3 < -1e-10 && d4 > 1e-10));
}

function isSimplePoly2D(pts) {
  const n = pts.length;
  if (n < 3) return false;
  let a2 = 0;
  for (let i = 0; i < n; i++) {
    const p = pts[i], q = pts[(i + 1) % n];
    if (Math.hypot(q[0] - p[0], q[1] - p[1]) < 1e-4) return false;
    a2 += p[0] * q[1] - q[0] * p[1];
  }
  if (Math.abs(a2) < 0.25) return false;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      if (segsIntersect2D(a, b, pts[j], pts[(j + 1) % n])) return false;
    }
  }
  return true;
}

function polyInsidePoly2D(innerPts, outerPts, minMargin = 0.025) {
  for (const p of innerPts) {
    if (!pointInPoly2D(p[0], p[1], outerPts)) return false;
    if (minDistToPolyEdges(p[0], p[1], outerPts) < minMargin) return false;
  }
  // Ensure no edge crossing
  const ni = innerPts.length, no = outerPts.length;
  for (let i = 0; i < ni; i++) {
    const a = innerPts[i], b = innerPts[(i + 1) % ni];
    for (let j = 0; j < no; j++) {
      if (segsIntersect2D(a, b, outerPts[j], outerPts[(j + 1) % no])) return false;
    }
  }
  return true;
}

function polysDisjoint2D(pA, pB, minGap = 0.025) {
  for (const p of pA) {
    if (pointInPoly2D(p[0], p[1], pB)) return false;
    if (minDistToPolyEdges(p[0], p[1], pB) < minGap) return false;
  }
  for (const p of pB) {
    if (pointInPoly2D(p[0], p[1], pA)) return false;
    if (minDistToPolyEdges(p[0], p[1], pA) < minGap) return false;
  }
  for (let i = 0; i < pA.length; i++) {
    const a = pA[i], b = pA[(i + 1) % pA.length];
    for (let j = 0; j < pB.length; j++) {
      if (segsIntersect2D(a, b, pB[j], pB[(j + 1) % pB.length])) return false;
    }
  }
  return true;
}

function cleanSimpleRing2D(pts, minEdge = 0.025) {
  const out = [];
  for (const p of pts) {
    if (!out.length || Math.hypot(p[0] - out[out.length - 1][0], p[1] - out[out.length - 1][1]) >= minEdge) {
      out.push(p);
    }
  }
  while (out.length > 3 && Math.hypot(out[0][0] - out[out.length - 1][0], out[0][1] - out[out.length - 1][1]) < minEdge) {
    out.pop();
  }
  return out;
}

/**
 * Attempt to build watertight inner recessed-basin rings for a TO roof perimeter rim (`obruba na zához`,
 * measured on T-S 28 STL: zRim = hTotal, zDeck = hTotal - 0.12 m, rim width ~0.22 m inside the rRoof fillet).
 * Returns `{ rimInnerCCW, basinFloorCCW, drop }` if geometrically valid and clear of all `holeCircles`,
 * or `null` if the polygon is too narrow / concave to recess safely.
 */
export function tryBuildRoofCurbRings(rawPoly, cornerRadii, rRoof, arcSegs = 2, curbOpts = {}, holeCircles = []) {
  const drop = curbOpts.drop != null ? curbOpts.drop : 0.12;
  const rimW = curbOpts.rimW != null ? curbOpts.rimW : 0.22;
  const chamferW = curbOpts.chamferW != null ? curbOpts.chamferW : 0.06;
  if (!(drop > 0.01)) return null;
  const topOuter = ensureCCW(buildInsetRoundedRing(rawPoly, cornerRadii, rRoof, arcSegs));
  const checkPair = (rimIn, basFl) => {
    if (!isSimplePoly2D(rimIn) || !isSimplePoly2D(basFl)) return null;
    if (!polyInsidePoly2D(rimIn, topOuter, 0.04)) return null;
    if (!polyInsidePoly2D(basFl, rimIn, 0.02)) return null;
    for (const h of holeCircles || []) {
      if (!h || !(h.r > 0)) continue;
      if (!pointInPoly2D(h.x, h.y, basFl)) return null;
      if (minDistToPolyEdges(h.x, h.y, basFl) < h.r + 0.06) return null;
    }
    return { rimInnerCCW: rimIn, basinFloorCCW: basFl, drop };
  };
  const direct = checkPair(
    ensureCCW(cleanSimpleRing2D(buildInsetRoundedRing(rawPoly, cornerRadii, rRoof + rimW, arcSegs))),
    ensureCCW(cleanSimpleRing2D(buildInsetRoundedRing(rawPoly, cornerRadii, rRoof + rimW + chamferW, arcSegs)))
  );
  if (direct) return direct;
  // Fallback for dense curved outlines (e.g. T-S 28 / T-S 27): simplify short edges on topOuter before insetting
  const simp = ensureCCW(cleanSimpleRing2D(topOuter, 0.38));
  if (simp.length < 4) return null;
  return checkPair(
    ensureCCW(cleanSimpleRing2D(insetPolygonCCW(simp, rimW), 0.025)),
    ensureCCW(cleanSimpleRing2D(insetPolygonCCW(simp, rimW + chamferW), 0.025))
  );
}

/**
 * Add rounded quarter-circle concrete roof loft on top of any unrounded CCW polygon `rawPoly`
 * + `cornerRadii` from `zWallTop` up to `zTop`. Optional `legoOpts` welds LEGO studs; `topHolesCW` punches circular sockets!
 * Optional `curbRings` (from `tryBuildRoofCurbRings`) recesses the roof deck to `zTop - curbRings.drop`, leaving a
 * watertight raised perimeter earth-cover rim (`obruba na zához`) around the roof!
 */
export function addRoundedRoofLoft(concreteMb, rawPoly, cornerRadii, zWallTop, zTop, rRoof, steps = 8, arcSegs = 4, legoOpts = null, topHolesCW = [], curbRings = null) {
  const rings = [];
  for (let i = 0; i <= steps; i++) {
    const th = (Math.PI / 2) * (i / steps);
    const ins = rRoof * (1 - Math.cos(th));
    const z = zWallTop + rRoof * Math.sin(th);
    rings.push({ z, pts: buildInsetRoundedRing(rawPoly, cornerRadii, ins, arcSegs) });
  }
  if (Math.abs(rings[rings.length - 1].z - zTop) > 1e-4) {
    rings[rings.length - 1].z = zTop;
  }
  const topPts = ensureCCW(rings[rings.length - 1].pts);
  if (legoOpts && legoOpts.lego && legoOpts.studPts && legoOpts.studPts.length > 0) {
    concreteMb.addLoft(rings, false, false);
    addLegoStudCap(concreteMb, topPts, topHolesCW, zTop, legoOpts.studPts, legoOpts.mmPerM);
  } else if (curbRings && curbRings.rimInnerCCW && curbRings.basinFloorCCW) {
    const zDeck = zTop - curbRings.drop;
    const rimInCW = ensureCW(curbRings.rimInnerCCW);
    const floorCCW = ensureCCW(curbRings.basinFloorCCW);
    concreteMb.addLoft(rings, false, false);
    // Flat perimeter rim top annulus at zTop (topPts minus rimInCW)
    concreteMb.addHorizontalCap(topPts, [rimInCW], zTop, true);
    // Sloped inner curb bevel (rimInner at zTop -> basinFloor at zDeck, inward-upward normal!)
    // Matches opposite edge directions of top cap hole (rimInCW) and floor cap outer (floorCCW).
    if (curbRings.rimInnerCCW.length === floorCCW.length) {
      const a = curbRings.rimInnerCCW, b = floorCCW, n = a.length;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        concreteMb.addQuadPts(
          [a[i][0], a[i][1], zTop],
          [a[j][0], a[j][1], zTop],
          [b[j][0], b[j][1], zDeck],
          [b[i][0], b[i][1], zDeck]
        );
      }
    } else {
      // Fallback vertical inner step when vertex counts differ
      for (let i = 0; i < rimInCW.length; i++) {
        concreteMb.addVerticalWall(rimInCW[i], rimInCW[(i + 1) % rimInCW.length], zDeck, zTop);
      }
    }
    const deckOuter = curbRings.rimInnerCCW.length === floorCCW.length ? floorCCW : curbRings.rimInnerCCW;
    concreteMb.addHorizontalCap(deckOuter, topHolesCW || [], zDeck, true);
  } else if (topHolesCW && topHolesCW.length > 0) {
    concreteMb.addLoft(rings, false, false);
    concreteMb.addHorizontalCap(topPts, topHolesCW, zTop, true);
  } else {
    concreteMb.addLoft(rings, false, true);
  }
  return topPts;
}

export function findNearestVertexIdx(pts, tx, ty) {
  let best = 0, bestD2 = Infinity;
  for (let i = 0; i < pts.length; i++) {
    const dx = pts[i][0] - tx, dy = pts[i][1] - ty;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestD2) { bestD2 = d2; best = i; }
  }
  return best;
}

/**
 * Build a 100% watertight 2-manifold rounded quarter-circle concrete roof loft WITH an authentic
 * open-side recessed roof basin (`vana na zához`, zDeck = zTop - drop) and raised concrete curbs
 * (`+drop obruba`, z = zTop) along exposed walls, opening FLUSH at zDeck on banked embankment walls!
 *
 * `buildZonesFn(top2D)` returns `{ curbs: [{ iStart, iEnd, rimInnerMidPts, basinInnerMidPts }, ...] }`.
 * Returns `{ topPts, basinFloorCCW, zDeck }`.
 */
export function addOpenSideCurbedRoofLoft(concreteMb, rawPoly, cornerRadii, zWallTop, zTop, rRoof, steps = 8, arcSegs = 4, drop = 0.10, buildZonesFn = null) {
  if (!buildZonesFn || !(drop > 0.005)) {
    const topPts = addRoundedRoofLoft(concreteMb, rawPoly, cornerRadii, zWallTop, zTop, rRoof, steps, arcSegs, null);
    return { topPts, basinFloorCCW: topPts, zDeck: zTop };
  }
  const top2D = ensureCCW(buildInsetRoundedRing(rawPoly, cornerRadii, rRoof, arcSegs));
  const N = top2D.length;
  const zones = buildZonesFn(top2D);
  if (!zones || !Array.isArray(zones.curbs) || zones.curbs.length === 0) {
    const topPts = addRoundedRoofLoft(concreteMb, rawPoly, cornerRadii, zWallTop, zTop, rRoof, steps, arcSegs, null);
    return { topPts, basinFloorCCW: topPts, zDeck: zTop };
  }
  const { curbs } = zones;
  const isCurbed = new Uint8Array(N);
  const curbByStart = new Map();
  for (const c of curbs) {
    curbByStart.set(c.iStart, c);
    let idx = c.iStart;
    for (let guard = 0; guard <= N; guard++) {
      isCurbed[idx] = 1;
      if (idx === c.iEnd) break;
      idx = (idx + 1) % N;
    }
  }

  const zDeck = zTop - drop;
  const rings3D = [];
  for (let k = 0; k <= steps; k++) {
    const th = (Math.PI / 2) * (k / steps);
    const ins = rRoof * (1 - Math.cos(th));
    const sinT = Math.sin(th);
    const pts2 = k === steps ? top2D : ensureCCW(buildInsetRoundedRing(rawPoly, cornerRadii, ins, arcSegs));
    rings3D.push(pts2.map((p, i) => [
      p[0],
      p[1],
      k === steps
        ? (isCurbed[i] ? zTop : zDeck)
        : (zWallTop + (rRoof - (isCurbed[i] ? 0 : drop)) * sinT),
    ]));
  }
  // 1. Outer quarter-circle roof fillet walls (matching vertical walls below at k=0 bitwise!)
  for (let k = 0; k < steps; k++) {
    const a = rings3D[k], b = rings3D[k + 1];
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N;
      concreteMb.addQuadPts(a[i], a[j], b[j], b[i]);
    }
  }

  // 2. Each raised curb flat top cap (zTop) + inner sloped bevel (zTop -> zDeck)
  for (const c of curbs) {
    const outerArc = [];
    let idx = c.iStart;
    for (let guard = 0; guard <= N; guard++) {
      outerArc.push(top2D[idx]);
      if (idx === c.iEnd) break;
      idx = (idx + 1) % N;
    }
    const rimMid = c.rimInnerMidPts || [];
    const basMid = c.basinInnerMidPts || [];
    const curbCapPoly = [...outerArc, ...rimMid.slice().reverse()];
    concreteMb.addHorizontalCap(curbCapPoly, [], zTop, true);

    const rimLine = [top2D[c.iStart], ...rimMid, top2D[c.iEnd]];
    const basLine = [top2D[(c.iStart - 1 + N) % N], ...basMid, top2D[(c.iEnd + 1) % N]];
    for (let k = 0; k < rimLine.length - 1; k++) {
      concreteMb.addQuadPts(
        [rimLine[k][0], rimLine[k][1], zTop],
        [rimLine[k + 1][0], rimLine[k + 1][1], zTop],
        [basLine[k + 1][0], basLine[k + 1][1], zDeck],
        [basLine[k][0], basLine[k][1], zDeck]
      );
    }
  }

  // 3. Flat recessed basin floor cap (zDeck) — open flush along all banked edges!
  let startOpen = 0;
  while (startOpen < N && isCurbed[startOpen]) startOpen++;
  const basinLoop = [];
  let cur = startOpen;
  for (let guard = 0; guard < N + 2; guard++) {
    if (!isCurbed[cur]) {
      basinLoop.push(top2D[cur]);
      cur = (cur + 1) % N;
    } else {
      const c = curbByStart.get(cur);
      if (c && c.basinInnerMidPts) {
        for (const bp of c.basinInnerMidPts) basinLoop.push(bp);
      }
      cur = c ? ((c.iEnd + 1) % N) : ((cur + 1) % N);
    }
    if (cur === startOpen) break;
  }
  const basinFloorCCW = ensureCCW(basinLoop);
  concreteMb.addHorizontalCap(basinFloorCCW, [], zDeck, true);
  return { topPts: top2D, basinFloorCCW, zDeck };
}

/**
 * Build a smooth watertight roof turf cap seated strictly INSIDE a recessed roof basin polygon
 * (`basinPolyCCW` at `zDeck`) with 0.000 mm³ overlap against surrounding curbs, slopes, and periscopes!
 * Supports:
 *  - `seamChains`: banked open edges where `parts.mound` meets `parts.grass` flush (`earthMound=true`).
 *  - `moundTexture`: deterministic organic 3D turf/soil micro-relief (watertight, zero collision).
 */
export function addBasinGrassCap(grassMb, basinPolyCCW, zDeck, zCrown, cutouts = [], shrinkBase = 0.02, shrinkTop = 0.07, extraOpts = null) {
  const zBot = zDeck + 0.002;
  const effRise = Math.max(0.06, zCrown - zBot);
  const seamChains = (extraOpts && extraOpts.seamChains) || null;
  const hasSeams = Boolean(seamChains && seamChains.length > 0);
  const rawBasin = ensureCCW(cleanSimpleRing2D(ensureCCW(basinPolyCCW), 0.02));
  const insetBase = ensureCCW(cleanSimpleRing2D(insetPolygonCCW(rawBasin, shrinkBase), 0.02));
  // Along banked open edges (when earthMound=true), extend base ring right up to the banked edge
  // so roof turf & embankment meet seamlessly with ZERO valley!
  const basePoly = (hasSeams && rawBasin.length === insetBase.length)
    ? blendRingToBankedSeams(rawBasin, insetBase, seamChains, 0.24)
    : insetBase;
  const layers = 7;
  const polyRings = [];
  const effShrinkTop = shrinkTop;
  for (let i = 0; i <= layers; i++) {
    const t = i / layers;
    // Ease-in taper so lower slope rises smoothly from basin edge and top rounds softly (zero sharp edge!)
    const ins = effShrinkTop * Math.pow(t, 1.35);
    let pts = ins > 1e-5 ? ensureCCW(cleanSimpleRing2D(insetPolygonCCW(basePoly, ins), 0.02)) : basePoly;
    if (hasSeams && pts.length === basePoly.length) {
      // Keep lower rings flush along banked seam, curving softly inward only near the very crown!
      const seamLock = Math.max(0, 1 - Math.pow(t, 2.2));
      if (seamLock > 0.05) {
        const blended = blendRingToBankedSeams(basePoly, pts, seamChains, 0.24);
        pts = pts.map((p, idx) => [
          p[0] + (blended[idx][0] - p[0]) * seamLock,
          p[1] + (blended[idx][1] - p[1]) * seamLock,
        ]);
      }
    }
    polyRings.push(pts);
  }
  const n0 = polyRings[0].length;
  if (!polyRings.every(r => r.length === n0)) {
    let cx = 0, cy = 0;
    for (const p of basePoly) { cx += p[0]; cy += p[1]; }
    cx /= n0; cy /= n0;
    for (let i = 1; i <= layers; i++) {
      const t = i / layers;
      const scale = 1 - 0.12 * Math.pow(t, 1.35);
      let pts = basePoly.map(([x, y]) => [cx + (x - cx) * scale, cy + (y - cy) * scale]);
      if (hasSeams) {
        const seamLock = Math.max(0, 1 - Math.pow(t, 2.2));
        const blended = blendRingToBankedSeams(basePoly, pts, seamChains, 0.24);
        pts = pts.map((p, idx) => [
          p[0] + (blended[idx][0] - p[0]) * seamLock,
          p[1] + (blended[idx][1] - p[1]) * seamLock,
        ]);
      }
      polyRings[i] = pts;
    }
  }
  const rings = buildSmoothDomeRings(polyRings, zBot, zBot + effRise, false);
  const useTex = Boolean(extraOpts && extraOpts.moundTexture);
  if (useTex) {
    const tmp = new MeshBuilder(1e-5);
    addLoftedCapWithHoles(tmp, rings, cutouts, 16, null);
    const texMb = applyTurfTextureToMesh(tmp, {
      zLockBottom: zBot,
      ampM: extraOpts.ampM != null ? extraOpts.ampM : 0.042,
      noiseScaleM: extraOpts.noiseScaleM != null ? extraOpts.noiseScaleM : 1.0,
      maxEdgeM: extraOpts.maxEdgeM != null ? extraOpts.maxEdgeM : 0.30,
      subdivRounds: 2,
      roofBoundaryCCW: basePoly,
      seamChains,
      cutouts,
      firingArcs: extraOpts.firingArcs || null,
      positiveOnly: true,
    });
    grassMb.mergeFrom(texMb, 1.0);
  } else {
    addLoftedCapWithHoles(grassMb, rings, cutouts, 16, null);
  }
}

/**
 * Generate crisp 2D CAD SVG section path for a bunker cut with optional +10 cm raised concrete curb(s)
 * on the left and/or right top edge(s), and open flush drainage on banked side(s) (matching 1937 ŘOP PO 11!).
 */
export function svgCurbedSectionPath(xL, xR, yGround, yTop, rPx, curbLeft, curbRight, dropPx, rimPx, slopePx) {
  const yFil = yTop + rPx;
  const yBas = (curbLeft || curbRight) ? (yTop + dropPx) : yTop;
  const yLTop = curbLeft ? yTop : yBas;
  const yRTop = curbRight ? yTop : yBas;
  const rL = curbLeft ? rPx : Math.max(2, rPx - dropPx);
  const rR = curbRight ? rPx : Math.max(2, rPx - dropPx);
  const segs = [
    `M ${xL.toFixed(1)},${yGround.toFixed(1)}`,
    `L ${xL.toFixed(1)},${yFil.toFixed(1)}`,
    `A ${rPx.toFixed(1)},${rL.toFixed(1)} 0 0,1 ${(xL + rPx).toFixed(1)},${yLTop.toFixed(1)}`,
  ];
  if (curbLeft) {
    segs.push(`L ${(xL + rPx + rimPx).toFixed(1)},${yTop.toFixed(1)}`);
    segs.push(`L ${(xL + rPx + rimPx + slopePx).toFixed(1)},${yBas.toFixed(1)}`);
  }
  if (curbRight) {
    segs.push(`L ${(xR - rPx - rimPx - slopePx).toFixed(1)},${yBas.toFixed(1)}`);
    segs.push(`L ${(xR - rPx - rimPx).toFixed(1)},${yTop.toFixed(1)}`);
  }
  segs.push(`L ${(xR - rPx).toFixed(1)},${yRTop.toFixed(1)}`);
  segs.push(`A ${rPx.toFixed(1)},${rR.toFixed(1)} 0 0,1 ${xR.toFixed(1)},${yFil.toFixed(1)}`);
  segs.push(`L ${xR.toFixed(1)},${yGround.toFixed(1)} Z`);
  return segs.join(' ');
}

/**
 * Build watertight cylindrical bell/cupola shafts inside a TO concrete roof slab (zBot = hKorpus .. zTop = hTotal).
 * - Always punches the inner observer shaft (Ø 1,30–1,46 m) up from the ceiling of the upper floor!
 * - When `removable === true`, punches a through-going stepped cylindrical socket through the roof top so
 *   separate cast-steel armored bells (`parts.pancir`) drop in cleanly and sit on an internal concrete ledge!
 * Returns { bottomHolesCW, topHolesCW } to pass to addRoofBottomWithJoints & addRoundedRoofLoft.
 */
export function buildRoofBellShafts(roofC, elements, zBot, zTop, mmPerM, removable = false, opts = {}) {
  const bottomHolesCW = [];
  const topHolesCW = [];
  const clearM = (opts && opts.clearMm != null ? opts.clearMm : 0.28) / Math.max(1, mmPerM);
  const zLedge = Math.min(zTop - 0.35, zBot + Math.max(0.32, (zTop - zBot) * 0.24));
  const segs = 24;
  const circlePts = (cx, cy, r) => {
    const pts = [];
    for (let k = 0; k < segs; k++) {
      const a = (2 * Math.PI * k) / segs;
      pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
    return pts;
  };
  for (const el of elements || []) {
    if (el.zOffset) continue; // elevated hilltop bell sits above stepped tier
    const rOut = el.rSocket || el.rOuter || 1.03;
    const rIn = Math.max(0.48, el.rInner || (rOut - 0.32));
    const botRingCCW = ensureCCW(circlePts(el.x, el.y, rIn));
    const botRingCW  = ensureCW(botRingCCW);
    bottomHolesCW.push(botRingCW);

    if (removable) {
      const rSock = rOut + clearM;
      const topRingCCW = ensureCCW(circlePts(el.x, el.y, rSock));
      const topRingCW  = ensureCW(topRingCCW);
      topHolesCW.push(topRingCW);
      // Lower inner bore (zBot -> zLedge) facing inward
      for (let k = 0; k < segs; k++) roofC.addVerticalWall(botRingCW[k], botRingCW[(k + 1) % segs], zBot, zLedge);
      // Upward-facing horizontal seating ledge annulus (rIn .. rSock at zLedge)
      roofC.addHorizontalCap(topRingCCW, [botRingCW], zLedge, true);
      // Upper socket wall (zLedge -> zTop) facing inward
      for (let k = 0; k < segs; k++) roofC.addVerticalWall(topRingCW[k], topRingCW[(k + 1) % segs], zLedge, zTop);
    } else {
      // Non-removable bell: cylindrical observer shaft rises from zBot up to zShaftTop (just below dome floor)
      const zShaftTop = zTop - 0.14;
      for (let k = 0; k < segs; k++) roofC.addVerticalWall(botRingCW[k], botRingCW[(k + 1) % segs], zBot, zShaftTop);
      roofC.addHorizontalCap(botRingCCW, [], zShaftTop, false);
    }
  }
  return { bottomHolesCW, topHolesCW, zLedge };
}

function pointInPoly2D(px, py, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
    if (((yi > py) !== (yj > py)) && (px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-15) + xi)) {
      inside = !inside;
    }
  }
  return inside;
}

function minDistToPolyEdges(px, py, poly) {
  let best = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const l2 = dx * dx + dy * dy;
    const t = l2 > 1e-12 ? Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / l2)) : 0;
    const d = Math.hypot(px - (a[0] + t * dx), py - (a[1] + t * dy));
    if (d < best) best = d;
  }
  return best;
}

/**
 * Compute printable through-hole cutouts for R246 periscopes (clears mushroom cap r*1.38 + 0.28 mm radial print tolerance).
 */
export function periscopeCutouts(periscopes, mmPerM, enabled = true) {
  if (!enabled || !Array.isArray(periscopes) || !periscopes.length) return [];
  const clearM = 0.28 / Math.max(1, mmPerM || 11.5);
  return periscopes.map(p => ({ x: p.x, y: p.y, r: p.r * 1.38 + clearM }));
}

/**
 * Build a watertight lofted slab (`rings[0] .. rings[last]`) WITH optional vertical circular through-holes (`cutouts`)
 * and optional LEGO female underside sockets + male top studs (`legoOpts = { lego, mmPerM, socketPts, studPts }`).
 */
export function addLoftedCapWithHoles(mb, rings, cutouts = [], holeSegs = 16, legoOpts = null) {
  const botRing = ensureCCW(rings[0].pts);
  const topRing = ensureCCW(rings[rings.length - 1].pts);
  const zBot = rings[0].z;
  const zTop = rings[rings.length - 1].z;

  const acceptedPolysCCW = [];
  const makeCircleCCW = (cx, cy, r) => {
    const pts = [];
    for (let k = 0; k < holeSegs; k++) {
      const a = (2 * Math.PI * k) / holeSegs;
      pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
    return ensureCCW(pts);
  };
  if (Array.isArray(cutouts)) {
    for (const c of cutouts) {
      if (!c) continue;
      let candCCW = null;
      if (Array.isArray(c.poly) && c.poly.length >= 3) {
        const p = ensureCCW(c.poly);
        if (polyInsidePoly2D(p, topRing, 0.025) && acceptedPolysCCW.every(o => polysDisjoint2D(p, o, 0.025))) {
          candCCW = p;
        }
      }
      if (!candCCW && c.r > 0.01) {
        if (pointInPoly2D(c.x, c.y, topRing) && minDistToPolyEdges(c.x, c.y, topRing) > c.r + 0.025) {
          const cp = makeCircleCCW(c.x, c.y, c.r);
          if (acceptedPolysCCW.every(o => polysDisjoint2D(cp, o, 0.025))) candCCW = cp;
        }
      }
      if (candCCW) acceptedPolysCCW.push(candCCW);
    }
  }
  const hasLego = Boolean(
    legoOpts && legoOpts.lego &&
    ((legoOpts.socketPts && legoOpts.socketPts.length > 0) || (legoOpts.studPts && legoOpts.studPts.length > 0))
  );
  if (acceptedPolysCCW.length === 0 && !hasLego) {
    mb.addLoft(rings, true, true);
    return;
  }

  const holeRingsCW = acceptedPolysCCW.map(p => ensureCW(p));

  // Outer beveled side walls only (no solid bottom/top caps yet)
  mb.addLoft(rings, false, false);
  // Perforated bottom cap (with optional recessed female LEGO sockets)
  if (hasLego && legoOpts.socketPts && legoOpts.socketPts.length > 0) {
    addLegoSocketCap(mb, botRing, holeRingsCW, zBot, legoOpts.socketPts, legoOpts.mmPerM);
  } else {
    mb.addHorizontalCap(botRing, holeRingsCW, zBot, false);
  }
  // Perforated top cap (with optional welded male LEGO studs)
  if (hasLego && legoOpts.studPts && legoOpts.studPts.length > 0) {
    addLegoStudCap(mb, topRing, holeRingsCW, zTop, legoOpts.studPts, legoOpts.mmPerM);
  } else {
    mb.addHorizontalCap(topRing, holeRingsCW, zTop, true);
  }
  // Watertight inner cylinder walls connecting bottom & top hole rings (CW hole -> outward normals into hole!)
  for (const rcw of holeRingsCW) {
    for (let k = 0; k < rcw.length; k++) {
      mb.addVerticalWall(rcw[k], rcw[(k + 1) % rcw.length], zBot, zTop);
    }
  }
}

/**
 * Add smooth grass turf cap resting on top of the rounded concrete roof!
 * Optional `cutouts` (`[{ x, y, r }, ...]`) carves watertight through-holes for periscopes/bells/vents.
 * Optional `legoOpts = { lego, mmPerM, studPts }` turns the grass cap into a 3.2mm-min LEGO plate with
 * underside sockets (snapping onto roof LEGO studs) and top LEGO studs!
 * Optional `extraOpts = { moundTexture, seamChains, ampM, noiseScaleM, maxEdgeM, firingArcs, earDiscs }` enables
 * seamless banked-seam blending (when earthMound=true) and organic turf texture relief;
 * `earDiscs = [{ x, y, r }]` trims the grass footprint around TO bell ear aprons (Vilda 25.12.:
 * kolem zvonu nikdy tráva — ucho je jen beton a klesá k okrajům strměji).
 */
/**
 * Vilda 25.12.2026: „kolem zvonu nebyl kolem dokola zához — ucho, ve kterém je zvon,
 * už bylo jen betonové (a klesalo dolů k vnějším okrajům strměji).“
 * Ušní disky (bare-concrete ear aprons) kolem zvonů TO: oříznou footprint trávy o kruhové
 * oblasti uší až k obrysu střechy — tráva tak nikdy nedosahuje k okrajům v uších zvonů.
 * `discs = [{ x, y, r }]`; vrací { poly, radii } (CCW polygon + matching cornerRadii)
 * nebo null, když se nic nezměnilo. Per-disk shrink guard: u konkávních rohů může disk
 * odříznout samostatný ostrov (výsledek = 2 komponenty) — pak se disk zmenšuje (0,15 m kroky)
 * a při trvalém selhání se přeskočí (tráva zajde pod kužel ucha, v Z bez kolize).
 */
export function trimGrassPolyByEarDiscsCCW(poly, cornerRadii, discs) {
  if (!Array.isArray(discs) || discs.length === 0) return null;
  let pts = ensureCCW(poly.map(p => [p[0], p[1]]));
  let radii = (Array.isArray(cornerRadii) && cornerRadii.length === poly.length)
    ? cornerRadii.slice()
    : pts.map(() => 0.12);
  let changed = false;
  for (const d0 of discs) {
    if (!d0 || !(d0.r > 0.01) || !Number.isFinite(d0.x) || !Number.isFinite(d0.y)) continue;
    const res = _ropTrimOneDiscGuarded(pts, radii, d0);
    if (res) {
      pts = res.poly;
      radii = res.radii;
      changed = true;
    }
  }
  if (!changed) return null;
  return { poly: pts, radii };
}

/** polygon ∖ disk: boundary walk — hranice uvnitř disku nahradí obloukem kružnice
 *  (výkous do střechy). Vrací { poly, radii } | null (nedotýká se) | 'DISCONNECTED'. */
function _ropPolyMinusDiscWalk(pts, radii, cx, cy, r) {
  const n = pts.length;
  const EPS = 1e-9;
  const r2 = r * r;
  const dist2 = (p) => { const dx = p[0] - cx, dy = p[1] - cy; return dx * dx + dy * dy; };
  let startIdx = -1;
  for (let i = 0; i < n; i++) {
    if (dist2(pts[i]) >= r2 + 1e-6) { startIdx = i; break; }
  }
  if (startIdx < 0) return null;
  const events = [];
  for (let k = 0; k < n; k++) {
    const i = (startIdx + k) % n;
    const a = pts[i], b = pts[(i + 1) % n];
    const ax = a[0] - cx, ay = a[1] - cy;
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const A = dx * dx + dy * dy;
    if (A < EPS) continue;
    const B = 2 * (ax * dx + ay * dy);
    const C = ax * ax + ay * ay - r2;
    const disc = B * B - 4 * A * C;
    if (disc < EPS) continue;
    const sq = Math.sqrt(disc);
    const cand = [(-B - sq) / (2 * A), (-B + sq) / (2 * A)];
    for (const t of cand) {
      if (t < -1e-9 || t >= 1 - 1e-9) continue;
      const tt = Math.max(0, t);
      const x = a[0] + dx * tt, y = a[1] + dy * tt;
      events.push({ k, t: tt, x, y, ang: Math.atan2(y - cy, x - cx) });
    }
  }
  if (events.length === 0) return null;
  events.sort((p, q) => (p.k - q.k) || (p.t - q.t));
  if (events.length % 2 !== 0) return 'DISCONNECTED'; // tangence/degenerace — defenzivně
  const outPts = [];
  const outRadii = [];
  const ARC_STEP = 0.11;
  const pushKept = (i) => { outPts.push([pts[i][0], pts[i][1]]); outRadii.push(radii[i] != null ? radii[i] : 0.12); };
  const norm = (a) => { while (a < 0) a += 2 * Math.PI; while (a >= 2 * Math.PI) a -= 2 * Math.PI; return a; };
  const midInPoly = (ang) => pointInPoly2D(cx + r * Math.cos(ang), cy + r * Math.sin(ang), pts);
  let evIdx = 0;
  for (let k = 0; k < n; k++) {
    pushKept((startIdx + k) % n);
    while (evIdx + 1 < events.length && events[evIdx].k === k) {
      const enter = events[evIdx];
      const exit = events[evIdx + 1];
      const cwTravel = norm(enter.ang - exit.ang);
      const ccwTravel = norm(exit.ang - enter.ang);
      const useCW = midInPoly(enter.ang - cwTravel / 2);
      const travel = useCW ? -cwTravel : ccwTravel;
      const steps = Math.max(4, Math.ceil(Math.abs(travel) / ARC_STEP));
      for (let s = 0; s <= steps; s++) {
        const a = enter.ang + travel * (s / steps);
        outPts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
        outRadii.push(0.05);
      }
      k = exit.k;
      evIdx += 2;
    }
  }
  if (outPts.length < 3) return null;
  const ded = _ropDedupeRing(outPts);
  if (ded.length < 3) return null;
  const dedRadii = outRadii.slice(0, ded.length);
  if (_ropRingHasSpike(ded) || !isRingNonSelfIntersecting(ded)) return 'DISCONNECTED';
  return { poly: ded, radii: dedRadii };
}


/** Vzdálenosti disku od polygonu: k nejbližší HRANĚ a k nejbližšímu VRCHOLU. */
function _ropNearestEdgeAndVertexDist(pts, cx, cy) {
  let edgeDist = Infinity;
  let vertexDist = Infinity;
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const L2 = dx * dx + dy * dy || 1e-12;
    let t = ((cx - a[0]) * dx + (cy - a[1]) * dy) / L2;
    t = Math.max(0, Math.min(1, t));
    const d = Math.hypot(cx - (a[0] + t * dx), cy - (a[1] + t * dy));
    if (d < edgeDist) edgeDist = d;
    const vd = Math.hypot(cx - a[0], cy - a[1]);
    if (vd < vertexDist) vertexDist = vd;
  }
  return { edgeDist, vertexDist };
}

/** Jeden ušní disk s guardem: zkus plný poloměr, pak SNAP kandidáta mezi
 *  (nejbližší hrana + 0,03) a (nejbližší vrchol − 0,03) — tam je kousnutí vždy
 *  jednoduché (disk protíná jednu hranu, žádný vrchol nespolkne) — a pak jemnou
 *  mřížku (0,02 m). Vrací { poly, radii } | null (nic nedotknutelné). */
function _ropTrimOneDiscGuarded(pts, radii, d0) {
  const cands = [];
  if (d0.r > 0.01) cands.push(d0.r);
  const nv = _ropNearestEdgeAndVertexDist(pts, d0.x, d0.y);
  // Funkční okno poloměru: (dist k nejbližší hraně, dist k nejbližšímu vrcholu) — tam
  // kousnutí vždy protíná jedinou hranu a nespolkne žádný vrchol (jednoduchý výsledek).
  // Okno může být velmi tenké (to-srub křídlový roh: 0,039 m) — proto střed okna,
  // ne pevné marže.
  if (nv.vertexDist > nv.edgeDist + 0.012) {
    const snap = Math.min(nv.vertexDist - 0.006, Math.max(nv.edgeDist + 0.006, d0.r));
    if (snap > 0.05 && Math.abs(snap - d0.r) > 1e-6) cands.push(snap);
  }
  for (let shrink = 0.02; shrink <= 1.20 + 1e-9; shrink += 0.02) {
    cands.push(Math.max(0.5, d0.r - shrink));
  }
  for (const r of cands) {
    const res = _ropPolyMinusDiscWalk(pts, radii, d0.x, d0.y, r);
    if (res === null) continue; // tento poloměr polygon nedotýká (menší už taky ne)
    if (res === 'DISCONNECTED') continue;
    return res;
  }
  return null;
}

function _ropDedupeRing(pts, eps = 1e-6) {
  const out = [];
  for (const p of pts) {
    if (out.length) {
      const q = out[out.length - 1];
      if (Math.hypot(p[0] - q[0], p[1] - q[1]) < eps) continue;
    }
    out.push([p[0], p[1]]);
  }
  while (out.length > 1) {
    const a = out[0], b = out[out.length - 1];
    if (Math.hypot(a[0] - b[0], a[1] - b[1]) < eps) out.pop(); else break;
  }
  return out;
}

function _ropRingHasSpike(pts, eps = 1e-4) {
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[i], c = pts[(i + 2) % n];
    if (Math.hypot(a[0] - c[0], a[1] - c[1]) < eps) return true;
  }
  return false;
}

/** polygon ∖ disk (Sutherland–Hodgman proti pravidelnému 48úhelníku, keep = vně).
 *  Vrací CCW pole bodů, null (disk polygon nedotkl / vymazal ho celý), nebo 'DISCONNECTED'
 *  (disk odříznul samostatný ostrov — např. křídlo střechy; volající má zmenšit disk). */
function _ropPolyOutsideDiscSH(pts, cx, cy, r) {
  let cur = pts.map(p => [p[0], p[1]]);
  const SEGS = 48;
  const EPS = 1e-12;
  for (let k = 0; k < SEGS && cur.length > 2; k++) {
    const a1 = (2 * Math.PI * k) / SEGS, a2 = (2 * Math.PI * (k + 1)) / SEGS;
    const p1x = cx + r * Math.cos(a1), p1y = cy + r * Math.sin(a1);
    const ex = cx + r * Math.cos(a2) - p1x, ey = cy + r * Math.sin(a2) - p1y;
    const nxt = [];
    const n = cur.length;
    for (let i = 0; i < n; i++) {
      const A = cur[i], B = cur[(i + 1) % n];
      const sa = ex * (A[1] - p1y) - ey * (A[0] - p1x); // >0 = vlevo = UVNITŘ 48úhelníku
      const sb = ex * (B[1] - p1y) - ey * (B[0] - p1x);
      const keepA = sa <= EPS;
      const keepB = sb <= EPS;
      if (keepA) nxt.push(A);
      if (keepA !== keepB) {
        const t = sa / (sa - sb);
        nxt.push([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t]);
      }
    }
    cur = nxt;
  }
  cur = _ropDedupeRing(cur);
  if (cur.length < 3) return null; // polygon vymizel celý (vše uvnitř disku)
  if (cur.length === pts.length) {
    let same = true;
    for (let i = 0; i < cur.length; i++) {
      if (Math.abs(cur[i][0] - pts[i][0]) > 1e-9 || Math.abs(cur[i][1] - pts[i][1]) > 1e-9) { same = false; break; }
    }
    if (same) return null; // disk polygon nedotkl
  }
  if (_ropRingHasSpike(cur) || !isRingNonSelfIntersecting(cur)) return 'DISCONNECTED';
  return cur;
}

/** Otoč ring tak, aby začínal v bodě s MAXIMÁLNÍ min-vzdáleností od daných disků
 *  (společný kotvicí bod pro všechna patra prstců — jinak by resample zkřížil stěny loftu). */
function _ropRotateRingToDiscAnchor(pts, discs) {
  if (!discs || !discs.length) return pts.map(q => [q[0], q[1]]);
  let bestI = 0, bestV = -Infinity;
  for (let i = 0; i < pts.length; i++) {
    let dmin = Infinity;
    for (const d of discs) {
      const dd = Math.hypot(pts[i][0] - d.x, pts[i][1] - d.y);
      if (dd < dmin) dmin = dd;
    }
    if (dmin > bestV) { bestV = dmin; bestI = i; }
  }
  return pts.slice(bestI).concat(pts.slice(0, bestI));
}

/** Všechny ringy otočí tak, aby index 0 ležel NA STEJNÉM místě hranice (nejbližší bod
 *  k ringu 0) — jinak resample rovnoměrnou délkou zamíchá k-korespondenci mezi ringy
 *  a loft vygeneruje zdi tažené napříč střechou (vchodovy: 13,5m segmenty, tráva nad zvonem). */
function _ropAlignRingsToRing0(rings) {
  if (!rings || rings.length < 2) return rings;
  const a0 = rings[0][0];
  return rings.map((r, i) => {
    if (i === 0) return r;
    let bestI = 0, bestD = Infinity;
    for (let k = 0; k < r.length; k++) {
      const dd = Math.hypot(r[k][0] - a0[0], r[k][1] - a0[1]);
      if (dd < bestD) { bestD = dd; bestI = k; }
    }
    return r.slice(bestI).concat(r.slice(0, bestI));
  });
}

/** Resample uzavřeného CCW ringu na přesně M bodů rovnoměrně podle obloukové délky. */
function _ropResampleRingByArclengthCCW(pts, M) {
  const P = ensureCCW(pts.map(p => [p[0], p[1]]));
  const n = P.length;
  if (n < 3 || M < 3) return P;
  const segLen = [];
  let total = 0;
  for (let i = 0; i < n; i++) {
    const a = P[i], b = P[(i + 1) % n];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    segLen.push(L);
    total += L;
  }
  if (total < 1e-9) return P;
  const step = total / M;
  const out = [];
  let seg = 0, acc = 0;
  for (let k = 0; k < M; k++) {
    const target = k * step;
    while (seg < n - 1 && acc + segLen[seg] < target) { acc += segLen[seg]; seg++; }
    const L = segLen[seg] || 1e-9;
    const tt = Math.min(1, Math.max(0, (target - acc) / L));
    const a = P[seg], b = P[(seg + 1) % n];
    out.push([a[0] + (b[0] - a[0]) * tt, a[1] + (b[1] - a[1]) * tt]);
  }
  return out;
}

/** Ořízni ring o ušní disky PO JEDNOM, s guardem: u konkávních rohů může disk
 *  odříznout celý „křídlový vrchol“ (výsledek = 2 komponenty, walk vrátí
 *  'DISCONNECTED'). V takovém případě se DANÝ disk zmenšuje (0,15 m kroky), dokud
 *  výsledek není jednoduchý; při selhání se disk pro ten ring přeskočí (tráva pak
 *  zajde pod kužel ucha, což je v Z pod kuželem — viz Vilda 25.12.). */
function _ropTrimRingByEarDiscsGuarded(pts, discs) {
  let cur = pts.map(p => [p[0], p[1]]);
  let radii = cur.map(() => 0.12);
  for (const d0 of discs) {
    if (!d0 || !(d0.r > 0.01) || !Number.isFinite(d0.x) || !Number.isFinite(d0.y)) continue;
    const res = _ropTrimOneDiscGuarded(cur, radii, d0);
    if (res) {
      cur = res.poly;
      radii = res.radii;
    }
  }
  return cur;
}

export function addRoofGrassCap(grassMb, rawPoly, cornerRadii, zTop, rRoof, extraInset = 0.08, rise = 0.14, arcSegs = 4, cutouts = [], legoOpts = null, extraOpts = null) {
  const isLego = Boolean(legoOpts && legoOpts.lego);
  const mmPerM = (legoOpts && legoOpts.mmPerM) || 11.49;
  const seamChains = (!isLego && extraOpts && extraOpts.seamChains) || null;
  const hasSeams = Boolean(seamChains && seamChains.length > 0);
  // (hlášení Vildy 18.12. 17:41+17:42) univerzální pravidlo: zához sedí NA střeše bez kolize
  // (dřív −1 cm penetration do desky); LEGO drží flush (kit/stud spoje).
  const zBot = isLego ? zTop : (zTop + 0.002);
  const effRise = isLego ? Math.max(rise, LEGO_PLATE_MIN_H / mmPerM) : (rise + 0.01);
  const layers = isLego ? 5 : 7;
  // When earthMound is also ON, keep extraInset tighter on banked edges so grass meets mound flush!
  const effExtraInset = hasSeams ? Math.min(extraInset, 0.04) : extraInset;
  const taper = isLego ? 0.22 : (extraOpts && extraOpts.taper != null ? extraOpts.taper : 0.22);
  // Uši zvonů (Vilda 25.12.): oříznutí footprintu trávy o ušní disky — kolem zvonu jen beton.
  // Prstce stavíme z NEOŘEZANÉHO footprintu (naivní inset křižuje notch×hrana → self-intersecting
  // ring a buildSafeRoofPlateauRings by spadl do fallbacku); místo toho ořízneme každý prstenec
  // diskem ZVĚTŠENÝM o jeho erozní hloubku (exaktní Minkowski eroze = erode(roof∖disc, s)) a pak
  // všechna patra převzorkujeme na společný počet bodů (addLoft/blendRingToBankedSeams stejný count).
  let earDiscs = (extraOpts && Array.isArray(extraOpts.earDiscs) && extraOpts.earDiscs.length)
    ? extraOpts.earDiscs
    : null;
  const earTrim = (earDiscs && !isLego) ? trimGrassPolyByEarDiscsCCW(rawPoly, cornerRadii, earDiscs) : null;
  const effPoly = earTrim ? earTrim.poly : rawPoly;
  const effRadii = earTrim ? earTrim.radii : cornerRadii;
  const polyRingsRaw = buildSafeRoofPlateauRings(rawPoly, cornerRadii, rRoof, effExtraInset, taper, layers, arcSegs);
  let ringBase = polyRingsRaw;
  // LEGO: ring-o\u0159ez + resample zat\u00edm VYPNUT\u00fd (interakce seam-blend + ear-clip d\u00e1v\u00e1
  // newatertight desku = netisknutelnou). LEGO dr\u017e\u00ed p\u016fvodn\u00ed ringy (watertight); footprint trim
  // + stud/socket vylou\u010den\u00ed z u\u0161\u00ed z\u016fst\u00e1v\u00e1 \u2014 tr\u00e1va pod ku\u017eelem ucha je v\u017edy pod ku\u017eelem (Vilda 25.12.).
  const earHoleDiscs = [];
  if (earDiscs && earDiscs.length && !isLego) {
    const nl = Math.max(1, polyRingsRaw.length - 1);
    // Verdikt NEJDŘÍV na top ringu: disk, který tam nelze čistě oříznout (konkávní roh /
    // zcela uvnitř ringu), musí být hole-mode NA VŠECH ringech (kombinace trim+hole mezi
    // ringy láme loft). Zbývající disky trimují všechny ringy jednotně.
    {
      // Simulace NA VŠECH ringech: disk musí ořezat ČISTĚ každý ring, jinak hole-mode
      // na všech (kombinace oříznutých a neoříznutých ringů = tráva na bocích dómu nad zvonem).
      const badIdx = new Set();
      const circCuts = (cutouts || []).filter(c => c && c.r != null && Number.isFinite(c.x));
      for (let i = 0; i < polyRingsRaw.length; i++) {
        const sI = rRoof + effExtraInset + taper * (i / nl);
        let cur = polyRingsRaw[i].map(q => [q[0], q[1]]);
        const radii = cur.map(() => 0.12);
        for (let di = 0; di < earDiscs.length; di++) {
          if (badIdx.has(di)) continue;
          const g = { x: earDiscs[di].x, y: earDiscs[di].y, r: earDiscs[di].r + sI };
          const res = _ropTrimOneDiscGuarded(cur, radii, g);
          if (res) {
            // Ořez nesmí sežrat cizí cutouty (vez-ro: ear notch vs studna) — každý kruhový
            // cutout musí zůstat přísně uvnitř oříznutého ringu. VLASTNÍ teardrop zvonu
            // (cutout u disku, v notchu záměrně) je exempt — jinak by simulace zamítla
            // i čistý ořez (K-S 14: tráva by se vrátila do ucha).
            let ok = true;
            for (const c of circCuts) {
              const dc = Math.hypot(c.x - earDiscs[di].x, c.y - earDiscs[di].y);
              if (dc < earDiscs[di].r + 1.0) continue; // vlastní cutout zvonu
              const dAfter = minDistToPolyEdges(c.x, c.y, res.poly);
              if (dAfter < c.r + 0.05) {
                // Odmítni jen tehdy, když ořez situaci ZHORŠIL (vez-ro: notch sežral
                // hranu studny). Teardrop druhého zvonu ležící u hranice ringu už PŘED
                // ořezem (K-S 14: dist 2.16 vs r+0.05 2.19) je false positive!
                const dBefore = minDistToPolyEdges(c.x, c.y, cur);
                if (dAfter < dBefore - 1e-6) { ok = false; break; }
              }
            }
            if (ok) cur = res.poly;
            else badIdx.add(di);
          } else {
            badIdx.add(di);
          }
        }
      }
      if (badIdx.size) {
        earHoleDiscs.push(...earDiscs.filter((_, di) => badIdx.has(di)));
        earDiscs = earDiscs.filter((_, di) => !badIdx.has(di));
      }
    }
    ringBase = polyRingsRaw.map((pts, i) => {
      const sI = rRoof + effExtraInset + taper * (i / nl);
      const grown = earDiscs.map(d => ({ x: d.x, y: d.y, r: d.r + sI }));
      const trimmed = _ropTrimRingByEarDiscsGuarded(pts, grown);
      return _ropRotateRingToDiscAnchor(trimmed, grown);
    });
    ringBase = _ropAlignRingsToRing0(ringBase);
    let perimMax = 0;
    for (const r of ringBase) {
      let per = 0;
      for (let i = 0; i < r.length; i++) {
        const a = r[i], b = r[(i + 1) % r.length];
        per += Math.hypot(b[0] - a[0], b[1] - a[1]);
      }
      if (per > perimMax) perimMax = per;
    }
    let M = Math.max(96, Math.max(...ringBase.map(r => r.length)), Math.ceil(perimMax / 0.35));
    // Resample rovnou délkou chrupkuje rohy; u REFLEXNÍCH rohů notchu může chrup
    // překřížit sousední segment → self-intersectující ring → ear-clip triangulace
    // cap vygeneruje trojúhelníky PŘES otvor (vchodovy: tráva nad zvonem). Kontrola
    // jednoduchosti + zdvojnásobení M, dokud nevypadne; úplný fallback = bez resample.
    for (let attempt = 0; attempt < 4; attempt++) {
      const rs = ringBase.map(r => _ropResampleRingByArclengthCCW(r, M));
      const bad = rs.some(r => !isRingNonSelfIntersecting(ensureCCW(r)));
      if (!bad) { ringBase = rs; break; }
      if (attempt === 3) {
        // ani 8×M nepomohlo — nechme původní (neoříznuté) ringy, disky jdou do hole fallbacku
        earHoleDiscs.push(...earDiscs);
        earDiscs = [];
        ringBase = polyRingsRaw;
      } else {
        M *= 2;
      }
    }
    if (earHoleDiscs.length && Array.isArray(cutouts)) {
      // Hole-mode fallback (tvrz / rohové zvony): enclosed hole zmenšená přísně do top ringu —
      // nad zvonem nikdy tráva (ray-test qa-lo-all), apron zčásti travnatý, kužel ucha nad tím.
      const topRing = ringBase[ringBase.length - 1];
      for (const d of earHoleDiscs) {
        const dist = minDistToPolyEdges(d.x, d.y, topRing);
        let rHole = Math.min(d.r, dist - 0.10);
        // Nesmí překrývat ostatní cutouty (vez-ro: studna) — jinak by validace jednu
        // zahozena a zůstala by tráva nad otvorem, který měl být průchozí.
        for (const c of cutouts) {
          if (c.r == null || !Number.isFinite(c.x)) continue;
          const cap = Math.hypot(d.x - c.x, d.y - c.y) - c.r - 0.06;
          rHole = Math.min(rHole, cap);
        }
        if (rHole > 0.55) {
          cutouts.push({ x: d.x, y: d.y, r: rHole });
        }
      }
    }
  }
  const basePoly = ringBase[0];
  const polyRings = hasSeams
    ? ringBase.map((pts, i) => {
        const t = i / layers;
        const seamLock = Math.max(0, 1 - Math.pow(t, 2.2));
        if (seamLock <= 0.05 || pts.length !== basePoly.length) return pts;
        const blended = blendRingToBankedSeams(basePoly, pts, seamChains, 0.36, earDiscs);
        return pts.map((p, idx) => [
          p[0] + (blended[idx][0] - p[0]) * seamLock,
          p[1] + (blended[idx][1] - p[1]) * seamLock,
        ]);
      })
    : ringBase;
  const rings = buildSmoothDomeRings(polyRings, zBot, zBot + effRise, isLego);
  let passLego = null;
  if (isLego) {
    // Při ořezu uší se stud/socket grid počítá z OŘÍZNUTÉHO polygonu (jinak by kolíčky visely přes uši).
    // LEGO: grid V\u017edy z p\u016fvodn\u00edho (neo\u0159ezan\u00e9ho) footprintu \u2014 v\u00fdpo\u010det z o\u0159ezan\u00e9ho
    // earTrim polygonu d\u00e1v\u00e1 newatertight desku (bisect 25.12. 02:32). U\u0161i se vy\u0159ad\u00ed
    // \u010dist\u011b distan\u010dn\u00edm filtrem (stud/socket nikdy v uchu zvonu).
    let pts = legoOpts.studPts != null
      ? legoOpts.studPts
      : computeRoofLegoStuds(rawPoly, cornerRadii, rRoof, extraInset, arcSegs, mmPerM, cutouts);
    // POZOR: žádný ear filtr — LEGO ringy jsou neoříznuté (ring pipeline je pro LEGO
    // vypnutá), sockets/studs tedy nikdy nevisí přes hranici; blízko zvonů jsou pod
    // kuželem ucha (Vilda 25.12.: LEGO kompromis). Grid přitom sám respektuje grassCuts
    // (malé vyjížďky zvonů + větrány), takže v otvorech nikdy nestojí kolíček.

    if (earTrim) {
      // Resample ringu chamferuje rohy notchu; seam-blend posouva hranici o az 0.36 m.
      // Filtr proti FINALNIMU (seam-blen) spodnimu ringu + rezerva socket+sten — jinak by
      // socket protrhl hranici LEGO desky (newatertight).
      pts = pts.filter((q) => minDistToPolyEdges(q[0], q[1], polyRings[0]) > 0.30);
    }
    passLego = { lego: true, mmPerM, socketPts: pts, studPts: pts };
  }
  const useTex = Boolean(!isLego && extraOpts && extraOpts.moundTexture);
  if (useTex) {
    const tmp = new MeshBuilder(1e-5);
    addLoftedCapWithHoles(tmp, rings, cutouts, 16, null);
    const texMb = applyTurfTextureToMesh(tmp, {
      zLockBottom: zBot,
      ampM: extraOpts.ampM != null ? extraOpts.ampM : Math.min(0.075, Math.max(0.038, rise * 0.28)),
      noiseScaleM: extraOpts.noiseScaleM != null ? extraOpts.noiseScaleM : (rise > 0.20 ? 1.8 : 1.0),
      maxEdgeM: extraOpts.maxEdgeM != null ? extraOpts.maxEdgeM : (rise > 0.20 ? 0.65 : 0.34),
      subdivRounds: 2,
      roofBoundaryCCW: basePoly,
      seamChains,
      cutouts,
      firingArcs: extraOpts.firingArcs || null,
      positiveOnly: true,
    });
    grassMb.mergeFrom(texMb, 1.0);
  } else {
    addLoftedCapWithHoles(grassMb, rings, cutouts, 16, passLego);
  }
}

/**
 * Add periscope steel tubes R246 with hemispherical mushroom domes.
 * When `legoOpts = { lego: true, mmPerM }` and `hasGrass`, raises domes above the 3.2mm LEGO grass plate!
 */
export function addPeriscopesGeneric(metalMb, periscopes, zRoofTop, hasGrass = false, legoOpts = null) {
  let topRise = hasGrass ? 0.32 : 0.22;
  if (hasGrass && legoOpts && legoOpts.lego && legoOpts.mmPerM) {
    topRise = Math.max(topRise, (LEGO_PLATE_MIN_H + 1.1) / legoOpts.mmPerM);
  }
  for (const p of periscopes) {
    const zDomeBase = zRoofTop + topRise;
    metalMb.addCylinder(p.x, p.y, p.r, zRoofTop - 0.10, zDomeBase + 0.01, 16);
    metalMb.addCylinder(p.x, p.y, p.r * 1.32, zRoofTop - 0.03, zRoofTop + 0.05, 16);
    metalMb.addHemisphere(p.x, p.y, zDomeBase, p.r * 1.38, 6, 16);
  }
}

// =====================================================================
// INTERIOR CEILING PERISCOPES R246 + WATERTIGHT ROOF UNDERSIDE SOCKETS
// =====================================================================

export function isInteriorPeriscopesEnabled(spec) {
  return Boolean(
    spec &&
    spec.opts &&
    spec.opts.mode === 'interior' &&
    spec.opts.details &&
    spec.opts.details.periscopes !== false &&
    (!spec.opts.equipment || spec.opts.equipment.periscopes !== false) &&
    Array.isArray(spec.periscopes) &&
    spec.periscopes.length > 0
  );
}

export function computePeriscopeSocketDims(p, hRoofSafe, mmPerM) {
  const mpm = Math.max(1, mmPerM || 11.5);
  const pr = (p && Number.isFinite(p.r)) ? p.r : 0.075;
  const rTube = Math.max(0.056, Math.min(0.095, Math.max(pr * 0.80, 0.72 / mpm)));
  const rPeg = Math.min(0.115, Math.max(pr, 0.90 / mpm));
  const clearR = 0.22 / mpm;
  const clearH = 0.25 / mpm;
  const rSocket = rPeg + clearR;
  const maxSafeDepth = Math.max(0.07, Math.max(0.14, hRoofSafe) * 0.52);
  const socketDepth = Math.min(maxSafeDepth, Math.max(0.14, 2.4 / mpm));
  const pegLen = Math.max(0.05, socketDepth - clearH);
  const rFlange = Math.max(rSocket + 0.035, 0.145);
  return { rTube, rPeg, clearR, clearH, rSocket, socketDepth, pegLen, rFlange };
}

function _periMinEdgeDist2D(px, py, poly) {
  let best = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const l2 = dx * dx + dy * dy;
    const u = l2 > 1e-12 ? Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / l2)) : 0;
    const d = Math.hypot(px - (a[0] + u * dx), py - (a[1] + u * dy));
    if (d < best) best = d;
  }
  return best;
}

function _periRingBounds2D(ring) {
  let cx = 0, cy = 0;
  for (const pt of ring) { cx += pt[0]; cy += pt[1]; }
  cx /= ring.length; cy /= ring.length;
  let r = 0;
  for (const pt of ring) {
    const d = Math.hypot(pt[0] - cx, pt[1] - cy);
    if (d > r) r = d;
  }
  return { cx, cy, r };
}

function _periCircleCCW(cx, cy, r, segs = 16) {
  const pts = [];
  for (let k = 0; k < segs; k++) {
    const a = (2 * Math.PI * k) / segs;
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return ensureCCW(pts);
}

/**
 * Carve watertight circular blind sockets into the underside of `strecha` at `hKorpus`
 * so interior R246 periscopes plug cleanly into the ceiling slab.
 */
export function addPeriscopeRoofSockets(roofC, outerCCW, hKorpus, hRoofSafe, spec, existingHolesCW = [], pinsList = [], rimLegoPts = []) {
  if (!isInteriorPeriscopesEnabled(spec)) return [];
  const mpm = Math.max(1, spec.mmPerM || 11.5);
  const pinR = (spec.pins && Number.isFinite(spec.pins.r)) ? (spec.pins.r + (spec.pins.clearR || 0)) : (1.2 / mpm);
  const existingBounds = (existingHolesCW || []).filter(r => r && r.length >= 3).map(_periRingBounds2D);
  const holeRingsCW = [];
  const placedBounds = [];
  const segs = 16;

  for (const p of spec.periscopes) {
    const dims = computePeriscopeSocketDims(p, hRoofSafe, mpm);
    if (!pointInPoly2D(p.x, p.y, outerCCW)) continue;
    if (_periMinEdgeDist2D(p.x, p.y, outerCCW) < dims.rSocket + 0.025) continue;

    let blocked = false;
    if (Array.isArray(pinsList)) {
      for (const pin of pinsList) {
        if (Math.hypot(p.x - pin.x, p.y - pin.y) < dims.rSocket + pinR + 0.04) { blocked = true; break; }
      }
    }
    if (!blocked) {
      for (const hb of existingBounds) {
        if (Math.hypot(p.x - hb.cx, p.y - hb.cy) < dims.rSocket + hb.r + 0.03) { blocked = true; break; }
      }
    }
    if (!blocked) {
      for (const pb of placedBounds) {
        if (Math.hypot(p.x - pb.cx, p.y - pb.cy) < dims.rSocket + pb.r + 0.03) { blocked = true; break; }
      }
    }
    if (!blocked && Array.isArray(rimLegoPts) && rimLegoPts.length > 0) {
      const minLegoD = dims.rSocket + 3.8 / mpm;
      for (const lp of rimLegoPts) {
        const lx = Array.isArray(lp) ? lp[0] : lp.x;
        const ly = Array.isArray(lp) ? lp[1] : lp.y;
        if (Math.hypot(p.x - lx, p.y - ly) < minLegoD) { blocked = true; break; }
      }
    }
    if (blocked) continue;

    const ringCCW = _periCircleCCW(p.x, p.y, dims.rSocket, segs);
    const ringCW = ensureCW(ringCCW);
    const zSockTop = hKorpus + dims.socketDepth;
    for (let k = 0; k < segs; k++) {
      roofC.addVerticalWall(ringCW[k], ringCW[(k + 1) % segs], hKorpus, zSockTop);
    }
    roofC.addHorizontalCap(ringCCW, [], zSockTop, false);
    holeRingsCW.push(ringCW);
    placedBounds.push({ cx: p.x, cy: p.y, r: dims.rSocket });
  }
  return holeRingsCW;
}

/**
 * Build one watertight, high-detail ceiling-hung interior periscope R246 matching `crew-library.js`.
 * Bottoms of both handle grips and lower prism cap sit flush at `zBot` for support-free upright printing.
 */
export function addInteriorPeriscopeR246(metalMb, gripMb, px, py, zFloor, zCeil, eyeAng, dims) {
  const hInt = Math.max(1.2, zCeil - zFloor);
  const zEye = zFloor + Math.min(1.58, hInt - 0.34);
  const zBot = zEye - 0.12;
  const ux = Math.cos(eyeAng), uy = Math.sin(eyeAng);
  const tx = -uy, ty = ux;
  const pt = (dU, dT, z) => [px + dU * ux + dT * tx, py + dU * uy + dT * ty, z];
  const ptXY = (dU, dT) => [px + dU * ux + dT * tx, py + dU * uy + dT * ty];

  // Lower optical prism cap + housing (facing observer along +u)
  const [capX, capY] = ptXY(0.03, 0);
  metalMb.addRotatedBox(capX, capY, 0.14, 0.13, eyeAng, zBot, zBot + 0.04);
  metalMb.addRotatedBox(capX, capY, 0.15, 0.14, eyeAng, zBot + 0.02, zEye + 0.08);

  // Rubber eyepiece guard facing observer (+u)
  gripMb.addLimb(pt(0.09, 0, zEye), pt(0.18, 0, zEye), 0.036, 0.044, 12);

  // Twin rotating handle cross-arms & vertical dark rubber/wood grips (flush at zBot!)
  for (const sy of [-1, +1]) {
    metalMb.addLimb(pt(0.04, sy * 0.065, zBot + 0.06), pt(0.19, sy * 0.105, zBot + 0.06), 0.017, 0.016, 8);
    const [gx, gy] = ptXY(0.19, sy * 0.105);
    gripMb.addCylinder(gx, gy, 0.023, zBot, zBot + 0.12, 10);
  }

  // Elevation collar + locking knob
  const rCollar = Math.max(0.088, dims.rTube * 1.38);
  metalMb.addCylinder(px, py, rCollar, zEye + 0.06, zEye + 0.14, 16);
  metalMb.addLimb(pt(0, 0.075, zEye + 0.10), pt(0, 0.125, zEye + 0.10), 0.014, 0.018, 8);

  // Main vertical sighting tube (overlaps cleanly with housing & conical collar)
  metalMb.addCylinder(px, py, dims.rTube, zEye + 0.06, zCeil - 0.03, 16);

  // Support-free 45° conical transition collar -> ceiling mounting flange
  const coneBot = zCeil - 0.12;
  const coneTop = zCeil - 0.04;
  metalMb.addLoft([
    { z: coneBot, pts: _periCircleCCW(px, py, dims.rTube * 0.99, 18) },
    { z: coneTop, pts: _periCircleCCW(px, py, dims.rFlange, 18) },
  ], true, true);

  // Ceiling underside mounting flange + 4 bolt heads
  metalMb.addCylinder(px, py, dims.rFlange, zCeil - 0.045, zCeil, 18);
  const boltR = dims.rFlange * 0.78;
  for (let bi = 0; bi < 4; bi++) {
    const ba = (Math.PI / 4) + bi * (Math.PI / 2);
    metalMb.addSphere(px + boltR * Math.cos(ba), py + boltR * Math.sin(ba), zCeil - 0.045, 0.014, 4, 6);
  }

  // Top mounting peg for blind roof socket (+ top chamfer for easy insertion)
  const zPegChBot = zCeil + Math.max(0.02, dims.pegLen - 0.015);
  const zPegTop = zCeil + dims.pegLen;
  metalMb.addCylinder(px, py, dims.rPeg, zCeil - 0.01, zPegChBot + 0.004, 16);
  metalMb.addLoft([
    { z: zPegChBot, pts: _periCircleCCW(px, py, dims.rPeg, 16) },
    { z: zPegTop,   pts: _periCircleCCW(px, py, dims.rPeg * 0.84, 16) },
  ], true, true);

  return { zBot, zEye, zCeil, zPegTop };
}

function _periWrapAngleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return Math.abs(d);
}

/**
 * Generate all interior R246 periscopes for a bunker (both assembled in-situ and upright flat print-plate).
 * Crew-held periscopes are placed in `heldMb` (merged into `korpus.combinedMesh`); unmanned ones in `unheldMb`
 * (kept in `parts.equipment` and `parts.interiorPeriscopes` so they never float mid-air when roof is lifted!).
 */
export function buildInteriorPeriscopesForBunker(spec, opts = {}) {
  if (!isInteriorPeriscopesEnabled(spec)) return null;
  const mmPerM = spec.mmPerM;
  const mpm = Math.max(1, mmPerM || 11.5);
  const {
    hFloorFn = null,
    zCeilFn = null,
    hRoofSafe = null,
    crewPositions = (spec.crew && spec.crew.positions) || [],
    roomCentroidXY = null,
    floorTag = 'upper',
  } = opts;

  const curbDrop = (spec.opts && spec.opts.details && spec.opts.details.roofCurb && spec.curb && spec.curb.drop)
    ? spec.curb.drop
    : ((spec.opts && spec.opts.details && spec.opts.details.roofCurb) ? 0.14 : 0);
  const hRoofBase = hRoofSafe != null
    ? hRoofSafe
    : Math.max(0.18, (spec.dimsM.hRoof || (spec.dimsM.hTotal - spec.dimsM.hKorpus)) - curbDrop);

  const sameFloorCrew = Array.isArray(crewPositions)
    ? crewPositions.filter(c => !c.floor || c.floor === floorTag)
    : [];
  const crewEnabled = Boolean(spec.opts && spec.opts.equipment && spec.opts.equipment.crew);

  const allMb = new MeshBuilder(1e-5);
  const allMetal = new MeshBuilder(1e-5);
  const allGrip = new MeshBuilder(1e-5);
  const heldMb = new MeshBuilder(1e-5);
  const unheldMb = new MeshBuilder(1e-5);
  const printPlateMb = new MeshBuilder(1e-5);
  const items = [];
  let heldCount = 0;
  let unheldCount = 0;

  const n = spec.periscopes.length;
  const plateSpacing = Math.max(0.56, 6.0 / mpm);

  for (let i = 0; i < n; i++) {
    const p = spec.periscopes[i];
    const zFlr = hFloorFn ? hFloorFn(p) : spec.dimsM.hFloor;
    const zCeil = zCeilFn ? zCeilFn(p) : spec.dimsM.hKorpus;
    const dims = computePeriscopeSocketDims(p, hRoofBase, mpm);

    // Check if a periscope observer holds this R246
    let heldByCrew = false;
    let obs = null;
    if (crewEnabled && sameFloorCrew.length) {
      let bestD = Infinity;
      for (const c of sameFloorCrew) {
        const isPeriRole = c.pose === 'periscope' || /periskop/i.test(c.role || '');
        if (!isPeriRole) continue;
        const d = Math.hypot(c.x - p.x, c.y - p.y);
        if (d >= 0.24 && d <= 0.52 && d < bestD) {
          bestD = d;
          obs = c;
        }
      }
      if (obs) heldByCrew = true;
    }

    let eyeAng;
    if (heldByCrew) {
      eyeAng = Math.atan2(obs.y - p.y, obs.x - p.x);
    } else {
      const cx = roomCentroidXY ? roomCentroidXY[0] : 0;
      const cy = roomCentroidXY ? roomCentroidXY[1] : (p.y - 1.0);
      eyeAng = Math.atan2(cy - p.y, cx - p.x);
      // Avoid clipping nearby crewmen (even when crew === false, for bare-equipment collision QA!)
      let nearest = null;
      let nearestD = Infinity;
      for (const c of sameFloorCrew) {
        const d = Math.hypot(c.x - p.x, c.y - p.y);
        if (d < 0.48 && d < nearestD) { nearestD = d; nearest = c; }
      }
      if (nearest) {
        const angToCrew = Math.atan2(nearest.y - p.y, nearest.x - p.x);
        if (_periWrapAngleDiff(eyeAng, angToCrew) < (70 * Math.PI) / 180) {
          eyeAng = angToCrew + Math.PI;
        }
      }
    }

    const pMetal = new MeshBuilder(1e-5);
    const pGrip = new MeshBuilder(1e-5);
    const info = addInteriorPeriscopeR246(pMetal, pGrip, p.x, p.y, zFlr, zCeil, eyeAng, dims);
    allMetal.mergeFrom(pMetal, 1.0);
    allGrip.mergeFrom(pGrip, 1.0);
    allMb.mergeFrom(pMetal, 1.0);
    allMb.mergeFrom(pGrip, 1.0);
    if (heldByCrew) {
      heldMb.mergeFrom(pMetal, 1.0);
      heldMb.mergeFrom(pGrip, 1.0);
      heldCount++;
    } else {
      unheldMb.mergeFrom(pMetal, 1.0);
      unheldMb.mergeFrom(pGrip, 1.0);
      unheldCount++;
    }

    // Upright flat print-plate copy centered around XY=0, zBot = 0
    const plateX = (i - (n - 1) * 0.5) * plateSpacing;
    const hInt = Math.max(1.2, zCeil - zFlr);
    const zEyeRel = Math.min(1.58, hInt - 0.34);
    const zBotRel = zEyeRel - 0.12;
    const plM = new MeshBuilder(1e-5);
    const plG = new MeshBuilder(1e-5);
    addInteriorPeriscopeR246(plM, plG, plateX, 0, -zBotRel, hInt - zBotRel, -Math.PI / 2, dims);
    printPlateMb.mergeFrom(plM, 1.0);
    printPlateMb.mergeFrom(plG, 1.0);

    items.push({ x: p.x, y: p.y, eyeAng, heldByCrew, dims, ...info });
  }

  const submesh = {
    key: 'periscope',
    color: MATERIAL_COLORS.metal,
    positionsMm: allMb.toPositionArray(mmPerM),
    renderSubmeshes: [
      ...(allMetal.faces.length ? [{ key: 'periscope_metal', color: MATERIAL_COLORS.metal, positionsMm: allMetal.toPositionArray(mmPerM) }] : []),
      ...(allGrip.faces.length ? [{ key: 'periscope_grip', color: 0x5c3e26, positionsMm: allGrip.toPositionArray(mmPerM) }] : []),
    ],
  };
  const part = {
    label: `Vnitřní periskopy R246 (${items.length}× do slotů ve stropnici)`,
    mesh: printPlateMb,
    assembledMesh: allMb,
    qa: printPlateMb.verifyManifold(),
    assembledQa: allMb.verifyManifold(),
    count: items.length,
    heldCount,
    unheldCount,
  };
  return { allMb, allMetal, allGrip, heldMb, unheldMb, printPlateMb, submesh, part, count: items.length, heldCount, unheldCount, items };
}

/**
 * Add wooden gunner table + LK vz. 26 / TK vz. 37 machine gun aimed along unit firing direction `fireDir = [ux, uy]`
 * from inner embrasure point `embrInXY = [ox, oy]`.
 */
/** Vilda 11.12.2026: hlaveň má procházet STŘEDEM otvoru střílny → `zAxisM` je osa otvoru střílny nad podlahou;
 *  výchozí 1,30 m zůstává pro zpětnou kompatibilitu. Vrací { zAxis } pro QA. */
export function addGunTableAndMG(metalMb, woodMb, embrInXY, fireDir, hFloor, mmPerM, isHeavy = false, zAxisM = null, skipGrooveCover = false) {
  const ux = fireDir[0], uy = fireDir[1]; // outward firing direction
  const fx = -uy, fy = ux;                 // tangent perpendicular to firing axis
  const ang = Math.atan2(-uy, -ux);        // inward axis (-u)
  const zTable = hFloor + 0.90;
  const zAxis  = zAxisM == null ? hFloor + 1.30 : zAxisM;
  const tTop = Math.max(0.05, 0.65 / mmPerM);
  const legW = Math.max(0.06, 0.65 / mmPerM);

  const pt = (dIn, dTan, z) => [embrInXY[0] - dIn * ux + dTan * fx, embrInXY[1] - dIn * uy + dTan * fy, z];
  const box = (mb, in0, in1, t0, t1, z0, z1) => {
    const [cx, cy] = pt((in0 + in1) / 2, (t0 + t1) / 2, 0);
    mb.addRotatedBox(cx, cy, Math.abs(in1 - in0), Math.abs(t1 - t0), ang, z0, z1);
  };

  // Wooden firing table (stolek 90 cm) + 4 legs
  box(woodMb, 0.02, 0.56, -0.44, +0.44, zTable - tTop, zTable);
  const zLegBot = hFloor - 0.005;
  for (const dIn of [0.06, 0.50 - legW]) {
    for (const dT of [-0.40, +0.40 - legW]) {
      box(woodMb, dIn, dIn + legW, dT, dT + legW, zLegBot, zTable - tTop + 0.01);
    }
  }

  // Lafeta / mount cradle + MG receiver + barrel protruding slightly into embrasure throat!
  box(metalMb, 0.14, 0.44, -0.10, +0.10, zTable - 0.005, zTable + 0.06);
  const pBase = pt(0.29, 0, zTable + 0.05);
  const pCradle = pt(0.29, 0, zAxis - 0.04);
  metalMb.addLimb(pBase, pCradle, 0.045, 0.036, 10);
  // Receiver body
  box(metalMb, 0.06, isHeavy ? 0.52 : 0.46, -0.055, +0.055, zAxis - 0.055, zAxis + 0.055);
  // Barrel pointing out through embrasure — středem otvoru střílny (Vilda 11.12.2026)
  metalMb.addLimb(pt(0.08, 0, zAxis), pt(-0.34, 0, zAxis), isHeavy ? 0.030 : 0.022, isHeavy ? 0.024 : 0.018, 10);
  // Top magazine (LK vz. 26) or twin spade grips (TK vz. 37)
  if (!isHeavy) {
    box(metalMb, 0.18, 0.28, -0.022, +0.022, zAxis + 0.05, zAxis + 0.26);
    // Wooden shoulder stock
    box(woodMb, 0.45, 0.70, -0.035, +0.035, zAxis - 0.06, zAxis + 0.02);
  } else {
    box(metalMb, 0.50, 0.62, -0.09, -0.04, zAxis - 0.06, zAxis + 0.05);
    box(metalMb, 0.50, 0.62, +0.04, +0.09, zAxis - 0.06, zAxis + 0.05);
  }
  // Cooling trench cover (chladicí drážka R 410: 85×15 cm flush wooden cover 10 cm from lining under table;
  // skipped when real recessed concrete cooling grooves are carved in the floor!)
  if (!skipGrooveCover) {
    box(woodMb, 0.13, 0.28, -0.425, +0.425, hFloor - 0.005, hFloor + 0.003);
  }
  return { zAxis };
}

/**
 * Authoritative ŘOP R 410 barrel-cooling floor groove (85 × 15 cm, 12–18 cm deep):
 *   - 20 cm deep sump (s = 0.00..0.20 m): depth 18 cm
 *   -  5 cm 45° bevel (s = 0.20..0.25 m): depth 18 -> 13 cm
 *   - 60 cm sloped channel (s = 0.25..0.85 m): depth 13 -> 12 cm
 * Returns 8-vertex CW hole polygon at z = zFloor for `addLegoFloorTop` / `addHorizontalCap`
 * AND builds the exact matching watertight 2-manifold cavity (0 boundary, 0 non-manifold edges).
 */
export function coolingGrooveStations(g, zFloor = 0.50) {
  const L = g.length || 0.85;
  const W = g.width || 0.15;
  const ang = g.angle || 0;
  const ux = Math.cos(ang), uy = Math.sin(ang);
  const vx = -uy, vy = ux;
  const cx = g.cx, cy = g.cy;
  const maxD = Math.min(0.18, Math.max(0.06, zFloor - 0.06));
  const sc = maxD / 0.18;
  const sArr = [-L / 2, -L / 2 + 0.20 * (L / 0.85), -L / 2 + 0.25 * (L / 0.85), +L / 2];
  const dArr = [0.18 * sc, 0.18 * sc, 0.13 * sc, 0.12 * sc];
  const pt = (u, v) => [cx + u * ux + v * vx, cy + u * uy + v * vy];
  const A = sArr.map((u) => pt(u, -W / 2)); // -v side (sump -> shallow)
  const B = sArr.map((u) => pt(u, +W / 2)); // +v side (sump -> shallow)
  return { A, B, dArr };
}

export function makeCoolingGrooveHoleCW(g, zFloor = 0.50) {
  const { A, B } = coolingGrooveStations(g, zFloor);
  // CCW is A0->A1->A2->A3->B3->B2->B1->B0, so CW hole is B0->B1->B2->B3->A3->A2->A1->A0
  return [B[0], B[1], B[2], B[3], A[3], A[2], A[1], A[0]];
}

export function filterValidCoolingGrooves(grooves, roomPolyCCW, margin = 0.02) {
  if (!Array.isArray(grooves) || !grooves.length || !roomPolyCCW || roomPolyCCW.length < 3) return [];
  const poly = ensureCCW(roomPolyCCW);
  const valid = [];
  for (const g of grooves) {
    const { A, B } = coolingGrooveStations(g, 0.50);
    const corners = [A[0], A[3], B[3], B[0]];
    let ok = true;
    for (const [x, y] of corners) {
      if (!pointInPoly2D(x, y, poly) || minDistToPolyEdges(x, y, poly) < margin) {
        ok = false;
        break;
      }
    }
    if (ok) valid.push(g);
  }
  return valid;
}

export function addCoolingGrooveCavity(mb, g, zFloor) {
  const { A, B, dArr } = coolingGrooveStations(g, zFloor);
  const quad = (p0, p1, p2, p3) => {
    const i0 = mb.addVertex(p0[0], p0[1], p0[2]);
    const i1 = mb.addVertex(p1[0], p1[1], p1[2]);
    const i2 = mb.addVertex(p2[0], p2[1], p2[2]);
    const i3 = mb.addVertex(p3[0], p3[1], p3[2]);
    mb.addTri(i0, i1, i2);
    mb.addTri(i0, i2, i3);
  };
  const rimCW = [B[0], B[1], B[2], B[3], A[3], A[2], A[1], A[0]];
  const zBotCW = [
    zFloor - dArr[0], zFloor - dArr[1], zFloor - dArr[2], zFloor - dArr[3],
    zFloor - dArr[3], zFloor - dArr[2], zFloor - dArr[1], zFloor - dArr[0],
  ];
  // 8 vertical side quads matching CW hole rim edges 1-to-1 (opposite half-edge at zFloor)
  for (let i = 0; i < 8; i++) {
    const j = (i + 1) % 8;
    const p = rimCW[i], q = rimCW[j];
    quad(
      [p[0], p[1], zBotCW[i]],
      [q[0], q[1], zBotCW[j]],
      [q[0], q[1], zFloor],
      [p[0], p[1], zFloor]
    );
  }
  // 3 bottom floor quads (sump, 45° bevel, sloped channel) with +Z upward normal
  for (let k = 0; k < 3; k++) {
    const z0 = zFloor - dArr[k], z1 = zFloor - dArr[k + 1];
    quad(
      [A[k][0], A[k][1], z0],
      [A[k + 1][0], A[k + 1][1], z1],
      [B[k + 1][0], B[k + 1][1], z1],
      [B[k][0], B[k][1], z0]
    );
  }
}

/**
 * Place an R 410 cooling groove (85 × 15 cm) parallel to a CCW interior room wall edge p0 -> p1,
 * offset inward into the room by `offsetIn` (default 0.21 m = 3.5 cm lining + 10 cm gap + 7.5 cm half-width).
 */
export function makeCoolingGrooveAlongCCWEdge(p0, p1, offsetIn = 0.21, tCenter = 0.50) {
  const dx = p1[0] - p0[0], dy = p1[1] - p0[1], len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len; // inward normal for CCW edge p0 -> p1
  const mx = p0[0] + dx * tCenter, my = p0[1] + dy * tCenter;
  return {
    cx: mx + nx * offsetIn,
    cy: my + ny * offsetIn,
    angle: Math.atan2(dy, dx),
    length: 0.85,
    width: 0.15,
  };
}

/**
 * Compute start/end parametric span [uStart, uEnd] for wall timber lining along CCW room polygon edge `idx`.
 *  - Inner (concave) corners (cross > 0): inset by `margin` so planks meet cleanly inside the corner.
 *  - Outer (reflex / protruding) corners (cross < 0): the SHORTER adjacent wall extends outward by `plankT * 1.04`
 *    to lap cleanly over the perpendicular plank on the LONGER wall (which runs flush to the corner, u=0 / u=1).
 */
export function computeLiningEdgeSpan(roomCCW, idx, plankT, margin = 0.006) {
  const n = roomCCW.length;
  const prev = roomCCW[(idx - 1 + n) % n];
  const a = roomCCW[idx];
  const b = roomCCW[(idx + 1) % n];
  const next = roomCCW[(idx + 2) % n];
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const len = Math.hypot(dx, dy);
  if (len < 1e-6) return [0, 1];
  const lenPrev = Math.hypot(a[0] - prev[0], a[1] - prev[1]);
  const lenNext = Math.hypot(next[0] - b[0], next[1] - b[1]);
  const extOut = plankT * 1.04; // outer face of perpendicular plank sits at plankT * (0.54 + 0.50)

  const crossStart = (a[0] - prev[0]) * dy - (a[1] - prev[1]) * dx;
  let uStart = margin / len;
  if (crossStart < -1e-4) {
    const isShorter = (len < lenPrev - 1e-4) || (Math.abs(len - lenPrev) <= 1e-4 && idx < ((idx - 1 + n) % n));
    uStart = isShorter ? (-extOut / len) : 0;
  }

  const crossEnd = dx * (next[1] - b[1]) - dy * (next[0] - b[0]);
  let uEnd = 1 - margin / len;
  if (crossEnd < -1e-4) {
    const isShorter = (len < lenNext - 1e-4) || (Math.abs(len - lenNext) <= 1e-4 && idx < ((idx + 1) % n));
    uEnd = isShorter ? (1 + extOut / len) : 1;
  }
  return [uStart, uEnd];
}

/**
 * Render R 410 cooling grooves onto a 2D CAD plan SVG (outline + deep sump divider line).
 */
export function svgCoolingGrooves(grooves, mapPt) {
  if (!Array.isArray(grooves) || !grooves.length) return '';
  const parts = [];
  for (const g of grooves) {
    const { A, B } = coolingGrooveStations(g, 0.50);
    const rect = [A[0], A[3], B[3], B[0]];
    parts.push(`<path d="${ptsToPath(rect, mapPt)}" fill="rgba(217,83,79,0.22)" stroke="#e07a5f" stroke-width="1.2"/>`);
    // 20 cm sump divider line
    const [sx0, sy0] = mapPt(A[1][0], A[1][1]);
    const [sx1, sy1] = mapPt(B[1][0], B[1][1]);
    parts.push(`<line x1="${sx0.toFixed(1)}" y1="${sy0.toFixed(1)}" x2="${sx1.toFixed(1)}" y2="${sy1.toFixed(1)}" stroke="#e07a5f" stroke-width="0.9" stroke-dasharray="2,1.5"/>`);
  }
  return parts.join('\n');
}

/**
 * Add 1938 ČS soldier figure (175 cm bare head, 179 cm vz. 32 helmet) from cached library.
 */
export function addSoldier1938(crewMb, x, y, facingAngle, hFloor, pose = 'gunner') {
  addSoldierFromLibrary(crewMb, x, y, facingAngle, hFloor, pose);
}

/**
 * Build a framed 2-tier or 3-tier barracks bunk bed (palanda) for TO barracks (Um/Up).
 * Corner posts (0.055 x 0.055 m) stand outside the mattress sleeping strip (0 collision with resting crew!).
 */
export function addTOBunkBed(woodMb, cx, cy, zFloor, { tiers = 2, len = 1.94, w = 0.80, stepZ = 0.64, facing = 0 } = {}) {
  const zBase = zFloor - 0.01;
  const topH = 0.16 + stepZ * Math.max(1, tiers - 1) + 0.18;
  const hl = len / 2, hw = w / 2;
  const pxOff = hl - 0.045, pyOff = hw - 0.045;
  const c = Math.cos(facing), s = Math.sin(facing);
  for (const sx of [-1, +1]) {
    for (const sy of [-1, +1]) {
      const rx = sx * pxOff, ry = sy * pyOff;
      woodMb.addRotatedBox(cx + rx * c - ry * s, cy + rx * s + ry * c, 0.055, 0.055, facing, zBase, zFloor + topH);
    }
  }
  for (let l = 0; l < tiers; l++) {
    woodMb.addRotatedBox(cx, cy, len, w, facing, zFloor + 0.02 + stepZ * l, zFloor + 0.14 + stepZ * l);
  }
}

/**
 * Build a printable fortress latrine (WC) unit centered under a seated soldier at (cx, cy) facing `facing`.
 */
export function addTOWCUnit(woodMb, metalMb, cx, cy, zFloor, facing = -Math.PI / 2) {
  const c = Math.cos(facing), s = Math.sin(facing);
  const pt = (lx, ly) => [cx + lx * c - ly * s, cy + lx * s + ly * c];
  const [px, py] = pt(-0.04, 0);
  const [tx, ty] = pt(-0.28, 0);
  woodMb.addCylinder(px, py, 0.145, zFloor - 0.01, zFloor + 0.35, 14);
  woodMb.addRotatedBox(px + 0.02 * c, py + 0.02 * s, 0.36, 0.34, facing, zFloor + 0.34, zFloor + 0.425);
  metalMb.addRotatedBox(tx, ty, 0.16, 0.36, facing, zFloor + 0.92, zFloor + 1.30);
  // Watertight vertical flush cylinder + separate horizontal inlet block (zero shared edges at any angle)
  metalMb.addCylinder(tx + 0.04 * c, ty + 0.04 * s, 0.024, zFloor + 0.355, zFloor + 0.95, 10);
  const [ex, ey] = pt(-0.185, 0);
  metalMb.addRotatedBox(ex, ey, 0.12, 0.044, facing, zFloor + 0.356, zFloor + 0.402);
}

/**
 * Build a wall-mounted washroom trough (umývárna / výlevka) with 2 brass taps in front of (cx, cy, facing).
 */
export function addTOWashroomUnit(woodMb, metalMb, cx, cy, zFloor, facing = Math.PI / 2, troughW = 0.96) {
  const c = Math.cos(facing), s = Math.sin(facing);
  const pt = (lx, ly) => [cx + lx * c - ly * s, cy + lx * s + ly * c];
  const [bx, by] = pt(+0.54, 0);
  woodMb.addRotatedBox(bx, by, 0.34, troughW, facing, zFloor + 0.66, zFloor + 0.78);
  for (const sy of [-1, +1]) {
    const [sx, syW] = pt(+0.58, sy * (troughW * 0.34));
    metalMb.addCylinder(sx, syW, 0.028, zFloor - 0.01, zFloor + 0.68, 10);
    const [tx, ty] = pt(+0.64, sy * (troughW * 0.24));
    metalMb.addCylinder(tx, ty, 0.022, zFloor + 0.76, zFloor + 0.96, 10);
    const [fx, fy] = pt(+0.50, sy * (troughW * 0.24));
    metalMb.addLimb([tx, ty, zFloor + 0.94], [fx, fy, zFloor + 0.92], 0.018, 0.014, 8);
  }
}

/**
 * Compute scale-aware, FDM 0.4mm-printable metrics for roof-locked lift-and-drop pintle hinges
 * (used for rotating entry lattice grille R238 & inner armored door R239 across LO vz. 37 A, B, D, E).
 * Mechanics:
 *  - Lower hinge = solid floor-pedestal cup (closed bottom, depth >= 1.6 mm).
 *  - Upper hinge = through-bored wall-anchored sleeve right up to hKorpus (open when roof is lifted!).
 *  - Door pins are ASYMMETRIC: short bottom pin (1.35 mm) + long top pin (3.2+ mm).
 *  - Assembly (with roof off): lift top pin up through upper sleeve -> swing bottom pin over lower cup ->
 *    drop down 1.35 mm into cup -> put roof back on (locks top pin cleanly inside upper sleeve!).
 */
export function computeDoorHingeMetrics(mmPerM) {
  const s = Math.max(8, mmPerM || 11.49);
  const pivotR       = Math.max(0.028, 0.70 / s); // Ø 1.40–1.60 mm sturdy vertical pin
  const socketClearR = Math.max(0.010, 0.25 / s); // +0.25 mm radial (+0.50 mm diametral) smooth rotation play
  const rIn          = pivotR + socketClearR;
  const wallT        = Math.max(0.026, 0.90 / s); // >= 0.90 mm solid sleeve wall (>= 2 perimeters at 0.4 mm nozzle)
  const rOut         = rIn + wallT;
  const lowerDepth   = Math.max(0.065, 1.60 / s); // 1.60 mm deep lower cup
  const botPinLen    = Math.max(0.055, 1.35 / s); // 1.35 mm short bottom pin
  const headroom     = Math.max(0.080, 1.85 / s); // 1.85 mm vertical lift headroom (> botPinLen by +0.50 mm!)
  const upperH       = Math.max(0.110, 2.20 / s); // >= 2.20 mm tall upper through-sleeve
  const barR         = Math.max(0.018, 0.42 / s); // sturdy printable grille bars
  return { pivotR, socketClearR, rIn, wallT, rOut, lowerDepth, botPinLen, headroom, upperH, barR };
}

/**
 * Build watertight, support-free lower cup pedestal + upper roof-locked through-sleeve hinge mount
 * anchored solidly into the concrete doorway jamb wall along `pivot.anchorDir = [ax, ay]`.
 */
export function addRobustDoorHingeMount(mb, pivot, metrics, hFloor, hKorpus) {
  const { rIn, rOut, wallT, lowerDepth, upperH } = metrics;
  const px = pivot.x, py = pivot.y;
  const [ax, ay] = pivot.anchorDir || [0, -1];
  const anchorAng = Math.atan2(ay, ax);
  const anchorReach = pivot.anchorReach != null ? pivot.anchorReach : (rOut + 0.08);
  const segs = 14;
  const outPts = [], inPts = [];
  for (let k = 0; k < segs; k++) {
    const a = (2 * Math.PI * k) / segs;
    outPts.push([px + rOut * Math.cos(a), py + rOut * Math.sin(a)]);
    inPts.push([px + rIn * Math.cos(a), py + rIn * Math.sin(a)]);
  }
  const outCCW = ensureCCW(outPts);
  const inCCW  = ensureCCW(inPts);
  const inCW   = ensureCW(inPts);

  // 1. LOWER HINGE CUP PEDESTAL (solid from floor hFloor up to zLowerTop, recessed cylindrical socket at top!)
  const zPedBot = hFloor - 0.008;
  const zLowerTop = Math.max(hFloor + 0.09, pivot.zBot);
  const effCupDepth = Math.min(lowerDepth, Math.max(0.045, zLowerTop - hFloor - 0.025));
  const zCupBot = zLowerTop - effCupDepth;
  mb.addHorizontalCap(outCCW, [], zPedBot, false);
  for (let k = 0; k < segs; k++) mb.addVerticalWall(outCCW[k], outCCW[(k + 1) % segs], zPedBot, zLowerTop);
  mb.addHorizontalCap(outCCW, [inCW], zLowerTop, true);
  for (let k = 0; k < segs; k++) mb.addVerticalWall(inCW[k], inCW[(k + 1) % segs], zCupBot, zLowerTop);
  mb.addHorizontalCap(inCCW, [], zCupBot, true);

  // Solid wall tie-in web anchoring lower pedestal into doorway concrete jamb
  const webLen = Math.max(0.05, anchorReach - rOut * 0.55);
  const webW   = Math.max(0.045, rOut * 1.15);
  const webCx  = px + ax * (rOut * 0.55 + webLen * 0.5);
  const webCy  = py + ay * (rOut * 0.55 + webLen * 0.5);
  mb.addRotatedBox(webCx, webCy, webLen, webW, anchorAng, zPedBot + 0.004, zLowerTop - 0.004);

  // 2. UPPER ROOF-LOCKED THROUGH-SLEEVE (open at top up to hKorpus so long top pin inserts cleanly with roof off!)
  //    Outer underside flares 45° outward from zUpperBot so FDM prints 100% support-free while keeping full lift headroom!
  const zUpperTop = hKorpus - 0.008;
  const zUpperBot = Math.max(zLowerTop + 0.80, Math.min(zUpperTop - upperH, pivot.zTop));
  const chamf = Math.min(wallT * 0.50, (zUpperTop - zUpperBot) * 0.35);
  const rMidBot = rOut - chamf;
  const botOutPts = [];
  for (let k = 0; k < segs; k++) {
    const a = (2 * Math.PI * k) / segs;
    botOutPts.push([px + rMidBot * Math.cos(a), py + rMidBot * Math.sin(a)]);
  }
  const botOutCCW = ensureCCW(botOutPts);
  const zChamfTop = zUpperBot + chamf;
  // Bottom annular ring at zUpperBot (facing down)
  mb.addHorizontalCap(botOutCCW, [inCW], zUpperBot, false);
  // 45° outward bevel from botOutCCW (zUpperBot) -> outCCW (zChamfTop)
  for (let k = 0; k < segs; k++) {
    const kn = (k + 1) % segs;
    mb.addQuadPts(
      [botOutCCW[k][0],  botOutCCW[k][1],  zUpperBot],
      [botOutCCW[kn][0], botOutCCW[kn][1], zUpperBot],
      [outCCW[kn][0],    outCCW[kn][1],    zChamfTop],
      [outCCW[k][0],     outCCW[k][1],     zChamfTop]
    );
  }
  // Vertical outer sleeve wall (zChamfTop .. zUpperTop), inner bore (zUpperBot .. zUpperTop), top annular cap
  for (let k = 0; k < segs; k++) {
    const kn = (k + 1) % segs;
    mb.addVerticalWall(outCCW[k], outCCW[kn], zChamfTop, zUpperTop);
    mb.addVerticalWall(inCW[k], inCW[kn], zUpperBot, zUpperTop);
  }
  mb.addHorizontalCap(outCCW, [inCW], zUpperTop, true);

  // Wall tie-in block + 45° sloped underside corbel (100% support-free FDM printing!)
  mb.addRotatedBox(webCx, webCy, webLen, webW, anchorAng, zUpperBot + 0.004, zUpperTop - 0.004);
  const corbelSteps = 3;
  const corbelDrop = Math.min(0.16, webLen * 0.95);
  for (let i = 1; i <= corbelSteps; i++) {
    const frac = 1 - i / (corbelSteps + 0.6);
    const cLen = webLen * frac;
    const cZ1 = zUpperBot + 0.006 - ((i - 1) / corbelSteps) * corbelDrop;
    const cZ0 = zUpperBot + 0.004 - (i / corbelSteps) * corbelDrop;
    const cCx = px + ax * (anchorReach - cLen * 0.5);
    const cCy = py + ay * (anchorReach - cLen * 0.5);
    mb.addRotatedBox(cCx, cCy, cLen, webW * (0.94 - i * 0.04), anchorAng, cZ0, cZ1);
  }
}

/**
 * Build watertight articulated Entry Lattice Grille R238 + Inner Armored Door R239 with asymmetric
 * lift-and-drop vertical pivot pins matching `addRobustDoorHingeMount`.
 * Returns `{ assembled, printPlate }` where `printPlate` lays both leaves FLAT on Z = 0 with sturdy horizontal pins.
 */
export function buildGenericArticulatedDoors(spec, opts = {}) {
  const assembled = new MeshBuilder(1e-5);
  const printPlate = new MeshBuilder(1e-5);
  const { hKorpus, doorOuterW, doorOuterH, doorInnerW, doorInnerH } = spec.dimsM;
  const m = spec.doors.metrics || computeDoorHingeMetrics(spec.mmPerM);
  const { pivotR, botPinLen, headroom, upperH, barR } = m;
  const { r238Pivot, r239Pivot } = spec.doors;
  const grilleRad = (Math.max(0, Math.min(90, Number(spec.opts.grilleOpenDeg) || 0)) * Math.PI) / 180;
  const doorRad   = (Math.max(0, Math.min(90, Number(spec.opts.doorOpenDeg)   || 0)) * Math.PI) / 180;

  const emitDoorBox = (px, py, zBase, theta, plateOffX, plateT, lx0, lx1, ly0, ly1, lz0, lz1) => {
    const cxL = (lx0 + lx1) / 2, cyL = (ly0 + ly1) / 2;
    const c = Math.cos(theta), s = Math.sin(theta);
    const wx = px + cxL * c - cyL * s;
    const wy = py + cxL * s + cyL * c;
    assembled.addRotatedBox(wx, wy, lx1 - lx0, ly1 - ly0, theta, zBase + lz0, zBase + lz1);
    // Vilda 12.12.2026: tisk na plocho — VŠECHNY prvky od Z=0 (spodní strana celého dílu
    // je rovná; mříž ani výstupek nevisí nad podložkou, tisk bez podpor).
    printPlate.addBox(plateOffX + lx0, lz0, 0.0, plateOffX + lx1, lz1, Math.max(0.006, ly1 - ly0));
  };

  // --- 1. Entry Lattice Grille R238 ---
  const p238 = r238Pivot;
  const zOff238 = p238.zOffset || 0;
  const z238UpperBot = Math.max(p238.zBot + 0.80, Math.min(hKorpus - 0.008 - upperH, p238.zTop)) + zOff238;
  const z238 = (p238.leafStart != null ? p238.zBot : (p238.zBot + 0.015)) + zOff238;
  const h238 = p238.leafStart != null
    ? Math.max(0.85, (p238.zTop + zOff238) - z238)
    : Math.max(0.85, (z238UpperBot - headroom) - z238);
  const topPin238 = Math.max(0.10, (hKorpus + zOff238 - 0.025) - (z238 + h238));
  const ls238 = p238.leafStart != null ? p238.leafStart : 0;
  const w238 = Math.max(0.42, (p238.leafW != null ? p238.leafW : (doorOuterW - 0.03)));
  const le238 = ls238 + w238;
  const t238 = Math.max(0.052, barR * 2.4, pivotR * 2.15);
  const fW   = Math.max(0.048, barR * 2.6, pivotR * 2.05);
  const railW = Math.min(fW, Math.max(0.042, barR * 1.65));
  const baseAng238 = p238.closedAngle != null ? p238.closedAngle : 0;
  const swingDir238 = p238.swingSign != null ? p238.swingSign : +1;
  const ang238 = baseAng238 + swingDir238 * grilleRad;
  const plateOffX1 = -ls238;

  emitDoorBox(p238.x, p238.y, z238, ang238, plateOffX1, t238, ls238, ls238 + fW, -t238 / 2, +t238 / 2, 0, h238);
  emitDoorBox(p238.x, p238.y, z238, ang238, plateOffX1, t238, le238 - railW, le238, -t238 / 2, +t238 / 2, 0, h238);
  emitDoorBox(p238.x, p238.y, z238, ang238, plateOffX1, t238, ls238 + fW + 0.002, le238 - railW - 0.002, -t238 * 0.46, +t238 * 0.46, 0, railW);
  emitDoorBox(p238.x, p238.y, z238, ang238, plateOffX1, t238, ls238 + fW + 0.002, le238 - railW - 0.002, -t238 * 0.46, +t238 * 0.46, h238 - railW, h238);
  for (const frac of [0.28, 0.54, 0.78]) {
    const zc = h238 * frac;
    emitDoorBox(p238.x, p238.y, z238, ang238, plateOffX1, t238, ls238 + fW + 0.002, le238 - railW - 0.002, -barR * 0.85, +barR * 0.85, zc - barR, zc + barR);
  }
  const nVertBars = Math.max(2, Math.min(4, Math.floor((w238 - fW - railW) / (barR * 5.0))));
  for (let i = 1; i <= nVertBars; i++) {
    const xc = ls238 + fW + ((w238 - fW - railW) * i) / (nVertBars + 1);
    emitDoorBox(p238.x, p238.y, z238, ang238, plateOffX1, t238, xc - barR * 0.85, xc + barR * 0.85, -barR * 0.72, +barR * 0.72, railW + 0.002, h238 - railW - 0.002);
  }
  emitDoorBox(p238.x, p238.y, z238, ang238, plateOffX1, t238, le238 - railW - 0.05, le238 - railW - 0.002, -t238 * 0.44, +t238 * 0.44, h238 * 0.46, h238 * 0.58);

  // Asymmetric lift-and-drop pivot pins for R238 (short bottom pin, long roof-locked top pin!)
  assembled.addCylinder(p238.x, p238.y, pivotR, z238 - botPinLen, z238 + 0.018, 12);
  assembled.addCylinder(p238.x, p238.y, pivotR, z238 + h238 - 0.018, z238 + h238 + topPin238, 12);
  printPlate.addLimb([plateOffX1, -botPinLen, t238 / 2], [plateOffX1, 0.018, t238 / 2], pivotR, pivotR, 12);
  printPlate.addLimb([plateOffX1, h238 - 0.018, t238 / 2], [plateOffX1, h238 + topPin238, t238 / 2], pivotR, pivotR, 12);

  // --- 2. Inner Gas-Tight Armored Door R239 ---
  const p239 = r239Pivot;
  const zOff239 = p239.zOffset || 0;
  const z239UpperBot = Math.max(p239.zBot + 0.80, Math.min(hKorpus - 0.008 - upperH, p239.zTop)) + zOff239;
  const z239 = (p239.leafStart != null ? p239.zBot : (p239.zBot + 0.015)) + zOff239;
  const h239 = p239.leafStart != null
    ? Math.max(0.85, (p239.zTop + zOff239) - z239)
    : Math.max(0.85, (z239UpperBot - headroom) - z239);
  const topPin239 = Math.max(0.10, (hKorpus + zOff239 - 0.025) - (z239 + h239));
  const ls239 = p239.leafStart != null ? p239.leafStart : 0;
  const w239 = Math.max(0.42, (p239.leafW != null ? p239.leafW : (doorInnerW - 0.04)));
  const le239 = ls239 + w239;
  const t239 = Math.max(0.056, barR * 2.6, pivotR * 2.15);
  const baseAng239 = p239.closedAngle != null ? p239.closedAngle : (-Math.PI / 2);
  const swingDir239 = p239.swingSign != null ? p239.swingSign : +1;
  const ang239 = baseAng239 + swingDir239 * doorRad;
  const plateOffX2 = w238 + 0.30 - ls239;

  emitDoorBox(p239.x, p239.y, z239, ang239, plateOffX2, t239, ls239, le239, -t239 / 2, +t239 / 2, 0, h239);
  const handleSide = p239.handleSide != null ? p239.handleSide : swingDir239;
  for (const frac of [0.32, 0.68]) {
    const lz0 = h239 * frac - 0.025, lz1 = h239 * frac + 0.025;
    const lx0 = le239 - 0.14, lx1 = le239 - 0.04;
    const cxL = (lx0 + lx1) / 2, cyL = handleSide * (t239 / 2 + 0.014);
    const cA = Math.cos(ang239), sA = Math.sin(ang239);
    assembled.addRotatedBox(p239.x + cxL * cA - cyL * sA, p239.y + cxL * sA + cyL * cA, lx1 - lx0, 0.038, ang239, z239 + lz0, z239 + lz1);
    printPlate.addBox(plateOffX2 + lx0, lz0, t239 - 0.005, plateOffX2 + lx1, lz1, t239 + 0.034);
  }

  // Asymmetric lift-and-drop pivot pins for R239
  assembled.addCylinder(p239.x, p239.y, pivotR, z239 - botPinLen, z239 + 0.018, 12);
  assembled.addCylinder(p239.x, p239.y, pivotR, z239 + h239 - 0.018, z239 + h239 + topPin239, 12);
  const pinX2 = plateOffX2;
  printPlate.addLimb([pinX2, -botPinLen, t239 / 2], [pinX2, 0.018, t239 / 2], pivotR, pivotR, 12);
  printPlate.addLimb([pinX2, h239 - 0.018, t239 / 2], [pinX2, h239 + topPin239, t239 / 2], pivotR, pivotR, 12);

  return { assembled, printPlate };
}

/**
 * Add watertight KLEPETO bottom stamp on any bunker outerRing.
 */
export function addGenericBottomStamp(concrete, outerRing, label, mmPerM, opts = {}) {
  const depthM = Math.min(0.28, 0.5 / mmPerM);
  addBottomCapWithStamp(concrete, ensureCCW(outerRing), {
    lines: ['KLEPETO', label, STAMP_URL],
    depthM,
    lineWeights: [1.0, 0.48, 0.34],
    lineGapRatio: 0.32,
    tracking: 0.045,
    marginM: 0.16,
    ...opts,
  });
}

/**
 * Shared CAD SVG helpers (matching svg-a180.js styling verbatim!).
 */
export function fmtM(v) { return v.toFixed(2).replace('.', ','); }
export function fmtDual(vM, spec) { return `${fmtM(vM)} m (${(vM * spec.mmPerM).toFixed(1)} mm)`; }
export function ptsToPath(pts, mapPt) {
  return 'M ' + pts.map(p => { const [sx, sy] = mapPt(p[0], p[1]); return `${sx.toFixed(1)},${sy.toFixed(1)}`; }).join(' L ') + ' Z';
}
export function svgDefs(uid) {
  return `<defs>
    <pattern id="hatch-${uid}" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="8" height="8" fill="#232a34"/>
      <line x1="0" y1="0" x2="0" y2="8" stroke="#536070" stroke-width="1.4"/>
    </pattern>
    <pattern id="grid-${uid}" width="20" height="20" patternUnits="userSpaceOnUse">
      <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#1e242d" stroke-width="0.6"/>
    </pattern>
  </defs>`;
}
export function dimLineH(x1, x2, y, label, extFromY = null, color = '#d9a441') {
  const a = Math.min(x1, x2), b = Math.max(x1, x2);
  const parts = [];
  if (extFromY !== null) {
    const dy = y > extFromY ? 4 : -4;
    parts.push(`<line x1="${a.toFixed(1)}" y1="${extFromY.toFixed(1)}" x2="${a.toFixed(1)}" y2="${(y + dy).toFixed(1)}" stroke="${color}" stroke-width="0.7" opacity="0.55"/>`);
    parts.push(`<line x1="${b.toFixed(1)}" y1="${extFromY.toFixed(1)}" x2="${b.toFixed(1)}" y2="${(y + dy).toFixed(1)}" stroke="${color}" stroke-width="0.7" opacity="0.55"/>`);
  }
  parts.push(`<line x1="${a.toFixed(1)}" y1="${y.toFixed(1)}" x2="${b.toFixed(1)}" y2="${y.toFixed(1)}" stroke="${color}" stroke-width="1"/>`);
  for (const x of [a, b]) parts.push(`<line x1="${(x - 3).toFixed(1)}" y1="${(y + 3).toFixed(1)}" x2="${(x + 3).toFixed(1)}" y2="${(y - 3).toFixed(1)}" stroke="${color}" stroke-width="1.2"/>`);
  const mx = (a + b) / 2;
  parts.push(`<rect x="${(mx - label.length * 3.1 - 4).toFixed(1)}" y="${(y - 13).toFixed(1)}" width="${(label.length * 6.2 + 8).toFixed(1)}" height="12" rx="2" fill="#13171d" opacity="0.88"/>`);
  parts.push(`<text x="${mx.toFixed(1)}" y="${(y - 4).toFixed(1)}" text-anchor="middle" fill="${color}" font-size="10" font-family="JetBrains Mono, monospace">${label}</text>`);
  return parts.join('\n');
}
export function dimLineV(x, y1, y2, label, extFromX = null, color = '#6b9ac4') {
  const a = Math.min(y1, y2), b = Math.max(y1, y2);
  const parts = [];
  if (extFromX !== null) {
    const dx = x > extFromX ? 4 : -4;
    parts.push(`<line x1="${extFromX.toFixed(1)}" y1="${a.toFixed(1)}" x2="${(x + dx).toFixed(1)}" y2="${a.toFixed(1)}" stroke="${color}" stroke-width="0.7" opacity="0.55"/>`);
    parts.push(`<line x1="${extFromX.toFixed(1)}" y1="${b.toFixed(1)}" x2="${(x + dx).toFixed(1)}" y2="${b.toFixed(1)}" stroke="${color}" stroke-width="0.7" opacity="0.55"/>`);
  }
  parts.push(`<line x1="${x.toFixed(1)}" y1="${a.toFixed(1)}" x2="${x.toFixed(1)}" y2="${b.toFixed(1)}" stroke="${color}" stroke-width="1"/>`);
  for (const y of [a, b]) parts.push(`<line x1="${(x - 3).toFixed(1)}" y1="${(y + 3).toFixed(1)}" x2="${(x + 3).toFixed(1)}" y2="${(y - 3).toFixed(1)}" stroke="${color}" stroke-width="1.2"/>`);
  const my = (a + b) / 2;
  parts.push(`<text x="${(x + 12).toFixed(1)}" y="${my.toFixed(1)}" text-anchor="middle" fill="${color}" font-size="10" font-family="JetBrains Mono, monospace" transform="rotate(-90 ${(x + 12).toFixed(1)} ${my.toFixed(1)})">${label}</text>`);
  return parts.join('\n');
}
