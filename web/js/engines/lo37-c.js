// lo37-c.js — Parametric SSOT + Watertight 3D Builder + CAD SVG Blueprints for LO vz. 37 typ C (C1 / C2).
// Primary sources verified directly against Denkschrift OKH 1941 (data/sources/plany/lo37-typ-c-d.jpg),
// ropiky.net, prazskacara.cz & 3D typ C reference models:
//   - Smallest LO vz. 37 single-embrasure frontal pillbox (1x LK vz. 26, 60° cone, crew 2, NO ventilation, NO armored door).
//   - Main body: 2.60 m wide × 2.30 m deep (interior 1.80 × 1.40 m, front wall 0.50 m, sides/rear 0.40 m).
//   - Front-left beveled corner (0.60 m on C1, 0.50 m on C2).
//   - Roof switcher (both historically documented typ C roofs):
//       1. 'plech' (default, original 1937 ŘOP design): arched corrugated steel sheet roof (obloukový vlnitý plech)
//          spanning the firing chamber only, resting on vertical concrete walls (NO periscope!).
//       2. 'beton' (1938 field variant built on >50% of C objects): thin 22 cm flat reinforced concrete slab (r=6 cm).
//   - Entrance: OPEN-TOP L-shaped rear stairwell (celková hloubka 3.10 m) with raised side trench entry sill
//     and 4 descending concrete steps leading straight into the firing room (NO armored door, NO roof over stairwell!):
//       C1 = left entrance stairwell (under bevel), C2 = right entrance stairwell.

import { MeshBuilder, ensureCCW, ensureCW, addLegoFloorTop, LEGO_H, LEGO_SOCKET_CLEAR_H } from '../geometry/polygon-ops.js?v=LATEST';
import { carveRoofPinSockets } from '../mesh/pin-sockets.js?v=LATEST';
import {
  MATERIAL_COLORS, mergeAll, findSegmentContaining, openingRingOnSegment, centeredRectRing,
  insetPolygonCCW, roundPolygonCorners, addSteppedEmbrasureInsert, addRoundedRoofLoft,
  addRoofGrassCap, periscopeCutouts, computeRoofLegoStuds, addKorpusTopRimWithJoints, addRoofBottomWithJoints,
  addPeriscopesGeneric, addGunTableAndMG, addSoldier1938, makeCrewSubmesh, addGenericBottomStamp,
  fmtM, fmtDual, ptsToPath, svgDefs, dimLineH, dimLineV,
  buildInteriorPeriscopesForBunker,
} from '../mesh/lo-shared.js?v=LATEST';
import { isSeparateEmbrasuresScaleAllowed, EmbrasurePlateCollector } from '../mesh/separate-embrasures.js?v=LATEST';
import {
  extractContourChain, makeFiringArc, addContourEmbankmentLobe, applyTurfTextureToMesh,
} from '../mesh/mound-engine.js?v=LATEST';

export const LO37_C_SWITCHERS = [
  {
    key: 'subVariant',
    label: 'Varianta vchodu (C1 / C2)',
    options: [
      { value: 'C1', label: 'C1 (vchod vlevo · zkosení 60 cm)' },
      { value: 'C2', label: 'C2 (vchod vpravo · zkosení 50 cm)' },
    ],
  },
  {
    key: 'roofType',
    label: 'Střecha (strop)',
    options: [
      { value: 'plech', label: 'Obloukový vlnitý plech (původní projekt)' },
      { value: 'beton', label: 'Betonová deska 22 cm (realizace 1938)' },
    ],
  },
];

export function computeLO37CSpec(userOpts = {}) {
  const subVariant = (userOpts.subVariant === 'C2') ? 'C2' : 'C1';
  const roofType = (userOpts.roofType === 'beton') ? 'beton' : 'plech';
  const isCorrugated = roofType === 'plech';
  const scaleDenom = Math.max(5, Math.min(1000, Number(userOpts.scaleDenom) || 48));
  const mmPerM = 1000 / scaleDenom;
  const mode = userOpts.mode === 'exterior' ? 'exterior' : 'interior';
  const details = {
    embrasureSteps: true,
    periscopes: false, // Historicky typ C s vlnitým plechem periskop neměl; u betonové desky jen volitelně!
    roofCurb: false,
    roofPins: true,
    grassMound: false,
    earthMound: false,
    separateEmbrasures: false,
    ...(userOpts.details || {}),
  };
  const equipment = {
    tables: true,
    lining: false,
    crates: false,
    crew: false,
    ...(userOpts.equipment || {}),
  };
  if (userOpts.lego) for (const k of Object.keys(equipment)) equipment[k] = false; // LEGO studs: vybavení na podlaze kolizní

  // Exact Denkschrift 1941 dimensions (m)
  const wInt = 1.80, dInt = 1.40;
  const tFront = 0.50, tSide = 0.40, tRear = 0.40;
  const tBevel = subVariant === 'C1' ? 0.60 : 0.50;
  const wBody = wInt + 2 * tSide;       // 2.60 m
  const halfWBody = wBody / 2;          // 1.30 m
  const halfWInt = wInt / 2;            // 0.90 m
  const dBody = tFront + dInt + tRear;  // 2.30 m
  const dTotal = 3.10;                  // 3.10 m including open-top rear stairwell
  const hFloor = 0.40, hInt = 1.95;
  const hKorpus = hFloor + hInt;        // 2.35 m (compact vertical wall top)

  // Authentic roof parameters: arched corrugated steel sheet vs thin 22 cm concrete slab
  const archRise = 0.28;                // gentle cylindrical arch rise over firing room (plech)
  const corWaves = 14;                  // 14 crisp corrugation ribs running parallel to front wall
  const corAmp = 0.036;                 // 3.6 cm wave amplitude (7.2 cm peak-to-peak)
  const corThick = Math.max(0.055, 0.9 / mmPerM); // printable sheet thickness
  const hRoof = isCorrugated ? (archRise + corAmp + corThick) : 0.22;
  const rRoof = isCorrugated ? 0.00 : 0.06;       // thin concrete slab has crisp 6 cm chamfer/rounding
  const hTotal = hKorpus + hRoof;

  const yFrontOut = 0.00;
  const yFrontIn = -tFront;             // -0.50
  const yRearIn = yFrontIn - dInt;      // -1.90
  const yRearBodyOut = yRearIn - tRear; // -2.30
  const yRearExtOut = -dTotal;          // -3.10

  // Front-left bevel (exact 60 cm wall thickness on C1, 50 cm on C2)
  const bevInY = -1.18, bevInX = -0.34;
  const bdx = bevInX - (-halfWInt), bdy = yFrontIn - bevInY;
  const bLen = Math.hypot(bdx, bdy);
  const bnx = -bdy / bLen, bny = bdx / bLen; // outward (-X, +Y)
  const p0x = -halfWInt + bnx * tBevel, p0y = bevInY + bny * tBevel;
  const tToSide = (-halfWBody - p0x) / bdx;
  const bevOutSideY = p0y + tToSide * bdy;
  const tToFront = (0 - p0y) / bdy;
  const bevOutFrontX = p0x + tToFront * bdx;

  // Main body outer ring (CCW) — crisp subtle vertical corner rounding
  const rawBodyOuter = ensureCCW([
    [-halfWBody, yRearBodyOut],
    [+halfWBody, yRearBodyOut],
    [+halfWBody, yFrontOut],
    [bevOutFrontX, yFrontOut],
    [-halfWBody, bevOutSideY],
  ]);
  const bodyCornerRadii = [0.08, 0.12, 0.16, 0.10, 0.10];
  const bodyOuterRing = roundPolygonCorners(rawBodyOuter, bodyCornerRadii, 4);

  // Room interior polygon (CCW)
  const roomPolyCCW = ensureCCW([
    [-halfWInt, yRearIn],
    [+halfWInt, yRearIn],
    [+halfWInt, yFrontIn],
    [bevInX, yFrontIn],
    [-halfWInt, bevInY],
  ]);

  // Frontal embrasure (LK vz. 26, 60° sector, pointing straight +Y!)
  const xEmbr = 0.10;
  const zEmbrAxis = hFloor + 1.28; // 1.68 m
  const embrasure = {
    x: xEmbr,
    outXY: [xEmbr, yFrontOut],
    inXY:  [xEmbr, yFrontIn],
    fireDir: [0, 1],
    z: zEmbrAxis,
    concreteOuterW: 0.72,
    concreteOuterH: 0.56,
    innerW: 0.50,
    innerH: 0.42,
    steps: [
      { d: 0.00, w: 0.64, h: 0.48 },
      { d: 0.22, w: 0.48, h: 0.36 },
      { d: 0.44, w: 0.32, h: 0.25 },
      { d: 0.66, w: 0.17, h: 0.15 },
    ],
  };

  // Open-top rear stepped entrance stairwell (NO armored door, NO roof over stairwell, raised side entry sill!)
  const isLeftEntr = subVariant === 'C1';
  const doorW = 0.70, doorH = 1.76, doorSillZ = hFloor; // (18.12. 16:48) práh PŘESNĚ na podlaze —
  // jamb otvoru na lící zdi (C1 −0.90) se sváří s zadní hranou západní zdi 1:1 (starý 1,5 cm lip
  // (0.415) zde vytvářel nespárované hrany, jakmile otvor dosedl na líc zdi)
  // (hlášení Vildy 18.12. 16:48) svislá strana vstupního otvoru k objektu = PŘÍMO vnitřní líc
  // příslušné boční zdi (C1 levá / C2 pravá), žádný pilířek/výstupek: otvor x ∈ [−0.90, −0.20] (C1),
  // zrcadlově C2 — okraj na lící místnosti (halfWInt 0.90), šířka beze změny 0.70.
  const doorCenterX = isLeftEntr ? -0.55 : +0.55;
  // Vnitřní roh otvoru na zadní hraně místnosti jako KOLINEÁRNÍ vertex roomPoly — hrany
  // podlahy/okenních stěn se pak sváří 1:1 s hranou tunelu vchodu (jinak otvor u líce
  // zdi „spolkne" celý zadní pás stěny a hrana podlahy zůstane nesvářená).
  const doorInX = isLeftEntr ? (doorCenterX + doorW / 2) : (doorCenterX - doorW / 2);
  roomPolyCCW.splice(1 + roomPolyCCW.findIndex((p) => Math.abs(p[0] + halfWInt) < 1e-9 && Math.abs(p[1] - yRearIn) < 1e-9), 0, [doorInX, yRearIn]);
  const shaftWallT = 0.30;
  const entrEdgeX = isLeftEntr ? -0.06 : +0.06;
  const entrSillH = hFloor + 0.56; // 0.96 m raised side entry threshold parapet (matching trench floor level!)
  const entrLWallCCW = isLeftEntr
    ? ensureCCW([
        [-halfWBody, yRearExtOut],
        [entrEdgeX, yRearExtOut],
        [entrEdgeX, yRearExtOut + shaftWallT],
        [-halfWBody + tSide, yRearExtOut + shaftWallT],
        [-halfWBody + tSide, yRearBodyOut + 0.02],
        [-halfWBody, yRearBodyOut + 0.02],
      ])
    : ensureCCW([
        [entrEdgeX, yRearExtOut],
        [+halfWBody, yRearExtOut],
        [+halfWBody, yRearBodyOut + 0.02],
        [+halfWBody - tSide, yRearBodyOut + 0.02],
        [+halfWBody - tSide, yRearExtOut + shaftWallT],
        [entrEdgeX, yRearExtOut + shaftWallT],
      ]);

  // Periscope only possible on 1938 concrete-slab variant (historically absent on corrugated iron!)
  const periscopes = isCorrugated ? [] : [
    { x: isLeftEntr ? +0.46 : -0.38, y: -1.05, r: Math.max(0.075, 0.65 / mmPerM) },
  ];

  // 3 kompaktní čepy: (hlášení Vildy 18.12. 15:29) MUSÍ stát NA betonové zdi (ne viset ve vzduchu
  // nad místností jako u starého #7 řešení) a zapadat do kapes ve spodku střechy, aniž by
  // procházely plechem ven. Pozice: 2× čelní zeď + 1× týlová zeď, VŽDY pod hřebenem oblouku
  // (jediné místo s dostatkem světlosti pod plechem; u bočních zdí plech sedí téměř na zdi)
  // a mimo vchodový otvor — týlový čep vždy na straně OPAČNÉ ke vchodu (C1 vlevo, C2 vpravo).
  const pins = {
    r: Math.min(0.095, Math.max(0.075, 0.85 / mmPerM)),
    h: Math.min(0.12, Math.max(0.09, 1.5 / mmPerM)),
    clearR: 0.20 / mmPerM, // (Vilda 18.12. 17:02) univerzální pravidlo: radiální vůle ~0,2 mm vytištěno
    clearH: 0.25 / mmPerM,
    list: [
      { x: -0.50, y: -0.35 },   // čelní zeď, vlevo od střílny (světlost pod plechem ~28 cm)
      { x: +0.62, y: -0.35 },   // čelní zeď, vpravo od střílny
      { x: isLeftEntr ? +0.35 : -0.35, y: -2.10 },  // týlová zeď, mimo vchod (C1: +0.35, C2: -0.35)
    ],
  };

  const crew = {
    count: 2,
    positions: [
      { role: 'střelec LK vz. 26', pose: 'gunner', x: xEmbr, y: yFrontIn - 0.86, facing: Math.PI / 2 },
      { role: 'pomocník střelce', pose: 'loader', x: isLeftEntr ? +0.58 : -0.56, y: yFrontIn - 0.90, facing: Math.PI / 2 + (isLeftEntr ? 0.5 : -0.5) },
    ],
  };

  const warnings = [];
  if (tSide * mmPerM < 2.0) {
    warnings.push(`Tenké boční stěny (${(tSide * mmPerM).toFixed(2)} mm v 1:${scaleDenom}) — doporučeno SLA nebo režim Exteriér.`);
  }

  const roofLabel = isCorrugated ? 'vlnitý plech' : 'beton 22 cm';
  return {
    id: `lo37-c-${subVariant.toLowerCase()}`,
    engine: 'lo37-c',
    name: `LO vz. 37 — typ ${subVariant} (${roofLabel})`,
    subVariant,
    roofType,
    isCorrugated,
    scaleDenom,
    mmPerM,
    opts: { mode, scaleDenom, provedeni: 'N', subVariant, roofType, details, equipment, lego: !!userOpts.lego },
    dimsM: {
      wEars: wBody, wBody, wInt, dTotal, dBody, dInt,
      tFront, tSide, tRear, tBevel,
      hFloor, hInt, hRoof, hKorpus, hTotal, rRoof,
      archRise, corWaves, corAmp, corThick,
      doorOuterW: doorW, doorOuterH: doorH, doorOuterSillZ: doorSillZ, doorPassTopZ: doorSillZ + doorH - 0.21,
      entrSillH,
    },
    dimsMm: {
      wEars: +(wBody * mmPerM).toFixed(1),
      wBody: +(wBody * mmPerM).toFixed(1),
      wInt:  +(wInt * mmPerM).toFixed(1),
      dTotal: +(dTotal * mmPerM).toFixed(1),
      dInt:   +(dInt * mmPerM).toFixed(1),
      tFront: +(tFront * mmPerM).toFixed(1),
      tSide:  +(tSide * mmPerM).toFixed(1),
      tRear:  +(tRear * mmPerM).toFixed(1),
      hFloor: +(hFloor * mmPerM).toFixed(1),
      hInt:   +(hInt * mmPerM).toFixed(1),
      hRoof:  +(hRoof * mmPerM).toFixed(1),
      hKorpus: +(hKorpus * mmPerM).toFixed(1),
      hTotal: +(hTotal * mmPerM).toFixed(1),
      doorOuterW: +(doorW * mmPerM).toFixed(1),
      doorOuterH: +(doorH * mmPerM).toFixed(1),
    },
    coords: {
      halfWBody, halfWInt, yFrontOut, yFrontIn, yRearIn, yRearBodyOut, yRearExtOut,
      bevOutSideY, bevOutFrontX, bevInX, bevInY, bdx, bdy, bnx, bny,
      isLeftEntr, doorCenterX, shaftWallT, entrEdgeX,
    },
    rawBodyOuter,
    bodyCornerRadii,
    bodyOuterRing,
    roomPolyCCW,
    entrLWallCCW,
    embrasure,
    periscopes,
    pins,
    crew,
    warnings,
    doorsRecommended: false,
    variant: { id: subVariant, angleDeg: 60 },
  };
}

