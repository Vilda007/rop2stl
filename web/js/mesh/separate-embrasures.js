// separate-embrasures.js — Standalone printable cast-steel embrasure inserts + matching concrete wall sockets.
// Mechanical retention system (Combo #1 + #2):
//   - External drop-in insertion from outside the wall (works identically in interior & exterior modes)
//   - 0.20 mm radial clearance between insert body & concrete wall socket
//   - 4 longitudinal crush ribs on top & bottom faces (0.18 mm height, 45° lead-in/out ramps, 0.000 mm³ CSG overlap)
//   - 2 side 45° bump-detents (+0.32 mm from body = +0.12 mm snap over wall cheek) clicking into
//     2 vertical 45° cheek grooves (0.35 mm deep, 0° overhang on upright concrete wall!)
//   - Solid concrete rear stop ledge (interior) or blind socket back wall (exterior)
//   - 100% single-shell watertight 2-manifold geometry, printed back-down on Z=0 (front steps UP, 0 supports!)
// Enabled for scales 1:48 and larger (scaleDenom <= 48).

import { MeshBuilder, ensureCCW, ensureCW, triangulatePolygon } from '../geometry/polygon-ops.js?v=LATEST';
import { MATERIAL_COLORS, centeredRectRing } from './lo-shared.js?v=LATEST';

export const SEPARATE_EMBRASURE_MAX_SCALE = 48;

export function isSeparateEmbrasuresScaleAllowed(scaleDenom) {
  const s = Number(scaleDenom);
  return Number.isFinite(s) && s > 0 && s <= SEPARATE_EMBRASURE_MAX_SCALE;
}

export const EMBRASURE_FIT_MM = {
  clearance: 0.20,      // per-side radial clearance between insert body & concrete socket
  axialClear: 0.12,     // axial gap behind insert against concrete stop ledge
  ribHeight: 0.18,      // 4 longitudinal crush ribs (top & bottom) -> 0.02 mm nominal CAD gap (light FDM fit, 0 CSG overlap)
  ribHalfW: 0.35,       // 0.70 mm triangular rib base width
  detentBump: 0.32,     // 2 side bump-detents protruding from body (+0.12 mm snap interference over wall cheek)
  detentFlat: 0.60,     // bump crown axial length
  detentRamp: 0.32,     // 45° lead-in/out ramp on bump (support-free on Z=0 print plate!)
  grooveDepth: 0.35,    // vertical concrete cheek groove depth (= 0.23 mm clearance around seated bump)
  grooveFlat: 0.90,     // concrete groove flat bottom axial width
  grooveRamp: 0.35,     // 45° lead-in/out ramp on concrete groove (0° overhang on vertical wall!)
  leadChamfer: 0.30,    // 45° rear lead-in chamfer (easy insertion + elephant-foot relief on Z=0)
  minWallRim: 0.80,     // min cast-steel outer rim thickness around widest step (2 perimeters on 0.4 mm nozzle)
  minBackConcrete: 1.6, // min solid concrete thickness behind rear stop ledge (interior mode)
  minBackPlate: 1.0,    // min solid steel backplate thickness (exterior mode)
  plateGap: 4.0,        // spacing between embrasures on Z=0 print plate
};

/**
 * Build a 16-vertex CCW outer cross-section ring in local (u, v) plane:
 *   - Left/right walls at [uMin - detent, uMax + detent]
 *   - Top/bottom walls at [vMin, vMax] with 2 triangular crush ribs each (at uL, uR)
 * Keeping `ribH >= 0.0004 m` ensures strictly non-collinear vertices for robust triangulation!
 */
