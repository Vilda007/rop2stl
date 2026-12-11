// to-tvrz.js — Parametric SSOT + Watertight 3D Builder + CAD SVG Blueprints for
// TO — Dělostřelecké tvrze, věže a zvony:
//   1. zvon      — Pancéřový zvon AJ/N (v betonovém límci nebo samostatný ocelový odlitek)
//   2. vez-ro    — Objekt pro otočnou výsuvnou dělostřeleckou věž RO (2× 10cm houfnice, odolnost IV)
//   3. del-srub  — Tvrzový dělostřelecký srub (3× 10cm houfnice vz. 38, odolnost IV, krakorec + příkop)
//   4. vchodovy  — Vchodový objekt dělostřelecké tvrze (typ Bouda K-S 22a Krok, vjezd 3,7 m + překladiště)
// Primary sources: data/to-dims.json, data/to-prehled.json, data/sources/plany/srub-bouda-krok.jpg

import { MeshBuilder, ensureCCW, ensureCW, addLegoFloorTop } from '../geometry/polygon-ops.js?v=202612111520';
import {
  MATERIAL_COLORS, mergeAll, findSegmentContaining, openingRingOnSegment, centeredRectRing,
  roundPolygonCorners, addSteppedEmbrasureInsert, addRoundedRoofLoft,
  addRoofGrassCap, addSoldier1938, addGenericBottomStamp,
  fmtM, fmtDual, ptsToPath, svgDefs, dimLineH, dimLineV,
} from '../mesh/lo-shared.js?v=202612111730';
import { addArmoredBellOrCupola, addWallWithMultiOpenings } from './to-srub.js?v=202612111730';

export const TO_TVRZ_SWITCHERS = [
  {
    key: 'tvrzObject',
    label: 'Objekt dělostřelecké tvrze',
    options: [
      { value: 'vez-ro',   label: 'Dělostřelecká věž RO (odolnost IV)' },
      { value: 'del-srub', label: 'Dělostřelecký srub (3× 10cm houfnice)' },
      { value: 'vchodovy', label: 'Vchodový objekt (K-S 22a Krok)' },
      { value: 'zvon',     label: 'Pancéřový zvon AJ/N (detail)' },
    ],
  },
  {
    key: 'turretPos',
    label: 'Poloha otočné výsuvné věže RO',
    conditional: true,
    showWhen: (st) => st.tvrzObject === 'vez-ro',
    options: [
      { value: 'vysunuta', label: 'Vysunutá (palebná poloha)' },
      { value: 'zasunuta', label: 'Zasunutá (krytá v předpancíři)' },
    ],
  },
  {
    key: 'zvonMount',
    label: 'Osazení pancéřového zvonu',
    conditional: true,
    showWhen: (st) => st.tvrzObject === 'zvon',
    options: [
      { value: 's-betonem',  label: 'V betonovém stropním límci' },
      { value: 'samostatny', label: 'Samostatný ocelový odlitek' },
    ],
  },
];

/**
 * Watertight 10cm Fortress Howitzer vz. 38 (Y) inside a casemate bay aimed strictly along fireDir at zAxisM.
 */
function addHowitzer10cm(metalMb, woodMb, embrInXY, fireDir, hFloor, zAxisM) {
  const ux = fireDir[0], uy = fireDir[1];
  const tx = -uy, ty = ux;
  const ang = Math.atan2(uy, ux);
  const cx = embrInXY[0] - ux * 1.45, cy = embrInXY[1] - uy * 1.45;

  // Massive traversing pedestal & arc base anchored to casemate floor
  metalMb.addRotatedBox(cx, cy, 1.45, 1.35, ang, hFloor - 0.01, hFloor + 0.42);
  metalMb.addRotatedBox(cx + ux * 0.25, cy + uy * 0.25, 0.95, 0.85, ang, hFloor + 0.40, zAxisM - 0.28);
  // Heavy recoil cradle & breech block
  metalMb.addRotatedBox(cx + ux * 0.15, cy + uy * 0.15, 1.55, 0.48, ang, zAxisM - 0.26, zAxisM + 0.22);
  // Armored spherical-shield front plate
  metalMb.addRotatedBox(embrInXY[0] - ux * 0.22, embrInXY[1] - uy * 0.22, 0.18, 1.28, ang, zAxisM - 0.45, zAxisM + 0.45);
  // 10cm howitzer barrel centered strictly at z = zAxisM
  metalMb.addRotatedBox(embrInXY[0] + ux * 0.45, embrInXY[1] + uy * 0.45, 2.30, 0.20, ang, zAxisM - 0.10, zAxisM + 0.10);
  // Recoil cylinder beneath barrel
  metalMb.addRotatedBox(embrInXY[0] - ux * 0.10, embrInXY[1] - uy * 0.10, 1.35, 0.22, ang, zAxisM - 0.30, zAxisM - 0.12);
  // Side loading tray
  woodMb.addRotatedBox(cx - ux * 0.95 + tx * 0.55, cy - uy * 0.95 + ty * 0.55, 0.72, 0.50, ang, hFloor - 0.01, hFloor + 0.78);
}

/**
 * Watertight retractable/rotating armored artillery turret RO (twin 10cm howitzers) + steel glacis ring (předpancíř).
 */
function addArtilleryTurretRO(metalMb, concreteMb, cx, cy, zRoof, isRaised) {
  const segs = 32;
  // 1. Massive sloped concrete apron around steel glacis collar
  concreteMb.addFrustum(cx, cy, 4.10, 3.25, zRoof - 0.15, zRoof + 0.38, segs);
  // 2. Cast-steel fixed glacis armor ring (předpancíř, Ø 6.20 m)
  metalMb.addFrustum(cx, cy, 3.22, 2.75, zRoof + 0.24, zRoof + 0.66, segs);

  // 3. Rotating armored turret dome (Ø 4.80 m, r = 2.40 m)
  const rTurret = 2.40;
  const lift = isRaised ? 1.05 : 0.00;
  const zCylBot = zRoof + 0.45;
  const zCylTop = zRoof + 0.72 + lift;
  const domeH   = 0.78;

  const profile = [
    [rTurret, zCylBot],
    [rTurret, zCylTop],
  ];
  const domeSteps = 6;
  for (let s = 1; s < domeSteps; s++) {
    const phi = (Math.PI / 2) * (s / domeSteps);
    profile.push([rTurret * Math.cos(phi), zCylTop + domeH * Math.sin(phi)]);
  }
  const rings = profile.map(([rad, z]) => {
    const ring = [];
    for (let k = 0; k < segs; k++) {
      const a = (2 * Math.PI * k) / segs;
      ring.push(metalMb.addVertex(cx + rad * Math.cos(a), cy + rad * Math.sin(a), z));
    }
    return ring;
  });
  const botCenter = metalMb.addVertex(cx, cy, zCylBot);
  for (let k = 0; k < segs; k++) metalMb.addTri(botCenter, rings[0][(k + 1) % segs], rings[0][k]);
  for (let j = 0; j < rings.length - 1; j++) {
    const ra = rings[j], rb = rings[j + 1];
    for (let k = 0; k < segs; k++) {
      const kn = (k + 1) % segs;
      metalMb.addQuadIdx(ra[k], ra[kn], rb[kn], rb[k]);
    }
  }
  const topPole = metalMb.addVertex(cx, cy, zCylTop + domeH);
  const rTop = rings[rings.length - 1];
  for (let k = 0; k < segs; k++) metalMb.addTri(rTop[k], rTop[(k + 1) % segs], topPole);

  // 4. When raised: protruding armored twin-howitzer embrasure shroud + twin 10cm howitzer barrels facing +Y!
  if (isRaised) {
    const zGun = zCylBot + 0.78;
    // Armored turret embrasure hood
    metalMb.addBox(cx - 0.92, cy + rTurret - 0.35, zGun - 0.32, cx + 0.92, cy + rTurret + 0.22, zGun + 0.32);
    // Twin 10cm howitzer barrels (+Y firing direction, slightly elevated +8° visually represented cleanly)
    for (const sx of [-0.36, +0.36]) {
      metalMb.addBox(cx + sx - 0.11, cy + rTurret + 0.05, zGun - 0.11, cx + sx + 0.11, cy + rTurret + 2.35, zGun + 0.11);
      // Muzzle collar ring
      metalMb.addBox(cx + sx - 0.15, cy + rTurret + 2.15, zGun - 0.15, cx + sx + 0.15, cy + rTurret + 2.40, zGun + 0.15);
    }
    // Armored periscope sighting hood on turret crown
    metalMb.addCylinder(cx, cy - 0.45, 0.22, zCylTop + domeH - 0.12, zCylTop + domeH + 0.22, 14);
  }
}

/**
 * Watertight cantilevered concrete overhang (krakorec) along an X-parallel firing wall (facing +Y or -Y)
 * or Y-parallel firing wall (facing +X or -X).
 */
function addFrontKrakorecY(concreteMb, x1, x2, yWall, sideSignY, zKorpus, zTop, projD) {
  const yIn  = yWall - sideSignY * 0.18;
  const yOut = yWall + sideSignY * projD;
  const zBot = zKorpus + 0.05;
  const zSof = Math.min(zTop - 0.40, zKorpus + Math.min(projD * 0.72, 1.15));
  const zCh  = zTop - 0.28;
  const yTopIn = yOut - sideSignY * 0.28;

  const prof = sideSignY > 0
    ? [
        [yIn,    zBot],
        [yWall,  zBot],
        [yOut,   zSof],
        [yOut,   zCh],
        [yTopIn, zTop],
        [yIn,    zTop],
      ]
    : [
        [yIn,    zTop],
        [yTopIn, zTop],
        [yOut,   zCh],
        [yOut,   zSof],
        [yWall,  zBot],
        [yIn,    zBot],
      ];

  const xMin = Math.min(x1, x2), xMax = Math.max(x1, x2);
  const n = prof.length;
  const ringA = prof.map(([y, z]) => concreteMb.addVertex(xMin, y, z));
  const ringB = prof.map(([y, z]) => concreteMb.addVertex(xMax, y, z));

  // Sweep along +X: right-hand rule check -> for prof CCW in (Y,Z), outward normal along X is (-X for A, +X for B)
  // Wait: if prof is CCW in (Y, Z), (p[i+1]-p[i]) in (Y,Z) x (+X) = (0, dz, -dy) -> outward if we orient ringA->ringB properly!
  // Let's make sure outward normals point OUTWARD:
  // If p0->p1 is +Y, and ringA->ringB is +X: quad(A[i], B[i], B[j], A[j]) has normal (+X) x (+Y) = +Z (inward for bottom edge!).
  // So quad(A[i], A[j], B[j], B[i]) has normal (+Y) x (+X) = -Z (OUTWARD for bottom edge!!).
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    concreteMb.addQuadIdx(ringA[i], ringA[j], ringB[j], ringB[i]);
  }
  for (let i = 1; i < n - 1; i++) {
    concreteMb.addTri(ringA[0], ringA[i + 1], ringA[i]); // xMin cap (-X normal)
    concreteMb.addTri(ringB[0], ringB[i], ringB[i + 1]); // xMax cap (+X normal)
  }
}