// Helper: exact X span [xL(y), xR(y)] of beveled main body at coordinate y (with optional outward overhang `oh`)
function bodyXSpanAtY(spec, y, oh = 0) {
  const { halfWBody, bevOutSideY, bdx, bdy, bnx, bny } = spec.coords;
  const xMax = +halfWBody + oh;
  let xMin = -halfWBody - oh;
  // Offset bevel line outward by `oh` along (bnx, bny)
  const bx0 = -halfWBody + bnx * oh;
  const by0 = bevOutSideY + bny * oh;
  if (y > by0) {
    const xBev = bx0 + ((y - by0) / bdy) * bdx;
    if (xBev > xMin) xMin = xBev;
  }
  return [xMin, xMax];
}

// Emit a 100% watertight swept strip tube from arrays of 4-vertex cross-sections along Y (BL, BR, TR, TL)
function emitStripTube(mb, slices) {
  const N = slices.length;
  for (let i = 0; i < N - 1; i++) {
    const a = slices[i], b = slices[i + 1];
    // Bottom face (facing -Z): a.BL -> b.BL -> b.BR -> a.BR
    mb.addQuadPts(a[0], b[0], b[1], a[1]);
    // Right face (facing +X): a.BR -> b.BR -> b.TR -> a.TR
    mb.addQuadPts(a[1], b[1], b[2], a[2]);
    // Top face (facing +Z): a.TR -> b.TR -> b.TL -> a.TL
    mb.addQuadPts(a[2], b[2], b[3], a[3]);
    // Left / bevel face (facing -X / bevel): a.TL -> b.TL -> b.BL -> a.BL
    mb.addQuadPts(a[3], b[3], b[0], a[0]);
  }
  // Start cap (i = 0, facing -Y): BL -> BR -> TR -> TL
  const s0 = slices[0];
  mb.addQuadPts(s0[0], s0[1], s0[2], s0[3]);
  // End cap (i = N - 1, facing +Y): BL -> TL -> TR -> BR
  const s1 = slices[N - 1];
  mb.addQuadPts(s1[0], s1[3], s1[2], s1[1]);
}

/**
 * Watertight arched corrugated steel sheet roof (`obloukový vlnitý plech` — original 1937 ŘOP typ C design!):
 *  - 14 crisp corrugation ridges running parallel to front wall (along X)
 *  - Smooth barrel vault arching front-to-rear over the main firing chamber ONLY (leaving entrance stairwell open!)
 *  - Clips cleanly along the front-left beveled corner with slight overhang over the concrete walls
 */
function corrugatedArchCrownProfile(s) {
  // ISSUES #6-#9: oblouk přes šířku s MALOU plošinkou na vrcholu (~16 % šířky)
  if (s >= 0.42 && s <= 0.58) return 1;
  const raw = 4 * s * (1 - s);
  return Math.min(1, (raw / 0.9744) * 0.985);
}

function corrugatedWaveFactor(s) {
  if (s >= 0.26 && s <= 0.74) return 0;
  if (s > 0.19 && s < 0.26) return 0.5 * (1 + Math.cos(Math.PI * (s - 0.19) / 0.07));
  if (s > 0.74 && s < 0.81) return 0.5 * (1 - Math.cos(Math.PI * (s - 0.74) / 0.07));
  return 1;
}

/** Vlny plechu: kosinus v absolutním u (volající počítá u z ABSOLUTNÍHO x — konstantní frekvence po šířce, dle #7). */
function corrugatedWaveAll(u, corWaves) {
  return 0.5 - 0.5 * Math.cos(2 * Math.PI * corWaves * u);
}

function corrugatedWaveFrontBack(v, waves) {
  // (hlášení č. 5) vlnky ve předozadním směru — přímé linie (nezatáčkují se po oblouku)
  return 0.5 - 0.5 * Math.cos(2 * Math.PI * waves * v);
}

/**
 * (hlášení Vildy 18.12. — „střecha v zadní části hladká, ale v přední (obzvláště levý
 * přední roh) fuzzy / příliš mnoha trojúhelníky") Sloupcová mřížka pásu je ABSOLUTNÍ:
 * fáze vln (čtvrtvlny) + kinky plošiny obloukové koruny na PEVNÝCH x z opt.colSpan
 * (default = rozpětí zadního řádku), SDÍLENÉ všemi řádky — hřebeny/údolí leží na
 * stejných x v každém řádku, pásy mezi řádky jsou rovnoběžníky → hladký povrch i v rohu
 * se zkosením. (Dřívější lokální u-mřížka per řádek se na zúženém rohu rozjela s absolutní
 * fází vln: 782 unikátních x-linií vrcholů vs 115 v zadním pásu = kroucené drobné
 * trojúhelníky; navíc ~polovina počtu faciť.)
 * Řádky se zkosením ořezávají mřížku zleva; přechod k užšímu řádku uzavírá klínový
 * trojúhelníkový vějíř + šikmá boční stěna. Poly-linie řádků jsou vnořené (poly_r ⊇
 * poly_{r+1}) a hodnoty pocházejí ze sdíleného globálního rastru → hlavní pás dvojice
 * používá SHODNÉ body na obou řádcích → žádné T-spoje, 100 % watertight.
 */
function emitArchBandX(mb, spec, zBase, opt) {
  const y0 = (opt.y0 != null) ? opt.y0 : spec.coords.yRearBodyOut - 0.04;
  const y1 = (opt.y1 != null) ? opt.y1 : spec.coords.yFrontOut + 0.08;
  const { corWaves } = spec.dimsM;
  const ny = opt.ny || 26;
  const oh = (opt.oh != null) ? opt.oh : 0.08;
  const [cL0, cR0] = (opt.colSpan && opt.colSpan.length === 2) ? opt.colSpan : bodyXSpanAtY(spec, y0, oh);
  const uOf = (x) => (x - cL0) / (cR0 - cL0);
  const rows = [];
  for (let i = 0; i <= ny; i++) {
    const t = i / ny;
    const y = y0 + t * (y1 - y0);
    const [xLn, xRn] = bodyXSpanAtY(spec, y, oh);
    rows.push({ t, y, xLn, xRn });
  }
  // Globální absolutní rastr: čtvrtvlny (hřebeny + údolí + nulové průchody přesně na vzorech)
  // + kinky plošiny koruny (0.42/0.58) + levé okraje všech řádků (zkosení) — dedupe 1e-4.
  const xsAll = [];
  for (let k = 0; k <= 4 * corWaves; k++) xsAll.push(cL0 + (k / (4 * corWaves)) * (cR0 - cL0));
  xsAll.push(cL0 + 0.42 * (cR0 - cL0), cL0 + 0.58 * (cR0 - cL0));
  for (const r of rows) xsAll.push(r.xLn);
  xsAll.sort((a, b) => a - b);
  const xs = [];
  for (const x of xsAll) if (!xs.length || x - xs[xs.length - 1] > 1e-4) xs.push(x);
  for (const r of rows) {
    const poly = [];
    for (const x of xs) {
      if (x >= r.xLn - 1e-4 && x <= r.xRn + 1e-4 && (!poly.length || x - poly[poly.length - 1] > 1e-4)) poly.push(x);
    }
    if (r.xRn - poly[poly.length - 1] > 1e-4) poly.push(r.xRn);
    r.poly = poly;
    r.zBot = (x) => opt.zBot(r.t, uOf(x), x, r.y);
    r.thickAt = (x) => opt.thick(r.t, uOf(x), x, r.y);
    r.bot = poly.map((x) => [x, r.y, r.zBot(x)]);
    r.top = poly.map((x, j) => [x, r.y, r.bot[j][2] + r.thickAt(x)]);
  }
  const addTriPts = (p0, p1, p2) => {
    mb.addTri(mb.addVertex(p0[0], p0[1], p0[2]), mb.addVertex(p1[0], p1[1], p1[2]), mb.addVertex(p2[0], p2[1], p2[2]));
  };
  for (let i = 0; i < ny; i++) {
    const A = rows[i], B = rows[i + 1];
    const xb0 = B.poly[0];
    // levá (bevel) stěna mezi prvními body obou řádků
    mb.addQuadPts(A.top[0], B.top[0], B.bot[0], A.bot[0]);
    // klínový vějíř: body řádku A nalevo od xb0, uzavřené k vrcholu B[0] (zúžení zkosením)
    for (let k = 0; k + 1 < A.poly.length && A.poly[k + 1] <= xb0 + 1e-4; k++) {
      addTriPts(A.bot[k], B.bot[0], A.bot[k + 1]);      // bottom (-Z)
      addTriPts(A.top[k + 1], B.top[0], A.top[k]);      // top (+Z)
    }
    // hlavní pás: SHODNÉ pozice poly_B na obou řádcích (hladká čela vln, žádné T-spoje)
    for (let k = 0; k + 1 < B.poly.length; k++) {
      const x0 = B.poly[k], x1 = B.poly[k + 1];
      const a0b = [x0, A.y, A.zBot(x0)], a1b = [x1, A.y, A.zBot(x1)];
      const a0t = [x0, A.y, a0b[2] + A.thickAt(x0)], a1t = [x1, A.y, a1b[2] + A.thickAt(x1)];
      mb.addQuadPts(a0b, B.bot[k], B.bot[k + 1], a1b);               // bottom (-Z)
      mb.addQuadPts(a1t, B.top[k + 1], B.top[k], a0t);                // top (+Z)
    }
    // pravá stěna (+X)
    const kB = B.poly.length - 1;
    const aRb = [B.poly[kB], A.y, A.zBot(B.poly[kB])];
    mb.addQuadPts(aRb, B.bot[kB], B.top[kB], [B.poly[kB], A.y, aRb[2] + A.thickAt(B.poly[kB])]);
  }
  // zadní víko (-Y): ring fill (bot L→R, top R→L)
  for (let k = 0; k + 1 < rows[0].poly.length; k++) mb.addQuadPts(rows[0].bot[k], rows[0].bot[k + 1], rows[0].top[k + 1], rows[0].top[k]);
  // přední víko (+Y): obrácený ring
  for (let k = 0; k + 1 < rows[ny].poly.length; k++) mb.addQuadPts(rows[ny].top[k], rows[ny].top[k + 1], rows[ny].bot[k + 1], rows[ny].bot[k]);
}

