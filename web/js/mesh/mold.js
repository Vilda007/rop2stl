// mold.js — Generátor vícedílné rozebíratelné formy na odlévání (silikon / sádra / pryskyřice)
//           + modulárních schodkových vkládacích čepů střílen ("propojka střílen") a granátového skluzu.
//
// Powered by manifold-3d (WASM, single-threaded, lazy-loaded) for 100% watertight 2-manifold CSG
// across ALL 10 ŘOP2STL fortification engines (LO vz. 37 A/B/C/D/E, Atypy, LO vz. 36, TO Srub, Konkrétní, Tvrze).
//
// Core Guarantees:
//   1. 100% Watertight 2-Manifold STL (`watertight: true, boundaryEdges: 0, nonManifoldEdges: 0`) on every part.
//   2. Adaptive nondestructive multi-piece decomposition (`splitAxis: 'auto'`):
//      - Automatically chooses 2 to 7+ interlocked shell/core pieces tailored to each fortification's 3D envelope
//        (Roof Cap baseplate +Z, perimeter wall jacket with wing-normal pulls, stairwell/inundation-shaft cores,
//        2-step L-path doorway & shallowed diamond-ditch cores, stepped-base inserts, radial bell/slit sectors).
//      - Every single piece has an explicit collision-free withdrawal vector / L-path and extraction order.
//      - Explicit 2-piece override (`splitAxis: 'x' | 'y'`) remains available for soft silicone pouring.
//   3. Modular straight stepped embrasure pins (R245, L1, TK, LK, ...) + grenade chute C pin,
//      monotonically tapering inward (ZERO undercut when pulling outward!), meeting cleanly inside the bunker,
//      with external depth-stop flanges and support-free print-flat thumb tabs.
//   4. Kinematicky čisté lícovací kolíky (osa kolíku vždy přesně ve směru vytažení dříve odebíraného dílu!)
//      + obvodové drážky pro gumičky.
//   5. Zero WASM memory leaks via deterministic scoped disposal (`Scope.dispose()`).

import { MeshBuilder } from '../geometry/polygon-ops.js?v=LATEST';
import { meshToBinarySTL } from './stl-exporter.js?v=LATEST';
import { buildZipArchive } from './legalize.js?v=LATEST';
import {
  loadManifold, createCsgScope, mbToManifold, manifoldToMb, unionDecomposed,
  estimateFilamentFromVolumeAndArea,
} from './csg-manifold.js?v=LATEST';

export { loadManifold };

export const MOLD_MIN_SCALE_DENOM = 48; // povoleno pro 1:48 a větší (1:35, 1:24, ...)

export function isMoldScaleAllowed(scaleDenom) {
  const s = Number(scaleDenom);
  return Number.isFinite(s) && s > 0 && s <= MOLD_MIN_SCALE_DENOM;
}

export const MOLD_DEFAULTS = {
  wallMm: 5.0,               // tloušťka vnější stěny a dna formy [mm] (3.5..10.0)
  clearanceMm: 0.22,         // radiální vůle pro čepy střílen a lícovací kolíky [mm] (0.10..0.40)
  includePins: true,         // generovat modulární schodkové čepy střílen (propojka střílen) + skluz C
  includeGrass: false,       // zahrnout trávník na stropnici (výchozí vypnuto pro čistý betonový odlitek)
  includePeriscopes: false,  // zahrnout tenké periskopy R246 (výchozí vypnuto — vzduchové kapsy / křehkost)
  includeLowerFloor: false,  // zahrnout podzemní patro vnějšího pláště TO až po základovou desku (výchozí vypnuto)
  splitAxis: 'auto',         // 'auto' (vícedílná rozebíratelná) | 'x' (2dílná L/P) | 'y' (2dílná Z/P)
  tabLenMm: 9.0,             // délka vnějšího úchytu (ouška) pro vytažení čepu [mm]
  flangeMm: 2.4,             // boční límec (doraz hloubky) kolem vnějšího otvoru střílny [mm]
  flangeThickMm: 2.6,        // tloušťka dorazového límce na vnější stěně formy [mm]
  minThroatMm: 1.8,          // minimální tisknutelná šířka/výška vnitřního tunýlku [mm]
};

export function normalizeMoldOpts(raw = {}) {
  const clamp = (v, lo, hi, fb) => {
    if (v === null || v === undefined || v === '') return fb;
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : fb;
  };
  return {
    wallMm: clamp(raw.wallMm, 3.5, 10.0, MOLD_DEFAULTS.wallMm),
    clearanceMm: clamp(raw.clearanceMm, 0.10, 0.40, MOLD_DEFAULTS.clearanceMm),
    includePins: raw.includePins !== undefined ? Boolean(raw.includePins) : MOLD_DEFAULTS.includePins,
    includeGrass: raw.includeGrass !== undefined ? Boolean(raw.includeGrass) : MOLD_DEFAULTS.includeGrass,
    includePeriscopes: raw.includePeriscopes !== undefined ? Boolean(raw.includePeriscopes) : MOLD_DEFAULTS.includePeriscopes,
    includeLowerFloor: raw.includeLowerFloor !== undefined ? Boolean(raw.includeLowerFloor) : MOLD_DEFAULTS.includeLowerFloor,
    splitAxis: (raw.splitAxis === 'x' || raw.splitAxis === 'y') ? raw.splitAxis : 'auto',
    tabLenMm: clamp(raw.tabLenMm, 5.0, 16.0, MOLD_DEFAULTS.tabLenMm),
    flangeMm: clamp(raw.flangeMm, 1.5, 5.0, MOLD_DEFAULTS.flangeMm),
    flangeThickMm: clamp(raw.flangeThickMm, 2.0, 5.0, MOLD_DEFAULTS.flangeThickMm),
    minThroatMm: clamp(raw.minThroatMm, 1.2, 4.0, MOLD_DEFAULTS.minThroatMm),
  };
}

/**
 * Returns true if the given object spec has a subterranean lower floor that is normally
 * truncated in `mode: 'exterior'` (all TO objects except standalone cupola `zvon`).
 */
export function hasMoldSubterraneanLowerFloor(spec) {
  if (!spec) return false;
  if (spec.engine === 'to-srub') return true;
  if (spec.engine === 'to-tvrz') return spec.tvrzObject !== 'zvon';
  if (spec.engine === 'to-konkretni') return Boolean(spec.cfg && spec.cfg.twoStory);
  return false;
}

/**
 * Returns the exact horizontal split Z [mm] separating the reusable ground-level upper mold
 * from the optional 2-piece subterranean collar extension (`podzemni-leva` + `podzemni-prava`).
 */
export function getSubterraneanSplitZMm(spec, mmPerM) {
  if (!hasMoldSubterraneanLowerFloor(spec)) return null;
  if (spec.engine === 'to-srub') {
    return ((spec.dimsM && Number.isFinite(spec.dimsM.zCut)) ? spec.dimsM.zCut : -0.35) * mmPerM;
  }
  if (spec.engine === 'to-tvrz') return 0;
  if (spec.engine === 'to-konkretni') {
    const hFloor = (spec.dimsM && spec.dimsM.hFloor) || 0;
    return (hFloor === 0 ? -0.35 : 0) * mmPerM;
  }
  return null;
}

// Distinct harmonious palette for multi-piece 3D visualization
const PART_COLORS = {
  roof:   0x5b8fb9, // steel sky-blue (baseplate)
  front:  0x3f9b96, // teal
  rear:   0x6c7fd8, // slate indigo
  left:   0x4d82a8, // cool blue
  right:  0x4ea88a, // sea green
  core:   0xc97b52, // warm terracotta (removable cores: stairwell, ditch, doorway, base-step)
  sector: 0x7b8ec4, // radial sector
  halfA:  0x4d82a8,
  halfB:  0x3f9b96,
};

// ============================================================================
// 1. SHARED MANIFOLD-3D HELPERS
// ============================================================================
const createScope = createCsgScope;
const mbToManifoldMm = (wasm, mb, scaleMmPerM, scope) => mbToManifold(wasm, mb, scaleMmPerM, scope);
const manifoldToMbMm = (mf) => manifoldToMb(mf, 1.0, 1e-4);

function boxClip(wasm, scope, minX, maxX, minY, maxY, minZ, maxZ) {
  const dx = Math.max(0.01, maxX - minX);
  const dy = Math.max(0.01, maxY - minY);
  const dz = Math.max(0.01, maxZ - minZ);
  return scope.track(wasm.Manifold.cube([dx, dy, dz], false).translate([minX, minY, minZ]));
}

// Half-space keeping points where nx*x + ny*y + nz*z <= d
function halfSpace(wasm, scope, nx, ny, nz, d) {
  const len = Math.hypot(nx, ny, nz) || 1;
  nx /= len; ny /= len; nz /= len; d /= len;
  const BIG = 3000;
  const box = scope.track(wasm.Manifold.cube([2 * BIG, 2 * BIG, BIG], false).translate([-BIG, -BIG, -BIG]));
  let ux, uy, uz;
  if (Math.abs(nz) < 0.9) { ux = -ny; uy = nx; uz = 0; } else { ux = 1; uy = 0; uz = 0; }
  const ul = Math.hypot(ux, uy, uz); ux /= ul; uy /= ul; uz /= ul;
  const vx = ny * uz - nz * uy, vy = nz * ux - nx * uz, vz = nx * uy - ny * ux;
  return scope.track(box.transform([
    ux, uy, uz, 0,
    vx, vy, vz, 0,
    nx, ny, nz, 0,
    nx * d, ny * d, nz * d, 1,
  ]));
}

// Column-major 4x4 matrix mapping local (s, u, v) -> world (x, y, z)
function makeFrameMatrix(origin, fVec, uVec, vVec) {
  return [
    fVec[0], fVec[1], fVec[2], 0,
    uVec[0], uVec[1], uVec[2], 0,
    vVec[0], vVec[1], vVec[2], 0,
    origin[0], origin[1], origin[2], 1,
  ];
}