export function computeTOTvrzSpec(rawOpts = {}) {
  const tvrzObject = ['vez-ro', 'del-srub', 'vchodovy', 'zvon'].includes(rawOpts.tvrzObject) ? rawOpts.tvrzObject : 'vez-ro';
  const turretPos  = rawOpts.turretPos === 'zasunuta' ? 'zasunuta' : 'vysunuta';
  const zvonMount  = rawOpts.zvonMount === 'samostatny' ? 'samostatny' : 's-betonem';
  const mode       = rawOpts.mode === 'interior' ? 'interior' : 'exterior';
  const defaultScale = tvrzObject === 'zvon' ? 72 : 160;
  const scaleDenom = Math.max(5, Number(rawOpts.scaleDenom) || defaultScale);
  const mmPerM     = 1000 / scaleDenom;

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
  if (rawOpts.lego) for (const k of Object.keys(equipment)) equipment[k] = false; // LEGO studs: vybavení kolizní

  // --- Branch 1: Samostatný pancéřový zvon AJ/N ---
  if (tvrzObject === 'zvon') {
    const isEmbedded = zvonMount === 's-betonem';
    const rOuter = 1.05; // Ø 2.10 m outer steel diameter (30 cm steel wall, Ø 1.50 m inner)
    const rInner = 0.75;
    const wBody = isEmbedded ? 4.40 : 2.50;
    const dTotal = isEmbedded ? 4.40 : 2.50;
    const hFloor = isEmbedded ? 1.50 : 1.35; // Lower skirt / concrete roof slab thickness
    const hExposed = 1.05;
    const hTotal = hFloor + hExposed;

    return {
      id: 'to-tvrze-zvony',
      engine: 'to-tvrz',
      tvrzObject, zvonMount, isEmbedded,
      name: isEmbedded ? 'TO — Pancéřový zvon AJ/N v betonovém límci' : 'TO — Samostatný pancéřový zvon AJ/N (ocelový odlitek)',
      scaleDenom, mmPerM,
      opts: { mode, scaleDenom, tvrzObject, zvonMount, provedeni: 'IV', details, equipment, lego: !!rawOpts.lego },
      dimsM: {
        wEars: wBody, wBody, wInt: rInner * 2, dTotal, dInt: rInner * 2,
        tFront: 0.30, tSide: 0.30, tRear: 0.30, hFloor, hInt: 1.90, hRoof: hExposed, hKorpus: hFloor, hTotal, rRoof: 0.20,
        doorOuterW: 0.70, doorOuterH: 0.70, rOuter, rInner, hExposed,
      },
      dimsMm: {
        wEars: +(wBody * mmPerM).toFixed(1), wBody: +(wBody * mmPerM).toFixed(1), wInt: +(rInner * 2 * mmPerM).toFixed(1),
        dTotal: +(dTotal * mmPerM).toFixed(1), dInt: +(rInner * 2 * mmPerM).toFixed(1),
        tFront: +(0.30 * mmPerM).toFixed(1), tSide: +(0.30 * mmPerM).toFixed(1), tRear: +(0.30 * mmPerM).toFixed(1),
        hFloor: +(hFloor * mmPerM).toFixed(1), hInt: +(1.90 * mmPerM).toFixed(1), hRoof: +(hExposed * mmPerM).toFixed(1),
        hKorpus: +(hFloor * mmPerM).toFixed(1), hTotal: +(hTotal * mmPerM).toFixed(1),
        doorOuterW: +(0.70 * mmPerM).toFixed(1), doorOuterH: +(0.70 * mmPerM).toFixed(1),
      },
      warnings: [], doorsRecommended: false,
      variant: { id: isEmbedded ? 'Zvon-beton' : 'Zvon-odlitek', angleDeg: 180 },
    };
  }

  // --- Branch 2: Objekt pro otočnou výsuvnou dělostřeleckou věž RO (odolnost IV) ---
  if (tvrzObject === 'vez-ro') {
    const isRaised = turretPos === 'vysunuta';
    const tWall = 3.50, hRoof = 3.50, hFloor = 1.40, hInt = 2.60;
    const hKorpus = hFloor + hInt; // 4.00 m
    const hTotal  = hKorpus + hRoof; // 7.50 m
    const rRoof   = 0.45;
    const halfW = 8.40, yFront = 0.00, yRear = -15.60;
    const wBody = halfW * 2; // 16.80 m
    const dTotal = -yRear;   // 15.60 m
    const ch = 2.40;
    const rawOuter = ensureCCW([
      [-halfW + ch, yRear],
      [+halfW - ch, yRear],
      [+halfW,      yRear + ch],
      [+halfW,      yFront - ch],
      [+halfW - ch, yFront],
      [-halfW + ch, yFront],
      [-halfW,      yFront - ch],
      [-halfW,      yRear + ch],
    ]);
    const cornerRadii = rawOuter.map(() => 0.25);
    const outerRing = roundPolygonCorners(rawOuter, cornerRadii, 2);

    // Circular/octagonal interior turret well + shaft room
    const rWell = 4.50;
    const wellY = -7.60;
    const roomPolyPts = [];
    for (let k = 0; k < 16; k++) {
      const a = (2 * Math.PI * k) / 16;
      roomPolyPts.push([rWell * Math.cos(a), wellY + rWell * Math.sin(a)]);
    }
    const roomPolyCCW = ensureCCW(roomPolyPts);

    const pins = {
      r: Math.min(0.28, Math.max(0.16, 1.4 / mmPerM)),
      h: Math.min(0.45, Math.max(0.28, 2.5 / mmPerM)),
      clearR: 0.30 / mmPerM,
      clearH: 0.35 / mmPerM,
      list: [
        { x: -5.50, y: -2.20 },
        { x: +5.50, y: -2.20 },
        { x: -5.50, y: -13.20 },
        { x: +5.50, y: -13.20 },
      ],
    };

    return {
      id: 'to-tvrze-zvony',
      engine: 'to-tvrz',
      tvrzObject, turretPos, isRaised,
      name: `TO — Dělostřelecká otočná věž RO (${isRaised ? 'vysunutá' : 'zasunutá'} · odolnost IV)`,
      scaleDenom, mmPerM,
      opts: { mode, scaleDenom, tvrzObject, turretPos, provedeni: 'IV', details, equipment, lego: !!rawOpts.lego },
      dimsM: {
        wEars: wBody, wBody, wInt: rWell * 2, dTotal, dInt: rWell * 2,
        tFront: tWall, tSide: tWall, tRear: tWall, hFloor, hInt, hRoof, hKorpus, hTotal, rRoof,
        doorOuterW: 1.00, doorOuterH: 1.90,
      },
      dimsMm: {
        wEars: +(wBody * mmPerM).toFixed(1), wBody: +(wBody * mmPerM).toFixed(1), wInt: +(rWell * 2 * mmPerM).toFixed(1),
        dTotal: +(dTotal * mmPerM).toFixed(1), dInt: +(rWell * 2 * mmPerM).toFixed(1),
        tFront: +(tWall * mmPerM).toFixed(1), tSide: +(tWall * mmPerM).toFixed(1), tRear: +(tWall * mmPerM).toFixed(1),
        hFloor: +(hFloor * mmPerM).toFixed(1), hInt: +(hInt * mmPerM).toFixed(1), hRoof: +(hRoof * mmPerM).toFixed(1),
        hKorpus: +(hKorpus * mmPerM).toFixed(1), hTotal: +(hTotal * mmPerM).toFixed(1),
        doorOuterW: +(1.00 * mmPerM).toFixed(1), doorOuterH: +(1.90 * mmPerM).toFixed(1),
      },
      coords: { halfW, yFront, yRear, wellY, rWell, bellPos: { x: +4.90, y: -12.10 } },
      rawOuter, cornerRadii, outerRing, roomPolyCCW, pins,
      warnings: [], doorsRecommended: false, frontHeroCamera: true,
      variant: { id: isRaised ? 'RO-vysunuta' : 'RO-zasunuta', angleDeg: 180 },
    };
  }

  // --- Branch 3: Tvrzový dělostřelecký srub (3× 10cm houfnice vz. 38 · pilovitá stěna dle T-S 77 / MJ-S 13a · odolnost IV) ---
  if (tvrzObject === 'del-srub') {
    const tFront = 3.50, tFire = 2.20, tSide = 2.60, tRear = 2.20;
    const hFloor = 1.65, hInt = 2.75, hRoof = 3.50;
    const hKorpus = hFloor + hInt; // 4.40 m
    const hTotal  = hKorpus + hRoof; // 7.90 m
    const rRoof   = 0.36;
    const overhangD = 1.70, ditchD = 2.20;

    // Autentický pilovitý (stupňovitý) půdorys dle T-S 77 Stachelberg & MJ-S 13a:
    //   - Levé čelní ucho (x = -18..-5.5) kryje celý objekt od nepřítele a nese levý zvon Zlk
    //   - 3 stupňovitě zalomené dělové střílny (1.D, 2.D, 3.D) s úhlem palby +26,6° od +Y (normála [0.447, 0.894])
    //   - Pravý zvonový bastion (x = +10.5..+18) s druhým zvonem Zlk + krycí střílnou LK do příkopu
    const xLeft = -18.00, xRight = +18.00;
    const yFire = 0.40, yRear = -13.20;
    const wBody = xRight - xLeft; // 36.0 m
    const dTotal = yFire - yRear; // 13.6 m

    const rawOuter = ensureCCW([
      [xLeft + 2.00,  yRear],
      [xRight - 2.00, yRear],
      [xRight,        yRear + 2.00],
      [xRight,        -3.20],
      [+15.60,        -1.60],
      [+10.50,        -1.60],  // začátek 3.D pilovité střílny
      [+6.50,         +0.40],  // konec 3.D (len 4.47 m, normála [+0.447, +0.894])
      [+4.50,         -1.60],  // odskok 3.D -> 2.D (len 2.83 m)
      [+0.50,         +0.40],  // konec 2.D (len 4.47 m)
      [-1.50,         -1.60],  // odskok 2.D -> 1.D (len 2.83 m)
      [-5.50,         +0.40],  // konec 1.D (len 4.47 m)
      [-15.50,        +0.40],  // čelní ochranné ucho
      [xLeft,         -2.10],
      [xLeft,         yRear + 2.00],
    ]);
    const cornerRadii = rawOuter.map(() => 0.22);
    const outerRing = roundPolygonCorners(rawOuter, cornerRadii, 2);

    // Vnitřní půdorys přesně kopíruje pilovité čelo (stěna tFire = 2,20 m kolmo na každou ze 3 dělových střílen!)
    const nxF = 2.0 / Math.hypot(4.0, 2.0); // 0.4472136
    const nyF = 4.0 / Math.hypot(4.0, 2.0); // 0.8944272
    const offIn = (p) => [p[0] - nxF * tFire, p[1] - nyF * tFire];
    const xInL = xLeft + tFront;  // -14.50
    const xInR = xRight - tSide;  // +15.40
    const yInR = yRear + tRear;   // -11.00
    const yInF = -2.80;

    // 3 dělové střílny (1.D, 2.D, 3.D) přesně uprostřed každé pilovité plochy, kolmo k ploše!
    const zEmbr = hFloor + 1.48;
    const baySpecs = [
      { id: '1.D', a: [-1.50, -1.60], b: [-5.50, +0.40] },
      { id: '2.D', a: [+4.50, -1.60], b: [+0.50, +0.40] },
      { id: '3.D', a: [+10.50, -1.60], b: [+6.50, +0.40] },
    ];
    // Vnitřní místnost má 3 rovnoběžné vnitřní pilovité stěny přesně o tFire za každou venkovní plochou!
    const roomPolyCCW = ensureCCW([
      [xInL,  yInR],
      [xInR,  yInR],
      [xInR,  -4.60],
      offIn([+10.50, -1.60]),
      offIn([+6.50,  +0.40]),
      offIn([+4.50,  -1.60]),
      offIn([+0.50,  +0.40]),
      offIn([-1.50,  -1.60]),
      offIn([-5.50,  +0.40]),
      [xInL,  -2.20],
    ]);

    const embrasures = baySpecs.map((bs) => {
      const mx = (bs.a[0] + bs.b[0]) / 2, my = (bs.a[1] + bs.b[1]) / 2;
      const inPt = offIn([mx, my]);
      return {
        id: bs.id,
        outXY: [mx, my],
        inXY:  inPt,
        fireDir: [nxF, nyF],
        z: zEmbr,
        wallT: tFire,
        concreteOuterW: 2.25,
        concreteOuterH: 1.46,
        innerW: 1.72,
        innerH: 1.16,
        steps: [
          { d: 0.00, w: 2.12, h: 1.34 },
          { d: 0.45, w: 1.68, h: 1.04 },
          { d: 0.95, w: 1.24, h: 0.76 },
          { d: 1.50, w: 0.84, h: 0.54 },
        ],
      };
    });
    const bayXs = embrasures.map(e => e.inXY[0]);

    const bells = [
      { kind: 'Zlk (AJ/N)', x: -13.20, y: -5.40, rOuter: 1.08, hExposed: 1.05 },
      { kind: 'Zlk (AJ/N)', x: +14.00, y: -6.20, rOuter: 1.08, hExposed: 1.05 },
    ];

    const pins = {
      r: Math.min(0.28, Math.max(0.16, 1.4 / mmPerM)),
      h: Math.min(0.45, Math.max(0.28, 2.5 / mmPerM)),
      clearR: 0.30 / mmPerM,
      clearH: 0.35 / mmPerM,
      list: [
        { x: -13.0, y: yRear + 1.10 },
        { x: +13.0, y: yRear + 1.10 },
        { x: -12.0, y: -0.90 },
        { x: +13.2, y: -3.20 },
      ],
    };

    return {
      id: 'to-tvrze-zvony',
      engine: 'to-tvrz',
      tvrzObject,
      name: 'TO — Tvrzový dělostřelecký srub (3× 10cm houfnice · T-S 77 · odolnost IV)',
      scaleDenom, mmPerM,
      opts: { mode, scaleDenom, tvrzObject, provedeni: 'IV', details, equipment, lego: !!rawOpts.lego },
      dimsM: {
        wEars: wBody, wBody, wInt: xInR - xInL, dTotal, dInt: yInF - yInR,
        tFront, tSide: tFire, tRear, hFloor, hInt, hRoof, hKorpus, hTotal, rRoof,
        doorOuterW: 1.20, doorOuterH: 2.00, overhangD, ditchD,
      },
      dimsMm: {
        wEars: +(wBody * mmPerM).toFixed(1), wBody: +(wBody * mmPerM).toFixed(1), wInt: +((xInR - xInL) * mmPerM).toFixed(1),
        dTotal: +(dTotal * mmPerM).toFixed(1), dInt: +((yInF - yInR) * mmPerM).toFixed(1),
        tFront: +(tFront * mmPerM).toFixed(1), tSide: +(tFire * mmPerM).toFixed(1), tRear: +(tRear * mmPerM).toFixed(1),
        hFloor: +(hFloor * mmPerM).toFixed(1), hInt: +(hInt * mmPerM).toFixed(1), hRoof: +(hRoof * mmPerM).toFixed(1),
        hKorpus: +(hKorpus * mmPerM).toFixed(1), hTotal: +(hTotal * mmPerM).toFixed(1),
        doorOuterW: +(1.20 * mmPerM).toFixed(1), doorOuterH: +(2.00 * mmPerM).toFixed(1),
      },
      coords: { xLeft, xRight, yFire, yRear, xInL, xInR, yInF, yInR, bayXs },
      rawOuter, cornerRadii, outerRing, roomPolyCCW, embrasures, bells, pins,
      warnings: [], doorsRecommended: false, frontHeroCamera: true,
      variant: { id: 'Del-srub-IV', angleDeg: 180 },
    };
  }

  // --- Branch 4: Vchodový objekt dělostřelecké tvrze (typ Bouda K-S 22a Krok / Stachelberg T-S 80a) ---
  const tFront = 2.50, tSide = 2.00, tRear = 2.00;
  const hFloor = 0.65, hInt = 3.85, hRoof = 2.80; // Tall 3.85 m hall for truck portal (3.70 × 3.45 m!)
  const hKorpus = hFloor + hInt; // 4.50 m
  const hTotal  = hKorpus + hRoof; // 7.30 m
  const rRoof   = 0.38;
  const halfW = 10.80, wBody = halfW * 2; // 21.60 m
  const yPortal = 0.00, yRear = -13.60;
  const dTotal = -yRear; // 13.60 m

  const rawOuter = ensureCCW([
    [-halfW + 1.60, yRear],
    [+halfW - 1.60, yRear],
    [+halfW,        yRear + 1.60],
    [+halfW,        yPortal - 1.20],
    [+halfW - 1.20, yPortal],
    [-halfW + 1.20, yPortal],
    [-halfW,        yPortal - 1.20],
    [-halfW,        yRear + 1.60],
  ]);
  const cornerRadii = rawOuter.map(() => 0.22);
  const outerRing = roundPolygonCorners(rawOuter, cornerRadii, 2);

  const xInL = -halfW + tSide;
  const xInR = +halfW - tSide;
  const yInF = yPortal - tFront;
  const yInR = yRear + tRear;
  const roomPolyCCW = ensureCCW([
    [xInL, yInR],
    [xInR, yInR],
    [xInR, yInF],
    [xInL, yInF],
  ]);

  // Vjezd pro nákladní auta (3,70 × 3,45 m) + vedlejší pěší vchod (0,95 × 2,05 m) + 2 obranné střílny (L1 + LK)
  const portalX = -1.60, portalW = 3.70, portalH = 3.45, portalSillZ = hFloor + 0.04;
  const pedX = +2.10, pedW = 0.96, pedH = 2.05, pedSillZ = hFloor + 0.06;
  const embrasures = [
    {
      id: 'L1-obrana', outXY: [+6.20, yPortal], inXY: [+6.20, yInF], fireDir: [0, +1],
      z: hFloor + 1.55, wallT: tFront, concreteOuterW: 1.48, concreteOuterH: 1.04, innerW: 1.08, innerH: 0.80,
      steps: [
        { d: 0.00, w: 1.38, h: 0.94 },
        { d: 0.45, w: 1.02, h: 0.70 },
        { d: 0.95, w: 0.70, h: 0.50 },
        { d: 1.55, w: 0.42, h: 0.32 },
      ],
    },
    {
      id: 'LK-obrana', outXY: [-6.80, yPortal], inXY: [-6.80, yInF], fireDir: [0, +1],
      z: hFloor + 1.55, wallT: tFront, concreteOuterW: 1.05, concreteOuterH: 0.78, innerW: 0.76, innerH: 0.58,
      steps: [
        { d: 0.00, w: 0.96, h: 0.68 },
        { d: 0.45, w: 0.70, h: 0.50 },
        { d: 0.95, w: 0.48, h: 0.34 },
        { d: 1.55, w: 0.26, h: 0.20 },
      ],
    },
  ];
  // 2 pancéřové zvony Zlk (AJ/N) po stranách vjezdového portálu (dle T-S 80a / Bouda K-S 22a)
  const bells = [
    { kind: 'Zlk (AJ/N)', x: -6.80, y: -4.80, rOuter: 1.06, hExposed: 1.04 },
    { kind: 'Zlk (AJ/N)', x: +6.80, y: -4.80, rOuter: 1.06, hExposed: 1.04 },
  ];
  const pins = {
    r: Math.min(0.28, Math.max(0.16, 1.4 / mmPerM)),
    h: Math.min(0.45, Math.max(0.28, 2.5 / mmPerM)),
    clearR: 0.30 / mmPerM,
    clearH: 0.35 / mmPerM,
    list: [
      { x: -8.20, y: yRear + 1.00 },
      { x: +8.20, y: yRear + 1.00 },
      { x: -8.20, y: yPortal - 1.25 },
      { x: +8.20, y: yPortal - 1.25 },
    ],
  };

  return {
    id: 'to-tvrze-zvony',
    engine: 'to-tvrz',
    tvrzObject,
    name: 'TO — Vchodový objekt dělostřelecké tvrze (K-S 22a Krok / T-S 80a)',
    scaleDenom, mmPerM,
    opts: { mode, scaleDenom, tvrzObject, provedeni: 'IV', details, equipment, lego: !!rawOpts.lego },
    dimsM: {
      wEars: wBody, wBody, wInt: xInR - xInL, dTotal, dInt: yInF - yInR,
      tFront, tSide, tRear, hFloor, hInt, hRoof, hKorpus, hTotal, rRoof,
      doorOuterW: portalW, doorOuterH: portalH, portalSillZ,
    },
    dimsMm: {
      wEars: +(wBody * mmPerM).toFixed(1), wBody: +(wBody * mmPerM).toFixed(1), wInt: +((xInR - xInL) * mmPerM).toFixed(1),
      dTotal: +(dTotal * mmPerM).toFixed(1), dInt: +((yInF - yInR) * mmPerM).toFixed(1),
      tFront: +(tFront * mmPerM).toFixed(1), tSide: +(tSide * mmPerM).toFixed(1), tRear: +(tRear * mmPerM).toFixed(1),
      hFloor: +(hFloor * mmPerM).toFixed(1), hInt: +(hInt * mmPerM).toFixed(1), hRoof: +(hRoof * mmPerM).toFixed(1),
      hKorpus: +(hKorpus * mmPerM).toFixed(1), hTotal: +(hTotal * mmPerM).toFixed(1),
      doorOuterW: +(portalW * mmPerM).toFixed(1), doorOuterH: +(portalH * mmPerM).toFixed(1),
    },
    coords: { halfW, yPortal, yRear, xInL, xInR, yInF, yInR, portalX, portalW, portalH, portalSillZ, pedX, pedW, pedH, pedSillZ },
    rawOuter, cornerRadii, outerRing, roomPolyCCW, embrasures, bells, pins,
    warnings: [], doorsRecommended: false, frontHeroCamera: true,
    variant: { id: 'Vchodovy-IV', angleDeg: 180 },
  };
}