/** Obloukový vlnitý plech — hřeben oblouku v ose střílny (podél Y), plošina nahoře, celá plocha vlnitá. */
function addCorrugatedArchRoof(metalMb, spec, zBase) {
  const { archRise, corAmp, corThick, corWaves } = spec.dimsM;
  const { yFrontOut, yRearBodyOut } = spec.coords;
  const y0 = yRearBodyOut - 0.04;
  const y1 = yFrontOut + 0.08;
  // (hlášení č. 5/6/7) vlnky: údolí a hřbety = přímé linie zezadu dopředu po celé délce střechy,
  // s KONSTANTNÍ fyzickou frekvencí po celé šířce (waves = podle absolutního x na nejširším rozpětí;
  // uřezaný roh střechy = korektně zkosené plechy, vlny neprohýbají/nezatáčejí).
  const [xL0, xR0] = bodyXSpanAtY(spec, y0, 0.08);
  emitArchBandX(metalMb, spec, zBase, {
    y0, y1, oh: 0.08, colSpan: [xL0, xR0],
    thick: () => corThick,
    zBot: (_t, _u, x) => { const uAbs = (x - xL0) / (xR0 - xL0); return zBase + archRise * corrugatedArchCrownProfile(uAbs) + corAmp * corrugatedWaveAll(uAbs, corWaves); },
  });
}

/**
 * Zához (tráva) po novém oblouku: překrývá plechovou střechu, koróna tlustší u obou okrajů. (ISSUE #7 fix)
 */
// (hlášení Vildy 18.12. 17:41) „zához na stropnici" musí NA střeše sedět VŽDY bez kolize:
// spodek záhozu = profil HŘEBENŮ vln + crestGap (display: +2 mm → žádná kolize s plechem;
// hřebeny dříve pronikaly ~0,5·corAmp ≈ 1,8 cm do trávníku). crestGap = null → středová
// linka vlny (LEGO kit + exteriér potřebují PENETRACI pro spoj dílku/formy).
function addArchedTurfCap(grassMb, spec, zBase, crestGap = null) {
  const { archRise, corAmp, corThick, corWaves } = spec.dimsM;
  const zSheetBase = zBase;
  const [xL0, xR0] = bodyXSpanAtY(spec, spec.coords.yRearBodyOut - 0.04, 0.08);
  const waveFrac = crestGap != null ? 1 : 0.5; // hřeben vs středová linka
  const gap = crestGap != null ? crestGap : 0;
  emitArchBandX(grassMb, spec, zSheetBase, {
    y0: spec.coords.yRearBodyOut + 0.06,
    y1: spec.coords.yFrontOut - 0.06,
    oh: -0.06,
    colSpan: [xL0, xR0], // absolutní fázový rastr PLECHU — fasety záhozu kopírují plech
    zBot: (_t, _u, x) => { const uAbs = (x - xL0) / (xR0 - xL0); return zSheetBase + archRise * corrugatedArchCrownProfile(uAbs) + waveFrac * corAmp * corrugatedWaveAll(uAbs, corWaves) + corThick + gap; },
    thick: (t) => Math.max(0.04, 0.4 / (spec.mmPerM || 20.8333)) + 0.10 * Math.sin(Math.PI * Math.min(1, Math.max(0, t))),
  });
}

/** Betonová klenba pod plechem — top MUSÍ sahat až k spodku plechu všude (i v rohu se zkosením).
 *  (hlášení Vildy 18.12. 14:21 — „díra v levém předním rohu C1, plech neleží na betonu":
 *  dřívější top z LOKÁLNÍHO u každého řádku se na zkoseném rohu odchýlil od spodku plechu
 *  (počítaného z absolutního x) až o 23 cm. Nyní STEJNÁ profilová funkce jako
 *  addCorrugatedArchRoof: absolutní x normalizované na rozpětí plechu v y0 — šedá
 *  proniká 4 mm do spodku plechu (zarovnané fazety), plech tak fyzicky „leží" na betonu
 *  po celé ploše.)
 *  (18.12. — fuzz fix) Emitováno přes emitArchBandX se SDÍLENOU absolutní fázovou mřížkou
 *  (colSpan = rozpětí plechu) — fasety klenby kopírují spodek plechu 1:1, hladký povrch.
 *  (18.12. — legalize fix) Klenba NADSAHUJE spodek plechu o 4 mm (proniká do tloušťky plechu),
 *  ne končí POD ním: plech tak fyzicky „leží" na betonu bez jediné škvíry (fazety sloupcově
 *  zarovnané → pronikání stejnoměrné) a LEČALIZUJ slicer detekuje pevné propojení sub-shellů
 *  (penetrates) → plech+tráva+zdivo = jeden propojený kit, zeroConn=0 (bez pronikání se
 *  plech+tráva oddělily jako volný cap bez čepů: FAIL interlock 367/2).
 *  (hlášení Vildy 18.12. 17:02) Sokety pro čepy se řeší CSG (pin-sockets.js) — klenba
 *  zůstává plná (spodek na rovině zdiva). */
function addConcreteArchGables(mb, spec, ring, zWallTop, zSheetBase) {
  const { archRise, corAmp, corWaves } = spec.dimsM;
  const { yFrontOut, yRearIn, yRearBodyOut } = spec.coords;
  // Normalizační rozpětí MUSÍ sedět na addCorrugatedArchRoof (y0 = yRearBodyOut - 0.04, oh = 0.08)!
  const [sheetXL0, sheetXR0] = bodyXSpanAtY(spec, yRearBodyOut - 0.04, 0.08);
  const zSheetBotAt = (x) => {
    const uAbs = (x - sheetXL0) / (sheetXR0 - sheetXL0);
    return zSheetBase + archRise * corrugatedArchCrownProfile(uAbs) + corAmp * corrugatedWaveAll(uAbs, corWaves);
  };
  for (const [y0, y1] of [[yRearBodyOut + 0.015, yRearIn - 0.01], [yRearIn + 0.01, yFrontOut - 0.015]]) {
    emitArchBandX(mb, spec, zSheetBase, {
      y0, y1, ny: 14, oh: -0.015, colSpan: [sheetXL0, sheetXR0],
      zBot: () => zWallTop - 0.012,
      thick: (_t, _u, x) => zSheetBotAt(x) + 0.004 - (zWallTop - 0.012),
    });
  }
}


// Shared SSOT helper: clip a 2D polygon against axis-aligned box [xMin, xMax] × [yMin, yMax]
function clipPolyRect(poly, xMin, xMax, yMin, yMax) {
  const clipAxis = (arr, axis, bound, keepGe) => {
    const out = [];
    for (let j = 0; j < arr.length; j++) {
      const p = arr[j], q = arr[(j + 1) % arr.length];
      const pin = keepGe ? (p[axis] >= bound) : (p[axis] <= bound);
      const qin = keepGe ? (q[axis] >= bound) : (q[axis] <= bound);
      if (pin) out.push(p);
      if (pin !== qin) {
        const t = (bound - p[axis]) / (q[axis] - p[axis]);
        out.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]);
      }
    }
    return out;
  };
  let out = clipAxis(poly, 0, xMin, true);
  out = clipAxis(out, 0, xMax, false);
  out = clipAxis(out, 1, yMin, true);
  out = clipAxis(out, 1, yMax, false);
  return out;
}

// Shared SSOT geometry for LO vz. 37 typ C open-top rear stairwell & 4 fan-shaped winding steps
// Used identically by 3D `addEntranceStairwell` and 2D CAD SVG renderers (`Plan`, `Section1`, `Section2`).
function computeStairwellGeometry(spec, { forMesh = false } = {}) {
  const { hFloor, entrSillH, tSide } = spec.dimsM;
  const { halfWBody, yRearBodyOut, yRearExtOut, isLeftEntr, shaftWallT, entrEdgeX } = spec.coords;
  const sillW = 0.24;
  const sillX0 = isLeftEntr ? (entrEdgeX - sillW) : entrEdgeX;
  const sillX1 = isLeftEntr ? entrEdgeX : (entrEdgeX + sillW);
  const pivotX = isLeftEntr ? (entrEdgeX - sillW) : (entrEdgeX + sillW);
  const pivotY = forMesh ? (yRearBodyOut + 0.04) : yRearBodyOut;
  const yInnerN = forMesh ? (yRearExtOut + shaftWallT - 0.01) : (yRearExtOut + shaftWallT);
  const xInnerL = isLeftEntr
    ? (-halfWBody + tSide + (forMesh ? 0.002 : 0))
    : (forMesh ? (entrEdgeX - 0.002) : (entrEdgeX + sillW));
  const xInnerR = isLeftEntr
    ? (forMesh ? (entrEdgeX - 0.002) : (entrEdgeX - sillW))
    : (+halfWBody - tSide - (forMesh ? 0.002 : 0));

  const stepsN = 4;
  const dA = (Math.PI / 2) / stepsN;
  const epsA = forMesh ? 0.006 : 0;
  const riseStep = (entrSillH - hFloor) / stepsN;
  const rBig = 2.5;
  const arc = (r, a) => [pivotX + r * Math.cos(a), pivotY + r * Math.sin(a)];

  const wedges = [];
  for (let i = 0; i < stepsN; i++) {
    const a0 = isLeftEntr ? (-Math.PI / 2 - i * dA) : (-Math.PI / 2 + i * dA);
    const a1 = isLeftEntr ? (-Math.PI / 2 - (i + 1) * dA) : (-Math.PI / 2 + (i + 1) * dA);
    const lo = Math.min(a0, a1), hi = Math.max(a0, a1);
    const loEps = (i === 0 && !isLeftEntr) ? 0 : epsA;
    const hiEps = (i === 0 && isLeftEntr) ? 0 : epsA;
    const alo = lo + loEps, ahi = hi - hiEps;
    const rawTri = [[pivotX, pivotY], arc(rBig, alo), arc(rBig, ahi)];
    const poly = clipPolyRect(rawTri, xInnerL, xInnerR, yInnerN, pivotY + 1e-6);
    const zTop = entrSillH - (i + 1) * riseStep; // 0.82 / 0.68 / 0.54 / 0.40 (floor)
    wedges.push({ idx: i, isFloor: i === stepsN - 1, a0, a1, zTop, poly });
  }

  // Exact radial riser line endpoints (3 visible step edges between 0.82/0.68, 0.68/0.54, 0.54/0.40)
  const riserRays = [];
  for (let k = 1; k < stepsN; k++) {
    const ang = isLeftEntr ? (-Math.PI / 2 - k * dA) : (-Math.PI / 2 + k * dA);
    const dx = Math.cos(ang), dy = Math.sin(ang);
    let tHit = Infinity;
    const xBound = isLeftEntr ? xInnerL : xInnerR;
    if (Math.abs(dx) > 1e-9) {
      const tx = (xBound - pivotX) / dx;
      if (tx > 0 && tx < tHit) tHit = tx;
    }
    if (Math.abs(dy) > 1e-9) {
      const ty = (yInnerN - pivotY) / dy;
      if (ty > 0 && ty < tHit) tHit = ty;
    }
    riserRays.push({
      k,
      ang,
      p0: [pivotX, pivotY],
      p1: [pivotX + tHit * dx, pivotY + tHit * dy],
      zHi: entrSillH - k * riseStep,
      zLo: entrSillH - (k + 1) * riseStep,
    });
  }

  return {
    sillW, sillX0, sillX1, pivotX, pivotY, yInnerN, xInnerL, xInnerR,
    stepsN, dA, riseStep, wedges, riserRays,
  };
}

