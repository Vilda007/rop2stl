// a180-builder.js — Analytical 100% watertight, multi-material 3D mesh generator for LO vz. 37 A-180 (v15).
// Verified directly against KST 1:25 plans, ropiky.net/draws/a-180n.png, bunkry.cz, stachelberg.cz & majdalena photos:
//   - Open-front U-shaped roof obruba (rear & sides only, 10 cm rim + 1:3 inward slope; front open for water drainage!)
//   - Authentic grass mound (zához): roof-only turf in interior mode; roof + ear-exposing 1:3 front slope in exterior mode
//   - Dark-gray cast-steel 5-step main embrasures R245 (narrow vertical slot; NO anachronistic lower hinge eyes!)
//   - Dark-gray cast-steel TRULY ASYMMETRIC stepped entrance embrasure R241A (right) + ventilator intake grille (left)
//   - Functional (articulated/swinging) entry lattice grille R238 + inner armored door R239 (≤ 1:100) with flat print plate
//   - Authentic hand ventilator R244 + wide, shallow bowed fume collector hoods (wall-to-wall) + exhaust pipes terminating INSIDE hoods -> FLUSH exterior exhaust vents
//   - Circular steep grenade chute C at exact KST location beside entrance + protruding inner cast-iron pipe & hinged poklop
//   - Sunken vestibule floor (level with bunker floor) + raised outer & inner thresholds
//   - Smooth roof underside + 4 alignment pins (samec korpus / samice stropnice)
//   - Timber lining (výdřeva) on ALL interior walls + ceiling underside
//   - Detailed TK vz. 37 on lafeta vz. 37 + finely sculpted, collision-free 1938 ČS soldiers (přilba vz. 32)

import {
  MeshBuilder, ensureCCW, ensureCW, addLegoFloorTop,
  LEGO_R, LEGO_SOCKET_CLEAR_R, LEGO_RIM_MARGIN, LEGO_PLATE_MIN_H,
  computeLegoRimPoints, computeLegoRimDepths, addLegoStudCap, addLegoSocketCap,
} from '../geometry/polygon-ops.js?v=LATEST';
import { addBottomCapWithStamp, STAMP_URL } from '../geometry/bottom-stamp.js?v=LATEST';
import {
  computeDoorHingeMetrics, addRobustDoorHingeMount, buildGenericArticulatedDoors,
} from './lo-shared.js?v=LATEST';
import {
  isSeparateEmbrasuresScaleAllowed, EmbrasurePlateCollector,
} from './separate-embrasures.js?v=LATEST';

function lomenyExcludePred(spec) {
  const sl = spec.variant && spec.variant.slope;
  if (!sl || !sl.isLomeny) return null;
  const pad = (LEGO_R + LEGO_SOCKET_CLEAR_R + 0.5) / spec.mmPerM;
  const xLo = Math.min(sl.xRampLow, sl.xRampHigh) - pad;
  const xHi = Math.max(sl.xRampLow, sl.xRampHigh) + pad;
  return (x) => x > xLo && x < xHi;
}

function computeA180RimLegoPts(spec) {
  if (!spec.opts.lego) return [];
  const outer = ensureCCW(spec.outerRing);
  const holeRoom = ensureCW(spec.roomPolyCCW);
  const holeVest = ensureCW(spec.vestibulePolyCCW);
  return computeLegoRimPoints(outer, [holeRoom, holeVest], spec.mmPerM, {
    excludePredicate: lomenyExcludePred(spec),
  });
}

function computeA180RoofLegoPts(spec) {
  if (!spec.opts.lego) return [];
  const { rRoof } = spec.dimsM;
  const { rimW, drop } = spec.curb;
  const slopeRun = drop * 3.0;
  const grassTopStrict = ensureCCW(spec.buildBodyPlateauRing(rRoof + rimW + 0.33, rRoof + 0.36));
  const basinRing = ensureCCW(spec.buildBodyPlateauRing(rRoof + rimW + slopeRun, rRoof));
  const clearM = 0.28 / Math.max(1, spec.mmPerM || 11.5);
  const periCuts = (spec.opts.details.periscopes && Array.isArray(spec.periscopes))
    ? spec.periscopes.map(p => ({ x: p.x, y: p.y, r: p.r * 1.38 + clearM }))
    : [];
  return computeLegoRimPoints(grassTopStrict, [], spec.mmPerM, {
    marginMm: LEGO_RIM_MARGIN,
    excludeCircles: periCuts,
    excludePredicate: lomenyExcludePred(spec),
    extraOuterCCWs: [basinRing],
  });
}

function addA180BottomStamp(concrete, outer, spec) {
  // Exact 0.50 mm negative deboss in printed model (Arial Black), safely below 0.50 m floor slab
  const depthM = Math.min(0.32, 0.5 / spec.mmPerM);
  const varId = (spec.variant && spec.variant.id) ? spec.variant.id : 'A-180';
  const sl = spec.variant && spec.variant.slope;
  const slTag = (sl && sl.shortCode) ? ` ${sl.shortCode.toUpperCase()}` : '';
  const objectLabel = `LO vz. 37 — ${varId}${slTag} - ${spec.opts.provedeni}`;
  const angleDeg = (spec.variant && spec.variant.angleDeg) || 180;
  const isChevron = spec.variant && spec.variant.frontMode === 'wings_back';
  const maxW = angleDeg === 180 ? 4.30 : (isChevron ? 3.20 : (angleDeg <= 140 ? 3.55 : 3.90));
  const cY = isChevron ? (spec.isZ ? -2.05 : -1.72) : (spec.isZ ? -1.80 : -1.48);
  const maxH = isChevron ? (spec.isZ ? 1.25 : 1.15) : (spec.isZ ? 1.50 : 1.35);
  addBottomCapWithStamp(concrete, outer, {
    lines: ['KLEPETO', objectLabel, STAMP_URL],
    depthM,
    centerX: 0,
    centerY: cY,
    maxWidthM: maxW,
    maxHeightM: maxH,
    lineWeights: [1.0, 0.48, 0.34],
    lineGapRatio: 0.32,
    tracking: 0.045,
    marginM: 0.25,
  });
}

// ============================================================================
// WATERTIGHT 3D LOMENÝ (SLOPED TERRAIN -1.00 m) GEOMETRY ENGINE
//   - splitMeshAtXPlanes: exact watertight triangle splitting along X = xRampLow, xRampHigh
//   - transformMeshLomeny: volume-preserving homeomorphism (x,y,z) -> (x,y,z + zRamp(x))
//     keeping Z = 0 flat on the print bed (flat) or lifted with bunker (stepped)
//   - Supports BOTH ll (left -1.00 m, right ±0) AND lp (left ±0, right -1.00 m) natively
//     WITHOUT global X-mirroring, preserving authentic R244 & R241A orientation [KST A200N_lp]!
// ============================================================================
function zRampAtX(x, sl) {
  if (!sl || !sl.isLomeny) return 0;
  if (sl.isLP) {
    // Lomený pravý (lp): vlevo (±0) je +1.00 m, vpravo (-100) je 0.00 m
    if (x <= sl.xRampHigh) return sl.dropM;
    if (x >= sl.xRampLow)  return 0;
    return (sl.dropM * (sl.xRampLow - x)) / (sl.xRampLow - sl.xRampHigh);
  }
  // Lomený levý (ll): vlevo (-100) je 0.00 m, vpravo (±0) je +1.00 m
  if (x <= sl.xRampLow) return 0;
  if (x >= sl.xRampHigh) return sl.dropM;
  return (sl.dropM * (x - sl.xRampLow)) / (sl.xRampHigh - sl.xRampLow);
}

function zBaseLomAtX(x, sl) {
  if (!sl || !sl.isLomeny || !sl.steppedBase) return 0;
  const lowSign = sl.isLP ? +1 : -1;
  const ax = lowSign * x;
  const xLo = Math.abs(sl.xBaseLow != null ? sl.xBaseLow : sl.xRampHigh);
  const xHi = Math.abs(sl.xBaseHigh != null ? sl.xBaseHigh : 0.45);
  if (ax >= xLo) return 0;
  if (ax <= xHi) return sl.dropM;
  return (sl.dropM * (xLo - ax)) / (xLo - xHi);
}

function splitRoomPolyAtXStep(roomPolyCCW, xStep, lowSign) {
  const pts = subdivideRingAtX(ensureCCW(roomPolyCCW), [xStep]);
  const n = pts.length;
  const stepAbs = Math.abs(xStep);
  const isOnStep = (p) => Math.abs(p[0] - xStep) < 1e-5;
  const isStrictlyHigh = (p) => lowSign * p[0] < stepAbs - 1e-5;
  let idxEnterHigh = -1, idxExitHigh = -1;
  for (let i = 0; i < n; i++) {
    if (!isOnStep(pts[i])) continue;
    if (isStrictlyHigh(pts[(i + 1) % n])) idxEnterHigh = i;
    if (isStrictlyHigh(pts[(i - 1 + n) % n])) idxExitHigh = i;
  }
  const walk = (iStart, iEnd) => {
    const out = [];
    let i = iStart;
    for (let guard = 0; guard <= n; guard++) {
      out.push(pts[i]);
      if (i === iEnd) break;
      i = (i + 1) % n;
    }
    return out;
  };
  const roomHighCCW = ensureCCW(walk(idxEnterHigh, idxExitHigh));
  const roomLowCCW  = ensureCCW(walk(idxExitHigh, idxEnterHigh));
  // Closing edge of roomHighCCW along x = xStep -> addVerticalWall(pA, pB, zLow, zHigh) faces INTO lower chamber!
  const riserEdge = [pts[idxExitHigh], pts[idxEnterHigh]];
  return { roomLowCCW, roomHighCCW, riserEdge };
}

function zLomenyFloorAt(x, y, spec) {
  const { hFloor } = spec.dimsM;
  const sl = spec.variant && spec.variant.slope;
  if (!sl || !sl.isLomeny) return hFloor;
  const lowSign = sl.isLP ? +1 : -1;
  const xStepAbs = Math.abs(sl.xStep != null ? sl.xStep : spec.coords.pierHalfW);
  const ax = lowSign * x;
  if (ax <= xStepAbs + 1e-6) return hFloor + sl.dropM;
  if (y > spec.coords.yWingFront) {
    const numTreads = Math.max(1, (sl.stairSteps || 4) - 1);
    const d = ax - xStepAbs;
    if (d >= 0 && d < numTreads * sl.stairStepW) {
      const idx = Math.min(numTreads - 1, Math.floor(d / sl.stairStepW));
      return hFloor + sl.dropM - (idx + 1) * sl.stairStepH;
    }
  }
  return hFloor;
}

function subdivideRingAtX(ring, xCuts) {
  let pts = ring.map(p => [p[0], p[1]]);
  const EPS = 1e-6;
  for (const xCut of xCuts) {
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      out.push(a);
      const da = a[0] - xCut, db = b[0] - xCut;
      if ((da < -EPS && db > EPS) || (da > EPS && db < -EPS)) {
        const [p0, p1] = a[0] <= b[0] ? [a, b] : [b, a];
        const t = (xCut - p0[0]) / (p1[0] - p0[0]);
        out.push([xCut, p0[1] + t * (p1[1] - p0[1])]);
      }
    }
    pts = out;
  }
  return pts;
}

function splitMeshAtXPlanes(mb, xCuts) {
  if (!mb || !mb.faces.length || !xCuts.length) return mb;
  const EPS = 1e-7;
  let tris = mb.faces.map(([a, b, c]) => [mb.verts[a], mb.verts[b], mb.verts[c]]);

  const interpEdge = (p, q, xCut) => {
    // Sort by x so shared edges traversed in opposite directions compute bit-identical cut points!
    const [a, b] = p[0] <= q[0] ? [p, q] : [q, p];
    const t = (xCut - a[0]) / (b[0] - a[0]);
    return [xCut, a[1] + t * (b[1] - a[1]), a[2] + t * (b[2] - a[2])];
  };

  for (const xCut of xCuts) {
    const next = [];
    for (const tri of tris) {
      const d = [tri[0][0] - xCut, tri[1][0] - xCut, tri[2][0] - xCut].map(v => (Math.abs(v) < EPS ? 0 : v));
      const allNeg = d[0] <= 0 && d[1] <= 0 && d[2] <= 0;
      const allPos = d[0] >= 0 && d[1] >= 0 && d[2] >= 0;
      if (allNeg || allPos) {
        next.push(tri);
        continue;
      }
      // Find vertices on each side while preserving original cyclic winding (0 -> 1 -> 2)!
      const negIdx = [], zeroIdx = [], posIdx = [];
      for (let i = 0; i < 3; i++) {
        if (d[i] < 0) negIdx.push(i);
        else if (d[i] > 0) posIdx.push(i);
        else zeroIdx.push(i);
      }
      if (zeroIdx.length === 1) {
        // 1 vertex on plane, 1 neg, 1 pos -> 2 triangles
        const zI = zeroIdx[0];
        const i1 = (zI + 1) % 3, i2 = (zI + 2) % 3;
        const pMid = interpEdge(tri[i1], tri[i2], xCut);
        next.push([tri[zI], tri[i1], pMid]);
        next.push([tri[zI], pMid, tri[i2]]);
      } else {
        // 1 lone vertex on one side, 2 on the other -> 1 tri + 2 tris
        const lone = negIdx.length === 1 ? negIdx[0] : posIdx[0];
        const i1 = (lone + 1) % 3, i2 = (lone + 2) % 3;
        const p1 = interpEdge(tri[lone], tri[i1], xCut);
        const p2 = interpEdge(tri[lone], tri[i2], xCut);
        next.push([tri[lone], p1, p2]);
        next.push([p1, tri[i1], tri[i2]]);
        next.push([p1, tri[i2], p2]);
      }
    }
    tris = next;
  }

  const out = new MeshBuilder(mb.eps || 1e-5);
  for (const [a, b, c] of tris) {
    out.addTri(out.addVertex(a[0], a[1], a[2]), out.addVertex(b[0], b[1], b[2]), out.addVertex(c[0], c[1], c[2]));
  }
  return out;
}

export function splitMeshAtZPlanes(mb, zCuts) {
  if (!mb || !mb.faces.length || !zCuts.length) return mb;
  const EPS = 1e-7;
  let tris = mb.faces.map(([a, b, c]) => [mb.verts[a], mb.verts[b], mb.verts[c]]);

  const interpEdgeZ = (p, q, zCut) => {
    const [a, b] = p[2] <= q[2] ? [p, q] : [q, p];
    const t = (zCut - a[2]) / (b[2] - a[2]);
    return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]), zCut];
  };

  for (const zCut of zCuts) {
    const next = [];
    for (const tri of tris) {
      const d = [tri[0][2] - zCut, tri[1][2] - zCut, tri[2][2] - zCut].map(v => (Math.abs(v) < EPS ? 0 : v));
      const allNeg = d[0] <= 0 && d[1] <= 0 && d[2] <= 0;
      const allPos = d[0] >= 0 && d[1] >= 0 && d[2] >= 0;
      if (allNeg || allPos) {
        next.push(tri);
        continue;
      }
      const negIdx = [], zeroIdx = [], posIdx = [];
      for (let i = 0; i < 3; i++) {
        if (d[i] < 0) negIdx.push(i);
        else if (d[i] > 0) posIdx.push(i);
        else zeroIdx.push(i);
      }
      if (zeroIdx.length === 1) {
        const zI = zeroIdx[0];
        const i1 = (zI + 1) % 3, i2 = (zI + 2) % 3;
        const pMid = interpEdgeZ(tri[i1], tri[i2], zCut);
        next.push([tri[zI], tri[i1], pMid]);
        next.push([tri[zI], pMid, tri[i2]]);
      } else {
        const lone = negIdx.length === 1 ? negIdx[0] : posIdx[0];
        const i1 = (lone + 1) % 3, i2 = (lone + 2) % 3;
        const p1 = interpEdgeZ(tri[lone], tri[i1], zCut);
        const p2 = interpEdgeZ(tri[lone], tri[i2], zCut);
        next.push([tri[lone], p1, p2]);
        next.push([p1, tri[i1], tri[i2]]);
        next.push([p1, tri[i2], p2]);
      }
    }
    tris = next;
  }

  const out = new MeshBuilder(mb.eps || 1e-5);
  for (const [a, b, c] of tris) {
    out.addTri(out.addVertex(a[0], a[1], a[2]), out.addVertex(b[0], b[1], b[2]), out.addVertex(c[0], c[1], c[2]));
  }
  return out;
}

function transformMeshLomeny(mb, sl, mode = 'full', zScaleRef = 3.10) {
  if (!mb || !mb.faces.length || !sl || !sl.isLomeny) return mb;
  const xCuts = [sl.xRampLow, sl.xRampHigh];
  if (mode === 'exteriorStepped' && sl.xBaseHigh != null) xCuts.push(sl.xBaseHigh);
  let split = splitMeshAtXPlanes(mb, xCuts);
  if (mode === 'keepBottom' || mode === 'exteriorStepped') {
    split = splitMeshAtZPlanes(split, [0.045, 0.36]);
  }
  const out = new MeshBuilder(mb.eps || 1e-5);
  const mapV = ([x, y, z]) => {
    const dz = zRampAtX(x, sl);
    if (mode === 'keepBottom') {
      // Bottom face & debossed bottom stamp (z <= 0.045 m) stay strictly flat on Z = 0,
      // while [0.045 .. 0.36] ramps continuously & monotonically up to full slope (hFloor = 0.50 m)!
      if (z <= 0.045) return [x, y, z];
      if (z < 0.36) return [x, y, z + dz * ((z - 0.045) / (0.36 - 0.045))];
      return [x, y, z + dz];
    }
    if (mode === 'exteriorStepped') {
      // Stepped foundation (zBase <= zRamp everywhere -> strictly monotonic in Z!):
      // bottom stays at Z=0 under the full lower chamber and steps to +1.00 under central pier / upper half!
      const dzBot = zBaseLomAtX(x, sl);
      if (z <= 0.045) return [x, y, z + dzBot];
      if (z < 0.36) {
        const t = (z - 0.045) / (0.36 - 0.045);
        return [x, y, z + dzBot + (dz - dzBot) * t];
      }
      return [x, y, z + dz];
    }
    if (mode === 'scaleFromZero') {
      // Smoothly scale height of front earth mound so base stays flat on Z = 0 and crest matches stepped roof!
      const factor = (zScaleRef + dz) / zScaleRef;
      return [x, y, z * factor];
    }
    // 'full': lift entire roof / turf / lining uniformly by +zRamp(x)
    return [x, y, z + dz];
  };
  for (const [a, b, c] of split.faces) {
    const va = mapV(split.verts[a]), vb = mapV(split.verts[b]), vc = mapV(split.verts[c]);
    out.addTri(out.addVertex(va[0], va[1], va[2]), out.addVertex(vb[0], vb[1], vb[2]), out.addVertex(vc[0], vc[1], vc[2]));
  }
  return out;
}

function addLomenyConcreteStairs(concreteMb, spec) {
  const sl = spec.variant && spec.variant.slope;
  if (!sl || !sl.isLomeny) return;
  const { hFloor } = spec.dimsM;
  const { yFrontIn, yWingFront } = spec.coords;
  const y0 = yWingFront + 0.01;
  // On chevron variants (A-200/A-220), sloped front wing pulls yFront slightly rearward outside ±xKneeIn
  const isChevron = spec.variant && spec.variant.frontMode === 'wings_back';
  const y1 = yFrontIn - (isChevron ? 0.14 : 0.01);
  if (y1 - y0 < 0.20) return;

  // 4 concrete risers / 3 treads (4 × 25/25 cm per KST A160Z_ll & A200N_lp) descending along sl.stairDir (-1 ll, +1 lp)
  // directly from the vertical central-pier step (xStart = ±0.825 m, z = 1.50 m) onto the FLAT lower floor (z = 0.50 m)!
  // Tread tops: 1.25, 1.00, 0.75 m -> 4 crisp 25 cm risers down to 0.50 m!
  const stepW = sl.stairStepW; // 0.25 m
  const stepH = sl.stairStepH; // 0.25 m
  const xStart = sl.stairStartX;
  const dir = sl.stairDir || -1;
  const numTreads = Math.max(1, (sl.stairSteps || 4) - 1);
  const zBot = Math.max(0.15, hFloor - 0.05);
  for (let i = 0; i < numTreads; i++) {
    const xA = xStart + dir * i * stepW;
    const xB = xStart + dir * (i + 1) * stepW;
    const xMin = Math.min(xA, xB) - (dir > 0 ? 0.008 : 0);
    const xMax = Math.max(xA, xB) + (dir < 0 ? 0.008 : 0);
    const zTop = hFloor + sl.dropM - (i + 1) * stepH; // 1.25, 1.00, 0.75 m
    concreteMb.addBox(xMin, y0, zBot, xMax, y1, zTop);
  }
}

export const MATERIAL_COLORS = {
  concrete:      0x8e969f, // beton (šedá)
  concreteRoof:  0x9ba3ad, // beton stropnice (lehce světlejší šedá)
  woodLining:    0xc9964c, // výdřeva stěn i stropu (okrová)
  woodFurniture: 0x7d5332, // bedny, stolky, lavice (hnědá)
  metal:         0x434b54, // střílny, zbraně, lafety, ventilátor, lapače, výdechy, periskopy, poklop (tmavě šedá)
  crew:          0x556b45, // postavičky ČS osádky (vojenská zelená)
  grass:         0x6ea354, // terénní zához / tráva (světle zelená)
};