function normalize3(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

function cross3(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function fmtPullDirCz(pullDir, lPath) {
  if (lPath && lPath.labelCz) return lPath.labelCz;
  const [x, y, z] = pullDir;
  if (z > 0.95)  return 'nahoru (+Z)';
  if (z < -0.95) return 'dolů (-Z)';
  if (x < -0.95) return 'doleva (-X)';
  if (x > 0.95)  return 'doprava (+X)';
  if (y < -0.95) return 'dozadu (-Y)';
  if (y > 0.95)  return 'dopředu (+Y)';
  const deg = Math.round((Math.atan2(y, x) * 180) / Math.PI);
  return `šikmo (${deg}°)`;
}

// ============================================================================
// 2. UNIFIED EMBRASURE & GRENADE-CHUTE EXTRACTOR ACROSS ALL 10 ENGINES
// ============================================================================
function zRampAtX(x, sl) {
  if (!sl || !sl.isLomeny) return 0;
  if (sl.isLP) {
    if (x <= sl.xRampHigh) return sl.dropM;
    if (x >= sl.xRampLow)  return 0;
    return (sl.dropM * (sl.xRampLow - x)) / (sl.xRampLow - sl.xRampHigh);
  }
  if (x <= sl.xRampLow) return 0;
  if (x >= sl.xRampHigh) return sl.dropM;
  return (sl.dropM * (x - sl.xRampLow)) / (sl.xRampHigh - sl.xRampLow);
}

function normalizeStepsList(rawSteps, outerW, outerH, wallT) {
  const out = [];
  const src = Array.isArray(rawSteps) && rawSteps.length ? rawSteps : [
    { d: 0, w: outerW, h: outerH },
    { d: wallT * 0.8, w: outerW * 0.35, h: outerH * 0.35 },
  ];
  if (src[0].d > 0.015) {
    out.push({ d: 0, w: outerW, h: outerH });
  }
  for (const st of src) {
    out.push({ d: Number(st.d) || 0, w: Number(st.w) || outerW, h: Number(st.h) || outerH });
  }
  out.sort((a, b) => a.d - b.d);
  let curW = outerW, curH = outerH;
  for (let i = 0; i < out.length; i++) {
    out[i].w = Math.min(curW, out[i].w);
    out[i].h = Math.min(curH, out[i].h);
    curW = out[i].w;
    curH = out[i].h;
  }
  return out;
}

function makeEmbrasureRecord({
  id, label, outXY, inXY, fireDir, z, zSlopeAlongFire = 0,
  wallT, concreteOuterW, concreteOuterH, steps,
}) {
  let fx = fireDir ? fireDir[0] : (outXY[0] - inXY[0]);
  let fy = fireDir ? fireDir[1] : (outXY[1] - inXY[1]);
  const fl = Math.hypot(fx, fy) || 1;
  fx /= fl; fy /= fl;
  const wT = wallT || Math.hypot(outXY[0] - inXY[0], outXY[1] - inXY[1]) || 0.70;
  const cW = concreteOuterW || 0.76;
  const cH = concreteOuterH || 0.62;
  const normSteps = normalizeStepsList(steps, cW, cH, wT);
  const last = normSteps[normSteps.length - 1];
  const dThroat = Math.max(0.12, Math.min(wT * 0.96, last.d || wT * 0.80));
  return {
    id, label,
    outXY: [outXY[0], outXY[1]],
    inXY: inXY ? [inXY[0], inXY[1]] : [outXY[0] - fx * wT, outXY[1] - fy * wT],
    fireDir: [fx, fy],
    dirU: [fy, -fx],
    z, zSlopeAlongFire,
    wallT: wT,
    concreteOuterW: cW,
    concreteOuterH: cH,
    steps: normSteps,
    throatW: last.w,
    throatH: last.h,
    dThroat,
  };
}

export function extractEmbrasures(spec) {
  const embrasures = [];
  const skippedNotes = [];
  if (!spec) return { embrasures, skippedNotes };

  const base = spec.baseSpec || spec;
  if (base.variant && base.variant.wings && base.embrasure) {
    const em = base.embrasure;
    const sl = base.variant.slope;
    const isSikmy = spec.atypType === 'A-sikmy' && Number.isFinite(spec.slopeRatio);
    const xMinRef = isSikmy && base.coords ? -base.coords.halfWEars : 0;
    const wallT = (base.dimsM && base.dimsM.tSide) || 0.60;
    const wingEntries = [
      ['L', 'Levá střílna', base.variant.wings.left],
      ['R', 'Pravá střílna', base.variant.wings.right],
    ];
    for (const [id, label, wg] of wingEntries) {
      if (!wg || !wg.embrOutXY) continue;
      const outXY = wg.embrOutXY;
      const inXY = wg.embrInXY || [outXY[0] - wg.u[0] * wallT, outXY[1] - wg.u[1] * wallT];
      let z = em.zAxis;
      let zSlopeAlongFire = 0;
      if (sl && sl.isLomeny) {
        z += zRampAtX(outXY[0], sl);
      } else if (isSikmy) {
        z += (outXY[0] - xMinRef) * spec.slopeRatio;
        zSlopeAlongFire = spec.slopeRatio * wg.u[0];
      }
      embrasures.push(makeEmbrasureRecord({
        id, label, outXY, inXY, fireDir: wg.u, z, zSlopeAlongFire, wallT,
        concreteOuterW: em.concreteOuterW || em.outerW || 0.76,
        concreteOuterH: em.concreteOuterH || em.outerH || 0.62,
        steps: em.steps,
      }));
    }
    return { embrasures, skippedNotes };
  }

  if (Array.isArray(spec.embrasures)) {
    for (let i = 0; i < spec.embrasures.length; i++) {
      const em = spec.embrasures[i];
      if (!em || !em.outXY) continue;
      if (em.id === 'slit-180' || spec.atypType === 'C-180') {
        skippedNotes.push('C-180 má plynulou 180° půlkruhovou štěrbinovou střílnu — místo rovných čepů se používají radiální sektory formy.');
        continue;
      }
      const id = em.id || `S${i + 1}`;
      const label = em.id ? `Střílna ${em.id}` : `Střílna ${i + 1}`;
      // On LO vz. 36 & TO Konkretni, exterior stepped embrasure inserts are built perpendicular to the outer wall facet
      // (while em.fireDir can be skewed or sign-flipped). Aligning to the outer wall outward normal ensures
      // the pin & guide hole are strictly coaxial with the concrete opening.
      const fDir = ((spec.engine === 'lo36' || spec.engine === 'to-konkretni') && Array.isArray(spec.outerRing))
        ? findOutwardNormalOnRing(spec.outerRing, em.outXY[0], em.outXY[1])
        : em.fireDir;
      embrasures.push(makeEmbrasureRecord({
        id, label, outXY: em.outXY, inXY: em.inXY, fireDir: fDir,
        z: em.z != null ? em.z : (em.zAxis != null ? em.zAxis : 1.70),
        wallT: em.wallT,
        concreteOuterW: em.concreteOuterW || em.outerW,
        concreteOuterH: em.concreteOuterH || em.outerH,
        steps: em.steps,
      }));
    }
    if (!embrasures.length && !skippedNotes.length) {
      skippedNotes.push('Tento objekt nemá boční ani čelní střílny — forma se generuje bez čepů střílen.');
    }
    return { embrasures, skippedNotes };
  }

  if (spec.embrasure && spec.embrasure.outXY) {
    const em = spec.embrasure;
    // LO vz. 37 D2 mirrors the 3D mesh across X=0 while spec.embrasure keeps D1's +X coords!
    const flipX = (spec.engine === 'lo37-d' || spec.engineId === 'lo37-d') && spec.opts && spec.opts.side === 'D2';
    const sx = flipX ? -1 : 1;
    const outXY = [em.outXY[0] * sx, em.outXY[1]];
    const inXY = em.inXY ? [em.inXY[0] * sx, em.inXY[1]] : null;
    const fireDir = em.fireDir ? [em.fireDir[0] * sx, em.fireDir[1]] : [sx, 0];
    embrasures.push(makeEmbrasureRecord({
      id: em.id || 'S1', label: 'Hlavní střílna',
      outXY, inXY, fireDir,
      z: em.z != null ? em.z : (em.zAxis != null ? em.zAxis : 1.75),
      wallT: em.wallT,
      concreteOuterW: em.concreteOuterW || em.outerW,
      concreteOuterH: em.concreteOuterH || em.outerH,
      steps: em.steps,
    }));
    return { embrasures, skippedNotes };
  }

  skippedNotes.push('Tento objekt nemá střílny — forma se generuje bez čepů střílen.');
  return { embrasures, skippedNotes };
}

// Find outward unit normal of outerRing segment closest to (px, py)
function findOutwardNormalOnRing(ring, px, py) {
  if (!Array.isArray(ring) || ring.length < 3) return [0, -1];
  let bestD2 = Infinity;
  let bestN = [0, -1];
  const n = ring.length;
  for (let i = 0; i < n; i++) {
    const a = ring[i], b = ring[(i + 1) % n];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const l2 = dx * dx + dy * dy;
    if (l2 < 1e-10) continue;
    let t = ((px - a[0]) * dx + (py - a[1]) * dy) / l2;
    if (t < 0) t = 0; else if (t > 1) t = 1;
    const qx = a[0] + t * dx, qy = a[1] + t * dy;
    const d2 = (px - qx) * (px - qx) + (py - qy) * (py - qy);
    if (d2 < bestD2) {
      bestD2 = d2;
      const len = Math.sqrt(l2);
      // CCW ring => outward right normal is (dy/len, -dx/len)
      bestN = [dy / len, -dx / len];
    }
  }
  return bestN;
}

// ============================================================================
// 3. RAY & INTERSECTION GEOMETRY FOR MODULAR STRAIGHT STEPPED PINS
// ============================================================================
function rayExitAABB2D(ox, oy, dx, dy, minX, maxX, minY, maxY) {
  let tExit = Infinity;
  if (Math.abs(dx) > 1e-8) {
    const tx = dx > 0 ? (maxX - ox) / dx : (minX - ox) / dx;
    if (tx > 0 && tx < tExit) tExit = tx;
  }
  if (Math.abs(dy) > 1e-8) {
    const ty = dy > 0 ? (maxY - oy) / dy : (minY - oy) / dy;
    if (ty > 0 && ty < tExit) tExit = ty;
  }
  return Number.isFinite(tExit) ? tExit : 0;
}

function rayExitFaceAngleSinCos(ox, oy, dx, dy, minX, maxX, minY, maxY) {
  const tx = Math.abs(dx) > 1e-8 ? (dx > 0 ? (maxX - ox) / dx : (minX - ox) / dx) : Infinity;
  const ty = Math.abs(dy) > 1e-8 ? (dy > 0 ? (maxY - oy) / dy : (minY - oy) / dy) : Infinity;
  const hitX = tx <= ty;
  const cosA = hitX ? Math.abs(dx) : Math.abs(dy);
  const sinA = hitX ? Math.abs(dy) : Math.abs(dx);
  return { cosA: Math.max(0.15, cosA), sinA, tanA: sinA / Math.max(0.15, cosA) };
}

function pointInPolygons2D(px, py, polys) {
  let inside = false;
  for (const poly of polys) {
    const n = poly.length;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const xi = poly[i][0], yi = poly[i][1];
      const xj = poly[j][0], yj = poly[j][1];
      if (((yi > py) !== (yj > py)) && (px < ((xj - xi) * (py - yi)) / (yj - yi) + xi)) {
        inside = !inside;
      }
    }
  }
  return inside;
}

function minDistToPolygons2D(px, py, polys) {
  let minD2 = Infinity;
  for (const poly of polys) {
    const n = poly.length;
    for (let i = 0; i < n; i++) {
      const a = poly[i], b = poly[(i + 1) % n];
      const dx = b[0] - a[0], dy = b[1] - a[1];
      const l2 = dx * dx + dy * dy;
      let t = l2 > 1e-12 ? ((px - a[0]) * dx + (py - a[1]) * dy) / l2 : 0;
      if (t < 0) t = 0; else if (t > 1) t = 1;
      const qx = a[0] + t * dx, qy = a[1] + t * dy;
      const d2 = (px - qx) * (px - qx) + (py - qy) * (py - qy);
      if (d2 < minD2) minD2 = d2;
    }
  }
  return Math.sqrt(minD2);
}

function findSafeInwardSpan(bunkerMf, scope, ox, oy, dx, dy, zMm, minStartMm, maxSearchMm, wallMarginMm) {
  const cs = scope.track(bunkerMf.slice(zMm));
  const polys = cs.toPolygons();
  if (!polys || !polys.length) return minStartMm + 6.0;
  const step = 1.0;
  let lastInside = minStartMm;
  let entered = false;
  for (let t = minStartMm; t <= maxSearchMm; t += step) {
    const px = ox - dx * t;
    const py = oy - dy * t;
    const inside = pointInPolygons2D(px, py, polys);
    if (inside) {
      entered = true;
      lastInside = t;
    } else if (entered) {
      break;
    }
  }
  return Math.max(minStartMm + 2.0, lastInside - wallMarginMm);
}

function isPointSafelyInsideBunker(bunkerMf, scope, px, py, zMm, marginMm) {
  const cs = scope.track(bunkerMf.slice(zMm));
  const polys = cs.toPolygons();
  if (!polys || !polys.length) return false;
  if (!pointInPolygons2D(px, py, polys)) return false;
  return minDistToPolygons2D(px, py, polys) >= marginMm;
}

function planPinTopology(embrsMm, bunkerMf, scope, minThroatMm) {
  const N = embrsMm.length;
  const bb = bunkerMf.boundingBox();
  const diag = Math.hypot(bb.max[0] - bb.min[0], bb.max[1] - bb.min[1]);

  const plans = embrsMm.map((em, idx) => {
    const throatW = Math.max(em.throatW, minThroatMm);
    const throatH = Math.max(em.throatH, minThroatMm);
    const safeMax = findSafeInwardSpan(
      bunkerMf, scope,
      em.outXY[0], em.outXY[1], em.fireDir[0], em.fireDir[1],
      em.z, em.dThroat + 1.0, diag, 3.0
    );
    return {
      idx, em, throatW, throatH, safeMax,
      collinearPartner: -1, collinearT: 0,
      hits: [],
      tInward: Math.min(safeMax, Math.max(em.dThroat + 4.0, em.wallT * 1.45)),
      role: 'independent',
      connectedTo: [],
    };
  });

  for (let i = 0; i < N; i++) {
    for (let j = i + 1; j < N; j++) {
      const a = plans[i], b = plans[j];
      const zOverlapLimit = (a.throatH + b.throatH) * 0.45 + 1.2;
      const da = a.em.fireDir, db = b.em.fireDir;
      const dot = da[0] * db[0] + da[1] * db[1];
      const det = (-da[0]) * (-db[1]) - (-da[1]) * (-db[0]);

      if (dot < -0.985) {
        const vx = b.em.outXY[0] - a.em.outXY[0];
        const vy = b.em.outXY[1] - a.em.outXY[1];
        const proj = vx * (-da[0]) + vy * (-da[1]);
        const perp = Math.abs(vx * (-da[1]) + vy * da[0]);
        const tMid = proj * 0.5;
        const zAMid = a.em.z - tMid * (a.em.zSlopeAlongFire || 0);
        const zBMid = b.em.z - tMid * (b.em.zSlopeAlongFire || 0);
        if (Math.abs(zAMid - zBMid) > zOverlapLimit) continue;
        if (proj > a.em.dThroat + b.em.dThroat && perp <= Math.min(a.throatW, b.throatW) * 0.65 + 1.5) {
          const midX = (a.em.outXY[0] + b.em.outXY[0]) * 0.5;
          const midY = (a.em.outXY[1] + b.em.outXY[1]) * 0.5;
          const midZ = (zAMid + zBMid) * 0.5;
          if (isPointSafelyInsideBunker(bunkerMf, scope, midX, midY, midZ, 2.0)) {
            a.collinearPartner = j; b.collinearPartner = i;
            a.collinearT = tMid; b.collinearT = tMid;
            a.role = 'collinear'; b.role = 'collinear';
            a.connectedTo.push(b.em.id); b.connectedTo.push(a.em.id);
          }
        }
        continue;
      }

      if (Math.abs(det) < 0.08) continue;
      const rx = b.em.outXY[0] - a.em.outXY[0];
      const ry = b.em.outXY[1] - a.em.outXY[1];
      const tA = (rx * db[1] - ry * db[0]) / (-da[0] * db[1] + da[1] * db[0]);
      const tB = (rx * da[1] - ry * da[0]) / (-da[0] * db[1] + da[1] * db[0]);
      if (tA <= a.em.dThroat + 0.5 || tB <= b.em.dThroat + 0.5) continue;
      if (tA > a.safeMax + 2.0 || tB > b.safeMax + 2.0) continue;

      const zAHit = a.em.z - tA * (a.em.zSlopeAlongFire || 0);
      const zBHit = b.em.z - tB * (b.em.zSlopeAlongFire || 0);
      if (Math.abs(zAHit - zBHit) > zOverlapLimit) continue;

      const ix = a.em.outXY[0] - da[0] * tA;
      const iy = a.em.outXY[1] - da[1] * tA;
      const iz = (zAHit + zBHit) * 0.5;
      if (!isPointSafelyInsideBunker(bunkerMf, scope, ix, iy, iz, 2.5)) continue;

      a.hits.push({ otherIdx: j, tSelf: tA, tOther: tB, pt: [ix, iy] });
      b.hits.push({ otherIdx: i, tSelf: tB, tOther: tA, pt: [ix, iy] });
    }
  }

  for (const p of plans) {
    if (p.role === 'collinear') {
      p.tInward = Math.max(p.em.dThroat + 1.0, p.collinearT - 0.12);
    }
  }

  const angled = plans
    .filter(p => p.role !== 'collinear' && p.hits.length > 0)
    .sort((a, b) => (b.hits.length - a.hits.length) || (a.idx - b.idx));

  const finalized = new Set(plans.filter(p => p.role === 'collinear').map(p => p.idx));
  for (const p of angled) {
    const finHits = p.hits.filter(h => finalized.has(h.otherIdx)).sort((u, v) => u.tSelf - v.tSelf);
    if (finHits.length === 0) {
      p.role = 'spine';
      const maxHit = p.hits.reduce((acc, h) => (h.tSelf > acc.tSelf ? h : acc), p.hits[0]);
      const other = plans[maxHit.otherIdx];
      p.tInward = Math.min(p.safeMax, maxHit.tSelf + Math.max(p.throatW, other.throatW) * 0.65);
      for (const h of p.hits) {
        const oid = plans[h.otherIdx].em.id;
        if (!p.connectedTo.includes(oid)) p.connectedTo.push(oid);
      }
      finalized.add(p.idx);
    } else {
      const firstHit = finHits[0];
      const target = plans[firstHit.otherIdx];
      if (firstHit.tOther <= target.tInward + target.throatW * 0.8 + 1.0) {
        p.role = 'branch';
        p.buttAgainstIdx = firstHit.otherIdx;
        p.tInward = Math.min(p.safeMax, firstHit.tSelf + Math.max(target.throatW, p.throatW) * 0.55);
        if (!p.connectedTo.includes(target.em.id)) p.connectedTo.push(target.em.id);
        if (!target.connectedTo.includes(p.em.id)) target.connectedTo.push(p.em.id);
      }
      finalized.add(p.idx);
    }
  }

  return plans;
}

// ============================================================================
// 4. STEPPED PIN + GUIDE-HOLE CUTTER SOLID BUILDER
// ============================================================================
function buildPinGeometryInLocalFrame(wasm, scope, plan, sStopMm, opts) {
  const { em, throatW, throatH, tInward } = plan;
  const { flangeMm, flangeThickMm, tabLenMm, clearanceMm } = opts;

  const pinParts = [];
  const cutterParts = [];

  const steps = em.steps;
  const nS = steps.length;
  for (let k = 0; k < nS; k++) {
    const d0 = steps[k].d;
    const d1 = (k + 1 < nS) ? steps[k + 1].d : em.dThroat;
    if (d1 <= d0 + 0.05) continue;
    const w = Math.max(throatW, steps[k].w);
    const h = Math.max(throatH, steps[k].h);
    const sLo = -d1 - 0.15;
    const sHi = -d0 + 0.15;
    const len = sHi - sLo;
    pinParts.push(scope.track(wasm.Manifold.cube([len, w, h], false).translate([sLo, -w / 2, -h / 2])));

    const wc = w + 2 * clearanceMm;
    const hc = h + 2 * clearanceMm;
    cutterParts.push(scope.track(wasm.Manifold.cube([len + 0.6, wc, hc], false).translate([sLo - 0.3, -wc / 2, -hc / 2])));
  }

  if (tInward > em.dThroat + 0.1) {
    const sLo = -tInward;
    const sHi = -em.dThroat + 0.35;
    pinParts.push(scope.track(wasm.Manifold.cube([sHi - sLo, throatW, throatH], false).translate([sLo, -throatW / 2, -throatH / 2])));
    const pocketClearDepth = Math.min(tInward, Math.max(em.dThroat + 1.0, em.wallT * 0.95));
    if (pocketClearDepth > em.dThroat + 0.05) {
      const wc = throatW + 2 * clearanceMm;
      const hc = throatH + 2 * clearanceMm;
      cutterParts.push(scope.track(wasm.Manifold.cube([(pocketClearDepth - em.dThroat) + 1.0, wc, hc], false).translate([-pocketClearDepth - 0.2, -wc / 2, -hc / 2])));
    }
  }

  const shankLen = sStopMm + 0.50;
  const wOut = Math.max(throatW, em.concreteOuterW);
  const hOut = Math.max(throatH, em.concreteOuterH);
  pinParts.push(scope.track(wasm.Manifold.cube([shankLen, wOut, hOut], false).translate([-0.25, -wOut / 2, -hOut / 2])));

  const wCut = wOut + 2 * clearanceMm;
  const hCut = hOut + 2 * clearanceMm;
  // Extend outer guide tunnel well past sStopMm so no neighboring oblique boss can block pin extraction!
  cutterParts.push(scope.track(wasm.Manifold.cube([sStopMm + 45.0, wCut, hCut], false).translate([-0.4, -wCut / 2, -hCut / 2])));

  const wFlange = wOut + 2 * flangeMm;
  const hFlange = hOut + 2 * flangeMm;
  pinParts.push(scope.track(wasm.Manifold.cube([flangeThickMm, wFlange, hFlange], false).translate([sStopMm, -wFlange / 2, -hFlange / 2])));
  // Strictly outside sStopMm, also clear a flange+tab exit corridor so no neighboring oblique boss can trap this pin!
  const wFlCut = wFlange + 2 * clearanceMm;
  const hFlCut = hFlange + tabLenMm + 2 * clearanceMm;
  cutterParts.push(scope.track(wasm.Manifold.cube([45.0, wFlCut, hFlCut], false).translate([sStopMm + 0.05, -wFlCut / 2, -hFlange / 2 - clearanceMm])));

  const tabW = Math.min(wFlange, Math.max(8.0, wOut * 0.72));
  const tabH = tabLenMm;
  const tabBaseV = hFlange / 2 - 0.3;
  const tabSolid = scope.track(wasm.Manifold.cube([flangeThickMm, tabW, tabH + 0.3], false).translate([sStopMm, -tabW / 2, tabBaseV]));
  const holeR = Math.min(tabW * 0.24, tabH * 0.28, 2.6);
  let tabWithHole = tabSolid;
  if (holeR >= 1.2) {
    const holeCyl = scope.track(
      wasm.Manifold.cylinder(flangeThickMm + 2.0, holeR, holeR, 18, false)
        .rotate([0, 90, 0])
        .translate([sStopMm - 1.0, 0, tabBaseV + tabH * 0.55])
    );
    tabWithHole = scope.track(tabSolid.subtract(holeCyl));
  }
  pinParts.push(tabWithHole);

  const localPin = scope.track(wasm.Manifold.union(pinParts));
  const localCutter = scope.track(wasm.Manifold.union(cutterParts));
  const wBoss = wFlange + 1.5;
  const hBoss = hFlange + 1.5;
  const localBoss = scope.track(wasm.Manifold.cube([sStopMm, wBoss, hBoss], false).translate([0, -wBoss / 2, -hBoss / 2]));

  const sOuterEnd = sStopMm + flangeThickMm;
  const localToPrintMat = [
    0, 0, -1, 0,
    1, 0,  0, 0,
    0, 1,  0, 0,
    0, 0,  sOuterEnd, 1,
  ];
  return { localPin, localCutter, localBoss, localToPrintMat, sOuterEnd, wFlange, hFlange };
}

// ============================================================================
// 5. MOLD-MODE CAST HYGIENE (NON-INVASIVE TO NORMAL 3D-PRINT STLs)
// ============================================================================
// Resolves tiny casting-only traps in `bunkerForMold`:
//   - Bottom deboss stamp stripping + flat pouring skirt
//   - Shallowing deep TO diamond ditches so ditch cores clear overhanging krakorce cleanly
//   - Sealing 4 cm behind-door air voids (TO Srub / Vchodovy recessed steel doors)
//   - Filling tiny 8 cm flush bevel exhaust-vent pockets (and grenade chute C when pins disabled)
//   - Blinding C-180 Vranov's hollow interior chamber behind the 180° slit
//   - Bridging tiny 1.5–2 mm roof bell observation-slit undercuts on multi-bell TO roofs
function applyMoldCastHygiene(wasm, scope, bunkerUni, spec, mmPerM, opts, notes) {
  const bbb = bunkerUni.boundingBox();
  const bMinZ = bbb.min[2], bMaxZ = bbb.max[2], bH = bMaxZ - bMinZ;
  const base = spec.baseSpec || spec;
  const eng = spec.engine || (base.variant && base.variant.wings ? 'lo37-a' : '');
  const sl = base.variant && base.variant.slope;
  const isSteppedLomeny = Boolean(sl && sl.isLomeny && base.opts && base.opts.baseMode === 'stepped');
  const additions = [];

  // 1. Strip bottom deboss stamp (0.50 mm) & extend clean pouring skirt downward
  let pourBaseZ = bMinZ;
  if (eng === 'to-srub' && !(spec.opts && spec.opts.details && spec.opts.details.includeLowerFloor) && spec.dimsM && Number.isFinite(spec.dimsM.zCut)) {
    // Level pouring bottom cleanly to terrain cut zCut (eliminates sunken -0.47 m ditch wafer trap!)
    pourBaseZ = spec.dimsM.zCut * mmPerM;
  }
  const zSliceBottom = pourBaseZ + Math.min(0.85, bH * 0.08);
  const bottomCs = scope.track(bunkerUni.slice(zSliceBottom));
  if (bottomCs.area() > 1.0) {
    const skirtH = (zSliceBottom - bMinZ) + 4.5;
    additions.push(scope.track(bottomCs.extrude(skirtH).translate([0, 0, bMinZ - 4.5])));
  }
  // On stepped lomený, also strip the 0.50 mm bottom stamp on the elevated wing!
  if (isSteppedLomeny && sl.dropM > 0.05) {
    const zHighBase = sl.dropM * mmPerM;
    const zHighSlice = zHighBase + 0.85;
    const highCs = scope.track(bunkerUni.slice(zHighSlice));
    if (highCs.area() > 1.0) {
      const stripBox = scope.track(highCs.extrude(0.95).translate([0, 0, zHighBase]));
      // Keep only on the elevated half so we don't fill the low side
      const xClip = sl.isLP
        ? boxClip(wasm, scope, bbb.min[0] - 2, sl.xRampHigh * mmPerM, bbb.min[1] - 2, bbb.max[1] + 2, zHighBase, zHighSlice + 0.2)
        : boxClip(wasm, scope, sl.xRampHigh * mmPerM, bbb.max[0] + 2, bbb.min[1] - 2, bbb.max[1] + 2, zHighBase, zHighSlice + 0.2);
      additions.push(scope.track(stripBox.intersect(xClip)));
    }
  }

  // Only apply advanced non-undercut hygiene in multi-piece ('auto') mode!
  if (opts.splitAxis === 'auto') {
    const ring = base.outerRing || spec.outerRing;
    const flipX = (eng === 'lo37-d') && spec.opts && spec.opts.side === 'D2';
    const dSx = flipX ? -1 : 1;

    // 2. Seal tiny 8 cm flush exhaust-vent pockets on 45° rear bevels (LO37 A/B/D)
    const vents = base.exhaustVents || spec.exhaustVents;
    if (Array.isArray(vents) && vents.length) {
      const isSikmy = spec.atypType === 'A-sikmy' && Number.isFinite(spec.slopeRatio);
      const xMinRef = isSikmy && base.coords ? -base.coords.halfWEars : 0;
      for (const ev of vents) {
        if (!ev || !ev.outXY) continue;
        const nOut0 = findOutwardNormalOnRing(ring, ev.outXY[0], ev.outXY[1]);
        const nOut = [nOut0[0] * dSx, nOut0[1]];
        const fVec = normalize3([nOut[0], nOut[1], 0]);
        const uVec = normalize3([nOut[1], -nOut[0], 0]);
        const vVec = [0, 0, 1];
        let zM = ev.z;
        if (sl && sl.isLomeny) zM += zRampAtX(ev.outXY[0], sl);
        else if (isSikmy) zM += (ev.outXY[0] - xMinRef) * spec.slopeRatio;
        const szMm = Math.min(0.30, Math.max(0.25, (ev.r || 0.08) * 2.7)) * mmPerM + 1.8;
        const depthMm = 0.22 * mmPerM + 1.0;
        // Fill flush louver pocket cleanly inside the concrete bevel wall
        const plug = scope.track(
          wasm.Manifold.cube([depthMm, szMm, szMm], false)
            .translate([-depthMm + 0.45, -szMm / 2, -szMm / 2])
            .transform(makeFrameMatrix([ev.outXY[0] * dSx * mmPerM, ev.outXY[1] * mmPerM, zM * mmPerM], fVec, uVec, vVec))
        );
        additions.push(plug);
      }
    }

    // 3. Grenade chute C: fill bore flush so rear bevel never locks (diagonal circular chute has 45° axis)
    const chute = base.grenadeChute || spec.grenadeChute || (spec.cfg && spec.cfg.grenadeChute);
    if (chute && chute.outXY) {
      const nOut0 = findOutwardNormalOnRing(ring, chute.outXY[0], chute.outXY[1]);
      const nOut = [nOut0[0] * dSx, nOut0[1]];
      const fVec = normalize3([nOut[0], nOut[1], 0]);
      const uVec = normalize3([nOut[1], -nOut[0], 0]);
      const vVec = [0, 0, 1];
      const isSikmy = spec.atypType === 'A-sikmy' && Number.isFinite(spec.slopeRatio);
      const xMinRef = isSikmy && base.coords ? -base.coords.halfWEars : 0;
      let zM = chute.zOut;
      if (sl && sl.isLomeny) zM += zRampAtX(chute.outXY[0], sl);
      else if (isSikmy) zM += (chute.outXY[0] - xMinRef) * spec.slopeRatio;
      const rMm = (chute.r || 0.08) * mmPerM * 1.45 + 0.8;
      const depthMm = 0.72 * mmPerM;
      const flushPlug = scope.track(
        wasm.Manifold.cylinder(depthMm, rMm * 1.25, rMm * 1.25, 16, false)
          .rotate([0, 90, 0])
          .translate([-depthMm + 0.1, 0, 0])
          .transform(makeFrameMatrix([chute.outXY[0] * dSx * mmPerM, chute.outXY[1] * mmPerM, zM * mmPerM], fVec, uVec, vVec))
      );
      additions.push(flushPlug);
    }

    // 4. C-180 Vranov: blind hollow interior room behind continuous 180° slit (keeps crisp 40 cm deep slit!)
    //    Also flatten the 6 cm inner drip-lip step (zSlitTopOut=1.84 vs zSlitTopIn=1.90) so radial sectors clear cleanly!
    if (spec.atypType === 'C-180' && spec.coords) {
      const { rIn, rOut, yCenter } = spec.coords;
      const { hFloor, hTotal, rRoof } = spec.dimsM;
      const rCore = Math.max(0.2, (rIn || 1.35) - 0.015) * mmPerM;
      const z0 = (hFloor || 0.35) * mmPerM - 0.8;
      const z1 = ((hTotal || 2.80) - (rRoof || 0.24) + 0.05) * mmPerM;
      additions.push(scope.track(
        wasm.Manifold.cylinder(z1 - z0, rCore, rCore, 32, false)
          .translate([0, (yCenter || -1.75) * mmPerM, z0])
      ));
      // Flatten inner 6 cm upward drip lip (1.84..1.92 m) & 4 cm parapet step (1.55..1.60 m) inside visor band
      const rOuterMm = ((rOut || 1.75) - 0.01) * mmPerM;
      additions.push(scope.track(
        wasm.Manifold.cylinder((2.32 - 1.83) * mmPerM, rOuterMm, rOuterMm, 32, false)
          .translate([0, (yCenter || -1.75) * mmPerM, 1.83 * mmPerM])
      ));
      additions.push(scope.track(
        wasm.Manifold.cylinder((1.60 - 1.20) * mmPerM, rOuterMm, rOuterMm, 32, false)
          .translate([0, (yCenter || -1.75) * mmPerM, 1.20 * mmPerM])
      ));
      // Also blind rear doorway recess beyond 35 cm depth so rear piece pulls cleanly
      additions.push(boxClip(
        wasm, scope,
        -1.36 * mmPerM, 1.36 * mmPerM,
        -2.66 * mmPerM, (yCenter || -1.75) * mmPerM,
        z0, z1
      ));
      notes.push('C-180: vnitřní místnost je pro litou formu zaslepena za 40 cm hlubokou 180° štěrbinou (jinak by vznikla nevyjmutelná vnitřní dutina).');
    }

    // 4b. LO vz. 37 C1/C2 & K-pozorovatelna: keep crisp upper doorway recess while clearing fan steps
    if (eng === 'lo37-c' && spec.coords) {
      const isLeft = spec.subVariant !== 'C2';
      const x0 = (isLeft ? -0.92 : 0.16) * mmPerM;
      const x1 = (isLeft ? -0.16 : 0.92) * mmPerM;
      // Keep crisp 15 cm doorway recess above the fan steps (Z >= 0.98 m); fill behind/below fan steps so L-plug clears 0.00 mm³!
      // Doorway opening extends full height to zWallTop (2.35 m), so seal up to 2.36 m to leave no transom slot!
      additions.push(boxClip(wasm, scope, x0, x1, -2.16 * mmPerM, -1.85 * mmPerM, 0.35 * mmPerM, 2.36 * mmPerM));
      additions.push(boxClip(wasm, scope, x0, x1, -2.31 * mmPerM, -1.85 * mmPerM, 0.35 * mmPerM, 0.98 * mmPerM));
      // Bridge tiny 3 cm exterior corner crease flush with outer side wall (±1.30 m) where rounded corner meets stairwell
      const xCrLo = (isLeft ? -1.298 : 1.180) * mmPerM;
      const xCrHi = (isLeft ? -1.180 : 1.298) * mmPerM;
      additions.push(boxClip(wasm, scope, xCrLo, xCrHi, -2.42 * mmPerM, -2.16 * mmPerM, 0.0, 2.35 * mmPerM));
      // On corrugated roof (`plech`), seal the 2 cm hollow seam under the steel arch crown between the front/rear gables
      if (spec.roofType === 'plech') {
        const crownProf = (s) => (s >= 0.42 && s <= 0.58) ? 1 : Math.min(1, (4 * s * (1 - s) / 0.9744) * 0.985);
        const archPts = [[-1.29 * mmPerM, 2.34 * mmPerM], [1.29 * mmPerM, 2.34 * mmPerM]];
        for (let k = 32; k >= 0; k--) {
          const u = k / 32;
          const xM = -1.29 + 2.58 * u;
          const uAbs = (xM + 1.38) / 2.76;
          const archZ = 2.35 + 0.28 * crownProf(uAbs) + 0.015;
          archPts.push([xM * mmPerM, archZ * mmPerM]);
        }
        const csArch = scope.track(new wasm.CrossSection([archPts]));
        if (csArch.area() > 0.1) {
          const extA = scope.track(csArch.extrude(1.62 * mmPerM));
          const rotA = scope.track(extA.rotate([90, 0, 0]));
          additions.push(scope.track(rotA.translate([0, -0.68 * mmPerM, 0])));
        }
      }
    }
    if (spec.atypType === 'K-pozorovatelna' && spec.coords) {
      const yBody = spec.coords.yRearBodyOut || -2.95;
      additions.push(boxClip(wasm, scope, -0.45 * mmPerM, 0.45 * mmPerM, (yBody + 0.16) * mmPerM, (yBody + 0.60) * mmPerM, 0.40 * mmPerM, 2.30 * mmPerM));
    }
    if (spec.atypType === 'A-dvoupatrovy' && spec.coords && spec.dimsM) {
      const yBody = spec.coords.yRearBodyOut || -3.85;
      const z0 = (spec.dimsM.zUpperFloor || 2.60) * mmPerM;
      const z1 = (spec.dimsM.hKorpus || 4.60) * mmPerM;
      additions.push(boxClip(wasm, scope, -0.42 * mmPerM, 0.42 * mmPerM, (yBody + 0.24) * mmPerM, (yBody + 0.90) * mmPerM, z0, z1));
    }
    if ((spec.atypType === 'H-40-A120' || spec.atypType === 'H-40-A120-PAO')) {
      // Blind the enclosed 3-segment U-turn gallery tunnel (štola 80x180) flush to its north portal & rear joint
      additions.push(boxClip(wasm, scope, -0.62 * mmPerM, 4.38 * mmPerM, -4.40 * mmPerM, -1.30 * mmPerM, 0.0, 2.70 * mmPerM));
      if (spec.atypType === 'H-40-A120-PAO') {
        // Seal vertical PAO hatch collar/hinges flush so Roof Cap lifts cleanly (+Z)
        additions.push(boxClip(wasm, scope, 4.05 * mmPerM, 4.44 * mmPerM, -2.65 * mmPerM, -2.28 * mmPerM, 2.50 * mmPerM, 3.60 * mmPerM));
      }
      notes.push('H-40/16: zalomená betonová štola 80×180 cm je pro litou formu zaslepena (jinak tvoří nevyjmutelný tunel).');
    }
    if (spec.atypType === 'A-160X' && spec.dimsM) {
      // Draft chimney roof cap & seal lower entrance vestibule behind recessed doorway
      additions.push(boxClip(wasm, scope, -0.60 * mmPerM, 0.93 * mmPerM, -1.56 * mmPerM, -1.14 * mmPerM, 4.40 * mmPerM, 5.05 * mmPerM));
      additions.push(boxClip(wasm, scope, -2.92 * mmPerM, -2.10 * mmPerM, -1.70 * mmPerM, -1.00 * mmPerM, 0.35 * mmPerM, 2.05 * mmPerM));
    }
    if (spec.atypType === 'Brno-1-31') {
      // Seal behind rear doorway recess into firing room + flush over rear shaft iron ladder rungs (kramle)
      additions.push(boxClip(wasm, scope, 0.22 * mmPerM, 0.99 * mmPerM, -2.70 * mmPerM, -2.35 * mmPerM, 0.25 * mmPerM, 2.15 * mmPerM));
      additions.push(boxClip(wasm, scope, 0.22 * mmPerM, 0.99 * mmPerM, -3.60 * mmPerM, -3.38 * mmPerM, 0.28 * mmPerM, 2.15 * mmPerM));
    }

    // 5. TO Srub: seal 4 cm behind-door air gap + shallow diamond ditches for removable L-path ditch cores!
    if (eng === 'to-srub' && spec.coords && spec.dimsM) {
      const { xLeftFlank, xRightFlank, yRearOut, yEarBack, yFlankRear, doorX } = spec.coords;
      const { tRear, doorOuterW, doorOuterH, doorOuterSillZ, ditchW, ditchRim, hKorpus, zCut } = spec.dimsM;
      // 5a. Seal hollow air pocket behind the recessed steel door slab + tiny 2 cm top-step sill lip
      if (Number.isFinite(doorX) && doorOuterW > 0) {
        additions.push(boxClip(
          wasm, scope,
          (doorX - doorOuterW * 0.52) * mmPerM,
          (doorX + doorOuterW * 0.52) * mmPerM,
          (yRearOut + 0.34) * mmPerM,
          (yRearOut + tRear * 0.85) * mmPerM,
          (doorOuterSillZ - 0.04) * mmPerM,
          (doorOuterSillZ + doorOuterH + 0.02) * mmPerM
        ));
        additions.push(boxClip(
          wasm, scope,
          (doorX - doorOuterW * 0.52) * mmPerM,
          (doorX + doorOuterW * 0.52) * mmPerM,
          (yRearOut - 0.04) * mmPerM,
          (yRearOut + 0.40) * mmPerM,
          (doorOuterSillZ - 0.04) * mmPerM,
          (doorOuterSillZ + 0.03) * mmPerM
        ));
      }
      // 5b. Shallow diamond ditch pits (if deeper than 0.42 m or below zCut) so L-path ditch plugs lift cleanly under krakorce!
      const headroomM = (hKorpus + 0.04) - ditchRim;
      const maxPitDepthM = Math.min(0.42, Math.max(0.25, headroomM * 0.30));
      const zPitFloorM = Math.max(zCut, ditchRim - maxPitDepthM);
      const lipT = 0.44;
      if (spec.hasLeft) {
        additions.push(boxClip(
          wasm, scope,
          (xLeftFlank - ditchW + lipT - 0.05) * mmPerM,
          (xLeftFlank + 0.05) * mmPerM,
          (yFlankRear + 0.10) * mmPerM,
          (yEarBack - 0.08) * mmPerM,
          bMinZ - 4.5,
          zPitFloorM * mmPerM
        ));
      }
      if (spec.hasRight) {
        additions.push(boxClip(
          wasm, scope,
          (xRightFlank - 0.05) * mmPerM,
          (xRightFlank + ditchW - lipT + 0.05) * mmPerM,
          (yFlankRear + 0.10) * mmPerM,
          (yEarBack - 0.08) * mmPerM,
          bMinZ - 4.5,
          zPitFloorM * mmPerM
        ));
      }
      notes.push('Diamantové příkopy pod krakorci jsou pro formu mělce upraveny tak, aby šlo jejich jádro nedestruktivně vysunout (+Z → do strany).');
    }

    // 6. TO Vchodovy: seal behind iron bar gate & pedestrian armored door leaf (preserves recessed portal!)
    if (eng === 'to-tvrz' && spec.tvrzObject === 'vchodovy' && spec.coords) {
      const { yPortal, portalX, portalW, portalH, portalSillZ, pedX, pedW, pedH, pedSillZ } = spec.coords;
      const tF = (spec.dimsM && spec.dimsM.tFront) || 2.50;
      // Seal behind the iron bar gate (yPortal - 0.45) so mold plastic doesn't trap behind the 7 bars
      additions.push(boxClip(
        wasm, scope,
        (portalX - portalW * 0.52) * mmPerM, (portalX + portalW * 0.52) * mmPerM,
        (yPortal - tF * 0.90) * mmPerM, (yPortal - 0.40) * mmPerM,
        (portalSillZ - 0.05) * mmPerM, (portalSillZ + portalH + 0.05) * mmPerM
      ));
      additions.push(boxClip(
        wasm, scope,
        (pedX - pedW * 0.52) * mmPerM, (pedX + pedW * 0.52) * mmPerM,
        (yPortal - tF * 0.90) * mmPerM, (yPortal - 0.62) * mmPerM,
        (pedSillZ - 0.05) * mmPerM, (pedSillZ + pedH + 0.05) * mmPerM
      ));
    }

    // 7. TO Del-srub: shallow front diamond ditch under 3-howitzer krakorec + connect monolithic roof slab behind krakorec!
    if (eng === 'to-tvrz' && spec.tvrzObject === 'del-srub' && spec.dimsM) {
      const { hKorpus, hTotal, rRoof } = spec.dimsM;
      additions.push(boxClip(
        wasm, scope,
        -4.8 * mmPerM, 15.2 * mmPerM,
        -1.75 * mmPerM, 2.25 * mmPerM,
        bMinZ - 4.5,
        Math.min(1.12, hKorpus * 0.28) * mmPerM
      ));
      // Bridge the triangular sawtooth roof pockets behind the straight krakorec (Z = hKorpus..hTotal - rRoof)
      additions.push(boxClip(
        wasm, scope,
        -3.5 * mmPerM, 14.8 * mmPerM,
        -1.65 * mmPerM, 0.45 * mmPerM,
        (hKorpus + 0.02) * mmPerM,
        (hTotal - rRoof) * mmPerM
      ));
      notes.push('Čelní diamantový příkop pod krakorcem dělostřeleckého srubu je mělce upraven pro nedestruktivní vytažení jádra (+Z → +Y).');
    }

    // 8. TO Konkretni (all 11 historical TO objects): data-driven door seal, ditchesX, angledDitches, turretOR & mortarGJA!
    if (eng === 'to-konkretni' && spec.dimsM) {
      const cfg = spec.cfg || {};
      if (cfg.door && Array.isArray(cfg.door.outXY)) {
        const dW = (cfg.door.w || 1.0) * 1.15;
        const dH = (cfg.door.h || 1.9) * 1.10;
        const dSill = (cfg.door.sillZ != null ? cfg.door.sillZ : (spec.dimsM.hFloor || 0)) - 0.06;
        const dir = cfg.door.dir || [0, -1];
        const fVec = normalize3([dir[0], dir[1], 0]);
        const uVec = normalize3([fVec[1], -fVec[0], 0]);
        const vVec = [0, 0, 1];
        const depthMm = ((spec.dimsM.tRear || 1.2) * 1.25) * mmPerM;
        const wMm = dW * mmPerM;
        const hMm = dH * mmPerM;
        // Seal behind the door opening strictly along cfg.door.dir at cfg.door.outXY (leaves shallow crisp recess!)
        const doorPlug = scope.track(
          wasm.Manifold.cube([depthMm, wMm, hMm], false)
            .translate([-depthMm - 0.08 * mmPerM, -wMm / 2, 0])
            .transform(makeFrameMatrix([cfg.door.outXY[0] * mmPerM, cfg.door.outXY[1] * mmPerM, dSill * mmPerM], fVec, uVec, vVec))
        );
        additions.push(doorPlug);
      }
      const zCutM = bMinZ / mmPerM;
      const zExtBot = (cfg.twoStory && spec.opts && spec.opts.details && spec.opts.details.includeLowerFloor)
        ? cfg.twoStory.zBaseBot
        : ((cfg.twoStory && (spec.dimsM.hFloor || 0) === 0) ? -0.35 : Math.min(0, zCutM));
      const zRimDefault = Math.max(zExtBot + 0.35, (spec.dimsM.hFloor || 0) - 0.06);
      const ensureCCWPts = (pts) => {
        let a2 = 0;
        for (let i = 0; i < pts.length; i++) {
          const p = pts[i], q = pts[(i + 1) % pts.length];
          a2 += p[0] * q[1] - q[0] * p[1];
        }
        if (a2 < 0) pts.reverse();
        return pts;
      };
      // 8a. Horizontal ditchesX using addDiamondDitch's exact 5-vertex chamfered prism (extended 0.55 m into body to bridge rounded corners)
      for (const d of (cfg.ditchesX || [])) {
        const ch = 0.32;
        const xIn = d.xWall - d.side * 0.55;
        const xOut = d.xWall + d.side * d.w;
        const yMin = Math.min(d.y1, d.y2);
        const yMax = Math.max(d.y1, d.y2);
        const pts = ensureCCWPts([
          [xIn * mmPerM, yMin * mmPerM],
          [(xOut - d.side * ch) * mmPerM, yMin * mmPerM],
          [xOut * mmPerM, (yMin + ch) * mmPerM],
          [xOut * mmPerM, yMax * mmPerM],
          [xIn * mmPerM, yMax * mmPerM],
        ]);
        const csD = scope.track(new wasm.CrossSection([pts]));
        const z0 = bMinZ - 4.5;
        const z1 = (zRimDefault + 0.005) * mmPerM;
        if (csD.area() > 0.1 && z1 > z0 + 0.1) {
          const extD = scope.track(csD.extrude(z1 - z0));
          additions.push(scope.track(extD.translate([0, 0, z0])));
        }
      }
      // 8b. Angled diamond ditches (K-S 14, K-S 15, T-S 70): exact chamfered prism flush to zRimAd!
      for (const ad of (cfg.angledDitches || [])) {
        const dx = ad.pFront[0] - ad.pRear[0], dy = ad.pFront[1] - ad.pRear[1];
        const len = Math.hypot(dx, dy);
        if (len < 0.1) continue;
        const dirU = [dx / len, dy / len];
        const nOut = ad.nOut;
        const ch = ad.chamfer || 0;
        const extF = ad.frontWallExtend || 0;
        const p = (u, w) => [(ad.pRear[0] + dirU[0] * u + nOut[0] * w) * mmPerM, (ad.pRear[1] + dirU[1] * u + nOut[1] * w) * mmPerM];
        const floorUW = ch > 0
          ? [[-0.24, -0.55], [len + 0.08 + extF, -0.55], [len + 0.08 + extF, ad.w], [-0.24 + ch, ad.w], [-0.24, ad.w - ch]]
          : [[-0.24, -0.55], [len + 0.08 + extF, -0.55], [len + 0.08 + extF, ad.w], [-0.24, ad.w]];
        const pts = ensureCCWPts(floorUW.map(([u, w]) => p(u, w)));
        const csA = scope.track(new wasm.CrossSection([pts]));
        const zRimAd = ad.zRimOverride != null ? ad.zRimOverride : zRimDefault;
        const z0 = bMinZ - 4.5;
        const z1 = (zRimAd + (cfg.footingChain || cfg.footingChains ? 0.42 : 0.005)) * mmPerM;
        if (csA.area() > 0.1 && z1 > z0 + 0.1) {
          const extA = scope.track(csA.extrude(z1 - z0));
          additions.push(scope.track(extA.translate([0, 0, z0])));
        }
        // Seal mortarHood overhang flush to zHoodTop so side piece clears without undercut
        if (ad.mortarHood) {
          const mh = ad.mortarHood;
          const hoodPts = ensureCCWPts([
            p(mh.u0 - 0.02, -0.10), p(mh.u1 + 0.02, -0.10),
            p(mh.u1 + 0.02, mh.proj + 0.02), p(mh.u0 - 0.02, mh.proj + 0.02),
          ]);
          const csH = scope.track(new wasm.CrossSection([hoodPts]));
          const zH1 = (zRimAd + 0.23) * mmPerM;
          if (csH.area() > 0.1 && zH1 > z0 + 0.1) {
            const extH = scope.track(csH.extrude(zH1 - z0));
            additions.push(scope.track(extH.translate([0, 0, z0])));
          }
        }
      }
      // 8b2. Front/rear ditch Y (MJ-S 13a, T-S 71): flush fill to zRimDefault!
      if (cfg.frontDitchY) {
        const fd = cfg.frontDitchY;
        const z0 = bMinZ - 4.5;
        const z1 = (zRimDefault + 0.005) * mmPerM;
        const y0Fill = spec.toObject === 'mjs-13a' ? (fd.y0 - 1.15) : (fd.y0 - 0.02);
        additions.push(boxClip(
          wasm, scope,
          (fd.x0 - 0.02) * mmPerM, (fd.x1 + 0.02) * mmPerM,
          y0Fill * mmPerM, (fd.y1 + 0.02) * mmPerM,
          z0, z1
        ));
      }
      // 8b3. Recessed rear porch footing-ribbon dovetail (K-S 14, K-S 15, T-S 70): level porch floor flush to 0.40 m footing rim
      if (cfg.door && cfg.door.fullPorchApron) {
        const [ax0, ay0, ax1, ay1] = cfg.door.fullPorchApron;
        additions.push(boxClip(wasm, scope, (ax0 - 0.18) * mmPerM, (ax1 + 0.18) * mmPerM, (ay0 - 0.25) * mmPerM, (ay1 + 0.15) * mmPerM, bMinZ - 4.5, ((spec.dimsM.hFloor || 0) + 0.42) * mmPerM));
      }
      if (spec.toObject === 'ts-70') {
        additions.push(boxClip(wasm, scope, -2.80 * mmPerM, 5.45 * mmPerM, -11.58 * mmPerM, -10.75 * mmPerM, bMinZ - 4.5, 0.42 * mmPerM));
        additions.push(boxClip(wasm, scope, 5.40 * mmPerM, 8.05 * mmPerM, -10.85 * mmPerM, -9.15 * mmPerM, bMinZ - 4.5, 0.42 * mmPerM));
      }
      if (spec.toObject === 'ts-27') {
        // Level recessed rear entrance porch & footing corners flush to 0.42 m footing rim
        additions.push(boxClip(wasm, scope, -4.45 * mmPerM, 1.45 * mmPerM, -10.95 * mmPerM, -7.15 * mmPerM, bMinZ - 4.5, 0.42 * mmPerM));
        additions.push(boxClip(wasm, scope, 5.15 * mmPerM, 7.10 * mmPerM, -10.85 * mmPerM, -9.10 * mmPerM, bMinZ - 4.5, 0.42 * mmPerM));
      }
      if (spec.toObject === 'ts-28') {
        // Zarovnat zapuštěný týlový výklenek vchodu E (mezi křídly, STL geometrie 12/2026) na 0,42 m líc soklu:
        // práh + konce soklových pásů u dveří se zalijí, aby zadní díl šel vytáhnout −Y bez podseku.
        additions.push(boxClip(wasm, scope, -0.55 * mmPerM, 0.92 * mmPerM, -11.10 * mmPerM, -9.40 * mmPerM, bMinZ - 4.5, 0.42 * mmPerM));
      }
      if (spec.toObject === 'mjs-13a') {
        // Bridge sawtooth seam behind front krakorec + seal triangular gap between oblique rear wall and straight porch slab
        additions.push(boxClip(wasm, scope, -11.50 * mmPerM, 12.50 * mmPerM, -2.65 * mmPerM, -1.45 * mmPerM, 3.38 * mmPerM, 5.68 * mmPerM));
        const triPts = ensureCCWPts([
          [-14.60 * mmPerM, -11.18 * mmPerM],
          [-14.60 * mmPerM, -10.65 * mmPerM],
          [-13.40 * mmPerM, -11.18 * mmPerM],
        ]);
        const csTri = scope.track(new wasm.CrossSection([triPts]));
        if (csTri.area() > 0.1) {
          const extT = scope.track(csTri.extrude(0.54 * mmPerM - (bMinZ - 4.5)));
          additions.push(scope.track(extT.translate([0, 0, bMinZ - 4.5])));
        }
      }
      // 8c. Draft protruding MG turret OR barrels (T-S 72) & mortar cupola G/JA visor (T-S 80) for single-piece +Z Roof Cap
      const zRoofBase = (spec.dimsM.hRoofBase || spec.dimsM.hTotal);
      if (cfg.turretOR && cfg.turretOR.isRaised) {
        const t = cfg.turretOR;
        const zGun = zRoofBase + 0.35 + 0.48;
        additions.push(boxClip(
          wasm, scope,
          (t.x - 0.56) * mmPerM, (t.x + 0.56) * mmPerM,
          (t.y + 1.15) * mmPerM, (t.y + 1.48 + 0.90) * mmPerM,
          (zRoofBase - 0.05) * mmPerM, (zGun + 0.22) * mmPerM
        ));
      }
      if (cfg.mortarGJA) {
        const mg = cfg.mortarGJA;
        additions.push(scope.track(
          wasm.Manifold.cylinder((2.20) * mmPerM, 2.25 * mmPerM, 2.12 * mmPerM, 28, false)
            .translate([mg.x * mmPerM, mg.y * mmPerM, (zRoofBase - 0.05) * mmPerM])
        ));
      }
      if ((cfg.ditchesX && cfg.ditchesX.length) || (cfg.angledDitches && cfg.angledDitches.length)) {
        notes.push('Diamantové příkopy pod krakorci jsou pro litou formu zarovnány k obrubě, aby šly boční díly formy nedestruktivně vysunout.');
      }
    }

    // 9. Multi-bell TO roofs (NOT standalone TO Zvon!): bridge sleek recessed bell slits
    //    so the single-piece Roof Cap (+Z) lifts straight off cleanly with 0.00 mm³ undercut
    //    while preserving the full concrete glacis & tail ramp (`nálitek betonu`)!
    if (Array.isArray(spec.bells) && spec.bells.length > 0 && spec.tvrzObject !== 'zvon') {
      const zRoofM = (spec.dimsM && (spec.dimsM.hRoofBase || spec.dimsM.hTotal)) || (bMaxZ / mmPerM - 1.1);
      for (const b of spec.bells) {
        if (!b || !Number.isFinite(b.x) || !Number.isFinite(b.y)) continue;
        const zB = zRoofM + (b.zOffset || 0);
        const rOuter = b.rOuter || 1.03;
        const hExp = b.hExposed || (b.isCupola ? 0.94 : 1.02);
        const zSlitMid = zB + hExp * 0.47;
        const rDraftBot = (rOuter + (b.isCupola ? 0.09 : 0.015)) * mmPerM;
        const rDraftTop = (rOuter + (b.isCupola ? 0.07 : 0.005)) * mmPerM;
        const z0 = (zB - 0.14) * mmPerM;
        const z1 = (zSlitMid + (b.isCupola ? 0.16 : 0.12)) * mmPerM;
        additions.push(scope.track(
          wasm.Manifold.cylinder(z1 - z0, rDraftBot, rDraftTop, 32, false)
            .translate([b.x * mmPerM, b.y * mmPerM, z0])
        ));
      }
      notes.push('Zapuštěné průzory pancéřových zvonů na stropnici jsou ve víku formy jemně sraženy pro bezpodsekové vytažení stropního víka (+Z).');
    }

    // 10. Grass cap & periscope rain-caps (when enabled): bond grass skirt cleanly to roof & draft periscope stems!
    if (opts.includeGrass) {
      const hTopM = (base.dimsM && base.dimsM.hTotal) || (spec.dimsM && spec.dimsM.hTotal) || (bMaxZ / mmPerM - 0.14);
      const zSliceGrass = (hTopM - 0.03) * mmPerM;
      const gCs = scope.track(bunkerUni.slice(zSliceGrass));
      if (gCs.area() > 1.0) {
        additions.push(scope.track(gCs.extrude(0.14 * mmPerM).translate([0, 0, zSliceGrass - 0.14 * mmPerM])));
      }
    }
    const peris = (opts.includePeriscopes) ? (base.periscopes || spec.periscopes) : null;
    if (Array.isArray(peris) && peris.length > 0) {
      const hTopM = (base.dimsM && base.dimsM.hTotal) || (spec.dimsM && spec.dimsM.hTotal) || (bMaxZ / mmPerM - 0.25);
      const isSikmy = spec.atypType === 'A-sikmy' && Number.isFinite(spec.slopeRatio);
      const xMinRef = isSikmy && base.coords ? -base.coords.halfWEars : 0;
      for (const p of peris) {
        if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
        let z0M = hTopM - 0.06;
        if (sl && sl.isLomeny) z0M += zRampAtX(p.x, sl);
        else if (isSikmy) z0M += (p.x - xMinRef) * spec.slopeRatio;
        const hM = (p.h || 0.24) + (opts.includeGrass ? 0.16 : 0.06);
        const rBase = Math.max(0.11, (p.r || 0.075) * 1.95) * mmPerM;
        additions.push(scope.track(
          wasm.Manifold.cylinder(hM * mmPerM, rBase * 1.12, rBase * 0.92, 16, false)
            .translate([p.x * mmPerM, p.y * mmPerM, z0M * mmPerM])
        ));
      }
    }
  }

  let bunkerForMold = bunkerUni;
  if (additions.length) {
    bunkerForMold = scope.track(wasm.Manifold.union([bunkerUni, ...additions]));
  }
  // Ensure optional subterranean extension (z <= zSubSplit) is strictly prismatic (levels tiny 0.1 mm ditch-floor lips)
  // so the modular 2-piece subterranean collar slides cleanly along -Z with 0.000 mm³ lock!
  if (opts.includeLowerFloor && hasMoldSubterraneanLowerFloor(spec)) {
    const zSubSplit = getSubterraneanSplitZMm(spec, mmPerM);
    if (zSubSplit !== null && zSubSplit > pourBaseZ + 5.0) {
      const subBotCs = scope.track(bunkerForMold.slice(pourBaseZ + 0.6));
      if (subBotCs.area() > 1.0) {
        const subPrism = scope.track(subBotCs.extrude(zSubSplit - (pourBaseZ - 4.5)).translate([0, 0, pourBaseZ - 4.5]));
        bunkerForMold = scope.track(wasm.Manifold.union([bunkerForMold, subPrism]));
      }
    }
  }
  return { bunkerForMold, pourBaseZ };
}

// ============================================================================
// 6. COMPOSABLE MULTI-PIECE MOLD PLANNER (ALL 10 ENGINES)
// ============================================================================
// Build sloped/stepped Roof Cap mask: keeps everything ABOVE z = zFn(x)
function buildProfiledRoofMask(wasm, scope, mbb, xSamples, zFn) {
  const poly = [];
  const zTop = mbb.maxZ + 12;
  for (const x of xSamples) {
    poly.push([x, zFn(x)]);
  }
  poly.push([xSamples[xSamples.length - 1], zTop]);
  poly.push([xSamples[0], zTop]);
  const cs = scope.track(new wasm.CrossSection([poly]));
  const ext = scope.track(cs.extrude(mbb.d + 24));
  // rotate([90,0,0]) maps (x, z, yExt) -> (x, -yExt, z)
  return scope.track(ext.rotate([90, 0, 0]).translate([0, mbb.maxY + 12, 0]));
}

function planMoldPieces(spec, bunkerBbox, moldBbox, embrsMm, mmPerM, opts) {
  const m = moldBbox;
  const b = bunkerBbox;
  const base = spec.baseSpec || spec;
  const eng = spec.engine || (base.variant && base.variant.wings ? 'lo37-a' : '');

  // Explicit 2-piece manual override ('x' or 'y')
  if (opts.splitAxis === 'x' || opts.splitAxis === 'y') {
    const ax = opts.splitAxis;
    const midX = (b.minX + b.maxX) * 0.5;
    const midY = (b.minY + b.maxY) * 0.5;
    const splitVal = ax === 'x' ? (Math.abs(midX) < 1.5 ? 0 : midX) : midY;
    return {
      strategyId: `2pc-${ax}`,
      strategyLabel: ax === 'x' ? '2dílná svislá X (ruční volba)' : '2dílná svislá Y (ruční volba)',
      splitAxis: ax,
      splitVal,
      isMultiPiece: false,
      pieces: [
        {
          id: 'dil-A',
          label: ax === 'x' ? 'Forma — levá polovina (díl A)' : 'Forma — zadní polovina (díl A)',
          role: 'halfA', color: PART_COLORS.halfA,
          pullDir: ax === 'x' ? [-1, 0, 0] : [0, -1, 0],
          printFlip: true,
          makeRegion: (w, sc) => ax === 'x'
            ? boxClip(w, sc, m.minX - 10, splitVal, m.minY - 10, m.maxY + 10, m.minZ - 10, m.maxZ + 10)
            : boxClip(w, sc, m.minX - 10, m.maxX + 10, m.minY - 10, splitVal, m.minZ - 10, m.maxZ + 10),
        },
        {
          id: 'dil-B',
          label: ax === 'x' ? 'Forma — pravá polovina (díl B)' : 'Forma — přední polovina (díl B)',
          role: 'halfB', color: PART_COLORS.halfB,
          pullDir: ax === 'x' ? [1, 0, 0] : [0, 1, 0],
          printFlip: true,
          makeRegion: () => null, // takes remaining
        },
      ],
    };
  }

  // ---- AUTO NONDESTRUCTIVE MULTI-PIECE PLANNER ----

  // 1. LO vz. 37 E (with twin front/rear roof curbs -> 3pc-e: Roof +Z, Rear -Y, Front +Y!)
  if (eng === 'lo37-e') {
    const midY = (b.minY + b.maxY) * 0.5;
    const hTotalM = (spec.dimsM && spec.dimsM.hTotal) || 3.10;
    const rRoofM = (spec.dimsM && spec.dimsM.rRoof) || 0.40;
    const zRoof = (hTotalM - rRoofM - 0.06) * mmPerM;
    return {
      strategyId: '3pc-e',
      strategyLabel: '3dílná rozebíratelná (Víko + Zadní + Přední)',
      splitAxis: 'y', splitVal: midY, isMultiPiece: true,
      pieces: [
        {
          id: 'stropni-viko', label: 'Víko stropnice — základna pro lití (díl 1)', role: 'roof', color: PART_COLORS.roof,
          pullDir: [0, 0, 1], printFlip: true, roofSplitZ: zRoof,
          makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, m.maxX + 10, m.minY - 10, m.maxY + 10, zRoof, m.maxZ + 10),
        },
        {
          id: 'zadni', label: 'Zadní vchodová stěna (díl 2)', role: 'rear', color: PART_COLORS.rear,
          pullDir: [0, -1, 0], printFlip: true,
          makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, m.maxX + 10, m.minY - 10, midY, m.minZ - 10, m.maxZ + 10),
        },
        {
          id: 'predni', label: 'Přední stěna se střílnou (díl 3)', role: 'front', color: PART_COLORS.front,
          pullDir: [0, 1, 0], printFlip: true,
          makeRegion: () => null,
        },
      ],
    };
  }

  // 1b. LO vz. 36 C: Simple frontal convex pillbox -> 2-piece Y-split (100% FREE!)
  if (eng === 'lo36' && spec.vz36Type === 'C') {
    const midY = (b.minY + b.maxY) * 0.5;
    return {
      strategyId: '2pc-y',
      strategyLabel: '2dílná rozebíratelná (Zadní / Přední)',
      splitAxis: 'y', splitVal: midY, isMultiPiece: false,
      pieces: [
        {
          id: 'zadni', label: 'Zadní stěna (díl 1)', role: 'rear', color: PART_COLORS.rear,
          pullDir: [0, -1, 0], printFlip: true,
          makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, m.maxX + 10, m.minY - 10, midY, m.minZ - 10, m.maxZ + 10),
        },
        {
          id: 'predni', label: 'Přední stěna (díl 2)', role: 'front', color: PART_COLORS.front,
          pullDir: [0, 1, 0], printFlip: true,
          makeRegion: () => null,
        },
      ],
    };
  }

  // 2. LO vz. 37 D1 / D2: Single flanking ear + rear entrance + L-shaped roof curb -> 4-piece (Roof +Z, Rear -Y, Left -X, Right +X)
  if (eng === 'lo37-d') {
    const yRearSplit = ((spec.coords && spec.coords.yRearIn) || -2.95) * mmPerM;
    const hTotalM = (spec.dimsM && spec.dimsM.hTotal) || 3.10;
    const rRoofM = (spec.dimsM && spec.dimsM.rRoof) || 0.40;
    const zRoof = (hTotalM - rRoofM - 0.06) * mmPerM;
    return {
      strategyId: '4pc-d',
      strategyLabel: '4dílná rozebíratelná (Víko + Zadní + Levá + Pravá)',
      splitAxis: 'x', splitVal: 0, isMultiPiece: true,
      pieces: [
        {
          id: 'stropni-viko', label: 'Víko stropnice — základna pro lití (díl 1)', role: 'roof', color: PART_COLORS.roof,
          pullDir: [0, 0, 1], printFlip: true, roofSplitZ: zRoof,
          makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, m.maxX + 10, m.minY - 10, m.maxY + 10, zRoof, m.maxZ + 10),
        },
        {
          id: 'zadni', label: 'Zadní vchodová stěna (díl 2)', role: 'rear', color: PART_COLORS.rear,
          pullDir: [0, -1, 0], printFlip: true,
          makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, m.maxX + 10, m.minY - 10, yRearSplit, m.minZ - 10, m.maxZ + 10),
        },
        {
          id: 'leva', label: 'Levá boční stěna (díl 3)', role: 'left', color: PART_COLORS.left,
          pullDir: [-1, 0, 0], printFlip: true,
          makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, 0, m.minY - 10, m.maxY + 10, m.minZ - 10, m.maxZ + 10),
        },
        {
          id: 'prava', label: 'Pravá boční stěna (díl 4)', role: 'right', color: PART_COLORS.right,
          pullDir: [1, 0, 0], printFlip: true,
          makeRegion: () => null,
        },
      ],
    };
  }

  // 3. LO vz. 36 A / B: 2- or 3-embrasure fan front + rear door -> 3-piece (Rear -Y, Front-Left & Front-Right along wing fireDirs!)
  if (eng === 'lo36') {
    const yRearSplit = ((spec.coords && spec.coords.yRearOut) || -2.60) * mmPerM * 0.62;
    const leftEm = embrsMm.find(e => e.fireDir[0] < -0.2);
    const rightEm = embrsMm.find(e => e.fireDir[0] > 0.2);
    const dirL = leftEm ? normalize3([leftEm.fireDir[0], leftEm.fireDir[1], 0]) : normalize3([-0.6, 0.8, 0]);
    const dirR = rightEm ? normalize3([rightEm.fireDir[0], rightEm.fireDir[1], 0]) : normalize3([0.6, 0.8, 0]);
    return {
      strategyId: '3pc-lo36',
      strategyLabel: '3dílná rozebíratelná (Zadní + 2× šikmá čelní)',
      splitAxis: 'x', splitVal: 0, isMultiPiece: true,
      pieces: [
        {
          id: 'zadni', label: 'Zadní vchodová stěna (díl 1)', role: 'rear', color: PART_COLORS.rear,
          pullDir: [0, -1, 0], printFlip: true,
          makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, m.maxX + 10, m.minY - 10, yRearSplit, m.minZ - 10, m.maxZ + 10),
        },
        {
          id: 'celni-leva', label: 'Levá čelní stěna (díl 2)', role: 'left', color: PART_COLORS.left,
          pullDir: dirL, printFlip: true,
          makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, 0, m.minY - 10, m.maxY + 10, m.minZ - 10, m.maxZ + 10),
        },
        {
          id: 'celni-prava', label: 'Pravá čelní stěna (díl 3)', role: 'right', color: PART_COLORS.right,
          pullDir: dirR, printFlip: true,
          makeRegion: () => null,
        },
      ],
    };
  }

  // 4. LO vz. 37 A family (A-120..220, normal, lomeny flat/stepped, A-sikmy 10%, H-40-A120/PAO)
  if (eng === 'lo37-a' || (base.variant && base.variant.wings && base.embrasure)) {
    const sl = base.variant && base.variant.slope;
    const isLomeny = Boolean(sl && sl.isLomeny);
    const isStepped = Boolean(isLomeny && base.opts && base.opts.baseMode === 'stepped');
    const isSikmy = spec.atypType === 'A-sikmy' && Number.isFinite(spec.slopeRatio);
    const xMinRef = isSikmy && base.coords ? -base.coords.halfWEars : 0;
    const angDeg = Number(base.variant.angleDeg || 180);
    const hTotalM = (base.dimsM && base.dimsM.hTotal) || 3.10;
    const rRoofM = (base.dimsM && base.dimsM.rRoof) || 0.40;
    const zRoofBaseM = hTotalM - rRoofM - 0.05; // 2.65 m — strictly below roof curb (2.70 m)!

    // Profiled roof-cap parting surface zRoof(x) so sloped/stepped roofs lift +Z cleanly without slicing embrasures!
    const makeRoofMask = (w, sc) => {
      if (isLomeny) {
        const xL = Math.min(sl.xRampLow, sl.xRampHigh) * mmPerM;
        const xR = Math.max(sl.xRampLow, sl.xRampHigh) * mmPerM;
        const xs = [m.minX - 10, xL, xR, m.maxX + 10];
        return buildProfiledRoofMask(w, sc, m, xs, (xMm) => (zRoofBaseM + zRampAtX(xMm / mmPerM, sl)) * mmPerM);
      }
      if (isSikmy) {
        const xs = [m.minX - 10, m.maxX + 10];
        return buildProfiledRoofMask(w, sc, m, xs, (xMm) => (zRoofBaseM + (xMm / mmPerM - xMinRef) * spec.slopeRatio) * mmPerM);
      }
      return boxClip(w, sc, m.minX - 10, m.maxX + 10, m.minY - 10, m.maxY + 10, zRoofBaseM * mmPerM, m.maxZ + 10);
    };

    const yRearOutM = (base.coords && base.coords.yRearOut) || -3.45;
    const yRearInM = (base.coords && base.coords.yRearIn) || -2.95;
    const yRearSplit = (yRearInM + 0.12) * mmPerM;
    const fL = embrsMm[0] ? normalize3([embrsMm[0].fireDir[0], embrsMm[0].fireDir[1], 0]) : [-1, 0, 0];
    const fR = embrsMm[1] ? normalize3([embrsMm[1].fireDir[0], embrsMm[1].fireDir[1], 0]) : [1, 0, 0];

    const pieces = [];
    // If stepped lomený base, first remove bottom step insert (-Z) filling Z in [0..dropM] under the elevated half!
    if (isStepped && sl.dropM > 0.05) {
      const zDropMm = sl.dropM * mmPerM;
      const xEdge = sl.isLP ? sl.xRampHigh * mmPerM : sl.xRampHigh * mmPerM;
      pieces.push({
        id: 'spodni-vlozka', label: 'Spodní vložka schodu (díl 1)', role: 'core', color: PART_COLORS.core,
        pullDir: [0, 0, -1], printFlip: false,
        makeRegion: (w, sc) => sl.isLP
          ? boxClip(w, sc, m.minX - 10, xEdge, m.minY - 10, m.maxY + 10, m.minZ - 10, zDropMm)
          : boxClip(w, sc, xEdge, m.maxX + 10, m.minY - 10, m.maxY + 10, m.minZ - 10, zDropMm),
      });
    }

    pieces.push({
      id: 'stropni-viko', label: `Víko stropnice — základna pro lití (díl ${pieces.length + 1})`, role: 'roof', color: PART_COLORS.roof,
      pullDir: [0, 0, 1], printFlip: true,
      roofSplitZ: (!isLomeny && !isSikmy) ? zRoofBaseM * mmPerM : null,
      makeRegion: makeRoofMask,
    });

    if (Math.abs(angDeg - 180) <= 5) {
      // Straight A-180: 4 shell pieces (Roof +Z, Rear -Y, Left -X, Right +X)
      pieces.push(
        {
          id: 'zadni', label: `Zadní vchodová stěna (díl ${pieces.length + 1})`, role: 'rear', color: PART_COLORS.rear,
          pullDir: [0, -1, 0], printFlip: true,
          makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, m.maxX + 10, m.minY - 10, yRearSplit, m.minZ - 10, m.maxZ + 10),
        },
        {
          id: 'leva', label: `Levé křídlo (díl ${pieces.length + 2})`, role: 'left', color: PART_COLORS.left,
          pullDir: [-1, 0, 0], printFlip: true,
          makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, 0, m.minY - 10, m.maxY + 10, m.minZ - 10, m.maxZ + 10),
        },
        {
          id: 'prava', label: `Pravé křídlo (díl ${pieces.length + 3})`, role: 'right', color: PART_COLORS.right,
          pullDir: [1, 0, 0], printFlip: true,
          makeRegion: () => null,
        }
      );
      return {
        strategyId: isStepped ? '5pc-a180-stepped' : '4pc-a180',
        strategyLabel: `${pieces.length}dílná rozebíratelná (Víko + Zadní + 2× Křídlo${isStepped ? ' + Schod' : ''})`,
        splitAxis: 'x', splitVal: 0, isMultiPiece: true, pieces,
      };
    }

    // Angled A-120 / A-140 / A-160 / A-200 / A-220 / H-40-A120:
    // 5 shell pieces: Roof (+Z), Front Bay (+Y), Rear (-Y), Left Wing (along fL), Right Wing (along fR)!
    const isAcute = angDeg < 180; // ears project forward (+Y) -> concave front bay between ear tips
    const isH40 = spec.atypType === 'H-40-A120' || spec.atypType === 'H-40-A120-PAO';
    const xFrontLim = isAcute
      ? Math.max(1.5, ((base.coords && base.coords.halfWEars) || 3.2) - 0.36) * mmPerM
      : Math.max(1.5, ((base.coords && base.coords.halfWBody) || 2.7) * 0.92) * mmPerM;
    // For obtuse (A-200/A-220), front piece covers strictly the forward-facing convex prow & front ear slopes
    // (staying in front of the swept-back ear tips!)
    const yFrontSplit = isAcute
      ? -0.10 * mmPerM
      : (angDeg >= 215 ? -0.60 * mmPerM : -0.35 * mmPerM);
    const yRearUse = (isH40 || angDeg <= 125)
      ? -2.55 * mmPerM
      : (isAcute ? Math.min(yRearSplit, (yRearOutM + 1.05) * mmPerM) : yRearSplit);

    pieces.push(
      {
        id: 'celni', label: `Čelní stěna (díl ${pieces.length + 1})`, role: 'front', color: PART_COLORS.front,
        pullDir: [0, 1, 0], printFlip: true,
        makeRegion: (w, sc) => boxClip(w, sc, -xFrontLim, xFrontLim, yFrontSplit, m.maxY + 10, m.minZ - 10, m.maxZ + 10),
      },
      {
        id: 'zadni', label: `Zadní vchodová stěna (díl ${pieces.length + 2})`, role: 'rear', color: PART_COLORS.rear,
        pullDir: [0, -1, 0], printFlip: true,
        makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, isH40 ? 2.40 * mmPerM : m.maxX + 10, m.minY - 10, yRearUse, m.minZ - 10, m.maxZ + 10),
      },
      {
        id: 'leva', label: `Levé křídlo — šikmý tah (díl ${pieces.length + 3})`, role: 'left', color: PART_COLORS.left,
        pullDir: fL, printFlip: true,
        makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, 0, m.minY - 10, m.maxY + 10, m.minZ - 10, m.maxZ + 10),
      },
      {
        id: 'prava', label: `Pravé křídlo${isH40 ? ' se štolou' : ' — šikmý tah'} (díl ${pieces.length + 4})`, role: 'right', color: PART_COLORS.right,
        pullDir: isH40 ? [1, 0, 0] : fR, printFlip: true,
        makeRegion: () => null,
      }
    );
    return {
      strategyId: `5pc-a${angDeg}`,
      strategyLabel: `${pieces.length}dílná rozebíratelná (Víko + Čelní + Zadní + 2× šikmé Křídlo)`,
      splitAxis: 'x', splitVal: 0, isMultiPiece: true, pieces,
    };
  }

  // 5. LO vz. 37 B1 / B2 (80/90/100°): 5 pieces (Roof +Z, Rear -Y, Front +Y clear of baffle ear, Left, Right)
  if (eng === 'lo37-b') {
    const c = spec.coords || {};
    const hTotalM = (spec.dimsM && spec.dimsM.hTotal) || 3.10;
    const rRoofM = (spec.dimsM && spec.dimsM.rRoof) || 0.36;
    const zRoof = (hTotalM - rRoofM - 0.06) * mmPerM;
    const yRear = ((c.yRearIn != null ? c.yRearIn : -2.95) + 0.08) * mmPerM;
    const yFront = ((c.earBackY != null ? c.earBackY : -0.75) - 0.05) * mmPerM;
    // B1 has flanking ear on RIGHT (+X, xFlankOut > 0); B2 has flanking ear on LEFT (-X, xFlankOut < 0)
    const earOnRight = (c.xEarTip || 1) > 0;
    const bAng = Number((spec.opts && spec.opts.bAngle) || spec.bAngle || 90);
    const flankEm = embrsMm.find(e => Math.abs(e.fireDir[0]) > 0.5);
    const flankDir = (bAng >= 90 && flankEm)
      ? normalize3([flankEm.fireDir[0], flankEm.fireDir[1], 0])
      : (earOnRight ? [1, 0, 0] : [-1, 0, 0]);
    const xFrontMin = earOnRight ? (m.minX - 10) : ((c.xFlankOut + 0.25) * mmPerM);
    const xFrontMax = earOnRight ? ((c.xFlankOut - 0.25) * mmPerM) : (m.maxX + 10);
    const xSplitLR = (c.xMid || 0) * mmPerM;

    return {
      strategyId: '5pc-b',
      strategyLabel: '5dílná rozebíratelná (Víko + Zadní + Čelní + Levá + Pravá)',
      splitAxis: 'x', splitVal: xSplitLR, isMultiPiece: true,
      pieces: [
        {
          id: 'stropni-viko', label: 'Víko stropnice — základna pro lití (díl 1)', role: 'roof', color: PART_COLORS.roof,
          pullDir: [0, 0, 1], printFlip: true, roofSplitZ: zRoof,
          makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, m.maxX + 10, m.minY - 10, m.maxY + 10, zRoof, m.maxZ + 10),
        },
        {
          id: 'zadni', label: 'Zadní vchodová stěna (díl 2)', role: 'rear', color: PART_COLORS.rear,
          pullDir: [0, -1, 0], printFlip: true,
          makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, m.maxX + 10, m.minY - 10, yRear, m.minZ - 10, m.maxZ + 10),
        },
        {
          id: 'celni', label: 'Čelní stěna se střílnou (díl 3)', role: 'front', color: PART_COLORS.front,
          pullDir: [0, 1, 0], printFlip: true,
          makeRegion: (w, sc) => boxClip(w, sc, xFrontMin, xFrontMax, yFront, m.maxY + 10, m.minZ - 10, m.maxZ + 10),
        },
        {
          id: 'leva', label: 'Levá boční stěna (díl 4)', role: 'left', color: PART_COLORS.left,
          pullDir: earOnRight ? [-1, 0, 0] : flankDir, printFlip: true,
          makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, xSplitLR, m.minY - 10, m.maxY + 10, m.minZ - 10, m.maxZ + 10),
        },
        {
          id: 'prava', label: 'Pravá boční stěna (díl 5)', role: 'right', color: PART_COLORS.right,
          pullDir: earOnRight ? flankDir : [1, 0, 0], printFlip: true,
          makeRegion: () => null,
        },
      ],
    };
  }

  // 6. LO vz. 37 C1 / C2 (beton & plech): Open-top rear stairwell + recessed doorway!
  //    On `plech`, the 14 corrugation ridges run straight along Y, so Rear (-Y) and Front (+Y) slide
  //    strictly parallel to all corrugation waves AND clear all 8 cm side/front/rear eaves in just 4 pieces!
  if (eng === 'lo37-c') {
    const isLeft = spec.subVariant !== 'C2';
    const isPlech = spec.roofType === 'plech';
    const hKorpus = ((spec.dimsM && spec.dimsM.hKorpus) || 2.35) * mmPerM;
    const xPitLo = (isLeft ? -0.95 : -0.02) * mmPerM;
    const xPitHi = (isLeft ? 0.02 : 0.95) * mmPerM;
    const yPitFront = (isPlech ? -2.345 : -2.30) * mmPerM;
    const yPitBack = -2.82 * mmPerM;
    const yMid = -1.45 * mmPerM;
    const doorPullMm = isPlech ? 5.8 : 4.0;

    return {
      strategyId: isPlech ? '4pc-c-plech' : '4pc-c-beton',
      strategyLabel: '4dílná rozebíratelná (Schodiště + Vchod + Zadní + Přední)',
      splitAxis: 'y', splitVal: yMid, isMultiPiece: true,
      pieces: [
        {
          id: 'schody-jadro', label: 'Jádro vstupního schodiště (díl 1)', role: 'core', color: PART_COLORS.core,
          pullDir: [0, 0, 1], printFlip: false,
          makeRegion: (w, sc) => boxClip(w, sc, xPitLo, xPitHi, yPitBack, yPitFront, 0.35 * mmPerM, m.maxZ + 10),
        },
        {
          id: 'vchod-vlozka', label: 'Vložka vchodového výklenku (díl 2)', role: 'core', color: 0xd99252,
          pullDir: [0, -1, 0],
          lPath: { dir1: [0, -1, 0], dist1Mm: doorPullMm, dir2: [0, 0, 1], labelCz: `dozadu -Y (${doorPullMm.toFixed(1).replace('.', ',')} mm) → nahoru +Z` },
          printFlip: false,
          makeRegion: (w, sc) => boxClip(w, sc, xPitLo, xPitHi, yPitFront, -2.14 * mmPerM, 0.95 * mmPerM, isPlech ? hKorpus + 0.6 : hKorpus - 0.5),
        },
        {
          id: 'zadni', label: 'Zadní polovina (díl 3)', role: 'rear', color: PART_COLORS.rear,
          pullDir: [0, -1, 0], printFlip: true,
          makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, m.maxX + 10, m.minY - 10, yMid, m.minZ - 10, m.maxZ + 10),
        },
        {
          id: 'predni', label: 'Přední polovina se střílnou (díl 4)', role: 'front', color: PART_COLORS.front,
          pullDir: [0, 1, 0], printFlip: true,
          makeRegion: () => null,
        },
      ],
    };
  }

  // 7. Atyp C-180 Vranov: 5-piece radial shell (Roof +Z, 3 Front radial sectors, Rear -Y)
  if (spec.atypType === 'C-180') {
    const cy = ((spec.coords && spec.coords.yCenter) || -1.75) * mmPerM;
    const zRoof = 2.55 * mmPerM;
    const a35 = (35 * Math.PI) / 180;
    const cA = Math.cos(a35), sA = Math.sin(a35);
    return {
      strategyId: '5pc-c180-radial',
      strategyLabel: '5dílná radiální (Víko + 3× čelní sektor + Zadní)',
      splitAxis: 'x', splitVal: 0, isMultiPiece: true,
      pieces: [
        {
          id: 'stropni-viko', label: 'Víko stropnice — základna (díl 1)', role: 'roof', color: PART_COLORS.roof,
          pullDir: [0, 0, 1], printFlip: true, roofSplitZ: zRoof,
          makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, m.maxX + 10, m.minY - 10, m.maxY + 10, zRoof, m.maxZ + 10),
        },
        {
          id: 'sektor-stred', label: 'Čelní střední sektor (díl 2)', role: 'front', color: PART_COLORS.front,
          pullDir: [0, 1, 0], printFlip: true,
          makeRegion: (w, sc) => {
            const b1 = boxClip(w, sc, m.minX - 10, m.maxX + 10, cy, m.maxY + 10, m.minZ - 10, m.maxZ + 10);
            const hsR = halfSpace(w, sc,  cA, -sA, 0, -sA * cy);
            const hsL = halfSpace(w, sc, -cA, -sA, 0, -sA * cy);
            return sc.track(sc.track(b1.intersect(hsL)).intersect(hsR));
          },
        },
        {
          id: 'sektor-levy', label: 'Čelní levý sektor (díl 3)', role: 'left', color: PART_COLORS.left,
          pullDir: normalize3([-0.84, 0.54, 0]), printFlip: true,
          makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, 0, cy, m.maxY + 10, m.minZ - 10, m.maxZ + 10),
        },
        {
          id: 'sektor-pravy', label: 'Čelní pravý sektor (díl 4)', role: 'right', color: PART_COLORS.right,
          pullDir: normalize3([0.84, 0.54, 0]), printFlip: true,
          makeRegion: (w, sc) => boxClip(w, sc, 0, m.maxX + 10, cy, m.maxY + 10, m.minZ - 10, m.maxZ + 10),
        },
        {
          id: 'zadni', label: 'Zadní vchodová stěna (díl 5)', role: 'rear', color: PART_COLORS.rear,
          pullDir: [0, -1, 0], printFlip: true,
          makeRegion: () => null,
        },
      ],
    };
  }

  // 8. Atyp A-dvoupatrovy: Roof Cap (+Z) + Open-top inundation shaft (+Z) + Door L-Plug + Rear (-Y) + Front (+Y) + Left + Right
  if (spec.atypType === 'A-dvoupatrovy') {
    const c = spec.coords || {};
    const d = spec.dimsM || {};
    const yRearBody = (c.yRearBodyOut || -3.85) * mmPerM;
    const yShaftBack = ((c.yRearExtOut || -5.20) + (d.shaftWall || 0.25)) * mmPerM;
    const xShaftHalf = ((d.shaftW || 1.30) * 0.5 - (d.shaftWall || 0.25) + 0.03) * mmPerM;
    const zUpperFl = (d.zUpperFloor || 2.60) * mmPerM;
    const zRoof = ((d.hTotal || 5.66) - (d.rRoof || 0.34) - 0.05) * mmPerM;
    const fL = embrsMm[0] ? normalize3([embrsMm[0].fireDir[0], embrsMm[0].fireDir[1], 0]) : normalize3([-0.94, 0.34, 0]);
    const fR = embrsMm[1] ? normalize3([embrsMm[1].fireDir[0], embrsMm[1].fireDir[1], 0]) : normalize3([0.94, 0.34, 0]);
    return {
      strategyId: '7pc-a-2p',
      strategyLabel: '7dílná rozebíratelná (Víko + Šachta + Vchod + Zadní + Čelní + 2× Křídlo)',
      splitAxis: 'x', splitVal: 0, isMultiPiece: true,
      pieces: [
        {
          id: 'stropni-viko', label: 'Víko stropnice — základna (díl 1)', role: 'roof', color: PART_COLORS.roof,
          pullDir: [0, 0, 1], printFlip: true, roofSplitZ: zRoof,
          makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, m.maxX + 10, m.minY - 10, m.maxY + 10, zRoof, m.maxZ + 10),
        },
        {
          id: 'sachta-jadro', label: 'Jádro inundační šachty (díl 2)', role: 'core', color: PART_COLORS.core,
          pullDir: [0, 0, 1], printFlip: false,
          makeRegion: (w, sc) => boxClip(w, sc, -xShaftHalf, xShaftHalf, yShaftBack, yRearBody, zUpperFl - 1, zRoof + 2),
        },
        {
          id: 'vchod-vlozka', label: 'Vložka horního vchodu (díl 3)', role: 'core', color: 0xd99252,
          pullDir: [0, -1, 0],
          lPath: { dir1: [0, -1, 0], dist1Mm: 8.0, dir2: [0, 0, 1], labelCz: 'dozadu -Y (8 mm) → nahoru +Z' },
          printFlip: false,
          makeRegion: (w, sc) => boxClip(w, sc, -0.45 * mmPerM, 0.45 * mmPerM, yRearBody, (c.yRearBodyOut + 0.30) * mmPerM, zUpperFl - 1, (d.hKorpus || 4.60) * mmPerM),
        },
        {
          id: 'zadni', label: 'Zadní stěna pod šachtou (díl 4)', role: 'rear', color: PART_COLORS.rear,
          pullDir: [0, -1, 0], printFlip: true,
          makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, m.maxX + 10, m.minY - 10, yRearBody + 0.05 * mmPerM, m.minZ - 10, m.maxZ + 10),
        },
        {
          id: 'celni', label: 'Čelní stěna (díl 5)', role: 'front', color: PART_COLORS.front,
          pullDir: [0, 1, 0], printFlip: true,
          makeRegion: (w, sc) => boxClip(w, sc, -2.50 * mmPerM, 2.50 * mmPerM, -0.60 * mmPerM, m.maxY + 10, m.minZ - 10, m.maxZ + 10),
        },
        {
          id: 'leva', label: 'Levé křídlo (díl 6)', role: 'left', color: PART_COLORS.left,
          pullDir: fL, printFlip: true,
          makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, 0, m.minY - 10, m.maxY + 10, m.minZ - 10, m.maxZ + 10),
        },
        {
          id: 'prava', label: 'Pravé křídlo (díl 7)', role: 'right', color: PART_COLORS.right,
          pullDir: fR, printFlip: true,
          makeRegion: () => null,
        },
      ],
    };
  }

  // 9. Atyp K-pozorovatelna: Roofed L-entrance corridor (opens sideways +X!) + 3 angled frontal embrasures
  if (spec.atypType === 'K-pozorovatelna') {
    const c = spec.coords || {};
    const yBodyRear = (c.yRearBodyOut || -2.95) * mmPerM;
    const yPitBack = ((c.yRearExtOut || -3.97) + 0.30) * mmPerM;
    const zRoof = ((spec.dimsM && spec.dimsM.hKorpus) || 2.45) * mmPerM - 1.0;
    const dirL = normalize3([-0.82, 0.57, 0]);
    const dirR = normalize3([0.82, 0.57, 0]);
    const corridorBox = (w, sc) => boxClip(w, sc, -0.52 * mmPerM, 0.90 * mmPerM, yPitBack, yBodyRear, m.minZ - 10, zRoof + 1);
    const doorBox = (w, sc) => boxClip(w, sc, -0.45 * mmPerM, 0.45 * mmPerM, yBodyRear, (c.yRearBodyOut + 0.20) * mmPerM, 0.35 * mmPerM, zRoof + 1);
    return {
      strategyId: '6pc-k',
      strategyLabel: '6dílná rozebíratelná (Víko + Zadní + Boční vchod + Vložka + 2× čelní)',
      splitAxis: 'x', splitVal: 0, isMultiPiece: true,
      pieces: [
        {
          id: 'stropni-viko', label: 'Víko stropnice (díl 1)', role: 'roof', color: PART_COLORS.roof,
          pullDir: [0, 0, 1], printFlip: true, roofSplitZ: zRoof,
          makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, m.maxX + 10, m.minY - 10, m.maxY + 10, zRoof, m.maxZ + 10),
        },
        {
          id: 'zadni', label: 'Zadní stěna (díl 2)', role: 'rear', color: PART_COLORS.rear,
          pullDir: [0, -1, 0], printFlip: true,
          makeRegion: (w, sc) => {
            const r = boxClip(w, sc, m.minX - 10, m.maxX + 10, m.minY - 10, -1.65 * mmPerM, m.minZ - 10, m.maxZ + 10);
            const excl = sc.track(corridorBox(w, sc).add(doorBox(w, sc)));
            return sc.track(r.subtract(excl));
          },
        },
        {
          id: 'chodba-jadro', label: 'Jádro bočního vchodu (díl 3)', role: 'core', color: PART_COLORS.core,
          pullDir: [1, 0, 0], printFlip: false,
          makeRegion: corridorBox,
        },
        {
          id: 'vchod-vlozka', label: 'Vložka vchodového výklenku (díl 4)', role: 'core', color: 0xd99252,
          pullDir: [0, -1, 0],
          lPath: { dir1: [0, -1, 0], dist1Mm: 5.5, dir2: [1, 0, 0], labelCz: 'dozadu -Y (5,5 mm) → doprava +X' },
          printFlip: false,
          makeRegion: doorBox,
        },
        {
          id: 'celni-leva', label: 'Levá čelní stěna (díl 5)', role: 'left', color: PART_COLORS.left,
          pullDir: dirL, printFlip: true,
          makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, 0, m.minY - 10, m.maxY + 10, m.minZ - 10, m.maxZ + 10),
        },
        {
          id: 'celni-prava', label: 'Pravá čelní stěna (díl 6)', role: 'right', color: PART_COLORS.right,
          pullDir: dirR, printFlip: true,
          makeRegion: () => null,
        },
      ],
    };
  }

  // 10. TO Pěchotní srub (oboustranný / levostranný / pravostranný):
  //     Roof Cap (+Z) + Front (+Y) + Rear (-Y) + Left/Right Flanks (±X) + Removable Shallowed Ditch Cores (+Z -> ±X)!
  if (eng === 'to-srub') {
    const c = spec.coords || {};
    const d = spec.dimsM || {};
    const zRoof = (d.hTotal - 0.22) * mmPerM; // below krakorec top chamfer (hTotal - 0.20 m) & roof bells!
    const yFront = (c.yEarBevel || -1.25) * mmPerM;
    const yRear = (c.yFlankRear || -9.85) * mmPerM;
    const zDitchTop = Math.min((d.hKorpus || 2.40) - 0.70, (d.ditchRim || 0.10) + 1.15) * mmPerM;
    const ditchLip = 0.44;
    const liftMm = Math.round(((d.ditchRim - Math.max(d.zCut, d.ditchRim - 0.42)) + 0.15) * mmPerM);

    const pieces = [
      {
        id: 'stropni-viko', label: 'Víko stropnice se zvony — základna (díl 1)', role: 'roof', color: PART_COLORS.roof,
        pullDir: [0, 0, 1], printFlip: true, roofSplitZ: zRoof,
        makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, m.maxX + 10, m.minY - 10, m.maxY + 10, zRoof, m.maxZ + 10),
      },
      {
        id: 'celni', label: 'Čelní stěna (díl 2)', role: 'front', color: PART_COLORS.front,
        pullDir: [0, 1, 0], printFlip: true,
        makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, m.maxX + 10, yFront, m.maxY + 10, m.minZ - 10, m.maxZ + 10),
      },
      {
        id: 'zadni', label: 'Zadní vchodová stěna (díl 3)', role: 'rear', color: PART_COLORS.rear,
        pullDir: [0, -1, 0], printFlip: true,
        makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, m.maxX + 10, m.minY - 10, yRear, m.minZ - 10, m.maxZ + 10),
      },
    ];

    const zPitBot = Math.max(m.minZ - 10, ((d.zCut != null ? d.zCut : -0.35) - 0.05) * mmPerM);
    const leftPitBox = (w, sc) => boxClip(
      w, sc,
      (c.xLeftFlank - d.ditchW + ditchLip - 0.02) * mmPerM,
      (c.xLeftFlank + 0.02) * mmPerM,
      (c.yFlankRear - 0.02) * mmPerM,
      (c.yEarBack + 0.02) * mmPerM,
      zPitBot,
      zDitchTop
    );
    const rightPitBox = (w, sc) => boxClip(
      w, sc,
      (c.xRightFlank - 0.02) * mmPerM,
      (c.xRightFlank + d.ditchW - ditchLip + 0.02) * mmPerM,
      (c.yFlankRear - 0.02) * mmPerM,
      (c.yEarBack + 0.02) * mmPerM,
      zPitBot,
      zDitchTop
    );

    pieces.push({
      id: 'levy-bok', label: `Levá boční stěna (díl ${pieces.length + 1})`, role: 'left', color: PART_COLORS.left,
      pullDir: [-1, 0, 0], printFlip: true,
      makeRegion: (w, sc) => {
        const half = boxClip(w, sc, m.minX - 10, 0, m.minY - 10, m.maxY + 10, m.minZ - 10, m.maxZ + 10);
        if (!spec.hasLeft) return half;
        return sc.track(half.subtract(leftPitBox(w, sc)));
      },
    });
    pieces.push({
      id: 'pravy-bok', label: `Pravá boční stěna (díl ${pieces.length + 1})`, role: 'right', color: PART_COLORS.right,
      pullDir: [1, 0, 0], printFlip: true,
      makeRegion: (w, sc) => {
        const half = boxClip(w, sc, 0, m.maxX + 10, m.minY - 10, m.maxY + 10, m.minZ - 10, m.maxZ + 10);
        if (!spec.hasRight) return half;
        return sc.track(half.subtract(rightPitBox(w, sc)));
      },
    });
    if (spec.hasLeft) {
      pieces.push({
        id: 'prikop-levy', label: `Jádro levého diamantového příkopu (díl ${pieces.length + 1})`, role: 'core', color: PART_COLORS.core,
        pullDir: [-1, 0, 0],
        lPath: { dir1: [0, 0, 1], dist1Mm: liftMm, dir2: [-1, 0, 0], labelCz: `nahoru +Z (${liftMm} mm) → doleva -X` },
        printFlip: false,
        makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, 0, m.minY - 10, m.maxY + 10, m.minZ - 10, m.maxZ + 10),
      });
    }
    if (spec.hasRight) {
      pieces.push({
        id: 'prikop-pravy', label: `Jádro pravého diamantového příkopu (díl ${pieces.length + 1})`, role: 'core', color: 0xd99252,
        pullDir: [1, 0, 0],
        lPath: { dir1: [0, 0, 1], dist1Mm: liftMm, dir2: [1, 0, 0], labelCz: `nahoru +Z (${liftMm} mm) → doprava +X` },
        printFlip: false,
        makeRegion: () => null,
      });
    }
    return {
      strategyId: `srub-${pieces.length}pc`,
      strategyLabel: `${pieces.length}dílná rozebíratelná (Víko + 4 stěny + ${(spec.hasLeft ? 1 : 0) + (spec.hasRight ? 1 : 0)}× jádro příkopu)`,
      splitAxis: 'x', splitVal: 0, isMultiPiece: true, pieces,
    };
  }

  // 11. TO Tvrz objects:
  if (eng === 'to-tvrz') {
    // 11a. TO Zvon (beton & odlitek): 4 Cartesian quadrants pulled along exact slit-pair azimuths (±26°, ±137°)!
    if (spec.tvrzObject === 'zvon') {
      return {
        strategyId: '4pc-zvon-quad',
        strategyLabel: '4dílná radiální (4 kvadranty přesně na průzory zvonu)',
        splitAxis: 'x', splitVal: 0, isMultiPiece: true,
        pieces: [
          {
            id: 'kvadrant-sv', label: 'Přední pravý kvadrant zvonu (díl 1)', role: 'front', color: PART_COLORS.front,
            pullDir: normalize3([0.88, 0.48, 0]), printFlip: true,
            makeRegion: (w, sc) => boxClip(w, sc, 0, m.maxX + 10, 0, m.maxY + 10, m.minZ - 10, m.maxZ + 10),
          },
          {
            id: 'kvadrant-sz', label: 'Přední levý kvadrant zvonu (díl 2)', role: 'left', color: PART_COLORS.left,
            pullDir: normalize3([-0.88, 0.48, 0]), printFlip: true,
            makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, 0, 0, m.maxY + 10, m.minZ - 10, m.maxZ + 10),
          },
          {
            id: 'kvadrant-jz', label: 'Zadní levý kvadrant zvonu (díl 3)', role: 'rear', color: PART_COLORS.rear,
            pullDir: normalize3([-0.73, -0.68, 0]), printFlip: true,
            makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, 0, m.minY - 10, 0, m.minZ - 10, m.maxZ + 10),
          },
          {
            id: 'kvadrant-jv', label: 'Zadní pravý kvadrant zvonu (díl 4)', role: 'right', color: PART_COLORS.right,
            pullDir: normalize3([0.73, -0.68, 0]), printFlip: true,
            makeRegion: () => null,
          },
        ],
      };
    }

    // 11b. TO Vez RO: Lower octagon (-X/+X) + Upper Turret split (-Y / +Y for twin horizontal barrels!)
    if (spec.tvrzObject === 'vez-ro') {
      const zRoof = ((spec.dimsM && spec.dimsM.hTotal) || 7.50) * mmPerM - 0.5;
      const yTurret = ((spec.coords && spec.coords.wellY) || -6.80) * mmPerM;
      return {
        strategyId: '4pc-vez-ro',
        strategyLabel: '4dílná rozebíratelná (2× korpus + 2× dělená věž RO)',
        splitAxis: 'x', splitVal: 0, isMultiPiece: true,
        pieces: [
          {
            id: 'vez-predni', label: 'Víko věže RO — přední s hlavněmi (díl 1)', role: 'front', color: PART_COLORS.front,
            pullDir: [0, 1, 0], printFlip: true,
            makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, m.maxX + 10, yTurret, m.maxY + 10, zRoof, m.maxZ + 10),
          },
          {
            id: 'vez-zadni', label: 'Víko věže RO — zadní se zvonem (díl 2)', role: 'roof', color: PART_COLORS.roof,
            pullDir: [0, 0, 1], printFlip: true,
            makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, m.maxX + 10, m.minY - 10, yTurret, zRoof, m.maxZ + 10),
          },
          {
            id: 'korpus-levy', label: 'Korpus — levá polovina (díl 3)', role: 'left', color: PART_COLORS.left,
            pullDir: [-1, 0, 0], printFlip: true,
            makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, 0, m.minY - 10, m.maxY + 10, m.minZ - 10, m.maxZ + 10),
          },
          {
            id: 'korpus-pravy', label: 'Korpus — pravá polovina (díl 4)', role: 'right', color: PART_COLORS.right,
            pullDir: [1, 0, 0], printFlip: true,
            makeRegion: () => null,
          },
        ],
      };
    }

    // 11c. TO Vchodovy: Convex 8-gon with +Y portals & protruding retaining wing walls -> 5 pieces
    if (spec.tvrzObject === 'vchodovy') {
      const zRoof = ((spec.dimsM && spec.dimsM.hTotal) || 7.30) * mmPerM - 1.0;
      const midY = (b.minY + b.maxY) * 0.5;
      const xWingIn = (((spec.coords && spec.coords.halfW) || 13.2) - 1.85) * mmPerM;
      return {
        strategyId: '5pc-vchodovy',
        strategyLabel: '5dílná rozebíratelná (Víko se zvony + Zadní + Čelní portál + 2× bok)',
        splitAxis: 'y', splitVal: midY, isMultiPiece: true,
        pieces: [
          {
            id: 'stropni-viko', label: 'Víko stropnice se zvony (díl 1)', role: 'roof', color: PART_COLORS.roof,
            pullDir: [0, 0, 1], printFlip: true, roofSplitZ: zRoof,
            makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, m.maxX + 10, m.minY - 10, m.maxY + 10, zRoof, m.maxZ + 10),
          },
          {
            id: 'zadni', label: 'Zadní polovina (díl 2)', role: 'rear', color: PART_COLORS.rear,
            pullDir: [0, -1, 0], printFlip: true,
            makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, m.maxX + 10, m.minY - 10, midY, m.minZ - 10, m.maxZ + 10),
          },
          {
            id: 'celni', label: 'Čelní portál mezi křídly (díl 3)', role: 'front', color: PART_COLORS.front,
            pullDir: [0, 1, 0], printFlip: true,
            makeRegion: (w, sc) => boxClip(w, sc, -xWingIn, xWingIn, midY, m.maxY + 10, m.minZ - 10, m.maxZ + 10),
          },
          {
            id: 'leva', label: 'Levý bok s křídlovou zdí (díl 4)', role: 'left', color: PART_COLORS.left,
            pullDir: [-1, 0, 0], printFlip: true,
            makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, 0, midY, m.maxY + 10, m.minZ - 10, m.maxZ + 10),
          },
          {
            id: 'prava', label: 'Pravý bok s křídlovou zdí (díl 5)', role: 'right', color: PART_COLORS.right,
            pullDir: [1, 0, 0], printFlip: true,
            makeRegion: () => null,
          },
        ],
      };
    }

    // 11d. TO Del-srub: Sawtooth front (+Y clears sawtooth bays) + right flank (+X) + shallowed front diamond ditch
    if (spec.tvrzObject === 'del-srub') {
      const zRoof = ((spec.dimsM && spec.dimsM.hTotal) || 7.90) * mmPerM - 5.0;
      const yMid = -6.0 * mmPerM;
      const zDitchTop = 2.60 * mmPerM;
      // Front diamond ditch pit sits strictly inside Y in [-1.62, +2.20], X in [-4.5, +14.8], above shallowed ditch floor
      const pitBox = (w, sc) => boxClip(w, sc, -4.5 * mmPerM, 14.8 * mmPerM, -1.62 * mmPerM, 2.22 * mmPerM, Math.max(m.minZ - 10, 0.90 * mmPerM), zDitchTop);
      return {
        strategyId: '6pc-del-srub',
        strategyLabel: '6dílná rozebíratelná (Víko + Zadní + Levá + Pravá + Čelní + Jádro příkopu)',
        splitAxis: 'y', splitVal: yMid, isMultiPiece: true,
        pieces: [
          {
            id: 'stropni-viko', label: 'Víko stropnice se zvony (díl 1)', role: 'roof', color: PART_COLORS.roof,
            pullDir: [0, 0, 1], printFlip: true, roofSplitZ: zRoof,
            makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, m.maxX + 10, m.minY - 10, m.maxY + 10, zRoof, m.maxZ + 10),
          },
          {
            id: 'zadni', label: 'Zadní stěna (díl 2)', role: 'rear', color: PART_COLORS.rear,
            pullDir: [0, -1, 0], printFlip: true,
            makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, m.maxX + 10, m.minY - 10, yMid, m.minZ - 10, m.maxZ + 10),
          },
          {
            id: 'celni-leva', label: 'Levá čelní stěna (díl 3)', role: 'left', color: PART_COLORS.left,
            pullDir: [-1, 0, 0], printFlip: true,
            makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, -4.5 * mmPerM, yMid, m.maxY + 10, m.minZ - 10, m.maxZ + 10),
          },
          {
            id: 'celni-prava', label: 'Pravá boční stěna (díl 4)', role: 'right', color: PART_COLORS.right,
            pullDir: [1, 0, 0], printFlip: true,
            makeRegion: (w, sc) => boxClip(w, sc, 14.8 * mmPerM, m.maxX + 10, yMid, m.maxY + 10, m.minZ - 10, m.maxZ + 10),
          },
          {
            id: 'celni-pilova', label: 'Čelní pilová stěna s krakorcem (díl 5)', role: 'front', color: PART_COLORS.front,
            pullDir: [0, 1, 0], printFlip: true,
            makeRegion: (w, sc) => {
              const reg = boxClip(w, sc, -4.5 * mmPerM, 14.8 * mmPerM, yMid, m.maxY + 10, m.minZ - 10, m.maxZ + 10);
              return sc.track(reg.subtract(pitBox(w, sc)));
            },
          },
          {
            id: 'prikop-celni', label: 'Jádro čelního diamantového příkopu (díl 6)', role: 'core', color: PART_COLORS.core,
            pullDir: [0, 1, 0],
            lPath: { dir1: [0, 0, 1], dist1Mm: 28, dir2: [0, 1, 0], labelCz: 'nahoru +Z (28 mm) → dopředu +Y' },
            printFlip: false,
            makeRegion: () => null,
          },
        ],
      };
    }
  }

  // 11e. Atyp A-160X (2-story Vranov): Roof + Front (+Y) + Rear (-Y) + Left (along fL) + Right (along fR)
  if (spec.atypType === 'A-160X') {
    const d = spec.dimsM || {};
    const zRoof = ((d.hTotal || 4.79) - (d.rRoof || 0.18) - 0.05) * mmPerM;
    const fL = embrsMm[0] ? normalize3([embrsMm[0].fireDir[0], embrsMm[0].fireDir[1], 0]) : normalize3([-0.985, 0.174, 0]);
    const fR = embrsMm[1] ? normalize3([embrsMm[1].fireDir[0], embrsMm[1].fireDir[1], 0]) : normalize3([0.985, 0.174, 0]);
    return {
      strategyId: '5pc-a160x',
      strategyLabel: '5dílná rozebíratelná (Víko + Čelní + Zadní + 2× šikmé Křídlo)',
      splitAxis: 'x', splitVal: 0, isMultiPiece: true,
      pieces: [
        {
          id: 'stropni-viko', label: 'Víko stropnice — základna (díl 1)', role: 'roof', color: PART_COLORS.roof,
          pullDir: [0, 0, 1], printFlip: true, roofSplitZ: zRoof,
          makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, m.maxX + 10, m.minY - 10, m.maxY + 10, zRoof, m.maxZ + 10),
        },
        {
          id: 'celni', label: 'Čelní stěna (díl 2)', role: 'front', color: PART_COLORS.front,
          pullDir: [0, 1, 0], printFlip: true,
          makeRegion: (w, sc) => boxClip(w, sc, -3.22 * mmPerM, 3.22 * mmPerM, -0.12 * mmPerM, m.maxY + 10, m.minZ - 10, m.maxZ + 10),
        },
        {
          id: 'zadni', label: 'Zadní stěna (díl 3)', role: 'rear', color: PART_COLORS.rear,
          pullDir: [0, -1, 0], printFlip: true,
          makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, m.maxX + 10, m.minY - 10, -2.35 * mmPerM, m.minZ - 10, m.maxZ + 10),
        },
        {
          id: 'leva', label: 'Levé křídlo (díl 4)', role: 'left', color: PART_COLORS.left,
          pullDir: [-1, 0, 0], printFlip: true,
          makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, 0, m.minY - 10, m.maxY + 10, m.minZ - 10, m.maxZ + 10),
        },
        {
          id: 'prava', label: 'Pravé křídlo (díl 5)', role: 'right', color: PART_COLORS.right,
          pullDir: [1, 0, 0], printFlip: true,
          makeRegion: () => null,
        },
      ],
    };
  }

  // 11f. Atyp Brno-1-31: Sloped roof (+gutter) + open-top rear stairwell (+Z) + tapered body (Rear -Y, Left -X, Right +X, Front +Y)
  if (spec.atypType === 'Brno-1-31') {
    const zRoof = 2.02 * mmPerM;
    const stairwellBox = (w, sc) => boxClip(w, sc, 0.21 * mmPerM, 0.99 * mmPerM, -3.56 * mmPerM, -2.69 * mmPerM, 0.28 * mmPerM, zRoof + 1);
    return {
      strategyId: '6pc-brno131',
      strategyLabel: '6dílná rozebíratelná (Víko + Šachta vchodu + Zadní + Čelní + 2× Bok)',
      splitAxis: 'x', splitVal: 0, isMultiPiece: true,
      pieces: [
        {
          id: 'stropni-viko', label: 'Víko stropnice (díl 1)', role: 'roof', color: PART_COLORS.roof,
          pullDir: [0, 0, 1], printFlip: true, roofSplitZ: zRoof,
          makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, m.maxX + 10, m.minY - 10, m.maxY + 10, zRoof, m.maxZ + 10),
        },
        {
          id: 'sachta-jadro', label: 'Jádro vstupní šachty (díl 2)', role: 'core', color: PART_COLORS.core,
          pullDir: [0, 0, 1], printFlip: false,
          makeRegion: stairwellBox,
        },
        {
          id: 'zadni', label: 'Zadní stěna (díl 3)', role: 'rear', color: PART_COLORS.rear,
          pullDir: [0, -1, 0], printFlip: true,
          makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, m.maxX + 10, m.minY - 10, -2.72 * mmPerM, m.minZ - 10, m.maxZ + 10),
        },
        {
          id: 'celni', label: 'Čelní stěna se střílnou (díl 4)', role: 'front', color: PART_COLORS.front,
          pullDir: [0, 1, 0], printFlip: true,
          makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, m.maxX + 10, -0.55 * mmPerM, m.maxY + 10, m.minZ - 10, m.maxZ + 10),
        },
        {
          id: 'leva', label: 'Levá boční stěna (díl 5)', role: 'left', color: PART_COLORS.left,
          pullDir: [-1, 0, 0], printFlip: true,
          makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, 0, m.minY - 10, m.maxY + 10, m.minZ - 10, m.maxZ + 10),
        },
        {
          id: 'prava', label: 'Pravá boční stěna (díl 6)', role: 'right', color: PART_COLORS.right,
          pullDir: [1, 0, 0], printFlip: true,
          makeRegion: () => null,
        },
      ],
    };
  }

  // 12. TO Konkretni (all 11 historical TO objects) + fallback for any future complex engine:
  const hTotalM = (spec.dimsM && (spec.dimsM.hRoofBase || spec.dimsM.hTotal)) || (b.maxZ / mmPerM - 1.0);
  const zRoof = (hTotalM - 0.24) * mmPerM;
  const ySpan = b.maxY - b.minY;
  const yFront = spec.toObject === 'ts-20' ? -3.20 * mmPerM
    : spec.toObject === 'stm-s33' ? -1.20 * mmPerM
    : spec.toObject === 'ks-14' ? -3.46 * mmPerM
    : spec.toObject === 'ks-15' ? -4.20 * mmPerM
    : spec.toObject === 'ts-70' ? -2.24 * mmPerM
    : spec.toObject === 'ts-71' ? -5.00 * mmPerM
    : spec.toObject === 'ts-27' ? -2.34 * mmPerM
    : spec.toObject === 'ts-28' ? -1.42 * mmPerM
    : spec.toObject === 'mjs-13a' ? -4.20 * mmPerM
    : (b.maxY - ySpan * 0.25);
  const yRear = spec.toObject === 'ts-20' ? -11.40 * mmPerM
    : spec.toObject === 'stm-s33' ? -7.20 * mmPerM
    : spec.toObject === 'ks-14' ? -11.55 * mmPerM
    : spec.toObject === 'ks-15' ? -11.40 * mmPerM
    : spec.toObject === 'ts-70' ? -10.40 * mmPerM
    : spec.toObject === 'ts-71' ? -12.55 * mmPerM
    : spec.toObject === 'ts-27' ? -8.25 * mmPerM
    : spec.toObject === 'ts-28' ? -7.55 * mmPerM
    : spec.toObject === 'mjs-13a' ? -9.20 * mmPerM
    : (b.minY + ySpan * 0.25);
  const midX = Math.abs((b.minX + b.maxX) * 0.5) < 2.0 ? 0 : (b.minX + b.maxX) * 0.5;

  if (spec.toObject === 'ts-73') {
    // T-S 73 has an oblique rear-right wing (wall normal (-0.26, -0.97) along L1-R) -> split rear cleanly!
    const xRearSplit = 4.30 * mmPerM;
    return {
      strategyId: '6pc-ts73',
      strategyLabel: '6dílná rozebíratelná (Víko + Čelní + 2× Zadní + 2× Boční)',
      splitAxis: 'x', splitVal: midX, isMultiPiece: true,
      pieces: [
        {
          id: 'stropni-viko', label: 'Víko stropnice se zvony (díl 1)', role: 'roof', color: PART_COLORS.roof,
          pullDir: [0, 0, 1], printFlip: true, roofSplitZ: zRoof,
          makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, m.maxX + 10, m.minY - 10, m.maxY + 10, zRoof, m.maxZ + 10),
        },
        {
          id: 'celni', label: 'Čelní stěna (díl 2)', role: 'front', color: PART_COLORS.front,
          pullDir: [0, 1, 0], printFlip: true,
          makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, m.maxX + 10, yFront, m.maxY + 10, m.minZ - 10, m.maxZ + 10),
        },
        {
          id: 'zadni-leva', label: 'Zadní levá stěna (díl 3)', role: 'rear', color: PART_COLORS.rear,
          pullDir: [0, -1, 0], printFlip: true,
          makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, xRearSplit, m.minY - 10, -12.20 * mmPerM, m.minZ - 10, m.maxZ + 10),
        },
        {
          id: 'zadni-prava', label: 'Zadní pravá šikmá stěna (díl 4)', role: 'rear', color: 0x7b8ec4,
          pullDir: normalize3([-0.26, -0.97, 0]), printFlip: true,
          makeRegion: (w, sc) => boxClip(w, sc, xRearSplit, 11.20 * mmPerM, m.minY - 10, -12.60 * mmPerM, m.minZ - 10, m.maxZ + 10),
        },
        {
          id: 'leva', label: 'Levá boční stěna (díl 5)', role: 'left', color: PART_COLORS.left,
          pullDir: [-1, 0, 0], printFlip: true,
          makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, midX, m.minY - 10, m.maxY + 10, m.minZ - 10, m.maxZ + 10),
        },
        {
          id: 'prava', label: 'Pravá boční stěna (díl 6)', role: 'right', color: PART_COLORS.right,
          pullDir: [1, 0, 0], printFlip: true,
          makeRegion: () => null,
        },
      ],
    };
  }

  if (spec.toObject === 'mjs-13a') {
    // MJ-S 13a: straight +Y front krakorec (Z >= 3.38) + straight +Y front ditch apron (Z <= 0.46) + oblique sawtooth wall!
    const zKrak = 3.38 * mmPerM;
    const zDitch = 0.46 * mmPerM;
    return {
      strategyId: '7pc-mjs13a',
      strategyLabel: '7dílná rozebíratelná (Víko + Zadní + 2× Bok + Krakorec + Příkop + Pilová stěna)',
      splitAxis: 'x', splitVal: midX, isMultiPiece: true,
      pieces: [
        {
          id: 'stropni-viko', label: 'Víko stropnice se zvony (díl 1)', role: 'roof', color: PART_COLORS.roof,
          pullDir: [0, 0, 1], printFlip: true, roofSplitZ: zRoof,
          makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, m.maxX + 10, m.minY - 10, m.maxY + 10, zRoof, m.maxZ + 10),
        },
        {
          id: 'zadni', label: 'Zadní vchodová stěna (díl 2)', role: 'rear', color: PART_COLORS.rear,
          pullDir: [0, -1, 0], printFlip: true,
          makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, m.maxX + 10, m.minY - 10, -9.20 * mmPerM, m.minZ - 10, m.maxZ + 10),
        },
        {
          id: 'leva', label: 'Levá boční stěna (díl 3)', role: 'left', color: PART_COLORS.left,
          pullDir: [-1, 0, 0], printFlip: true,
          makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, -11.5 * mmPerM, -9.20 * mmPerM, m.maxY + 10, m.minZ - 10, m.maxZ + 10),
        },
        {
          id: 'prava', label: 'Pravá boční stěna (díl 4)', role: 'right', color: PART_COLORS.right,
          pullDir: [1, 0, 0], printFlip: true,
          makeRegion: (w, sc) => boxClip(w, sc, 12.5 * mmPerM, m.maxX + 10, -9.20 * mmPerM, m.maxY + 10, m.minZ - 10, m.maxZ + 10),
        },
        {
          id: 'celni-krakorec', label: 'Čelní krakorec (díl 5)', role: 'front', color: 0x5ea8a0,
          pullDir: [0, 1, 0], printFlip: true,
          makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, m.maxX + 10, -9.20 * mmPerM, m.maxY + 10, zKrak, m.maxZ + 10),
        },
        {
          id: 'celni-prikop', label: 'Čelní práh příkopu (díl 6)', role: 'core', color: PART_COLORS.core,
          pullDir: [0, 1, 0], printFlip: true,
          makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, m.maxX + 10, -9.20 * mmPerM, m.maxY + 10, m.minZ - 10, zDitch),
        },
        {
          id: 'celni-pila', label: 'Čelní pilová stěna — šikmý tah (díl 7)', role: 'front', color: PART_COLORS.front,
          pullDir: normalize3([-0.45, 0.89, 0]), printFlip: true,
          makeRegion: () => null,
        },
      ],
    };
  }

  if (spec.toObject === 'ks-14' || spec.toObject === 'ks-15') {
    const is14 = spec.toObject === 'ks-14';
    const xRearL = is14 ? -8.80 * mmPerM : -4.40 * mmPerM;
    const xRearR = is14 ? 2.80 * mmPerM : 4.40 * mmPerM;
    const yRearUse = is14 ? -11.50 * mmPerM : -11.35 * mmPerM;
    const pieces = [
      {
        id: 'stropni-viko', label: 'Víko stropnice se zvony (díl 1)', role: 'roof', color: PART_COLORS.roof,
        pullDir: [0, 0, 1], printFlip: true, roofSplitZ: zRoof,
        makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, m.maxX + 10, m.minY - 10, m.maxY + 10, zRoof, m.maxZ + 10),
      },
      {
        id: 'celni', label: 'Čelní stěna (díl 2)', role: 'front', color: PART_COLORS.front,
        pullDir: [0, 1, 0], printFlip: true,
        makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, m.maxX + 10, yFront, m.maxY + 10, m.minZ - 10, m.maxZ + 10),
      },
      {
        id: 'zadni', label: 'Zadní vchodová stěna (díl 3)', role: 'rear', color: PART_COLORS.rear,
        pullDir: [0, -1, 0], printFlip: true,
        makeRegion: (w, sc) => boxClip(w, sc, xRearL, xRearR, m.minY - 10, yRearUse, m.minZ - 10, m.maxZ + 10),
      },
    ];
    if (is14) {
      pieces.push(
        {
          id: 'leva-ucho', label: 'Levé oblé ucho (díl 4)', role: 'left', color: PART_COLORS.left,
          pullDir: [-1, 0, 0], printFlip: true,
          makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, -12.75 * mmPerM, m.minY - 10, m.maxY + 10, m.minZ - 10, m.maxZ + 10),
        },
        {
          id: 'leva-prikop', label: 'Levá boční stěna s příkopem (díl 5)', role: 'left', color: 0x5c9b88,
          pullDir: [-1, 0, 0], printFlip: true,
          makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, midX, m.minY - 10, -6.48 * mmPerM, m.minZ - 10, m.maxZ + 10),
        },
        {
          id: 'leva-ucho-zad', label: 'Zadní bok levého ucha (díl 6)', role: 'rear', color: 0x8ea3d6,
          pullDir: [0, -1, 0], printFlip: true,
          makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, midX, -6.48 * mmPerM, m.maxY + 10, m.minZ - 10, m.maxZ + 10),
        },
        {
          id: 'prava-ucho', label: 'Pravé oblé ucho (díl 7)', role: 'right', color: PART_COLORS.right,
          pullDir: [1, 0, 0], printFlip: true,
          makeRegion: (w, sc) => boxClip(w, sc, 10.75 * mmPerM, m.maxX + 10, m.minY - 10, m.maxY + 10, m.minZ - 10, m.maxZ + 10),
        },
        {
          id: 'prava-prikop', label: 'Pravá zadní šikmá stěna s příkopem (díl 8)', role: 'right', color: 0x6aa3c4,
          pullDir: normalize3([0.52, -0.854, 0]), printFlip: true,
          makeRegion: () => null,
        }
      );
    } else {
      pieces.push(
        {
          id: 'leva-ucho', label: 'Levé oblé ucho (díl 4)', role: 'left', color: PART_COLORS.left,
          pullDir: [-1, 0, 0], printFlip: true,
          makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, -12.55 * mmPerM, m.minY - 10, m.maxY + 10, m.minZ - 10, m.maxZ + 10),
        },
        {
          id: 'leva-prikop', label: 'Levá boční stěna s příkopem (díl 5)', role: 'left', color: 0x5c9b88,
          pullDir: normalize3([-0.84, -0.54, 0]), printFlip: true,
          makeRegion: (w, sc) => boxClip(w, sc, -12.55 * mmPerM, midX, m.minY - 10, m.maxY + 10, m.minZ - 10, m.maxZ + 10),
        },
        {
          id: 'prava-ucho', label: 'Pravé oblé ucho (díl 6)', role: 'right', color: PART_COLORS.right,
          pullDir: [1, 0, 0], printFlip: true,
          makeRegion: (w, sc) => boxClip(w, sc, 12.55 * mmPerM, m.maxX + 10, m.minY - 10, m.maxY + 10, m.minZ - 10, m.maxZ + 10),
        },
        {
          id: 'prava-prikop', label: 'Pravá boční stěna s příkopem (díl 7)', role: 'right', color: 0x6aa3c4,
          pullDir: normalize3([0.84, -0.54, 0]), printFlip: true,
          makeRegion: () => null,
        }
      );
    }
    return {
      strategyId: `${pieces.length}pc-${spec.toObject}`,
      strategyLabel: `${pieces.length}dílná rozebíratelná (Víko + Čelní + Zadní + 2× Ucho + 2× Příkop)`,
      splitAxis: 'x', splitVal: midX, isMultiPiece: true, pieces,
    };
  }

  if (spec.toObject === 'ts-27') {
    // T-S 27: circular left/right ears + left (-X) & right-rear ([0.70,-0.71]) angled ditches + recessed rear porch
    return {
      strategyId: '6pc-ts27',
      strategyLabel: '6dílná rozebíratelná (Víko + Čelní + Zadní + Levá + Pravé ucho + Pravý příkop)',
      splitAxis: 'x', splitVal: midX, isMultiPiece: true,
      pieces: [
        {
          id: 'stropni-viko', label: 'Víko stropnice se zvony (díl 1)', role: 'roof', color: PART_COLORS.roof,
          pullDir: [0, 0, 1], printFlip: true, roofSplitZ: zRoof,
          makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, m.maxX + 10, m.minY - 10, m.maxY + 10, zRoof, m.maxZ + 10),
        },
        {
          id: 'celni', label: 'Čelní stěna (díl 2)', role: 'front', color: PART_COLORS.front,
          pullDir: [0, 1, 0], printFlip: true,
          makeRegion: (w, sc) => {
            const cL = boxClip(w, sc, m.minX - 10, 4.10 * mmPerM, -1.94 * mmPerM, m.maxY + 10, m.minZ - 10, m.maxZ + 10);
            const cR = boxClip(w, sc, 4.05 * mmPerM, m.maxX + 10, -7.98 * mmPerM, m.maxY + 10, m.minZ - 10, m.maxZ + 10);
            return sc.track(cL.add(cR));
          },
        },
        {
          id: 'zadni', label: 'Zadní vchodová stěna (díl 3)', role: 'rear', color: PART_COLORS.rear,
          pullDir: [0, -1, 0], printFlip: true,
          makeRegion: (w, sc) => boxClip(w, sc, -6.65 * mmPerM, 3.42 * mmPerM, m.minY - 10, -7.24 * mmPerM, m.minZ - 10, m.maxZ + 10),
        },
        {
          id: 'leva', label: 'Levá boční stěna s příkopem (díl 4)', role: 'left', color: PART_COLORS.left,
          pullDir: [-1, 0, 0], printFlip: true,
          makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, 0, m.minY - 10, m.maxY + 10, m.minZ - 10, m.maxZ + 10),
        },
        {
          id: 'prava-ucho', label: 'Pravé oblé ucho (díl 5)', role: 'right', color: PART_COLORS.right,
          pullDir: [1, 0, 0], printFlip: true,
          makeRegion: (w, sc) => boxClip(w, sc, 10.28 * mmPerM, m.maxX + 10, m.minY - 10, m.maxY + 10, m.minZ - 10, m.maxZ + 10),
        },
        {
          id: 'prava-prikop', label: 'Pravá zadní šikmá stěna s příkopem (díl 6)', role: 'right', color: 0x6aa3c4,
          pullDir: normalize3([0.709, -0.705, 0]), printFlip: true,
          makeRegion: () => null,
        },
      ],
    };
  }

  if (spec.toObject === 'ts-28') {
    // T-S 28 (geometrie dle přesného STL 12/2026): oblé uši se zvony vpředu, zapuštěné střílny M s jámami,
    // zapuštěný týlový výklenek vchodu E mezi křídly (zadní díl pokrývá všechny týlové stěny se sklonem −Y)
    return {
      strategyId: '5pc-ts28',
      strategyLabel: '5dílná rozebíratelná (Víko + Čelní + Zadní + Levá + Pravá)',
      splitAxis: 'x', splitVal: midX, isMultiPiece: true,
      pieces: [
        {
          id: 'stropni-viko', label: 'Víko stropnice se zvony (díl 1)', role: 'roof', color: PART_COLORS.roof,
          pullDir: [0, 0, 1], printFlip: true, roofSplitZ: zRoof,
          makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, m.maxX + 10, m.minY - 10, m.maxY + 10, zRoof, m.maxZ + 10),
        },
        {
          id: 'celni', label: 'Čelní stěna (díl 2)', role: 'front', color: PART_COLORS.front,
          pullDir: [0, 1, 0], printFlip: true,
          makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, m.maxX + 10, -1.42 * mmPerM, m.maxY + 10, m.minZ - 10, m.maxZ + 10),
        },
        {
          id: 'zadni', label: 'Zadní vchodová stěna (díl 3)', role: 'rear', color: PART_COLORS.rear,
          pullDir: [0, -1, 0], printFlip: true,
          makeRegion: (w, sc) => boxClip(w, sc, -4.95 * mmPerM, 3.30 * mmPerM, m.minY - 10, -7.50 * mmPerM, m.minZ - 10, m.maxZ + 10),
        },
        {
          id: 'leva', label: 'Levá boční stěna s příkopem (díl 4)', role: 'left', color: PART_COLORS.left,
          pullDir: [-1, 0, 0], printFlip: true,
          makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, 0, m.minY - 10, m.maxY + 10, m.minZ - 10, m.maxZ + 10),
        },
        {
          id: 'prava', label: 'Pravá boční stěna s příkopem (díl 5)', role: 'right', color: PART_COLORS.right,
          pullDir: [1, 0, 0], printFlip: true,
          makeRegion: () => null,
        },
      ],
    };
  }

  if (spec.toObject === 'ts-71') {
    // T-S 71: rear krakorec (-Y) + circular rear bastion split in X after flanks!
    return {
      strategyId: '7pc-ts71',
      strategyLabel: '7dílná rozebíratelná (Víko + Čelní + 2× Bok + Krakorec + 2× Zadní bašta)',
      splitAxis: 'x', splitVal: midX, isMultiPiece: true,
      pieces: [
        {
          id: 'stropni-viko', label: 'Víko stropnice se zvony (díl 1)', role: 'roof', color: PART_COLORS.roof,
          pullDir: [0, 0, 1], printFlip: true, roofSplitZ: zRoof,
          makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, m.maxX + 10, m.minY - 10, m.maxY + 10, zRoof, m.maxZ + 10),
        },
        {
          id: 'celni', label: 'Čelní stěna (díl 2)', role: 'front', color: PART_COLORS.front,
          pullDir: [0, 1, 0], printFlip: true,
          makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, m.maxX + 10, yFront, m.maxY + 10, m.minZ - 10, m.maxZ + 10),
        },
        {
          id: 'zadni-krakorec', label: 'Zadní krakorec (díl 3)', role: 'rear', color: 0x90a3d4,
          pullDir: [0, -1, 0], printFlip: true,
          makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, -2.85 * mmPerM, m.minY - 10, -12.55 * mmPerM, m.minZ - 10, m.maxZ + 10),
        },
        {
          id: 'leva', label: 'Levá boční stěna (díl 4)', role: 'left', color: PART_COLORS.left,
          pullDir: [-1, 0, 0], printFlip: true,
          makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, -0.40 * mmPerM, -12.55 * mmPerM, yFront, m.minZ - 10, m.maxZ + 10),
        },
        {
          id: 'prava', label: 'Pravá boční stěna (díl 5)', role: 'right', color: PART_COLORS.right,
          pullDir: [1, 0, 0], printFlip: true,
          makeRegion: (w, sc) => boxClip(w, sc, -0.40 * mmPerM, m.maxX + 10, -13.15 * mmPerM, yFront, m.minZ - 10, m.maxZ + 10),
        },
        {
          id: 'zadni-leva', label: 'Zadní levá stěna bašty (díl 6)', role: 'rear', color: PART_COLORS.rear,
          pullDir: normalize3([-0.35, -0.94, 0]), printFlip: true,
          makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, -0.40 * mmPerM, m.minY - 10, -12.55 * mmPerM, m.minZ - 10, m.maxZ + 10),
        },
        {
          id: 'zadni-prava', label: 'Zadní pravá stěna bašty (díl 7)', role: 'rear', color: 0x7b8ec4,
          pullDir: normalize3([0.35, -0.94, 0]), printFlip: true,
          makeRegion: () => null,
        },
      ],
    };
  }

  const kPieces = [
    {
      id: 'stropni-viko', label: 'Víko stropnice — základna (díl 1)', role: 'roof', color: PART_COLORS.roof,
      pullDir: [0, 0, 1], printFlip: true, roofSplitZ: zRoof,
      makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, m.maxX + 10, m.minY - 10, m.maxY + 10, zRoof, m.maxZ + 10),
    },
    {
      id: 'celni', label: 'Čelní stěna (díl 2)', role: 'front', color: PART_COLORS.front,
      pullDir: [0, 1, 0], printFlip: true,
      makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, m.maxX + 10, yFront, m.maxY + 10, m.minZ - 10, m.maxZ + 10),
    },
    {
      id: 'zadni', label: 'Zadní stěna (díl 3)', role: 'rear', color: PART_COLORS.rear,
      pullDir: [0, -1, 0], printFlip: true,
      makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, m.maxX + 10, m.minY - 10, yRear, m.minZ - 10, m.maxZ + 10),
    },
    {
      id: 'leva', label: 'Levá boční stěna (díl 4)', role: 'left', color: PART_COLORS.left,
      pullDir: [-1, 0, 0], printFlip: true,
      makeRegion: (w, sc) => boxClip(w, sc, m.minX - 10, midX, m.minY - 10, m.maxY + 10, m.minZ - 10, m.maxZ + 10),
    },
    {
      id: 'prava', label: 'Pravá boční stěna (díl 5)', role: 'right', color: PART_COLORS.right,
      pullDir: [1, 0, 0], printFlip: true,
      makeRegion: () => null,
    },
  ];
  return {
    strategyId: '5pc-jacket',
    strategyLabel: '5dílná rozebíratelná (Víko + 4 obvodové stěny)',
    splitAxis: 'x', splitVal: midX, isMultiPiece: true, pieces: kPieces,
  };
}

