// to-srub.js — Parametric SSOT + Watertight 3D Builder + CAD SVG Blueprints for TO Samostatný pěchotní srub.
// Primary archival sources (see docs/ANALYZA-TO-INTERIERU.md & data/to-interier-parametry.json):
//   - [VUA-BS8] VHA Praha, fond ŘOP (NAD 960), karton 583, B-S 8 „Hřbitov“ (19. 5. 1936, M 1:100, č. 6/7/8):
//     1,00 m load-bearing RC walls coaxial across BOTH floors (max 4,05 m span), 0,90 m longitudinal corridor,
//     90°-broken entrance E (1,00 m) + 0,50 m wall + SAS (0,90×2,00 m), two-flight 180° stairwell (2,10 m),
//     0,15 m brick partitions (SV/T/L/WC/M47), exact door openings 85×200 / 85×195 / 65×195 / 65×178 cm.
//   - [DENKSCHRIFT] Denkschrift über die tschecho-slowakische Landesbefestigung (OKH 1941):
//     pechotni-srub-oboustr.jpg & pechotni-srub-dvoupatr.jpg (grades I/II/III, bells Ø 2,06 m, diamond ditches, krakorce).
//   - [TS20] docs/plany/t-s-20/{horni-patro.png, dolni-patro.png, rezy.png} (1938 northern-border standard).

import {
  MeshBuilder, ensureCCW, ensureCW, triangulatePolygon, addLegoFloorTop,
  LEGO_PLATE_MIN_H, computeLegoRimPoints, addLegoStudCap, addLegoSocketCap,
} from '../geometry/polygon-ops.js?v=LATEST';
import {
  MATERIAL_COLORS, mergeAll, findSegmentContaining, openingRingOnSegment, centeredRectRing,
  insetPolygonCCW, roundPolygonCorners, addSteppedEmbrasureInsert, addRoundedRoofLoft,
  tryBuildRoofCurbRings,
  addRoofGrassCap, computeRoofLegoStuds, addKorpusTopRimWithJoints, addRoofBottomWithJoints,
  buildRoofBellShafts,
  addSoldier1938, addTOBunkBed, addTOWCUnit, addTOWashroomUnit, addGenericBottomStamp,
  fmtM, fmtDual, ptsToPath, svgDefs, dimLineH, dimLineV,
} from '../mesh/lo-shared.js?v=LATEST';
import { isSeparateEmbrasuresScaleAllowed, EmbrasurePlateCollector } from '../mesh/separate-embrasures.js?v=LATEST';
import { carveVerticalCutoutsCsg } from '../mesh/csg-manifold.js?v=LATEST';
import {
  extractContourChain, makeFiringArc, addContourEmbankmentLobe, applyTurfTextureToMesh, minDistToPolyEdges,
} from '../mesh/mound-engine.js?v=LATEST';

// ============================================================================
// SHARED WATERTIGHT TO INTERIOR BUILDERS (reused by to-tvrz.js & to-konkretni.js)
// ============================================================================

/**
 * Watertight interior wall (any orientation: axis-aligned or oblique) with 0..N doorway openings + lintels
 * and optional steel armored jambs (metalMb). Zero coincident faces / T-junctions.
 * Wall spec: { x0, y0, x1, y1, t, kind: 'load'|'secondary'|'partition', doors?: [{ s, w, h, armored? }] }
 */
export function addInteriorWallWithDoors(concreteMb, metalMb, wall, zBot, zTop, mmPerM = 6.25) {
  const { x0, y0, x1, y1, kind = 'load', doors = [] } = wall;
  const dx = x1 - x0, dy = y1 - y0;
  const L = Math.hypot(dx, dy);
  if (L < 0.05 || zTop <= zBot + 0.05) return;

  // Enforce 3D-print minimum wall thickness (1.2 mm = 3 perimeters at 0.4 mm nozzle) for 15 cm partitions
  const minPrintT = kind === 'partition' ? Math.max(0.15, 1.20 / Math.max(1, mmPerM)) : 0.20;
  const t = Math.max(wall.t || (kind === 'load' ? 1.00 : kind === 'secondary' ? 0.50 : 0.15), minPrintT);
  const ux = dx / L, uy = dy / L;
  const ang = Math.atan2(uy, ux);
  // Orientation-based micro-offset in Z + tiny endpoint trim prevents two perpendicular walls from welding shared edges in MeshBuilder!
  const isHoriz = Math.abs(dx) >= Math.abs(dy);
  const zOff = (kind === 'load' ? 0.0 : (kind === 'secondary' ? 0.008 : 0.016)) + (isHoriz ? 0.004 : 0.0);
  const z0 = zBot - 0.01 + zOff;
  const z1 = zTop - 0.03 - zOff;
  const endTrim = 0.004;

  const sortedDoors = [...doors]
    .map(d => ({
      s0: Math.max(0.06, d.s - d.w / 2),
      s1: Math.min(L - 0.06, d.s + d.w / 2),
      h: Math.min(d.h || 1.95, z1 - zBot - (d.sillZ || 0) - 0.18),
      sillZ: d.sillZ || 0,
      armored: Boolean(d.armored),
      loophole: Boolean(d.loophole),
    }))
    .filter(d => d.s1 > d.s0 + 0.10)
    .sort((a, b) => a.s0 - b.s0);

  let cur = endTrim;
  const Ltrim = L - endTrim;
  for (const d of sortedDoors) {
    if (d.s0 > cur + 0.03) {
      const segLen = d.s0 - cur;
      const mid = (cur + d.s0) / 2;
      concreteMb.addRotatedBox(x0 + ux * mid, y0 + uy * mid, segLen, t, ang, z0, z1);
    }
    // Sill wall below loophole / raised opening (slightly inset to avoid coplanar z-fighting)
    const dLen = (d.s1 - d.s0) + 0.012;
    const dMid = (d.s0 + d.s1) / 2;
    const zSillTop = zBot + d.sillZ;
    if (d.sillZ > 0.05) {
      concreteMb.addRotatedBox(
        x0 + ux * dMid, y0 + uy * dMid,
        dLen, Math.max(0.08, t - 0.018), ang,
        z0, zSillTop
      );
    }
    // Overhead doorway / loophole lintel
    const zLintelBot = zSillTop + d.h;
    if (z1 - zLintelBot > 0.08) {
      concreteMb.addRotatedBox(
        x0 + ux * dMid, y0 + uy * dMid,
        dLen, Math.max(0.08, t - 0.018), ang,
        zLintelBot, z1 - 0.008
      );
    }
    // Armored steel jambs for heavy E / SAS / blast doorways, or steel frame for entrance loophole
    if (d.loophole && metalMb) {
      const jt = Math.min(t + 0.04, 0.24);
      const jw = 0.045;
      for (const sJ of [d.s0 + jw * 0.5, d.s1 - jw * 0.5]) {
        metalMb.addRotatedBox(x0 + ux * sJ, y0 + uy * sJ, jw, jt, ang, zSillTop + 0.004, zLintelBot - 0.006);
      }
      metalMb.addRotatedBox(x0 + ux * dMid, y0 + uy * dMid, d.s1 - d.s0 - 0.008, jt - 0.01, ang, zSillTop + 0.004, zSillTop + 0.045);
      metalMb.addRotatedBox(x0 + ux * dMid, y0 + uy * dMid, d.s1 - d.s0 - 0.008, jt - 0.01, ang, zLintelBot - 0.045, zLintelBot - 0.004);
    } else if (d.armored && metalMb) {
      const jt = Math.min(t + 0.04, 0.24);
      const jw = 0.07;
      for (const sJ of [d.s0 + jw * 0.5, d.s1 - jw * 0.5]) {
        metalMb.addRotatedBox(x0 + ux * sJ, y0 + uy * sJ, jw, jt, ang, zBot + 0.002, zLintelBot - 0.012);
      }
      metalMb.addRotatedBox(x0 + ux * dMid, y0 + uy * dMid, d.s1 - d.s0 - 0.008, jt - 0.01, ang, zLintelBot - 0.06, zLintelBot + 0.006);
    }
    cur = Math.max(cur, d.s1);
  }
  if (Ltrim - cur > 0.03) {
    const segLen = Ltrim - cur;
    const mid = (cur + Ltrim) / 2;
    concreteMb.addRotatedBox(x0 + ux * mid, y0 + uy * mid, segLen, t, ang, z0, z1);
  }
}

/**
 * Watertight ŘOP two-flight 180° staircase with half-landing (B-S 8 / Denkschrift / T-S 20).
 * Every step is supported solidly to zBot (zero overhang supports needed for 3D printing).
 */
export function addTwoFlightStaircase(concreteMb, metalMb, x0, y0, x1, y1, zBot, zTop, opts = {}) {
  const wX = x1 - x0, dY = y1 - y0;
  if (wX < 0.80 || dY < 1.20 || zTop <= zBot + 0.40) return;
  const landingDepth = Math.min(0.72, dY * 0.34);
  const runY0 = y0 + 0.06;
  const runY1 = y1 - landingDepth;
  const runLen = Math.max(0.60, runY1 - runY0);
  const xMid = (x0 + x1) / 2;
  const midGap = 0.14;
  const zMid = (zBot + zTop) / 2;
  const stepsPerFlight = opts.stepsPerFlight || 6;

  // Half-landing solid concrete block at north (+Y) end of stairwell
  concreteMb.addBox(x0 + 0.04, runY1, zBot - 0.008, x1 - 0.04, y1 - 0.04, zMid);

  // Flight 1 (left half: climbs from zBot at south y0 up to zMid at landing runY1; micro-offset prevents edge welding)
  const stepD = runLen / stepsPerFlight;
  const rise1 = (zMid - zBot) / stepsPerFlight;
  for (let i = 0; i < stepsPerFlight; i++) {
    const sy0 = runY0 + i * stepD;
    const sy1 = runY0 + (i + 1) * stepD - 0.004;
    const sz1 = zBot + (i + 1) * rise1;
    const jx = (i % 2) * 0.003;
    concreteMb.addBox(x0 + 0.042 + jx, sy0, zBot - 0.006 + i * 0.0006, xMid - midGap / 2 - jx, sy1, sz1);
  }

  // Flight 2 (right half: turns 180° at landing and climbs from zMid down-south back to zTop at y0!)
  const rise2 = (zTop - zMid) / stepsPerFlight;
  for (let i = 0; i < stepsPerFlight; i++) {
    const sy1 = runY1 - i * stepD - 0.004;
    const sy0 = runY1 - (i + 1) * stepD;
    const sz1 = zMid + (i + 1) * rise2;
    const jx = (i % 2) * 0.003;
    concreteMb.addBox(xMid + midGap / 2 + jx, sy0, zBot - 0.006 + i * 0.0006, x1 - 0.042 - jx, sy1, sz1);
  }

  // Central divider dwarf wall / steel handrail core
  if (metalMb) {
    metalMb.addBox(xMid - 0.04, runY0, zBot, xMid + 0.04, runY1 + 0.04, zTop + 0.35);
  }
}

/**
 * Watertight fortress elevator + wrap-around staircase shaft (Vý II / Vý III / Vý IV)
 * connecting fortress casemates / turrets to the underground complex.
 */
export function addFortressShaftVy(concreteMb, metalMb, cx, cy, wX, dY, zBot, zTop, opts = {}) {
  const wallT = opts.wallT || 0.38;
  const doorSide = opts.doorSide || 'S'; // 'N' | 'S' | 'E' | 'W'
  const dualLift = Boolean(opts.dualLift); // Vý-IV has 2 side-by-side ammo/personnel elevators
  const x0 = cx - wX / 2, x1 = cx + wX / 2;
  const y0 = cy - dY / 2, y1 = cy + dY / 2;
  const doorW = Math.min(1.05, Math.min(wX, dY) * 0.42);
  const doorH = Math.min(2.00, (zTop - zBot) - 0.24);

  const walls = [
    { x0, y0: y1 - wallT / 2, x1, y1: y1 - wallT / 2, t: wallT, kind: 'secondary', doors: doorSide === 'N' ? [{ s: wX / 2, w: doorW, h: doorH, armored: true }] : [] },
    { x0, y0: y0 + wallT / 2, x1, y1: y0 + wallT / 2, t: wallT, kind: 'secondary', doors: doorSide === 'S' ? [{ s: wX / 2, w: doorW, h: doorH, armored: true }] : [] },
    { x0: x0 + wallT / 2, y0: y0 + wallT, x1: x0 + wallT / 2, y1: y1 - wallT, t: wallT, kind: 'secondary', doors: doorSide === 'W' ? [{ s: (dY - 2 * wallT) / 2, w: doorW, h: doorH, armored: true }] : [] },
    { x0: x1 - wallT / 2, y0: y0 + wallT, x1: x1 - wallT / 2, y1: y1 - wallT, t: wallT, kind: 'secondary', doors: doorSide === 'E' ? [{ s: (dY - 2 * wallT) / 2, w: doorW, h: doorH, armored: true }] : [] },
  ];
  for (const w of walls) addInteriorWallWithDoors(concreteMb, metalMb, w, zBot, zTop, opts.mmPerM || 6.25);

  // Inner elevator cage steel frame + perimeter stair steps around the elevator core
  if (metalMb) {
    const cageW = Math.max(0.75, wX - 2 * wallT - 1.25);
    const cageD = Math.max(0.75, dY - 2 * wallT - 1.25);
    if (dualLift && cageW > 1.40) {
      const halfC = cageW / 2 - 0.08;
      for (const sgn of [-1, +1]) {
        const ex = cx + sgn * (halfC / 2 + 0.06);
        metalMb.addBox(ex - halfC / 2, cy - cageD / 2, zBot, ex + halfC / 2, cy + cageD / 2, zBot + 0.16);
        for (const px of [-halfC / 2 + 0.05, +halfC / 2 - 0.05]) {
          for (const py of [-cageD / 2 + 0.05, +cageD / 2 - 0.05]) {
            metalMb.addBox(ex + px - 0.04, cy + py - 0.04, zBot, ex + px + 0.04, cy + py + 0.04, zTop - 0.10);
          }
        }
      }
    } else {
      metalMb.addBox(cx - cageW / 2, cy - cageD / 2, zBot, cx + cageW / 2, cy + cageD / 2, zBot + 0.16);
      for (const px of [-cageW / 2 + 0.05, +cageW / 2 - 0.05]) {
        for (const py of [-cageD / 2 + 0.05, +cageD / 2 - 0.05]) {
          metalMb.addBox(cx + px - 0.04, cy + py - 0.04, zBot, cx + px + 0.04, cy + py + 0.04, zTop - 0.10);
        }
      }
    }
  }
  // Stepped wrap-around concrete stairs along one inner wall of the shaft
  const stairX0 = x0 + wallT + 0.04;
  const stairX1 = Math.min(stairX0 + 0.56, cx - 0.45);
  if (stairX1 > stairX0 + 0.25) {
    const sy0 = y0 + wallT + 0.06, sy1 = y1 - wallT - 0.06;
    const nSteps = 5;
    const stepD = (sy1 - sy0) / nSteps;
    for (let i = 0; i < nSteps; i++) {
      concreteMb.addBox(stairX0, sy0 + i * stepD, zBot - 0.01, stairX1, sy0 + (i + 1) * stepD + 0.006, zBot + 0.18 * (i + 1));
    }
  }
}

/**
 * Shared SVG renderer for TO interior walls (distinguishing 1,00 m RC load-bearing walls from 0,50 m & 0,15 m partitions),
 * doorway cutouts, and official ŘOP room code labels!
 */
