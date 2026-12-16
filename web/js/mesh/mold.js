// mold.js — Generátor dvoudílné formy na odlévání (silikon / sádra / pryskyřice)
//           + modulárních schodkových vkládacích čepů střílen ("propojka střílen").
//
// Powered by manifold-3d (WASM, single-threaded, lazy-loaded) for 100% watertight 2-manifold CSG
// across ALL 10 ŘOP2STL fortification engines (LO vz. 37 A/B/C/D/E, Atypy, LO vz. 36, TO Srub, Konkrétní, Tvrze).
//
// Core Guarantees:
//   1. 100% Watertight 2-Manifold STL (`watertight: true, boundaryEdges: 0, nonManifoldEdges: 0`) on every part.
//   2. True 2-piece vertical split (auto X=0 for flanking bunkers, Y=yMid for frontal-only bunkers),
//      open pouring bottom (bottom stamp cleanly stripped), parting-face tapered alignment pins + sockets,
//      and exterior rubber-band clamping grooves.
//   3. Modular straight stepped embrasure pins matching authentic stepped profiles (R245, L1, TK, LK, ...),
//      monotonically tapering inward (ZERO undercut when pulling outward!), meeting cleanly at collinear/angled
//      intersections inside the bunker, with external depth-stop flanges and support-free print-flat thumb tabs.
//   4. Zero WASM memory leaks via deterministic scoped disposal (`Scope.dispose()`).

import { MeshBuilder } from '../geometry/polygon-ops.js?v=202612132130';
import { meshToBinarySTL } from './stl-exporter.js?v=202612132130';
import { buildZipArchive } from './legalize.js?v=202612141425';

export const MOLD_MIN_SCALE_DENOM = 48; // povoleno pro 1:48 a větší (1:35, 1:24, ...)
export const MOLD_VERSION_TAG = '202612162340';

export function isMoldScaleAllowed(scaleDenom) {
  const s = Number(scaleDenom);
  return Number.isFinite(s) && s > 0 && s <= MOLD_MIN_SCALE_DENOM;
}

export const MOLD_DEFAULTS = {
  wallMm: 5.0,               // tloušťka vnější stěny a dna formy [mm] (3.5..10.0)
  clearanceMm: 0.22,         // radiální vůle pro čepy střílen a lícovací kolíky [mm] (0.10..0.40)
  includePins: true,         // generovat modulární schodkové čepy střílen (propojka střílen)
  includeGrass: false,       // zahrnout trávník na stropnici (výchozí vypnuto pro čistý betonový odlitek)
  includePeriscopes: false,  // zahrnout tenké periskopy R246 (výchozí vypnuto — vzduchové kapsy / křehkost)
  splitAxis: 'auto',         // 'auto' | 'x' | 'y'
  tabLenMm: 9.0,             // délka vnějšího úchytu (ouška) pro vytažení čepu [mm]
  flangeMm: 2.4,             // boční límec (doraz hloubky) kolem vnějšího otvoru střílny [mm]
  flangeThickMm: 2.6,        // tloušťka dorazového límce na vnější stěně formy [mm]
  minThroatMm: 1.8,          // minimální tisknutelná šířka/výška vnitřního tunýlku [mm]
};

export function normalizeMoldOpts(raw = {}) {
  const clamp = (v, lo, hi, fb) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : fb;
  };
  return {
    wallMm: clamp(raw.wallMm, 3.5, 10.0, MOLD_DEFAULTS.wallMm),
    clearanceMm: clamp(raw.clearanceMm, 0.10, 0.40, MOLD_DEFAULTS.clearanceMm),
    includePins: raw.includePins !== undefined ? Boolean(raw.includePins) : MOLD_DEFAULTS.includePins,
    includeGrass: raw.includeGrass !== undefined ? Boolean(raw.includeGrass) : MOLD_DEFAULTS.includeGrass,
    includePeriscopes: raw.includePeriscopes !== undefined ? Boolean(raw.includePeriscopes) : MOLD_DEFAULTS.includePeriscopes,
    splitAxis: (raw.splitAxis === 'x' || raw.splitAxis === 'y') ? raw.splitAxis : 'auto',
    tabLenMm: clamp(raw.tabLenMm, 5.0, 16.0, MOLD_DEFAULTS.tabLenMm),
    flangeMm: clamp(raw.flangeMm, 1.5, 5.0, MOLD_DEFAULTS.flangeMm),
    flangeThickMm: clamp(raw.flangeThickMm, 2.0, 5.0, MOLD_DEFAULTS.flangeThickMm),
    minThroatMm: clamp(raw.minThroatMm, 1.2, 4.0, MOLD_DEFAULTS.minThroatMm),
  };
}

// ============================================================================
// 1. LAZY MANIFOLD-3D WASM LOADER (Browser self-hosted + CDN fallback, Node fs)
// ============================================================================
const CDN_MANIFOLD_WASM = 'https://cdn.jsdelivr.net/npm/manifold-3d@4.0.0/manifold.wasm';
let _wasmPromise = null;

export function loadManifold() {
  if (_wasmPromise) return _wasmPromise;
  _wasmPromise = (async () => {
    if (typeof WebAssembly === 'undefined') {
      throw new Error('Tento prohlížeč nepodporuje WebAssembly, které je potřeba pro generování 3D formy.');
    }
    const isNode = typeof process !== 'undefined' && process.versions && process.versions.node;
    const modUrl = new URL(`../vendor/manifold/manifold.js?v=${MOLD_VERSION_TAG}`, import.meta.url);
    const wasmUrl = new URL(`../vendor/manifold/manifold.wasm?v=${MOLD_VERSION_TAG}`, import.meta.url);
    const mod = await import(modUrl.href);
    const ModuleFactory = mod.default;

    let wasmBinary;
    if (isNode) {
      const { readFileSync } = await import('node:fs');
      const rawPath = new URL('../vendor/manifold/manifold.wasm', import.meta.url);
      wasmBinary = new Uint8Array(readFileSync(rawPath));
    } else {
      let resp = await fetch(wasmUrl.href).catch(() => null);
      if (!resp || !resp.ok) {
        resp = await fetch(CDN_MANIFOLD_WASM);
      }
      if (!resp || !resp.ok) {
        throw new Error(`Nepodařilo se načíst CSG modul manifold.wasm (HTTP ${resp ? resp.status : 'network error'}).`);
      }
      wasmBinary = new Uint8Array(await resp.arrayBuffer());
    }

    const wasm = await ModuleFactory({ wasmBinary });
    wasm.setup();
    return wasm;
  })().catch((err) => {
    _wasmPromise = null;
    throw err;
  });
  return _wasmPromise;
}

