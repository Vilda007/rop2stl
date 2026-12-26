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

// --- Rodina A-XXX: tabulka variant [DENK 1941 + KST 1937 1:25 PO 11/12] ---
// Úhel XXX = úhel rozevření os protilehlých střílen promítnutý do půdorysu (A-180 = osy v přímce naproti sobě).
// Sklon každé střílnové osy od bočního směru ±X: beta = (180 - XXX) / 2:
//   - A-120 (+30°), A-140 (+20°): palba vpřed k nepříteli, boky skloněné dovnitř k čelu, uši zahnuté vpřed o +beta
//   - A-160 (+10°): palba +10° vpřed, boky skloněné +10° dovnitř, čelo rovné (kratší uši se zadní hranou +10°)
//   - A-180 (0°): osy v přímce, boky kolmé k čelu, rovné čelo i uši (pilotní baseline SSOT)
//   - A-200 (-10°), A-220 (-20°): palba vzad k týlu, boky skloněné ven k čelu, čelní křídla i uši lomené vzad o -|beta|
// Řez (podlaha 0.50, světlá výška 2.00, strop 0.60 N / 1.00 Z, hloubka interiéru 2.15) je shodný pro celou rodinu [KST A140Z_rezy].
// „Lomený" (ll = lomený levý, lp = lomený pravý) v archivech KST značí VÝŠKOVÉ zalomení do svahu (-1,00 m, 4×25/25 cm),
// nikoli půdorysný lom čela!
export const VARIANTY_A = [
  { id: 'A-120', angleDeg: 120, betaDeg: +30, frontMode: 'ears_forward', faceWidthM: 6.40, faceWidthZM: 7.12, depthM: 3.45, status: 'confirmed', note: 'osy 120° (+30° vpřed), uši zahnuté vpřed [DENK 6,40 / KST A120N/Z]' },
  { id: 'A-140', angleDeg: 140, betaDeg: +20, frontMode: 'ears_forward', faceWidthM: 6.95, faceWidthZM: 7.75, depthM: 3.45, status: 'confirmed', note: 'osy 140° (+20° vpřed), uši zahnuté vpřed [DENK 6,95 / KST A140Z řezy]' },
  { id: 'A-160', angleDeg: 160, betaDeg: +10, frontMode: 'straight',     faceWidthM: 7.40, faceWidthZM: 7.93, depthM: 3.45, status: 'confirmed', note: 'osy 160° (+10° vpřed), rovné čelo [DENK 7,40 / KST A160Z 7,93]' },
  { id: 'A-180', angleDeg: 180, betaDeg:   0, frontMode: 'straight',     faceWidthM: 8.70, faceWidthZM: 9.50, depthM: 3.45, status: 'confirmed', note: 'osy 180° (naproti sobě), rovné čelo [DENK 8,70 / SSOT baseline]' },
  { id: 'A-200', angleDeg: 200, betaDeg: -10, frontMode: 'wings_back',   faceWidthM: 8.40, faceWidthZM: 9.20, depthM: 3.45, status: 'confirmed', note: 'osy 200° (-10° vzad), čelní křídla vzad [DENK 8,40 / KST A200N_lp]' },
  { id: 'A-220', angleDeg: 220, betaDeg: -20, frontMode: 'wings_back',   faceWidthM: 8.70, faceWidthZM: 9.50, depthM: 3.45, status: 'confirmed', note: 'osy 220° (-20° vzad), čelní křídla vzad [DENK 8,70 / KST A220N 8,72]' },
];

// Parametry lomené (svahové) modifikace dle KST A160Z_ll (2.4.1938) a A200N_lp (31.3.1938):
export const LOMENY_SPECS = Object.freeze({
  elevationDropM: 1.00,   // výškový rozdíl mezi horní (±0) a dolní (-100) střeleckou místností
  stairSteps: 4,          // 4 schody 25/25 cm v čelní chodbě
  stairRiseM: 0.25,
  stairTreadM: 0.25,
  entranceRule: 'Vchod R238 + pancéřové dveře R239 vždy ústí do VYŠŠÍ (±0) střelecké místnosti; granátový skluz C je v NIŽŠÍ (-100) místnosti.',
});

export const FRONT_WING_TILT_OVERRIDES = {};

