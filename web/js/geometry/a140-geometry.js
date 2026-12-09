// a140-geometry.js — LO vz. 37, typ A-140 ROVNÝ: „plán jistoty" v2 (9.12.2026, po opravě čtení v1).
// Nezávislé na stavbě A-180 (lo37-a.js). Kreslí plně jen to, co je potvrzeno; nepotvrzené prvky
// (uši, boky za nimi, zadní rohy) se vykreslují čárkovaně s označením.
//
// Prameny — docs/ANALYZA-A-typu.md, sekce „A-140 — OPRAVA 9.12.2026":
//   [DENK]  šířka 6,95 m (na vnějších hranách uší); hloubka 3,45; čelní stěna 0,80; zadní 0,50; vchod 0,65
//   [list]  [VUA] 2710a, 1:50 @300 dpi = 236,2 px/m, osa x≈2900, čelo y≈2480:
//           rovné čelo 2250–2320 … 3482 px (5,0–5,25 m); paprsky vějíře 19,8° / 20,1° k čelu, začínají
//           ±3,07 m od osy a 0,24–0,37 m před čelem; nejširší body ±3,46–3,48 m v hloubce 0,66–0,80 m;
//           čáry 20° (20,0° / 20,3°) od nejširších bodů dozadu dovnitř, průsečík na ose v hloubce 2,04 m;
//           zadní vnitřní šířka 984 px = 4,19 m; bok x≈2252 px = 2,75 m od osy
//   [KST]   členění interiéru 1,00 + 0,50 + 0,65 (A120N)
//   [VÝPOČET] hodnoty z těchto pramenů vypočtené (šířky místností, poloha boků)
//
// Souřadnice v metrech: x kolmo na čelo (doprava +), y = hloubka (0 = vnější líc rovného čela,
// do objektu kladná, před objekt záporná).

export const A140 = Object.freeze({
  id: 'A-140',
  angleDeg: 140,             // [DENK]/owner: úhel mezi směry palby protilehlých střílen
  widthOuterM: 6.95,        // [DENK] na vnějších hranách uší
  depthM: 3.45,              // [DENK]
  flatFrontM: 5.10,         // [list] 5,0–5,25 m (nejisté ±0,15)
  bodyHalfM: 2.745,         // [list] bok x=2252 px → 2,75 m od osy (zadní obvod 5,56–5,61 m)
  innerRearWidthM: 4.19,    // [list] 984 px
  frontWallM: 0.80,          // [DENK]/[list] 190 px
  rearWallM: 0.50,           // [DENK]
  interiorDepthM: 2.15,      // [DENK]
  roomDepthM: 1.50,          // [KST]
  rearCorridorM: 0.65,       // [KST]/[DENK]
  compartmentM: 0.50,         // [KST]
  corridorM: 0.65,           // [KST]
  doorM: 0.65,               // [DENK]
  fireAngleDeg: 20,          // [list] sklon osy palby k čelu (vějíř 19,8° / 20,1°)
  fanStartM: 3.07,           // [list] počátek paprsku vějíře: |x| od osy
  fanStartForwardM: 0.30,   // [list] 0,24–0,37 m před lícem čela
  widestDepthM: 0.73,        // [list] nejširší body v hloubce 0,66–0,80 m
  sheetLambdaApexDepthM: 2.04, // [list] průsečík čar 20° na ose
});

const DEG = Math.PI / 180;