// ============================================================================
// 7. KINEMATICALLY CLEAN INTERLOCKING ALIGNMENT KEYS (ZERO LOCK GUARANTEE!)
// ============================================================================
function tryPlaceKeyBetween(wasm, scope, pieces, iA, iB, pos, axisDir, pinGuideBoxes, castMf, opts, placedPoints = null, oblique = false) {
  const wall = opts.wallMm;
  const keyRBase = oblique
    ? Math.min(1.35, Math.max(1.0, wall * 0.23))
    : Math.min(1.75, Math.max(1.1, wall * 0.28));
  const keyRTip = keyRBase * 0.72;
  const keyLen = oblique
    ? Math.min(2.4, Math.max(1.8, wall * 0.44))
    : Math.min(3.0, Math.max(2.0, wall * 0.56));
  const keyClr = opts.clearanceMm;
  const [px, py, pz] = pos;
  const pad = keyRBase + keyClr + 1.4;

  // Avoid crowding already-placed keys/rails
  if (placedPoints) {
    const minSepSq = Math.pow(keyRBase * 2 + 3.6, 2);
    for (const q of placedPoints) {
      const dx = px - q[0], dy = py - q[1], dz = pz - q[2];
      if (dx * dx + dy * dy + dz * dz < minSepSq) return false;
    }
  }

  // Keep clear of embrasure pin guide holes
  for (const gb of pinGuideBoxes) {
    if (
      px >= gb.min[0] - pad && px <= gb.max[0] + pad &&
      py >= gb.min[1] - pad && py <= gb.max[1] + pad &&
      pz >= gb.min[2] - pad && pz <= gb.max[2] + pad
    ) return false;
  }

  // Build oriented peg rooted in piece iA (-1.2..+keyLen along +axisDir into piece iB)
  // Note: when piece iA pulls along -axisDir (i.e. axisDir = -pullDir_A), the peg slides straight OUT of iB!
  const f = normalize3(axisDir);
  let u;
  if (Math.abs(f[2]) < 0.9) u = normalize3([-f[1], f[0], 0]);
  else u = [1, 0, 0];
  const v = normalize3(cross3(f, u));
  const mat = [
    u[0], u[1], u[2], 0,
    v[0], v[1], v[2], 0,
    f[0], f[1], f[2], 0,
    px, py, pz, 1,
  ];

  // Probe volumes to guarantee peg is solidly anchored in iA, socket is solidly inside iB, and 0 overlap with cast!
  const probeR = keyRBase + keyClr + (oblique ? 0.22 : 0.35);
  const rootProbe = scope.track(wasm.Manifold.cylinder(1.2, probeR, probeR, 12, false).translate([0, 0, -1.4]).transform(mat));
  const tipProbe = scope.track(wasm.Manifold.cylinder(keyLen + 0.5, probeR, probeR, 12, false).translate([0, 0, 0.2]).transform(mat));
  const rVol = rootProbe.volume();
  const tVol = tipProbe.volume();
  const inA = scope.track(rootProbe.intersect(pieces[iA].mf)).volume();
  const inB = scope.track(tipProbe.intersect(pieces[iB].mf)).volume();
  if (inA < rVol * 0.90 || inB < tVol * 0.90) return false;

  const castHitA = scope.track(rootProbe.intersect(castMf)).volume();
  const castHitB = scope.track(tipProbe.intersect(castMf)).volume();
  if (castHitA > 0.01 || castHitB > 0.01) return false;

  const pinLocal = scope.track(wasm.Manifold.cylinder(keyLen + 1.1, keyRBase, keyRTip, 18, false).translate([0, 0, -1.1]).transform(mat));
  // Extend socket generously behind seam (-1.3) so oblique pegs NEVER leave microscopic static overlap with iB!
  const sockLocal = scope.track(wasm.Manifold.cylinder(keyLen + 1.8, keyRBase + keyClr, keyRTip + keyClr, 18, false).translate([0, 0, -1.3]).transform(mat));

  // Ensure peg never collides with any OTHER still-assembled piece k > iA (k !== iB) during assembly/disassembly!
  const pinBB = pinLocal.boundingBox();
  for (let k = iA + 1; k < pieces.length; k++) {
    if (k === iB) continue;
    const kbb = pieces[k].mf.boundingBox();
    if (!aabbOverlaps(pinBB, kbb, keyLen + 1.0)) continue;
    for (const step of [0, keyLen * 0.6, keyLen * 1.2]) {
      const shifted = step > 0 ? pinLocal.translate([-f[0] * step, -f[1] * step, -f[2] * step]) : pinLocal;
      const ov = shifted.intersect(pieces[k].mf);
      const vOv = ov.volume();
      ov.delete();
      if (step > 0) shifted.delete();
      if (vOv > 0.02) return false;
    }
  }

  pieces[iA].keyAdds.push(pinLocal);
  pieces[iB].keySubs.push(sockLocal);
  if (placedPoints) placedPoints.push([px, py, pz]);
  return true;
}