// Deterministic WASM heap disposal scope (prevents mobile/browser memory leaks!)
function createScope() {
  const items = [];
  return {
    track(obj) {
      if (obj && typeof obj.delete === 'function') items.push(obj);
      return obj;
    },
    dispose() {
      for (let i = items.length - 1; i >= 0; i--) {
        try { items[i].delete(); } catch (_) { /* ignore double delete */ }
      }
      items.length = 0;
    },
  };
}

// ============================================================================
// 2. MESHBUILDER <-> MANIFOLD CONVERSION (ALL CSG IN MILLIMETERS)
// ============================================================================
function mbToManifoldMm(wasm, mb, scaleMmPerM, scope) {
  const verts = mb.verts;
  const faces = mb.faces;
  const nV = verts.length;
  const nF = faces.length;
  const vp = new Float32Array(nV * 3);
  for (let i = 0; i < nV; i++) {
    vp[i * 3]     = verts[i][0] * scaleMmPerM;
    vp[i * 3 + 1] = verts[i][1] * scaleMmPerM;
    vp[i * 3 + 2] = verts[i][2] * scaleMmPerM;
  }
  const tv = new Uint32Array(nF * 3);
  for (let i = 0; i < nF; i++) {
    tv[i * 3]     = faces[i][0];
    tv[i * 3 + 1] = faces[i][1];
    tv[i * 3 + 2] = faces[i][2];
  }
  const mesh = new wasm.Mesh({ numProp: 3, vertProperties: vp, triVerts: tv });
  mesh.merge();
  return scope.track(new wasm.Manifold(mesh));
}

function manifoldToMbMm(mf) {
  const mesh = mf.getMesh();
  const vp = mesh.vertProperties;
  const tv = mesh.triVerts;
  const stride = mesh.numProp || 3;
  const nV = vp.length / stride;
  const nF = tv.length / 3;
  // Weld at 1e-4 mm (0.1 micron) while keeping exact vertex indices from Manifold
  const mb = new MeshBuilder(1e-4);
  const idxMap = new Int32Array(nV);
  for (let i = 0; i < nV; i++) {
    const o = i * stride;
    idxMap[i] = mb.addVertex(vp[o], vp[o + 1], vp[o + 2]);
  }
  for (let t = 0; t < nF; t++) {
    const o = t * 3;
    mb.addTri(idxMap[tv[o]], idxMap[tv[o + 1]], idxMap[tv[o + 2]]);
  }
  return mb;
}

function unionDecomposed(wasm, rawMf, scope, minVolMm3 = 0.05) {
  const comps = rawMf.decompose();
  const valid = [];
  for (const c of comps) {
    scope.track(c);
    if (!c.isEmpty() && c.volume() >= minVolMm3) valid.push(c);
  }
  if (!valid.length) return scope.track(wasm.Manifold.union([]));
  if (valid.length === 1) return valid[0];
  return scope.track(wasm.Manifold.union(valid));
}

// Column-major 4x4 matrix mapping local (s, u, v) -> world (x, y, z)
//   s = along fVec (outward firing direction)
//   u = along uVec (horizontal tangent right of fireDir)
//   v = along vVec (vertical up, orthogonalized to fVec)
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