function buildOuterRing2D(uMin, uMax, vMin, vMax, detentM, ribHM, ribHalfWM) {
  const xL = uMin - detentM;
  const xR = uMax + detentM;
  const w = uMax - uMin;
  const uMid = (uMin + uMax) * 0.5;
  const halfSpan = Math.min(w * 0.26, Math.max(ribHalfWM * 1.4, w * 0.5 - ribHalfWM * 1.6));
  const uL = uMid - halfSpan;
  const uR = uMid + halfSpan;
  const rh = Math.max(0.0004, ribHM);
  const rw = Math.min(ribHalfWM, Math.max(0.001, (uR - uL) * 0.32), Math.max(0.001, (uL - uMin) * 0.65));

  // Strictly CCW in (u, v): bottom L->R, right B->T, top R->L, left T->B (16 vertices)
  return [
    [xL, vMin],
    [uL - rw, vMin],
    [uL, vMin - rh],
    [uL + rw, vMin],
    [uR - rw, vMin],
    [uR, vMin - rh],
    [uR + rw, vMin],
    [xR, vMin],
    [xR, vMax],
    [uR + rw, vMax],
    [uR, vMax + rh],
    [uR - rw, vMax],
    [uL + rw, vMax],
    [uL, vMax + rh],
    [uL - rw, vMax],
    [xL, vMax],
  ];
}

/**
 * Normalize step list (either symmetric `{ d, w, h }` or asymmetric `{ d, xL, xR, h }`)
 * into strictly nested `[u0, u1, v0, v1, dFrac]` frames inside `[uMin + rim, uMax - rim] x [vMin + rim, vMax - rim]`.
 */
function normalizeSteps(rawSteps, uMin, uMax, vMin, vMax, rimM, signX = 1) {
  const src = (Array.isArray(rawSteps) && rawSteps.length > 0)
    ? rawSteps
    : [{ d: 0.05, w: (uMax - uMin) * 0.6, h: (vMax - vMin) * 0.6 }];

  const safeU0 = uMin + rimM;
  const safeU1 = uMax - rimM;
  const safeV0 = vMin + rimM;
  const safeV1 = vMax - rimM;
  const minSlot = Math.min(0.03, (safeU1 - safeU0) * 0.4, (safeV1 - safeV0) * 0.4);

  const out = [];
  let prevU0 = safeU0 - 0.002;
  let prevU1 = safeU1 + 0.002;
  let prevV0 = safeV0 - 0.002;
  let prevV1 = safeV1 + 0.002;

  for (let i = 0; i < src.length; i++) {
    const st = src[i];
    let u0, u1;
    if (st.xL != null && st.xR != null) {
      u0 = signX > 0 ? st.xL : -st.xR;
      u1 = signX > 0 ? st.xR : -st.xL;
    } else {
      const hw = (st.w != null ? st.w : (uMax - uMin) * 0.5) * 0.5;
      u0 = -hw;
      u1 = +hw;
    }
    const hh = (st.h != null ? st.h : (vMax - vMin) * 0.5) * 0.5;
    let v0 = -hh;
    let v1 = +hh;

    // Clamp to outer body safe wall rim & monotonically nest inside previous step (>= 0.0015 m step)
    const epsStep = i === 0 ? 0 : 0.0015;
    u0 = Math.max(safeU0, prevU0 + epsStep, u0);
    u1 = Math.min(safeU1, prevU1 - epsStep, u1);
    v0 = Math.max(safeV0, prevV0 + epsStep, v0);
    v1 = Math.min(safeV1, prevV1 - epsStep, v1);

    // Guarantee valid non-inverted throat opening even on small R241A
    if (u1 - u0 < minSlot) {
      const mid = (u0 + u1) * 0.5;
      u0 = Math.max(safeU0, mid - minSlot * 0.5);
      u1 = Math.min(safeU1, u0 + minSlot);
    }
    if (v1 - v0 < minSlot) {
      const mid = (v0 + v1) * 0.5;
      v0 = Math.max(safeV0, mid - minSlot * 0.5);
      v1 = Math.min(safeV1, v0 + minSlot);
    }

    // If step is identical to previous (clamped at minSlot), skip duplicate degenerate step
    if (i > 0 && (u0 <= prevU0 + 1e-4 || u1 >= prevU1 - 1e-4 || v0 <= prevV0 + 1e-4 || v1 >= prevV1 - 1e-4)) {
      continue;
    }

    out.push({ u0, u1, v0, v1, dFrac: st.d != null ? st.d : (i / src.length) * 0.7 });
    prevU0 = u0; prevU1 = u1; prevV0 = v0; prevV1 = v1;
  }

  if (out.length === 0) {
    out.push({ u0: safeU0, u1: safeU1, v0: safeV0, v1: safeV1, dFrac: 0.05 });
  }
  return out;
}

