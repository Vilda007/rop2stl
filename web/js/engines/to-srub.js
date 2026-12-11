// to-srub.js — Parametric SSOT + Watertight 3D Builder + CAD SVG Blueprints for TO Samostatný pěchotní srub.
// Primary sources:
//   - [DENK-TO] Denkschrift über die tschecho-slowakische Landesbefestigung (OKH 1941):
//     pechotni-srub-oboustr.jpg & pechotni-srub-dvoupatr.jpg (widths 22–26 m, front wall 1.50/2.25/2.75 m,
//     roof 1.50/2.00/2.50 m, combat room H = 2.40 m, bells Ø 2.06 m, diamond ditches 1.70 m, krakorce +1.25 m)
//   - [MO-S 19] zvon-srub-mo-s-19.jpg (armored bells AJ/N, JA/M cupola, overhang krakorec, frontal earth glacis)
//   - [TO-DIMS] data/to-dims.json & data/to-prehled.json (ŘOP resistance grades I, II, III)

import { MeshBuilder, ensureCCW, ensureCW, triangulatePolygon, addLegoFloorTop } from '../geometry/polygon-ops.js?v=202612111520';
import {
  MATERIAL_COLORS, mergeAll, findSegmentContaining, openingRingOnSegment, centeredRectRing,
  insetPolygonCCW, roundPolygonCorners, addSteppedEmbrasureInsert, addRoundedRoofLoft,
  addRoofGrassCap, addSoldier1938, addGenericBottomStamp,
  fmtM, fmtDual, ptsToPath, svgDefs, dimLineH, dimLineV,
} from '../mesh/lo-shared.js?v=202612111730';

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

/**
 * Watertight cast-steel armored bell (AJ/N) or heavy MG cupola (JA/M) with sloped concrete collar
 * and perimeter armored observation/firing slit hoods.
 */
export function addArmoredBellOrCupola(metalMb, concreteMb, cx, cy, zRoof, opts = {}) {
  const isCupola = Boolean(opts.isCupola);
  const rOuter = opts.rOuter || (isCupola ? 1.18 : 1.03);
  const hExposed = opts.hExposed || (isCupola ? 0.94 : 1.02);
  const collarH = opts.collarH || 0.24;
  const collarR = rOuter + 0.42;
  const segs = opts.segs || 24;

  // 1. Concrete protective collar anchored slightly inside roof slab
  if (concreteMb && collarH > 0.01) {
    concreteMb.addFrustum(cx, cy, collarR, rOuter + 0.14, zRoof - 0.12, zRoof + collarH, segs);
  }

  // 2. Closed cast-steel bell body of revolution (bottom cap -> cylinder -> ellipsoidal dome -> pole)
  const zBase = zRoof + collarH - 0.10;
  const zCylTop = zRoof + hExposed * 0.56;
  const domeH = (zRoof + hExposed) - zCylTop;
  const profile = [
    [rOuter * 1.02, zBase],
    [rOuter,        zBase + 0.12],
    [rOuter,        zCylTop],
  ];
  const domeSteps = 6;
  for (let s = 1; s < domeSteps; s++) {
    const phi = (Math.PI / 2) * (s / domeSteps);
    profile.push([rOuter * Math.cos(phi), zCylTop + domeH * Math.sin(phi)]);
  }

  const rings = profile.map(([rad, z]) => {
    const ring = [];
    for (let k = 0; k < segs; k++) {
      const a = (2 * Math.PI * k) / segs;
      ring.push(metalMb.addVertex(cx + rad * Math.cos(a), cy + rad * Math.sin(a), z));
    }
    return ring;
  });

  // Bottom cap (downward normal -> CW from top)
  const botCenter = metalMb.addVertex(cx, cy, zBase);
  const r0 = rings[0];
  for (let k = 0; k < segs; k++) {
    metalMb.addTri(botCenter, r0[(k + 1) % segs], r0[k]);
  }

  // Side & dome loft quads (CCW outward)
  for (let j = 0; j < rings.length - 1; j++) {
    const ra = rings[j], rb = rings[j + 1];
    for (let k = 0; k < segs; k++) {
      const kn = (k + 1) % segs;
      metalMb.addQuadIdx(ra[k], ra[kn], rb[kn], rb[k]);
    }
  }

  // Top pole cap
  const topPole = metalMb.addVertex(cx, cy, zRoof + hExposed);
  const rTop = rings[rings.length - 1];
  for (let k = 0; k < segs; k++) {
    metalMb.addTri(rTop[k], rTop[(k + 1) % segs], topPole);
  }

  // 3. Armored observation slits (AJ/N) or heavy MG embrasure visor (JA/M)
  const zSlitMid = zRoof + collarH + (hExposed - collarH) * 0.42;
  if (isCupola) {
    // Heavy JA/M embrasure shroud in firing direction + rear/side observation bosses
    const fAng = opts.fireAngleRad != null ? opts.fireAngleRad : Math.PI / 2;
    const ux = Math.cos(fAng), uy = Math.sin(fAng);
    // Main embrasure armored frame
    metalMb.addRotatedBox(cx + ux * (rOuter - 0.04), cy + uy * (rOuter - 0.04), 0.28, 0.72, fAng, zSlitMid - 0.16, zSlitMid + 0.16);
    // Twin gun barrel stubs inside cupola visor
    const tx = -uy, ty = ux;
    for (const sgn of [-1, 1]) {
      metalMb.addRotatedBox(
        cx + ux * (rOuter + 0.10) + tx * sgn * 0.11,
        cy + uy * (rOuter + 0.10) + ty * sgn * 0.11,
        0.24, 0.07, fAng, zSlitMid - 0.035, zSlitMid + 0.035
      );
    }
    // Roof periscope boss
    metalMb.addCylinder(cx, cy, 0.12, zRoof + hExposed - 0.06, zRoof + hExposed + 0.14, 12);
  } else {
    // 4 armored observation/LK slit frames around bell perimeter
    const slitAngles = opts.slitAngles || [0.45, Math.PI - 0.45, -0.75, -Math.PI + 0.75];
    for (const ang of slitAngles) {
      const ux = Math.cos(ang), uy = Math.sin(ang);
      // Upper eyebrow + lower sill bezel around recessed slit
      metalMb.addRotatedBox(cx + ux * (rOuter - 0.02), cy + uy * (rOuter - 0.02), 0.18, 0.42, ang, zSlitMid + 0.05, zSlitMid + 0.13);
      metalMb.addRotatedBox(cx + ux * (rOuter - 0.02), cy + uy * (rOuter - 0.02), 0.18, 0.42, ang, zSlitMid - 0.13, zSlitMid - 0.05);
    }
    // Top ventilation/periscope cap
    metalMb.addCylinder(cx, cy, 0.11, zRoof + hExposed - 0.05, zRoof + hExposed + 0.12, 12);
  }
}

/**
 * Watertight 4cm Fortress Anti-Tank Cannon vz. 36 (L1) aimed along fireDir centered at zAxisM.
 */
function addCannonL1(metalMb, woodMb, embrInXY, fireDir, hFloor, zAxisM) {
  const ux = fireDir[0], uy = fireDir[1];
  const tx = -uy, ty = ux;
  const ang = Math.atan2(uy, ux);
  const bx = embrInXY[0] - ux * 0.85, by = embrInXY[1] - uy * 0.85;

  // Heavy steel carriage pedestal anchored to floor
  metalMb.addRotatedBox(bx, by, 0.72, 0.86, ang, hFloor - 0.01, zAxisM - 0.24);
  // Armored gun shield & trunnion cradle
  metalMb.addRotatedBox(embrInXY[0] - ux * 0.28, embrInXY[1] - uy * 0.28, 0.12, 0.92, ang, zAxisM - 0.36, zAxisM + 0.32);
  // Breech block & cradle behind shield
  metalMb.addRotatedBox(bx - ux * 0.12, by - uy * 0.12, 0.82, 0.32, ang, zAxisM - 0.14, zAxisM + 0.14);
  // 4cm cannon barrel passing cleanly through center of L1 embrasure!
  metalMb.addRotatedBox(embrInXY[0] + ux * 0.35, embrInXY[1] + uy * 0.35, 1.55, 0.11, ang, zAxisM - 0.055, zAxisM + 0.055);
  // Recoil recuperator tube under barrel
  metalMb.addRotatedBox(embrInXY[0] - ux * 0.15, embrInXY[1] - uy * 0.15, 0.92, 0.12, ang, zAxisM - 0.18, zAxisM - 0.08);
  // Spent-shell brass chute & gunner seat
  woodMb.addRotatedBox(bx - ux * 0.75 + tx * 0.32, by - uy * 0.75 + ty * 0.32, 0.38, 0.38, ang, hFloor - 0.01, hFloor + 0.56);
}

/**
 * Watertight Heavy Twin Machine Gun (dvojče TK vz. 37) on fortress table aimed at zAxisM.
 */
function addTwinMG(metalMb, woodMb, embrInXY, fireDir, hFloor, zAxisM) {
  const ux = fireDir[0], uy = fireDir[1];
  const tx = -uy, ty = ux;
  const ang = Math.atan2(uy, ux);
  const tblX = embrInXY[0] - ux * 0.52, tblY = embrInXY[1] - uy * 0.52;

  // Heavy steel/wood casemate firing table
  woodMb.addRotatedBox(tblX, tblY, 0.78, 1.08, ang, hFloor + 0.80, hFloor + 0.88);
  for (const sgn of [-1, 1]) {
    metalMb.addRotatedBox(tblX + tx * sgn * 0.42, tblY + ty * sgn * 0.42, 0.55, 0.10, ang, hFloor - 0.01, hFloor + 0.82);
  }
  // Fortress pivot mount up to zAxisM
  metalMb.addRotatedBox(embrInXY[0] - ux * 0.36, embrInXY[1] - uy * 0.36, 0.34, 0.38, ang, hFloor + 0.86, zAxisM - 0.05);
  // Twin side-by-side TK vz. 37 receivers & barrels centered on zAxisM
  for (const sgn of [-1, 1]) {
    const ox = tx * sgn * 0.10, oy = ty * sgn * 0.10;
    metalMb.addRotatedBox(embrInXY[0] - ux * 0.42 + ox, embrInXY[1] - uy * 0.42 + oy, 0.58, 0.09, ang, zAxisM - 0.06, zAxisM + 0.06);
    metalMb.addRotatedBox(embrInXY[0] + ux * 0.22 + ox, embrInXY[1] + uy * 0.22 + oy, 0.96, 0.06, ang, zAxisM - 0.03, zAxisM + 0.03);
  }
}