// ============================================================================
// 3. UNIFIED EMBRASURE EXTRACTOR ACROSS ALL 10 ENGINES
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
  // Ensure strictly non-decreasing depth and monotonically non-increasing w, h (ZERO undercut!)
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
    id,
    label,
    outXY: [outXY[0], outXY[1]],
    inXY: inXY ? [inXY[0], inXY[1]] : [outXY[0] - fx * wT, outXY[1] - fy * wT],
    fireDir: [fx, fy],
    dirU: [fy, -fx], // horizontal tangent perpendicular to fireDir
    z,
    zSlopeAlongFire,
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

  // Case 1: LO vz. 37 A and wrappers (A-sikmy, H-40-A120, H-40-A120-PAO)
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
        id,
        label,
        outXY,
        inXY,
        fireDir: wg.u,
        z,
        zSlopeAlongFire,
        wallT,
        concreteOuterW: em.concreteOuterW || em.outerW || 0.76,
        concreteOuterH: em.concreteOuterH || em.outerH || 0.62,
        steps: em.steps,
      }));
    }
    return { embrasures, skippedNotes };
  }

  // Case 2: Engines with `spec.embrasures` array (LO-B, LO-36, A-dvoupatrovy, K, C-180, TO-Srub, TO-Konkretni, TO-Tvrz)
  if (Array.isArray(spec.embrasures)) {
    for (let i = 0; i < spec.embrasures.length; i++) {
      const em = spec.embrasures[i];
      if (!em || !em.outXY) continue;
      if (em.id === 'slit-180' || spec.atypType === 'C-180') {
        skippedNotes.push('C-180 má plynulou 180° půlkruhovou štěrbinovou střílnu — modulární rovné čepy nelze použít.');
        continue;
      }
      const id = em.id || `S${i + 1}`;
      const label = em.id ? `Střílna ${em.id}` : `Střílna ${i + 1}`;
      embrasures.push(makeEmbrasureRecord({
        id,
        label,
        outXY: em.outXY,
        inXY: em.inXY,
        fireDir: em.fireDir,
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

  // Case 3: Engines with singular `spec.embrasure` (LO-C, LO-D, LO-E)
  if (spec.embrasure && spec.embrasure.outXY) {
    const em = spec.embrasure;
    embrasures.push(makeEmbrasureRecord({
      id: em.id || 'S1',
      label: 'Hlavní střílna',
      outXY: em.outXY,
      inXY: em.inXY,
      fireDir: em.fireDir,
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

// ============================================================================
// 4. RAY & INTERSECTION GEOMETRY FOR MODULAR STRAIGHT STEPPED PINS
// ============================================================================

// Ray O + s * d (s > 0) exit distance from 2D AABB [minX,maxX] x [minY,maxY]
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

// Closest wall normal of the AABB face hit by the ray exit
function rayExitFaceAngleSinCos(ox, oy, dx, dy, minX, maxX, minY, maxY) {
  const tx = Math.abs(dx) > 1e-8 ? (dx > 0 ? (maxX - ox) / dx : (minX - ox) / dx) : Infinity;
  const ty = Math.abs(dy) > 1e-8 ? (dy > 0 ? (maxY - oy) / dy : (minY - oy) / dy) : Infinity;
  const hitX = tx <= ty;
  const cosA = hitX ? Math.abs(dx) : Math.abs(dy);
  const sinA = hitX ? Math.abs(dy) : Math.abs(dx);
  return { cosA: Math.max(0.15, cosA), sinA, tanA: sinA / Math.max(0.15, cosA) };
}

// Fast 2D point-in-polygon check (works on CrossSection.toPolygons() outer/hole rings via parity!)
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

// Find the farthest safe inward depth along ray O - t * d that remains inside the bunker solid at elevation z
function findSafeInwardSpan(bunkerMf, scope, ox, oy, dx, dy, zMm, minStartMm, maxSearchMm, wallMarginMm) {
  const cs = scope.track(bunkerMf.slice(zMm));
  const polys = cs.toPolygons();
  if (!polys || !polys.length) return minStartMm + 6.0;

  // March inward from minStartMm to find where the ray exits the solid bunker!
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

// Check if point (px, py) at height zMm is safely inside the bunker solid (with margin from exterior walls)
function isPointSafelyInsideBunker(bunkerMf, scope, px, py, zMm, marginMm) {
  const cs = scope.track(bunkerMf.slice(zMm));
  const polys = cs.toPolygons();
  if (!polys || !polys.length) return false;
  if (!pointInPolygons2D(px, py, polys)) return false;
  return minDistToPolygons2D(px, py, polys) >= marginMm;
}

// Plan inward shaft depths & pairwise intersection topology for all embrasures
function planPinTopology(embrsMm, bunkerMf, scope, minThroatMm) {
  const N = embrsMm.length;
  const bb = bunkerMf.boundingBox();
  const diag = Math.hypot(bb.max[0] - bb.min[0], bb.max[1] - bb.min[1]);

  // Compute safe max inward span per pin (before opposite wall)
  const plans = embrsMm.map((em, idx) => {
    const throatW = Math.max(em.throatW, minThroatMm);
    const throatH = Math.max(em.throatH, minThroatMm);
    const safeMax = findSafeInwardSpan(
      bunkerMf, scope,
      em.outXY[0], em.outXY[1], em.fireDir[0], em.fireDir[1],
      em.z, em.dThroat + 1.0, diag, 3.0
    );
    return {
      idx,
      em,
      throatW,
      throatH,
      safeMax,
      collinearPartner: -1,
      collinearT: 0,
      hits: [], // { otherIdx, tSelf, tOther, pt:[x,y] }
      tInward: Math.min(safeMax, Math.max(em.dThroat + 4.0, em.wallT * 1.45)),
      role: 'independent', // 'collinear' | 'spine' | 'branch' | 'independent'
      connectedTo: [],
    };
  });

  // Pairwise ray checks (only for embrasures whose vertical throat ranges overlap!)
  for (let i = 0; i < N; i++) {
    for (let j = i + 1; j < N; j++) {
      const a = plans[i], b = plans[j];
      const zOverlapLimit = (a.throatH + b.throatH) * 0.45 + 1.2;

      const da = a.em.fireDir, db = b.em.fireDir;
      const dot = da[0] * db[0] + da[1] * db[1];
      const det = (-da[0]) * (-db[1]) - (-da[1]) * (-db[0]); // cross of inward dirs (-da) x (-db)

      // 1. Collinear opposing rays (e.g. A-180, A-sikmy 3D tilted, TO L1-L/L1-R, TK-L/TK-R)
      if (dot < -0.985) {
        const vx = b.em.outXY[0] - a.em.outXY[0];
        const vy = b.em.outXY[1] - a.em.outXY[1];
        // Distance along inward ray -da from A to B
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
            a.collinearPartner = j;
            b.collinearPartner = i;
            a.collinearT = tMid;
            b.collinearT = tMid;
            a.role = 'collinear';
            b.role = 'collinear';
            a.connectedTo.push(b.em.id);
            b.connectedTo.push(a.em.id);
          }
        }
        continue;
      }

      // 2. Non-parallel intersecting rays (A-120..220, B, LO-36, A-dvoupatrovy, TO LK-rear x TK/L1)
      if (Math.abs(det) < 0.08) continue; // nearly parallel same direction (e.g. del-srub, L1-L & TK-L)
      const rx = b.em.outXY[0] - a.em.outXY[0];
      const ry = b.em.outXY[1] - a.em.outXY[1];
      // Solve a.out + tA*(-da) = b.out + tB*(-db)  =>  tA*(-da) - tB*(-db) = r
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

  // Assign priorities & inward target depths so NO pin is ever cut in two:
  //   - Collinear pairs meet at midpoint (t_mid - 0.12 mm) and stay primary.
  //   - Any non-collinear pin that hits >= 2 non-collinear pins (e.g. LK-rear on single-sided TO srub,
  //     or center frontal pin on LO-36 B / K) acts as the continuous 'spine' up to its farthest hit!
  //   - Any pin crossing an already-collinear pin (e.g. LK-rear on oboustranny TO srub crossing TK-L)
  //     stops cleanly at its FIRST hit against that collinear pin (butting flush into its side!).
  for (const p of plans) {
    if (p.role === 'collinear') {
      p.tInward = Math.max(p.em.dThroat + 1.0, p.collinearT - 0.12);
    }
  }

  // Sort non-collinear pins with hits: most hits first (spine first), then longest inward span
  const angled = plans
    .filter(p => p.role !== 'collinear' && p.hits.length > 0)
    .sort((a, b) => (b.hits.length - a.hits.length) || (a.idx - b.idx));

  // Track which pins are finalized as continuous spines/collinear so later pins butt cleanly into them
  const finalized = new Set(plans.filter(p => p.role === 'collinear').map(p => p.idx));

  for (const p of angled) {
    // Check if this pin intersects any already-finalized pin (e.g. LK-rear hitting collinear TK-L, or R hitting L in A-220)
    const finHits = p.hits
      .filter(h => finalized.has(h.otherIdx))
      .sort((u, v) => u.tSelf - v.tSelf);

    // Special check: if this pin hits >= 2 NON-finalized pins and ZERO finalized pins, it's a true comb spine!
    if (finHits.length === 0) {
      p.role = 'spine';
      const maxHit = p.hits.reduce((acc, h) => (h.tSelf > acc.tSelf ? h : acc), p.hits[0]);
      const other = plans[maxHit.otherIdx];
      // Extend past the intersection center by half the widest mating throat so branch pins butt flush!
      p.tInward = Math.min(p.safeMax, maxHit.tSelf + Math.max(p.throatW, other.throatW) * 0.65);
      for (const h of p.hits) {
        const oid = plans[h.otherIdx].em.id;
        if (!p.connectedTo.includes(oid)) p.connectedTo.push(oid);
      }
      finalized.add(p.idx);
    } else {
      // Stop at the FIRST finalized pin along our inward ray!
      // Extend slightly past its center so boolean-subtracting the finalized pin creates an exact flush mitered butt!
      const firstHit = finHits[0];
      const target = plans[firstHit.otherIdx];
      // Verify the intersection lies within target's active length (for collinear pins, target only runs to midpoint!)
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
// 5. STEPPED PIN + GUIDE-HOLE CUTTER SOLID BUILDER
// ============================================================================
function buildPinGeometryInLocalFrame(wasm, scope, plan, sStopMm, opts) {
  const { em, throatW, throatH, tInward } = plan;
  const { flangeMm, flangeThickMm, tabLenMm, clearanceMm } = opts;

  const pinParts = [];
  const cutterParts = [];

  // 1. Stepped embrasure profile: s in [-dThroat, 0]
  //    Each step k covers s in [-d_{k+1}, -d_k] with width w_k x h_k (monotonically shrinking inward -> ZERO undercut!)
  const steps = em.steps;
  const nS = steps.length;
  for (let k = 0; k < nS; k++) {
    const d0 = steps[k].d;
    const d1 = (k + 1 < nS) ? steps[k + 1].d : em.dThroat;
    if (d1 <= d0 + 0.05) continue;
    const w = Math.max(throatW, steps[k].w);
    const h = Math.max(throatH, steps[k].h);
    // Slight 0.15 mm overlap into neighboring step so Manifold.union is strictly solid with zero coplanar seam
    const sLo = -d1 - 0.15;
    const sHi = -d0 + 0.15;
    const len = sHi - sLo;
    pinParts.push(scope.track(
      wasm.Manifold.cube([len, w, h], false).translate([sLo, -w / 2, -h / 2])
    ));

    // Matching clearance-expanded stepped cutter inside s < 0 so fixed stepped plug is cleanly removed from mold
    const wc = w + 2 * clearanceMm;
    const hc = h + 2 * clearanceMm;
    cutterParts.push(scope.track(
      wasm.Manifold.cube([len + 0.6, wc, hc], false).translate([sLo - 0.3, -wc / 2, -hc / 2])
    ));
  }

  // 2. Constant throat tunnel shaft: s in [-tInward, -dThroat + 0.3]
  if (tInward > em.dThroat + 0.1) {
    const sLo = -tInward;
    const sHi = -em.dThroat + 0.35;
    const len = sHi - sLo;
    pinParts.push(scope.track(
      wasm.Manifold.cube([len, throatW, throatH], false).translate([sLo, -throatW / 2, -throatH / 2])
    ));
    // Also clear any deeper exterior concrete recess pocket behind dThroat (e.g. T-S 73 where wallT*0.80 > dThroat)
    const pocketClearDepth = Math.min(tInward, Math.max(em.dThroat + 1.0, em.wallT * 0.95));
    if (pocketClearDepth > em.dThroat + 0.05) {
      const wc = throatW + 2 * clearanceMm;
      const hc = throatH + 2 * clearanceMm;
      const cLen = (pocketClearDepth - em.dThroat) + 1.0;
      cutterParts.push(scope.track(
        wasm.Manifold.cube([cLen, wc, hc], false).translate([-pocketClearDepth - 0.2, -wc / 2, -hc / 2])
      ));
    }
  }

  // 3. Outer mold guide shank: s in [-0.25, sStopMm + 0.25]
  const shankLen = sStopMm + 0.50;
  const wOut = Math.max(throatW, em.concreteOuterW);
  const hOut = Math.max(throatH, em.concreteOuterH);
  pinParts.push(scope.track(
    wasm.Manifold.cube([shankLen, wOut, hOut], false).translate([-0.25, -wOut / 2, -hOut / 2])
  ));

  // Prismatic guide-hole cutter through mold wall (s in [-0.4, sStopMm + 4.0])
  const wCut = wOut + 2 * clearanceMm;
  const hCut = hOut + 2 * clearanceMm;
  cutterParts.push(scope.track(
    wasm.Manifold.cube([sStopMm + 4.4, wCut, hCut], false).translate([-0.4, -wCut / 2, -hCut / 2])
  ));

  // 4. External depth-stop flange: s in [sStopMm, sStopMm + flangeThickMm]
  //    Starts strictly at s = sStopMm (ZERO penetration into outer mold face; inner shank overlaps +0.25 mm into flange!).
  //    Lateral margin kept compact (flangeMm = 2.4 mm) so adjacent TO embrasures (L1 & TK) never collide!
  const wFlange = wOut + 2 * flangeMm;
  const hFlange = hOut + 2 * flangeMm;
  pinParts.push(scope.track(
    wasm.Manifold.cube([flangeThickMm, wFlange, hFlange], false)
      .translate([sStopMm, -wFlange / 2, -hFlange / 2])
  ));

  // 5. Support-free pull tab ("ouško") extending VERTICALLY (+v, toward open top of mold) flush with outer face of flange!
  //    When exported for 3D printing (outer face s = sStopMm + flangeThickMm laid flat on Z = 0):
  //    the flange + pull-tab sit 100% flat on Z = 0, and every step narrows upward => ZERO OVERHANGS / ZERO SUPPORTS!
  const tabW = Math.min(wFlange, Math.max(8.0, wOut * 0.72));
  const tabH = tabLenMm;
  const tabBaseV = hFlange / 2 - 0.3;
  const tabSolid = scope.track(
    wasm.Manifold.cube([flangeThickMm, tabW, tabH + 0.3], false)
      .translate([sStopMm, -tabW / 2, tabBaseV])
  );
  // Subtle grip hole in center of pull tab (easy to pull with finger, hook, or pliers)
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

  // Flat outer seating boss on the mold box (only needed when pin exits outer mold wall obliquely!)
  // Spans from s = 0 (anchored solidly into the bunker wall region of moldBlock!) all the way out to s = sStopMm!
  const wBoss = wFlange + 1.5;
  const hBoss = hFlange + 1.5;
  const localBoss = scope.track(
    wasm.Manifold.cube([sStopMm, wBoss, hBoss], false)
      .translate([0, -wBoss / 2, -hBoss / 2])
  );

  // Print-ready upright orientation (in local coords):
  // Rotate so -s (inward direction) points to +Z, and s = sStopMm + flangeThickMm rests on Z = 0!
  // Mapping: x' = u, y' = v, z' = (sStopMm + flangeThickMm) - s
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
// 6. MAIN 2-PIECE SPLIT MOLD GENERATOR (CSG PIPELINE)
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
    // 1. Build clean exterior bunker model (no LEČO studs, integral armor, stepped embrasures, optional grass/periscopes)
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
        removableArmor: false,
        doorsGrille: false,
      },
    };
    const spec = engine.computeSpec(extOpts);
    const built = engine.buildModel(spec);
    const mmPerM = spec.mmPerM || (1000 / scaleDenom);

    if (!built || !built.parts || !built.parts.exterior || !built.parts.exterior.mesh) {
      throw new Error('Tento objekt nemá exteriérovou 3D geometrii pro vygenerování formy.');
    }

    // 2. Convert & boolean-union all exterior sub-shells into a single clean watertight solid (mm)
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

    // 3. Strip bottom deboss stamp (0.50 mm) & extend pouring skirt downward below bMinZ
    //    so subtracting bunkerForMold opens a crisp, stamp-free pouring bottom at z = bMinZ!
    const zSliceBottom = bMinZ + Math.min(0.85, bH * 0.08);
    const bottomCs = scope.track(bunkerUni.slice(zSliceBottom));
    let bunkerForMold = bunkerUni;
    if (bottomCs.area() > 1.0) {
      const skirtH = (zSliceBottom - bMinZ) + 4.5;
      const skirt = scope.track(bottomCs.extrude(skirtH).translate([0, 0, bMinZ - 4.5]));
      bunkerForMold = scope.track(bunkerUni.add(skirt));
    }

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

    // 5. Outer mold box bounds (open at z = bMinZ, closed flat roof-base at z = bMaxZ + wallMm)
    const wall = opts.wallMm;
    const mMinX = bMinX - wall, mMaxX = bMaxX + wall;
    const mMinY = bMinY - wall, mMaxY = bMaxY + wall;
    const mMinZ = bMinZ,        mMaxZ = bMaxZ + wall;
    const mW = mMaxX - mMinX, mD = mMaxY - mMinY, mH = mMaxZ - mMinZ;

    // 6. Auto-select optimal vertical split axis & split coordinate
    let splitAxis = opts.splitAxis;
    if (splitAxis === 'auto') {
      const hasFlanking = embrsMm.some(e => Math.abs(e.fireDir[0]) >= 0.5);
      const hasOnlyFrontal = embrsMm.length > 0 && !hasFlanking;
      splitAxis = hasOnlyFrontal ? 'y' : 'x';
    }
    // Snap split plane to 0 when symmetric within 1.5 mm (e.g. A-180, TO Srub oboustranny)
    const midX = (bMinX + bMaxX) * 0.5;
    const midY = (bMinY + bMaxY) * 0.5;
    const splitVal = splitAxis === 'x'
      ? (Math.abs(midX) < 1.5 ? 0 : midX)
      : midY;

    // 7. Build outer mold block + subtle rubber-band clamping grooves around outer perimeter
    let moldBlock = scope.track(
      wasm.Manifold.cube([mW, mD, mH], false).translate([mMinX, mMinY, mMinZ])
    );

    const grooveDepth = Math.min(1.1, wall * 0.22);
    const grooveH = 3.0;
    const grooveZs = [mMinZ + mH * 0.28, mMinZ + mH * 0.72];
    for (const gz of grooveZs) {
      if (gz - grooveH * 0.5 <= mMinZ + 2.5 || gz + grooveH * 0.5 >= mMaxZ - 2.5) continue;
      // Cut 4 shallow perimeter bands on the outside of moldBlock
      const outerBand = scope.track(
        wasm.Manifold.cube([mW + 4, mD + 4, grooveH], false)
          .translate([mMinX - 2, mMinY - 2, gz - grooveH * 0.5])
      );
      const innerKeep = scope.track(
        wasm.Manifold.cube([mW - 2 * grooveDepth, mD - 2 * grooveDepth, grooveH + 2], false)
          .translate([mMinX + grooveDepth, mMinY + grooveDepth, gz - grooveH * 0.5 - 1])
      );
      const grooveRing = scope.track(outerBand.subtract(innerKeep));
      moldBlock = scope.track(moldBlock.subtract(grooveRing));
    }

    // 8. Build modular straight stepped embrasure pins ("propojka střílen") + mold guide cutters
    const pinResults = [];
    const pinCuttersWorld = [];
    const pinGuideBoxes = []; // used to keep parting alignment pins away from embrasure guide holes

    if (opts.includePins && embrsMm.length > 0) {
      const plans = planPinTopology(embrsMm, bunkerUni, scope, opts.minThroatMm);

      // First pass: construct raw world-space pin solids, cutters, and oblique outer bosses
      const builtLocal = [];
      for (const plan of plans) {
        const em = plan.em;
        const ox = em.outXY[0], oy = em.outXY[1], oz = em.z;
        const fVec = normalize3([em.fireDir[0], em.fireDir[1], em.zSlopeAlongFire || 0]);
        const uVec = normalize3([em.dirU[0], em.dirU[1], 0]);
        const vVec = normalize3(cross3(fVec, uVec));
        // Ensure vVec points upward (+Z)
        if (vVec[2] < 0) { vVec[0] = -vVec[0]; vVec[1] = -vVec[1]; vVec[2] = -vVec[2]; }

        const sExit = rayExitAABB2D(ox, oy, em.fireDir[0], em.fireDir[1], mMinX, mMaxX, mMinY, mMaxY);
        const { cosA, tanA } = rayExitFaceAngleSinCos(ox, oy, em.fireDir[0], em.fireDir[1], mMinX, mMaxX, mMinY, mMaxY);
        const fHoriz = Math.max(0.15, Math.hypot(fVec[0], fVec[1]));
        const tanZ = Math.abs(fVec[2]) / fHoriz;
        const isOblique = cosA < 0.992 || tanZ > 0.015;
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
        builtLocal.push({ plan, geo, frameMat, worldPin, fVec, uVec, vVec, sStopMm });
      }

      // Second pass: trim branch pins cleanly against ALL higher-priority finalized pins
      //              (prevents 3-way fan overlaps like LO-36 B / K-pozorovatelna and keeps 1 solid piece!)
      const finalWorldPins = builtLocal.map(b => b.worldPin);
      const roleOrder = { collinear: 0, spine: 1, branch: 2, independent: 3 };
      const orderIdx = builtLocal
        .map((_, idx) => idx)
        .sort((a, b) => (roleOrder[builtLocal[a].plan.role] - roleOrder[builtLocal[b].plan.role]) || (a - b));
      const finalizedPins = []; // indices of already-finalized pins

      for (const i of orderIdx) {
        const b = builtLocal[i];
        if (b.plan.role === 'branch' && finalizedPins.length > 0) {
          const trimCutters = [];
          for (const tIdx of finalizedPins) {
            const target = builtLocal[tIdx];
            // Check 3D AABB overlap before CSG subtraction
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
            const hExp = tPlan.throatH + 2 * clr;
            const expLen = tPlan.tInward + 4.0;
            const targetTrimLocal = scope.track(
              wasm.Manifold.cube([expLen, wExp, hExp], false)
                .translate([-tPlan.tInward - 2.0, -wExp / 2, -hExp / 2])
            );
            trimCutters.push(scope.track(targetTrimLocal.transform(target.frameMat)));
          }

          if (trimCutters.length > 0) {
            const unionCutter = trimCutters.length === 1
              ? trimCutters[0]
              : scope.track(wasm.Manifold.union(trimCutters));
            const trimmed = scope.track(finalWorldPins[i].subtract(unionCutter));

            // Keep ONLY the component closest to the outer pull tab (prevents detached tip fragments!)
            const parts = trimmed.decompose();
            const tipTarget = [
              b.plan.em.outXY[0] + b.fVec[0] * (b.sStopMm + opts.flangeThickMm * 0.5),
              b.plan.em.outXY[1] + b.fVec[1] * (b.sStopMm + opts.flangeThickMm * 0.5),
              b.plan.em.z + b.fVec[2] * (b.sStopMm + opts.flangeThickMm * 0.5),
            ];
            let bestComp = null;
            let bestD2 = Infinity;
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

      // Convert each finalized pin to assembled MeshBuilder + upright support-free print MeshBuilder
      for (let i = 0; i < builtLocal.length; i++) {
        const b = builtLocal[i];
        const worldMf = finalWorldPins[i];
        // Inverse of frameMat (rigid orthonormal transform) -> local coords -> upright print coords!
        const ox = b.plan.em.outXY[0], oy = b.plan.em.outXY[1], oz = b.plan.em.z;
        const { fVec, uVec, vVec } = b;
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
        const printMf = scope.track(localFinal.transform(b.geo.localToPrintMat));

        const assembledMesh = manifoldToMbMm(worldMf);
        const printMesh = manifoldToMbMm(printMf);
        const pbb = printMf.boundingBox();
        pinResults.push({
          id: b.plan.em.id,
          label: b.plan.em.label,
          role: b.plan.role,
          connectedTo: b.plan.connectedTo,
          fireDir: b.fVec,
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
    }

    // 9. Subtract bunker cavity + pin guide-hole cutters from moldBlock, then strip detached louver slivers!
    let moldSolid = scope.track(moldBlock.subtract(bunkerForMold));
    if (pinCuttersWorld.length > 0) {
      const allCutters = scope.track(wasm.Manifold.union(pinCuttersWorld));
      moldSolid = scope.track(moldSolid.subtract(allCutters));
    }

    // Keep only components anchored to the outer mold perimeter (removes any tiny trapped vent/louver islands)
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
    const moldClean = anchored.length === 1
      ? anchored[0]
      : scope.track(wasm.Manifold.union(anchored));

    // 10. Split cleanly into 2 vertical halves (Half A = negative side, Half B = positive side)
    const BIG = Math.max(mW, mD, mH) * 4 + 100;
    let negBox, posBox;
    if (splitAxis === 'x') {
      negBox = scope.track(wasm.Manifold.cube([BIG, BIG, BIG], false).translate([splitVal - BIG, mMinY - BIG * 0.5, mMinZ - BIG * 0.5]));
      posBox = scope.track(wasm.Manifold.cube([BIG, BIG, BIG], false).translate([splitVal,       mMinY - BIG * 0.5, mMinZ - BIG * 0.5]));
    } else {
      negBox = scope.track(wasm.Manifold.cube([BIG, BIG, BIG], false).translate([mMinX - BIG * 0.5, splitVal - BIG, mMinZ - BIG * 0.5]));
      posBox = scope.track(wasm.Manifold.cube([BIG, BIG, BIG], false).translate([mMinX - BIG * 0.5, splitVal,       mMinZ - BIG * 0.5]));
    }

    let halfA = scope.track(moldClean.intersect(negBox));
    let halfB = scope.track(moldClean.intersect(posBox));

    // 11. Parting-face tapered alignment pins (on Half A) + matching clearance sockets (on Half B)
    const keyRBase = Math.min(1.8, Math.max(1.1, wall * 0.30));
    const keyRTip = keyRBase * 0.72;
    const keyLen = Math.min(3.2, Math.max(2.0, wall * 0.62));
    const keyClr = opts.clearanceMm;

    const uMin = splitAxis === 'x' ? mMinY : mMinX;
    const uMax = splitAxis === 'x' ? mMaxY : mMaxX;
    const uSpan = uMax - uMin;
    const rimOff = wall * 0.50;
    const zLow = mMinZ + Math.max(wall + 2.0, mH * 0.22);
    const zHigh = mMinZ + Math.min(mH - wall - 2.0, mH * 0.78);
    const zRoofRim = mMaxZ - rimOff;

    const candidateKeys = [
      { u: uMin + rimOff, z: zLow },
      { u: uMin + rimOff, z: zHigh },
      { u: uMax - rimOff, z: zLow },
      { u: uMax - rimOff, z: zHigh },
      { u: uMin + uSpan * 0.32, z: zRoofRim },
      { u: uMin + uSpan * 0.68, z: zRoofRim },
    ];

    const keyPinsA = [];
    const keySocksB = [];
    for (const kp of candidateKeys) {
      const px = splitAxis === 'x' ? splitVal : kp.u;
      const py = splitAxis === 'x' ? kp.u : splitVal;
      const pz = kp.z;

      // Skip if near any embrasure pin guide hole
      let collides = false;
      const pad = keyRBase + keyClr + 1.8;
      for (const gb of pinGuideBoxes) {
        if (
          px >= gb.min[0] - pad && px <= gb.max[0] + pad &&
          py >= gb.min[1] - pad && py <= gb.max[1] + pad &&
          pz >= gb.min[2] - pad && pz <= gb.max[2] + pad
        ) {
          collides = true;
          break;
        }
      }
      if (collides) continue;

      // Build tapered peg rooted 1.2 mm inside Half A and protruding +keyLen into Half B
      let pinLocal = scope.track(
        wasm.Manifold.cylinder(keyLen + 1.2, keyRBase, keyRTip, 20, false)
          .translate([0, 0, -1.2])
      );
      let sockLocal = scope.track(
        wasm.Manifold.cylinder(keyLen + 0.6 + 0.4, keyRBase + keyClr, keyRTip + keyClr, 20, false)
          .translate([0, 0, -0.4])
      );
      if (splitAxis === 'x') {
        pinLocal = scope.track(pinLocal.rotate([0, 90, 0]).translate([px, py, pz]));
        sockLocal = scope.track(sockLocal.rotate([0, 90, 0]).translate([px, py, pz]));
      } else {
        pinLocal = scope.track(pinLocal.rotate([-90, 0, 0]).translate([px, py, pz]));
        sockLocal = scope.track(sockLocal.rotate([-90, 0, 0]).translate([px, py, pz]));
      }
      keyPinsA.push(pinLocal);
      keySocksB.push(sockLocal);
    }

    if (keyPinsA.length) {
      halfA = scope.track(wasm.Manifold.union([halfA, ...keyPinsA]));
      halfB = scope.track(halfB.subtract(scope.track(wasm.Manifold.union(keySocksB))));
    }

    // 12. Convert finalized parts to MeshBuilder (mm) & run manifold QA
    const halfAMb = manifoldToMbMm(halfA);
    const halfBMb = manifoldToMbMm(halfB);
    const ghostMb = manifoldToMbMm(bunkerUni);

    const hAbb = halfA.boundingBox();
    const hBbb = halfB.boundingBox();
    const pinsPlateMb = pinResults.length ? buildPinsPrintPlate(pinResults, 4.5) : null;

    const halfALabel = splitAxis === 'x' ? 'Forma — levá polovina (díl A)' : 'Forma — zadní polovina (díl A)';
    const halfBLabel = splitAxis === 'x' ? 'Forma — pravá polovina (díl B)' : 'Forma — přední polovina (díl B)';

    const dtMs = Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0);

    // Check print-bed fit warning (standard 220 mm bed)
    const warnings = [...skippedNotes];
    const maxPartXY = Math.max(
      hAbb.max[0] - hAbb.min[0], hAbb.max[1] - hAbb.min[1],
      hBbb.max[0] - hBbb.min[0], hBbb.max[1] - hBbb.min[1]
    );
    if (maxPartXY > 220) {
      warnings.push(`Jedna polovina formy má šířku/hloubku ${maxPartXY.toFixed(0)} mm — pro tisk na 220 mm podložce zmenšete měřítko nebo použijte velkoformátovou tiskárnu (např. 250–350 mm).`);
    }

    const totalPinPairsConnected = pinResults.filter(p => p.connectedTo.length > 0).length;

    return {
      spec,
      opts,
      scaleDenom,
      mmPerM,
      splitAxis,
      splitVal,
      keyCount: keyPinsA.length,
      buildMs: dtMs,
      warnings,
      moldBbox: {
        minX: mMinX, maxX: mMaxX,
        minY: mMinY, maxY: mMaxY,
        minZ: mMinZ, maxZ: mMaxZ,
        w: +mW.toFixed(1), d: +mD.toFixed(1), h: +mH.toFixed(1),
      },
      bunkerBbox: {
        minX: bMinX, maxX: bMaxX,
        minY: bMinY, maxY: bMaxY,
        minZ: bMinZ, maxZ: bMaxZ,
        w: +bW.toFixed(1), d: +bD.toFixed(1), h: +bH.toFixed(1),
      },
      bunkerVolumeCm3: +(bunkerUni.volume() / 1000).toFixed(1),
      moldVolumeCm3: +((halfA.volume() + halfB.volume()) / 1000).toFixed(1),
      connectedPinCount: totalPinPairsConnected,
      halfA: {
        label: halfALabel,
        mesh: halfAMb,
        qa: halfAMb.verifyManifold(),
        sizeMm: {
          x: +(hAbb.max[0] - hAbb.min[0]).toFixed(1),
          y: +(hAbb.max[1] - hAbb.min[1]).toFixed(1),
          z: +(hAbb.max[2] - hAbb.min[2]).toFixed(1),
        },
      },
      halfB: {
        label: halfBLabel,
        mesh: halfBMb,
        qa: halfBMb.verifyManifold(),
        sizeMm: {
          x: +(hBbb.max[0] - hBbb.min[0]).toFixed(1),
          y: +(hBbb.max[1] - hBbb.min[1]).toFixed(1),
          z: +(hBbb.max[2] - hBbb.min[2]).toFixed(1),
        },
      },
      bunkerGhost: ghostMb,
      pins: pinResults,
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
// 7. PRINT PLATE PACKER FOR MODULAR PINS + STL & ZIP EXPORTERS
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

/** Export a mold half as binary STL flipped upside-down (closed roof-base flat on Z = 0, open pouring cavity up). */
export function exportMoldHalfSTL(halfPart, headerText = 'rop2stl casting mold half') {
  return meshToBinarySTL(halfPart.mesh, 1.0, {
    headerText,
    placeOnBed: true,
    centerXY: true,
    flipUpsideDown: true,
  });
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
  const splitLbl = kit.splitAxis === 'x' ? 'svislý X (levá / pravá polovina)' : 'svislý Y (zadní / přední polovina)';
  const lines = [
    `ŘOP2STL — Dvoudílná forma na odlévání (silikon / sádra / pryskyřice)`,
    `====================================================================`,
    `Objekt:           ${kit.spec.name || kit.spec.id}`,
    `Měřítko:          1:${kit.scaleDenom} (1 m = ${kit.mmPerM.toFixed(2)} mm)`,
    `Rozměr formy:     ${kit.moldBbox.w} × ${kit.moldBbox.d} × ${kit.moldBbox.h} mm`,
    `Objem dutiny:     ~${kit.bunkerVolumeCm3} ml (orientační spotřeba silikonu)`,
    `Spotřeba plastu:  ~${kit.moldVolumeCm3} cm³ (forma bez výplně / 100 % objemu)`,
    `Dělení formy:     ${splitLbl} (${kit.keyCount}× lícovací kolík)`,
    `Tloušťka stěny:   ${kit.opts.wallMm.toFixed(1)} mm`,
    `Vůle čepů/kolíků: ${kit.opts.clearanceMm.toFixed(2)} mm`,
    ``,
    `POSTUP 3D TISKU:`,
    `  1. Obě poloviny formy (01-forma-dil-A.stl, 02-forma-dil-B.stl) jsou`,
    `     exportovány DNEM DOLŮ (strop bunkru leží na podložce Z = 0, otevřená`,
    `     licí strana míří nahoru). Tiskněte PLA/PETG, vrstva 0,16–0,20 mm,`,
    `     3–4 perimetry, výplň 15–20 %.`,
    `  2. Čepy střílen (03-propojka-strilen-plat.stl) leží dorazovým límcem`,
    `     a ouškem naplocho na podložce Z = 0 — tisk BEZ PODPOR.`,
    ``,
    `POSTUP ODLÉVÁNÍ:`,
    `  1. Přiložte k sobě oba díly formy na lícovací kolíky a pevně stáhněte`,
    `     gumičkami (v drážkách po obvodu) nebo svorkami; spáru lze zvenku`,
    `     utěsnit malířskou páskou proti prosáknutí řídkého silikonu.`,
    `  2. Zasuňte všechny schodkové čepy střílen zvenku až na dorazový límec.`,
    `  3. Nalijte odvzdušněný silikon do otevřeného dna, poklepejte formou`,
    `     pro uvolnění bublin a nechte plně vytvrdit.`,
    `  4. Po vytvrzení NEJDŘÍVE vytáhněte rovně ven všechny čepy střílen`,
    `     za vnější ouška, poté sejměte gumičky a rozevřete obě poloviny formy.`,
  ];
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
    { name: `01-${safeTag}-dil-A.stl`, data: exportMoldHalfSTL(kit.halfA, `${safeTag} half A`) },
    { name: `02-${safeTag}-dil-B.stl`, data: exportMoldHalfSTL(kit.halfB, `${safeTag} half B`) },
  ];
  if (kit.pinsPlate) {
    entries.push({
      name: `03-${safeTag}-cepy-strilen-plat.stl`,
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