export function renderInteriorWallsSVG(walls, rooms, mapFn, scalePxPerM) {
  const wallSvg = (walls || []).map(w => {
    const dx = w.x1 - w.x0, dy = w.y1 - w.y0;
    const L = Math.hypot(dx, dy);
    if (L < 0.05) return '';
    const ux = dx / L, uy = dy / L;
    const nx = -uy, ny = ux;
    const t = w.t || (w.kind === 'load' ? 1.0 : w.kind === 'secondary' ? 0.5 : 0.15);
    const fill = w.kind === 'load' ? '#394654' : (w.kind === 'secondary' ? '#2f3b48' : '#536273');
    const stroke = w.kind === 'load' ? '#c5d0dc' : (w.kind === 'secondary' ? '#9bb0c4' : '#7d90a6');
    const sw = w.kind === 'load' ? 1.2 : (w.kind === 'secondary' ? 1.0 : 0.7);

    const sortedDoors = [...(w.doors || [])]
      .map(d => ({ s0: Math.max(0.05, d.s - d.w / 2), s1: Math.min(L - 0.05, d.s + d.w / 2), armored: Boolean(d.armored), loophole: Boolean(d.loophole) }))
      .filter(d => d.s1 > d.s0 + 0.08)
      .sort((a, b) => a.s0 - b.s0);

    const segs = [];
    let cur = 0;
    for (const d of sortedDoors) {
      if (d.s0 > cur + 0.03) segs.push({ a: cur, b: d.s0, door: false });
      segs.push({ a: d.s0, b: d.s1, door: true, armored: d.armored, loophole: d.loophole });
      cur = Math.max(cur, d.s1);
    }
    if (L - cur > 0.03) segs.push({ a: cur, b: L, door: false });

    return segs.map(seg => {
      const ax = w.x0 + ux * seg.a, ay = w.y0 + uy * seg.a;
      const bx = w.x0 + ux * seg.b, by = w.y0 + uy * seg.b;
      if (seg.door) {
        const [p0x, p0y] = mapFn(ax, ay);
        const [p1x, p1y] = mapFn(bx, by);
        if (seg.loophole) {
          const mx = (ax + bx) / 2, my = (ay + by) / 2;
          const [mpx, mpy] = mapFn(mx, my);
          const [fx, fy] = mapFn(mx, my - 2.6);
          return `<line x1="${p0x.toFixed(1)}" y1="${p0y.toFixed(1)}" x2="${p1x.toFixed(1)}" y2="${p1y.toFixed(1)}" stroke="#f09579" stroke-width="2.4"/><line x1="${mpx.toFixed(1)}" y1="${mpy.toFixed(1)}" x2="${fx.toFixed(1)}" y2="${fy.toFixed(1)}" stroke="#e06b50" stroke-width="1.2" stroke-dasharray="4,2"/>`;
        }
        return `<line x1="${p0x.toFixed(1)}" y1="${p0y.toFixed(1)}" x2="${p1x.toFixed(1)}" y2="${p1y.toFixed(1)}" stroke="${seg.armored ? '#e6a84c' : '#6c8096'}" stroke-width="${seg.armored ? 2.0 : 1.1}" stroke-dasharray="${seg.armored ? 'none' : '2,2'}"/>`;
      }
      const ht = t / 2;
      const poly = [
        mapFn(ax + nx * ht, ay + ny * ht),
        mapFn(bx + nx * ht, by + ny * ht),
        mapFn(bx - nx * ht, by - ny * ht),
        mapFn(ax - nx * ht, ay - ny * ht),
      ];
      return `<polygon points="${poly.map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
    }).join('');
  }).join('');

  const labelSvg = (rooms || []).map(r => {
    const [rx, ry] = mapFn(r.x, r.y);
    const fs = r.size || (scalePxPerM > 18 ? 8.5 : 7.5);
    const col = r.color || '#dbe5f0';
    return `<text x="${rx.toFixed(1)}" y="${(ry + 3).toFixed(1)}" text-anchor="middle" font-size="${fs}" font-weight="700" fill="${col}">${r.code}</text>` +
      (r.sub ? `<text x="${rx.toFixed(1)}" y="${(ry + 11.5).toFixed(1)}" text-anchor="middle" font-size="${(fs - 1.6).toFixed(1)}" fill="#8fa3b8">${r.sub}</text>` : '');
  }).join('');

  return wallSvg + labelSvg;
}

export const TO_SRUB_SWITCHERS = [
  {
    key: 'layout',
    label: 'Typ pěchotního srubu',
    options: [
      { value: 'oboustranny',  label: 'Oboustranný (L + P křídlo)' },
      { value: 'pravostranny', label: 'Jednostranný pravý (palba vpravo)' },
      { value: 'levostranny',  label: 'Jednostranný levý (palba vlevo)' },
    ],
  },
  {
    key: 'odolnost',
    label: 'Stupeň odolnosti ŘOP',
    options: [
      { value: 'I',   label: 'I. stupeň (čelo 1,75 · strop 1,50 m)' },
      { value: 'II',  label: 'II. stupeň (čelo 2,25 · strop 2,00 m)' },
      { value: 'III', label: 'III. stupeň (čelo 2,75 · strop 2,50 m)' },
    ],
  },
  {
    key: 'zvony',
    label: 'Pancéřové prvky na stropě',
    options: [
      { value: '2z',   label: '2× zvon AJ/N' },
      { value: '1z1k', label: '1× zvon AJ/N + 1× kopule JA/M' },
      { value: '2z1k', label: '2× zvon AJ/N + 1× kopule JA/M' },
    ],
  },
  {
    key: 'podlazi',
    label: 'Podlaží (prohlédnutí / tisk)',
    options: [
      { value: 'vse',   label: 'Celý objekt (obě patra)' },
      { value: 'dolni', label: 'Dolní patro (čepy nahoře)' },
      { value: 'horni', label: 'Horní patro (sazebníky dole)' },
    ],
    showWhen: (st) => st.mode !== 'exterior',
  },
];

const GRADE_PARAMS = {
  I:   { label: 'I. stupeň',   against: '210 mm', tFront: 1.75, tFlank: 1.00, tRear: 1.00, hRoof: 1.50, tLower: 1.25, ditchW: 1.50, rovnanina: 3.00, armorMm: '120–150 mm', bellR: 0.96, concreteM3: 950 },
  II:  { label: 'II. stupeň',  against: '240 mm', tFront: 2.25, tFlank: 1.00, tRear: 1.00, hRoof: 2.00, tLower: 1.50, ditchW: 1.50, rovnanina: 4.00, armorMm: '200 mm',     bellR: 1.03, concreteM3: 1450 },
  III: { label: 'III. stupeň', against: '300 mm', tFront: 2.75, tFlank: 1.25, tRear: 1.25, hRoof: 2.50, tLower: 1.75, ditchW: 1.75, rovnanina: 4.00, armorMm: '300 mm',     bellR: 1.08, concreteM3: 2050 },
};

function _bellPointInPoly2D(px, py, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (((yi > py) !== (yj > py)) && (px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-15) + xi)) inside = !inside;
  }
  return inside;
}

function _bellMinEdgeDist2D(px, py, poly) {
  let best = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
    const t = l2 > 1e-12 ? Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / l2)) : 0;
    const d = Math.hypot(px - (a[0] + t * dx), py - (a[1] + t * dy));
    if (d < best) best = d;
  }
  return best;
}

function _bellRayDistInside2D(px, py, ang, poly) {
  const dx = Math.cos(ang), dy = Math.sin(ang);
  for (let d = 0.2; d <= 12.0; d += 0.1) {
    if (!_bellPointInPoly2D(px + dx * d, py + dy * d, poly)) return Math.max(0, d - 0.1);
  }
  return 12.0;
}

/**
 * Universal TO bell concrete topology planner (derived from 10 cm slicing of T-S 28 STL, 12/2026):
 * Computes the conical concrete glacis apron (`skluzový límec`), the smooth tapered concrete tail ramp
 * (`nálitek betonu za zvonem`, ~1:2.1 ridge slope pointing inward-rearward toward the bunker roof deck),
 * and the matching teardrop grass/LEČO exclusion footprint for any TO armored bell or cupola.
 */
export function computeBellRampParams(bell, roofPoly = null, rRoof = 0.40, extraOpts = {}) {
  const isCupola = Boolean(bell.isCupola);
  const rOuter = bell.rOuter || (isCupola ? 1.18 : 1.03);
  const rInner = Math.max(0.48, bell.rInner || (rOuter - 0.30));
  const hExposed = bell.hExposed || (isCupola ? 0.94 : 1.02);
  const hasRoof = Array.isArray(roofPoly) && roofPoly.length >= 3;
  const hasRamp = !bell.noConcreteRamp && hasRoof;

  // Hlášení #12 (K-S 14, 25.12.2026): nálitky zvonů musí být VYŠŠÍ a DELŠÍ.
  // Původní glacisH ≤ 0,20 m = nízký; u zvonu u okraje (minEdge malý → arc bulge kolem zvony
  // je široký) navíc cap na rOuter+1,05 → nálitek skoro v rovině zvony. Nově: vyšší glacis
  // (≤0,28 m, pod spodní hranu střílen zSlitBotOut=+0,30 hExposed) a u okrajových zvonů cap rOuter+2,0,
  // aby nálitek zvedl celé ucho až k obrubě (hranka vany u ucha zmizí pod betonem).
  const glacisH = bell.collarH != null ? bell.collarH : (hasRoof ? Math.min(0.28, hExposed * 0.27) : 0.22);
  let minEdge = Infinity;
  if (hasRoof) minEdge = _bellMinEdgeDist2D(bell.x, bell.y, roofPoly);
  let rGlacis = rOuter + 0.42;
  if (hasRoof) {
    const flatAvail = minEdge - (rRoof || 0.40) - 0.08;
    rGlacis = Math.max(rOuter + 0.18, Math.min(rOuter + 1.05, flatAvail));
  }
  for (const obs of extraOpts.obstacles || []) {
    if (!obs || !Number.isFinite(obs.x) || !Number.isFinite(obs.y)) continue;
    const dist = Math.hypot(obs.x - bell.x, obs.y - bell.y);
    if (dist < 0.25) continue;
    const maxR = dist - (obs.r || 1.1) - 0.18;
    if (maxR < rGlacis) rGlacis = Math.max(rOuter + 0.16, maxR);
  }

  // Betonové ucho („ucho“, ve kterém je zvon) — holý betonový apron sahající k obrysu střechy.
  // Vilda 25.12.2026: „kolem zvonu nebyl kolem dokola zához, ucho už bylo jen betonové
  // (a klesalo dolů k vnějším okrajům strměji)“ — platí pro VŠECHNY objekty TO se zvony.
  // trim = zvon u okraje → grass footprint se ořízne o ušní disk (tráva nikdy k hraně v uchu);
  // hole = zvon hluboko ve střeše → větší cutout v trávě (apron bez trávy kolem dokola).
  const rEarBase = rOuter + 2.3;
  const marginTopRing = 0.85; // inset travního vrcholového prstence (rRoof+extraInset+taper ≈ 0.76–0.78) + bezpečná marže
  let earMode = null, rEarDisc = 0, earRays = null, glacisRays = null;
  if (hasRoof && !bell.noEar) {
    if (minEdge + 0.03 >= rEarBase - 0.06 + marginTopRing) {
      earMode = 'hole';
      rEarDisc = rEarBase - 0.06;
    } else {
      earMode = 'trim';
      rEarDisc = Math.max(rEarBase, minEdge + 0.03);
    }
    const N = 48;
    earRays = new Array(N);
    glacisRays = new Array(N);
    const hasCornerRadii = Array.isArray(extraOpts.cornerRadii) && extraOpts.cornerRadii.length === roofPoly.length;
    const roundedRoofPoly = hasCornerRadii ? roundPolygonCorners(roofPoly, extraOpts.cornerRadii, 2) : roofPoly;
    const glacisInset = Math.max(0.30, (rRoof || 0.38) + 0.12) + (bell.zOffset ? 0.35 : 0);
    // Strict rounded-polygon clamping across full ray AND adjacent chords (concave corner safety, e.g., T-S 20 & T-S 72!)
    const _glacisSafeOnPoly = (px, py, rad) => {
      for (let i = 0; i < roundedRoofPoly.length; i++) {
        const a = roundedRoofPoly[i], b = roundedRoofPoly[(i + 1) % roundedRoofPoly.length];
        const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
        const t = l2 > 1e-12 ? Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / l2)) : 0;
        if (Math.hypot(px - (a[0] + t * dx), py - (a[1] + t * dy)) < rad) return false;
      }
      return true;
    };
    const _glacisRayMaxSafe = (ux, uy, maxR) => {
      const rMin = rOuter + 0.12;
      if (maxR <= rMin) return rMin;
      let prev = rMin;
      for (let s = rMin + 0.08; s < maxR; s += 0.08) {
        if (!_glacisSafeOnPoly(bell.x + ux * s, bell.y + uy * s, glacisInset)) {
          let lo = prev, hi = s;
          for (let it = 0; it < 8; it++) {
            const mid = (lo + hi) * 0.5;
            if (_glacisSafeOnPoly(bell.x + ux * mid, bell.y + uy * mid, glacisInset)) lo = mid; else hi = mid;
          }
          return lo;
        }
        prev = s;
      }
      if (!_glacisSafeOnPoly(bell.x + ux * maxR, bell.y + uy * maxR, glacisInset)) {
        let lo = prev, hi = maxR;
        for (let it = 0; it < 8; it++) {
          const mid = (lo + hi) * 0.5;
          if (_glacisSafeOnPoly(bell.x + ux * mid, bell.y + uy * mid, glacisInset)) lo = mid; else hi = mid;
        }
        return lo;
      }
      return maxR;
    };
    for (let k = 0; k < N; k++) {
      const ang = (2 * Math.PI * k) / N;
      const ux = Math.cos(ang), uy = Math.sin(ang);
      let rr = Math.min(_bellRayDistInside2D(bell.x, bell.y, ang, roofPoly) - 0.05, rEarDisc - 0.06);
      let rg = Math.min(_bellRayDistInside2D(bell.x, bell.y, ang, roundedRoofPoly) - glacisInset, rEarDisc - 0.12);
      // Full-ray march & binary clamp so ray never skims outside a concave corner (T-S 20, T-S 72)
      rg = _glacisRayMaxSafe(ux, uy, rg);
      for (const obs of extraOpts.obstacles || []) {
        if (!obs || !Number.isFinite(obs.x) || !Number.isFinite(obs.y)) continue;
        const dx = obs.x - bell.x, dy = obs.y - bell.y;
        if (Math.hypot(dx, dy) < 0.25) continue;
        const proj = dx * ux + dy * uy;
        const perp = Math.abs(-dx * uy + dy * ux);
        const obsR = (obs.r || 1.1);
        if (proj > obsR && perp < obsR + 0.20) {
          const sHit = proj - Math.sqrt(Math.max(0, obsR * obsR - perp * perp));
          if (sHit > 0) {
            rr = Math.min(rr, Math.max(rOuter + 0.12, sHit - 0.18));
            rg = Math.min(rg, Math.max(rOuter + 0.12, sHit - 0.18));
          }
        }
      }
      if (extraOpts.avoidBox && !bell.zOffset) {
        const bx0 = extraOpts.avoidBox.x0 - 0.12, bx1 = extraOpts.avoidBox.x1 + 0.12;
        const by0 = extraOpts.avoidBox.y0 - 0.12, by1 = extraOpts.avoidBox.y1 + 0.12;
        let tNear = -Infinity, tFar = Infinity;
        if (Math.abs(ux) > 1e-9) {
          const t1 = (bx0 - bell.x) / ux, t2 = (bx1 - bell.x) / ux;
          tNear = Math.max(tNear, Math.min(t1, t2)); tFar = Math.min(tFar, Math.max(t1, t2));
        } else if (bell.x < bx0 || bell.x > bx1) { tNear = 1; tFar = 0; }
        if (Math.abs(uy) > 1e-9) {
          const t1 = (by0 - bell.y) / uy, t2 = (by1 - bell.y) / uy;
          tNear = Math.max(tNear, Math.min(t1, t2)); tFar = Math.min(tFar, Math.max(t1, t2));
        } else if (bell.y < by0 || bell.y > by1) { tNear = 1; tFar = 0; }
        if (tFar >= tNear && tNear > 0) {
          rg = Math.min(rg, Math.max(rOuter + 0.12, tNear));
        }
      }
      earRays[k] = Math.max(rOuter + 0.12, Math.min(rr, rEarDisc - 0.06));
      glacisRays[k] = Math.max(rOuter + 0.12, Math.min(rg, rEarDisc - 0.12));
    }
    // 2 chord-safety passes: shrink the longer of any two adjacent rays if their chord cuts across a concave corner
    const _chordSafe = (k0, r0, k1, r1, rad) => {
      const a0 = (2 * Math.PI * k0) / N, a1 = (2 * Math.PI * k1) / N;
      const x0 = bell.x + r0 * Math.cos(a0), y0 = bell.y + r0 * Math.sin(a0);
      const x1 = bell.x + r1 * Math.cos(a1), y1 = bell.y + r1 * Math.sin(a1);
      for (const t of [0.25, 0.50, 0.75]) {
        if (!_glacisSafeOnPoly(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, rad)) return false;
      }
      return true;
    };
    const rChordMin = rOuter + 0.12;
    const chordRad = Math.max(0.05, glacisInset - 0.02);
    for (let pass = 0; pass < 2; pass++) {
      for (let k = 0; k < N; k++) {
        const kn = (k + 1) % N;
        if (_chordSafe(k, glacisRays[k], kn, glacisRays[kn], chordRad)) continue;
        const kLong = glacisRays[k] >= glacisRays[kn] ? k : kn;
        const kShort = kLong === k ? kn : k;
        let lo = rChordMin, hi = glacisRays[kLong];
        if (!_chordSafe(kLong, lo, kShort, glacisRays[kShort], chordRad)) {
          glacisRays[kLong] = lo;
          continue;
        }
        for (let it = 0; it < 10; it++) {
          const mid = (lo + hi) * 0.5;
          if (_chordSafe(kLong, mid, kShort, glacisRays[kShort], chordRad)) lo = mid; else hi = mid;
        }
        glacisRays[kLong] = lo;
      }
    }
  }

  // Smooth tapered concrete tail ramp behind bell (T-S 28 STL: rises to ~76% of exposed bell height at rear wall,
  // descends linearly ~1:2.13 toward the interior/rear of the roof deck, zero overhangs!)
  let rampAngleRad = Number.isFinite(bell.rampAngleRad) ? bell.rampAngleRad : -Math.PI / 2;
  if (!Number.isFinite(bell.rampAngleRad) && hasRoof) {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const [x, y] of roofPoly) {
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    const tx = (x0 + x1) * 0.5 - bell.x;
    const ty = ((y0 + y1) * 0.5 - 0.15 * (y1 - y0)) - bell.y;
    rampAngleRad = (Math.hypot(tx, ty) > 0.25) ? Math.atan2(ty, tx) : -Math.PI / 2;
  }

  const rampTopZOffset = bell.rampTopZOffset != null ? bell.rampTopZOffset : (hExposed * 0.76);
  let rampRun = 0;
  if (hasRamp) {
    const targetRun = bell.rampLength != null
      ? bell.rampLength
      : Math.max(1.30, Math.min(2.05, (rampTopZOffset + 0.12) / 0.47));
    const rayAvail = _bellRayDistInside2D(bell.x, bell.y, rampAngleRad, roofPoly);
    let maxRun = Math.max(0.0, rayAvail - rOuter - (rRoof || 0.40) - 0.30);
    const ux = Math.cos(rampAngleRad), uy = Math.sin(rampAngleRad);
    for (const obs of extraOpts.obstacles || []) {
      if (!obs || !Number.isFinite(obs.x) || !Number.isFinite(obs.y)) continue;
      const dx = obs.x - bell.x, dy = obs.y - bell.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 0.25) continue;
      const proj = dx * ux + dy * uy;
      const perp = Math.abs(-dx * uy + dy * ux);
      const obsR = (obs.r || 1.1) + rOuter * 0.85 + 0.25;
      if (proj > 0 && perp < obsR) {
        maxRun = Math.min(maxRun, Math.max(0.0, proj - rOuter - (obs.r || 1.1) - 0.35));
      }
    }
    rampRun = maxRun >= 0.45 ? Math.min(targetRun, maxRun) : 0;
  }
  const rampTipDist = rOuter + rampRun;

  // Convex teardrop footprint wrapping BOTH the conical glacis AND the concrete tail ramp (for grass & LEČO)
  const clearM = extraOpts.clearM != null ? extraOpts.clearM : 0.03;
  const rCut = rGlacis + clearM + 0.04;
  let cutoutPoly = null;
  const csgCircles = [{ x: bell.x, y: bell.y, r: rCut }];
  if (rampRun >= 0.45) {
    const ux = Math.cos(rampAngleRad), uy = Math.sin(rampAngleRad);
    const rTip = 0.22 + clearM;
    const tipDist = rampTipDist + 0.08;
    const tipX = bell.x + ux * tipDist;
    const tipY = bell.y + uy * tipDist;
    if (tipDist > rCut - rTip + 0.08) {
      const alpha = Math.acos(Math.max(-0.92, Math.min(0.92, (rCut - rTip) / tipDist)));
      const pts = [];
      const nFront = 18;
      for (let k = 0; k <= nFront; k++) {
        const a = rampAngleRad + alpha + (2 * Math.PI - 2 * alpha) * (k / nFront);
        pts.push([bell.x + rCut * Math.cos(a), bell.y + rCut * Math.sin(a)]);
      }
      const nTip = 6;
      for (let k = 1; k < nTip; k++) {
        const a = rampAngleRad - alpha + (2 * alpha) * (k / nTip);
        pts.push([tipX + rTip * Math.cos(a), tipY + rTip * Math.sin(a)]);
      }
      cutoutPoly = ensureCCW(pts);
    }
    const steps = 4;
    for (let s = 1; s <= steps; s++) {
      const u = s / steps;
      const dist = tipDist * u;
      const rad = rCut * (1 - u) + rTip * u + 0.03;
      csgCircles.push({ x: bell.x + ux * dist, y: bell.y + uy * dist, r: rad });
    }
  }

  return {
    isCupola, rOuter, rInner, hExposed, glacisH, rGlacis,
    hasRamp: rampRun >= 0.45, rampAngleRad, rampRun, rampTipDist, rampTopZOffset,
    cutoutPoly, csgCircles, rCut,
    // Betonové ucho (Vilda 25.12.): earMode 'trim' (ořez footprintu trávy) | 'hole' (cutout) | null;
    // earRays = per-úhlové poloměry betonového kužele ucha (48 směrů, překážkově škrtané).
    // glacisRays = bezpečně zaoblením i insetem omezené poloměry nálitku (bez převisu mimo střechu).
    earMode, rEarDisc, earRays, glacisRays,
  };
}

/**
 * Build unified grass cutout entries (`grassCuts`: teardrop polygons for `addRoofGrassCap`)
 * and circle exclusion entries (`csgCuts`: overlapping circles for `carveVerticalCutoutsCsg` & LEČO studs)
 * for all bells on a TO roof.
 * Vilda 25.12.: navíc vrací `earDiscs` — u okraje stojící zvony oříznou footprint trávy
 * o celé ucho („kolem zvonu nebyl kolem dokola zához“); zvony hluboko ve střeše
 * dostanou cutout o poloměru betonového ucha místo dosavadního úzkého límce.
 */
export function buildBellRoofCutouts(bells, roofPoly, rRoof, mmPerM, extraObstacles = [], opts = {}) {
  const clearM = 0.25 / Math.max(1, mmPerM);
  const allObs = [
    ...(bells || []).filter(b => !b.zOffset).map(b => ({ x: b.x, y: b.y, r: (b.rOuter || 1.03) + 0.35 })),
    ...(extraObstacles || []),
  ];
  const grassCuts = [];
  const csgCuts = [];
  const earDiscs = [];
  for (const b of bells || []) {
    if (b.zOffset) continue;
    const rp = computeBellRampParams(b, roofPoly, rRoof, { clearM, obstacles: allObs });
    if (rp.earMode === 'trim') {
      // Vertikální CSG carve ušního disku JEN pro non-LEGO: (a) carve odstraňuje trávu
      // zóny ucha i tam, kde ring-ořez selhal (roh); (b) pro LEGO by csgCut vyřadil
      // studPts kolem zvonů z gridu (1:160: celý grid v uších, Δ tráva záporný).
      // STARÝ TEARDROP cutout (zvon + nálitek rampy) ZŮSTÁVÁ v grassCuts: u rohových
      // zvonů, kde ring-ořez selže a fallback hole nedosáhne na ocas rampy, by jinak
      // tráva prostínula tail ramp (turf collision II-2z, 3.567 mm³)!
      earDiscs.push({ x: b.x, y: b.y, r: rp.rEarDisc });
      grassCuts.push(rp.cutoutPoly
        ? { x: b.x, y: b.y, r: rp.rCut, poly: rp.cutoutPoly }
        : { x: b.x, y: b.y, r: rp.rCut });
      for (const c of rp.csgCircles) csgCuts.push(c);
      if (!opts.lego) csgCuts.push({ x: b.x, y: b.y, r: rp.rEarDisc });
    } else if (rp.earMode === 'hole') {
      // Zvon hluboko od hran. LEGO: malá klasická vyjížďka (rCut) — LEGO ring pipeline je
      // vypnutá, earDiscs by se nikam nedostaly; grid i cap rCut umí. NON-LEGO: disk jde
      // do ring pipeline (earDiscs) — trim-simulace nebo top-ring-fitovaná enclosed hole
      // (fallback v lo-shared). Obojí najednou by se vzájemně překrývalo (T-S 80: 7/34).
      if (opts.lego) {
        grassCuts.push(rp.cutoutPoly
          ? { x: b.x, y: b.y, r: rp.rCut, poly: rp.cutoutPoly }
          : { x: b.x, y: b.y, r: rp.rCut });
        for (const c of rp.csgCircles) csgCuts.push(c);
      } else {
        earDiscs.push({ x: b.x, y: b.y, r: rp.rEarDisc });
        csgCuts.push({ x: b.x, y: b.y, r: rp.rEarDisc });
      }
    } else {
      grassCuts.push(rp.cutoutPoly
        ? { x: b.x, y: b.y, r: rp.rCut, poly: rp.cutoutPoly }
        : { x: b.x, y: b.y, r: rp.rCut });
      for (const c of rp.csgCircles) csgCuts.push(c);
    }
  }
  return { grassCuts, csgCuts, earDiscs };
}

/**
 * Watertight concrete glacis apron (`skluzový límec`) + smooth tapered concrete tail ramp (`nálitek betonu`)
 * behind a TO armored bell or cupola (verified against 10 cm horizontal slices of T-S 28 STL).
 * Works in BOTH fixed mode (`socketHoleR = 0`) AND removable-armor mode (`socketHoleR = rOuter + clearM`):
 * in removable mode, both the annular glacis and curved ramp root stay strictly outside `socketHoleR` so the
 * removable cast-steel bell slides freely into its cylindrical roof shaft!
 */
export function addBellConcreteTopology(concreteMb, cx, cy, zRoof, opts = {}) {
  if (!concreteMb) return;
  if (globalThis.__DBG_GLACIS) console.log('[glacis-dbg]', JSON.stringify({cx,cy,rOut:opts.rGlacis, rays:opts.outerRays?Math.round(Math.min(...opts.outerRays)*10)/10+'..'+Math.round(Math.max(...opts.outerRays)*10)/10:null, raysN:opts.outerRays?opts.outerRays.length:0, glacisH:opts.glacisH, zDeck:opts.zDeck}));
  const rOuter = opts.rOuter || (opts.isCupola ? 1.18 : 1.03);
  const hExposed = opts.hExposed || (opts.isCupola ? 0.94 : 1.02);
  const glacisH = opts.glacisH != null ? opts.glacisH : (opts.collarH != null ? opts.collarH : 0.20);
  const rGlacis = opts.rGlacis != null ? opts.rGlacis : (rOuter + 0.42);
  const zDeck = opts.zDeck != null ? opts.zDeck : zRoof;
  const socketHoleR = opts.socketHoleR > 0 ? opts.socketHoleR : 0;
  const zBaseDeck = Math.min(zRoof, zDeck);
  const zAnchor = Math.max(zBaseDeck - 0.08, zRoof - 0.16);
  // Hlášení #12 (K-S 14, 25.12.2026): nálitek má zvedat se z roviny stropnice POSTUPNĚ A PLYNULE
  // (ne prudký 45° kužel od paty) a v oblasti ucha má sahát k obrysu střechy (hranka vany pod nálitkem zmizí).
  // Paprskový obrys (opts.outerRays z computeBellRampParams earRays) — bez nich klasický kruh.
  const hasOuterRays = (n) => Array.isArray(n) && n.length >= 8;
  const raysN = hasOuterRays(opts.outerRays) ? opts.outerRays.length : 0;

  // 1. Conical concrete glacis apron around the bell base
  if (glacisH > 0.01) {
    const segs = 36;
    const zFoot = zBaseDeck - 0.01;
    const zTop = zRoof + glacisH;
    const rTop = socketHoleR > 0 ? (socketHoleR + 0.06) : (rOuter + 0.05);
    const rOut = Math.max(rTop + 0.10, rGlacis);
    const mkCircle = (rad) => {
      const pts = [];
      for (let k = 0; k < segs; k++) {
        const a = (2 * Math.PI * k) / segs;
        pts.push([cx + rad * Math.cos(a), cy + rad * Math.sin(a)]);
      }
      return pts;
    };
    const earOn = Array.isArray(opts.earRays) && opts.earRays.length >= 8;
    if (earOn) {
      // Betonové ucho (Vilda 25.12.): široký mělký kužel od věnce zvonu klesající až k obrysu
      // střechy (k vnějším okrajům strměji než travní dóm) — kolem zvonu nikdy tráva.
      // Landí těsně NAD rovinou stropnice (zRoof+0.06), takže je vidět nad obrubou/vanou;
      // sukno se ponoří hluboko do střechy (garantované sloučení, žádný přesah přes stěnu).
      const N = opts.earRays.length;
      const mkEarRing = () => ensureCCW(opts.earRays.map((rr, k) => {
        const a = (2 * Math.PI * k) / N;
        return [cx + rr * Math.cos(a), cy + rr * Math.sin(a)];
      }));
      const mkCircleN = (rad) => {
        const pts = [];
        for (let k = 0; k < N; k++) {
          const a = (2 * Math.PI * k) / N;
          pts.push([cx + rad * Math.cos(a), cy + rad * Math.sin(a)]);
        }
        return pts;
      };
      // Rim kužele SLEDUJE terén: nad stropnicí zRoof+0.06, nad travním dómem jeho
      // výšku +0.06 (kolize tráva×kužel = 0; II-2z turf test). Bez grassPoly = staré chování.
      const grassZAt = Array.isArray(opts.grassPoly) && opts.grassPoly.length > 2
        ? (px, py) => {
            const dToBd = minDistToPolyEdges(px, py, opts.grassPoly);
            const gg = (dToBd - ((opts.rRoof || 0.40) + (opts.grassInset != null ? opts.grassInset : 0.14))) / 0.22;
            const tt = Math.max(0, Math.min(1, gg));
            const effRiseG = (opts.grassRise != null ? opts.grassRise : 0.24) + 0.01;
            return (zRoof + 0.002) + effRiseG * Math.pow(Math.sin(tt * Math.PI * 0.5), 0.78);
          }
        : null;
      const zLandK = (px, py) => (grassZAt ? Math.max(zRoof + 0.06, grassZAt(px, py) + 0.12) : zRoof + 0.06);
      const zAnchorEar = Math.min(zBaseDeck - 0.14, zRoof - (opts.rRoof || 0.40) - 0.10);
      const earBot = mkEarRing();
      const topRingN = mkCircleN(rTop);
      // Spodní plocha ucha sleduje terén (travní dóm / rovina stropnice) + 0.10 marže —
      // hluboká FLAT kotva (zAnchorEar pod celým discem) by prostínula trávu v annulu
      // tam, kde ring-ořez selhal (roh) a fallback hole nedosáhne (turf collision II-2z).
      // Svařování do stropnice zajišťuje vnitřní šachta (socket/inner shaft), ne disc.
      const terrZAt = (px, py) => (grassZAt ? Math.max(zRoof, grassZAt(px, py)) : zRoof) + 0.12;
      const addTerrainBottomCap = (outer2D, innerCW2D) => {
        const { points, triangles } = triangulatePolygon(outer2D, innerCW2D ? [innerCW2D] : []);
        const idx = points.map(([px, py]) => concreteMb.addVertex(px, py, terrZAt(px, py)));
        for (const [a2, b2, c2] of triangles) concreteMb.addTri(idx[a2], idx[c2], idx[b2]);
      };
      if (socketHoleR > 0) {
        const rIn = socketHoleR + 0.006;
        const inCW = ensureCW(mkCircleN(rIn));
        // Terrain disk S dírou šachty: díra + JEDNA stěna (terrain→zTop) = přesně 2 faces
        // na sdílené hraně (manifold). Dno šachty = horní strana stropnice pod terénem
        // (disk končí na terénu, šachta vede jen vzhůru k top cap se socketem).
        addTerrainBottomCap(ensureCCW(earBot.map(q => [q[0], q[1]])), inCW);
        concreteMb.addHorizontalCap(ensureCCW(topRingN), [inCW], zTop, true);
        const rA = earBot.map(p => concreteMb.addVertex(p[0], p[1], terrZAt(p[0], p[1])));
        const rB = earBot.map(p => concreteMb.addVertex(p[0], p[1], zLandK(p[0], p[1])));
        const rC = topRingN.map(p => concreteMb.addVertex(p[0], p[1], zTop));
        for (let k = 0; k < N; k++) {
          const kn = (k + 1) % N;
          concreteMb.addQuadIdx(rA[k], rA[kn], rB[kn], rB[k]);
          concreteMb.addQuadIdx(rB[k], rB[kn], rC[kn], rC[k]);
        }
        // šachta: stěny od úrovně terénu nahoru (dno = horní strana terénního disku)
        const sMid = inCW.map(p => concreteMb.addVertex(p[0], p[1], terrZAt(p[0], p[1])));
        const sTop = inCW.map(p => concreteMb.addVertex(p[0], p[1], zTop));
        for (let k = 0; k < N; k++) {
          const kn = (k + 1) % N;
          concreteMb.addQuadIdx(sMid[k], sMid[kn], sTop[kn], sTop[k]);
        }
      } else {
        // Manuální quady místo addLoft: rim sleduje terén per-ray (zLandK) — flat loft by
        // kolidoval s trávou u neoříznutých ringů (turf collision, II-2z 1:160).
        addTerrainBottomCap(ensureCCW(earBot.map(q => [q[0], q[1]])), null);
        concreteMb.addHorizontalCap(ensureCCW(topRingN.map(q => [q[0], q[1]])), [], zTop, true);
        const rA2 = earBot.map(p => concreteMb.addVertex(p[0], p[1], terrZAt(p[0], p[1])));
        const rB2 = earBot.map(p => concreteMb.addVertex(p[0], p[1], zLandK(p[0], p[1])));
        const rC2 = topRingN.map(p => concreteMb.addVertex(p[0], p[1], zTop));
        for (let k = 0; k < N; k++) {
          const kn = (k + 1) % N;
          concreteMb.addQuadIdx(rA2[k], rA2[kn], rB2[kn], rB2[k]);
          concreteMb.addQuadIdx(rB2[k], rB2[kn], rC2[kn], rC2[k]);
        }
      }
    } else if (socketHoleR > 0) {
      const rIn = socketHoleR + 0.006;
      const outBot = ensureCCW(mkCircle(rOut));
      const outTop = ensureCCW(mkCircle(rTop));
      const inCW = ensureCW(mkCircle(rIn));
      concreteMb.addHorizontalCap(outBot, [inCW], zAnchor, false);
      concreteMb.addHorizontalCap(outTop, [inCW], zTop, true);
      const rA = outBot.map(p => concreteMb.addVertex(p[0], p[1], zAnchor));
      const rB = outBot.map(p => concreteMb.addVertex(p[0], p[1], zFoot));
      const rC = outTop.map(p => concreteMb.addVertex(p[0], p[1], zTop));
      for (let k = 0; k < segs; k++) {
        const kn = (k + 1) % segs;
        concreteMb.addQuadIdx(rA[k], rA[kn], rB[kn], rB[k]);
        concreteMb.addQuadIdx(rB[k], rB[kn], rC[kn], rC[k]);
      }
      for (let k = 0; k < segs; k++) {
        concreteMb.addVerticalWall(inCW[k], inCW[(k + 1) % segs], zAnchor, zTop);
      }
    } else {
      // Plynulý náběh (hlášení #12): stopní prstence s konvexním profilováním (u^1.35),
      // pata flush s rovinou stropnice/deck; paprskový obrys (ucho) sahá až k obrysu střechy.
      const mkFootRing = raysN
        ? ensureCCW(opts.outerRays.map((rr, k) => {
            const a = (2 * Math.PI * k) / raysN;
            return [cx + Math.max(rr, rTop + 0.06) * Math.cos(a), cy + Math.max(rr, rTop + 0.06) * Math.sin(a)];
          }))
        : ensureCCW(mkCircle(rOut));
      const nF = mkFootRing.length;
      const mkTopRing = ensureCCW(Array.from({ length: nF }, (_, k) => {
        const a = (2 * Math.PI * k) / nF;
        return [cx + rTop * Math.cos(a), cy + rTop * Math.sin(a)];
      }));
      const footRadAt = (k) => Math.hypot(mkFootRing[k][0] - cx, mkFootRing[k][1] - cy);
      const ringFor = (u) => ensureCCW(mkFootRing.map((p, k) => {
        const rr = footRadAt(k) + (rTop - footRadAt(k)) * Math.pow(u, 1.35);
        const a = (2 * Math.PI * k) / nF;
        return [cx + rr * Math.cos(a), cy + rr * Math.sin(a)];
      }));
      const zFoot2 = zFoot - 0.002; // pata flush pod deck — žádná svislá stěnka (hlášení #12)
      const zMid1 = zFoot2 + (zTop - zFoot2) * 0.34;
      const zMid2 = zFoot2 + (zTop - zFoot2) * 0.72;
      if (globalThis.__DBG_GLACIS) console.log('[glacis-else]', JSON.stringify({cx,cy,rays:raysN,rOut,zTop,nF, zFoot2, sampleRays: raysN?[0,12,24,36].map(k=>Math.round(opts.outerRays[k]*100)/100):null}));
      concreteMb.addLoft([
        { z: zAnchor, pts: mkFootRing },
        { z: zFoot2, pts: mkFootRing },
        { z: zMid1, pts: ringFor(0.34) },
        { z: zMid2, pts: ringFor(0.72) },
        { z: zTop, pts: mkTopRing },
      ], true, true);
    }
  }

  // 2. Smooth tapered concrete tail ramp behind the bell (`nálitek betonu za zvonem`)
  const rampRun = opts.rampRun || 0;
  if (!opts.noConcreteRamp && rampRun >= 0.45 && Number.isFinite(opts.rampAngleRad)) {
    const ang = opts.rampAngleRad;
    const ux = Math.cos(ang), uy = Math.sin(ang);
    const tx = -uy, ty = ux;
    const zPeak0 = zRoof + (opts.rampTopZOffset != null ? opts.rampTopZOffset : hExposed * 0.76);
    const sEnd = rOuter + rampRun;
    // In removableArmor mode (`socketHoleR > 0`), start the ramp on a flat tangent plane strictly outside
    // `socketHoleR + 0.018` so zero chord triangles ever intrude into the cylindrical bell socket!
    const rAnchor = socketHoleR > 0 ? (socketHoleR + 0.018) : (rOuter * 0.70);
    const halfW0 = socketHoleR > 0 ? Math.min(rOuter * 0.88, socketHoleR * 0.85) : (rOuter * 0.96);
    const nSlices = 12;
    const nArc = 14;
    const rings = [];

    for (let i = 0; i <= nSlices; i++) {
      const u = i / nSlices;
      const halfW = halfW0 * Math.pow(1 - u, 0.82) + 0.045 * u;
      const zPeak = zBaseDeck + (zPeak0 - zBaseDeck) * (1 - u) + 0.015 * u;
      const ring = [];
      for (let k = 0; k <= nArc; k++) {
        const theta = (Math.PI / 2) - Math.PI * (k / nArc);
        const lat = halfW * Math.sin(theta);
        const sStartLat = socketHoleR > 0
          ? rAnchor
          : Math.sqrt(Math.max(0.01, rAnchor * rAnchor - Math.min(lat * lat, rAnchor * rAnchor * 0.88)));
        const s = sStartLat * (1 - u) + sEnd * u;
        const z = zBaseDeck + (zPeak - zBaseDeck) * Math.pow(Math.max(0, Math.cos(theta)), 1.12);
        ring.push(concreteMb.addVertex(cx + ux * s + tx * lat, cy + uy * s + ty * lat, z));
      }
      const sEdgeStart = socketHoleR > 0
        ? rAnchor
        : Math.sqrt(Math.max(0.01, rAnchor * rAnchor - Math.min(halfW * halfW, rAnchor * rAnchor * 0.88)));
      const sEdge = sEdgeStart * (1 - u) + sEnd * u;
      ring.push(concreteMb.addVertex(cx + ux * sEdge - tx * halfW, cy + uy * sEdge - ty * halfW, zAnchor));
      ring.push(concreteMb.addVertex(cx + ux * sEdge + tx * halfW, cy + uy * sEdge + ty * halfW, zAnchor));
      rings.push(ring);
    }

    const nRing = rings[0].length;
    for (let i = 0; i < nSlices; i++) {
      const ra = rings[i], rb = rings[i + 1];
      for (let k = 0; k < nRing; k++) {
        const kn = (k + 1) % nRing;
        concreteMb.addQuadIdx(ra[k], ra[kn], rb[kn], rb[k]);
      }
    }
    const rFront = rings[0];
    const cFrontZ = (zPeak0 + zAnchor) * 0.5;
    const cFront = concreteMb.addVertex(cx + ux * rAnchor, cy + uy * rAnchor, cFrontZ);
    for (let k = 0; k < nRing; k++) {
      concreteMb.addTri(cFront, rFront[(k + 1) % nRing], rFront[k]);
    }
    const rBack = rings[nSlices];
    const cBack = concreteMb.addVertex(cx + ux * (sEnd + 0.02), cy + uy * (sEnd + 0.02), (zBaseDeck + zAnchor) * 0.5);
    for (let k = 0; k < nRing; k++) {
      concreteMb.addTri(cBack, rBack[k], rBack[(k + 1) % nRing]);
    }
  }
}

/**
 * Watertight cast-steel armored bell (AJ/N, Zp, Z LK) or heavy MG cupola (JA/M, K2k).
 * Proportions & sleek recessed slits calibrated against 10 cm slices of T-S 28 STL (12/2026):
 * - Smooth slightly tapered cylindrical skirt (~1.5% cast-steel draft) + ellipsoidal dome (domeH ≈ 36% of hExposed).
 * - TRUE recessed observation/firing slits carved directly into the bell revolution mesh (ZERO giant protruding boxes,
 *   ZERO tall top antenna peg; slits auto-oriented away from the rear concrete tail ramp).
 * - Concrete glacis apron + smooth tapered concrete tail ramp (`nálitek betonu`) emitted via `addBellConcreteTopology`.
 * - Removable pull-out mode (`opts.buriedSkirtZ != null`): full authentic hollow cast-steel casting down to `buriedSkirtZ`.
 */
export function addArmoredBellOrCupola(metalMb, concreteMb, cx, cy, zRoof, opts = {}) {
  const isCupola = Boolean(opts.isCupola);
  const rOuter = opts.rOuter || (isCupola ? 1.18 : 1.03);
  const rInner = Math.max(0.48, opts.rInner || (rOuter - 0.30));
  const hExposed = opts.hExposed || (isCupola ? 0.94 : 1.02);
  const glacisH = opts.glacisH != null ? opts.glacisH : (opts.collarH != null ? opts.collarH : 0.20);
  const segs = opts.segs || 64;
  const removable = opts.buriedSkirtZ != null;

  if (!removable && concreteMb && (glacisH > 0.01 || (opts.rampRun || 0) >= 0.45)) {
    addBellConcreteTopology(concreteMb, cx, cy, zRoof, {
      isCupola, rOuter, hExposed, glacisH,
      rGlacis: opts.rGlacis, zDeck: opts.zDeck,
      // Hlášení #12: paprskový obrys nálitku (bezpečně omezený na zaoblený obrys střechy)
      outerRays: opts.glacisRays || opts.earRays,
      rampAngleRad: opts.rampAngleRad, rampRun: opts.rampRun,
      rampTopZOffset: opts.rampTopZOffset, noConcreteRamp: opts.noConcreteRamp,
    });
  }

  const zBase = removable ? opts.buriedSkirtZ : (zRoof - 0.12);
  const zCylTop = zRoof + hExposed * 0.64;
  const domeH = (zRoof + hExposed) - zCylTop;
  const rCylTop = rOuter * 0.985;

  const zSlitMid = zRoof + hExposed * 0.47;
  const slitHalfH = isCupola ? 0.115 : 0.075;
  const slitBevelZ = 0.028;
  const zSlitBotOut = Math.max(zRoof + 0.08, zSlitMid - slitHalfH - slitBevelZ);
  const zSlitBotIn  = zSlitBotOut + slitBevelZ;
  const zSlitTopIn  = Math.min(zCylTop - 0.05, zSlitMid + slitHalfH);
  const zSlitTopOut = Math.min(zCylTop - 0.015, zSlitTopIn + slitBevelZ);

  const cylRAtZ = (z) => {
    if (z <= zRoof) return rOuter;
    const u = Math.max(0, Math.min(1, (z - zRoof) / Math.max(0.05, zCylTop - zRoof)));
    return rOuter + (rCylTop - rOuter) * u;
  };

  const profile = removable
    ? [
        [rOuter, zBase],
        [rOuter, zRoof + 0.04],
        [cylRAtZ(zSlitBotOut), zSlitBotOut],
        [cylRAtZ(zSlitBotIn), zSlitBotIn],
        [cylRAtZ(zSlitTopIn), zSlitTopIn],
        [cylRAtZ(zSlitTopOut), zSlitTopOut],
        [rCylTop, zCylTop],
      ]
    : [
        [rOuter * 1.005, zBase],
        [rOuter, zRoof + 0.04],
        [cylRAtZ(zSlitBotOut), zSlitBotOut],
        [cylRAtZ(zSlitBotIn), zSlitBotIn],
        [cylRAtZ(zSlitTopIn), zSlitTopIn],
        [cylRAtZ(zSlitTopOut), zSlitTopOut],
        [rCylTop, zCylTop],
      ];

  const domeSteps = 8;
  for (let s = 1; s < domeSteps; s++) {
    const phi = (Math.PI / 2) * (s / domeSteps);
    profile.push([rCylTop * Math.cos(phi), zCylTop + domeH * Math.sin(phi)]);
  }

  let slitAngles;
  if (isCupola) {
    slitAngles = [opts.fireAngleRad != null ? opts.fireAngleRad : Math.PI / 2];
  } else if (Array.isArray(opts.slitAngles)) {
    slitAngles = opts.slitAngles;
  } else if (Number.isFinite(opts.rampAngleRad) && !opts.noConcreteRamp) {
    const front = opts.rampAngleRad + Math.PI;
    slitAngles = [front - 1.55, front - 0.52, front + 0.52, front + 1.55];
  } else {
    slitAngles = [0.45, Math.PI - 0.45, -0.75, -Math.PI + 0.75];
  }

  const slitHalfAng = isCupola ? (14.5 * Math.PI / 180) : (8.5 * Math.PI / 180);
  const slitBevelAng = 4.0 * Math.PI / 180;
  const slitDepth = Math.min(isCupola ? 0.14 : 0.125, Math.max(0.05, (rOuter - rInner) * 0.40));

  const angDiff = (a, b) => {
    let d = Math.abs(a - b) % (2 * Math.PI);
    return d > Math.PI ? (2 * Math.PI - d) : d;
  };
  const slitIndent = (ang, z) => {
    if (z <= zSlitBotOut + 1e-5 || z >= zSlitTopOut - 1e-5) return 0;
    let zf = 1;
    if (z < zSlitBotIn) zf = (z - zSlitBotOut) / Math.max(1e-4, zSlitBotIn - zSlitBotOut);
    else if (z > zSlitTopIn) zf = (zSlitTopOut - z) / Math.max(1e-4, zSlitTopOut - zSlitTopIn);
    let af = 0;
    for (const sa of slitAngles) {
      const da = angDiff(ang, sa);
      if (da <= slitHalfAng) { af = 1; break; }
      if (da < slitHalfAng + slitBevelAng) {
        const f = 1 - (da - slitHalfAng) / slitBevelAng;
        if (f > af) af = f;
      }
    }
    return slitDepth * zf * af;
  };

  const rings = profile.map(([rad, z]) => {
    const ring = [];
    for (let k = 0; k < segs; k++) {
      const a = (2 * Math.PI * k) / segs;
      const indent = slitIndent(a, z);
      const r = indent > 0 ? Math.max(rInner + 0.06, rad - indent) : rad;
      ring.push(metalMb.addVertex(cx + r * Math.cos(a), cy + r * Math.sin(a), z));
    }
    return ring;
  });

  if (removable) {
    const zWellTop = zRoof + hExposed * 0.25;
    const outBotPts = [], inBotPts = [];
    for (let k = 0; k < segs; k++) {
      const a = (2 * Math.PI * k) / segs;
      outBotPts.push([cx + rOuter * Math.cos(a), cy + rOuter * Math.sin(a)]);
      inBotPts.push([cx + rInner * Math.cos(a), cy + rInner * Math.sin(a)]);
    }
    const inBotCW = ensureCW(inBotPts);
    metalMb.addHorizontalCap(ensureCCW(outBotPts), [inBotCW], zBase, false);
    for (let k = 0; k < segs; k++) metalMb.addVerticalWall(inBotCW[k], inBotCW[(k + 1) % segs], zBase, zWellTop);
    metalMb.addHorizontalCap(ensureCCW(inBotPts), [], zWellTop, false);
  } else {
    const botCenter = metalMb.addVertex(cx, cy, zBase);
    const r0 = rings[0];
    for (let k = 0; k < segs; k++) metalMb.addTri(botCenter, r0[(k + 1) % segs], r0[k]);
  }

  for (let j = 0; j < rings.length - 1; j++) {
    const ra = rings[j], rb = rings[j + 1];
    for (let k = 0; k < segs; k++) {
      const kn = (k + 1) % segs;
      metalMb.addQuadIdx(ra[k], ra[kn], rb[kn], rb[k]);
    }
  }

  const topPole = metalMb.addVertex(cx, cy, zRoof + hExposed);
  const rTop = rings[rings.length - 1];
  for (let k = 0; k < segs; k++) metalMb.addTri(rTop[k], rTop[(k + 1) % segs], topPole);

  // Heavy MG cupola (JA/M, K2k): twin MG barrels seated inside the recessed embrasure (project <= 6 cm)
  if (isCupola) {
    const fAng = slitAngles[0];
    const ux = Math.cos(fAng), uy = Math.sin(fAng);
    const tx = -uy, ty = ux;
    for (const sgn of [-1, 1]) {
      metalMb.addRotatedBox(
        cx + ux * (rOuter - 0.04) + tx * sgn * 0.10,
        cy + uy * (rOuter - 0.04) + ty * sgn * 0.10,
        0.20, 0.06, fAng, zSlitMid - 0.03, zSlitMid + 0.03
      );
    }
  }
}

/**
 * Watertight 4cm Fortress Anti-Tank Cannon vz. 36 (L1) aimed along fireDir centered at zAxisM.
 */
export function addCannonL1(metalMb, woodMb, embrInXY, fireDir, hFloor, zAxisM) {
  const ux = fireDir[0], uy = fireDir[1];
  const tx = -uy, ty = ux;
  const ang = Math.atan2(uy, ux);
  const bx = embrInXY[0] - ux * 0.85, by = embrInXY[1] - uy * 0.85;

  metalMb.addRotatedBox(bx, by, 0.72, 0.86, ang, hFloor - 0.01, zAxisM - 0.24);
  metalMb.addRotatedBox(embrInXY[0] - ux * 0.28, embrInXY[1] - uy * 0.28, 0.12, 0.92, ang, zAxisM - 0.36, zAxisM + 0.32);
  metalMb.addRotatedBox(bx - ux * 0.12, by - uy * 0.12, 0.82, 0.32, ang, zAxisM - 0.14, zAxisM + 0.14);
  metalMb.addRotatedBox(embrInXY[0] + ux * 0.35, embrInXY[1] + uy * 0.35, 1.55, 0.11, ang, zAxisM - 0.055, zAxisM + 0.055);
  metalMb.addRotatedBox(embrInXY[0] - ux * 0.15, embrInXY[1] - uy * 0.15, 0.92, 0.12, ang, zAxisM - 0.18, zAxisM - 0.08);
  woodMb.addRotatedBox(bx - ux * 0.75 + tx * 0.32, by - uy * 0.75 + ty * 0.32, 0.38, 0.38, ang, hFloor - 0.01, hFloor + 0.56);
}

/**
 * Watertight Heavy Twin Machine Gun (dvojče TK vz. 37) on fortress table aimed at zAxisM.
 */
export function addTwinMG(metalMb, woodMb, embrInXY, fireDir, hFloor, zAxisM) {
  const ux = fireDir[0], uy = fireDir[1];
  const tx = -uy, ty = ux;
  const ang = Math.atan2(uy, ux);
  const tblX = embrInXY[0] - ux * 0.52, tblY = embrInXY[1] - uy * 0.52;

  woodMb.addRotatedBox(tblX, tblY, 0.78, 1.08, ang, hFloor + 0.80, hFloor + 0.88);
  for (const sgn of [-1, 1]) {
    metalMb.addRotatedBox(tblX + tx * sgn * 0.42, tblY + ty * sgn * 0.42, 0.55, 0.10, ang, hFloor - 0.01, hFloor + 0.82);
  }
  metalMb.addRotatedBox(embrInXY[0] - ux * 0.36, embrInXY[1] - uy * 0.36, 0.34, 0.38, ang, hFloor + 0.86, zAxisM - 0.05);
  for (const sgn of [-1, 1]) {
    const ox = tx * sgn * 0.10, oy = ty * sgn * 0.10;
    metalMb.addRotatedBox(embrInXY[0] - ux * 0.42 + ox, embrInXY[1] - uy * 0.42 + oy, 0.58, 0.09, ang, zAxisM - 0.06, zAxisM + 0.06);
    metalMb.addRotatedBox(embrInXY[0] + ux * 0.22 + ox, embrInXY[1] + uy * 0.22 + oy, 0.96, 0.06, ang, zAxisM - 0.03, zAxisM + 0.03);
  }
}

/**
 * Compute authentic ŘOP room layout (coaxial 1,00 m load-bearing RC walls across BOTH floors,
 * 0,90 m longitudinal corridor, 90°-broken E + SAS airlock, 2-flight 180° stairwell, 0,15 m partitions).
 */
function buildTOSrubInteriorPlan(hasLeft, hasRight, xInLeft, xInRight, yFrontIn, yRearIn, yCorrN, yCorrS, yCaseN, doorX, rearEmbrX) {
  const upperWalls = [];
  const lowerWalls = [];
  const upperRooms = [];
  const lowerRooms = [];

  const yCorrMid = (yCorrN + yCorrS) / 2;
  const yFrontMid = (yFrontIn + yCorrN) / 2;
  const yCaseMid = (yCaseN + yRearIn) / 2;
  const yRearWallS = yCaseN + 0.50; // center of 1,00 m longitudinal wall separating rear casemates S from corridor

  // Coaxial 1,00 m transverse load-bearing RC walls separating flanking casemates S (≤ 4,05 m span!) from center block
  const xLoadL = hasLeft  ? (xInLeft  + 4.05 + 0.50) : null; // center of 1,00 m wall
  const xLoadR = hasRight ? (xInRight - 4.05 - 0.50) : null;
  const cMinX = xLoadL !== null ? xLoadL + 0.50 : xInLeft;
  const cMaxX = xLoadR !== null ? xLoadR - 0.50 : xInRight;
  const cW = cMaxX - cMinX;

  const pushBoth = (w) => { upperWalls.push(w); lowerWalls.push(w); };

  // 1. COAXIAL 1,00 m TRANSVERSE LOAD-BEARING WALLS (run from yRearIn to yFrontIn with 0,90 m corridor doorway!)
  for (const xL of [xLoadL, xLoadR].filter(v => v !== null)) {
    pushBoth({
      x0: xL, y0: yRearIn + 0.02, x1: xL, y1: yFrontIn - 0.02,
      t: 1.00, kind: 'load',
      doors: [{ s: (yCorrMid - (yRearIn + 0.02)), w: 0.90, h: 2.00 }],
    });
  }

  // 2. COAXIAL 1,00 m LONGITUDINAL LOAD-BEARING WALLS separating Left/Right casemates S (and lower Um8 / F) from 0,90 m corridor!
  if (hasLeft) {
    const xEnd = xLoadL - 0.50;
    const lenL = xEnd - (xInLeft + 0.02);
    pushBoth({
      x0: xInLeft + 0.02, y0: yRearWallS, x1: xEnd, y1: yRearWallS,
      t: 1.00, kind: 'load',
      doors: [{ s: lenL - 0.85, w: 0.85, h: 2.00 }],
    });
    upperRooms.push({ code: 'S', sub: 'L1+TK', x: (xInLeft + xEnd) / 2, y: yCaseMid, size: 10 });
    lowerRooms.push({ code: 'Um8', sub: 'ubikace', x: (xInLeft + xEnd) / 2, y: yCaseMid, size: 9.5 });
    // Front wing room ahead of corridor (M47+Mk upper / Um4+Gr lower) with 0,15 m corridor partition
    pushBoth({
      x0: xInLeft + 0.02, y0: yCorrN + 0.08, x1: xEnd, y1: yCorrN + 0.08,
      t: 0.15, kind: 'partition',
      doors: [{ s: lenL * 0.55, w: 0.70, h: 1.90 }],
    });
    upperRooms.push({ code: 'M47', sub: 'Mk·zvon', x: (xInLeft + xEnd) / 2, y: yFrontMid });
    lowerRooms.push({ code: 'Um4', sub: 'Gr', x: (xInLeft + xEnd) / 2, y: yFrontMid });
  }
  if (hasRight) {
    const xStart = xLoadR + 0.50;
    const lenR = (xInRight - 0.02) - xStart;
    pushBoth({
      x0: xStart, y0: yRearWallS, x1: xInRight - 0.02, y1: yRearWallS,
      t: 1.00, kind: 'load',
      doors: [{ s: 0.85, w: 0.85, h: 2.00 }],
    });
    upperRooms.push({ code: 'S', sub: 'L1+TK', x: (xStart + xInRight) / 2, y: yCaseMid, size: 10 });
    lowerRooms.push({ code: 'F', sub: 'filtrovna+C', x: (xStart + xInRight) / 2, y: yCaseMid, size: 9.5 });
    // Front wing room ahead of corridor (L+WC+Mk upper / Strojovna A+B lower)
    pushBoth({
      x0: xStart, y0: yCorrN + 0.08, x1: xInRight - 0.02, y1: yCorrN + 0.08,
      t: 0.15, kind: 'partition',
      doors: [{ s: lenR * 0.45, w: 0.85, h: 2.00 }],
    });
    // 0,15 m WC partition at far right of L+WC upper room (outside cylindrical bell shaft!)
    const xWcDiv = xInRight - 1.15;
    if (xWcDiv > xStart + 2.20) {
      upperWalls.push({
        x0: xWcDiv, y0: yCorrN + 0.16, x1: xWcDiv, y1: yFrontIn - 0.02,
        t: 0.15, kind: 'partition',
        doors: [{ s: (yFrontIn - yCorrN) * 0.45, w: 0.65, h: 1.85 }],
      });
    }
    upperRooms.push({ code: 'L+WC', sub: 'Mk·zvon', x: (xStart + xInRight) / 2, y: yFrontMid });
    lowerRooms.push({ code: 'A', sub: 'strojovna+B', x: (xStart + xInRight) / 2, y: yFrontMid });
  }

  // 3. CENTER FRONT ROW (between cMinX and cMaxX): Two-flight 180° Stairwell | SV (velitel) / Up2 | T (telefonista) / Tz+R
  const stairW = Math.min(2.05, cW * 0.34);
  const stairX0 = cMinX + 0.04;
  const stairX1 = stairX0 + stairW;
  const stairY0 = yCorrN + 0.14;
  const stairY1 = yFrontIn - 0.06;
  const stairSpec = { x0: stairX0, y0: stairY0, x1: stairX1, y1: stairY1 };

  // Stairwell east RC wall (0,30 m)
  const xStairWall = stairX1 + 0.15;
  pushBoth({ x0: xStairWall, y0: yCorrN + 0.08, x1: xStairWall, y1: yFrontIn - 0.02, t: 0.30, kind: 'secondary', doors: [] });
  upperRooms.push({ code: 'SCH', sub: '2 ramena', x: (stairX0 + stairX1) / 2, y: yFrontMid, color: '#d9a441' });
  lowerRooms.push({ code: 'SCH', sub: '↑ nahoru', x: (stairX0 + stairX1) / 2, y: yFrontMid, color: '#d9a441' });

  // SV (velitel) & T (telefonista) in remaining center front space [xStairWall + 0.15 .. cMaxX]
  const cmdMinX = xStairWall + 0.15;
  const cmdW = cMaxX - cmdMinX;
  const hasSeparateT = cmdW >= 3.10;
  const xDivSVT = hasSeparateT ? (cmdMinX + cmdW * 0.60) : cMaxX;

  // Front corridor partition (0,15 m) along SV & T
  const svLen = xDivSVT - cmdMinX;
  pushBoth({
    x0: cmdMinX, y0: yCorrN + 0.08, x1: xDivSVT, y1: yCorrN + 0.08,
    t: 0.15, kind: 'partition',
    doors: [{ s: svLen * 0.50, w: 0.85, h: 1.95 }],
  });
  upperRooms.push({ code: 'SV', sub: 'velitel', x: (cmdMinX + xDivSVT) / 2, y: yFrontMid });
  lowerRooms.push({ code: 'Up2', sub: 'poddůst.', x: (cmdMinX + xDivSVT) / 2, y: yFrontMid });

  if (hasSeparateT) {
    const tLen = cMaxX - xDivSVT;
    pushBoth({ x0: xDivSVT, y0: yCorrN + 0.08, x1: xDivSVT, y1: yFrontIn - 0.02, t: 0.15, kind: 'partition', doors: [] });
    pushBoth({
      x0: xDivSVT, y0: yCorrN + 0.08, x1: cMaxX, y1: yCorrN + 0.08,
      t: 0.15, kind: 'partition',
      doors: [{ s: tLen * 0.50, w: 0.65, h: 1.95 }],
    });
    upperRooms.push({ code: 'T', sub: 'telefon', x: (xDivSVT + cMaxX) / 2, y: yFrontMid });
    lowerRooms.push({ code: 'Tz+R', sub: 'spojení', x: (xDivSVT + cMaxX) / 2, y: yFrontMid });
  }

  // 4. CENTER REAR ROW (between cMinX and cMaxX, y = yRearIn .. yCorrS):
  //    Upper floor: 90°-broken Entrance E (around doorX) | 0,50 m wall with armored door | SAS airlock | rear LK / N bay!
  //    Lower floor: Mk (ammo under E) | 0,50 m wall | P (provisions under SAS) | L+WC (under LK bay)!
  // Longitudinal 0,50 m wall along south edge of corridor in center zone
  const yCenterCorrWall = yCorrS - 0.25;
  const sasSide = (doorX <= (cMinX + cMaxX) / 2) ? +1 : -1; // SAS sits to the right (or left) of E!
  const eW = 1.25, sasW = 1.15, divT = 0.50;
  const eMinX = Math.max(cMinX + 0.04, doorX - eW / 2);
  const eMaxX = Math.min(cMaxX - 0.04, eMinX + eW);
  const xWallESAS = sasSide > 0 ? (eMaxX + divT / 2) : (eMinX - divT / 2);
  const sasMinX = sasSide > 0 ? (eMaxX + divT) : (eMinX - divT - sasW);
  const sasMaxX = sasMinX + sasW;
  const sasMidX = (sasMinX + sasMaxX) / 2;
  const eMidX = (eMinX + eMaxX) / 2;
  const eOuterWallX = sasSide > 0 ? (eMinX - 0.25) : (eMaxX + 0.25);
  const sasOuterWallX = sasSide > 0 ? (sasMaxX + 0.25) : (sasMinX - 0.25);

  // Upper floor: entrance defense loophole (vchodová střílna) in north wall of E + armored door from SAS into main corridor!
  const cCorrDoorsUpper = [
    { s: Math.max(0.40, Math.min(cW - 0.40, eMidX - cMinX)), w: 0.28, h: 0.36, sillZ: 1.14, loophole: true },
    { s: Math.max(0.55, Math.min(cW - 0.55, sasMidX - cMinX)), w: 0.85, h: 2.00, armored: true },
  ];
  const leftBayEnd = sasSide > 0 ? eOuterWallX - 0.18 : sasOuterWallX - 0.18;
  const rightBayStart = sasSide > 0 ? sasOuterWallX + 0.18 : eOuterWallX + 0.18;
  const leftBayX = (leftBayEnd - cMinX >= 0.85) ? (cMinX + leftBayEnd) / 2 : null;
  const rightBayX = (cMaxX - rightBayStart >= 0.85) ? (rightBayStart + cMaxX) / 2 : null;
  const sideBayX = leftBayX !== null ? leftBayX : rightBayX;
  if (leftBayX !== null) cCorrDoorsUpper.push({ s: Math.max(0.45, Math.min(cW - 0.45, leftBayX - cMinX)), w: 0.70, h: 1.90 });
  if (rightBayX !== null) cCorrDoorsUpper.push({ s: Math.max(0.45, Math.min(cW - 0.45, rightBayX - cMinX)), w: 0.70, h: 1.90 });
  upperWalls.push({
    x0: cMinX, y0: yCenterCorrWall, x1: cMaxX, y1: yCenterCorrWall,
    t: 0.50, kind: 'secondary', doors: cCorrDoorsUpper,
  });

  // Lower floor: separate doors from main corridor into Mk (under E), P (under SAS), and both side bays!
  const cCorrDoorsLower = [
    { s: Math.max(0.45, Math.min(cW - 0.45, eMidX - cMinX)), w: 0.65, h: 2.00 },
    { s: Math.max(0.45, Math.min(cW - 0.45, sasMidX - cMinX)), w: 0.65, h: 2.00 },
  ];
  if (leftBayX !== null) cCorrDoorsLower.push({ s: Math.max(0.45, Math.min(cW - 0.45, leftBayX - cMinX)), w: 0.65, h: 2.00 });
  if (rightBayX !== null) cCorrDoorsLower.push({ s: Math.max(0.45, Math.min(cW - 0.45, rightBayX - cMinX)), w: 0.65, h: 2.00 });
  lowerWalls.push({
    x0: cMinX, y0: yCenterCorrWall, x1: cMaxX, y1: yCenterCorrWall,
    t: 0.50, kind: 'secondary', doors: cCorrDoorsLower,
  });

  // 0,50 m dividing wall between E and SAS: UPPER has 90° armored doorway; LOWER is solid separating Mk from P!
  const rearDepth = (yCenterCorrWall - 0.25) - (yRearIn + 0.02);
  upperWalls.push({
    x0: xWallESAS, y0: yRearIn + 0.02, x1: xWallESAS, y1: yCenterCorrWall - 0.25,
    t: divT, kind: 'secondary',
    doors: [{ s: rearDepth * 0.62, w: 0.85, h: 2.00, armored: true }],
  });
  lowerWalls.push({
    x0: xWallESAS, y0: yRearIn + 0.02, x1: xWallESAS, y1: yCenterCorrWall - 0.25,
    t: divT, kind: 'secondary', doors: [],
  });

  // Outer enclosing walls of E & SAS (separating them from side rear bays when present)
  if (eOuterWallX > cMinX + 0.45 && eOuterWallX < cMaxX - 0.45) {
    pushBoth({ x0: eOuterWallX, y0: yRearIn + 0.02, x1: eOuterWallX, y1: yCenterCorrWall - 0.25, t: 0.35, kind: 'secondary', doors: [] });
  }
  if (sasOuterWallX > cMinX + 0.45 && sasOuterWallX < cMaxX - 0.45) {
    pushBoth({ x0: sasOuterWallX, y0: yRearIn + 0.02, x1: sasOuterWallX, y1: yCenterCorrWall - 0.25, t: 0.35, kind: 'secondary', doors: [] });
  }

  upperRooms.push({ code: 'E', sub: 'vchod', x: eMidX, y: yCaseMid, color: '#f09579' });
  upperRooms.push({ code: 'SAS', sub: 'plynot.', x: sasMidX, y: yCaseMid, color: '#e6b85c' });
  lowerRooms.push({ code: 'Mk', sub: 'munice', x: eMidX, y: yCaseMid });
  lowerRooms.push({ code: 'P', sub: 'proviant', x: sasMidX, y: yCaseMid });

  if (sideBayX !== null) {
    upperRooms.push({ code: 'LK', sub: 'obrana', x: sideBayX, y: yCaseMid });
    lowerRooms.push({ code: 'L / SAN', sub: 'umývárna', x: sideBayX, y: yCaseMid });
  }
  // Corridor label
  upperRooms.push({ code: 'CHODBA 0,90 m', x: (cMinX + cMaxX) / 2, y: yCorrMid, size: 7.2, color: '#8fb8d8' });
  lowerRooms.push({ code: 'CHODBA 0,90 m', x: (cMinX + cMaxX) / 2, y: yCorrMid, size: 7.2, color: '#8fb8d8' });

  return {
    upperWalls, lowerWalls, upperRooms, lowerRooms, stairSpec,
    zones: { xLoadL, xLoadR, cMinX, cMaxX, cmdMinX, xDivSVT, hasSeparateT, eMinX, eMaxX, sasMinX, sasMaxX, sideBayX, yCorrN, yCorrS, yCaseN, yCenterCorrWall },
  };
}

export function computeTOSrubSpec(rawOpts = {}) {
  const podlazi = ['vse', 'dolni', 'horni'].includes(rawOpts.podlazi) ? rawOpts.podlazi : 'vse';
  const layout   = ['oboustranny', 'pravostranny', 'levostranny'].includes(rawOpts.layout) ? rawOpts.layout : 'oboustranny';
  const odolnost = GRADE_PARAMS[rawOpts.odolnost] ? rawOpts.odolnost : 'II';
  const zvony    = ['2z', '1z1k', '2z1k'].includes(rawOpts.zvony) ? rawOpts.zvony : '2z';
  const mode     = rawOpts.mode === 'interior' ? 'interior' : 'exterior';
  const scaleDenom = Math.max(5, Number(rawOpts.scaleDenom) || 48);
  const mmPerM   = 1000 / scaleDenom;
  const g        = GRADE_PARAMS[odolnost];

  const details = {
    embrasureSteps: true,
    periscopes: true,
    roofCurb: true,
    roofPins: true,
    grassMound: false,
    earthMound: false,
    removableArmor: false,
    separateEmbrasures: false,
    ...(rawOpts.details || {}),
  };
  const equipment = {
    tables: true,
    ventilator: true,
    lining: true,
    crates: true,
    crew: true,
    ...(rawOpts.equipment || {}),
  };

  const hasLeft  = (layout === 'oboustranny' || layout === 'levostranny');
  const hasRight = (layout === 'oboustranny' || layout === 'pravostranny');

  const { tFront, tFlank, tRear, hRoof, tLower, ditchW, rovnanina } = g;
  const tBase    = 0.50;
  const hLower   = 2.40;
  const tSlabLow = 0.50;
  const hInt     = 2.40;
  const zBaseBot = -(tBase + hLower + tSlabLow); // -3,40 m
  const zLowerBot = zBaseBot + tBase;            // -2,90 m
  const zLowerTop = 0.00;
  const zCut     = -0.35;
  const hFloor   = 0.00;
  const hKorpus  = hInt;
  const hTotal   = hKorpus + hRoof; // 3,90 / 4,40 / 4,90 m
  const rRoof    = 0.34;
  const overhangW = 1.25;
  const ditchRim  = 0.10;
  const ditchDepth = 3.00;

  // Authentic ŘOP interior-driven horizontal footprint (dInt = 8,10 m constant across grades I–III!
  // Grade II: 22,40 × 11,35 m matching VHA B-S 8 = 11,45 m; Grade III: 12,10 m matching Denkschrift!)
  const xFlankActive = 9.40;
  const xEarActive   = 11.20;
  const xPassive     = 5.60;

  const xLeftFlank  = hasLeft  ? -xFlankActive : -xPassive;
  const xLeftEar    = hasLeft  ? -xEarActive   : -xPassive;
  const xRightFlank = hasRight ? +xFlankActive : +xPassive;
  const xRightEar   = hasRight ? +xEarActive   : +xPassive;

  const yFrontOut   = 0.00;
  const yFrontIn    = -tFront;
  const yCorrN      = yFrontIn - 1.90; // front row rooms 1,90 m deep (B-S 8: 1,85–2,20 m)
  const yCorrS      = yCorrN - 0.90;   // longitudinal corridor 0,90 m wide (B-S 8 & Denkschrift: 0,90 m)
  const yCaseN      = yCorrS - 1.00;   // 1,00 m longitudinal RC load-bearing wall ahead of casemates S!
  const yRearIn     = yCaseN - 4.15;   // casemate S depth 4,15 m (B-S 8: 4,60 m, Denkschrift: 4,50 m)
  const yRearOut    = yRearIn - tRear; // -10,70 (I) / -11,20 (II) / -11,95 (III)
  const yEarBevel   = -1.25;
  const yEarBack    = yCorrS - 0.10;   // protective ear covers front rooms + corridor!
  const yFlankRear  = yRearOut + 1.35;

  const rawOuterPts = [];
  rawOuterPts.push([xLeftFlank + 1.40, yRearOut]);
  rawOuterPts.push([xRightFlank - 1.40, yRearOut]);
  rawOuterPts.push([xRightFlank, yFlankRear]);
  if (hasRight) {
    rawOuterPts.push([xRightFlank, yEarBack]);
    rawOuterPts.push([xRightEar, yEarBack]);
    rawOuterPts.push([xRightEar, yEarBevel]);
    rawOuterPts.push([xRightFlank, yFrontOut]);
  } else {
    rawOuterPts.push([xRightFlank, yEarBevel]);
    rawOuterPts.push([xRightFlank - 1.40, yFrontOut]);
  }
  if (hasLeft) {
    rawOuterPts.push([xLeftFlank, yFrontOut]);
    rawOuterPts.push([xLeftEar, yEarBevel]);
    rawOuterPts.push([xLeftEar, yEarBack]);
    rawOuterPts.push([xLeftFlank, yEarBack]);
  } else {
    rawOuterPts.push([xLeftFlank + 1.40, yFrontOut]);
    rawOuterPts.push([xLeftFlank, yEarBevel]);
  }
  rawOuterPts.push([xLeftFlank, yFlankRear]);

  const rawOuter = ensureCCW(rawOuterPts);
  const cornerRadii = rawOuter.map(() => 0.18);
  const outerRing = roundPolygonCorners(rawOuter, cornerRadii, 2);

  const xInLeft  = xLeftFlank  + tFlank;
  const xInRight = xRightFlank - tFlank;
  const roomPolyCCW = ensureCCW([
    [xInLeft,  yRearIn],
    [xInRight, yRearIn],
    [xInRight, yFrontIn],
    [xInLeft,  yFrontIn],
  ]);

  // Embrasures (strictly centered in casemates S between yCaseN and yRearIn!)
  const zEmbrMain = hFloor + 1.28;
  const yL1 = yCaseN - 1.15;
  const yTK = yCaseN - 2.85;
  const embrasures = [];
  if (hasLeft) {
    embrasures.push({
      id: 'L1-L', kind: 'L1', side: 'left',
      outXY: [xLeftFlank, yL1], inXY: [xInLeft, yL1], fireDir: [-1, 0],
      z: zEmbrMain, wallT: tFlank, concreteOuterW: 1.48, concreteOuterH: 1.06, innerW: 1.12, innerH: 0.86,
      steps: [
        { d: 0.00, w: 1.38, h: 0.96 },
        { d: 0.30, w: 1.08, h: 0.74 },
        { d: 0.62, w: 0.78, h: 0.52 },
        { d: 0.95, w: 0.50, h: 0.36 },
      ],
    });
    embrasures.push({
      id: 'TK-L', kind: 'TK', side: 'left',
      outXY: [xLeftFlank, yTK], inXY: [xInLeft, yTK], fireDir: [-1, 0],
      z: zEmbrMain, wallT: tFlank, concreteOuterW: 1.18, concreteOuterH: 0.86, innerW: 0.88, innerH: 0.68,
      steps: [
        { d: 0.00, w: 1.08, h: 0.76 },
        { d: 0.30, w: 0.82, h: 0.58 },
        { d: 0.62, w: 0.56, h: 0.40 },
        { d: 0.95, w: 0.34, h: 0.26 },
      ],
    });
  }
  if (hasRight) {
    embrasures.push({
      id: 'L1-R', kind: 'L1', side: 'right',
      outXY: [xRightFlank, yL1], inXY: [xInRight, yL1], fireDir: [+1, 0],
      z: zEmbrMain, wallT: tFlank, concreteOuterW: 1.48, concreteOuterH: 1.06, innerW: 1.12, innerH: 0.86,
      steps: [
        { d: 0.00, w: 1.38, h: 0.96 },
        { d: 0.30, w: 1.08, h: 0.74 },
        { d: 0.62, w: 0.78, h: 0.52 },
        { d: 0.95, w: 0.50, h: 0.36 },
      ],
    });
    embrasures.push({
      id: 'TK-R', kind: 'TK', side: 'right',
      outXY: [xRightFlank, yTK], inXY: [xInRight, yTK], fireDir: [+1, 0],
      z: zEmbrMain, wallT: tFlank, concreteOuterW: 1.18, concreteOuterH: 0.86, innerW: 0.88, innerH: 0.68,
      steps: [
        { d: 0.00, w: 1.08, h: 0.76 },
        { d: 0.30, w: 0.82, h: 0.58 },
        { d: 0.62, w: 0.56, h: 0.40 },
        { d: 0.95, w: 0.34, h: 0.26 },
      ],
    });
  }

  // Rear armored entrance doorway E (leads into 90°-broken SAS airlock) + close-defense embrasure LK-rear
  const doorX = hasLeft && hasRight ? -0.45 : (hasRight ? -2.35 : +2.35);
  const doorOuterW = 0.96, doorOuterH = 1.88, doorOuterSillZ = hFloor + 0.06;
  const rearEmbrX = hasLeft && hasRight ? -2.40 : (hasRight ? +0.65 : -0.65);
  embrasures.push({
    id: 'LK-rear', kind: 'LK', side: 'rear',
    outXY: [rearEmbrX, yRearOut], inXY: [rearEmbrX, yRearIn], fireDir: [0, -1],
    z: hFloor + 1.24, wallT: tRear, concreteOuterW: 0.84, concreteOuterH: 0.62, innerW: 0.58, innerH: 0.46,
    steps: [
      { d: 0.00, w: 0.76, h: 0.54 },
      { d: 0.32, w: 0.54, h: 0.38 },
      { d: 0.65, w: 0.34, h: 0.24 },
      { d: 0.92, w: 0.18, h: 0.15 },
    ],
  });

  // Compute full coaxial interior layout SSOT (used by BOTH 3D meshes and 2D CAD SVG blueprints!)
  const interiorPlan = buildTOSrubInteriorPlan(
    hasLeft, hasRight, xInLeft, xInRight, yFrontIn, yRearIn, yCorrN, yCorrS, yCaseN, doorX, rearEmbrX
  );

  // Armored bells & cupolas positioned strictly above reachable upper-floor rooms (front row yFrontIn - 0,95 m!)
  const bells = [];
  const bellY = yFrontIn - 0.95;
  const svMidX = (interiorPlan.zones.cmdMinX + interiorPlan.zones.xDivSVT) / 2;
  const tMidX  = interiorPlan.zones.hasSeparateT
    ? (interiorPlan.zones.xDivSVT + interiorPlan.zones.cMaxX) / 2
    : (interiorPlan.zones.xDivSVT - 0.85);
  const leftBellX  = hasLeft  ? -6.60 : (zvony === '2z1k' ? (interiorPlan.zones.cmdMinX + 0.85) : svMidX);
  const rightBellX = hasRight ? +6.60 : (zvony === '2z1k' ? tMidX : svMidX);
  const centerBellX = (hasLeft && hasRight) ? svMidX : (hasLeft ? svMidX : tMidX);

  if (zvony === '2z') {
    bells.push({ kind: 'AJ/N', isCupola: false, x: leftBellX,  y: bellY, rOuter: g.bellR, rInner: 0.68, hExposed: 1.02 });
    bells.push({ kind: 'AJ/N', isCupola: false, x: rightBellX, y: bellY, rOuter: g.bellR, rInner: 0.68, hExposed: 1.02 });
  } else if (zvony === '1z1k') {
    bells.push({ kind: 'AJ/N', isCupola: false, x: leftBellX,  y: bellY, rOuter: g.bellR, rInner: 0.68, hExposed: 1.02 });
    bells.push({ kind: 'JA/M', isCupola: true,  x: rightBellX, y: bellY, rOuter: g.bellR + 0.16, rInner: 0.74, hExposed: 0.94, fireAngleRad: hasRight ? 0.25 : Math.PI / 2 });
  } else {
    bells.push({ kind: 'AJ/N', isCupola: false, x: leftBellX,  y: bellY, rOuter: g.bellR, rInner: 0.68, hExposed: 1.02 });
    bells.push({ kind: 'JA/M', isCupola: true,  x: centerBellX, y: bellY, rOuter: g.bellR + 0.16, rInner: 0.74, hExposed: 0.94, fireAngleRad: Math.PI / 2 });
    bells.push({ kind: 'AJ/N', isCupola: false, x: rightBellX, y: bellY, rOuter: g.bellR, rInner: 0.68, hExposed: 1.02 });
  }

  const pinXLeft  = xLeftFlank  + 2.30;
  const pinXRight = xRightFlank - 2.30;
  const pins = {
    r: Math.min(0.24, Math.max(0.14, 1.3 / mmPerM)),
    h: Math.min(0.42, Math.max(0.26, 2.5 / mmPerM)),
    clearR: 0.30 / mmPerM,
    clearH: 0.35 / mmPerM,
    list: [
      { x: pinXLeft,  y: yRearOut + tRear * 0.5 },
      { x: pinXRight, y: yRearOut + tRear * 0.5 },
      { x: pinXLeft,  y: -tFront * 0.5 },
      { x: pinXRight, y: -tFront * 0.5 },
    ],
  };

  // Full historical crew figures placed strictly inside upper & lower rooms (zero wall or equipment collisions!)
  // Oboustranný srub = 24 mužů (14 horní + 10 dolní patro), Jednostranný = 16 mužů (pravostranný 9+7 / levostranný 8+8)
  const { zones } = interiorPlan;
  const crewPositions = [];
  if (hasLeft) {
    crewPositions.push({ role: 'střelec L1 (vlevo)',        floor: 'upper', pose: 'gunner',     x: xInLeft + 2.08, y: yL1,          facing: Math.PI });
    crewPositions.push({ role: 'nabíječ L1 (vlevo)',        floor: 'upper', pose: 'loader',     x: xInLeft + 2.68, y: yL1 - 0.12,   facing: Math.PI });
    crewPositions.push({ role: 'střelec TK (vlevo)',        floor: 'upper', pose: 'gunner',     x: xInLeft + 1.38, y: yTK,          facing: Math.PI });
    crewPositions.push({ role: 'nabíječ TK (vlevo)',        floor: 'upper', pose: 'loader',     x: xInLeft + 2.18, y: yTK + 0.10,   facing: Math.PI });
    crewPositions.push({ role: 'pozorovatel levého zvonu',  floor: 'upper', pose: 'periscope',  x: xInLeft + 2.85, y: yCaseN - 0.65, facing: Math.PI / 2 });
  }
  if (hasRight) {
    crewPositions.push({ role: 'střelec L1 (vpravo)',       floor: 'upper', pose: 'gunner',     x: xInRight - 2.08, y: yL1,          facing: 0 });
    crewPositions.push({ role: 'nabíječ L1 (vpravo)',       floor: 'upper', pose: 'loader',     x: xInRight - 2.68, y: yL1 - 0.12,   facing: 0 });
    crewPositions.push({ role: 'střelec TK (vpravo)',       floor: 'upper', pose: 'gunner',     x: xInRight - 1.38, y: yTK,          facing: 0 });
    crewPositions.push({ role: 'nabíječ TK (vpravo)',       floor: 'upper', pose: 'loader',     x: xInRight - 2.18, y: yTK + 0.10,   facing: 0 });
    crewPositions.push({ role: 'pozorovatel pravého zvonu', floor: 'upper', pose: 'periscope',  x: xInRight - 2.85, y: yCaseN - 0.65, facing: Math.PI / 2 });
  }
  crewPositions.push({ role: 'velitel srubu (SV)',          floor: 'upper', pose: 'commander',  x: svMidX,        y: yCorrN + 0.65, facing: Math.PI / 2 });
  const telMidX = zones.hasSeparateT ? (zones.xDivSVT + zones.cMaxX) / 2 : (svMidX - 0.65);
  crewPositions.push({ role: 'telefonista / spojař (T)',    floor: 'upper', pose: 'loader',     x: telMidX,       y: yCorrN + 0.68, facing: Math.PI / 2 });
  const sasMidX = (zones.sasMinX + zones.sasMaxX) / 2;
  const sasMidY = (yRearIn + zones.yCenterCorrWall - 0.25) / 2;
  crewPositions.push({ role: 'strážný vchodu (SAS)',        floor: 'upper', pose: 'gunner',     x: sasMidX,       y: sasMidY,       facing: -Math.PI / 2 });
  if (hasRight) {
    // Dedicated WC booth at east end of upper L+WC room
    crewPositions.push({ role: 'voják na WC (L+WC)',        floor: 'upper', pose: 'sitting_wc', x: xInRight - 0.56, y: yFrontIn - 0.72, facing: -Math.PI / 2 });
  }

  // Dolní patro (filtrovna F, umývárna L/SAN, ubikace Um/Up na palandách — 100% obsazenost paland)
  const yCaseMidLow = (yCaseN + yRearIn) / 2;
  const yFrontSafeLow = yFrontIn - 0.12;
  const yRearSafeLow = yRearIn + 0.12;
  const zBunkBase = 0.14; // top surface of lowest bunk plank above zLowerBot
  const washX = zones.sideBayX !== null ? zones.sideBayX : ((zones.sasMinX + zones.sasMaxX) / 2);
  const washY = yRearSafeLow + 1.05;

  if (hasRight) {
    crewPositions.push({ role: 'obsluha filtrovny F',       floor: 'lower', pose: 'ventilator', x: zones.xLoadR + 1.15, y: yCorrS + 0.42, facing: -Math.PI / 2 });
  } else {
    crewPositions.push({ role: 'strojník / spojař (Tz+R)',  floor: 'lower', pose: 'commander',  x: (zones.xDivSVT + zones.cMaxX) / 2, y: yCorrN - 0.42, facing: +Math.PI / 2 });
  }
  crewPositions.push({ role: 'voják v umývárně (L/SAN)',    floor: 'lower', pose: 'washing',    x: washX,         y: washY,         facing: -Math.PI / 2 });

  if (hasLeft && hasRight) {
    // Oboustranný (10 dolní): 2x 3-patrová palanda Um8 (6) + 1x 2-patrová Up2 (2) + F (1) + L/SAN (1) = 10
    const b0 = xInLeft + 0.45, b1 = Math.min(b0 + 2.05, zones.xLoadL - 0.85);
    const bx = (b0 + b1) / 2;
    for (let l = 0; l < 3; l++) {
      crewPositions.push({ role: `odpočívající voják (palanda Um jih #${l + 1})`,   floor: 'lower', pose: 'resting', x: bx, y: yCaseMidLow - 0.55, zOff: zBunkBase + 0.56 * l, facing: 0 });
      crewPositions.push({ role: `odpočívající voják (palanda Um sever #${l + 1})`, floor: 'lower', pose: 'resting', x: bx, y: yCaseMidLow + 0.55, zOff: zBunkBase + 0.56 * l, facing: Math.PI });
    }
    const up0 = zones.cmdMinX + 0.20, up1 = Math.min(zones.xDivSVT - 0.20, up0 + 1.94);
    const ux = (up0 + up1) / 2;
    for (let l = 0; l < 2; l++) {
      crewPositions.push({ role: `odpočívající poddůstojník (palanda Up #${l + 1})`, floor: 'lower', pose: 'resting', x: ux, y: yFrontSafeLow - 0.56, zOff: zBunkBase + 0.62 * l, facing: 0 });
    }
  } else if (hasLeft) {
    // Levostranný (8 dolní): 3-patrová Um8 jih (3) + 2-patrová Um8 sever (2) + WC v L/SAN (1) + Tz+R (1) + umývárna (1) = 8
    const b0 = xInLeft + 0.45, b1 = Math.min(b0 + 2.05, zones.xLoadL - 0.85);
    const bx = (b0 + b1) / 2;
    for (let l = 0; l < 3; l++) {
      crewPositions.push({ role: `odpočívající voják (palanda Um jih #${l + 1})`, floor: 'lower', pose: 'resting', x: bx, y: yCaseMidLow - 0.55, zOff: zBunkBase + 0.56 * l, facing: 0 });
    }
    for (let l = 0; l < 2; l++) {
      crewPositions.push({ role: `odpočívající voják (palanda Um sever #${l + 1})`, floor: 'lower', pose: 'resting', x: bx, y: yCaseMidLow + 0.55, zOff: zBunkBase + 0.62 * l, facing: Math.PI });
    }
    crewPositions.push({ role: 'voják na WC (L/SAN)', floor: 'lower', pose: 'sitting_wc', x: zones.cMinX + 0.58, y: yRearSafeLow + 0.72, facing: -Math.PI / 2 });
  } else {
    // Pravostranný (7 dolní + 9 horní = 16): 3-patrová Up2 (3) + 2-patrová Tz+R (2) + F (1) + umývárna (1) = 7
    const up0 = zones.cmdMinX + 0.25, up1 = Math.min(zones.xDivSVT - 0.25, up0 + 1.94);
    const ux = (up0 + up1) / 2;
    for (let l = 0; l < 3; l++) {
      crewPositions.push({ role: `odpočívající voják (palanda Up #${l + 1})`, floor: 'lower', pose: 'resting', x: ux, y: yFrontSafeLow - 0.56, zOff: zBunkBase + 0.56 * l, facing: 0 });
    }
    const tx = (zones.xDivSVT + zones.cMaxX) / 2;
    for (let l = 0; l < 2; l++) {
      crewPositions.push({ role: `odpočívající poddůstojník (palanda Tz #${l + 1})`, floor: 'lower', pose: 'resting', x: tx, y: yFrontSafeLow - 0.56, zOff: zBunkBase + 0.62 * l, facing: 0 });
    }
  }

  const wEars = xRightEar - xLeftEar;
  const wBody = xRightFlank - xLeftFlank;
  const wInt  = xInRight - xInLeft;
  const dTotal = -yRearOut;
  const dInt   = yFrontIn - yRearIn;

  const layoutLabel = layout === 'oboustranny' ? 'oboustranný' : (layout === 'pravostranny' ? 'jednostranný pravý' : 'jednostranný levý');
  const bellLabel = zvony === '2z' ? '2× zvon AJ/N' : (zvony === '1z1k' ? 'zvon AJ/N + kopule JA/M' : '2× zvon + kopule JA/M');
  const name = `TO — Samostatný pěchotní srub (${layoutLabel} · odolnost ${odolnost})`;

  return {
    id: 'to-pechotni-srub',
    engine: 'to-srub',
    layout, odolnost, zvony, hasLeft, hasRight, gradeInfo: g, bellLabel, layoutLabel,
    name, scaleDenom, mmPerM,
    opts: { mode, scaleDenom, layout, odolnost, zvony, provedeni: odolnost, podlazi, details, equipment, lego: !!rawOpts.lego },
    dimsM: {
      wEars, wBody, wInt, dTotal, dInt,
      tFront, tSide: tFlank, tRear, hFloor, hInt, hRoof, hKorpus, hTotal, rRoof,
      zBaseBot, zLowerBot, zLowerTop, zCut, tBase, tLower, tSlabLow, hLower,
      doorOuterW, doorOuterH, doorOuterSillZ, overhangW, ditchW, ditchRim, ditchDepth, rovnanina,
    },
    dimsMm: {
      wEars: +(wEars * mmPerM).toFixed(1), wBody: +(wBody * mmPerM).toFixed(1), wInt: +(wInt * mmPerM).toFixed(1),
      dTotal: +(dTotal * mmPerM).toFixed(1), dInt: +(dInt * mmPerM).toFixed(1),
      tFront: +(tFront * mmPerM).toFixed(1), tSide: +(tFlank * mmPerM).toFixed(1), tRear: +(tRear * mmPerM).toFixed(1),
      hFloor: +(hFloor * mmPerM).toFixed(1), hInt: +(hInt * mmPerM).toFixed(1), hRoof: +(hRoof * mmPerM).toFixed(1),
      hKorpus: +(hKorpus * mmPerM).toFixed(1), hTotal: +(hTotal * mmPerM).toFixed(1),
      zBaseBot: +(zBaseBot * mmPerM).toFixed(1), zLowerBot: +(zLowerBot * mmPerM).toFixed(1),
      zLowerTop: +(zLowerTop * mmPerM).toFixed(1), zCut: +(zCut * mmPerM).toFixed(1),
      doorOuterW: +(doorOuterW * mmPerM).toFixed(1), doorOuterH: +(doorOuterH * mmPerM).toFixed(1),
    },
    coords: {
      xLeftFlank, xLeftEar, xRightFlank, xRightEar, xInLeft, xInRight,
      yFrontOut, yFrontIn, yCorrN, yCorrS, yCaseN, yEarBevel, yEarBack, yFlankRear, yRearOut, yRearIn, doorX, rearEmbrX,
    },
    interiorPlan,
    rawOuter, cornerRadii, outerRing, roomPolyCCW, embrasures, bells, pins,
    crew: { count: crewPositions.length, positions: crewPositions },
    warnings: [], doorsRecommended: false,
    variant: { id: `${layout === 'oboustranny' ? 'Oboustr.' : (layout === 'pravostranny' ? 'Pravostr.' : 'Levostr.')}-${odolnost}`, angleDeg: 180 },
  };
}

/**
 * Watertight cantilevered overhang (krakorec) over an active flanking firing wall,
 * with sloped soffit, 45° top bevel, and tapered end returns.
 */
export function addKrakorecOverhang(concreteMb, xWall, sideSign, y1, y2, zKorpus, zTop, projW) {
  const xIn  = xWall - sideSign * 0.14;
  const xOut = xWall + sideSign * projW;
  const zSoffitBot = zKorpus + 0.04;
  const zSoffitTop = Math.min(zTop - 0.42, zKorpus + Math.min(projW * 0.72, 0.90));
  const zTopChamfer = zTop - 0.20;
  const xTopIn = xOut - sideSign * 0.22;

  const prof = sideSign > 0
    ? [[xIn, zTop], [xTopIn, zTop], [xOut, zTopChamfer], [xOut, zSoffitTop], [xWall, zSoffitBot], [xIn, zSoffitBot]]
    : [[xIn, zSoffitBot], [xWall, zSoffitBot], [xOut, zSoffitTop], [xOut, zTopChamfer], [xTopIn, zTop], [xIn, zTop]];

  const yMin = Math.min(y1, y2), yMax = Math.max(y1, y2);
  const taper = Math.min(0.45, (yMax - yMin) * 0.10);
  const n = prof.length;
  const mapEnd = (y, isEnd) => prof.map(([x, z]) => {
    const t = isEnd ? (Math.abs(x - xIn) > 0.25 ? taper : 0) : 0;
    const yy = y === yMin ? y + t : y - t;
    return concreteMb.addVertex(x, yy, z);
  });
  const ringA = mapEnd(yMin, true);
  const ringB = mapEnd(yMax, true);

  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    concreteMb.addQuadIdx(ringA[i], ringA[j], ringB[j], ringB[i]);
  }
  for (let i = 1; i < n - 1; i++) {
    concreteMb.addTri(ringA[0], ringA[i + 1], ringA[i]);
    concreteMb.addTri(ringB[0], ringB[i], ringB[i + 1]);
  }
}

/**
 * Watertight recessed concrete diamond ditch (diamantový příkop) directly under an active flank firing wall,
 * with continuous L/U-shaped retaining wall, 45° outer-rear chamfer, and optional open front into the ear.
 */
export function addDiamondDitch(concreteMb, xWall, sideSign, y1, y2, zFloor, zRim, ditchW, opts = {}) {
  const yMin = Math.min(y1, y2), yMax = Math.max(y1, y2);
  const lipT = opts.lipT || 0.44;
  const ch = opts.chamfer != null ? opts.chamfer : 0.32;
  const xIn = xWall - sideSign * 0.08;
  const xOut = xWall + sideSign * ditchW;
  const xOutIn = xOut - sideSign * lipT;
  const zFloorTop = zFloor + 0.16;

  const addPrism = (ptsXY, za, zb) => {
    const ring = ensureCCW(ptsXY);
    concreteMb.addHorizontalCap(ring, [], za, false);
    concreteMb.addHorizontalCap(ring, [], zb, true);
    for (let i = 0; i < ring.length; i++) concreteMb.addVerticalWall(ring[i], ring[(i + 1) % ring.length], za, zb);
  };

  // Ditch floor slab (with 45° outer-rear chamfer at yMin)
  if (!opts.skipFloor) {
    addPrism([
      [xIn, yMin],
      [xOut - sideSign * ch, yMin],
      [xOut, yMin + ch],
      [xOut, yMax],
      [xIn, yMax],
    ], zFloor, zFloorTop);
  }

  // Continuous L-shaped outer + rear retaining wall (with 45° outer-rear chamfer)
  const zWallBot = opts.skipFloor ? zFloor : (zFloorTop - 0.02);
  if (zRim > zWallBot + 0.02) {
    addPrism([
      [xIn + sideSign * 0.01, yMin],
      [xOut - sideSign * ch, yMin],
      [xOut, yMin + ch],
      [xOut, yMax],
      [xOutIn, yMax],
      [xOutIn, yMin + lipT],
      [xIn + sideSign * 0.01, yMin + lipT],
    ], zWallBot, zRim);

    if (!opts.noFrontLip) {
      const xA = Math.min(xIn + sideSign * 0.02, xOutIn - sideSign * 0.01);
      const xB = Math.max(xIn + sideSign * 0.02, xOutIn - sideSign * 0.01);
      concreteMb.addBox(xA, yMax - lipT, zWallBot, xB, yMax - 0.006, zRim - 0.006);
    }
  }
}

function getTOSrubFiringArcs(spec) {
  return (spec.embrasures || []).map(em => makeFiringArc(em.inXY, em.fireDir, 30, em.z - 0.55, 0.30));
}

/**
 * Watertight contour-hugging stone & earth glacis (zához / kamenná rovnanina) banking the blind
 * enemy-facing front wall (+Y) and (on one-sided casemates) the blind non-firing flank — per N-S 82 Březinka
 * and T-S 20 archival sections! Seamlessly meets `parts.grass` when both are enabled, 0.000 mm³ overlap!
 */
function buildFrontalGlacisMound(spec) {
  const { xLeftEar, xRightEar, xLeftFlank, xRightFlank, yFrontOut, yRearOut } = spec.coords;
  const { hTotal, rRoof, zCut } = spec.dimsM;
  const { details } = spec.opts;
  const outer = ensureCCW(spec.outerRing);
  const zGround = zCut;
  const zWallTop = hTotal - rRoof;
  const hasRoofTurf = Boolean(details.grassMound);
  const zTurfSeam = hTotal + 0.22;
  const firingArcs = getTOSrubFiringArcs(spec);

  // Choose banked perimeter chain matching layout:
  //   - oboustranny:  full blind front wall (+Y) + front shoulders of both ears
  //   - pravostranny: right ear front -> blind front wall (+Y) -> blind left flank (-X)
  //   - levostranny:  blind right flank (+X) -> blind front wall (+Y) -> left ear front
  const startPt = spec.hasRight
    ? [xRightEar - 0.85, yFrontOut + 0.6]
    : [xRightFlank + 0.6, yRearOut + 1.4];
  const endPt = spec.hasLeft
    ? [xLeftEar + 0.85, yFrontOut + 0.6]
    : [xLeftFlank - 0.6, yRearOut + 1.4];
  const chain = extractContourChain(outer, startPt, endPt);

  const mound = new MeshBuilder(1e-5);
  const useTex = Boolean(details.moundTexture && !spec.opts.lego);
  const dst = useTex ? new MeshBuilder(1e-5) : mound;
  const { seamChain } = addContourEmbankmentLobe(dst, {
    chainPts: chain,
    outerPolyCCW: outer,
    zGround, zWallTop, zDeck: hTotal, rRoof, hasRoofTurf, zTurfSeam,
    runM: 4.10,
    firingArcs,
    maxStepM: 0.65,
    wallEps: 0.024,
    hugFillet: true,
    seamReachM: 0.13,
    filletMaskFn: ([x, y]) => {
      // Hug roof fillet cleanly along the main front wall & blind flank; ease off near exposed firing ear tips
      if (spec.hasLeft && x < xLeftFlank + 0.25) return 0.0;
      if (spec.hasRight && x > xRightFlank - 0.25) return 0.0;
      if (y < yRearOut + 2.0) return 0.0;
      return 1.0;
    },
  });
  const seamChains = seamChain.length >= 2 ? [seamChain] : null;
  if (useTex) {
    const texMb = applyTurfTextureToMesh(dst, {
      zLockBottom: zGround, ampM: 0.085, noiseScaleM: 2.0, maxEdgeM: 0.72, subdivRounds: 2,
      concretePolyCCW: outer, seamChains: hasRoofTurf ? seamChains : null,
      firingArcs, positiveOnly: true,
    });
    mound.mergeFrom(texMb, 1.0);
  }
  return { mound, seamChains };
}

/**
 * Vertical wall with 0, 1, or multiple rectangular openings — zero T-junctions on top/bottom edges!
 */
export function addWallWithMultiOpenings(mb, a, b, zBot, zTop, ops) {
  if (!ops || ops.length === 0) {
    mb.addVerticalWall(a, b, zBot, zTop);
    return;
  }
  if (ops.length === 1) {
    mb.addVerticalWallWithOpenings(a, b, zBot, zTop, ops);
    return;
  }
  const outer2D = [[0, zBot], [1, zBot], [1, zTop], [0, zTop]];
  const holes = ops.map(op => ensureCW([
    [op.u0, op.z0],
    [op.u1, op.z0],
    [op.u1, op.z1],
    [op.u0, op.z1],
  ]));
  const { points, triangles } = triangulatePolygon(outer2D, holes);
  const vIdx = points.map(([u, z]) => mb.addVertex(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, z));
  for (const [i0, i1, i2] of triangles) mb.addTri(vIdx[i0], vIdx[i1], vIdx[i2]);
}

export function buildTOSrubModel(spec, csg = null) {
  const { mmPerM, hasLeft, hasRight, embrasures, bells, pins, crew, interiorPlan } = spec;
  const { hFloor, hKorpus, hTotal, rRoof, tRear, doorOuterW, doorOuterH, doorOuterSillZ, overhangW, ditchW,
          zBaseBot, zLowerBot, zLowerTop, zCut, hLower, tSlabLow } = spec.dimsM;
  const { xLeftFlank, xRightFlank, xInLeft, xInRight, yFrontOut, yFrontIn, yCorrN, yCorrS, yCaseN, yRearOut, yRearIn, yEarBack, yFlankRear, doorX } = spec.coords;
  const { details } = spec.opts;
  const equipment = spec.opts.lego ? {} : spec.opts.equipment;
  const podlazi = spec.opts.podlazi || 'vse';

  const outer = ensureCCW(spec.outerRing);
  const parts = {};
  const { stairSpec, zones } = interiorPlan;

  // Exact rectangular stair opening in inter-floor slab matching the 2-flight 180° stairwell bay!
  const stairHoleCW = ensureCW([
    [stairSpec.x0, stairSpec.y0],
    [stairSpec.x1, stairSpec.y0],
    [stairSpec.x1, stairSpec.y1],
    [stairSpec.x0, stairSpec.y1],
  ]);

  const zSplit = zLowerTop - tSlabLow; // -0,50 m: top of 1st (lower) floor = flat underside of 2nd (upper) floor slab!
  const removableArmor = Boolean(details.removableArmor);

  const addEntranceApron = (concreteMb, metalMb, zApronBot = zCut) => {
    const zB = Math.min(zApronBot, zCut);
    const nSteps = 4;
    const stepD = 0.34;
    const stepW = 2.10;
    const zStepBase = zCut;
    const dz = (doorOuterSillZ + 0.02 - zStepBase) / nSteps;
    if (zB < zStepBase - 0.01) {
      // Solid subterranean foundation plinth under entrance steps down to zBaseBot (zero overhang)
      concreteMb.addBox(doorX - stepW * 0.5, yRearOut - nSteps * stepD, zB, doorX + stepW * 0.5, yRearOut + 0.04, zStepBase + 0.02);
    }
    for (let s = 0; s < nSteps; s++) {
      const y0 = yRearOut - (nSteps - s) * stepD;
      const y1 = yRearOut + 0.04;
      const z0 = s === 0 ? zStepBase : (zStepBase + s * dz - 0.01);
      const z1 = zStepBase + (s + 1) * dz;
      const wHalf = stepW * 0.5 - s * 0.04;
      concreteMb.addBox(doorX - wHalf, y0, z0, doorX + wHalf, y1, z1);
    }
    // Protective concrete wing wall (ušní zídka) on exposed side of entrance with sloped top
    const wx0 = doorX + 1.04, wx1 = doorX + 1.44;
    const wy0 = yRearOut - nSteps * stepD + 0.02, wy1 = yRearOut + 0.06;
    const wzTop = doorOuterSillZ + 1.25;
    concreteMb.addBox(wx0, wy0 + 0.25, zB, wx1, wy1, wzTop);
    concreteMb.addBox(wx0, wy0, zB, wx1, wy0 + 0.28, wzTop - 0.28);
    if (details.periscopes && metalMb) {
      metalMb.addCylinder(doorX - 1.50, yRearOut - 0.04, 0.14, hKorpus - 0.45, hKorpus - 0.15, 10);
    }
  };

  // Cylindrical concrete bell shaft chamber (válcovitý prostor pod zvonem) in upper floor with -Y doorway + steel ladder
  const addBellShaftChambers = (concreteMb, metalMb) => {
    const segs = 16;
    // Arc from -40 deg to +220 deg (leaving -140..-40 deg open facing -Y toward corridor!)
    const a0 = (-40 * Math.PI) / 180;
    const a1 = (220 * Math.PI) / 180;
    for (const b of bells) {
      const rIn = (b.rInner || 0.68) + 0.04;
      const rOut = rIn + 0.26;
      const pts = [];
      for (let k = 0; k <= segs; k++) {
        const a = a0 + (a1 - a0) * (k / segs);
        pts.push([b.x + rOut * Math.cos(a), b.y + rOut * Math.sin(a)]);
      }
      for (let k = segs; k >= 0; k--) {
        const a = a0 + (a1 - a0) * (k / segs);
        pts.push([b.x + rIn * Math.cos(a), b.y + rIn * Math.sin(a)]);
      }
      const ring = ensureCCW(pts);
      concreteMb.addHorizontalCap(ring, [], hFloor, false);
      concreteMb.addHorizontalCap(ring, [], hKorpus, true);
      for (let i = 0; i < ring.length; i++) {
        concreteMb.addVerticalWall(ring[i], ring[(i + 1) % ring.length], hFloor, hKorpus);
      }
      // Steel climbing ladder inside the cylindrical bell well (on the +Y inner wall)
      if (metalMb) {
        const ly = b.y + rIn - 0.12;
        for (const sx of [-0.16, +0.16]) {
          metalMb.addCylinder(b.x + sx, ly, 0.025, hFloor + 0.04, hKorpus - 0.05, 8);
        }
        for (let rz = hFloor + 0.35; rz < hKorpus - 0.15; rz += 0.32) {
          metalMb.addBox(b.x - 0.16, ly - 0.02, rz, b.x + 0.16, ly + 0.02, rz + 0.04);
        }
      }
    }
  };

  const addRoofVents = (metalMb) => {
    if (!details.periscopes) return;
    const ventX = hasLeft && hasRight ? [-2.40, +2.40] : [doorX];
    const ventH = (spec.opts.lego && details.grassMound)
      ? Math.max(0.34, (LEGO_PLATE_MIN_H + 1.0) / mmPerM)
      : 0.34;
    for (const vx of ventX) {
      metalMb.addCylinder(vx, yRearIn + 0.95, 0.16, hTotal - 0.24, hTotal + ventH, 12);
      metalMb.addFrustum(vx, yRearIn + 0.95, 0.28, 0.10, hTotal + ventH - 0.04, hTotal + ventH + 0.12, 12);
    }
  };

  const bellObs = bells.map(b => ({ x: b.x, y: b.y, r: (b.rOuter || 1.03) + 0.35 }));
  const addRoofBellsAndVents = (concreteMb, metalMb, pancirMb = null, zLedge = null, zDeck = hTotal) => {
    const clearM = 0.28 / Math.max(1, mmPerM);
    for (const b of bells) {
      const rp = computeBellRampParams(b, spec.rawOuter, rRoof, { obstacles: bellObs, cornerRadii: spec.cornerRadii });
      if (pancirMb && zLedge != null) {
        addBellConcreteTopology(concreteMb, b.x, b.y, hTotal, {
          ...rp, zDeck, socketHoleR: (b.rOuter || 1.03) + clearM,
          grassPoly: spec.rawOuter, grassInset: 0.14, grassRise: 0.24,
        });
        addArmoredBellOrCupola(pancirMb, null, b.x, b.y, hTotal, {
          ...rp, fireAngleRad: b.fireAngleRad, slitAngles: b.slitAngles,
          buriedSkirtZ: zLedge + 0.015,
        });
      } else {
        addArmoredBellOrCupola(metalMb, concreteMb, b.x, b.y, hTotal, {
          ...rp, zDeck, fireAngleRad: b.fireAngleRad, slitAngles: b.slitAngles,
        });
      }
    }
    addRoofVents(metalMb);
  };

  const roofGrassCutouts = () => {
    const clearM = 0.25 / Math.max(1, mmPerM);
    const { grassCuts, csgCuts, earDiscs } = buildBellRoofCutouts(bells, spec.rawOuter, rRoof, mmPerM, [], { lego: Boolean(spec.opts.lego) });
    if (details.periscopes) {
      const ventX = hasLeft && hasRight ? [-2.40, +2.40] : [doorX];
      for (const vx of ventX) {
        const vc = { x: vx, y: yRearIn + 0.95, r: 0.30 + clearM };
        grassCuts.push(vc);
        csgCuts.push(vc);
      }
    }
    return { grassCuts, csgCuts, earDiscs };
  };
  const roofLegoOptsFor = (studCuts) => (
    spec.opts.lego
      ? { lego: true, mmPerM, studPts: computeRoofLegoStuds(spec.rawOuter, spec.cornerRadii, rRoof, 0.14, 2, mmPerM, studCuts) }
      : null
  );

  const addOverhangs = (concreteMb) => {
    if (hasLeft)  addKrakorecOverhang(concreteMb, xLeftFlank,  -1, yEarBack - 0.08, yFlankRear + 0.08, hKorpus, hTotal, overhangW);
    if (hasRight) addKrakorecOverhang(concreteMb, xRightFlank, +1, yEarBack - 0.08, yFlankRear + 0.08, hKorpus, hTotal, overhangW);
  };

  const addDitches = (concreteMb, zRimOverride = null, ditchOpts = {}) => {
    const zFloor = ditchOpts.zFloorOverride != null
      ? ditchOpts.zFloorOverride
      : (spec.opts.mode === 'exterior' ? spec.dimsM.zCut - 0.12 : spec.dimsM.zLowerBot);
    const zRim = zRimOverride != null ? zRimOverride : spec.dimsM.ditchRim;
    const opts = { noFrontLip: true, ...ditchOpts };
    if (hasLeft)  addDiamondDitch(concreteMb, xLeftFlank,  -1, yEarBack - 0.10, yFlankRear + 0.10, zFloor, zRim, ditchW, opts);
    if (hasRight) addDiamondDitch(concreteMb, xRightFlank, +1, yEarBack - 0.10, yFlankRear + 0.10, zFloor, zRim, ditchW, opts);
  };

  const addUpperInteriorWalls = (concreteMb, metalMb) => {
    for (const w of interiorPlan.upperWalls) addInteriorWallWithDoors(concreteMb, metalMb, w, hFloor, hKorpus, mmPerM);
    if (metalMb) {
      metalMb.addBox(stairSpec.x0 + 0.04, stairSpec.y0 - 0.06, hFloor, stairSpec.x0 + (stairSpec.x1 - stairSpec.x0) * 0.48, stairSpec.y0, hFloor + 0.90);
    }
  };

  const addLowerInteriorWallsAndStairs = (concreteMb, metalMb) => {
    for (const w of interiorPlan.lowerWalls) addInteriorWallWithDoors(concreteMb, metalMb, w, zLowerBot, zSplit, mmPerM);
    // Authentic two-flight 180° staircase climbing from zLowerBot (-2,90) up to zSplit (-0,50) — zero protrusion above zSplit!
    addTwoFlightStaircase(concreteMb, metalMb, stairSpec.x0, stairSpec.y0, stairSpec.x1, stairSpec.y1, zLowerBot, zSplit - 0.02, { stepsPerFlight: 6 });
  };

  const yFrontSafe = yFrontIn - 0.12;
  const yRearSafe  = yRearIn  + 0.12;

  // Upper floor equipment placed strictly inside each room!
  const addUpperEquipment = (eqMetal, eqWood, eqCrew) => {
    const zF = hFloor - 0.01;
    if (equipment.tables) {
      for (const em of embrasures) {
        if (em.kind === 'L1') addCannonL1(eqMetal, eqWood, em.inXY, em.fireDir, hFloor, em.z);
        else if (em.kind === 'TK') addTwinMG(eqMetal, eqWood, em.inXY, em.fireDir, hFloor, em.z);
        else eqWood.addBox(em.inXY[0] - 0.38, em.inXY[1] + 0.08, hFloor + 0.84, em.inXY[0] + 0.38, em.inXY[1] + 0.52, hFloor + 0.92);
      }
      const svMid = (zones.cmdMinX + zones.xDivSVT) / 2;
      const svHalf = Math.min(0.62, (zones.xDivSVT - zones.cmdMinX) * 0.32);
      eqWood.addBox(svMid - svHalf, yFrontSafe - 0.72, zF, svMid + svHalf, yFrontSafe - 0.14, zF + 0.78);
      eqMetal.addBox(svMid - svHalf * 0.75, yFrontSafe - 0.62, zF + 0.78, svMid + svHalf * 0.75, yFrontSafe - 0.24, zF + 1.08);
      if (zones.hasSeparateT) {
        const tMid = (zones.xDivSVT + zones.cMaxX) / 2;
        const tHalf = Math.min(0.42, (zones.cMaxX - zones.xDivSVT) * 0.30);
        eqWood.addBox(tMid - tHalf, yFrontSafe - 0.65, zF, tMid + tHalf, yFrontSafe - 0.15, zF + 0.74);
      }
    }
    if (equipment.crates) {
      if (hasLeft) {
        const m0 = xInLeft + 0.35, m1 = Math.min(xInLeft + 1.45, zones.xLoadL - 0.85);
        if (m1 > m0 + 0.35) {
          for (let l = 0; l < 2; l++) {
            eqWood.addBox(m0, yFrontSafe - 0.85, zF + 0.44 * l, m1, yFrontSafe - 0.14, zF + 0.36 + 0.44 * l);
          }
        }
      }
      if (hasRight) {
        const w0 = zones.xLoadR + 0.65, w1 = Math.min(w0 + 0.75, xInRight - 1.35);
        if (w1 > w0 + 0.30) {
          eqWood.addBox(w0, yFrontSafe - 0.80, zF, w1, yFrontSafe - 0.16, zF + 0.86);
        }
        if (equipment.tables || equipment.crates || equipment.crew) {
          addTOWCUnit(eqWood, eqMetal, xInRight - 0.56, yFrontIn - 0.72, hFloor, -Math.PI / 2);
        }
      }
    }
    if (equipment.crew && eqCrew) {
      for (const cp of crew.positions) {
        if (cp.floor !== 'lower') addSoldier1938(eqCrew, cp.x, cp.y, cp.facing, hFloor, cp.pose);
      }
    }
  };

  // Lower floor equipment placed strictly inside each room (zero collisions with 1,00 m walls or corridor!)
  const addLowerEquipment = (eqMetal, eqWood, eqCrew) => {
    const zF = zLowerBot + 0.02;
    const yCaseMid = (yCaseN + yRearIn) / 2;

    if (equipment.tables) {
      if (hasRight) {
        const a0 = zones.xLoadR + 0.85, a1 = xInRight - 0.55;
        if (a1 - a0 > 1.20) {
          eqMetal.addBox(a0, yFrontSafe - 1.15, zF, a1 - 0.40, yFrontSafe - 0.20, zF + 1.05);
          eqMetal.addCylinder((a0 + a1 - 0.40) / 2, yFrontSafe - 0.68, 0.30, zF + 1.02, zF + 1.56, 12);
        }
        const f0 = zones.xLoadR + 0.90, f1 = xInRight - 0.60;
        for (let i = 0; i < 3; i++) {
          const fx = f0 + 0.48 + i * 0.78;
          if (fx + 0.35 < f1) eqMetal.addCylinder(fx, yCaseN - 0.65, 0.30, zF, zF + 1.38, 14);
        }
        eqMetal.addCylinder(xInRight - 0.85, yRearSafe + 0.65, 0.38, zF - 0.02, zF + 0.72, 14);
      } else {
        const agMid = (zones.cmdMinX + zones.cMaxX) / 2;
        eqMetal.addBox(agMid - 0.65, yFrontSafe - 1.05, zF, agMid + 0.65, yFrontSafe - 0.25, zF + 0.98);
        eqMetal.addCylinder(zones.eMinX + 0.55, yRearSafe + 0.65, 0.34, zF, zF + 1.25, 14);
      }
    }
    if (equipment.tables || equipment.crates || equipment.crew) {
      if (hasLeft && hasRight) {
        const b0 = xInLeft + 0.45, b1 = Math.min(b0 + 2.05, zones.xLoadL - 0.85);
        const bx = (b0 + b1) / 2;
        addTOBunkBed(eqWood, bx, yCaseMid - 0.55, zLowerBot, { tiers: 3, len: 1.94, w: 0.80, stepZ: 0.56, facing: 0 });
        addTOBunkBed(eqWood, bx, yCaseMid + 0.55, zLowerBot, { tiers: 3, len: 1.94, w: 0.80, stepZ: 0.56, facing: Math.PI });
        const up0 = zones.cmdMinX + 0.20, up1 = Math.min(zones.xDivSVT - 0.20, up0 + 1.94);
        addTOBunkBed(eqWood, (up0 + up1) / 2, yFrontSafe - 0.56, zLowerBot, { tiers: 2, len: 1.88, w: 0.80, stepZ: 0.62, facing: 0 });
      } else if (hasLeft) {
        const b0 = xInLeft + 0.45, b1 = Math.min(b0 + 2.05, zones.xLoadL - 0.85);
        const bx = (b0 + b1) / 2;
        addTOBunkBed(eqWood, bx, yCaseMid - 0.55, zLowerBot, { tiers: 3, len: 1.94, w: 0.80, stepZ: 0.56, facing: 0 });
        addTOBunkBed(eqWood, bx, yCaseMid + 0.55, zLowerBot, { tiers: 2, len: 1.94, w: 0.80, stepZ: 0.62, facing: Math.PI });
        addTOWCUnit(eqWood, eqMetal, zones.cMinX + 0.58, yRearSafe + 0.72, zLowerBot, -Math.PI / 2);
      } else {
        const up0 = zones.cmdMinX + 0.25, up1 = Math.min(zones.xDivSVT - 0.25, up0 + 1.94);
        addTOBunkBed(eqWood, (up0 + up1) / 2, yFrontSafe - 0.56, zLowerBot, { tiers: 3, len: 1.94, w: 0.80, stepZ: 0.56, facing: 0 });
        const tx = (zones.xDivSVT + zones.cMaxX) / 2;
        addTOBunkBed(eqWood, tx, yFrontSafe - 0.56, zLowerBot, { tiers: 2, len: 1.84, w: 0.80, stepZ: 0.62, facing: 0 });
      }
      const washX = zones.sideBayX !== null ? zones.sideBayX : ((zones.sasMinX + zones.sasMaxX) / 2);
      addTOWashroomUnit(eqWood, eqMetal, washX, yRearSafe + 1.05, zLowerBot, -Math.PI / 2, 0.78);
    }
    if (equipment.crates) {
      const emid = (zones.eMinX + zones.eMaxX) / 2;
      const smid = (zones.sasMinX + zones.sasMaxX) / 2;
      eqWood.addBox(emid - 0.38, yRearSafe + 0.30, zF, emid + 0.38, yRearSafe + 1.45, zF + 0.88);
      eqWood.addBox(smid - 0.36, yRearSafe + 0.30, zF, smid + 0.36, yRearSafe + 1.45, zF + 0.92);
    }
    if (equipment.crew && eqCrew) {
      for (const cp of crew.positions) {
        if (cp.floor === 'lower') addSoldier1938(eqCrew, cp.x, cp.y, cp.facing, zLowerBot + (cp.zOff || 0), cp.pose);
      }
    }
  };

  const holeRoom = ensureCW(spec.roomPolyCCW);
  const lowerRimLegoPts = spec.opts.lego ? computeLegoRimPoints(outer, [holeRoom], mmPerM) : [];

  // ---- PART 1: 1. DOLNÍ (SPODNÍ) PATRO (zBaseBot .. zSplit, otevřené nahoře s čepy / LEGO) ----
  const buildLowerPart = () => {
    const korpC = new MeshBuilder(1e-5);
    const korpM = new MeshBuilder(1e-5);
    addGenericBottomStamp(korpC, outer, `TO Srub ${spec.odolnost}`, mmPerM, {
      centerX: (xLeftFlank + xRightFlank) / 2, centerY: (yFrontOut + yRearOut) / 2,
      maxWidthM: Math.min(8.5, spec.dimsM.wBody * 0.55), maxHeightM: 2.20, zBase: zBaseBot,
    });
    addLegoFloorTop(korpC, ensureCCW(spec.roomPolyCCW), [], zLowerBot, spec.opts.lego, spec.mmPerM);
    for (let i = 0; i < outer.length; i++) addWallWithMultiOpenings(korpC, outer[i], outer[(i + 1) % outer.length], zBaseBot, zSplit, []);
    for (let i = 0; i < holeRoom.length; i++) addWallWithMultiOpenings(korpC, holeRoom[i], holeRoom[(i + 1) % holeRoom.length], zLowerBot, zSplit, []);
    if (lowerRimLegoPts.length > 0) {
      addLegoStudCap(korpC, outer, [holeRoom], zSplit, lowerRimLegoPts, mmPerM);
    } else {
      korpC.addHorizontalCap(outer, [holeRoom], zSplit, true);
      if (details.roofPins) {
        for (const pp of pins.list) korpC.addFrustum(pp.x, pp.y, pins.r, pins.r * 0.84, zSplit - 0.02, zSplit + pins.h, 12);
      }
    }
    addLowerInteriorWallsAndStairs(korpC, korpM);
    addDitches(korpC, zSplit);

    const eqMetal = new MeshBuilder(1e-5), eqWood = new MeshBuilder(1e-5), eqCrew = new MeshBuilder(1e-5);
    addLowerEquipment(eqMetal, eqWood, eqCrew);

    const bare = mergeAll([korpC, korpM]);
    const full = mergeAll([korpC, korpM, eqMetal, eqWood, eqCrew]);
    const eqOnly = mergeAll([eqMetal, eqWood, eqCrew]);
    const eqSubs = [];
    if (eqWood.faces.length)  eqSubs.push({ key: 'woodFurniture', color: MATERIAL_COLORS.woodFurniture, positionsMm: eqWood.toPositionArray(mmPerM) });
    if (eqMetal.faces.length) eqSubs.push({ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: eqMetal.toPositionArray(mmPerM) });
    if (eqCrew.faces.length)  eqSubs.push({ key: 'crew', color: MATERIAL_COLORS.crew, positionsMm: eqCrew.toPositionArray(mmPerM) });
    return {
      part: {
        label: '1. Dolní patro (strojovna A, filtrovna F, ubikace Um, schodiště)',
        mesh: bare, combinedMesh: full,
        qa: bare.verifyManifold(), combinedQa: full.verifyManifold(),
        submeshes: [
          { key: 'concrete', color: MATERIAL_COLORS.concrete, positionsMm: korpC.toPositionArray(mmPerM) },
          ...(korpM.faces.length ? [{ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: korpM.toPositionArray(mmPerM) }] : []),
        ],
      },
      equipmentPart: eqSubs.length ? { label: 'Technika dolního patra (A, F, Um, Up, C)', mesh: eqOnly, qa: eqOnly.verifyManifold(), submeshes: eqSubs } : null,
    };
  };

  // ---- PART 2: 2. HORNÍ (BOJOVÉ) PATRO VČETNĚ STROPU DOLNÍHO PATRA (zSplit .. hKorpus, plochá základna!) ----
  const buildUpperPart = () => {
    const korpC = new MeshBuilder(1e-5);
    const korpM = new MeshBuilder(1e-5);
    const useSepEmbr = Boolean(details.separateEmbrasures) && isSeparateEmbrasuresScaleAllowed(spec.scaleDenom);
    const embrCol = useSepEmbr ? new EmbrasurePlateCollector(mmPerM) : null;
    const outerOps = new Map(), roomOps = new Map();
    const pushOp = (m, seg, op) => {
      if (!seg) return;
      if (!m.has(seg.idx)) m.set(seg.idx, []);
      m.get(seg.idx).push(op);
    };

    for (let ei = 0; ei < embrasures.length; ei++) {
      const em = embrasures[ei];
      const sOut = findSegmentContaining(outer, em.outXY[0], em.outXY[1], 0.12);
      const sIn  = findSegmentContaining(holeRoom, em.inXY[0], em.inXY[1], 0.12);
      if (!sOut || !sIn) continue;
      const opOut = { u0: sOut.u - (em.concreteOuterW / 2) / sOut.len, u1: sOut.u + (em.concreteOuterW / 2) / sOut.len, z0: em.z - em.concreteOuterH / 2, z1: em.z + em.concreteOuterH / 2 };
      const opIn  = { u0: sIn.u - (em.innerW / 2) / sIn.len, u1: sIn.u + (em.innerW / 2) / sIn.len, z0: em.z - em.innerH / 2, z1: em.z + em.innerH / 2 };
      pushOp(outerOps, sOut, opOut);
      pushOp(roomOps,  sIn,  opIn);
      const rOut = openingRingOnSegment(sOut.a, sOut.b, opOut.u0, opOut.u1, opOut.z0, opOut.z1);
      const rInRaw = openingRingOnSegment(sIn.a, sIn.b, opIn.u0, opIn.u1, opIn.z0, opIn.z1);
      const rIn = [rInRaw[1], rInRaw[0], rInRaw[3], rInRaw[2]];
      const dx = sOut.b[0] - sOut.a[0], dy = sOut.b[1] - sOut.a[1];
      const dirU = [dx / sOut.len, dy / sOut.len], normalIn = [-dy / sOut.len, dx / sOut.len];
      const cXY = [sOut.a[0] + sOut.u * dx, sOut.a[1] + sOut.u * dy];
      const steps = details.embrasureSteps ? em.steps : [em.steps[0], em.steps[em.steps.length - 1]];
      if (embrCol) {
        embrCol.addEmbrasure(korpC, {
          rOut, rInner: rIn, centerXY: cXY, dirU, normalIn, zMid: em.z,
          wallT: em.wallT, innerW: em.innerW, innerH: em.innerH, steps, closedBack: false,
          segMarginM: Math.min(opOut.u0, 1 - opOut.u1) * sOut.len,
          label: em.label || `S${ei + 1}`, attachedToUpper: podlazi === 'vse',
        });
      } else {
        korpC.addSteppedTunnel([rOut, rIn], false);
        addSteppedEmbrasureInsert(korpM, cXY, dirU, normalIn, em.z, em.wallT, steps, em.concreteOuterW - 0.01, em.concreteOuterH - 0.01, false);
      }
    }

    const dOut = findSegmentContaining(outer, doorX, yRearOut, 0.12);
    const dIn  = findSegmentContaining(holeRoom, doorX, yRearIn, 0.12);
    if (dOut && dIn) {
      const opOut = { u0: dOut.u - (doorOuterW / 2) / dOut.len, u1: dOut.u + (doorOuterW / 2) / dOut.len, z0: doorOuterSillZ, z1: doorOuterSillZ + doorOuterH };
      const opIn  = { u0: dIn.u - (doorOuterW / 2) / dIn.len, u1: dIn.u + (doorOuterW / 2) / dIn.len, z0: doorOuterSillZ, z1: doorOuterSillZ + doorOuterH };
      pushOp(outerOps, dOut, opOut);
      pushOp(roomOps,  dIn,  opIn);
      const rOut = openingRingOnSegment(dOut.a, dOut.b, opOut.u0, opOut.u1, opOut.z0, opOut.z1);
      const rInRaw = openingRingOnSegment(dIn.a, dIn.b, opIn.u0, opIn.u1, opIn.z0, opIn.z1);
      korpC.addSteppedTunnel([rOut, [rInRaw[1], rInRaw[0], rInRaw[3], rInRaw[2]]], false);
      korpM.addBox(doorX - doorOuterW / 2 + 0.04, yRearOut + 0.35, doorOuterSillZ + 0.03, doorX + doorOuterW / 2 - 0.04, yRearOut + 0.55, doorOuterSillZ + doorOuterH - 0.03);
    }

    // Flat underside of 2nd floor at zSplit (= ceiling of lower floor + perimeter wall base + pin/LEGO sockets!)
    if (lowerRimLegoPts.length > 0) {
      addLegoSocketCap(korpC, outer, [stairHoleCW], zSplit, lowerRimLegoPts, mmPerM);
    } else if (details.roofPins) {
      const zSock = zSplit + pins.h + pins.clearH;
      const socketRingsCW = [];
      for (const pp of pins.list) {
        const rc = [];
        for (let k = 0; k < 12; k++) {
          const an = (2 * Math.PI * k) / 12;
          rc.push([pp.x + (pins.r + pins.clearR) * Math.cos(an), pp.y + (pins.r + pins.clearR) * Math.sin(an)]);
        }
        socketRingsCW.push(ensureCW(rc));
      }
      korpC.addHorizontalCap(outer, [stairHoleCW, ...socketRingsCW], zSplit, false);
      for (const ring of socketRingsCW) {
        for (let k = 0; k < ring.length; k++) korpC.addVerticalWall(ring[k], ring[(k + 1) % ring.length], zSplit, zSock);
        korpC.addHorizontalCap(ring, [], zSock, false);
      }
    } else {
      korpC.addHorizontalCap(outer, [stairHoleCW], zSplit, false);
    }

    // Outer perimeter walls (zSplit .. hKorpus) + stairwell opening walls (zSplit .. zLowerTop) + upper floor & inner walls!
    for (let i = 0; i < outer.length; i++) addWallWithMultiOpenings(korpC, outer[i], outer[(i + 1) % outer.length], zSplit, hKorpus, outerOps.get(i) || []);
    for (let k = 0; k < stairHoleCW.length; k++) korpC.addVerticalWall(stairHoleCW[k], stairHoleCW[(k + 1) % stairHoleCW.length], zSplit, zLowerTop);
    addLegoFloorTop(korpC, ensureCCW(spec.roomPolyCCW), [stairHoleCW], zLowerTop, spec.opts.lego, spec.mmPerM);
    for (let i = 0; i < holeRoom.length; i++) addWallWithMultiOpenings(korpC, holeRoom[i], holeRoom[(i + 1) % holeRoom.length], zLowerTop, hKorpus, roomOps.get(i) || []);
    const horniRimLegoPts = addKorpusTopRimWithJoints(korpC, outer, [holeRoom], hKorpus, spec.dimsM.hRoof, spec);

    addUpperInteriorWalls(korpC, korpM);
    addBellShaftChambers(korpC, korpM);
    addDitches(korpC, spec.dimsM.ditchRim, { zFloorOverride: zSplit, skipFloor: true });
    addEntranceApron(korpC, korpM, zSplit);

    const eqMetal = new MeshBuilder(1e-5), eqWood = new MeshBuilder(1e-5), eqCrew = new MeshBuilder(1e-5);
    addUpperEquipment(eqMetal, eqWood, eqCrew);

    const bare = mergeAll([korpC, korpM]);
    const full = mergeAll([korpC, korpM, eqMetal, eqWood, eqCrew]);
    const eqOnly = mergeAll([eqMetal, eqWood, eqCrew]);
    const eqSubs = [];
    if (eqWood.faces.length)  eqSubs.push({ key: 'woodFurniture', color: MATERIAL_COLORS.woodFurniture, positionsMm: eqWood.toPositionArray(mmPerM) });
    if (eqMetal.faces.length) eqSubs.push({ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: eqMetal.toPositionArray(mmPerM) });
    if (eqCrew.faces.length)  eqSubs.push({ key: 'crew', color: MATERIAL_COLORS.crew, positionsMm: eqCrew.toPositionArray(mmPerM) });
    return {
      horniRimLegoPts,
      part: {
        label: '2. Horní bojové patro (vč. stropu dolního patra, SAS, SV, střelecké místnosti)',
        mesh: bare, combinedMesh: full,
        qa: bare.verifyManifold(), combinedQa: full.verifyManifold(),
        submeshes: [
          { key: 'concrete', color: MATERIAL_COLORS.concrete, positionsMm: korpC.toPositionArray(mmPerM) },
          ...(korpM.faces.length ? [{ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: korpM.toPositionArray(mmPerM) }] : []),
        ],
      },
      equipmentPart: eqSubs.length ? { label: 'Výzbroj bojového patra', mesh: eqOnly, qa: eqOnly.verifyManifold(), submeshes: eqSubs } : null,
      embrasuresPart: embrCol ? embrCol.buildPart() : null,
    };
  };

  // ---- PART 3: 3. STROPNICE SE ŠACHTAMI ZVONŮ (hKorpus .. hTotal) + volitelně oddělávací pancíře ----
  const buildRoofParts = (horniRimLegoPts) => {
    const { grassCuts, csgCuts, earDiscs } = roofGrassCutouts();
    const roofLegoOpts = roofLegoOptsFor(csgCuts);
    const roofC = new MeshBuilder(1e-5);
    const roofM = new MeshBuilder(1e-5);
    const pancirM = removableArmor ? new MeshBuilder(1e-5) : null;
    const zFillet = hTotal - rRoof;
    const clearM = 0.28 / Math.max(1, mmPerM);
    const holeCircles = removableArmor ? bells.map(b => ({ x: b.x, y: b.y, r: (b.rOuter || 1.03) + clearM })) : [];
    const curbRings = (details.roofCurb && !spec.opts.lego)
      ? tryBuildRoofCurbRings(spec.rawOuter, spec.cornerRadii, rRoof, 2, { drop: 0.12, rimW: 0.22, chamferW: 0.06 }, holeCircles)
      : null;
    const zDeck = curbRings ? (hTotal - curbRings.drop) : hTotal;

    for (let i = 0; i < outer.length; i++) roofC.addVerticalWall(outer[i], outer[(i + 1) % outer.length], hKorpus, zFillet);
    const { bottomHolesCW, topHolesCW, zLedge } = buildRoofBellShafts(roofC, bells, hKorpus, zDeck, mmPerM, removableArmor);
    addRoundedRoofLoft(roofC, spec.rawOuter, spec.cornerRadii, zFillet, hTotal, rRoof, 6, 2, roofLegoOpts, topHolesCW, curbRings);
    addRoofBottomWithJoints(roofC, outer, hKorpus, spec.dimsM.hRoof, spec, horniRimLegoPts, spec.pins, bottomHolesCW);
    addOverhangs(roofC);
    addRoofBellsAndVents(roofC, roofM, pancirM, zLedge, zDeck);

    let roofGrass = null;
    if (details.grassMound) {
      roofGrass = new MeshBuilder(1e-5);
      const grassExtra = {
        moundTexture: Boolean(details.moundTexture),
        seamChains: preBuiltMoundSeamChains,
        ampM: 0.080, noiseScaleM: 2.0, maxEdgeM: 0.72,
        firingArcs: getTOSrubFiringArcs(spec),
        earDiscs,
      };
      addRoofGrassCap(roofGrass, spec.rawOuter, spec.cornerRadii, hTotal, rRoof, 0.14, 0.24, 2, grassCuts, roofLegoOpts, grassExtra);
      if (csg && csgCuts.length && !spec.opts.lego) {
        carveVerticalCutoutsCsg(csg, roofGrass, csgCuts, mmPerM, 24);
      }
    }

    const roofFull = mergeAll([roofC, roofM]);
    const roofSubs = [{ key: 'concreteRoof', color: MATERIAL_COLORS.concreteRoof, positionsMm: roofC.toPositionArray(mmPerM) }];
    if (roofM.faces.length) roofSubs.push({ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: roofM.toPositionArray(mmPerM) });
    if (roofGrass) roofSubs.push({ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: roofGrass.toPositionArray(mmPerM) });

    const out = {
      strecha: {
        label: removableArmor ? '3. Stropnice (s osazovacími šachtami pro pancíře)' : '3. Stropnice se zvony (oddělávací)',
        mesh: roofFull, qa: roofFull.verifyManifold(), submeshes: roofSubs,
      },
    };
    if (pancirM && pancirM.faces.length) {
      out.pancir = {
        label: 'Pancéřové prvky — zvony / kopule (vytahovací)',
        mesh: pancirM, qa: pancirM.verifyManifold(),
        attachedToRoof: true,
        submeshes: [{ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: pancirM.toPositionArray(mmPerM) }],
      };
    }
    if (roofGrass) {
      out.grass = {
        label: 'Terénní zához na stropnici (tráva)',
        mesh: roofGrass, qa: roofGrass.verifyManifold(),
        attachedToRoof: true,
        submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: roofGrass.toPositionArray(mmPerM) }],
      };
    }
    return out;
  };

  let preBuiltMoundSeamChains = null;
  if (spec.opts.mode === 'exterior') {
    const concrete = new MeshBuilder(1e-5);
    const metal = new MeshBuilder(1e-5);
    const pancirM = removableArmor ? new MeshBuilder(1e-5) : null;
    const zWallTop = hTotal - rRoof;
    const ops = new Map();
    const pushOp = (seg, op) => { if (!seg) return; if (!ops.has(seg.idx)) ops.set(seg.idx, []); ops.get(seg.idx).push(op); };

    const useSepEmbr = Boolean(details.separateEmbrasures) && isSeparateEmbrasuresScaleAllowed(spec.scaleDenom);
    const embrCol = useSepEmbr ? new EmbrasurePlateCollector(mmPerM) : null;
    for (let ei = 0; ei < embrasures.length; ei++) {
      const em = embrasures[ei];
      const seg = findSegmentContaining(outer, em.outXY[0], em.outXY[1], 0.12);
      if (!seg) continue;
      const du = (em.concreteOuterW / 2) / seg.len;
      const op = { u0: seg.u - du, u1: seg.u + du, z0: em.z - em.concreteOuterH / 2, z1: em.z + em.concreteOuterH / 2 };
      pushOp(seg, op);
      const r0 = openingRingOnSegment(seg.a, seg.b, op.u0, op.u1, op.z0, op.z1);
      const dx = seg.b[0] - seg.a[0], dy = seg.b[1] - seg.a[1];
      const dirU = [dx / seg.len, dy / seg.len], normalIn = [-dy / seg.len, dx / seg.len];
      const cXY = [seg.a[0] + seg.u * dx, seg.a[1] + seg.u * dy];
      const steps = details.embrasureSteps ? em.steps : [em.steps[0], em.steps[em.steps.length - 1]];
      if (embrCol) {
        embrCol.addEmbrasure(concrete, {
          rOut: r0, rInner: null, centerXY: cXY, dirU, normalIn, zMid: em.z,
          wallT: em.wallT, steps, closedBack: true,
          segMarginM: Math.min(op.u0, 1 - op.u1) * seg.len,
          label: em.label || `S${ei + 1}`,
        });
      } else {
        const r1 = centeredRectRing(cXY, dirU, normalIn, em.wallT * 0.85, em.concreteOuterW - 0.02, em.z, em.concreteOuterH - 0.02);
        concrete.addSteppedTunnel([r0, r1], true);
        addSteppedEmbrasureInsert(metal, cXY, dirU, normalIn, em.z, em.wallT, steps, em.concreteOuterW - 0.01, em.concreteOuterH - 0.01, true);
      }
    }

    const segRear = findSegmentContaining(outer, doorX, yRearOut, 0.12);
    if (segRear) {
      const du = (doorOuterW / 2) / segRear.len;
      const op = { u0: segRear.u - du, u1: segRear.u + du, z0: doorOuterSillZ, z1: doorOuterSillZ + doorOuterH };
      pushOp(segRear, op);
      const r0 = openingRingOnSegment(segRear.a, segRear.b, op.u0, op.u1, op.z0, op.z1);
      const dx = segRear.b[0] - segRear.a[0], dy = segRear.b[1] - segRear.a[1];
      const dirU = [dx / segRear.len, dy / segRear.len], normalIn = [-dy / segRear.len, dx / segRear.len];
      const cXY = [segRear.a[0] + segRear.u * dx, segRear.a[1] + segRear.u * dy];
      const r1 = centeredRectRing(cXY, dirU, normalIn, tRear * 0.72, doorOuterW, (op.z0 + op.z1) / 2, doorOuterH);
      concrete.addSteppedTunnel([r0, r1], true);
      metal.addBox(doorX - doorOuterW / 2 + 0.04, yRearOut + 0.35, doorOuterSillZ + 0.03, doorX + doorOuterW / 2 - 0.04, yRearOut + 0.55, doorOuterSillZ + doorOuterH - 0.03);
    }

    const zExtBot = details.includeLowerFloor ? zBaseBot : zCut;
    const { grassCuts, csgCuts, earDiscs } = roofGrassCutouts();
    const roofLegoOpts = roofLegoOptsFor(csgCuts);
    addGenericBottomStamp(concrete, outer, `TO Srub ${spec.odolnost}`, mmPerM, {
      centerX: (xLeftFlank + xRightFlank) / 2, centerY: (yFrontOut + yRearOut) / 2, maxWidthM: Math.min(8.5, spec.dimsM.wBody * 0.55), maxHeightM: 2.20, zBase: zExtBot,
    });
    for (let i = 0; i < outer.length; i++) {
      addWallWithMultiOpenings(concrete, outer[i], outer[(i + 1) % outer.length], zExtBot, zWallTop, ops.get(i));
    }
    const clearM = 0.28 / Math.max(1, mmPerM);
    const holeCircles = removableArmor ? bells.map(b => ({ x: b.x, y: b.y, r: (b.rOuter || 1.03) + clearM })) : [];
    const curbRings = (details.roofCurb && !spec.opts.lego)
      ? tryBuildRoofCurbRings(spec.rawOuter, spec.cornerRadii, rRoof, 2, { drop: 0.12, rimW: 0.22, chamferW: 0.06 }, holeCircles)
      : null;
    const zDeck = curbRings ? (hTotal - curbRings.drop) : hTotal;
    let extTopHolesCW = [], extZLedge = null;
    if (removableArmor) {
      extZLedge = Math.min(zDeck - 0.35, hKorpus + Math.max(0.32, (zDeck - hKorpus) * 0.24));
      for (const b of bells) {
        const rSock = (b.rOuter || 1.03) + clearM;
        const pts = [];
        for (let k = 0; k < 24; k++) { const a = (2 * Math.PI * k) / 24; pts.push([b.x + rSock * Math.cos(a), b.y + rSock * Math.sin(a)]); }
        const rcw = ensureCW(pts);
        extTopHolesCW.push(rcw);
        for (let k = 0; k < 24; k++) concrete.addVerticalWall(rcw[k], rcw[(k + 1) % 24], extZLedge, zDeck);
        concrete.addHorizontalCap(ensureCCW(pts), [], extZLedge, true);
      }
    }
    addRoundedRoofLoft(concrete, spec.rawOuter, spec.cornerRadii, zWallTop, hTotal, rRoof, 6, 2, roofLegoOpts, extTopHolesCW, curbRings);
    addOverhangs(concrete);
    addDitches(concrete, null, details.includeLowerFloor ? { zFloorOverride: zExtBot } : {});
    addEntranceApron(concrete, metal, zExtBot);
    addRoofBellsAndVents(concrete, metal, pancirM, extZLedge, zDeck);

    const printable = mergeAll([concrete, metal]);
    parts.exterior = {
      label: 'Exteriér (1 díl, od terénu)',
      mesh: printable, qa: printable.verifyManifold(),
      submeshes: [
        { key: 'concrete', color: MATERIAL_COLORS.concrete, positionsMm: concrete.toPositionArray(mmPerM) },
        { key: 'metal',    color: MATERIAL_COLORS.metal,    positionsMm: metal.toPositionArray(mmPerM) },
      ],
    };
    if (pancirM && pancirM.faces.length) {
      parts.pancir = {
        label: 'Pancéřové prvky — zvony / kopule (vytahovací)',
        mesh: pancirM, qa: pancirM.verifyManifold(),
        attachedToRoof: true,
        submeshes: [{ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: pancirM.toPositionArray(mmPerM) }],
      };
    }

    let extSeamChains = null;
    if (details.earthMound) {
      const { mound, seamChains } = buildFrontalGlacisMound(spec);
      extSeamChains = seamChains;
      parts.mound = {
        label: 'Čelní ochranný zához (glacis)',
        mesh: mound, qa: mound.verifyManifold(),
        submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: mound.toPositionArray(mmPerM) }],
      };
    }
    if (details.grassMound) {
      const grass = new MeshBuilder(1e-5);
      const grassExtra = {
        moundTexture: Boolean(details.moundTexture),
        seamChains: extSeamChains,
        ampM: 0.080, noiseScaleM: 2.0, maxEdgeM: 0.72,
        firingArcs: getTOSrubFiringArcs(spec),
        earDiscs,
      };
      addRoofGrassCap(grass, spec.rawOuter, spec.cornerRadii, hTotal, rRoof, 0.14, 0.24, 2, grassCuts, roofLegoOpts, grassExtra);
      if (csg && csgCuts.length && !spec.opts.lego) {
        carveVerticalCutoutsCsg(csg, grass, csgCuts, mmPerM, 24);
      }
      parts.grass = {
        label: 'Terénní zához na stropnici (tráva)',
        mesh: grass, qa: grass.verifyManifold(),
        submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: grass.toPositionArray(mmPerM) }],
      };
    }
    if (embrCol) { const ep = embrCol.buildPart(); if (ep) parts.embrasures = ep; }
  } else if (podlazi === 'dolni') {
    const low = buildLowerPart();
    parts.korpus = low.part;
    if (low.equipmentPart) parts.equipment = low.equipmentPart;
  } else if (podlazi === 'horni') {
    const up = buildUpperPart();
    parts.korpus = up.part;
    if (up.equipmentPart) parts.equipment = up.equipmentPart;
    if (up.embrasuresPart) parts.embrasures = up.embrasuresPart;
    Object.assign(parts, buildRoofParts(up.horniRimLegoPts));
  } else {
    // INTERIOR MODE ('vse'): TRUE 3-PART VERTICAL SPLIT!
    //   1. parts.korpus      = 1. Dolní patro (zBaseBot .. zSplit)
    //   2. parts.horniPatro  = 2. Horní bojové patro vč. stropu dolního patra (zSplit .. hKorpus)
    //   3. parts.strecha     = 3. Stropnice se šachtami zvonů (hKorpus .. hTotal)
    const low = buildLowerPart();
    const up  = buildUpperPart();
    parts.korpus = low.part;
    if (low.equipmentPart) parts.equipmentLower = low.equipmentPart;
    parts.horniPatro = up.part;
    if (up.equipmentPart) parts.equipment = up.equipmentPart;
    if (up.embrasuresPart) parts.embrasures = up.embrasuresPart;
    let builtMound = null;
    if (details.earthMound) {
      const resM = buildFrontalGlacisMound(spec);
      builtMound = resM.mound;
      preBuiltMoundSeamChains = resM.seamChains;
    }
    Object.assign(parts, buildRoofParts(up.horniRimLegoPts));
    if (builtMound) {
      parts.mound = { label: 'Čelní ochranný zához (glacis)', mesh: builtMound, qa: builtMound.verifyManifold(), submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: builtMound.toPositionArray(mmPerM) }] };
    }
  }

  return { spec, parts };
}