// ============================================================================
// BUILDER 1: Standalone / Concrete-Embedded Armored Bell AJ/N
// ============================================================================
function buildZvonModel(spec) {
  const { mmPerM, isEmbedded } = spec;
  const { hFloor, hTotal, rOuter, rInner, hExposed, wBody } = spec.dimsM;
  const { details, equipment } = spec.opts;
  const parts = {};

  const buildBase = (concreteMb, metalMb, isHollow) => {
    if (isEmbedded) {
      const half = wBody / 2;
      const rawSlab = ensureCCW([[-half, -half], [+half, -half], [+half, +half], [-half, +half]]);
      const slabRing = roundPolygonCorners(rawSlab, [0.35, 0.35, 0.35, 0.35], 3);
      addGenericBottomStamp(concreteMb, slabRing, `TO Zvon AJ/N`, mmPerM, {
        centerX: 0, centerY: 0, maxWidthM: 2.60, maxHeightM: 0.90,
      });
      if (isHollow) {
        const hole = [];
        for (let k = 0; k < 24; k++) { const a = (2 * Math.PI * k) / 24; hole.push([rInner * Math.cos(a), rInner * Math.sin(a)]); }
        const holeCW = ensureCW(hole);
        concreteMb.addHorizontalCap(ensureCCW(hole), [], 0.25, true);
        concreteMb.addHorizontalCap(slabRing, [holeCW], hFloor, true);
        for (let i = 0; i < slabRing.length; i++) concreteMb.addVerticalWall(slabRing[i], slabRing[(i + 1) % slabRing.length], 0, hFloor);
        for (let i = 0; i < holeCW.length; i++) concreteMb.addVerticalWall(holeCW[i], holeCW[(i + 1) % holeCW.length], 0.25, hFloor);
      } else {
        for (let i = 0; i < slabRing.length; i++) concreteMb.addVerticalWall(slabRing[i], slabRing[(i + 1) % slabRing.length], 0, hFloor - 0.14);
        addRoundedRoofLoft(concreteMb, rawSlab, [0.35, 0.35, 0.35, 0.35], hFloor - 0.14, hFloor, 0.14, 4, 3);
      }
    } else {
      // Standalone cast-steel bell lower buried skirt + mounting anchor flange!
      metalMb.addFrustum(0, 0, rOuter + 0.18, rOuter + 0.16, 0, 0.22, 32);
      if (isHollow) {
        // Thick hollow cylindrical steel skirt (outer rOuter, inner rInner)
        const outR = [], inR = [];
        for (let k = 0; k < 28; k++) {
          const a = (2 * Math.PI * k) / 28;
          outR.push([rOuter * Math.cos(a), rOuter * Math.sin(a)]);
          inR.push([rInner * Math.cos(a), rInner * Math.sin(a)]);
        }
        const outCCW = ensureCCW(outR), inCW = ensureCW(inR);
        metalMb.addHorizontalCap(outCCW, [], 0.20, false);
        metalMb.addHorizontalCap(ensureCCW(inR), [], 0.32, true);
        metalMb.addHorizontalCap(outCCW, [inCW], hFloor, true);
        for (let i = 0; i < outCCW.length; i++) metalMb.addVerticalWall(outCCW[i], outCCW[(i + 1) % outCCW.length], 0.20, hFloor);
        for (let i = 0; i < inCW.length; i++) metalMb.addVerticalWall(inCW[i], inCW[(i + 1) % inCW.length], 0.32, hFloor);
      } else {
        metalMb.addCylinder(0, 0, rOuter, 0.18, hFloor + 0.06, 32);
      }
    }
  };

  if (spec.opts.mode === 'exterior') {
    const concrete = new MeshBuilder(1e-5);
    const metal = new MeshBuilder(1e-5);
    buildBase(concrete, metal, false);
    addArmoredBellOrCupola(metal, isEmbedded ? concrete : null, 0, 0, hFloor, {
      isCupola: false, rOuter, hExposed, collarH: isEmbedded ? 0.24 : 0.0, segs: 32,
    });
    const printable = mergeAll([concrete, metal]);
    parts.exterior = {
      label: 'Exteriér (1 díl)',
      mesh: printable, qa: printable.verifyManifold(),
      submeshes: [
        ...(concrete.faces.length ? [{ key: 'concrete', color: MATERIAL_COLORS.concrete, positionsMm: concrete.toPositionArray(mmPerM) }] : []),
        { key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: metal.toPositionArray(mmPerM) },
      ],
    };
  } else {
    const korpC = new MeshBuilder(1e-5);
    const korpM = new MeshBuilder(1e-5);
    buildBase(korpC, korpM, true);

    const eqM = new MeshBuilder(1e-5);
    const eqW = new MeshBuilder(1e-5);
    const eqCrew = new MeshBuilder(1e-5);
    if (equipment.tables) {
      // Internal steel observer grating platform & access ladder rungs inside bell shaft!
      eqM.addCylinder(0, 0, rInner - 0.04, hFloor - 0.58, hFloor - 0.50, 20);
      for (let r = 0; r < 5; r++) {
        eqM.addBox(-0.22, -rInner + 0.06, 0.40 + r * 0.24, +0.22, -rInner + 0.14, 0.45 + r * 0.24);
      }
    }
    if (equipment.crew) {
      addSoldier1938(eqCrew, 0.0, 0.12, Math.PI / 2, hFloor - 0.50, 'commander');
    }

    // Removable armored bell dome (strecha)
    const roofC = new MeshBuilder(1e-5);
    const roofM = new MeshBuilder(1e-5);
    addArmoredBellOrCupola(roofM, isEmbedded ? roofC : null, 0, 0, hFloor, {
      isCupola: false, rOuter, hExposed, collarH: isEmbedded ? 0.22 : 0.0, segs: 32,
    });

    const korpusBare = mergeAll([korpC, korpM]);
    const equipOnly  = mergeAll([eqM, eqW, eqCrew]);
    const korpusFull = mergeAll([korpC, korpM, eqM, eqW, eqCrew]);
    const roofFull   = mergeAll([roofC, roofM]);

    parts.korpus = {
      label: isEmbedded ? 'Betonová šachta zvonu' : 'Spodní tělo zvonu',
      mesh: korpusBare, combinedMesh: korpusFull,
      qa: korpusBare.verifyManifold(), combinedQa: korpusFull.verifyManifold(),
      submeshes: [
        ...(korpC.faces.length ? [{ key: 'concrete', color: MATERIAL_COLORS.concrete, positionsMm: korpC.toPositionArray(mmPerM) }] : []),
        ...(korpM.faces.length ? [{ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: korpM.toPositionArray(mmPerM) }] : []),
      ],
    };
    const eqSubs = [];
    if (eqM.faces.length)    eqSubs.push({ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: eqM.toPositionArray(mmPerM) });
    if (eqCrew.faces.length) eqSubs.push({ key: 'crew', color: MATERIAL_COLORS.crew, positionsMm: eqCrew.toPositionArray(mmPerM) });
    if (eqSubs.length) parts.equipment = { label: 'Vnitřní plošina a pozorovatel', mesh: equipOnly, qa: equipOnly.verifyManifold(), submeshes: eqSubs };

    const roofSubs = [];
    if (roofC.faces.length) roofSubs.push({ key: 'concreteRoof', color: MATERIAL_COLORS.concreteRoof, positionsMm: roofC.toPositionArray(mmPerM) });
    roofSubs.push({ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: roofM.toPositionArray(mmPerM) });
    parts.strecha = { label: 'Pancéřový zvon AJ/N (oddělávací)', mesh: roofFull, qa: roofFull.verifyManifold(), submeshes: roofSubs };
  }

  return { spec, parts };
}