export function computeTOSrubSpec(rawOpts = {}) {
  const podlazi = ['vse', 'dolni', 'horni'].includes(rawOpts.podlazi) ? rawOpts.podlazi : 'vse';
  const layout   = ['oboustranny', 'pravostranny', 'levostranny'].includes(rawOpts.layout) ? rawOpts.layout : 'oboustranny';
  const odolnost = GRADE_PARAMS[rawOpts.odolnost] ? rawOpts.odolnost : 'II';
  const zvony    = ['2z', '1z1k', '2z1k'].includes(rawOpts.zvony) ? rawOpts.zvony : '2z';
  const mode     = rawOpts.mode === 'interior' ? 'interior' : 'exterior';
  const scaleDenom = Math.max(5, Number(rawOpts.scaleDenom) || 160);
  const mmPerM   = 1000 / scaleDenom;
  const g        = GRADE_PARAMS[odolnost];

  const details = {
    embrasureSteps: true,
    periscopes: true,
    roofCurb: true,
    roofPins: true,
    grassMound: false,
    earthMound: false,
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
  // Dvoupatrová konstrukce (tabulka odolností bunkry.cz [R-ODOL]: světlé výšky 240/240 cm,
  // strop dolního patra 50 cm, základová deska 50 cm; stropnice 150/200/250 cm)
  const tBase    = 0.50;  // základová deska
  const hLower   = 2.40;  // světlá výška DOLNÍHO patra (ubikace, strojovna, filtrovna, studna)
  const tSlabLow = 0.50;  // strop dolního patra = podlaha horního (bojového) patra
  const hInt     = 2.40;  // světlá výška HORNÍHO (bojového) patra
  const zBaseBot = -(tBase + hLower + tSlabLow); // dno základové desky (-3,40 m; příkop končí na její horní ploše)
  const zLowerBot = zBaseBot + tBase;            // podlaha dolního patra (-2,90 m)
  const zLowerTop = 0.00;                        // strop dolního patra / podlaha bojového patra
  const zCut     = -0.35; // úroveň terénu (charakteristické zalomení stěny těsně nad terénem)
  const hFloor   = 0.00;  // podlaha bojového patra
  const hKorpus  = hInt;  // korunní hrana stěn bojového patra
  const hTotal   = hKorpus + hRoof; // stropnice nad terénem 3,90 / 4,40 / 4,90 m (+1,02 zvon)
  const rRoof    = 0.34;
  const overhangW = 1.25; // Cantilevered krakorec above active firing walls
  const ditchRim  = 0.10;  // horní okraj stěny ochranného (diamantového) příkopu
  const ditchDepth = 3.00; // hloubka od okraje (tabulka: šířka/hloubka 150/310 cm)

  // Horizontal coordinates (Y = 0 front wall, -Y rear)
  const xFlankActive = 9.40;
  const xEarActive   = 11.20;
  const xPassive     = 5.60;

  const xLeftFlank  = hasLeft  ? -xFlankActive : -xPassive;
  const xLeftEar    = hasLeft  ? -xEarActive   : -xPassive;
  const xRightFlank = hasRight ? +xFlankActive : +xPassive;
  const xRightEar   = hasRight ? +xEarActive   : +xPassive;

  const yFrontOut   = 0.00;
  const yFrontIn    = -tFront;
  const yEarBevel   = -1.25;
  const yEarBack    = -3.20;
  const yFlankRear  = -8.80;
  const yRearOut    = -10.20;
  const yRearIn     = yRearOut + tRear;

  // Build crisp CCW outer body polygon (all edges >= 1.80 m for clean roof filleting!)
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

  // Clean single-ring interior combat floor polygon (walls have exact tFront, tFlank, tRear!)
  const xInLeft  = xLeftFlank  + tFlank;
  const xInRight = xRightFlank - tFlank;
  const roomPolyCCW = ensureCCW([
    [xInLeft,  yRearIn],
    [xInRight, yRearIn],
    [xInRight, yFrontIn],
    [xInLeft,  yFrontIn],
  ]);

  // Embrasures (main flanking walls + rear close defense)
  const zEmbrMain = hFloor + 1.28;
  const embrasures = [];
  if (hasLeft) {
    // Left firing wall: L1 4cm cannon forward + TK vz. 37 twin-MG aft
    embrasures.push({
      id: 'L1-L', kind: 'L1', side: 'left',
      outXY: [xLeftFlank, -4.85], inXY: [xInLeft, -4.85], fireDir: [-1, 0],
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
      outXY: [xLeftFlank, -7.25], inXY: [xInLeft, -7.25], fireDir: [-1, 0],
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
      outXY: [xRightFlank, -4.85], inXY: [xInRight, -4.85], fireDir: [+1, 0],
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
      outXY: [xRightFlank, -7.25], inXY: [xInRight, -7.25], fireDir: [+1, 0],
      z: zEmbrMain, wallT: tFlank, concreteOuterW: 1.18, concreteOuterH: 0.86, innerW: 0.88, innerH: 0.68,
      steps: [
        { d: 0.00, w: 1.08, h: 0.76 },
        { d: 0.30, w: 0.82, h: 0.58 },
        { d: 0.62, w: 0.56, h: 0.40 },
        { d: 0.95, w: 0.34, h: 0.26 },
      ],
    });
  }
  // Rear armored entrance doorway + close-defense embrasure (LK vz. 26 directly flanking the entrance!)
  const doorX = hasLeft && hasRight ? 0.0 : (hasRight ? -1.40 : +1.40);
  const doorOuterW = 0.96, doorOuterH = 1.88, doorOuterSillZ = hFloor + 0.06;
  const rearEmbrX = hasLeft && hasRight ? -1.85 : (hasRight ? +0.45 : -0.45);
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

  // Armored bells & cupolas on roof (positioned forward toward protective front ears, per T-S 20 / MO-S 19)
  const bells = [];
  const bellY = -3.15;
  const leftBellX  = hasLeft  ? -7.10 : -2.80;
  const rightBellX = hasRight ? +7.10 : +2.80;
  const centerBellX = (leftBellX + rightBellX) / 2;

  if (zvony === '2z') {
    bells.push({ kind: 'AJ/N', isCupola: false, x: leftBellX,  y: bellY, rOuter: g.bellR, hExposed: 1.02 });
    bells.push({ kind: 'AJ/N', isCupola: false, x: rightBellX, y: bellY, rOuter: g.bellR, hExposed: 1.02 });
  } else if (zvony === '1z1k') {
    bells.push({ kind: 'AJ/N', isCupola: false, x: leftBellX,  y: bellY, rOuter: g.bellR, hExposed: 1.02 });
    bells.push({ kind: 'JA/M', isCupola: true,  x: rightBellX, y: bellY, rOuter: g.bellR + 0.16, hExposed: 0.94, fireAngleRad: hasRight ? 0.25 : Math.PI / 2 });
  } else {
    bells.push({ kind: 'AJ/N', isCupola: false, x: leftBellX,  y: bellY, rOuter: g.bellR, hExposed: 1.02 });
    bells.push({ kind: 'JA/M', isCupola: true,  x: centerBellX, y: -2.45, rOuter: g.bellR + 0.16, hExposed: 0.94, fireAngleRad: Math.PI / 2 });
    bells.push({ kind: 'AJ/N', isCupola: false, x: rightBellX, y: bellY, rOuter: g.bellR, hExposed: 1.02 });
  }

  // Alignment pins for removable roof slab (placed safely inside thick front & rear walls, clear of chamfers)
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

  // Crew figures in combat floor
  const crewPositions = [];
  if (hasLeft) {
    crewPositions.push({ role: 'střelec L1 (vlevo)', pose: 'gunner', x: xInLeft + 1.55, y: -4.85, facing: Math.PI });
    crewPositions.push({ role: 'střelec TK (vlevo)', pose: 'gunner', x: xInLeft + 1.35, y: -7.25, facing: Math.PI });
  }
  if (hasRight) {
    crewPositions.push({ role: 'střelec L1 (vpravo)', pose: 'gunner', x: xInRight - 1.55, y: -4.85, facing: 0 });
    crewPositions.push({ role: 'střelec TK (vpravo)', pose: 'gunner', x: xInRight - 1.35, y: -7.25, facing: 0 });
  }
  crewPositions.push({ role: 'velitel srubu', pose: 'commander', x: doorX + 0.65, y: -5.60, facing: Math.PI / 2 });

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
    opts: { mode, scaleDenom, layout, odolnost, zvony, provedeni: odolnost, podlazi: podlazi, details, equipment, lego: !!rawOpts.lego },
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
      yFrontOut, yFrontIn, yEarBevel, yEarBack, yFlankRear, yRearOut, yRearIn, doorX,
    },
    rawOuter, cornerRadii, outerRing, roomPolyCCW, embrasures, bells, pins,
    crew: { count: crewPositions.length, positions: crewPositions },
    warnings: [], doorsRecommended: false,
    variant: { id: `${layout === 'oboustranny' ? 'Oboustr.' : (layout === 'pravostranny' ? 'Pravostr.' : 'Levostr.')}-${odolnost}`, angleDeg: 180 },
  };
}

/**
 * Watertight cantilevered overhang (krakorec) over an active flanking firing wall.
 * 45-degree sloped soffit underneath so it prints cleanly with minimal/no supports.
 */
function addKrakorecOverhang(concreteMb, xWall, sideSign, y1, y2, zKorpus, zTop, projW) {
  const xIn  = xWall - sideSign * 0.14; // anchored solidly into roof wall
  const xOut = xWall + sideSign * projW;
  const zSoffitBot = zKorpus + 0.05;
  const zSoffitTop = Math.min(zTop - 0.35, zKorpus + Math.min(projW * 0.72, 0.90));
  const zTopChamfer = zTop - 0.22;
  const xTopIn = xOut - sideSign * 0.22;

  // Cross-section in (X, Z) wound CW for +Y sweep so ALL faces & end caps have strictly outward normals (+vol)
  const prof = sideSign > 0
    ? [
        [xIn,    zTop],
        [xTopIn, zTop],
        [xOut,   zTopChamfer],
        [xOut,   zSoffitTop],
        [xWall,  zSoffitBot],
        [xIn,    zSoffitBot],
      ]
    : [
        [xIn,    zSoffitBot],
        [xWall,  zSoffitBot],
        [xOut,   zSoffitTop],
        [xOut,   zTopChamfer],
        [xTopIn, zTop],
        [xIn,    zTop],
      ];

  // Sweep prism along Y from yMin to yMax (guaranteed closed watertight manifold!)
  const yMin = Math.min(y1, y2), yMax = Math.max(y1, y2);
  const n = prof.length;
  const ringA = prof.map(([x, z]) => concreteMb.addVertex(x, yMin, z));
  const ringB = prof.map(([x, z]) => concreteMb.addVertex(x, yMax, z));

  // Side quads
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    concreteMb.addQuadIdx(ringA[i], ringA[j], ringB[j], ringB[i]);
  }
  // End caps (convex profile -> fan triangulation from index 0!)
  for (let i = 1; i < n - 1; i++) {
    concreteMb.addTri(ringA[0], ringA[i + 1], ringA[i]); // yMin cap (-Y normal)
    concreteMb.addTri(ringB[0], ringB[i], ringB[i + 1]); // yMax cap (+Y normal)
  }
}

/**
 * Watertight recessed concrete diamond ditch (diamantový příkop) directly under an active flank firing wall.
 */
function addDiamondDitch(concreteMb, xWall, sideSign, y1, y2, zFloor, zRim, ditchW) {
  const yMin = Math.min(y1, y2), yMax = Math.max(y1, y2);
  const x0 = Math.min(xWall - sideSign * 0.08, xWall + sideSign * ditchW);
  const x1 = Math.max(xWall - sideSign * 0.08, xWall + sideSign * ditchW);
  const lipT = 0.34;
  // Dénko příkopu (0,10 m deska) — v interiéru na horní ploše základové desky, v exteriéru u terénu
  concreteMb.addBox(x0, yMin, zFloor, x1, yMax, zFloor + 0.10);
  // Obvodová litinová stěna příkopu (1,00 m - tabulka odolností)
  if (sideSign > 0) {
    concreteMb.addBox(x1 - lipT, yMin + 0.008, zFloor + 0.09, x1 - 0.004, yMax - 0.008, zRim);
  } else {
    concreteMb.addBox(x0 + 0.004, yMin + 0.008, zFloor + 0.09, x0 + lipT, yMax - 0.008, zRim);
  }
  concreteMb.addBox(x0 + 0.012, yMax - lipT, zFloor + 0.08, x1 - 0.012, yMax - 0.004, zRim - 0.006);
  concreteMb.addBox(x0 + 0.012, yMin + 0.004, zFloor + 0.08, x1 - 0.012, yMin + lipT, zRim - 0.006);
}

/**
 * Watertight frontal stone & earth protective glacis (zához / kamenná rovnanina) banking up the enemy-facing front wall.
 */