export function a140Geometry(p = A140) {
  const t = p.fireAngleDeg * DEG;
  const a = p.flatFrontM / 2;                   // konec rovného čela (pivot ucha)
  const halfW = p.widthOuterM / 2;              // 3,475 — vnější hrana ucha
  const bodyHalf = p.bodyHalfM;
  const halfIn = bodyHalf - (bodyHalf * 2 - p.innerRearWidthM) / 2;   // 2,095 vnitřní líc boku
  const sideWallM = bodyHalf - halfIn;          // 0,65 [list] (KST A120N udává 0,60)
  const yIn0 = p.frontWallM, yIn1 = p.frontWallM + p.interiorDepthM; // 0,80 … 2,95

  // směry palby: do boků, každý o `fireAngleDeg` natočený dopředu (y záporné = před objekt)
  const fire = { L: [-Math.cos(t), -Math.sin(t)], R: [Math.cos(t), -Math.sin(t)] };
  const dot = fire.L[0] * fire.R[0] + fire.L[1] * fire.R[1];
  const fireAngleBetweenDeg = Math.acos(Math.max(-1, Math.min(1, dot))) / DEG;   // 140°

  const room = (x0, x1, y0, y1) => ({ x0, x1, y0, y1, w: x1 - x0, h: y1 - y0 });
  const gunWM = halfIn - (p.corridorM / 2 + p.compartmentM);        // [VÝPOČET] 1,27
  const rooms = {
    gunL: room(-halfIn, -(p.corridorM / 2 + p.compartmentM), yIn0, yIn0 + p.roomDepthM),
    compL: room(-(p.corridorM / 2 + p.compartmentM), -p.corridorM / 2, yIn0, yIn0 + p.roomDepthM),
    corridor: room(-p.corridorM / 2, p.corridorM / 2, yIn0, yIn1),
    compR: room(p.corridorM / 2, p.corridorM / 2 + p.compartmentM, yIn0, yIn0 + p.roomDepthM),
    gunR: room(p.corridorM / 2 + p.compartmentM, halfIn, yIn0, yIn0 + p.roomDepthM),
    rearCorridor: room(-halfIn, halfIn, yIn0 + p.roomDepthM, yIn1),
  };

  // potvrzený obrys: rovné čelo + rovné boky + rovná zadní stěna (bez uší)
  const solid = [
    [-a, 0], [a, 0], [a, yIn0], [bodyHalf, yIn0], [bodyHalf, p.depthM],
    [-bodyHalf, p.depthM], [-bodyHalf, yIn0], [-a, yIn0],
  ];
  // ucho (NEPOTVRZEN tvar): konec čela → špička (počátek paprsku vějíře) → nejširší bod →
  // čára 20° dozadu až na bok. Čárkovaně.
  const ear = (sg) => [
    [sg * a, 0], [sg * p.fanStartM, -p.fanStartForwardM],
    [sg * halfW, p.widestDepthM],
    [sg * bodyHalf, p.widestDepthM + (halfW - bodyHalf) * Math.tan(t)],
    [sg * bodyHalf, yIn0], [sg * a, yIn0],
  ];
  const lambda = (sg) => {
    const apex = p.widestDepthM + halfW * Math.tan(t);               // [VÝPOČET] 1,99 (list 2,04)
    return { from: [sg * halfW, p.widestDepthM], to: [0, apex], apexDepthM: apex };
  };
  const fan = (sg) => {
    const L = 1.0, d = fire[sg > 0 ? 'R' : 'L'];
    return { from: [sg * p.fanStartM, -p.fanStartForwardM], to: [sg * p.fanStartM + L * Math.abs(d[0]), -p.fanStartForwardM - L * Math.abs(d[1])] };
  };
  // osy palby ze střeleckých místností směrem ven (poloha střílny v uchu NEPOTVRZENA)
  const gun = (sg) => {
    const x0 = sg * (p.corridorM / 2 + p.compartmentM + gunWM / 2), y0 = yIn0 + p.roomDepthM / 2;
    const d = fire[sg > 0 ? 'R' : 'L'], xEnd = sg * 4.9;
    const L = (xEnd - x0) / d[0];
    return { from: [x0, y0], to: [x0 + L * d[0], y0 + L * d[1]] };
  };

  return {
    params: p, flatHalfM: a, halfW, bodyHalf, halfIn, sideWallM, gunWM, rooms,
    door: { x0: -p.doorM / 2, x1: p.doorM / 2, y0: yIn1, y1: p.depthM },
    solid, ears: { L: ear(-1), R: ear(1) }, lambda: { L: lambda(-1), R: lambda(1) },
    fan: { L: fan(-1), R: fan(1) }, fire, guns: { L: gun(-1), R: gun(1) },
    checks: {
      widthOuterM: 2 * halfW, innerWidthM: 2 * halfIn, fireAngleBetweenDeg,
      lambdaApexDepthM: lambda(1).apexDepthM,
    },
    unverified: [
      'tvar a délka uší (rovné čelo 5,0–5,25 m; čelní plocha ucha na listu nakreslena není)',
      'průběh boků za ušima a tvar zadních rohů (čistý výkres naznačuje zkosení ~41°)',
      'poloha a tvar střílen (znám jen směr palby)',
      'tloušťka boku 0,65 m podle listu (KST A120N: 0,60)',
    ],
  };
}
