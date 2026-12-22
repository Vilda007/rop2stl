// lo37-b.js — Parametric SSOT + Watertight 3D Builder + CAD SVG Blueprints for LO vz. 37 typ B (B1/B2 · B-80/90/100 · N/Z).
// Primary source: Denkschrift OKH 1941 (data/sources/plany/lo37-typ-b.jpg).
//   - 1 flanking embrasure (protected by concrete ear) + 1 direct frontal embrasure (angle between axes: 80°, 90°, 100°).
//   - B2 = flanking embrasure & ear on LEFT (-X), direct frontal embrasure on RIGHT (+X).
//   - B1 = exact X-mirror: flanking embrasure & ear on RIGHT (+X), direct frontal embrasure on LEFT (-X).

import { MeshBuilder, ensureCCW, ensureCW, addLegoFloorTop } from '../geometry/polygon-ops.js?v=LATEST';
import {
  MATERIAL_COLORS, mergeAll, findSegmentContaining, openingRingOnSegment, centeredRectRing,
  roundPolygonCorners, addSteppedEmbrasureInsert, addRoundedRoofLoft, addRoofGrassCap,
  periscopeCutouts, computeRoofLegoStuds, addKorpusTopRimWithJoints, addRoofBottomWithJoints,
  computeDoorHingeMetrics, addRobustDoorHingeMount, buildGenericArticulatedDoors,
  addPeriscopesGeneric, addGunTableAndMG, addSoldier1938, addGenericBottomStamp,
  fmtM, fmtDual, ptsToPath, svgDefs, dimLineH, dimLineV,
} from '../mesh/lo-shared.js?v=LATEST';
import { isSeparateEmbrasuresScaleAllowed, EmbrasurePlateCollector } from '../mesh/separate-embrasures.js?v=LATEST';

export const LO37_B_SWITCHERS = [
  {
    key: 'side',
    label: 'Strana boční střílny',
    options: [
      { value: 'B1', label: 'B1 (boční vpravo · čelní vlevo)' },
      { value: 'B2', label: 'B2 (boční vlevo · čelní vpravo)' },
    ],
  },
  {
    key: 'bAngle',
    label: 'Úhel střílen',
    numeric: true,
    options: [
      { value: 80, label: 'B-80 (80°)' },
      { value: 90, label: 'B-90 (90°)' },
      { value: 100, label: 'B-100 (100°)' },
    ],
  },
  {
    key: 'provedeni',
    label: 'Odolnost',
    options: [
      { value: 'N', label: 'Normální (N)' },
      { value: 'Z', label: 'Zesílený (Z)' },
    ],
  },
  {
    key: 'rokVystavby',
    label: 'Rok výstavby',
    options: [
      { value: '1937', label: '1937 (výdechy výše — 1,76 m)' },
      { value: '1938', label: '1938 (výdechy níže — 1,35 m)' },
    ],
  },
];

