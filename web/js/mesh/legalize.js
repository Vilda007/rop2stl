// legalize.js — "Legalizuj!" Watertight LEGO Brickifier Engine for ŘOP2STL (scales 1:48 & 1:35).
// Converts ANY built bunker model (LO vz. 37 A–E, Atypy, LO vz. 36, TO Srub, Tvrze, Konkrétní TO)
// into a true 100% watertight, real-LEGO-compatible interlocking brick kit:
//   - Standard LEGO grid: 8.0 × 8.0 × 9.6 mm (stud Ø 4.8 × 1.75 mm, bottom sockets Ø 5.10 × 2.10 mm).
//   - Exact parity scanline voxelization against watertight submeshes (preserving rooms, doorways, embrasures, ears, bells).
//   - Interlocking running-bond brick packer (2×4, 2×3, 2×2, 1×4, 1×3, 1×2, 1×1) maximizing cross-layer bridging.
//   - 100% manifold (bnd=0, nm=0) brick mesh generator with cached canonical templates.
//   - Automatic Z=0 print-plate shelf packer + zero-dependency pure-JS ZIP archive builder (plates + unique parts + layers + BOM).

import { MeshBuilder, ensureCCW, ensureCW } from '../geometry/polygon-ops.js?v=202612120001';
import { meshToBinarySTL } from './stl-exporter.js?v=202612120001';

export const LEGO_BRICK_PITCH = 8.0;     // mm per stud (exact LEGO standard)
export const LEGO_BRICK_H     = 9.6;     // mm per 1-brick course (3 plates × 3.2 mm)
export const LEGO_BRICK_INSET = 0.10;    // mm per side (0.20 mm total gap between adjacent bricks)
export const LEGO_STUD_R      = 2.40;    // Ø 4.80 mm top stud
export const LEGO_STUD_H      = 1.75;    // mm top stud height
export const LEGO_SOCK_R      = 2.56;    // Ø 5.12 mm bottom stud socket (+0.16 mm radial FDM clearance)
export const LEGO_SOCK_H      = 2.10;    // mm bottom socket depth (+0.35 mm vertical clearance)
export const LEGO_STUD_SEGS   = 12;

export const LEGALIZE_SCALES = [48, 35];

export const LEGO_PALETTE = {
  concrete: { name: 'Beton (světle šedá)',   slug: 'beton', color: 0x9aa3ad },
  metal:    { name: 'Ocel / pancíř (tm. šedá)', slug: 'ocel',  color: 0x4b545e },
  grass:    { name: 'Zához / tráva (zelená)', slug: 'trava', color: 0x5ea046 },
};

// Canonical brick dimensions in studs [sx, sy], sorted largest-first for greedy packing
const CANDIDATE_SIZES = [
  [4, 2], [2, 4],
  [3, 2], [2, 3],
  [2, 2],
  [4, 1], [1, 4],
  [3, 1], [1, 3],
  [2, 1], [1, 2],
  [1, 1],
];

// ============================================================================
// 1. WATERTIGHT CANONICAL LEGO BRICK TEMPLATE BUILDER (100% 2-manifold in mm!)
// ============================================================================
const brickTemplateCache = new Map();