export function frontWingTiltDeg(angleDeg) {
  const a = Math.round(Number(angleDeg));
  return ((180 - a) / 2) || 0;
}
export const LOM_DISABLED = false;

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
  scaleDenom: 48,          // 1:48 default; any positive number allowed
  mode: 'interior',        // 'exterior' (1 solid piece) | 'interior' (korpus + oddělávací střecha)
  minWallMm: 0.8,          // minimum printable feature/wall thickness in mm when protection enabled
  minWallProtect: true,    // automatically protect fragile features at small scales (N/TT)
  details: {
    embrasureSteps: true,  // ocelolitinové 5-stupňové střílny R245 (úzká štěrbina) + asymetrická schodková R241A
    grenadeChute: true,    // kulatý strmý granátový skluz C (vedle vchodu) + vnitřní poklop
    coolingGrooves: false, // zapuštěné žlábky na chlazení hlavní R 410 v podlaze (85×15 cm, 12–18 cm hloubka)
    periscopes: true,      // 2× periskopové trubice R246 s polokulovým hříbkem
    roofCurb: true,        // historická obruba záhozu stropu (boky+týl, vpředu otevřená pro odtok vody)
    roofPins: true,        // 4 zarovnávací čepy v obvodových stěnách (samec korpus / samice stropnice)
    grassMound: false,     // volitelný zához (tráva) na stropnici (plynule navazuje na čelní/boční násep)
    earthMound: false,     // volitelný zához před čelem / boky (samostatný díl pro tisk)
    moundTexture: false,   // organická textura záhozu (přirozené nerovnosti hlíny a drnů)
    doorsGrille: true,     // funkční otočná mříž vstupní chodbičky R238 + pancéřové dveře R239 (od měřítka ≤ 1:100)
    separateEmbrasures: false, // samostatné ocelolitinové střílny k tisku zvlášť (od měřítka ≤ 1:48)
  },
  angleDeg: 180,           // úhel rozevření os protilehlých střílen (120–220°; A-180 = naproti sobě) [OWNER 16:21 8.12.2026]
  faceWidthM: null,        // šířka čela m (null = dle VARIANTY_A pro úhel; N 8.70 / Z 9.50)
  depthM: null,            // hloubka m (null = výpočet ze stěn, default 3.45 N / 4.15 Z)
  grilleOpenDeg: 0,        // úhel otevření vstupní mříže R238 v 3D náhledu (0°–90°, nezávisle na dveřích!)
  doorOpenDeg: 0,          // úhel otevření vnitřních pancéřových dveří R239 v 3D náhledu (0°–90°)
  equipment: {
    tables: true,          // střelecké stolky (90 cm) + žlábky chlazení + TK vz. 37 na lafetě
    ventilator: true,      // ruční ventilátor R244 (osa kliky do chodby) + široké lapače zplodin + lícující výdechy
    periscopes: true,      // vnitřní zrcadlové tubusy stropních periskopů R246 (zasouvací čep do slotu ve stropnici)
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
  const scaleDenom = Math.max(5, Math.min(1000, Number(opts.scaleDenom) || 48));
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

  const dInt = 2.15;                     // [DENK 2.15 & KST A140Z: 1.00+0.50+0.65]

  const slopeModeRaw = userOpts.slopeMode || 'rovny';
  const slopeMode = (slopeModeRaw === 'lomeny_levy' || slopeModeRaw === 'lomeny_pravy') ? slopeModeRaw : 'rovny';
  const baseModeRaw = userOpts.baseMode || 'flat';
  const baseMode = (slopeMode !== 'rovny' && baseModeRaw === 'stepped') ? 'stepped' : 'flat';
  const makeSlopeSpec = (hTotalVal) => {
    const isLP = slopeMode === 'lomeny_pravy';
    const isLomeny = slopeMode !== 'rovny';
    return {
      mode: slopeMode,
      isLomeny,
      isLP,
      mirrored: false, // Nativní orientace lp bez globálního mirrorMeshX: R244 i R241A zůstávají historicky správně [KST A200N_lp]!
      baseMode,
      steppedBase: isLomeny && baseMode === 'stepped',
      baseLabel: baseMode === 'stepped' ? 'stupňovitý základ' : 'jednotný základ',
      label: slopeMode === 'lomeny_levy' ? 'lomený levý (ll)' : (isLP ? 'lomený pravý (lp)' : 'rovný'),
      shortCode: slopeMode === 'lomeny_levy' ? 'll' : (isLP ? 'lp' : ''),
      dropM: isLomeny ? 1.00 : 0.0,
      // Pro 'll' klesá úroveň doleva (hrana pilíře -0.825 -> -1.825), pro 'lp' doprava (+0.825 -> +1.825)
      // Podlaha nižší místnosti je VŽDY zcela vodorovná (-1,00 m) až k pilíři ±0.825; v čelní chodbě jsou 4 stupně 25/25 cm [KST A160Z_ll & A200N_lp]
      xStep:     isLP ? +0.825 : -0.825,
      xRampHigh: isLP ? +0.825 : -0.825,
      xRampLow:  isLP ? +1.825 : -1.825,
      xBaseLow:  isLP ? +0.825 : -0.825,
      xBaseHigh: isLP ? +0.45  : -0.45,
      stairStartX: isLP ? +0.825 : -0.825,
      stairEndX:   isLP ? +1.575 : -1.575,
      stairDir:    isLP ? +1 : -1,
      stairSteps: 4,
      stairStepW: 0.25,
      stairStepH: 0.25,
      hTotalMaxM: hTotalVal + (isLomeny ? 1.00 : 0.0),
    };
  };

  // --- True A-XXX angled geometry branch (A-120, A-140, A-160, A-200, A-220) ---
  // For angleDeg === 180, the code falls straight through to the bit-identical A-180 baseline below!
  if (angleDeg !== 180) {
    return buildAngledLO37ASpec({
      opts, angleDeg, variantRow, isZ, scaleDenom, mmPerM,
      tFront, tSide, tRear, hFloor, hInt, hRoof, rRoof, rEar, rRearCorner,
      dInt, dTotal: opts.depthM != null ? Number(opts.depthM) : (tFront + dInt + tRear),
      slopeSpec: makeSlopeSpec(hFloor + hInt + hRoof),
    });
  }

  // --- Interior dimensions (identical for N & Z per KST formwork!) ---
  const wInt = 4.65;                     // [KST A140Z: 1.50+0.50+0.65+0.50+1.50]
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
  // Located in the lower rear bevel beside entrance (left for rovny/ll, right for lp per KST A200N_lp!)
  const isLP180 = slopeMode === 'lomeny_pravy';
  const chuteT = 0.22; // close to rear-flat corner beside entrance (leaving outer bevel free for exhaust vent!)
  const chuteRearFlatOut180 = isLP180 ? rightRearFlatOut : leftRearFlatOut;
  const chuteCornerOut180   = isLP180 ? rightCornerOut   : leftCornerOut;
  const chuteBevelInEnd180  = isLP180 ? rightBevelInEnd  : leftBevelInEnd;
  const chuteBevelInStart180 = isLP180 ? rightBevelInStart : leftBevelInStart;
  const chuteCenterOut = [
    chuteRearFlatOut180[0] + (chuteCornerOut180[0] - chuteRearFlatOut180[0]) * chuteT,
    chuteRearFlatOut180[1] + (chuteCornerOut180[1] - chuteRearFlatOut180[1]) * chuteT,
  ];
  const chuteCenterIn = [
    chuteBevelInEnd180[0] + (chuteBevelInStart180[0] - chuteBevelInEnd180[0]) * chuteT,
    chuteBevelInEnd180[1] + (chuteBevelInStart180[1] - chuteBevelInEnd180[1]) * chuteT,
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

  // Interior room polygon matching a-180n.png & KST A200N_lp exact geometry:
  //   - U-shaped central niche & flanking wing walls (`malé zídky` around R244 + R241A)
  //   - R239 doorway alcove opens into the UPPER (±0) room (right for rovny/ll, left for lp!)
  const coreNiche180 = isLP180
    ? [
        [-r239RoomX, yRearIn],
        [-r239RoomX, yVestFront + 0.02],
        [-pierHalfW, yVestFront + 0.02],
        [-pierHalfW, yWingFront],
        [-nicheHalfW, yWingFront],
        [-nicheHalfW, yBaffleFront],
        [+nicheHalfW, yBaffleFront],
        [+nicheHalfW, yWingFront],
        [+pierHalfW, yWingFront],
        [+pierHalfW, yRearIn],
      ]
    : [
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
      ];
  const roomPolyCCW = [
    [-halfWInt, yFrontIn],
    leftBevelInStart,
    leftBevelInEnd,
    ...coreNiche180,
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
      { x: -1.32, y: yEmbrAxis,        facing: Math.PI,             pose: 'gunner',     role: 'střelec levé střílny R245' },
      { x: +1.32, y: yEmbrAxis,        facing: 0,                   pose: 'gunner',     role: 'střelec pravé střílny R245' },
      { x: -1.05, y: yFrontIn - 0.38,  facing: Math.PI,             pose: 'periscope',  role: 'velitel — periskop vlevo' },
      { x: +0.16, y: yFrontIn - 0.30,  facing: -Math.PI / 2 - 0.42, pose: 'ventilator', role: 'sluha ventilátoru R244' },
      { x: -1.55, y: yEmbrAxis - 0.44, facing: Math.PI,             pose: 'loader',     role: 'nabíječ levé střílny' },
      { x: +1.35, y: yEmbrAxis - 0.61, facing: 0,                   pose: 'loader',     role: 'nabíječ pravé střílny' },
      { x: +0.74, y: yFrontIn - 0.34,  facing: Math.PI / 2,         pose: 'periscope',  role: 'pozorovatel pravého periskopu R246' },
    ],
  };

  const slopeSpec180 = makeSlopeSpec(hTotal);
  const slopeSuffix180 = slopeSpec180.isLomeny ? ` · ${slopeSpec180.label}` : '';
  return {
    id: `a-${angleDeg}`,
    name: `LO vz. 37 — typ A-${angleDeg} (${isZ ? 'zesílený Z' : 'normální N'}${slopeSuffix180})`,
    variant: {
      id: `A-${angleDeg}`,
      angleDeg,
      betaDeg: 0,
      frontMode: 'straight',
      frontWingTiltDeg: 0,
      slopeMode,
      slope: slopeSpec180,
      faceWidthM: wEars,
      depthM: dTotal,
      status: variantRow ? variantRow.status : 'custom',
      table: variantRow || null,
      xFrontStraightHalf: halfWBody - rRoof - curb.rimW,
      wings: {
        left: {
          side: -1,
          u: [-1, 0],
          w: [0, -1],
          embrInXY: [-halfWInt, yEmbrAxis],
          embrOutXY: [-halfWBody, yEmbrAxis],
          frontInXY: [-halfWInt, yFrontIn],
          sideEndInXY: leftBevelInStart,
        },
        right: {
          side: +1,
          u: [+1, 0],
          w: [0, -1],
          embrInXY: [+halfWInt, yEmbrAxis],
          embrOutXY: [+halfWBody, yEmbrAxis],
          frontInXY: [+halfWInt, yFrontIn],
          sideEndInXY: rightBevelInStart,
        },
      },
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
    coolingGrooves: (() => {
      const mkBevel = (p0, p1) => {
        const dx = p1[0] - p0[0], dy = p1[1] - p0[1], len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len, ny = dx / len; // inward normal for CCW edge p0 -> p1
        return {
          cx: (p0[0] + p1[0]) * 0.5 + nx * 0.21,
          cy: (p0[1] + p1[1]) * 0.5 + ny * 0.21,
          angle: Math.atan2(dy, dx),
          length: 0.85,
          width: 0.15,
        };
      };
      return [
        mkBevel(leftBevelInStart, leftBevelInEnd),
        mkBevel(rightBevelInEnd, rightBevelInStart),
      ];
    })(),
    exhaustVents,
    periscopes,
    curb,
    pins: { list: roofPins, r: pinR, h: pinH, clearR: pinClearR, clearH: pinClearH },
    doorsRecommended,
    crew,
    doors: (() => {
      const s = Math.max(8, mmPerM);
      const pivotR = Math.max(0.028, 0.70 / s);
      const socketClearR = Math.max(0.010, 0.25 / s);
      const rIn = pivotR + socketClearR;
      const wallClr = Math.max(0.055, rIn + 0.015);
      const clrM = 0.35 / mmPerM; // 0.35 mm uniform print clearance on all 4 sides
      const yDoorMid = (yRearIn + yVestFront) / 2;
      const yDoor0 = yDoorMid - doorInnerW / 2;
      return {
        pivotR,
        socketClearR,
        pivotLen: Math.max(0.065, 1.45 / s),
        barR: Math.max(0.018, 0.42 / s),
        // R238 outer lattice grille pivot recessed a few cm behind outer rear wall face yRearOut (per ŘOP 36 / A-160 blueprint)
        r238Pivot: {
          x: -doorOuterW / 2 + wallClr,
          y: yRearOut + Math.max(0.10, wallClr),
          zBot: doorOuterSillZ + clrM,
          zTop: doorOuterSillZ + doorOuterH - clrM,
          anchorDir: [-1, 0],
          anchorReach: wallClr + 0.08,
          leafStart: -(wallClr - clrM),
          leafW: doorOuterW - 2 * clrM,
          closedAngle: 0,
          swingSign: +1,
        },
        // R239 inner armored door: ALWAYS hinged on the RIGHT side (rear jamb u týlové stěny), opening INWARD toward the rear wall!
        r239Pivot: {
          x: isLP180 ? (-r239RoomX - wallClr) : (+r239RoomX + wallClr),
          y: yDoor0 + wallClr,
          zBot: doorInnerSillZ + clrM,
          zTop: doorInnerSillZ + doorInnerH - clrM,
          anchorDir: [0, -1],
          anchorReach: wallClr + 0.08,
          leafStart: -(wallClr - clrM),
          leafW: doorInnerW - 2 * clrM,
          closedAngle: +Math.PI / 2,
          swingSign: isLP180 ? +1 : -1,
          handleSide: isLP180 ? -1 : +1,
        },
      };
    })(),
  };
}

// ============================================================================
// TRUE ANGLED GEOMETRY GENERATOR FOR LO vz. 37 TYP A-120, A-140, A-160, A-200, A-220
// Derived directly from 1937 KST 1:25 plans (A120N/Z, A140Z_rezy, A160Z, A200N_lp, A220N/Z)
// and Denkschrift OKH 1941 (data/denkschrift-lo37-typ-a.jpg).
// ============================================================================
const ANGLED_PRESETS = {
  120: { frontMode: 'ears_forward', wFrontIn: 4.038, sEmbr: 0.68, sSideLen: 1.215, xRearFlatIn: 1.55, wTotalN: 6.40, wTotalZ: 7.12 },
  140: { frontMode: 'ears_forward', wFrontIn: 4.18, sEmbr: 0.80, sSideLen: 1.36, xRearFlatIn: 1.42, wTotalN: 6.95, wTotalZ: 7.75 },
  160: { frontMode: 'straight',     wFrontIn: 4.32, sEmbr: 0.92, sSideLen: 1.50, xRearFlatIn: 1.32, wTotalN: 7.40, wTotalZ: 7.93 },
  200: { frontMode: 'wings_back',   wCenterIn: 2.30, wingLenIn: 1.18, sEmbr: 0.88, sSideLen: 1.50, xRearFlatIn: 1.25, wTotalN: 8.40, wTotalZ: 9.20 },
  220: { frontMode: 'wings_back',   wCenterIn: 2.50, wingLenIn: 1.25, sEmbr: 0.80, sSideLen: 1.50, xRearFlatIn: 1.28, wTotalN: 8.70, wTotalZ: 9.50 },
};

function interpolateAngledPreset(angleDeg) {
  if (ANGLED_PRESETS[angleDeg]) return ANGLED_PRESETS[angleDeg];
  const lerp = (a, b, t) => a + (b - a) * t;
  if (angleDeg < 140) {
    const t = (angleDeg - 120) / 20;
    const p0 = ANGLED_PRESETS[120], p1 = ANGLED_PRESETS[140];
    return { frontMode: 'ears_forward', wFrontIn: lerp(p0.wFrontIn, p1.wFrontIn, t), sEmbr: lerp(p0.sEmbr, p1.sEmbr, t), sSideLen: lerp(p0.sSideLen, p1.sSideLen, t), xRearFlatIn: lerp(p0.xRearFlatIn, p1.xRearFlatIn, t), wTotalN: lerp(p0.wTotalN, p1.wTotalN, t), wTotalZ: lerp(p0.wTotalZ, p1.wTotalZ, t) };
  }
  if (angleDeg < 160) {
    const t = (angleDeg - 140) / 20;
    const p0 = ANGLED_PRESETS[140], p1 = ANGLED_PRESETS[160];
    return { frontMode: angleDeg < 152 ? 'ears_forward' : 'straight', wFrontIn: lerp(p0.wFrontIn, p1.wFrontIn, t), sEmbr: lerp(p0.sEmbr, p1.sEmbr, t), sSideLen: lerp(p0.sSideLen, p1.sSideLen, t), xRearFlatIn: lerp(p0.xRearFlatIn, p1.xRearFlatIn, t), wTotalN: lerp(p0.wTotalN, p1.wTotalN, t), wTotalZ: lerp(p0.wTotalZ, p1.wTotalZ, t) };
  }
  if (angleDeg < 180) {
    const t = (angleDeg - 160) / 20;
    const p0 = ANGLED_PRESETS[160];
    return { frontMode: 'straight', wFrontIn: lerp(p0.wFrontIn, 4.65, t), sEmbr: 0.95, sSideLen: lerp(p0.sSideLen, 1.60, t), xRearFlatIn: lerp(p0.xRearFlatIn, 1.20, t), wTotalN: lerp(p0.wTotalN, 8.70, t), wTotalZ: lerp(p0.wTotalZ, 9.50, t) };
  }
  if (angleDeg < 200) {
    const t = (angleDeg - 180) / 20;
    const p1 = ANGLED_PRESETS[200];
    return { frontMode: 'wings_back', wCenterIn: lerp(2.10, p1.wCenterIn, t), wingLenIn: lerp(1.27, p1.wingLenIn, t), sEmbr: lerp(0.95, p1.sEmbr, t), sSideLen: lerp(1.55, p1.sSideLen, t), xRearFlatIn: lerp(1.20, p1.xRearFlatIn, t), wTotalN: lerp(8.70, p1.wTotalN, t), wTotalZ: lerp(9.50, p1.wTotalZ, t) };
  }
  const t = (angleDeg - 200) / 20;
  const p0 = ANGLED_PRESETS[200], p1 = ANGLED_PRESETS[220];
  return { frontMode: 'wings_back', wCenterIn: lerp(p0.wCenterIn, p1.wCenterIn, t), wingLenIn: lerp(p0.wingLenIn, p1.wingLenIn, t), sEmbr: lerp(p0.sEmbr, p1.sEmbr, t), sSideLen: lerp(p0.sSideLen, p1.sSideLen, t), xRearFlatIn: lerp(p0.xRearFlatIn, p1.xRearFlatIn, t), wTotalN: lerp(p0.wTotalN, p1.wTotalN, t), wTotalZ: lerp(p0.wTotalZ, p1.wTotalZ, t) };
}

function buildAngledLO37ASpec({
  opts, angleDeg, variantRow, isZ, scaleDenom, mmPerM,
  tFront, tSide, tRear, hFloor, hInt, hRoof, rRoof, rEar, rRearCorner, dInt, dTotal, slopeSpec,
}) {
  const preset = interpolateAngledPreset(angleDeg);
  const frontMode = preset.frontMode;
  const betaDeg = (180 - angleDeg) / 2;
  const betaRad = (betaDeg * Math.PI) / 180;
  const cb = Math.cos(betaRad), sb = Math.sin(betaRad);

  // Right wing unit vectors:
  //   uR = firing axis outward (right); wR = side wall going rearward; nWR = outward normal of front wing/ear
  const uR = [cb, sb];
  const wR = [sb, -cb];
  const nWR = [-sb, cb];
  // Left wing mirror across X = 0:
  const uL = [-cb, sb];
  const wL = [-sb, -cb];
  const nWL = [sb, cb];

  const hKorpus = hFloor + hInt;
  const hTotal = hFloor + hInt + hRoof;

  const yFrontOut = 0.0;
  const yFrontIn  = -tFront;
  const yRearIn   = -(tFront + dInt);
  const yRearOut  = -dTotal;

  // Invariant central entrance core (identical across all LO vz. 37 typ A per KST!)
  const vestHalfW = 0.36;
  const vestRecessX = 0.44;
  const vestRecessY = yRearIn + 0.67;
  const vestDepth = 0.70;
  const tBaffleWall = 0.45;
  const pierHalfW = 0.825;
  const r239RoomX = 0.54;
  const nicheHalfW = 0.56;
  const yVestFront = yRearIn + vestDepth;
  const yBaffleFront = yRearIn + vestDepth + tBaffleWall;
  const yWingFront = yBaffleFront + 0.38;

  const defaultW = isZ ? preset.wTotalZ : preset.wTotalN;
  const wEars = opts.faceWidthM != null && !isZ
    ? Number(opts.faceWidthM)
    : (opts.faceWidthM != null && isZ && variantRow && Math.abs(Number(opts.faceWidthM) - variantRow.faceWidthM) < 1e-6
      ? preset.wTotalZ
      : (opts.faceWidthM != null ? Number(opts.faceWidthM) : defaultW));
  const halfWEars = wEars / 2;

  function intersectLines(a0, a1, b0, b1) {
    const x1 = a0[0], y1 = a0[1], x2 = a1[0], y2 = a1[1];
    const x3 = b0[0], y3 = b0[1], x4 = b1[0], y4 = b1[1];
    const den = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4);
    const t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / den;
    return [x1 + t * (x2 - x1), y1 + t * (y2 - y1)];
  }
  function lineOffsetOutward(p0, p1, dist) {
    const dx = p1[0] - p0[0], dy = p1[1] - p0[1];
    const len = Math.hypot(dx, dy);
    return { nx: dy / len, ny: -dx / len, d: dist, p0, p1 };
  }

  // Interior wing key points (right side, then mirrored to left)
  const pKneeInR = frontMode === 'wings_back' ? [preset.wCenterIn / 2, yFrontIn] : null;
  const pKneeInL = frontMode === 'wings_back' ? [-preset.wCenterIn / 2, yFrontIn] : null;
  const pFrontInR = frontMode === 'wings_back'
    ? [pKneeInR[0] + preset.wingLenIn * cb, pKneeInR[1] + preset.wingLenIn * sb]
    : [preset.wFrontIn / 2, yFrontIn];
  const pFrontInL = [-pFrontInR[0], pFrontInR[1]];

  const embrInR = [pFrontInR[0] + preset.sEmbr * wR[0], pFrontInR[1] + preset.sEmbr * wR[1]];
  const embrInL = [-embrInR[0], embrInR[1]];
  const embrOutR = [embrInR[0] + tSide * uR[0], embrInR[1] + tSide * uR[1]];
  const embrOutL = [-embrOutR[0], embrOutR[1]];

  let sSide = preset.sSideLen;
  if (pFrontInR[1] + sSide * wR[1] < yRearIn + 0.18) {
    sSide = (pFrontInR[1] - (yRearIn + 0.18)) / cb;
  }
  const rightBevelInStart = [pFrontInR[0] + sSide * wR[0], pFrontInR[1] + sSide * wR[1]];
  const leftBevelInStart  = [-rightBevelInStart[0], rightBevelInStart[1]];
  const rightBevelInEnd   = [preset.xRearFlatIn, yRearIn];
  const leftBevelInEnd    = [-preset.xRearFlatIn, yRearIn];

  // Outer side wall reference points (offset outward by tSide along uR / uL)
  const sideOutFrontR = [pFrontInR[0] + tSide * uR[0], pFrontInR[1] + tSide * uR[1]];
  const sideOutRearR  = [rightBevelInStart[0] + tSide * uR[0], rightBevelInStart[1] + tSide * uR[1]];
  const sideOutFrontL = [-sideOutFrontR[0], sideOutFrontR[1]];
  const sideOutRearL  = [-sideOutRearR[0], sideOutRearR[1]];

  // Outer rear bevels (offset outward by tRear)
  const lb = lineOffsetOutward(leftBevelInStart, leftBevelInEnd, tRear);
  const lbOut0 = [leftBevelInStart[0] + lb.nx * tRear, leftBevelInStart[1] + lb.ny * tRear];
  const lbOut1 = [leftBevelInEnd[0]   + lb.nx * tRear, leftBevelInEnd[1]   + lb.ny * tRear];
  const leftCornerOut   = intersectLines(sideOutFrontL, sideOutRearL, lbOut0, lbOut1);
  const leftRearFlatOut = intersectLines([-10, yRearOut], [10, yRearOut], lbOut0, lbOut1);

  const rb = lineOffsetOutward(rightBevelInEnd, rightBevelInStart, tRear);
  const rbOut0 = [rightBevelInEnd[0]   + rb.nx * tRear, rightBevelInEnd[1]   + rb.ny * tRear];
  const rbOut1 = [rightBevelInStart[0] + rb.nx * tRear, rightBevelInStart[1] + rb.ny * tRear];
  const rightCornerOut   = intersectLines(sideOutFrontR, sideOutRearR, rbOut0, rbOut1);
  const rightRearFlatOut = intersectLines([-10, yRearOut], [10, yRearOut], rbOut0, rbOut1);

  // Representative body/interior widths (at embrasure axis)
  const halfWInt = Math.abs(embrInR[0]);
  const wInt = 2 * halfWInt;
  const halfWBody = Math.abs(embrOutR[0]);
  const wBody = 2 * halfWBody;
  const yEmbrAxis = embrInR[1];
  const zEmbrAxis = hFloor + 1.30;

  // Solve ear length L_ear along uR from sideOutFrontR so extreme X of ear tip === halfWEars!
  let earLenBase = 0;
  let frontKneeOutR0 = null;
  if (frontMode !== 'straight') {
    const earFrontRefR0 = [sideOutFrontR[0] + tFront * nWR[0], sideOutFrontR[1] + tFront * nWR[1]];
    frontKneeOutR0 = intersectLines([0, yFrontOut], [1, yFrontOut], earFrontRefR0, [earFrontRefR0[0] + uR[0], earFrontRefR0[1] + uR[1]]);
    const rTip0 = Math.max(0.015, Math.min(rEar, (tFront / 2) * 0.90));
    // Exact extreme X of right ear tip arcs (cRearR at offset rTip0*nWR, cFrontR at offset (tFront-rTip0)*nWR):
    // Right ear spans angles [-pi/2 + beta .. +pi/2 + beta]; max cos(a) is 1.0 at a = 0 (included for |beta| < 90°).
    // Wait: a = 0 lies on cRearR arc if beta > 0 (since -pi/2+beta <= 0 <= beta), and on cFrontR arc if beta < 0 (since beta <= 0 <= pi/2+beta)!
    const activeOffX = betaRad >= 0 ? (rTip0 * nWR[0]) : ((tFront - rTip0) * nWR[0]);
    earLenBase = Math.max(0.25, (halfWEars - rTip0 - sideOutFrontR[0] - activeOffX) / cb);
  }

  // Curb & front spill split-point bounds (guaranteed strictly inside central straight front edge for ALL inset in [0, rRoof]!)
  const curb = { rimW: 0.10, drop: 0.10, slopeRun: 0.30 };

  const computeFrontKneeX = (ins) => {
    const yF = yFrontOut - ins;
    if (frontMode === 'straight') {
      const s0 = [sideOutFrontR[0] - ins * uR[0], sideOutFrontR[1] - ins * uR[1]];
      const s1 = [sideOutRearR[0]  - ins * uR[0], sideOutRearR[1]  - ins * uR[1]];
      const p = intersectLines(s0, s1, [0, yF], [1, yF]);
      return p[0];
    }
    const earFrontPt = [
      sideOutFrontR[0] + (tFront - ins) * nWR[0],
      sideOutFrontR[1] + (tFront - ins) * nWR[1],
    ];
    const p = intersectLines([0, yF], [1, yF], earFrontPt, [earFrontPt[0] + uR[0], earFrontPt[1] + uR[1]]);
    return p[0];
  };

  // Determine exact xRimFront & xInFront strictly inside central flat front edge for ALL inset in [0, rRoof]!
  const minKneeX = Math.min(computeFrontKneeX(0), computeFrontKneeX(rRoof));
  let xRimFront;
  if (frontMode === 'wings_back') {
    const kneeRim = computeFrontKneeX(rRoof + curb.rimW);
    xRimFront = Math.max(0.75, Math.min(minKneeX - 0.08, kneeRim));
  } else {
    const s0 = [sideOutFrontR[0] - (rRoof + curb.rimW) * uR[0], sideOutFrontR[1] - (rRoof + curb.rimW) * uR[1]];
    const s1 = [sideOutRearR[0]  - (rRoof + curb.rimW) * uR[0], sideOutRearR[1]  - (rRoof + curb.rimW) * uR[1]];
    const pRimBody = intersectLines(s0, s1, [0, yFrontOut - rRoof], [1, yFrontOut - rRoof]);
    const kneePad = frontMode === 'ears_forward' ? 0.14 : 0.08;
    xRimFront = Math.max(0.85, Math.min(minKneeX - kneePad, pRimBody[0]));
  }
  const xInFront = Math.max(0.45, xRimFront - curb.slopeRun);

  // Envelope clamp — autoritativní šířka (CAD A-120 6,40 / DENK): obrys mezi ušmi a týlovými šikmými
  // stěnami se dozadu zuží, žádný boční výstupek nepřesahuje rovinu uší (qa-a-family width check).
  const clampEnvelopeX = (arr) => {
    for (const p of arr) {
      if (Math.abs(p[0]) > halfWEars) p[0] = Math.sign(p[0]) * halfWEars;
    }
    return arr;
  };

  // --- Parametric outer ring generator (identical vertex count for EVERY inset in [0, rRoof]!) ---
  function buildOuterRing(inset = 0, segsEar = 10, segsCorner = 6) {
    const ins = Math.max(0, inset);
    const yF = yFrontOut - ins;
    const earMaxIns = Math.max(0, tFront / 2 - 0.08);
    const insEarRear = Math.min(ins, earMaxIns);
    const yRO = yRearOut + ins;

    // Inset outer side walls (shifted inward along -uR / -uL)
    const sOut0R = [sideOutFrontR[0] - ins * uR[0], sideOutFrontR[1] - ins * uR[1]];
    const sOut1R = [sideOutRearR[0]  - ins * uR[0], sideOutRearR[1]  - ins * uR[1]];
    const sOut0L = [-sOut0R[0], sOut0R[1]];
    const sOut1L = [-sOut1R[0], sOut1R[1]];

    // Inset outer rear bevels
    const lbIn0 = [lbOut0[0] - lb.nx * ins, lbOut0[1] - lb.ny * ins];
    const lbIn1 = [lbOut1[0] - lb.nx * ins, lbOut1[1] - lb.ny * ins];
    const lc  = intersectLines(sOut0L, sOut1L, lbIn0, lbIn1);
    const lrf = intersectLines([-10, yRO], [10, yRO], lbIn0, lbIn1);

    const rbIn0 = [rbOut0[0] - rb.nx * ins, rbOut0[1] - rb.ny * ins];
    const rbIn1 = [rbOut1[0] - rb.nx * ins, rbOut1[1] - rb.ny * ins];
    const rc  = intersectLines(sOut0R, sOut1R, rbIn0, rbIn1);
    const rrf = intersectLines([-10, yRO], [10, yRO], rbIn0, rbIn1);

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

    const halfSegs = Math.max(2, Math.round(segsEar / 2));

    if (frontMode === 'straight') {
      // A-160 (straight outer front edge y = yF, tilted side walls, chunky ear 0.80 N / 1.20 Z at root tapering gently to rEar tip!)
      const xET = halfWEars - ins;
      // Start ear rear face at y = yFrontIn (exact root thickness = tFront = 0.80 N / 1.20 Z per KST A160Z!),
      // inset upward by insEarRear on roof fillet layers:
      const yEarRoot = yFrontIn + insEarRear;
      const pEarRootR = intersectLines(sOut0R, sOut1R, [0, yEarRoot], [1, yEarRoot]);
      const pEarRootL = [-pEarRootR[0], pEarRootR[1]];
      // Ear rear face rises along uR (+beta) from pEarRootR toward the rounded tip (matching KST A160Z 120 root -> r=50 tip!)
      const yRearAtTip = pEarRootR[1] + (xET - pEarRootR[0]) * Math.tan(betaRad);
      const availHalfT = Math.max(0.03, (yF - yRearAtTip) / 2);
      const rTip = Math.max(0.015, Math.min(rEar - ins * 0.7, availHalfT * 0.92));
      const xArcR = xET - rTip;
      const yBotArc = Math.min(yF - 2 * rTip, yRearAtTip + rTip * (1 / cb - Math.tan(betaRad)));

      // Left ear (CCW: front-left -> tip -> rear-left -> pEarRootL)
      pushArc(-xArcR, yF - rTip, rTip, Math.PI / 2, Math.PI, halfSegs);
      pushArc(-xArcR, yBotArc + rTip, rTip, Math.PI, 1.5 * Math.PI - betaRad, halfSegs);
      pts.push(pEarRootL);
      filletCorner(pEarRootL, lc, lrf, rCornerEff, segsCorner);
      filletCorner(lc, lrf, rrf, Math.min(0.12, rCornerEff * 0.3), 2);
      filletCorner(lrf, rrf, rc, Math.min(0.12, rCornerEff * 0.3), 2);
      filletCorner(rrf, rc, pEarRootR, rCornerEff, segsCorner);
      pts.push(pEarRootR);
      // Right ear (CCW: pEarRootR -> rear-right -> tip -> front-right)
      pushArc(+xArcR, yBotArc + rTip, rTip, -Math.PI / 2 + betaRad, 0, halfSegs);
      pushArc(+xArcR, yF - rTip, rTip, 0, Math.PI / 2, halfSegs);
    } else {
      // A-120, A-140 ('ears_forward') AND A-200, A-220 ('wings_back')
      // Ear has uniform thickness tEarEff = tFront - ins - insEarRear >= 0.08 m, oriented strictly along uR/uL!
      const tEarEff = Math.max(0.08, tFront - ins - insEarRear);
      const rTip = Math.max(0.015, Math.min(rEar - ins * 0.7, (tEarEff / 2) * 0.90));
      const L_eff = Math.max(0.08, earLenBase - ins * 0.85);

      const earRearOriginR  = [sideOutFrontR[0] + insEarRear * nWR[0], sideOutFrontR[1] + insEarRear * nWR[1]];
      const earFrontOriginR = [sideOutFrontR[0] + (tFront - ins) * nWR[0], sideOutFrontR[1] + (tFront - ins) * nWR[1]];
      const pEarRootR = intersectLines(sOut0R, sOut1R, earRearOriginR, [earRearOriginR[0] + uR[0], earRearOriginR[1] + uR[1]]);
      const pEarRootL = [-pEarRootR[0], pEarRootR[1]];

      const pKneeR = intersectLines([0, yF], [1, yF], earFrontOriginR, [earFrontOriginR[0] + uR[0], earFrontOriginR[1] + uR[1]]);
      const pKneeL = [-pKneeR[0], pKneeR[1]];

      // Ear tip arc centers in right ear frame:
      const cRearR  = [
        sideOutFrontR[0] + L_eff * uR[0] + (insEarRear + rTip) * nWR[0],
        sideOutFrontR[1] + L_eff * uR[1] + (insEarRear + rTip) * nWR[1],
      ];
      const cFrontR = [
        sideOutFrontR[0] + L_eff * uR[0] + (tFront - ins - rTip) * nWR[0],
        sideOutFrontR[1] + L_eff * uR[1] + (tFront - ins - rTip) * nWR[1],
      ];
      const cRearL  = [-cRearR[0], cRearR[1]];
      const cFrontL = [-cFrontR[0], cFrontR[1]];

      // Left front knee (smoothly filleted on ears_forward A-120/A-140 to avoid concave roof ridge crease!)
      if (frontMode === 'ears_forward') {
        const aL0 = Math.PI / 2 - betaRad;
        const pArcL0 = [cFrontL[0] + rTip * Math.cos(aL0), cFrontL[1] + rTip * Math.sin(aL0)];
        const rKnee = Math.max(0.08, 0.36 - ins * 0.42);
        filletCorner([-xRimFront, yF], pKneeL, pArcL0, rKnee, 3);
      } else {
        pts.push(pKneeL);
      }
      // Left ear tip (CCW: front-normal angle = pi/2 - beta -> outward angle = pi - beta -> rear-normal angle = 1.5*pi - beta)
      pushArc(cFrontL[0], cFrontL[1], rTip, Math.PI / 2 - betaRad, Math.PI - betaRad, halfSegs);
      pushArc(cRearL[0],  cRearL[1],  rTip, Math.PI - betaRad,     1.5 * Math.PI - betaRad, halfSegs);
      pts.push(pEarRootL);

      filletCorner(pEarRootL, lc, lrf, rCornerEff, segsCorner);
      filletCorner(lc, lrf, rrf, Math.min(0.12, rCornerEff * 0.3), 2);
      filletCorner(lrf, rrf, rc, Math.min(0.12, rCornerEff * 0.3), 2);
      filletCorner(rrf, rc, pEarRootR, rCornerEff, segsCorner);

      pts.push(pEarRootR);
      // Right ear tip (CCW: rear-normal angle = -pi/2 + beta -> outward angle = beta -> front-normal angle = pi/2 + beta)
      pushArc(cRearR[0],  cRearR[1],  rTip, -Math.PI / 2 + betaRad, betaRad, halfSegs);
      pushArc(cFrontR[0], cFrontR[1], rTip, betaRad,                Math.PI / 2 + betaRad, halfSegs);
      if (frontMode === 'ears_forward') {
        const aR1 = Math.PI / 2 + betaRad;
        const pArcR1 = [cFrontR[0] + rTip * Math.cos(aR1), cFrontR[1] + rTip * Math.sin(aR1)];
        const rKnee = Math.max(0.08, 0.36 - ins * 0.42);
        filletCorner(pArcR1, pKneeR, [+xRimFront, yF], rKnee, 3);
      } else {
        pts.push(pKneeR);
      }
    }

    // 4 exact front basin split points along the central straight front edge y = yF (identical contract to A-180!)
    pts.push([+xRimFront, yF]);
    pts.push([+xInFront,  yF]);
    pts.push([-xInFront,  yF]);
    pts.push([-xRimFront, yF]);

    return clampEnvelopeX(pts);
  }

  /**
   * Main body roof plateau polygon inset by `ins` on sides & rear, and `insFront` on front edge.
   * For A-120/A-140/A-160: 6 vertices [pFrontL, lc, lrf, rrf, rc, pFrontR].
   * For A-200/A-220 (chevron front): 8 vertices [pKneeL, pWingL, lc, lrf, rrf, rc, pWingR, pKneeR].
   */
  function buildBodyPlateauRing(ins, insFront = ins) {
    const yF = yFrontOut - insFront;
    const yRO = yRearOut + ins;

    const sOut0R = [sideOutFrontR[0] - ins * uR[0], sideOutFrontR[1] - ins * uR[1]];
    const sOut1R = [sideOutRearR[0]  - ins * uR[0], sideOutRearR[1]  - ins * uR[1]];
    const sOut0L = [-sOut0R[0], sOut0R[1]];
    const sOut1L = [-sOut1R[0], sOut1R[1]];

    const lb0 = [lbOut0[0] - lb.nx * ins, lbOut0[1] - lb.ny * ins];
    const lb1 = [lbOut1[0] - lb.nx * ins, lbOut1[1] - lb.ny * ins];
    const lc  = intersectLines(sOut0L, sOut1L, lb0, lb1);
    const lrf = intersectLines([-10, yRO], [10, yRO], lb0, lb1);

    const rb0 = [rbOut0[0] - rb.nx * ins, rbOut0[1] - rb.ny * ins];
    const rb1 = [rbOut1[0] - rb.nx * ins, rbOut1[1] - rb.ny * ins];
    const rc  = intersectLines(sOut0R, sOut1R, rb0, rb1);
    const rrf = intersectLines([-10, yRO], [10, yRO], rb0, rb1);

    if (frontMode === 'wings_back') {
      // 8-vertex chevron plateau (A-200, A-220):
      //   - When extending forward to the front face (capToFront: insFront < rRoof - 0.05), sloped front wings follow `insFront` so pKneeL/pKneeR stay cleanly separated!
      //   - For recessed concrete roof basin (insFront >= rRoof - 0.05), sloped wings step inward by `ins` cleanly inside the U-rim.
      const wingIns = insFront < rRoof - 0.05 ? insFront : ins;
      const wingFrontPtR = [sideOutFrontR[0] + (tFront - wingIns) * nWR[0], sideOutFrontR[1] + (tFront - wingIns) * nWR[1]];
      const pWingR = intersectLines(sOut0R, sOut1R, wingFrontPtR, [wingFrontPtR[0] + uR[0], wingFrontPtR[1] + uR[1]]);
      const pKneeR = intersectLines([0, yF], [1, yF], wingFrontPtR, [wingFrontPtR[0] + uR[0], wingFrontPtR[1] + uR[1]]);
      const pWingL = [-pWingR[0], pWingR[1]];
      const pKneeL = [-pKneeR[0], pKneeR[1]];
      return clampEnvelopeX([pKneeL, pWingL, lc, lrf, rrf, rc, pWingR, pKneeR]);
    }

    // 6-vertex straight-front body plateau (A-120, A-140, A-160)
    const pFrontR = intersectLines(sOut0R, sOut1R, [0, yF], [1, yF]);
    const pFrontL = [-pFrontR[0], pFrontR[1]];
    return clampEnvelopeX([pFrontL, lc, lrf, rrf, rc, pFrontR]);
  }

  const outerRing = buildOuterRing(0, 10, 6);

  // Room polygon CCW (follows angled front wings for A-200/A-220 and angled side walls for ALL!)
  // R239 doorway alcove opens into the UPPER (±0) chamber (left for lp, right for rovny/ll per KST A200N_lp!)
  const isLP = Boolean(slopeSpec && slopeSpec.isLP);
  const isA120Baffle = angleDeg <= 125; // KST A120N: bez pravého křidélka na příčce, se zarážkou 20×40 cm na čelní stěně!
  const coreNicheAngled = isLP
    ? (isA120Baffle
      ? [
          [-r239RoomX, yRearIn],
          [-r239RoomX, yVestFront + 0.02],
          [-pierHalfW, yVestFront + 0.02],
          [-pierHalfW, yBaffleFront],
          [+nicheHalfW, yBaffleFront],
          [+nicheHalfW, yWingFront],
          [+pierHalfW, yWingFront],
          [+pierHalfW, yRearIn],
        ]
      : [
          [-r239RoomX, yRearIn],
          [-r239RoomX, yVestFront + 0.02],
          [-pierHalfW, yVestFront + 0.02],
          [-pierHalfW, yWingFront],
          [-nicheHalfW, yWingFront],
          [-nicheHalfW, yBaffleFront],
          [+nicheHalfW, yBaffleFront],
          [+nicheHalfW, yWingFront],
          [+pierHalfW, yWingFront],
          [+pierHalfW, yRearIn],
        ])
    : (isA120Baffle
      ? [
          [-pierHalfW, yRearIn],
          [-pierHalfW, yWingFront],
          [-nicheHalfW, yWingFront],
          [-nicheHalfW, yBaffleFront],
          [+pierHalfW, yBaffleFront],
          [+pierHalfW, yVestFront + 0.02],
          [+r239RoomX, yVestFront + 0.02],
          [+r239RoomX, yRearIn],
        ]
      : [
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
        ]);
  // KST A120N / autoritativní výkres A-120: krátká betonová zarážka (200 × 400 mm) ve vzdálenosti 1200 mm od pravého (resp. levého u lp) čelního rohu
  const stubOff = 1.20;
  const frontStubA120 = isA120Baffle
    ? (isLP
      ? [[pFrontInL[0] + stubOff + 0.20, yFrontIn], [pFrontInL[0] + stubOff + 0.20, yFrontIn - 0.40], [pFrontInL[0] + stubOff, yFrontIn - 0.40], [pFrontInL[0] + stubOff, yFrontIn]]
      : [[pFrontInR[0] - stubOff, yFrontIn], [pFrontInR[0] - stubOff, yFrontIn - 0.40], [pFrontInR[0] - stubOff - 0.20, yFrontIn - 0.40], [pFrontInR[0] - stubOff - 0.20, yFrontIn]])
    : [];
  const roomPolyCCW = frontMode === 'wings_back'
    ? [
        pKneeInL,
        pFrontInL,
        leftBevelInStart,
        leftBevelInEnd,
        ...coreNicheAngled,
        rightBevelInEnd,
        rightBevelInStart,
        pFrontInR,
        pKneeInR,
      ]
    : [
        pFrontInL,
        leftBevelInStart,
        leftBevelInEnd,
        ...coreNicheAngled,
        rightBevelInEnd,
        rightBevelInStart,
        pFrontInR,
        ...frontStubA120,
      ];

  const vestibulePolyCCW = [
    [-vestHalfW, yVestFront],
    [-vestHalfW, vestRecessY],
    [-vestRecessX, vestRecessY],
    [-vestRecessX, yRearIn],
    [+vestHalfW, yRearIn],
    [+vestHalfW, yVestFront],
  ];

  // Doors, embrasures, chute, exhaust vents, periscopes, roof pins
  const doorOuterW = 0.65, doorOuterH = 1.56, doorOuterSillZ = hFloor + 0.18;
  const doorInnerW = 0.60, doorInnerH = 1.50, doorInnerSillZ = hFloor + 0.14;
  const minWallRealM = opts.minWallProtect ? (opts.minWallMm / mmPerM) : 0;

  const warnings = [];
  if (tRear * mmPerM < 2.0) {
    warnings.push(`Tenké hlavní stěny (${(tRear * mmPerM).toFixed(2)} mm v měřítku 1:${scaleDenom}) — doporučeno SLA nebo režim Exteriér.`);
  }
  if (opts.mode === 'interior' && tBaffleWall * mmPerM < opts.minWallMm) {
    warnings.push(`Vnitřní příčka (${(tBaffleWall * mmPerM).toFixed(2)} mm) je pod limitem ${opts.minWallMm} mm — aktivní ochrana ji zesílí.`);
  }
  const doorsRecommended = scaleDenom <= 100;
  if (opts.mode === 'interior' && opts.details.doorsGrille && !doorsRecommended) {
    warnings.push(`Funkční otočná mříž R238 a dveře R239 dávají smysl od měřítka 1:87 (H0) a větších — v 1:${scaleDenom} jsou pruty mříže příliš tenké pro FDM.`);
  }

  const throatW = Math.max(0.095, minWallRealM * 0.72);
  const throatH = Math.max(0.22,  minWallRealM * 0.95);
  const embrasure = {
    yAxis: yEmbrAxis,
    zAxis: zEmbrAxis,
    concreteOuterW: 0.76,
    concreteOuterH: 0.62,
    concreteStepD: 0.14,
    steps: [
      { d: 0.14, w: 0.64, h: 0.52 },
      { d: 0.28, w: 0.50, h: 0.43 },
      { d: 0.42, w: 0.37, h: 0.35 },
      { d: 0.56, w: 0.25, h: 0.29 },
      { d: 0.70, w: 0.16, h: 0.25 },
      { d: 0.80, w: throatW, h: throatH },
    ],
    innerW: 0.52,
    innerH: 0.46,
    outerW: 0.76,
    outerH: 0.62,
    throatW,
    throatH,
    dThroat: 0.80,
  };

  const entrThroatW = Math.max(0.09, minWallRealM * 0.68);
  const entrThroatH = Math.max(0.16, minWallRealM * 0.85);
  const entrEmbr = {
    xVest: +0.14,
    xRoom: +0.20,
    z: hFloor + 1.25,
    steps: [
      { d: 0.00, xL: -0.17, xR: +0.16, h: 0.36 },
      { d: 0.22, xL: -0.10, xR: +0.14, h: 0.29 },
      { d: 0.44, xL: -0.03, xR: +0.13, h: 0.23 },
      { d: 0.66, xL: +0.02, xR: +0.12, h: 0.19 },
      { d: 0.78, xL: +0.11 - entrThroatW, xR: +0.11, h: entrThroatH },
    ],
    innerW: 0.28,
    innerH: 0.30,
    w: 0.34,
    h: 0.36,
  };

  const ventIntake = { x: -0.19, z: hFloor + 1.00, w: 0.23, h: 0.23 };

  // Find actual straight rear-bevel segments in outerRing (guaranteed clear of corner fillets in BOTH N & Z!)
  const findMainBevelSeg = (side) => {
    let best = null;
    for (let i = 0; i < outerRing.length; i++) {
      const a = outerRing[i], b = outerRing[(i + 1) % outerRing.length];
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      if (side < 0 ? mx > -0.9 : mx < 0.9) continue;
      if (my > yRearIn + 0.95) continue;
      if (Math.abs(a[0] - b[0]) < 0.20 || Math.abs(a[1] - b[1]) < 0.12) continue;
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (!best || len > best.len) best = { a, b, len };
    }
    return best;
  };
  const segBevelL = findMainBevelSeg(-1);
  const segBevelR = findMainBevelSeg(+1);

  // Grenade chute C & exhaust vents: placed strictly inside the OVERLAP of both inner & outer straight bevel segments!
  // This guarantees BOTH outer and inner bevel cutouts have >= 18 cm margin from every corner & fillet in both N and Z!
  const pickBevelPoint = (inStart, inEnd, outSeg, norm, fracFromEnd) => {
    // Inner bevel runs from inEnd (rear flat) -> inStart (side corner) as frac goes 0 -> 1.
    // Clamp frac so the projected outer point also stays strictly within [0.15, 0.85] of outSeg!
    let f = fracFromEnd;
    if (outSeg) {
      const ox = outSeg.b[0] - outSeg.a[0], oy = outSeg.b[1] - outSeg.a[1];
      const olen2 = ox * ox + oy * oy;
      for (let tries = 0; tries < 20; tries++) {
        const ix = inEnd[0] + (inStart[0] - inEnd[0]) * f;
        const iy = inEnd[1] + (inStart[1] - inEnd[1]) * f;
        const px = ix + norm.nx * tRear, py = iy + norm.ny * tRear;
        const u = ((px - outSeg.a[0]) * ox + (py - outSeg.a[1]) * oy) / olen2;
        if (u >= 0.16 && u <= 0.84) return { inXY: [ix, iy], outXY: [px, py] };
        f = f < 0.5 ? Math.min(0.45, f + 0.04) : Math.max(0.55, f - 0.04);
      }
    }
    const ix = inEnd[0] + (inStart[0] - inEnd[0]) * f;
    const iy = inEnd[1] + (inStart[1] - inEnd[1]) * f;
    return { inXY: [ix, iy], outXY: [ix + norm.nx * tRear, iy + norm.ny * tRear] };
  };

  const chutePt = isLP
    ? pickBevelPoint(rightBevelInStart, rightBevelInEnd, segBevelR, rb, 0.28)
    : pickBevelPoint(leftBevelInStart, leftBevelInEnd, segBevelL, lb, 0.28);
  const grenadeChute = {
    outXY: chutePt.outXY,
    inXY: chutePt.inXY,
    zIn:  hFloor + (isZ ? 1.38 : 1.28),
    zOut: hFloor + 0.56,
    r: Math.max(0.08, minWallRealM * 0.65),
    protrudeIn: 0.18,
  };

  const evPtL = pickBevelPoint(leftBevelInStart, leftBevelInEnd, segBevelL, lb, 0.72);
  const evPtR = pickBevelPoint(rightBevelInStart, rightBevelInEnd, segBevelR, rb, 0.72);
  const exhaustVents = [
    { side: -1, outXY: evPtL.outXY, inXY: evPtL.inXY, z: hFloor + 1.76, r: Math.max(0.07, minWallRealM * 0.55) },
    { side: +1, outXY: evPtR.outXY, inXY: evPtR.inXY, z: hFloor + 1.76, r: Math.max(0.07, minWallRealM * 0.55) },
  ];

  // Periscopes R246 strictly inside both firing rooms and inside roof basin
  const periscopeR = Math.max(0.075, minWallRealM * 0.65);
  const periscopeH = 0.24;
  const periX = frontMode === 'wings_back' ? 1.50 : Math.min(1.50, preset.wFrontIn / 2 - 0.52);
  const periY = frontMode === 'wings_back'
    ? yFrontIn + Math.max(0, periX - preset.wCenterIn / 2) * Math.tan(betaRad) - 0.42
    : yFrontIn - 0.38;
  const periscopes = [
    { x: -periX, y: periY, r: periscopeR, h: periscopeH },
    { x: +periX, y: periY, r: periscopeR, h: periscopeH },
  ];

  // 4 alignment pins strictly centered inside solid concrete front & rear walls
  const pinR = Math.min(0.14, Math.max(0.10, 1.05 / mmPerM));
  const pinH = Math.min(0.26, Math.max(0.16, 2.4 / mmPerM));
  const pinClearR = 0.28 / mmPerM;
  const pinClearH = 0.35 / mmPerM;
  const pinFrontX = frontMode === 'wings_back'
    ? Math.min(preset.wCenterIn / 2 + 0.55, pFrontInR[0] - 0.15)
    : Math.min(2.10, pFrontInR[0] - 0.10);
  // Pro wings_back se tloušťka tFront měří kolmo na zalomené křídlo -> projekce do osy Y je (tFront * 0.50) / cos(betaRad)
  const pinFrontY = frontMode === 'wings_back'
    ? pKneeInR[1] + Math.max(0, pinFrontX - pKneeInR[0]) * Math.tan(betaRad) + (tFront * 0.50) / Math.cos(betaRad)
    : -tFront * 0.50;
  const roofPins = [
    { x: -pinFrontX, y: pinFrontY },
    { x: +pinFrontX, y: pinFrontY },
    { x: -0.62,      y: yRearOut + tRear * 0.50 },
    { x: +0.62,      y: yRearOut + tRear * 0.50 },
  ];

  // Crew positions adapted cleanly to each wing's local firing-axis frame!
  const leftGunner  = [embrInL[0] - 0.88 * uL[0], embrInL[1] - 0.88 * uL[1]];
  const rightGunner = [embrInR[0] - 0.88 * uR[0], embrInR[1] - 0.88 * uR[1]];
  const leftLoader  = [embrInL[0] - 0.82 * uL[0] + 0.45 * wL[0], embrInL[1] - 0.82 * uL[1] + 0.45 * wL[1]];
  const rightLoader = [embrInR[0] - 0.82 * uR[0] + 0.45 * wR[0], embrInR[1] - 0.82 * uR[1] + 0.45 * wR[1]];
  const cmdR_x = frontMode === 'wings_back' ? +1.05 : +1.36;
  const cmdR_y = frontMode === 'wings_back' ? (yFrontIn - 0.36) : (yFrontIn - 0.62);
  const crew = {
    count: 7,
    source: `osádka LO vz. 37 typ A-${angleDeg} = 7 mužů (střelci a nabíječi zarovnáni na osy střílen ${angleDeg}°)`,
    positions: [
      { x: leftGunner[0],  y: leftGunner[1],  facing: Math.atan2(uL[1], uL[0]), pose: 'gunner',     role: 'střelec levé střílny R245' },
      { x: rightGunner[0], y: rightGunner[1], facing: Math.atan2(uR[1], uR[0]), pose: 'gunner',     role: 'střelec pravé střílny R245' },
      { x: -1.15,          y: yFrontIn - 0.36, facing: Math.PI / 2,             pose: 'commander',  role: 'velitel — periskop vlevo' },
      { x: +0.16,          y: yFrontIn - 0.30, facing: -Math.PI / 2 - 0.42,     pose: 'ventilator', role: 'sluha ventilátoru R244' },
      { x: leftLoader[0],  y: leftLoader[1],  facing: Math.atan2(uL[1], uL[0]), pose: 'loader',     role: 'nabíječ levé střílny' },
      { x: rightLoader[0], y: rightLoader[1], facing: Math.atan2(uR[1], uR[0]), pose: 'loader',     role: 'nabíječ pravé střílny' },
      { x: cmdR_x,         y: cmdR_y,          facing: Math.PI / 2,             pose: 'commander',  role: 'svědek pravého periskopu R246' },
    ],
  };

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

  const slopeSuffix = slopeSpec && slopeSpec.isLomeny ? ` · ${slopeSpec.label}` : '';
  return {
    id: `a-${angleDeg}`,
    name: `LO vz. 37 — typ A-${angleDeg} (${isZ ? 'zesílený Z' : 'normální N'}${slopeSuffix})`,
    variant: {
      id: `A-${angleDeg}`,
      angleDeg,
      betaDeg,
      frontMode,
      frontWingTiltDeg: betaDeg,
      slopeMode: slopeSpec ? slopeSpec.mode : 'rovny',
      slope: slopeSpec,
      faceWidthM: wEars,
      depthM: dTotal,
      status: variantRow ? variantRow.status : 'custom',
      table: variantRow || null,
      xFrontStraightHalf: xRimFront,
      xFrontKneeOut: frontKneeOutR0 ? frontKneeOutR0[0] : halfWEars,
      xRoofTurfHalf: (() => {
        const ring0 = buildBodyPlateauRing(rRoof + curb.rimW + 0.01, 0.0);
        let mx = 0;
        for (const p of ring0) if (Math.abs(p[0]) > mx) mx = Math.abs(p[0]);
        return mx;
      })(),
      wings: {
        left: {
          side: -1,
          u: uL,
          w: wL,
          embrInXY: embrInL,
          embrOutXY: embrOutL,
          frontInXY: pFrontInL,
          sideEndInXY: leftBevelInStart,
        },
        right: {
          side: +1,
          u: uR,
          w: wR,
          embrInXY: embrInR,
          embrOutXY: embrOutR,
          frontInXY: pFrontInR,
          sideEndInXY: rightBevelInStart,
        },
      },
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
    coolingGrooves: (() => {
      const mkBevel = (p0, p1) => {
        const dx = p1[0] - p0[0], dy = p1[1] - p0[1], len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len, ny = dx / len; // inward normal for CCW edge p0 -> p1
        return {
          cx: (p0[0] + p1[0]) * 0.5 + nx * 0.21,
          cy: (p0[1] + p1[1]) * 0.5 + ny * 0.21,
          angle: Math.atan2(dy, dx),
          length: 0.85,
          width: 0.15,
        };
      };
      return [
        mkBevel(leftBevelInStart, leftBevelInEnd),
        mkBevel(rightBevelInEnd, rightBevelInStart),
      ];
    })(),
    exhaustVents,
    periscopes,
    curb,
    pins: { list: roofPins, r: pinR, h: pinH, clearR: pinClearR, clearH: pinClearH },
    doorsRecommended,
    crew,
    doors: (() => {
      const s = Math.max(8, mmPerM);
      const pivotR = Math.max(0.028, 0.70 / s);
      const socketClearR = Math.max(0.010, 0.25 / s);
      const rIn = pivotR + socketClearR;
      const wallClr = Math.max(0.055, rIn + 0.015);
      const clrM = 0.35 / mmPerM; // 0.35 mm uniform print clearance on all 4 sides
      const yDoorMid = (yRearIn + yVestFront) / 2;
      const yDoor0 = yDoorMid - doorInnerW / 2;
      return {
        pivotR,
        socketClearR,
        pivotLen: Math.max(0.065, 1.45 / s),
        barR: Math.max(0.018, 0.42 / s),
        r238Pivot: {
          x: -doorOuterW / 2 + wallClr,
          y: yRearOut + Math.max(0.10, wallClr),
          zBot: doorOuterSillZ + clrM,
          zTop: doorOuterSillZ + doorOuterH - clrM,
          anchorDir: [-1, 0],
          anchorReach: wallClr + 0.08,
          leafStart: -(wallClr - clrM),
          leafW: doorOuterW - 2 * clrM,
          closedAngle: 0,
          swingSign: +1,
        },
        // R239 inner armored door: ALWAYS hinged on the RIGHT side (rear jamb u týlové stěny), opening INWARD toward the rear wall!
        r239Pivot: {
          x: isLP ? (-r239RoomX - wallClr) : (+r239RoomX + wallClr),
          y: yDoor0 + wallClr,
          zBot: doorInnerSillZ + clrM,
          zTop: doorInnerSillZ + doorInnerH - clrM,
          anchorDir: [0, -1],
          anchorReach: wallClr + 0.08,
          leafStart: -(wallClr - clrM),
          leafW: doorInnerW - 2 * clrM,
          closedAngle: +Math.PI / 2,
          swingSign: isLP ? +1 : -1,
          handleSide: isLP ? -1 : +1,
        },
      };
    })(),
  };
}