/**
 * Places a 3D-printable (support-free) sliding dovetail tongue-and-groove rail across a seam
 * whose plane is parallel to piece iA's pull direction `slideDir`:
 *   - Tongue is rooted in `iA`, flaring slightly wider into `iB` (locks ±nSeam AND ±transverse!)
 *   - Matching groove in `iB` has a closed end-stop at `-slideDir` and exits freely at `+slideDir`
 *     so `iA` slides straight in during assembly and straight out during disassembly with 0.000 mm³ lock!
 */
function tryPlaceSlidingDovetailBetween(wasm, scope, pieces, iA, iB, originOnSeam, nSeamRaw, slideDirRaw, sLen, sExitExtra, pinGuideBoxes, castMf, opts, placedPoints = null) {
  const wall = opts.wallMm;
  const clr = opts.clearanceMm;
  const s = normalize3(slideDirRaw);
  // Orthogonalize seam normal against exact slide axis s so withdrawal is 100% collinear with pullDir!
  const dotNS = nSeamRaw[0] * s[0] + nSeamRaw[1] * s[1] + nSeamRaw[2] * s[2];
  const n = normalize3([nSeamRaw[0] - dotNS * s[0], nSeamRaw[1] - dotNS * s[1], nSeamRaw[2] - dotNS * s[2]]);
  const w = normalize3(cross3(n, s));

  const depth = Math.min(2.0, Math.max(1.45, wall * 0.38));
  const rootD = 1.2;
  const hwNeck = Math.min(1.2, Math.max(0.95, wall * 0.22));
  const hwTip = hwNeck + 0.42; // trapezoidal dovetail flare (~12-15° — support-free & positive lock!)
  const midPt = [
    originOnSeam[0] + s[0] * (sLen * 0.5),
    originOnSeam[1] + s[1] * (sLen * 0.5),
    originOnSeam[2] + s[2] * (sLen * 0.5),
  ];

  if (placedPoints) {
    const minSepSq = Math.pow(hwTip * 2 + 4.0, 2);
    for (const q of placedPoints) {
      const dx = midPt[0] - q[0], dy = midPt[1] - q[1], dz = midPt[2] - q[2];
      if (dx * dx + dy * dy + dz * dz < minSepSq) return false;
    }
  }

  // Local frame: X = n (into iB), Y = w (transverse), Z = s (exact withdrawal slideDir!)
  const mat = [
    n[0], n[1], n[2], 0,
    w[0], w[1], w[2], 0,
    s[0], s[1], s[2], 0,
    originOnSeam[0], originOnSeam[1], originOnSeam[2], 1,
  ];

  const extrudePoly = (pts2d, z0, z1) => {
    const cs = scope.track(new wasm.CrossSection([pts2d]));
    if (cs.area() < 0.05) return null;
    return scope.track(cs.extrude(z1 - z0).translate([0, 0, z0]).transform(mat));
  };

  // 1. Probe root in iA & groove body in iB (strict solid margin around tongue & groove!)
  const rootProbe = extrudePoly([
    [-rootD - 0.25, -(hwNeck + 0.35)],
    [-0.12, -(hwNeck + 0.35)],
    [-0.12, +(hwNeck + 0.35)],
    [-rootD - 0.25, +(hwNeck + 0.35)],
  ], 0.1, sLen - 0.1);
  const bodyProbe = extrudePoly([
    [0.12, -(hwTip + clr + 0.35)],
    [depth + clr + 0.35, -(hwTip + clr + 0.35)],
    [depth + clr + 0.35, +(hwTip + clr + 0.35)],
    [0.12, +(hwTip + clr + 0.35)],
  ], -clr - 0.25, sLen);
  if (!rootProbe || !bodyProbe) return false;

  const rVol = rootProbe.volume(), bVol = bodyProbe.volume();
  if (scope.track(rootProbe.intersect(pieces[iA].mf)).volume() < rVol * 0.90) return false;
  if (scope.track(bodyProbe.intersect(pieces[iB].mf)).volume() < bVol * 0.88) return false;

  // 2. Full groove swept cleanly past iB's exit edge along +s (extend slightly behind seam -rootD to guarantee 0.000 mm³ static overlap!)
  const grooveEnd = sLen + Math.max(2.0, sExitExtra);
  const grooveSolid = extrudePoly([
    [-rootD - 0.1, -(hwNeck + clr)],
    [0, -(hwNeck + clr)],
    [depth + clr, -(hwTip + clr)],
    [depth + clr, +(hwTip + clr)],
    [0, +(hwNeck + clr)],
    [-rootD - 0.1, +(hwNeck + clr)],
  ], -clr, grooveEnd);
  if (!grooveSolid) return false;

  // Keep clear of embrasure pin guides, cast, and all other still-assembled pieces k > iA!
  const gbb = grooveSolid.boundingBox();
  for (const gb of pinGuideBoxes) {
    if (aabbOverlaps(gbb, gb, 1.4)) return false;
  }
  if (scope.track(rootProbe.intersect(castMf)).volume() > 0.01) return false;
  if (scope.track(grooveSolid.intersect(castMf)).volume() > 0.01) return false;

  for (let k = iA + 1; k < pieces.length; k++) {
    if (k === iB) continue;
    const kbb = pieces[k].mf.boundingBox();
    if (!aabbOverlaps(gbb, kbb, 0.5)) continue;
    if (scope.track(grooveSolid.intersect(pieces[k].mf)).volume() > 0.02) return false;
  }

  // Ensure carving the open-ended groove doesn't split iB into disconnected components or punch into cast!
  const testB = pieces[iB].mf.subtract(grooveSolid);
  const bComps = testB.decompose();
  const bCompCnt = bComps.length;
  for (const c of bComps) c.delete();
  testB.delete();
  if (bCompCnt !== 1) return false;

  const tongueSolid = extrudePoly([
    [-rootD, -hwNeck],
    [0, -hwNeck],
    [depth, -hwTip],
    [depth, +hwTip],
    [0, +hwNeck],
    [-rootD, +hwNeck],
  ], 0, sLen);
  if (!tongueSolid) return false;

  // Ensure tongue doesn't collide with any other piece k > iA at rest
  for (let k = iA + 1; k < pieces.length; k++) {
    if (k === iB) continue;
    const kbb = pieces[k].mf.boundingBox();
    if (!aabbOverlaps(tongueSolid.boundingBox(), kbb, 0.5)) continue;
    if (scope.track(tongueSolid.intersect(pieces[k].mf)).volume() > 0.02) return false;
  }

  pieces[iA].keyAdds.push(tongueSolid);
  pieces[iB].keySubs.push(grooveSolid);
  if (placedPoints) placedPoints.push(midPt);
  return true;
}