export function computeLO37BSpec(userOpts = {}) {
  const side = userOpts.side === 'B2' ? 'B2' : 'B1';
  const dirSign = side === 'B1' ? -1 : +1; // B2: flanking -X / direct +X; B1: flanking +X / direct -X (vestibul se NEZRCADLÍ!)
  const mirrored = false;
  const bAngle = [80, 90, 100].includes(Number(userOpts.bAngle)) ? Number(userOpts.bAngle) : 90;
  const isZ = userOpts.provedeni === 'Z';
  const rokVystavby = userOpts.rokVystavby === '1938' ? '1938' : '1937';
  const scaleDenom = Math.max(5, Math.min(1000, Number(userOpts.scaleDenom) || 48));
  const mmPerM = 1000 / scaleDenom;
  const mode = userOpts.mode === 'exterior' ? 'exterior' : 'interior';
  const details = {
    embrasureSteps: true,
    periscopes: true,
    roofCurb: true,
    roofPins: true,
    grenadeChute: true,
    grassMound: false,
    earthMound: false,
    separateEmbrasures: false,
    ...(userOpts.details || {}),
  };
  const equipment = {
    tables: true,
    ventilator: true,
    lining: false,
    crates: false,
    crew: false,
    ...(userOpts.equipment || {}),
  };
  if (userOpts.lego) for (const k of Object.keys(equipment)) equipment[k] = false; // LEGO studs: vybavení na podlaze kolizní

  // Exact Denkschrift 1941 dimensions (lo37-typ-b.jpg)
  const tFront = isZ ? 1.15 : 0.80;      // ear / flanking side front thickness
  const tFrontDir = isZ ? 0.85 : 0.60;   // thinner recessed front wall at direct-fire embrasure!
  const tFlankSide = isZ ? 0.95 : 0.80;  // [SÍLY ZDÍ dle plánu B1-100] ušní stěna (křídlo) měřena ~0,79 m
  const tDirectSide = isZ ? 1.00 : 0.80; // thick side wall next to direct-fire embrasure (0.80 in Denkschrift!)
  const tRear = isZ ? 0.80 : 0.50;
  const dInt = 2.15;                     // [HLOUBKA dle plánu B1-100] 80+215+50=345 cm platí i pro B-100 (770×345!)
  const dTotal = tFront + dInt + tRear;
  const hFloor = 0.50, hInt = 2.00, hRoof = isZ ? 1.00 : 0.60;
  const hKorpus = hFloor + hInt;         // 2.50 m
  const hTotal = hKorpus + hRoof;        // 3.10 / 3.50 m
  const rRoof = isZ ? 0.50 : 0.36;

  // [ŠÍRKY + UCHO dle plánu B1-100] Celkové šířky kanonické (730/760/770 z přehledů B/B1); křídlo = kolmá stěna
  // o síle tFlankSide na linii špičky ucha — žádný vysazený nub/earProj! Bojovna zasahuje až k ušní stěně
  // (měřeno: vnitřní líc bojovny u ucha ≈ +3,06 m; celková 770×345 cm, střední řez ve výši střílen).
  const wEars = bAngle === 80 ? 7.30 : (bAngle === 100 ? 7.70 : 7.60);
  const xIntR = +2.30;
  const xDirectOut = xIntR + tDirectSide;
  const xEarTip = xDirectOut - wEars;      // linie ucha = vnejšší bod objektu
  const xFlankOut = xEarTip;               // ušní stěna je kolmá, vnejší líc = špička ucha
  const xIntL = xEarTip + tFlankSide;      // vnitřní líc bojovny k uchu (měř. +3,06 m)
  const wInt = xIntR - xIntL;              // vnitřní šířka ≈ 6,0-6,1 m dle plánu
  const wBody = xDirectOut - xFlankOut;

  const yFrontOut = 0.00;
  const yFrontIn = -tFront;
  const yFrontDirOut = yFrontIn + tFrontDir; // -0.20 N / -0.30 Z — ustoupené tenčí čelo u čelní střílny [ŘOP 37 B-80/90/100]
  const xFrontStep = -1.15;  // [A] tenké čelo sahá dle plánu až ≈ +0,40 m od osy — plynulé rozšíření odskoku
  const yRearIn = yFrontIn - dInt;
  const yRearOut = yRearIn - tRear;
  const yVestFront = yRearIn + 0.70;
  const yBaffleFront = yVestFront + 0.45;
  // [B] chamfer (zkosený roh sloupku, značka '40' na výkresu): 40×40 cm, 45°
  const kPierChamfer = 0.40;
  // Issue #30 [B] — korekce Vildy (22.12 13:30): chamfer (značka '40' u pilíře na výkresu) je NA SLOUPKU
  // NA OPAČNÉ STRANĚ OD VCHODU (pilíř mezi bojovnou a čelní střílnou), ne na dveřním sloupku u vchodu,
  // jak implementoval c793089 na xPierR/yVestFront. Vchod se v obou variantách nakláání k přímé střelbě
  // (nezrcadluje se), proto je protější sloupek vždy na ušní straně — stejným nemirrovaným výrazem v obou
  // větvích (mx() zajistí zrcadlení). Chamfer 40×40 cm, 45°.

  // Issue #30 [A]: skokové zesílení čelní stěny od odskoku čelní střílny k uchu je dle výkresu B₂-90
  // (docs/plany/rop36-37-vykresy/54df25d9-*.jpg, měřeno pixel-analýzou na skenu 96a9010c-*.jpg)
  // plynulý klín — venkovní líc: běh klínu ~105 cm dle výkresu (sklon dle výkresu ~22°; v modelu
  // stoupá venkovní líc z 0,60 na 0,80 m N / 0,85 na 1,15 m Z → 10,8° N / 16° Z dle kánonických tlouštěk).
  const kWedgeRunOut = 1.05;
  // Issue #30 [A2]: vnitřní líc do bojovny zkosen plynule: 21,5°, běh 1,15 m, zesílení 45 cm
  // (na výkresu vnitřní líc −0,74 → −1,19 m; v modelu z yFrontIn (=0,80 N / 1,15 Z) 45 cm hlouběji k uchu).
  const kWedgeRunIn = 1.15;
  const kWedgeDepthIn = 0.45;
  // Flanking wing slant angle relative to horizontal (-10° for B-100, 0° for B-90, +10° for B-80)
  const betaDeg = 90 - bAngle; // +10° (B-80 forward), 0° (B-90), -10° (B-100 rearward)
  const betaRad = (betaDeg * Math.PI) / 180;
  const flankNormal = [-Math.cos(betaRad), Math.sin(betaRad)]; // outward firing dir of flanking embrasure!
  const yEarTipShift = 0; // [UCHO dle plánu B1-100] ušní čelo je ploché (kEarJut) — křídlo je kolmá stěna

  // Outer perimeter polygon: B2 (ear on LEFT -X, direct-fire on RIGHT +X) / B1 (ear on RIGHT +X, direct-fire on LEFT -X).
  // Entrance vestibule stays UN-MIRRORED in both B1 and B2 per archival plan lo37-typ-b.jpg!
  const xMid = (xEarTip + xDirectOut) / 2;
  const sx = (x) => x - xMid;
  const mx = (x) => dirSign * sx(x);

  const earBackY = yFrontIn - 0.12 + yEarTipShift;
  const yFlankRearCorner = yRearIn + 0.35;
  const kEarJut = 0.25;  // [UCHO] výčnělek ušního čela před osu fronty (měřeno ≈ 0,20–0,30 m na plánu B1-100)
  const rawOuterBase = [
    [mx(xDirectOut) - dirSign * 1.84, yRearOut], // tynlní stěna vedle vstupní chodbiček až k kosému rohu (plán B1-100: měř. −2,01 m v ose — zelená x−3,7..−1,7); było 0,90 → 1,84 (posun kosé stěny o 94 cm ke vchodu!)
    [mx(xDirectOut), yRearIn + 0.30],
    [mx(xDirectOut), yFrontDirOut],
    [mx(xFrontStep), yFrontDirOut],
    [mx(xFrontStep - kWedgeRunOut), yFrontOut + kEarJut], // [A] klín čela: stoupá do výčnělku ucha (měř. ~20°)
    [mx(xEarTip), yFrontOut + kEarJut], // [C] ušní čelo: plochá hranа +0,25 — oblouk krídla r=0,50
    [mx(xEarTip), yRearOut],            // křídlo: kolmá stěna v linii ucha až k týlní stěně (plán B1-100!)
  ];
  const baseOuterRadii = [0.22, 0.25, 0.28, 0.06, 0.06, 0.50, 0.50];
  const rawOuterB2 = dirSign > 0 ? rawOuterBase : [...rawOuterBase].reverse();
  const outerRadii = dirSign > 0 ? baseOuterRadii : [...baseOuterRadii].reverse();
  const outerRingB2 = roundPolygonCorners(rawOuterB2, outerRadii, 4);

  const rawBodyBase = [
    [mx(xDirectOut) - dirSign * 1.84, yRearOut], // kosý roh trávníkového obrysu zrcadlené s outer (plán B1-100)
    [mx(xDirectOut), yRearIn + 0.30],
    [mx(xDirectOut), yFrontDirOut],
    [mx(xFrontStep), yFrontDirOut],
    [mx(xFrontStep - kWedgeRunOut), yFrontOut + kEarJut],
    [mx(xEarTip), yFrontOut + kEarJut],
    [mx(xEarTip), yRearOut],
  ];
  const baseBodyRadii = [0.22, 0.25, 0.28, 0.06, 0.06, 0.50, 0.50];
  const rawBodyGrassB2 = dirSign > 0 ? rawBodyBase : [...rawBodyBase].reverse();
  const bodyGrassRadii = dirSign > 0 ? baseBodyRadii : [...baseBodyRadii].reverse();

  // Room interior polygon (CCW) around UN-MIRRORED central vestibule U-block (R239 ALWAYS on RIGHT +X)!
  const vestHalfW = 0.38;
  const pierHalfW = 0.80;
  const xEntrCenter = dirSign > 0 ? sx(-0.35) : (-sx(-0.10));
  const xVestL = xEntrCenter - vestHalfW, xVestR = xEntrCenter + vestHalfW;
  const xPierL = xEntrCenter - pierHalfW, xPierR = xEntrCenter + pierHalfW;
  const xR239 = xVestR + 0.22;

  const roomRearSpan = dirSign > 0
    ? [
        [mx(xIntR - 0.55), yRearIn],
        [mx(xIntR), yRearIn + 0.55],
        [mx(xIntR), yFrontIn],
        [mx(xIntL + kWedgeRunIn), yFrontIn], // [A2] vnitřní líc: plynulé zkosení 21,5° (kotveno u boční stěny)
        [mx(xIntL), yFrontIn - kWedgeDepthIn], // hlubší roh klínu u ucha — přesně zrcadleně varianty B1!
        [mx(xIntL), yRearIn + 0.62],
        [mx(xIntL + 0.55), yRearIn],
      ]
    : [
        [mx(xIntL + 0.55), yRearIn],
        [mx(xIntL), yRearIn + 0.62],
        [mx(xIntL), yFrontIn - kWedgeDepthIn], // [A2] vnitřní líc: hlubší roh klínu u ucha
        [mx(xIntL + kWedgeRunIn), yFrontIn], // začátek zkosení 21,5°, běh 1,15 m — zrcadlený výraz zachovává
        [mx(xIntR), yFrontIn], //              roh čelní střílny (mx(xIntR−0.85), yFrontIn) NA rovné hraně!
        [mx(xIntR), yRearIn + 0.55],
        [mx(xIntR - 0.55), yRearIn],
      ];

  const yWingFront = yBaffleFront + 0.35;
  const wingCheekW = 0.26;
  const roomPolyB2 = ensureCCW(
    dirSign > 0
      ? [
          [xPierL, yRearIn],
          [xPierL, yWingFront + kPierChamfer], // [B] CHAMFER 40 cm na sloupku NA OPAČNÉ straně od vchodu (korekce Vildy 22.12 13:30 dle plánů)!
          [xPierL + kPierChamfer, yWingFront],
          [xPierL + kPierChamfer, yBaffleFront],
          [xPierR, yBaffleFront],
          [xPierR, yVestFront + 0.04], // dveřní sloupek u vchodu: hranatá čelná hrana (bez chamferu!)
          [xR239, yVestFront + 0.04],
          [xR239, yRearIn],
          ...roomRearSpan,
        ]
      : [
          [xPierL, yRearIn],
          [xPierL, yWingFront + kPierChamfer], // [B] chamfer na protěžném sloupku (ušní strana) — mx() zrcadlí dle varianty
          [xPierL + kPierChamfer, yWingFront],
          [xPierL + kPierChamfer, yBaffleFront],
          [xPierR - wingCheekW, yBaffleFront],
          [xPierR - wingCheekW, yWingFront],
          [xPierR, yWingFront],
          [xPierR, yVestFront + 0.04], // dveřní sloupek u vchodu: hranatá čelná hrana (bez chamferu!)
          [xR239, yVestFront + 0.04],
          [xR239, yRearIn],
          ...roomRearSpan,
        ]
  );

  const vestPolyB2 = ensureCCW([
    [xVestL, yRearIn],
    [xVestR, yRearIn],
    [xVestR, yVestFront],
    [xVestL, yVestFront],
  ]);

  // Two 5-step main embrasures R245!
  const zEmbrAxis = hFloor + 1.30;
  const yFlankEmbr = yFrontIn - 0.82;
  const xDirectEmbr = mx(xIntR - 0.85);
  const steps5 = [
    { d: 0.00, w: 0.66, h: 0.50 },
    { d: 0.16, w: 0.52, h: 0.39 },
    { d: 0.33, w: 0.39, h: 0.30 },
    { d: 0.50, w: 0.27, h: 0.22 },
    { d: 0.66, w: 0.16, h: 0.15 },
  ];
  const embrFlank = {
    name: 'boční',
    outXY: [mx(xFlankOut), yFlankEmbr],
    inXY:  [mx(xIntL), yFlankEmbr],
    fireDir: [dirSign * flankNormal[0], flankNormal[1]],
    wallT: tFlankSide,
    z: zEmbrAxis,
    concreteOuterW: 0.74, concreteOuterH: 0.58, innerW: 0.52, innerH: 0.44,
    steps: steps5,
  };
  const embrDirect = {
    name: 'čelní',
    outXY: [xDirectEmbr, yFrontDirOut],
    inXY:  [xDirectEmbr, yFrontIn],
    fireDir: [0, 1],
    wallT: tFrontDir,
    z: zEmbrAxis,
    concreteOuterW: 0.74, concreteOuterH: 0.58, innerW: 0.52, innerH: 0.44,
    steps: steps5,
  };

  const doorOuterW = 0.70, doorOuterH = 1.58, doorOuterSillZ = hFloor + 0.18; // [R238] dle výkresů PO 11/962479258/968557326: větší mříž lépe vyplňuje profil chodbičky (Jamb zbytky 3 cm tisknutelné); clearance pro otevírání ≥ 2–3 mm v modelu
  const doorInnerW = 0.60, doorInnerH = 1.50, doorInnerSillZ = hFloor + 0.14;

  // Defense embrasure R241A + fresh-air intake grille in vestibule front wall (yVestFront .. yBaffleFront)
  const baffleThick = yBaffleFront - yVestFront;
  const entrEmbr = {
    xVest: xEntrCenter - 0.14,
    xRoom: xEntrCenter - 0.14,
    w: 0.24, h: 0.30, innerW: 0.32, innerH: 0.36,
    z: hFloor + 1.25,
    steps: [
      { d: 0.00, w: 0.24, h: 0.30 },
      { d: baffleThick, w: 0.32, h: 0.36 },
    ],
  };
  const ventIntake = {
    x: xEntrCenter + 0.18,
    z: hFloor + 1.00,
    w: 0.19,
    h: 0.19,
  };

  // Grenade chute C (skluz R 241 B1/B2 dle PO 11 54df25d9 & f7b3402e): through flanking rear wall beside entrance
  const xChute = mx(xIntL + 0.90);
  const grenadeChute = {
    outXY: [xChute, yRearOut],
    inXY:  [xChute, yRearIn],
    zOut: hFloor + 0.15,
    zIn:  hFloor + 1.05,
    r: 0.075,
    protrudeIn: 0.08,
  };

  // Exterior exhaust vents (výdechy odvodu spalin) — height depends on rokVystavby (1937: +1.76 m, 1938: +1.35 m above floor)
  const zExhaust = rokVystavby === '1938' ? (hFloor + 1.35) : (hFloor + 1.76);
  const lerp2 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const dBevelOutA = [mx(xDirectOut) - dirSign * 1.84, yRearOut];
  const dBevelOutB = [mx(xDirectOut), yRearIn + 0.30];
  const dBevelInA  = [mx(xIntR - 0.55), yRearIn];
  const dBevelInB  = [mx(xIntR), yRearIn + 0.55];
  const xEvFlank = mx(xIntL + 1.35);
  const exhaustVents = [
    {
      wing: 'flank',
      outXY: [xEvFlank, yRearOut],
      inXY:  [xEvFlank, yRearIn],
      z: zExhaust,
      r: 0.075,
    },
    {
      wing: 'direct',
      outXY: lerp2(dBevelOutA, dBevelOutB, 0.48),
      inXY:  lerp2(dBevelInA,  dBevelInB,  0.48),
      z: zExhaust,
      r: 0.075,
    },
  ];

  // Periscopes R246 per Příloha č. 20 (91cd044c): 25-30 cm from front inner wall, 35 cm from side
  const periscopes = [
    { x: mx(xIntL + 0.75), y: yFrontIn - 0.35, r: Math.max(0.075, 0.65 / mmPerM) },
    { x: mx(xIntR - 0.55), y: yFrontIn - 0.55, r: Math.max(0.075, 0.65 / mmPerM) },
  ];

  const pins = {
    r: Math.min(0.13, Math.max(0.09, 1.0 / mmPerM)),
    h: Math.min(0.24, Math.max(0.15, 2.2 / mmPerM)),
    clearR: 0.20 / mmPerM, // (Vilda 18.12. 17:02) univerzální pravidlo: radiální vůle ~0,2 mm vytištěno
    clearH: 0.32 / mmPerM,
    list: [
      { x: mx(xFlankOut + 0.45), y: -tFront * 0.45 },  // čep na ušní stěně (křídlo je kolmá stěna dle plánu)
      { x: mx(xDirectOut - 0.45), y: (yFrontDirOut + yFrontIn) * 0.5 },
      { x: mx(xFlankOut + 1.05), y: yRearOut + tRear * 0.48 },
      { x: mx(xDirectOut - 2.60), y: yRearOut + tRear * 0.48 }, // čep uvnitř střechy (kosá stěna posunulta dle plánu!)
    ],
  };

  const crew = {
    count: 4,
    positions: [
      { role: 'střelec boční R245', pose: 'gunner', x: mx(xIntL + 0.85), y: yFlankEmbr, facing: dirSign > 0 ? Math.PI : 0 },
      { role: 'střelec čelní R245', pose: 'gunner', x: xDirectEmbr, y: yFrontIn - 0.88, facing: Math.PI / 2 },
      { role: 'velitel objektu', pose: 'commander', x: mx(-0.15), y: yFrontIn - 0.45, facing: Math.PI / 2 },
      { role: 'obsluha ventilátoru', pose: 'loader', x: mx(-0.85), y: yFrontIn - 0.45, facing: -Math.PI / 2 },
    ],
  };

  const warnings = [];
  if (tRear * mmPerM < 2.0) warnings.push(`Tenké stěny (${(tRear * mmPerM).toFixed(2)} mm v 1:${scaleDenom}) — doporučeno SLA nebo Exteriér.`);

  return {
    id: `lo37-${side.toLowerCase()}-${bAngle}`,
    engine: 'lo37-b',
    name: `LO vz. 37 — typ ${side}-${bAngle} (${isZ ? 'Z' : 'N'})`,
    side, bAngle, isZ, mirrored, scaleDenom, mmPerM,
    opts: {
      mode, scaleDenom, provedeni: isZ ? 'Z' : 'N', side, bAngle, rokVystavby, details, equipment,
      lego: !!userOpts.lego,
      grilleOpenDeg: Number(userOpts.grilleOpenDeg) || 0,
      doorOpenDeg: Number(userOpts.doorOpenDeg) || 0,
    },
    dimsM: {
      wEars, wBody, wInt, dTotal, dInt,
      tFront, tFrontDir, tSide: tFlankSide, tDirectSide, tRear,
      hFloor, hInt, hRoof, hKorpus, hTotal, rRoof,
      doorOuterW, doorOuterH, doorOuterSillZ, doorInnerW, doorInnerH, doorInnerSillZ,
    },
    dimsMm: {
      wEars: +(wEars * mmPerM).toFixed(1),
      wBody: +(wBody * mmPerM).toFixed(1),
      wInt:  +(wInt * mmPerM).toFixed(1),
      dTotal: +(dTotal * mmPerM).toFixed(1),
      dInt:   +(dInt * mmPerM).toFixed(1),
      tFront: +(tFront * mmPerM).toFixed(1),
      tSide:  +(tFlankSide * mmPerM).toFixed(1),
      tRear:  +(tRear * mmPerM).toFixed(1),
      hFloor: +(hFloor * mmPerM).toFixed(1),
      hInt:   +(hInt * mmPerM).toFixed(1),
      hRoof:  +(hRoof * mmPerM).toFixed(1),
      hKorpus: +(hKorpus * mmPerM).toFixed(1),
      hTotal: +(hTotal * mmPerM).toFixed(1),
      doorOuterW: +(doorOuterW * mmPerM).toFixed(1),
      doorOuterH: +(doorOuterH * mmPerM).toFixed(1),
    },
    coords: {
      dirSign,
      xMid, xEarTip: mx(xEarTip), xFlankOut: mx(xFlankOut), xDirectOut: mx(xDirectOut),
      xIntL: mx(xIntL), xIntR: mx(xIntR), xDirectEmbr, yFrontOut, yFrontIn, yRearIn, yRearOut,
      yVestFront, yBaffleFront, xVestL, xVestR, xPierL, xPierR, xR239, xEntrCenter,
      yEarTipShift, earBackY,
    },
    rawOuterB2, outerRadii, outerRingB2, rawBodyGrassB2, bodyGrassRadii, roomPolyB2, vestPolyB2,
    embrasures: [embrFlank, embrDirect],
    entrEmbr, ventIntake, grenadeChute, exhaustVents,
    periscopes, pins, crew, warnings,
    doorsRecommended: scaleDenom <= 100,
    doors: (() => {
      const m = computeDoorHingeMetrics(mmPerM);
      const wallClr = Math.max(0.055, m.rIn + 0.015);
      return {
        metrics: m,
        pivotR: m.pivotR, socketClearR: m.socketClearR, barR: m.barR,
        // R238 entrance grille: hinged on LEFT (-X) jamb IN THE DOORWAY, right at the outer edge of the
        // entrance (issue #26 / hlášení #10: mříž má být hned na kraji vstupu, ne až hluboko uvnitř vestibulu)!
        r238Pivot: {
          x: xEntrCenter - doorOuterW / 2 - 0.015,
          // [R238] zasun hlub do vstupní chodbičky (korekce Vildy 22.12 13:59): panty+pouzdra na čepy nesmí
          // narušovat linii týlové stěny — recess ≥ 10 cm za líc týlové zdi (celé pouzdra/panty v rovině/zá ní)
          y: yRearOut + Math.max(wallClr, 0.10),
          zBot: doorOuterSillZ + 0.015,
          zTop: doorOuterSillZ + doorOuterH - 0.015,
          anchorDir: [0, +1],
          anchorReach: wallClr + 0.08,
          closedAngle: 0,
          swingSign: +1,
        },
        // R239 inner armored door: ALWAYS on RIGHT (+X) side of vestibule, hinges at REAR wall (u týlové stěny), opening inward toward rear wall!
        r239Pivot: {
          x: xR239 + wallClr,
          y: yRearIn + wallClr,
          zBot: doorInnerSillZ + 0.015,
          zTop: doorInnerSillZ + doorInnerH - 0.015,
          anchorDir: [0, -1],
          anchorReach: wallClr + 0.08,
          closedAngle: +Math.PI / 2,
          swingSign: -1,
          handleSide: +1,
        },
      };
    })(),
    variant: { id: `${side}-${bAngle}`, angleDeg: bAngle },
  };
}