function findSegmentContaining(pts, tx, ty, tol = 0.04) {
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

function openingRingOnSegment(a, b, u0, u1, z0, z1) {
  const p0 = [a[0] + (b[0] - a[0]) * u0, a[1] + (b[1] - a[1]) * u0];
  const p1 = [a[0] + (b[0] - a[0]) * u1, a[1] + (b[1] - a[1]) * u1];
  return [
    [p0[0], p0[1], z0],
    [p1[0], p1[1], z0],
    [p1[0], p1[1], z1],
    [p0[0], p0[1], z1],
  ];
}

function centeredRectRing(centerXY, dirU, normalIn, depth, w, zCenter, h) {
  const cx = centerXY[0] + normalIn[0] * depth;
  const cy = centerXY[1] + normalIn[1] * depth;
  const hw = w / 2, hh = h / 2;
  const p0 = [cx - dirU[0] * hw, cy - dirU[1] * hw];
  const p1 = [cx + dirU[0] * hw, cy + dirU[1] * hw];
  return [
    [p0[0], p0[1], zCenter - hh],
    [p1[0], p1[1], zCenter - hh],
    [p1[0], p1[1], zCenter + hh],
    [p0[0], p0[1], zCenter + hh],
  ];
}

/**
 * Add a dark-gray (`metal`) watertight cast-steel stepped embrasure insert (`ocelolitinová střílna`)
 * sitting cleanly inside a wall opening!
 * Built as a stack of hollow rectangular frames (one per step) so it is 100% watertight,
 * dark gray in the 3D viewer, and leaves the authentic tall narrow vertical firing slot completely open!
 */
function addCastSteelEmbrasureInsert(metalMb, centerXY, dirU, normalIn, zCenter, wallThick, steps, outerBoxW, outerBoxH, blindBack = false, shiftU = 0) {
  // Build each step as a SINGLE 1-shell watertight hollow rectangular frame (4 front trapezoids,
  // 4 back trapezoids, 4 outer sides, 4 inner sides — ZERO touching bar seams!).
  // Slight 0.002 m outer shrink per step prevents exact coplanar vertex welding between consecutive steps.
  const addHollowFrame = (d0, d1, outW, outH, inW, inH, cShift0 = 0, cShift1 = 0) => {
    if (Math.abs(d1 - d0) < 1e-4) return;
    const hwO = outW / 2, hhO = outH / 2;
    const hwI = Math.min(inW / 2, hwO - 0.012);
    const hhI = Math.min(inH / 2, hhO - 0.012);

    const mkRing = (d, sh, hw, hh) => {
      const cx = centerXY[0] + normalIn[0] * d + dirU[0] * sh;
      const cy = centerXY[1] + normalIn[1] * d + dirU[1] * sh;
      return [
        [cx - dirU[0] * hw, cy - dirU[1] * hw, zCenter - hh],
        [cx + dirU[0] * hw, cy + dirU[1] * hw, zCenter - hh],
        [cx + dirU[0] * hw, cy + dirU[1] * hw, zCenter + hh],
        [cx - dirU[0] * hw, cy - dirU[1] * hw, zCenter + hh],
      ];
    };

    const oF = mkRing(d0, cShift0, hwO, hhO);
    const iF = mkRing(d0, cShift0, hwI, hhI);
    const oB = mkRing(d1, cShift1, hwO, hhO);
    const iB = mkRing(d1, cShift1, hwI, hhI);

    for (let c = 0; c < 4; c++) {
      const c2 = (c + 1) % 4;
      // Front face (facing -normalIn, toward outside): oF -> iF CCW viewed from outside
      metalMb.addQuadPts(oF[c], oF[c2], iF[c2], iF[c]);
      // Back face (facing +normalIn, toward inside): reverse winding
      metalMb.addQuadPts(iB[c], iB[c2], oB[c2], oB[c]);
      // Outer shell (facing outward away from tunnel axis)
      metalMb.addQuadPts(oF[c], oB[c], oB[c2], oF[c2]);
      // Inner aperture wall (facing inward into tunnel axis)
      metalMb.addQuadPts(iF[c], iF[c2], iB[c2], iB[c]);
    }
  };

  for (let i = 0; i < steps.length; i++) {
    const st = steps[i];
    const d0 = wallThick * st.d - (i > 0 ? 0.002 : 0);
    const d1 = wallThick * (i + 1 < steps.length ? steps[i + 1].d : Math.min(0.92, st.d + 0.11));
    const t0 = st.d, t1 = (i + 1 < steps.length ? steps[i + 1].d : Math.min(0.92, st.d + 0.11));
    const shrink = i * 0.003;
    addHollowFrame(d0, d1, outerBoxW - shrink, outerBoxH - shrink, st.w, st.h, shiftU * t0, shiftU * t1);
  }

  if (blindBack) {
    const last = steps[steps.length - 1];
    const d0 = wallThick * Math.min(0.89, last.d + 0.07);
    const d1 = d0 + 0.04;
    const hw = (outerBoxW - 0.03) / 2, hh = (outerBoxH - 0.03) / 2;
    const mk = (d) => {
      const cx = centerXY[0] + normalIn[0] * d + dirU[0] * shiftU * 0.9;
      const cy = centerXY[1] + normalIn[1] * d + dirU[1] * shiftU * 0.9;
      return [
        [cx - dirU[0] * hw, cy - dirU[1] * hw, zCenter - hh],
        [cx + dirU[0] * hw, cy + dirU[1] * hw, zCenter - hh],
        [cx + dirU[0] * hw, cy + dirU[1] * hw, zCenter + hh],
        [cx - dirU[0] * hw, cy - dirU[1] * hw, zCenter + hh],
      ];
    };
    const rA = mk(d0), rB = mk(d1);
    metalMb.addQuadPts(rA[0], rA[1], rA[2], rA[3]);
    metalMb.addQuadPts(rB[0], rB[3], rB[2], rB[1]);
    for (let c = 0; c < 4; c++) {
      const c2 = (c + 1) % 4;
      metalMb.addQuadPts(rA[c], rB[c], rB[c2], rA[c2]);
    }
  }
}

/**
 * Add an ASYMMETRIC dark-gray (`metal`) watertight cast-steel stepped embrasure insert (`R241A`):
 * Each step has explicit left/right offsets `{ d, xL, xR, h }` along dirU so the right cheek stays
 * nearly straight while the left cheek steps broadly outward toward the entrance doorway!
 */
function addAsymmetricSteelEmbrasureInsert(metalMb, centerXY, dirU, normalIn, zCenter, wallThick, steps, outerU0, outerU1, outerH) {
  const addAsymFrame = (d0, d1, oU0, oU1, oH, iU0, iU1, iH) => {
    if (Math.abs(d1 - d0) < 1e-4) return;
    const hhO = oH / 2;
    const hhI = Math.min(iH / 2, hhO - 0.010);
    const u0I = Math.max(iU0, oU0 + 0.010);
    const u1I = Math.min(iU1, oU1 - 0.010);

    const mkRing = (d, uA, uB, hh) => {
      const cx = centerXY[0] + normalIn[0] * d;
      const cy = centerXY[1] + normalIn[1] * d;
      return [
        [cx + dirU[0] * uA, cy + dirU[1] * uA, zCenter - hh],
        [cx + dirU[0] * uB, cy + dirU[1] * uB, zCenter - hh],
        [cx + dirU[0] * uB, cy + dirU[1] * uB, zCenter + hh],
        [cx + dirU[0] * uA, cy + dirU[1] * uA, zCenter + hh],
      ];
    };

    const oF = mkRing(d0, oU0, oU1, hhO);
    const iF = mkRing(d0, u0I, u1I, hhI);
    const oB = mkRing(d1, oU0, oU1, hhO);
    const iB = mkRing(d1, u0I, u1I, hhI);

    for (let c = 0; c < 4; c++) {
      const c2 = (c + 1) % 4;
      metalMb.addQuadPts(oF[c], oF[c2], iF[c2], iF[c]);
      metalMb.addQuadPts(iB[c], iB[c2], oB[c2], oB[c]);
      metalMb.addQuadPts(oF[c], oB[c], oB[c2], oF[c2]);
      metalMb.addQuadPts(iF[c], iF[c2], iB[c2], iB[c]);
    }
  };

  // Note: on vestibule front wall (CW hole), dirU goes (-1, 0) [right->left in X!], so world +X maps to -u!
  const signX = dirU[0] >= 0 ? 1 : -1;
  for (let i = 0; i < steps.length; i++) {
    const st = steps[i];
    const d0 = wallThick * st.d - (i > 0 ? 0.002 : 0);
    const d1 = wallThick * (i + 1 < steps.length ? steps[i + 1].d : Math.min(0.92, st.d + 0.12));
    const sh = i * 0.002;
    const uA = signX > 0 ? st.xL : -st.xR;
    const uB = signX > 0 ? st.xR : -st.xL;
    addAsymFrame(d0, d1, outerU0 + sh, outerU1 - sh, outerH - sh * 2, uA, uB, st.h);
  }
}

/**
 * Build seamless quarter-circle roof loft from zBase up to z = hTotal WITH a historically accurate
 * RECESSED (`zapuštěná`) open-front roof basin (`obruba záhozu stropu`):
 *  - Viewed from rear/sides/ears: outer fillet rises smoothly all the way to `z = hTotal` (NOTHING sticks up above the roof!).
 *  - Inside the roof top: 10 cm flat U-rim at `z = hTotal` (rear & sides) -> 1:3 inward slope (30 cm run) dipping DOWN 10 cm
 *    to the recessed drainage floor at `z = hTotal - 0.10 m`.
 *  - Front enemy edge (`[-xIn .. +xIn]`): COMPLETELY OPEN at `z = hTotal - 0.10 m` so rainwater drains freely forward!
 */
function addRoofShellWithRecessedBasin(concreteMb, spec, zBase, layers = 10) {
  const { hTotal, rRoof } = spec.dimsM;
  const { rimW, drop, slopeRun } = spec.curb;
  const useCurb = Boolean(spec.opts.details.roofCurb);
  const zFilletStart = hTotal - rRoof;

  // Build loft rings (each ring has identical vertex count; the last 4 points are the front split points
  // [+xRim, +xIn, -xIn, -xRim] in exact CCW order along the closing front edge!).
  const rings3D = [];
  const makeRing3D = (inset, sinTheta) => {
    const pts2 = ensureCCW(spec.buildOuterRing(inset, 10, 6));
    const n = pts2.length;
    const zNorm = zFilletStart + rRoof * sinTheta;
    const zDrop = useCurb ? (zFilletStart + (rRoof - drop) * sinTheta) : zNorm;
    // Note: in CCW order, the 4 front split points sit at indices n-4 (+xRim), n-3 (+xIn), n-2 (-xIn), n-1 (-xRim)!
    return pts2.map((p, idx) => {
      const isSpillInner = useCurb && (idx === n - 3 || idx === n - 2);
      return [p[0], p[1], isSpillInner ? zDrop : zNorm];
    });
  };

  if (zBase < zFilletStart - 1e-6) {
    const basePts = ensureCCW(spec.buildOuterRing(0, 10, 6));
    rings3D.push(basePts.map(p => [p[0], p[1], zBase]));
  }
  for (let i = 0; i <= layers; i++) {
    const theta = (Math.PI / 2) * (i / layers);
    const inset = rRoof * (1 - Math.cos(theta));
    rings3D.push(makeRing3D(inset, Math.sin(theta)));
  }

  // Emit outer quarter-circle fillet walls
  for (let r = 0; r < rings3D.length - 1; r++) {
    const a = rings3D[r], b = rings3D[r + 1];
    const n = a.length;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      concreteMb.addQuadPts(a[i], a[j], b[j], b[i]);
    }
  }

  const top3D = rings3D[rings3D.length - 1];
  const top2D = top3D.map(p => [p[0], p[1]]);
  const n = top2D.length;

  if (!useCurb) {
    if (spec.opts.lego) {
      const roofPts = computeA180RoofLegoPts(spec);
      addLegoStudCap(concreteMb, ensureCCW(top2D), [], hTotal, roofPts, spec.mmPerM);
      if (spec.__accLecoJoints) spec.__accLecoJoints(roofPts, hTotal, 1.7);
    } else {
      concreteMb.addHorizontalCap(top2D, [], hTotal, true);
    }
    return rings3D[0].map(p => [p[0], p[1]]);
  }

  // Top closing caps for the RECESSED open-front basin (ZERO raised walls above hTotal, 0 boundary edges!):
  // top2D indices:
  //   0 .. n-5: left ear -> left side -> rear bevels & flat -> right side -> right ear
  //   n-4: [+xRim, yF_top] (z = hTotal)
  //   n-3: [+xIn,  yF_top] (z = hTotal - drop)
  //   n-2: [-xIn,  yF_top] (z = hTotal - drop)
  //   n-1: [-xRim, yF_top] (z = hTotal)
  const yFTop = top2D[n - 4][1];
  const pRim = spec.buildBodyPlateauRing(rRoof + rimW, -yFTop);            // 6 pts (A-120..180) or 8 pts (chevron A-200/220)
  const pIn  = spec.buildBodyPlateauRing(rRoof + rimW + slopeRun, -yFTop);
  const m = pRim.length;
  // Ensure exact bitwise coordinate match with top2D front split points!
  pRim[0]     = top2D[n - 1]; // [-xRim, yFTop]
  pRim[m - 1] = top2D[n - 4]; // [+xRim, yFTop]
  pIn[0]      = top2D[n - 2]; // [-xIn,  yFTop]
  pIn[m - 1]  = top2D[n - 3]; // [+xIn,  yFTop]

  // 1. Flat U-shaped top rim at z = hTotal (outer arc from -xRim around rear to +xRim, returning along pRim[m-2..1])
  const uRimPoly = [
    top2D[n - 1],
    ...top2D.slice(0, n - 3), // 0..n-4 (includes +xRim at n-4!)
  ];
  for (let k = m - 2; k >= 1; k--) uRimPoly.push(pRim[k]);
  concreteMb.addHorizontalCap(uRimPoly, [], hTotal, true);

  // 2. 1:3 recessed inner slope walls descending from pRim (z = hTotal) down to pIn (z = hTotal - drop)
  const zBasin = hTotal - drop;
  for (let k = 0; k < m - 1; k++) {
    const rA = [pRim[k][0],     pRim[k][1],     hTotal];
    const rB = [pRim[k + 1][0], pRim[k + 1][1], hTotal];
    const iB = [pIn[k + 1][0],  pIn[k + 1][1],  zBasin];
    const iA = [pIn[k][0],      pIn[k][1],      zBasin];
    // Outward normal points upward/inward into the recessed basin (+Z + inward, opposite half-edges to uRimPoly & pIn!)
    concreteMb.addQuadPts(rA, rB, iB, iA);
  }

  // 3. Flat recessed basin floor at z = hTotal - drop (open right out the front edge pIn[5] -> pIn[0]!)
  if (spec.opts.lego) {
    const roofPts = computeA180RoofLegoPts(spec);
    addLegoStudCap(concreteMb, ensureCCW(pIn), [], zBasin, roofPts, spec.mmPerM);
    if (spec.__accLecoJoints) spec.__accLecoJoints(roofPts, zBasin, 1.7);
  } else {
    concreteMb.addHorizontalCap(pIn, [], zBasin, true);
  }

  return rings3D[0].map(p => [p[0], p[1]]);
}

/**
 * Add periscope steel tubes R246 ending in hemispherical armored mushroom domes (polokoule / hříbek).
 */
function addPeriscopes(metalMb, spec) {
  if (!spec.opts.details.periscopes) return;
  const { hTotal } = spec.dimsM;
  const sl = spec.variant && spec.variant.slope;
  const zRoofFlat = spec.opts.details.roofCurb ? (hTotal - spec.curb.drop) : hTotal;
  let topRise = spec.opts.details.grassMound ? 0.34 : 0.22;
  if (spec.opts.lego && spec.opts.details.grassMound) {
    const minGrassTop = zRoofFlat + Math.max((hTotal + 0.14) - zRoofFlat, LEGO_PLATE_MIN_H / spec.mmPerM);
    topRise = Math.max(topRise, (minGrassTop - hTotal) + 1.1 / spec.mmPerM);
  }

  for (const p of spec.periscopes) {
    const dz = zRampAtX(p.x, sl);
    const zDomeBase = hTotal + dz + topRise;
    metalMb.addCylinder(p.x, p.y, p.r, zRoofFlat + dz - 0.12, zDomeBase + 0.01, 18);
    metalMb.addCylinder(p.x, p.y, p.r * 1.32, zRoofFlat + dz - 0.04, zRoofFlat + dz + 0.06, 18);
    metalMb.addHemisphere(p.x, p.y, zDomeBase, p.r * 1.38, 7, 18);
  }
}

/**
 * Add FLUSH dark-gray exterior exhaust vent grilles (`výdechy odvodu zplodin` lícující s vnější fasádou!).
 * Placed strictly flush inside the recessed concrete wall opening (ZERO protruding box on the facade!).
 */
function addFlushExteriorExhaustVents(metalMb, spec, dzFn = null) {
  for (const v of spec.exhaustVents) {
    const zV = v.z + (dzFn ? dzFn(v) : 0);
    // Use the EXACT outward unit normal of the exterior rear bevel wall (0.00° strictly parallel & flush with wall!)
    const bevel = v.side < 0 ? spec.coords.lb : spec.coords.rb;
    const nx = bevel.nx, ny = bevel.ny;
    const ang = Math.atan2(ny, nx) - Math.PI / 2;

    // Frame recessed INSIDE the exterior facade so outer face lies STRICTLY PARALLEL & FLUSH (0.000 m) with concrete!
    const sz = Math.min(0.24, Math.max(0.20, v.r * 2.4));
    const frameD = 0.04;
    const cx = v.outXY[0] - nx * (frameD * 0.50);
    const cy = v.outXY[1] - ny * (frameD * 0.50);
    const barT = 0.022;
    // 4 flush perimeter frame bars (no overlap)
    metalMb.addRotatedBox(cx, cy, sz, frameD, ang, zV - sz / 2, zV - sz / 2 + barT);
    metalMb.addRotatedBox(cx, cy, sz, frameD, ang, zV + sz / 2 - barT, zV + sz / 2);
    const tx = -ny, ty = nx; // tangent strictly parallel to exterior concrete wall
    const sideOff = sz / 2 - barT / 2;
    metalMb.addRotatedBox(cx - tx * sideOff, cy - ty * sideOff, barT, frameD * 0.92, ang, zV - sz / 2 + barT + 0.002, zV + sz / 2 - barT - 0.002);
    metalMb.addRotatedBox(cx + tx * sideOff, cy + ty * sideOff, barT, frameD * 0.92, ang, zV - sz / 2 + barT + 0.002, zV + sz / 2 - barT - 0.002);

    // Horizontal flush louver slats recessed slightly (-0.006 m) behind concrete facade plane
    const lCx = v.outXY[0] - nx * 0.016;
    const lCy = v.outXY[1] - ny * 0.016;
    for (const dz of [-0.048, 0, +0.048]) {
      metalMb.addRotatedBox(lCx, lCy, sz - barT * 2 - 0.008, 0.020, ang, zV + dz - 0.010, zV + dz + 0.010);
    }
    // Exhaust pipe stub perpendicular through concrete wall stopping well short of interior face (no weld with interior duct!)
    const wallT = spec.dimsM.tRear;
    metalMb.addLimb(
      [v.outXY[0] - nx * (wallT - 0.08), v.outXY[1] - ny * (wallT - 0.08), zV],
      [v.outXY[0] - nx * 0.03, v.outXY[1] - ny * 0.03, zV],
      v.r * 0.94, v.r * 0.94, 12
    );
  }
}

/**
 * Add ventilator fresh-air intake grille (`mřížka nasávání pro ventilátor`) in the entrance vestibule!
 * Located on the LEFT side of the vestibule front wall (left of asymmetric R241A, per a-180n.png).
 */
function addVestibuleIntakeGrille(metalMb, spec, zShift = 0) {
  const { yVestFront, yBaffleFront } = spec.coords;
  const vi = spec.ventIntake;
  const vz = vi.z + zShift;
  const yFace = yVestFront;

  // Outer steel frame recessed/mounted on vestibule front wall (non-overlapping corner seams!)
  metalMb.addBox(vi.x - vi.w / 2, yFace - 0.03, vz - vi.h / 2, vi.x + vi.w / 2, yFace + 0.04, vz - vi.h / 2 + 0.028);
  metalMb.addBox(vi.x - vi.w / 2, yFace - 0.03, vz + vi.h / 2 - 0.028, vi.x + vi.w / 2, yFace + 0.04, vz + vi.h / 2);
  metalMb.addBox(vi.x - vi.w / 2, yFace - 0.028, vz - vi.h / 2 + 0.024, vi.x - vi.w / 2 + 0.028, yFace + 0.038, vz + vi.h / 2 - 0.024);
  metalMb.addBox(vi.x + vi.w / 2 - 0.028, yFace - 0.028, vz - vi.h / 2 + 0.024, vi.x + vi.w / 2, yFace + 0.038, vz + vi.h / 2 - 0.024);

  // Horizontal & vertical mesh grille bars (slightly offset in Y so bars never share coplanar edges)
  for (const dz of [-0.06, -0.02, 0.02, 0.06]) {
    metalMb.addBox(vi.x - vi.w / 2 + 0.02, yFace - 0.024, vz + dz - 0.008, vi.x + vi.w / 2 - 0.02, yFace - 0.004, vz + dz + 0.008);
  }
  for (const dx of [-0.05, 0, 0.05]) {
    metalMb.addBox(vi.x + dx - 0.008, yFace - 0.016, vz - vi.h / 2 + 0.02, vi.x + dx + 0.008, yFace + 0.006, vz + vi.h / 2 - 0.02);
  }
  // Intake steel pipe piercing baffle wall from vestibule grille straight to hand ventilator R244
  metalMb.addLimb([vi.x, yFace, vz], [vi.x, yBaffleFront + 0.14, vz], 0.072, 0.072, 12);
}

