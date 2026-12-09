// lo37-a.js — Single Source of Truth parametric geometry for LO vz. 37 typ A (A-XXX rodina, v15)
// [PARAMETRIZACE 8.12.2026 | owner rozhodnutí 16:21, commit c6fb007: designace A-XXX = úhel ve stupních,
//  A-180 = střílny naproti sobě]. Model typ A přijímá parametry:
//   opts.angleDeg   — úhel rozevření os protilehlých střílen (120–220°, default 180)
//   opts.faceWidthM — šířka čela v m (default dle VARIANTY_A / 8.70 N, 9.50 Z)
//   opts.depthM     — hloubka v m (default 3.45 = 0.80 čelo + 2.15 interiér + 0.50 tyl [KST])
// Výstup pro A-180 (180°, čelo 8.70, hloubka 3.45) je GEOMETRICKY identický s v14 (baseline hash /tmp/lo37-a-baseline.json).
// Generování karet/STL ostatních variant = další krok (čeká na ověření A-120 čela 5.00 m — job 20:15).
// Primary sources verified directly against drawings & photographs:
//   [DENK]  Denkschrift OKH 1941 (lo37-typ-a.jpg): A-180 plan (W=8.70, D=3.45 = 0.80+2.15+0.50, door=0.65, 180° axes, 60° arcs)
//   [KST]   A140Z_rezy.pdf (1937, identical sections I-I' & II-II' for A-120..A-220):
//           floor=0.50, H_int=2.00, roof=1.00(Z)/0.60(N), W_int=4.65 (1.50+0.50+0.65+0.50+1.50),
//           D_int=2.15 (1.00+0.50+0.65), embrasure axis=1.30 above floor, door H=1.60, sunken vestibule + thresholds
//   [KST]   Pril-37-detaily-a.pdf: roof fillet r=0.40(N)/0.60(Z), U-shaped rear/side obruba (10 cm rim + 1:3 slope, open at front!),
//           grenade chute C table (A-180: A=29/46 cm from rear-bevel corner, B=60 cm, C=160/165 cm)
//   [ROPIKY] ropiky.net/draws/a-180n.png + stachelberg/majdalena/bunkry.cz photos:
//           asymmetric stepped R241A (right) + ventilator intake grille (left) -> hand ventilator R244 with vertical outlet hood,
//           curved semicircular fume collector hoods above embrasures -> horizontal exhaust pipes to visible exterior vents (výdechy),
//           cast-steel dark-gray 5-step main embrasures with tall narrow vertical slot, earth zához leaving ears exposed.
//
// Coordinate system (1:1 meters, right-handed Z-up):
//   +X = Right (vpravo)
//   +Y = Front / Enemy (čelo — Y = 0 is outer front face; rear is Y = -D_total)
//   +Z = Up (výška — Z = 0 is bottom of floor slab)

export const SCALE_PRESETS = [
  { id: 'N',    label: '1:160 (N)',   denom: 160 },
  { id: '144',  label: '1:144',       denom: 144 },
  { id: 'TT',   label: '1:120 (TT)',  denom: 120 },
  { id: 'H0',   label: '1:87 (H0)',   denom: 87  },
  { id: '72',   label: '1:72',        denom: 72  },
  { id: '48',   label: '1:48',        denom: 48  },
  { id: '35',   label: '1:35',        denom: 35  },
];

// --- Rodina A-XXX: tabulka variant [DENK + KST A140Z; provenience v komentářích] ---
// Úhel = úhel rozevření os protilehlých střílen (A-180 = naproti sobě, owner 16:21 8.12.2026, c6fb007).
// Řez (interiér 2.15, stěny 0.80/0.50, vchod 0.65, křídla 60°) je shodný pro celou rodinu [KST: „identical
// sections I-I' & II-II' for A-120..A-220"]. Hloubka konstantní 3.45 m.
// A-120 čelo 5.00 m je KANDIDÁT — PENDING VERIFY (job 20:15), nespouštět generování!
export const VARIANTY_A = [
  { id: 'A-120', angleDeg: 120, faceWidthM: 5.00, depthM: 3.45, status: 'pending-verify', note: 'čelo kandidát 5,00 m — čeká ověření (job 20.12.2026 20:15)' },
  { id: 'A-140', angleDeg: 140, faceWidthM: 6.95, depthM: 3.45, status: 'confirmed' },
  { id: 'A-160', angleDeg: 160, faceWidthM: 7.40, depthM: 3.45, status: 'confirmed' },
  { id: 'A-180', angleDeg: 180, faceWidthM: 8.70, depthM: 3.45, status: 'confirmed', note: 'střílny naproti sobě [DENK, owner 16:21 8.12.2026]' },
  { id: 'A-200', angleDeg: 200, faceWidthM: 8.40, depthM: 3.45, status: 'confirmed' },
  { id: 'A-220', angleDeg: 220, faceWidthM: 8.70, depthM: 3.45, status: 'confirmed' },
];