function addTypeBPartialFrontMound(moundMb, spec) {
  // Camouflage front mound on the FLANKING side ONLY (strictly clear of the direct-fire frontal embrasure's 60° cone!)
  const { hTotal, rRoof } = spec.dimsM;
  const { dirSign, xEarTip, xDirectEmbr, xPierL, xPierR, yEarTipShift } = spec.coords;
  const xL = dirSign > 0 ? (xEarTip + 0.08) : Math.max(xDirectEmbr + 0.72, xPierR - 0.15);
  const xR = dirSign > 0 ? Math.min(xDirectEmbr - 0.72, xPierL + 0.15) : (xEarTip - 0.08);
  const zMax = spec.opts.details.grassMound ? (hTotal + 0.08) : (hTotal - rRoof);
  const run = zMax * 1.75;
  const layers = 14;
  const rings = [];
  for (let i = 0; i <= layers; i++) {
    const t = i / layers;
    const z = zMax * Math.sin(t * Math.PI * 0.5);
    const shrink = 0.25 * t;
    const lx = xL + shrink * (dirSign > 0 ? 0.6 : 1.0);
    const rx = xR - shrink * (dirSign > 0 ? 1.0 : 0.6);
    const yBackL = (dirSign > 0 ? yEarTipShift : 0) + 0.02;
    const yBackR = (dirSign > 0 ? 0 : yEarTipShift) + 0.02;
    const yFwd = Math.max(0.18, run * Math.pow(1 - t, 1.15));
    const xm = (lx + rx) / 2;
    rings.push({
      z,
      pts: ensureCCW([
        [lx, yBackL],
        [rx, yBackR],
        [rx - 0.15 * (1 - t), yBackR + yFwd * 0.72],
        [xm, Math.max(yBackL, yBackR) + yFwd],
        [lx + 0.15 * (1 - t), yBackL + yFwd * 0.72],
      ]),
    });
  }
  moundMb.addLoft(rings, true, true);
}

function addTypeBExhaustVents(metalMb, spec, outer) {
  const wallT = spec.dimsM.tRear;
  for (const v of spec.exhaustVents) {
    const seg = findSegmentContaining(outer, v.outXY[0], v.outXY[1], 0.08);
    if (!seg) continue;
    const dx = seg.b[0] - seg.a[0], dy = seg.b[1] - seg.a[1];
    const nx = dy / seg.len, ny = -dx / seg.len; // outer is CCW -> outward normal
    const ang = Math.atan2(ny, nx) - Math.PI / 2;
    const sz = Math.min(0.24, Math.max(0.20, v.r * 2.4));
    const frameD = 0.04;
    const cx = v.outXY[0] - nx * (frameD * 0.50);
    const cy = v.outXY[1] - ny * (frameD * 0.50);
    const barT = 0.022;
    metalMb.addRotatedBox(cx, cy, sz, frameD, ang, v.z - sz / 2, v.z - sz / 2 + barT);
    metalMb.addRotatedBox(cx, cy, sz, frameD, ang, v.z + sz / 2 - barT, v.z + sz / 2);
    const tx = -ny, ty = nx;
    const sideOff = sz / 2 - barT / 2;
    metalMb.addRotatedBox(cx - tx * sideOff, cy - ty * sideOff, barT, frameD * 0.92, ang, v.z - sz / 2 + barT + 0.002, v.z + sz / 2 - barT - 0.002);
    metalMb.addRotatedBox(cx + tx * sideOff, cy + ty * sideOff, barT, frameD * 0.92, ang, v.z - sz / 2 + barT + 0.002, v.z + sz / 2 - barT - 0.002);
    const lCx = v.outXY[0] - nx * 0.016, lCy = v.outXY[1] - ny * 0.016;
    for (const dz of [-0.048, 0, +0.048]) {
      metalMb.addRotatedBox(lCx, lCy, sz - barT * 2 - 0.008, 0.020, ang, v.z + dz - 0.010, v.z + dz + 0.010);
    }
    metalMb.addLimb(
      [v.outXY[0] - nx * (wallT - 0.08), v.outXY[1] - ny * (wallT - 0.08), v.z],
      [v.outXY[0] - nx * 0.03, v.outXY[1] - ny * 0.03, v.z],
      v.r * 0.94, v.r * 0.94, 12
    );
  }
}