/**
 * Add interior protruding cast-iron grenade chute C pipe + collar flange + hinged lid (poklop).
 */
function addInteriorChutePipe(metalMb, spec) {
  if (!spec.opts.details.grenadeChute) return;
  const ch = spec.grenadeChute;
  const dx = ch.inXY[0] - ch.outXY[0];
  const dy = ch.inXY[1] - ch.outXY[1];
  const dz = ch.zIn - ch.zOut;
  const len = Math.hypot(dx, dy, dz);
  const ux = dx / len, uy = dy / len, uz = dz / len;

  const pStart = [ch.inXY[0] - ux * 0.04, ch.inXY[1] - uy * 0.04, ch.zIn - uz * 0.04];
  const pEnd   = [ch.inXY[0] + ux * ch.protrudeIn, ch.inXY[1] + uy * ch.protrudeIn, ch.zIn + uz * ch.protrudeIn];
  const rOuter = ch.r + 0.022;
  metalMb.addLimb(pStart, pEnd, rOuter, rOuter, 14);
  metalMb.addLimb(
    [ch.inXY[0] - ux * 0.01, ch.inXY[1] - uy * 0.01, ch.zIn - uz * 0.01],
    [ch.inXY[0] + ux * 0.04, ch.inXY[1] + uy * 0.04, ch.zIn + uz * 0.04],
    rOuter * 1.35, rOuter * 1.35, 14
  );
  // Pressure-tight hinged lid (poklop) + locking handle
  const pLidEnd = [pEnd[0] + ux * 0.032, pEnd[1] + uy * 0.032, pEnd[2] + uz * 0.032];
  metalMb.addLimb(pEnd, pLidEnd, rOuter * 1.18, rOuter * 1.12, 14);
  metalMb.addLimb(pLidEnd, [pLidEnd[0] + ux * 0.04, pLidEnd[1] + uy * 0.04, pLidEnd[2] + 0.05], 0.018, 0.018, 8);
}

/**
 * Add realistic TK vz. 37 (ZB-53) heavy MG on lafeta vz. 37 + wooden gunner table & coolant trough.
 */
function addTK37OnLafeta(metalMb, woodMb, side, halfWInt, yEmbrAxis, hFloor, mmPerM, wing = null) {
  const zTable = hFloor + 0.90;
  const zAxis  = hFloor + 1.30;
  const tTop = Math.max(0.055, 0.65 / mmPerM);
  const legW = Math.max(0.065, 0.65 / mmPerM);

  // Local wing coordinate system:
  //   origin = wing.embrInXY (center of inner embrasure on side wall)
  //   dIn    = distance INWARD from side wall (along -u; negative = protruding into embrasure!)
  //   dFwd   = distance FORWARD along side wall toward front corner (along -w; negative = toward rear!)
  const ox = wing ? wing.embrInXY[0] : side * halfWInt;
  const oy = wing ? wing.embrInXY[1] : yEmbrAxis;
  const ux = wing ? wing.u[0] : side;
  const uy = wing ? wing.u[1] : 0;
  const fx = wing ? -wing.w[0] : 0;
  const fy = wing ? -wing.w[1] : 1;
  const ang = Math.atan2(-uy, -ux); // angle of inward axis (-u)

  const pt = (dIn, dFwd, z) => [ox - dIn * ux + dFwd * fx, oy - dIn * uy + dFwd * fy, z];
  const addLocalBox = (mb, in0, in1, fwd0, fwd1, z0, z1) => {
    const cIn = (in0 + in1) / 2, cFwd = (fwd0 + fwd1) / 2;
    const [cx, cy] = pt(cIn, cFwd, 0);
    // Note: addRotatedBox(cx, cy, lenX, lenY, ang, z0, z1) aligns lenX along (cos ang, sin ang) = -u,
    // and lenY along (-sin ang, cos ang). Check sign vs (fx, fy):
    // For right (u=(1,0), -u=(-1,0), ang=PI): (-sin, cos) = (0, -1) = -fwd, symmetric around center!
    mb.addRotatedBox(cx, cy, Math.abs(in1 - in0), Math.abs(fwd1 - fwd0), ang, z0, z1);
  };

  // Wooden firing table (střelecký stolek) + 2 inner legs
  addLocalBox(woodMb, 0.0, 0.56, -0.48, +0.48, zTable - tTop, zTable);
  addLocalBox(woodMb, 0.56 - legW, 0.56, -0.44, -0.44 + legW, hFloor - 0.005, zTable - tTop + 0.01);
  addLocalBox(woodMb, 0.56 - legW, 0.56, +0.44 - legW, +0.44, hFloor - 0.005, zTable - tTop + 0.01);

  // Coolant water trough (žlábek na chlazení hlavní) + water can
  addLocalBox(metalMb, 0.12, 0.30, +0.24, +0.58, zTable - 0.01, zTable + 0.13);
  const [canX, canY] = pt(0.26, +0.62, 0);
  metalMb.addCylinder(canX, canY, 0.12, hFloor - 0.005, hFloor + 0.64, 14);

  // Lafeta vz. 37 cradle + elevation screw
  addLocalBox(metalMb, 0.04, 0.42, -0.14, +0.14, zTable - 0.01, zTable + 0.06);
  addLocalBox(metalMb, 0.22, 0.30, -0.10, -0.05, zTable + 0.04, zAxis - 0.02);
  addLocalBox(metalMb, 0.22, 0.30, +0.05, +0.10, zTable + 0.04, zAxis - 0.02);
  metalMb.addLimb(pt(0.44, 0, zTable + 0.04), pt(0.50, 0, zAxis - 0.04), 0.022, 0.022, 8);

  // TK vz. 37 (ZB-53) receiver + finned barrel + flash hider + spade grips + ammo box
  addLocalBox(metalMb, 0.16, 0.62, -0.048, +0.048, zAxis - 0.065, zAxis + 0.055);
  addLocalBox(metalMb, 0.24, 0.50, -0.040, +0.040, zAxis + 0.050, zAxis + 0.082);

  const pB0 = pt(0.16, 0, zAxis + 0.005);
  const pB1 = pt(-0.22, 0, zAxis + 0.005);
  metalMb.addLimb(pB0, pB1, 0.028, 0.022, 10);
  metalMb.addLimb(pB0, pt(-0.02, 0, zAxis + 0.005), 0.042, 0.038, 10);
  metalMb.addLimb(pB1, pt(-0.28, 0, zAxis + 0.005), 0.020, 0.032, 10);
  metalMb.addLimb(pt(0.16, 0, zAxis - 0.035), pt(-0.12, 0, zAxis - 0.035), 0.015, 0.015, 8);

  metalMb.addLimb(pt(0.62, -0.05, zAxis - 0.02), pt(0.70, -0.07, zAxis - 0.02), 0.015, 0.015, 8);
  metalMb.addLimb(pt(0.62, +0.05, zAxis - 0.02), pt(0.70, +0.07, zAxis - 0.02), 0.015, 0.015, 8);
  metalMb.addLimb(pt(0.70, -0.07, zAxis - 0.08), pt(0.70, -0.07, zAxis + 0.04), 0.016, 0.016, 8);
  metalMb.addLimb(pt(0.70, +0.07, zAxis - 0.08), pt(0.70, +0.07, zAxis + 0.04), 0.016, 0.016, 8);

  const fwdAmmo = -side * 0.16;
  addLocalBox(metalMb, 0.24, 0.44, fwdAmmo - 0.09, fwdAmmo + 0.09, zAxis - 0.14, zAxis + 0.02);
  addLocalBox(metalMb, 0.26, 0.42, -0.06, +0.06, zTable + 0.04, zAxis - 0.06);
}

/**
 * Add historically authentic ŘOP LO vz. 37 ventilation system:
 *  1. Hand ventilator R244 (per vent_stach.jpg & vent_majd1.jpg & vent_majd2.jpg):
 *     mounted on central baffle front face (x = -0.17, aligned with vestibule intake grille),
 *     spiral blower drum + rectangular gearbox + long crank + TALL TAPERED VERTICAL CHIMNEY curving 90° into a square mesh grille!
 *  2. Curved semicircular sheet-metal fume collector hoods (per odsav_004.jpg & odsav_009.jpg & a-180n.png)
 *     mounted directly above BOTH embrasures against ceiling/side wall + horizontal exhaust duct straight to rear-bevel exterior vents!
 */
function addAuthenticVentilation(metalMb, spec) {
  const { hFloor, hInt, yEmbrAxis } = spec.dimsM;
  const { halfWInt, yBaffleFront } = spec.coords;
  const vi = spec.ventIntake;
  const sl = spec.variant && spec.variant.slope;
  const isLom = Boolean(sl && sl.isLomeny);
  const isLP = Boolean(sl && sl.isLP);
  const dzUpper = isLom ? sl.dropM : 0; // Středový pilíř a R244 jsou vždy na horní úrovni ±0!
  const dzLeft  = (isLom && isLP)  ? sl.dropM : 0;
  const dzRight = (isLom && !isLP) ? sl.dropM : 0;

  // --- 1. Hand Ventilator R244 (verified directly against vent_bazos.jpg, vent_stach.jpg & a-180n.png!) ---
  // Mounted directly in front of vestibule intake pipe on central baffle front face (x = -0.19 m):
  //   - Intake flange bolted to baffle wall (y = yBaffleFront)
  //   - Spiral blower drum with axle along Y (-Y -> +Y)
  //   - Rectangular gearbox bolted on FRONT (+Y) of blower drum
  //   - Hand crank (klika) shaft oriented STRICTLY ALONG +Y into the connecting corridor (parallel to R241A axis!)
  //   - Tall tapered vertical outlet chimney rising from top of drum, flaring +Y into square mesh outlet grille facing +Y!
  const vx = vi.x;                   // -0.19 m (aligned directly with vestibule intake pipe!)
  const zBlower = vi.z + dzUpper;    // hFloor + 1.00 m (+ dzUpper on lomený!)
  const yDrum0 = yBaffleFront + 0.03;
  const yDrum1 = yBaffleFront + 0.19;
  const yGear1 = yDrum1 + 0.14;      // rectangular gearbox front face (+Y)

  // Steel wall mounting rails & console brackets projecting +Y from baffle wall
  metalMb.addBox(vx - 0.13, yBaffleFront - 0.01, zBlower - 0.21, vx + 0.13, yGear1 + 0.03, zBlower - 0.16);
  metalMb.addBox(vx - 0.11, yBaffleFront - 0.01, zBlower - 0.32, vx - 0.07, yBaffleFront + 0.06, zBlower - 0.18);
  metalMb.addBox(vx + 0.07, yBaffleFront - 0.01, zBlower - 0.32, vx + 0.11, yBaffleFront + 0.06, zBlower - 0.18);

  // Rear circular intake flange bolted to baffle wall
  metalMb.addLimb([vx, yBaffleFront - 0.01, zBlower], [vx, yDrum0 + 0.01, zBlower], 0.115, 0.115, 16);

  // Spiral centrifugal blower drum (axis strictly along Y!)
  metalMb.addLimb([vx, yDrum0, zBlower], [vx, yDrum1, zBlower], 0.155, 0.155, 18);

  // Rectangular gearbox bolted directly on +Y front face of blower drum (per vent_bazos.jpg & vent_stach.jpg!)
  metalMb.addBox(vx - 0.11, yDrum1 - 0.01, zBlower - 0.16, vx + 0.11, yGear1, zBlower + 0.12);
  // Bearing boss on front (+Y) of gearbox
  metalMb.addLimb([vx, yGear1 - 0.01, zBlower + 0.01], [vx, yGear1 + 0.05, zBlower + 0.01], 0.045, 0.036, 12);

  // Hand crank (klika) — crankshaft oriented strictly along +Y into connecting corridor (parallel to R241A axis!)
  const yCrankHub = yGear1 + 0.09;
  metalMb.addLimb([vx, yGear1 + 0.03, zBlower + 0.01], [vx, yCrankHub, zBlower + 0.01], 0.020, 0.020, 10);
  // Crank lever arm rising vertically in X-Z plane (rotates around Y axis!)
  metalMb.addLimb([vx, yCrankHub, zBlower + 0.01], [vx, yCrankHub, zBlower + 0.28], 0.017, 0.017, 10);
  // Crank grip handle extending straight along +Y into the connecting corridor!
  metalMb.addLimb([vx, yCrankHub, zBlower + 0.28], [vx, yCrankHub + 0.21, zBlower + 0.28], 0.021, 0.021, 10);

  // Tall tapered vertical sheet-metal outlet chimney rising from top of spiral drum straight to ceiling (per vent_bazos.jpg!)
  // Flanges cleanly at base, widens smoothly along +Y upward, with large square mesh outlet grille facing +Y into corridor!
  const zChBot = zBlower + 0.12;
  const zChTop = hFloor + dzUpper + hInt - 0.03;
  // Base mounting flange
  metalMb.addBox(vx - 0.12, yDrum0 - 0.01, zChBot - 0.015, vx + 0.12, yDrum1 + 0.02, zChBot + 0.015);
  const chRings = [
    { z: zChBot,        pts: ensureCCW([[vx - 0.10, yDrum0],       [vx + 0.10, yDrum0],       [vx + 0.10, yDrum1],        [vx - 0.10, yDrum1]]) },
    { z: zChBot + 0.36, pts: ensureCCW([[vx - 0.105, yDrum0],      [vx + 0.105, yDrum0],      [vx + 0.105, yDrum1 + 0.07],[vx - 0.105, yDrum1 + 0.07]]) },
    { z: zChTop - 0.26, pts: ensureCCW([[vx - 0.115, yDrum0],      [vx + 0.115, yDrum0],      [vx + 0.115, yDrum1 + 0.17],[vx - 0.115, yDrum1 + 0.17]]) },
    { z: zChTop - 0.10, pts: ensureCCW([[vx - 0.115, yDrum0 + 0.03],[vx + 0.115, yDrum0 + 0.03],[vx + 0.115, yDrum1 + 0.20],[vx - 0.115, yDrum1 + 0.20]]) },
    { z: zChTop,        pts: ensureCCW([[vx - 0.115, yDrum0 + 0.10],[vx + 0.115, yDrum0 + 0.10],[vx + 0.115, yDrum1 + 0.20],[vx - 0.115, yDrum1 + 0.20]]) },
  ];
  metalMb.addLoft(chRings, true, true);
  // Square wire-mesh outlet grille frame on front (+Y) face of upper chimney hood (per vent_bazos.jpg!)
  const yGrille = yDrum1 + 0.20;
  metalMb.addBox(vx - 0.12, yGrille - 0.005, zChTop - 0.27, vx + 0.12, yGrille + 0.022, zChTop - 0.245);
  metalMb.addBox(vx - 0.12, yGrille - 0.005, zChTop - 0.035, vx + 0.12, yGrille + 0.022, zChTop - 0.01);
  metalMb.addBox(vx - 0.12, yGrille - 0.003, zChTop - 0.248, vx - 0.095, yGrille + 0.020, zChTop - 0.032);
  metalMb.addBox(vx + 0.095, yGrille - 0.003, zChTop - 0.248, vx + 0.12, yGrille + 0.020, zChTop - 0.032);

  // --- 2. Wide, Shallow Bowed Fume Collector Hoods above BOTH Embrasures (per odsav_004.jpg & odsav_009.jpg!) ---
  // Spans almost wall-to-wall along each angled side firing wall and connects straight to the rear-bevel exhaust vent!
  for (const v of spec.exhaustVents) {
    const side = v.side; // -1 left, +1 right
    const dzHood = side < 0 ? dzLeft : dzRight;
    const wing = spec.variant && spec.variant.wings
      ? (side < 0 ? spec.variant.wings.left : spec.variant.wings.right)
      : { side, u: [side, 0], w: [0, -1], frontInXY: [side * halfWInt, spec.coords.yFrontIn], sideEndInXY: side < 0 ? spec.coords.leftBevelInStart : spec.coords.rightBevelInStart };
    const zHoodTop = hFloor + dzHood + hInt - 0.02;
    const zHoodBot = hFloor + dzHood + hInt - 0.25;
    const depth = 0.36;
    const pF = wing.frontInXY;
    const pR = wing.sideEndInXY;
    const segLen = Math.hypot(pR[0] - pF[0], pR[1] - pF[1]);
    // Unit tangent along wall from rear end (pR) toward front end (pF)
    const tx = (pF[0] - pR[0]) / segLen, ty = (pF[1] - pR[1]) / segLen;
    // Start 0.10 m ahead of rear bevel, end 0.14 m behind front wall
    const sRear = 0.10, sFront = Math.max(sRear + 0.40, segLen - 0.14);
    const sMid = (sRear + sFront) / 2;
    const halfSpan = (sFront - sRear) / 2;
    const midXY = [pR[0] + tx * sMid, pR[1] + ty * sMid];
    const ux = wing.u[0], uy = wing.u[1]; // outward normal of side wall
    const thick = 0.032;
    const segs = 14;

    const outerArc = [];
    const innerArc = [];
    for (let i = 0; i <= segs; i++) {
      const a = -Math.PI / 2 + (Math.PI * i) / segs;
      const cosA = Math.cos(a), sinA = Math.sin(a);
      const dO = depth * Math.pow(Math.max(0, cosA), 0.75);
      const dI = Math.max(0.02, (depth - thick) * Math.pow(Math.max(0, cosA), 0.75));
      const sO = halfSpan * sinA;
      const sI = Math.max(0.1, halfSpan - thick * 1.4) * sinA;
      outerArc.push([midXY[0] + tx * sO - ux * dO, midXY[1] + ty * sO - uy * dO]);
      innerArc.push([midXY[0] + tx * sI - ux * dI, midXY[1] + ty * sI - uy * dI]);
    }
    const hoodRing = ensureCCW([...outerArc, ...innerArc.reverse()]);
    metalMb.addExtrudedPoly(hoodRing, [], zHoodBot, zHoodTop);

    // Horizontal exhaust pipe terminating INSIDE the collector hood cavity and running straight to the rear-bevel vent!
    const vzPipe = v.z + dzHood;
    const pInsideHood = [
      pR[0] + tx * (sRear + 0.24) - ux * 0.16,
      pR[1] + ty * (sRear + 0.24) - uy * 0.16,
      vzPipe,
    ];
    const pWallIn = [v.inXY[0], v.inXY[1], vzPipe];
    metalMb.addLimb(pInsideHood, pWallIn, v.r, v.r, 12);
    metalMb.addLimb(
      [v.inXY[0] + (pInsideHood[0] - v.inXY[0]) * 0.14, v.inXY[1] + (pInsideHood[1] - v.inXY[1]) * 0.14, vzPipe],
      pWallIn,
      v.r * 1.35, v.r * 1.35, 12
    );
  }
}

/**
 * Add highly detailed, anatomically proportioned 1938 Czechoslovak soldier figure:
 * EXACT 1:1 height = 175 cm bare head crown (1.75 m; 1.79 m to top of steel přilba vz. 32!).
 * Includes boots + soles, wrapped puttees (ovinovačky), shaped calves/knees/thighs, tunic skirt & standing collar,
 * shoulder straps, breast pockets, waist belt + twin cartridge pouches (sumky vz. 24) + gas-mask canister + breadbag,
 * multi-joint arms & gripped hands, sculpted head + authentic Czech vz. 32 helmet!
 * `pose`: 'gunner' | 'ventilator' | 'commander' | 'loader'
 */