/**
 * Emit a single-shell watertight cast-steel embrasure insert into target MeshBuilder `mb`
 * using coordinate mapping `mapPt(u, d, v) -> [x, y, z]` (MUST be right-handed, det > 0!).
 */
function emitSingleShellInsert(mb, mapPt, cfg) {
  const {
    uMin, uMax, vMin, vMax,
    dFront, dBack,
    useDetent, detentM, dDet0, dDet1, dDet2, dDet3,
    ribHM, ribHalfWM, dRib0, dRib1,
    leadChamM,
    steps, closedBack, backPlateT,
  } = cfg;

  // 1. Build ordered depth stations for the 16-vertex outer loft
  const stations = [];
  const pushSt = (d, det, rib, cham = 0) => {
    if (stations.length > 0 && d <= stations[stations.length - 1].d + 1e-4) return;
    stations.push({
      d,
      ring2D: buildOuterRing2D(uMin + cham, uMax - cham, vMin + cham, vMax - cham, det, rib, ribHalfWM),
    });
  };

  pushSt(dFront, 0, 0.0004, 0);
  if (dRib0 > dFront + 0.002 && dRib0 < dBack - 0.004) {
    pushSt(dRib0, 0, ribHM, 0);
  }
  if (useDetent && dDet0 > dFront + 0.002 && dDet3 < dBack - leadChamM - 0.002) {
    const r0 = (dDet0 >= dRib0 && dDet0 <= dRib1) ? ribHM : 0.0004;
    const r1 = (dDet1 >= dRib0 && dDet1 <= dRib1) ? ribHM : 0.0004;
    const r2 = (dDet2 >= dRib0 && dDet2 <= dRib1) ? ribHM : 0.0004;
    const r3 = (dDet3 >= dRib0 && dDet3 <= dRib1) ? ribHM : 0.0004;
    pushSt(dDet0, 0, r0, 0);
    pushSt(dDet1, detentM, r1, 0);
    pushSt(dDet2, detentM, r2, 0);
    pushSt(dDet3, 0, r3, 0);
  }
  if (dRib1 > stations[stations.length - 1].d + 0.002 && dRib1 < dBack - leadChamM - 0.002) {
    pushSt(dRib1, 0, ribHM, 0);
  }
  const dCham0 = dBack - leadChamM;
  if (leadChamM > 0.001 && dCham0 > stations[stations.length - 1].d + 0.002) {
    pushSt(dCham0, 0, 0.0004, 0);
    pushSt(dBack, 0, 0.0004, leadChamM);
  } else {
    pushSt(dBack, 0, 0.0004, 0);
  }

  // Emit outer loft quads between consecutive stations (16 vertices each, outward normals)
  const M = stations[0].ring2D.length;
  for (let s = 0; s < stations.length - 1; s++) {
    const stA = stations[s];
    const stB = stations[s + 1];
    const rA = stA.ring2D.map(([u, v]) => mapPt(u, stA.d, v));
    const rB = stB.ring2D.map(([u, v]) => mapPt(u, stB.d, v));
    for (let c = 0; c < M; c++) {
      const c2 = (c + 1) % M;
      mb.addQuadPts(rA[c], rB[c], rB[c2], rA[c2]);
    }
  }

  // 2. Front annular face at d = dFront (outer 16-ring minus step 0 inner 4-ring, facing -normalIn)
  const st0 = steps[0];
  const rect2D = (st) => [
    [st.u0, st.v0],
    [st.u1, st.v0],
    [st.u1, st.v1],
    [st.u0, st.v1],
  ];
  {
    const frontOuter = ensureCCW(stations[0].ring2D);
    const frontHole = ensureCW(rect2D(st0));
    const { points, triangles } = triangulatePolygon(frontOuter, [frontHole]);
    const vIdx = points.map(([u, v]) => { const p = mapPt(u, dFront, v); return mb.addVertex(p[0], p[1], p[2]); });
    for (const [a, b, c] of triangles) {
      mb.addTri(vIdx[a], vIdx[b], vIdx[c]);
    }
  }

  // 3. Stepped inner throat from dFront to dThroatEnd
  const dThroatEnd = closedBack ? Math.max(dFront + 0.015, dBack - backPlateT) : dBack;
  const throatSpan = dThroatEnd - dFront;
  const nSteps = steps.length;
  const dStepStarts = [dFront];
  for (let i = 1; i < nSteps; i++) {
    // Distribute steps cleanly along throatSpan using relative dFrac while preserving monotonic spacing
    const rawMin = steps[0].dFrac;
    const rawMax = Math.max(rawMin + 0.15, steps[nSteps - 1].dFrac + 0.12);
    const frac = Math.max(i / (nSteps + 0.5), Math.min((i + 0.35) / nSteps, (steps[i].dFrac - rawMin) / (rawMax - rawMin)));
    const prev = dStepStarts[i - 1];
    const remaining = nSteps - i;
    const minStepD = throatSpan * 0.06;
    const dVal = Math.max(prev + minStepD, Math.min(dThroatEnd - remaining * minStepD, dFront + throatSpan * frac));
    dStepStarts.push(dVal);
  }
  const dStepEnds = [];
  for (let i = 0; i < nSteps - 1; i++) dStepEnds.push(dStepStarts[i + 1]);
  dStepEnds.push(dThroatEnd);

  const mkRect3 = (st, d) => [
    mapPt(st.u0, d, st.v0),
    mapPt(st.u1, d, st.v0),
    mapPt(st.u1, d, st.v1),
    mapPt(st.u0, d, st.v1),
  ];

  for (let i = 0; i < nSteps; i++) {
    const rA = mkRect3(steps[i], dStepStarts[i]);
    const rB = mkRect3(steps[i], dStepEnds[i]);
    // Inner throat side walls (normals pointing INWARD into firing aperture)
    for (let c = 0; c < 4; c++) {
      const c2 = (c + 1) % 4;
      mb.addQuadPts(rA[c], rA[c2], rB[c2], rB[c]);
    }
    // Step transition face from step i (wider) to step i+1 (narrower), facing -normalIn (outward!)
    if (i < nSteps - 1) {
      const rNext = mkRect3(steps[i + 1], dStepEnds[i]);
      for (let c = 0; c < 4; c++) {
        const c2 = (c + 1) % 4;
        mb.addQuadPts(rB[c], rB[c2], rNext[c2], rNext[c]);
      }
    }
  }

  // 4. Back closure at d = dBack (facing +normalIn)
  const backOuter = ensureCCW(stations[stations.length - 1].ring2D);
  if (closedBack) {
    // Cap inner throat back at dThroatEnd (facing -normalIn, visible from outside)
    const rLast = mkRect3(steps[nSteps - 1], dThroatEnd);
    mb.addQuadPts(rLast[0], rLast[1], rLast[2], rLast[3]);
    // Cap solid flat back face at dBack (facing +normalIn -> Z=0 bed face on print plate!)
    const { points, triangles } = triangulatePolygon(backOuter, []);
    const vIdx = points.map(([u, v]) => { const p = mapPt(u, dBack, v); return mb.addVertex(p[0], p[1], p[2]); });
    for (const [a, b, c] of triangles) {
      mb.addTri(vIdx[a], vIdx[c], vIdx[b]);
    }
  } else {
    // Pass-through annular back face at dBack (outer 16-ring minus last step inner 4-ring, facing +normalIn)
    const backHole = ensureCW(rect2D(steps[nSteps - 1]));
    const { points, triangles } = triangulatePolygon(backOuter, [backHole]);
    const vIdx = points.map(([u, v]) => { const p = mapPt(u, dBack, v); return mb.addVertex(p[0], p[1], p[2]); });
    for (const [a, b, c] of triangles) {
      mb.addTri(vIdx[a], vIdx[c], vIdx[b]);
    }
  }
}