/**
 * Computes seam adjacency (which pieces physically touch) between an array of Manifold pieces.
 * Uses AABB pre-filtering + 0.6 mm orthogonal nudge intersection (> 0.5 mm³).
 */
function computePieceAdjacency(mfs) {
  const n = mfs.length;
  const bbs = mfs.map(m => m.boundingBox());
  const adj = Array.from({ length: n }, () => new Set());
  const nudges = [[0.6, 0, 0], [-0.6, 0, 0], [0, 0.6, 0], [0, -0.6, 0], [0, 0, 0.6], [0, 0, -0.6]];
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (!aabbOverlaps(bbs[i], bbs[j], 1.5)) continue;
      for (const d of nudges) {
        const mj = mfs[j].translate(d);
        const inter = mfs[i].intersect(mj);
        const vol = inter.volume();
        inter.delete();
        mj.delete();
        if (vol > 0.5) {
          adj[i].add(j);
          adj[j].add(i);
          break;
        }
      }
    }
  }
  return adj;
}

/**
 * Reorders `builtPieces` BEFORE interlock keys are added so that:
 *   - Every piece still obeys all geometric kinematic withdrawal prerequisites (`i` blocks `j` => `i` removed before `j`).
 *   - During assembly (`100% -> 0%`, reverse of disassembly) we start with ONE anchor piece and every subsequent
 *     piece connects physically to the already-assembled cluster (zero levitating disconnected islands!).
 *   - Equivalently, during disassembly (`0% -> 100%`) the remaining still-assembled mold stays ONE connected body.
 *   - Roof cap (`role === 'roof'`) is kept first in disassembly (last in assembly) when feasible so vertical roof
 *     alignment pegs remain kinematically clean.
 */
