// legalize.js — "Legalizuj!" Watertight Multi-Part LEGO Brickifier Engine for ŘOP2STL (scales ≤ 1:48).
// Converts ANY built bunker model (LO vz. 37 A–E, Atypy, LO vz. 36, TO Srub, Tvrze, Konkrétní TO)
// into a high-fidelity, 100% watertight, real-LEGO-compatible interlocking kit using:
//   - Fine LEGO Plate Grid: 8.0 × 8.0 × 3.2 mm (3× finer vertical resolution than 1-brick voxels!).
//   - Genuine LEGO Bricks (9.6 mm = 3 plates): 1×1..1×8, 2×2..2×8.
//   - Genuine LEGO Plates (3.2 mm = 1 plate):  1×1..1×8, 2×2..2×8, 4×4, 4×6.
//   - Genuine LEGO 45° Roof Slopes (9.6 mm, 2 studs deep, top studs on ridge): 1×2..4×2 (4 orientations).
//   - Genuine LEGO Low Slopes (6.4 mm = 2 plates, 1 stud deep): 1×1..1×4 (4 orientations).
//   - Standard LEGO connections: stud Ø 5.00 × 1.75 mm, blind socket Ø 5.20 × 2.10 mm (1.95 mm on low slopes).
//     (defaults, LEGA 12.12.2026; adjustable 4.5–5.5 mm via Legalize panel sliders + 🧪 calibration kit!)
//   - Automatic Z=0 print-plate shelf packer + zero-dependency pure-JS ZIP archive builder (plates + parts + layers + BOM).

import { MeshBuilder, ensureCCW, ensureCW } from '../geometry/polygon-ops.js?v=202612120040';
import { addBottomCapWithStamp } from '../geometry/bottom-stamp.js?v=202612120040';
import { meshToBinarySTL } from './stl-exporter.js?v=202612120040';

export const LEGO_BRICK_PITCH       = 8.0;   // mm per stud (exact LEGO standard)
export const LEGO_PLATE_H           = 3.2;   // mm per 1 LEGO plate (1/3 brick)
export const LEGO_SLOPE2_H          = 6.4;   // mm per 2-plate low/cheese slope (2/3 brick)
export const LEGO_BRICK_H           = 9.6;   // mm per 1 full LEGO brick (3 plates)
export const LEGO_BRICK_INSET       = 0.10;  // mm per side (0.20 mm total gap between adjacent pieces)
export const LEGO_STUD_DIAM_MIN     = 4.50;  // mm minimum shrinkage-compensated stud / anti-stud diameter
export const LEGO_STUD_DIAM_MAX     = 5.50;  // mm maximum shrinkage-compensated stud / anti-stud diameter
export const LEGO_STUD_DIAM_STEP    = 0.05;  // mm slider step
export const LEGO_STUD_DIAM_DEFAULT = 5.00;  // mm default top stud diameter (LEGA samec, Vilda 12.12.2026)
export const LEGO_SOCK_DIAM_DEFAULT = 5.20;  // mm default bottom anti-stud (socket) diameter (LEGA samice, +0.20 mm clearance)
export const LEGO_STUD_R            = LEGO_STUD_DIAM_DEFAULT / 2; // 2.40 mm
export const LEGO_STUD_H            = 1.75;  // mm top stud height
export const LEGO_SOCK_R            = LEGO_SOCK_DIAM_DEFAULT / 2; // 2.45 mm
export const LEGO_SOCK_H            = 2.10;  // mm bottom socket depth on bricks/plates/slope45 (+0.35 mm clearance)
export const LEGO_SLOPE_SOCK_H      = 1.95;  // mm bottom socket depth on 6.4 mm low slopes (>= 1.17 mm solid roof)
export const LEGO_SLOPE_TOE         = 2.40;  // mm vertical front toe lip on slopes
export const LEGO_STUD_SEGS         = 12;
export const LEGO_CALIB_DIAMS       = [4.5, 4.6, 4.7, 4.8, 4.9, 5.0, 5.1, 5.2, 5.3, 5.4, 5.5];

export function normalizeLegoFit(opts = {}) {
  const clampStep = (v, def) => {
    const n = Number(v);
    if (!Number.isFinite(n)) return def;
    const snapped = Math.round(n / LEGO_STUD_DIAM_STEP) * LEGO_STUD_DIAM_STEP;
    return +Math.max(LEGO_STUD_DIAM_MIN, Math.min(LEGO_STUD_DIAM_MAX, snapped)).toFixed(2);
  };
  const studDiamMm = clampStep(opts && opts.studDiamMm, LEGO_STUD_DIAM_DEFAULT);
  const sockDiamMm = clampStep(opts && opts.sockDiamMm, LEGO_SOCK_DIAM_DEFAULT);
  return {
    studDiamMm,
    sockDiamMm,
    studR: studDiamMm / 2,
    sockR: sockDiamMm / 2,
  };
}

export const LEGALIZE_MAX_DENOM = 48;   // Allowed for all scales 1:48 and larger (scaleDenom <= 48, incl. custom)
export const LEGALIZE_SCALES    = [48, 35]; // Legacy preset list kept for reference

export function isLegalizeScaleAllowed(scaleDenom) {
  const n = Number(scaleDenom);
  return Number.isFinite(n) && n > 0 && n <= LEGALIZE_MAX_DENOM;
}

export const LEGO_PALETTE = {
  concrete: { name: 'Beton (světle šedá)',       slug: 'beton', color: 0x9aa3ad },
  metal:    { name: 'Ocel / pancíř (tm. šedá)',  slug: 'ocel',  color: 0x4b545e },
  grass:    { name: 'Zához / tráva (zelená)',    slug: 'trava', color: 0x5ea046 },
};

// Candidate footprints [sx, sy] for Bricks (sh=3) & Plates (sh=1), sorted largest-first
const BRICK_SIZES = [
  [8, 2], [2, 8],
  [6, 2], [2, 6],
  [4, 2], [2, 4],
  [3, 2], [2, 3],
  [2, 2],
  [8, 1], [1, 8],
  [6, 1], [1, 6],
  [4, 1], [1, 4],
  [3, 1], [1, 3],
  [2, 1], [1, 2],
  [1, 1],
];

const PLATE_SIZES = [
  [6, 4], [4, 6],
  [4, 4],
  [8, 2], [2, 8],
  [6, 2], [2, 6],
  [4, 2], [2, 4],
  [3, 2], [2, 3],
  [2, 2],
  [8, 1], [1, 8],
  [6, 1], [1, 6],
  [4, 1], [1, 4],
  [3, 1], [1, 3],
  [2, 1], [1, 2],
  [1, 1],
];

// ============================================================================
// 1. WATERTIGHT CANONICAL LEGO PART TEMPLATE BUILDERS (100% 2-manifold in mm!)
// ============================================================================
const partTemplateCache = new Map();