// ============================================================================
// SYNCHRONIZED 2D CAD SVG BLUEPRINTS — TO SAMOSTATNÝ PĚCHOTNÍ SRUB
// ============================================================================
export function renderTOSrubPlanSVG(spec) {
  const W = 780, H = 500;
  const s = Math.min(24, 520 / spec.dimsM.wEars, 300 / spec.dimsM.dTotal);
  const cx = W / 2 - ((spec.coords.xLeftEar + spec.coords.xRightEar) / 2) * s;
  const cyFront = 108;
  const map = (x, y) => [cx + x * s, cyFront - y * s];

  const { xLeftFlank, xLeftEar, xRightFlank, xRightEar, yFrontOut, yFrontIn, yRearOut, yRearIn, yEarBack, yFlankRear, doorX } = spec.coords;
  const { wEars, dTotal, tFront, tSide, tRear, ditchW } = spec.dimsM;
  const outerPath = ptsToPath(spec.outerRing, map);
  const roomPath  = ptsToPath(spec.roomPolyCCW, map);
  const { upperWalls, upperRooms, stairSpec } = spec.interiorPlan;

  const ditchesSvg = [
    spec.hasLeft  ? `<rect x="${(cx + (xLeftFlank - ditchW) * s).toFixed(1)}" y="${(cyFront - yEarBack * s).toFixed(1)}" width="${(ditchW * s).toFixed(1)}" height="${((yEarBack - yFlankRear) * s).toFixed(1)}" fill="#1d2836" stroke="#6b9ac4" stroke-dasharray="4,2" stroke-width="1"/>` : '',
    spec.hasRight ? `<rect x="${(cx + xRightFlank * s).toFixed(1)}" y="${(cyFront - yEarBack * s).toFixed(1)}" width="${(ditchW * s).toFixed(1)}" height="${((yEarBack - yFlankRear) * s).toFixed(1)}" fill="#1d2836" stroke="#6b9ac4" stroke-dasharray="4,2" stroke-width="1"/>` : '',
  ].join('');

  const embrSvg = spec.embrasures.map(em => {
    const [ox, oy] = map(em.outXY[0], em.outXY[1]);
    const [ix, iy] = map(em.inXY[0], em.inXY[1]);
    const [fx, fy] = map(em.outXY[0] + em.fireDir[0] * 3.0, em.outXY[1] + em.fireDir[1] * 3.0);
    return `
      <line x1="${ix.toFixed(1)}" y1="${iy.toFixed(1)}" x2="${fx.toFixed(1)}" y2="${fy.toFixed(1)}" stroke="#e06b50" stroke-width="1.3" stroke-dasharray="6,3"/>
      <circle cx="${ox.toFixed(1)}" cy="${oy.toFixed(1)}" r="4" fill="#d9a441" stroke="#13171d" stroke-width="1"/>
      <text x="${(ox + em.fireDir[0] * 24).toFixed(1)}" y="${(oy - em.fireDir[1] * 14).toFixed(1)}" text-anchor="middle" font-size="9" font-weight="700" fill="#f09579">${em.kind}</text>`;
  }).join('');

  const bellsSvg = spec.bells.map(b => {
    const [bx, by] = map(b.x, b.y);
    const rIn = ((b.rInner || 0.68) + 0.04) * s;
    const rOut = rIn + 0.26 * s;
    const a0 = (-40 * Math.PI) / 180, a1 = (220 * Math.PI) / 180;
    const p0x = bx + rOut * Math.cos(a0), p0y = by - rOut * Math.sin(a0);
    const p1x = bx + rOut * Math.cos(a1), p1y = by - rOut * Math.sin(a1);
    const q1x = bx + rIn * Math.cos(a1),  q1y = by - rIn * Math.sin(a1);
    const q0x = bx + rIn * Math.cos(a0),  q0y = by - rIn * Math.sin(a0);
    return `
      <path d="M ${p0x.toFixed(1)},${p0y.toFixed(1)} A ${rOut.toFixed(1)},${rOut.toFixed(1)} 0 1 0 ${p1x.toFixed(1)},${p1y.toFixed(1)} L ${q1x.toFixed(1)},${q1y.toFixed(1)} A ${rIn.toFixed(1)},${rIn.toFixed(1)} 0 1 1 ${q0x.toFixed(1)},${q0y.toFixed(1)} Z" fill="#394654" stroke="#c5d0dc" stroke-width="1.1"/>
      <circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="${(b.rOuter * s).toFixed(1)}" fill="#3e4b59" fill-opacity="0.45" stroke="#c8d4e0" stroke-dasharray="3,2" stroke-width="1.2"/>
      <text x="${bx.toFixed(1)}" y="${(by + 3).toFixed(1)}" text-anchor="middle" font-size="8" font-weight="700" fill="#e6ecf2">${b.kind}</text>`;
  }).join('');

  // Two-flight 180° stairwell diagram
  const [stAx, stAy] = map(stairSpec.x0, stairSpec.y1);
  const [stBx, stBy] = map(stairSpec.x1, stairSpec.y0);
  const stMidX = (stAx + stBx) / 2;
  const stairLines = Array.from({ length: 6 }, (_, i) => {
    const ly = stAy + (stBy - stAy) * (0.34 + i * 0.11);
    return `<line x1="${stAx.toFixed(1)}" y1="${ly.toFixed(1)}" x2="${stBx.toFixed(1)}" y2="${ly.toFixed(1)}" stroke="#d9a441" stroke-width="0.7" stroke-opacity="0.7"/>`;
  }).join('');
  const stairSvg = `
    <rect x="${stAx.toFixed(1)}" y="${stAy.toFixed(1)}" width="${(stBx - stAx).toFixed(1)}" height="${(stBy - stAy).toFixed(1)}" fill="#1f2733" stroke="#d9a441" stroke-width="1.2"/>
    <line x1="${stMidX.toFixed(1)}" y1="${(stAy + (stBy - stAy) * 0.32).toFixed(1)}" x2="${stMidX.toFixed(1)}" y2="${stBy.toFixed(1)}" stroke="#d9a441" stroke-width="1.1"/>
    ${stairLines}`;

  const [dx0, dy0] = map(doorX - 0.48, yRearOut);
  const [dx1, dy1] = map(doorX + 0.48, yRearIn);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" class="cad-svg">
    ${svgDefs('tosrub-p')}
    <rect width="${W}" height="${H}" fill="#13171d"/>
    <rect width="${W}" height="${H}" fill="url(#grid-tosrub-p)"/>
    <text x="16" y="24" font-size="13.5" font-weight="700" fill="#e6ecf2">PŮDORYS HORNÍHO (BOJOVÉHO) PATRA — ${spec.name}</text>
    <text x="16" y="40" font-size="10.5" fill="#92a0b0">Měřítko 1:${spec.scaleDenom} · Odolnost ${spec.gradeInfo.label} (proti ${spec.gradeInfo.against}) · Nosné ŽB stěny 1,00 m · Chodba 0,90 m · Lomený vchod E + SAS</text>
    <text x="16" y="54" font-size="9.8" fill="#d9a441">Dle archivních výkresů ŘOP (VHA B-S 8 / Denkschrift / T-S 20): S kasemata · SV velitel · T telefon · M47 munice · E+SAS přetlakový vchod</text>
    ${ditchesSvg}
    <path d="${outerPath} ${roomPath}" fill="url(#hatch-tosrub-p)" fill-rule="evenodd" stroke="#c5d0dc" stroke-width="1.6"/>
    <path d="${roomPath}" fill="#181e27" stroke="#9aa8b8" stroke-width="1.2"/>
    <rect x="${dx0.toFixed(1)}" y="${dy1.toFixed(1)}" width="${(dx1 - dx0).toFixed(1)}" height="${(dy0 - dy1).toFixed(1)}" fill="#181e27" stroke="#e6a84c" stroke-width="1.2"/>
    ${stairSvg}
    ${renderInteriorWallsSVG(upperWalls, upperRooms, map, s)}
    ${bellsSvg}
    ${embrSvg}
    ${dimLineH(cx + xLeftEar * s, cx + xRightEar * s, 68, `celková šířka ${fmtDual(wEars, spec)}`, cyFront, '#d9a441')}
    ${dimLineV(W - 46, cyFront - yFrontOut * s, cyFront - yRearOut * s, `hloubka ${fmtDual(dTotal, spec)}`, cx + xRightEar * s, '#6b9ac4')}
    ${dimLineV(38, cyFront - yFrontOut * s, cyFront - yFrontIn * s, `čelo ${fmtM(tFront)} m`, cx + xLeftEar * s, '#d9a441')}
    <text x="${W / 2}" y="${H - 14}" text-anchor="middle" font-size="10" fill="#92a0b0">Čelo ↑ (+Y nepřítel · ${fmtM(tFront)} m) · Boční ${fmtM(tSide)} m · Týl ${fmtM(tRear)} m · Nosné vnitřní zdi 1,00 m · Příčky 0,15 m</text>
  </svg>`;
}

export function renderTOSrubPlanLowerSVG(spec) {
  const W = 780, H = 500;
  const s = Math.min(24, 520 / spec.dimsM.wEars, 300 / spec.dimsM.dTotal);
  const cx = W / 2 - ((spec.coords.xLeftEar + spec.coords.xRightEar) / 2) * s;
  const cyFront = 108;
  const map = (x, y) => [cx + x * s, cyFront - y * s];

  const { xLeftEar, xRightEar, xInLeft, xInRight, yFrontOut, yFrontIn, yRearIn, yRearOut, yCaseN } = spec.coords;
  const { wEars, dTotal, ditchW, hLower } = spec.dimsM;
  const eq = spec.opts.lego ? {} : (spec.opts.equipment || {});
  const outerPath = ptsToPath(spec.outerRing, map);
  const roomPath  = ptsToPath(spec.roomPolyCCW, map);
  const { lowerWalls, lowerRooms, stairSpec, zones } = spec.interiorPlan;

  const boxRect = (x0, y0, x1, y1, fill, stroke, label) => {
    const [ax, ay] = map(x0, y1), [bx, by] = map(x1, y0);
    const w = bx - ax, h = by - ay;
    return `<rect x="${ax.toFixed(1)}" y="${ay.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="${fill}" fill-opacity="0.34" stroke="${stroke}" stroke-width="0.9"/>` +
      (label ? `<text x="${(ax + w / 2).toFixed(1)}" y="${(ay + h / 2 + 2.5).toFixed(1)}" text-anchor="middle" font-size="7" font-weight="700" fill="${stroke}">${label}</text>` : '');
  };

  // Two-flight 180° staircase diagram
  const [stAx, stAy] = map(stairSpec.x0, stairSpec.y1);
  const [stBx, stBy] = map(stairSpec.x1, stairSpec.y0);
  const stMidX = (stAx + stBx) / 2;
  const stepsSvg = Array.from({ length: 6 }, (_, i) => {
    const ly = stAy + (stBy - stAy) * (0.34 + i * 0.11);
    return `<line x1="${stAx.toFixed(1)}" y1="${ly.toFixed(1)}" x2="${stBx.toFixed(1)}" y2="${ly.toFixed(1)}" stroke="#d9a441" stroke-width="0.8"/>`;
  }).join('');
  const stair = `
    <rect x="${stAx.toFixed(1)}" y="${stAy.toFixed(1)}" width="${(stBx - stAx).toFixed(1)}" height="${(stBy - stAy).toFixed(1)}" fill="#232c38" stroke="#d9a441" stroke-width="1.3"/>
    <line x1="${stMidX.toFixed(1)}" y1="${(stAy + (stBy - stAy) * 0.32).toFixed(1)}" x2="${stMidX.toFixed(1)}" y2="${stBy.toFixed(1)}" stroke="#d9a441" stroke-width="1.2"/>
    ${stepsSvg}
    <text x="${stMidX.toFixed(1)}" y="${(stAy - 4).toFixed(1)}" text-anchor="middle" font-size="7.5" font-weight="700" fill="#d9a441">SCHODIŠTĚ ↑</text>`;

  let equipSvg = '';
  if (eq.tables && eq.crates) {
    const yFrontSafe = yFrontIn - 0.12, yRearSafe = yRearIn + 0.12;
    const yCaseMid = (yCaseN + yRearIn) / 2;
    const items = [];
    if (spec.hasRight) {
      items.push(boxRect(zones.xLoadR + 0.85, yFrontSafe - 1.15, xInRight - 0.95, yFrontSafe - 0.20, '#3e4b59', '#8fb8d8', 'AGREGÁT'));
      items.push(boxRect(zones.xLoadR + 0.90, yCaseN - 1.05, xInRight - 0.70, yCaseN - 0.25, '#3e4b59', '#8fb8d8', 'FILTRY'));
      const [wx, wy] = map(xInRight - 0.85, yRearSafe + 0.65);
      items.push(`<circle cx="${wx.toFixed(1)}" cy="${wy.toFixed(1)}" r="${(0.38 * s).toFixed(1)}" fill="#3e4b59" fill-opacity="0.45" stroke="#8fb8d8" stroke-width="1.1"/><text x="${wx.toFixed(1)}" y="${(wy + 2.5).toFixed(1)}" text-anchor="middle" font-size="6.8" font-weight="700" fill="#8fb8d8">C</text>`);
    } else {
      const agMid = (zones.cmdMinX + zones.cMaxX) / 2;
      items.push(boxRect(agMid - 0.65, yFrontSafe - 1.05, agMid + 0.65, yFrontSafe - 0.25, '#3e4b59', '#8fb8d8', 'AGREGÁT'));
    }
    if (spec.hasLeft) {
      items.push(boxRect(xInLeft + 0.45, yCaseMid - 0.95, Math.min(xInLeft + 2.50, zones.xLoadL - 0.85), yCaseMid + 0.95, '#3e4b59', '#c8b98a', 'PALANDY'));
    }
    if (zones.sideBayX !== null) {
      items.push(boxRect(zones.sideBayX - 0.40, yRearSafe + 0.08, zones.sideBayX + 0.40, yRearSafe + 0.85, '#3e4b59', '#c8b98a', 'WC'));
    } else {
      items.push(boxRect(zones.eMinX + 0.15, yRearSafe + 0.15, zones.eMaxX - 0.15, yRearSafe + 0.95, '#3e4b59', '#c8b98a', 'WC'));
    }
    equipSvg = items.join('');
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" class="cad-svg">
    ${svgDefs('tosrub-l')}
    <rect width="${W}" height="${H}" fill="#13171d"/>
    <rect width="${W}" height="${H}" fill="url(#grid-tosrub-l)"/>
    <text x="16" y="24" font-size="13.5" font-weight="700" fill="#e6ecf2">PŮDORYS DOLNÍHO PATRA — ${spec.name}</text>
    <text x="16" y="40" font-size="10.5" fill="#92a0b0">Měřítko 1:${spec.scaleDenom} · Souosé 1,00 m nosné zdi pod horním patrem · Chodba 0,90 m · Dvouramenné schodiště · světlá ${fmtM(hLower)} m</text>
    <text x="16" y="54" font-size="9.8" fill="#d9a441">A strojovna (diesel) · F filtrovna + studna C · Um8/Um4/Up2 ubikace · Mk munice · P proviant · WC · Gr granáty</text>
    <path d="${outerPath} ${roomPath}" fill="url(#hatch-tosrub-l)" fill-rule="evenodd" stroke="#c5d0dc" stroke-width="1.6"/>
    <path d="${roomPath}" fill="#181e27" stroke="#9aa8b8" stroke-width="1.2"/>
    ${stair}
    ${equipSvg}
    ${renderInteriorWallsSVG(lowerWalls, lowerRooms, map, s)}
    ${dimLineH(cx + xLeftEar * s, cx + xRightEar * s, 68, `celková šířka ${fmtDual(wEars, spec)}`, cyFront, '#d9a441')}
    ${dimLineV(W - 46, cyFront - yFrontOut * s, cyFront - yRearOut * s, `hloubka ${fmtDual(dTotal, spec)}`, cx + xRightEar * s, '#6b9ac4')}
    ${dimLineV(38, cyFront - yFrontIn * s, cyFront - yRearIn * s, `interiér ${fmtM(Math.abs(yFrontIn - yRearIn))} m`, cx + xLeftEar * s, '#d9a441')}
    <text x="${W / 2}" y="${H - 14}" text-anchor="middle" font-size="10" fill="#92a0b0">Čelo ↑ (+Y nepřítel) · Vstup pouze dvouramenným schodištěm z horního patra · Nosné zdi 1,00 m · Příkopy ${fmtM(ditchW)} m</text>
  </svg>`;
}

export function renderTOSrubSection1SVG(spec) {
  const W = 780, H = 430;
  const s = Math.min(24, 530 / (spec.dimsM.wEars + 4));
  const cx = W / 2 - ((spec.coords.xLeftEar + spec.coords.xRightEar) / 2) * s;
  const z0 = 330;
  const sx = x => cx + x * s;
  const sz = z => z0 - z * s;
  const { xLeftFlank, xRightFlank, xInLeft, xInRight } = spec.coords;
  const { hRoof, hKorpus, hTotal, overhangW, zBaseBot, zLowerBot, zLowerTop, zCut, hLower, tSlabLow, ditchRim, ditchW } = spec.dimsM;
  const zSlabBot = zLowerTop - tSlabLow;
  const { xLoadL, xLoadR } = spec.interiorPlan.zones;

  const bellsSvg = spec.bells.map(b => {
    const bx = sx(b.x), r = b.rOuter * s, h = b.hExposed * s;
    return `
      <rect x="${(bx - (b.rOuter + 0.35) * s).toFixed(1)}" y="${sz(hTotal + 0.24).toFixed(1)}" width="${((b.rOuter + 0.35) * 2 * s).toFixed(1)}" height="${(0.26 * s).toFixed(1)}" fill="url(#hatch-tosrub-s1)" stroke="#c5d0dc" stroke-width="1"/>
      <path d="M ${(bx - r).toFixed(1)},${sz(hTotal + 0.14).toFixed(1)} L ${(bx - r).toFixed(1)},${sz(hTotal + b.hExposed * 0.55).toFixed(1)} A ${r.toFixed(1)},${(h * 0.45).toFixed(1)} 0 0 1 ${(bx + r).toFixed(1)},${sz(hTotal + b.hExposed * 0.55).toFixed(1)} L ${(bx + r).toFixed(1)},${sz(hTotal + 0.14).toFixed(1)} Z" fill="#4f5c6b" stroke="#dbe4ee" stroke-width="1.5"/>
      <text x="${bx.toFixed(1)}" y="${(sz(hTotal + b.hExposed) - 6).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#e6ecf2">${b.kind}</text>`;
  }).join('');

  const band = (x0, x1, zA, zB, fill, stroke) =>
    `<rect x="${sx(x0).toFixed(1)}" y="${sz(zB).toFixed(1)}" width="${((x1 - x0) * s).toFixed(1)}" height="${((zB - zA) * s).toFixed(1)}" fill="${fill}" stroke="${stroke}" stroke-width="1.4"/>`;

  // Coaxial 1,00 m load-bearing RC walls drawn vertically through BOTH floors in the longitudinal section!
  const loadWallsSvg = [xLoadL, xLoadR].filter(v => v !== null).map(xl =>
    band(xl - 0.50, xl + 0.50, zLowerBot, hKorpus, 'url(#hatch-tosrub-s1)', '#d9a441')
  ).join('');

  const krakorecSvg = (has, flank, sign) => has ? `
    <polygon points="${sx(flank).toFixed(1)},${sz(hKorpus).toFixed(1)} ${sx(flank + sign * overhangW).toFixed(1)},${sz(hKorpus + 0.85).toFixed(1)} ${sx(flank + sign * overhangW).toFixed(1)},${sz(hTotal).toFixed(1)} ${sx(flank).toFixed(1)},${sz(hTotal).toFixed(1)}" fill="url(#hatch-tosrub-s1)" stroke="#c5d0dc" stroke-width="1.3"/>` : '';
  const ditchSvg = (has, flank, sign) => has ? `
    <rect x="${(sx(flank) + (sign > 0 ? 0 : -ditchW * s)).toFixed(1)}" y="${sz(ditchRim).toFixed(1)}" width="${(ditchW * s).toFixed(1)}" height="${((ditchRim - zLowerBot) * s).toFixed(1)}" fill="#1d2836" stroke="#6b9ac4" stroke-width="1.1"/>` : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" class="cad-svg">
    ${svgDefs('tosrub-s1')}
    <rect width="${W}" height="${H}" fill="#13171d"/>
    <rect width="${W}" height="${H}" fill="url(#grid-tosrub-s1)"/>
    <text x="16" y="24" font-size="13.5" font-weight="700" fill="#e6ecf2">PODÉLNÝ ŘEZ I–I' (DVĚ PATRA · NOSNÉ ZDI 1,00 m) — ${spec.name}</text>
    <text x="16" y="40" font-size="10.5" fill="#92a0b0">Bojové patro ${fmtM(hLower)} m · stropnice ${fmtM(hRoof)} m · dolní patro ${fmtM(hLower)} m (mezipatrová deska ${fmtM(tSlabLow)} m) · nosné ŽB zdi 1,00 m skrz obě patra</text>
    <line x1="20" y1="${sz(zCut).toFixed(1)}" x2="${W - 20}" y2="${sz(zCut).toFixed(1)}" stroke="#6ea354" stroke-width="1.2" stroke-dasharray="5,3"/>
    <text x="${W - 96}" y="${(sz(zCut) - 5).toFixed(1)}" font-size="9" fill="#6ea354">terén (dolní patro pod ním)</text>
    ${band(xLeftFlank, xRightFlank, zBaseBot, hTotal, 'url(#hatch-tosrub-s1)', '#c5d0dc')}
    ${krakorecSvg(spec.hasLeft, xLeftFlank, -1)}
    ${krakorecSvg(spec.hasRight, xRightFlank, +1)}
    <text x="${((sx(xInLeft) + sx(xInRight)) / 2).toFixed(1)}" y="${((sz(zLowerBot) + sz(zBaseBot)) / 2 + 3).toFixed(1)}" text-anchor="middle" font-size="9" fill="#8fa1b5">ZÁKLADOVÁ DESKA 0,50 m</text>
    <rect x="${sx(xInLeft).toFixed(1)}" y="${sz(zLowerTop - tSlabLow).toFixed(1)}" width="${((xInRight - xInLeft) * s).toFixed(1)}" height="${(hLower * s).toFixed(1)}" fill="#181e27" stroke="#9aa8b8" stroke-width="1.1"/>
    <rect x="${sx(xInLeft).toFixed(1)}" y="${sz(zLowerTop).toFixed(1)}" width="${((xInRight - xInLeft) * s).toFixed(1)}" height="${(tSlabLow * s).toFixed(1)}" fill="url(#hatch-tosrub-s1)" stroke="#d9a441" stroke-width="1.1"/>
    <rect x="${sx(xInLeft).toFixed(1)}" y="${sz(hKorpus).toFixed(1)}" width="${((xInRight - xInLeft) * s).toFixed(1)}" height="${(hLower * s).toFixed(1)}" fill="#181e27" stroke="#9aa8b8" stroke-width="1.1"/>
    ${loadWallsSvg}
    ${ditchSvg(spec.hasLeft, xLeftFlank, -1)}
    ${ditchSvg(spec.hasRight, xRightFlank, +1)}
    ${bellsSvg}
    ${dimLineV(W - 52, sz(hTotal), sz(zCut), `nad terénem ${fmtDual(hTotal - zCut, spec)}`, sx(xRightFlank), '#6b9ac4')}
    ${dimLineV(40, sz(hTotal), sz(hKorpus), `stropnice ${fmtM(hRoof)} m`, sx(xLeftFlank), '#d9a441')}
    ${dimLineV(40, sz(hKorpus), sz(zLowerTop), `bojové ${fmtM(hLower)} m`, sx(xLeftFlank), '#d9a441')}
    ${dimLineV(40, sz(zSlabBot), sz(zLowerBot), `dolní ${fmtM(hLower)} m`, sx(xLeftFlank), '#d9a441')}
    <text x="${W / 2}" y="${H - 12}" text-anchor="middle" font-size="10" fill="#92a0b0">Celá konstrukce od dna základů ${fmtDual(hTotal - zBaseBot, spec)} · max. rozpon stropu 4,05 m (nosné zdi 1,00 m procházejí oběma patry)</text>
  </svg>`;
}