// ============================================================================
// BUILDER 2: Artillery Turret Block RO (odolnost IV)
// ============================================================================
function buildVezROModel(spec) {
  const { mmPerM, isRaised, pins } = spec;
  const { hFloor, hKorpus, hTotal, rRoof } = spec.dimsM;
  const { wellY, rWell, bellPos } = spec.coords;
  const { details, equipment } = spec.opts;
  const outer = ensureCCW(spec.outerRing);
  const parts = {};

  if (spec.opts.mode === 'exterior') {
    const concrete = new MeshBuilder(1e-5);
    const metal = new MeshBuilder(1e-5);
    const zWallTop = hTotal - rRoof;

    addGenericBottomStamp(concrete, outer, `TO Vez RO IV`, mmPerM, {
      centerX: 0, centerY: wellY, maxWidthM: 6.5, maxHeightM: 2.2,
    });
    for (let i = 0; i < outer.length; i++) concrete.addVerticalWall(outer[i], outer[(i + 1) % outer.length], 0, zWallTop);
    addRoundedRoofLoft(concrete, spec.rawOuter, spec.cornerRadii, zWallTop, hTotal, rRoof, 6, 2);

    // Massive retractable artillery turret RO + steel glacis + rear observation bell AJ/N!
    addArtilleryTurretRO(metal, concrete, 0, wellY, hTotal, isRaised);
    addArmoredBellOrCupola(metal, concrete, bellPos.x, bellPos.y, hTotal, { isCupola: false, rOuter: 1.06, hExposed: 1.02 });
    if (details.periscopes) {
      metal.addCylinder(-4.80, -12.20, 0.22, hTotal - 0.10, hTotal + 0.42, 12);
      metal.addFrustum(-4.80, -12.20, 0.36, 0.12, hTotal + 0.38, hTotal + 0.56, 12);
    }

    const printable = mergeAll([concrete, metal]);
    parts.exterior = {
      label: 'Exteriér (1 díl)',
      mesh: printable, qa: printable.verifyManifold(),
      submeshes: [
        { key: 'concrete', color: MATERIAL_COLORS.concrete, positionsMm: concrete.toPositionArray(mmPerM) },
        { key: 'metal',    color: MATERIAL_COLORS.metal,    positionsMm: metal.toPositionArray(mmPerM) },
      ],
    };
    if (details.grassMound) {
      const clearM = 0.25 / Math.max(1, mmPerM);
      const cuts = [
        { x: 0, y: wellY, r: 4.12 + clearM },
        { x: bellPos.x, y: bellPos.y, r: 1.06 + 0.44 + clearM },
        ...(details.periscopes ? [{ x: -4.80, y: -12.20, r: 0.38 + clearM }] : []),
      ];
      const grass = new MeshBuilder(1e-5);
      addRoofGrassCap(grass, spec.rawOuter, spec.cornerRadii, hTotal, rRoof, 0.16, 0.26, 2, cuts);
      parts.grass = { label: 'Trávník na stropnici', mesh: grass, qa: grass.verifyManifold(), submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: grass.toPositionArray(mmPerM) }] };
    }
  } else {
    const korpC = new MeshBuilder(1e-5);
    const holeRoom = ensureCW(spec.roomPolyCCW);

    addGenericBottomStamp(korpC, outer, `TO Vez RO IV`, mmPerM, {
      centerX: 0, centerY: wellY, maxWidthM: 6.5, maxHeightM: 2.2,
    });
    addLegoFloorTop(korpC, ensureCCW(spec.roomPolyCCW), [], hFloor, spec.opts.lego, spec.mmPerM);
    korpC.addHorizontalCap(outer, [holeRoom], hKorpus, true);
    for (let i = 0; i < outer.length; i++) korpC.addVerticalWall(outer[i], outer[(i + 1) % outer.length], 0, hKorpus);
    for (let i = 0; i < holeRoom.length; i++) korpC.addVerticalWall(holeRoom[i], holeRoom[(i + 1) % holeRoom.length], hFloor, hKorpus);
    if (details.roofPins) {
      for (const p of pins.list) korpC.addFrustum(p.x, p.y, pins.r, pins.r * 0.84, hKorpus - 0.02, hKorpus + pins.h, 12);
    }

    const eqM = new MeshBuilder(1e-5);
    const eqW = new MeshBuilder(1e-5);
    const eqCrew = new MeshBuilder(1e-5);
    if (equipment.tables) {
      // Central rotating turret hydraulic lift column + counterweight & twin 10cm breech carriage!
      eqM.addCylinder(0, wellY, 1.45, hFloor - 0.02, hFloor + 1.85, 20);
      eqM.addCylinder(0, wellY, 2.25, hFloor + 1.75, hFloor + 2.05, 24);
      for (const sx of [-0.42, +0.42]) {
        eqM.addBox(sx - 0.18, wellY - 0.90, hFloor + 2.02, sx + 0.18, wellY + 1.25, hFloor + 2.42);
      }
    }
    if (equipment.crates) {
      // Ring of ready-use 10cm artillery shell racks around turret well
      for (let k = 0; k < 6; k++) {
        const a = (2 * Math.PI * k) / 6 + 0.3;
        eqW.addRotatedBox(Math.cos(a) * 3.35, wellY + Math.sin(a) * 3.35, 0.72, 1.25, a, hFloor - 0.01, hFloor + 0.95);
      }
    }
    if (equipment.crew) {
      addSoldier1938(eqCrew, -2.10, wellY - 1.20, 0.5, hFloor, 'loader');
      addSoldier1938(eqCrew, +2.10, wellY - 1.20, Math.PI - 0.5, hFloor, 'commander');
    }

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
    addArtilleryTurretRO(roofM, roofC, 0, wellY, hTotal, isRaised);
    addArmoredBellOrCupola(roofM, roofC, bellPos.x, bellPos.y, hTotal, { isCupola: false, rOuter: 1.06, hExposed: 1.02 });
    if (details.periscopes) {
      roofM.addCylinder(-4.80, -12.20, 0.22, hTotal - 0.10, hTotal + 0.42, 12);
      roofM.addFrustum(-4.80, -12.20, 0.36, 0.12, hTotal + 0.38, hTotal + 0.56, 12);
    }

    let roofGrass = null;
    if (details.grassMound) {
      const clearM = 0.25 / Math.max(1, mmPerM);
      const cuts = [
        { x: 0, y: wellY, r: 4.12 + clearM },
        { x: bellPos.x, y: bellPos.y, r: 1.06 + 0.44 + clearM },
        ...(details.periscopes ? [{ x: -4.80, y: -12.20, r: 0.38 + clearM }] : []),
      ];
      roofGrass = new MeshBuilder(1e-5);
      addRoofGrassCap(roofGrass, spec.rawOuter, spec.cornerRadii, hTotal, rRoof, 0.16, 0.26, 2, cuts);
    }

    const equipOnly  = mergeAll([eqM, eqW, eqCrew]);
    const korpusFull = mergeAll([korpC, eqM, eqW, eqCrew]);
    const roofFull   = mergeAll([roofC, roofM]);

    parts.korpus = {
      label: 'Korpus (šachta věže RO)',
      mesh: korpC, combinedMesh: korpusFull,
      qa: korpC.verifyManifold(), combinedQa: korpusFull.verifyManifold(),
      submeshes: [{ key: 'concrete', color: MATERIAL_COLORS.concrete, positionsMm: korpC.toPositionArray(mmPerM) }],
    };
    const eqSubs = [];
    if (eqW.faces.length)    eqSubs.push({ key: 'woodFurniture', color: MATERIAL_COLORS.woodFurniture, positionsMm: eqW.toPositionArray(mmPerM) });
    if (eqM.faces.length)    eqSubs.push({ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: eqM.toPositionArray(mmPerM) });
    if (eqCrew.faces.length) eqSubs.push({ key: 'crew', color: MATERIAL_COLORS.crew, positionsMm: eqCrew.toPositionArray(mmPerM) });
    if (eqSubs.length) parts.equipment = { label: 'Mechanismus věže RO a munice', mesh: equipOnly, qa: equipOnly.verifyManifold(), submeshes: eqSubs };

    const roofSubs = [
      { key: 'concreteRoof', color: MATERIAL_COLORS.concreteRoof, positionsMm: roofC.toPositionArray(mmPerM) },
      { key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: roofM.toPositionArray(mmPerM) },
    ];
    if (roofGrass) roofSubs.push({ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: roofGrass.toPositionArray(mmPerM) });
    parts.strecha = { label: 'Stropnice s věží RO (oddělávací)', mesh: roofFull, qa: roofFull.verifyManifold(), submeshes: roofSubs };
    if (roofGrass) parts.grass = { label: 'Trávník na stropnici', mesh: roofGrass, qa: roofGrass.verifyManifold(), attachedToRoof: true, submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: roofGrass.toPositionArray(mmPerM) }] };
  }

  return { spec, parts };
}