function circleRing(cx, cy, r, segs) {
  const pts = [];
  for (let k = 0; k < segs; k++) {
    const a = (2 * Math.PI * k) / segs;
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return pts;
}

/**
 * Build a single 100% watertight LEGO brick or plate (`sx × sy` studs, height `hMm`, Z = 0..hMm)
 * with true manifold top studs (Ø studDiamMm × 1.75 mm) AND bottom stud sockets (Ø sockDiamMm × 2.10 mm).
 * Coordinates are stored directly in MILLIMETERS (pass scaleFactor = 1.0 to meshToBinarySTL).
 */
export function buildLegoBrickTemplateMm(sx, sy, hMm = LEGO_BRICK_H, fitOpts = {}) {
  const { studDiamMm, sockDiamMm, studR, sockR } = normalizeLegoFit(fitOpts);
  const key = `box_${sx}x${sy}x${hMm.toFixed(2)}_${studDiamMm.toFixed(2)}_${sockDiamMm.toFixed(2)}`;
  if (partTemplateCache.has(key)) return partTemplateCache.get(key);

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
      const stRaw = circleRing(cx, cy, studR, LEGO_STUD_SEGS);
      studsCCW.push(ensureCCW(stRaw));
      topHolesCW.push(ensureCW(stRaw));

      const skRaw = circleRing(cx, cy, sockR, LEGO_STUD_SEGS);
      const skCW = ensureCW(skRaw);
      socksCCW.push(ensureCCW(skRaw));
      socksCW.push(skCW);
      botHolesCW.push(skCW);
    }
  }

  for (let i = 0; i < 4; i++) {
    mb.addVerticalWall(outerCCW[i], outerCCW[(i + 1) % 4], 0, hMm);
  }

  mb.addHorizontalCap(outerCCW, topHolesCW, hMm, true);
  for (const stCCW of studsCCW) {
    for (let k = 0; k < stCCW.length; k++) {
      mb.addVerticalWall(stCCW[k], stCCW[(k + 1) % stCCW.length], hMm, hMm + LEGO_STUD_H);
    }
    mb.addHorizontalCap(stCCW, [], hMm + LEGO_STUD_H, true);
  }

  mb.addHorizontalCap(outerCCW, botHolesCW, 0, false);
  for (let s = 0; s < socksCW.length; s++) {
    const skCW = socksCW[s];
    const skCCW = socksCCW[s];
    for (let k = 0; k < skCW.length; k++) {
      mb.addVerticalWall(skCW[k], skCW[(k + 1) % skCW.length], 0, LEGO_SOCK_H);
    }
    mb.addHorizontalCap(skCCW, [], LEGO_SOCK_H, false);
  }

  partTemplateCache.set(key, mb);
  return mb;
}

/**
 * Build a 100% watertight LEGO slope brick:
 *   - `kind === 'slope45'`: 9.6 mm tall (3 plates), 2 studs deep along slope, 1 row of studs on high ridge + 45° ramp.
 *   - `kind === 'slope2'`:  6.4 mm tall (2 plates), 1 stud deep along slope, smooth angled top (cheese/roof slope).
 * `wStuds` is width along the ridge (1..4); `dir` is slope descent direction: '+y' | '-y' | '+x' | '-x'.
 */