function addEntranceStairwell(concrete, spec, zWallTop) {
  // (hlášení Vildy 19.12. 12:10 — schody zmizely) BUGFIX: tSide žije v dimsM, NE v coords
  // (18:09 verze četla coords.tSide = undefined → xInnerL = NaN → clip x≥NaN vymazal C1
  // klíny; u C2 navíc maxX clip na xInnerL (západní hrana) vymazal vše východně od ní).
  const { hFloor, entrSillH } = spec.dimsM;
  const { halfWBody, yRearBodyOut, yRearExtOut, isLeftEntr, shaftWallT, entrEdgeX } = spec.coords;
  const eps = 0.003;
  const xMin = isLeftEntr ? -halfWBody + eps : entrEdgeX;
  const xMax = isLeftEntr ? entrEdgeX : +halfWBody - eps;

  // Monolithic entrance stairwell base slab (0 .. hFloor) + full-height open-top L-shaped shielding wall
  concrete.addBox(xMin, yRearExtOut, 0.002, xMax, yRearBodyOut + 0.05, hFloor);
  const lWall = insetPolygonCCW(spec.entrLWallCCW, 0.002);
  concrete.addExtrudedPoly(lWall, [], hFloor - 0.02, zWallTop);

  const st = computeStairwellGeometry(spec, { forMesh: true });
  // Raised side entry threshold sill / trench parapet along the open inner edge of the stairwell!
  // Leaves z = entrSillH .. zWallTop COMPLETELY OPEN for entry (matching real typ C stairwell profile!)
  concrete.addBox(st.sillX0 + 0.002, yRearExtOut + shaftWallT - 0.01, hFloor - 0.02, st.sillX1 - 0.002, yRearBodyOut + 0.04, entrSillH);

  // (hlášení Vildy 18.12. 16:43 + 17:36 + 18:09 + plán C2/C1) 4 schody VĚJÍROVITÉ:
  // 3 zvýšené klíny (0.82 / 0.68 / 0.54 m) oříznuté přímými hranami na vnitřní recess šachty;
  // 4. stupeň = podlaha šachty (0.40 m, flush).
  for (const w of st.wedges) {
    if (w.isFloor) continue;
    if (w.poly.length >= 3) concrete.addExtrudedPoly(ensureCCW(w.poly), [], hFloor - 0.02, w.zTop);
  }
}

function getTypeCFiringArcs(spec) {
  const em = spec.embrasure;
  return [makeFiringArc(em.inXY, em.fireDir, 30, em.z - 0.32, 0.14)];
}

function addSideBevelMound(moundMb, spec) {
  // Authentic LO vz. 37 typ C side embankments hugging BOTH blind flanks (including the front bevel on C1 left / C2 right),
  // strictly keeping the frontal 60° embrasure sector (+Y) and open rear stairwell (-Y) 100% unobstructed!
  const { hKorpus, hTotal, rRoof, archRise } = spec.dimsM;
  const { halfWBody, yRearBodyOut, bevOutSideY, bevOutFrontX, isLeftEntr } = spec.coords;
  const outer = ensureCCW(spec.bodyOuterRing);
  const isCor = spec.isCorrugated;
  const zWallTop = isCor ? hKorpus : (hTotal - rRoof);
  const zDeck = isCor ? hKorpus : hTotal;
  const hasRoofTurf = Boolean(spec.opts.details.grassMound);
  const zTurfSeam = isCor ? (hKorpus + archRise * 0.42 + 0.04) : (hTotal + 0.125);
  const firingArcs = getTypeCFiringArcs(spec);

  // Left flank (-X): CCW runs top -> bottom; wraps front-left bevel on C1 (isLeftEntr=true)
  const leftStart  = isLeftEntr ? [bevOutFrontX - 0.08, -0.05] : [-halfWBody, -0.22];
  const leftEnd    = [-halfWBody, yRearBodyOut + 0.12];
  // Right flank (+X): CCW runs bottom -> top; wraps front-right bevel on C2 (isLeftEntr=false)
  const rightStart = [+halfWBody, yRearBodyOut + 0.12];
  const rightEnd   = isLeftEntr ? [+halfWBody, -0.22] : [bevOutFrontX + 0.08, -0.05];

  const leftChain  = extractContourChain(outer, leftStart, leftEnd);
  const rightChain = extractContourChain(outer, rightStart, rightEnd);

  const useTex = Boolean(spec.opts.details.moundTexture && !spec.opts.lego);
  const dst = useTex ? new MeshBuilder(1e-5) : moundMb;
  const seamChains = [];
  for (const ch of [leftChain, rightChain]) {
    if (ch.length < 2) continue;
    const res = addContourEmbankmentLobe(dst, {
      chainPts: ch,
      outerPolyCCW: outer,
      zGround: 0, zWallTop, zDeck,
      rRoof: isCor ? 0 : rRoof,
      hasRoofTurf, zTurfSeam,
      runM: (hasRoofTurf ? zTurfSeam : zDeck) * 1.35,
      firingArcs,
      maxStepM: 0.25,
      // On corrugated steel roof (`isCor`), the steel sheet eave overhangs by 8 cm at hKorpus; keep clear of eave!
      wallEps: isCor ? 0.088 : 0.010,
      hugFillet: !isCor,
    });
    if (res.seamChain.length >= 2) seamChains.push(res.seamChain);
  }
  if (useTex) {
    const texMb = applyTurfTextureToMesh(dst, {
      zLockBottom: 0, ampM: 0.036, noiseScaleM: 0.9, maxEdgeM: 0.28, subdivRounds: 2,
      concretePolyCCW: outer,
      seamChains: hasRoofTurf ? seamChains : null,
      firingArcs, positiveOnly: true,
    });
    moundMb.mergeFrom(texMb, 1.0);
  }
  return seamChains;
}