function orderPiecesForConnectedAssembly(builtPieces, moldBbox) {
  const n = builtPieces.length;
  if (n <= 2) return;

  const mfs = builtPieces.map(bp => bp.mf);
  const adj = computePieceAdjacency(mfs);
  const maxDist = Math.max(moldBbox.w, moldBbox.d, moldBbox.h) + 20;

  // prereq[j] = set of pieces i that geometrically block j's pull path (must be removed BEFORE j)
  const prereq = Array.from({ length: n }, () => new Set());
  for (let j = 0; j < n; j++) {
    const defJ = builtPieces[j].def;
    for (let i = 0; i < n; i++) {
      if (i === j) continue;
      const ov = defJ.lPath
        ? sweptLPathOverlapVol(mfs[j], mfs[i], defJ.lPath, maxDist)
        : sweptOverlapVol(mfs[j], mfs[i], defJ.pullDir, maxDist);
      if (ov > 1.0) prereq[j].add(i);
    }
  }

  // Assembly order `asm[0..n-1]` is exact reverse of disassembly order:
  // If `i ∈ prereq[j]`, then `j` MUST be placed BEFORE `i` in `asm`.
  // Modular subterranean collar pieces (`role === 'subterranean'`) snap on LAST in assembly
  // (removed FIRST in disassembly along -Z), right after the roof cap closes the upper mold!
  const roofIdx = builtPieces.findIndex(bp => bp.def.role === 'roof');
  const subIdxs = [];
  for (let i = 0; i < n; i++) {
    if (builtPieces[i].def.role === 'subterranean') subIdxs.push(i);
  }
  const subSet = new Set(subIdxs);
  const nSub = subIdxs.length;
  // Candidate ordering: prefer placing larger / later-in-original-plan pieces as the initial anchor
  const candOrder = Array.from({ length: n }, (_, i) => n - 1 - i);

  const searchAsm = (requireTierOrder, allowFloatBudget) => {
    let bestSol = null;
    let bestFloats = Infinity;
    const used = new Array(n).fill(false);
    const path = [];
    let nodes = 0;
    const MAX_NODES = 12000;

    const dfs = (floatsSoFar) => {
      if (floatsSoFar >= bestFloats) return;
      if (++nodes > MAX_NODES) return;
      if (path.length === n) {
        bestFloats = floatsSoFar;
        bestSol = path.slice();
        return;
      }
      const inSubSlot = path.length >= n - nSub;
      const isRoofSlot = path.length === n - nSub - 1;
      for (const cand of candOrder) {
        if (used[cand]) continue;
        if (requireTierOrder) {
          if (nSub > 0) {
            if (inSubSlot && !subSet.has(cand)) continue;
            if (!inSubSlot && subSet.has(cand)) continue;
          }
          if (roofIdx >= 0) {
            if (cand === roofIdx && !isRoofSlot) continue;
            if (isRoofSlot && cand !== roofIdx) continue;
          }
        }
        // Check assembly prerequisites: if cand blocks some x (`cand ∈ prereq[x]`), x must already be placed!
        let okPre = true;
        for (let x = 0; x < n; x++) {
          if (prereq[x].has(cand) && !used[x]) { okPre = false; break; }
        }
        if (!okPre) continue;

        let nextFloats = floatsSoFar;
        if (path.length > 0) {
          let touchesPlaced = false;
          for (const nb of adj[cand]) {
            if (used[nb]) { touchesPlaced = true; break; }
          }
          if (!touchesPlaced) {
            nextFloats++;
            if (nextFloats > allowFloatBudget) continue;
          }
        }
        used[cand] = true;
        path.push(cand);
        dfs(nextFloats);
        path.pop();
        used[cand] = false;
        if (bestFloats === 0) return;
      }
    };
    dfs(0);
    return bestSol;
  };

  // Pass 1: Strictly connected (0 floats) keeping roof first in disassembly (last in assembly)
  // Pass 2: Strictly connected (0 floats) without roof-last restriction
  // Pass 3: Minimum-float valid topological order (e.g., blind doorway plug touching only its core)
  const asmSol = searchAsm(true, 0) || searchAsm(false, 0) || searchAsm(true, 1) || searchAsm(false, n);
  if (!asmSol || asmSol.length !== n) return;

  const disOrder = asmSol.slice().reverse();
  const reordered = disOrder.map((oldIdx, newIdx) => {
    const item = builtPieces[oldIdx];
    const cleanLabel = item.def.label.replace(/\s*\(díl \d+\)$/, '');
    item.def = { ...item.def, label: `${cleanLabel} (díl ${newIdx + 1})` };
    return item;
  });
  builtPieces.splice(0, n, ...reordered);
}

/**
 * Verifies connected step-by-step assembly/disassembly of a generated mold kit:
 * Starting from 1 anchor piece (last disassembled / first assembled), every subsequent
 * mold piece placed must physically touch the already-assembled connected component.
 * Returns `{ ok, floats: [partId, ...], assemblyOrder: [partId, ...] }`.
 */
export function verifyMoldAssemblyConnectivity(wasm, kit) {
  const n = kit.parts.length;
  const assemblyOrder = [];
  for (let i = n - 1; i >= 0; i--) assemblyOrder.push(kit.parts[i].id);
  if (n <= 2) return { ok: true, floats: [], assemblyOrder };

  const mfs = kit.parts.map(p => mbToManifold(wasm, p.mesh, 1.0));
  const adj = computePieceAdjacency(mfs);
  for (const mf of mfs) mf.delete();

  const placed = new Set([n - 1]);
  const floats = [];
  for (let i = n - 2; i >= 0; i--) {
    let touches = false;
    for (const nb of adj[i]) {
      if (placed.has(nb)) { touches = true; break; }
    }
    if (!touches) floats.push(kit.parts[i].id);
    placed.add(i);
  }
  return { ok: floats.length === 0, floats, assemblyOrder };
}

function addInterlockKeys(wasm, scope, builtPieces, plan, mbb, pinGuideBoxes, castMf, opts) {
  const wall = opts.wallMm;
  const rimOff = wall * 0.50;
  let pegCount = 0;
  let railCount = 0;
  const lockedPairs = new Set();
  const placedPoints = [];

  for (const p of builtPieces) { p.keyAdds = []; p.keySubs = []; }

  if (!plan.isMultiPiece && builtPieces.length === 2) {
    // Classic 2-piece parting keys (exact match with original behavior)
    const ax = plan.splitAxis;
    const sv = plan.splitVal;
    const uMin = ax === 'x' ? mbb.minY : mbb.minX;
    const uMax = ax === 'x' ? mbb.maxY : mbb.maxX;
    const uSpan = uMax - uMin;
    const zLow = mbb.minZ + Math.max(wall + 2.0, mbb.h * 0.22);
    const zHigh = mbb.minZ + Math.min(mbb.h - wall - 2.0, mbb.h * 0.78);
    const zRoofRim = mbb.maxZ - rimOff;
    const cands = [
      { u: uMin + rimOff, z: zLow },
      { u: uMin + rimOff, z: zHigh },
      { u: uMax - rimOff, z: zLow },
      { u: uMax - rimOff, z: zHigh },
      { u: uMin + uSpan * 0.32, z: zRoofRim },
      { u: uMin + uSpan * 0.68, z: zRoofRim },
    ];
    const axisDir = ax === 'x' ? [1, 0, 0] : [0, 1, 0];
    for (const kp of cands) {
      const pos = ax === 'x' ? [sv, kp.u, kp.z] : [kp.u, sv, kp.z];
      if (tryPlaceKeyBetween(wasm, scope, builtPieces, 0, 1, pos, axisDir, pinGuideBoxes, castMf, opts, placedPoints)) {
        pegCount++;
        lockedPairs.add(`${builtPieces[0].def.id}<->${builtPieces[1].def.id}`);
      }
    }
  } else {
    // Multi-piece kinematically clean interlocks:
    // 1. Vertical pegs on flat Roof Cap (+Z) pointing -Z into every perimeter wall underneath!
    const roofIdx = builtPieces.findIndex(p => p.def.roofSplitZ != null);
    if (roofIdx >= 0) {
      const zR = builtPieces[roofIdx].def.roofSplitZ;
      const rimPts = [
        [mbb.minX + rimOff, mbb.minY + rimOff],
        [mbb.maxX - rimOff, mbb.minY + rimOff],
        [mbb.minX + rimOff, mbb.maxY - rimOff],
        [mbb.maxX - rimOff, mbb.maxY - rimOff],
        [(mbb.minX + mbb.maxX) * 0.5, mbb.minY + rimOff],
        [(mbb.minX + mbb.maxX) * 0.5, mbb.maxY - rimOff],
        [mbb.minX + rimOff, (mbb.minY + mbb.maxY) * 0.5],
        [mbb.maxX - rimOff, (mbb.minY + mbb.maxY) * 0.5],
      ];
      for (const [rx, ry] of rimPts) {
        for (let j = roofIdx + 1; j < builtPieces.length; j++) {
          if (builtPieces[j].def.role === 'core') continue;
          if (tryPlaceKeyBetween(wasm, scope, builtPieces, roofIdx, j, [rx, ry, zR], [0, 0, -1], pinGuideBoxes, castMf, opts, placedPoints)) {
            pegCount++;
            lockedPairs.add(`${builtPieces[roofIdx].def.id}<->${builtPieces[j].def.id}`);
            break;
          }
        }
      }
    }

    // 2. Universal seam-driven interlocks between EVERY adjacent pair (i < j):
    //    - Cross-seam (|n · pullDir_i| >= 0.35): coaxial tapered pegs along -pullDir_i (works for orthogonal AND diagonal pulls!)
    //    - Parallel sliding seam (|n · pullDir_i| < 0.35): support-free sliding dovetail rail + open-ended groove along +pullDir_i!
    //    This mechanically locks walls together step-by-step during assembly BEFORE the roof lid arrives,
    //    while guaranteeing 0.000 mm³ obstruction during assembly and disassembly!
    const bbs = builtPieces.map(bp => bp.mf.boundingBox());
    const baseNormals = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

    for (let i = 0; i < builtPieces.length; i++) {
      const pi = builtPieces[i];
      if (i === roofIdx) continue; // flat roof already keyed in step 1
      if (pi.def.lPath || pi.def.role === 'core') continue;  // cores sit inside cast pockets; walls carry all structural interlocks
      const d = normalize3(pi.def.pullDir);

      // Include diagonal pull normal if pullDir is oblique
      const testNormals = baseNormals.slice();
      if (Math.abs(d[0]) < 0.95 && Math.abs(d[1]) < 0.95 && Math.abs(d[2]) < 0.95) {
        testNormals.push([-d[0], -d[1], -d[2]], [d[0], d[1], d[2]]);
      }

      for (let j = i + 1; j < builtPieces.length; j++) {
        const pj = builtPieces[j];
        if (pi.def.role === 'subterranean' && pj.def.role === 'core') continue;
        if (!aabbOverlaps(bbs[i], bbs[j], 1.5)) continue;

        // Discover dominant seam contact normal pointing from i -> j
        let bestN = null, bestVol = 0.5, bestSeam = null;
        for (const nCand of testNormals) {
          const shifted = pi.mf.translate([nCand[0] * 0.5, nCand[1] * 0.5, nCand[2] * 0.5]);
          const inter = shifted.intersect(pj.mf);
          const v = inter.volume();
          shifted.delete();
          if (v > bestVol) {
            if (bestSeam) bestSeam.delete();
            bestVol = v;
            bestN = nCand;
            bestSeam = inter;
          } else {
            inter.delete();
          }
        }
        if (!bestSeam || !bestN) continue;

        // Decompose contact zone into individual seam patches (handles U-shaped / split wall faces cleanly!)
        const rawPatches = bestSeam.decompose();
        bestSeam.delete();
        const patches = rawPatches
          .map(mf => ({ mf, vol: mf.volume(), bb: mf.boundingBox() }))
          .filter(p => p.vol > 1.0)
          .sort((a, b) => b.vol - a.vol);
        for (const rp of rawPatches) rp.delete();
        if (!patches.length) continue;

        const align = Math.abs(bestN[0] * d[0] + bestN[1] * d[1] + bestN[2] * d[2]);
        let pairAdded = 0;

        if (align >= 0.35) {
          // Cross-seam: place tapered alignment pegs strictly along axisDir = -pullDir_i!
          const axisDir = [-d[0], -d[1], -d[2]];
          const isOblique = align < 0.88;
          for (const patch of patches.slice(0, 2)) {
            if (pairAdded >= 3) break;
            const pb = patch.bb;
            const cx = (pb.min[0] + pb.max[0]) * 0.5;
            const cy = (pb.min[1] + pb.max[1]) * 0.5;
            const cz = (pb.min[2] + pb.max[2]) * 0.5;
            const sx = pb.max[0] - pb.min[0];
            const sy = pb.max[1] - pb.min[1];
            const sz = pb.max[2] - pb.min[2];

            // Sample BOTH outer rims (for U-shaped / arched / circular hollow walls!) AND interior fractions!
            const axes = [
              { idx: 0, span: sx, min: pb.min[0], max: pb.max[0] },
              { idx: 1, span: sy, min: pb.min[1], max: pb.max[1] },
              { idx: 2, span: sz, min: pb.min[2], max: pb.max[2] },
            ].sort((a, b) => b.span - a.span);
            const major = axes[0], minor = axes[1];
            const valsFor = (ax) => {
              const out = [];
              if (ax.span > wall * 1.4) {
                out.push(ax.min + rimOff, ax.max - rimOff);
              }
              if (ax.span > 18) {
                out.push(ax.min + ax.span * 0.24, ax.min + ax.span * 0.76, ax.min + ax.span * 0.50);
              } else {
                out.push(ax.min + ax.span * 0.50, ax.min + ax.span * 0.28, ax.min + ax.span * 0.72);
              }
              return out;
            };
            const majorVals = valsFor(major);
            const minorVals = valsFor(minor);

            let patchAdded = 0;
            for (const mv of majorVals) {
              if (patchAdded >= 2 || pairAdded >= 3) break;
              for (const nv of minorVals) {
                if (patchAdded >= 2 || pairAdded >= 3) break;
                const pt = [cx, cy, cz];
                pt[major.idx] = mv;
                pt[minor.idx] = nv;
                // Project back onto exact seam surface (-0.25*bestN from shifted overlap center)
                pt[0] -= bestN[0] * 0.25;
                pt[1] -= bestN[1] * 0.25;
                pt[2] -= bestN[2] * 0.25;
                if (tryPlaceKeyBetween(wasm, scope, builtPieces, i, j, pt, axisDir, pinGuideBoxes, castMf, opts, placedPoints, isOblique)) {
                  pegCount++;
                  lockedPairs.add(`${pi.def.id}<->${pj.def.id}`);
                  pairAdded++;
                  patchAdded++;
                  break;
                }
              }
            }
          }
        } else {
          // Parallel sliding seam (e.g. leva [-X] <-> zadni on y=yRear):
          // Place sliding dovetail tongue-and-groove rails strictly parallel to pullDir_i!
          const dotNS = bestN[0] * d[0] + bestN[1] * d[1] + bestN[2] * d[2];
          const nOrtho = normalize3([bestN[0] - dotNS * d[0], bestN[1] - dotNS * d[1], bestN[2] - dotNS * d[2]]);
          const wAxis = normalize3(cross3(nOrtho, d));
          const [, jMaxS] = projRangeAABB(bbs[j], d);

          for (const patch of patches.slice(0, 2)) {
            if (pairAdded >= 2) break;
            const pb = patch.bb;
            const [pMinS, pMaxS] = projRangeAABB(pb, d);
            const [pMinW, pMaxW] = projRangeAABB(pb, wAxis);
            const spanS = pMaxS - pMinS;
            const spanW = pMaxW - pMinW;
            if (spanS < 3.2 || spanW < 3.8) continue;

            // Fit cleanly inside thin 5 mm outer mold wall (outer-biased toward +d exit edge, staying clear of cast!)
            const sLen = Math.min(10.0, Math.max(2.6, Math.min(spanS * 0.68, spanS - 1.4)));
            const sCands = [
              pMaxS - sLen - 0.55,
              pMinS + (spanS - sLen) * 0.5,
              pMinS + 0.85,
            ].filter(sv => sv >= pMinS + 0.15 && sv + sLen <= pMaxS - 0.15);
            if (!sCands.length) sCands.push(pMinS + (spanS - sLen) * 0.5);

            // Center point of patch projected onto exact seam surface
            const pc = [
              (pb.min[0] + pb.max[0]) * 0.5 - bestN[0] * 0.25,
              (pb.min[1] + pb.max[1]) * 0.5 - bestN[1] * 0.25,
              (pb.min[2] + pb.max[2]) * 0.5 - bestN[2] * 0.25,
            ];
            const pcS = pc[0] * d[0] + pc[1] * d[1] + pc[2] * d[2];
            const pcW = pc[0] * wAxis[0] + pc[1] * wAxis[1] + pc[2] * wAxis[2];

            const wTargets = spanW > 20
              ? [pMinW + spanW * 0.24, pMinW + spanW * 0.76, pMinW + spanW * 0.50]
              : [pMinW + spanW * 0.50, pMinW + spanW * 0.28, pMinW + spanW * 0.72];

            for (const targetW of wTargets) {
              if (pairAdded >= 2) break;
              for (const sStart of sCands) {
                const sExitExtra = Math.max(2.0, jMaxS - (sStart + sLen) + 2.5);
                const origin = [
                  pc[0] + d[0] * (sStart - pcS) + wAxis[0] * (targetW - pcW),
                  pc[1] + d[1] * (sStart - pcS) + wAxis[1] * (targetW - pcW),
                  pc[2] + d[2] * (sStart - pcS) + wAxis[2] * (targetW - pcW),
                ];
                if (tryPlaceSlidingDovetailBetween(wasm, scope, builtPieces, i, j, origin, bestN, d, sLen, sExitExtra, pinGuideBoxes, castMf, opts, placedPoints)) {
                  railCount++;
                  lockedPairs.add(`${pi.def.id}<->${pj.def.id}`);
                  pairAdded++;
                  break;
                }
              }
            }
          }
        }
      }
    }
  }

  for (const p of builtPieces) {
    if (p.keyAdds.length) p.mf = scope.track(wasm.Manifold.union([p.mf, ...p.keyAdds]));
    if (p.keySubs.length) p.mf = scope.track(p.mf.subtract(scope.track(wasm.Manifold.union(p.keySubs))));
  }
  return { total: pegCount + railCount, pegs: pegCount, rails: railCount, lockedPairs: [...lockedPairs] };
}