function addTypeBVestibuleIntake(metalMb, spec) {
  const { yVestFront, yBaffleFront } = spec.coords;
  const vi = spec.ventIntake;
  const vz = vi.z, yFace = yVestFront;
  metalMb.addBox(vi.x - vi.w / 2, yFace - 0.03, vz - vi.h / 2, vi.x + vi.w / 2, yFace + 0.04, vz - vi.h / 2 + 0.028);
  metalMb.addBox(vi.x - vi.w / 2, yFace - 0.03, vz + vi.h / 2 - 0.028, vi.x + vi.w / 2, yFace + 0.04, vz + vi.h / 2);
  metalMb.addBox(vi.x - vi.w / 2, yFace - 0.028, vz - vi.h / 2 + 0.024, vi.x - vi.w / 2 + 0.028, yFace + 0.038, vz + vi.h / 2 - 0.024);
  metalMb.addBox(vi.x + vi.w / 2 - 0.028, yFace - 0.028, vz - vi.h / 2 + 0.024, vi.x + vi.w / 2, yFace + 0.038, vz + vi.h / 2 - 0.024);
  for (const dz of [-0.06, -0.02, 0.02, 0.06]) {
    metalMb.addBox(vi.x - vi.w / 2 + 0.02, yFace - 0.024, vz + dz - 0.008, vi.x + vi.w / 2 - 0.02, yFace - 0.004, vz + dz + 0.008);
  }
  for (const dx of [-0.05, 0, 0.05]) {
    metalMb.addBox(vi.x + dx - 0.008, yFace - 0.016, vz - vi.h / 2 + 0.02, vi.x + dx + 0.008, yFace + 0.006, vz + vi.h / 2 - 0.02);
  }
  metalMb.addLimb([vi.x, yFace, vz], [vi.x, yBaffleFront + 0.14, vz], 0.072, 0.072, 12);
}

function addTypeBChuteTermination(metalMb, spec, includeInterior = true) {
  if (!spec.opts.details.grenadeChute) return;
  const ch = spec.grenadeChute;
  const dx = ch.inXY[0] - ch.outXY[0], dy = ch.inXY[1] - ch.outXY[1], dz = ch.zIn - ch.zOut;
  const len = Math.hypot(dx, dy, dz);
  const ux = dx / len, uy = dy / len, uz = dz / len;
  const rOuter = ch.r + 0.022;

  // Exterior termination: flush discharge collar + protective hinged flap at rear wall face (per DETAIL SKLUZU 1:10)
  metalMb.addLimb(
    [ch.outXY[0] - ux * 0.01, ch.outXY[1] - uy * 0.01, ch.zOut - uz * 0.01],
    [ch.outXY[0] + ux * 0.06, ch.outXY[1] + uy * 0.06, ch.zOut + uz * 0.06],
    rOuter * 1.18, rOuter * 1.18, 14
  );
  metalMb.addBox(
    ch.outXY[0] - rOuter * 1.15, ch.outXY[1] - 0.02, ch.zOut + rOuter * 0.72,
    ch.outXY[0] + rOuter * 1.15, ch.outXY[1] + 0.02, ch.zOut + rOuter * 1.15
  );

  if (!includeInterior) return;
  // Interior protruding cast-iron pipe + collar flange + hinged lid (poklop) + locking handle
  const pStart = [ch.inXY[0] - ux * 0.04, ch.inXY[1] - uy * 0.04, ch.zIn - uz * 0.04];
  const pEnd   = [ch.inXY[0] + ux * ch.protrudeIn, ch.inXY[1] + uy * ch.protrudeIn, ch.zIn + uz * ch.protrudeIn];
  metalMb.addLimb(pStart, pEnd, rOuter, rOuter, 14);
  metalMb.addLimb(
    [ch.inXY[0] - ux * 0.01, ch.inXY[1] - uy * 0.01, ch.zIn - uz * 0.01],
    [ch.inXY[0] + ux * 0.04, ch.inXY[1] + uy * 0.04, ch.zIn + uz * 0.04],
    rOuter * 1.35, rOuter * 1.35, 14
  );
  const pLidEnd = [pEnd[0] + ux * 0.032, pEnd[1] + uy * 0.032, pEnd[2] + uz * 0.032];
  metalMb.addLimb(pEnd, pLidEnd, rOuter * 1.18, rOuter * 1.12, 14);
  metalMb.addLimb(pLidEnd, [pLidEnd[0] + ux * 0.04, pLidEnd[1] + uy * 0.04, pLidEnd[2] + 0.05], 0.018, 0.018, 8);
}

function addTypeBVentilationAndHoods(metalMb, spec) {
  const { hFloor, hInt } = spec.dimsM;
  const { dirSign, yBaffleFront, yFrontIn, yRearIn, xIntL } = spec.coords;
  const vi = spec.ventIntake;
  const vx = vi.x, zBlower = vi.z;
  const yDrum0 = yBaffleFront + 0.03, yDrum1 = yBaffleFront + 0.19, yGear1 = yDrum1 + 0.14;

  // R244 Hand Ventilator aligned directly with vestibule intake pipe!
  metalMb.addBox(vx - 0.13, yBaffleFront - 0.01, zBlower - 0.21, vx + 0.13, yGear1 + 0.03, zBlower - 0.16);
  metalMb.addLimb([vx, yBaffleFront - 0.01, zBlower], [vx, yDrum0 + 0.01, zBlower], 0.115, 0.115, 16);
  metalMb.addLimb([vx, yDrum0, zBlower], [vx, yDrum1, zBlower], 0.155, 0.155, 18);
  metalMb.addBox(vx - 0.11, yDrum1 - 0.01, zBlower - 0.16, vx + 0.11, yGear1, zBlower + 0.12);
  metalMb.addLimb([vx, yGear1 - 0.01, zBlower + 0.01], [vx, yGear1 + 0.05, zBlower + 0.01], 0.045, 0.036, 12);
  const yCrankHub = yGear1 + 0.09;
  metalMb.addLimb([vx, yGear1 + 0.03, zBlower + 0.01], [vx, yCrankHub, zBlower + 0.01], 0.020, 0.020, 10);
  metalMb.addLimb([vx, yCrankHub, zBlower + 0.01], [vx, yCrankHub, zBlower + 0.28], 0.017, 0.017, 10);
  metalMb.addLimb([vx, yCrankHub, zBlower + 0.28], [vx, yCrankHub + 0.21, zBlower + 0.28], 0.021, 0.021, 10);

  const zChBot = zBlower + 0.12, zChTop = hFloor + hInt - 0.03;
  metalMb.addBox(vx - 0.12, yDrum0 - 0.01, zChBot - 0.015, vx + 0.12, yDrum1 + 0.02, zChBot + 0.015);
  metalMb.addLoft([
    { z: zChBot,        pts: ensureCCW([[vx - 0.10, yDrum0],       [vx + 0.10, yDrum0],       [vx + 0.10, yDrum1],        [vx - 0.10, yDrum1]]) },
    { z: zChBot + 0.36, pts: ensureCCW([[vx - 0.105, yDrum0],      [vx + 0.105, yDrum0],      [vx + 0.105, yDrum1 + 0.07],[vx - 0.105, yDrum1 + 0.07]]) },
    { z: zChTop - 0.26, pts: ensureCCW([[vx - 0.115, yDrum0],      [vx + 0.115, yDrum0],      [vx + 0.115, yDrum1 + 0.17],[vx - 0.115, yDrum1 + 0.17]]) },
    { z: zChTop,        pts: ensureCCW([[vx - 0.115, yDrum0 + 0.08],[vx + 0.115, yDrum0 + 0.08],[vx + 0.115, yDrum1 + 0.20],[vx - 0.115, yDrum1 + 0.20]]) },
  ], true, true);

  // Bowed Fume Collector Hoods above BOTH embrasures + pipes to rear-bevel/rear-wall exhaust vents!
  const zHoodTop = hFloor + hInt - 0.02, zHoodBot = hFloor + hInt - 0.25;
  const depth = 0.34, thick = 0.032, segs = 12;
  for (const v of spec.exhaustVents) {
    let midXY, tx, ty, ux, uy, halfSpan, pPipeIn;
    if (v.wing === 'flank') {
      const yF = yFrontIn - 0.56, yR = yRearIn + 0.62;
      midXY = [xIntL, (yF + yR) / 2];
      tx = 0; ty = 1;
      ux = -dirSign; uy = 0;
      halfSpan = Math.max(0.25, (yF - yR) / 2);
      pPipeIn = [xIntL - ux * 0.14, yR + 0.16, v.z];
    } else {
      const xEmbr = spec.embrasures[1].inXY[0];
      midXY = [xEmbr, yFrontIn];
      tx = 1; ty = 0;
      ux = 0; uy = 1;
      halfSpan = 0.55;
      pPipeIn = [xEmbr + dirSign * 0.38, yFrontIn - 0.14, v.z];
    }
    const outerArc = [], innerArc = [];
    for (let i = 0; i <= segs; i++) {
      const a = -Math.PI / 2 + (Math.PI * i) / segs;
      const dO = depth * Math.pow(Math.max(0, Math.cos(a)), 0.75);
      const dI = Math.max(0.02, (depth - thick) * Math.pow(Math.max(0, Math.cos(a)), 0.75));
      const sO = halfSpan * Math.sin(a), sI = Math.max(0.1, halfSpan - thick * 1.4) * Math.sin(a);
      outerArc.push([midXY[0] + tx * sO - ux * dO, midXY[1] + ty * sO - uy * dO]);
      innerArc.push([midXY[0] + tx * sI - ux * dI, midXY[1] + ty * sI - uy * dI]);
    }
    metalMb.addExtrudedPoly(ensureCCW([...outerArc, ...innerArc.reverse()]), [], zHoodBot, zHoodTop);
    const pWallIn = [v.inXY[0], v.inXY[1], v.z];
    metalMb.addLimb(pPipeIn, pWallIn, v.r, v.r, 12);
    metalMb.addLimb(
      [pWallIn[0] + (pPipeIn[0] - pWallIn[0]) * 0.12, pWallIn[1] + (pPipeIn[1] - pWallIn[1]) * 0.12, v.z],
      pWallIn,
      v.r * 1.35, v.r * 1.35, 12
    );
  }
}