export function buildLO37CModel(spec, csg = null) {
  const { mmPerM, isCorrugated } = spec;
  const { hFloor, hKorpus, hTotal, rRoof, tFront, tRear, doorOuterW, doorOuterH, doorOuterSillZ } = spec.dimsM;
  const { doorCenterX } = spec.coords;
  const { embrasure, details, equipment } = { embrasure: spec.embrasure, details: spec.opts.details, equipment: spec.opts.equipment };
  const outer = ensureCCW(spec.bodyOuterRing);
  const parts = {};

  if (spec.opts.mode === 'exterior') {
    const concrete = new MeshBuilder(1e-5);
    const metal = new MeshBuilder(1e-5);
    const zWallTop = isCorrugated ? hKorpus : (hTotal - rRoof);

    const ops = new Map();
    const pushOp = (seg, op) => { if (!seg) return; if (!ops.has(seg.idx)) ops.set(seg.idx, []); ops.get(seg.idx).push(op); };

    // Frontal embrasure recess
    const useSepEmbr = Boolean(details.separateEmbrasures) && isSeparateEmbrasuresScaleAllowed(spec.scaleDenom);
    const embrCol = useSepEmbr ? new EmbrasurePlateCollector(mmPerM) : null;
    const segFront = findSegmentContaining(outer, embrasure.outXY[0], embrasure.outXY[1], 0.06);
    if (segFront) {
      const du = (embrasure.concreteOuterW / 2) / segFront.len;
      const op = { u0: segFront.u - du, u1: segFront.u + du, z0: embrasure.z - embrasure.concreteOuterH / 2, z1: embrasure.z + embrasure.concreteOuterH / 2 };
      pushOp(segFront, op);
      const r0 = openingRingOnSegment(segFront.a, segFront.b, op.u0, op.u1, op.z0, op.z1);
      const dx = segFront.b[0] - segFront.a[0], dy = segFront.b[1] - segFront.a[1];
      const dirU = [dx / segFront.len, dy / segFront.len];
      const normalIn = [-dy / segFront.len, dx / segFront.len];
      const cXY = [segFront.a[0] + segFront.u * dx, segFront.a[1] + segFront.u * dy];
      const steps = details.embrasureSteps ? embrasure.steps : [embrasure.steps[0], embrasure.steps[embrasure.steps.length - 1]];
      if (embrCol) {
        embrCol.addEmbrasure(concrete, {
          rOut: r0, rInner: null, centerXY: cXY, dirU, normalIn, zMid: embrasure.z,
          wallT: tFront, steps, closedBack: true,
          segMarginM: Math.min(op.u0, 1 - op.u1) * segFront.len, label: 'Č',
        });
      } else {
        const r1 = centeredRectRing(cXY, dirU, normalIn, tFront * 0.85, embrasure.concreteOuterW - 0.02, embrasure.z, embrasure.concreteOuterH - 0.02);
        concrete.addSteppedTunnel([r0, r1], true);
        addSteppedEmbrasureInsert(metal, cXY, dirU, normalIn, embrasure.z, tFront, steps, embrasure.concreteOuterW - 0.01, embrasure.concreteOuterH - 0.01, true);
      }
    }

    // Open rear entry passage from stairwell into firing chamber (NO armored door, deep open passage!)
    const segRear = findSegmentContaining(outer, doorCenterX, spec.coords.yRearBodyOut, 0.06);
    if (segRear) {
      const du = (doorOuterW / 2) / segRear.len;
      // (ISSUE #6/8 fix dle hlášky 11:52) překlad ŽÁDNÝ — vchodový otvor otevřený do celé výšky zdi
      const op = { u0: segRear.u - du, u1: segRear.u + du, z0: doorOuterSillZ, z1: zWallTop - 0.01 };
      pushOp(segRear, op);
      const r0 = openingRingOnSegment(segRear.a, segRear.b, op.u0, op.u1, op.z0, op.z1);
      const dx = segRear.b[0] - segRear.a[0], dy = segRear.b[1] - segRear.a[1];
      const dirU = [dx / segRear.len, dy / segRear.len];
      const normalIn = [-dy / segRear.len, dx / segRear.len];
      const cXY = [segRear.a[0] + segRear.u * dx, segRear.a[1] + segRear.u * dy];
      const r1 = centeredRectRing(cXY, dirU, normalIn, tRear * 0.88, doorOuterW, (op.z0 + op.z1) / 2, op.z1 - op.z0);
      void doorOuterH;
      concrete.addSteppedTunnel([r0, r1], true);
    }

    addGenericBottomStamp(concrete, outer, `LO vz. 37 — ${spec.subVariant}`, mmPerM, {
      centerX: 0.05, centerY: -1.25, maxWidthM: 1.95, maxHeightM: 0.90,
    });
    for (let i = 0; i < outer.length; i++) {
      concrete.addVerticalWallWithOpenings(outer[i], outer[(i + 1) % outer.length], 0, zWallTop, ops.get(i));
    }

    const pCuts = periscopeCutouts(spec.periscopes, mmPerM, details.periscopes);
    const roofLegoPts = (!isCorrugated && spec.opts.lego)
      ? computeRoofLegoStuds(spec.rawBodyOuter, spec.bodyCornerRadii, rRoof, 0.04, 4, mmPerM, pCuts)
      : [];
    const roofLegoOpts = (!isCorrugated && spec.opts.lego) ? { lego: true, mmPerM, studPts: roofLegoPts } : null;
    if (isCorrugated) {
      // Flat top cap closing vertical walls + concrete arch gable seal + dark-gray corrugated steel arch!
      concrete.addHorizontalCap(outer, [], hKorpus, true);
      addConcreteArchGables(concrete, spec, outer, hKorpus, hKorpus);
      addCorrugatedArchRoof(metal, spec, hKorpus);
    } else {
      // Thin 22 cm reinforced concrete roof slab (r = 6 cm)
      addRoundedRoofLoft(concrete, spec.rawBodyOuter, spec.bodyCornerRadii, zWallTop, hTotal, rRoof, 6, 4, roofLegoOpts);
      if (details.periscopes && spec.periscopes.length) addPeriscopesGeneric(metal, spec.periscopes, hTotal, details.grassMound, roofLegoOpts);
    }

    addEntranceStairwell(concrete, spec, hKorpus);

    const printable = mergeAll([concrete, metal]);
    parts.exterior = {
      label: 'Exteriér (1 díl)',
      mesh: printable,
      qa: printable.verifyManifold(),
      submeshes: [
        { key: 'concrete', color: MATERIAL_COLORS.concrete, positionsMm: concrete.toPositionArray(mmPerM) },
        ...(metal.faces.length ? [{ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: metal.toPositionArray(mmPerM) }] : []),
      ],
    };

    let moundSeamChains = null;
    if (details.earthMound) {
      const mound = new MeshBuilder(1e-5);
      moundSeamChains = addSideBevelMound(mound, spec);
      parts.mound = {
        label: 'Boční záhozy (samostatný díl)',
        mesh: mound,
        qa: mound.verifyManifold(),
        submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: mound.toPositionArray(mmPerM) }],
      };
    }
    if (details.grassMound) {
      let grass = new MeshBuilder(1e-5);
      const grassExtra = { moundTexture: Boolean(details.moundTexture), seamChains: moundSeamChains, firingArcs: getTypeCFiringArcs(spec) };
      if (isCorrugated) {
        addArchedTurfCap(grass, spec, hKorpus);
        if (details.moundTexture && !spec.opts.lego) {
          grass = applyTurfTextureToMesh(grass, {
            zLockBottom: hKorpus, ampM: 0.034, noiseScaleM: 0.9, maxEdgeM: 0.28, subdivRounds: 2,
            seamChains: moundSeamChains, firingArcs: grassExtra.firingArcs, positiveOnly: true,
          });
        }
      } else {
        addRoofGrassCap(grass, spec.rawBodyOuter, spec.bodyCornerRadii, hTotal, rRoof, 0.04, 0.14, 4, pCuts, roofLegoOpts, grassExtra);
      }
      parts.grass = {
        label: 'Terénní zához (tráva)',
        mesh: grass,
        qa: grass.verifyManifold(),
        submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: grass.toPositionArray(mmPerM) }],
      };
    }
    if (embrCol) { const ep = embrCol.buildPart(); if (ep) parts.embrasures = ep; }
  } else {
    // INTERIOR MODE (korpus + removable roof + equipment)
    const korpC = new MeshBuilder(1e-5);
    const korpM = new MeshBuilder(1e-5);
    const holeRoom = ensureCW(spec.roomPolyCCW);
    const outerOps = new Map(), roomOps = new Map();
    const pushOp = (m, seg, op) => { if (!seg) return; if (!m.has(seg.idx)) m.set(seg.idx, []); m.get(seg.idx).push(op); };

    // Pass-through frontal embrasure
    const useSepEmbr = Boolean(details.separateEmbrasures) && isSeparateEmbrasuresScaleAllowed(spec.scaleDenom);
    const embrCol = useSepEmbr ? new EmbrasurePlateCollector(mmPerM) : null;
    const sOut = findSegmentContaining(outer, embrasure.outXY[0], embrasure.outXY[1], 0.06);
    const sIn  = findSegmentContaining(holeRoom, embrasure.inXY[0], embrasure.inXY[1], 0.06);
    if (sOut && sIn) {
      const opOut = { u0: sOut.u - (embrasure.concreteOuterW / 2) / sOut.len, u1: sOut.u + (embrasure.concreteOuterW / 2) / sOut.len, z0: embrasure.z - embrasure.concreteOuterH / 2, z1: embrasure.z + embrasure.concreteOuterH / 2 };
      const opIn  = { u0: sIn.u - (embrasure.innerW / 2) / sIn.len, u1: sIn.u + (embrasure.innerW / 2) / sIn.len, z0: embrasure.z - embrasure.innerH / 2, z1: embrasure.z + embrasure.innerH / 2 };
      pushOp(outerOps, sOut, opOut);
      pushOp(roomOps,  sIn,  opIn);
      const rOut = openingRingOnSegment(sOut.a, sOut.b, opOut.u0, opOut.u1, opOut.z0, opOut.z1);
      const rInRaw = openingRingOnSegment(sIn.a, sIn.b, opIn.u0, opIn.u1, opIn.z0, opIn.z1);
      const rIn = [rInRaw[1], rInRaw[0], rInRaw[3], rInRaw[2]];
      const dx = sOut.b[0] - sOut.a[0], dy = sOut.b[1] - sOut.a[1];
      const dirU = [dx / sOut.len, dy / sOut.len];
      const normalIn = [-dy / sOut.len, dx / sOut.len];
      const cXY = [sOut.a[0] + sOut.u * dx, sOut.a[1] + sOut.u * dy];
      const steps = details.embrasureSteps ? embrasure.steps : [embrasure.steps[0], embrasure.steps[embrasure.steps.length - 1]];
      if (embrCol) {
        embrCol.addEmbrasure(korpC, {
          rOut, rInner: rIn, centerXY: cXY, dirU, normalIn, zMid: embrasure.z,
          wallT: tFront, innerW: embrasure.innerW, innerH: embrasure.innerH, steps, closedBack: false,
          segMarginM: Math.min(opOut.u0, 1 - opOut.u1) * sOut.len, label: 'Č',
        });
      } else {
        korpC.addSteppedTunnel([rOut, rIn], false);
        addSteppedEmbrasureInsert(korpM, cXY, dirU, normalIn, embrasure.z, tFront, steps, embrasure.concreteOuterW - 0.01, embrasure.concreteOuterH - 0.01, false);
      }
    }

    // Rear pass-through into the open-top stairwell (flush with chamber floor, NO armored door!).
    // Parametrizovaný builder: display korpus (roofPins) dostává otvor otevřený PŘESNĚ do plochy
    // horní hrany zdi + tunel BEZ horní stěny (horní hrany bočních stěn se sváří s koridorem
    // výřezu v merged kapu; hlášení Vildy 18.12. 15:29 „překlad ŽÁDNÝ"); LEČO/LEGO shell i lego
    // korpus potřebují původní ZAZDĚNÝ tunel (vrchní páska se sváří s jejich horní kapou).
    const buildRearPassage = (target, z1Out, z1In, topless) => {
      const dOut = findSegmentContaining(outer, doorCenterX, spec.coords.yRearBodyOut, 0.06);
      const dIn  = findSegmentContaining(holeRoom, doorCenterX, spec.coords.yRearIn, 0.06);
      if (!dOut || !dIn) return null;
      const opOut = { u0: dOut.u - (doorOuterW / 2) / dOut.len, u1: dOut.u + (doorOuterW / 2) / dOut.len, z0: doorOuterSillZ, z1: z1Out };
      const opIn  = { u0: dIn.u - (doorOuterW / 2) / dIn.len, u1: dIn.u + (doorOuterW / 2) / dIn.len, z0: doorOuterSillZ, z1: z1In };
      const rOut = openingRingOnSegment(dOut.a, dOut.b, opOut.u0, opOut.u1, opOut.z0, opOut.z1);
      const rInRaw = openingRingOnSegment(dIn.a, dIn.b, opIn.u0, opIn.u1, opIn.z0, opIn.z1);
      const rIn = [rInRaw[1], rInRaw[0], rInRaw[3], rInRaw[2]];
      for (const c of (topless ? [0, 1, 3] : [0, 1, 2, 3])) {
        const c2 = (c + 1) % 4;
        target.addQuadPts(rOut[c], rOut[c2], rIn[c2], rIn[c]);
      }
      return { dOut, opOut, dIn, opIn };
    };

    addGenericBottomStamp(korpC, outer, `LO vz. 37 — ${spec.subVariant}`, mmPerM, {
      centerX: 0.05, centerY: -1.25, maxWidthM: 1.95, maxHeightM: 0.90,
    });
    const effRoofThick = isCorrugated ? Math.max(0.04, (LEGO_H + LEGO_SOCKET_CLEAR_H + 0.65) / mmPerM) : spec.dimsM.hRoof;
    let sliceShellMb = null;
    if (isCorrugated) {
      const sC = new MeshBuilder(1e-5);
      for (const v of korpC.verts) sC.verts.push([v[0], v[1], v[2]]);
      for (const f of korpC.faces) sC.faces.push([f[0], f[1], f[2]]);
      // LEČO shell: původní ZAZDĚNÝ tunel vchodu (sváří se s kapou zSBase) + vlastní ops
      // (dědí EMBRASURE ops z outerOps/roomOps + dostává vlastní ops vchodu)
      const outerOpsSC = new Map(outerOps), roomOpsSC = new Map(roomOps);
      // (16:48) vnitřní hrana zazděného tunelu až na hKorpus — otvor u líce zdi spolkne
      // celou stěnovou plochu segmentu; boky rIn pak sváří s hranami sousedních stěn a vrchní
      // páska s rámem stropu/kapu (jinak 6 boundary edges kolem vnitřního ústí tunelu).
      const scPass = buildRearPassage(sC, hKorpus + 0.02, hKorpus, false);
      if (scPass) { pushOp(outerOpsSC, scPass.dOut, scPass.opOut); pushOp(roomOpsSC, scPass.dIn, scPass.opIn); }
      const zSBase = hKorpus + (spec.opts.lego ? effRoofThick - 0.01 : 0.03);
      addLegoFloorTop(sC, ensureCCW(spec.roomPolyCCW), [], hFloor, false, spec.mmPerM);
      for (let i = 0; i < outer.length; i++) sC.addVerticalWallWithOpenings(outer[i], outer[(i + 1) % outer.length], 0, zSBase, outerOpsSC.get(i));
      for (let i = 0; i < holeRoom.length; i++) sC.addVerticalWallWithOpenings(holeRoom[i], holeRoom[(i + 1) % holeRoom.length], hFloor, hKorpus, roomOpsSC.get(i));
      sC.addHorizontalCap(ensureCCW(spec.roomPolyCCW), [], hKorpus, false);
      sC.addHorizontalCap(outer, [], zSBase, true);
      addConcreteArchGables(sC, spec, outer, zSBase - 0.032, zSBase - 0.01);
      addEntranceStairwell(sC, spec, hKorpus);
      const sM = new MeshBuilder(1e-5);
      for (const v of korpM.verts) sM.verts.push([v[0], v[1], v[2]]);
      for (const f of korpM.faces) sM.faces.push([f[0], f[1], f[2]]);
      addCorrugatedArchRoof(sM, spec, zSBase - 0.01);
      sliceShellMb = mergeAll([sC, sM]);
    }
    // Vchod do KORPUSU: display (roofPins) = topless tunel otevřený do horní hrany zdi
    // (svář s koridorem merged kapu); LEGO korpus = původní zazděný tunel (kap bez koridoru).
    const kPass = spec.opts.lego
      ? buildRearPassage(korpC, hKorpus + 0.02, hKorpus, false)
      : buildRearPassage(korpC, hKorpus, hKorpus, true);
    if (kPass) { pushOp(outerOps, kPass.dOut, kPass.opOut); pushOp(roomOps, kPass.dIn, kPass.opIn); }
    addLegoFloorTop(korpC, ensureCCW(spec.roomPolyCCW), [], hFloor, spec.opts.lego, spec.mmPerM);
    // (hlášení Vildy 18.12. 15:29) Nad vchodem NESMÍ zůstat betonový pásek — otvor je otevřený
    // do celé výšky zdi (hláška #6/8, „překlad ŽÁDNÝ“). Horní kap korpusu proto NENÍ prstenec
    // s dírou nad místností, ale JEDNA množina: místnost + koridor vchodu jsou sloučeny
    // do obrysu (okraje koridoru PŘESNĚ na hranách vchodového otvoru → svař s horní hranou
    // jambů tunelu). LEGO cesta zůstává na původním prstenci (LEČO kit, beze změn).
    let capOuterCCW = outer, capHolesCW = [holeRoom];
    if (!spec.opts.lego) {
      const cX0 = doorCenterX - doorOuterW / 2, cX1 = doorCenterX + doorOuterW / 2;
      const yOut = spec.coords.yRearBodyOut, yIn = spec.coords.yRearIn;
      capOuterCCW = [];
      const pushPt = (pt) => {
        const last = capOuterCCW[capOuterCCW.length - 1];
        if (!last || Math.abs(last[0] - pt[0]) > 1e-9 || Math.abs(last[1] - pt[1]) > 1e-9) capOuterCCW.push(pt);
      };
      for (let i = 0; i < outer.length; i++) {
        const a = outer[i], b = outer[(i + 1) % outer.length];
        pushPt(a);
        if (Math.abs(a[1] - yOut) < 1e-6 && Math.abs(b[1] - yOut) < 1e-6 && b[0] > a[0]) {
          // (16:48) koridor otvoru sahá až na líc boční zdi — explicitní obchod místnosti
          // (východní/východní roh dle varianty), spáry s rohy deduplikujeme:
          pushPt([cX0, yOut]);
          pushPt([cX0, yIn]);
          if (cX0 > -spec.coords.halfWInt + 1e-9) pushPt([-spec.coords.halfWInt, yIn]);
          pushPt([-spec.coords.halfWInt, spec.coords.bevInY]);
          pushPt([spec.coords.bevInX, spec.coords.yFrontIn]);
          pushPt([+spec.coords.halfWInt, spec.coords.yFrontIn]);
          pushPt([+spec.coords.halfWInt, yIn]);
          if (cX1 < spec.coords.halfWInt - 1e-9) pushPt([cX1, yIn]);
          pushPt([cX1, yOut]);
        }
      }
      capHolesCW = [];
    }
    const rimLegoPts = addKorpusTopRimWithJoints(korpC, capOuterCCW, capHolesCW, hKorpus, effRoofThick, spec);
    for (let i = 0; i < outer.length; i++) korpC.addVerticalWallWithOpenings(outer[i], outer[(i + 1) % outer.length], 0, hKorpus, outerOps.get(i));
    for (let i = 0; i < holeRoom.length; i++) korpC.addVerticalWallWithOpenings(holeRoom[i], holeRoom[(i + 1) % holeRoom.length], hFloor, hKorpus, roomOps.get(i));
    addEntranceStairwell(korpC, spec, hKorpus);

    // Interior equipment
    const eqMetal = new MeshBuilder(1e-5);
    const eqWood = new MeshBuilder(1e-5);
    const eqLining = new MeshBuilder(1e-5);
    const eqCrew = new MeshBuilder(1e-5);
    if (equipment.tables) {
      addGunTableAndMG(eqMetal, eqWood, embrasure.inXY, embrasure.fireDir, hFloor, mmPerM, false, embrasure.z);
    }
    if (equipment.crates) {
      const cx = spec.coords.isLeftEntr ? +0.44 : -0.44;
      eqWood.addBox(cx - 0.24, spec.coords.yRearIn + 0.08, hFloor - 0.005, cx + 0.24, spec.coords.yRearIn + 0.38, hFloor + 0.30);
      eqWood.addBox(cx - 0.20, spec.coords.yRearIn + 0.11, hFloor + 0.29, cx + 0.20, spec.coords.yRearIn + 0.35, hFloor + 0.54);
    }
    if (equipment.lining) {
      const room = ensureCCW(spec.roomPolyCCW);
      const plankT = Math.max(0.036, 0.5 / mmPerM);
      for (let i = 0; i < room.length; i++) {
        const a = room[i], b = room[(i + 1) % room.length];
        const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
        if (len < 0.2) continue;
        const ang = Math.atan2(dy, dx), nx = -dy / len, ny = dx / len;
        const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
        if (Math.abs(my - spec.coords.yFrontIn) < 0.02 || Math.abs(my - spec.coords.yRearIn) < 0.02) continue;
        for (let z = hFloor + 0.05; z + 0.10 <= hKorpus - 0.04; z += 0.24) {
          eqLining.addRotatedBox(mx + nx * plankT * 0.55, my + ny * plankT * 0.55, len - 0.08, plankT, ang, z, Math.min(z + 0.21, hKorpus - 0.04));
        }
      }
    }
    if (equipment.crew) {
      for (const p of spec.crew.positions) addSoldier1938(eqCrew, p.x, p.y, p.facing, hFloor, p.pose);
    }

    // Removable roof: EITHER arched corrugated steel sheet on concrete arch seal OR thin 22 cm concrete slab!
    const pCuts = periscopeCutouts(spec.periscopes, mmPerM, details.periscopes);
    const roofLegoPts = (!isCorrugated && spec.opts.lego)
      ? computeRoofLegoStuds(spec.rawBodyOuter, spec.bodyCornerRadii, rRoof, 0.04, 4, mmPerM, pCuts)
      : [];
    const roofLegoOpts = (!isCorrugated && spec.opts.lego) ? { lego: true, mmPerM, studPts: roofLegoPts } : null;
    const roofC = new MeshBuilder(1e-5);
    const roofM = new MeshBuilder(1e-5);

    const addRoofBottomWithPins = (targetMb) => {
      addRoofBottomWithJoints(targetMb, outer, hKorpus, effRoofThick, spec, rimLegoPts);
    };

    if (isCorrugated) {
      if (rimLegoPts.length > 0) {
        // LEGO: mezikruží + soketová kapa + klenba + plech (beze změn — čepy/LEGO jointy dle addRoofBottomWithJoints)
        const zSeatTop = hKorpus + effRoofThick;
        for (let i = 0; i < outer.length; i++) roofC.addVerticalWall(outer[i], outer[(i + 1) % outer.length], hKorpus, zSeatTop);
        roofC.addHorizontalCap(outer, [], zSeatTop, true);
        addRoofBottomWithPins(roofC);
        addConcreteArchGables(roofC, spec, outer, zSeatTop - 0.032, zSeatTop - 0.01);
        addCorrugatedArchRoof(roofM, spec, zSeatTop - 0.01);
      } else {
        // (hlášení Vildy 18.12. 17:02 — UNIVERZÁLNÍ PRAVIDLO) Spoj korpus↔střecha: čepy na zdi
        // + sokety ve střeše PŘESNÉ na čep, radiální vůle ~0,2 mm vytištěno (střecha sedí
        // přesně, ale jde sundat). Plechová střecha = klenba + plech PŘÍMO na rovině zdiva,
        // sokety se vyfrézují CSG (manifold) do spodku klenby nad čepy: slepé válcové hřídele,
        // strop ~1 mm nad temenem čepu, nikam neprochází skrz plech. Bez wasm modulu (csg=null)
        // sokety nevzniknou (fallback: plná klenba — watertight, ale bez spoje).
        addConcreteArchGables(roofC, spec, outer, hKorpus + 0.012, hKorpus);
        addCorrugatedArchRoof(roofM, spec, hKorpus);
        if (csg && details.roofPins) {
          carveRoofPinSockets(csg, roofC, spec, hKorpus, outer);
        }
      }
    } else {
      const zFillet = hTotal - rRoof;
      for (let i = 0; i < outer.length; i++) roofC.addVerticalWall(outer[i], outer[(i + 1) % outer.length], hKorpus, zFillet);
      addRoundedRoofLoft(roofC, spec.rawBodyOuter, spec.bodyCornerRadii, zFillet, hTotal, rRoof, 6, 4, roofLegoOpts);
      addRoofBottomWithPins(roofC);
      if (details.periscopes && spec.periscopes.length) addPeriscopesGeneric(roofM, spec.periscopes, hTotal, details.grassMound, roofLegoOpts);
    }

    let mound = null;
    let moundSeamChains = null;
    if (details.earthMound) {
      mound = new MeshBuilder(1e-5);
      moundSeamChains = addSideBevelMound(mound, spec);
    }
    let roofGrass = null;
    if (details.grassMound) {
      roofGrass = new MeshBuilder(1e-5);
      const grassExtra = { moundTexture: Boolean(details.moundTexture), seamChains: moundSeamChains, firingArcs: getTypeCFiringArcs(spec) };
      if (isCorrugated) {
        // display díl: zához BEZ KOLIZE (hřeben +2 mm); LEGO kit: středová linka (spoj dílku)
        addArchedTurfCap(roofGrass, spec, hKorpus + (rimLegoPts.length > 0 ? effRoofThick - 0.01 : 0), rimLegoPts.length > 0 ? null : 0.005);
        if (details.moundTexture && !spec.opts.lego) {
          roofGrass = applyTurfTextureToMesh(roofGrass, {
            zLockBottom: hKorpus, ampM: 0.034, noiseScaleM: 0.9, maxEdgeM: 0.28, subdivRounds: 2,
            seamChains: moundSeamChains, firingArcs: grassExtra.firingArcs, positiveOnly: true,
          });
        }
      } else {
        addRoofGrassCap(roofGrass, spec.rawBodyOuter, spec.bodyCornerRadii, hTotal, rRoof, 0.04, 0.14, 4, pCuts, roofLegoOpts, grassExtra);
      }
    }

    const periRes = (isCorrugated || spec.opts.lego) ? null : buildInteriorPeriscopesForBunker(spec, {
      hRoofSafe: Math.max(0.18, effRoofThick),
      roomCentroidXY: [0, (spec.coords.yFrontIn + spec.coords.yRearIn) * 0.5],
    });
    const korpusBare = mergeAll([korpC, korpM]);
    const equipOnly  = mergeAll([eqMetal, eqWood, eqLining, eqCrew, periRes && periRes.allMb]);
    const korpusFull = mergeAll([korpC, korpM, eqMetal, eqWood, eqLining, eqCrew, periRes && periRes.heldMb]);
    const roofFull   = mergeAll([roofC, roofM]);

    parts.korpus = {
      label: 'Korpus (interiér)',
      mesh: korpusBare,
      combinedMesh: korpusFull,
      qa: korpusBare.verifyManifold(),
      combinedQa: korpusFull.verifyManifold(),
      submeshes: [
        { key: 'concrete', color: MATERIAL_COLORS.concrete, positionsMm: korpC.toPositionArray(mmPerM) },
        ...(korpM.faces.length ? [{ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: korpM.toPositionArray(mmPerM) }] : []),
      ],
    };
    const eqSubs = [];
    if (eqLining.faces.length) eqSubs.push({ key: 'woodLining', color: MATERIAL_COLORS.woodLining, positionsMm: eqLining.toPositionArray(mmPerM) });
    if (eqWood.faces.length)   eqSubs.push({ key: 'woodFurniture', color: MATERIAL_COLORS.woodFurniture, positionsMm: eqWood.toPositionArray(mmPerM) });
    if (eqMetal.faces.length)  eqSubs.push({ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: eqMetal.toPositionArray(mmPerM) });
    if (periRes)               eqSubs.push(periRes.submesh);
    if (eqCrew.faces.length)   eqSubs.push(makeCrewSubmesh(eqCrew, mmPerM, MATERIAL_COLORS.crew));
    if (eqSubs.length) parts.equipment = { label: 'Vnitřní vybavení', mesh: equipOnly, qa: equipOnly.verifyManifold(), submeshes: eqSubs };
    if (periRes) parts.interiorPeriscopes = periRes.part;

    const roofSubs = [{ key: 'concreteRoof', color: MATERIAL_COLORS.concreteRoof, positionsMm: roofC.toPositionArray(mmPerM) }];
    if (roofM.faces.length) roofSubs.push({ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: roofM.toPositionArray(mmPerM) });
    if (roofGrass) roofSubs.push({ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: roofGrass.toPositionArray(mmPerM) });
    parts.strecha = {
      label: isCorrugated ? 'Střecha — vlnitý plech (oddělávací)' : 'Střecha — beton 22 cm (oddělávací)',
      mesh: roofFull,
      qa: roofFull.verifyManifold(),
      submeshes: roofSubs,
    };
    if (roofGrass) parts.grass = { label: 'Trávník na střeše', mesh: roofGrass, qa: roofGrass.verifyManifold(), attachedToRoof: true, submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: roofGrass.toPositionArray(mmPerM) }] };
    if (mound) parts.mound = { label: 'Boční zához zkosení (samostatný díl)', mesh: mound, qa: mound.verifyManifold(), submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: mound.toPositionArray(mmPerM) }] };
    if (sliceShellMb) Object.defineProperty(parts, 'sliceShell', { value: { mesh: sliceShellMb }, enumerable: false });
    if (embrCol) { const ep = embrCol.buildPart(); if (ep) parts.embrasures = ep; }
  }

  return { spec, parts };
}