// ============================================================================
// BUILDER 3: Fortress Artillery Casemate (3× 10cm Howitzers, odolnost IV)
// ============================================================================
function buildDelSrubModel(spec) {
  const { mmPerM, embrasures, bells, pins } = spec;
  const { hFloor, hKorpus, hTotal, rRoof, overhangD, ditchD } = spec.dimsM;
  const { xLeft, xRight, yFire, yInF, yInR, bayXs } = spec.coords;
  const { details, equipment } = spec.opts;
  const outer = ensureCCW(spec.outerRing);
  const parts = {};

  const addContinuousDiamondDitch = (concreteMb) => {
    // Souvislý diamantový příkop přímo pod všemi 3 pilovitými střílnami 1.D–3.D (dle T-S 77)
    const x0 = -6.20, x1 = +11.60;
    const y0 = -1.70, y1 = yFire + ditchD;
    const lipT = 0.44, hLip = hFloor - 0.16;
    concreteMb.addBox(x0, y0, 0, x1, y1, 0.36);
    concreteMb.addBox(x0 + 0.01, y1 - lipT, 0.32, x1 - 0.01, y1 - 0.005, hLip);
    concreteMb.addBox(x0 + 0.005, y0 + 0.01, 0.32, x0 + lipT, y1 - 0.012, hLip - 0.006);
    concreteMb.addBox(x1 - lipT, y0 + 0.01, 0.32, x1 - 0.005, y1 - 0.012, hLip - 0.006);
  };

  const addRoofOverhangAndBells = (concreteMb, metalMb) => {
    // Souvislý mohutný železobetonový krakorec kryjící všechny 3 pilovité střílny shora
    addFrontKrakorecY(concreteMb, -14.80, +14.80, yFire - 1.55, +1, hKorpus, hTotal, overhangD + 1.55);
    for (const b of bells) {
      addArmoredBellOrCupola(metalMb, concreteMb, b.x, b.y, hTotal, { isCupola: false, rOuter: b.rOuter, hExposed: b.hExposed });
    }
    if (details.periscopes) {
      for (const vx of [-4.0, +4.0]) {
        metalMb.addCylinder(vx, -10.50, 0.20, hTotal - 0.10, hTotal + 0.40, 12);
        metalMb.addFrustum(vx, -10.50, 0.35, 0.12, hTotal + 0.36, hTotal + 0.54, 12);
      }
    }
  };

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
      const r1 = centeredRectRing(cXY, dirU, normalIn, em.wallT * 0.86, em.concreteOuterW - 0.02, em.z, em.concreteOuterH - 0.02);
      concrete.addSteppedTunnel([r0, r1], true);
      const steps = details.embrasureSteps ? em.steps : [em.steps[0], em.steps[em.steps.length - 1]];
      addSteppedEmbrasureInsert(metal, cXY, dirU, normalIn, em.z, em.wallT, steps, em.concreteOuterW - 0.01, em.concreteOuterH - 0.01, true);
    }

    addGenericBottomStamp(concrete, outer, `TO Del. srub IV`, mmPerM, {
      centerX: 0, centerY: -6.60, maxWidthM: 12.0, maxHeightM: 2.5,
    });
    for (let i = 0; i < outer.length; i++) addWallWithMultiOpenings(concrete, outer[i], outer[(i + 1) % outer.length], 0, zWallTop, ops.get(i));
    addRoundedRoofLoft(concrete, spec.rawOuter, spec.cornerRadii, zWallTop, hTotal, rRoof, 6, 2);
    addContinuousDiamondDitch(concrete);
    addRoofOverhangAndBells(concrete, metal);

    const printable = mergeAll([concrete, metal]);
    parts.exterior = {
      label: 'Exteriér (1 díl)',
      mesh: printable, qa: printable.verifyManifold(),
      submeshes: [
        { key: 'concrete', color: MATERIAL_COLORS.concrete, positionsMm: concrete.toPositionArray(mmPerM) },
        { key: 'metal',    color: MATERIAL_COLORS.metal,    positionsMm: metal.toPositionArray(mmPerM) },
      ],
    };
    if (details.grassMound) {
      const clearM = 0.25 / Math.max(1, mmPerM);
      const cuts = [
        ...bells.map(b => ({ x: b.x, y: b.y, r: b.rOuter + 0.44 + clearM })),
        ...(details.periscopes ? [-4.0, +4.0].map(vx => ({ x: vx, y: -10.50, r: 0.37 + clearM })) : []),
      ];
      const grass = new MeshBuilder(1e-5);
      addRoofGrassCap(grass, spec.rawOuter, spec.cornerRadii, hTotal, rRoof, 0.16, 0.26, 2, cuts);
      parts.grass = { label: 'Trávník na stropnici', mesh: grass, qa: grass.verifyManifold(), submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: grass.toPositionArray(mmPerM) }] };
    }
  } else {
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

    addGenericBottomStamp(korpC, outer, `TO Del. srub IV`, mmPerM, {
      centerX: 0, centerY: -6.60, maxWidthM: 12.0, maxHeightM: 2.5,
    });
    addLegoFloorTop(korpC, ensureCCW(spec.roomPolyCCW), [], hFloor, spec.opts.lego, spec.mmPerM);
    korpC.addHorizontalCap(outer, [holeRoom], hKorpus, true);
    for (let i = 0; i < outer.length; i++) addWallWithMultiOpenings(korpC, outer[i], outer[(i + 1) % outer.length], 0, hKorpus, outerOps.get(i));
    for (let i = 0; i < holeRoom.length; i++) addWallWithMultiOpenings(korpC, holeRoom[i], holeRoom[(i + 1) % holeRoom.length], hFloor, hKorpus, roomOps.get(i));

    // Concrete blast partition walls separating the 3 sawtooth howitzer bays (1.D | 2.D | 3.D) with rear corridor!
    for (const px of [-1.20, +4.80]) {
      korpC.addBox(px - 0.30, yInR + 3.00, hFloor - 0.02, px + 0.30, -3.70, hKorpus - 0.04);
    }
    addContinuousDiamondDitch(korpC);
    if (details.roofPins) {
      for (const p of pins.list) korpC.addFrustum(p.x, p.y, pins.r, pins.r * 0.84, hKorpus - 0.02, hKorpus + pins.h, 12);
    }

    const eqM = new MeshBuilder(1e-5);
    const eqW = new MeshBuilder(1e-5);
    const eqCrew = new MeshBuilder(1e-5);
    if (equipment.tables) {
      for (const em of embrasures) addHowitzer10cm(eqM, eqW, em.inXY, em.fireDir, hFloor, em.z);
    }
    if (equipment.crates) {
      for (const bx of bayXs) {
        eqW.addBox(bx - 1.25, yInR + 0.35, hFloor - 0.01, bx + 1.25, yInR + 1.25, hFloor + 0.95);
      }
    }
    if (equipment.crew) {
      for (const bx of bayXs) {
        addSoldier1938(eqCrew, bx - 1.05, yInF - 2.35, Math.PI / 2, hFloor, 'gunner');
        addSoldier1938(eqCrew, bx + 1.15, yInF - 2.95, Math.PI / 2, hFloor, 'loader');
      }
    }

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
    addRoofOverhangAndBells(roofC, roofM);

    let roofGrass = null;
    if (details.grassMound) {
      const clearM = 0.25 / Math.max(1, mmPerM);
      const cuts = [
        ...bells.map(b => ({ x: b.x, y: b.y, r: b.rOuter + 0.44 + clearM })),
        ...(details.periscopes ? [-4.0, +4.0].map(vx => ({ x: vx, y: -10.50, r: 0.37 + clearM })) : []),
      ];
      roofGrass = new MeshBuilder(1e-5);
      addRoofGrassCap(roofGrass, spec.rawOuter, spec.cornerRadii, hTotal, rRoof, 0.16, 0.26, 2, cuts);
    }

    const korpusBare = mergeAll([korpC, korpM]);
    const equipOnly  = mergeAll([eqM, eqW, eqCrew]);
    const korpusFull = mergeAll([korpC, korpM, eqM, eqW, eqCrew]);
    const roofFull   = mergeAll([roofC, roofM]);

    parts.korpus = {
      label: 'Korpus (3 dělové kasematy)',
      mesh: korpusBare, combinedMesh: korpusFull,
      qa: korpusBare.verifyManifold(), combinedQa: korpusFull.verifyManifold(),
      submeshes: [
        { key: 'concrete', color: MATERIAL_COLORS.concrete, positionsMm: korpC.toPositionArray(mmPerM) },
        { key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: korpM.toPositionArray(mmPerM) },
      ],
    };
    const eqSubs = [];
    if (eqW.faces.length)    eqSubs.push({ key: 'woodFurniture', color: MATERIAL_COLORS.woodFurniture, positionsMm: eqW.toPositionArray(mmPerM) });
    if (eqM.faces.length)    eqSubs.push({ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: eqM.toPositionArray(mmPerM) });
    if (eqCrew.faces.length) eqSubs.push({ key: 'crew', color: MATERIAL_COLORS.crew, positionsMm: eqCrew.toPositionArray(mmPerM) });
    if (eqSubs.length) parts.equipment = { label: '3× 10cm houfnice vz. 38 + obsluha', mesh: equipOnly, qa: equipOnly.verifyManifold(), submeshes: eqSubs };

    const roofSubs = [
      { key: 'concreteRoof', color: MATERIAL_COLORS.concreteRoof, positionsMm: roofC.toPositionArray(mmPerM) },
      { key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: roofM.toPositionArray(mmPerM) },
    ];
    if (roofGrass) roofSubs.push({ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: roofGrass.toPositionArray(mmPerM) });
    parts.strecha = { label: 'Stropnice s krakorcem a zvony (oddělávací)', mesh: roofFull, qa: roofFull.verifyManifold(), submeshes: roofSubs };
    if (roofGrass) parts.grass = { label: 'Trávník na stropnici', mesh: roofGrass, qa: roofGrass.verifyManifold(), attachedToRoof: true, submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: roofGrass.toPositionArray(mmPerM) }] };
  }

  return { spec, parts };
}