// ============================================================================
// 8. KINEMATIC DEMOLDABILITY VERIFIER (EXPORTED FOR QA!)
// ============================================================================
// ============================================================================
// 8. SEQUENTIAL COLLISION-FREE EXPLODE PLANNER & KINEMATIC VERIFIER
// ============================================================================
function projRangeAABB(bb, dir) {
  let lo = Infinity, hi = -Infinity;
  const xs = [bb.min[0], bb.max[0]];
  const ys = [bb.min[1], bb.max[1]];
  const zs = [bb.min[2], bb.max[2]];
  for (let ix = 0; ix < 2; ix++) {
    for (let iy = 0; iy < 2; iy++) {
      for (let iz = 0; iz < 2; iz++) {
        const d = xs[ix] * dir[0] + ys[iy] * dir[1] + zs[iz] * dir[2];
        if (d < lo) lo = d;
        if (d > hi) hi = d;
      }
    }
  }
  return [lo, hi];
}

function shiftAABB(bb, v) {
  return {
    min: [bb.min[0] + v[0], bb.min[1] + v[1], bb.min[2] + v[2]],
    max: [bb.max[0] + v[0], bb.max[1] + v[1], bb.max[2] + v[2]],
  };
}

function unionAABB(a, b) {
  return {
    min: [Math.min(a.min[0], b.min[0]), Math.min(a.min[1], b.min[1]), Math.min(a.min[2], b.min[2])],
    max: [Math.max(a.max[0], b.max[0]), Math.max(a.max[1], b.max[1]), Math.max(a.max[2], b.max[2])],
  };
}

function aabbOverlaps(a, b, pad = 0) {
  return !(
    a.max[0] < b.min[0] - pad || a.min[0] > b.max[0] + pad ||
    a.max[1] < b.min[1] - pad || a.min[1] > b.max[1] + pad ||
    a.max[2] < b.min[2] - pad || a.min[2] > b.max[2] + pad
  );
}

function smooth01(x) {
  const c = Math.max(0, Math.min(1, x));
  return c * c * (3 - 2 * c);
}

function evalStepSegments(segments, u, useSmooth = false) {
  if (!segments || !segments.length || u <= 0) return [0, 0, 0];
  if (segments.length === 1) {
    const f = useSmooth ? smooth01(u) : Math.max(0, Math.min(1, u));
    const s = segments[0];
    return [s.dir[0] * s.distMm * f, s.dir[1] * s.distMm * f, s.dir[2] * s.distMm * f];
  }
  // 2-segment L-path: allocate distinct phase for segment 1 so knee turn is crisp and collision-free
  const s0 = segments[0], s1 = segments[1];
  const d0 = Math.max(0.1, s0.distMm);
  const d1 = Math.max(0.1, s1.distMm);
  const knee = Math.max(0.32, Math.min(0.55, d0 / (d0 + d1)));
  if (u <= knee) {
    const f0 = useSmooth ? smooth01(u / knee) : Math.max(0, Math.min(1, u / knee));
    return [s0.dir[0] * s0.distMm * f0, s0.dir[1] * s0.distMm * f0, s0.dir[2] * s0.distMm * f0];
  }
  const f1 = useSmooth ? smooth01((u - knee) / (1 - knee)) : Math.max(0, Math.min(1, (u - knee) / (1 - knee)));
  return [
    s0.dir[0] * s0.distMm + s1.dir[0] * s1.distMm * f1,
    s0.dir[1] * s0.distMm + s1.dir[1] * s1.distMm * f1,
    s0.dir[2] * s0.distMm + s1.dir[2] * s1.distMm * f1,
  ];
}

function computeStepSweptAABB(bb, segments) {
  let out = bb;
  if (!segments || !segments.length) return out;
  let acc = [0, 0, 0];
  for (const s of segments) {
    acc = [acc[0] + s.dir[0] * s.distMm, acc[1] + s.dir[1] * s.distMm, acc[2] + s.dir[2] * s.distMm];
    out = unionAABB(out, shiftAABB(bb, acc));
  }
  return out;
}

/**
 * Evaluates exact 3D displacements for every pin and mold piece at normalized
 * disassembly timeline `t ∈ [0, 1]` (0 = fully assembled, 1 = fully deconstructed).
 * Single source of truth shared by the 3D viewer and kinematic QA verifier.
 */
export function evaluateMoldExplodeAt(explodePlan, tRaw, { smooth = true } = {}) {
  const t = Math.max(0, Math.min(1, Number(tRaw) || 0));
  const offsets = new Map();
  if (!explodePlan || !Array.isArray(explodePlan.steps) || !explodePlan.steps.length) {
    return { offsets, activeStepIdx: -1, activeStep: null, completedCount: 0, totalSteps: 0 };
  }
  const steps = explodePlan.steps;
  let activeStepIdx = -1;
  let completedCount = 0;

  for (let i = 0; i < steps.length; i++) {
    const st = steps[i];
    const key = `${st.kind}:${st.id}`;
    if (t <= st.t0 + 1e-7) {
      offsets.set(key, [0, 0, 0]);
    } else if (t >= st.t1 - 1e-7) {
      offsets.set(key, st.finalOffset.slice());
      completedCount++;
    } else {
      const localU = (t - st.t0) / Math.max(1e-6, st.t1 - st.t0);
      offsets.set(key, evalStepSegments(st.segments, localU, smooth));
      activeStepIdx = i;
    }
  }
  return {
    offsets,
    activeStepIdx,
    activeStep: activeStepIdx >= 0 ? steps[activeStepIdx] : null,
    completedCount,
    totalSteps: steps.length,
  };
}

/**
 * Computes a collision-free sequential part-by-part disassembly schedule via backward induction:
 *   1. Pins extract first (reverse trim order: branch / flange-trimmed pins first) along `fireDir`.
 *   2. Mold pieces extract one by one in physical `stepOrder` along `pullDir` / 2-step `lPath`.
 *   3. Working backwards from step K-1 down to 0, each parked position is pushed along its final
 *      withdrawal ray just far enough so NO later-moving item ever clips it (verified with Manifold!).
 */
function buildSequentialExplodePlan(pinEntries, pieceEntries, cleanCastMf, moldBbox) {
  const spanXY = Math.max(moldBbox.w, moldBbox.d);
  const baseGap = Math.max(18, Math.min(46, spanXY * 0.22));
  const castBB = cleanCastMf.boundingBox();
  const items = [];

  for (const pe of pinEntries) {
    const bb = pe.mf.boundingBox();
    const [pMin, pMax] = projRangeAABB(bb, pe.fireDir);
    const pinLen = Math.max(8, pMax - pMin);
    items.push({
      kind: 'pin',
      id: pe.id,
      label: `Čep ${pe.id}`,
      color: 0xe5a93c,
      pullLabel: fmtPullDirCz(pe.fireDir, null),
      mf: pe.mf,
      bb,
      dir1: null,
      dist1Fixed: 0,
      dirFinal: pe.fireDir,
      minDist: Math.max(pinLen + 10, baseGap),
      weight: 0.72,
      segments: null,
      sweptBB: null,
    });
  }

  for (const me of pieceEntries) {
    const bb = me.mf.boundingBox();
    const def = me.def;
    const isL = Boolean(def.lPath && def.lPath.dir1 && def.lPath.dir2);
    const dir1 = isL ? def.lPath.dir1 : null;
    const dist1Fixed = isL ? def.lPath.dist1Mm : 0;
    const dirFinal = isL ? def.lPath.dir2 : def.pullDir;
    const o1 = isL ? [dir1[0] * dist1Fixed, dir1[1] * dist1Fixed, dir1[2] * dist1Fixed] : [0, 0, 0];
    const shiftedBB = shiftAABB(bb, o1);

    let minDist = baseGap;
    if (def.role === 'roof') {
      minDist = Math.max(baseGap, Math.min(54, moldBbox.h * 0.32));
    } else if (def.role === 'subterranean') {
      // Modular subterranean collar drops cleanly below the buried foundation bottom along -Z
      const subH = Math.max(18, bb.max[2] - bb.min[2]);
      minDist = Math.max(baseGap, subH + 14);
    } else if (def.role === 'core') {
      // Cores must visually exit the cast cavity along their final pull direction
      const [, cMax] = projRangeAABB(castBB, dirFinal);
      const [iMin] = projRangeAABB(shiftedBB, dirFinal);
      const clearCast = Math.max(0, cMax - iMin + 10);
      minDist = Math.max(baseGap, Math.min(Math.max(moldBbox.w, moldBbox.d, moldBbox.h) + 30, clearCast));
    }

    items.push({
      kind: 'part',
      id: def.id,
      label: def.label,
      color: def.color,
      pullLabel: fmtPullDirCz(def.pullDir, def.lPath),
      mf: me.mf,
      bb,
      dir1,
      dist1Fixed,
      dirFinal,
      minDist,
      weight: isL ? 1.35 : 1.0,
      segments: null,
      sweptBB: null,
    });
  }

  const K = items.length;
  const makeSegments = (it, dFinal) => it.dir1
    ? [{ dir: it.dir1, distMm: +it.dist1Fixed.toFixed(2) }, { dir: it.dirFinal, distMm: +dFinal.toFixed(1) }]
    : [{ dir: it.dirFinal, distMm: +dFinal.toFixed(1) }];

  const finalOffsetOf = (segs) => {
    let x = 0, y = 0, z = 0;
    for (const s of segs) { x += s.dir[0] * s.distMm; y += s.dir[1] * s.distMm; z += s.dir[2] * s.distMm; }
    return [+x.toFixed(2), +y.toFixed(2), +z.toFixed(2)];
  };

  // Exact collision test: does parked item `k` at distance `D` overlap later item `s` anywhere along `s`'s path?
  const parkedHitsLater = (k, D, s) => {
    const itK = items[k], itS = items[s];
    const segsK = makeSegments(itK, D);
    const offK = finalOffsetOf(segsK);
    const parkedBB = shiftAABB(itK.bb, offK);
    if (!aabbOverlaps(parkedBB, itS.sweptBB, 1.5)) return false;

    const parkedMf = itK.mf.translate(offK);
    let hit = false;
    const us = itS.segments.length === 2
      ? [0, 0.18, 0.36, 0.50, 0.65, 0.82, 1.0]
      : [0, 0.2, 0.4, 0.6, 0.8, 1.0];
    try {
      for (const u of us) {
        const offS = evalStepSegments(itS.segments, u, false);
        const sBB = shiftAABB(itS.bb, offS);
        if (!aabbOverlaps(parkedBB, sBB, 0.2)) continue;
        const movedS = itS.mf.translate(offS);
        const inter = parkedMf.intersect(movedS);
        const vol = inter.volume();
        inter.delete();
        movedS.delete();
        if (vol > 0.05) { hit = true; break; }
      }
    } finally {
      parkedMf.delete();
    }
    return hit;
  };

  // Backward induction: finalize step K-1 down to step 0
  for (let k = K - 1; k >= 0; k--) {
    const itK = items[k];
    const o1 = itK.dir1
      ? [itK.dir1[0] * itK.dist1Fixed, itK.dir1[1] * itK.dist1Fixed, itK.dir1[2] * itK.dist1Fixed]
      : [0, 0, 0];
    const bbKStart = shiftAABB(itK.bb, o1);
    const [kMinProj] = projRangeAABB(bbKStart, itK.dirFinal);
    let D = itK.minDist;

    for (let pass = 0; pass < 4; pass++) {
      let changed = false;
      for (let s = k + 1; s < K; s++) {
        if (!parkedHitsLater(k, D, s)) continue;
        const [, sMaxProj] = projRangeAABB(items[s].sweptBB, itK.dirFinal);
        const dBound = Math.max(D + 6.0, sMaxProj - kMinProj + 6.0);
        // Binary search tightest collision-free distance between D and guaranteed separating-plane bound dBound
        let lo = D, hi = dBound;
        for (let iter = 0; iter < 6; iter++) {
          const mid = (lo + hi) * 0.5;
          if (parkedHitsLater(k, mid, s)) lo = mid;
          else hi = mid;
        }
        const nextD = Math.min(dBound, hi + 5.0);
        if (nextD > D + 0.1) {
          D = nextD;
          changed = true;
        }
      }
      if (!changed) break;
    }

    itK.segments = makeSegments(itK, D);
    itK.finalOffset = finalOffsetOf(itK.segments);
    itK.sweptBB = computeStepSweptAABB(itK.bb, itK.segments);
  }

  // Assign normalized [t0, t1] intervals partitioning [0, 1]
  const totalW = items.reduce((acc, it) => acc + it.weight, 0) || 1;
  let cursor = 0;
  const steps = items.map((it, idx) => {
    const t0 = idx === 0 ? 0 : +(cursor / totalW).toFixed(6);
    cursor += it.weight;
    const t1 = idx === K - 1 ? 1 : +(cursor / totalW).toFixed(6);
    return {
      stepIdx: idx,
      stepNumber: idx + 1,
      kind: it.kind,
      id: it.id,
      label: it.label,
      color: it.color,
      pullLabel: it.pullLabel,
      t0,
      t1,
      segments: it.segments,
      finalOffset: it.finalOffset,
    };
  });

  return { totalSteps: K, steps };
}

function sweptOverlapVol(pieceMf, obstacleMf, dir, maxDist) {
  const ts = [0.5, 1.5, 3.5, 7.0, 14.0, 26.0, 45.0, 75.0, 120.0, 200.0].filter(t => t <= maxDist + 10);
  let maxVol = 0;
  for (const t of ts) {
    const moved = pieceMf.translate([dir[0] * t, dir[1] * t, dir[2] * t]);
    const inter = moved.intersect(obstacleMf);
    const v = inter.volume();
    inter.delete();
    moved.delete();
    if (v > maxVol) maxVol = v;
  }
  return maxVol;
}

function sweptLPathOverlapVol(pieceMf, obstacleMf, lPath, maxDist) {
  let maxVol = 0;
  const n1 = 6;
  for (let k = 1; k <= n1; k++) {
    const t = (lPath.dist1Mm * k) / n1;
    const moved = pieceMf.translate([lPath.dir1[0] * t, lPath.dir1[1] * t, lPath.dir1[2] * t]);
    const inter = moved.intersect(obstacleMf);
    const v = inter.volume();
    inter.delete();
    moved.delete();
    if (v > maxVol) maxVol = v;
  }
  const shifted = pieceMf.translate([
    lPath.dir1[0] * lPath.dist1Mm,
    lPath.dir1[1] * lPath.dist1Mm,
    lPath.dir1[2] * lPath.dist1Mm,
  ]);
  const v2 = sweptOverlapVol(shifted, obstacleMf, lPath.dir2, maxDist);
  shifted.delete();
  return Math.max(maxVol, v2);
}

/**
 * Verifies exact kinematic nondestructive demoldability of a generated mold kit.
 * Returns `{ ok, results: [{ id, castLockMm3, moldLockMm3, blockedBy }] }`.
 */
export function verifyMoldDemoldability(wasm, kit) {
  const castMf = mbToManifold(wasm, kit.castForMoldGhost || kit.bunkerGhost, 1.0);
  const partMfs = kit.parts.map(p => mbToManifold(wasm, p.mesh, 1.0));
  const maxDist = Math.max(kit.moldBbox.w, kit.moldBbox.d, kit.moldBbox.h) + 20;
  const results = [];
  let ok = true;

  for (let i = 0; i < kit.parts.length; i++) {
    const p = kit.parts[i];
    const castLock = p.lPath
      ? sweptLPathOverlapVol(partMfs[i], castMf, p.lPath, maxDist)
      : sweptOverlapVol(partMfs[i], castMf, p.pullDir, maxDist);

    let moldLock = 0;
    let blockedBy = null;
    for (let j = i + 1; j < kit.parts.length; j++) {
      const ov = p.lPath
        ? sweptLPathOverlapVol(partMfs[i], partMfs[j], p.lPath, maxDist)
        : sweptOverlapVol(partMfs[i], partMfs[j], p.pullDir, maxDist);
      if (ov > moldLock) { moldLock = ov; blockedBy = kit.parts[j].id; }
    }
    if (castLock > 1.0 || moldLock > 1.0) ok = false;
    results.push({ id: p.id, castLockMm3: +castLock.toFixed(2), moldLockMm3: +moldLock.toFixed(2), blockedBy });
  }

  castMf.delete();
  for (const mf of partMfs) mf.delete();
  return { ok, results };
}

/**
 * Verifies the full sequential explode/disassembly timeline (`kit.explodePlan`):
 * Samples every step from `t0` to `t1` and asserts ZERO clipping (> 1.0 mm³) of the
 * moving pin or mold piece against:
 *   - the cast (`castForMoldGhost`)
 *   - every still-assembled pin / mold piece (`j > s`)
 *   - every already-extracted / parked pin / mold piece (`i < s`)
 */
export function verifyMoldExplodeTimeline(wasm, kit) {
  if (!kit || !kit.explodePlan || !Array.isArray(kit.explodePlan.steps)) {
    return { ok: false, results: [{ id: 'plan', castLockMm3: 0, otherLockMm3: 999, blockedBy: 'missing-plan' }] };
  }
  const castMf = mbToManifold(wasm, kit.castForMoldGhost || kit.bunkerGhost, 1.0);
  const castBB = castMf.boundingBox();
  const mfMap = new Map();
  const bbMap = new Map();
  for (const p of kit.parts) {
    const mf = mbToManifold(wasm, p.mesh, 1.0);
    mfMap.set(`part:${p.id}`, mf);
    bbMap.set(`part:${p.id}`, mf.boundingBox());
  }
  const allPinMfs = [];
  for (const pin of kit.pins) {
    const mf = mbToManifold(wasm, pin.assembledMesh, 1.0);
    mfMap.set(`pin:${pin.id}`, mf);
    bbMap.set(`pin:${pin.id}`, mf.boundingBox());
    allPinMfs.push(mf);
  }
  // Real hardened cast formed around the seated pins (has embrasure pin cavities!)
  let castForPinsMf = castMf;
  let ownsCastForPins = false;
  if (allPinMfs.length > 0) {
    const pinsUni = allPinMfs.length === 1 ? allPinMfs[0] : wasm.Manifold.union(allPinMfs);
    castForPinsMf = castMf.subtract(pinsUni);
    ownsCastForPins = true;
    if (allPinMfs.length > 1) pinsUni.delete();
  }

  const steps = kit.explodePlan.steps;
  const results = [];
  let ok = true;

  for (let s = 0; s < steps.length; s++) {
    const st = steps[s];
    const keyS = `${st.kind}:${st.id}`;
    const mfS = mfMap.get(keyS);
    const bbS = bbMap.get(keyS);
    let maxCast = 0;
    let maxOther = 0;
    let blockedBy = null;
    let blockPhase = null;

    const uSamples = st.segments.length === 2
      ? [0.06, 0.16, 0.28, 0.36, 0.48, 0.62, 0.78, 0.90, 1.0]
      : [0.04, 0.12, 0.25, 0.42, 0.60, 0.80, 1.0];

    for (const u of uSamples) {
      const t = st.t0 + (st.t1 - st.t0) * u;
      const ev = evaluateMoldExplodeAt(kit.explodePlan, t, { smooth: false });
      const offS = ev.offsets.get(keyS) || [0, 0, 0];
      const movedBB = shiftAABB(bbS, offS);
      const movedS = mfS.translate(offS);

      // 1. Check vs cast (pins checked against cast formed around seated pins; mold pieces against full cast)
      if (aabbOverlaps(movedBB, castBB, 0.1)) {
        const ic = movedS.intersect(st.kind === 'pin' ? castForPinsMf : castMf);
        const vc = ic.volume();
        ic.delete();
        if (vc > maxCast) maxCast = vc;
      }

      // 2. Check vs every other item (both already-parked i < s and still-assembled j > s)
      for (let o = 0; o < steps.length; o++) {
        if (o === s) continue;
        const stO = steps[o];
        const keyO = `${stO.kind}:${stO.id}`;
        const offO = ev.offsets.get(keyO) || [0, 0, 0];
        const bbO = shiftAABB(bbMap.get(keyO), offO);
        if (!aabbOverlaps(movedBB, bbO, 0.1)) continue;
        const movedO = mfMap.get(keyO).translate(offO);
        const io = movedS.intersect(movedO);
        const vo = io.volume();
        io.delete();
        movedO.delete();
        if (vo > maxOther) {
          maxOther = vo;
          blockedBy = keyO;
          blockPhase = o < s ? 'already-parked' : 'still-assembled';
        }
      }
      movedS.delete();
    }

    if (maxCast > 1.0 || maxOther > 1.0) ok = false;
    results.push({
      step: st.stepNumber,
      key: keyS,
      castLockMm3: +maxCast.toFixed(2),
      otherLockMm3: +maxOther.toFixed(2),
      blockedBy,
      blockPhase,
    });
  }

  if (ownsCastForPins) castForPinsMf.delete();
  castMf.delete();
  for (const mf of mfMap.values()) mf.delete();
  return { ok, results };
}