export function renderLO37CPlanSVG(spec) {
  const W = 760, H = 470, s = 82, cx = W / 2 - 15, cyFront = 130;
  const map = (x, y) => [cx + x * s, cyFront - y * s];
  const { wBody, wInt, dTotal, dBody, dInt, tFront, tSide, tRear, tBevel, doorOuterW } = spec.dimsM;
  const { halfWBody, yFrontOut, yFrontIn, yRearIn, yRearBodyOut, yRearExtOut, isLeftEntr, doorCenterX, shaftWallT, entrEdgeX } = spec.coords;
  const { embrasure, periscopes } = spec;
  const el = [];
  el.push(`<rect width="${W}" height="${H}" fill="#12161c"/>`, `<rect width="${W}" height="${H}" fill="url(#grid-plan)"/>`);
  el.push(`<text x="18" y="24" fill="#e8e6e3" font-size="13" font-weight="600" font-family="Inter, sans-serif">PŮDORYS — ${spec.name}</text>`);
  el.push(`<text x="18" y="40" fill="#8f9aa8" font-size="10" font-family="JetBrains Mono, monospace">Měřítko 1:${spec.scaleDenom} · 1 m = ${spec.mmPerM.toFixed(2)} mm · Střecha: ${spec.isCorrugated ? 'obloukový vlnitý plech' : 'betonová deska 22 cm'} · [Denkschrift 1941]</text>`);
  el.push(`<text x="${cx}" y="62" text-anchor="middle" fill="#d97762" font-size="10.5" font-weight="600">▲ SMĚR PALBY (ČELNÍ STŘÍLNA 60°) ▲</text>`);

  // Main concrete body + open-top rear stairwell L-wing
  el.push(`<path d="${ptsToPath(spec.bodyOuterRing, map)} ${ptsToPath(spec.roomPolyCCW, map)}" fill="url(#hatch-plan)" fill-rule="evenodd" stroke="#d9a441" stroke-width="1.8"/>`);
  el.push(`<path d="${ptsToPath(spec.entrLWallCCW, map)}" fill="url(#hatch-plan)" stroke="#d9a441" stroke-width="1.6"/>`);
  el.push(`<path d="${ptsToPath(spec.roomPolyCCW, map)}" fill="#171c24" fill-opacity="0.78" stroke="#8a95a5" stroke-width="1.1"/>`);

  // Raised side entry sill + 4 fan-shaped winding steps in open stairwell (exact SSOT matching 3D & Denkschrift C1/C2!)
  const st = computeStairwellGeometry(spec, { forMesh: false });
  const [slL, slTop] = map(st.sillX0, yRearBodyOut);
  const [slR, slBot] = map(st.sillX1, st.yInnerN);
  el.push(`<rect x="${Math.min(slL, slR).toFixed(1)}" y="${slTop.toFixed(1)}" width="${Math.abs(slR - slL).toFixed(1)}" height="${(slBot - slTop).toFixed(1)}" fill="rgba(217,164,65,0.28)" stroke="#d9a441" stroke-width="1.1"/>`);

  // Step fills (progressive shading from highest wedge 0.82 m down to stairwell floor 0.40 m)
  const wedgeFills = ['rgba(217,164,65,0.20)', 'rgba(217,164,65,0.13)', 'rgba(217,164,65,0.07)', '#171c24'];
  for (const w of st.wedges) {
    if (w.poly.length < 3) continue;
    el.push(`<path d="${ptsToPath(ensureCCW(w.poly), map)}" fill="${wedgeFills[w.idx] || '#171c24'}" stroke="none"/>`);
  }
  // Stairwell recess outline + 3 radial step riser edges radiating from inner sill corner (pivot)
  const [rcL, rcTop] = map(st.xInnerL, yRearBodyOut);
  const [rcR, rcBot] = map(st.xInnerR, st.yInnerN);
  el.push(`<rect x="${Math.min(rcL, rcR).toFixed(1)}" y="${rcTop.toFixed(1)}" width="${Math.abs(rcR - rcL).toFixed(1)}" height="${(rcBot - rcTop).toFixed(1)}" fill="none" stroke="#8a95a5" stroke-width="0.9"/>`);
  for (const r of st.riserRays) {
    const [rx0, ry0] = map(r.p0[0], r.p0[1]);
    const [rx1, ry1] = map(r.p1[0], r.p1[1]);
    el.push(`<line class="stair-riser" x1="${rx0.toFixed(1)}" y1="${ry0.toFixed(1)}" x2="${rx1.toFixed(1)}" y2="${ry1.toFixed(1)}" stroke="#d9a441" stroke-width="1.2"/>`);
  }
  // Walking line (výstupní čára) curving 90° from side entry sill down through the 4 winding steps into chamber
  const rWalk = 0.28;
  const walkA0 = isLeftEntr ? -Math.PI / 2 : -Math.PI / 2;
  const walkA1 = isLeftEntr ? -Math.PI : 0;
  const [wkX0, wkY0] = map(st.pivotX + rWalk * Math.cos(walkA0), st.pivotY + rWalk * Math.sin(walkA0));
  const [wkX1, wkY1] = map(st.pivotX + rWalk * Math.cos(walkA1), st.pivotY + rWalk * Math.sin(walkA1));
  const [wkEntryX, wkEntryY] = map(isLeftEntr ? (st.sillX1 + 0.08) : (st.sillX0 - 0.08), st.pivotY - rWalk);
  const sweepFlag = isLeftEntr ? 1 : 0; // SVG Y-down: C1 goes down-left-up (CW in screen = sweep 1), C2 goes down-right-up (CCW in screen = sweep 0)
  const rWalkPx = rWalk * s;
  el.push(`<path d="M ${wkEntryX.toFixed(1)},${wkEntryY.toFixed(1)} L ${wkX0.toFixed(1)},${wkY0.toFixed(1)} A ${rWalkPx.toFixed(1)},${rWalkPx.toFixed(1)} 0 0,${sweepFlag} ${wkX1.toFixed(1)},${wkY1.toFixed(1)} L ${wkX1.toFixed(1)},${(wkY1 - 12).toFixed(1)}" fill="none" stroke="#8a95a5" stroke-width="0.9" stroke-dasharray="2.5,2"/>`);
  // Small arrowhead pointing north (+Y, up in SVG) into the firing chamber
  el.push(`<polygon points="${wkX1.toFixed(1)},${(wkY1 - 16).toFixed(1)} ${(wkX1 - 3.2).toFixed(1)},${(wkY1 - 9.5).toFixed(1)} ${(wkX1 + 3.2).toFixed(1)},${(wkY1 - 9.5).toFixed(1)}" fill="#8a95a5"/>`);

  const [stLblX, stLblY] = map((st.xInnerL + st.xInnerR) / 2, yRearExtOut - 0.18);
  el.push(`<text x="${stLblX.toFixed(1)}" y="${stLblY.toFixed(1)}" text-anchor="middle" fill="#d9a441" font-size="8.5" font-family="JetBrains Mono, monospace">otevřený vstup · 4 vějíř. schody</text>`);

  // Frontal 60° firing cone & stepped embrasure
  const [ex, eyOut] = map(embrasure.x, yFrontOut);
  const [, eyIn] = map(embrasure.x, yFrontIn);
  el.push(`<rect x="${(ex - embrasure.concreteOuterW * s / 2).toFixed(1)}" y="${eyOut.toFixed(1)}" width="${(embrasure.concreteOuterW * s).toFixed(1)}" height="${(eyIn - eyOut).toFixed(1)}" fill="#12161c" stroke="#6b9ac4" stroke-width="1.2"/>`);
  const coneLen = 1.15 * s;
  const x1 = ex - coneLen * Math.sin(Math.PI / 6), y1 = eyOut - coneLen * Math.cos(Math.PI / 6);
  const x2 = ex + coneLen * Math.sin(Math.PI / 6), y2 = y1;
  el.push(`<path d="M ${ex.toFixed(1)},${eyOut.toFixed(1)} L ${x1.toFixed(1)},${y1.toFixed(1)} A ${coneLen.toFixed(1)},${coneLen.toFixed(1)} 0 0,1 ${x2.toFixed(1)},${y2.toFixed(1)} Z" fill="rgba(107,154,196,0.10)" stroke="#6b9ac4" stroke-width="1" stroke-dasharray="4,3"/>`);
  el.push(`<text x="${ex.toFixed(1)}" y="${(y1 - 6).toFixed(1)}" text-anchor="middle" fill="#6b9ac4" font-size="9.5" font-family="JetBrains Mono, monospace">60°</text>`);

  // Open rear passage (no door!)
  const [dL, dTop] = map(doorCenterX - doorOuterW / 2, yRearIn);
  const [dR, dBot] = map(doorCenterX + doorOuterW / 2, yRearBodyOut);
  el.push(`<rect x="${dL.toFixed(1)}" y="${dTop.toFixed(1)}" width="${(dR - dL).toFixed(1)}" height="${(dBot - dTop).toFixed(1)}" fill="#171c24" stroke="#8a95a5" stroke-width="1" stroke-dasharray="3,2"/>`);

  // Optional periscope (only on 1938 concrete-slab variant!)
  if (spec.opts.details.periscopes && periscopes.length) {
    for (const p of periscopes) {
      const [px, py] = map(p.x, p.y);
      el.push(`<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="5" fill="none" stroke="#d9a441" stroke-width="1.2" stroke-dasharray="2,2"/>`);
      el.push(`<text x="${px.toFixed(1)}" y="${(py - 8).toFixed(1)}" text-anchor="middle" fill="#d9a441" font-size="8" font-family="JetBrains Mono, monospace">R246</text>`);
    }
  }

  // Dimensions
  const [bL, yTop] = map(-halfWBody, yFrontOut);
  const [bR, yBotBody] = map(+halfWBody, yRearBodyOut);
  const [, yBotExt] = map(0, yRearExtOut);
  el.push(dimLineH(bL, bR, yBotExt + 32, `šířka ${fmtDual(wBody, spec)} (interiér ${fmtM(wInt)} m)`, yBotExt));
  el.push(dimLineV(bR + 28, yTop, yBotBody, `tělo ${fmtM(dBody)} m`, bR, '#6b9ac4'));
  el.push(dimLineV(bR + 60, yTop, yBotExt, fmtDual(dTotal, spec), bR, '#d9a441'));
  el.push(`<text x="18" y="${H - 14}" fill="#8f9aa8" font-size="9.5" font-family="Inter, sans-serif">Stěny: čelo ${fmtM(tFront)} · zkosení ${fmtM(tBevel)} · boky/týl ${fmtM(tSide)} m · bez pancéřových dveří a ventilace · 1× LK vz. 26</text>`);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Půdorys ${spec.name}">${svgDefs('plan')}${el.join('\n')}</svg>`;
}