export function buildLO37BModel(spec) {
  const { mmPerM } = spec;
  const { hFloor, hKorpus, hTotal, rRoof, tRear, doorOuterW, doorOuterH, doorOuterSillZ, doorInnerW, doorInnerH, doorInnerSillZ } = spec.dimsM;
  const { dirSign, xEntrCenter, yRearOut, yRearIn, yVestFront, xVestR, xR239 } = spec.coords;
  const { embrasures, details, equipment } = { embrasures: spec.embrasures, details: spec.opts.details, equipment: spec.opts.equipment };
  const outer = ensureCCW(spec.outerRingB2);
  const parts = {};
  const stampLabel = `LO vz. 37 — ${spec.side}-${spec.bAngle} - ${spec.isZ ? 'Z' : 'N'}`;

  if (spec.opts.mode === 'exterior') {
    const concrete = new MeshBuilder(1e-5);
    const metal = new MeshBuilder(1e-5);
    const zWallTop = hTotal - rRoof;
    const ops = new Map();
    const pushOp = (seg, op) => { if (!seg) return; if (!ops.has(seg.idx)) ops.set(seg.idx, []); ops.get(seg.idx).push(op); };

    const useSepEmbr = Boolean(details.separateEmbrasures) && isSeparateEmbrasuresScaleAllowed(spec.scaleDenom);
    const embrCol = useSepEmbr ? new EmbrasurePlateCollector(mmPerM) : null;
    for (let ei = 0; ei < embrasures.length; ei++) {
      const em = embrasures[ei];
      const seg = findSegmentContaining(outer, em.outXY[0], em.outXY[1], 0.08);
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

    const segRear = findSegmentContaining(outer, xEntrCenter, yRearOut, 0.08);
    if (segRear) {
      const du = (doorOuterW / 2) / segRear.len;
      const op = { u0: segRear.u - du, u1: segRear.u + du, z0: doorOuterSillZ, z1: doorOuterSillZ + doorOuterH };
      pushOp(segRear, op);
      const r0 = openingRingOnSegment(segRear.a, segRear.b, op.u0, op.u1, op.z0, op.z1);
      const dx = segRear.b[0] - segRear.a[0], dy = segRear.b[1] - segRear.a[1];
      const dirU = [dx / segRear.len, dy / segRear.len], normalIn = [-dy / segRear.len, dx / segRear.len];
      const cXY = [segRear.a[0] + segRear.u * dx, segRear.a[1] + segRear.u * dy];
      const r1 = centeredRectRing(cXY, dirU, normalIn, tRear * 0.78, doorOuterW, (op.z0 + op.z1) / 2, doorOuterH);
      concrete.addSteppedTunnel([r0, r1], true);
    }

    // Flush exterior exhaust vent recesses on rear wall / bevel
    for (const ev of spec.exhaustVents) {
      const segEv = findSegmentContaining(outer, ev.outXY[0], ev.outXY[1], 0.08);
      if (!segEv) continue;
      const sz = Math.min(0.24, Math.max(0.20, ev.r * 2.4)) + 0.008;
      const du = (sz / 2) / segEv.len;
      const op = { u0: segEv.u - du, u1: segEv.u + du, z0: ev.z - sz / 2, z1: ev.z + sz / 2 };
      pushOp(segEv, op);
      const r0 = openingRingOnSegment(segEv.a, segEv.b, op.u0, op.u1, op.z0, op.z1);
      const dx = segEv.b[0] - segEv.a[0], dy = segEv.b[1] - segEv.a[1];
      const dirU = [dx / segEv.len, dy / segEv.len], normalIn = [-dy / segEv.len, dx / segEv.len];
      const cXY = [segEv.a[0] + segEv.u * dx, segEv.a[1] + segEv.u * dy];
      const r1 = centeredRectRing(cXY, dirU, normalIn, 0.08, sz - 0.01, ev.z, sz - 0.01);
      concrete.addSteppedTunnel([r0, r1], true);
    }
    addTypeBExhaustVents(metal, spec, outer);

    const segChute = details.grenadeChute
      ? findSegmentContaining(outer, spec.grenadeChute.outXY[0], spec.grenadeChute.outXY[1], 0.08) : null;

    const pCuts = periscopeCutouts(spec.periscopes, mmPerM, details.periscopes);
    const roofLegoPts = spec.opts.lego ? computeRoofLegoStuds(spec.rawBodyGrassB2, spec.bodyGrassRadii, rRoof, 0.08, 4, mmPerM, pCuts) : [];
    const roofLegoOpts = spec.opts.lego ? { lego: true, mmPerM, studPts: roofLegoPts } : null;
    addGenericBottomStamp(concrete, outer, stampLabel, mmPerM, { centerX: dirSign * 0.45, centerY: -1.65, maxWidthM: 3.4, maxHeightM: 1.25 });
    for (let i = 0; i < outer.length; i++) {
      const a = outer[i], b = outer[(i + 1) % outer.length];
      if (segChute && i === segChute.idx) {
        const ch = spec.grenadeChute;
        const ringOut = concrete.addVerticalWallWithCircularOpening(
          a, b, 0, zWallTop, segChute.u, ch.zOut, ch.r / segChute.len, ch.r * 1.18, 12, ops.get(i)
        );
        const dx = b[0] - a[0], dy = b[1] - a[1];
        const nx = -dy / segChute.len, ny = dx / segChute.len;
        const depth = tRear * 0.60;
        const ringBack = ringOut.map(p => [p[0] + nx * depth, p[1] + ny * depth, p[2] + depth * 1.15]);
        concrete.addPolyTunnel([ringOut, ringBack], true);
      } else {
        concrete.addVerticalWallWithOpenings(a, b, 0, zWallTop, ops.get(i));
      }
    }
    addTypeBChuteTermination(metal, spec, false);
    addRoundedRoofLoft(concrete, spec.rawOuterB2, spec.outerRadii, zWallTop, hTotal, rRoof, 8, 4, roofLegoOpts);
    if (details.periscopes) addPeriscopesGeneric(metal, spec.periscopes, hTotal, details.grassMound, roofLegoOpts);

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
    if (details.grassMound) {
      const grass = new MeshBuilder(1e-5);
      addRoofGrassCap(grass, spec.rawBodyGrassB2, spec.bodyGrassRadii, hTotal, rRoof, 0.08, 0.14, 4, pCuts, roofLegoOpts);
      parts.grass = { label: 'Terénní zához (tráva)', mesh: grass, qa: grass.verifyManifold(), submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: grass.toPositionArray(mmPerM) }] };
    }
    if (details.earthMound) {
      const mound = new MeshBuilder(1e-5);
      addTypeBPartialFrontMound(mound, spec);
      parts.mound = { label: 'Přední zához boční strany (samostatný díl)', mesh: mound, qa: mound.verifyManifold(), submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: mound.toPositionArray(mmPerM) }] };
    }
    if (embrCol) { const ep = embrCol.buildPart(); if (ep) parts.embrasures = ep; }
  } else {
    const korpC = new MeshBuilder(1e-5);
    const korpM = new MeshBuilder(1e-5);
    const holeRoom = ensureCW(spec.roomPolyB2);
    const holeVest = ensureCW(spec.vestPolyB2);
    const outerOps = new Map(), roomOps = new Map(), vestOps = new Map();
    const pushOp = (m, seg, op) => { if (!seg) return; if (!m.has(seg.idx)) m.set(seg.idx, []); m.get(seg.idx).push(op); };

    const useSepEmbr = Boolean(details.separateEmbrasures) && isSeparateEmbrasuresScaleAllowed(spec.scaleDenom);
    const embrCol = useSepEmbr ? new EmbrasurePlateCollector(mmPerM) : null;
    for (let ei = 0; ei < embrasures.length; ei++) {
      const em = embrasures[ei];
      const sOut = findSegmentContaining(outer, em.outXY[0], em.outXY[1], 0.08);
      const sIn  = findSegmentContaining(holeRoom, em.inXY[0], em.inXY[1], 0.08);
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
          label: em.label || `S${ei + 1}`,
        });
      } else {
        korpC.addSteppedTunnel([rOut, rIn], false);
        addSteppedEmbrasureInsert(korpM, cXY, dirU, normalIn, em.z, em.wallT, steps, em.concreteOuterW - 0.01, em.concreteOuterH - 0.01, false);
      }
    }

    // Outer entrance doorway R238 (outer -> vestibule)
    const dOut = findSegmentContaining(outer, xEntrCenter, yRearOut, 0.08);
    const dVest = findSegmentContaining(holeVest, xEntrCenter, yRearIn, 0.08);
    if (dOut && dVest) {
      const opOut = { u0: dOut.u - (doorOuterW / 2) / dOut.len, u1: dOut.u + (doorOuterW / 2) / dOut.len, z0: doorOuterSillZ, z1: doorOuterSillZ + doorOuterH };
      const opIn  = { u0: dVest.u - (doorOuterW / 2) / dVest.len, u1: dVest.u + (doorOuterW / 2) / dVest.len, z0: doorOuterSillZ, z1: doorOuterSillZ + doorOuterH };
      pushOp(outerOps, dOut, opOut);
      pushOp(vestOps,  dVest, opIn);
      const rOut = openingRingOnSegment(dOut.a, dOut.b, opOut.u0, opOut.u1, opOut.z0, opOut.z1);
      const rInRaw = openingRingOnSegment(dVest.a, dVest.b, opIn.u0, opIn.u1, opIn.z0, opIn.z1);
      korpC.addSteppedTunnel([rOut, [rInRaw[1], rInRaw[0], rInRaw[3], rInRaw[2]]], false);
    }

    // Inner doorway R239 (vestibule -> room)
    const yDoorMid = (yRearIn + yVestFront) / 2;
    const iVest = findSegmentContaining(holeVest, xVestR, yDoorMid, 0.08);
    const iRoom = findSegmentContaining(holeRoom, xR239, yDoorMid, 0.08);
    if (iVest && iRoom) {
      const opV = { u0: iVest.u - (doorInnerW / 2) / iVest.len, u1: iVest.u + (doorInnerW / 2) / iVest.len, z0: doorInnerSillZ, z1: doorInnerSillZ + doorInnerH };
      const opR = { u0: iRoom.u - (doorInnerW / 2) / iRoom.len, u1: iRoom.u + (doorInnerW / 2) / iRoom.len, z0: doorInnerSillZ, z1: doorInnerSillZ + doorInnerH };
      pushOp(vestOps, iVest, opV);
      pushOp(roomOps, iRoom, opR);
      const rV = openingRingOnSegment(iVest.a, iVest.b, opV.u0, opV.u1, opV.z0, opV.z1);
      const rRRaw = openingRingOnSegment(iRoom.a, iRoom.b, opR.u0, opR.u1, opR.z0, opR.z1);
      korpC.addSteppedTunnel([rV, [rRRaw[1], rRRaw[0], rRRaw[3], rRRaw[2]]], false);
    }

    // Defense embrasure R241A in central baffle (vestibule -> room)
    const { entrEmbr, grenadeChute } = spec;
    const baffleThick = spec.coords.yBaffleFront - yVestFront;
    const segR241Vest = findSegmentContaining(holeVest, entrEmbr.xVest, yVestFront, 0.08);
    const segR241Room = findSegmentContaining(holeRoom, entrEmbr.xRoom, spec.coords.yBaffleFront, 0.08);
    if (segR241Vest && segR241Room) {
      const opV = { u0: segR241Vest.u - (entrEmbr.w / 2) / segR241Vest.len, u1: segR241Vest.u + (entrEmbr.w / 2) / segR241Vest.len, z0: entrEmbr.z - entrEmbr.h / 2, z1: entrEmbr.z + entrEmbr.h / 2 };
      const opR = { u0: segR241Room.u - (entrEmbr.innerW / 2) / segR241Room.len, u1: segR241Room.u + (entrEmbr.innerW / 2) / segR241Room.len, z0: entrEmbr.z - entrEmbr.innerH / 2, z1: entrEmbr.z + entrEmbr.innerH / 2 };
      pushOp(vestOps, segR241Vest, opV);
      pushOp(roomOps, segR241Room, opR);
      const rV = openingRingOnSegment(segR241Vest.a, segR241Vest.b, opV.u0, opV.u1, opV.z0, opV.z1);
      const rRRaw = openingRingOnSegment(segR241Room.a, segR241Room.b, opR.u0, opR.u1, opR.z0, opR.z1);
      korpC.addSteppedTunnel([rV, [rRRaw[1], rRRaw[0], rRRaw[3], rRRaw[2]]], false);
      const stepsR241 = details.embrasureSteps ? entrEmbr.steps : [entrEmbr.steps[0], entrEmbr.steps[entrEmbr.steps.length - 1]];
      addSteppedEmbrasureInsert(
        korpM, [entrEmbr.xVest, yVestFront], [1, 0], [0, 1], entrEmbr.z,
        baffleThick, stepsR241, entrEmbr.w - 0.006, entrEmbr.h - 0.006, false
      );
    }

    // Fresh-air intake grille in vestibule front wall + flush exterior exhaust vents
    addTypeBVestibuleIntake(korpM, spec);
    for (const ev of spec.exhaustVents) {
      const segEv = findSegmentContaining(outer, ev.outXY[0], ev.outXY[1], 0.08);
      if (!segEv) continue;
      const sz = Math.min(0.24, Math.max(0.20, ev.r * 2.4)) + 0.008;
      const du = (sz / 2) / segEv.len;
      const op = { u0: segEv.u - du, u1: segEv.u + du, z0: ev.z - sz / 2, z1: ev.z + sz / 2 };
      pushOp(outerOps, segEv, op);
      const r0 = openingRingOnSegment(segEv.a, segEv.b, op.u0, op.u1, op.z0, op.z1);
      const dx = segEv.b[0] - segEv.a[0], dy = segEv.b[1] - segEv.a[1];
      const dirU = [dx / segEv.len, dy / segEv.len], normalIn = [-dy / segEv.len, dx / segEv.len];
      const cXY = [segEv.a[0] + segEv.u * dx, segEv.a[1] + segEv.u * dy];
      const r1 = centeredRectRing(cXY, dirU, normalIn, 0.08, sz - 0.01, ev.z, sz - 0.01);
      korpC.addSteppedTunnel([r0, r1], true);
    }
    addTypeBExhaustVents(korpM, spec, outer);

    const segChuteOut = details.grenadeChute
      ? findSegmentContaining(outer, grenadeChute.outXY[0], grenadeChute.outXY[1], 0.08) : null;
    const segChuteIn = details.grenadeChute
      ? findSegmentContaining(holeRoom, grenadeChute.inXY[0], grenadeChute.inXY[1], 0.08) : null;

    addGenericBottomStamp(korpC, outer, stampLabel, mmPerM, { centerX: dirSign * 0.45, centerY: -1.65, maxWidthM: 3.4, maxHeightM: 1.25 });
    addLegoFloorTop(korpC, ensureCCW(spec.roomPolyB2), [], hFloor, spec.opts.lego, spec.mmPerM);
    addLegoFloorTop(korpC, ensureCCW(spec.vestPolyB2), [], hFloor, spec.opts.lego, spec.mmPerM);
    const rimLegoPts = addKorpusTopRimWithJoints(korpC, outer, [holeRoom, holeVest], hKorpus, spec.dimsM.hRoof, spec);
    let chuteRingOut = null, chuteRingIn = null;
    for (let i = 0; i < outer.length; i++) {
      const a = outer[i], b = outer[(i + 1) % outer.length];
      if (segChuteOut && segChuteIn && i === segChuteOut.idx) {
        chuteRingOut = korpC.addVerticalWallWithCircularOpening(
          a, b, 0, hKorpus, segChuteOut.u, grenadeChute.zOut,
          grenadeChute.r / segChuteOut.len, grenadeChute.r * 1.18, 12, outerOps.get(i)
        );
      } else {
        korpC.addVerticalWallWithOpenings(a, b, 0, hKorpus, outerOps.get(i));
      }
    }
    for (let i = 0; i < holeRoom.length; i++) {
      const a = holeRoom[i], b = holeRoom[(i + 1) % holeRoom.length];
      if (segChuteOut && segChuteIn && i === segChuteIn.idx) {
        chuteRingIn = korpC.addVerticalWallWithCircularOpening(
          a, b, hFloor, hKorpus, segChuteIn.u, grenadeChute.zIn,
          grenadeChute.r / segChuteIn.len, grenadeChute.r * 1.18, 12, roomOps.get(i)
        );
      } else {
        korpC.addVerticalWallWithOpenings(a, b, hFloor, hKorpus, roomOps.get(i));
      }
    }
    for (let i = 0; i < holeVest.length; i++) korpC.addVerticalWallWithOpenings(holeVest[i], holeVest[(i + 1) % holeVest.length], hFloor, hKorpus, vestOps.get(i));
    if (chuteRingOut && chuteRingIn) {
      const N = chuteRingIn.length;
      const matchedIn = [];
      for (let k = 0; k < N; k++) matchedIn.push(chuteRingIn[(N / 2 - k + N) % N]);
      korpC.addPolyTunnel([chuteRingOut, matchedIn], false);
    }
    addTypeBChuteTermination(korpM, spec, true);

    // Interior equipment
    const eqMetal = new MeshBuilder(1e-5);
    const eqWood = new MeshBuilder(1e-5);
    const eqLining = new MeshBuilder(1e-5);
    const eqCrew = new MeshBuilder(1e-5);
    if (equipment.tables) {
      addGunTableAndMG(eqMetal, eqWood, embrasures[0].inXY, [dirSign * (-1), 0], hFloor, mmPerM, true, embrasures[0].z);
      addGunTableAndMG(eqMetal, eqWood, embrasures[1].inXY, [0, 1], hFloor, mmPerM, false, embrasures[1].z);
    }
    if (equipment.ventilator) {
      addTypeBVentilationAndHoods(eqMetal, spec);
    }
    if (equipment.crates) {
      const xC0 = dirSign > 0 ? (spec.coords.xIntR - 0.50) : (spec.coords.xIntR + 0.08);
      const xC1 = dirSign > 0 ? (spec.coords.xIntR - 0.08) : (spec.coords.xIntR + 0.50);
      eqWood.addBox(xC0, yRearIn + 0.14, hFloor - 0.005, xC1, yRearIn + 0.44, hFloor + 0.34);
    }
    if (equipment.lining) {
      const plankT = Math.max(0.036, 0.5 / mmPerM);
      const xL0 = dirSign > 0 ? (spec.coords.xIntR - plankT) : (spec.coords.xIntR + 0.005);
      const xL1 = dirSign > 0 ? (spec.coords.xIntR - 0.005) : (spec.coords.xIntR + plankT);
      for (let z = hFloor + 0.05; z + 0.10 <= hKorpus - 0.04; z += 0.24) {
        eqLining.addBox(xL0, yRearIn + 0.58, z, xL1, spec.coords.yFrontIn - 0.05, Math.min(z + 0.21, hKorpus - 0.04));
      }
    }
    if (equipment.crew) {
      for (const p of spec.crew.positions) addSoldier1938(eqCrew, p.x, p.y, p.facing, hFloor, p.pose);
    }

    // Removable roof
    const pCuts = periscopeCutouts(spec.periscopes, mmPerM, details.periscopes);
    const roofLegoPts = spec.opts.lego ? computeRoofLegoStuds(spec.rawBodyGrassB2, spec.bodyGrassRadii, rRoof, 0.08, 4, mmPerM, pCuts) : [];
    const roofLegoOpts = spec.opts.lego ? { lego: true, mmPerM, studPts: roofLegoPts } : null;
    const roofC = new MeshBuilder(1e-5);
    const roofM = new MeshBuilder(1e-5);
    const zFil = hTotal - rRoof;
    for (let i = 0; i < outer.length; i++) roofC.addVerticalWall(outer[i], outer[(i + 1) % outer.length], hKorpus, zFil);
    addRoundedRoofLoft(roofC, spec.rawOuterB2, spec.outerRadii, zFil, hTotal, rRoof, 8, 4, roofLegoOpts);
    addRoofBottomWithJoints(roofC, outer, hKorpus, spec.dimsM.hRoof, spec, rimLegoPts);
    if (details.periscopes) addPeriscopesGeneric(roofM, spec.periscopes, hTotal, details.grassMound, roofLegoOpts);

    let roofGrass = null;
    if (details.grassMound) {
      roofGrass = new MeshBuilder(1e-5);
      addRoofGrassCap(roofGrass, spec.rawBodyGrassB2, spec.bodyGrassRadii, hTotal, rRoof, 0.08, 0.14, 4, pCuts, roofLegoOpts);
    }
    let mound = null;
    if (details.earthMound) {
      mound = new MeshBuilder(1e-5);
      addTypeBPartialFrontMound(mound, spec);
    }

    if (details.doorsGrille && spec.doorsRecommended && spec.doors) {
      addRobustDoorHingeMount(korpC, spec.doors.r238Pivot, spec.doors.metrics, hFloor, hKorpus);
      addRobustDoorHingeMount(korpC, spec.doors.r239Pivot, spec.doors.metrics, hFloor, hKorpus);
    }

    let doorsObj = null;
    if (details.doorsGrille && spec.doorsRecommended && spec.doors) {
      doorsObj = buildGenericArticulatedDoors(spec);
    }

    const korpusBare = mergeAll([korpC, korpM]);
    const equipOnly  = mergeAll([eqMetal, eqWood, eqLining, eqCrew]);
    const korpusFull = mergeAll([korpC, korpM, eqMetal, eqWood, eqLining, eqCrew]);
    const roofFull   = mergeAll([roofC, roofM]);

    parts.korpus = {
      label: 'Korpus (interiér)', mesh: korpusBare, combinedMesh: korpusFull,
      qa: korpusBare.verifyManifold(), combinedQa: korpusFull.verifyManifold(),
      submeshes: [
        { key: 'concrete', color: MATERIAL_COLORS.concrete, positionsMm: korpC.toPositionArray(mmPerM) },
        ...(korpM.faces.length ? [{ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: korpM.toPositionArray(mmPerM) }] : []),
      ],
    };
    const eqSubs = [];
    if (eqLining.faces.length)  eqSubs.push({ key: 'woodLining', color: MATERIAL_COLORS.woodLining, positionsMm: eqLining.toPositionArray(mmPerM) });
    if (eqWood.faces.length)    eqSubs.push({ key: 'woodFurniture', color: MATERIAL_COLORS.woodFurniture, positionsMm: eqWood.toPositionArray(mmPerM) });
    if (eqMetal.faces.length)   eqSubs.push({ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: eqMetal.toPositionArray(mmPerM) });
    if (eqCrew.faces.length)    eqSubs.push({ key: 'crew', color: MATERIAL_COLORS.crew, positionsMm: eqCrew.toPositionArray(mmPerM) });
    if (eqSubs.length) parts.equipment = { label: 'Vnitřní vybavení', mesh: equipOnly, qa: equipOnly.verifyManifold(), submeshes: eqSubs };

    const roofSubs = [{ key: 'concreteRoof', color: MATERIAL_COLORS.concreteRoof, positionsMm: roofC.toPositionArray(mmPerM) }];
    if (roofM.faces.length) roofSubs.push({ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: roofM.toPositionArray(mmPerM) });
    if (roofGrass) roofSubs.push({ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: roofGrass.toPositionArray(mmPerM) });
    parts.strecha = { label: 'Střecha (oddělávací)', mesh: roofFull, qa: roofFull.verifyManifold(), submeshes: roofSubs };
    if (roofGrass) parts.grass = { label: 'Trávník na stropnici', mesh: roofGrass, qa: roofGrass.verifyManifold(), attachedToRoof: true, submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: roofGrass.toPositionArray(mmPerM) }] };
    if (mound) parts.mound = { label: 'Přední zához boční strany (samostatný díl)', mesh: mound, qa: mound.verifyManifold(), submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: mound.toPositionArray(mmPerM) }] };
    if (doorsObj) {
      parts.doorsGrille = {
        label: 'Funkční mříž R238 + dveře R239 (vkládací čepy)',
        mesh: doorsObj.printPlate, assembledMesh: doorsObj.assembled,
        qa: doorsObj.printPlate.verifyManifold(), assembledQa: doorsObj.assembled.verifyManifold(),
        submeshes: [{ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: doorsObj.assembled.toPositionArray(mmPerM) }],
      };
    }
    if (embrCol) { const ep = embrCol.buildPart(); if (ep) parts.embrasures = ep; }
  }

  return { spec, parts };
}