function buildFrontalGlacisMound(spec) {
  const mound = new MeshBuilder(1e-5);
  const { xLeftEar, xRightEar, xLeftFlank, xRightFlank, yFrontOut, yEarBevel } = spec.coords;
  const { hTotal, rRoof, zCut } = spec.dimsM;
  const zGround = zCut;
  const zTop = hTotal - rRoof * 0.85;
  const glacisDepth = 4.20;

  // Build 4-tier smooth lofted embankment from ground (zCut) up to front wall crest
  const makeRing = (t) => {
    // t = 0 at ground zCut, t = 1 at crest Z=zTop
    const outFwd = glacisDepth * (1 - t);
    const sideSpread = 1.60 * (1 - t);
    const yBack = yEarBevel + 0.10;
    const xL = (spec.hasLeft ? xLeftEar : xLeftFlank) - sideSpread;
    const xR = (spec.hasRight ? xRightEar : xRightFlank) + sideSpread;
    const xFL = xLeftFlank - sideSpread * 0.45;
    const xFR = xRightFlank + sideSpread * 0.45;
    return ensureCCW([
      [xL,  yBack],
      [xR,  yBack],
      [xFR, yFrontOut + outFwd * 0.88 + 0.12],
      [xFL, yFrontOut + outFwd * 0.88 + 0.12],
    ]);
  };

  const zSpan = zTop - zGround;
  const zLevels = [zGround, zGround + zSpan * 0.35, zGround + zSpan * 0.72, zTop];
  const tLevels = [0.0, 0.30, 0.68, 1.0];
  const rings = zLevels.map((z, idx) => makeRing(tLevels[idx]).map(([x, y]) => [x, y, z]));

  // Bottom cap at zGround
  mound.addHorizontalCap(makeRing(0.0), [], zGround, false);
  // Loft side faces
  for (let l = 0; l < rings.length - 1; l++) {
    const rA = rings[l], rB = rings[l + 1];
    for (let i = 0; i < rA.length; i++) {
      const j = (i + 1) % rA.length;
      mound.addQuadPts(rA[i], rA[j], rB[j], rB[i]);
    }
  }
  // Top crest cap
  mound.addHorizontalCap(makeRing(1.0), [], zTop, true);
  return mound;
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

export function buildTOSrubModel(spec) {
  const { mmPerM, hasLeft, hasRight, embrasures, bells, pins, crew } = spec;
  const { hFloor, hKorpus, hTotal, rRoof, tRear, doorOuterW, doorOuterH, doorOuterSillZ, overhangW, ditchW,
          zBaseBot, zLowerBot, zLowerTop, zCut, hLower, tSlabLow } = spec.dimsM;
  const { xLeftFlank, xRightFlank, xInLeft, xInRight, yFrontIn, yRearOut, yRearIn, yEarBack, yFlankRear, doorX } = spec.coords;
  const { details } = spec.opts;
  const equipment = spec.opts.lego ? {} : spec.opts.equipment; // LEGO studs: vybavení na podlaze kolizní
  const podlazi = spec.opts.podlazi || 'vse'; // 'vse' | 'dolni' | 'horni' — tisk/prohlížení pater po jednom (čepy jako u střechy)

  const outer = ensureCCW(spec.outerRing);
  const parts = {};


  const addEntranceApron = (concreteMb, metalMb) => {
    // Vchodové podestí v týlu: stupně od terénu (zCut) ke křídlu vchodu
    const { zCut } = spec.dimsM;
    concreteMb.addBox(doorX - 1.15, yRearOut - 1.35, zCut, doorX + 1.15, yRearOut + 0.06, zCut + 0.20);
    concreteMb.addBox(doorX - 1.05, yRearOut - 0.95, zCut + 0.19, doorX + 1.05, yRearOut + 0.05, zCut + 0.38);
    concreteMb.addBox(doorX - 0.95, yRearOut - 0.55, zCut + 0.37, doorX + 0.95, yRearOut + 0.04, doorOuterSillZ + 0.02);
    // Nízká chránící zídka vedle schodiště
    concreteMb.addBox(doorX + 1.08, yRearOut - 1.33, zCut, doorX + 1.45, yRearOut + 0.08, doorOuterSillZ + 1.15);
    // Roof exhaust vents & rear gutter detail on concrete/metal
    if (details.periscopes && metalMb) {
      metalMb.addCylinder(doorX - 1.50, yRearOut - 0.04, 0.14, hKorpus - 0.45, hKorpus - 0.15, 10);
    }
  };

  const addRoofBellsAndVents = (concreteMb, metalMb) => {
    for (const b of bells) {
      addArmoredBellOrCupola(metalMb, concreteMb, b.x, b.y, hTotal, {
        isCupola: b.isCupola,
        rOuter: b.rOuter,
        hExposed: b.hExposed,
        fireAngleRad: b.fireAngleRad,
      });
    }
    if (details.periscopes) {
      // Armored air intake & exhaust mushrooms on roof
      const ventX = hasLeft && hasRight ? [-2.40, +2.40] : [doorX];
      for (const vx of ventX) {
        metalMb.addCylinder(vx, yRearIn + 0.95, 0.16, hTotal - 0.08, hTotal + 0.34, 12);
        metalMb.addFrustum(vx, yRearIn + 0.95, 0.28, 0.10, hTotal + 0.30, hTotal + 0.46, 12);
      }
    }
  };

  const roofGrassCutouts = () => {
    const clearM = 0.25 / Math.max(1, mmPerM);
    const cuts = bells.map(b => ({ x: b.x, y: b.y, r: b.rOuter + 0.44 + clearM }));
    if (details.periscopes) {
      const ventX = hasLeft && hasRight ? [-2.40, +2.40] : [doorX];
      for (const vx of ventX) cuts.push({ x: vx, y: yRearIn + 0.95, r: 0.30 + clearM });
    }
    return cuts;
  };

  const addOverhangs = (concreteMb) => {
    if (hasLeft)  addKrakorecOverhang(concreteMb, xLeftFlank,  -1, yEarBack - 0.08, yFlankRear + 0.08, hKorpus, hTotal, overhangW);
    if (hasRight) addKrakorecOverhang(concreteMb, xRightFlank, +1, yEarBack - 0.08, yFlankRear + 0.08, hKorpus, hTotal, overhangW);
  };

  const addDitches = (concreteMb) => {
    const zFloor = spec.opts.mode === 'exterior' ? spec.dimsM.zCut - 0.12 : spec.dimsM.zLowerBot;
    if (hasLeft)  addDiamondDitch(concreteMb, xLeftFlank,  -1, yEarBack - 0.10, yFlankRear + 0.10, zFloor, spec.dimsM.ditchRim, ditchW);
    if (hasRight) addDiamondDitch(concreteMb, xRightFlank, +1, yEarBack - 0.10, yFlankRear + 0.10, zFloor, spec.dimsM.ditchRim, ditchW);
  };

  // ==== DISPOZICE DLE NÁKRESŮ T-S 20 / StM-S 50 (parametricky pro oboustranný i jednostranný srub, odolnost I–III!) ====
  const yFrontSafe = yFrontIn - 0.12; // vždy uvnitř čelní stěny (i při odolnosti III: yFrontIn = -2,75)
  const yRearSafe  = yRearIn  + 0.12; // vždy uvnitř týlní stěny (i při odolnosti III: yRearIn = -8,95)

  // SAS protiplynová předsíň (betonové stěny v korpC, ocelové rámy v korpM — vždy uvnitř objektu)
  const addSasWalls = (concreteMb, metalMb) => {
    const sasHalf = doorOuterW / 2 + 0.24;
    concreteMb.addBox(doorX - sasHalf - 0.22, yRearIn + 0.02, hFloor - 0.01, doorX - sasHalf, yRearIn + 1.48, hKorpus - 0.04);
    concreteMb.addBox(doorX + sasHalf, yRearIn + 0.02, hFloor - 0.01, doorX + sasHalf + 0.22, yRearIn + 1.48, hKorpus - 0.04);
    // Překlad nad vstupem z SAS do střední chodby (průchod volný!)
    concreteMb.addBox(doorX - sasHalf + 0.01, yRearIn + 1.24, hFloor + 1.88, doorX + sasHalf - 0.01, yRearIn + 1.47, hKorpus - 0.05);
    // Ocelové zárubně protiplynových dveří SAS
    metalMb.addBox(doorX - sasHalf + 0.01, yRearIn + 1.38, hFloor, doorX - sasHalf + 0.09, yRearIn + 1.46, hFloor + 1.86);
    metalMb.addBox(doorX + sasHalf - 0.09, yRearIn + 1.38, hFloor, doorX + sasHalf - 0.01, yRearIn + 1.46, hFloor + 1.86);
  };

  // Parametrické X-pozice příček dolního patra (vždy striktně uvnitř [xInLeft + 0.2 .. xInRight - 0.2])
  const lowerPartitionXs = () => {
    const xs = [];
    const cL = doorX - 1.35, cR = doorX + 1.35;
    if (cL > xInLeft + 1.40)  xs.push({ x: cL, doorY0: -6.15, doorY1: -5.15 });
    if (cR < xInRight - 1.40) xs.push({ x: cR, doorY0: -6.15, doorY1: -5.15 });
    if (hasLeft && xInLeft + 3.40 < cL - 1.35)   xs.push({ x: xInLeft + 3.40,  doorY0: -5.25, doorY1: -4.25 });
    if (hasRight && xInRight - 3.40 > cR + 1.35) xs.push({ x: xInRight - 3.40, doorY0: -5.25, doorY1: -4.25 });
    return xs;
  };

  const addLowerPartitions = (concreteMb) => {
    const zL0 = zLowerBot + 0.02, zL1 = zLowerBot + hLower - 0.02;
    const yR = yRearIn + 0.04, yF = yFrontIn - 0.04;
    for (const p of lowerPartitionXs()) {
      concreteMb.addBox(p.x - 0.20, yR, zL0, p.x + 0.20, p.doorY0, zL1);
      concreteMb.addBox(p.x - 0.20, p.doorY1, zL0, p.x + 0.20, yF, zL1);
      concreteMb.addBox(p.x - 0.18, p.doorY0 - 0.03, zL0 + 1.88, p.x + 0.18, p.doorY1 + 0.03, zL1 - 0.006);
    }
  };

  // Horní patro: velitel SV · radiotelefonista Ra · telefonista T (striktně uvnitř centrální zóny!)
  const addUpperCommand = (eqMetal, eqWood) => {
    if (!equipment.tables) return;
    const zF = hFloor - 0.01;
    // Umístit pult velitele na stranu s větším prostorem od šachty (doorX ± 1.05)
    const cmdSide = hasRight ? +1 : -1;
    const cx = doorX + cmdSide * 1.95;
    if (cx - 0.55 > xInLeft + 0.20 && cx + 0.55 < xInRight - 0.20) {
      eqWood.addBox(cx - 0.55, -4.55, zF, cx + 0.55, -3.85, zF + 0.78); // pult velitele SV s mapou
      eqMetal.addBox(cx - 0.45, -4.45, zF + 0.78, cx + 0.45, -4.05, zF + 1.12); // telefonní ústředna T/Ra
    }
    const opSide = -cmdSide;
    const rx = doorX + opSide * 1.85;
    if (rx - 0.45 > xInLeft + 0.20 && rx + 0.45 < xInRight - 0.20) {
      eqWood.addBox(rx - 0.45, -5.65, zF, rx + 0.45, -5.15, zF + 0.72); // stolek telefonisty T
    }
  };

  // Horní patro: sklady munice Md4/Mlk a nádrže (striktně uvnitř [xInLeft..xInRight] × [yRearSafe..yFrontSafe])
  const addUpperStores = (eqMetal, eqWood) => {
    if (!equipment.crates) return;
    const zF = hFloor - 0.01;
    for (let l = 0; l < 2; l++) {
      if (hasLeft)  eqWood.addBox(xInLeft + 0.55, yFrontSafe - 0.95, zF + 0.44 * l, xInLeft + 1.75, yFrontSafe - 0.15, zF + 0.36 + 0.44 * l);
      if (hasRight) eqWood.addBox(xInRight - 1.75, yFrontSafe - 0.95, zF + 0.44 * l, xInRight - 0.55, yFrontSafe - 0.15, zF + 0.36 + 0.44 * l);
    }
    if (hasLeft)  eqWood.addBox(xInLeft + 2.05, yFrontSafe - 0.80, zF, xInLeft + 2.95, yFrontSafe - 0.15, zF + 0.82);
    if (hasRight) eqWood.addBox(xInRight - 2.95, yFrontSafe - 0.80, zF, xInRight - 2.05, yFrontSafe - 0.15, zF + 0.82);
    // Nádrže na vodu N uvnitř chodby
    const nx = hasLeft ? (doorX - 1.75) : (doorX + 1.75);
    if (nx - 0.42 > xInLeft + 0.25 && nx + 0.42 < xInRight - 0.25) {
      eqMetal.addCylinder(nx, yRearSafe + 1.75, 0.34, zF, zF + 1.40, 12);
    }
  };

  // Dolní patro: sdílená technologie a vybavení (striktně uvnitř místností pro VŠECHNY 3 dispozice a odolnosti I–III!)
  const addLowerEquipment = (eqMetal, eqWood, eqCrew) => {
    const zF = zLowerBot + 0.02;
    const engX = hasRight ? (doorX + 2.90) : (xInRight - 1.45);  // strojovna (pravá strana)
    const bunkX0 = hasLeft ? (xInLeft + 0.45) : (xInLeft + 0.35); // ubikace (levá strana)
    const bunkX1 = Math.min(bunkX0 + 1.95, doorX - 1.65);
    const wcX0 = Math.max(xInLeft + 0.35, doorX - 2.55);
    const wcX1 = Math.min(wcX0 + 0.95, doorX - 1.62);

    if (equipment.tables) {
      // Strojovna: dieselelektrický agregát + filtrovna (vždy uvnitř pravé zóny)
      const ag0 = Math.max(doorX + 1.60, engX - 0.95), ag1 = Math.min(xInRight - 0.30, engX + 0.95);
      if (ag1 - ag0 >= 0.95) {
        eqMetal.addBox(ag0, -7.15, zF, ag1, -6.15, zF + 1.02);
        eqMetal.addCylinder((ag0 + ag1) / 2, -6.65, 0.32, zF + 1.00, zF + 1.55, 12);
        // Filtrovna: dvojice kolektivních filtrů u přední stěny
        eqMetal.addCylinder(ag0 + 0.42, yFrontSafe - 0.65, 0.32, zF, zF + 1.32, 14);
        eqMetal.addCylinder(Math.min(ag1 - 0.36, ag0 + 1.18), yFrontSafe - 0.65, 0.32, zF, zF + 1.32, 14);
      }
    }
    if (equipment.crates) {
      // Palivové sudy 200 l v zadní pravé části
      const f0 = Math.max(doorX + 1.85, engX - 0.65);
      if (f0 + 0.85 < xInRight - 0.35) {
        eqMetal.addCylinder(f0, yRearSafe + 0.45, 0.28, zF, zF + 0.88, 12);
        eqMetal.addCylinder(f0 + 0.72, yRearSafe + 0.45, 0.28, zF, zF + 0.88, 12);
      }
      // Ubikace (levé křídlo): palandy ve 3 úrovních + skříň proviantu
      if (bunkX1 - bunkX0 >= 1.10) {
        for (let l = 0; l < 3; l++) {
          eqWood.addBox(bunkX0, -4.95, zF + 0.55 * l, bunkX1, -4.52, zF + 0.16 + 0.55 * l);
          eqWood.addBox(bunkX0, -4.45, zF + 0.55 * l, bunkX1, -4.02, zF + 0.16 + 0.55 * l);
        }
        eqWood.addBox(bunkX0, yFrontSafe - 0.55, zF, Math.min(bunkX0 + 1.35, bunkX1), yFrontSafe - 0.12, zF + 1.75);
        eqWood.addBox(bunkX0, yRearSafe + 0.25, zF, Math.min(bunkX0 + 1.25, bunkX1), yRearSafe + 1.05, zF + 0.48);
      }
      // Munice Mk v zadní střední hale pod schodištěm
      eqWood.addBox(doorX - 0.68, yRearSafe + 0.55, zF, doorX + 0.68, yRearSafe + 1.25, zF + 0.90);
    }
    if (equipment.tables && equipment.crates) {
      // WC kabinka u týlu (vždy bezpečně uvnitř levé zóny)
      if (wcX1 - wcX0 >= 0.75) {
        eqWood.addBox(wcX0, yRearSafe + 0.04, zF, wcX0 + 0.06, yRearSafe + 0.82, zF + 1.98);
        eqWood.addBox(wcX1 - 0.06, yRearSafe + 0.04, zF, wcX1, yRearSafe + 0.82, zF + 1.98);
        eqWood.addBox(wcX0 + 0.08, yRearSafe + 0.06, zF, wcX1 - 0.08, yRearSafe + 0.13, zF + 1.98);
        eqWood.addBox(wcX0 + 0.12, yRearSafe + 0.16, zF, wcX1 - 0.12, yRearSafe + 0.48, zF + 0.42);
      }
      // Nářadí Y (v pravém aktivním křídle)
      if (hasRight && xInRight - 2.65 > doorX + 2.0) {
        eqWood.addBox(xInRight - 2.45, -4.75, zF, xInRight - 1.90, -3.55, zF + 1.68);
      }
      // Vodní nádrže N (v levé zóně)
      if (hasLeft) {
        eqMetal.addCylinder(xInLeft + 4.15, -6.70, 0.36, zF, zF + 1.42, 12);
        eqMetal.addCylinder(xInLeft + 4.95, -6.70, 0.36, zF, zF + 1.42, 12);
      }
    }
    if (equipment.ventilator) {
      // Studna s ručním čerpadlem (střední hala pod schodištěm)
      eqMetal.addCylinder(doorX - 0.32, -6.75, 0.38, zF - 0.04, zF + 0.72, 14);
      eqMetal.addBox(doorX + 0.22, -7.05, zF, doorX + 0.72, -6.55, zF + 0.96);
    }
    if (equipment.crew && eqCrew) {
      const crX = Math.min(xInRight - 0.85, Math.max(doorX + 1.95, engX));
      addSoldier1938(eqCrew, crX, -5.45, Math.PI / 2, zLowerBot, 'gunner');
    }
  };

  // ==== PODLAŽNÍ DÍLY (odělitelné konstrukce; parting = strop dolního patra z = 0) ====
  const buildFloorPiece = (which) => { // 'dolni' | 'horni'
    const korpC = new MeshBuilder(1e-5);
    const korpM = new MeshBuilder(1e-5);
    const holeRoom = ensureCW(spec.roomPolyCCW);
    const outerOps = new Map(), roomOps = new Map();
    const pushOp = (m, seg, op) => {
      if (!seg) return;
      if (!m.has(seg.idx)) m.set(seg.idx, []);
      m.get(seg.idx).push(op);
    };
    if (which === 'horni') {
      for (const em of embrasures) {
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
        korpC.addSteppedTunnel([rOut, rIn], false);
        const dx = sOut.b[0] - sOut.a[0], dy = sOut.b[1] - sOut.a[1];
        const dirU = [dx / sOut.len, dy / sOut.len], normalIn = [-dy / sOut.len, dx / sOut.len];
        const cXY = [sOut.a[0] + sOut.u * dx, sOut.a[1] + sOut.u * dy];
        const steps = details.embrasureSteps ? em.steps : [em.steps[0], em.steps[em.steps.length - 1]];
        addSteppedEmbrasureInsert(korpM, cXY, dirU, normalIn, em.z, em.wallT, steps, em.concreteOuterW - 0.01, em.concreteOuterH - 0.01, false);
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
        const rIn = [rInRaw[1], rInRaw[0], rInRaw[3], rInRaw[2]];
        korpC.addSteppedTunnel([rOut, rIn], false);
        korpM.addBox(doorX - doorOuterW / 2 + 0.04, yRearOut + 0.35, doorOuterSillZ + 0.03, doorX + doorOuterW / 2 - 0.04, yRearOut + 0.55, doorOuterSillZ + doorOuterH - 0.03);
      }
    }

    if (which === 'horni') {
      // ---- HORNÍ (BOJOVÉ) PATRO: stěny nad korunami dolních stěn, sazebníky (otvory) pro čepy dolního dílu,
      //      + strop dolního patra jako vlastní uzavřená deska (zvedá se s bojovým patrem — Vilda 11.12.) ----
      const zSock = zLowerTop + pins.h + pins.clearH;
      const socketRingsCW = [];
      for (const pp of pins.list) {
        const rc = [];
        for (let k = 0; k < 12; k++) { const an = (2 * Math.PI * k) / 12; rc.push([pp.x + (pins.r + pins.clearR) * Math.cos(an), pp.y + (pins.r + pins.clearR) * Math.sin(an)]); }
        socketRingsCW.push(ensureCW(rc));
      }
      korpC.addHorizontalCap(outer, [holeRoom, ...socketRingsCW], zLowerTop, false);  // dno bojového patra (sedí na korunách)
      for (const ring of socketRingsCW) {
        for (let k = 0; k < ring.length; k++) korpC.addVerticalWall(ring[k], ring[(k + 1) % ring.length], zLowerTop, zSock);
        korpC.addHorizontalCap(ring, [], zSock, false);
      }
      for (let i = 0; i < outer.length; i++) addWallWithMultiOpenings(korpC, outer[i], outer[(i + 1) % outer.length], zLowerTop, hKorpus, outerOps.get(i) || []);
      for (let i = 0; i < holeRoom.length; i++) addWallWithMultiOpenings(korpC, holeRoom[i], holeRoom[(i + 1) % holeRoom.length], zLowerTop, hKorpus, roomOps.get(i) || []);
      korpC.addHorizontalCap(outer, [holeRoom], hKorpus, true);
      // STROP dolního patra: deska v interiéru (top = podlaha bojového patra), oddělená skořepina v jednom STL
      const slabStairHole = ensureCW([[doorX - 0.95, -5.95], [doorX + 0.95, -5.95], [doorX + 0.95, -3.05], [doorX - 0.95, -3.05]]);
      const slabRing = ensureCCW(insetPolygonCCW(spec.roomPolyCCW, 0.0003));  // deska o 0,3·mm/model méně — přiléhá na stěny s mezou (vyhýbá se sdíleným hranám se shell stěn)
      for (let k = 0; k < slabRing.length; k++) korpC.addVerticalWall(slabRing[k], slabRing[(k + 1) % slabRing.length], zLowerTop - tSlabLow, zLowerTop);
      korpC.addHorizontalCap(slabRing, [slabStairHole], zLowerTop - tSlabLow, false);  // strop dolního patra (spodek desky)
      addLegoFloorTop(korpC, slabRing, [slabStairHole], zLowerTop, spec.opts.lego, spec.mmPerM);    // podlaha bojového patra (vršek desky)
      for (let k = 0; k < slabStairHole.length; k++) korpC.addVerticalWall(slabStairHole[k], slabStairHole[(k + 1) % slabStairHole.length], zLowerTop - tSlabLow, zLowerTop);
      // Příčky bojového patra + SAS předsíň (beton do korpC, ocelové zárubně do korpM) + horní čepy pro stropnici!
      const partT = 0.40, zPartTop = hKorpus - 0.04;
      const addUpperPart = (xPos) => {
        korpC.addBox(xPos - partT / 2, -6.25, hFloor - 0.02, xPos + partT / 2, yFrontIn + 0.04, zPartTop);
        korpC.addBox(xPos - partT / 2, yRearIn - 0.04, hFloor - 0.02, xPos + partT / 2, -7.30, zPartTop);
        korpC.addBox(xPos - partT / 2 + 0.008, -7.34, hFloor + 1.85, xPos + partT / 2 - 0.008, -6.21, zPartTop - 0.008);
      };
      if (hasLeft)  addUpperPart(xInLeft + 4.00);
      if (hasRight) addUpperPart(xInRight - 4.00);
      addSasWalls(korpC, korpM);
      if (details.roofPins) {
        for (const pp of pins.list) korpC.addFrustum(pp.x, pp.y, pins.r, pins.r * 0.84, hKorpus - 0.02, hKorpus + pins.h, 12);
      }
    } else {
      // ---- DOLNÍ PATRO: dno s razítkem, ubikace/strojovna/filtrovna/studna, zakončení 4 čepy na koruně z = 0 ----
      addGenericBottomStamp(korpC, outer, `TO Srub ${spec.odolnost}`, mmPerM, {
        centerX: (xLeftFlank + xRightFlank) / 2, centerY: -5.20, maxWidthM: Math.min(8.5, spec.dimsM.wBody * 0.55), maxHeightM: 2.20, zBase: zBaseBot,
      });
      addLegoFloorTop(korpC, ensureCCW(spec.roomPolyCCW), [], zLowerBot, spec.opts.lego, spec.mmPerM);
      for (let i = 0; i < outer.length; i++) addWallWithMultiOpenings(korpC, outer[i], outer[(i + 1) % outer.length], zBaseBot, zLowerTop, []);
      for (let i = 0; i < holeRoom.length; i++) addWallWithMultiOpenings(korpC, holeRoom[i], holeRoom[(i + 1) % holeRoom.length], zLowerBot, zLowerTop, []);
      const stX = doorX;
      korpC.addHorizontalCap(outer, [holeRoom], zLowerTop, true);
      // 4 horní čepy dolního patra (zapadají do 4 sazebníků na spodní hraně horního patra!)
      for (const pp of pins.list) korpC.addFrustum(pp.x, pp.y, pins.r, pins.r * 0.84, zLowerTop - 0.02, zLowerTop + pins.h, 12);
      // Parametrické příčky a schodiště dolního patra
      addLowerPartitions(korpC);
      for (let k = 0; k < 10; k++) {
        const zT = -(k + 1) * 0.29;
        korpC.addBox(stX - 0.88, -3.10 - k * 0.264, zT - 0.04, stX + 0.92, -3.10 - (k + 1) * 0.264, zT);
      }
    }
    // výbava odpovídajícího patra
    const eqMetal = new MeshBuilder(1e-5);
    const eqWood  = new MeshBuilder(1e-5);
    const eqCrew  = new MeshBuilder(1e-5);
    if (which === 'horni') {
      if (equipment.tables) addUpperCommand(eqMetal, eqWood);
      if (equipment.crates) addUpperStores(eqMetal, eqWood);
      if (equipment.tables) {
        for (const em of embrasures) {
          if (em.kind === 'L1') addCannonL1(eqMetal, eqWood, em.inXY, em.fireDir, hFloor, em.z);
          else if (em.kind === 'TK') addTwinMG(eqMetal, eqWood, em.inXY, em.fireDir, hFloor, em.z);
          else eqWood.addBox(em.inXY[0] - 0.42, em.inXY[1] + 0.06, hFloor + 0.84, em.inXY[0] + 0.42, em.inXY[1] + 0.56, hFloor + 0.92);
        }
      }
      if (equipment.ventilator) {
        const fx = doorX + (hasRight ? 1.55 : -1.55);
        eqMetal.addCylinder(fx, yFrontSafe - 0.55, 0.32, hFloor - 0.01, hFloor + 1.32, 14);
        eqMetal.addCylinder(fx + (hasRight ? 0.74 : -0.74), yFrontSafe - 0.55, 0.32, hFloor - 0.01, hFloor + 1.32, 14);
      }
      if (equipment.crates) {
        if (hasLeft)  eqWood.addBox(xInLeft + 2.20, yFrontSafe - 0.70, hFloor - 0.01, xInLeft + 3.45, yFrontSafe - 0.12, hFloor + 0.72);
        if (hasRight) eqWood.addBox(xInRight - 3.45, yFrontSafe - 0.70, hFloor - 0.01, xInRight - 2.20, yFrontSafe - 0.12, hFloor + 0.72);
      }
      if (equipment.crew) {
        for (const cp of crew.positions) addSoldier1938(eqCrew, cp.x, cp.y, cp.facing, hFloor, cp.pose);
      }
    } else {
      addLowerEquipment(eqMetal, eqWood, eqCrew);
      addDitches(korpC);
      addEntranceApron(korpC, null);
    }
    if (which === 'horni') {
      // stropnice se zvony (oddělávací) — stejná jako u celku
      const roofC = new MeshBuilder(1e-5);
      const roofM = new MeshBuilder(1e-5);
      const zFillet = hTotal - rRoof;
      for (let i = 0; i < outer.length; i++) roofC.addVerticalWall(outer[i], outer[(i + 1) % outer.length], hKorpus, zFillet);
      addRoundedRoofLoft(roofC, spec.rawOuter, spec.cornerRadii, zFillet, hTotal, rRoof, 6, 2);
      if (details.roofPins) {
        const holeRingsCW = [];
        for (const pp of pins.list) {
          const rc = [];
          for (let k = 0; k < 12; k++) { const an = (2 * Math.PI * k) / 12; rc.push([pp.x + (pins.r + pins.clearR) * Math.cos(an), pp.y + (pins.r + pins.clearR) * Math.sin(an)]); }
          const rcw = ensureCW(rc);
          holeRingsCW.push(rcw);
          const zSockR = hKorpus + pins.h + pins.clearH;
          for (let k = 0; k < 12; k++) roofC.addVerticalWall(rcw[k], rcw[(k + 1) % 12], hKorpus, zSockR);
          roofC.addHorizontalCap(rc, [], zSockR, false);
        }
        roofC.addHorizontalCap(outer, holeRingsCW, hKorpus, false);
      } else {
        roofC.addHorizontalCap(outer, [], hKorpus, false);
      }
      addOverhangs(roofC);
      addRoofBellsAndVents(roofC, roofM);
      const korpBare2 = mergeAll([korpC, korpM]);
      const korpusFull2 = mergeAll([korpC, korpM, eqMetal, eqWood, eqCrew]);
      const eqOnly2 = mergeAll([eqMetal, eqWood, eqCrew]);
      const roofFull2 = mergeAll([roofC, roofM]);
      const subsKorpus2 = [
        { key: 'concrete', color: MATERIAL_COLORS.concrete, positionsMm: korpC.toPositionArray(mmPerM) },
        ...(korpM.faces.length ? [{ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: korpM.toPositionArray(mmPerM) }] : []),
      ];
      const out = {
        spec,
        parts: {
          korpus: { label: 'Bojové patro (sazebníky dole, se stropem spodního patra)', mesh: korpBare2, combinedMesh: korpusFull2, qa: korpBare2.verifyManifold(), combinedQa: korpusFull2.verifyManifold(), submeshes: subsKorpus2 },
          strecha: { label: 'Stropnice se zvony (oddělávací)', mesh: roofFull2, qa: roofFull2.verifyManifold(), submeshes: [
            { key: 'concrete', color: MATERIAL_COLORS.concrete, positionsMm: roofC.toPositionArray(mmPerM) },
            ...(roofM.faces.length ? [{ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: roofM.toPositionArray(mmPerM) }] : []),
          ] },
        },
      };
      const eqSubs2 = [];
      if (eqWood.faces.length)  eqSubs2.push({ key: 'woodFurniture', color: MATERIAL_COLORS.woodFurniture, positionsMm: eqWood.toPositionArray(mmPerM) });
      if (eqMetal.faces.length) eqSubs2.push({ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: eqMetal.toPositionArray(mmPerM) });
      if (eqCrew.faces.length)  eqSubs2.push({ key: 'crew', color: MATERIAL_COLORS.crew, positionsMm: eqCrew.toPositionArray(mmPerM) });
      if (eqSubs2.length) out.parts.equipment = { label: 'Výzbroj bojového patra', mesh: eqOnly2, qa: eqOnly2.verifyManifold(), submeshes: eqSubs2 };
      if (details.grassMound) {
        const grass = new MeshBuilder(1e-5);
        addRoofGrassCap(grass, spec.rawOuter, spec.cornerRadii, hTotal, rRoof, 0.14, 0.24, 2, roofGrassCutouts());
        out.parts.grass = { label: 'Terénní zához na stropnici (tráva)', mesh: grass, qa: grass.verifyManifold(), submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: grass.toPositionArray(mmPerM) }] };
      }
      return out;
    }
    const korpBare3 = mergeAll([korpC, korpM]);
    const korpusFull3 = mergeAll([korpC, korpM, eqMetal, eqWood, eqCrew]);
    const eqOnly3 = mergeAll([eqMetal, eqWood, eqCrew]);
    const parts3 = {
      korpus: { label: 'Dolní patro (otevřené — dispozice viditelná, čepy nahoře)', mesh: korpBare3, combinedMesh: korpusFull3, qa: korpBare3.verifyManifold(), combinedQa: korpusFull3.verifyManifold(), submeshes: [
        { key: 'concrete', color: MATERIAL_COLORS.concrete, positionsMm: korpC.toPositionArray(mmPerM) },
        ...(korpM.faces.length ? [{ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: korpM.toPositionArray(mmPerM) }] : []),
      ] },
    };
    const eqSubs3 = [];
    if (eqWood.faces.length)  eqSubs3.push({ key: 'woodFurniture', color: MATERIAL_COLORS.woodFurniture, positionsMm: eqWood.toPositionArray(mmPerM) });
    if (eqMetal.faces.length) eqSubs3.push({ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: eqMetal.toPositionArray(mmPerM) });
    if (eqCrew.faces.length)  eqSubs3.push({ key: 'crew', color: MATERIAL_COLORS.crew, positionsMm: eqCrew.toPositionArray(mmPerM) });
    if (eqSubs3.length) parts3.equipment = { label: 'Technika dolního patra (strojovna, filtrovna, proviant)', mesh: eqOnly3, qa: eqOnly3.verifyManifold(), submeshes: eqSubs3 };
    return { spec, parts: parts3 };
  };

  if (spec.opts.mode === 'interior' && podlazi !== 'vse') return buildFloorPiece(podlazi);


  if (spec.opts.mode === 'exterior') {
    const concrete = new MeshBuilder(1e-5);
    const metal = new MeshBuilder(1e-5);
    const zWallTop = hTotal - rRoof;
    const ops = new Map();
    const pushOp = (seg, op) => { if (!seg) return; if (!ops.has(seg.idx)) ops.set(seg.idx, []); ops.get(seg.idx).push(op); };

    for (const em of embrasures) {
      const seg = findSegmentContaining(outer, em.outXY[0], em.outXY[1], 0.12);
      if (!seg) continue;
      const du = (em.concreteOuterW / 2) / seg.len;
      const op = { u0: seg.u - du, u1: seg.u + du, z0: em.z - em.concreteOuterH / 2, z1: em.z + em.concreteOuterH / 2 };
      pushOp(seg, op);
      const r0 = openingRingOnSegment(seg.a, seg.b, op.u0, op.u1, op.z0, op.z1);
      const dx = seg.b[0] - seg.a[0], dy = seg.b[1] - seg.a[1];
      const dirU = [dx / seg.len, dy / seg.len], normalIn = [-dy / seg.len, dx / seg.len];
      const cXY = [seg.a[0] + seg.u * dx, seg.a[1] + seg.u * dy];
      const r1 = centeredRectRing(cXY, dirU, normalIn, em.wallT * 0.85, em.concreteOuterW - 0.02, em.z, em.concreteOuterH - 0.02);
      concrete.addSteppedTunnel([r0, r1], true);
      const steps = details.embrasureSteps ? em.steps : [em.steps[0], em.steps[em.steps.length - 1]];
      addSteppedEmbrasureInsert(metal, cXY, dirU, normalIn, em.z, em.wallT, steps, em.concreteOuterW - 0.01, em.concreteOuterH - 0.01, true);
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
      // Recessed armored steel door leaf
      metal.addBox(doorX - doorOuterW / 2 + 0.04, yRearOut + 0.35, doorOuterSillZ + 0.03, doorX + doorOuterW / 2 - 0.04, yRearOut + 0.55, doorOuterSillZ + doorOuterH - 0.03);
    }

    // spodní kapka + razítko (zBase = úroveň terénu — zároveň uzavírá model)
    addGenericBottomStamp(concrete, outer, `TO Srub ${spec.odolnost}`, mmPerM, {
      centerX: (xLeftFlank + xRightFlank) / 2, centerY: -5.20, maxWidthM: Math.min(8.5, spec.dimsM.wBody * 0.55), maxHeightM: 2.20, zBase: zCut,
    });
    for (let i = 0; i < outer.length; i++) {
      addWallWithMultiOpenings(concrete, outer[i], outer[(i + 1) % outer.length], spec.dimsM.zCut, zWallTop, ops.get(i));
    }
    addRoundedRoofLoft(concrete, spec.rawOuter, spec.cornerRadii, zWallTop, hTotal, rRoof, 6, 2);
    addOverhangs(concrete);
    addDitches(concrete);
    addEntranceApron(concrete, metal);
    addRoofBellsAndVents(concrete, metal);

    const printable = mergeAll([concrete, metal]);
    parts.exterior = {
      label: 'Exteriér (1 díl, od terénu)',
      mesh: printable,
      qa: printable.verifyManifold(),
      submeshes: [
        { key: 'concrete', color: MATERIAL_COLORS.concrete, positionsMm: concrete.toPositionArray(mmPerM) },
        { key: 'metal',    color: MATERIAL_COLORS.metal,    positionsMm: metal.toPositionArray(mmPerM) },
      ],
    };

    if (details.grassMound) {
      const grass = new MeshBuilder(1e-5);
      addRoofGrassCap(grass, spec.rawOuter, spec.cornerRadii, hTotal, rRoof, 0.14, 0.24, 2, roofGrassCutouts());
      parts.grass = {
        label: 'Terénní zához na stropnici (tráva)',
        mesh: grass, qa: grass.verifyManifold(),
        submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: grass.toPositionArray(mmPerM) }],
      };
    }
    if (details.earthMound) {
      const mound = buildFrontalGlacisMound(spec);
      parts.mound = {
        label: 'Čelní ochranný zához (glacis)',
        mesh: mound, qa: mound.verifyManifold(),
        submeshes: [{ key: 'grass', color: 0x628b48, positionsMm: mound.toPositionArray(mmPerM) }],
      };
    }
  } else {
    // INTERIOR MODE — Removable massive roof slab (with bells & krakorce) + detailed combat floor korpus!
    const korpC = new MeshBuilder(1e-5);
    const korpM = new MeshBuilder(1e-5);
    const holeRoom = ensureCW(spec.roomPolyCCW);
    const outerOps = new Map(), roomOps = new Map();
    const pushOp = (m, seg, op) => { if (!seg) return; if (!m.has(seg.idx)) m.set(seg.idx, []); m.get(seg.idx).push(op); };

    for (const em of embrasures) {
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
      korpC.addSteppedTunnel([rOut, rIn], false);
      const dx = sOut.b[0] - sOut.a[0], dy = sOut.b[1] - sOut.a[1];
      const dirU = [dx / sOut.len, dy / sOut.len], normalIn = [-dy / sOut.len, dx / sOut.len];
      const cXY = [sOut.a[0] + sOut.u * dx, sOut.a[1] + sOut.u * dy];
      const steps = details.embrasureSteps ? em.steps : [em.steps[0], em.steps[em.steps.length - 1]];
      addSteppedEmbrasureInsert(korpM, cXY, dirU, normalIn, em.z, em.wallT, steps, em.concreteOuterW - 0.01, em.concreteOuterH - 0.01, false);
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
      const rIn = [rInRaw[1], rInRaw[0], rInRaw[3], rInRaw[2]];
      korpC.addSteppedTunnel([rOut, rIn], false);
    }

    // spodní kapka + razítko (rozvaděč = základová deska)
    addGenericBottomStamp(korpC, outer, `TO Srub ${spec.odolnost}`, mmPerM, {
      centerX: (xLeftFlank + xRightFlank) / 2, centerY: -5.20, maxWidthM: Math.min(8.5, spec.dimsM.wBody * 0.55), maxHeightM: 2.20, zBase: zBaseBot,
    });
    // ---- VRSTVENÁ DVĚ PATRA: základ → dolní patro → stropní deska → bojové patro ----
    // Spodní kapka (dno) = razítko. Hranice vrstev se v kápaní vzájemně krytými hranami zruší.
    // podlaha dolního patra (horní plocha základové desky)
    addLegoFloorTop(korpC, ensureCCW(spec.roomPolyCCW), [], zLowerBot, spec.opts.lego, spec.mmPerM);
    // Obvodove stěny s otvory bojové úrovně
    for (let i = 0; i < outer.length; i++) addWallWithMultiOpenings(korpC, outer[i], outer[(i + 1) % outer.length], zBaseBot, hKorpus, outerOps.get(i));
    // vnitřní tvář stěn: dolní pásmo (do stropu dolního patra) a bojové pásmo (nad stropní deskou)
    for (let i = 0; i < holeRoom.length; i++) addWallWithMultiOpenings(korpC, holeRoom[i], holeRoom[(i + 1) % holeRoom.length], zLowerBot, zLowerTop - tSlabLow, []);
    for (let i = 0; i < holeRoom.length; i++) addWallWithMultiOpenings(korpC, holeRoom[i], holeRoom[(i + 1) % holeRoom.length], zLowerTop, hKorpus, roomOps.get(i));
    // Strop dolního patra (0,50 m) uvnitř stěn — otvor šachty schodiště
    const stX = doorX;
    const stairHoleCW = ensureCW([[stX - 0.95, -5.95], [stX + 0.95, -5.95], [stX + 0.95, -3.05], [stX - 0.95, -3.05]]);
    korpC.addHorizontalCap(ensureCCW(spec.roomPolyCCW), [stairHoleCW], zLowerTop - tSlabLow, false);
    addLegoFloorTop(korpC, ensureCCW(spec.roomPolyCCW), [stairHoleCW], zLowerTop, spec.opts.lego, spec.mmPerM);
    for (let k = 0; k < stairHoleCW.length; k++) korpC.addVerticalWall(stairHoleCW[k], stairHoleCW[(k + 1) % stairHoleCW.length], zLowerTop - tSlabLow, zLowerTop);
    // korunní hrana stěn bojového patra
    korpC.addHorizontalCap(outer, [holeRoom], hKorpus, true);

    // Internal combat-floor concrete partition walls separating firing chambers K & central corridor/stairwell!
    const partT = 0.40;
    const zPartTop = hKorpus - 0.04;
    const addPartitionWithDoor = (xPos) => {
      // Front half of partition wall
      korpC.addBox(xPos - partT / 2, -6.25, hFloor - 0.02, xPos + partT / 2, yFrontIn + 0.04, zPartTop);
      // Rear half (leaving 1.05 m corridor doorway at y = -7.30 .. -6.25)
      korpC.addBox(xPos - partT / 2, yRearIn - 0.04, hFloor - 0.02, xPos + partT / 2, -7.30, zPartTop);
      // Doorway lintel (slightly narrower in X to avoid coincident box edges with wall cheeks)
      korpC.addBox(xPos - partT / 2 + 0.008, -7.34, hFloor + 1.85, xPos + partT / 2 - 0.008, -6.21, zPartTop - 0.008);
    };
    if (hasLeft)  addPartitionWithDoor(xInLeft + 4.00);
    if (hasRight) addPartitionWithDoor(xInRight - 4.00);

    // Schodiště z bojového patra dol do spodního patra (11 výšek po 0,29 m; stupňové desky 4 cm)
    for (let s = 0; s < 10; s++) {
      const zT = -(s + 1) * 0.29;
      korpC.addBox(stX - 0.88, -3.10 - s * 0.264, zT - 0.04, stX + 0.92, -3.10 - (s + 1) * 0.264, zT);
    }
    // Zábradlí šachty (boční stěnky usazené na stropní desce)
    korpC.addBox(stX - 1.05, -5.95, hFloor - 0.02, stX - 0.97, -3.05, hFloor + 0.95);
    korpC.addBox(stX + 0.97, -5.95, hFloor - 0.02, stX + 1.05, -3.05, hFloor + 0.95);

    // ==== SPODNÍ PATRO: parametrické příčky a místnosti (ubikace, proviant, filtrovna, strojovna, palivo) ====
    addLowerPartitions(korpC);
    addSasWalls(korpC, korpM);

    addDitches(korpC);
    addEntranceApron(korpC, korpM);

    if (details.roofPins) {
      for (const p of pins.list) korpC.addFrustum(p.x, p.y, pins.r, pins.r * 0.84, hKorpus - 0.02, hKorpus + pins.h, 12);
    }

    // Interior heavy weapons, dispozice dle nákresů (SAS, SV/Ra/T, sklady) & fortress equipment
    const eqMetal = new MeshBuilder(1e-5);
    const eqWood  = new MeshBuilder(1e-5);
    const eqCrew  = new MeshBuilder(1e-5);
    if (equipment.tables) addUpperCommand(eqMetal, eqWood);
    if (equipment.crates) addUpperStores(eqMetal, eqWood);
    if (equipment.tables) {
      for (const em of embrasures) {
        if (em.kind === 'L1') addCannonL1(eqMetal, eqWood, em.inXY, em.fireDir, hFloor, em.z);
        else if (em.kind === 'TK') addTwinMG(eqMetal, eqWood, em.inXY, em.fireDir, hFloor, em.z);
        else {
          // skříň LK pod betonem chránící vchod
          eqWood.addBox(em.inXY[0] - 0.42, em.inXY[1] + 0.06, hFloor + 0.84, em.inXY[0] + 0.42, em.inXY[1] + 0.56, hFloor + 0.92);
        }
      }
    }
    if (equipment.ventilator) {
      const fx = doorX + (hasRight ? 1.55 : -1.55);
      eqMetal.addCylinder(fx, yFrontSafe - 0.55, 0.32, hFloor - 0.01, hFloor + 1.32, 14);
      eqMetal.addCylinder(fx + (hasRight ? 0.74 : -0.74), yFrontSafe - 0.55, 0.32, hFloor - 0.01, hFloor + 1.32, 14);
    }
    if (equipment.crates) {
      if (hasLeft)  eqWood.addBox(xInLeft + 2.20, yFrontSafe - 0.70, hFloor - 0.01, xInLeft + 3.45, yFrontSafe - 0.12, hFloor + 0.72);
      if (hasRight) eqWood.addBox(xInRight - 3.45, yFrontSafe - 0.70, hFloor - 0.01, xInRight - 2.20, yFrontSafe - 0.12, hFloor + 0.72);
    }
    if (equipment.crew) {
      for (const p of crew.positions) addSoldier1938(eqCrew, p.x, p.y, p.facing, hFloor, p.pose);
    }

    // ==== SPODNÍ PATRO — sdílená parametrická technika a provoz osádky ====
    addLowerEquipment(eqMetal, eqWood, eqCrew);

    // Removable roof slab with bells, cupolas & krakorce overhangs!
    const roofC = new MeshBuilder(1e-5);
    const roofM = new MeshBuilder(1e-5);
    const zFillet = hTotal - rRoof;
    for (let i = 0; i < outer.length; i++) roofC.addVerticalWall(outer[i], outer[(i + 1) % outer.length], hKorpus, zFillet);
    addRoundedRoofLoft(roofC, spec.rawOuter, spec.cornerRadii, zFillet, hTotal, rRoof, 6, 2);
    if (details.roofPins) {
      const holeRingsCW = [];
      const rHole = pins.r + pins.clearR;
      const zSock = hKorpus + pins.h + pins.clearH;
      for (const p of pins.list) {
        const rc = [];
        for (let k = 0; k < 12; k++) { const a = (2 * Math.PI * k) / 12; rc.push([p.x + rHole * Math.cos(a), p.y + rHole * Math.sin(a)]); }
        const rcw = ensureCW(rc);
        holeRingsCW.push(rcw);
        for (let k = 0; k < 12; k++) roofC.addVerticalWall(rcw[k], rcw[(k + 1) % 12], hKorpus, zSock);
        roofC.addHorizontalCap(rc, [], zSock, false);
      }
      roofC.addHorizontalCap(outer, holeRingsCW, hKorpus, false);
    } else {
      roofC.addHorizontalCap(outer, [], hKorpus, false);
    }
    addOverhangs(roofC);
    addRoofBellsAndVents(roofC, roofM);

    let roofGrass = null;
    if (details.grassMound) {
      roofGrass = new MeshBuilder(1e-5);
      addRoofGrassCap(roofGrass, spec.rawOuter, spec.cornerRadii, hTotal, rRoof, 0.14, 0.24, 2, roofGrassCutouts());
    }

    const korpusBare = mergeAll([korpC, korpM]);
    const equipOnly  = mergeAll([eqMetal, eqWood, eqCrew]);
    const korpusFull = mergeAll([korpC, korpM, eqMetal, eqWood, eqCrew]);
    const roofFull   = mergeAll([roofC, roofM]);

    parts.korpus = {
      label: 'Korpus (dva podlaží — bojové + spodní)',
      mesh: korpusBare, combinedMesh: korpusFull,
      qa: korpusBare.verifyManifold(), combinedQa: korpusFull.verifyManifold(),
      submeshes: [
        { key: 'concrete', color: MATERIAL_COLORS.concrete, positionsMm: korpC.toPositionArray(mmPerM) },
        ...(korpM.faces.length ? [{ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: korpM.toPositionArray(mmPerM) }] : []),
      ],
    };
    const eqSubs = [];
    if (eqWood.faces.length)  eqSubs.push({ key: 'woodFurniture', color: MATERIAL_COLORS.woodFurniture, positionsMm: eqWood.toPositionArray(mmPerM) });
    if (eqMetal.faces.length) eqSubs.push({ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: eqMetal.toPositionArray(mmPerM) });
    if (eqCrew.faces.length)  eqSubs.push({ key: 'crew', color: MATERIAL_COLORS.crew, positionsMm: eqCrew.toPositionArray(mmPerM) });
    if (eqSubs.length) parts.equipment = { label: 'Výzbroj a vybavení', mesh: equipOnly, qa: equipOnly.verifyManifold(), submeshes: eqSubs };

    const roofSubs = [{ key: 'concreteRoof', color: MATERIAL_COLORS.concreteRoof, positionsMm: roofC.toPositionArray(mmPerM) }];
    if (roofM.faces.length) roofSubs.push({ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: roofM.toPositionArray(mmPerM) });
    if (roofGrass) roofSubs.push({ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: roofGrass.toPositionArray(mmPerM) });
    parts.strecha = { label: 'Stropnice se zvony (oddělávací)', mesh: roofFull, qa: roofFull.verifyManifold(), submeshes: roofSubs };
    if (roofGrass) parts.grass = { label: 'Trávník na stropnici', mesh: roofGrass, qa: roofGrass.verifyManifold(), attachedToRoof: true, submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: roofGrass.toPositionArray(mmPerM) }] };
    if (details.earthMound) {
      const mound = buildFrontalGlacisMound(spec);
      parts.mound = { label: 'Čelní ochranný zához (glacis)', mesh: mound, qa: mound.verifyManifold(), submeshes: [{ key: 'grass', color: 0x628b48, positionsMm: mound.toPositionArray(mmPerM) }] };
    }
  }

  return { spec, parts };
}