// Lom čela / rozevření čela v plánu [KST] — viz docs/ANALYZA-A-typu.md sekci „Lom čela / rozevření v plánu [KST]".
// 9.12.2026 07:40 VYPNUTO (owner Vilda: karty A-140+ „půdorys je špatně, osy střílen jsou naproti sobě"):
// 1) implementovaný SHEAR naklonil jen čelní hranu křídel — boční stěny uší (střílnové osy) se NEOTOČILY,
//    osy střílen zůstávají 180° → geometrie nekonzistentní.
// 2) Hodnota A-140 nemá měření (A140Z_rezy list je řezy); A-160 „±20°" pochází z listu A160Z_ll.pdf,
//    který patrně patří LOMENÉ variantě (ll = lomený) — nutné ověřit razítka.
// 3) Správná transformace = ROTACE celého křídla o pivotu (±halfWBody, 0), takže osa střílny křídla
//    se otáčí stejně → úhel os střílen = R přesně (definice ownera 16:21 8.12.2026).
// Čelo edge tilt při čisté rotaci křídla = (180−R)/2 — souhlas s [KST] měřením A-200 ±10–11°, A-220 ±20°,
// A-120 ≈±30°. Směr otáčení (ven/dovnitř) čeká ověření z [DENK] buněk / rozítek A200N/A220N.
// Funkce zůstává exportovaná (API stabilní) — vrací 0, dokud rotace není implementovaná a ověřená.
export const FRONT_WING_TILT_OVERRIDES = { 160: 20.0 };

export function frontWingTiltDeg(angleDeg) {
  const a = Math.round(Number(angleDeg));
  if (FRONT_WING_TILT_OVERRIDES[a] != null) return FRONT_WING_TILT_OVERRIDES[a];
  return ((a - 180) / 2) || 0;
}
export const LOM_DISABLED = true; // rotation-based lom not yet implemented/verified — do not apply

// Konstanty řezu rodiny A [KST A140Z]
export const REZ_A_CONSTANTS = {
  interiorDepthM: 2.15,       // [DENK 2.15 & KST: 1.00+0.50+0.65]
  frontWallM: 0.80,           // N [DENK] / 1.20 Z [KST A140Z]
  rearWallM: 0.50,            // N [DENK] / 0.80 Z [KST A140Z]
  doorWidthM: 0.65,           // vchod [DENK]
  wingsAngleDeg: 60,          // křídla malých zídek [DENK]
};

export function resolveVariantA(angleDeg) {
  const a = Math.round(Number(angleDeg));
  return VARIANTY_A.find((v) => v.angleDeg === a) || null;
}

export const DEFAULT_OPTIONS = {
  provedeni: 'N',          // 'N' (Normální) | 'Z' (Zesílený)
  scaleDenom: 87,          // 1:87 (H0) default; any positive number allowed
  mode: 'interior',        // 'exterior' (1 solid piece) | 'interior' (korpus + oddělávací střecha)
  minWallMm: 0.8,          // minimum printable feature/wall thickness in mm when protection enabled
  minWallProtect: true,    // automatically protect fragile features at small scales (N/TT)
  details: {
    embrasureSteps: true,  // ocelolitinové 5-stupňové střílny R245 (úzká štěrbina) + asymetrická schodková R241A
    grenadeChute: true,    // kulatý strmý granátový skluz C (vedle vchodu) + vnitřní poklop
    periscopes: true,      // 2× periskopové trubice R246 s polokulovým hříbkem
    roofCurb: true,        // historická obruba záhozu stropu (boky+týl, vpředu otevřená pro odtok vody)
    roofPins: true,        // 4 zarovnávací čepy v obvodových stěnách (samec korpus / samice stropnice)
    grassMound: false,     // volitelný zához (tráva): v interiéru jen na stropnici; v exteriéru i před čelem (uši odkryté)
    doorsGrille: true,     // funkční otočná mříž vstupní chodbičky R238 + pancéřové dveře R239 (od měřítka ≤ 1:100)
  },
  angleDeg: 180,           // úhel rozevření os protilehlých střílen (120–220°; A-180 = naproti sobě) [OWNER 16:21 8.12.2026]
  faceWidthM: null,        // šířka čela m (null = dle VARIANTY_A pro úhel; N 8.70 / Z 9.50)
  depthM: null,            // hloubka m (null = výpočet ze stěn, default 3.45 N / 4.15 Z)
  grilleOpenDeg: 0,        // úhel otevření vstupní mříže R238 v 3D náhledu (0°–90°, nezávisle na dveřích!)
  doorOpenDeg: 0,          // úhel otevření vnitřních pancéřových dveří R239 v 3D náhledu (0°–90°)
  equipment: {
    tables: true,          // střelecké stolky (90 cm) + žlábky chlazení + TK vz. 37 na lafetě
    ventilator: true,      // ruční ventilátor R244 (osa kliky do chodby) + široké lapače zplodin + lícující výdechy
    lining: false,         // vnitřní výdřeva hlavních místností a stropu (bez vstupní chodbičky!)
    crates: false,         // muniční bedny a výbava
    crew: false,           // postavy osádky ČS armády 1938 (výška 175 cm, přilba vz. 32)
  },
};