export function addCzechSoldier1938(crewMb, x, y, facingAngle, hFloor, pose = 'gunner') {
  const c = Math.cos(facingAngle), s = Math.sin(facingAngle);
  const H = 1.042; // vertical scale so bare head crown = exact 1.750 m (175 cm), helmet top = 1.79 m!
  const pt = (lx, ly, lz) => [x + lx * c - ly * s, y + lx * s + ly * c, hFloor + lz * H];

  const stanceX = pose === 'gunner' ? 0.05 : 0.02;
  const lean    = pose === 'gunner' ? 0.04 : (pose === 'ventilator' ? 0.03 : 0.01);

  // 1. Boots (bagančata) + heels + ankles + wrapped puttees (ovinovačky) + calves + knees + thighs
  for (const sy of [-1, +1]) {
    const sx = sy < 0 ? -stanceX : +stanceX;
    // Boot sole & toe box
    crewMb.addRotatedBox(pt(sx + 0.04, sy * 0.10, 0)[0], pt(sx + 0.04, sy * 0.10, 0)[1], 0.22, 0.095, facingAngle, hFloor - 0.005, hFloor + 0.065 * H);
    // Ankle & wrapped puttee (ovinovačka)
    crewMb.addLimb(pt(sx, sy * 0.10, 0.05), pt(sx + 0.02, sy * 0.10, 0.36), 0.054, 0.062, 12);
    // Knee cap sphere
    const knee = pt(sx + 0.03, sy * 0.10, 0.44);
    crewMb.addLimb(pt(sx + 0.02, sy * 0.10, 0.35), knee, 0.062, 0.064, 12);
    crewMb.addSphere(knee[0], knee[1], knee[2], 0.064, 5, 10);
    // Shaped thigh
    crewMb.addLimb(knee, pt(-0.01, sy * 0.09, 0.86), 0.065, 0.084, 12);
  }

  // 2. Tunic lower skirt (blůza vz. 21/30) + pelvis
  const hip = pt(-0.01, 0, 0);
  crewMb.addFrustum(hip[0], hip[1], 0.185, 0.145, hFloor + 0.72 * H, hFloor + 0.96 * H, 14);

  // 3. Waist belt (opasek) + buckle + twin leather cartridge pouches (sumky vz. 24) + gas-mask canister + breadbag (chlebník)
  const belt = pt(0, 0, 0);
  crewMb.addCylinder(belt[0], belt[1], 0.152, hFloor + 0.94 * H, hFloor + 1.01 * H, 14);
  // Belt buckle front
  crewMb.addRotatedBox(pt(0.15, 0, 0)[0], pt(0.15, 0, 0)[1], 0.03, 0.055, facingAngle, hFloor + 0.945 * H, hFloor + 1.005 * H);
  // Twin front cartridge pouches (sumky vz. 24)
  crewMb.addRotatedBox(pt(0.135, -0.09, 0)[0], pt(0.135, -0.09, 0)[1], 0.055, 0.085, facingAngle, hFloor + 0.91 * H, hFloor + 1.03 * H);
  crewMb.addRotatedBox(pt(0.135, +0.09, 0)[0], pt(0.135, +0.09, 0)[1], 0.055, 0.085, facingAngle, hFloor + 0.91 * H, hFloor + 1.03 * H);
  // Gas-mask cylindrical canister (plechovka plynové masky) on left rear hip
  const gm0 = pt(-0.12, -0.14, 0.80), gm1 = pt(-0.15, -0.15, 0.98);
  crewMb.addLimb(gm0, gm1, 0.048, 0.048, 10);
  // Breadbag (chlebník) on right rear hip
  crewMb.addRotatedBox(pt(-0.13, +0.11, 0)[0], pt(-0.13, +0.11, 0)[1], 0.08, 0.13, facingAngle, hFloor + 0.79 * H, hFloor + 0.94 * H);

  // 4. Sculpted torso (blůza) + chest contour + breast pockets + shoulder straps + standing collar (límec)
  crewMb.addLimb(pt(0, 0, 0.97), pt(lean, 0, 1.38), 0.140, 0.172, 14);
  // Broad sculpted shoulder girdle
  crewMb.addLimb(pt(lean, -0.18, 1.36), pt(lean, +0.18, 1.36), 0.072, 0.072, 12);
  // Breast pockets
  crewMb.addRotatedBox(pt(lean + 0.135, -0.075, 0)[0], pt(lean + 0.135, -0.075, 0)[1], 0.03, 0.075, facingAngle, hFloor + 1.18 * H, hFloor + 1.28 * H);
  crewMb.addRotatedBox(pt(lean + 0.135, +0.075, 0)[0], pt(lean + 0.135, +0.075, 0)[1], 0.03, 0.075, facingAngle, hFloor + 1.18 * H, hFloor + 1.28 * H);
  // Shoulder straps (nárameníky)
  crewMb.addLimb(pt(lean, -0.09, 1.43), pt(lean, -0.19, 1.41), 0.022, 0.022, 8);
  crewMb.addLimb(pt(lean, +0.09, 1.43), pt(lean, +0.19, 1.41), 0.022, 0.022, 8);
  // Standing tunic collar (stojáček)
  const col = pt(lean + 0.01, 0, 0);
  crewMb.addCylinder(col[0], col[1], 0.074, hFloor + 1.39 * H, hFloor + 1.46 * H, 12);

  // 5. Multi-joint articulated arms (shoulder sphere -> upper arm -> elbow sphere -> forearm -> hand sphere)
  const addArm = (sh, el, hd) => {
    crewMb.addSphere(sh[0], sh[1], sh[2], 0.062, 5, 10);
    crewMb.addLimb(sh, el, 0.056, 0.047, 10);
    crewMb.addSphere(el[0], el[1], el[2], 0.046, 5, 10);
    crewMb.addLimb(el, hd, 0.045, 0.036, 10);
    crewMb.addSphere(hd[0], hd[1], hd[2], 0.038, 5, 10);
  };

  if (pose === 'gunner') {
    // Both arms reaching cleanly forward onto TK vz. 37 spade grips!
    for (const sy of [-1, +1]) {
      addArm(pt(lean, sy * 0.19, 1.36), pt(lean + 0.12, sy * 0.21, 1.18), pt(lean + 0.24, sy * 0.08, 1.24));
    }
  } else if (pose === 'ventilator') {
    // Right arm cranking hand ventilator R244, left hand braced on hip/thigh!
    addArm(pt(lean, -0.19, 1.36), pt(lean + 0.12, -0.20, 1.18), pt(lean + 0.25, -0.10, 1.26));
    addArm(pt(lean, +0.19, 1.36), pt(lean + 0.02, +0.23, 1.14), pt(lean + 0.10, +0.15, 0.98));
  } else if (pose === 'commander') {
    // Right hand raised to periscope / binoculars, left hand holding map/report
    addArm(pt(lean, -0.19, 1.36), pt(lean + 0.12, -0.21, 1.20), pt(lean + 0.18, -0.07, 1.46));
    addArm(pt(lean, +0.19, 1.36), pt(lean + 0.06, +0.22, 1.14), pt(lean + 0.16, +0.12, 1.06));
  } else {
    // Loader holding spare ammo box / belt ready
    for (const sy of [-1, +1]) {
      addArm(pt(lean, sy * 0.19, 1.36), pt(lean + 0.10, sy * 0.20, 1.14), pt(lean + 0.21, sy * 0.11, 1.08));
    }
  }

  // 6. Neck, sculpted head (bare crown = exact 1.750 m = 175 cm!) & authentic Czech Přilba vz. 32 (top = 1.79 m)!
  const neckTop = pt(lean + 0.02, 0, 1.52);
  crewMb.addLimb(pt(lean + 0.01, 0, 1.44), neckTop, 0.056, 0.050, 10);
  const headC = pt(lean + 0.03, 0, 1.59); // 1.59 * 1.042 = 1.657 + 0.093 = 1.750 m (exact 175 cm!)
  crewMb.addSphere(headC[0], headC[1], headC[2], 0.093, 8, 14);
  // Subtle jaw & chin contour facing forward
  const chin = pt(lean + 0.075, 0, 1.545);
  crewMb.addSphere(chin[0], chin[1], chin[2], 0.048, 5, 10);
  // Iconic Czech vz. 32 helmet: smooth rounded dome + flared continuous rim (hříbek), top = 1.79 m
  const helmC = pt(lean + 0.02, 0, 1.605); // 1.605 * 1.042 = 1.672 + 0.120 = 1.792 m
  crewMb.addHemisphere(helmC[0], helmC[1], helmC[2], 0.120, 8, 18);
  crewMb.addFrustum(helmC[0], helmC[1], 0.142, 0.120, helmC[2] - 0.040, helmC[2] + 0.006, 18);
}

/**
 * Add ALL interior wall timber plank lining (`výdřeva`) cleanly skipping openings!
 */
function addWallTimberLining(woodLiningMb, spec) {
  if (!spec.opts.equipment.lining || spec.opts.lego) return; // LEGO studs: výdřeva u stěn kolizní
  const { hFloor, hInt, hKorpus, yEmbrAxis, zEmbrAxis, doorInnerW, doorInnerH, doorInnerSillZ } = spec.dimsM;
  const { halfWInt, yFrontIn, yRearIn, yVestFront, yBaffleFront, yWingFront, vestHalfW, pierHalfW } = spec.coords;
  const { embrasure, entrEmbr, grenadeChute, exhaustVents } = spec;
  const sl = spec.variant && spec.variant.slope;
  const isLom = Boolean(sl && sl.isLomeny);
  const isLP = Boolean(sl && sl.isLP);
  const lowSign = isLP ? +1 : -1;
  const xStep = isLom ? (sl.xStep != null ? sl.xStep : lowSign * pierHalfW) : 0;
  const drop = isLom ? sl.dropM : 0;

  const plankT = Math.max(0.038, 0.55 / spec.mmPerM);
  const plankH = 0.22;
  const gap = 0.025;

  const lineWallSegment = (p0, p1, cutouts = [], segDz = 0) => {
    const dx = p1[0] - p0[0], dy = p1[1] - p0[1];
    const len = Math.hypot(dx, dy);
    if (len < 0.15) return;
    const ux = dx / len, uy = dy / len;
    const nx = -uy, ny = ux;
    const ang = Math.atan2(dy, dx);
    const margin = 0.05;

    const zStart = hFloor + segDz + 0.04;
    const zCeil0 = hKorpus + (isLom ? zRampAtX(p0[0], sl) : 0) - 0.04;
    const zCeil1 = hKorpus + (isLom ? zRampAtX(p1[0], sl) : 0) - 0.04;
    const zEndMax = Math.max(zCeil0, zCeil1);
    const isFrontStairWall = isLom && segDz === 0 && (p0[1] > yWingFront + 0.05 || p1[1] > yWingFront + 0.05);

    for (let z = zStart; z + 0.08 <= zEndMax; z += plankH + gap) {
      const z0 = z, z1 = Math.min(z + plankH, zEndMax);
      const zMid = (z0 + z1) / 2;
      let spans = [[margin / len, 1 - margin / len]];
      // Clip plank horizontally beneath the sloped ceiling in lomený transition zone (and clear of stairs on front wall)
      if (isLom && Math.abs(zCeil1 - zCeil0) > 1e-4) {
        const nextSpans = [];
        const dzC = zCeil1 - zCeil0;
        const uClip = (z1 - zCeil0) / dzC;
        for (const [s0, s1] of spans) {
          const c0 = zCeil0 + dzC * s0, c1 = zCeil0 + dzC * s1;
          if (c0 < z1 && c1 < z1) continue;
          if (c0 >= z1 && c1 >= z1) { nextSpans.push([s0, s1]); continue; }
          if (dzC > 0) nextSpans.push([Math.max(s0, uClip), s1]);
          else nextSpans.push([s0, Math.min(s1, uClip)]);
        }
        spans = nextSpans;
      }
      if (isFrontStairWall && z0 < hFloor + drop - 0.01) {
        const numTreads = Math.max(1, (sl.stairSteps || 4) - 1);
        const stepIdx = Math.floor((hFloor + drop - z0) / sl.stairStepH);
        if (stepIdx >= 0 && stepIdx < numTreads) {
          const xClearAbs = Math.abs(xStep) + (numTreads - stepIdx) * sl.stairStepW + 0.03;
          const xCut = lowSign * xClearAbs;
          if (Math.abs(dx) > 1e-5) {
            const uCut = (xCut - p0[0]) / dx;
            const keepHigh = (p1[0] - p0[0]) * lowSign > 0;
            const nextSpans = [];
            for (const [s0, s1] of spans) {
              const a0 = keepHigh ? Math.max(s0, uCut) : s0;
              const a1 = keepHigh ? s1 : Math.min(s1, uCut);
              if (a1 - a0 > 0.02) nextSpans.push([a0, a1]);
            }
            spans = nextSpans;
          }
        }
      }
      for (const co of cutouts) {
        if (zMid >= co.z0 && zMid <= co.z1) {
          const nextSpans = [];
          for (const [s0, s1] of spans) {
            if (co.u1 <= s0 || co.u0 >= s1) { nextSpans.push([s0, s1]); continue; }
            if (co.u0 > s0 + 0.02) nextSpans.push([s0, co.u0]);
            if (co.u1 < s1 - 0.02) nextSpans.push([co.u1, s1]);
          }
          spans = nextSpans;
        }
      }
      for (const [s0, s1] of spans) {
        const segL = (s1 - s0) * len;
        if (segL < 0.08) continue;
        const uMid = (s0 + s1) / 2;
        const cx = p0[0] + dx * uMid + nx * (plankT * 0.54);
        const cy = p0[1] + dy * uMid + ny * (plankT * 0.54);
        woodLiningMb.addRotatedBox(cx, cy, segL, plankT, ang, z0, z1);
      }
    }
  };

  const roomRaw = ensureCCW(spec.roomPolyCCW);
  const room = isLom ? subdivideRingAtX(roomRaw, [xStep]) : roomRaw;
  for (let i = 0; i < room.length; i++) {
    const a = room[i], b = room[(i + 1) % room.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const isLowSeg = isLom && (lowSign * ((a[0] + b[0]) / 2) >= Math.abs(xStep) - 1e-5);
    const segDz = isLom ? (isLowSeg ? 0 : drop) : 0;
    const cuts = [];

    const wingsList = spec.variant && spec.variant.wings
      ? [spec.variant.wings.left, spec.variant.wings.right]
      : [{ embrInXY: [-halfWInt, yEmbrAxis] }, { embrInXY: [+halfWInt, yEmbrAxis] }];
    for (const wg of wingsList) {
      const ex = wg.embrInXY[0], ey = wg.embrInXY[1];
      const dx = b[0] - a[0], dy = b[1] - a[1];
      const u = ((ex - a[0]) * dx + (ey - a[1]) * dy) / (len * len);
      if (u > 0.05 && u < 0.95) {
        const px = a[0] + u * dx, py = a[1] + u * dy;
        if (Math.hypot(ex - px, ey - py) < 0.04) {
          const du = (embrasure.innerW / 2 + 0.06) / len;
          cuts.push({ u0: u - du, u1: u + du, z0: zEmbrAxis + segDz - embrasure.innerH / 2 - 0.06, z1: zEmbrAxis + segDz + embrasure.innerH / 2 + 0.06 });
        }
      }
    }
    if (Math.abs(a[1] - yBaffleFront) < 0.02 && Math.abs(b[1] - yBaffleFront) < 0.02) {
      const u = (entrEmbr.xRoom - a[0]) / (b[0] - a[0]);
      const du = (entrEmbr.innerW / 2 + 0.08) / len;
      cuts.push({ u0: u - du, u1: u + du, z0: entrEmbr.z + segDz - entrEmbr.innerH / 2 - 0.06, z1: entrEmbr.z + segDz + entrEmbr.innerH / 2 + 0.06 });
    }
    const r239WallX = isLP ? -spec.coords.r239RoomX : +spec.coords.r239RoomX;
    if (Math.abs(a[0] - r239WallX) < 0.02 && Math.abs(b[0] - r239WallX) < 0.02) {
      const yDoorMid = (yRearIn + yVestFront) / 2;
      const u = (yDoorMid - a[1]) / (b[1] - a[1]);
      const du = (doorInnerW / 2 + 0.06) / len;
      cuts.push({ u0: u - du, u1: u + du, z0: doorInnerSillZ + segDz - 0.05, z1: doorInnerSillZ + segDz + doorInnerH + 0.06 });
    }
    if (Math.abs(a[1] - yRearIn) < 0.02 && Math.abs(b[1] - yRearIn) < 0.02) {
      const foldX0 = isLP ? (-spec.coords.r239RoomX - doorInnerW - 0.14) : spec.coords.r239RoomX;
      const foldX1 = isLP ? -spec.coords.r239RoomX : (spec.coords.r239RoomX + doorInnerW + 0.14);
      const u0 = (foldX0 - a[0]) / (b[0] - a[0]);
      const u1 = (foldX1 - a[0]) / (b[0] - a[0]);
      const uLo = Math.max(0, Math.min(u0, u1));
      const uHi = Math.min(1, Math.max(u0, u1));
      if (uHi > uLo + 0.02) {
        cuts.push({ u0: uLo, u1: uHi, z0: doorInnerSillZ + segDz - 0.06, z1: doorInnerSillZ + segDz + doorInnerH + 0.08 });
      }
    }
    // Cutouts on left rear bevel (left exhaust vent + grenade chute C when !isLP)
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    if (mx < -1.1 && my < yFrontIn - 1.3 && Math.abs(a[0] - b[0]) > 0.2) {
      const dx = b[0] - a[0], dy = b[1] - a[1];
      if (spec.opts.details.grenadeChute && !isLP) {
        const u = ((grenadeChute.inXY[0] - a[0]) * dx + (grenadeChute.inXY[1] - a[1]) * dy) / (len * len);
        const du = (grenadeChute.r + 0.10) / len;
        cuts.push({ u0: u - du, u1: u + du, z0: grenadeChute.zIn - grenadeChute.r - 0.10, z1: grenadeChute.zIn + grenadeChute.r + 0.10 });
      }
      const ev = exhaustVents[0];
      const uE = ((ev.inXY[0] - a[0]) * dx + (ev.inXY[1] - a[1]) * dy) / (len * len);
      const duE = (ev.r + 0.08) / len;
      cuts.push({ u0: uE - duE, u1: uE + duE, z0: ev.z + segDz - ev.r - 0.08, z1: ev.z + segDz + ev.r + 0.08 });
    }
    // Cutouts on right rear bevel (right exhaust vent + grenade chute C when isLP!)
    if (mx > 1.1 && my < yFrontIn - 1.3 && Math.abs(a[0] - b[0]) > 0.2) {
      const dx = b[0] - a[0], dy = b[1] - a[1];
      if (spec.opts.details.grenadeChute && isLP) {
        const u = ((grenadeChute.inXY[0] - a[0]) * dx + (grenadeChute.inXY[1] - a[1]) * dy) / (len * len);
        const du = (grenadeChute.r + 0.10) / len;
        cuts.push({ u0: u - du, u1: u + du, z0: grenadeChute.zIn - grenadeChute.r - 0.10, z1: grenadeChute.zIn + grenadeChute.r + 0.10 });
      }
      const ev = exhaustVents[1];
      const uE = ((ev.inXY[0] - a[0]) * dx + (ev.inXY[1] - a[1]) * dy) / (len * len);
      const duE = (ev.r + 0.08) / len;
      cuts.push({ u0: uE - duE, u1: uE + duE, z0: ev.z + segDz - ev.r - 0.08, z1: ev.z + segDz + ev.r + 0.08 });
    }
    lineWallSegment(a, b, cuts, segDz);
  }
  // Note: NO timber lining (výdřeva) in the entrance vestibule (vstupní chodbička zůstává čistý beton!).
}

function addCeilingTimberLining(woodLiningMb, spec) {
  if (!spec.opts.equipment.lining || spec.opts.lego) return; // LEGO studs: výdřeva u stěn kolizní
  const { hKorpus } = spec.dimsM;
  const { halfWInt, yFrontIn, yRearIn, yVestFront, yBaffleFront, yWingFront, pierHalfW, r239RoomX, nicheHalfW } = spec.coords;
  const plankT = Math.max(0.036, 0.55 / spec.mmPerM);
  const plankW = 0.24;
  const gap = 0.022;
  const zTop = hKorpus + 0.005;
  const zBot = hKorpus - plankT;

  const angleDeg = (spec.variant && spec.variant.angleDeg) || 180;
  const isLP = Boolean(spec.variant && spec.variant.slope && spec.variant.slope.isLP);
  if (angleDeg !== 180 || isLP) {
    // Generalized horizontal scanline clipping against exact roomPolyCCW for ANY angled A-XXX variant!
    const room = ensureCCW(spec.roomPolyCCW);
    const clipIntervalsAtY = (y) => {
      const xs = [];
      for (let i = 0; i < room.length; i++) {
        const p1 = room[i], p2 = room[(i + 1) % room.length];
        if ((p1[1] <= y && p2[1] > y) || (p2[1] <= y && p1[1] > y)) {
          const t = (y - p1[1]) / (p2[1] - p1[1]);
          xs.push(p1[0] + t * (p2[0] - p1[0]));
        }
      }
      xs.sort((a, b) => a - b);
      const out = [];
      for (let i = 0; i + 1 < xs.length; i += 2) out.push([xs[i], xs[i + 1]]);
      return out;
    };
    for (let y = yRearIn + 0.08; y + 0.08 <= yFrontIn - 0.05; y += plankW + gap) {
      const y1 = Math.min(y + plankW, yFrontIn - 0.05);
      const a0 = clipIntervalsAtY(y + 0.01);
      const a1 = clipIntervalsAtY(y1 - 0.01);
      for (const [l0, r0] of a0) {
        for (const [l1, r1] of a1) {
          const xl = Math.max(l0, l1) + 0.06;
          const xr = Math.min(r0, r1) - 0.06;
          if (xr - xl > 0.14) woodLiningMb.addBox(xl, y, zBot, xr, y1, zTop);
        }
      }
    }
    return;
  }

  // Front corridor in front of wing walls (yWingFront .. yFrontIn)
  for (let y = yWingFront + 0.04; y + 0.08 <= yFrontIn - 0.05; y += plankW + gap) {
    woodLiningMb.addBox(-halfWInt + 0.06, y, zBot, +halfWInt - 0.06, Math.min(y + plankW, yFrontIn - 0.05), zTop);
  }
  // Inside central U-niche (between flanking wing walls, yBaffleFront .. yWingFront)
  for (let y = yBaffleFront + 0.04; y + 0.08 <= yWingFront + 0.02; y += plankW + gap) {
    woodLiningMb.addBox(-nicheHalfW + 0.04, y, zBot, +nicheHalfW - 0.04, Math.min(y + plankW, yWingFront + 0.02), zTop);
  }
  // Left combat wing
  for (let y = yRearIn + 0.36; y + 0.08 <= yWingFront + 0.02; y += plankW + gap) {
    woodLiningMb.addBox(-halfWInt + 0.22, y, zBot, -pierHalfW - 0.06, Math.min(y + plankW, yWingFront + 0.02), zTop);
  }
  // Right combat wing (extends left into short R239 doorway alcove r239RoomX .. pierHalfW below yVestFront!)
  for (let y = yRearIn + 0.22; y + 0.08 <= yVestFront - 0.02; y += plankW + gap) {
    woodLiningMb.addBox(+r239RoomX + 0.05, y, zBot, +halfWInt - 0.14, Math.min(y + plankW, yVestFront - 0.02), zTop);
  }
  for (let y = yVestFront + 0.04; y + 0.08 <= yWingFront + 0.02; y += plankW + gap) {
    woodLiningMb.addBox(+pierHalfW + 0.06, y, zBot, +halfWInt - 0.06, Math.min(y + plankW, yWingFront + 0.02), zTop);
  }
}

/**
 * Build ALL interior equipment separated by semantic material group.
 */
export function buildInteriorEquipmentGroups(spec) {
  const metal = new MeshBuilder(1e-5);
  const woodFurniture = new MeshBuilder(1e-5);
  const woodLining = new MeshBuilder(1e-5);
  const crew = new MeshBuilder(1e-5);
  const crewParts = [];

  const eq = spec.opts.lego ? {} : spec.opts.equipment; // LEGO studs: vybavení na podlaze kolizní
  const { hFloor, yEmbrAxis } = spec.dimsM;
  const { halfWInt, yFrontIn, yRearIn, yBaffleFront, pierHalfW } = spec.coords;
  const sl = spec.variant && spec.variant.slope;
  const isLom = Boolean(sl && sl.isLomeny);
  const isLP = Boolean(sl && sl.isLP);
  const dzUpper = isLom ? sl.dropM : 0; // Středový pilíř a vyšší místnost (±0)
  const dzLeft  = (isLom && isLP)  ? sl.dropM : 0;
  const dzRight = (isLom && !isLP) ? sl.dropM : 0;
  const hFloorUpper = hFloor + dzUpper;
  const z0 = hFloor - 0.005;
  const z0Upper = hFloorUpper - 0.005;

  // Always include protruding circular grenade chute C pipe + poklop when chute enabled (always in LOWER chamber!)
  if (!eq || eq.tables || eq.crates || eq.crew) addInteriorChutePipe(metal, spec); // LEGO: vypnuto se zbytkem vybavení (studs kolizní)

  // Vestibule ventilator intake grille (always visible inside upper entrance!)
  if (!eq || eq.tables || eq.crates || eq.crew) addVestibuleIntakeGrille(metal, spec, dzUpper); // LEGO: vypnuto se zbytkem

  // 1. Stolky + žlábky chlazení + detailní TK vz. 37 na lafetě vz. 37
  if (eq.tables) {
    const wL = spec.variant && spec.variant.wings ? spec.variant.wings.left : null;
    const wR = spec.variant && spec.variant.wings ? spec.variant.wings.right : null;
    addTK37OnLafeta(metal, woodFurniture, -1, halfWInt, yEmbrAxis, hFloor + dzLeft, spec.mmPerM, wL);
    addTK37OnLafeta(metal, woodFurniture, +1, halfWInt, yEmbrAxis, hFloor + dzRight, spec.mmPerM, wR);

    const tTop = Math.max(0.055, 0.65 / spec.mmPerM);
    const legW = Math.max(0.06, 0.65 / spec.mmPerM);
    const isChevron = spec.variant && spec.variant.frontMode === 'wings_back';
    // U lomeného čela (A-200/A-220) držíme stolek bezpečně před zlomem stěny (<= 1.10 m) s 5 mm mezerou od betonu!
    // U lomený pravý (lp) leží sklápěcí stolek v levé vyšší (±0) místnosti [KST A200N_lp], mimo schody (+0.80..+1.80)!
    const sxAbs0 = isChevron ? 0.62 : 1.05;
    const sxAbs1 = isChevron ? 1.10 : 1.90;
    const sx0 = isLP ? -sxAbs1 : sxAbs0;
    const sx1 = isLP ? -sxAbs0 : sxAbs1;
    const yBack = yFrontIn - 0.005;
    woodFurniture.addBox(sx0, yBack - 0.44, hFloorUpper + 0.78 - tTop, sx1, yBack, hFloorUpper + 0.78);
    woodFurniture.addBox(sx0 + 0.04, yBack - 0.41, z0Upper, sx0 + 0.04 + legW, yBack - 0.41 + legW, hFloorUpper + 0.78 - tTop + 0.01);
    woodFurniture.addBox(sx1 - 0.04 - legW, yBack - 0.41, z0Upper, sx1 - 0.04, yBack - 0.41 + legW, hFloorUpper + 0.78 - tTop + 0.01);
  }

  // 2. Autentický ruční ventilátor R244 + půlkruhové lapače zplodin + odvod do venkovních výdechů!
  if (eq.ventilator) {
    addAuthenticVentilation(metal, spec);
  }

  // 3. Vnitřní výdřeva na všech stěnách
  addWallTimberLining(woodLining, spec);

  // 4. Bedny s municí a výbavou + dřevěná lavice (placed with verified ZERO collision against crew & R239 door swing!)
  if (eq.crates) {
    const isAngled = (spec.variant && spec.variant.angleDeg && spec.variant.angleDeg !== 180);
    if (!isLom) {
      // Left room rear-left ammo crate stack
      woodFurniture.addBox(-1.62, yRearIn + 0.26, z0, -1.16, yRearIn + 0.56, hFloor + 0.30);
      woodFurniture.addBox(-1.58, yRearIn + 0.29, hFloor + 0.29, -1.20, yRearIn + 0.53, hFloor + 0.54);
      // Front-left corner supply chest
      const fx0 = isAngled ? -1.45 : -2.22;
      const fx1 = isAngled ? -1.05 : -1.78;
      const fyShift = (spec.variant && spec.variant.frontMode === 'wings_back') ? -0.18 : 0;
      woodFurniture.addBox(fx0, yFrontIn - 0.40 + fyShift, z0, fx1, yFrontIn - 0.08 + fyShift, hFloor + 0.38);
      // Narrow wooden bench along central baffle left side
      woodFurniture.addBox(-pierHalfW - 0.32, yRearIn + 0.12, hFloor + 0.42, -pierHalfW + 0.01, yBaffleFront - 0.12, hFloor + 0.47);
      woodFurniture.addBox(-pierHalfW - 0.29, yRearIn + 0.16, z0, -pierHalfW - 0.22, yRearIn + 0.24, hFloor + 0.43);
      woodFurniture.addBox(-pierHalfW - 0.29, yBaffleFront - 0.24, z0, -pierHalfW - 0.22, yBaffleFront - 0.16, hFloor + 0.43);
    }
    // Upper room rear ammo stack (tucked under upper rear bevel, 100% clear of R239 door swing!)
    const rxAbs0 = isAngled ? 1.38 : 1.58;
    const rxAbs1 = isAngled ? 1.80 : 2.04;
    const rx0 = isLP ? -rxAbs1 : rxAbs0;
    const rx1 = isLP ? -rxAbs0 : rxAbs1;
    woodFurniture.addBox(rx0, yRearIn + 0.42, z0Upper, rx1, yRearIn + 0.72, hFloorUpper + 0.32);
    woodFurniture.addBox(rx0 + 0.05, yRearIn + 0.45, hFloorUpper + 0.31, rx1 - 0.05, yRearIn + 0.69, hFloorUpper + 0.56);
  }

  // 5. Postavy osádky ČS 1938 (175 cm) — pozice & počet přichází ze SSOT (spec.crew — historicky správný počet
  //    pro daný typ; bezkoliznost pozic hlídá tools/crew-collision-check.mjs v QA).
  if (eq.crew) {
    for (const p of (spec.crew && spec.crew.positions) || []) {
      const mb = new MeshBuilder(1e-5);
      // In lomený mode, each soldier stands on the exact flat lower/upper floor (or flat stair tread in the front corridor)!
      const pZFloor = isLom ? zLomenyFloorAt(p.x, p.y, spec) : hFloor;
      addCzechSoldier1938(mb, p.x, p.y, p.facing, pZFloor, p.pose);
      crewParts.push({ role: p.role || 'osádka', pose: p.pose, x: p.x, y: p.y, mb });
    }
    for (const cp of crewParts) {
      const off = crew.verts.length;
      for (const v of cp.mb.verts) crew.addVertex(v[0], v[1], v[2]);
      for (const f of cp.mb.faces) crew.faces.push([f[0] + off, f[1] + off, f[2] + off]);
    }
  }

  return { metal, woodFurniture, woodLining, crew, crewParts };
}

/**
 * Build historically accurate grass/earth camouflage mound (`zához`, per bunkry.cz c192-9.jpg & Vilda):
 *  - `includeFrontSlope = false` (interior removable-roof mode): ONLY the smooth roof turf cap (`trávník na stropnici`)!
 *  - `includeFrontSlope = true`  (exterior mode): roof turf cap + organic OVAL-PLAN, ULTRA-ROUNDED front earth mound
 *    (`hromada hlíny`) whose sloping shoulders & crest curve smoothly down to ground while leaving BOTH concrete ears exposed!
 */
function addRoofTurfCap(mb, spec, capToFront) {
  const { hTotal, rRoof } = spec.dimsM;
  const { halfWBody, halfWEars, yFrontOut } = spec.coords;
  const isLego = Boolean(spec.opts.lego);
  const zRoofFlat = spec.opts.details.roofCurb ? (hTotal - spec.curb.drop) : hTotal;
  const zTurfCrown = isLego
    ? (zRoofFlat + Math.max((hTotal + 0.14) - zRoofFlat, LEGO_PLATE_MIN_H / spec.mmPerM))
    : (hTotal + 0.14); // authentic 20 cm humus/turf crown (or >= 3.2 mm LEGO plate when lego=true!)

  // 1. Roof turf blanket sitting strictly INSIDE the recessed rear/side obruba!
  // In exterior mode, runs straight forward at exact width ±xRimRoof right up to y = 0.00,
  // forming a crisp 90° L-corner with the front ear face (matching Vilda's orange guide line on BOTH sides!).
  const { rimW, slopeRun } = spec.curb;
  const useCurb = Boolean(spec.opts.details.roofCurb);
  const xRimRoof = halfWBody - rRoof - rimW - 0.01; // 2.415 m (exact straight line along inner edge of side concrete rim!)
  // (hlášení Vildy 18.12. 17:41+17:42) zához sedí NA stropnici VŽDY bez kolize (dřív −1 cm
  // penetration do desky a kolize spodku záhozu s vnitřním 1:3 sklonem zapuštěné obruby);
  // LEGO drží flush (své kit/stud spoje).
  const baseInsSide = (useCurb && !isLego && !capToFront)
    ? (rRoof + rimW + slopeRun + 0.01)
    : (rRoof + rimW + 0.01);
  const taperSide = (useCurb && !isLego && !capToFront) ? 0.16 : (capToFront ? 0.14 : 0.32);
  let xInBasinMax = Infinity;
  if (useCurb && !isLego && !capToFront) {
    const top2D = ensureCCW(spec.buildOuterRing(rRoof, 10, 6));
    if (top2D.length >= 4) {
      xInBasinMax = Math.abs(top2D[top2D.length - 3][0]) - 0.01;
    }
  }
  const capLayers = 6;
  const capRings = [];
  const zStart = isLego ? zRoofFlat : (zRoofFlat + 0.002);
  for (let i = 0; i <= capLayers; i++) {
    const t = i / capLayers;
    const insSide = baseInsSide + taperSide * t;
    // In exterior mode, front edge reaches y = 0.00 (flush with front ear wall y = 0!) so it joins front mound seamlessly!
    const insFront = capToFront
      ? (0.005 * t)
      : ((rRoof + 0.02) + 0.34 * t);
    const z = zStart + (zTurfCrown - zStart) * Math.sin(t * Math.PI * 0.5);
    const pts = ensureCCW(spec.buildBodyPlateauRing(insSide, insFront));
    if (Number.isFinite(xInBasinMax) && pts.length >= 2) {
      // Only clamp front corners when they sit forward near the basin front rim (y > -0.60),
      // leaving upper crown rings wide enough to keep full clearance around both R246 periscopes.
      const limX = Math.max(0.20, xInBasinMax + Math.max(0, (-pts[0][1] - (rRoof + 0.02)) * 0.55));
      if (pts[0][0] < -limX) pts[0] = [-limX, pts[0][1]];
      if (pts[pts.length - 1][0] > +limX) pts[pts.length - 1] = [+limX, pts[pts.length - 1][1]];
    }
    capRings.push({ z, pts });
  }

  const botRing = capRings[0].pts;
  const topRing = capRings[capRings.length - 1].pts;
  const zBot = capRings[0].z;
  const zTop = capRings[capRings.length - 1].z;

  // If periscopes R246 are enabled, carve watertight circular through-holes clearing the mushroom caps
  // (+0.28 mm radial print tolerance) so the separate grass STL piece slides cleanly over the periscopes!
  const holeRingsCW = [];
  if (spec.opts.details.periscopes && Array.isArray(spec.periscopes) && spec.periscopes.length > 0) {
    const clearM = 0.28 / Math.max(1, spec.mmPerM || 11.5);
    const ptInPoly = (px, py, poly) => {
      let ins = false;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
        if (((yi > py) !== (yj > py)) && (px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-15) + xi)) ins = !ins;
      }
      return ins;
    };
    const minEdgeD = (px, py, poly) => {
      let best = Infinity;
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i], b = poly[(i + 1) % poly.length];
        const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
        const u = l2 > 1e-12 ? Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / l2)) : 0;
        const d = Math.hypot(px - (a[0] + u * dx), py - (a[1] + u * dy));
        if (d < best) best = d;
      }
      return best;
    };
    for (const p of spec.periscopes) {
      const rH = p.r * 1.38 + clearM;
      if (!ptInPoly(p.x, p.y, topRing) || minEdgeD(p.x, p.y, topRing) <= rH + 0.02) continue;
      const pts = [];
      for (let k = 0; k < 16; k++) {
        const a = (2 * Math.PI * k) / 16;
        pts.push([p.x + rH * Math.cos(a), p.y + rH * Math.sin(a)]);
      }
      holeRingsCW.push(ensureCW(pts));
    }
  }

  const roofLegoPts = isLego ? computeA180RoofLegoPts(spec) : [];
  if (holeRingsCW.length > 0 || roofLegoPts.length > 0) {
    mb.addLoft(capRings, false, false);
    if (roofLegoPts.length > 0) {
      addLegoSocketCap(mb, botRing, holeRingsCW, zBot, roofLegoPts, spec.mmPerM);
      if (spec.__accLecoJoints) spec.__accLecoJoints(roofLegoPts, zBot, 2.1, 'down');
      addLegoStudCap(mb, topRing, holeRingsCW, zTop, roofLegoPts, spec.mmPerM);
      if (spec.__accLecoJoints) spec.__accLecoJoints(roofLegoPts, zTop, 1.7);
    } else {
      mb.addHorizontalCap(botRing, holeRingsCW, zBot, false);
      mb.addHorizontalCap(topRing, holeRingsCW, zTop, true);
    }
    for (const rcw of holeRingsCW) {
      for (let k = 0; k < rcw.length; k++) mb.addVerticalWall(rcw[k], rcw[(k + 1) % rcw.length], zBot, zTop);
    }
    return;
  }
  mb.addLoft(capRings, true, true);
}