// ============================================================================
// SYNCHRONIZED 2D CAD SVG BLUEPRINTS — TO SAMOSTATNÝ PĚCHOTNÍ SRUB
// ============================================================================
export function renderTOSrubPlanSVG(spec) {
  const W = 780, H = 480;
  const s = Math.min(25, 520 / spec.dimsM.wEars);
  const cx = W / 2 - ((spec.coords.xLeftEar + spec.coords.xRightEar) / 2) * s;
  const cyFront = 115;
  const map = (x, y) => [cx + x * s, cyFront - y * s];

  const { xLeftFlank, xLeftEar, xRightFlank, xRightEar, xInLeft, xInRight, yFrontOut, yFrontIn, yRearOut, yRearIn, yEarBack, yFlankRear, doorX } = spec.coords;
  const { wEars, dTotal, tFront, tSide, tRear, ditchW } = spec.dimsM;
  const outerPath = ptsToPath(spec.outerRing, map);
  const roomPath  = ptsToPath(spec.roomPolyCCW, map);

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
    return `
      <circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="${((b.rOuter + 0.35) * s).toFixed(1)}" fill="none" stroke="#8ea0b5" stroke-dasharray="3,2" stroke-width="1"/>
      <circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="${(b.rOuter * s).toFixed(1)}" fill="#3e4b59" fill-opacity="0.72" stroke="#c8d4e0" stroke-width="1.5"/>
      <text x="${bx.toFixed(1)}" y="${(by + 3).toFixed(1)}" text-anchor="middle" font-size="8.5" font-weight="700" fill="#e6ecf2">${b.kind}</text>`;
  }).join('');

  // Schodišťová šachta na správné pozici y = -3,05 .. -5,95 (cyFront - (-3.05)*s = cyFront + 3.05*s!)
  const stairSvg = `
    <rect x="${(cx + (doorX - 0.95) * s).toFixed(1)}" y="${(cyFront + 3.05 * s).toFixed(1)}" width="${(1.90 * s).toFixed(1)}" height="${((5.95 - 3.05) * s).toFixed(1)}" fill="none" stroke="#d9a441" stroke-width="1.4" stroke-dasharray="5,3"/>
    <text x="${(cx + doorX * s).toFixed(1)}" y="${(cyFront + 4.55 * s).toFixed(1)}" text-anchor="middle" font-size="8.5" font-weight="700" fill="#d9a441">schodiště dolů</text>`;
  const [dx0, dy0] = map(doorX - 0.48, yRearOut);
  const [dx1, dy1] = map(doorX + 0.48, yRearIn);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" class="cad-svg">
    ${svgDefs('tosrub-p')}
    <rect width="${W}" height="${H}" fill="#13171d"/>
    <rect width="${W}" height="${H}" fill="url(#grid-tosrub-p)"/>
    <text x="16" y="24" font-size="13.5" font-weight="700" fill="#e6ecf2">PŮDORYS HORNÍHO (BOJOVÉHO) PATRA — ${spec.name}</text>
    <text x="16" y="40" font-size="10.5" fill="#92a0b0">Měřítko 1:${spec.scaleDenom} · Odolnost ${spec.gradeInfo.label} (proti ${spec.gradeInfo.against}) · Pancíř ${spec.gradeInfo.armorMm} · ${spec.bellLabel}</text>
    <text x="16" y="54" font-size="10" fill="#d9a441">Spodní patro (ubikace · strojovna · filtrovna · studna) leží přímo pod tímto plánem — hloubené pod terénem</text>
    ${ditchesSvg}
    <path d="${outerPath} ${roomPath}" fill="url(#hatch-tosrub-p)" fill-rule="evenodd" stroke="#c5d0dc" stroke-width="1.6"/>
    <path d="${roomPath}" fill="#181e27" stroke="#9aa8b8" stroke-width="1.2"/>
    <rect x="${dx0.toFixed(1)}" y="${dy1.toFixed(1)}" width="${(dx1 - dx0).toFixed(1)}" height="${(dy0 - dy1).toFixed(1)}" fill="#181e27" stroke="#c5d0dc" stroke-width="1.1"/>
    ${spec.hasLeft  ? `<line x1="${(cx + (xInLeft + 4.0) * s).toFixed(1)}" y1="${(cyFront - yFrontIn * s).toFixed(1)}" x2="${(cx + (xInLeft + 4.0) * s).toFixed(1)}" y2="${(cyFront - yRearIn * s).toFixed(1)}" stroke="#8ea0b5" stroke-width="2" stroke-dasharray="16,12"/>` : ''}
    ${spec.hasRight ? `<line x1="${(cx + (xInRight - 4.0) * s).toFixed(1)}" y1="${(cyFront - yFrontIn * s).toFixed(1)}" x2="${(cx + (xInRight - 4.0) * s).toFixed(1)}" y2="${(cyFront - yRearIn * s).toFixed(1)}" stroke="#8ea0b5" stroke-width="2" stroke-dasharray="16,12"/>` : ''}
    ${stairSvg}
    ${bellsSvg}
    ${embrSvg}
    ${dimLineH(cx + xLeftEar * s, cx + xRightEar * s, 68, `celková šířka ${fmtDual(wEars, spec)}`, cyFront, '#d9a441')}
    ${dimLineV(W - 46, cyFront - yFrontOut * s, cyFront - yRearOut * s, `hloubka ${fmtDual(dTotal, spec)}`, cx + xRightEar * s, '#6b9ac4')}
    ${dimLineV(38, cyFront - yFrontOut * s, cyFront - yFrontIn * s, `čelo ${fmtM(tFront)} m`, cx + xLeftEar * s, '#d9a441')}
    <text x="${W / 2}" y="${H - 16}" text-anchor="middle" font-size="10" fill="#92a0b0">Čelo ↑ (+Y nepřítel · ${fmtM(tFront)} m) · Boční stěny ${fmtM(tSide)} m · Týl ${fmtM(tRear)} m · Diamantové příkopy ${fmtM(ditchW)} m</text>
  </svg>`;
}

export function renderTOSrubPlanLowerSVG(spec) {
  const W = 780, H = 480;
  const s = Math.min(25, 520 / spec.dimsM.wEars);
  const cx = W / 2 - ((spec.coords.xLeftEar + spec.coords.xRightEar) / 2) * s;
  const cyFront = 115;
  const map = (x, y) => [cx + x * s, cyFront - y * s];

  const { xLeftFlank, xLeftEar, xRightEar, xRightFlank, xInLeft, xInRight, yFrontIn, yRearIn, yRearOut, doorX } = spec.coords;
  const { wEars, dTotal, tFront, ditchW, hLower } = spec.dimsM;
  const eq = spec.opts.lego ? {} : (spec.opts.equipment || {});
  const outerPath = ptsToPath(spec.outerRing, map);
  const roomPath  = ptsToPath(spec.roomPolyCCW, map);
  const yFrontSafe = yFrontIn - 0.12, yRearSafe = yRearIn + 0.12;

  // --- stěny a příčky dolního patra (přesně parametrické zrcadlo addLowerPartitions pro oboustr. i jednostr. srub) ---
  const wallRect = (x0, y0, x1, y1, fill = '#39434f', stroke = '#c5d0dc') => {
    const [ax, ay] = map(x0, y1), [bx, by] = map(x1, y0);
    return `<rect x="${ax.toFixed(1)}" y="${ay.toFixed(1)}" width="${(bx - ax).toFixed(1)}" height="${(by - ay).toFixed(1)}" fill="${fill}" fill-opacity="0.94" stroke="${stroke}" stroke-width="1.1"/>`;
  };
  const boxRect = (x0, y0, x1, y1, fill, stroke, label) => {
    const [ax, ay] = map(x0, y1), [bx, by] = map(x1, y0);
    const w = bx - ax, h = by - ay;
    const lx = ax + w / 2, ly = ay + h / 2 + 3;
    return `<rect x="${ax.toFixed(1)}" y="${ay.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="${fill}" fill-opacity="0.38" stroke="${stroke}" stroke-width="1"/>` +
      (label ? `<text x="${lx.toFixed(1)}" y="${Math.max(ly, 14).toFixed(1)}" text-anchor="middle" font-size="7.5" font-weight="700" fill="${stroke}">${label}</text>` : '');
  };

  const partXs = [];
  const cL = doorX - 1.35, cR = doorX + 1.35;
  if (cL > xInLeft + 1.40)  partXs.push({ x: cL, d0: -6.15, d1: -5.15 });
  if (cR < xInRight - 1.40) partXs.push({ x: cR, d0: -6.15, d1: -5.15 });
  if (spec.hasLeft  && xInLeft + 3.40 < cL - 1.35)  partXs.push({ x: xInLeft + 3.40,  d0: -5.25, d1: -4.25 });
  if (spec.hasRight && xInRight - 3.40 > cR + 1.35) partXs.push({ x: xInRight - 3.40, d0: -5.25, d1: -4.25 });

  const partitions = partXs.map(p =>
    wallRect(p.x - 0.20, yRearIn + 0.04, p.x + 0.20, p.d0) +
    wallRect(p.x - 0.20, p.d1, p.x + 0.20, yFrontIn - 0.04) +
    wallRect(p.x - 0.18, p.d0, p.x + 0.18, p.d1, '#2e3843', '#9aa8b8')
  ).join('');

  // schodiště: 10 stupňů z horního patra dolů (zrcadlo mesh addBox smyčky)
  const steps = [];
  for (let k = 0; k < 10; k++) {
    const y0 = -3.10 - k * 0.264, y1 = -3.10 - (k + 1) * 0.264;
    const [ax, ay] = map(doorX - 0.88, y1), [bx, by] = map(doorX + 0.92, y0);
    steps.push(`<rect x="${ax.toFixed(1)}" y="${ay.toFixed(1)}" width="${(bx - ax).toFixed(1)}" height="${(by - ay).toFixed(1)}" fill="${k % 2 ? '#232a34' : '#2b3541'}" stroke="#d9a441" stroke-width="0.8"/>`);
  }
  const stair = steps.join('') +
    `<text x="${(cx + doorX * s).toFixed(1)}" y="${(cyFront + 6.35 * s).toFixed(1)}" text-anchor="middle" font-size="8.5" font-weight="700" fill="#d9a441">SCHODIŠTĚ ↑</text>`;

  // vybavení dolního patra (přesné parametrické zrcadlo addLowerEquipment — nikdy nepřesahuje stěny!)
  let equipSvg = '';
  if (eq.tables && eq.crates) {
    const engX = spec.hasRight ? (doorX + 2.90) : (xInRight - 1.45);
    const ag0 = Math.max(doorX + 1.60, engX - 0.95), ag1 = Math.min(xInRight - 0.30, engX + 0.95);
    const bunkX0 = spec.hasLeft ? (xInLeft + 0.45) : (xInLeft + 0.35);
    const bunkX1 = Math.min(bunkX0 + 1.95, doorX - 1.65);
    const wcX0 = Math.max(xInLeft + 0.35, doorX - 2.55), wcX1 = Math.min(wcX0 + 0.95, doorX - 1.62);
    const items = [];
    if (wcX1 - wcX0 >= 0.75) items.push(boxRect(wcX0, yRearSafe + 0.04, wcX1, yRearSafe + 0.82, '#3e4b59', '#c8b98a', 'WC'));
    if (bunkX1 - bunkX0 >= 1.10) {
      items.push(boxRect(bunkX0, -4.95, bunkX1, -4.02, '#3e4b59', '#c8b98a', 'UBIKACE'));
      items.push(boxRect(bunkX0, yRearSafe + 0.25, Math.min(bunkX0 + 1.25, bunkX1), yRearSafe + 1.05, '#3e4b59', '#c8b98a', 'PROVIANT'));
    }
    items.push(boxRect(doorX - 0.68, yRearSafe + 0.55, doorX + 0.68, yRearSafe + 1.25, '#3e4b59', '#f09579', 'MUNICE MK'));
    if (ag1 - ag0 >= 0.95) {
      items.push(boxRect(ag0, -7.15, ag1, -6.15, '#3e4b59', '#8fb8d8', 'AGREGÁT'));
      items.push(boxRect(ag0, yFrontSafe - 0.95, ag1, yFrontSafe - 0.30, '#3e4b59', '#8fb8d8', 'FILTRY'));
    }
    items.push(boxRect(doorX - 0.35, -7.05, doorX + 0.72, -6.55, '#3e4b59', '#8fb8d8', 'STUDNA'));
    if (spec.hasRight && xInRight - 2.65 > doorX + 2.0) {
      items.push(boxRect(xInRight - 2.45, -4.75, xInRight - 1.90, -3.55, '#3e4b59', '#c8b98a', 'NÁŘADÍ'));
    }
    if (spec.hasLeft) {
      items.push(`<circle cx="${map(xInLeft + 4.15, -6.70)[0].toFixed(1)}" cy="${map(xInLeft + 4.15, -6.70)[1].toFixed(1)}" r="${(0.36 * s).toFixed(1)}" fill="#3e4b59" fill-opacity="0.4" stroke="#c8d4e0" stroke-width="1"/>`);
      items.push(`<circle cx="${map(xInLeft + 4.95, -6.70)[0].toFixed(1)}" cy="${map(xInLeft + 4.95, -6.70)[1].toFixed(1)}" r="${(0.36 * s).toFixed(1)}" fill="#3e4b59" fill-opacity="0.4" stroke="#c8d4e0" stroke-width="1"/>`);
      items.push(`<text x="${map(xInLeft + 4.55, -6.70)[0].toFixed(1)}" y="${(map(xInLeft + 4.55, -6.70)[1] - 0.52 * s).toFixed(1)}" text-anchor="middle" font-size="7.5" font-weight="700" fill="#c8d4e0">VODA</text>`);
    }
    equipSvg = items.join('');
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" class="cad-svg">
    ${svgDefs('tosrub-l')}
    <rect width="${W}" height="${H}" fill="#13171d"/>
    <rect width="${W}" height="${H}" fill="url(#grid-tosrub-l)"/>
    <text x="16" y="24" font-size="13.5" font-weight="700" fill="#e6ecf2">PŮDORYS DOLNÍHO PATRA — ${spec.name}</text>
    <text x="16" y="40" font-size="10.5" fill="#92a0b0">Měřítko 1:${spec.scaleDenom} · Ubikace · strojovna (agregát) · filtrovna · WC · přístup pouze po vnitřním schodišti · světlá ${fmtM(hLower)} m</text>
    <text x="16" y="54" font-size="10" fill="#d9a441">Podzemní podlaží bez vnějšího vchodu · založeno pod terénem · spodek stropu na korunách dolních stěn</text>
    <path d="${outerPath} ${roomPath}" fill="url(#hatch-tosrub-l)" fill-rule="evenodd" stroke="#c5d0dc" stroke-width="1.6"/>
    <path d="${roomPath}" fill="#181e27" stroke="#9aa8b8" stroke-width="1.2"/>
    ${partitions}
    ${equipSvg}
    ${stair}
    ${dimLineH(cx + xLeftEar * s, cx + xRightEar * s, 68, `celková šířka ${fmtDual(wEars, spec)}`, cyFront, '#d9a441')}
    ${dimLineV(W - 46, cyFront - yRearOut * s, cyFront - yFrontIn * s, `hloubka ${fmtDual(dTotal, spec)}`, cx + xRightEar * s, '#6b9ac4')}
    ${dimLineV(38, cyFront - yFrontIn * s, cyFront - yRearIn * s, `interiér ${fmtM(Math.abs(yFrontIn - yRearIn))} m`, cx + xLeftEar * s, '#d9a441')}
    <text x="${W / 2}" y="${H - 16}" text-anchor="middle" font-size="10" fill="#92a0b0">Čelo ↑ (+Y nepřítel) · Vstup pouze vnitřním schodištěm z horního patra · Příčky 0,40 m · Diamantové příkopy ${fmtM(ditchW)} m</text>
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

  const bellsSvg = spec.bells.map(b => {
    const bx = sx(b.x), r = b.rOuter * s, h = b.hExposed * s;
    return `
      <rect x="${(bx - (b.rOuter + 0.35) * s).toFixed(1)}" y="${sz(hTotal + 0.24).toFixed(1)}" width="${((b.rOuter + 0.35) * 2 * s).toFixed(1)}" height="${(0.26 * s).toFixed(1)}" fill="url(#hatch-tosrub-s1)" stroke="#c5d0dc" stroke-width="1"/>
      <path d="M ${(bx - r).toFixed(1)},${sz(hTotal + 0.14).toFixed(1)} L ${(bx - r).toFixed(1)},${sz(hTotal + b.hExposed * 0.55).toFixed(1)} A ${r.toFixed(1)},${(h * 0.45).toFixed(1)} 0 0 1 ${(bx + r).toFixed(1)},${sz(hTotal + b.hExposed * 0.55).toFixed(1)} L ${(bx + r).toFixed(1)},${sz(hTotal + 0.14).toFixed(1)} Z" fill="#4f5c6b" stroke="#dbe4ee" stroke-width="1.5"/>
      <text x="${bx.toFixed(1)}" y="${(sz(hTotal + b.hExposed) - 6).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#e6ecf2">${b.kind}</text>`;
  }).join('');

  const band = (x0, x1, zA, zB, fill, stroke) =>
    `<rect x="${sx(x0).toFixed(1)}" y="${sz(zB).toFixed(1)}" width="${((x1 - x0) * s).toFixed(1)}" height="${((zB - zA) * s).toFixed(1)}" fill="${fill}" stroke="${stroke}" stroke-width="1.4"/>`;
  const label = (x0, x1, zA, zB, txt) =>
    `<text x="${((sx(x0) + sx(x1)) / 2).toFixed(1)}" y="${((sz(zA) + sz(zB)) / 2 + 3).toFixed(1)}" text-anchor="middle" font-size="9" fill="#8fa1b5">${txt}</text>`;

  const krakorecSvg = (has, flank, sign) => has ? `
    <polygon points="${sx(flank).toFixed(1)},${sz(hKorpus).toFixed(1)} ${sx(flank + sign * overhangW).toFixed(1)},${sz(hKorpus + 0.85).toFixed(1)} ${sx(flank + sign * overhangW).toFixed(1)},${sz(hTotal).toFixed(1)} ${sx(flank).toFixed(1)},${sz(hTotal).toFixed(1)}" fill="url(#hatch-tosrub-s1)" stroke="#c5d0dc" stroke-width="1.3"/>` : '';
  const ditchSvg = (has, flank, sign) => has ? `
    <rect x="${(sx(flank) + (sign > 0 ? 0 : -ditchW * s)).toFixed(1)}" y="${sz(ditchRim).toFixed(1)}" width="${(ditchW * s).toFixed(1)}" height="${((ditchRim - zLowerBot) * s).toFixed(1)}" fill="#1d2836" stroke="#6b9ac4" stroke-width="1.1"/>` : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" class="cad-svg">
    ${svgDefs('tosrub-s1')}
    <rect width="${W}" height="${H}" fill="#13171d"/>
    <rect width="${W}" height="${H}" fill="url(#grid-tosrub-s1)"/>
    <text x="16" y="24" font-size="13.5" font-weight="700" fill="#e6ecf2">PODÉLNÝ ŘEZ I–I' (DVĚ PATRA) — ${spec.name}</text>
    <text x="16" y="40" font-size="10.5" fill="#92a0b0">Bojové patro ${fmtM(hLower)} m · stropnice ${fmtM(hRoof)} m · dolní patro ${fmtM(hLower)} m (strop ${fmtM(tSlabLow)} m) · základová deska 0,50 m · krakorce +${fmtM(overhangW)} m</text>
    <line x1="20" y1="${sz(zCut).toFixed(1)}" x2="${W - 20}" y2="${sz(zCut).toFixed(1)}" stroke="#6ea354" stroke-width="1.2" stroke-dasharray="5,3"/>
    <text x="${W - 96}" y="${(sz(zCut) - 5).toFixed(1)}" font-size="9" fill="#6ea354">terén (dolní patro pod ním)</text>
    ${band(xLeftFlank, xRightFlank, zBaseBot, hTotal, 'url(#hatch-tosrub-s1)', '#c5d0dc')}
    ${krakorecSvg(spec.hasLeft, xLeftFlank, -1)}
    ${krakorecSvg(spec.hasRight, xRightFlank, +1)}
    <text x="${((sx(xInLeft) + sx(xInRight)) / 2).toFixed(1)}" y="${((sz(zLowerBot) + sz(zBaseBot)) / 2 + 3).toFixed(1)}" text-anchor="middle" font-size="9" fill="#8fa1b5">ZÁKLADOVÁ DESKA 0,50 m</text>
    <rect x="${sx(xInLeft).toFixed(1)}" y="${sz(zLowerTop - tSlabLow).toFixed(1)}" width="${((xInRight - xInLeft) * s).toFixed(1)}" height="${((hLower) * s).toFixed(1)}" fill="#181e27" stroke="#9aa8b8" stroke-width="1.1"/>
    <rect x="${sx(xInLeft).toFixed(1)}" y="${sz(zLowerTop).toFixed(1)}" width="${((xInRight - xInLeft) * s).toFixed(1)}" height="${(tSlabLow * s).toFixed(1)}" fill="url(#hatch-tosrub-s1)" stroke="#d9a441" stroke-width="1.1"/>
    <rect x="${sx(xInLeft).toFixed(1)}" y="${sz(hKorpus).toFixed(1)}" width="${((xInRight - xInLeft) * s).toFixed(1)}" height="${(hLower * s).toFixed(1)}" fill="#181e27" stroke="#9aa8b8" stroke-width="1.1"/>
    ${label(xInLeft, xInRight, zLowerBot, zLowerTop - tSlabLow, 'DOLNÍ PATRO — ubikace · strojovna · filtrovna · studna')}
    ${label(xInLeft, xInRight, zLowerTop - tSlabLow, zLowerTop, '')}
    ${label(xInLeft, xInRight, zLowerTop, hKorpus, 'BOJOVÉ PATRO — střelecké místnosti L / P · velitel')}
    ${ditchSvg(spec.hasLeft, xLeftFlank, -1)}
    ${ditchSvg(spec.hasRight, xRightFlank, +1)}
    ${bellsSvg}
    ${dimLineV(W - 52, sz(hTotal), sz(zCut), `nad terénem ${fmtDual(hTotal - zCut, spec)}`, sx(xRightFlank), '#6b9ac4')}
    ${dimLineV(40, sz(hTotal), sz(hKorpus), `stropnice ${fmtM(hRoof)} m`, sx(xLeftFlank), '#d9a441')}
    ${dimLineV(40, sz(hKorpus), sz(zLowerTop), `bojové ${fmtM(hLower)} m`, sx(xLeftFlank), '#d9a441')}
    ${dimLineV(40, sz(zSlabBot), sz(zLowerBot), `dolní ${fmtM(hLower)} m`, sx(xLeftFlank), '#d9a441')}
    <text x="${W / 2}" y="${H - 12}" text-anchor="middle" font-size="10" fill="#92a0b0">Celá konstrukce od dna základů ${fmtDual(hTotal - zBaseBot, spec)} · diamantové příkopy ${fmtM(ditchW)} m, hloubka ~3 m (vrub ${fmtM(ditchRim)} nad patou dolního patra)</text>
  </svg>`;
}

export function renderTOSrubSection2SVG(spec) {
  const W = 780, H = 430;
  const s = Math.min(30, 430 / (spec.dimsM.dTotal + 9));
  const cyFront = 60;
  const sy = y => (cyFront - y * s);
  const z0 = 330;
  const sz = z => z0 - z * s;
  const { yFrontOut, yFrontIn, yRearIn, yRearOut, doorX } = spec.coords;
  const { hRoof, hKorpus, hTotal, tFront, tRear, dTotal, zBaseBot, zLowerBot, zLowerTop, zCut, hLower, tSlabLow, doorOuterW, doorOuterH, doorOuterSillZ, rovnanina } = spec.dimsM;
  const xF = sy(yFrontOut), xFi = sy(yFrontIn), xRi = sy(yRearIn), xR = sy(yRearOut);

  const band = (xa, xb, zA, zB, fill, stroke, dash) =>
    `<rect x="${Math.min(xa, xb).toFixed(1)}" y="${sz(zB).toFixed(1)}" width="${Math.abs(xb - xa).toFixed(1)}" height="${((zB - zA) * s).toFixed(1)}" fill="${fill}" stroke="${stroke}" stroke-width="1.4"${dash ? ' stroke-dasharray="4,2"' : ''}/>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" class="cad-svg">
    ${svgDefs('tosrub-s2')}
    <rect width="${W}" height="${H}" fill="#13171d"/>
    <rect width="${W}" height="${H}" fill="url(#grid-tosrub-s2)"/>
    <text x="16" y="24" font-size="13.5" font-weight="700" fill="#e6ecf2">PŘÍČNÝ ŘEZ II–II' (ČELO → TÝL, DVA PATRA) — ${spec.name}</text>
    <text x="16" y="40" font-size="10.5" fill="#92a0b0">Čelo ${fmtM(tFront)} m · zához (rovnanina) ${fmtM(rovnanina)} m · vchod v týlu (${fmtM(doorOuterH)} m, sill +${fmtM(doorOuterSillZ)} m) · stropnice ${fmtM(hRoof)} m</text>
    <line x1="30" y1="${sz(zCut).toFixed(1)}" x2="${W - 30}" y2="${sz(zCut).toFixed(1)}" stroke="#6ea354" stroke-width="1.2" stroke-dasharray="5,3"/>
    <polygon points="${(xF - rovnanina * s).toFixed(1)},${z0} ${xF.toFixed(1)},${sz(hTotal - 0.5).toFixed(1)} ${xF.toFixed(1)},${z0}" fill="#263824" stroke="#6ea354" stroke-dasharray="4,2" stroke-width="1.2"/>
    ${band(xF, xR, zBaseBot, hTotal, 'url(#hatch-tosrub-s2)', '#c5d0dc')}
    <rect x="${Math.min(xFi, xRi).toFixed(1)}" y="${sz(zLowerTop - tSlabLow).toFixed(1)}" width="${Math.abs(xFi - xRi).toFixed(1)}" height="${(hLower * s).toFixed(1)}" fill="#181e27" stroke="#9aa8b8" stroke-width="1.1"/>
    <rect x="${Math.min(xFi, xRi).toFixed(1)}" y="${sz(zLowerTop).toFixed(1)}" width="${Math.abs(xFi - xRi).toFixed(1)}" height="${(tSlabLow * s).toFixed(1)}" fill="url(#hatch-tosrub-s2)" stroke="#d9a441" stroke-width="1.1"/>
    <rect x="${Math.min(xFi, xRi).toFixed(1)}" y="${sz(hKorpus).toFixed(1)}" width="${Math.abs(xFi - xRi).toFixed(1)}" height="${(hLower * s).toFixed(1)}" fill="#181e27" stroke="#9aa8b8" stroke-width="1.1"/>
    <rect x="${(xR - tRear * s).toFixed(1)}" y="${sz(doorOuterSillZ + doorOuterH).toFixed(1)}" width="${(tRear * s).toFixed(1)}" height="${(doorOuterH * s).toFixed(1)}" fill="#232a34" stroke="#c5d0dc" stroke-width="1.1"/>
    <text x="${((xFi + xRi) / 2).toFixed(1)}" y="${sz((zLowerBot + zLowerTop - tSlabLow) / 2).toFixed(1)}" text-anchor="middle" font-size="9" fill="#8fa1b5">ubikace · strojovna · filtrovna</text>
    <text x="${((xFi + xRi) / 2).toFixed(1)}" y="${sz((zLowerTop + hKorpus) / 2).toFixed(1)}" text-anchor="middle" font-size="9" fill="#8fa1b5">střelecké místnosti · schodiště</text>
    <path d="M ${(sy(-3.15) - 1.03 * s).toFixed(1)},${sz(hTotal).toFixed(1)} L ${(sy(-3.15) - 1.03 * s).toFixed(1)},${sz(hTotal + 0.56).toFixed(1)} A ${(1.03 * s).toFixed(1)},${(0.46 * s).toFixed(1)} 0 0 1 ${(sy(-3.15) + 1.03 * s).toFixed(1)},${sz(hTotal + 0.56).toFixed(1)} L ${(sy(-3.15) + 1.03 * s).toFixed(1)},${sz(hTotal).toFixed(1)} Z" fill="#4f5c6b" stroke="#dbe4ee" stroke-width="1.5"/>
    <text x="${sy(-3.15).toFixed(1)}" y="${(sz(hTotal + 1.02) - 6).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#e6ecf2">AJ/N</text>
    ${dimLineH(Math.min(xF, xR), Math.max(xF, xR), sz(zBaseBot) + 22, `hloubka ${fmtDual(dTotal, spec)}`, sz(zBaseBot), '#d9a441')}
    ${dimLineV(W - 60, sz(hTotal), sz(zCut), `nad terénem ${fmtDual(hTotal - zCut, spec)}`, xR, '#6b9ac4')}
    <text x="${W / 2}" y="${H - 12}" text-anchor="middle" font-size="10" fill="#92a0b0">Vchod z týlu (schodiště dol na dolní patro) · terén dol pod úrovní bojového patra (zalomení stěny)</text>
  </svg>`;
}