// ============================================================================
// BUILDER 4: Fortress Entrance Block (Vchodový objekt K-S 22a Krok)
// ============================================================================
function buildVchodovyModel(spec) {
  const { mmPerM, embrasures, bells, pins } = spec;
  const { hFloor, hKorpus, hTotal, rRoof, tFront } = spec.dimsM;
  const { halfW, yPortal, yInF, yInR, xInL, xInR, portalX, portalW, portalH, portalSillZ, pedX, pedW, pedH, pedSillZ } = spec.coords;
  const { details, equipment } = spec.opts;
  const outer = ensureCCW(spec.outerRing);
  const parts = {};

  const addPortalWingsAndApron = (concreteMb, metalMb, isExterior) => {
    // Concrete road approach apron + stepped hillside retaining wing walls flanking entrance!
    concreteMb.addBox(-halfW + 0.80, yPortal - 0.10, 0, +halfW - 0.80, yPortal + 3.80, hFloor);
    // Left & right angled/stepped concrete retaining wing walls (křídlové zdi, like K-S 22a Krok)
    concreteMb.addBox(-halfW + 0.82, yPortal - 0.08, hFloor - 0.02, -halfW + 1.85, yPortal + 3.65, hKorpus * 0.85);
    concreteMb.addBox(+halfW - 1.85, yPortal - 0.08, hFloor - 0.02, +halfW - 0.82, yPortal + 3.65, hKorpus * 0.85);
    // Heavy portal lintel eyebrow hood over truck gate
    concreteMb.addBox(portalX - portalW / 2 - 0.65, yPortal - 0.10, portalSillZ + portalH + 0.05, portalX + portalW / 2 + 0.65, yPortal + 0.55, hKorpus + 0.35);

    // Iron bar gate (mřížová vrata) + recessed 4t sliding armored door inside portal!
    if (isExterior) {
      metalMb.addBox(portalX - portalW / 2 + 0.08, yPortal - 1.55, portalSillZ + 0.04, portalX + portalW / 2 - 0.08, yPortal - 1.32, portalSillZ + portalH - 0.04);
      for (let b = -3; b <= 3; b++) {
        metalMb.addBox(portalX + b * 0.48 - 0.05, yPortal - 0.45, portalSillZ + 0.04, portalX + b * 0.48 + 0.05, yPortal - 0.35, portalSillZ + portalH - 0.06);
      }
      metalMb.addBox(portalX - portalW / 2 + 0.06, yPortal - 0.46, portalSillZ + portalH * 0.50 - 0.06, portalX + portalW / 2 - 0.06, yPortal - 0.34, portalSillZ + portalH * 0.50 + 0.06);
    }
  };

  if (spec.opts.mode === 'exterior') {
    const concrete = new MeshBuilder(1e-5);
    const metal = new MeshBuilder(1e-5);
    const zWallTop = hTotal - rRoof;
    const ops = new Map();
    const pushOp = (seg, op) => { if (!seg) return; if (!ops.has(seg.idx)) ops.set(seg.idx, []); ops.get(seg.idx).push(op); };

    // Truck portal opening + recessed infantry side entrance (pěší vchod dle K-S 22a Krok / T-S 80a)
    for (const [ox, ow, oh, osill] of [[portalX, portalW, portalH, portalSillZ], [pedX, pedW, pedH, pedSillZ]]) {
      const segP = findSegmentContaining(outer, ox, yPortal, 0.12);
      if (!segP) continue;
      const du = (ow / 2) / segP.len;
      const op = { u0: segP.u - du, u1: segP.u + du, z0: osill, z1: osill + oh };
      pushOp(segP, op);
      const r0 = openingRingOnSegment(segP.a, segP.b, op.u0, op.u1, op.z0, op.z1);
      const dx = segP.b[0] - segP.a[0], dy = segP.b[1] - segP.a[1];
      const dirU = [dx / segP.len, dy / segP.len], normalIn = [-dy / segP.len, dx / segP.len];
      const cXY = [segP.a[0] + segP.u * dx, segP.a[1] + segP.u * dy];
      const r1 = centeredRectRing(cXY, dirU, normalIn, tFront * 0.82, ow, (op.z0 + op.z1) / 2, oh);
      concrete.addSteppedTunnel([r0, r1], true);
    }
    // Armored pedestrian door leaf inside side entrance
    metal.addBox(pedX - pedW / 2 + 0.05, yPortal - 0.85, pedSillZ + 0.04, pedX + pedW / 2 - 0.05, yPortal - 0.65, pedSillZ + pedH - 0.04);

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

    addGenericBottomStamp(concrete, outer, `TO Vchodovy IV`, mmPerM, {
      centerX: 0, centerY: -6.80, maxWidthM: 9.0, maxHeightM: 2.2,
    });
    for (let i = 0; i < outer.length; i++) addWallWithMultiOpenings(concrete, outer[i], outer[(i + 1) % outer.length], 0, zWallTop, ops.get(i));
    addRoundedRoofLoft(concrete, spec.rawOuter, spec.cornerRadii, zWallTop, hTotal, rRoof, 6, 2);
    addPortalWingsAndApron(concrete, metal, true);
    for (const b of bells) addArmoredBellOrCupola(metal, concrete, b.x, b.y, hTotal, { isCupola: false, rOuter: b.rOuter, hExposed: b.hExposed });

    const printable = mergeAll([concrete, metal]);
    parts.exterior = {
      label: 'Exteriér (1 díl)',
      mesh: printable, qa: printable.verifyManifold(),
      submeshes: [
        { key: 'concrete', color: MATERIAL_COLORS.concrete, positionsMm: concrete.toPositionArray(mmPerM) },
        { key: 'metal',    color: MATERIAL_COLORS.metal,    positionsMm: metal.toPositionArray(mmPerM) },
      ],
    };
    if (details.grassMound) {
      const clearM = 0.25 / Math.max(1, mmPerM);
      const cuts = bells.map(b => ({ x: b.x, y: b.y, r: b.rOuter + 0.44 + clearM }));
      const grass = new MeshBuilder(1e-5);
      addRoofGrassCap(grass, spec.rawOuter, spec.cornerRadii, hTotal, rRoof, 0.16, 0.26, 2, cuts);
      parts.grass = { label: 'Trávník na stropnici', mesh: grass, qa: grass.verifyManifold(), submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: grass.toPositionArray(mmPerM) }] };
    }
  } else {
    const korpC = new MeshBuilder(1e-5);
    const korpM = new MeshBuilder(1e-5);
    const holeRoom = ensureCW(spec.roomPolyCCW);
    const outerOps = new Map(), roomOps = new Map();
    const pushOp = (m, seg, op) => { if (!seg) return; if (!m.has(seg.idx)) m.set(seg.idx, []); m.get(seg.idx).push(op); };

    // Truck portal + infantry side doorway through front wall
    for (const [ox, ow, oh, osill] of [[portalX, portalW, portalH, portalSillZ], [pedX, pedW, pedH, pedSillZ]]) {
      const pOut = findSegmentContaining(outer, ox, yPortal, 0.12);
      const pIn  = findSegmentContaining(holeRoom, ox, yInF, 0.12);
      if (!pOut || !pIn) continue;
      const opOut = { u0: pOut.u - (ow / 2) / pOut.len, u1: pOut.u + (ow / 2) / pOut.len, z0: osill, z1: osill + oh };
      const opIn  = { u0: pIn.u - (ow / 2) / pIn.len, u1: pIn.u + (ow / 2) / pIn.len, z0: osill, z1: osill + oh };
      pushOp(outerOps, pOut, opOut);
      pushOp(roomOps,  pIn,  opIn);
      const rOut = openingRingOnSegment(pOut.a, pOut.b, opOut.u0, opOut.u1, opOut.z0, opOut.z1);
      const rInRaw = openingRingOnSegment(pIn.a, pIn.b, opIn.u0, opIn.u1, opIn.z0, opIn.z1);
      const rIn = [rInRaw[1], rInRaw[0], rInRaw[3], rInRaw[2]];
      korpC.addSteppedTunnel([rOut, rIn], false);
    }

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

    addGenericBottomStamp(korpC, outer, `TO Vchodovy IV`, mmPerM, {
      centerX: 0, centerY: -6.80, maxWidthM: 9.0, maxHeightM: 2.2,
    });
    addLegoFloorTop(korpC, ensureCCW(spec.roomPolyCCW), [], hFloor, spec.opts.lego, spec.mmPerM);
    korpC.addHorizontalCap(outer, [holeRoom], hKorpus, true);
    for (let i = 0; i < outer.length; i++) addWallWithMultiOpenings(korpC, outer[i], outer[(i + 1) % outer.length], 0, hKorpus, outerOps.get(i));
    for (let i = 0; i < holeRoom.length; i++) addWallWithMultiOpenings(korpC, holeRoom[i], holeRoom[(i + 1) % holeRoom.length], hFloor, hKorpus, roomOps.get(i));

    // Internal unloading platform (překladiště) & blast wall separating pedestrian vestibule / guardroom from truck tunnel!
    korpC.addBox(+0.85, yInR + 0.04, hFloor - 0.02, +1.42, yInF + 0.04, hKorpus - 0.04);
    korpC.addBox(+2.90, yInR + 2.80, hFloor - 0.02, +3.45, yInF + 0.04, hKorpus - 0.04);
    korpC.addBox(xInL + 0.04, yInR + 0.04, hFloor - 0.02, portalX - portalW / 2 - 0.25, yInF - 2.60, hFloor + 1.05); // concrete loading dock
    addPortalWingsAndApron(korpC, korpM, false);
    if (details.roofPins) {
      for (const p of pins.list) korpC.addFrustum(p.x, p.y, pins.r, pins.r * 0.84, hKorpus - 0.02, hKorpus + pins.h, 12);
    }

    const eqM = new MeshBuilder(1e-5);
    const eqW = new MeshBuilder(1e-5);
    const eqCrew = new MeshBuilder(1e-5);
    if (equipment.tables) {
      // Narrow-gauge 600mm fortress supply rails running through the 3.7 m unloading hall!
      for (const rx of [portalX - 0.35, portalX + 0.35]) {
        eqM.addBox(rx - 0.05, yInR + 0.25, hFloor - 0.01, rx + 0.05, yPortal + 3.40, hFloor + 0.12);
      }
      // Armored sliding blast door parked open inside unloading bay
      eqM.addBox(portalX + portalW / 2 + 0.15, yInF - 0.55, hFloor - 0.01, portalX + portalW / 2 + 0.55, yInF - 0.20, hFloor + 3.25);
    }
    if (equipment.crates) {
      // Supply crates stacked on the unloading dock
      eqW.addBox(xInL + 0.45, yInR + 0.85, hFloor + 1.04, xInL + 2.40, yInR + 2.40, hFloor + 1.95);
      eqW.addBox(xInL + 0.65, yInR + 3.00, hFloor + 1.04, xInL + 2.25, yInR + 4.40, hFloor + 1.85);
    }
    if (equipment.crew) {
      addSoldier1938(eqCrew, +5.30, yInF - 1.45, Math.PI / 2, hFloor, 'gunner');
      addSoldier1938(eqCrew, portalX + 0.90, -5.50, Math.PI, hFloor, 'commander');
    }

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
    for (const b of bells) addArmoredBellOrCupola(roofM, roofC, b.x, b.y, hTotal, { isCupola: false, rOuter: b.rOuter, hExposed: b.hExposed });

    let roofGrass = null;
    if (details.grassMound) {
      const clearM = 0.25 / Math.max(1, mmPerM);
      const cuts = bells.map(b => ({ x: b.x, y: b.y, r: b.rOuter + 0.44 + clearM }));
      roofGrass = new MeshBuilder(1e-5);
      addRoofGrassCap(roofGrass, spec.rawOuter, spec.cornerRadii, hTotal, rRoof, 0.16, 0.26, 2, cuts);
    }

    const korpusBare = mergeAll([korpC, korpM]);
    const equipOnly  = mergeAll([eqM, eqW, eqCrew]);
    const korpusFull = mergeAll([korpC, korpM, eqM, eqW, eqCrew]);
    const roofFull   = mergeAll([roofC, roofM]);

    parts.korpus = {
      label: 'Korpus (vjezdové překladiště)',
      mesh: korpusBare, combinedMesh: korpusFull,
      qa: korpusBare.verifyManifold(), combinedQa: korpusFull.verifyManifold(),
      submeshes: [
        { key: 'concrete', color: MATERIAL_COLORS.concrete, positionsMm: korpC.toPositionArray(mmPerM) },
        { key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: korpM.toPositionArray(mmPerM) },
      ],
    };
    const eqSubs = [];
    if (eqW.faces.length)    eqSubs.push({ key: 'woodFurniture', color: MATERIAL_COLORS.woodFurniture, positionsMm: eqW.toPositionArray(mmPerM) });
    if (eqM.faces.length)    eqSubs.push({ key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: eqM.toPositionArray(mmPerM) });
    if (eqCrew.faces.length) eqSubs.push({ key: 'crew', color: MATERIAL_COLORS.crew, positionsMm: eqCrew.toPositionArray(mmPerM) });
    if (eqSubs.length) parts.equipment = { label: 'Kolejiště 600 mm, náklad a stráž', mesh: equipOnly, qa: equipOnly.verifyManifold(), submeshes: eqSubs };

    const roofSubs = [
      { key: 'concreteRoof', color: MATERIAL_COLORS.concreteRoof, positionsMm: roofC.toPositionArray(mmPerM) },
      { key: 'metal', color: MATERIAL_COLORS.metal, positionsMm: roofM.toPositionArray(mmPerM) },
    ];
    if (roofGrass) roofSubs.push({ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: roofGrass.toPositionArray(mmPerM) });
    parts.strecha = { label: 'Stropnice se zvonem AJ/N (oddělávací)', mesh: roofFull, qa: roofFull.verifyManifold(), submeshes: roofSubs };
    if (roofGrass) parts.grass = { label: 'Trávník na stropnici', mesh: roofGrass, qa: roofGrass.verifyManifold(), attachedToRoof: true, submeshes: [{ key: 'grass', color: MATERIAL_COLORS.grass, positionsMm: roofGrass.toPositionArray(mmPerM) }] };
  }

  return { spec, parts };
}