export function renderTOSrubSection2SVG(spec) {
  const W = 780, H = 430;
  const s = Math.min(28, 430 / (spec.dimsM.dTotal + 9));
  const cyFront = 72;
  const sy = y => (cyFront - y * s);
  const z0 = 330;
  const sz = z => z0 - z * s;
  const { yFrontOut, yFrontIn, yCorrN, yCorrS, yCaseN, yRearIn, yRearOut } = spec.coords;
  const { hRoof, hKorpus, hTotal, tFront, tRear, dTotal, zBaseBot, zLowerBot, zLowerTop, zCut, hLower, tSlabLow, doorOuterH, doorOuterSillZ, rovnanina } = spec.dimsM;
  const xF = sy(yFrontOut), xFi = sy(yFrontIn), xRi = sy(yRearIn), xR = sy(yRearOut);

  const band = (xa, xb, zA, zB, fill, stroke) =>
    `<rect x="${Math.min(xa, xb).toFixed(1)}" y="${sz(zB).toFixed(1)}" width="${Math.abs(xb - xa).toFixed(1)}" height="${((zB - zA) * s).toFixed(1)}" fill="${fill}" stroke="${stroke}" stroke-width="1.4"/>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" class="cad-svg">
    ${svgDefs('tosrub-s2')}
    <rect width="${W}" height="${H}" fill="#13171d"/>
    <rect width="${W}" height="${H}" fill="url(#grid-tosrub-s2)"/>
    <text x="16" y="24" font-size="13.5" font-weight="700" fill="#e6ecf2">PŘÍČNÝ ŘEZ II–II' (ČELO → CHODBA 0,90 m → KASEMATA → TÝL) — ${spec.name}</text>
    <text x="16" y="40" font-size="10.5" fill="#92a0b0">Čelo ${fmtM(tFront)} m · zához ${fmtM(rovnanina)} m · podélná chodba 0,90 m + nosná zeď 1,00 m · stropnice ${fmtM(hRoof)} m</text>
    <line x1="30" y1="${sz(zCut).toFixed(1)}" x2="${W - 30}" y2="${sz(zCut).toFixed(1)}" stroke="#6ea354" stroke-width="1.2" stroke-dasharray="5,3"/>
    <polygon points="${(xF - rovnanina * s).toFixed(1)},${z0} ${xF.toFixed(1)},${sz(hTotal - 0.5).toFixed(1)} ${xF.toFixed(1)},${z0}" fill="#263824" stroke="#6ea354" stroke-dasharray="4,2" stroke-width="1.2"/>
    ${band(xF, xR, zBaseBot, hTotal, 'url(#hatch-tosrub-s2)', '#c5d0dc')}
    <rect x="${Math.min(xFi, xRi).toFixed(1)}" y="${sz(zLowerTop - tSlabLow).toFixed(1)}" width="${Math.abs(xFi - xRi).toFixed(1)}" height="${(hLower * s).toFixed(1)}" fill="#181e27" stroke="#9aa8b8" stroke-width="1.1"/>
    <rect x="${Math.min(xFi, xRi).toFixed(1)}" y="${sz(zLowerTop).toFixed(1)}" width="${Math.abs(xFi - xRi).toFixed(1)}" height="${(tSlabLow * s).toFixed(1)}" fill="url(#hatch-tosrub-s2)" stroke="#d9a441" stroke-width="1.1"/>
    <rect x="${Math.min(xFi, xRi).toFixed(1)}" y="${sz(hKorpus).toFixed(1)}" width="${Math.abs(xFi - xRi).toFixed(1)}" height="${(hLower * s).toFixed(1)}" fill="#181e27" stroke="#9aa8b8" stroke-width="1.1"/>
    ${band(sy(yCorrS), sy(yCaseN), zLowerBot, hKorpus, 'url(#hatch-tosrub-s2)', '#d9a441')}
    ${band(sy(yCorrN + 0.15), sy(yCorrN), zLowerBot, hKorpus, '#536273', '#9aa8b8')}
    <rect x="${(xR - tRear * s).toFixed(1)}" y="${sz(doorOuterSillZ + doorOuterH).toFixed(1)}" width="${(tRear * s).toFixed(1)}" height="${(doorOuterH * s).toFixed(1)}" fill="#232a34" stroke="#c5d0dc" stroke-width="1.1"/>
    <text x="${((sy(yFrontIn) + sy(yCorrN)) / 2).toFixed(1)}" y="${sz(1.2).toFixed(1)}" text-anchor="middle" font-size="8" fill="#dbe5f0">SV/M47</text>
    <text x="${((sy(yCorrN) + sy(yCorrS)) / 2).toFixed(1)}" y="${sz(1.2).toFixed(1)}" text-anchor="middle" font-size="7.2" fill="#8fb8d8">0,9m</text>
    <text x="${((sy(yCaseN) + sy(yRearIn)) / 2).toFixed(1)}" y="${sz(1.2).toFixed(1)}" text-anchor="middle" font-size="8.5" fill="#dbe5f0">Kasemata S</text>
    <text x="${((sy(yFrontIn) + sy(yCorrN)) / 2).toFixed(1)}" y="${sz(-1.7).toFixed(1)}" text-anchor="middle" font-size="8" fill="#8fa1b5">A/Up2</text>
    <text x="${((sy(yCaseN) + sy(yRearIn)) / 2).toFixed(1)}" y="${sz(-1.7).toFixed(1)}" text-anchor="middle" font-size="8.5" fill="#8fa1b5">Um8 / F</text>
    <path d="M ${(sy(yFrontIn - 0.95) - 1.03 * s).toFixed(1)},${sz(hTotal).toFixed(1)} L ${(sy(yFrontIn - 0.95) - 1.03 * s).toFixed(1)},${sz(hTotal + 0.56).toFixed(1)} A ${(1.03 * s).toFixed(1)},${(0.46 * s).toFixed(1)} 0 0 1 ${(sy(yFrontIn - 0.95) + 1.03 * s).toFixed(1)},${sz(hTotal + 0.56).toFixed(1)} L ${(sy(yFrontIn - 0.95) + 1.03 * s).toFixed(1)},${sz(hTotal).toFixed(1)} Z" fill="#4f5c6b" stroke="#dbe4ee" stroke-width="1.5"/>
    ${dimLineH(Math.min(xF, xR), Math.max(xF, xR), sz(zBaseBot) + 22, `hloubka ${fmtDual(dTotal, spec)}`, sz(zBaseBot), '#d9a441')}
    ${dimLineV(W - 60, sz(hTotal), sz(zCut), `nad terénem ${fmtDual(hTotal - zCut, spec)}`, xR, '#6b9ac4')}
    <text x="${W / 2}" y="${H - 12}" text-anchor="middle" font-size="10" fill="#92a0b0">Podélná 0,90 m chodba a 1,00 m nosná stěna oddělují čelní místnosti od kasemat v obou patrech</text>
  </svg>`;
}