function circleRing(cx, cy, r, segs) {
  const pts = [];
  for (let k = 0; k < segs; k++) {
    const a = (2 * Math.PI * k) / segs;
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return pts;
}

/**
 * Build a single 100% watertight LEGO brick (`sx × sy` studs, height `hMm`, centered in XY from 0..sx*8, 0..sy*8, Z = 0..hMm)
 * with true manifold top studs (Ø 4.8 × 1.75 mm) AND bottom stud sockets (Ø 5.12 × 2.10 mm).
 * Coordinates are stored directly in MILLIMETERS (pass scaleFactor = 1.0 to meshToBinarySTL).
 */
export function buildLegoBrickTemplateMm(sx, sy, hMm = LEGO_BRICK_H) {
  const key = `${sx}x${sy}x${hMm.toFixed(2)}`;
  if (brickTemplateCache.has(key)) return brickTemplateCache.get(key);

  const mb = new MeshBuilder(1e-4);
  const x0 = LEGO_BRICK_INSET;
  const y0 = LEGO_BRICK_INSET;
  const x1 = sx * LEGO_BRICK_PITCH - LEGO_BRICK_INSET;
  const y1 = sy * LEGO_BRICK_PITCH - LEGO_BRICK_INSET;
  const outerCCW = ensureCCW([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);

  const topHolesCW = [];
  const botHolesCW = [];
  const studsCCW = [];
  const socksCCW = [];
  const socksCW  = [];

  for (let ix = 0; ix < sx; ix++) {
    for (let iy = 0; iy < sy; iy++) {
      const cx = (ix + 0.5) * LEGO_BRICK_PITCH;
      const cy = (iy + 0.5) * LEGO_BRICK_PITCH;
      const stRaw = circleRing(cx, cy, LEGO_STUD_R, LEGO_STUD_SEGS);
      const stCCW = ensureCCW(stRaw);
      const stCW  = ensureCW(stRaw);
      studsCCW.push(stCCW);
      topHolesCW.push(stCW);

      const skRaw = circleRing(cx, cy, LEGO_SOCK_R, LEGO_STUD_SEGS);
      const skCCW = ensureCCW(skRaw);
      const skCW  = ensureCW(skRaw);
      socksCCW.push(skCCW);
      socksCW.push(skCW);
      botHolesCW.push(skCW);
    }
  }

  // Outer 4 vertical brick walls (0 .. hMm)
  for (let i = 0; i < 4; i++) {
    mb.addVerticalWall(outerCCW[i], outerCCW[(i + 1) % 4], 0, hMm);
  }

  // Top cap with stud cutouts + extruded manifold studs (hMm .. hMm + STUD_H)
  mb.addHorizontalCap(outerCCW, topHolesCW, hMm, true);
  for (const stCCW of studsCCW) {
    for (let k = 0; k < stCCW.length; k++) {
      mb.addVerticalWall(stCCW[k], stCCW[(k + 1) % stCCW.length], hMm, hMm + LEGO_STUD_H);
    }
    mb.addHorizontalCap(stCCW, [], hMm + LEGO_STUD_H, true);
  }

  // Bottom cap with socket cutouts + recessed blind stud sockets (0 .. SOCK_H)
  mb.addHorizontalCap(outerCCW, botHolesCW, 0, false);
  for (let s = 0; s < socksCW.length; s++) {
    const skCW = socksCW[s];
    const skCCW = socksCCW[s];
    for (let k = 0; k < skCW.length; k++) {
      mb.addVerticalWall(skCW[k], skCW[(k + 1) % skCW.length], 0, LEGO_SOCK_H);
    }
    mb.addHorizontalCap(skCCW, [], LEGO_SOCK_H, false);
  }

  brickTemplateCache.set(key, mb);
  return mb;
}

function appendTemplateTranslated(dstMb, tplMb, dx, dy, dz) {
  const baseIdx = dstMb.verts.length;
  // Direct fast append without weld-checking across separate bricks (each brick is already its own closed shell!)
  for (let i = 0; i < tplMb.verts.length; i++) {
    const v = tplMb.verts[i];
    dstMb.verts.push([v[0] + dx, v[1] + dy, v[2] + dz]);
  }
  for (let i = 0; i < tplMb.faces.length; i++) {
    const f = tplMb.faces[i];
    dstMb.faces.push([f[0] + baseIdx, f[1] + baseIdx, f[2] + baseIdx]);
  }
}

function templateToPositionsMm(tplMb, dx, dy, dz) {
  const out = new Float32Array(tplMb.faces.length * 9);
  let p = 0;
  for (let i = 0; i < tplMb.faces.length; i++) {
    const [a, b, c] = tplMb.faces[i];
    const va = tplMb.verts[a], vb = tplMb.verts[b], vc = tplMb.verts[c];
    out[p++] = va[0] + dx; out[p++] = va[1] + dy; out[p++] = va[2] + dz;
    out[p++] = vb[0] + dx; out[p++] = vb[1] + dy; out[p++] = vb[2] + dz;
    out[p++] = vc[0] + dx; out[p++] = vc[1] + dy; out[p++] = vc[2] + dz;
  }
  return out;
}

// ============================================================================
// 2. FAST 2D-HASHED VERTICAL SCANLINE VOXELIZER (EXACT PARITY ON WATERTIGHT MESH)
// ============================================================================
function normalizeMatGroup(key) {
  if (key === 'grass') return 'grass';
  if (key === 'metal') return 'metal';
  return 'concrete'; // concrete, concreteRoof, etc.
}

function collectStructuralSubmeshes(spec, parts) {
  const groups = { concrete: [], metal: [], grass: [] };
  const addPart = (p, skipGrass = false) => {
    if (!p || !p.submeshes) return;
    for (const sm of p.submeshes) {
      if (!sm.positionsMm || !sm.positionsMm.length) continue;
      if (skipGrass && sm.key === 'grass') continue;
      const g = normalizeMatGroup(sm.key);
      groups[g].push(sm.positionsMm);
    }
  };
  if (spec.opts.mode === 'exterior') {
    addPart(parts.exterior);
    addPart(parts.pancir);
    addPart(parts.grass);
    addPart(parts.mound);
  } else {
    addPart(parts.korpus);
    addPart(parts.horniPatro);
    addPart(parts.strecha);
    addPart(parts.pancir);
    if (parts.grass && !parts.grass.attachedToRoof) addPart(parts.grass);
    addPart(parts.mound);
  }
  return groups;
}

/**
 * Build a 2D spatial hash of triangles (cell size = LEGO_BRICK_PITCH) so vertical ray queries
 * touch only ~10-30 triangles instead of thousands.
 */
function buildTriGrid2D(arrays, minX, minY, cellSize, nx, ny) {
  const cells = new Array(nx * ny);
  const tris = []; // flat list of [ax,ay,az, bx,by,bz, cx,cy,cz]
  for (const arr of arrays) {
    for (let i = 0; i < arr.length; i += 9) {
      const ax = arr[i],     ay = arr[i + 1], az = arr[i + 2];
      const bx = arr[i + 3], by = arr[i + 4], bz = arr[i + 5];
      const cx = arr[i + 6], cy = arr[i + 7], cz = arr[i + 8];
      // Skip strictly vertical triangles (zero XY projection — vertical rays never cross them)
      const area2 = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      if (Math.abs(area2) < 1e-8) continue;

      const tIdx = tris.length;
      tris.push(ax, ay, az, bx, by, bz, cx, cy, cz, 1 / area2);

      const tMinX = Math.min(ax, bx, cx), tMaxX = Math.max(ax, bx, cx);
      const tMinY = Math.min(ay, by, cy), tMaxY = Math.max(ay, by, cy);
      const ix0 = Math.max(0, Math.floor((tMinX - minX) / cellSize));
      const ix1 = Math.min(nx - 1, Math.floor((tMaxX - minX) / cellSize));
      const iy0 = Math.max(0, Math.floor((tMinY - minY) / cellSize));
      const iy1 = Math.min(ny - 1, Math.floor((tMaxY - minY) / cellSize));
      for (let iy = iy0; iy <= iy1; iy++) {
        for (let ix = ix0; ix <= ix1; ix++) {
          const ci = iy * nx + ix;
          if (!cells[ci]) cells[ci] = [tIdx];
          else cells[ci].push(tIdx);
        }
      }
    }
  }
  return { tris, cells, nx, ny };
}

/**
 * Cast a vertical ray at (px, py) through a pre-indexed 2D triangle grid and return sorted Z intersections.
 * Uses tiny irrational nudge to avoid exact vertex/edge hits.
 */
function verticalRayZHits(grid, ci, px, py) {
  const bucket = grid.cells[ci];
  if (!bucket) return null;
  const tris = grid.tris;
  const hits = [];
  const qx = px + 1.37e-4;
  const qy = py + 2.11e-4;
  for (let k = 0; k < bucket.length; k++) {
    const o = bucket[k];
    const ax = tris[o],     ay = tris[o + 1], az = tris[o + 2];
    const bx = tris[o + 3], by = tris[o + 4], bz = tris[o + 5];
    const cx = tris[o + 6], cy = tris[o + 7], cz = tris[o + 8];
    const invA = tris[o + 9];
    // Barycentric coordinates in XY: det([B-A, C-A]) = area2 = 1 / invA
    const u = ((by - cy) * (qx - cx) + (cx - bx) * (qy - cy)) * invA;
    if (u < 0 || u > 1) continue;
    const v = ((cy - ay) * (qx - cx) + (ax - cx) * (qy - cy)) * invA;
    if (v < 0 || u + v > 1) continue;
    const w = 1 - u - v;
    hits.push(u * az + v * bz + w * cz);
  }
  if (!hits.length) return null;
  hits.sort((a, b) => a - b);
  return hits;
}

function isInsideSortedHits(hits, z) {
  if (!hits) return false;
  let inside = false;
  for (let i = 0; i < hits.length; i++) {
    if (hits[i] <= z) inside = !inside;
    else break;
  }
  return inside;
}

// ============================================================================
// 3. INTERLOCKING RUNNING-BOND BRICK PACKER
// ============================================================================
function packBricksForModel(voxels, nx, ny, nz) {
  // voxels[iz * ny * nx + iy * nx + ix] = null | 'concrete' | 'metal' | 'grass'
  const bricks = [];
  // Track which brick ID covers each cell of the previous layer (for cross-brick bridging score!)
  let prevLayerBrickId = new Int32Array(nx * ny).fill(-1);
  let prevLayerXSeam = new Uint8Array(nx * ny);
  let prevLayerYSeam = new Uint8Array(nx * ny);

  for (let iz = 0; iz < nz; iz++) {
    const layerOff = iz * ny * nx;
    const used = new Uint8Array(nx * ny);
    const currBrickId = new Int32Array(nx * ny).fill(-1);
    const currXSeam = new Uint8Array(nx * ny);
    const currYSeam = new Uint8Array(nx * ny);
    const preferX = (iz % 2) === 0;

    // Scan order shifts slightly on odd layers to naturally stagger running-bond joints!
    const yOrder = [];
    for (let iy = 0; iy < ny; iy++) yOrder.push(preferX ? iy : (ny - 1 - iy));
    const xOrder = [];
    for (let ix = 0; ix < nx; ix++) xOrder.push(preferX ? ix : (nx - 1 - ix));

    for (const iy of yOrder) {
      for (const ix of xOrder) {
        const idx2 = iy * nx + ix;
        if (used[idx2]) continue;
        const mat = voxels[layerOff + idx2];
        if (!mat) continue;

        let best = null;
        let bestScore = -1e9;

        for (let ci = 0; ci < CANDIDATE_SIZES.length; ci++) {
          const [bw, bd] = CANDIDATE_SIZES[ci];
          // Check anchor offset so reverse scan still packs cleanly
          const x0 = preferX ? ix : (ix - bw + 1);
          const y0 = preferX ? iy : (iy - bd + 1);
          if (x0 < 0 || y0 < 0 || x0 + bw > nx || y0 + bd > ny) continue;

          let fits = true;
          const bridged = new Set();
          for (let dy = 0; dy < bd && fits; dy++) {
            for (let dx = 0; dx < bw; dx++) {
              const c2 = (y0 + dy) * nx + (x0 + dx);
              if (used[c2] || voxels[layerOff + c2] !== mat) {
                fits = false;
                break;
              }
              const pb = prevLayerBrickId[c2];
              if (pb >= 0) bridged.add(pb);
            }
          }
          if (!fits) continue;

          const area = bw * bd;
          // Strongly favor larger standard bricks + bridging multiple bricks below + staggered seams!
          let score = area * 4.0;
          if (iz > 0 && bridged.size >= 2) score += (bridged.size - 1) * 3.8;
          if (iz > 0 && bridged.size >= 1) score += 1.0; // supported from below
          // Seam stagger bonus (avoid vertical straight-through seams!)
          if (iz > 0) {
            if (x0 > 0 && !prevLayerXSeam[y0 * nx + x0]) score += 1.4;
            if (y0 > 0 && !prevLayerYSeam[y0 * nx + x0]) score += 1.4;
          }
          // Alternating orientation preference
          if (preferX && bw > bd) score += 0.9;
          if (!preferX && bd > bw) score += 0.9;

          // Penalize leaving isolated 1×1 orphan cells directly adjacent to this brick
          let orphanPen = 0;
          const checkOrphan = (ox, oy) => {
            if (ox < 0 || oy < 0 || ox >= nx || oy >= ny) return;
            const oi = oy * nx + ox;
            if (used[oi] || voxels[layerOff + oi] !== mat) return;
            // Check if (ox, oy) has ANY free same-mat neighbor outside [x0..x0+bw-1, y0..y0+bd-1]
            let freeN = 0;
            for (const [nx1, ny1] of [[ox-1,oy],[ox+1,oy],[ox,oy-1],[ox,oy+1]]) {
              if (nx1 < 0 || ny1 < 0 || nx1 >= nx || ny1 >= ny) continue;
              if (nx1 >= x0 && nx1 < x0 + bw && ny1 >= y0 && ny1 < y0 + bd) continue;
              const ni = ny1 * nx + nx1;
              if (!used[ni] && voxels[layerOff + ni] === mat) { freeN++; break; }
            }
            if (freeN === 0) orphanPen += 3.2;
          };
          for (let dx = 0; dx < bw; dx++) { checkOrphan(x0 + dx, y0 - 1); checkOrphan(x0 + dx, y0 + bd); }
          for (let dy = 0; dy < bd; dy++) { checkOrphan(x0 - 1, y0 + dy); checkOrphan(x0 + bw, y0 + dy); }
          score -= orphanPen;

          if (score > bestScore) {
            bestScore = score;
            best = { x0, y0, bw, bd };
          }
        }

        if (!best) best = { x0: ix, y0: iy, bw: 1, bd: 1 };

        const brickId = bricks.length;
        const minS = Math.min(best.bw, best.bd);
        const maxS = Math.max(best.bw, best.bd);
        bricks.push({
          id: brickId,
          ix: best.x0,
          iy: best.y0,
          iz,
          sx: best.bw,
          sy: best.bd,
          mat,
          typeKey: `${minS}x${maxS}`, // canonical LEGO designation (e.g. "2x4", "1x3")
        });

        for (let dy = 0; dy < best.bd; dy++) {
          for (let dx = 0; dx < best.bw; dx++) {
            const c2 = (best.y0 + dy) * nx + (best.x0 + dx);
            used[c2] = 1;
            currBrickId[c2] = brickId;
          }
        }
        // Mark left/bottom seams of this brick for next layer's stagger scorer
        for (let dy = 0; dy < best.bd; dy++) currXSeam[(best.y0 + dy) * nx + best.x0] = 1;
        for (let dx = 0; dx < best.bw; dx++) currYSeam[best.y0 * nx + (best.x0 + dx)] = 1;
      }
    }

    prevLayerBrickId = currBrickId;
    prevLayerXSeam = currXSeam;
    prevLayerYSeam = currYSeam;
  }

  return bricks;
}

// ============================================================================
// 4. MAIN PUBLIC ENTRY: legalizeModel(spec, parts)
// ============================================================================
export function legalizeModel(spec, parts) {
  const matArrays = collectStructuralSubmeshes(spec, parts);
  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  let minZ = Infinity, maxZ = -Infinity;
  let totalVerts = 0;

  for (const list of Object.values(matArrays)) {
    for (const arr of list) {
      totalVerts += arr.length / 3;
      for (let i = 0; i < arr.length; i += 3) {
        const x = arr[i], y = arr[i + 1], z = arr[i + 2];
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
        if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
      }
    }
  }
  if (!totalVerts || !Number.isFinite(minX)) {
    return null;
  }

  // Align 8.0 mm LEGO grid symmetrically around the model center in XY and flush with minZ at Z=0
  const spanX = maxX - minX;
  const spanY = maxY - minY;
  const spanZ = maxZ - minZ;
  const nx = Math.max(1, Math.round(spanX / LEGO_BRICK_PITCH));
  const ny = Math.max(1, Math.round(spanY / LEGO_BRICK_PITCH));
  const nz = Math.max(1, Math.round(spanZ / LEGO_BRICK_H));
  const originX = (minX + maxX) / 2 - (nx * LEGO_BRICK_PITCH) / 2;
  const originY = (minY + maxY) / 2 - (ny * LEGO_BRICK_PITCH) / 2;
  const originZ = minZ;

  // Build 2D spatial hashes per material group
  const grids = {};
  for (const mKey of ['concrete', 'metal', 'grass']) {
    grids[mKey] = matArrays[mKey].length
      ? buildTriGrid2D(matArrays[mKey], originX, originY, LEGO_BRICK_PITCH, nx, ny)
      : null;
  }

  // Sample 5 XY points × 3 Z heights = 15 points per voxel cell
  const xyOffsets = [
    [0.50, 0.50],
    [0.24, 0.24],
    [0.76, 0.24],
    [0.24, 0.76],
    [0.76, 0.76],
  ];
  const zFracs = [0.22, 0.50, 0.78];
  const voxels = new Array(nx * ny * nz).fill(null);

  for (let iy = 0; iy < ny; iy++) {
    for (let ix = 0; ix < nx; ix++) {
      const ci = iy * nx + ix;
      // Pre-cast the 5 vertical rays per active material for this column
      const colHits = { concrete: [], metal: [], grass: [] };
      let anyHit = false;
      for (const mKey of ['concrete', 'metal', 'grass']) {
        const g = grids[mKey];
        if (!g || !g.cells[ci]) continue;
        for (let si = 0; si < xyOffsets.length; si++) {
          const px = originX + (ix + xyOffsets[si][0]) * LEGO_BRICK_PITCH;
          const py = originY + (iy + xyOffsets[si][1]) * LEGO_BRICK_PITCH;
          const h = verticalRayZHits(g, ci, px, py);
          colHits[mKey].push(h);
          if (h) anyHit = true;
        }
      }
      if (!anyHit) continue;

      for (let iz = 0; iz < nz; iz++) {
        let cConcrete = 0, cMetal = 0, cGrass = 0;
        for (let zi = 0; zi < zFracs.length; zi++) {
          const z = originZ + (iz + zFracs[zi]) * LEGO_BRICK_H;
          for (let si = 0; si < xyOffsets.length; si++) {
            const hC = colHits.concrete[si];
            const hM = colHits.metal[si];
            const hG = colHits.grass[si];
            if (hC && isInsideSortedHits(hC, z)) cConcrete++;
            if (hM && isInsideSortedHits(hM, z)) cMetal++;
            if (hG && isInsideSortedHits(hG, z)) cGrass++;
          }
        }
        const totalIn = cConcrete + cMetal + cGrass;
        // Occupancy threshold: >= 5 of 15 samples (33%) preserves thin 1:48 rear walls while keeping doorways/embrasures open!
        if (totalIn >= 5) {
          let mat = 'concrete';
          if (cGrass >= 4 && cGrass >= cConcrete * 0.65) mat = 'grass';
          else if (cMetal >= 4 && cMetal >= cConcrete * 0.80) mat = 'metal';
          voxels[iz * ny * nx + ci] = mat;
        }
      }
    }
  }

  // In exterior mode, hollow out strictly deep-buried concrete core voxels (>= 2 studs from every surface)
  // so exterior models stay 2-studs thick everywhere while saving ~50-60% filament & print time!
  if (spec.opts.mode === 'exterior') {
    const isSolidAt = (x, y, z) => {
      if (x < 0 || y < 0 || z < 0 || x >= nx || y >= ny || z >= nz) return false;
      return voxels[z * ny * nx + y * nx + x] !== null;
    };
    const toHollow = [];
    for (let iz = 1; iz < nz - 1; iz++) {
      for (let iy = 2; iy < ny - 2; iy++) {
        for (let ix = 2; ix < nx - 2; ix++) {
          const idx = iz * ny * nx + iy * nx + ix;
          if (voxels[idx] !== 'concrete') continue;
          if (
            isSolidAt(ix - 1, iy, iz) && isSolidAt(ix + 1, iy, iz) &&
            isSolidAt(ix, iy - 1, iz) && isSolidAt(ix, iy + 1, iz) &&
            isSolidAt(ix - 2, iy, iz) && isSolidAt(ix + 2, iy, iz) &&
            isSolidAt(ix, iy - 2, iz) && isSolidAt(ix, iy + 2, iz) &&
            isSolidAt(ix, iy, iz - 1) && isSolidAt(ix, iy, iz + 1)
          ) {
            toHollow.push(idx);
          }
        }
      }
    }
    for (const idx of toHollow) voxels[idx] = null;
  }

  // Pack voxels into interlocking running-bond LEGO bricks
  const bricks = packBricksForModel(voxels, nx, ny, nz);

  // Compute BOM (by material & canonical brick type) and per-layer stats
  const bomByMat = {};
  const bomTotal = new Map();
  const layerCounts = new Array(nz).fill(0);
  const layerBom = Array.from({ length: nz }, () => new Map());

  const cxMm = (nx * LEGO_BRICK_PITCH) / 2;
  const cyMm = (ny * LEGO_BRICK_PITCH) / 2;

  for (const b of bricks) {
    // World position in centered viewer mm (matching app-object.js centerXY!)
    b.xMm = b.ix * LEGO_BRICK_PITCH - cxMm;
    b.yMm = b.iy * LEGO_BRICK_PITCH - cyMm;
    b.zMm = b.iz * LEGO_BRICK_H;
    b.cxMm = b.xMm + (b.sx * LEGO_BRICK_PITCH) / 2;
    b.cyMm = b.yMm + (b.sy * LEGO_BRICK_PITCH) / 2;

    if (!bomByMat[b.mat]) bomByMat[b.mat] = new Map();
    bomByMat[b.mat].set(b.typeKey, (bomByMat[b.mat].get(b.typeKey) || 0) + 1);
    bomTotal.set(b.typeKey, (bomTotal.get(b.typeKey) || 0) + 1);
    layerCounts[b.iz]++;
    layerBom[b.iz].set(b.typeKey, (layerBom[b.iz].get(b.typeKey) || 0) + 1);
  }

  // Active layer range (trim any completely empty top layers)
  let actualLayers = nz;
  while (actualLayers > 1 && layerCounts[actualLayers - 1] === 0) actualLayers--;

  return {
    spec,
    grid: { nx, ny, nz: actualLayers, originX, originY, originZ, cxMm, cyMm },
    bricks,
    bomByMat,
    bomTotal,
    layerCounts: layerCounts.slice(0, actualLayers),
    layerBom: layerBom.slice(0, actualLayers),
    totalBricks: bricks.length,
    uniqueTypes: [...bomTotal.keys()].sort(sortTypeKeys),
  };
}

function sortTypeKeys(a, b) {
  const [aw, al] = a.split('x').map(Number);
  const [bw, bl] = b.split('x').map(Number);
  return (bw * bl) - (aw * al) || bl - al || bw - aw;
}

// ============================================================================
// 5. WATER-TIGHT STL PLATE PACKERS & LAYER / PART EXPORTERS
// ============================================================================

/**
 * Shelf-pack an array of bricks flat onto Z = 0 build plate (with `gapMm` spacing between bricks).
 * Returns `{ mesh, widthMm, depthMm, count }` where `mesh` is 100% watertight in mm (`scaleFactor = 1.0`).
 */
export function buildBrickPrintPlate(bricks, { gapMm = 2.2, maxRowWidthMm = 205 } = {}) {
  // Sort bricks by footprint area descending (cleanest shelf packing!)
  const sorted = [...bricks].sort((a, b) => {
    const asA = Math.min(a.sx, a.sy), alA = Math.max(a.sx, a.sy);
    const asB = Math.min(b.sx, b.sy), alB = Math.max(b.sx, b.sy);
    return (asB * alB) - (asA * alA) || alB - alA || asB - asA;
  });

  // Auto-choose neat square-ish row width if fewer bricks
  let totalArea = 0;
  for (const b of sorted) {
    totalArea += (Math.max(b.sx, b.sy) * LEGO_BRICK_PITCH + gapMm) * (Math.min(b.sx, b.sy) * LEGO_BRICK_PITCH + gapMm);
  }
  const targetW = Math.min(maxRowWidthMm, Math.max(72, Math.sqrt(totalArea * 1.18)));

  const mb = new MeshBuilder(1e-4);
  let curX = 0, curY = 0, rowH = 0, usedW = 0;

  for (const b of sorted) {
    // Orient each brick horizontally on plate (long side along X) for super clean rows
    const px = Math.max(b.sx, b.sy);
    const py = Math.min(b.sx, b.sy);
    const wMm = px * LEGO_BRICK_PITCH;
    const dMm = py * LEGO_BRICK_PITCH;
    if (curX > 0 && curX + wMm > targetW) {
      curX = 0;
      curY += rowH + gapMm;
      rowH = 0;
    }
    const tpl = buildLegoBrickTemplateMm(px, py, LEGO_BRICK_H);
    appendTemplateTranslated(mb, tpl, curX, curY, 0);
    curX += wMm + gapMm;
    if (curX - gapMm > usedW) usedW = curX - gapMm;
    if (dMm > rowH) rowH = dMm;
  }

  return {
    mesh: mb,
    widthMm: +(usedW).toFixed(1),
    depthMm: +(curY + rowH).toFixed(1),
    count: sorted.length,
  };
}

/**
 * Shelf-pack bricks into one or more standard 3D-printer bed plates (<= maxW × maxD mm, Z = 0).
 * Returns array of `{ mesh, widthMm, depthMm, count }`.
 */
export function buildBrickPrintPlates(bricks, { gapMm = 2.2, maxW = 205, maxD = 205 } = {}) {
  const sorted = [...bricks].sort((a, b) => {
    const asA = Math.min(a.sx, a.sy), alA = Math.max(a.sx, a.sy);
    const asB = Math.min(b.sx, b.sy), alB = Math.max(b.sx, b.sy);
    return (asB * alB) - (asA * alA) || alB - alA || asB - asA;
  });
  const plates = [];
  let mb = new MeshBuilder(1e-4);
  let curX = 0, curY = 0, rowH = 0, usedW = 0, count = 0;

  const flush = () => {
    if (!count) return;
    plates.push({ mesh: mb, widthMm: +(usedW).toFixed(1), depthMm: +(curY + rowH).toFixed(1), count });
    mb = new MeshBuilder(1e-4);
    curX = 0; curY = 0; rowH = 0; usedW = 0; count = 0;
  };

  for (const b of sorted) {
    const px = Math.max(b.sx, b.sy);
    const py = Math.min(b.sx, b.sy);
    const wMm = px * LEGO_BRICK_PITCH;
    const dMm = py * LEGO_BRICK_PITCH;
    if (curX > 0 && curX + wMm > maxW) {
      curX = 0;
      curY += rowH + gapMm;
      rowH = 0;
    }
    if (curY > 0 && curY + dMm > maxD) {
      flush();
    }
    const tpl = buildLegoBrickTemplateMm(px, py, LEGO_BRICK_H);
    appendTemplateTranslated(mb, tpl, curX, curY, 0);
    curX += wMm + gapMm;
    if (curX - gapMm > usedW) usedW = curX - gapMm;
    if (dMm > rowH) rowH = dMm;
    count++;
  }
  flush();
  return plates;
}

/**
 * Build a single assembled layer `iz` flat on Z = 0 (preserving its exact XY layout with LEGO gap).
 */
export function buildBrickLayerMesh(kit, iz) {
  const mb = new MeshBuilder(1e-4);
  let count = 0;
  for (const b of kit.bricks) {
    if (b.iz !== iz) continue;
    const tpl = buildLegoBrickTemplateMm(b.sx, b.sy, LEGO_BRICK_H);
    appendTemplateTranslated(mb, tpl, b.xMm, b.yMm, 0);
    count++;
  }
  return { mesh: mb, count };
}

/**
 * Build per-brick Three.js position arrays for live 3D viewer (fast, supports per-brick explode & color variation!).
 */
export function buildLegoViewerBricks(kit) {
  return kit.bricks.map((b) => {
    const tpl = buildLegoBrickTemplateMm(b.sx, b.sy, LEGO_BRICK_H);
    return {
      ...b,
      positionsMm: templateToPositionsMm(tpl, 0, 0, 0),
    };
  });
}

/**
 * Format Czech BOM + Layer-by-layer build guide text file.
 */
export function buildBomText(kit) {
  const s = kit.spec;
  const lines = [];
  lines.push(`ŘOP2STL — LEGALIZUJ! (LEGO stavebnice 1:${s.scaleDenom})`);
  lines.push(`Objekt: ${s.name || s.id}`);
  lines.push(`Mřížka: ${kit.grid.nx} × ${kit.grid.ny} výstupků × ${kit.grid.nz} vrstev (8,0 × 8,0 × 9,6 mm)`);
  lines.push(`Celkem kostek: ${kit.totalBricks} ks (${kit.uniqueTypes.length} unikátních typů)`);
  lines.push(`Kompatibilita: standardní rozteč 8,0 mm, výstupek Ø 4,80 × 1,75 mm, spodní otvor Ø 5,12 × 2,10 mm`);
  lines.push(`Web: https://klepeto.kuzelovi.cz/rop/`);
  lines.push('');
  lines.push('=== SOUPISKA KOSTEK PODLE BAREV (BOM) ===');
  for (const mKey of ['concrete', 'metal', 'grass']) {
    const m = kit.bomByMat[mKey];
    if (!m || !m.size) continue;
    let sum = 0;
    for (const v of m.values()) sum += v;
    lines.push(`\n[${LEGO_PALETTE[mKey].name}] — celkem ${sum} ks:`);
    for (const tk of [...m.keys()].sort(sortTypeKeys)) {
      lines.push(`  - kostka ${tk.padEnd(4)} : ${String(m.get(tk)).padStart(4)} ks`);
    }
  }
  lines.push('\n=== STAVEBNÍ NÁVOD PO VRSTVÁCH ===');
  for (let iz = 0; iz < kit.grid.nz; iz++) {
    const lm = kit.layerBom[iz];
    const summary = [...lm.keys()].sort(sortTypeKeys).map(tk => `${lm.get(tk)}× ${tk}`).join(', ');
    lines.push(`\nVrstva ${String(iz + 1).padStart(2, '0')} (${kit.layerCounts[iz]} ks): ${summary || 'prázdná'}`);
    const layerBricks = kit.bricks.filter(b => b.iz === iz);
    for (const b of layerBricks) {
      const orient = b.sx === b.sy ? '' : (b.sx > b.sy ? ' [vodorovně X]' : ' [svisle Y]');
      lines.push(`    (${String(b.ix + 1).padStart(2)}, ${String(b.iy + 1).padStart(2)})  ${b.typeKey}${orient}  [${LEGO_PALETTE[b.mat].slug}]`);
    }
  }
  return lines.join('\n') + '\n';
}

// ============================================================================
// 6. ZERO-DEPENDENCY PURE-JS ZIP ARCHIVE BUILDER (STORE METHOD + IEEE CRC32)
// ============================================================================
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/**
 * Create a standard ZIP archive (Uint8Array) from `{ name: string, data: Uint8Array | string }[]`.
 * Works identically in Browser and Node.js with zero external dependencies!
 */
export function buildZipArchive(entries) {
  const enc = new TextEncoder();
  const prepared = entries.map((e) => {
    const nameBytes = enc.encode(e.name);
    const dataBytes = (e.data instanceof Uint8Array) ? e.data : enc.encode(String(e.data));
    return { nameBytes, dataBytes, crc: crc32(dataBytes) };
  });

  let localTotal = 0;
  let cdTotal = 0;
  for (const p of prepared) {
    localTotal += 30 + p.nameBytes.length + p.dataBytes.length;
    cdTotal += 46 + p.nameBytes.length;
  }
  const out = new Uint8Array(localTotal + cdTotal + 22);
  const view = new DataView(out.buffer);
  let off = 0;
  const offsets = [];

  for (const p of prepared) {
    offsets.push(off);
    view.setUint32(off, 0x04034b50, true);      // Local file header signature
    view.setUint16(off + 4, 20, true);          // Version needed
    view.setUint16(off + 6, 0x0800, true);      // UTF-8 filename flag
    view.setUint16(off + 8, 0, true);           // Method 0 = STORE
    view.setUint16(off + 10, 0, true);          // Mod time
    view.setUint16(off + 12, 0x598b, true);     // Mod date
    view.setUint32(off + 14, p.crc, true);
    view.setUint32(off + 18, p.dataBytes.length, true);
    view.setUint32(off + 22, p.dataBytes.length, true);
    view.setUint16(off + 26, p.nameBytes.length, true);
    view.setUint16(off + 28, 0, true);
    out.set(p.nameBytes, off + 30);
    off += 30 + p.nameBytes.length;
    out.set(p.dataBytes, off);
    off += p.dataBytes.length;
  }

  const cdStart = off;
  for (let i = 0; i < prepared.length; i++) {
    const p = prepared[i];
    view.setUint32(off, 0x02014b50, true);      // Central directory signature
    view.setUint16(off + 4, 20, true);          // Version made by
    view.setUint16(off + 6, 20, true);          // Version needed
    view.setUint16(off + 8, 0x0800, true);      // UTF-8 flag
    view.setUint16(off + 10, 0, true);          // Method 0 = STORE
    view.setUint16(off + 12, 0, true);
    view.setUint16(off + 14, 0x598b, true);
    view.setUint32(off + 16, p.crc, true);
    view.setUint32(off + 20, p.dataBytes.length, true);
    view.setUint32(off + 24, p.dataBytes.length, true);
    view.setUint16(off + 28, p.nameBytes.length, true);
    view.setUint16(off + 30, 0, true);
    view.setUint16(off + 32, 0, true);
    view.setUint16(off + 34, 0, true);
    view.setUint16(off + 36, 0, true);
    view.setUint32(off + 38, 0, true);
    view.setUint32(off + 42, offsets[i], true);
    out.set(p.nameBytes, off + 46);
    off += 46 + p.nameBytes.length;
  }

  // End of central directory record
  view.setUint32(off, 0x06054b50, true);
  view.setUint16(off + 4, 0, true);
  view.setUint16(off + 6, 0, true);
  view.setUint16(off + 8, prepared.length, true);
  view.setUint16(off + 10, prepared.length, true);
  view.setUint32(off + 12, cdTotal, true);
  view.setUint32(off + 16, cdStart, true);
  view.setUint16(off + 20, 0, true);
  return out;
}

/**
 * Package complete LEGO kit into a single downloadable ZIP archive:
 *   - soupiska-a-navod-BOM.txt
 *   - desky/deska-vse.stl + per-color plates
 *   - dily/kostka-<type>_(<count>ks).stl (each unique brick type once!)
 *   - vrstvy/vrstva-01.stl .. vrstvy/vrstva-NN.stl
 */
export function buildLegalizeZip(kit, tag = 'rop2stl-lego') {
  const entries = [];
  entries.push({ name: 'soupiska-a-navod-BOM.txt', data: buildBomText(kit) });

  // 1. Full build plate (all bricks flat on Z=0)
  const fullPlate = buildBrickPrintPlate(kit.bricks);
  entries.push({
    name: `desky/${tag}-deska-vse.stl`,
    data: meshToBinarySTL(fullPlate.mesh, 1.0, { headerText: `rop2stl legalizuj ${tag} plate-all (${fullPlate.count} bricks)` }),
  });

  // 2. Per-color print plates (auto-split into <= 205×205 mm printer beds!)
  for (const mKey of ['concrete', 'metal', 'grass']) {
    const sub = kit.bricks.filter(b => b.mat === mKey);
    if (!sub.length) continue;
    const plates = buildBrickPrintPlates(sub, { maxW: 205, maxD: 205 });
    for (let pi = 0; pi < plates.length; pi++) {
      const p = plates[pi];
      const suf = plates.length > 1 ? `-p${pi + 1}` : '';
      entries.push({
        name: `desky/${tag}-deska-${LEGO_PALETTE[mKey].slug}${suf}.stl`,
        data: meshToBinarySTL(p.mesh, 1.0, { headerText: `rop2stl legalizuj ${tag} ${mKey}${suf} (${p.count} bricks)` }),
      });
    }
  }

  // 3. Individual unique brick types (one watertight STL per canonical size)
  for (const tk of kit.uniqueTypes) {
    const [w, l] = tk.split('x').map(Number);
    const tpl = buildLegoBrickTemplateMm(l, w, LEGO_BRICK_H);
    const cnt = kit.bomTotal.get(tk) || 0;
    entries.push({
      name: `dily/kostka-${tk}_${cnt}ks.stl`,
      data: meshToBinarySTL(tpl, 1.0, { headerText: `rop2stl LEGO brick ${tk} (8x8x9.6mm)` }),
    });
  }

  // 4. Per-layer STLs (each course flat on Z=0)
  for (let iz = 0; iz < kit.grid.nz; iz++) {
    const layer = buildBrickLayerMesh(kit, iz);
    if (!layer.count) continue;
    const n2 = String(iz + 1).padStart(2, '0');
    entries.push({
      name: `vrstvy/vrstva-${n2}_${layer.count}ks.stl`,
      data: meshToBinarySTL(layer.mesh, 1.0, { headerText: `rop2stl legalizuj ${tag} layer ${n2} (${layer.count} bricks)` }),
    });
  }

  return buildZipArchive(entries);
}