// 2. Organic OVAL-PLAN, ULTRA-ROUNDED front earth mound (`hromada hlíny`) — standalone printable part (y >= 0).
// Back edge lies STRICTLY along y = 0.00 (front face of bunker & ears) on EVERY layer:
//   - ZERO green ever crosses behind y = 0 onto the gray concrete ear tops!
//   - When roof turf is enabled (`hasRoofTurf = true`): crest across the roof turf width matches `zTurfCrown`,
//     and outside the roof turf (`|x| > xRimRoof`) height NEVER exceeds `zFilletStart = hTotal - rRoof`,
//     smoothly hugging the flat concrete front wall and roof turf sides (ZERO protruding ears behind concrete!).
//   - When roof turf is disabled (`hasRoofTurf = false`): crest rises smoothly up to `zFilletStart = hTotal - rRoof`
//     (exact top of flat vertical concrete front wall), never rising above the bare concrete roof.
function addFrontMound(mb, spec, hasRoofTurf = true) {
  const { hTotal, rRoof, rEar } = spec.dimsM;
  const { halfWBody, halfWEars } = spec.coords;
  const zFilletStart = hTotal - rRoof;
  const zRoofFlat = spec.opts.details.roofCurb ? (hTotal - spec.curb.drop) : hTotal;
  const zTurfCrown = hTotal + 0.14;
  const { rimW } = spec.curb;
  const frontMode = (spec.variant && spec.variant.frontMode) || 'straight';
  const xRimRoofBase = halfWBody - rRoof - rimW - 0.01;
  // On chevron variants (A-200/A-220), roof turf spans out to the sloped wing corner (`xRoofTurfHalf`), not just the central knee!
  const xRimRoof = frontMode === 'wings_back' && spec.variant && spec.variant.xRoofTurfHalf != null
    ? spec.variant.xRoofTurfHalf
    : ((spec.variant && spec.variant.xFrontStraightHalf != null)
      ? Math.min(xRimRoofBase, spec.variant.xFrontStraightHalf - 0.01)
      : xRimRoofBase);
  const xTurfTop = Math.max(0.40, xRimRoof - 0.14);
  // Bottom width reaches all the way to the outer edges of both protective wings/ears (±halfWEars)!
  const rxGround = halfWEars;

  const betaRad = (((spec.variant && spec.variant.betaDeg) || 0) * Math.PI) / 180;
  const tanBeta = Math.tan(betaRad);
  const xKnee = (spec.variant && spec.variant.xFrontKneeOut != null) ? spec.variant.xFrontKneeOut : halfWEars;
  // Front concrete wall contour Y(x) that the back of the mound hugs cleanly on every variant:
  //   - A-160/A-180 (straight): y = 0.00 across full width
  //   - A-120/A-140 (ears_forward): y = 0 in center, rises (+Y) along forward-bent ears outside ±xKnee
  //   - A-200/A-220 (wings_back): y = 0 in center, recedes (-Y) along backward-bent wings outside ±xKnee
  const frontWallY = (x) => {
    if (frontMode === 'straight') return 0.0;
    const ax = Math.abs(x);
    if (ax <= xKnee) return 0.0;
    const axEff = Math.min(ax, Math.max(xKnee, halfWEars - rEar * 0.55));
    return (axEff - xKnee) * tanBeta;
  };

  const zCrest = hasRoofTurf ? (zTurfCrown - 0.005) : zFilletStart;
  const frontRun = zCrest * 2.15;
  const arcSegs = 24;
  const frontRings = [];

  const zSamples = [];
  const layers = 20;
  for (let i = 0; i <= layers; i++) {
    const s = i / layers;
    zSamples.push(zCrest * (1 - Math.pow(1 - s, 1.45)));
  }

  for (const z of zSamples) {
    const hNorm = Math.max(0, Math.min(1, z / zCrest));
    let rx;
    if (hasRoofTurf) {
      // Smooth natural convex/straight embankment flaring all the way out to wing edges (±halfWEars) at ground (z=0),
      // while keeping upper width unchanged and clamped cleanly to roof turf!
      const rawRx = xTurfTop + (rxGround - xTurfTop) * Math.pow(1 - Math.pow(hNorm, 1.30), 0.95);
      // Clamp strictly against exact roof turf side profile above zRoofFlat - 0.01 so nothing ever peeks past roof turf!
      const zTurfBot = zRoofFlat - 0.01;
      let xMax = rxGround;
      if (z > zTurfBot) {
        const sinVal = Math.max(0, Math.min(1, (z - zTurfBot) / (zTurfCrown - zTurfBot)));
        const tTurf = (2 / Math.PI) * Math.asin(sinVal);
        xMax = xRimRoof - 0.14 * tTurf;
      } else if (z > zFilletStart) {
        const fT = (z - zFilletStart) / Math.max(1e-4, zTurfBot - zFilletStart);
        xMax = Math.min(rxGround, (halfWEars - rRoof * (0.25 + 0.75 * fT)));
      }
      rx = Math.min(rawRx, xMax);
    } else {
      const rxTop = xTurfTop;
      rx = rxTop + (rxGround - rxTop) * Math.pow(Math.cos(hNorm * Math.PI * 0.5), 0.90);
    }

    // Convex rounded hill profile in Y-Z
    const ry = 0.12 + (frontRun - 0.12) * Math.pow(1 - hNorm, 0.82);

    const ring = [];
    for (let k = 0; k <= arcSegs; k++) {
      const th = (Math.PI * k) / arcSegs; // 0 (right) -> PI/2 (front center) -> PI (left)
      const c = Math.cos(th), sn = Math.sin(th);
      const x = Math.sign(c) * Math.pow(Math.abs(c), 0.90) * rx;
      const yB = frontWallY(x);
      // For wings_back (yB <= 0), pull crest forward cleanly so back & front never cross even near ear tips
      const y = yB + Math.pow(Math.max(0, sn), 0.92) * ry;
      ring.push([x, y]);
    }
    if (frontMode !== 'straight') {
      // Back edge follows the 3-segment bent front concrete wall (-rx -> -xK -> +xK -> +rx) with constant vertex count!
      const xK = Math.min(xKnee, rx * 0.92);
      ring.push([-xK, 0.0]);
      ring.push([+xK, 0.0]);
    }
    frontRings.push({ z, pts: ensureCCW(ring) });
  }
  mb.addLoft(frontRings, true, true);
}

/** Travnatý zához na stropu (jen čepice). `capToFront`: čepice jde vpřed až na líc čela (spojuje se s náspem).
 *  Issue #1: nezávisle na režimu modelu. */
export function buildGrassTurfMesh(spec, capToFront = false) {
  const mb = new MeshBuilder(1e-5);
  addRoofTurfCap(mb, spec, capToFront);
  return mb;
}

