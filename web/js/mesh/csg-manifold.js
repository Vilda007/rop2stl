// csg-manifold.js — Shared lazy manifold-3d WASM loader, MeshBuilder <-> Manifold converters,
// deterministic WASM heap disposal scope, exact solid volume/surface-area & FDM filament estimator,
// and 3D CSG overlap/clearance helpers.
//
// Used by:
//   - mold.js (2-piece casting mold CSG pipeline)
//   - pin-sockets.js (CSG blind roof pin sockets on non-flat/corrugated roofs)
//   - app-object.js (non-blocking WASM preload & accurate UI volume/filament weight)
//   - tools/qa-*.mjs (exact 3D CSG collision & clearance checks)

import { MeshBuilder } from '../geometry/polygon-ops.js?v=LATEST';

const CDN_MANIFOLD_WASM = 'https://cdn.jsdelivr.net/npm/manifold-3d@4.0.0/manifold.wasm';

let _wasmPromise = null;
let _wasmInstance = null;

/**
 * Lazily load and initialize the vendored manifold-3d@4.0.0 WASM module (singleton).
 * Works identically in Browser (self-hosted + jsDelivr fallback) and Node.js (`node:fs`).
 */
export function loadManifold() {
  if (_wasmPromise) return _wasmPromise;
  _wasmPromise = (async () => {
    if (typeof WebAssembly === 'undefined') {
      throw new Error('Tento prohlížeč nepodporuje WebAssembly, které je potřeba pro 3D CSG výpočty.');
    }
    const isNode = typeof process !== 'undefined' && process.versions && process.versions.node;
    const modUrl = new URL('../vendor/manifold/manifold.js?v=LATEST', import.meta.url);
    const wasmUrl = new URL('../vendor/manifold/manifold.wasm?v=LATEST', import.meta.url);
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
    _wasmInstance = wasm;
    return wasm;
  })().catch((err) => {
    _wasmPromise = null;
    _wasmInstance = null;
    throw err;
  });
  return _wasmPromise;
}

/** Synchronous accessor for the already-loaded Manifold WASM instance (or `null` if not ready yet). */
export function getLoadedManifold() {
  return _wasmInstance;
}

/**
 * Deterministic WASM heap disposal scope (prevents browser/mobile WASM memory leaks).
 * Wrap all Manifold/CrossSection allocations in `try { ... } finally { scope.dispose(); }`.
 */