export function renderLO37BPlanSVG(spec) {
  const W = 760, H = 470, s = 54, cx = W / 2 - 10, cyFront = 126;
  const map = (x, y) => [cx + x * s, cyFront - y * s];
  const { wEars, dTotal, tFront, tFrontDir, tSide, tRear, doorOuterW, doorInnerW } = spec.dimsM;
  const { xEarTip, xDirectOut, yFrontOut, yRearOut, yRearIn, yVestFront, xEntrCenter, xVestR, xR239 } = spec.coords;
  const el = [];
  el.push(`<rect width="${W}" height="${H}" fill="#12161c"/>`, `<rect width="${W}" height="${H}" fill="url(#grid-plan)"/>`);
  el.push(`<text x="18" y="24" fill="#e8e6e3" font-size="13" font-weight="600" font-family="Inter, sans-serif">PŮDORYS — ${spec.name}</text>`);
  el.push(`<text x="18" y="40" fill="#8f9aa8" font-size="10" font-family="JetBrains Mono, monospace">Měřítko 1:${spec.scaleDenom} · 1 boční + 1 přímá čelní střílna (${spec.bAngle}°) · [Denkschrift 1941 — typ B]</text>`);
  el.push(`<text x="${cx}" y="62" text-anchor="middle" fill="#d97762" font-size="10.5" font-weight="600">▲ SMĚR K NEPŘÍTELI (ČELO + PŘÍMÁ STŘÍLNA) ▲</text>`);

  el.push(`<path d="${ptsToPath(spec.outerRingB2, map)} ${ptsToPath(spec.roomPolyB2, map)} ${ptsToPath(spec.vestPolyB2, map)}" fill="url(#hatch-plan)" fill-rule="evenodd" stroke="#d9a441" stroke-width="1.8"/>`);
  el.push(`<path d="${ptsToPath(spec.roomPolyB2, map)}" fill="#171c24" fill-opacity="0.78" stroke="#8a95a5" stroke-width="1.1"/>`);
  el.push(`<path d="${ptsToPath(spec.vestPolyB2, map)}" fill="#171c24" fill-opacity="0.78" stroke="#8a95a5" stroke-width="1.1"/>`);

  // Outer entrance R238 (hinged left) & inner armored door R239 (right side of vestibule, hinged at rear wall, opens toward rear wall)
  const [dLx, dBot] = map(xEntrCenter - doorOuterW / 2, yRearOut);
  const [dRx, dTop] = map(xEntrCenter + doorOuterW / 2, yRearIn);
  el.push(`<rect x="${dLx.toFixed(1)}" y="${dTop.toFixed(1)}" width="${(dRx - dLx).toFixed(1)}" height="${(dBot - dTop).toFixed(1)}" fill="#12161c" stroke="#8a95a5" stroke-width="1"/>`);
  const rOutPx = doorOuterW * s;
  el.push(`<line x1="${dLx.toFixed(1)}" y1="${dTop.toFixed(1)}" x2="${dLx.toFixed(1)}" y2="${(dTop - rOutPx).toFixed(1)}" stroke="#e8e6e3" stroke-width="1.3"/>`);
  el.push(`<path d="M ${dRx.toFixed(1)},${dTop.toFixed(1)} A ${rOutPx.toFixed(1)},${rOutPx.toFixed(1)} 0 0,0 ${dLx.toFixed(1)},${(dTop - rOutPx).toFixed(1)}" fill="none" stroke="#e8e6e3" stroke-width="0.8" stroke-dasharray="3,2"/>`);
  const yDoorMid = (yRearIn + yVestFront) / 2;
  const [iLx, iTop] = map(xVestR, yDoorMid + doorInnerW / 2);
  const [iRx, iBot] = map(xR239, yDoorMid - doorInnerW / 2);
  el.push(`<rect x="${iLx.toFixed(1)}" y="${iTop.toFixed(1)}" width="${(iRx - iLx).toFixed(1)}" height="${(iBot - iTop).toFixed(1)}" fill="#171c24" stroke="#8a95a5" stroke-width="1"/>`);
  const rInPx = doorInnerW * s;
  el.push(`<line x1="${iRx.toFixed(1)}" y1="${iBot.toFixed(1)}" x2="${(iRx + rInPx).toFixed(1)}" y2="${iBot.toFixed(1)}" stroke="#e8e6e3" stroke-width="1.3"/>`);
  el.push(`<path d="M ${iRx.toFixed(1)},${iTop.toFixed(1)} A ${rInPx.toFixed(1)},${rInPx.toFixed(1)} 0 0,1 ${(iRx + rInPx).toFixed(1)},${iBot.toFixed(1)}" fill="none" stroke="#e8e6e3" stroke-width="0.8" stroke-dasharray="3,2"/>`);

  // Firing cones (60° each)
  for (const em of spec.embrasures) {
    const [tx, ty] = map(em.outXY[0], em.outXY[1]);
    const coneLen = 1.65 * s;
    const ang = Math.atan2(em.fireDir[1], em.fireDir[0]);
    const x1 = tx + coneLen * Math.cos(ang - Math.PI / 6), y1 = ty - coneLen * Math.sin(ang - Math.PI / 6);
    const x2 = tx + coneLen * Math.cos(ang + Math.PI / 6), y2 = ty - coneLen * Math.sin(ang + Math.PI / 6);
    el.push(`<path d="M ${tx.toFixed(1)},${ty.toFixed(1)} L ${x1.toFixed(1)},${y1.toFixed(1)} A ${coneLen.toFixed(1)},${coneLen.toFixed(1)} 0 0,0 ${x2.toFixed(1)},${y2.toFixed(1)} Z" fill="rgba(107,154,196,0.10)" stroke="#6b9ac4" stroke-width="0.95" stroke-dasharray="4,3"/>`);
  }

  for (const p of spec.periscopes) {
    const [px, py] = map(p.x, p.y);
    el.push(`<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="4.5" fill="none" stroke="#d9a441" stroke-width="1.2" stroke-dasharray="2,2"/>`);
  }

  // R241A defense embrasure & fresh-air intake grille in vestibule front wall
  const { yBaffleFront } = spec.coords;
  const [eVx0, eVy0] = map(spec.entrEmbr.xVest - spec.entrEmbr.w / 2, yVestFront);
  const [eVx1, eVy1] = map(spec.entrEmbr.xVest + spec.entrEmbr.w / 2, yVestFront);
  const [eRx0, eRy0] = map(spec.entrEmbr.xRoom - spec.entrEmbr.innerW / 2, yBaffleFront);
  const [eRx1] = map(spec.entrEmbr.xRoom + spec.entrEmbr.innerW / 2, yBaffleFront);
  el.push(`<polygon points="${eVx0.toFixed(1)},${eVy0.toFixed(1)} ${eVx1.toFixed(1)},${eVy1.toFixed(1)} ${eRx1.toFixed(1)},${eRy0.toFixed(1)} ${eRx0.toFixed(1)},${eRy0.toFixed(1)}" fill="#171c24" stroke="#8a95a5" stroke-width="0.9"/>`);
  const [viX0, viY0] = map(spec.ventIntake.x - spec.ventIntake.w / 2, yVestFront);
  const [viX1, viY1] = map(spec.ventIntake.x + spec.ventIntake.w / 2, yBaffleFront);
  el.push(`<line x1="${((viX0 + viX1) / 2).toFixed(1)}" y1="${viY0.toFixed(1)}" x2="${((viX0 + viX1) / 2).toFixed(1)}" y2="${viY1.toFixed(1)}" stroke="#6b9ac4" stroke-width="2" stroke-dasharray="2,2"/>`);
  el.push(`<rect x="${viX0.toFixed(1)}" y="${(viY0 - 3).toFixed(1)}" width="${(viX1 - viX0).toFixed(1)}" height="3" fill="#6b9ac4"/>`);

  // Grenade chute C
  if (spec.opts.details.grenadeChute !== false) {
    const [cx0, cy0] = map(spec.grenadeChute.inXY[0], spec.grenadeChute.inXY[1]);
    const [cx1, cy1] = map(spec.grenadeChute.outXY[0], spec.grenadeChute.outXY[1]);
    el.push(`<line x1="${cx0.toFixed(1)}" y1="${cy0.toFixed(1)}" x2="${cx1.toFixed(1)}" y2="${cy1.toFixed(1)}" stroke="#d97762" stroke-width="2.4" stroke-dasharray="3,2"/>`);
    el.push(`<circle cx="${cx0.toFixed(1)}" cy="${cy0.toFixed(1)}" r="3.2" fill="#d97762"/>`);
  }

  // Exhaust vents (height per rokVystavby)
  for (const ev of spec.exhaustVents) {
    const [ex0, ey0] = map(ev.inXY[0], ev.inXY[1]);
    const [ex1, ey1] = map(ev.outXY[0], ev.outXY[1]);
    el.push(`<line x1="${ex0.toFixed(1)}" y1="${ey0.toFixed(1)}" x2="${ex1.toFixed(1)}" y2="${ey1.toFixed(1)}" stroke="#6b9ac4" stroke-width="1.6" stroke-dasharray="2,2"/>`);
  }

  const [lRaw, yTop] = map(xEarTip, yFrontOut), [rRaw, yBot] = map(xDirectOut, yRearOut);
  const xL = Math.min(lRaw, rRaw), xR = Math.max(lRaw, rRaw);
  el.push(dimLineH(xL, xR, yBot + 32, `celková šířka ${fmtDual(wEars, spec)}`, yBot));
  el.push(dimLineV(xR + 28, yTop, yBot, fmtDual(dTotal, spec), xR, '#d9a441'));
  el.push(`<text x="18" y="${H - 14}" fill="#8f9aa8" font-size="9.5" font-family="Inter, sans-serif">Stěny: čelo ${fmtM(tFront)} / ${fmtM(tFrontDir)} · boční ${fmtM(tSide)} · týl ${fmtM(tRear)} m · úhel ${spec.bAngle}° · rok ${spec.opts.rokVystavby} · posádka 4 muži</text>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Půdorys ${spec.name}">${svgDefs('plan')}${el.join('\n')}</svg>`;
}

export function renderLO37BSection1SVG(spec) {
  const W = 760, H = 390, s = 54, cx = W / 2 - 15, yGround = 308;
  const map = (x, z) => [cx + x * s, yGround - z * s];
  const { wEars, hFloor, hInt, hRoof, hKorpus, hTotal, rRoof } = spec.dimsM;
  const { xEarTip, xFlankOut, xDirectOut, xIntL, xIntR } = spec.coords;
  const el = [];
  el.push(`<rect width="${W}" height="${H}" fill="#12161c"/>`, `<rect width="${W}" height="${H}" fill="url(#grid-sec1)"/>`);
  el.push(`<text x="18" y="24" fill="#e8e6e3" font-size="13" font-weight="600" font-family="Inter, sans-serif">PODÉLNÝ ŘEZ I–I' — ${spec.name}</text>`);
  el.push(`<text x="18" y="40" fill="#8f9aa8" font-size="10" font-family="JetBrains Mono, monospace">Ochranné ucho na boční straně + přímá střílna · Světlá výška ${fmtM(hInt)} m · Strop ${fmtM(hRoof)} m</text>`);
  el.push(`<line x1="20" y1="${yGround}" x2="${W - 20}" y2="${yGround}" stroke="#4e5968" stroke-width="1" stroke-dasharray="6,3"/>`);

  const [e1, yTop] = map(xEarTip, hTotal), [e2] = map(xDirectOut, 0);
  const [b1] = map(xFlankOut, 0), [b2] = map(xDirectOut, 0);
  const [, yCeil] = map(0, hKorpus), [, yFl] = map(0, hFloor);
  const eL = Math.min(e1, e2), eR = Math.max(e1, e2), bL = Math.min(b1, b2), bR = Math.max(b1, b2);
  el.push(`<rect x="${eL.toFixed(1)}" y="${yTop.toFixed(1)}" width="${(eR - eL).toFixed(1)}" height="${(yGround - yTop).toFixed(1)}" rx="${(rRoof * s * 0.7).toFixed(1)}" fill="#1a2029" stroke="#536070" stroke-width="1.2" stroke-dasharray="5,3"/>`);
  el.push(`<rect x="${bL.toFixed(1)}" y="${yTop.toFixed(1)}" width="${(bR - bL).toFixed(1)}" height="${(yGround - yTop).toFixed(1)}" rx="${(rRoof * s * 0.7).toFixed(1)}" fill="url(#hatch-sec1)" stroke="#d9a441" stroke-width="1.8"/>`);
  const [i1] = map(xIntL, 0), [i2] = map(xIntR, 0);
  el.push(`<rect x="${Math.min(i1, i2).toFixed(1)}" y="${yCeil.toFixed(1)}" width="${Math.abs(i2 - i1).toFixed(1)}" height="${(yFl - yCeil).toFixed(1)}" fill="#141920" stroke="#8a95a5" stroke-width="1.1"/>`);
  el.push(dimLineV(eR + 24, yTop, yGround, fmtDual(hTotal, spec), eR, '#d9a441'));
  el.push(dimLineH(eL, eR, yGround + 30, `celková šířka přes ucho ${fmtDual(wEars, spec)}`, yGround));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Řez I-I' ${spec.name}">${svgDefs('sec1')}${el.join('\n')}</svg>`;
}

export function renderLO37BSection2SVG(spec) {
  const W = 760, H = 390, s = 66, xFront = 220, yGround = 302;
  const map = (yModel, z) => [xFront + (-yModel) * s, yGround - z * s];
  const { dTotal, hFloor, hInt, hRoof, hKorpus, hTotal, rRoof } = spec.dimsM;
  const { yFrontIn, yRearIn, yRearOut } = spec.coords;
  const el = [];
  el.push(`<rect width="${W}" height="${H}" fill="#12161c"/>`, `<rect width="${W}" height="${H}" fill="url(#grid-sec2)"/>`);
  el.push(`<text x="18" y="24" fill="#e8e6e3" font-size="13" font-weight="600" font-family="Inter, sans-serif">PŘÍČNÝ ŘEZ II–II' — ${spec.name}</text>`);
  el.push(`<text x="18" y="40" fill="#8f9aa8" font-size="10" font-family="JetBrains Mono, monospace">Přímá střílna → střelecká místnost → týlní stěna (${fmtM(dTotal)} m)</text>`);
  el.push(`<line x1="20" y1="${yGround}" x2="${W - 20}" y2="${yGround}" stroke="#4e5968" stroke-width="1" stroke-dasharray="6,3"/>`);
  const [xRear, yTop] = map(yRearOut, hTotal), [xFIn, yCeil] = map(yFrontIn, hKorpus), [xRIn, yFl] = map(yRearIn, hFloor);
  el.push(`<rect x="${xFront.toFixed(1)}" y="${yTop.toFixed(1)}" width="${(xRear - xFront).toFixed(1)}" height="${(yGround - yTop).toFixed(1)}" rx="${(rRoof * s * 0.7).toFixed(1)}" fill="url(#hatch-sec2)" stroke="#d9a441" stroke-width="1.8"/>`);
  el.push(`<rect x="${xFIn.toFixed(1)}" y="${yCeil.toFixed(1)}" width="${(xRIn - xFIn).toFixed(1)}" height="${(yFl - yCeil).toFixed(1)}" fill="#141920" stroke="#8a95a5" stroke-width="1.1"/>`);
  el.push(dimLineH(xFront, xRear, yGround + 30, `hloubka ${fmtDual(dTotal, spec)}`, yGround));
  el.push(dimLineV(xRear + 28, yTop, yGround, fmtDual(hTotal, spec), xRear, '#d9a441'));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Řez II-II' ${spec.name}">${svgDefs('sec2')}${el.join('\n')}</svg>`;
}