export function buildLegoSlopeTemplateMm(kind, wStuds, dir = '+y', fitOpts = {}) {
  const { studDiamMm, sockDiamMm, studR, sockR } = normalizeLegoFit(fitOpts);
  const key = `${kind}_${wStuds}_${dir}_${studDiamMm.toFixed(2)}_${sockDiamMm.toFixed(2)}`;
  if (partTemplateCache.has(key)) return partTemplateCache.get(key);

  const is45 = kind === 'slope45';
  const dStuds = is45 ? 2 : 1;
  const H = is45 ? LEGO_BRICK_H : LEGO_SLOPE2_H;
  const zLow = LEGO_SLOPE_TOE;
  const sockH = is45 ? LEGO_SOCK_H : LEGO_SLOPE_SOCK_H;
  const W = wStuds * LEGO_BRICK_PITCH;
  const D = dStuds * LEGO_BRICK_PITCH;

  const x0 = LEGO_BRICK_INSET;
  const y0 = LEGO_BRICK_INSET;
  const x1 = W - LEGO_BRICK_INSET;
  const y1 = D - LEGO_BRICK_INSET;
  const yR = LEGO_BRICK_PITCH; // ridge line for slope45 (y = 8.0 mm)

  const base = new MeshBuilder(1e-4);
  const outerCCW = ensureCCW([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);

  // Bottom cap (Z = 0) with blind stud sockets at every cell
  const botHolesCW = [];
  const socksCCW = [];
  const socksCW  = [];
  for (let ix = 0; ix < wStuds; ix++) {
    for (let iy = 0; iy < dStuds; iy++) {
      const cx = (ix + 0.5) * LEGO_BRICK_PITCH;
      const cy = (iy + 0.5) * LEGO_BRICK_PITCH;
      const skRaw = circleRing(cx, cy, sockR, LEGO_STUD_SEGS);
      const skCW = ensureCW(skRaw);
      socksCCW.push(ensureCCW(skRaw));
      socksCW.push(skCW);
      botHolesCW.push(skCW);
    }
  }
  base.addHorizontalCap(outerCCW, botHolesCW, 0, false);
  for (let s = 0; s < socksCW.length; s++) {
    const skCW = socksCW[s];
    const skCCW = socksCCW[s];
    for (let k = 0; k < skCW.length; k++) {
      base.addVerticalWall(skCW[k], skCW[(k + 1) % skCW.length], 0, sockH);
    }
    base.addHorizontalCap(skCCW, [], sockH, false);
  }

  // Back wall (y = y0, normal -Y) and front toe wall (y = y1, normal +Y)
  base.addVerticalWall([x0, y0], [x1, y0], 0, H);
  base.addVerticalWall([x1, y1], [x0, y1], 0, zLow);

  const tri = (a, b, c) => base.addTri(
    base.addVertex(a[0], a[1], a[2]),
    base.addVertex(b[0], b[1], b[2]),
    base.addVertex(c[0], c[1], c[2])
  );

  if (is45) {
    // Left side wall (x = x0, normal -X) — convex 5-gon
    const l0 = [x0, y1, 0], l1 = [x0, y0, 0], l2 = [x0, y0, H], l3 = [x0, yR, H], l4 = [x0, y1, zLow];
    tri(l0, l1, l2);
    tri(l0, l2, l3);
    tri(l0, l3, l4);

    // Right side wall (x = x1, normal +X) — convex 5-gon
    const r0 = [x1, y0, 0], r1 = [x1, y1, 0], r2 = [x1, y1, zLow], r3 = [x1, yR, H], r4 = [x1, y0, H];
    tri(r0, r1, r2);
    tri(r0, r2, r3);
    tri(r0, r3, r4);

    // Flat top shelf (y in [y0..yR], z = H) with 1 row of studs
    const topOuterCCW = ensureCCW([[x0, y0], [x1, y0], [x1, yR], [x0, yR]]);
    const topHolesCW = [];
    const studsCCW = [];
    for (let ix = 0; ix < wStuds; ix++) {
      const cx = (ix + 0.5) * LEGO_BRICK_PITCH;
      const cy = 0.5 * LEGO_BRICK_PITCH;
      const stRaw = circleRing(cx, cy, studR, LEGO_STUD_SEGS);
      studsCCW.push(ensureCCW(stRaw));
      topHolesCW.push(ensureCW(stRaw));
    }
    base.addHorizontalCap(topOuterCCW, topHolesCW, H, true);
    for (const stCCW of studsCCW) {
      for (let k = 0; k < stCCW.length; k++) {
        base.addVerticalWall(stCCW[k], stCCW[(k + 1) % stCCW.length], H, H + LEGO_STUD_H);
      }
      base.addHorizontalCap(stCCW, [], H + LEGO_STUD_H, true);
    }

    // 45° sloped ramp (y in [yR..y1], normal +Y/+Z)
    const s0 = [x0, yR, H], s1 = [x1, yR, H], s2 = [x1, y1, zLow], s3 = [x0, y1, zLow];
    tri(s0, s1, s2);
    tri(s0, s2, s3);
  } else {
    // Low 2-plate slope (slope2): left & right trapezoids + sloped top face
    const l0 = [x0, y1, 0], l1 = [x0, y0, 0], l2 = [x0, y0, H], l3 = [x0, y1, zLow];
    tri(l0, l1, l2);
    tri(l0, l2, l3);

    const r0 = [x1, y0, 0], r1 = [x1, y1, 0], r2 = [x1, y1, zLow], r3 = [x1, y0, H];
    tri(r0, r1, r2);
    tri(r0, r2, r3);

    const s0 = [x0, y0, H], s1 = [x1, y0, H], s2 = [x1, y1, zLow], s3 = [x0, y1, zLow];
    tri(s0, s1, s2);
    tri(s0, s2, s3);
  }

  if (dir === '+y') {
    partTemplateCache.set(key, base);
    return base;
  }

  // Proper 2D rigid rotation (det = +1, preserves right-handed outward normals & 2-manifoldness!)
  const rot = new MeshBuilder(1e-4);
  for (let i = 0; i < base.verts.length; i++) {
    const [x, y, z] = base.verts[i];
    if (dir === '-y') rot.verts.push([W - x, D - y, z]);
    else if (dir === '+x') rot.verts.push([y, W - x, z]);
    else rot.verts.push([D - y, x, z]); // '-x'
  }
  for (let i = 0; i < base.faces.length; i++) {
    const f = base.faces[i];
    rot.faces.push([f[0], f[1], f[2]]);
  }
  partTemplateCache.set(key, rot);
  return rot;
}

/**
 * Unified template getter for ANY piece (`brick`, `plate`, `slope45`, `slope2`).
 */
export function buildLegoPartTemplateMm(kind, sx, sy, dir = '+y', fitOpts = {}) {
  if (kind === 'brick') return buildLegoBrickTemplateMm(sx, sy, LEGO_BRICK_H, fitOpts);
  if (kind === 'plate') return buildLegoBrickTemplateMm(sx, sy, LEGO_PLATE_H, fitOpts);
  const wStuds = (dir === '+y' || dir === '-y') ? sx : sy;
  return buildLegoSlopeTemplateMm(kind, wStuds, dir || '+y', fitOpts);
}

/**
 * Build a single 2×2 calibration tile (15.80 × 15.80 × 3.20 mm) flat on Z=0 with a negative-deboss
 * diameter label ("4,5".."5,0") recessed 0.45 mm on the bottom face:
 *   - `kind === 'stud'`:     1.50 mm base + 2×2 top studs (Ø diamMm × 1.70 mm -> total height 3.20 mm).
 *   - `kind === 'antistud'`: 3.20 mm solid tile with 2×2 top-opening blind holes (Ø diamMm × 2.00 mm deep,
 *                            printed holes-UP -> 0.75 mm solid floor above the 0.45 mm bottom deboss).
 */
export function buildLegoCalibrationTileMm(kind, diamMm) {
  const mb = new MeshBuilder(1e-4);
  const x0 = LEGO_BRICK_INSET;
  const y0 = LEGO_BRICK_INSET;
  const x1 = 2 * LEGO_BRICK_PITCH - LEGO_BRICK_INSET; // 15.90 mm (width 15.80 mm)
  const y1 = 2 * LEGO_BRICK_PITCH - LEGO_BRICK_INSET;
  const outerCCW = ensureCCW([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
  const label = Number(diamMm).toFixed(1).replace('.', ',');
  const r = diamMm / 2;
  const segs = 24; // extra smooth circular tolerance gauge!

  const isStud = kind === 'stud';
  const bodyH = isStud ? 1.50 : 3.20;
  const studH = 1.70;  // 1.50 + 1.70 = 3.20 mm total height
  const holeDepth = 2.00; // z = 1.20..3.20 mm (> 1.75 mm stud height, leaves 0.75 mm floor over 0.45 mm text)

  // Side walls (Z = 0 .. bodyH)
  for (let i = 0; i < 4; i++) {
    mb.addVerticalWall(outerCCW[i], outerCCW[(i + 1) % 4], 0, bodyH);
  }

  // Bottom face at Z = 0 with crisp negative deboss label ("4,5".."5,0") recessed upward 0.45 mm
  addBottomCapWithStamp(mb, outerCCW, {
    zBase: 0,
    depthM: 0.45,
    lines: [label],
    lineWeights: [1.0],
    centerX: (x0 + x1) / 2,
    centerY: (y0 + y1) / 2,
    maxWidthM: 12.2,
    maxHeightM: 8.6,
    marginM: 1.15,
    cleanEps: 0.01,
  });

  // Top face at Z = bodyH with 2×2 studs (upward) OR 2×2 top-opening blind holes (downward)
  const topHolesCW = [];
  const ringsCCW = [];
  const ringsCW = [];
  for (let ix = 0; ix < 2; ix++) {
    for (let iy = 0; iy < 2; iy++) {
      const cx = (ix + 0.5) * LEGO_BRICK_PITCH;
      const cy = (iy + 0.5) * LEGO_BRICK_PITCH;
      const raw = circleRing(cx, cy, r, segs);
      const ccw = ensureCCW(raw);
      const cw = ensureCW(raw);
      ringsCCW.push(ccw);
      ringsCW.push(cw);
      topHolesCW.push(cw);
    }
  }

  mb.addHorizontalCap(outerCCW, topHolesCW, bodyH, true);

  if (isStud) {
    for (const stCCW of ringsCCW) {
      for (let k = 0; k < stCCW.length; k++) {
        mb.addVerticalWall(stCCW[k], stCCW[(k + 1) % stCCW.length], bodyH, bodyH + studH);
      }
      mb.addHorizontalCap(stCCW, [], bodyH + studH, true);
    }
  } else {
    const zHoleBot = bodyH - holeDepth; // 1.20 mm
    for (let s = 0; s < ringsCW.length; s++) {
      const skCW = ringsCW[s];
      const skCCW = ringsCCW[s];
      // Inward-facing cylindrical hole wall (CW ring -> normal points inward toward hole center)
      for (let k = 0; k < skCW.length; k++) {
        mb.addVerticalWall(skCW[k], skCW[(k + 1) % skCW.length], zHoleBot, bodyH);
      }
      // Upward-facing blind hole floor at z = 1.20 mm
      mb.addHorizontalCap(skCCW, [], zHoleBot, true);
    }
  }

  return mb;
}

/**
 * Build the complete 22-piece LEGO shrinkage calibration print plate (Z = 0, 100% watertight):
 *   - Row 1 (y = 0):    11× 2×2 stud tiles (Ø 4.5..5.5 mm, 1.5 mm base + 1.7 mm studs = 3.2 mm), bottom-labeled "4,5".."5,5"
 *   - Row 2 (y = 21mm): 11× 2×2 anti-stud tiles (Ø 4.5..5.5 mm holes UP, height 3.2 mm), bottom-labeled "4,5".."5,5"
 */
export function buildLegoCalibrationPlateMm(diameters = LEGO_CALIB_DIAMS) {
  const mb = new MeshBuilder(1e-4);
  const tileW = 2 * LEGO_BRICK_PITCH; // 16.0 mm nominal footprint
  const gapX = 3.2;
  const gapY = 5.0;
  const pitchX = tileW + gapX; // 19.2 mm
  const row2Y = tileW + gapY;  // 21.0 mm

  for (let i = 0; i < diameters.length; i++) {
    const d = diameters[i];
    const xOff = i * pitchX;
    appendTemplateTranslated(mb, buildLegoCalibrationTileMm('stud', d), xOff, 0, 0);
    appendTemplateTranslated(mb, buildLegoCalibrationTileMm('antistud', d), xOff, row2Y, 0);
  }

  const widthMm = +((diameters.length - 1) * pitchX + tileW - 2 * LEGO_BRICK_INSET).toFixed(1);
  const depthMm = +(row2Y + tileW - 2 * LEGO_BRICK_INSET).toFixed(1);
  return {
    mesh: mb,
    widthMm,
    depthMm,
    heightMm: 3.2,
    count: diameters.length * 2,
    diameters: [...diameters],
  };
}

function appendTemplateTranslated(dstMb, tplMb, dx, dy, dz) {
  const baseIdx = dstMb.verts.length;
  for (let i = 0; i < tplMb.verts.length; i++) {
    const v = tplMb.verts[i];
    dstMb.verts.push([v[0] + dx, v[1] + dy, v[2] + dz]);
  }
  for (let i = 0; i < tplMb.faces.length; i++) {
    const f = tplMb.faces[i];
    dstMb.faces.push([f[0] + baseIdx, f[1] + baseIdx, f[2] + baseIdx]);
  }
}

// ============================================================================
// 2. PART LABELS, SORTING & TYPE-KEY HELPERS
// ============================================================================
export function formatPartLabel(typeKey) {
  const [kind, dims] = String(typeKey).includes(':') ? typeKey.split(':') : ['brick', typeKey];
  const d = dims.replace('x', '×');
  if (kind === 'plate')   return `Destička ${d}`;
  if (kind === 'slope45') return `Šikmina 45° ${d}`;
  if (kind === 'slope2')  return `Šikmina ${d}`;
  return `Kostka ${d}`;
}

function partFileSlug(typeKey) {
  const [kind, dims] = String(typeKey).includes(':') ? typeKey.split(':') : ['brick', typeKey];
  if (kind === 'plate')   return `desticka-${dims}`;
  if (kind === 'slope45') return `sikmina45-${dims}`;
  if (kind === 'slope2')  return `sikmina30-${dims}`;
  return `kostka-${dims}`;
}

export function sortTypeKeys(a, b) {
  const rank = { brick: 0, plate: 1, slope45: 2, slope2: 3 };
  const [ka, da] = String(a).includes(':') ? a.split(':') : ['brick', a];
  const [kb, db] = String(b).includes(':') ? b.split(':') : ['brick', b];
  if ((rank[ka] ?? 9) !== (rank[kb] ?? 9)) return (rank[ka] ?? 9) - (rank[kb] ?? 9);
  const [aw, al] = da.split('x').map(Number);
  const [bw, bl] = db.split('x').map(Number);
  return (bw * bl) - (aw * al) || bl - al || bw - aw;
}

// ============================================================================
// 3. FAST 2D-HASHED VERTICAL SCANLINE VOXELIZER (FINE 3.2 MM PLATE GRID!)
// ============================================================================
function normalizeMatGroup(key) {
  if (key === 'grass') return 'grass';
  if (key === 'metal') return 'metal';
  return 'concrete';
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
    // Tráva (zához stropnice): enginy ji v interiéru vystavují DVAKRÁT — jako submesh
    // uvnitř strecha PART i jako samostatný parts.grass attachedToRoof. Duplicitní plochy
    // rozdvojí každý ray-hit (toggle ×4 → vždy „venku") a voxelfill tím celý dome zahodí.
    // Proto grass ve strecha přeskočíme, když je k dispozici vlastní parts.grass, a jednou
    // ho přidáme explicitně níže (Vilda 12.12.2026: zához legalizujeme VŽDY).
    addPart(parts.strecha, parts.grass != null);
    addPart(parts.pancir);
    if (parts.grass) addPart(parts.grass);
    addPart(parts.mound);
  }
  return groups;
}

function buildTriGrid2D(arrays, minX, minY, cellSize, nx, ny) {
  const cells = new Array(nx * ny);
  const tris = [];
  const triMax = [];
  for (const arr of arrays) {
    for (let i = 0; i < arr.length; i += 9) {
      const ax = arr[i],     ay = arr[i + 1], az = arr[i + 2];
      const bx = arr[i + 3], by = arr[i + 4], bz = arr[i + 5];
      const cx = arr[i + 6], cy = arr[i + 7], cz = arr[i + 8];
      const area2 = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      if (Math.abs(area2) < 1e-8) continue;

      const tIdx = tris.length;
      tris.push(ax, ay, az, bx, by, bz, cx, cy, cz, 1 / area2);
      triMax.push(Math.max(az, bz, cz));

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
  return { tris, cells, triMax, nx, ny };
}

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
// 4. MULTI-PART 3D PACKER: SLOPES (45° & 2-PLATE) + BRICKS (9.6 mm) + PLATES (3.2 mm)
// ============================================================================
function packMultiLegoParts(voxels, nx, ny, nz) {
  const layerSize = nx * ny;
  const used = new Uint8Array(nz * layerSize);
  const ownerId = new Int32Array(nz * layerSize).fill(-1);
  const xSeam = new Uint8Array(nz * layerSize);
  const ySeam = new Uint8Array(nz * layerSize);
  const bricks = [];

  const at = (x, y, z) => {
    if (x < 0 || y < 0 || z < 0 || x >= nx || y >= ny || z >= nz) return null;
    return voxels[z * layerSize + y * nx + x];
  };
  const isFreeMat = (x, y, z, mat) => {
    if (x < 0 || y < 0 || z < 0 || x >= nx || y >= ny || z >= nz) return false;
    const i = z * layerSize + y * nx + x;
    return !used[i] && voxels[i] === mat;
  };
  const isEmpty = (x, y, z) => at(x, y, z) === null;

  const claimPiece = (kind, x0, y0, z0, sx, sy, sh, mat, dir, typeKey) => {
    const id = bricks.length;
    bricks.push({ id, kind, ix: x0, iy: y0, iz: z0, sx, sy, sh, mat, dir, typeKey });
    for (let dz = 0; dz < sh; dz++) {
      const zOff = (z0 + dz) * layerSize;
      for (let dy = 0; dy < sy; dy++) {
        for (let dx = 0; dx < sx; dx++) {
          const i = zOff + (y0 + dy) * nx + (x0 + dx);
          used[i] = 1;
          ownerId[i] = id;
        }
      }
      for (let dy = 0; dy < sy; dy++) xSeam[zOff + (y0 + dy) * nx + x0] = 1;
      for (let dx = 0; dx < sx; dx++) ySeam[zOff + y0 * nx + (x0 + dx)] = 1;
    }
  };

  // --- PASS 1A: 45° Roof Slopes (slope45, h = 3 plates = 9.6 mm, depth 2 studs) ---
  // Smooths beveled bunker roofs, angled wing shoulders, and earth mounds!
  const DIRS = [
    { dir: '+y', dx: 0, dy: 1, rx: 1, ry: 0 },
    { dir: '-y', dx: 0, dy: -1, rx: 1, ry: 0 },
    { dir: '+x', dx: 1, dy: 0, rx: 0, ry: 1 },
    { dir: '-x', dx: -1, dy: 0, rx: 0, ry: 1 },
  ];

  const canSlope45Col = (x, y, z, mat, d) => {
    const nx1 = x + d.dx, ny1 = y + d.dy;
    const nx2 = x + 2 * d.dx, ny2 = y + 2 * d.dy;
    if (nx1 < 0 || ny1 < 0 || nx1 >= nx || ny1 >= ny) return false;
    // High column (x, y) must be solid & free for all 3 plates (z..z+2)
    if (!isFreeMat(x, y, z, mat) || !isFreeMat(x, y, z + 1, mat) || !isFreeMat(x, y, z + 2, mat)) return false;
    // Sloped toe column (nx1, ny1) must be solid & free at z, empty at z+2 and z+3 (nothing on top of slope!)
    if (!isFreeMat(nx1, ny1, z, mat)) return false;
    if (!isEmpty(nx1, ny1, z + 2) || !isEmpty(nx1, ny1, z + 3)) return false;
    // Toe cell at z+1 must either be empty or free same-mat (never overwrite another mat/used voxel)
    const mMid = at(nx1, ny1, z + 1);
    if (mMid !== null && !isFreeMat(nx1, ny1, z + 1, mat)) return false;
    // Must be an actual outer bevel (outer cell beyond toe is empty at z+1 and z+2)
    if (!isEmpty(nx2, ny2, z + 1) || !isEmpty(nx2, ny2, z + 2)) return false;
    // Ensure slope toe sits on solid ground or is at z = 0 (no floating overhang!)
    if (z > 0 && isEmpty(nx1, ny1, z - 1)) return false;
    return true;
  };

  for (let iz = nz - 3; iz >= 0; iz--) {
    for (let iy = 0; iy < ny; iy++) {
      for (let ix = 0; ix < nx; ix++) {
        const mat = at(ix, iy, iz);
        if (!mat || used[iz * layerSize + iy * nx + ix]) continue;
        for (const d of DIRS) {
          if (!canSlope45Col(ix, iy, iz, mat, d)) continue;
          // Extend along ridge up to 4 studs (1×2, 2×2, 3×2, 4×2)
          let w = 1;
          while (w < 4 && canSlope45Col(ix + w * d.rx, iy + w * d.ry, iz, mat, d)) w++;
          const x0 = Math.min(ix, ix + d.dx);
          const y0 = Math.min(iy, iy + d.dy);
          const sx = d.rx ? w : 2;
          const sy = d.ry ? w : 2;
          // Mark high + toe columns across z..z+2 as used (toe z+2 is empty air occupied by slope volume)
          claimPiece('slope45', x0, y0, iz, sx, sy, 3, mat, d.dir, `slope45:${w}x2`);
          break;
        }
      }
    }
  }

  // --- PASS 1B: 2-Plate Low Roof/Chamfer Slopes (slope2, h = 6.4 mm, depth 1 stud) ---
  // Replaces remaining 2-plate exterior steps right next to higher walls/roofs!
  const canSlope2Col = (x, y, z, mat, d) => {
    if (!isFreeMat(x, y, z, mat) || !isFreeMat(x, y, z + 1, mat)) return false;
    if (!isEmpty(x, y, z + 2)) return false; // exposed top
    if (z > 0 && isEmpty(x, y, z - 1)) return false; // supported underneath
    // High wall immediately behind (-dx, -dy) reaches z+2; outer side (+dx, +dy) is open at z+1
    if (isEmpty(x - d.dx, y - d.dy, z + 2)) return false;
    if (!isEmpty(x + d.dx, y + d.dy, z + 1)) return false;
    return true;
  };

  for (let iz = nz - 2; iz >= 0; iz--) {
    for (let iy = 0; iy < ny; iy++) {
      for (let ix = 0; ix < nx; ix++) {
        const mat = at(ix, iy, iz);
        if (!mat || used[iz * layerSize + iy * nx + ix]) continue;
        for (const d of DIRS) {
          if (!canSlope2Col(ix, iy, iz, mat, d)) continue;
          let w = 1;
          while (w < 4 && canSlope2Col(ix + w * d.rx, iy + w * d.ry, iz, mat, d)) w++;
          const sx = d.rx ? w : 1;
          const sy = d.ry ? w : 1;
          claimPiece('slope2', ix, iy, iz, sx, sy, 2, mat, d.dir, `slope2:${w}x1`);
          break;
        }
      }
    }
  }

  // --- PASS 2: 3D Multi-Height Interlocking Bricks (9.6 mm) + Plates (3.2 mm) ---
  for (let iz = 0; iz < nz; iz++) {
    const zOff = iz * layerSize;
    const prevOff = (iz - 1) * layerSize;
    const preferX = ((Math.floor(iz / 3) + (iz % 3)) % 2) === 0;

    const yOrder = [];
    for (let iy = 0; iy < ny; iy++) yOrder.push(preferX ? iy : (ny - 1 - iy));
    const xOrder = [];
    for (let ix = 0; ix < nx; ix++) xOrder.push(preferX ? ix : (nx - 1 - ix));

    for (const iy of yOrder) {
      for (const ix of xOrder) {
        const idx2 = iy * nx + ix;
        if (used[zOff + idx2]) continue;
        const mat = voxels[zOff + idx2];
        if (!mat) continue;

        let best = null;
        let bestScore = -1e9;

        const evalCandidates = (kind, sh, sizes, volWeight) => {
          if (iz + sh > nz) return;
          for (let ci = 0; ci < sizes.length; ci++) {
            const [bw, bd] = sizes[ci];
            const x0 = preferX ? ix : (ix - bw + 1);
            const y0 = preferX ? iy : (iy - bd + 1);
            if (x0 < 0 || y0 < 0 || x0 + bw > nx || y0 + bd > ny) continue;

            let fits = true;
            const bridged = new Set();
            for (let dz = 0; dz < sh && fits; dz++) {
              const dzOff = (iz + dz) * layerSize;
              for (let dy = 0; dy < bd && fits; dy++) {
                const rowOff = dzOff + (y0 + dy) * nx;
                for (let dx = 0; dx < bw; dx++) {
                  const i3 = rowOff + (x0 + dx);
                  if (used[i3] || voxels[i3] !== mat) {
                    fits = false;
                    break;
                  }
                  if (dz === 0 && iz > 0) {
                    const pb = ownerId[prevOff + (y0 + dy) * nx + (x0 + dx)];
                    if (pb >= 0) bridged.add(pb);
                  }
                }
              }
            }
            if (!fits) continue;

            const area = bw * bd;
            let score = area * volWeight;
            if (iz > 0 && bridged.size >= 2) score += (bridged.size - 1) * 4.0;
            if (iz > 0 && bridged.size >= 1) score += 1.2;
            if (iz > 0) {
              if (x0 > 0 && !xSeam[prevOff + y0 * nx + x0]) score += 1.6;
              if (y0 > 0 && !ySeam[prevOff + y0 * nx + x0]) score += 1.6;
            }
            if (preferX && bw > bd) score += 1.0;
            if (!preferX && bd > bw) score += 1.0;

            // Penalize leaving isolated 1×1 orphan cells immediately adjacent on layer iz
            let orphanPen = 0;
            const checkOrphan = (ox, oy) => {
              if (ox < 0 || oy < 0 || ox >= nx || oy >= ny) return;
              const oi = zOff + oy * nx + ox;
              if (used[oi] || voxels[oi] !== mat) return;
              for (const [nx1, ny1] of [[ox - 1, oy], [ox + 1, oy], [ox, oy - 1], [ox, oy + 1]]) {
                if (nx1 < 0 || ny1 < 0 || nx1 >= nx || ny1 >= ny) continue;
                if (nx1 >= x0 && nx1 < x0 + bw && ny1 >= y0 && ny1 < y0 + bd) continue;
                const ni = zOff + ny1 * nx + nx1;
                if (!used[ni] && voxels[ni] === mat) return;
              }
              orphanPen += 3.0;
            };
            for (let dx = 0; dx < bw; dx++) { checkOrphan(x0 + dx, y0 - 1); checkOrphan(x0 + dx, y0 + bd); }
            for (let dy = 0; dy < bd; dy++) { checkOrphan(x0 - 1, y0 + dy); checkOrphan(x0 + bw, y0 + dy); }
            score -= orphanPen;

            if (score > bestScore) {
              bestScore = score;
              best = { kind, sh, x0, y0, bw, bd };
            }
          }
        };

        // Strong preference for 3-plate full Bricks (9.6 mm) on solid walls,
        // while allowing wide interlocking Plates (3.2 mm, up to 4×6) on thin slabs/contours!
        evalCandidates('brick', 3, BRICK_SIZES, 12.8);
        evalCandidates('plate', 1, PLATE_SIZES, 4.1);

        if (!best) best = { kind: 'plate', sh: 1, x0: ix, y0: iy, bw: 1, bd: 1 };
        const minS = Math.min(best.bw, best.bd);
        const maxS = Math.max(best.bw, best.bd);
        claimPiece(best.kind, best.x0, best.y0, iz, best.bw, best.bd, best.sh, mat, null, `${best.kind}:${minS}x${maxS}`);
      }
    }
  }

  return bricks;
}

// ============================================================================
// 5. MAIN ENTRY: legalizeModel(spec, parts, fitOpts)
// ============================================================================
export function legalizeModel(spec, parts, fitOpts = {}) {
  const fit = normalizeLegoFit(fitOpts);
  const groups = collectStructuralSubmeshes(spec, parts);
  const allArrs = [...groups.concrete, ...groups.metal, ...groups.grass];
  if (!allArrs.length) return null;

  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  let minZ = Infinity, maxZ = -Infinity;
  for (const arr of allArrs) {
    for (let i = 0; i < arr.length; i += 3) {
      const x = arr[i], y = arr[i + 1], z = arr[i + 2];
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
      if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
    }
  }

  const spanX = maxX - minX;
  const spanY = maxY - minY;
  const spanZ = maxZ - minZ;

  const nx = Math.max(2, Math.round(spanX / LEGO_BRICK_PITCH));
  const ny = Math.max(2, Math.round(spanY / LEGO_BRICK_PITCH));
  const nzPlates = Math.max(3, Math.round(spanZ / LEGO_PLATE_H));

  const originX = (minX + maxX) / 2 - (nx * LEGO_BRICK_PITCH) / 2;
  const originY = (minY + maxY) / 2 - (ny * LEGO_BRICK_PITCH) / 2;
  const originZ = minZ;

  const gridConcrete = buildTriGrid2D(groups.concrete, originX, originY, LEGO_BRICK_PITCH, nx, ny);
  const gridMetal    = buildTriGrid2D(groups.metal,    originX, originY, LEGO_BRICK_PITCH, nx, ny);
  const gridGrass    = buildTriGrid2D(groups.grass,    originX, originY, LEGO_BRICK_PITCH, nx, ny);


  // 5 XY sub-samples × 3 Z sub-samples per 8.0 × 8.0 × 3.2 mm plate cell!
  // Each vertical ray is cast ONCE per column and reused for ALL nzPlates Z layers -> blazing fast!
  const xyOffsets = [
    [0.50, 0.50],
    [0.24, 0.24],
    [0.76, 0.24],
    [0.24, 0.76],
    [0.76, 0.76],
  ];
  const zFracs = [0.22, 0.50, 0.78];

  const voxels = new Array(nx * ny * nzPlates).fill(null);

  for (let iy = 0; iy < ny; iy++) {
    for (let ix = 0; ix < nx; ix++) {
      const ci = iy * nx + ix;
      const hasAny = gridConcrete.cells[ci] || gridMetal.cells[ci] || gridGrass.cells[ci];
      if (!hasAny) continue;

      const xBase = originX + ix * LEGO_BRICK_PITCH;
      const yBase = originY + iy * LEGO_BRICK_PITCH;

      const raysC = new Array(5);
      const raysM = new Array(5);
      const raysG = new Array(5);
      let anyHit = false;
      for (let s = 0; s < 5; s++) {
        const px = xBase + xyOffsets[s][0] * LEGO_BRICK_PITCH;
        const py = yBase + xyOffsets[s][1] * LEGO_BRICK_PITCH;
        raysC[s] = verticalRayZHits(gridConcrete, ci, px, py);
        raysM[s] = verticalRayZHits(gridMetal,    ci, px, py);
        raysG[s] = verticalRayZHits(gridGrass,    ci, px, py);
        if (raysC[s] || raysM[s] || raysG[s]) anyHit = true;
      }
      if (!anyHit) continue;

      for (let iz = 0; iz < nzPlates; iz++) {
        const zBase = originZ + iz * LEGO_PLATE_H;
        let cConcrete = 0, cMetal = 0, cGrass = 0;
        for (let s = 0; s < 5; s++) {
          const hC = raysC[s], hM = raysM[s], hG = raysG[s];
          for (let kz = 0; kz < 3; kz++) {
            const z = zBase + zFracs[kz] * LEGO_PLATE_H;
            if (hC && isInsideSortedHits(hC, z)) cConcrete++;
            if (hM && isInsideSortedHits(hM, z)) cMetal++;
            if (hG && isInsideSortedHits(hG, z)) cGrass++;
          }
        }
        const totalIn = cConcrete + cMetal + cGrass;
        // Vilda 12.12.2026: tráva (zához stropnice) jako zelené dílky VŽDY. Túf je TENKÝ
        // plášť — bodové vzorkování (5×3 na buňku) ho téměř nikdy netrefí a pravidlo
        // totalIn>=6 tak celý top vynechá. Proto PRVNÍ pravidlo: intervalový překryv
        // pláště (pár po sobě jdoucích zásahů paprsku) s výškou buňky → buňka = tráva.
        let grassWins = false;
        for (let s = 0; s < 5; s++) {
          const hG = raysG[s];
          if (!hG || hG.length < 2) continue;
          for (let gi = 0; gi + 1 < hG.length; gi += 2) {
            const a = hG[gi], b = hG[gi + 1];
            if (b <= zBase || a >= zBase + LEGO_PLATE_H) continue;
            if (b - a > 0.02) { grassWins = true; break; }
          }
          if (grassWins) break;
        }
        let mat = null;
        if (grassWins) mat = 'grass';
        // >= 6 of 15 samples (40%) keeps crisp walls, doorways, embrasures & thin roof contours!
        else if (totalIn >= 6) {
          mat = 'concrete';
          if (cGrass >= 5 && cGrass >= cConcrete * 0.65) mat = 'grass';
          else if (cMetal >= 5 && cMetal >= cConcrete * 0.75) mat = 'metal';
        }
        else {
          // Tenký plášť (túf kolem stropnice): žádný vzorek ho netrefí. Pokud v buňce
          // existují trávníkové trojúhelníky (binning po XY AABB) a jejich NEJVÝŠE ležící
          // trojúhelník končí právě v této destičkové vrstvě → vrstva je tráva (1 destička).
          const gBucket = gridGrass.cells[ci];
          if (gBucket) {
            let gTop = -Infinity;
            const tm = gridGrass.triMax;
            for (let k = 0; k < gBucket.length; k++) { const mz = tm[gBucket[k]]; if (mz > gTop) gTop = mz; }
            if (gTop > zBase - 0.01 && gTop <= zBase + LEGO_PLATE_H + 0.01) mat = 'grass';
          }
        }
        if (mat) voxels[iz * ny * nx + ci] = mat;
      }
    }
  }

  // In exterior mode, hollow deep-buried concrete core (>= 2 studs XY and >= 3 plates Z from surface)
  if (spec.opts.mode === 'exterior') {
    const isSolidAt = (x, y, z) => {
      if (x < 0 || y < 0 || z < 0 || x >= nx || y >= ny || z >= nzPlates) return false;
      return voxels[z * ny * nx + y * nx + x] !== null;
    };
    const toHollow = [];
    for (let iz = 3; iz < nzPlates - 3; iz++) {
      for (let iy = 2; iy < ny - 2; iy++) {
        for (let ix = 2; ix < nx - 2; ix++) {
          const idx = iz * ny * nx + iy * nx + ix;
          if (voxels[idx] !== 'concrete') continue;
          if (
            isSolidAt(ix - 1, iy, iz) && isSolidAt(ix + 1, iy, iz) &&
            isSolidAt(ix, iy - 1, iz) && isSolidAt(ix, iy + 1, iz) &&
            isSolidAt(ix - 2, iy, iz) && isSolidAt(ix + 2, iy, iz) &&
            isSolidAt(ix, iy - 2, iz) && isSolidAt(ix, iy + 2, iz) &&
            isSolidAt(ix, iy, iz - 1) && isSolidAt(ix, iy, iz + 1) &&
            isSolidAt(ix, iy, iz - 2) && isSolidAt(ix, iy, iz + 2) &&
            isSolidAt(ix, iy, iz - 3) && isSolidAt(ix, iy, iz + 3)
          ) {
            toHollow.push(idx);
          }
        }
      }
    }
    for (const idx of toHollow) voxels[idx] = null;
  }

  // Pack multi-height LEGO parts (45° slopes, low slopes, bricks, interlocking plates)
  const bricks = packMultiLegoParts(voxels, nx, ny, nzPlates);

  // Compact active build steps so every step in the build guide adds >= 1 piece!
  const usedZLevels = [...new Set(bricks.map(b => b.iz))].sort((a, b) => a - b);
  const zToStep = new Map(usedZLevels.map((z, idx) => [z, idx]));
  const nSteps = usedZLevels.length;

  const bomByMat = {};
  const bomTotal = new Map();
  const kindCounts = { brick: 0, plate: 0, slope45: 0, slope2: 0 };
  const layerCounts = new Array(nSteps).fill(0);
  const layerBom = Array.from({ length: nSteps }, () => new Map());

  const cxMm = (nx * LEGO_BRICK_PITCH) / 2;
  const cyMm = (ny * LEGO_BRICK_PITCH) / 2;

  for (const b of bricks) {
    b.step = zToStep.get(b.iz);
    b.xMm = b.ix * LEGO_BRICK_PITCH - cxMm;
    b.yMm = b.iy * LEGO_BRICK_PITCH - cyMm;
    b.zMm = b.iz * LEGO_PLATE_H;
    b.cxMm = b.xMm + (b.sx * LEGO_BRICK_PITCH) / 2;
    b.cyMm = b.yMm + (b.sy * LEGO_BRICK_PITCH) / 2;

    if (!bomByMat[b.mat]) bomByMat[b.mat] = new Map();
    bomByMat[b.mat].set(b.typeKey, (bomByMat[b.mat].get(b.typeKey) || 0) + 1);
    bomTotal.set(b.typeKey, (bomTotal.get(b.typeKey) || 0) + 1);
    kindCounts[b.kind] = (kindCounts[b.kind] || 0) + 1;
    layerCounts[b.step]++;
    layerBom[b.step].set(b.typeKey, (layerBom[b.step].get(b.typeKey) || 0) + 1);
  }

  return {
    mode: 'bricks',
    spec,
    studDiamMm: fit.studDiamMm,
    sockDiamMm: fit.sockDiamMm,
    grid: { nx, ny, nz: nSteps, nzPlates, originX, originY, originZ, cxMm, cyMm },
    bricks,
    bomByMat,
    bomTotal,
    kindCounts,
    layerCounts,
    layerBom,
    totalBricks: bricks.length,
    uniqueTypes: [...bomTotal.keys()].sort(sortTypeKeys),
  };
}

// ============================================================================
// 6. WATERTIGHT STL PLATE PACKERS, LAYER STLS, BOM & PURE-JS ZIP ARCHIVE
// ============================================================================
function canonicalPrintTpl(b, fitOpts = {}) {
  if (b.kind === 'brick' || b.kind === 'plate') {
    const px = Math.max(b.sx, b.sy);
    const py = Math.min(b.sx, b.sy);
    return { tpl: buildLegoPartTemplateMm(b.kind, px, py, '+y', fitOpts), wMm: px * LEGO_BRICK_PITCH, dMm: py * LEGO_BRICK_PITCH };
  }
  const wStuds = (b.dir === '+y' || b.dir === '-y') ? b.sx : b.sy;
  const dStuds = b.kind === 'slope45' ? 2 : 1;
  return { tpl: buildLegoSlopeTemplateMm(b.kind, wStuds, '+y', fitOpts), wMm: wStuds * LEGO_BRICK_PITCH, dMm: dStuds * LEGO_BRICK_PITCH };
}

export function buildBrickPrintPlate(bricks, { gapMm = 2.2, maxRowWidthMm = 205, studDiamMm, sockDiamMm } = {}) {
  const fitOpts = { studDiamMm, sockDiamMm };
  const sorted = [...bricks].sort((a, b) => (b.sx * b.sy) - (a.sx * a.sy) || (b.sh - a.sh));
  let totalArea = 0;
  for (const b of sorted) {
    const { wMm, dMm } = canonicalPrintTpl(b, fitOpts);
    totalArea += (wMm + gapMm) * (dMm + gapMm);
  }
  const targetW = Math.min(maxRowWidthMm, Math.max(72, Math.sqrt(totalArea * 1.18)));

  const mb = new MeshBuilder(1e-4);
  let curX = 0, curY = 0, rowH = 0, usedW = 0;
  for (const b of sorted) {
    const { tpl, wMm, dMm } = canonicalPrintTpl(b, fitOpts);
    if (curX > 0 && curX + wMm > targetW) {
      curX = 0;
      curY += rowH + gapMm;
      rowH = 0;
    }
    appendTemplateTranslated(mb, tpl, curX, curY, 0);
    curX += wMm + gapMm;
    if (curX - gapMm > usedW) usedW = curX - gapMm;
    if (dMm > rowH) rowH = dMm;
  }

  return {
    mesh: mb,
    widthMm: +usedW.toFixed(1),
    depthMm: +(curY + rowH).toFixed(1),
    count: sorted.length,
  };
}

export function buildBrickPrintPlates(bricks, { gapMm = 2.2, maxW = 205, maxD = 205, studDiamMm, sockDiamMm } = {}) {
  const fitOpts = { studDiamMm, sockDiamMm };
  const sorted = [...bricks].sort((a, b) => (b.sx * b.sy) - (a.sx * a.sy) || (b.sh - a.sh));
  const plates = [];
  let mb = new MeshBuilder(1e-4);
  let curX = 0, curY = 0, rowH = 0, usedW = 0, count = 0;

  const flush = () => {
    if (!count) return;
    plates.push({ mesh: mb, widthMm: +usedW.toFixed(1), depthMm: +(curY + rowH).toFixed(1), count });
    mb = new MeshBuilder(1e-4);
    curX = 0; curY = 0; rowH = 0; usedW = 0; count = 0;
  };

  for (const b of sorted) {
    const { tpl, wMm, dMm } = canonicalPrintTpl(b, fitOpts);
    if (curX > 0 && curX + wMm > maxW) {
      curX = 0;
      curY += rowH + gapMm;
      rowH = 0;
    }
    if (curY > 0 && curY + dMm > maxD) flush();
    appendTemplateTranslated(mb, tpl, curX, curY, 0);
    curX += wMm + gapMm;
    if (curX - gapMm > usedW) usedW = curX - gapMm;
    if (dMm > rowH) rowH = dMm;
    count++;
  }
  flush();
  return plates;
}

export function buildBrickLayerMesh(kit, stepIdx, fitOpts = null) {
  const fit = fitOpts || { studDiamMm: kit.studDiamMm, sockDiamMm: kit.sockDiamMm };
  const mb = new MeshBuilder(1e-4);
  let count = 0;
  for (const b of kit.bricks) {
    if (b.step !== stepIdx) continue;
    const tpl = buildLegoPartTemplateMm(b.kind, b.sx, b.sy, b.dir, fit);
    appendTemplateTranslated(mb, tpl, b.xMm, b.yMm, 0);
    count++;
  }
  return { mesh: mb, count };
}

export function buildBomText(kit) {
  const s = kit.spec;
  const kc = kit.kindCounts || {};
  const fit = normalizeLegoFit({ studDiamMm: kit.studDiamMm, sockDiamMm: kit.sockDiamMm });
  const lines = [];
  lines.push(`ŘOP2STL — LEGALIZUJ! (LEGO stavebnice 1:${s.scaleDenom})`);
  lines.push(`Objekt: ${s.name || s.id}`);
  lines.push(`Mřížka: ${kit.grid.nx} × ${kit.grid.ny} výstupků × ${kit.grid.nzPlates} destičkových vrstev (8,0 × 8,0 × 3,2 mm)`);
  lines.push(`Celkem dílků: ${kit.totalBricks} ks (${kc.brick || 0} kostek, ${kc.plate || 0} destiček, ${(kc.slope45 || 0) + (kc.slope2 || 0)} šikmin · ${kit.uniqueTypes.length} typů)`);
  lines.push(`Kompenzace smršťování: stud Ø ${fit.studDiamMm.toFixed(2).replace('.', ',')} × 1,75 mm · anti-stud (dírka) Ø ${fit.sockDiamMm.toFixed(2).replace('.', ',')} × 2,10 mm`);
  lines.push(`Kompatibilita: standardní LEGO rozteč 8,0 mm, kostka 9,6 mm, destička 3,2 mm`);
  lines.push(`Web: https://klepeto.kuzelovi.cz/rop/`);
  lines.push('');
  lines.push('=== SOUPISKA DÍLKŮ PODLE BAREV (BOM) ===');
  for (const mKey of ['concrete', 'metal', 'grass']) {
    const m = kit.bomByMat[mKey];
    if (!m || !m.size) continue;
    let sum = 0;
    for (const v of m.values()) sum += v;
    lines.push(`\n[${LEGO_PALETTE[mKey].name}] — celkem ${sum} ks:`);
    for (const tk of [...m.keys()].sort(sortTypeKeys)) {
      lines.push(`  - ${formatPartLabel(tk).padEnd(18)} : ${String(m.get(tk)).padStart(4)} ks`);
    }
  }
  lines.push('\n=== STAVEBNÍ NÁVOD PO KROCÍCH ===');
  for (let st = 0; st < kit.grid.nz; st++) {
    const lm = kit.layerBom[st];
    const summary = [...lm.keys()].sort(sortTypeKeys).map(tk => `${lm.get(tk)}× ${formatPartLabel(tk)}`).join(', ');
    lines.push(`\nKrok ${String(st + 1).padStart(2, '0')} (${kit.layerCounts[st]} ks): ${summary || 'prázdný'}`);
    const layerBricks = kit.bricks.filter(b => b.step === st);
    for (const b of layerBricks) {
      const extra = b.dir ? ` [sklon ${b.dir}]` : (b.sx === b.sy ? '' : (b.sx > b.sy ? ' [vodorovně X]' : ' [svisle Y]'));
      lines.push(`    (${String(b.ix + 1).padStart(2)}, ${String(b.iy + 1).padStart(2)}, p${b.iz + 1})  ${formatPartLabel(b.typeKey)}${extra}  [${LEGO_PALETTE[b.mat].slug}]`);
    }
  }
  return lines.join('\n') + '\n';
}

// ============================================================================
// 7. ZERO-DEPENDENCY PURE-JS ZIP ARCHIVE BUILDER (STORE METHOD + IEEE CRC32)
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
    view.setUint32(off, 0x04034b50, true);
    view.setUint16(off + 4, 20, true);
    view.setUint16(off + 6, 0x0800, true);
    view.setUint16(off + 8, 0, true);
    view.setUint16(off + 10, 0, true);
    view.setUint16(off + 12, 0x598b, true);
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
    view.setUint32(off, 0x02014b50, true);
    view.setUint16(off + 4, 20, true);
    view.setUint16(off + 6, 20, true);
    view.setUint16(off + 8, 0x0800, true);
    view.setUint16(off + 10, 0, true);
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

export function buildLegalizeZip(kit, tag = 'rop2stl-lego') {
  const fitOpts = { studDiamMm: kit.studDiamMm, sockDiamMm: kit.sockDiamMm };
  const entries = [];
  entries.push({ name: 'soupiska-a-navod-BOM.txt', data: buildBomText(kit) });

  // 1. Full build plate (all pieces flat on Z=0)
  const fullPlate = buildBrickPrintPlate(kit.bricks, fitOpts);
  entries.push({
    name: `desky/${tag}-deska-vse.stl`,
    data: meshToBinarySTL(fullPlate.mesh, 1.0, { headerText: `rop2stl legalizuj ${tag} plate-all (${fullPlate.count} pcs)` }),
  });

  // 2. Per-color print plates (auto-split into <= 205×205 mm printer beds!)
  for (const mKey of ['concrete', 'metal', 'grass']) {
    const sub = kit.bricks.filter(b => b.mat === mKey);
    if (!sub.length) continue;
    const plates = buildBrickPrintPlates(sub, { maxW: 205, maxD: 205, ...fitOpts });
    for (let pi = 0; pi < plates.length; pi++) {
      const p = plates[pi];
      const suf = plates.length > 1 ? `-p${pi + 1}` : '';
      entries.push({
        name: `desky/${tag}-deska-${LEGO_PALETTE[mKey].slug}${suf}.stl`,
        data: meshToBinarySTL(p.mesh, 1.0, { headerText: `rop2stl legalizuj ${tag} ${mKey}${suf} (${p.count} pcs)` }),
      });
    }
  }

  // 3. Individual unique LEGO part types (one watertight STL per canonical part!)
  for (const tk of kit.uniqueTypes) {
    const [kind, dims] = tk.split(':');
    const [w, l] = dims.split('x').map(Number);
    const tpl = (kind === 'brick' || kind === 'plate')
      ? buildLegoPartTemplateMm(kind, l, w, '+y', fitOpts)
      : buildLegoSlopeTemplateMm(kind, w, '+y', fitOpts);
    const cnt = kit.bomTotal.get(tk) || 0;
    entries.push({
      name: `dily/${partFileSlug(tk)}_${cnt}ks.stl`,
      data: meshToBinarySTL(tpl, 1.0, { headerText: `rop2stl LEGO ${tk} (8mm pitch)` }),
    });
  }

  // 4. Per-step STLs (each build step flat on Z=0)
  for (let st = 0; st < kit.grid.nz; st++) {
    const layer = buildBrickLayerMesh(kit, st, fitOpts);
    if (!layer.count) continue;
    const n2 = String(st + 1).padStart(2, '0');
    entries.push({
      name: `vrstvy/krok-${n2}_${layer.count}ks.stl`,
      data: meshToBinarySTL(layer.mesh, 1.0, { headerText: `rop2stl legalizuj ${tag} step ${n2} (${layer.count} pcs)` }),
    });
  }

  return buildZipArchive(entries);
}