// ============================================================================
// 9. MAIN MULTI-PIECE CASTING MOLD GENERATOR (CSG PIPELINE)
// ============================================================================
export async function generateCastingMold(engine, baseUserOpts, rawMoldOpts = {}) {
  const opts = normalizeMoldOpts(rawMoldOpts);
  const scaleDenom = Number(baseUserOpts.scaleDenom || 48);
  if (!isMoldScaleAllowed(scaleDenom)) {
    throw new Error(`Forma na odlévání funguje od měřítka 1:${MOLD_MIN_SCALE_DENOM} a výše (aktuálně 1:${scaleDenom}).`);
  }

  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const wasm = await loadManifold();
  const scope = createScope();

  try {
    // 1. Build clean exterior bunker model
    const extOpts = {
      ...baseUserOpts,
      mode: 'exterior',
      lego: false,
      details: {
        ...(baseUserOpts.details || {}),
        embrasureSteps: true,
        grassMound: opts.includeGrass,
        earthMound: false,
        periscopes: opts.includePeriscopes,
        includeLowerFloor: opts.includeLowerFloor,
        removableArmor: false,
        doorsGrille: false,
        separateEmbrasures: false,
      },
    };
    const spec = engine.computeSpec(extOpts);
    const built = engine.buildModel(spec);
    const mmPerM = spec.mmPerM || (1000 / scaleDenom);

    if (!built || !built.parts || !built.parts.exterior || !built.parts.exterior.mesh) {
      throw new Error('Tento objekt nemá exteriérovou 3D geometrii pro vygenerování formy.');
    }

    // 2. Boolean-union all exterior sub-shells into a single clean watertight solid (mm)
    const rawExtMf = mbToManifoldMm(wasm, built.parts.exterior.mesh, mmPerM, scope);
    let bunkerUni = unionDecomposed(wasm, rawExtMf, scope, 0.05);
    if (opts.includeGrass && built.parts.grass && built.parts.grass.mesh) {
      const grassRaw = mbToManifoldMm(wasm, built.parts.grass.mesh, mmPerM, scope);
      const grassUni = unionDecomposed(wasm, grassRaw, scope, 0.05);
      bunkerUni = scope.track(bunkerUni.add(grassUni));
    }

    const bbb = bunkerUni.boundingBox();
    const bMinX = bbb.min[0], bMaxX = bbb.max[0];
    const bMinY = bbb.min[1], bMaxY = bbb.max[1];
    const bMinZ = bbb.min[2], bMaxZ = bbb.max[2];
    const bW = bMaxX - bMinX, bD = bMaxY - bMinY, bH = bMaxZ - bMinZ;

    // 3. Apply mold-mode cast hygiene (strip bottom stamp, shallow ditches, seal behind-door voids, etc.)
    const hygieneNotes = [];
    const { bunkerForMold, pourBaseZ } = applyMoldCastHygiene(wasm, scope, bunkerUni, spec, mmPerM, opts, hygieneNotes);

    // Effective cast solid above pourBaseZ (used for exact ghost preview & kinematic QA!)
    const clipPourZ = halfSpace(wasm, scope, 0, 0, -1, -pourBaseZ);
    const cleanCastMf = scope.track(bunkerForMold.intersect(clipPourZ));

    // 4. Extract normalized embrasures across all 10 engines & convert to mm
    const { embrasures: rawEmbrsM, skippedNotes } = extractEmbrasures(spec);
    const embrsMm = rawEmbrsM.map((em) => ({
      ...em,
      outXY: [em.outXY[0] * mmPerM, em.outXY[1] * mmPerM],
      inXY: [em.inXY[0] * mmPerM, em.inXY[1] * mmPerM],
      z: em.z * mmPerM,
      wallT: em.wallT * mmPerM,
      concreteOuterW: em.concreteOuterW * mmPerM,
      concreteOuterH: em.concreteOuterH * mmPerM,
      throatW: em.throatW * mmPerM,
      throatH: em.throatH * mmPerM,
      dThroat: em.dThroat * mmPerM,
      steps: em.steps.map(s => ({ d: s.d * mmPerM, w: s.w * mmPerM, h: s.h * mmPerM })),
    }));

    // 5. Outer mold box bounds (open at z = pourBaseZ, closed flat roof-base at z = bMaxZ + wallMm)
    const wall = opts.wallMm;
    const mMinX = bMinX - wall, mMaxX = bMaxX + wall;
    const mMinY = bMinY - wall, mMaxY = bMaxY + wall;
    const mMinZ = pourBaseZ,    mMaxZ = bMaxZ + wall;
    const mW = mMaxX - mMinX, mD = mMaxY - mMinY, mH = mMaxZ - mMinZ;
    const moldBbox = { minX: mMinX, maxX: mMaxX, minY: mMinY, maxY: mMaxY, minZ: mMinZ, maxZ: mMaxZ, w: +mW.toFixed(1), d: +mD.toFixed(1), h: +mH.toFixed(1) };
    const bunkerBbox = { minX: bMinX, maxX: bMaxX, minY: bMinY, maxY: bMaxY, minZ: pourBaseZ, maxZ: bMaxZ, w: +bW.toFixed(1), d: +bD.toFixed(1), h: +(bMaxZ - pourBaseZ).toFixed(1) };

    // 6. Build outer mold block + subtle rubber-band clamping grooves around outer perimeter
    const zSubSplit = (opts.includeLowerFloor && hasMoldSubterraneanLowerFloor(spec))
      ? getSubterraneanSplitZMm(spec, mmPerM)
      : null;
    const useSubCollar = zSubSplit !== null && zSubSplit > mMinZ + 10.0;
    let moldBlock = scope.track(wasm.Manifold.cube([mW, mD, mH], false).translate([mMinX, mMinY, mMinZ]));
    const grooveDepth = Math.min(1.1, wall * 0.22);
    const grooveH = 3.0;
    const upperMinZ = useSubCollar ? zSubSplit : mMinZ;
    const upperH = mMaxZ - upperMinZ;
    const grooveZs = [upperMinZ + upperH * 0.28, upperMinZ + upperH * 0.72];
    if (useSubCollar) grooveZs.push((mMinZ + zSubSplit) * 0.5);
    for (const gz of grooveZs) {
      if (gz - grooveH * 0.5 <= mMinZ + 2.5 || gz + grooveH * 0.5 >= mMaxZ - 2.5) continue;
      if (useSubCollar && Math.abs(gz - zSubSplit) < grooveH + 1.5) continue;
      const outerBand = scope.track(wasm.Manifold.cube([mW + 4, mD + 4, grooveH], false).translate([mMinX - 2, mMinY - 2, gz - grooveH * 0.5]));
      const innerKeep = scope.track(wasm.Manifold.cube([mW - 2 * grooveDepth, mD - 2 * grooveDepth, grooveH + 2], false).translate([mMinX + grooveDepth, mMinY + grooveDepth, gz - grooveH * 0.5 - 1]));
      moldBlock = scope.track(moldBlock.subtract(scope.track(outerBand.subtract(innerKeep))));
    }

    // 7. Build modular straight stepped embrasure pins ("propojka střílen") + mold guide cutters
    const pinResults = [];
    const pinCuttersWorld = [];
    const pinGuideBoxes = [];
    const pinCollarProbes = [];
    const pinExplodeEntries = [];

    if (opts.includePins && embrsMm.length > 0) {
      const plans = planPinTopology(embrsMm, bunkerUni, scope, opts.minThroatMm);
      const builtLocal = [];
      for (const plan of plans) {
        const em = plan.em;
        const ox = em.outXY[0], oy = em.outXY[1], oz = em.z;
        const fVec = normalize3([em.fireDir[0], em.fireDir[1], em.zSlopeAlongFire || 0]);
        const uVec = normalize3([em.dirU[0], em.dirU[1], 0]);
        const vVec = normalize3(cross3(fVec, uVec));
        if (vVec[2] < 0) { vVec[0] = -vVec[0]; vVec[1] = -vVec[1]; vVec[2] = -vVec[2]; }

        const sExit = rayExitAABB2D(ox, oy, em.fireDir[0], em.fireDir[1], mMinX, mMaxX, mMinY, mMaxY);
        const { cosA, tanA } = rayExitFaceAngleSinCos(ox, oy, em.fireDir[0], em.fireDir[1], mMinX, mMaxX, mMinY, mMaxY);
        const fHoriz = Math.max(0.15, Math.hypot(fVec[0], fVec[1]));
        const tanZ = Math.abs(fVec[2]) / fHoriz;
        const isOblique = cosA < 0.9995 || tanZ > 0.015;
        const cornerExtra = isOblique
          ? (em.concreteOuterW * 0.5 + opts.flangeMm) * tanA + (em.concreteOuterH * 0.5 + opts.flangeMm + opts.tabLenMm) * tanZ
          : 0;
        const sStopMm = Math.max(wall * 0.85, sExit / fHoriz + cornerExtra);

        const geo = buildPinGeometryInLocalFrame(wasm, scope, plan, sStopMm, opts);
        const frameMat = makeFrameMatrix([ox, oy, oz], fVec, uVec, vVec);
        const worldPin = scope.track(geo.localPin.transform(frameMat));
        const worldCutter = scope.track(geo.localCutter.transform(frameMat));

        if (isOblique) {
          const worldBoss = scope.track(geo.localBoss.transform(frameMat));
          moldBlock = scope.track(moldBlock.add(worldBoss));
        }
        pinCuttersWorld.push(worldCutter);
        pinGuideBoxes.push(worldCutter.boundingBox());
        // Collar probe around outer guide-hole shaft to identify which mold piece this pin pegs into
        const probeW = Math.max(plan.throatW, em.concreteOuterW) + 2 * opts.clearanceMm + 4.0;
        const probeH = Math.max(plan.throatH, em.concreteOuterH) + 2 * opts.clearanceMm + 4.0;
        const probeLen = Math.max(2.0, sStopMm - 0.3);
        const probeLocal = scope.track(
          wasm.Manifold.cube([probeLen, probeW, probeH], false).translate([0.3, -probeW / 2, -probeH / 2])
        );
        pinCollarProbes.push(scope.track(probeLocal.transform(frameMat)));
        builtLocal.push({ plan, geo, frameMat, worldPin, fVec, uVec, vVec, sStopMm });
      }

      const finalWorldPins = builtLocal.map(b => b.worldPin);
      const roleOrder = { collinear: 0, spine: 1, branch: 2, independent: 3 };
      const orderIdx = builtLocal.map((_, idx) => idx).sort((a, b) => (roleOrder[builtLocal[a].plan.role] - roleOrder[builtLocal[b].plan.role]) || (a - b));
      const finalizedPins = [];

      for (const i of orderIdx) {
        const bItem = builtLocal[i];
        if (finalizedPins.length > 0) {
          const trimCutters = [];
          for (const tIdx of finalizedPins) {
            const target = builtLocal[tIdx];
            const bbA = finalWorldPins[i].boundingBox();
            const bbT = finalWorldPins[tIdx].boundingBox();
            const pad = 0.5;
            if (
              bbA.max[0] < bbT.min[0] - pad || bbA.min[0] > bbT.max[0] + pad ||
              bbA.max[1] < bbT.min[1] - pad || bbA.min[1] > bbT.max[1] + pad ||
              bbA.max[2] < bbT.min[2] - pad || bbA.min[2] > bbT.max[2] + pad
            ) continue;
            const tPlan = target.plan;
            const clr = Math.min(0.18, opts.clearanceMm);
            const wExp = tPlan.throatW + 2 * clr;
            // Full height across both pins so a taller pin never leaves top/bottom C-prongs hooking around a shorter pin!
            const hExp = Math.max(tPlan.throatH, bItem.plan.throatH) + 6.0;
            const expLen = tPlan.tInward + 4.0;
            const targetTrimLocal = scope.track(
              wasm.Manifold.cube([expLen, wExp, hExp], false).translate([-tPlan.tInward - 2.0, -wExp / 2, -hExp / 2])
            );
            trimCutters.push(scope.track(targetTrimLocal.transform(target.frameMat)));
            trimCutters.push(scope.track(target.geo.localCutter.transform(target.frameMat)));
            // Also trim overlapping outer flanges/tabs with full clearance so neighboring pins never touch at 0.00 mm!
            const tWOut = Math.max(tPlan.throatW, tPlan.em.concreteOuterW);
            const tHOut = Math.max(tPlan.throatH, tPlan.em.concreteOuterH);
            const tWFl = tWOut + 2 * opts.flangeMm + 2 * clr;
            const tHFl = tHOut + 2 * opts.flangeMm + opts.tabLenMm + 2 * clr;
            const flTrimLocal = scope.track(
              wasm.Manifold.cube([opts.flangeThickMm + 2 * clr, tWFl, tHFl], false)
                .translate([target.sStopMm - clr, -tWFl / 2, -(tHOut + 2 * opts.flangeMm) / 2 - clr])
            );
            trimCutters.push(scope.track(flTrimLocal.transform(target.frameMat)));
            trimCutters.push(finalWorldPins[tIdx]);
          }
          if (trimCutters.length > 0) {
            const unionCutter = trimCutters.length === 1 ? trimCutters[0] : scope.track(wasm.Manifold.union(trimCutters));
            const trimmed = scope.track(finalWorldPins[i].subtract(unionCutter));
            const parts = trimmed.decompose();
            const tipTarget = [
              bItem.plan.em.outXY[0] + bItem.fVec[0] * (bItem.sStopMm + opts.flangeThickMm * 0.5),
              bItem.plan.em.outXY[1] + bItem.fVec[1] * (bItem.sStopMm + opts.flangeThickMm * 0.5),
              bItem.plan.em.z + bItem.fVec[2] * (bItem.sStopMm + opts.flangeThickMm * 0.5),
            ];
            let bestComp = null, bestD2 = Infinity;
            for (const c of parts) {
              scope.track(c);
              if (c.isEmpty() || c.volume() < 0.5) continue;
              const cb = c.boundingBox();
              const dx = Math.max(cb.min[0] - tipTarget[0], 0, tipTarget[0] - cb.max[0]);
              const dy = Math.max(cb.min[1] - tipTarget[1], 0, tipTarget[1] - cb.max[1]);
              const dz = Math.max(cb.min[2] - tipTarget[2], 0, tipTarget[2] - cb.max[2]);
              const d2 = dx * dx + dy * dy + dz * dz;
              if (d2 < bestD2) { bestD2 = d2; bestComp = c; }
            }
            if (bestComp) finalWorldPins[i] = bestComp;
          }
        }
        finalizedPins.push(i);
      }

      for (let i = 0; i < builtLocal.length; i++) {
        const bItem = builtLocal[i];
        const worldMf = finalWorldPins[i];
        pinCuttersWorld.push(worldMf);
        const ox = bItem.plan.em.outXY[0], oy = bItem.plan.em.outXY[1], oz = bItem.plan.em.z;
        const { fVec, uVec, vVec } = bItem;
        const worldToLocalMat = [
          fVec[0], uVec[0], vVec[0], 0,
          fVec[1], uVec[1], vVec[1], 0,
          fVec[2], uVec[2], vVec[2], 0,
          -(fVec[0] * ox + fVec[1] * oy + fVec[2] * oz),
          -(uVec[0] * ox + uVec[1] * oy + uVec[2] * oz),
          -(vVec[0] * ox + vVec[1] * oy + vVec[2] * oz),
          1,
        ];
        const localFinal = scope.track(worldMf.transform(worldToLocalMat));
        const printMf = scope.track(localFinal.transform(bItem.geo.localToPrintMat));
        const assembledMesh = manifoldToMbMm(worldMf);
        const printMesh = manifoldToMbMm(printMf);
        const pbb = printMf.boundingBox();
        pinResults.push({
          id: bItem.plan.em.id,
          label: bItem.plan.em.label,
          role: bItem.plan.role,
          connectedTo: bItem.plan.connectedTo,
          fireDir: bItem.fVec,
          assembledMesh,
          printMesh,
          qa: printMesh.verifyManifold(),
          sizeMm: {
            x: +(pbb.max[0] - pbb.min[0]).toFixed(1),
            y: +(pbb.max[1] - pbb.min[1]).toFixed(1),
            z: +(pbb.max[2] - pbb.min[2]).toFixed(1),
          },
        });
      }
      // Physical pin extraction order: start from reverse trim order, then topologically sort
      // so if pin A's outward pull ray grazes stationary pin B, pin B extracts first!
      for (let k = finalizedPins.length - 1; k >= 0; k--) {
        const idx = finalizedPins[k];
        pinExplodeEntries.push({
          id: builtLocal[idx].plan.em.id,
          fireDir: builtLocal[idx].fVec,
          mf: finalWorldPins[idx],
        });
      }
      if (pinExplodeEntries.length > 1) {
        const nP = pinExplodeEntries.length;
        const pBBs = pinExplodeEntries.map(pe => pe.mf.boundingBox());
        const deps = Array.from({ length: nP }, () => new Set()); // deps[a] contains b if b must extract before a
        for (let a = 0; a < nP; a++) {
          const peA = pinExplodeEntries[a];
          const [loA, hiA] = projRangeAABB(pBBs[a], peA.fireDir);
          const spanA = Math.max(25, (hiA - loA) + 20);
          const rayBB = unionAABB(pBBs[a], shiftAABB(pBBs[a], [peA.fireDir[0] * spanA, peA.fireDir[1] * spanA, peA.fireDir[2] * spanA]));
          for (let b = 0; b < nP; b++) {
            if (a === b || !aabbOverlaps(rayBB, pBBs[b], 0.5)) continue;
            if (sweptOverlapVol(peA.mf, pinExplodeEntries[b].mf, peA.fireDir, spanA) > 0.5) {
              deps[a].add(b);
            }
          }
        }
        const ordered = [];
        const used = new Array(nP).fill(false);
        for (let iter = 0; iter < nP; iter++) {
          let pick = -1;
          for (let i = 0; i < nP; i++) {
            if (used[i]) continue;
            let ready = true;
            for (const d of deps[i]) { if (!used[d]) { ready = false; break; } }
            if (ready) { pick = i; break; }
          }
          if (pick < 0) pick = used.findIndex(u => !u);
          used[pick] = true;
          ordered.push(pinExplodeEntries[pick]);
        }
        pinExplodeEntries.length = 0;
        pinExplodeEntries.push(...ordered);
      }
    }

    // 8. Subtract bunker cavity + pin guide-hole cutters from moldBlock, then strip detached slivers!
    let moldSolid = scope.track(moldBlock.subtract(bunkerForMold));
    if (pinCuttersWorld.length > 0) {
      const allCutters = scope.track(wasm.Manifold.union(pinCuttersWorld));
      moldSolid = scope.track(moldSolid.subtract(allCutters));
    }
    const moldComps = moldSolid.decompose();
    const anchored = [];
    for (const c of moldComps) {
      scope.track(c);
      if (c.isEmpty() || c.volume() < 5.0) continue;
      const cb = c.boundingBox();
      const touchesOuter = (
        cb.min[0] <= mMinX + 1.0 || cb.max[0] >= mMaxX - 1.0 ||
        cb.min[1] <= mMinY + 1.0 || cb.max[1] >= mMaxY - 1.0 ||
        cb.max[2] >= mMaxZ - 1.0
      );
      if (touchesOuter) anchored.push(c);
    }
    const moldClean = anchored.length === 1 ? anchored[0] : scope.track(wasm.Manifold.union(anchored));

    // 9. Partition moldClean into nondestructively removable interlocked pieces!
    const plan = planMoldPieces(spec, bunkerBbox, moldBbox, embrsMm, mmPerM, opts);
    if (plan.isMultiPiece && useSubCollar) {
      // Option C: Keep all complex upper mold parts at their compact ground-level height (reusable!),
      // and prepend 2 simple modular subterranean collar halves (z <= zSubSplit) that clip onto the bottom rim
      // via +Z alignment pegs and interlock with each other via vertical sliding dovetail rails!
      const subMidX = (bMinX + bMaxX) * 0.5;
      plan.pieces = [
        {
          id: 'podzemni-leva',
          label: 'Podzemní nástavec — levá polovina (volitelný díl)',
          role: 'subterranean',
          color: 0x7a6ca8,
          pullDir: [0, 0, -1],
          printFlip: false,
          subSplitZ: zSubSplit,
          makeRegion: (w, sc) => boxClip(w, sc, mMinX - 10, subMidX, mMinY - 10, mMaxY + 10, mMinZ - 10, zSubSplit),
        },
        {
          id: 'podzemni-prava',
          label: 'Podzemní nástavec — pravá polovina (volitelný díl)',
          role: 'subterranean',
          color: 0x9178b8,
          pullDir: [0, 0, -1],
          printFlip: false,
          subSplitZ: zSubSplit,
          makeRegion: (w, sc) => boxClip(w, sc, subMidX, mMaxX + 10, mMinY - 10, mMaxY + 10, mMinZ - 10, zSubSplit),
        },
        ...plan.pieces,
      ];
      plan.strategyLabel = `${plan.strategyLabel} + 2× volitelný podzemní nástavec`;
    }
    let rem = moldClean;
    const rawBuiltPieces = [];
    for (let idx = 0; idx < plan.pieces.length; idx++) {
      const def = plan.pieces[idx];
      let pieceMf;
      const reg = def.makeRegion(wasm, scope);
      if (!reg || idx === plan.pieces.length - 1) {
        pieceMf = rem;
        rem = null;
      } else {
        pieceMf = scope.track(rem.intersect(reg));
        // If tiny disconnected slivers broke off during cutting, keep only main component(s) and leave slivers in `rem`!
        const pComps = pieceMf.decompose();
        if (pComps.length > 1) {
          let maxV = 0;
          for (const c of pComps) { scope.track(c); if (c.volume() > maxV) maxV = c.volume(); }
          const keep = pComps.filter(c => c.volume() >= Math.max(80.0, maxV * 0.15));
          if (keep.length > 0 && keep.length < pComps.length) {
            pieceMf = keep.length === 1 ? keep[0] : scope.track(wasm.Manifold.union(keep));
          }
        }
        rem = scope.track(rem.subtract(pieceMf));
      }
      if (!pieceMf || pieceMf.isEmpty() || pieceMf.volume() < 2.0) continue;
      rawBuiltPieces.push({ def, mf: pieceMf });
    }

    // Clean any tiny detached micro-slivers (< 20 mm³) on the last piece too
    for (const bp of rawBuiltPieces) {
      const comps = bp.mf.decompose();
      if (comps.length > 1) {
        let best = null, bestV = 0;
        for (const c of comps) { scope.track(c); const v = c.volume(); if (v > bestV) { bestV = v; best = c; } }
        const keep = comps.filter(c => c.volume() >= Math.max(25.0, bestV * 0.05));
        bp.mf = keep.length === 1 ? keep[0] : scope.track(wasm.Manifold.union(keep));
      }
    }

    // 9b. Reorder pieces BEFORE adding keys so step-by-step assembly/disassembly is 100% connected
    //     (starts with 1 piece and every added piece touches the already-assembled body — zero levitating pieces!)
    if (plan.isMultiPiece && rawBuiltPieces.length > 2) {
      orderPiecesForConnectedAssembly(rawBuiltPieces, moldBbox);
    }

    // 10. Add kinematically clean interlocking alignment keys & sliding dovetail rails (zero withdrawal lock!)
    const interlockStats = addInterlockKeys(wasm, scope, rawBuiltPieces, plan, moldBbox, pinGuideBoxes, cleanCastMf, opts);
    const keyCount = interlockStats.total;

    // 10b. Bind each embrasure pin to the mold piece(s) whose guide hole it pegs into
    //      so exploded view translates each pin coaxially with its host piece's socket!
    for (let i = 0; i < pinResults.length; i++) {
      const probe = pinCollarProbes[i];
      const hits = [];
      if (probe) {
        const pbb = probe.boundingBox();
        for (const bp of rawBuiltPieces) {
          const bbb = bp.mf.boundingBox();
          if (
            pbb.max[0] < bbb.min[0] || pbb.min[0] > bbb.max[0] ||
            pbb.max[1] < bbb.min[1] || pbb.min[1] > bbb.max[1] ||
            pbb.max[2] < bbb.min[2] || pbb.min[2] > bbb.max[2]
          ) continue;
          const inter = scope.track(probe.intersect(bp.mf));
          const vol = inter.volume();
          if (vol > 0.1) hits.push({ id: bp.def.id, vol });
        }
      }
      hits.sort((a, b) => b.vol - a.vol);
      if (hits.length >= 2 && hits[1].vol > hits[0].vol * 0.35) {
        pinResults[i].hostPartId = null;
        pinResults[i].hostPartIds = [hits[0].id, hits[1].id];
        pinResults[i].hostPartWeights = [
          { id: hits[0].id, w: 0.5 },
          { id: hits[1].id, w: 0.5 },
        ];
      } else if (hits.length >= 1) {
        pinResults[i].hostPartId = hits[0].id;
        pinResults[i].hostPartIds = [hits[0].id];
        pinResults[i].hostPartWeights = [{ id: hits[0].id, w: 1.0 }];
      } else {
        pinResults[i].hostPartId = null;
        pinResults[i].hostPartIds = [];
        pinResults[i].hostPartWeights = [];
      }
    }

    // 10c. Plan collision-free sequential part-by-part disassembly schedule ("rozstřel")
    const explodePlan = buildSequentialExplodePlan(pinExplodeEntries, rawBuiltPieces, cleanCastMf, moldBbox);

    // 11. Convert finalized pieces to MeshBuilder (mm) & compute stats
    const partResults = [];
    let totalMoldVolMm3 = 0;
    let totalMoldAreaMm2 = 0;
    let maxPartXY = 0;

    for (let i = 0; i < rawBuiltPieces.length; i++) {
      const { def, mf } = rawBuiltPieces[i];
      const mb = manifoldToMbMm(mf);
      const bb = mf.boundingBox();
      const sx = +(bb.max[0] - bb.min[0]).toFixed(1);
      const sy = +(bb.max[1] - bb.min[1]).toFixed(1);
      const sz = +(bb.max[2] - bb.min[2]).toFixed(1);
      if (sx > maxPartXY) maxPartXY = sx;
      if (sy > maxPartXY) maxPartXY = sy;
      totalMoldVolMm3 += mf.volume();
      totalMoldAreaMm2 += mf.surfaceArea();

      partResults.push({
        id: def.id,
        label: def.label,
        role: def.role,
        color: def.color,
        stepOrder: i + 1,
        pullDir: def.pullDir,
        lPath: def.lPath || null,
        pullLabel: fmtPullDirCz(def.pullDir, def.lPath),
        printFlip: def.printFlip !== false,
        mesh: mb,
        qa: mb.verifyManifold(),
        sizeMm: { x: sx, y: sy, z: sz },
      });
    }

    const ghostMb = manifoldToMbMm(bunkerUni);
    const castForMoldGhostMb = manifoldToMbMm(cleanCastMf);
    const pinsPlateMb = pinResults.length ? buildPinsPrintPlate(pinResults, 4.5) : null;
    const dtMs = Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0);

    const warnings = [...skippedNotes, ...hygieneNotes];
    if (maxPartXY > 220) {
      warnings.push(`Největší díl formy má šířku/hloubku ${maxPartXY.toFixed(0)} mm — pro tisk na 220 mm podložce zmenšete měřítko nebo použijte velkoformátovou tiskárnu (250–350 mm).`);
    }

    const totalPinPairsConnected = pinResults.filter(p => p.connectedTo.length > 0).length;
    const moldVolCm3Raw = totalMoldVolMm3 / 1000;
    const moldAreaCm2Raw = totalMoldAreaMm2 / 100;
    const moldFilament = estimateFilamentFromVolumeAndArea(moldVolCm3Raw, moldAreaCm2Raw, {
      infillRatio: 0.18,
      shellThicknessMm: 1.4,
    });

    return {
      spec,
      opts,
      scaleDenom,
      mmPerM,
      splitAxis: plan.splitAxis,
      splitVal: plan.splitVal,
      isMultiPiece: plan.isMultiPiece,
      strategyId: plan.strategyId,
      strategyLabel: plan.strategyLabel,
      keyCount,
      interlockStats,
      buildMs: dtMs,
      warnings,
      moldBbox,
      bunkerBbox,
      bunkerVolumeCm3: +(bunkerUni.volume() / 1000).toFixed(1),
      moldVolumeCm3: +moldVolCm3Raw.toFixed(1),
      moldPlaGrams: +moldFilament.plaGrams.toFixed(0),
      moldFilamentMeters: +moldFilament.filamentMeters.toFixed(1),
      connectedPinCount: totalPinPairsConnected,
      parts: partResults,
      // Legacy aliases for callers expecting halfA / halfB
      halfA: partResults[0],
      halfB: partResults[1] || partResults[0],
      bunkerGhost: ghostMb,
      castForMoldGhost: castForMoldGhostMb,
      pins: pinResults,
      explodePlan,
      pinsPlate: pinsPlateMb ? {
        label: `Sada čepů střílen — tiskový plát (${pinResults.length} ks)`,
        mesh: pinsPlateMb,
        qa: pinsPlateMb.verifyManifold(),
      } : null,
    };
  } finally {
    scope.dispose();
  }
}

// ============================================================================
// 10. PRINT PLATE PACKER FOR MODULAR PINS + STL & ZIP EXPORTERS
// ============================================================================
export function buildPinsPrintPlate(pins, gapMm = 4.5, maxRowW = 190) {
  const plate = new MeshBuilder(1e-4);
  let curX = 0, curY = 0, rowD = 0;

  for (const p of pins) {
    const mb = p.printMesh;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity;
    for (const [x, y, z] of mb.verts) {
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
      if (z < minZ) minZ = z;
    }
    const w = maxX - minX, d = maxY - minY;
    if (curX > 0 && curX + w > maxRowW) {
      curX = 0;
      curY += rowD + gapMm;
      rowD = 0;
    }
    const ox = curX - minX;
    const oy = curY - minY;
    const oz = -minZ;
    const vMap = mb.verts.map(([x, y, z]) => plate.addVertex(x + ox, y + oy, z + oz));
    for (const [a, b, c] of mb.faces) {
      plate.addTri(vMap[a], vMap[b], vMap[c]);
    }
    curX += w + gapMm;
    if (d > rowD) rowD = d;
  }
  return plate;
}

/** Export any mold shell/core part as binary STL oriented flat on Z = 0 for support-free printing. */
export function exportMoldPartSTL(part, headerText = 'rop2stl casting mold part') {
  return meshToBinarySTL(part.mesh, 1.0, {
    headerText,
    placeOnBed: true,
    centerXY: true,
    flipUpsideDown: part.printFlip !== false,
  });
}

/** Legacy alias for exportMoldPartSTL. */
export function exportMoldHalfSTL(halfPart, headerText = 'rop2stl casting mold half') {
  return exportMoldPartSTL(halfPart, headerText);
}

/** Export a single modular stepped pin standing upright on its flat depth-stop flange + pull tab (Z = 0, zero supports). */
export function exportPinSTL(pinPart, headerText = 'rop2stl stepped embrasure pin') {
  return meshToBinarySTL(pinPart.printMesh, 1.0, {
    headerText,
    placeOnBed: true,
    centerXY: true,
    flipUpsideDown: false,
  });
}

/** Export all modular pins packed together on one Z = 0 print plate. */
export function exportPinsPlateSTL(kit, headerText = 'rop2stl embrasure pins plate') {
  if (!kit || !kit.pinsPlate) return null;
  return meshToBinarySTL(kit.pinsPlate.mesh, 1.0, {
    headerText,
    placeOnBed: true,
    centerXY: true,
    flipUpsideDown: false,
  });
}

export function buildMoldReadmeText(kit) {
  const nParts = kit.parts.length;
  const il = kit.interlockStats;
  const lockDesc = il && il.rails > 0
    ? `${il.pegs}× lícovací kolík + ${il.rails}× posuvná rybina`
    : `${kit.keyCount}× lícovací kolík`;
  const hasSubCollar = kit.parts.some(p => p.role === 'subterranean');
  const lines = [
    `ŘOP2STL — ${nParts}dílná rozebíratelná forma na odlévání (silikon / sádra / pryskyřice)`,
    `================================================================================`,
    `Objekt:           ${kit.spec.name || kit.spec.id}`,
    `Měřítko:          1:${kit.scaleDenom} (1 m = ${kit.mmPerM.toFixed(2)} mm)`,
    `Konstrukce formy: ${kit.strategyLabel} (${nParts} dílů, ${lockDesc})`,
    `Rozměr formy:     ${kit.moldBbox.w} × ${kit.moldBbox.d} × ${kit.moldBbox.h} mm`,
    `Objem dutiny:     ~${kit.bunkerVolumeCm3} ml (orientační spotřeba odlévané hmoty)`,
    `Spotřeba plastu:  ~${kit.moldVolumeCm3} cm³ (~${kit.moldPlaGrams} g PLA / ~${kit.moldFilamentMeters} m filamentu při 18 % výplni)`,
    `Tloušťka stěny:   ${kit.opts.wallMm.toFixed(1)} mm`,
    `Vůle čepů/kolíků: ${kit.opts.clearanceMm.toFixed(2)} mm`,
    ``,
    `DÍLY FORMY A POŘADÍ ODHORMOVÁNÍ (NEDESTRUKTIVNÍ ROZEBRÁNÍ):`,
  ];
  if (hasSubCollar) {
    lines.push(`  Pozn.: Díly "podzemni-leva" a "podzemni-prava" jsou VOLITELNÝ podzemní nástavec —`);
    lines.push(`         horní formu lze odlévat i bez nich, nebo je zaklapnout na spodní obrubu`);
    lines.push(`         a odlít celý objekt včetně podzemního patra pro zapuštění do terénu.`);
  }
  if (kit.pins.length) {
    lines.push(`  0. NEJDŘÍVE vytáhněte rovně ven všechny čepy střílen (${kit.pins.length} ks) za vnější ouška.`);
  }
  for (const p of kit.parts) {
    lines.push(`  ${p.stepOrder}. ${p.label} — tah: ${p.pullLabel} (${p.sizeMm.x} × ${p.sizeMm.y} × ${p.sizeMm.z} mm)`);
  }
  lines.push(
    ``,
    `POSTUP 3D TISKU:`,
    `  1. Všechny díly formy (01..${String(nParts).padStart(2, '0')}-*.stl) jsou orientovány naplocho na Z = 0`,
    `     (stropní víko i stěny dnem dolů, jádra opěrnou plochou dolů).`,
    `     Tiskněte PLA/PETG, vrstva 0,16–0,20 mm, 3–4 perimetry, výplň 15–20 %.`,
    `  2. Čepy střílen (cepy-strilen-plat.stl) leží dorazovým límcem a ouškem naplocho`,
    `     na Z = 0 — tisk BEZ PODPOR.`,
    ``,
    `POSTUP ODLÉVÁNÍ:`,
    `  1. Složte díly formy na lícovací kolíky (stropní víko položte naplocho na stůl,`,
    `     nasaďte obvodové stěny a případná jádra) a pevně stáhněte gumičkami v drážkách.`,
    `     Spáry lze zvenku přelepit malířskou páskou proti prosáknutí řídké hmoty.`,
    `  2. Zasuňte všechny schodkové čepy střílen zvenku až na dorazový límec.`,
    `  3. Nalijte hmotu (silikon / sádru / pryskyřici) do otevřeného dna, odvzdušněte`,
    `     poklepáním a nechte plně vytvrdit.`,
    `  4. Po vytvrzení rozebírejte formu přesně v pořadí 0 → 1 → … → ${nParts} výše.`
  );
  if (kit.pins.length) {
    lines.push(``, `ČEPY STŘÍLEN (${kit.pins.length} ks):`);
    for (const p of kit.pins) {
      const conn = p.connectedTo.length ? ` → propojeno s: ${p.connectedTo.join(', ')}` : ' (samostatný tunýlek)';
      lines.push(`  - ${p.id} (${p.label}): ${p.sizeMm.x} × ${p.sizeMm.y} × ${p.sizeMm.z} mm${conn}`);
    }
  }
  if (kit.warnings.length) {
    lines.push(``, `POZNÁMKY:`);
    for (const w of kit.warnings) lines.push(`  ! ${w}`);
  }
  lines.push(``, `Generováno v ŘOP2STL — https://klepeto.kuzelovi.cz/rop/`);
  return lines.join('\r\n') + '\r\n';
}

export function buildMoldZip(kit, tag = 'rop2stl-forma') {
  const safeTag = String(tag || 'rop2stl-forma').replace(/[^a-zA-Z0-9._-]+/g, '-');
  const entries = [
    { name: 'NAVOD-ODLEVANI.txt', data: new TextEncoder().encode(buildMoldReadmeText(kit)) },
  ];
  for (let i = 0; i < kit.parts.length; i++) {
    const p = kit.parts[i];
    const num = String(i + 1).padStart(2, '0');
    const pid = String(p.id || `dil-${i + 1}`).replace(/[^a-zA-Z0-9._-]+/g, '-');
    entries.push({
      name: `${num}-${safeTag}-${pid}.stl`,
      data: exportMoldPartSTL(p, `${safeTag} ${pid}`),
    });
  }
  if (kit.pinsPlate) {
    const pNum = String(kit.parts.length + 1).padStart(2, '0');
    entries.push({
      name: `${pNum}-${safeTag}-cepy-strilen-plat.stl`,
      data: exportPinsPlateSTL(kit, `${safeTag} pins plate`),
    });
  }
  for (let i = 0; i < kit.pins.length; i++) {
    const p = kit.pins[i];
    const pid = String(p.id || i + 1).replace(/[^a-zA-Z0-9._-]+/g, '-');
    entries.push({
      name: `cepy/cep-${String(i + 1).padStart(2, '0')}-${pid}.stl`,
      data: exportPinSTL(p, `${safeTag} pin ${pid}`),
    });
  }
  return buildZipArchive(entries);
}