/** Oblý oválný násep před čelem (samostatný díl pro tisk; issue #1). Způsob upevnění kolíky zatím není modelován. */
export function buildFrontMoundMesh(spec, hasRoofTurf = Boolean(spec.opts.details.grassMound)) {
  const mb = new MeshBuilder(1e-5);
  addFrontMound(mb, spec, hasRoofTurf);
  return mb;
}

/** Původní varianta: čepice + násep v jednom díku (zachováno pro kompatibilitu). */
export function buildGrassMoundMesh(spec, includeFrontSlope = true) {
  const mb = new MeshBuilder(1e-5);
  addRoofTurfCap(mb, spec, includeFrontSlope);
  if (includeFrontSlope) addFrontMound(mb, spec, true);
  return mb;
}

/**
 * Build Part: EXTERIOR (1 solid watertight printable piece).
 */
function openingRingOnSegmentSloped(a, b, u0, u1, z0L, z0R, z1L, z1R) {
  const p0 = [a[0] + (b[0] - a[0]) * u0, a[1] + (b[1] - a[1]) * u0];
  const p1 = [a[0] + (b[0] - a[0]) * u1, a[1] + (b[1] - a[1]) * u1];
  return [
    [p0[0], p0[1], z0L],
    [p1[0], p1[1], z0R],
    [p1[0], p1[1], z1R],
    [p0[0], p0[1], z1L],
  ];
}