/**
 * Collector that simultaneously:
 *   1. Carves exact concrete wall sockets (straight sleeve + 2 vertical 45° cheek detent grooves + rear stop ledge)
 *   2. Generates 1-shell watertight standalone cast-steel embrasure inserts (assembled 3D + flat Z=0 print plate)
 *   3. Packs all inserts onto a single Z=0 support-free print plate (`parts.embrasures`)
 */
export class EmbrasurePlateCollector {
  constructor(mmPerM, opts = {}) {
    this.mmPerM = mmPerM;
    this.slopeX = Number(opts.slopeX) || 0;
    this.items = [];
  }

  /**
   * Add one separate printable cast-steel embrasure + its matching concrete wall socket.
   *
   * @param {MeshBuilder} concreteMb - Concrete wall MeshBuilder to receive the stepped socket tunnel
   * @param {object} p
   * @param {Array}  p.rOut - Outer 4-pt opening ring [BL, BR, TR, TL] on the outer wall segment
   * @param {Array}  [p.rInner] - Inner 4-pt opening ring [BL, BR, TR, TL] (reversed to match rOut) or null (exterior)
   * @param {Array}  p.centerXY - [cx, cy] center of rOut on the outer wall face
   * @param {Array}  p.dirU - [ux, uy] unit vector along outer wall face
   * @param {Array}  p.normalIn - [nx, ny] unit inward normal ([-uy, ux])
   * @param {number} p.zMid - Vertical center Z of the opening (m)
   * @param {number} p.wallT - Nominal wall thickness (m)
   * @param {number} [p.innerW] - Inner opening width (m)
   * @param {number} [p.innerH] - Inner opening height (m)
   * @param {Array}  p.steps - Step definitions ({ d, w, h } or asymmetric { d, xL, xR, h })
   * @param {boolean} [p.closedBack=false] - True in exterior mode (solid backplate + blind concrete pocket)
   * @param {number} [p.signX=1] - For asymmetric R241A steps
   * @param {number} [p.segMarginM=Infinity] - Min concrete margin along outer wall to nearest corner/door (m)
   * @param {string} [p.label] - Short human label (e.g. 'L', 'P', 'V')
   * @param {boolean} [p.attachedToUpper=false] - True for upper floor of 2-story bunkers
   */
  addEmbrasure(concreteMb, p) {
    const mmPerM = this.mmPerM;
    const s = 1 / mmPerM; // meters per printed mm
    const {
      rOut, rInner = null, centerXY, dirU, normalIn, zMid,
      steps: rawSteps, closedBack = false, signX = 1,
      segMarginM = Infinity, label = '', attachedToUpper = false,
    } = p;

    // Exact outer opening dimensions directly from rOut (guarantees vertex-exact match with wall cutout!)
    const outerW = Math.hypot(rOut[1][0] - rOut[0][0], rOut[1][1] - rOut[0][1]);
    const outerH = Math.abs(rOut[2][2] - rOut[0][2]);

    // Compute actual perpendicular wall thickness so socket NEVER overshoots inner wall ring
    let effWallT = p.wallT;
    if (rInner) {
      const inCx = (rInner[0][0] + rInner[1][0]) * 0.5;
      const inCy = (rInner[0][1] + rInner[1][1]) * 0.5;
      const dotDist = (inCx - centerXY[0]) * normalIn[0] + (inCy - centerXY[1]) * normalIn[1];
      if (dotDist > 0.08) effWallT = Math.min(effWallT, dotDist);
    }

    // Axial socket depth & rear stop ledge geometry (keeps TO L1 cannon cradles clear on >=0.90 m walls!)
    const minBackConcM = Math.max(effWallT * 0.24, effWallT >= 0.90 ? 0.32 : 0, EMBRASURE_FIT_MM.minBackConcrete * s);
    const dStop = closedBack
      ? Math.max(effWallT * 0.55, Math.min(effWallT * 0.80, effWallT - Math.max(0.05, 1.4 * s)))
      : Math.max(effWallT * 0.52, Math.min(effWallT * 0.72, effWallT - minBackConcM));
    const dFront = Math.min(0.003, 0.06 * s);
    const dBack = Math.max(dFront + 2.5 * s, dStop - EMBRASURE_FIT_MM.axialClear * s);
    const insDepth = dBack - dFront;

    // Radial clearances & mechanical features scaled cleanly in printed mm
    const clearM = EMBRASURE_FIT_MM.clearance * s;
    const wBody = Math.max(2.4 * s, outerW - 2 * clearM);
    const hBody = Math.max(2.4 * s, outerH - 2 * clearM);
    const uMin = -wBody * 0.5, uMax = +wBody * 0.5;
    const vMin = -hBody * 0.5, vMax = +hBody * 0.5;

    const smallEmbr = (outerW * mmPerM < 8.5) || (insDepth * mmPerM < 5.5);
    const grooveDepthM = (smallEmbr ? 0.25 : EMBRASURE_FIT_MM.grooveDepth) * s;
    const detentBumpM = (smallEmbr ? 0.24 : EMBRASURE_FIT_MM.detentBump) * s;
    const grooveRampM = (smallEmbr ? 0.25 : EMBRASURE_FIT_MM.grooveRamp) * s;
    const grooveFlatM = (smallEmbr ? 0.65 : EMBRASURE_FIT_MM.grooveFlat) * s;
    const detentRampM = (smallEmbr ? 0.24 : EMBRASURE_FIT_MM.detentRamp) * s;
    const detentFlatM = (smallEmbr ? 0.42 : EMBRASURE_FIT_MM.detentFlat) * s;
    const leadChamM = Math.min(EMBRASURE_FIT_MM.leadChamfer * s, insDepth * 0.12);

    // Enable side cheek detent only if wall margin & axial depth safely accommodate the groove
    const grooveSpan = 2 * grooveRampM + grooveFlatM;
    const useDetent = (segMarginM >= grooveDepthM + 0.014)
      && (insDepth > grooveSpan + leadChamM + 2.0 * s);

    const dDetCenter = dFront + insDepth * 0.56;
    const dG0 = dDetCenter - grooveFlatM * 0.5 - grooveRampM;
    const dG1 = dDetCenter - grooveFlatM * 0.5;
    const dG2 = dDetCenter + grooveFlatM * 0.5;
    const dG3 = dDetCenter + grooveFlatM * 0.5 + grooveRampM;

    const dDet0 = dDetCenter - detentFlatM * 0.5 - detentRampM;
    const dDet1 = dDetCenter - detentFlatM * 0.5;
    const dDet2 = dDetCenter + detentFlatM * 0.5;
    const dDet3 = dDetCenter + detentFlatM * 0.5 + detentRampM;

    const ribHM = (smallEmbr ? 0.15 : EMBRASURE_FIT_MM.ribHeight) * s;
    const ribHalfWM = (smallEmbr ? 0.28 : EMBRASURE_FIT_MM.ribHalfW) * s;
    const dRib0 = dFront + Math.min(0.65 * s, insDepth * 0.15);
    const dRib1 = dBack - leadChamM - Math.min(0.55 * s, insDepth * 0.15);

    const rimM = Math.min(EMBRASURE_FIT_MM.minWallRim * s, wBody * 0.22, hBody * 0.22);
    const steps = normalizeSteps(rawSteps, uMin, uMax, vMin, vMax, rimM, signX);
    const lastStep = steps[steps.length - 1];
    const backPlateT = Math.min(insDepth * 0.35, Math.max(0.025, EMBRASURE_FIT_MM.minBackPlate * s));

    // ---- 1. Build concrete wall socket tunnel (exact match to rOut, vertical cheek grooves + rear stop ledge) ----
    const rings = [rOut];
    if (useDetent && dG0 > 0.004 && dG3 < dStop - 0.004) {
      rings.push(centeredRectRing(centerXY, dirU, normalIn, dG0, outerW, zMid, outerH));
      rings.push(centeredRectRing(centerXY, dirU, normalIn, dG1, outerW + 2 * grooveDepthM, zMid, outerH));
      rings.push(centeredRectRing(centerXY, dirU, normalIn, dG2, outerW + 2 * grooveDepthM, zMid, outerH));
      rings.push(centeredRectRing(centerXY, dirU, normalIn, dG3, outerW, zMid, outerH));
    }
    rings.push(centeredRectRing(centerXY, dirU, normalIn, dStop, outerW, zMid, outerH));

    if (closedBack || !rInner) {
      concreteMb.addSteppedTunnel(rings, true);
    } else {
      // Solid concrete rear stop ledge at dStop -> tapers/connects to inner opening rInner
      const lastW = lastStep.u1 - lastStep.u0;
      const lastH = lastStep.v1 - lastStep.v0;
      const nomInW = p.innerW != null ? p.innerW : Math.hypot(rInner[1][0] - rInner[0][0], rInner[1][1] - rInner[0][1]);
      const nomInH = p.innerH != null ? p.innerH : Math.abs(rInner[2][2] - rInner[0][2]);
      const minLedgePerSide = Math.min(1.0 * s, (outerW - lastW) * 0.35, (outerH - lastH) * 0.35);
      const ledgeW = Math.max(lastW + 0.012, Math.min(nomInW, outerW - 2 * minLedgePerSide));
      const ledgeH = Math.max(lastH + 0.012, Math.min(nomInH, outerH - 2 * minLedgePerSide));
      const dLedge = Math.min(effWallT - 0.004, dStop + 0.002);
      rings.push(centeredRectRing(centerXY, dirU, normalIn, dLedge, ledgeW, zMid, ledgeH));
      rings.push(rInner);
      concreteMb.addSteppedTunnel(rings, false);
    }

    // ---- 2. Build 1-shell watertight embrasure insert (assembled 3D + flat Z=0 print plate) ----
    const assembledMb = new MeshBuilder(1e-5);
    const plateMb = new MeshBuilder(1e-5);
    const insertCfg = {
      uMin, uMax, vMin, vMax,
      dFront, dBack,
      useDetent, detentM: detentBumpM, dDet0, dDet1, dDet2, dDet3,
      ribHM, ribHalfWM, dRib0, dRib1,
      leadChamM,
      steps, closedBack, backPlateT,
    };

    const toWorld = (u, d, v) => [
      centerXY[0] + dirU[0] * u + normalIn[0] * d,
      centerXY[1] + dirU[1] * u + normalIn[1] * d,
      zMid + v,
    ];
    const slopeX = this.slopeX;
    const toPlate = (u, d, v) => {
      // Right-handed transform (det = +1): back face (d = dBack) lies strictly flat on Z = 0, front steps UP (+Z)!
      // For A-sikmy (slopeX != 0), applies exact matching vertical shear in Y_plate while keeping Z = 0 flat!
      const dvSlope = slopeX ? slopeX * (dirU[0] * u + normalIn[0] * (d - dBack)) : 0;
      return [u, v + dvSlope, dBack - d];
    };

    emitSingleShellInsert(assembledMb, toWorld, insertCfg);
    emitSingleShellInsert(plateMb, toPlate, insertCfg);

    const extraW = useDetent ? 2 * detentBumpM : 0;
    const extraH = 2 * ribHM + (slopeX ? Math.abs(slopeX) * (outerW + insDepth) : 0);
    this.items.push({
      label: label || `#${this.items.length + 1}`,
      assembledMb,
      plateMb,
      plateW: wBody + extraW,
      plateH: hBody + extraH,
      explodeDir: [-normalIn[0], -normalIn[1], 0],
      attachedToUpper: Boolean(attachedToUpper),
    });
  }