export function renderLO37CSection1SVG(spec) {
  const W = 760, H = 390, s = 68, cx = W / 2 - 15, yGround = 304;
  const map = (x, z) => [cx + x * s, yGround - z * s];
  const { wBody, wInt, hFloor, hInt, hRoof, hKorpus, hTotal, rRoof } = spec.dimsM;
  const halfW = wBody / 2, halfWIn = wInt / 2;
  const el = [];
  el.push(`<rect width="${W}" height="${H}" fill="#12161c"/>`, `<rect width="${W}" height="${H}" fill="url(#grid-sec1)"/>`);
  el.push(`<text x="18" y="24" fill="#e8e6e3" font-size="13" font-weight="600" font-family="Inter, sans-serif">PODÉLNÝ ŘEZ I–I' — ${spec.name}</text>`);
  el.push(`<text x="18" y="40" fill="#8f9aa8" font-size="10" font-family="JetBrains Mono, monospace">Světlá výška ${fmtM(hInt)} m · Podlaha ${fmtM(hFloor)} m · Střecha: ${spec.isCorrugated ? 'obloukový vlnitý plech' : `betonová deska ${fmtM(hRoof)} m`}</text>`);
  el.push(`<line x1="20" y1="${yGround}" x2="${W - 20}" y2="${yGround}" stroke="#4e5968" stroke-width="1" stroke-dasharray="6,3"/>`);

  const [bL, yTop] = map(-halfW, hTotal), [bR, yBot] = map(+halfW, 0), [, yKorp] = map(0, hKorpus);
  if (spec.isCorrugated) {
    // Vertical concrete walls + arched corrugated steel sheet crest
    el.push(`<rect x="${bL.toFixed(1)}" y="${yKorp.toFixed(1)}" width="${(bR - bL).toFixed(1)}" height="${(yBot - yKorp).toFixed(1)}" fill="url(#hatch-sec1)" stroke="#d9a441" stroke-width="1.8"/>`);
    const [ohL, yArchTop] = map(-halfW - 0.08, hTotal);
    const [ohR, yArchBot] = map(+halfW + 0.08, hTotal - 0.09);
    el.push(`<rect x="${bL.toFixed(1)}" y="${yArchBot.toFixed(1)}" width="${(bR - bL).toFixed(1)}" height="${(yKorp - yArchBot).toFixed(1)}" fill="url(#hatch-sec1)" stroke="#8a95a5" stroke-width="1"/>`);
    el.push(`<rect x="${ohL.toFixed(1)}" y="${yArchTop.toFixed(1)}" width="${(ohR - ohL).toFixed(1)}" height="${(yArchBot - yArchTop).toFixed(1)}" fill="#434b54" stroke="#b8c4d0" stroke-width="1.5"/>`);
  } else {
    const [, yFil] = map(0, hTotal - rRoof);
    const rPx = rRoof * s;
    const bodyPath = `M ${bL.toFixed(1)},${yBot.toFixed(1)} L ${bL.toFixed(1)},${yFil.toFixed(1)} A ${rPx.toFixed(1)},${rPx.toFixed(1)} 0 0,1 ${(bL + rPx).toFixed(1)},${yTop.toFixed(1)} L ${(bR - rPx).toFixed(1)},${yTop.toFixed(1)} A ${rPx.toFixed(1)},${rPx.toFixed(1)} 0 0,1 ${bR.toFixed(1)},${yFil.toFixed(1)} L ${bR.toFixed(1)},${yBot.toFixed(1)} Z`;
    el.push(`<path d="${bodyPath}" fill="url(#hatch-sec1)" stroke="#d9a441" stroke-width="1.8"/>`);
  }
  const [iL, yCeil] = map(-halfWIn, hKorpus), [iR, yFl] = map(+halfWIn, hFloor);
  el.push(`<rect x="${iL.toFixed(1)}" y="${yCeil.toFixed(1)}" width="${(iR - iL).toFixed(1)}" height="${(yFl - yCeil).toFixed(1)}" fill="#141920" stroke="#8a95a5" stroke-width="1.1"/>`);
  // Background elevation of open rear doorway (no lintel, full height hFloor..hKorpus) & descending winding steps visible behind it
  {
    const { doorOuterW, entrSillH } = spec.dimsM;
    const { doorCenterX, isLeftEntr } = spec.coords;
    const st = computeStairwellGeometry(spec, { forMesh: false });
    const [dL, yDTop] = map(doorCenterX - doorOuterW / 2, hKorpus);
    const [dR, yDBot] = map(doorCenterX + doorOuterW / 2, hFloor);
    el.push(`<rect x="${dL.toFixed(1)}" y="${yDTop.toFixed(1)}" width="${(dR - dL).toFixed(1)}" height="${(yDBot - yDTop).toFixed(1)}" fill="rgba(26,34,46,0.55)" stroke="#8a95a5" stroke-width="0.9" stroke-dasharray="3,2"/>`);
    // Stair elevation at mid-depth of stairwell (dy = 0.25 m south of rear wall): sill -> 3 steps -> floor
    const dyMid = 0.25;
    const dir = isLeftEntr ? -1 : +1;
    const xClampL = doorCenterX - doorOuterW / 2;
    const xClampR = doorCenterX + doorOuterW / 2;
    const clampX = (x) => Math.max(xClampL, Math.min(xClampR, x));
    const bands = [
      { x0: clampX(st.sillX0), x1: clampX(st.sillX1), z: entrSillH, fill: 'rgba(217,164,65,0.22)' },
      { x0: clampX(st.pivotX), x1: clampX(st.pivotX + dir * dyMid * Math.tan(st.dA)), z: st.wedges[0].zTop, fill: 'rgba(217,164,65,0.18)' },
      { x0: clampX(st.pivotX + dir * dyMid * Math.tan(st.dA)), x1: clampX(st.pivotX + dir * dyMid * Math.tan(2 * st.dA)), z: st.wedges[1].zTop, fill: 'rgba(217,164,65,0.13)' },
      { x0: clampX(st.pivotX + dir * dyMid * Math.tan(2 * st.dA)), x1: isLeftEntr ? xClampL : xClampR, z: st.wedges[2].zTop, fill: 'rgba(217,164,65,0.08)' },
    ];
    for (const b of bands) {
      const xMinB = Math.min(b.x0, b.x1), xMaxB = Math.max(b.x0, b.x1);
      if (xMaxB - xMinB < 0.01) continue;
      const [bx0, byTop] = map(xMinB, b.z);
      const [bx1] = map(xMaxB, hFloor);
      el.push(`<rect x="${bx0.toFixed(1)}" y="${byTop.toFixed(1)}" width="${(bx1 - bx0).toFixed(1)}" height="${(yDBot - byTop).toFixed(1)}" fill="${b.fill}" stroke="#d9a441" stroke-width="0.85"/>`);
    }
    el.push(`<text x="${((dL + dR) / 2).toFixed(1)}" y="${(yDTop + 13).toFixed(1)}" text-anchor="middle" fill="#8f9aa8" font-size="7.5" font-family="JetBrains Mono, monospace">vchod</text>`);
  }
  if (spec.opts.mode === 'interior') el.push(`<line x1="${(bL - 10).toFixed(1)}" y1="${yCeil.toFixed(1)}" x2="${(bR + 10).toFixed(1)}" y2="${yCeil.toFixed(1)}" stroke="#e07a5f" stroke-width="1.2" stroke-dasharray="6,3"/>`);
  el.push(dimLineV(bR + 24, yFl, yBot, fmtM(hFloor), bR, '#9aa5b4'));
  el.push(dimLineV(bR + 24, yCeil, yFl, fmtM(hInt), bR, '#9aa5b4'));
  el.push(dimLineV(bR + 24, yTop, yCeil, fmtM(hRoof), bR, '#9aa5b4'));
  el.push(dimLineV(bR + 58, yTop, yBot, fmtDual(hTotal, spec), bR, '#d9a441'));
  el.push(dimLineH(bL, bR, yGround + 28, `šířka těla ${fmtDual(wBody, spec)}`, yGround));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Řez I-I' ${spec.name}">${svgDefs('sec1')}${el.join('\n')}</svg>`;
}