export function createCsgScope() {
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

/**
 * Convert a `MeshBuilder` to a `wasm.Manifold`, scaling vertex coordinates by `scale`
 * (e.g. `spec.mmPerM` for meters -> mm, or `1.0` if already in mm).
 */
export function mbToManifold(wasm, mb, scale = 1.0, scope = null) {
  const verts = mb.verts;
  const faces = mb.faces;
  const nV = verts.length;
  const nF = faces.length;
  const vp = new Float32Array(nV * 3);
  for (let i = 0; i < nV; i++) {
    vp[i * 3]     = verts[i][0] * scale;
    vp[i * 3 + 1] = verts[i][1] * scale;
    vp[i * 3 + 2] = verts[i][2] * scale;
  }
  const tv = new Uint32Array(nF * 3);
  for (let i = 0; i < nF; i++) {
    tv[i * 3]     = faces[i][0];
    tv[i * 3 + 1] = faces[i][1];
    tv[i * 3 + 2] = faces[i][2];
  }
  const mesh = new wasm.Mesh({ numProp: 3, vertProperties: vp, triVerts: tv });
  mesh.merge();
  const mf = new wasm.Manifold(mesh);
  return scope ? scope.track(mf) : mf;
}

/**
 * Convert a `wasm.Manifold` back into a `MeshBuilder`, scaling coordinates by `scale`
 * (e.g. `1.0` to stay in mm, or `1 / mmPerM` to convert back to meters).
 */
export function manifoldToMb(mf, scale = 1.0, weldEps = 1e-4) {
  const mesh = mf.getMesh();
  const vp = mesh.vertProperties;
  const tv = mesh.triVerts;
  const stride = mesh.numProp || 3;
  const nV = vp.length / stride;
  const nF = tv.length / 3;
  const mb = new MeshBuilder(weldEps);
  const idxMap = new Int32Array(nV);
  for (let i = 0; i < nV; i++) {
    const o = i * stride;
    idxMap[i] = mb.addVertex(vp[o] * scale, vp[o + 1] * scale, vp[o + 2] * scale);
  }
  for (let t = 0; t < nF; t++) {
    const o = t * 3;
    mb.addTri(idxMap[tv[o]], idxMap[tv[o + 1]], idxMap[tv[o + 2]]);
  }
  return mb;
}

/**
 * Decompose a raw Manifold into connected components, drop degenerate dust (< `minVol`),
 * and boolean-union overlapping sub-shells into a single clean, non-self-intersecting solid.
 */
export function unionDecomposed(wasm, rawMf, scope, minVol = 0.05) {
  const comps = rawMf.decompose();
  const valid = [];
  for (const c of comps) {
    if (scope) scope.track(c);
    if (!c.isEmpty() && c.volume() >= minVol) valid.push(c);
  }
  if (!valid.length) {
    const empty = wasm.Manifold.union([]);
    return scope ? scope.track(empty) : empty;
  }
  if (valid.length === 1) return valid[0];
  const merged = wasm.Manifold.union(valid);
  return scope ? scope.track(merged) : merged;
}

/**
 * Convenience: convert `MeshBuilder` -> `Manifold` (scaled by `scale`) and union any overlapping sub-shells.
 */
export function unionMbToManifold(wasm, mb, scale = 1.0, scope = null, minVol = 0.05) {
  const raw = mbToManifold(wasm, mb, scale, scope);
  return unionDecomposed(wasm, raw, scope, minVol);
}

// ============================================================================
// FDM / SLA PRINT VOLUME & FILAMENT WEIGHT ESTIMATOR (EXACT CSG METRICS)
// ============================================================================
export const PRINT_DEFAULTS = {
  infillRatio: 0.15,        // 15 % typical FDM infill
  shellThicknessMm: 1.20,   // ~3 perimeters (0.4 mm nozzle) / ~6 top-bottom layers average
  plaDensityGCm3: 1.24,     // standard PLA density [g/cm³]
  filamentDiamMm: 1.75,     // standard 1.75 mm FDM filament
};

/**
 * Estimate FDM PLA filament mass/length from exact solid volume (cm³) and surface area (cm²).
 * Using both volume and surface area accurately models thin walls (nearly 100 % solid perimeters)
 * as well as thick solid blocks (shell + `infillRatio` interior).
 */
export function estimateFilamentFromVolumeAndArea(volumeCm3, surfaceAreaCm2, opts = {}) {
  const infill = opts.infillRatio ?? PRINT_DEFAULTS.infillRatio;
  const shellCm = (opts.shellThicknessMm ?? PRINT_DEFAULTS.shellThicknessMm) / 10;
  const density = opts.plaDensityGCm3 ?? PRINT_DEFAULTS.plaDensityGCm3;
  const filDiamMm = opts.filamentDiamMm ?? PRINT_DEFAULTS.filamentDiamMm;

  const vSolid = Math.max(0, Number(volumeCm3) || 0);
  const aSurf = Math.max(0, Number(surfaceAreaCm2) || 0);
  // Note: for thin walls of thickness T, surface area covers both sides (2 * A_wall),
  // so an effective half-shell factor of 0.5 * shellCm * 2 = shellCm caps cleanly at vSolid.
  // Specifically, each face contributes `shellCm` inward, and opposing faces meet at T/2,
  // so exact thin-wall saturation is bounded smoothly by min(vSolid, aSurf * shellCm).
  // Use a smooth C1 saturation curve `vSolid * (1 - exp(-aSurf * shellCm / vSolid))`
  // which approaches `aSurf * shellCm` for thick solids and `vSolid` for thin walls without
  // over-estimating shell volume at corners/edges.
  const vShell = vSolid > 1e-6
    ? vSolid * (1 - Math.exp(-(aSurf * shellCm) / vSolid))
    : 0;
  const vInterior = Math.max(0, vSolid - vShell);
  const fdmVolCm3 = vShell + infill * vInterior;
  const plaGrams = fdmVolCm3 * density;
  const solidPlaGrams = vSolid * density;
  const filAreaCm2 = Math.PI * Math.pow(filDiamMm / 20, 2); // 1.75 mm -> 0.024053 cm²
  const filamentMeters = filAreaCm2 > 0 ? (fdmVolCm3 / filAreaCm2) / 100 : 0;

  return {
    volumeCm3: vSolid,
    surfaceAreaCm2: aSurf,
    fdmVolCm3,
    plaGrams,
    solidPlaGrams,
    filamentMeters,
    infillPct: Math.round(infill * 100),
  };
}

/**
 * Compute exact CSG-unioned volume (cm³), surface area (cm²), and FDM filament estimate for one `MeshBuilder`.
 * Eliminates double-counting of overlapping sub-shells (walls, embrasure frames, equipment, arches, pins).
 */
export function computeExactMeshMetrics(wasm, mb, scaleMmPerM = 1.0, printOpts = {}) {
  if (!wasm || !mb || !mb.faces || !mb.faces.length) {
    return {
      exact: false,
      volumeMm3: 0,
      surfaceAreaMm2: 0,
      components: 0,
      ...estimateFilamentFromVolumeAndArea(0, 0, printOpts),
    };
  }
  const scope = createCsgScope();
  try {
    const raw = mbToManifold(wasm, mb, scaleMmPerM, scope);
    const comps = raw.decompose();
    const valid = [];
    for (const c of comps) {
      scope.track(c);
      if (!c.isEmpty() && c.volume() >= 0.001) valid.push(c);
    }
    const uni = valid.length === 0
      ? scope.track(wasm.Manifold.union([]))
      : (valid.length === 1 ? valid[0] : scope.track(wasm.Manifold.union(valid)));
    const volumeMm3 = Math.max(0, uni.volume());
    const surfaceAreaMm2 = Math.max(0, uni.surfaceArea());
    return {
      exact: true,
      volumeMm3,
      surfaceAreaMm2,
      components: valid.length,
      ...estimateFilamentFromVolumeAndArea(volumeMm3 / 1000, surfaceAreaMm2 / 100, printOpts),
    };
  } finally {
    scope.dispose();
  }
}

/**
 * Fast pure-JS fallback volume & surface area estimate (when WASM has not loaded yet or is unavailable).
 * Note: may slightly over-count overlapping sub-shells inside merged parts.
 */
export function computeApproxMeshMetrics(mb, scaleMmPerM = 1.0, printOpts = {}) {
  if (!mb || !mb.faces || !mb.faces.length) {
    return {
      exact: false,
      volumeMm3: 0,
      surfaceAreaMm2: 0,
      ...estimateFilamentFromVolumeAndArea(0, 0, printOpts),
    };
  }
  const verts = mb.verts;
  const s = scaleMmPerM;
  const s2 = s * s;
  const s3 = s2 * s;
  let vol6 = 0;
  let area2 = 0;
  for (let i = 0; i < mb.faces.length; i++) {
    const [i0, i1, i2] = mb.faces[i];
    const a = verts[i0], b = verts[i1], c = verts[i2];
    vol6 += a[0] * (b[1] * c[2] - b[2] * c[1])
          - a[1] * (b[0] * c[2] - b[2] * c[0])
          + a[2] * (b[0] * c[1] - b[1] * c[0]);
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    area2 += Math.hypot(nx, ny, nz);
  }
  const volumeMm3 = Math.max(0, (vol6 / 6) * s3);
  const surfaceAreaMm2 = Math.max(0, (area2 * 0.5) * s2);
  return {
    exact: false,
    volumeMm3,
    surfaceAreaMm2,
    ...estimateFilamentFromVolumeAndArea(volumeMm3 / 1000, surfaceAreaMm2 / 100, printOpts),
  };
}

/**
 * Compute exact total & per-part print volume and filament weight for a list of `{ key, label, mesh }` entries.
 * Each printable part is boolean-unioned internally (removing internal overlap double-counting),
 * and separate printable parts are summed (since each is printed separately on the bed).
 */
export function computePrintablePartsMetrics(wasm, entries, scaleMmPerM = 1.0, printOpts = {}) {
  const parts = [];
  let totalVolumeCm3 = 0;
  let totalSurfaceAreaCm2 = 0;
  let totalFdmVolCm3 = 0;
  let totalPlaGrams = 0;
  let totalSolidPlaGrams = 0;
  let totalFilamentMeters = 0;
  let allExact = Boolean(wasm);

  for (const item of entries) {
    if (!item || !item.mesh || !item.mesh.faces || !item.mesh.faces.length) continue;
    let m;
    if (wasm) {
      try {
        m = computeExactMeshMetrics(wasm, item.mesh, scaleMmPerM, printOpts);
      } catch (_) {
        m = computeApproxMeshMetrics(item.mesh, scaleMmPerM, printOpts);
        allExact = false;
      }
    } else {
      m = computeApproxMeshMetrics(item.mesh, scaleMmPerM, printOpts);
      allExact = false;
    }
    parts.push({ key: item.key, label: item.label || item.key, ...m });
    totalVolumeCm3 += m.volumeCm3;
    totalSurfaceAreaCm2 += m.surfaceAreaCm2;
    totalFdmVolCm3 += m.fdmVolCm3;
    totalPlaGrams += m.plaGrams;
    totalSolidPlaGrams += m.solidPlaGrams;
    totalFilamentMeters += m.filamentMeters;
  }

  return {
    exact: allExact && parts.length > 0,
    parts,
    volumeCm3: totalVolumeCm3,
    surfaceAreaCm2: totalSurfaceAreaCm2,
    fdmVolCm3: totalFdmVolCm3,
    plaGrams: totalPlaGrams,
    solidPlaGrams: totalSolidPlaGrams,
    filamentMeters: totalFilamentMeters,
    infillPct: Math.round((printOpts.infillRatio ?? PRINT_DEFAULTS.infillRatio) * 100),
  };
}

// ============================================================================
// 3D CSG COLLISION & CLEARANCE HELPERS (QA / VERIFICATION)
// ============================================================================

/**
 * Carve vertical cylindrical cutouts (`[{ x, y, r }, ...]`, in meters) from a `MeshBuilder` (in meters)
 * using exact 3D Manifold CSG — handles both interior through-holes AND perimeter-straddling notches
 * that 2D earcut (`addLoftedCapWithHoles`) cannot punch. Mutates `mb.verts`/`mb.faces` in place.
 */
export function carveVerticalCutoutsCsg(wasm, mb, cutouts, mmPerM = 1.0, segs = 24) {
  if (!wasm || !mb || !mb.faces.length || !Array.isArray(cutouts) || !cutouts.length) return false;
  const scope = createCsgScope();
  try {
    const baseMf = unionMbToManifold(wasm, mb, mmPerM, scope, 0.001);
    if (baseMf.isEmpty()) return false;
    const bb = baseMf.boundingBox();
    const z0 = bb.min[2] - 2.0;
    const h = (bb.max[2] - bb.min[2]) + 4.0;
    const cutters = [];
    for (const c of cutouts) {
      if (!c || !(c.r > 0.01)) continue;
      const cyl = scope.track(wasm.Manifold.cylinder(h, c.r * mmPerM, -1, segs));
      cutters.push(scope.track(cyl.translate([c.x * mmPerM, c.y * mmPerM, z0])));
    }
    if (!cutters.length) return false;
    const diff = scope.track(wasm.Manifold.difference([baseMf, ...cutters]));
    const out = diff.getMesh();
    const stride = out.numProp || 3;
    const newVerts = [];
    for (let i = 0; i < out.vertProperties.length / stride; i++) {
      newVerts.push([
        out.vertProperties[i * stride] / mmPerM,
        out.vertProperties[i * stride + 1] / mmPerM,
        out.vertProperties[i * stride + 2] / mmPerM,
      ]);
    }
    const newFaces = [];
    for (let i = 0; i < out.triVerts.length; i += 3) {
      newFaces.push([out.triVerts[i], out.triVerts[i + 1], out.triVerts[i + 2]]);
    }
    mb.verts = newVerts;
    mb.faces = newFaces;
    return true;
  } finally {
    scope.dispose();
  }
}

/**
 * Measure exact 3D CSG solid intersection volume & minimum clearance gap between two `MeshBuilder` meshes.
 * Coordinates are scaled by `scale` (e.g. `spec.mmPerM` for mm output, or `1000` for real-scale mm).
 * Returns `{ overlapMm3, overlapBbox, overlapSpanMm, minGapMm }`.
 */
export function measureSolidOverlap(wasm, mbA, mbB, scale = 1.0, { searchGapMm = 20.0, minCompVol = 0.001 } = {}) {
  const scope = createCsgScope();
  try {
    const mfA = unionMbToManifold(wasm, mbA, scale, scope, minCompVol);
    const mfB = unionMbToManifold(wasm, mbB, scale, scope, minCompVol);
    if (mfA.isEmpty() || mfB.isEmpty()) {
      return { overlapMm3: 0, overlapBbox: null, overlapSpanMm: [0, 0, 0], minGapMm: Infinity };
    }
    const inter = scope.track(mfA.intersect(mfB));
    const overlapMm3 = inter.isEmpty() ? 0 : Math.max(0, inter.volume());
    let overlapBbox = null;
    let overlapSpanMm = [0, 0, 0];
    if (overlapMm3 > 0) {
      const bb = inter.boundingBox();
      overlapBbox = bb;
      overlapSpanMm = [
        bb.max[0] - bb.min[0],
        bb.max[1] - bb.min[1],
        bb.max[2] - bb.min[2],
      ];
    }
    let minGapMm = 0;
    if (overlapMm3 === 0 && typeof mfA.minGap === 'function') {
      minGapMm = mfA.minGap(mfB, searchGapMm);
    }
    return { overlapMm3, overlapBbox, overlapSpanMm, minGapMm };
  } finally {
    scope.dispose();
  }
}