  /**
   * Transform all assembled embrasure meshes (e.g. for lomený ll/lp vertical step transform).
   */
  transformAssembled(fn) {
    for (const it of this.items) {
      it.assembledMb = fn(it.assembledMb);
    }
  }

  /**
   * Mirror assembled embrasures & explode directions across X = 0 (for X-mirrored engines like LO37-D2).
   */
  mirrorX(mirrorFn) {
    for (const it of this.items) {
      it.assembledMb = mirrorFn(it.assembledMb);
      it.explodeDir = [-it.explodeDir[0], it.explodeDir[1], it.explodeDir[2]];
    }
  }

  /**
   * Pack all collected inserts onto a flat Z=0 print plate and build the standard `parts.embrasures` object.
   * Returns `null` if no embrasures were collected.
   */
  buildPart() {
    if (!this.items.length) return null;
    const mmPerM = this.mmPerM;
    const gapM = EMBRASURE_FIT_MM.plateGap / mmPerM;

    const printPlate = new MeshBuilder(1e-5);
    const assembledAll = new MeshBuilder(1e-5);

    // Pack items in neat rows (max ~4 per row) centered around X=0, Y=0, strictly on Z >= 0
    const maxCols = this.items.length <= 4 ? this.items.length : Math.ceil(Math.sqrt(this.items.length));
    const rows = [];
    for (let i = 0; i < this.items.length; i += maxCols) {
      rows.push(this.items.slice(i, i + maxCols));
    }

    let curY = 0;
    const placements = [];
    for (const row of rows) {
      const rowH = Math.max(...row.map(it => it.plateH));
      const rowW = row.reduce((acc, it) => acc + it.plateW, 0) + gapM * (row.length - 1);
      let curX = -rowW * 0.5;
      for (const it of row) {
        placements.push({ it, ox: curX + it.plateW * 0.5, oy: curY + rowH * 0.5 });
        curX += it.plateW + gapM;
      }
      curY += rowH + gapM;
    }
    const totalH = Math.max(0, curY - gapM);
    const offY = -totalH * 0.5;

    for (const { it, ox, oy } of placements) {
      // Shift plateMb by (ox, oy + offY, 0) into printPlate
      const vMap = it.plateMb.verts.map(([x, y, z]) => printPlate.addVertex(x + ox, y + oy + offY, z));
      for (const [a, b, c] of it.plateMb.faces) {
        printPlate.addTri(vMap[a], vMap[b], vMap[c]);
      }
      assembledAll.mergeFrom(it.assembledMb, 1.0);
    }

    const submeshes = this.items.map((it, idx) => ({
      key: 'metal',
      color: MATERIAL_COLORS.metal,
      positionsMm: it.assembledMb.toPositionArray(mmPerM),
      explodeDir: it.explodeDir,
      attachedToUpper: it.attachedToUpper,
      embrasureLabel: it.label || `#${idx + 1}`,
    }));

    return {
      label: `Samostatné střílny (${this.items.length} ks · na plocho čelem vzhůru)`,
      count: this.items.length,
      labels: this.items.map(it => it.label),
      items: this.items.map(it => ({
        label: it.label,
        plateMb: it.plateMb,
        assembledMb: it.assembledMb,
        explodeDir: it.explodeDir,
      })),
      mesh: printPlate,
      assembledMesh: assembledAll,
      qa: printPlate.verifyManifold(),
      assembledQa: assembledAll.verifyManifold(),
      submeshes,
    };
  }
}