export function renderLO37CSection2SVG(spec) {
  const W = 760, H = 390, s = 68, xFront = 220, yGround = 304;
  const map = (yModel, z) => [xFront + (-yModel) * s, yGround - z * s];
  const { dTotal, dBody, hFloor, hRoof, hKorpus, hTotal, rRoof, archRise, corWaves, corAmp, corThick, doorOuterH, doorOuterSillZ, entrSillH } = spec.dimsM;
  const { yFrontOut, yFrontIn, yRearIn, yRearBodyOut, yRearExtOut, shaftWallT } = spec.coords;
  const el = [];
  el.push(`<rect width="${W}" height="${H}" fill="#12161c"/>`, `<rect width="${W}" height="${H}" fill="url(#grid-sec2)"/>`);
  el.push(`<text x="18" y="24" fill="#e8e6e3" font-size="13" font-weight="600" font-family="Inter, sans-serif">PŘÍČNÝ ŘEZ II–II' — ${spec.name}</text>`);
  el.push(`<text x="18" y="40" fill="#8f9aa8" font-size="10" font-family="JetBrains Mono, monospace">Čelní střílna LK vz. 26 → střelecká místnost → otevřená vstupní šachta se 4 schody (${spec.isCorrugated ? 'vlnitý plech' : 'beton 22 cm'})</text>`);
  el.push(`<line x1="20" y1="${yGround}" x2="${W - 20}" y2="${yGround}" stroke="#4e5968" stroke-width="1" stroke-dasharray="6,3"/>`);

  const [xRearBody, yTop] = map(yRearBodyOut, hTotal);
  const [xRearExt] = map(yRearExtOut, 0);
  const [, yKorp] = map(0, hKorpus), [, yFl] = map(0, hFloor);

  if (spec.isCorrugated) {
    // Concrete vertical chamber walls + concrete arch gable + wavy arched corrugated sheet!
    el.push(`<rect x="${xFront.toFixed(1)}" y="${yKorp.toFixed(1)}" width="${(xRearBody - xFront).toFixed(1)}" height="${(yGround - yKorp).toFixed(1)}" fill="url(#hatch-sec2)" stroke="#d9a441" stroke-width="1.8"/>`);
    const y0 = yRearBodyOut - 0.04, y1 = yFrontOut + 0.08;
    const waveTop = [], waveBot = [];
    for (let i = 0; i <= 56; i++) {
      const f = i / 56;
      const ym = y1 - f * (y1 - y0);
      const zA = hKorpus + archRise * 4 * f * (1 - f) + corAmp * (0.5 - 0.5 * Math.cos(2 * Math.PI * corWaves * f));
      const [pxT, pyT] = map(ym, zA + corThick);
      const [pxB, pyB] = map(ym, zA);
      waveTop.push(`${pxT.toFixed(1)},${pyT.toFixed(1)}`);
      waveBot.unshift(`${pxB.toFixed(1)},${pyB.toFixed(1)}`);
    }
    el.push(`<polygon points="${waveTop.join(' ')} ${waveBot.join(' ')}" fill="#434b54" stroke="#b8c4d0" stroke-width="1.3"/>`);
  } else {
    const [, yFil] = map(0, hTotal - rRoof);
    const rPx = rRoof * s;
    const bodyPath = `M ${xFront.toFixed(1)},${yGround.toFixed(1)} L ${xFront.toFixed(1)},${yFil.toFixed(1)} A ${rPx.toFixed(1)},${rPx.toFixed(1)} 0 0,1 ${(xFront + rPx).toFixed(1)},${yTop.toFixed(1)} L ${(xRearBody - rPx).toFixed(1)},${yTop.toFixed(1)} A ${rPx.toFixed(1)},${rPx.toFixed(1)} 0 0,1 ${xRearBody.toFixed(1)},${yFil.toFixed(1)} L ${xRearBody.toFixed(1)},${yGround.toFixed(1)} Z`;
    el.push(`<path d="${bodyPath}" fill="url(#hatch-sec2)" stroke="#d9a441" stroke-width="1.8"/>`);
  }

  // Open-top rear stairwell: continuous floor slab (0..hFloor), rear splinter shield wall,
  // raised side entry threshold sill (0.96 m in background elevation), and 4 descending winding steps!
  const st = computeStairwellGeometry(spec, { forMesh: false });
  const [xShaftIn] = map(st.yInnerN, 0);
  const [, ySill] = map(0, entrSillH);
  // Open stairwell cavity + background elevation of the raised side entry sill (entrSillH = 0.96 m)
  el.push(`<rect x="${xRearBody.toFixed(1)}" y="${yKorp.toFixed(1)}" width="${(xShaftIn - xRearBody).toFixed(1)}" height="${(yFl - yKorp).toFixed(1)}" fill="rgba(20,25,32,0.45)" stroke="none"/>`);
  el.push(`<rect x="${xRearBody.toFixed(1)}" y="${ySill.toFixed(1)}" width="${(xShaftIn - xRearBody).toFixed(1)}" height="${(yFl - ySill).toFixed(1)}" fill="rgba(217,164,65,0.11)" stroke="#d9a441" stroke-width="0.9" stroke-dasharray="3,2"/>`);
  // Stairwell base slab (0 .. hFloor), continuous with firing chamber floor slab
  el.push(`<rect x="${xRearBody.toFixed(1)}" y="${yFl.toFixed(1)}" width="${(xShaftIn - xRearBody).toFixed(1)}" height="${(yGround - yFl).toFixed(1)}" fill="url(#hatch-sec2)" stroke="#d9a441" stroke-width="1.3"/>`);
  // True stepped profile of the winding concrete wedges cut along x = pivotX ± 0.16 m (inside doorway):
  // Floor (0.40) -> step 3 (0.54) -> step 2 (0.68) -> step 1 (0.82) up to rear shield wall (and sill 0.96 behind)
  const dxCut = 0.16;
  const yRiser3 = Math.max(st.yInnerN, yRearBodyOut - dxCut * Math.tan(st.dA));     // 0.40 -> 0.54
  const yRiser2 = Math.max(st.yInnerN, yRearBodyOut - dxCut * Math.tan(2 * st.dA)); // 0.54 -> 0.68
  const yRiser1 = Math.max(st.yInnerN, yRearBodyOut - dxCut * Math.tan(3 * st.dA)); // 0.68 -> 0.82
  const [xSt3, ySt3] = map(yRiser3, st.wedges[2].zTop);
  const [xSt2, ySt2] = map(yRiser2, st.wedges[1].zTop);
  const [xSt1, ySt1] = map(yRiser1, st.wedges[0].zTop);
  const stairProfilePts = [
    `${xRearBody.toFixed(1)},${yFl.toFixed(1)}`,
    `${xSt3.toFixed(1)},${yFl.toFixed(1)}`,
    `${xSt3.toFixed(1)},${ySt3.toFixed(1)}`,
    `${xSt2.toFixed(1)},${ySt3.toFixed(1)}`,
    `${xSt2.toFixed(1)},${ySt2.toFixed(1)}`,
    `${xSt1.toFixed(1)},${ySt2.toFixed(1)}`,
    `${xSt1.toFixed(1)},${ySt1.toFixed(1)}`,
    `${xShaftIn.toFixed(1)},${ySt1.toFixed(1)}`,
    `${xShaftIn.toFixed(1)},${yFl.toFixed(1)}`,
  ].join(' ');
  el.push(`<polygon points="${stairProfilePts}" fill="url(#hatch-sec2)" stroke="#d9a441" stroke-width="1.3"/>`);
  el.push(`<rect x="${xShaftIn.toFixed(1)}" y="${yKorp.toFixed(1)}" width="${(xRearExt - xShaftIn).toFixed(1)}" height="${(yGround - yKorp).toFixed(1)}" fill="url(#hatch-sec2)" stroke="#d9a441" stroke-width="1.5"/>`);
  el.push(`<text x="${((xRearBody + xShaftIn) / 2).toFixed(1)}" y="${(yKorp + 16).toFixed(1)}" text-anchor="middle" fill="#d9a441" font-size="8" font-family="JetBrains Mono, monospace">otevřený vstup</text>`);
  el.push(`<text x="${((xRearBody + xShaftIn) / 2).toFixed(1)}" y="${(ySill - 5).toFixed(1)}" text-anchor="middle" fill="#8f9aa8" font-size="7.2" font-family="JetBrains Mono, monospace">práh ${fmtM(entrSillH)}</text>`);

  const [xFIn] = map(yFrontIn, 0), [xRIn] = map(yRearIn, 0);
  el.push(`<rect x="${xFIn.toFixed(1)}" y="${yKorp.toFixed(1)}" width="${(xRIn - xFIn).toFixed(1)}" height="${(yFl - yKorp).toFixed(1)}" fill="#141920" stroke="#8a95a5" stroke-width="1.1"/>`);
  // Embrasure cutout in front wall
  const [, yE1] = map(0, spec.embrasure.z + spec.embrasure.concreteOuterH / 2);
  const [, yE2] = map(0, spec.embrasure.z - spec.embrasure.concreteOuterH / 2);
  el.push(`<rect x="${xFront.toFixed(1)}" y="${yE1.toFixed(1)}" width="${(xFIn - xFront).toFixed(1)}" height="${(yE2 - yE1).toFixed(1)}" fill="#141920" stroke="#6b9ac4" stroke-width="1.2"/>`);
  // Open rear passage cutout (flush with floor, NO lintel — open all the way to hKorpus, matching 3D!)
  const [, yD1] = map(0, hKorpus), [, yD2] = map(0, doorOuterSillZ);
  el.push(`<rect x="${xRIn.toFixed(1)}" y="${yD1.toFixed(1)}" width="${(xRearBody - xRIn).toFixed(1)}" height="${(yD2 - yD1).toFixed(1)}" fill="#141920" stroke="#e8e6e3" stroke-width="1.1"/>`);

  el.push(dimLineH(xFront, xRearBody, yGround + 24, `tělo ${fmtM(dBody)} m`, yGround, '#6b9ac4'));
  el.push(dimLineH(xFront, xRearExt, yGround + 52, `celková hloubka ${fmtDual(dTotal, spec)}`, yGround, '#d9a441'));
  el.push(dimLineV(xRearExt + 28, yTop, yGround, fmtDual(hTotal, spec), xRearBody, '#d9a441'));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Řez II-II' ${spec.name}">${svgDefs('sec2')}${el.join('\n')}</svg>`;
}