export function computeA180Spec(userOpts = {}) {
  const opts = {
    ...DEFAULT_OPTIONS,
    ...userOpts,
    details: { ...DEFAULT_OPTIONS.details, ...(userOpts.details || {}) },
    equipment: { ...DEFAULT_OPTIONS.equipment, ...(userOpts.equipment || {}) },
  };

  // --- A-XXX parametry: úhel rozevření, šířka čela, hloubka (defaults = A-180, bit-identická geometrie v14) ---
  const angleDegRaw = opts.angleDeg == null ? 180 : Number(opts.angleDeg);
  if (!Number.isFinite(angleDegRaw) || angleDegRaw < 120 || angleDegRaw > 220) {
    throw new Error(`A-XXX: úhel rozevření mimo rozsah 120–220° (dáno ${opts.angleDeg})`);
  }
  const angleDeg = Math.round(angleDegRaw);            // designace A-XXX dle ownera (celé stupně)
  const variantRow = resolveVariantA(angleDeg);

  const isZ = opts.provedeni === 'Z';
  const scaleDenom = Math.max(5, Math.min(1000, Number(opts.scaleDenom) || 87));
  const mmPerM = 1000 / scaleDenom;

  // --- Primary wall & slab dimensions (m) ---
  const tFront = isZ ? 1.20 : 0.80;      // [DENK 0.80 / KST A140Z 1.20]
  const tSide  = isZ ? 0.80 : 0.60;      // [KST A120N 0.60 / KST A140Z 0.80]
  const tRear  = isZ ? 0.80 : 0.50;      // [DENK 0.50 / KST A140Z 0.80]
  const hFloor = 0.50;                   // [KST A140Z 0.50]
  const hInt   = 2.00;                   // [KST A140Z 2.00]
  const hRoof  = isZ ? 1.00 : 0.60;      // [KST Pril-37-detaily-a 0.60 / 1.00]
  const rRoof  = isZ ? 0.60 : 0.40;      // [KST Pril-37-detaily-a r=40 / r=60]
  const rEar   = isZ ? 0.50 : 0.40;      // [DENK r=40 / KST A160Z r=50]
  const rRearCorner = isZ ? 0.60 : 0.40; // [KST A120N r=40 / A160Z r=60]

  // --- Interior dimensions (identical for N & Z per KST formwork!) ---
  const wInt = 4.65;                     // [KST A140Z: 1.50+0.50+0.65+0.50+1.50]
  const dInt = 2.15;                     // [DENK 2.15 & KST A140Z: 1.00+0.50+0.65]
  const halfWInt = wInt / 2;             // 2.325 m

  const wBody = wInt + 2 * tSide;        // 5.85 m (N) / 6.25 m (Z)
  const halfWBody = wBody / 2;           // 2.925 m (N) / 3.125 m (Z)
  const wEars = opts.faceWidthM != null ? Number(opts.faceWidthM) : (isZ ? 9.50 : 8.70);       // [DENK 8.70 N; 9.50 Z; šířka čela = parametr varianty]
  const halfWEars = wEars / 2;           // 4.35 m (N) / 4.75 m (Z)

  // --- Lom čela dle rozevření [KST, docs/ANALYZA-A-typu.md]: křídla čela za lomem na ±halfWBody
  //     se v půdorysu stáčí o frontWingTilt(angleDeg) zrcadlově (chevron) — shear: ΔY = (|x|−halfWBody)·tan(tilt).
  //     Střední díl rovnoběžný s osou; A-180 → tilt=0 → bit-identický půdorys v14. Svislé posuny dílů
  //     zůstávají dle [DENK]/[KST] řezů (lom je čistě planární v půdorysu).
  const wingTiltDeg = LOM_DISABLED ? 0 : frontWingTiltDeg(angleDeg); // 9.12. lom vypnut — čeká rotaci křídel ověřenou z [KST] (viz hlavička souboru)
  const wingTiltRad = (wingTiltDeg * Math.PI) / 180;
  const wingTiltTan = Math.tan(wingTiltRad);

  const dTotal = opts.depthM != null ? Number(opts.depthM) : (tFront + dInt + tRear);  // 3.45 m (N) / 4.15 m (Z) — parametr varianty
  const hKorpus = hFloor + hInt;         // 2.50 m
  const hTotal = hFloor + hInt + hRoof;  // 3.10 m (N) / 3.50 m (Z)

  const yFrontOut = 0.0;
  const yFrontIn  = -tFront;
  const yRearIn   = -(tFront + dInt);
  const yRearOut  = -dTotal;

  // --- Interior room & baffled entrance layout (fixed KST interior + a-180n.png U-niche & grille recess!) ---
  const vestHalfW = 0.36;                // front vestibule width x in [-0.36, +0.36] (fits intake grille + asym R241A!)
  const vestRecessX = 0.44;              // 8-11 cm deep left wall recess (výklenek) so open R238 lattice grille folds flush!
  const vestRecessY = yRearIn + 0.67;    // length of left vestibule recess matching open R238 grille width!
  const vestDepth = 0.70;
  const tBaffleWall = 0.45;
  const pierHalfW = 0.825;
  const r239RoomX = 0.54;                // inner face of thin R239 doorway wall (0.18 m thick -> 28.5 cm short inner passage behind R239!)
  const nicheHalfW = 0.56;               // inner U-niche width (x in [-0.56, +0.56]) housing R244 ventilator + R241A
  const yVestFront = yRearIn + vestDepth;
  const yBaffleFront = yRearIn + vestDepth + tBaffleWall;
  const yWingFront = yBaffleFront + 0.38; // two flanking concrete wing walls (malé zídky po stranách výklenku!)

  // Rear beveled corners (asymmetric per Denkschrift, KST & a-180n.png)
  const leftBevelInStart  = [-halfWInt, yFrontIn - 1.48];
  const leftBevelInEnd    = [-1.22, yRearIn];
  const rightBevelInStart = [halfWInt, yFrontIn - 1.73];
  const rightBevelInEnd   = [1.18, yRearIn];

  function lineOffsetOutward(p0, p1, dist) {
    const dx = p1[0] - p0[0], dy = p1[1] - p0[1];
    const len = Math.hypot(dx, dy);
    return { nx: dy / len, ny: -dx / len, d: dist, p0, p1 };
  }
  function intersectLines(a0, a1, b0, b1) {
    const x1 = a0[0], y1 = a0[1], x2 = a1[0], y2 = a1[1];
    const x3 = b0[0], y3 = b0[1], x4 = b1[0], y4 = b1[1];
    const den = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4);
    const t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / den;
    return [x1 + t * (x2 - x1), y1 + t * (y2 - y1)];
  }

  const lb = lineOffsetOutward(leftBevelInStart, leftBevelInEnd, tRear);
  const lbOut0 = [leftBevelInStart[0] + lb.nx * tRear, leftBevelInStart[1] + lb.ny * tRear];
  const lbOut1 = [leftBevelInEnd[0]   + lb.nx * tRear, leftBevelInEnd[1]   + lb.ny * tRear];
  const leftCornerOut   = intersectLines([-halfWBody, 0], [-halfWBody, -10], lbOut0, lbOut1);
  const leftRearFlatOut = intersectLines([-10, yRearOut], [10, yRearOut], lbOut0, lbOut1);

  const rb = lineOffsetOutward(rightBevelInEnd, rightBevelInStart, tRear);
  const rbOut0 = [rightBevelInEnd[0]   + rb.nx * tRear, rightBevelInEnd[1]   + rb.ny * tRear];
  const rbOut1 = [rightBevelInStart[0] + rb.nx * tRear, rightBevelInStart[1] + rb.ny * tRear];
  const rightCornerOut   = intersectLines([halfWBody, 0], [halfWBody, -10], rbOut0, rbOut1);
  const rightRearFlatOut = intersectLines([-10, yRearOut], [10, yRearOut], rbOut0, rbOut1);

  // --- Embrasures, doors (with outer & inner thresholds!), chute, exhaust vents, periscopes ---
  const yEmbrAxis = yFrontIn - 0.95;
  const zEmbrAxis = hFloor + 1.30;

  const doorOuterW = 0.65, doorOuterH = 1.56;
  const doorOuterSillZ = hFloor + 0.18;  // 18 cm raised outer threshold (práh ven -> snížená chodbička)
  const doorInnerW = 0.60, doorInnerH = 1.50;
  const doorInnerSillZ = hFloor + 0.14;  // 14 cm raised inner threshold (práh dovnitř)

  const minWallRealM = opts.minWallProtect ? (opts.minWallMm / mmPerM) : 0;
  const warnings = [];
  if (tRear * mmPerM < 2.0) {
    warnings.push(`Tenké hlavní stěny (${(tRear * mmPerM).toFixed(2)} mm v měřítku 1:${scaleDenom}) — doporučeno SLA nebo režim Exteriér.`);
  }
  if (opts.mode === 'interior' && tBaffleWall * mmPerM < opts.minWallMm) {
    warnings.push(`Vnitřní příčka (${(tBaffleWall * mmPerM).toFixed(2)} mm) je pod limitem ${opts.minWallMm} mm — aktivní ochrana ji zesílí.`);
  }
  if (scaleDenom >= 120 && opts.mode === 'interior' && (opts.equipment.crew || opts.equipment.crates || opts.equipment.ventilator)) {
    warnings.push(`V měřítku 1:${scaleDenom} jsou jemné detaily interiéru (<1,5 mm) ideální pro resinový (SLA) tisk.`);
  }
  const doorsRecommended = scaleDenom <= 100;
  if (opts.mode === 'interior' && opts.details.doorsGrille && !doorsRecommended) {
    warnings.push(`Funkční otočná mříž R238 a dveře R239 dávají smysl od měřítka 1:87 (H0) a větších — v 1:${scaleDenom} jsou pruty mříže příliš tenké pro FDM.`);
  }

  // Historically accurate cast-steel 5-step main embrasure R245 (strilna_krop.jpg / strilna_neupr.jpg / strilna_cerna.jpg):
  // Concrete outer recess -> dark-gray cast-steel stepped frame -> tall narrow vertical firing slot (~9 x 22 cm)!
  const throatW = Math.max(0.095, minWallRealM * 0.72); // tall narrow vertical keyhole slot!
  const throatH = Math.max(0.22,  minWallRealM * 0.95);
  const embrasure = {
    yAxis: yEmbrAxis,
    zAxis: zEmbrAxis,
    // Concrete outer surround (step 0) + 5 dark-gray cast-steel steps (steps 1..5)
    concreteOuterW: 0.76,
    concreteOuterH: 0.62,
    concreteStepD:  0.14,
    steps: [
      { d: 0.14, w: 0.64, h: 0.52 }, // outer cast-steel frame
      { d: 0.28, w: 0.50, h: 0.43 }, // steel step 1
      { d: 0.42, w: 0.37, h: 0.35 }, // steel step 2
      { d: 0.56, w: 0.25, h: 0.29 }, // steel step 3
      { d: 0.70, w: 0.16, h: 0.25 }, // steel step 4
      { d: 0.80, w: throatW, h: throatH }, // narrow vertical gun/sight slot!
    ],
    innerW: 0.52,
    innerH: 0.46,
    outerW: 0.76,
    outerH: 0.62,
    throatW,
    throatH,
    dThroat: 0.80,
  };

  // Truly ASYMMETRIC stepped entrance embrasure R241A (per a-180n.png, vykres_stach.jpg, kralicky_03.jpg!):
  // Positioned on the RIGHT side of the vestibule front wall (xVest = +0.14 m), leaving clean masonry left for intake grille:
  //   - RIGHT cheek (next to right jamb x=+0.38 m) is NEARLY STRAIGHT (minimal step-in)!
  //   - LEFT cheek (toward ventilator intake & entrance center) is WIDELY STEPPED & ANGLED diagonally
  //     so fire sweeps across the entire entrance doorway!
  const entrThroatW = Math.max(0.09, minWallRealM * 0.68);
  const entrThroatH = Math.max(0.16, minWallRealM * 0.85);
  const entrEmbr = {
    xVest: +0.14,    // outer opening center in vestibule front wall (right side)
    xRoom: +0.20,    // inner opening center shifted right -> diagonal asymmetry!
    z: hFloor + 1.25,
    // Each step explicitly defines left & right X offsets [xL, xR] relative to xVest (asymmetric!)
    steps: [
      { d: 0.00, xL: -0.17, xR: +0.16, h: 0.36 }, // outer dark-gray steel frame (wide left splay!)
      { d: 0.22, xL: -0.10, xR: +0.14, h: 0.29 }, // step 1: big step on LEFT, tiny step on RIGHT!
      { d: 0.44, xL: -0.03, xR: +0.13, h: 0.23 }, // step 2: big step on LEFT, tiny step on RIGHT!
      { d: 0.66, xL: +0.02, xR: +0.12, h: 0.19 }, // step 3
      { d: 0.78, xL: +0.11 - entrThroatW, xR: +0.11, h: entrThroatH }, // narrow asymmetric slot near right cheek!
    ],
    innerW: 0.28,
    innerH: 0.30,
    w: 0.34,
    h: 0.36,
  };

  // Ventilator fresh-air intake grille in entrance vestibule (LEFT of asymmetric R241A, aligned directly with R244 blower!)
  const ventIntake = {
    x: -0.19,
    z: hFloor + 1.00,
    w: 0.23,
    h: 0.23,
  };

  // Exact confirmed location of circular steep grenade chute C (per a-180n.png, zahoz_bunkry.jpg, Pril-37-detaily-a.pdf: A=29/46, B=60):
  // Located right at the inner-left end of the left rear bevel (immediately left of the entrance doorway, above the 90x90 cm impact pad!)
  const chuteT = 0.22; // close to rear-flat corner beside entrance (leaving outer-left bevel free for exhaust vent!)
  const chuteCenterOut = [
    leftRearFlatOut[0] + (leftCornerOut[0] - leftRearFlatOut[0]) * chuteT,
    leftRearFlatOut[1] + (leftCornerOut[1] - leftRearFlatOut[1]) * chuteT,
  ];
  const chuteCenterIn = [
    leftBevelInEnd[0] + (leftBevelInStart[0] - leftBevelInEnd[0]) * chuteT,
    leftBevelInEnd[1] + (leftBevelInStart[1] - leftBevelInEnd[1]) * chuteT,
  ];
  const chuteR = Math.max(0.08, minWallRealM * 0.65); // real Ø 16 cm circular pipe
  const grenadeChute = {
    outXY: chuteCenterOut,
    inXY: chuteCenterIn,
    zIn:  hFloor + (isZ ? 1.38 : 1.28),
    zOut: hFloor + 0.56, // steep ~52° downward slope right onto the rear impact pad!
    r: chuteR,
    protrudeIn: 0.18,
  };

  // Periscope tubes R246 ending in hemispherical armored mushroom domes (polokoule / hříbek)
  const periscopeR = Math.max(0.075, minWallRealM * 0.65);
  const periscopeH = 0.24;
  const periscopes = [
    { x: -1.55, y: yFrontIn - 0.38, r: periscopeR, h: periscopeH },
    { x: +1.55, y: yFrontIn - 0.38, r: periscopeR, h: periscopeH },
  ];

  // U-shaped rear/side roof obruba (OPEN at front enemy side so rainwater drains forward into zához!)
  const curb = {
    rimW: 0.10,
    drop: 0.10,
    slopeRun: 0.30, // 1:3 inward slope along sides & rear!
  };

  // 4 alignment pins (4 čepy: samec na korpusu, samice ve stropnici)
  const pinR = Math.min(0.14, Math.max(0.10, 1.05 / mmPerM));
  const pinH = Math.min(0.26, Math.max(0.16, 2.4 / mmPerM));
  const pinClearR = 0.28 / mmPerM;
  const pinClearH = 0.35 / mmPerM;
  const roofPins = [
    { x: -2.55, y: -tFront * 0.50 },
    { x: +2.55, y: -tFront * 0.50 },
    { x: -0.62, y: yRearOut + tRear * 0.50 },
    { x: +0.62, y: yRearOut + tRear * 0.50 },
  ];

  // --- Parametric outer ring generator ---
  function buildOuterRing(inset = 0, segsEar = 10, segsCorner = 6) {
    const ins = Math.max(0, inset);
    const yF = yFrontOut - ins;
    const earMaxIns = Math.max(0, tFront / 2 - 0.08);
    const yEB = yFrontIn + Math.min(ins, earMaxIns);
    const xET = halfWEars - ins;
    const xB = halfWBody - ins;
    const yRO = yRearOut + ins;

    const lbIn0 = [lbOut0[0] - lb.nx * ins, lbOut0[1] - lb.ny * ins];
    const lbIn1 = [lbOut1[0] - lb.nx * ins, lbOut1[1] - lb.ny * ins];
    const lc = intersectLines([-xB, 0], [-xB, -10], lbIn0, lbIn1);
    const lrf = intersectLines([-10, yRO], [10, yRO], lbIn0, lbIn1);

    const rbIn0 = [rbOut0[0] - rb.nx * ins, rbOut0[1] - rb.ny * ins];
    const rbIn1 = [rbOut1[0] - rb.nx * ins, rbOut1[1] - rb.ny * ins];
    const rc = intersectLines([xB, 0], [xB, -10], rbIn0, rbIn1);
    const rrf = intersectLines([-10, yRO], [10, yRO], rbIn0, rbIn1);

    const earHalfT = Math.max(0.02, (yF - yEB) / 2);
    const rEarFront = Math.max(0.01, Math.min(rEar - ins * 0.7, earHalfT * 0.90));
    const rCornerEff = Math.max(0.03, rRearCorner - ins * 0.85);

    const pts = [];
    const pushArc = (cx, cy, r, a0, a1, segs) => {
      for (let i = 0; i <= segs; i++) {
        const a = a0 + ((a1 - a0) * i) / segs;
        pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
      }
    };
    const filletCorner = (prevPt, currPt, nextPt, r, segs) => {
      const v1x = prevPt[0] - currPt[0], v1y = prevPt[1] - currPt[1];
      const v2x = nextPt[0] - currPt[0], v2y = nextPt[1] - currPt[1];
      const l1 = Math.hypot(v1x, v1y), l2 = Math.hypot(v2x, v2y);
      const u1x = v1x / l1, u1y = v1y / l1;
      const u2x = v2x / l2, u2y = v2y / l2;
      const dot = Math.max(-0.999, Math.min(0.999, u1x * u2x + u1y * u2y));
      const ang = Math.acos(dot);
      const dist = Math.min(r / Math.tan(ang / 2), Math.min(l1, l2) * 0.35);
      const effR = dist * Math.tan(ang / 2);
      const p1 = [currPt[0] + u1x * dist, currPt[1] + u1y * dist];
      const p2 = [currPt[0] + u2x * dist, currPt[1] + u2y * dist];
      const bx = u1x + u2x, by = u1y + u2y;
      const bl = Math.hypot(bx, by);
      const cDist = effR / Math.sin(ang / 2);
      const cx = currPt[0] + (bx / bl) * cDist;
      const cy = currPt[1] + (by / bl) * cDist;
      let a1 = Math.atan2(p1[1] - cy, p1[0] - cx);
      let a2 = Math.atan2(p2[1] - cy, p2[0] - cx);
      let da = a2 - a1;
      while (da > Math.PI) da -= 2 * Math.PI;
      while (da < -Math.PI) da += 2 * Math.PI;
      pushArc(cx, cy, effR, a1, a1 + da, segs);
    };

    const xLeftArc = -xET + rEarFront;
    pushArc(xLeftArc, yF - rEarFront, rEarFront, Math.PI / 2, Math.PI, segsEar / 2);
    pushArc(xLeftArc, yEB + rEarFront, rEarFront, Math.PI, 1.5 * Math.PI, segsEar / 2);
    pts.push([-xB, yEB]);
    filletCorner([-xB, yEB], lc, lrf, rCornerEff, segsCorner);
    filletCorner(lc, lrf, rrf, Math.min(0.12, rCornerEff * 0.3), 2);
    filletCorner(lrf, rrf, rc, Math.min(0.12, rCornerEff * 0.3), 2);
    filletCorner(rrf, rc, [xB, yEB], rCornerEff, segsCorner);
    pts.push([xB, yEB]);
    const xRightArc = xET - rEarFront;
    pushArc(xRightArc, yEB + rEarFront, rEarFront, -Math.PI / 2, 0, segsEar / 2);
    pushArc(xRightArc, yF - rEarFront, rEarFront, 0, Math.PI / 2, segsEar / 2);

    // 4 exact split points on the straight front enemy edge (y = yF) for the RECESSED open-front roof basin!
    // Allows the roof fillet to rise smoothly to z = hTotal on ears/sides/rear while dipping 10 cm (1:3 slope)
    // across [-xIn .. +xIn] on the front edge so rainwater drains freely forward with ZERO raised lip!
    const xRimFront = halfWBody - rRoof - curb.rimW;
    const xInFront  = xRimFront - curb.slopeRun;
    pts.push([+xRimFront, yF]);
    pts.push([+xInFront,  yF]);
    pts.push([-xInFront,  yF]);
    pts.push([-xRimFront, yF]);

    // Lom čela (rozevření křídel) — shear celého křídla (uši) za lomem na ±halfWBody
    if (wingTiltRad !== 0) {
      for (const p of pts) {
        const ax = Math.abs(p[0]);
        if (ax > halfWBody) p[1] += (ax - halfWBody) * wingTiltTan;
      }
    }

    return pts;
  }

  /**
   * Main body roof plateau polygon inset by `ins` on sides & rear, and `insFront` on the front edge.
   * Used for both the open-front U-shaped roof rim (obruba) AND the roof turf/grass cap!
   */
  function buildBodyPlateauRing(ins, insFront = ins) {
    const yF = yFrontOut - insFront;
    const xB = halfWBody - ins;
    const yRO = yRearOut + ins;
    const lb0 = [lbOut0[0] - lb.nx * ins, lbOut0[1] - lb.ny * ins];
    const lb1 = [lbOut1[0] - lb.nx * ins, lbOut1[1] - lb.ny * ins];
    const lc = intersectLines([-xB, 0], [-xB, -10], lb0, lb1);
    const lrf = intersectLines([-10, yRO], [10, yRO], lb0, lb1);

    const rb0 = [rbOut0[0] - rb.nx * ins, rbOut0[1] - rb.ny * ins];
    const rb1 = [rbOut1[0] - rb.nx * ins, rbOut1[1] - rb.ny * ins];
    const rc = intersectLines([xB, 0], [xB, -10], rb0, rb1);
    const rrf = intersectLines([-10, yRO], [10, yRO], rb0, rb1);

    return [[-xB, yF], lc, lrf, rrf, rc, [xB, yF]];
  }

  const outerRing = buildOuterRing(0, 10, 6);

  // Two exterior exhaust outlets (`výduch ventilace` per uploaded A-180 diagram & a-180n.png!):
  // Positioned right near the OUTER ends of BOTH left & right rear bevel walls (directly behind each wide fume collector hood!),
  // strictly perpendicular to each rear bevel wall and guaranteed clear of corner fillets in BOTH N & Z!
  const findMainBevelSeg = (side) => {
    let best = null;
    for (let i = 0; i < outerRing.length; i++) {
      const a = outerRing[i], b = outerRing[(i + 1) % outerRing.length];
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      if (side < 0 ? mx > -1.0 : mx < 1.0) continue;
      if (my > yFrontIn - 1.0) continue;
      if (Math.abs(a[0] - b[0]) < 0.25 || Math.abs(a[1] - b[1]) < 0.15) continue;
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (!best || len > best.len) best = { a, b, len };
    }
    return best;
  };
  const segBevelL = findMainBevelSeg(-1);
  const segBevelR = findMainBevelSeg(+1);
  // Left bevel runs outer-left -> rear-left (CCW), so outer corner is near u = 0!
  const uL = segBevelL ? Math.min(0.32, 0.20 / segBevelL.len) : 0.20;
  const outL = segBevelL
    ? [segBevelL.a[0] + (segBevelL.b[0] - segBevelL.a[0]) * uL, segBevelL.a[1] + (segBevelL.b[1] - segBevelL.a[1]) * uL]
    : [leftCornerOut[0], leftCornerOut[1]];
  // Right bevel runs rear-right -> outer-right (CCW), so outer corner is near u = 1!
  const uR = segBevelR ? Math.max(0.68, 1 - 0.20 / segBevelR.len) : 0.80;
  const outR = segBevelR
    ? [segBevelR.a[0] + (segBevelR.b[0] - segBevelR.a[0]) * uR, segBevelR.a[1] + (segBevelR.b[1] - segBevelR.a[1]) * uR]
    : [rightCornerOut[0], rightCornerOut[1]];

  const exhaustVents = [
    {
      side: -1,
      outXY: outL,
      inXY: [outL[0] - lb.nx * tRear, outL[1] - lb.ny * tRear],
      z: hFloor + 1.76,
      r: Math.max(0.07, minWallRealM * 0.55),
    },
    {
      side: +1,
      outXY: outR,
      inXY: [outR[0] - rb.nx * tRear, outR[1] - rb.ny * tRear],
      z: hFloor + 1.76,
      r: Math.max(0.07, minWallRealM * 0.55),
    },
  ];

  // Interior room polygon matching a-180n.png exact geometry:
  //   - U-shaped central niche & flanking wing walls (`malé zídky` around R244 + R241A)
  //   - Straight right pier face at +pierHalfW stepping LEFT to +r239RoomX at yVestFront -> short inner doorway passage!
  const roomPolyCCW = [
    [-halfWInt, yFrontIn],
    leftBevelInStart,
    leftBevelInEnd,
    [-pierHalfW, yRearIn],
    [-pierHalfW, yWingFront],
    [-nicheHalfW, yWingFront],
    [-nicheHalfW, yBaffleFront],
    [+nicheHalfW, yBaffleFront],
    [+nicheHalfW, yWingFront],
    [+pierHalfW, yWingFront],
    [+pierHalfW, yVestFront + 0.02],
    [+r239RoomX, yVestFront + 0.02],
    [+r239RoomX, yRearIn],
    rightBevelInEnd,
    rightBevelInStart,
    [+halfWInt, yFrontIn],
  ];

  // Entrance vestibule polygon WITH left wall recess (`výklenek` for open R238 lattice grille!)
  const vestibulePolyCCW = [
    [-vestHalfW, yVestFront],
    [-vestHalfW, vestRecessY],
    [-vestRecessX, vestRecessY],
    [-vestRecessX, yRearIn],
    [+vestHalfW, yRearIn],
    [+vestHalfW, yVestFront],
  ];

  const dimsM = {
    wEars, wBody, wInt, dTotal, dInt,
    tFront, tSide, tRear,
    hFloor, hInt, hRoof, hKorpus, hTotal,
    rRoof, rEar, rRearCorner,
    doorOuterW, doorOuterH, doorOuterSillZ,
    doorInnerW, doorInnerH, doorInnerSillZ,
    yEmbrAxis, zEmbrAxis,
  };
  const dimsMm = Object.fromEntries(
    Object.entries(dimsM).map(([k, v]) => [k, Number((v * mmPerM).toFixed(2))])
  );

  // --- Historická osádka LO vz. 37 typ A = 7 mužů (STANDARD celého katalogu: počet vždy dle historických
  //     předpisů, pozice bez kolizí s vybavením a dveřmi — hlídá deterministické QA!)
  // [OWNER: Vilda 8.12.2026 — „v objektu A mělo být sedm mužů"; rozmístění dle dispozice KST + a-180n.png]
  // Pozice = součást SSOT (1:1 m). facingAngle = azimut prsou (0 = +X směr, +Y = k čelu/nepříteli).
  // pose: 'gunner' (ruce na lafetě) | 'ventilator' (klika R244) | 'commander' (periskop/pozorování) | 'loader' (zbrojíř/nabíječ)
  const crew = {
    count: 7,
    source: 'osádka LO vz. 37 typ A = 7 mužů [OWNER 8.12.2026; rozmístění dle KST řezů + a-180n.png]',
    // Rozmístění 3 doplněných figur dle automatizované kolizní analýzy v19 (grid-scan tri-tri vs. celý interiér,
    // dveře 90°, mřížka 85°, plná výbava; pen==0; kontakt figur ↔ zařízení povolen = kontaktní toleranční model).
    // Lomenost/silueta dle [MOS]. Pozice jsou [≈] modelářské (reálná osádka stála těsně u zbraně a dřevěn). [VUA]/[KST] dávají počet, ne umístění jednotlivců.
    positions: [
      { x: -1.42, y: yEmbrAxis,        facing: Math.PI,             pose: 'gunner',     role: 'střelec levé střílny R245' },
      { x: +1.42, y: yEmbrAxis,        facing: 0,                   pose: 'gunner',     role: 'střelec pravé střílny R245' },
      { x: -1.28, y: yFrontIn - 0.36,  facing: Math.PI / 2,         pose: 'commander',  role: 'velitel — periskop vlevo' },
      { x: +0.16, y: yFrontIn - 0.30,  facing: -Math.PI / 2 - 0.42, pose: 'ventilator', role: 'sluha ventilátoru R244' },
      { x: -1.26, y: yEmbrAxis - 0.59, facing: Math.PI,             pose: 'loader',     role: 'nabíječ levé střílny' },
      { x: +1.43, y: yEmbrAxis - 0.61, facing: 0,                   pose: 'loader',     role: 'nabíječ pravé střílny' },
      { x: +0.88, y: yFrontIn - 0.45,  facing: 0,                   pose: 'commander',  role: 'svědek pravého periskopu R246' },
    ],
  };

  return {
    id: `a-${angleDeg}`,
    name: `LO vz. 37 — typ A-${angleDeg} (${isZ ? 'zesílený Z' : 'normální N'})`,
    variant: {
      id: `A-${angleDeg}`,
      angleDeg,
      frontWingTiltDeg: wingTiltDeg,
      faceWidthM: wEars,
      depthM: dTotal,
      status: variantRow ? variantRow.status : 'custom',
      table: variantRow || null,
    },
    opts,
    isZ,
    scaleDenom,
    mmPerM,
    dimsM,
    dimsMm,
    warnings,
    coords: {
      halfWEars, halfWBody, halfWInt, pierHalfW, r239RoomX, nicheHalfW, vestHalfW, vestRecessX, vestRecessY,
      yFrontOut, yFrontIn, yRearIn, yRearOut, yVestFront, yBaffleFront, yWingFront,
      leftCornerOut, leftRearFlatOut, rightCornerOut, rightRearFlatOut,
      leftBevelInStart, leftBevelInEnd, rightBevelInStart, rightBevelInEnd,
      lb, rb,
    },
    outerRing,
    buildOuterRing,
    buildBodyPlateauRing,
    roomPolyCCW,
    vestibulePolyCCW,
    embrasure,
    entrEmbr,
    ventIntake,
    grenadeChute,
    exhaustVents,
    periscopes,
    curb,
    pins: { list: roofPins, r: pinR, h: pinH, clearR: pinClearR, clearH: pinClearH },
    doorsRecommended,
    crew,
    doors: {
      // Articulated pivot-pin specs (for R238 lattice grille + R239 armored door)
      pivotR: Math.max(0.022, 0.45 / mmPerM),        // sturdy printable pivot pin radius
      socketClearR: 0.25 / mmPerM,                   // +0.25 mm radial print clearance
      pivotLen: Math.max(0.06, 1.2 / mmPerM),        // pin engagement length top & bottom
      barR: Math.max(0.014, 0.38 / mmPerM),          // lattice grille bar thickness (protected for printability)
      // R238 outer lattice grille pivot inside LEFT wall recess (výklenek) of entrance vestibule (folds flush into recess at 90°!)
      r238Pivot: { x: -doorOuterW / 2 - 0.025, y: yRearIn + 0.036, zBot: doorOuterSillZ + 0.015, zTop: doorOuterSillZ + doorOuterH - 0.015 },
      // R239 inner armored door pivot on LEFT jamb viewed from outside (= UPPER/FRONT jamb at r239RoomX!), opens INWARD (+X)!
      r239Pivot: { x: r239RoomX + 0.036, y: yVestFront - 0.056, zBot: doorInnerSillZ + 0.015, zTop: doorInnerSillZ + doorInnerH - 0.015 },
    },
  };
}