function addVerticalWallWithPossiblySlopedOpenings(mb, a, b, zBot, zTop, openings) {
  if (!openings || openings.length === 0) {
    mb.addVerticalWall(a, b, zBot, zTop);
    return;
  }
  const hasSloped = openings.some(op => op.z0L != null);
  if (!hasSloped) {
    mb.addVerticalWallWithOpenings(a, b, zBot, zTop, openings);
    return;
  }
  const lerp = (u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
  const sorted = [...openings].sort((p, q) => p.u0 - q.u0);
  for (let k = 0; k < sorted.length; k++) {
    const op = sorted[k];
    const uL = k === 0 ? 0 : (sorted[k - 1].u1 + op.u0) / 2;
    const uR = k === sorted.length - 1 ? 1 : (op.u1 + sorted[k + 1].u0) / 2;
    const pL = lerp(uL), pR = lerp(uR);
    const o0 = lerp(op.u0), o1 = lerp(op.u1);
    const bl = [pL[0], pL[1], zBot], br = [pR[0], pR[1], zBot];
    const tr = [pR[0], pR[1], zTop], tl = [pL[0], pL[1], zTop];
    const z0L = op.z0L != null ? op.z0L : op.z0;
    const z0R = op.z0R != null ? op.z0R : op.z0;
    const z1L = op.z1L != null ? op.z1L : op.z1;
    const z1R = op.z1R != null ? op.z1R : op.z1;
    const ibl = [o0[0], o0[1], z0L], ibr = [o1[0], o1[1], z0R];
    const itr = [o1[0], o1[1], z1R], itl = [o0[0], o0[1], z1L];
    mb.addQuadPts(bl, br, ibr, ibl);
    mb.addQuadPts(br, tr, itr, ibr);
    mb.addQuadPts(tr, tl, itl, itr);
    mb.addQuadPts(tl, bl, ibl, itl);
  }
}

export function buildExteriorGroups(spec) {
  const concrete = new MeshBuilder(1e-5);
  const metal = new MeshBuilder(1e-5);
  const { hTotal, rRoof, yEmbrAxis, zEmbrAxis, doorOuterW, doorOuterH, doorOuterSillZ, tSide, tRear } = spec.dimsM;
  const { halfWBody, yRearOut } = spec.coords;
  const { embrasure, grenadeChute, curb } = spec;
  const { details } = spec.opts;
  const useSepEmbr = Boolean(details.separateEmbrasures) && isSeparateEmbrasuresScaleAllowed(spec.scaleDenom);
  const embrCol = useSepEmbr ? new EmbrasurePlateCollector(spec.mmPerM, { slopeX: spec.opts._slopeX || 0 }) : null;

  const zWallTop = hTotal - rRoof;
  const outer = ensureCCW(spec.outerRing);

  const wL = spec.variant && spec.variant.wings ? spec.variant.wings.left : { embrOutXY: [-halfWBody, yEmbrAxis] };
  const wR = spec.variant && spec.variant.wings ? spec.variant.wings.right : { embrOutXY: [+halfWBody, yEmbrAxis] };
  const segLeft  = findSegmentContaining(outer, wL.embrOutXY[0], wL.embrOutXY[1]);
  const segRight = findSegmentContaining(outer, wR.embrOutXY[0], wR.embrOutXY[1]);
  const segRear  = findSegmentContaining(outer, 0, yRearOut);
  const segChute = details.grenadeChute
    ? findSegmentContaining(outer, grenadeChute.outXY[0], grenadeChute.outXY[1], 0.07)
    : null;

  const rectOps = new Map();
  const addRectOp = (seg, op) => {
    if (!seg) return;
    if (!rectOps.has(seg.idx)) rectOps.set(seg.idx, []);
    rectOps.get(seg.idx).push(op);
  };

  // Main embrasures R245: concrete outer recess + DARK-GRAY cast-steel 5-step insert (or separate printable socket+insert!)
  const buildExtEmbrasure = (seg, label) => {
    if (!seg) return;
    const hw = embrasure.concreteOuterW / 2, hh = embrasure.concreteOuterH / 2;
    const du = hw / seg.len;
    const op = { u0: seg.u - du, u1: seg.u + du, z0: zEmbrAxis - hh, z1: zEmbrAxis + hh };
    addRectOp(seg, op);

    const r0 = openingRingOnSegment(seg.a, seg.b, op.u0, op.u1, op.z0, op.z1);
    const dx = seg.b[0] - seg.a[0], dy = seg.b[1] - seg.a[1];
    const dirU = [dx / seg.len, dy / seg.len];
    const normalIn = [-dy / seg.len, dx / seg.len];
    const centerXY = [seg.a[0] + seg.u * dx, seg.a[1] + seg.u * dy];
    const steps = details.embrasureSteps
      ? embrasure.steps
      : [embrasure.steps[0], embrasure.steps[embrasure.steps.length - 1]];

    if (embrCol) {
      const segMarginM = Math.min(op.u0, 1 - op.u1) * seg.len;
      embrCol.addEmbrasure(concrete, {
        rOut: r0, rInner: null, centerXY, dirU, normalIn, zMid: zEmbrAxis,
        wallT: tSide, steps, closedBack: true, segMarginM, label,
      });
    } else {
      // Concrete outer recess pocket (holds the dark-gray cast-steel insert!)
      const dBack = tSide * 0.90;
      const rBack = centeredRectRing(centerXY, dirU, normalIn, dBack, embrasure.concreteOuterW - 0.02, zEmbrAxis, embrasure.concreteOuterH - 0.02);
      concrete.addSteppedTunnel([r0, rBack], true);

      // Dark-gray cast-steel 5-step embrasure insert + lower shutter hinge pins!
      addCastSteelEmbrasureInsert(
        metal, centerXY, dirU, normalIn, zEmbrAxis, tSide, steps,
        embrasure.concreteOuterW - 0.01, embrasure.concreteOuterH - 0.01, true, 0
      );
    }
  };
  buildExtEmbrasure(segLeft, 'L');
  buildExtEmbrasure(segRight, 'P');

  // Flush exterior exhaust vent recesses on BOTH rear beveled walls (so louvers sit strictly FLUSH with concrete!)
  for (const ev of spec.exhaustVents) {
    const segEv = findSegmentContaining(outer, ev.outXY[0], ev.outXY[1], 0.07);
    if (!segEv) continue;
    const sz = Math.min(0.24, Math.max(0.20, ev.r * 2.4)) + 0.008;
    const du = (sz / 2) / segEv.len;
    const op = { u0: segEv.u - du, u1: segEv.u + du, z0: ev.z - sz / 2, z1: ev.z + sz / 2 };
    addRectOp(segEv, op);
    const r0 = openingRingOnSegment(segEv.a, segEv.b, op.u0, op.u1, op.z0, op.z1);
    const dx = segEv.b[0] - segEv.a[0], dy = segEv.b[1] - segEv.a[1];
    const dirU = [dx / segEv.len, dy / segEv.len];
    const normalIn = [-dy / segEv.len, dx / segEv.len];
    const centerXY = [segEv.a[0] + segEv.u * dx, segEv.a[1] + segEv.u * dy];
    const r1 = centeredRectRing(centerXY, dirU, normalIn, 0.08, sz - 0.01, ev.z, sz - 0.01);
    concrete.addSteppedTunnel([r0, r1], true);
  }

  // Recessed entrance doorway on rear wall (above 18 cm raised threshold!)
  if (segRear) {
    const du = (doorOuterW / 2) / segRear.len;
    const z0 = doorOuterSillZ, z1 = doorOuterSillZ + doorOuterH;
    const slopeXExt = spec.opts._slopeX || 0;
    const xRef238Ext = (spec.doors && spec.doors.r238Pivot) ? spec.doors.r238Pivot.x : (-doorOuterW / 2 - 0.02);
    const u0 = segRear.u - du, u1 = segRear.u + du;
    const x0 = segRear.a[0] + (segRear.b[0] - segRear.a[0]) * u0;
    const x1 = segRear.a[0] + (segRear.b[0] - segRear.a[0]) * u1;
    const z0L = z0 - (x0 - xRef238Ext) * slopeXExt;
    const z0R = z0 - (x1 - xRef238Ext) * slopeXExt;
    const z1L = z1 - (x0 - xRef238Ext) * slopeXExt;
    const z1R = z1 - (x1 - xRef238Ext) * slopeXExt;
    const op = slopeXExt ? { u0, u1, z0L, z0R, z1L, z1R } : { u0, u1, z0, z1 };
    addRectOp(segRear, op);
    const r0 = slopeXExt
      ? openingRingOnSegmentSloped(segRear.a, segRear.b, u0, u1, z0L, z0R, z1L, z1R)
      : openingRingOnSegment(segRear.a, segRear.b, u0, u1, z0, z1);
    const dx = segRear.b[0] - segRear.a[0], dy = segRear.b[1] - segRear.a[1];
    const dirU = [dx / segRear.len, dy / segRear.len];
    const normalIn = [-dy / segRear.len, dx / segRear.len];
    const centerXY = [segRear.a[0] + segRear.u * dx, segRear.a[1] + segRear.u * dy];
    const r1Raw = centeredRectRing(centerXY, dirU, normalIn, tRear * 0.78, doorOuterW, (z0 + z1) / 2, doorOuterH);
    const r1 = slopeXExt
      ? r1Raw.map(([px, py, pz]) => [px, py, pz - (px - xRef238Ext) * slopeXExt])
      : r1Raw;
    concrete.addSteppedTunnel([r0, r1], true);
  }

  // Bottom cap (z = 0) with 0.5 mm Arial Black negative deboss stamp
  const slExt = spec.variant && spec.variant.slope;
  addA180BottomStamp(concrete, outer, spec);

  // Outer perimeter walls (handling rectangular openings + circular grenade chute C!)
  // Note: left rear bevel cleanly hosts BOTH grenade chute C (circular) AND left exhaust vent (rectangular flush pocket)!
  for (let i = 0; i < outer.length; i++) {
    const a = outer[i], b = outer[(i + 1) % outer.length];
    if (segChute && i === segChute.idx) {
      const rU = grenadeChute.r / segChute.len;
      const rZ = grenadeChute.r * 1.18;
      const ringOut = concrete.addVerticalWallWithCircularOpening(a, b, 0, zWallTop, segChute.u, grenadeChute.zOut, rU, rZ, 12, rectOps.get(i));
      const dx = b[0] - a[0], dy = b[1] - a[1];
      const nx = -dy / segChute.len, ny = dx / segChute.len;
      const depth = tRear * 0.60;
      const ringBack = ringOut.map(p => [p[0] + nx * depth, p[1] + ny * depth, p[2] + depth * 1.15]);
      concrete.addPolyTunnel([ringOut, ringBack], true);
    } else {
      addVerticalWallWithPossiblySlopedOpenings(concrete, a, b, 0, zWallTop, rectOps.get(i));
    }
  }

  // Seamless quarter-circle roof loft up to hTotal WITH RECESSED open-front roof basin (ZERO raised step!)
  addRoofShellWithRecessedBasin(concrete, spec, zWallTop, 10);

  // Visible exterior dark-gray metal details: periscope domes (added after lomený transform when isLomeny!) + flush exhaust vents!
  if (!(slExt && slExt.isLomeny)) {
    addPeriscopes(metal, spec);
  }
  addFlushExteriorExhaustVents(metal, spec);

  const grass = details.grassMound ? buildGrassTurfMesh(spec, Boolean(details.earthMound)) : null;
  const mound = details.earthMound ? buildFrontMoundMesh(spec) : null;
  return { concrete, metal, grass, mound, embrCol };
}

/**
 * Build Part 1 (Interior Mode): KORPUS (concrete shell + dark-gray steel embrasure inserts & exterior exhaust vents!)
 */
export function buildKorpusGroups(spec, opts = {}) {
  const unifiedRoof = Boolean(opts && opts.unifiedRoof);
  let concrete = new MeshBuilder(1e-5);
  const metal = new MeshBuilder(1e-5);
  const { hFloor, hKorpus, yEmbrAxis, zEmbrAxis, doorOuterW, doorOuterH, doorOuterSillZ, doorInnerW, doorInnerH, doorInnerSillZ, tSide, tRear } = spec.dimsM;
  const { halfWBody, halfWInt, yRearOut, yRearIn, yVestFront, yBaffleFront, vestHalfW, pierHalfW } = spec.coords;
  const { embrasure, entrEmbr, grenadeChute } = spec;
  const { details } = spec.opts;
  const sl = spec.variant && spec.variant.slope;
  const isLom = Boolean(sl && sl.isLomeny);
  const isLPKorp = Boolean(sl && sl.isLP);
  const lowSign = isLPKorp ? +1 : -1;
  const drop = isLom ? sl.dropM : 0;
  const xStep = isLom ? (sl.xStep != null ? sl.xStep : lowSign * pierHalfW) : 0;
  const xBaseHigh = isLom && sl.xBaseHigh != null ? sl.xBaseHigh : lowSign * 0.45;
  const isLowSeg = (a, b) => isLom && (lowSign * ((a[0] + b[0]) / 2) >= Math.abs(xStep) - 1e-5);
  const dzSide = (side) => (isLom ? (side === lowSign ? 0 : drop) : 0);
  const dzUpper = isLom ? drop : 0;

  const useSepEmbr = !unifiedRoof && Boolean(details.separateEmbrasures) && isSeparateEmbrasuresScaleAllowed(spec.scaleDenom);
  const embrCol = useSepEmbr ? new EmbrasurePlateCollector(spec.mmPerM, { slopeX: spec.opts._slopeX || 0 }) : null;

  const outerRaw = ensureCCW(spec.outerRing);
  const xOuterGuard = isLom ? (sl.steppedBase ? xBaseHigh : lowSign * 0.60) : 0;
  const outer = isLom
    ? ensureCCW(subdivideRingAtX(outerRaw, [xStep, xOuterGuard]))
    : outerRaw;
  const holeRoomRaw = ensureCW(spec.roomPolyCCW);
  const holeRoom = isLom
    ? ensureCW(subdivideRingAtX(ensureCCW(spec.roomPolyCCW), [xStep]))
    : holeRoomRaw;
  const holeVest = ensureCW(spec.vestibulePolyCCW);

  const outerOps = new Map();
  const roomOps  = new Map();
  const vestOps  = new Map();
  const pushOp = (map, seg, op) => {
    if (!seg) return;
    if (!map.has(seg.idx)) map.set(seg.idx, []);
    map.get(seg.idx).push(op);
  };

  // --- 1. Main Embrasures R245: Concrete Pass-Through Recess + DARK-GRAY 5-Step Cast-Steel Insert! ---
  const buildThroughEmbrasure = (outXY, inXY, label, dzOff = 0) => {
    const sOut = findSegmentContaining(outer, outXY[0], outXY[1]);
    const sIn  = findSegmentContaining(holeRoom, inXY[0], inXY[1]);
    if (!sOut || !sIn) return;

    const zMidE = zEmbrAxis + dzOff;
    const opOut = {
      u0: sOut.u - (embrasure.concreteOuterW / 2) / sOut.len,
      u1: sOut.u + (embrasure.concreteOuterW / 2) / sOut.len,
      z0: zMidE - embrasure.concreteOuterH / 2,
      z1: zMidE + embrasure.concreteOuterH / 2,
    };
    const opIn = {
      u0: sIn.u - (embrasure.innerW / 2) / sIn.len,
      u1: sIn.u + (embrasure.innerW / 2) / sIn.len,
      z0: zMidE - embrasure.innerH / 2,
      z1: zMidE + embrasure.innerH / 2,
    };
    pushOp(outerOps, sOut, opOut);
    pushOp(roomOps,  sIn,  opIn);

    const rOuter = openingRingOnSegment(sOut.a, sOut.b, opOut.u0, opOut.u1, opOut.z0, opOut.z1);
    const rInnerRaw = openingRingOnSegment(sIn.a, sIn.b, opIn.u0, opIn.u1, opIn.z0, opIn.z1);
    const rInner = [rInnerRaw[1], rInnerRaw[0], rInnerRaw[3], rInnerRaw[2]];

    // Dark-gray cast-steel 5-step embrasure casting inside the concrete aperture!
    const dx = sOut.b[0] - sOut.a[0], dy = sOut.b[1] - sOut.a[1];
    const dirU = [dx / sOut.len, dy / sOut.len];
    const normalIn = [-dy / sOut.len, dx / sOut.len];
    const centerXY = [sOut.a[0] + sOut.u * dx, sOut.a[1] + sOut.u * dy];
    const steps = details.embrasureSteps
      ? embrasure.steps
      : [embrasure.steps[0], embrasure.steps[embrasure.steps.length - 1]];

    if (embrCol) {
      const segMarginM = Math.min(opOut.u0, 1 - opOut.u1) * sOut.len;
      embrCol.addEmbrasure(concrete, {
        rOut: rOuter, rInner, centerXY, dirU, normalIn, zMid: zMidE,
        wallT: tSide, innerW: embrasure.innerW, innerH: embrasure.innerH,
        steps, closedBack: false, segMarginM, label,
      });
    } else {
      concrete.addSteppedTunnel([rOuter, rInner], false);
      addCastSteelEmbrasureInsert(
        metal, centerXY, dirU, normalIn, zMidE, tSide, steps,
        embrasure.concreteOuterW - 0.01, embrasure.concreteOuterH - 0.01, false, 0
      );
    }
  };
  const wL = spec.variant && spec.variant.wings ? spec.variant.wings.left : { embrOutXY: [-halfWBody, yEmbrAxis], embrInXY: [-halfWInt, yEmbrAxis] };
  const wR = spec.variant && spec.variant.wings ? spec.variant.wings.right : { embrOutXY: [+halfWBody, yEmbrAxis], embrInXY: [+halfWInt, yEmbrAxis] };
  buildThroughEmbrasure(wL.embrOutXY, wL.embrInXY, 'L', dzSide(-1));
  buildThroughEmbrasure(wR.embrOutXY, wR.embrInXY, 'P', dzSide(+1));

  // Helper for pass-through doors (supports pre-compensation for A-sikmy _slopeX so doorways stay strictly LEVEL & rectangular!)
  const slopeXKorp = spec.opts._slopeX || 0;
  const buildThroughDoor = (mapA, segA, mapB, segB, w, z0, z1, xRef = 0) => {
    if (!segA || !segB) return;
    const uA0 = segA.u - (w / 2) / segA.len, uA1 = segA.u + (w / 2) / segA.len;
    const uB0 = segB.u - (w / 2) / segB.len, uB1 = segB.u + (w / 2) / segB.len;
    if (!slopeXKorp) {
      const opA = { u0: uA0, u1: uA1, z0, z1 };
      const opB = { u0: uB0, u1: uB1, z0, z1 };
      pushOp(mapA, segA, opA);
      pushOp(mapB, segB, opB);
      const rA = openingRingOnSegment(segA.a, segA.b, opA.u0, opA.u1, opA.z0, opA.z1);
      const rBRaw = openingRingOnSegment(segB.a, segB.b, opB.u0, opB.u1, opB.z0, opB.z1);
      const rB = [rBRaw[1], rBRaw[0], rBRaw[3], rBRaw[2]];
      concrete.addSteppedTunnel([rA, rB], false);
      return;
    }
    const xA0 = segA.a[0] + (segA.b[0] - segA.a[0]) * uA0;
    const xA1 = segA.a[0] + (segA.b[0] - segA.a[0]) * uA1;
    const xB0 = segB.a[0] + (segB.b[0] - segB.a[0]) * uB0;
    const xB1 = segB.a[0] + (segB.b[0] - segB.a[0]) * uB1;
    const opA = {
      u0: uA0, u1: uA1,
      z0L: z0 - (xA0 - xRef) * slopeXKorp, z0R: z0 - (xA1 - xRef) * slopeXKorp,
      z1L: z1 - (xA0 - xRef) * slopeXKorp, z1R: z1 - (xA1 - xRef) * slopeXKorp,
    };
    const opB = {
      u0: uB0, u1: uB1,
      z0L: z0 - (xB0 - xRef) * slopeXKorp, z0R: z0 - (xB1 - xRef) * slopeXKorp,
      z1L: z1 - (xB0 - xRef) * slopeXKorp, z1R: z1 - (xB1 - xRef) * slopeXKorp,
    };
    pushOp(mapA, segA, opA);
    pushOp(mapB, segB, opB);
    const rA = openingRingOnSegmentSloped(segA.a, segA.b, opA.u0, opA.u1, opA.z0L, opA.z0R, opA.z1L, opA.z1R);
    const rBRaw = openingRingOnSegmentSloped(segB.a, segB.b, opB.u0, opB.u1, opB.z0L, opB.z0R, opB.z1L, opB.z1R);
    const rB = [rBRaw[1], rBRaw[0], rBRaw[3], rBRaw[2]];
    concrete.addSteppedTunnel([rA, rB], false);
  };

  // --- 2. Outer Entrance Door R238 (+18 cm outer threshold) & Inner Door R239 (+14 cm inner threshold) ---
  const segDoorOut = findSegmentContaining(outer, 0, yRearOut);
  const segDoorIn  = findSegmentContaining(holeVest, 0, yRearIn);
  const xRef238 = (spec.doors && spec.doors.r238Pivot) ? spec.doors.r238Pivot.x : (-doorOuterW / 2 - 0.02);
  buildThroughDoor(outerOps, segDoorOut, vestOps, segDoorIn, doorOuterW, doorOuterSillZ + dzUpper, doorOuterSillZ + doorOuterH + dzUpper, xRef238);

  const yDoorR239 = (yRearIn + yVestFront) / 2;
  // Left vestibule wall is recessed to -vestRecessX (-0.44 m) for R238 grille fold-back; right wall is +vestHalfW (+0.36 m)
  const r239VestX = isLPKorp ? -spec.coords.vestRecessX : +vestHalfW;
  const r239WallX = isLPKorp ? -spec.coords.r239RoomX : +spec.coords.r239RoomX;
  const segR239Vest = findSegmentContaining(holeVest, r239VestX, yDoorR239);
  const segR239Room = findSegmentContaining(holeRoom, r239WallX, yDoorR239);
  const xRef239 = (spec.doors && spec.doors.r239Pivot) ? spec.doors.r239Pivot.x : (+spec.coords.r239RoomX + 0.055);
  buildThroughDoor(vestOps, segR239Vest, roomOps, segR239Room, doorInnerW, doorInnerSillZ + dzUpper, doorInnerSillZ + doorInnerH + dzUpper, xRef239);

  // --- 3. Asymmetric Stepped Entrance Embrasure R241A (RIGHT of baffle, DARK-GRAY steel casting!) ---
  const segR241Vest = findSegmentContaining(holeVest, entrEmbr.xVest, yVestFront);
  const segR241Room = findSegmentContaining(holeRoom, entrEmbr.xRoom, yBaffleFront);
  if (segR241Vest && segR241Room) {
    const zEntr = entrEmbr.z + dzUpper;
    const opV = {
      u0: segR241Vest.u - (entrEmbr.w / 2) / segR241Vest.len,
      u1: segR241Vest.u + (entrEmbr.w / 2) / segR241Vest.len,
      z0: zEntr - entrEmbr.h / 2,
      z1: zEntr + entrEmbr.h / 2,
    };
    const opR = {
      u0: segR241Room.u - (entrEmbr.innerW / 2) / segR241Room.len,
      u1: segR241Room.u + (entrEmbr.innerW / 2) / segR241Room.len,
      z0: zEntr - entrEmbr.innerH / 2,
      z1: zEntr + entrEmbr.innerH / 2,
    };
    pushOp(vestOps, segR241Vest, opV);
    pushOp(roomOps, segR241Room, opR);

    const rV = openingRingOnSegment(segR241Vest.a, segR241Vest.b, opV.u0, opV.u1, opV.z0, opV.z1);
    const rRRaw = openingRingOnSegment(segR241Room.a, segR241Room.b, opR.u0, opR.u1, opR.z0, opR.z1);
    const rR = [rRRaw[1], rRRaw[0], rRRaw[3], rRRaw[2]];

    // Truly ASYMMETRIC dark-gray stepped cast-steel insert for R241A!
    // Right cheek stays nearly straight while left cheek steps broadly outward toward entrance!
    const dx = segR241Vest.b[0] - segR241Vest.a[0], dy = segR241Vest.b[1] - segR241Vest.a[1];
    const dirU = [dx / segR241Vest.len, dy / segR241Vest.len];
    const normalIn = [-dy / segR241Vest.len, dx / segR241Vest.len];
    const centerXY = [segR241Vest.a[0] + segR241Vest.u * dx, segR241Vest.a[1] + segR241Vest.u * dy];
    const baffleThick = Math.abs(yBaffleFront - yVestFront);
    const steps = details.embrasureSteps
      ? entrEmbr.steps
      : [entrEmbr.steps[0], entrEmbr.steps[entrEmbr.steps.length - 1]];
    if (embrCol) {
      const segMarginM = Math.min(opV.u0, 1 - opV.u1) * segR241Vest.len;
      const signX = dirU[0] >= 0 ? 1 : -1;
      embrCol.addEmbrasure(concrete, {
        rOut: rV, rInner: rR, centerXY, dirU, normalIn, zMid: zEntr,
        wallT: baffleThick, innerW: entrEmbr.innerW, innerH: entrEmbr.innerH,
        steps, closedBack: false, signX, segMarginM, label: 'V',
      });
    } else {
      concrete.addSteppedTunnel([rV, rR], false);
      addAsymmetricSteelEmbrasureInsert(
        metal, centerXY, dirU, normalIn, zEntr, baffleThick, steps,
        -entrEmbr.w / 2 + 0.004, +entrEmbr.w / 2 - 0.004, entrEmbr.h - 0.008
      );
    }
  }

  // Flush exterior exhaust vent recesses on BOTH rear beveled walls (so louvers sit strictly FLUSH with concrete!)
  for (const ev of spec.exhaustVents) {
    const segEv = findSegmentContaining(outer, ev.outXY[0], ev.outXY[1], 0.07);
    if (!segEv) continue;
    const zEv = ev.z + dzSide(ev.side);
    const sz = Math.min(0.24, Math.max(0.20, ev.r * 2.4)) + 0.008;
    const du = (sz / 2) / segEv.len;
    const op = { u0: segEv.u - du, u1: segEv.u + du, z0: zEv - sz / 2, z1: zEv + sz / 2 };
    pushOp(outerOps, segEv, op);
    const r0 = openingRingOnSegment(segEv.a, segEv.b, op.u0, op.u1, op.z0, op.z1);
    const dx = segEv.b[0] - segEv.a[0], dy = segEv.b[1] - segEv.a[1];
    const dirU = [dx / segEv.len, dy / segEv.len];
    const normalIn = [-dy / segEv.len, dx / segEv.len];
    const centerXY = [segEv.a[0] + segEv.u * dx, segEv.a[1] + segEv.u * dy];
    const r1 = centeredRectRing(centerXY, dirU, normalIn, 0.08, sz - 0.01, zEv, sz - 0.01);
    concrete.addSteppedTunnel([r0, r1], true);
  }

  // Circular steep grenade chute C at exact confirmed KST location beside entrance (always in LOWER chamber -> dz = 0!)
  const segChuteOut = details.grenadeChute
    ? findSegmentContaining(outer, grenadeChute.outXY[0], grenadeChute.outXY[1], 0.07) : null;
  const segChuteIn = details.grenadeChute
    ? findSegmentContaining(holeRoom, grenadeChute.inXY[0], grenadeChute.inXY[1], 0.07) : null;

  let rimLegoPts = [];
  if (!isLom) {
    // --- Standard flat (`rovny`) korpus shell ---
    addA180BottomStamp(concrete, outer, spec);
    const fl1 = addLegoFloorTop(concrete, ensureCCW(spec.roomPolyCCW), [], hFloor, unifiedRoof ? false : spec.opts.lego, spec.mmPerM);
    const fl2 = addLegoFloorTop(concrete, ensureCCW(spec.vestibulePolyCCW), [], hFloor, unifiedRoof ? false : spec.opts.lego, spec.mmPerM);
    if (spec.__accLecoJoints) { spec.__accLecoJoints(fl1, hFloor, 1.7); spec.__accLecoJoints(fl2, hFloor, 1.7); }
    if (unifiedRoof) {
      concrete.addHorizontalCap(ensureCCW(spec.roomPolyCCW), [], hKorpus, false);
      concrete.addHorizontalCap(ensureCCW(spec.vestibulePolyCCW), [], hKorpus, false);
      addRoofShellWithRecessedBasin(concrete, { ...spec, opts: { ...spec.opts, lego: false } }, hKorpus, 10);
    } else {
      rimLegoPts = computeA180RimLegoPts(spec);
      if (rimLegoPts.length > 0) {
        const { studHMm } = computeLegoRimDepths(spec.dimsM.hRoof, spec.mmPerM);
        addLegoStudCap(concrete, outer, [holeRoom, holeVest], hKorpus, rimLegoPts, spec.mmPerM, studHMm);
        if (spec.__accLecoJoints) spec.__accLecoJoints(rimLegoPts, hKorpus, studHMm);
      } else {
        concrete.addHorizontalCap(outer, [holeRoom, holeVest], hKorpus, true);
      }
    }

    let chuteRingOut = null, chuteRingIn = null;
    for (let i = 0; i < outer.length; i++) {
      const a = outer[i], b = outer[(i + 1) % outer.length];
      if (segChuteOut && segChuteIn && i === segChuteOut.idx) {
        chuteRingOut = concrete.addVerticalWallWithCircularOpening(
          a, b, 0, hKorpus, segChuteOut.u, grenadeChute.zOut,
          grenadeChute.r / segChuteOut.len, grenadeChute.r * 1.18, 12, outerOps.get(i)
        );
      } else {
        addVerticalWallWithPossiblySlopedOpenings(concrete, a, b, 0, hKorpus, outerOps.get(i));
      }
    }
    for (let i = 0; i < holeRoom.length; i++) {
      const a = holeRoom[i], b = holeRoom[(i + 1) % holeRoom.length];
      if (segChuteOut && segChuteIn && i === segChuteIn.idx) {
        chuteRingIn = concrete.addVerticalWallWithCircularOpening(
          a, b, hFloor, hKorpus, segChuteIn.u, grenadeChute.zIn,
          grenadeChute.r / segChuteIn.len, grenadeChute.r * 1.18, 12
        );
      } else {
        addVerticalWallWithPossiblySlopedOpenings(concrete, a, b, hFloor, hKorpus, roomOps.get(i));
      }
    }
    for (let i = 0; i < holeVest.length; i++) {
      addVerticalWallWithPossiblySlopedOpenings(concrete, holeVest[i], holeVest[(i + 1) % holeVest.length], hFloor, hKorpus, vestOps.get(i));
    }
    if (chuteRingOut && chuteRingIn) {
      const N = chuteRingIn.length;
      const matchedIn = [];
      for (let k = 0; k < N; k++) matchedIn.push(chuteRingIn[(N / 2 - k + N) % N]);
      concrete.addPolyTunnel([chuteRingOut, matchedIn], false);
    }
  } else {
    // --- Native 2-level WATERTIGHT lomený (`ll`/`lp`) korpus:
    //     100% FLAT lower chamber floor (z = hFloor = 0.50 m) right up to central pier (±0.825 m),
    //     100% FLAT upper chamber + vestibule floor (z = hFloor + 1.00 = 1.50 m),
    //     clean vertical step at x = xStep (with 4×25/25 cm stairs in front corridor),
    //     and sloped top rim matching removable roof (`strecha`) bit-for-bit! ---
    const { roomLowCCW, roomHighCCW, riserEdge } = splitRoomPolyAtXStep(spec.roomPolyCCW, xStep, lowSign);
    const isAtXStep = (p) => Math.abs(p[0] - xStep) < 1e-5;
    const addEndSplitWall = (mb, a, b, zLo, zHi, zBreaksAtStep, ops) => {
      if (ops && ops.length) {
        mb.addVerticalWallWithOpenings(a, b, zLo, zHi, ops);
        return;
      }
      const za = [zLo, ...(isAtXStep(a) ? zBreaksAtStep.filter(z => z > zLo + 1e-5 && z < zHi - 1e-5) : []), zHi].sort((p, q) => p - q);
      const zb = [zLo, ...(isAtXStep(b) ? zBreaksAtStep.filter(z => z > zLo + 1e-5 && z < zHi - 1e-5) : []), zHi].sort((p, q) => p - q);
      if (za.length === 2 && zb.length === 2) {
        mb.addVerticalWall(a, b, zLo, zHi);
        return;
      }
      // Conformal zipper triangulation between left column (a, za[]) and right column (b, zb[])
      let ia = 0, ib = 0;
      while (ia < za.length - 1 || ib < zb.length - 1) {
        const va = [a[0], a[1], za[ia]], vb = [b[0], b[1], zb[ib]];
        const canA = ia < za.length - 1, canB = ib < zb.length - 1;
        if (canA && (!canB || za[ia + 1] <= zb[ib + 1])) {
          const va2 = [a[0], a[1], za[ia + 1]];
          mb.addTri(mb.addVertex(va[0], va[1], va[2]), mb.addVertex(vb[0], vb[1], vb[2]), mb.addVertex(va2[0], va2[1], va2[2]));
          ia++;
        } else {
          const vb2 = [b[0], b[1], zb[ib + 1]];
          mb.addTri(mb.addVertex(va[0], va[1], va[2]), mb.addVertex(vb[0], vb[1], vb[2]), mb.addVertex(vb2[0], vb2[1], vb2[2]));
          ib++;
        }
      }
    };

    // 1. Collect all geometry that meets the x = xRampLow split plane into `lowerSyncMb` so bottom cap,
    //    lower floor, lower walls, and lower openings/tunnels split identically at x = xRampLow (0 T-junctions!).
    let lowerSyncMb = new MeshBuilder(1e-5);
    // Note: move already-added lower embrasure/exhaust tunnels into lowerSyncMb?
    // Even cleaner: merge `concrete` (which currently only holds tunnels!) into lowerSyncMb,
    // split ONLY at xRampLow (upper tunnels are far from xRampLow and unaffected!), then replace `concrete`.
    lowerSyncMb.mergeFrom(concrete, 1.0);
    concrete = new MeshBuilder(1e-5);

    // Bottom cap (flat at z = 0, or stepped foundation stepping under central pier [xStep .. xBaseHigh])
    let botMb = new MeshBuilder(1e-5);
    addA180BottomStamp(botMb, outer, spec);
    if (sl.steppedBase) {
      botMb = splitMeshAtXPlanes(botMb, [sl.xBaseLow != null ? sl.xBaseLow : xStep, xBaseHigh]);
      const liftedBot = new MeshBuilder(1e-5);
      for (const [ia, ib, ic] of botMb.faces) {
        const va = botMb.verts[ia], vb = botMb.verts[ib], vc = botMb.verts[ic];
        liftedBot.addTri(
          liftedBot.addVertex(va[0], va[1], va[2] + zBaseLomAtX(va[0], sl)),
          liftedBot.addVertex(vb[0], vb[1], vb[2] + zBaseLomAtX(vb[0], sl)),
          liftedBot.addVertex(vc[0], vc[1], vc[2] + zBaseLomAtX(vc[0], sl))
        );
      }
      botMb = liftedBot;
    }
    lowerSyncMb.mergeFrom(botMb, 1.0);

    // 2. Two strictly flat horizontal floor caps + vertical floor riser along x = xStep
    const useFloorLego = unifiedRoof ? false : spec.opts.lego;
    addLegoFloorTop(lowerSyncMb, roomLowCCW, [], hFloor, false, spec.mmPerM);
    addLegoFloorTop(concrete, roomHighCCW, [], hFloor + drop, useFloorLego, spec.mmPerM);
    addLegoFloorTop(concrete, ensureCCW(spec.vestibulePolyCCW), [], hFloor + drop, useFloorLego, spec.mmPerM);
    concrete.addVerticalWall(riserEdge[0], riserEdge[1], hFloor, hFloor + drop);

    // 3. Sloped top rim cap (or unifiedRoof ceiling+roof for Mode 2 sliceShell) matching roofG bit-for-bit!
    let topMb = new MeshBuilder(1e-5);
    if (unifiedRoof) {
      let roofShellMb = new MeshBuilder(1e-5);
      addRoofShellWithRecessedBasin(roofShellMb, { ...spec, opts: { ...spec.opts, lego: false } }, hKorpus, 10);
      roofShellMb = splitMeshAtXPlanes(roofShellMb, [xOuterGuard]);
      topMb.mergeFrom(roofShellMb, 1.0);
      topMb.addHorizontalCap(ensureCCW(holeRoom), [], hKorpus, false);
      topMb.addHorizontalCap(ensureCCW(spec.vestibulePolyCCW), [], hKorpus, false);
    } else {
      rimLegoPts = computeA180RimLegoPts(spec);
      if (rimLegoPts.length > 0) {
        const { studHMm } = computeLegoRimDepths(spec.dimsM.hRoof, spec.mmPerM);
        addLegoStudCap(topMb, outer, [holeRoom, holeVest], hKorpus, rimLegoPts, spec.mmPerM, studHMm);
      } else {
        topMb.addHorizontalCap(outer, [holeRoom, holeVest], hKorpus, true);
      }
    }
    topMb = transformMeshLomeny(topMb, sl, 'full');
    concrete.mergeFrom(topMb, 1.0);

    // 4. Lower walls (zBot .. hKorpus) + sloped collar (hKorpus .. hKorpus + zRamp) + Upper walls (zBot .. hKorpus + drop)
    const collarMb = new MeshBuilder(1e-5);
    const upperWallsMb = new MeshBuilder(1e-5);
    const zSeamOuter = sl.steppedBase ? [drop, hKorpus] : [hKorpus];
    const zSeamRoom  = [hFloor + drop, hKorpus];

    const addSlopedCollar = (a, b) => {
      const pts = [a];
      const da = a[0] - sl.xRampLow, db = b[0] - sl.xRampLow;
      if ((da < -1e-6 && db > 1e-6) || (da > 1e-6 && db < -1e-6)) {
        const [p0, p1] = a[0] <= b[0] ? [a, b] : [b, a];
        const t = (sl.xRampLow - p0[0]) / (p1[0] - p0[0]);
        pts.push([sl.xRampLow, p0[1] + t * (p1[1] - p0[1])]);
      }
      pts.push(b);
      for (let k = 0; k + 1 < pts.length; k++) {
        const p = pts[k], q = pts[k + 1];
        const dzP = zRampAtX(p[0], sl), dzQ = zRampAtX(q[0], sl);
        if (dzP <= 1e-6 && dzQ <= 1e-6) continue;
        const pBot = [p[0], p[1], hKorpus], qBot = [q[0], q[1], hKorpus];
        const pTop = [p[0], p[1], hKorpus + dzP], qTop = [q[0], q[1], hKorpus + dzQ];
        if (dzP > 1e-6 && dzQ > 1e-6) {
          collarMb.addQuadPts(pBot, qBot, qTop, pTop);
        } else if (dzP > 1e-6) {
          collarMb.addTri(
            collarMb.addVertex(pBot[0], pBot[1], pBot[2]),
            collarMb.addVertex(qBot[0], qBot[1], qBot[2]),
            collarMb.addVertex(pTop[0], pTop[1], pTop[2])
          );
        } else {
          collarMb.addTri(
            collarMb.addVertex(pBot[0], pBot[1], pBot[2]),
            collarMb.addVertex(qBot[0], qBot[1], qBot[2]),
            collarMb.addVertex(qTop[0], qTop[1], qTop[2])
          );
        }
      }
    };

    let chuteRingOut = null, chuteRingIn = null;
    for (let i = 0; i < outer.length; i++) {
      const a = outer[i], b = outer[(i + 1) % outer.length];
      const ops = outerOps.get(i);
      if (isLowSeg(a, b)) {
        if (segChuteOut && segChuteIn && i === segChuteOut.idx) {
          chuteRingOut = lowerSyncMb.addVerticalWallWithCircularOpening(
            a, b, 0, hKorpus, segChuteOut.u, grenadeChute.zOut,
            grenadeChute.r / segChuteOut.len, grenadeChute.r * 1.18, 12, ops
          );
        } else {
          addEndSplitWall(lowerSyncMb, a, b, 0, hKorpus, zSeamOuter, ops);
        }
        addSlopedCollar(a, b);
      } else if (sl.steppedBase) {
        const zBA = zBaseLomAtX(a[0], sl), zBB = zBaseLomAtX(b[0], sl);
        if (Math.abs(zBA - drop) < 1e-5 && Math.abs(zBB - drop) < 1e-5) {
          addEndSplitWall(upperWallsMb, a, b, drop, hKorpus + drop, zSeamOuter, ops);
        } else {
          // Stepped-base transition segment [xBaseLow .. xBaseHigh] on front/rear wall (zero openings!)
          addEndSplitWall(upperWallsMb, a, b, drop, hKorpus + drop, zSeamOuter, ops);
          const aBot = [a[0], a[1], zBA], bBot = [b[0], b[1], zBB];
          const aMid = [a[0], a[1], drop], bMid = [b[0], b[1], drop];
          if (zBA < drop - 1e-5 && zBB < drop - 1e-5) {
            upperWallsMb.addQuadPts(aBot, bBot, bMid, aMid);
          } else if (zBA < drop - 1e-5) {
            upperWallsMb.addTri(
              upperWallsMb.addVertex(aBot[0], aBot[1], aBot[2]),
              upperWallsMb.addVertex(bBot[0], bBot[1], bBot[2]),
              upperWallsMb.addVertex(aMid[0], aMid[1], aMid[2])
            );
          } else if (zBB < drop - 1e-5) {
            upperWallsMb.addTri(
              upperWallsMb.addVertex(aBot[0], aBot[1], aBot[2]),
              upperWallsMb.addVertex(bBot[0], bBot[1], bBot[2]),
              upperWallsMb.addVertex(bMid[0], bMid[1], bMid[2])
            );
          }
        }
      } else {
        addEndSplitWall(upperWallsMb, a, b, 0, hKorpus + drop, zSeamOuter, ops);
      }
    }
    for (let i = 0; i < holeRoom.length; i++) {
      const a = holeRoom[i], b = holeRoom[(i + 1) % holeRoom.length];
      const ops = roomOps.get(i);
      if (isLowSeg(a, b)) {
        if (segChuteOut && segChuteIn && i === segChuteIn.idx) {
          chuteRingIn = lowerSyncMb.addVerticalWallWithCircularOpening(
            a, b, hFloor, hKorpus, segChuteIn.u, grenadeChute.zIn,
            grenadeChute.r / segChuteIn.len, grenadeChute.r * 1.18, 12
          );
        } else {
          addEndSplitWall(lowerSyncMb, a, b, hFloor, hKorpus, zSeamRoom, ops);
        }
        addSlopedCollar(a, b);
      } else {
        addEndSplitWall(upperWallsMb, a, b, hFloor + drop, hKorpus + drop, zSeamRoom, ops);
      }
    }
    for (let i = 0; i < holeVest.length; i++) {
      upperWallsMb.addVerticalWallWithOpenings(holeVest[i], holeVest[(i + 1) % holeVest.length], hFloor + drop, hKorpus + drop, vestOps.get(i));
    }

    if (chuteRingOut && chuteRingIn) {
      const N = chuteRingIn.length;
      const matchedIn = [];
      for (let k = 0; k < N; k++) matchedIn.push(chuteRingIn[(N / 2 - k + N) % N]);
      lowerSyncMb.addPolyTunnel([chuteRingOut, matchedIn], false);
    }

    // Split lowerSyncMb consistently along x = xRampLow so bottom cap, lower floor, lower walls & chute share exact vertices with collarMb!
    lowerSyncMb = splitMeshAtXPlanes(lowerSyncMb, [sl.xRampLow]);

    concrete.mergeFrom(lowerSyncMb, 1.0);
    concrete.mergeFrom(collarMb, 1.0);
    concrete.mergeFrom(upperWallsMb, 1.0);
  }

  // 4 male alignment pins (samec) on top perimeter wall rim (replaced by LEGO studs when lego=true & rim fits)
  if (!unifiedRoof && details.roofPins && rimLegoPts.length === 0) {
    const { list, r, h } = spec.pins;
    for (const p of list) {
      const zPinBase = hKorpus + (isLom ? zRampAtX(p.x, sl) : 0);
      concrete.addFrustum(p.x, p.y, r, r * 0.84, zPinBase - 0.02, zPinBase + h, 14);
    }
  }

  // Flush dark-gray exterior exhaust vents on BOTH rear beveled walls!
  addFlushExteriorExhaustVents(metal, spec, isLom ? ((v) => dzSide(v.side)) : null);

  // Robust roof-locked lift-and-drop hinge mounts built directly into the CONCRETE korpus jambs!
  // For A-sikmy (_slopeX !== 0), hinge mounts are added post-shear in lo37-atyp.js so pivot bores stay strictly plumb & circular!
  if (!slopeXKorp && details.doorsGrille && spec.doorsRecommended && spec.doors) {
    const hMetrics = computeDoorHingeMetrics(spec.mmPerM);
    const p238 = isLom ? { ...spec.doors.r238Pivot, zBot: spec.doors.r238Pivot.zBot + dzUpper, zTop: spec.doors.r238Pivot.zTop + dzUpper } : spec.doors.r238Pivot;
    const p239 = isLom ? { ...spec.doors.r239Pivot, zBot: spec.doors.r239Pivot.zBot + dzUpper, zTop: spec.doors.r239Pivot.zTop + dzUpper } : spec.doors.r239Pivot;
    addRobustDoorHingeMount(concrete, p238, hMetrics, hFloor + dzUpper, hKorpus + dzUpper);
    addRobustDoorHingeMount(concrete, p239, hMetrics, hFloor + dzUpper, hKorpus + dzUpper);
  }

  return { concrete, metal, embrCol };
}

/**
 * Build functional (articulated / swinging!) entry lattice grille R238 AND inner armored door R239
 * with asymmetric lift-and-drop vertical pivot pins matching `addRobustDoorHingeMount`!
 */
export function buildArticulatedDoors(spec) {
  return buildGenericArticulatedDoors(spec);
}

/**
 * Build Part 2 (Interior Mode): REMOVABLE ROOF (`strecha`)
 * - Smooth flat underside + 4 female pin sockets (samice)
 * - Open-front U-shaped roof obruba (rear & sides only!)
 * - Hemispherical periscope domes R246
 * - Optional ceiling timber lining (výdřeva stropu)
 * - Optional roof-ONLY grass/turf cap (per Vilda: v režimu otevírací střechy zához jen na stropnici!)
 */
export function buildRoofGroups(spec) {
  const concrete = new MeshBuilder(1e-5);
  const metal = new MeshBuilder(1e-5);
  const woodLining = new MeshBuilder(1e-5);
  const { hKorpus } = spec.dimsM;
  const { details } = spec.opts;

  // Seamless quarter-circle roof shell up to hTotal WITH RECESSED open-front basin (ZERO raised step!)
  const botOuter = addRoofShellWithRecessedBasin(concrete, spec, hKorpus, 10);

  // Smooth flat underside WITH matching female LEGO sockets (lego=true) OR 4 recessed female pin sockets (samice)!
  const rimLegoPts = computeA180RimLegoPts(spec);
  if (rimLegoPts.length > 0) {
    const { sockHMm } = computeLegoRimDepths(spec.dimsM.hRoof, spec.mmPerM);
    addLegoSocketCap(concrete, botOuter, [], hKorpus, rimLegoPts, spec.mmPerM, sockHMm);
    if (spec.__accLecoJoints) spec.__accLecoJoints(rimLegoPts, hKorpus, sockHMm, 'down');
  } else if (details.roofPins) {
    const { list, r, h, clearR, clearH } = spec.pins;
    const rHole = r + clearR;
    const zSocketTop = hKorpus + h + clearH;
    const segs = 14;
    const holeRingsCW = [];

    for (const p of list) {
      const ringCCW = [];
      for (let i = 0; i < segs; i++) {
        const ang = (2 * Math.PI * i) / segs;
        ringCCW.push([p.x + rHole * Math.cos(ang), p.y + rHole * Math.sin(ang)]);
      }
      const ringCW = ensureCW(ringCCW);
      holeRingsCW.push(ringCW);
      for (let i = 0; i < segs; i++) {
        concrete.addVerticalWall(ringCW[i], ringCW[(i + 1) % segs], hKorpus, zSocketTop);
      }
      concrete.addHorizontalCap(ringCCW, [], zSocketTop, false);
    }
    concrete.addHorizontalCap(botOuter, holeRingsCW, hKorpus, false);
  } else {
    concrete.addHorizontalCap(botOuter, [], hKorpus, false);
  }

  const slRoof = spec.variant && spec.variant.slope;
  if (!(slRoof && slRoof.isLomeny)) {
    addPeriscopes(metal, spec);
  }
  addCeilingTimberLining(woodLining, spec);

  // In interior (removable roof) mode: turf/grass ONLY on top of the roof slab (lifts off with roof!)
  const grass = details.grassMound ? buildGrassTurfMesh(spec, Boolean(details.earthMound)) : null;
  const mound = details.earthMound ? buildFrontMoundMesh(spec) : null;
  return { concrete, metal, woodLining, grass, mound };
}

function addSteppedTerrainBed(mb, spec, sl) {
  if (!mb || !sl || !sl.steppedBase) return;
  const { halfWEars, halfWBody, yRearOut } = spec.coords;
  const { rEar } = spec.dimsM;
  const frontMode = (spec.variant && spec.variant.frontMode) || 'straight';
  const betaRad = (((spec.variant && spec.variant.betaDeg) || 0) * Math.PI) / 180;
  const tanBeta = Math.tan(betaRad);
  const xKnee = (spec.variant && spec.variant.xFrontKneeOut != null) ? spec.variant.xFrontKneeOut : halfWEars;
  const frontWallY = (x) => {
    if (frontMode === 'straight') return 0.0;
    const ax = Math.abs(x);
    if (ax <= xKnee) return 0.0;
    const axEff = Math.min(ax, Math.max(xKnee, halfWEars - rEar * 0.55));
    return (axEff - xKnee) * tanBeta;
  };

  // Watertight sloped hillside terrain bed sitting flat on Z = 0 underneath the raised upper half of a stepped-base
  // lomený bunker (works natively for BOTH ll [terrace on +X] and lp [terrace on -X]!):
  const sideS = sl.isLP ? -1 : +1;
  const zTop = sl.dropM - 0.004;
  const layers = 6;
  const rings = [];
  for (let i = 0; i <= layers; i++) {
    const t = i / layers; // 0 = ground (Z=0), 1 = terrace under raised bunker (Z=0.996)
    const z = zTop * t;
    // Inner diagonal edge strictly follows the bunker's stepped foundation (0.012 m clearance so it never clips lower concrete!)
    const xBaseLoAbs = Math.abs(sl.xBaseLow != null ? sl.xBaseLow : sl.xRampHigh);
    const xBaseHiAbs = Math.abs(sl.xBaseHigh != null ? sl.xBaseHigh : 0.45);
    const xStepAbs = xBaseLoAbs - 0.012 - (xBaseLoAbs - xBaseHiAbs) * t;
    const xInner = sideS * (-xStepAbs); // -0.813..-0.438 for ll; +0.813..+0.438 for lp!
    // Natural hillside embankment flare on upper flank and rear: wider at Z=0, snug terrace at Z=zTop!
    const flare = 0.25 + 1.05 * Math.pow(1 - t, 1.15);
    const xFrontOuter = sideS * Math.min(halfWEars - 0.06, halfWEars - 0.08 * t);
    const xEarOut = sideS * (halfWEars + flare * 0.55);
    const xBodyOut = sideS * (halfWBody + flare * 0.65);
    const yRear = yRearOut - flare * 0.85;
    const ySideRear = yRearOut + 0.65 - flare * 0.35;

    // Front edge tucks gently (+0.10 m) inside the solid front mound so slicer sees ONE continuous piece!
    const yF0 = frontWallY(xInner) + 0.10;
    const xMidCand = sideS * xKnee;
    const xFMid = (sideS > 0 ? (xMidCand > xInner + 0.15 && xMidCand < xFrontOuter - 0.15) : (xMidCand < xInner - 0.15 && xMidCand > xFrontOuter + 0.15))
      ? xMidCand
      : (xInner + xFrontOuter) * 0.5;
    const yFMid = frontWallY(xFMid) + 0.10;
    const yFR = frontWallY(xFrontOuter) + 0.06;
    const yEarBack = frontWallY(halfWEars - rEar * 0.5) - 0.85;

    const xRearMid = sideS > 0
      ? Math.max(xInner + 0.35, halfWBody * 0.42)
      : Math.min(xInner - 0.35, -halfWBody * 0.42);
    const xRearKnee = sideS * (halfWBody + flare * 0.65 - 0.35);

    const pts = ensureCCW([
      [xInner, yRear],
      [xRearMid, yRear],
      [xRearKnee, yRear + 0.28],
      [xBodyOut, ySideRear],
      [xEarOut, yEarBack],
      [xFrontOuter, yFR],
      [xFMid, yFMid],
      [xInner, yF0],
    ]);
    rings.push({ z, pts });
  }
  mb.addLoft(rings, true, true);
}

function mergeAll(list) {
  const out = new MeshBuilder(1e-5);
  for (const m of list) {
    if (m && m.faces.length > 0) out.mergeFrom(m, 1.0);
  }
  return out;
}

export function buildA180Model(spec) {
  const mmPerM = spec.mmPerM;
  const parts = {};
  // Hlášení #9: sběr pozic engine studů/socketů (LEČO systém) — pro x/y/z řezy Lečalizuj (slice).
  if (spec.opts.lego) {
    if (!Array.isArray(spec.__lecoStudAccum)) spec.__lecoStudAccum = [];
    spec.__lecoStudAccum.length = 0;
    spec.__accLecoJoints = (pts, zBaseM, hMm, dir = 'up') => {
      if (!pts || !pts.length) return;
      const z0 = dir === 'up' ? zBaseM : zBaseM - hMm / mmPerM;
      const z1 = dir === 'up' ? zBaseM + hMm / mmPerM : zBaseM;
      for (const [x, y] of pts) spec.__lecoStudAccum.push([x, y, z0, z1]);
    };
  }
  const sl = spec.variant && spec.variant.slope;
  const isLom = Boolean(sl && sl.isLomeny);
  const exteriorLomMode = (sl && sl.steppedBase) ? 'exteriorStepped' : 'keepBottom';
  // Front mound ALWAYS starts flat on build plate Z = 0 across full width; on stepped base we also add
  // the sloped hillside terrain pedestal underneath the raised upper half of the bunker!
  const moundLomMode = 'scaleFromZero';
  const zMoundRef = spec.opts.details.grassMound ? (spec.dimsM.hTotal + 0.135) : (spec.dimsM.hTotal - spec.dimsM.rRoof);

  if (spec.opts.mode === 'exterior') {
    const g = buildExteriorGroups(spec);
    if (isLom) {
      g.concrete = transformMeshLomeny(g.concrete, sl, exteriorLomMode);
      g.metal    = transformMeshLomeny(g.metal, sl, 'full');
      if (g.embrCol) g.embrCol.transformAssembled(mb => transformMeshLomeny(mb, sl, 'full'));
      addPeriscopes(g.metal, spec);
      if (g.grass) g.grass = transformMeshLomeny(g.grass, sl, 'full');
      if (g.mound) {
        g.mound = transformMeshLomeny(g.mound, sl, moundLomMode, zMoundRef);
        if (sl.steppedBase) addSteppedTerrainBed(g.mound, spec, sl);
      }
    }
    const printable = mergeAll([g.concrete, g.metal]);
    parts.exterior = {
      label: 'Exteriér (1 díl)',
      mesh: printable,
      qa: printable.verifyManifold(),
      submeshes: [
        { key: 'concrete', color: MATERIAL_COLORS.concrete, positionsMm: g.concrete.toPositionArray(mmPerM) },
        ...(g.metal.faces.length ? [{ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: g.metal.toPositionArray(mmPerM) }] : []),
      ],
    };
    if (g.grass) {
      parts.grass = {
        label: 'Terénní zához (tráva)',
        mesh: g.grass,
        qa: g.grass.verifyManifold(),
        submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: g.grass.toPositionArray(mmPerM) }],
      };
    }
    if (g.mound) {
      parts.mound = {
        label: 'Oblý násep (samostatný díl)',
        mesh: g.mound,
        qa: g.mound.verifyManifold(),
        submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: g.mound.toPositionArray(mmPerM) }],
      };
    }
    if (g.embrCol) {
      const ep = g.embrCol.buildPart();
      if (ep) parts.embrasures = ep;
    }
  } else {
    const korpusG = buildKorpusGroups(spec);
    const eq = buildInteriorEquipmentGroups(spec);
    const roofG = buildRoofGroups(spec);

    if (isLom) {
      // korpusG.concrete, korpusG.metal, korpusG.embrCol & eq.woodLining are ALREADY built natively
      // at flat lower/upper floor elevations (zero sloped floor!) with sloped top rim matching roofG!
      addLomenyConcreteStairs(korpusG.concrete, spec);

      roofG.concrete   = transformMeshLomeny(roofG.concrete, sl, 'full');
      roofG.metal      = transformMeshLomeny(roofG.metal, sl, 'full');
      addPeriscopes(roofG.metal, spec);
      roofG.woodLining = transformMeshLomeny(roofG.woodLining, sl, 'full');
      if (roofG.grass) roofG.grass = transformMeshLomeny(roofG.grass, sl, 'full');
      if (roofG.mound) {
        roofG.mound = transformMeshLomeny(roofG.mound, sl, moundLomMode, zMoundRef);
        if (sl.steppedBase) addSteppedTerrainBed(roofG.mound, spec, sl);
      }
    }

    const korpusBare = mergeAll([korpusG.concrete, korpusG.metal]);
    const equipOnly  = mergeAll([eq.metal, eq.woodFurniture, eq.woodLining, eq.crew]);
    const korpusFull = mergeAll([korpusG.concrete, korpusG.metal, eq.metal, eq.woodFurniture, eq.woodLining, eq.crew]);
    const roofFull   = mergeAll([roofG.concrete, roofG.metal, roofG.woodLining]);

    if (isLom) {
      const sliceG = buildKorpusGroups(spec, { unifiedRoof: true });
      addLomenyConcreteStairs(sliceG.concrete, spec);
      const sliceShell = mergeAll([sliceG.concrete, sliceG.metal]);
      Object.defineProperty(parts, 'sliceShell', {
        value: { label: 'Monolitický plášť pro řezání', mesh: sliceShell, qa: sliceShell.verifyManifold() },
        enumerable: false,
        configurable: true,
      });
    }

    parts.korpus = {
      label: 'Korpus (interiér)',
      mesh: korpusBare,
      combinedMesh: korpusFull,
      qa: korpusBare.verifyManifold(),
      combinedQa: korpusFull.verifyManifold(),
      submeshes: [
        { key: 'concrete', color: MATERIAL_COLORS.concrete, positionsMm: korpusG.concrete.toPositionArray(mmPerM) },
        ...(korpusG.metal.faces.length ? [{ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: korpusG.metal.toPositionArray(mmPerM) }] : []),
      ],
    };

    const eqSubs = [];
    if (eq.woodLining.faces.length)    eqSubs.push({ key: 'woodLining',    color: MATERIAL_COLORS.woodLining,    positionsMm: eq.woodLining.toPositionArray(mmPerM) });
    if (eq.woodFurniture.faces.length) eqSubs.push({ key: 'woodFurniture', color: MATERIAL_COLORS.woodFurniture, positionsMm: eq.woodFurniture.toPositionArray(mmPerM) });
    if (eq.metal.faces.length)         eqSubs.push({ key: 'metal',         color: MATERIAL_COLORS.metal,         positionsMm: eq.metal.toPositionArray(mmPerM) });
    if (eq.crew.faces.length)          eqSubs.push({ key: 'crew',          color: MATERIAL_COLORS.crew,          positionsMm: eq.crew.toPositionArray(mmPerM) });

    if (eqSubs.length > 0) {
      parts.equipment = {
        label: 'Vnitřní vybavení',
        mesh: equipOnly,
        qa: equipOnly.verifyManifold(),
        submeshes: eqSubs,
      };
    }

    // In interior mode, roof grass turf attaches directly to the removable roof group so it lifts WITH the roof!
    const roofSubs = [
      { key: 'concreteRoof', color: MATERIAL_COLORS.concreteRoof, positionsMm: roofG.concrete.toPositionArray(mmPerM) },
    ];
    if (roofG.metal.faces.length)      roofSubs.push({ key: 'metal',      color: MATERIAL_COLORS.metal,      positionsMm: roofG.metal.toPositionArray(mmPerM) });
    if (roofG.woodLining.faces.length) roofSubs.push({ key: 'woodLining', color: MATERIAL_COLORS.woodLining, positionsMm: roofG.woodLining.toPositionArray(mmPerM) });
    if (roofG.grass)                   roofSubs.push({ key: 'grass',      color: MATERIAL_COLORS.grass,      positionsMm: roofG.grass.toPositionArray(mmPerM) });

    parts.strecha = {
      label: 'Střecha (oddělávací)',
      mesh: roofFull,
      qa: roofFull.verifyManifold(),
      submeshes: roofSubs,
    };

    if (roofG.grass) {
      parts.grass = {
        label: 'Trávník na stropnici',
        mesh: roofG.grass,
        qa: roofG.grass.verifyManifold(),
        attachedToRoof: true,
        submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: roofG.grass.toPositionArray(mmPerM) }],
      };
    }
    // Issue #1: oblý násep je i v režimu interiéru samostatný díl (nejede s vyjímanou střechou)
    if (roofG.mound) {
      parts.mound = {
        label: 'Oblý násep (samostatný díl)',
        mesh: roofG.mound,
        qa: roofG.mound.verifyManifold(),
        submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: roofG.mound.toPositionArray(mmPerM) }],
      };
    }

    if (spec.opts.details.doorsGrille && spec.doorsRecommended && spec.doors) {
      const d = buildArticulatedDoors(spec);
      if (isLom) {
        d.assembled = transformMeshLomeny(d.assembled, sl, 'full');
      }
      parts.doorsGrille = {
        label: 'Funkční mříž R238 + dveře R239',
        mesh: d.printPlate,            // laid flat on Z=0 bed for support-free printing!
        assembledMesh: d.assembled,    // pivoted in doorway for live 3D viewer!
        qa: d.printPlate.verifyManifold(),
        assembledQa: d.assembled.verifyManifold(),
        submeshes: [{ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: d.assembled.toPositionArray(mmPerM) }],
      };
    }
    if (korpusG.embrCol) {
      const ep = korpusG.embrCol.buildPart();
      if (ep) parts.embrasures = ep;
    }
  }

  if (spec.opts.lego) {
    // NA SPEC (ne parts): lo37-atyp i další konzumenti iterují Object.entries(parts) a
    // pole bez .mesh by je rozbilo (qa-lego ATYP-A-sikmy EXC).
    spec.__lecoStudPtsMm = isLom ? [] : (spec.__lecoStudAccum || []).map(([x, y, z0, z1]) => [x * mmPerM, y * mmPerM, z0 * mmPerM, z1 * mmPerM]);
    delete spec.__accLecoJoints;
  }
  return { spec, parts };
}