export function buildTOTvrzModel(spec) {
  if (spec.tvrzObject === 'zvon')     return buildZvonModel(spec);
  if (spec.tvrzObject === 'vez-ro')   return buildVezROModel(spec);
  if (spec.tvrzObject === 'del-srub') return buildDelSrubModel(spec);
  return buildVchodovyModel(spec);
}

// ============================================================================
// SYNCHRONIZED 2D CAD SVG BLUEPRINTS — TO DĚLOSTŘELECKÉ TVRZE, VĚŽE A ZVONY
// ============================================================================
export function renderTOTvrzPlanSVG(spec) {
  const W = 780, H = 480;
  if (spec.tvrzObject === 'zvon') {
    const s = 68, cx = W / 2, cy = H / 2 + 12;
    const { rOuter, rInner, wBody } = spec.dimsM;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" class="cad-svg">
      ${svgDefs('tvrz-zp')}
      <rect width="${W}" height="${H}" fill="#13171d"/><rect width="${W}" height="${H}" fill="url(#grid-tvrz-zp)"/>
      <text x="16" y="24" font-size="13.5" font-weight="700" fill="#e6ecf2">PŮDORYS — ${spec.name}</text>
      <text x="16" y="40" font-size="10.5" fill="#92a0b0">Měřítko 1:${spec.scaleDenom} · Vnější Ø ${fmtM(rOuter * 2)} m · Vnitřní Ø ${fmtM(rInner * 2)} m · Stěna legované oceli 30 cm</text>
      ${spec.isEmbedded ? `<rect x="${(cx - wBody / 2 * s).toFixed(1)}" y="${(cy - wBody / 2 * s).toFixed(1)}" width="${(wBody * s).toFixed(1)}" height="${(wBody * s).toFixed(1)}" rx="18" fill="url(#hatch-tvrz-zp)" stroke="#c5d0dc" stroke-width="1.6"/>` : ''}
      <circle cx="${cx}" cy="${cy}" r="${((rOuter + 0.35) * s).toFixed(1)}" fill="none" stroke="#8ea0b5" stroke-dasharray="4,3" stroke-width="1"/>
      <circle cx="${cx}" cy="${cy}" r="${(rOuter * s).toFixed(1)}" fill="#4b5868" stroke="#e6ecf2" stroke-width="2"/>
      <circle cx="${cx}" cy="${cy}" r="${(rInner * s).toFixed(1)}" fill="#181e27" stroke="#9aa8b8" stroke-width="1.3"/>
      ${[0.45, Math.PI - 0.45, -0.75, -Math.PI + 0.75].map(a => `<line x1="${(cx + Math.cos(a) * rInner * s).toFixed(1)}" y1="${(cy - Math.sin(a) * rInner * s).toFixed(1)}" x2="${(cx + Math.cos(a) * (rOuter + 0.75) * s).toFixed(1)}" y2="${(cy - Math.sin(a) * (rOuter + 0.75) * s).toFixed(1)}" stroke="#e06b50" stroke-width="1.4" stroke-dasharray="5,3"/>`).join('')}
      ${dimLineH(cx - rOuter * s, cx + rOuter * s, 72, `Ø zvonu ${fmtDual(rOuter * 2, spec)}`, cy, '#d9a441')}
      ${dimLineV(W - 60, cy - (wBody / 2) * s, cy + (wBody / 2) * s, `základna ${fmtDual(wBody, spec)}`, cx + (wBody / 2) * s, '#6b9ac4')}
    </svg>`;
  }

  const s = Math.min(20, 560 / spec.dimsM.wBody, 290 / spec.dimsM.dTotal);
  const cx = W / 2, cyFront = 110;
  const map = (x, y) => [cx + x * s, cyFront - y * s];
  const outerPath = ptsToPath(spec.outerRing, map);
  const roomPath  = ptsToPath(spec.roomPolyCCW, map);

  let extras = '';
  if (spec.tvrzObject === 'vez-ro') {
    const [tx, ty] = map(0, spec.coords.wellY);
    const [bx, by] = map(spec.coords.bellPos.x, spec.coords.bellPos.y);
    extras = `
      <circle cx="${tx.toFixed(1)}" cy="${ty.toFixed(1)}" r="${(3.22 * s).toFixed(1)}" fill="#333e4b" stroke="#c8d4e0" stroke-width="1.5"/>
      <circle cx="${tx.toFixed(1)}" cy="${ty.toFixed(1)}" r="${(2.40 * s).toFixed(1)}" fill="#4f5c6b" stroke="#e6ecf2" stroke-width="1.8"/>
      ${spec.isRaised ? `<line x1="${(tx - 0.36 * s).toFixed(1)}" y1="${ty.toFixed(1)}" x2="${(tx - 0.36 * s).toFixed(1)}" y2="${(ty - 4.75 * s).toFixed(1)}" stroke="#e06b50" stroke-width="2.4"/><line x1="${(tx + 0.36 * s).toFixed(1)}" y1="${ty.toFixed(1)}" x2="${(tx + 0.36 * s).toFixed(1)}" y2="${(ty - 4.75 * s).toFixed(1)}" stroke="#e06b50" stroke-width="2.4"/>` : ''}
      <text x="${tx.toFixed(1)}" y="${(ty + 4).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="700" fill="#fff">VĚŽ RO</text>
      <circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="${(1.06 * s).toFixed(1)}" fill="#4f5c6b" stroke="#dbe4ee" stroke-width="1.4"/>`;
  } else if (spec.tvrzObject === 'del-srub') {
    extras = spec.embrasures.map(em => {
      const [ox, oy] = map(em.outXY[0], em.outXY[1]);
      const [ix, iy] = map(em.inXY[0], em.inXY[1]);
      const [fx, fy] = map(em.outXY[0] + em.fireDir[0] * 4.5, em.outXY[1] + em.fireDir[1] * 4.5);
      return `<line x1="${ix.toFixed(1)}" y1="${iy.toFixed(1)}" x2="${fx.toFixed(1)}" y2="${fy.toFixed(1)}" stroke="#e06b50" stroke-width="1.6" stroke-dasharray="6,3"/>
        <circle cx="${ox.toFixed(1)}" cy="${oy.toFixed(1)}" r="4.5" fill="#d9a441"/>
        <text x="${(fx + 4).toFixed(1)}" y="${(fy - 4).toFixed(1)}" text-anchor="middle" font-size="9" font-weight="700" fill="#f09579">${em.id} (10 cm)</text>`;
    }).join('') + spec.bells.map(b => {
      const [bx, by] = map(b.x, b.y);
      return `<circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="${(b.rOuter * s).toFixed(1)}" fill="#4f5c6b" stroke="#dbe4ee" stroke-width="1.4"/>
        <text x="${bx.toFixed(1)}" y="${(by + 3).toFixed(1)}" text-anchor="middle" font-size="7.5" font-weight="700" fill="#e6ecf2">Zlk</text>`;
    }).join('');
  } else {
    const [px0, py0] = map(spec.coords.portalX - spec.coords.portalW / 2, 0);
    const [px1, py1] = map(spec.coords.portalX + spec.coords.portalW / 2, spec.coords.yInF);
    const [dx0, dy0] = map(spec.coords.pedX - spec.coords.pedW / 2, 0);
    const [dx1, dy1] = map(spec.coords.pedX + spec.coords.pedW / 2, spec.coords.yInF);
    extras = `
      <rect x="${px0.toFixed(1)}" y="${py0.toFixed(1)}" width="${(px1 - px0).toFixed(1)}" height="${(py1 - py0).toFixed(1)}" fill="#181e27" stroke="#d9a441" stroke-width="1.4"/>
      <text x="${((px0 + px1) / 2).toFixed(1)}" y="${(py0 - 10).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#d9a441">VJEZD 3,70 m</text>
      <rect x="${dx0.toFixed(1)}" y="${dy0.toFixed(1)}" width="${(dx1 - dx0).toFixed(1)}" height="${(dy1 - dy0).toFixed(1)}" fill="#181e27" stroke="#8fb8d8" stroke-width="1.1"/>
      <text x="${((dx0 + dx1) / 2).toFixed(1)}" y="${(dy0 - 8).toFixed(1)}" text-anchor="middle" font-size="8" font-weight="700" fill="#8fb8d8">PĚŠÍ</text>` +
      spec.embrasures.map(em => {
        const [ox, oy] = map(em.outXY[0], em.outXY[1]);
        const [fx, fy] = map(em.outXY[0] + em.fireDir[0] * 3.0, em.outXY[1] + em.fireDir[1] * 3.0);
        return `<line x1="${ox.toFixed(1)}" y1="${oy.toFixed(1)}" x2="${fx.toFixed(1)}" y2="${fy.toFixed(1)}" stroke="#e06b50" stroke-width="1.4" stroke-dasharray="5,3"/>`;
      }).join('') +
      spec.bells.map(b => {
        const [bx, by] = map(b.x, b.y);
        return `<circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="${(b.rOuter * s).toFixed(1)}" fill="#4f5c6b" stroke="#dbe4ee" stroke-width="1.4"/>
          <text x="${bx.toFixed(1)}" y="${(by + 3).toFixed(1)}" text-anchor="middle" font-size="7.5" font-weight="700" fill="#e6ecf2">Zlk</text>`;
      }).join('');
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" class="cad-svg">
    ${svgDefs('tvrz-p')}
    <rect width="${W}" height="${H}" fill="#13171d"/><rect width="${W}" height="${H}" fill="url(#grid-tvrz-p)"/>
    <text x="16" y="24" font-size="13.5" font-weight="700" fill="#e6ecf2">PŮDORYS — ${spec.name}</text>
    <text x="16" y="40" font-size="10.5" fill="#92a0b0">Měřítko 1:${spec.scaleDenom} · Odolnost IV (nejvyšší tvrzová · stěny ${fmtM(spec.dimsM.tFront)} m · strop ${fmtM(spec.dimsM.hRoof)} m)</text>
    <path d="${outerPath} ${roomPath}" fill="url(#hatch-tvrz-p)" fill-rule="evenodd" stroke="#c5d0dc" stroke-width="1.6"/>
    <path d="${roomPath}" fill="#181e27" stroke="#9aa8b8" stroke-width="1.2"/>
    ${extras}
    ${dimLineH(cx - (spec.dimsM.wBody / 2) * s, cx + (spec.dimsM.wBody / 2) * s, 68, `šířka ${fmtDual(spec.dimsM.wBody, spec)}`, cyFront, '#d9a441')}
    ${dimLineV(W - 50, cyFront, cyFront + spec.dimsM.dTotal * s, `hloubka ${fmtDual(spec.dimsM.dTotal, spec)}`, cx + (spec.dimsM.wBody / 2) * s, '#6b9ac4')}
  </svg>`;
}

export function renderTOTvrzSection1SVG(spec) {
  const W = 780, H = 370;
  const s = Math.min(28, 540 / (spec.dimsM.wBody + 2), 185 / (spec.dimsM.hTotal + 2.5));
  const cx = W / 2, z0 = 295;
  const sx = x => cx + x * s;
  const sz = z => z0 - z * s;
  const { wBody, wInt, hFloor, hInt, hRoof, hKorpus, hTotal } = spec.dimsM;

  let topFeature = '';
  if (spec.tvrzObject === 'zvon') {
    const r = spec.dimsM.rOuter * s;
    topFeature = `<path d="M ${(cx - r).toFixed(1)},${sz(hFloor).toFixed(1)} L ${(cx - r).toFixed(1)},${sz(hFloor + 0.58).toFixed(1)} A ${r.toFixed(1)},${(0.47 * s).toFixed(1)} 0 0 1 ${(cx + r).toFixed(1)},${sz(hFloor + 0.58).toFixed(1)} L ${(cx + r).toFixed(1)},${sz(hFloor).toFixed(1)} Z" fill="#4f5c6b" stroke="#e6ecf2" stroke-width="1.8"/>`;
  } else if (spec.tvrzObject === 'vez-ro') {
    const lift = spec.isRaised ? 1.05 : 0;
    const r = 2.40 * s;
    topFeature = `
      <rect x="${(cx - 3.22 * s).toFixed(1)}" y="${sz(hTotal + 0.66).toFixed(1)}" width="${(6.44 * s).toFixed(1)}" height="${(0.66 * s).toFixed(1)}" fill="#3e4b59" stroke="#c8d4e0" stroke-width="1.3"/>
      <path d="M ${(cx - r).toFixed(1)},${sz(hTotal + 0.45).toFixed(1)} L ${(cx - r).toFixed(1)},${sz(hTotal + 0.72 + lift).toFixed(1)} A ${r.toFixed(1)},${(0.78 * s).toFixed(1)} 0 0 1 ${(cx + r).toFixed(1)},${sz(hTotal + 0.72 + lift).toFixed(1)} L ${(cx + r).toFixed(1)},${sz(hTotal + 0.45).toFixed(1)} Z" fill="#5b6a7a" stroke="#e6ecf2" stroke-width="1.8"/>`;
  } else if (spec.bells) {
    topFeature = spec.bells.map(b => {
      const bx = sx(b.x), r = b.rOuter * s;
      return `<path d="M ${(bx - r).toFixed(1)},${sz(hTotal).toFixed(1)} L ${(bx - r).toFixed(1)},${sz(hTotal + 0.58).toFixed(1)} A ${r.toFixed(1)},${(0.47 * s).toFixed(1)} 0 0 1 ${(bx + r).toFixed(1)},${sz(hTotal + 0.58).toFixed(1)} L ${(bx + r).toFixed(1)},${sz(hTotal).toFixed(1)} Z" fill="#4f5c6b" stroke="#e6ecf2" stroke-width="1.5"/>`;
    }).join('');
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" class="cad-svg">
    ${svgDefs('tvrz-s1')}
    <rect width="${W}" height="${H}" fill="#13171d"/><rect width="${W}" height="${H}" fill="url(#grid-tvrz-s1)"/>
    <text x="16" y="24" font-size="13.5" font-weight="700" fill="#e6ecf2">PODÉLNÝ ŘEZ I–I' — ${spec.name}</text>
    <text x="16" y="40" font-size="10.5" fill="#92a0b0">Šířka ${fmtM(wBody)} m · Výška betonu ${fmtM(hTotal)} m · Stropnice ${fmtM(hRoof)} m</text>
    <line x1="20" y1="${z0}" x2="${W - 20}" y2="${z0}" stroke="#6ea354" stroke-width="1.4"/>
    <rect x="${sx(-wBody / 2).toFixed(1)}" y="${sz(spec.tvrzObject === 'zvon' ? hFloor : hTotal).toFixed(1)}" width="${(wBody * s).toFixed(1)}" height="${((spec.tvrzObject === 'zvon' ? hFloor : hTotal) * s).toFixed(1)}" fill="url(#hatch-tvrz-s1)" stroke="#c5d0dc" stroke-width="1.6"/>
    ${spec.tvrzObject !== 'zvon' ? `<rect x="${sx(-wInt / 2).toFixed(1)}" y="${sz(hKorpus).toFixed(1)}" width="${(wInt * s).toFixed(1)}" height="${(hInt * s).toFixed(1)}" fill="#181e27" stroke="#9aa8b8" stroke-width="1.2"/>` : ''}
    ${topFeature}
    ${dimLineV(W - 56, sz(hTotal), z0, `výška ${fmtDual(hTotal, spec)}`, sx(wBody / 2), '#6b9ac4')}
    ${dimLineH(sx(-wBody / 2), sx(+wBody / 2), 328, `šířka ${fmtDual(wBody, spec)}`, z0, '#d9a441')}
  </svg>`;
}

export function renderTOTvrzSection2SVG(spec) {
  const W = 780, H = 370;
  const s = Math.min(28, 480 / (spec.dimsM.dTotal + 3), 185 / (spec.dimsM.hTotal + 2.5));
  const cyFront = 220, z0 = 295;
  const sy = y => cyFront - y * s;
  const sz = z => z0 - z * s;
  const { dTotal, dInt, tFront, hFloor, hInt, hRoof, hKorpus, hTotal } = spec.dimsM;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" class="cad-svg">
    ${svgDefs('tvrz-s2')}
    <rect width="${W}" height="${H}" fill="#13171d"/><rect width="${W}" height="${H}" fill="url(#grid-tvrz-s2)"/>
    <text x="16" y="24" font-size="13.5" font-weight="700" fill="#e6ecf2">PŘÍČNÝ ŘEZ II–II' — ${spec.name}</text>
    <text x="16" y="40" font-size="10.5" fill="#92a0b0">Hloubka ${fmtM(dTotal)} m · Čelní/obvodová stěna ${fmtM(tFront)} m · Strop ${fmtM(hRoof)} m</text>
    <line x1="20" y1="${z0}" x2="${W - 20}" y2="${z0}" stroke="#6ea354" stroke-width="1.4"/>
    <rect x="${sy(0).toFixed(1)}" y="${sz(spec.tvrzObject === 'zvon' ? hFloor : hTotal).toFixed(1)}" width="${(dTotal * s).toFixed(1)}" height="${((spec.tvrzObject === 'zvon' ? hFloor : hTotal) * s).toFixed(1)}" fill="url(#hatch-tvrz-s2)" stroke="#c5d0dc" stroke-width="1.6"/>
    ${spec.tvrzObject !== 'zvon' ? `<rect x="${sy(-tFront).toFixed(1)}" y="${sz(hKorpus).toFixed(1)}" width="${(dInt * s).toFixed(1)}" height="${(hInt * s).toFixed(1)}" fill="#181e27" stroke="#9aa8b8" stroke-width="1.2"/>` : ''}
    ${dimLineH(sy(0), sy(-dTotal), 328, `hloubka ${fmtDual(dTotal, spec)}`, z0, '#d9a441')}
    ${dimLineV(W - 56, sz(hTotal), z0, `výška ${fmtDual(hTotal, spec)}`, sy(-dTotal), '#6b9ac4')}
  </svg>`;
}
