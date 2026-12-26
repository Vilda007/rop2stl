// crew-library.js — High-detail, cached, 100% watertight, printable 1938 ČS soldier figure & accessory library.
// Every pose is built in local coordinates (origin at feet / mattress / WC seat ref, facing +X).
// All anatomical joints, uniform layers, webbing, headgear, and accessory parts overlap generously
// so every figure and accessory exports as 100% watertight 2-manifold geometry (single CSG component).

import { MeshBuilder, ensureCCW } from '../geometry/polygon-ops.js?v=LATEST';

const _templateCache = new Map();

export const CREW_POSES = [
  'gunner',
  'loader',
  'commander',
  'periscope',
  'ventilator',
  'resting',
  'sitting_wc',
  'washing',
];

export const CREW_MAT_SPEC = [
  { field: 'uniformMb',     key: 'uniform',     color: '#5d6b47' },
  { field: 'skinMb',        key: 'skin',        color: '#d8a984' },
  { field: 'leatherWoodMb', key: 'leatherWood', color: '#7a4f2b' },
  { field: 'metalMb',       key: 'metal',       color: '#47505a' },
  { field: 'ceramicMb',     key: 'ceramic',     color: '#dedad2' },
];

export const CREW_ACCESSORY_NAMES = {
  gunner: 'Střelecký stolek, lafeta a kulomet TK vz. 37',
  loader: 'Ocelová schránka na pásy a bedna s náboji 7,92 mm',
  commander: 'Mapový stolek, dalekohled vz. 24 a polní telefon vz. 35',
  periscope: 'Stropní zrcadlový periskop R246 (zavěšený ve stropnici)',
  ventilator: 'Ruční pevnostní ventilátor R244 s filtrem a potrubím',
  resting: 'Kasárenská palanda s matrací, dekou a polštářem',
  sitting_wc: 'Pevnostní WC mísa s nádržkou a táhlem',
  washing: 'Smaltovaná umývárna se dvěma mosaznými kohoutky',
};

function makeCrewGroups() {
  return {
    uniformMb: new MeshBuilder(1e-5),
    metalMb: new MeshBuilder(1e-5),
    leatherWoodMb: new MeshBuilder(1e-5),
    skinMb: new MeshBuilder(1e-5),
    ceramicMb: new MeshBuilder(1e-5),
  };
}

function mergeGroupsToSingle(groups) {
  const out = new MeshBuilder(1e-5);
  for (const key of ['uniformMb', 'metalMb', 'leatherWoodMb', 'skinMb', 'ceramicMb']) {
    const mb = groups[key];
    if (mb && mb.faces.length) out.mergeFrom(mb, 1.0);
  }
  return out;
}

function addOrientedBox(mb, pA, pB, widthY, heightZ) {
  const mx = (pA[0] + pB[0]) * 0.5;
  const my = (pA[1] + pB[1]) * 0.5;
  const len = Math.max(0.01, Math.hypot(pB[0] - pA[0], pB[1] - pA[1]));
  const ang = Math.atan2(pB[1] - pA[1], pB[0] - pA[0]);
  const zMin = Math.min(pA[2], pB[2]) - heightZ * 0.5;
  const zMax = Math.max(pA[2], pB[2]) + heightZ * 0.5;
  mb.addRotatedBox(mx, my, len, widthY, ang, zMin, zMax);
}

/**
 * Watertight lofted Czechoslovak steel helmet `přilba vz. 32` ("hříbek").
 * Smooth elliptical dome curving gently forward with authentic flared continuous rim + chinstrap.
 */
function addHelmetVz32(metalMb, leatherMb, cx, cy, zBase, tiltPitch = 0.0) {
  const segs = 24;
  const levels = [
    { z: -0.044, rx: 0.146, ry: 0.132, dx: 0.008 },
    { z: -0.024, rx: 0.138, ry: 0.126, dx: 0.006 },
    { z:  0.000, rx: 0.126, ry: 0.116, dx: 0.003 },
    { z:  0.032, rx: 0.120, ry: 0.111, dx: 0.001 },
    { z:  0.068, rx: 0.110, ry: 0.102, dx: -0.001 },
    { z:  0.100, rx: 0.088, ry: 0.082, dx: -0.002 },
    { z:  0.122, rx: 0.056, ry: 0.052, dx: -0.002 },
    { z:  0.132, rx: 0.022, ry: 0.020, dx: -0.002 },
  ];
  const ct = Math.cos(tiltPitch), st = Math.sin(tiltPitch);
  const rotP = (lx, ly, lz) => [
    cx + lx * ct + lz * st,
    cy + ly,
    zBase - lx * st + lz * ct,
  ];
  const loftRings = levels.map((lv) => {
    const pts = [];
    for (let k = 0; k < segs; k++) {
      const a = (2 * Math.PI * k) / segs;
      const ca = Math.cos(a), sa = Math.sin(a);
      // Slight iconic rear skirt droop and subtle front visor peak
      const visorDrop = lv.z <= -0.01 ? (ca < 0 ? 0.010 * (-ca) : 0.005 * ca) : 0;
      const p = rotP(lv.dx + lv.rx * ca, lv.ry * sa, lv.z - visorDrop);
      pts.push(p);
    }
    return pts;
  });
  // Emit closed 3D loft manually so pitch tilt is preserved cleanly
  const vRings = loftRings.map((pts) => pts.map((p) => metalMb.addVertex(p[0], p[1], p[2])));
  for (let i = 0; i < vRings.length - 1; i++) {
    const ra = vRings[i], rb = vRings[i + 1];
    for (let k = 0; k < segs; k++) {
      const kn = (k + 1) % segs;
      metalMb.addQuadIdx(ra[k], ra[kn], rb[kn], rb[k]);
    }
  }
  const botP = rotP(0.004, 0, -0.044);
  const botC = metalMb.addVertex(botP[0], botP[1], botP[2]);
  for (let k = 0; k < segs; k++) metalMb.addTri(botC, vRings[0][(k + 1) % segs], vRings[0][k]);
  const topP = rotP(-0.002, 0, 0.136);
  const topC = metalMb.addVertex(topP[0], topP[1], topP[2]);
  const rLast = vRings[vRings.length - 1];
  for (let k = 0; k < segs; k++) metalMb.addTri(rLast[k], rLast[(k + 1) % segs], topC);

  // Subtle brass ventilation rivets on left/right temples
  for (const sy of [-1, +1]) {
    const rp = rotP(0.015, sy * 0.119, 0.012);
    metalMb.addSphere(rp[0], rp[1], rp[2], 0.008, 4, 6);
  }
  // Leather chinstrap (podbradník) wrapping down along jawline
  const strapL = rotP(0.010, -0.095, -0.020);
  const strapR = rotP(0.010, +0.095, -0.020);
  const chinPt = rotP(0.068, 0, -0.095);
  leatherMb.addLimb(strapL, rotP(0.048, -0.068, -0.072), 0.010, 0.009, 8);
  leatherMb.addLimb(rotP(0.048, -0.068, -0.072), chinPt, 0.009, 0.009, 8);
  leatherMb.addLimb(strapR, rotP(0.048, +0.068, -0.072), 0.010, 0.009, 8);
  leatherMb.addLimb(rotP(0.048, +0.068, -0.072), chinPt, 0.009, 0.009, 8);
}

/**
 * Folded garrison side cap `lodička vz. 30` (used on sitting_wc pose).
 */
function addGarrisonCapLodicka(uniformMb, metalMb, cx, cy, zBase) {
  uniformMb.addRotatedBox(cx + 0.008, cy, 0.195, 0.118, 0, zBase - 0.012, zBase + 0.058);
  uniformMb.addLimb([cx - 0.088, cy, zBase + 0.045], [cx + 0.098, cy, zBase + 0.056], 0.046, 0.044, 10);
  // Folded side flaps + small cockade button
  for (const sy of [-1, +1]) {
    uniformMb.addRotatedBox(cx + 0.006, cy + sy * 0.055, 0.175, 0.024, 0, zBase - 0.010, zBase + 0.042);
  }
  metalMb.addSphere(cx + 0.086, cy, zBase + 0.024, 0.010, 4, 6);
}

/**
 * Sculpted short cropped hair cap (for bareheaded resting & washing poses).
 */
function addShortHair(leatherWoodMb, cx, cy, zCenter, axis = 'z') {
  if (axis === 'x') {
    // Lying supine: head faces +Z, top of cranium toward +X
    leatherWoodMb.addSphere(cx + 0.016, cy, zCenter - 0.014, 0.089, 8, 12);
    leatherWoodMb.addLimb([cx + 0.032, cy - 0.056, zCenter + 0.022], [cx + 0.032, cy + 0.056, zCenter + 0.022], 0.040, 0.040, 8);
  } else {
    leatherWoodMb.addHemisphere(cx - 0.010, cy, zCenter + 0.004, 0.096, 7, 14);
    leatherWoodMb.addCylinder(cx - 0.014, cy, 0.088, zCenter - 0.036, zCenter + 0.016, 12);
    // Sideburns
    for (const sy of [-1, +1]) {
      leatherWoodMb.addRotatedBox(cx + 0.016, cy + sy * 0.082, 0.034, 0.020, 0, zCenter - 0.028, zCenter + 0.018);
    }
  }
}

/**
 * Sculpted anatomical head + face (cranium, jaw, chin, cheeks, brow, nose bridge, ears, neck).
 */
function addSculptedHead(skinMb, neckStart, headCenter, facingUpSupine = false) {
  skinMb.addLimb(neckStart, [headCenter[0], headCenter[1], headCenter[2] - (facingUpSupine ? 0.02 : 0.042)], 0.058, 0.050, 12);
  skinMb.addSphere(headCenter[0], headCenter[1], headCenter[2], 0.092, 9, 16);
  if (facingUpSupine) {
    // Face looks upward (+Z), chin toward -X, crown toward +X
    skinMb.addSphere(headCenter[0] - 0.046, headCenter[1], headCenter[2] + 0.038, 0.049, 6, 10); // jaw/chin
    skinMb.addSphere(headCenter[0] - 0.014, headCenter[1], headCenter[2] + 0.088, 0.020, 5, 8);  // nose tip
    skinMb.addLimb(
      [headCenter[0] + 0.020, headCenter[1], headCenter[2] + 0.072],
      [headCenter[0] - 0.014, headCenter[1], headCenter[2] + 0.090],
      0.013, 0.014, 7
    );
    skinMb.addLimb(
      [headCenter[0] + 0.026, headCenter[1] - 0.042, headCenter[2] + 0.068],
      [headCenter[0] + 0.026, headCenter[1] + 0.042, headCenter[2] + 0.068],
      0.016, 0.016, 7
    ); // brow ridge
    for (const sy of [-1, +1]) {
      skinMb.addSphere(headCenter[0] - 0.008, headCenter[1] + sy * 0.092, headCenter[2] + 0.002, 0.020, 5, 8);
      skinMb.addSphere(headCenter[0] - 0.018, headCenter[1] + sy * 0.046, headCenter[2] + 0.056, 0.030, 5, 8);
    }
  } else {
    // Upright face looking +X
    const [hx, hy, hz] = headCenter;
    skinMb.addSphere(hx + 0.044, hy, hz - 0.046, 0.048, 6, 10); // jaw & chin
    skinMb.addSphere(hx + 0.088, hy, hz - 0.008, 0.020, 5, 8);  // nose tip
    skinMb.addLimb([hx + 0.074, hy, hz + 0.024], [hx + 0.090, hy, hz - 0.008], 0.013, 0.014, 7);
    // Brow ridge & cheekbones
    skinMb.addLimb([hx + 0.070, hy - 0.044, hz + 0.028], [hx + 0.070, hy + 0.044, hz + 0.028], 0.016, 0.016, 7);
    for (const sy of [-1, +1]) {
      skinMb.addSphere(hx + 0.052, hy + sy * 0.046, hz - 0.018, 0.030, 5, 8); // cheek
      skinMb.addSphere(hx - 0.006, hy + sy * 0.092, hz - 0.002, 0.021, 5, 8); // ear
    }
  }
}

/**
 * Detailed boot `střevíce vz. 27` (flat sole, distinct heel block, curved vamp, rounded toe box, ankle cuff).
 */
function addBootVz27(leatherMb, uniformMb, bx, by, zFloor = 0, toeScale = 1.0) {
  const zS = zFloor;
  // Thick flat sole + separate heel block
  leatherMb.addRotatedBox(bx + 0.042 * toeScale, by, 0.228 * toeScale, 0.098, 0, zS - 0.002, zS + 0.020);
  leatherMb.addRotatedBox(bx - 0.040, by, 0.074, 0.096, 0, zS - 0.002, zS + 0.032);
  // Boot upper body, curved vamp & rounded toe cap
  leatherMb.addRotatedBox(bx + 0.015, by, 0.168 * toeScale, 0.094, 0, zS + 0.016, zS + 0.078);
  leatherMb.addLimb([bx + 0.005, by, zS + 0.068], [bx + 0.105 * toeScale, by, zS + 0.038], 0.050, 0.044, 10);
  leatherMb.addSphere(bx + 0.130 * toeScale, by, zS + 0.034, 0.046, 6, 10);
  // Ankle shaft + top boot cuff flange
  leatherMb.addCylinder(bx, by, 0.057, zS + 0.035, zS + 0.118, 12);
  leatherMb.addCylinder(bx, by, 0.061, zS + 0.108, zS + 0.126, 12);
  // Puttee wrap (`ovinky`) with 4 spiral-stepped bands climbing ankle to lower calf
  for (let i = 0; i < 4; i++) {
    const zb = zS + 0.118 + i * 0.034;
    const r = 0.057 + i * 0.0018;
    uniformMb.addCylinder(bx + (i % 2 ? 0.002 : -0.002), by, r, zb, zb + 0.038, 12);
  }
}

/**
 * Detailed articulated arm with tunic sleeve cuff & sculpted hand (palm + thumb + curled fingers).
 */
function addSculptedArm(groups, sh, el, wrist, handDir = [1, 0, 0]) {
  const { uniformMb, skinMb } = groups;
  uniformMb.addSphere(sh[0], sh[1], sh[2], 0.066, 7, 10);
  uniformMb.addLimb(sh, el, 0.059, 0.050, 12);
  uniformMb.addSphere(el[0], el[1], el[2], 0.052, 6, 10);
  uniformMb.addLimb(el, wrist, 0.048, 0.040, 12);
  // Sleeve cuff ring at wrist
  const wl = Math.max(1e-4, Math.hypot(wrist[0] - el[0], wrist[1] - el[1], wrist[2] - el[2]));
  const ux = (wrist[0] - el[0]) / wl, uy = (wrist[1] - el[1]) / wl, uz = (wrist[2] - el[2]) / wl;
  uniformMb.addLimb(
    [wrist[0] - ux * 0.034, wrist[1] - uy * 0.034, wrist[2] - uz * 0.034],
    [wrist[0] - ux * 0.002, wrist[1] - uy * 0.002, wrist[2] - uz * 0.002],
    0.044, 0.043, 12
  );
  // Sculpted hand: palm + finger block + thumb
  const hl = Math.max(1e-4, Math.hypot(handDir[0], handDir[1], handDir[2]));
  const hx = handDir[0] / hl, hy = handDir[1] / hl, hz = handDir[2] / hl;
  const palm = [wrist[0] + hx * 0.024, wrist[1] + hy * 0.024, wrist[2] + hz * 0.024];
  const tip  = [wrist[0] + hx * 0.062, wrist[1] + hy * 0.062, wrist[2] + hz * 0.062];
  skinMb.addSphere(wrist[0], wrist[1], wrist[2], 0.030, 5, 8);
  skinMb.addLimb(wrist, palm, 0.031, 0.033, 8);
  skinMb.addSphere(palm[0], palm[1], palm[2], 0.034, 6, 10);
  skinMb.addLimb(palm, tip, 0.030, 0.023, 8);
  // Opposing thumb nub
  const sideS = hy >= 0 ? -1 : 1;
  skinMb.addLimb(
    [palm[0], palm[1] + sideS * 0.014, palm[2] + 0.010],
    [palm[0] + hx * 0.022, palm[1] + sideS * 0.028, palm[2] + 0.026],
    0.014, 0.010, 6
  );
}

/**
 * Detailed `blůza vz. 30` torso (skirt, contoured waist/chest, front placket + 5 brass buttons,
 * 4 pocket flaps + buttons, standing collar `stojáček` + tabs, shoulder straps `nárameníky`).
 */
function addTunicVz30(groups, lean, H, { includeButtons = true, includeCollar = true } = {}) {
  const { uniformMb, metalMb } = groups;
  const pt = (lx, ly, lz) => [lx, ly, lz * H];

  // Flared tunic skirt overhanging breeches hips
  uniformMb.addFrustum(-0.012, 0, 0.192, 0.154, 0.72 * H, 1.00 * H, 18);
  // Contoured torso (tapered waist expanding to broad chest)
  uniformMb.addLimb(pt(0, 0, 0.90), pt(lean * 0.5, 0, 1.16), 0.146, 0.160, 18);
  uniformMb.addLimb(pt(lean * 0.5, 0, 1.14), pt(lean, 0, 1.395), 0.158, 0.176, 18);
  // Sculpted pectoral chest rounding
  for (const sy of [-1, +1]) {
    uniformMb.addSphere(lean * 0.8 + 0.095, sy * 0.072, 1.255 * H, 0.076, 6, 10);
  }
  // Broad shoulder girdle
  uniformMb.addLimb(pt(lean, -0.190, 1.352), pt(lean, +0.190, 1.352), 0.076, 0.076, 14);
  // Upper back shoulder blades rounding (tucked slightly inward for tight bunker clearances)
  uniformMb.addSphere(lean - 0.072, 0, 1.28 * H, 0.086, 6, 10);

  // Front button placket + 5 brass buttons (embedded deeply so zero floating slivers)
  uniformMb.addRotatedBox(lean * 0.8 + 0.155, 0, 0.024, 0.036, 0, 1.01 * H, 1.38 * H);
  if (includeButtons) {
    for (let i = 0; i < 5; i++) {
      const bz = (1.05 + i * 0.074) * H;
      const bx = lean * ((bz / H - 0.90) / 0.495) + 0.160;
      metalMb.addSphere(bx, 0, bz, 0.010, 4, 6);
    }
  }

  // 2 upper breast pockets with scalloped flaps + brass buttons
  for (const sy of [-1, +1]) {
    const px = lean * 0.72 + 0.144;
    const py = sy * 0.076;
    uniformMb.addRotatedBox(px, py, 0.028, 0.076, 0, 1.185 * H, 1.285 * H);
    uniformMb.addRotatedBox(px + 0.006, py, 0.024, 0.080, 0, 1.262 * H, 1.292 * H);
    if (includeButtons) metalMb.addSphere(px + 0.017, py, 1.265 * H, 0.007, 4, 6);
  }
  // 2 lower skirt pockets with flaps
  for (const sy of [-1, +1]) {
    const px = 0.140;
    const py = sy * 0.096;
    uniformMb.addRotatedBox(px, py, 0.032, 0.086, 0, 0.785 * H, 0.885 * H);
    uniformMb.addRotatedBox(px + 0.008, py, 0.026, 0.090, 0, 0.865 * H, 0.892 * H);
    if (includeButtons) metalMb.addSphere(px + 0.019, py, 0.868 * H, 0.007, 4, 6);
  }

  // Shoulder straps (`nárameníky`) + brass buttons
  for (const sy of [-1, +1]) {
    uniformMb.addLimb(pt(lean, sy * 0.082, 1.418), pt(lean, sy * 0.192, 1.392), 0.025, 0.022, 8);
    if (includeButtons) metalMb.addSphere(lean + 0.002, sy * 0.096, 1.434 * H, 0.008, 4, 6);
  }

  // Standing tunic collar (`stojáček`) + subtle collar tabs (`výložky`)
  if (includeCollar) {
    uniformMb.addCylinder(lean + 0.010, 0, 0.080, 1.34 * H, 1.472 * H, 16);
    for (const sy of [-1, +1]) {
      metalMb.addRotatedBox(lean + 0.072, sy * 0.044, 0.026, 0.028, sy * -0.45, 1.415 * H, 1.448 * H);
    }
  }
}

/**
 * Full 1938 ČS combat webbing (`opasek`, buckle, Y-suspenders, ammo pouches OR commander holster+mapcase,
 * bayonet scabbard `bodák vz. 24`, ribbed gas-mask canister `vz. 35`, breadbag `chlebník`, canteen `polní láhev`).
 */
function addCombatWebbing(groups, lean, H, isCommander = false) {
  const { uniformMb, metalMb, leatherWoodMb } = groups;
  const pt = (lx, ly, lz) => [lx, ly, lz * H];

  // Wide leather waist belt (`opasek`) + rectangular brass buckle
  leatherWoodMb.addCylinder(0, 0, 0.162, 0.922 * H, 1.012 * H, 18);
  metalMb.addRotatedBox(0.158, 0, 0.032, 0.062, 0, 0.935 * H, 1.000 * H);

  // Leather Y-suspenders over shoulders joining waist belt
  for (const sy of [-1, +1]) {
    leatherWoodMb.addLimb(pt(0.132, sy * 0.084, 0.99), pt(lean + 0.125, sy * 0.095, 1.28), 0.016, 0.015, 8);
    leatherWoodMb.addLimb(pt(lean + 0.125, sy * 0.095, 1.28), pt(lean, sy * 0.092, 1.425), 0.015, 0.015, 8);
    leatherWoodMb.addLimb(pt(lean, sy * 0.092, 1.425), pt(lean - 0.115, sy * 0.068, 1.28), 0.015, 0.015, 8);
    leatherWoodMb.addLimb(pt(lean - 0.115, sy * 0.068, 1.28), pt(-0.135, 0, 1.00), 0.016, 0.016, 8);
  }
  metalMb.addSphere(-0.138, 0, 1.01 * H, 0.019, 5, 8); // back D-ring junction

  if (isCommander) {
    // Officer pistol holster (`pouzdro vz. 24`) on right hip
    leatherWoodMb.addRotatedBox(0.06, +0.164, 0.085, 0.056, 0.15, 0.78 * H, 0.97 * H);
    leatherWoodMb.addRotatedBox(0.065, +0.172, 0.088, 0.044, 0.15, 0.91 * H, 0.98 * H);
    // Leather map case (`mapová brašna`) on left hip
    leatherWoodMb.addRotatedBox(-0.02, -0.174, 0.175, 0.056, -0.12, 0.74 * H, 0.95 * H);
    metalMb.addSphere(-0.02, -0.204, 0.85 * H, 0.011, 4, 6);
  } else {
    // Twin front leather cartridge pouches (`dvojsumky vz. 24`) with rounded lids
    for (const sy of [-1, +1]) {
      leatherWoodMb.addRotatedBox(0.142, sy * 0.090, 0.058, 0.088, 0, 0.905 * H, 1.032 * H);
      leatherWoodMb.addRotatedBox(0.148, sy * 0.090, 0.056, 0.042, 0, 0.995 * H, 1.036 * H);
      metalMb.addSphere(0.174, sy * 0.090, 0.945 * H, 0.008, 4, 6);
    }
  }

  // Ribbed cylindrical gas-mask canister (`plechovka plynové masky vz. 35`) on left rear hip (tucked tight to torso)
  const gmA = pt(-0.100, -0.122, 0.79);
  const gmB = pt(-0.128, -0.132, 0.99);
  metalMb.addLimb(gmA, gmB, 0.048, 0.048, 14);
  for (const t of [0.22, 0.50, 0.78]) {
    const rx = gmA[0] + (gmB[0] - gmA[0]) * t;
    const ry = gmA[1] + (gmB[1] - gmA[1]) * t;
    const rz = gmA[2] + (gmB[2] - gmA[2]) * t;
    metalMb.addSphere(rx, ry, rz, 0.0505, 5, 12);
  }
  metalMb.addSphere(gmB[0], gmB[1], gmB[2], 0.045, 5, 10); // domed lid

  // Canvas breadbag (`chlebník`) on right rear hip
  uniformMb.addRotatedBox(-0.116, +0.100, 0.080, 0.134, 0, 0.785 * H, 0.945 * H);
  leatherWoodMb.addRotatedBox(-0.120, +0.100, 0.076, 0.028, 0, 0.805 * H, 0.935 * H);
  // Felt-covered oval canteen (`polní láhev`) tucked beside breadbag
  leatherWoodMb.addLimb(pt(-0.138, +0.142, 0.795), pt(-0.142, +0.142, 0.915), 0.034, 0.030, 10);
  metalMb.addCylinder(-0.142, +0.142, 0.015, 0.912 * H, 0.948 * H, 8);

  // Bayonet scabbard (`bodák vz. 24`) on left hip (metal scabbard + leather frog + grip pommel)
  metalMb.addLimb(pt(-0.048, -0.158, 0.65), pt(-0.086, -0.154, 0.95), 0.019, 0.021, 10);
  leatherWoodMb.addRotatedBox(-0.084, -0.156, 0.048, 0.028, 0, 0.88 * H, 0.99 * H);
  leatherWoodMb.addLimb(pt(-0.086, -0.154, 0.95), pt(-0.100, -0.152, 1.04), 0.020, 0.018, 8);
  metalMb.addSphere(-0.102, -0.152, 1.045 * H, 0.019, 5, 8);
}

function buildRestingGroups(includeBunkerHandheld = false) {
  const groups = makeCrewGroups();
  const { uniformMb, metalMb, leatherWoodMb, skinMb, ceramicMb } = groups;

  if (includeBunkerHandheld) {
    // Bunker-mode small pillow under head (matches historical bunk pose)
    ceramicMb.addRotatedBox(0.73, 0, 0.26, 0.34, 0, 0.00, 0.065);
  }

  // 1. Legs lying supine (trousers end at ankle cuff, barefoot/socked feet — NO boots!)
  for (const sy of [-1, +1]) {
    const by = sy * 0.095;
    const hip = [-0.02, sy * 0.088, 0.095];
    const knee = [-0.44, by, 0.090];
    const ankle = [-0.75, by, 0.068];
    // Flared breeches thigh & knee
    uniformMb.addLimb(hip, knee, 0.092, 0.068, 14);
    uniformMb.addSphere(knee[0], knee[1], knee[2], 0.068, 7, 12);
    // Trouser calf + soft ankle cuff (no puttees / no boots while resting!)
    uniformMb.addLimb(knee, ankle, 0.066, 0.054, 14);
    uniformMb.addSphere(-0.74, by, 0.068, 0.056, 6, 10);
    // Slim socked foot (`ponožky / onuce`) resting heel-down, toes gently up & outward
    ceramicMb.addSphere(-0.785, by, 0.050, 0.042, 6, 10);
    ceramicMb.addLimb([-0.79, by, 0.048], [-0.805, by + sy * 0.016, 0.162], 0.041, 0.035, 12);
    ceramicMb.addSphere(-0.805, by + sy * 0.018, 0.184, 0.033, 6, 10);
  }

  // 2. Pelvis, belt & contoured tunic torso
  uniformMb.addLimb([-0.10, 0, 0.096], [0.12, 0, 0.105], 0.168, 0.148, 18);
  uniformMb.addRotatedBox(0.01, 0, 0.22, 0.30, 0, 0.006, 0.155);
  leatherWoodMb.addLimb([0.08, 0, 0.102], [0.14, 0, 0.105], 0.156, 0.156, 18);
  metalMb.addRotatedBox(0.11, 0, 0.058, 0.064, 0, 0.242, 0.268); // buckle facing up

  uniformMb.addLimb([0.05, 0, 0.105], [0.51, 0, 0.116], 0.146, 0.172, 18);
  for (const sy of [-1, +1]) {
    uniformMb.addSphere(0.38, sy * 0.072, 0.212, 0.074, 6, 10); // chest contour
    uniformMb.addRotatedBox(0.34, sy * 0.074, 0.088, 0.076, 0, 0.248, 0.278); // pocket flap
  }
  for (let i = 0; i < 4; i++) {
    metalMb.addSphere(0.19 + i * 0.078, 0, 0.268, 0.009, 4, 6); // brass buttons
  }
  // Broad shoulder girdle + collar
  uniformMb.addLimb([0.48, -0.188, 0.112], [0.48, +0.188, 0.112], 0.074, 0.074, 14);
  uniformMb.addLimb([0.48, 0, 0.116], [0.59, 0, 0.126], 0.078, 0.070, 14);

  // 3. Arms resting comfortably with hands folded on abdomen
  addSculptedArm(groups, [0.48, -0.188, 0.112], [0.24, -0.218, 0.086], [0.10, -0.10, 0.205], [-0.4, +0.9, 0.2]);
  addSculptedArm(groups, [0.48, +0.188, 0.112], [0.24, +0.218, 0.086], [0.08, +0.10, 0.205], [-0.4, -0.9, 0.2]);

  // 4. Sculpted face looking upward + short cropped hair (no helmet while sleeping!)
  addSculptedHead(skinMb, [0.52, 0, 0.120], [0.73, 0, 0.148], true);
  addShortHair(leatherWoodMb, 0.74, 0, 0.142, 'x');

  // Shift entire resting figure (including ceramicMb socked feet!) so lowest surface rests cleanly on z = 0
  let minZ = Infinity;
  for (const key of ['uniformMb', 'metalMb', 'leatherWoodMb', 'skinMb', 'ceramicMb']) {
    for (const v of groups[key].verts) if (v[2] < minZ) minZ = v[2];
  }
  if (Number.isFinite(minZ) && Math.abs(minZ) > 1e-4) {
    for (const key of ['uniformMb', 'metalMb', 'leatherWoodMb', 'skinMb', 'ceramicMb']) {
      for (const v of groups[key].verts) v[2] -= minZ;
    }
  }
  return groups;
}

function buildSittingWCGroups() {
  const groups = makeCrewGroups();
  const { uniformMb, metalMb, leatherWoodMb, skinMb, ceramicMb } = groups;

  // 1. Bare seated thighs & upper shins + pulled-down khaki trousers bunched around ankles above boots
  for (const sy of [-1, +1]) {
    const by = sy * 0.105;
    const hip = [0.02, sy * 0.095, 0.542];
    const knee = [0.34, by, 0.520];
    const lowShin = [0.35, by, 0.24];
    // Bare thigh, knee & upper shin
    skinMb.addSphere(hip[0], hip[1], hip[2], 0.072, 7, 12);
    skinMb.addLimb(hip, knee, 0.082, 0.062, 14);
    skinMb.addSphere(knee[0], knee[1], knee[2], 0.062, 7, 12);
    skinMb.addLimb(knee, lowShin, 0.056, 0.048, 14);
    // Pulled-down khaki trousers (`kalhoty vz. 30`) bunched into 3 crumpled folds around lower shin / ankle
    uniformMb.addCylinder(0.35, by, 0.080, 0.23, 0.29, 14);
    uniformMb.addCylinder(0.352, by, 0.086, 0.17, 0.24, 14);
    uniformMb.addCylinder(0.35, by, 0.092, 0.115, 0.185, 14);
    // Flat boot `střevíce vz. 27` below bunched trousers (no tall puttees)
    const bx = 0.35, ts = 0.96;
    leatherWoodMb.addRotatedBox(bx + 0.042 * ts, by, 0.228 * ts, 0.098, 0, -0.002, 0.020);
    leatherWoodMb.addRotatedBox(bx - 0.040, by, 0.074, 0.096, 0, -0.002, 0.032);
    leatherWoodMb.addRotatedBox(bx + 0.015, by, 0.168 * ts, 0.094, 0, 0.016, 0.078);
    leatherWoodMb.addLimb([bx + 0.005, by, 0.068], [bx + 0.105 * ts, by, 0.038], 0.050, 0.044, 10);
    leatherWoodMb.addSphere(bx + 0.130 * ts, by, 0.034, 0.046, 6, 10);
    leatherWoodMb.addCylinder(bx, by, 0.057, 0.035, 0.128, 12);
    leatherWoodMb.addCylinder(bx, by, 0.062, 0.108, 0.128, 12);
  }
  // Draped trouser crotch/waistband bridge spanning between left & right lower shins
  uniformMb.addRotatedBox(0.32, 0, 0.16, 0.28, 0, 0.15, 0.27);
  uniformMb.addLimb([0.345, -0.11, 0.24], [0.345, +0.11, 0.24], 0.068, 0.068, 12);
  // Unbuckled leather belt wrapped around dropped trouser waistband + small brass buckle
  leatherWoodMb.addLimb([0.355, -0.13, 0.27], [0.355, +0.13, 0.27], 0.020, 0.020, 8);
  leatherWoodMb.addLimb([0.355, -0.13, 0.27], [0.29, -0.12, 0.26], 0.018, 0.018, 8);
  leatherWoodMb.addLimb([0.355, +0.13, 0.27], [0.29, +0.12, 0.26], 0.018, 0.018, 8);
  metalMb.addRotatedBox(0.398, 0.03, 0.024, 0.046, 0, 0.245, 0.285);

  // 2. Bare seated pelvis/hips (strictly z >= 0.435 m to clear 0.425 m WC rim!) + shirt hem
  skinMb.addFrustum(0.00, 0, 0.175, 0.148, 0.435, 0.625, 18);
  ceramicMb.addCylinder(0.01, 0, 0.156, 0.60, 0.665, 18); // white shirt hem peeking below hiked-up tunic

  // 3. Hiked-up tunic torso leaning slightly forward + chest pockets + brass buttons + collar
  uniformMb.addCylinder(0.015, 0, 0.162, 0.64, 0.72, 18);
  uniformMb.addLimb([0.01, 0, 0.66], [0.08, 0, 1.135], 0.148, 0.172, 18);
  uniformMb.addLimb([0.08, -0.188, 1.092], [0.08, +0.188, 1.092], 0.074, 0.074, 14);
  uniformMb.addCylinder(0.09, 0, 0.078, 1.08, 1.21, 14);
  for (const sy of [-1, +1]) {
    uniformMb.addRotatedBox(0.195, sy * 0.074, 0.028, 0.074, 0, 0.935, 1.028);
    uniformMb.addLimb([0.08, sy * 0.080, 1.158], [0.08, sy * 0.188, 1.135], 0.024, 0.022, 8);
  }
  for (let i = 0; i < 4; i++) {
    metalMb.addSphere(0.190 + i * 0.010, 0, 0.78 + i * 0.082, 0.0085, 4, 6);
  }

  // 4. Arms resting forward on knees
  for (const sy of [-1, +1]) {
    addSculptedArm(groups, [0.08, sy * 0.188, 1.092], [0.19, sy * 0.198, 0.85], [0.295, sy * 0.11, 0.568], [0.7, -sy * 0.3, -0.2]);
  }

  // 5. Sculpted head + garrison cap `lodička vz. 30`
  addSculptedHead(skinMb, [0.09, 0, 1.16], [0.112, 0, 1.335], false);
  addGarrisonCapLodicka(uniformMb, metalMb, 0.106, 0, 1.398);
  return groups;
}

function buildWashingGroups() {
  const groups = makeCrewGroups();
  const { uniformMb, metalMb, leatherWoodMb, skinMb } = groups;
  const H = 1.042;
  const pt = (lx, ly, lz) => [lx, ly, lz * H];
  const lean = 0.078;

  for (const sy of [-1, +1]) {
    const sx = sy < 0 ? -0.025 : +0.025;
    const by = sy * 0.10;
    addBootVz27(leatherWoodMb, uniformMb, sx, by, 0, 1.0);
    const knee = pt(sx + 0.022, by, 0.44);
    uniformMb.addLimb(pt(sx, by, 0.21), knee, 0.060, 0.068, 14);
    uniformMb.addSphere(knee[0], knee[1], knee[2], 0.069, 7, 12);
    uniformMb.addLimb(knee, pt(0, sy * 0.088, 0.91), 0.072, 0.094, 14);
  }

  addTunicVz30(groups, lean, H, { includeButtons: true, includeCollar: true });
  // Waist belt without heavy ammo pouches
  leatherWoodMb.addCylinder(0, 0, 0.160, 0.922 * H, 1.008 * H, 18);
  metalMb.addRotatedBox(0.156, 0, 0.028, 0.056, 0, 0.935 * H, 0.996 * H);

  // Arms extended forward with hands washing together over basin (x ~ 0.39, z ~ 0.88 m)
  for (const sy of [-1, +1]) {
    addSculptedArm(groups, pt(lean, sy * 0.188, 1.345), pt(lean + 0.13, sy * 0.17, 1.08), [0.36, sy * 0.042, 0.885], [0.85, -sy * 0.5, -0.15]);
  }
  // Slight sculpted forearm skin roll-up showing bare hands washing
  for (const sy of [-1, +1]) {
    skinMb.addLimb([0.28, sy * 0.095, 0.95], [0.37, sy * 0.036, 0.885], 0.038, 0.033, 10);
  }

  // Bare head tilted slightly forward + short cropped hair
  addSculptedHead(skinMb, pt(lean + 0.01, 0, 1.35), pt(lean + 0.055, 0, 1.57), false);
  addShortHair(leatherWoodMb, lean + 0.055, 0, 1.57 * H, 'z');
  return groups;
}

/**
 * Build detailed multi-material 1938 ČS soldier figure in local coordinates:
 * facing +X, feet at z = 0, bare crown = 1.750 m, vz. 32 helmet top = 1.792 m.
 * @param {string} pose
 * @param {{ includeBunkerHandheld?: boolean }} opts
 */
export function buildSoldierFigureGroups(pose = 'loader', opts = {}) {
  const includeBunkerHandheld = Boolean(opts.includeBunkerHandheld);
  if (pose === 'resting') return buildRestingGroups(includeBunkerHandheld);
  if (pose === 'sitting_wc') return buildSittingWCGroups();
  if (pose === 'washing') return buildWashingGroups();

  const groups = makeCrewGroups();
  const { uniformMb, metalMb, leatherWoodMb, skinMb } = groups;
  const H = 1.042;
  const pt = (lx, ly, lz) => [lx, ly, lz * H];
  const lean = pose === 'gunner' ? 0.042 : (pose === 'periscope' ? 0.015 : 0.018);

  // 1. Boots `střevíce vz. 27`, spiral puttees `ovinky`, flared breeches `kalhoty vz. 30`
  for (const sy of [-1, +1]) {
    const sx = sy < 0 ? -0.03 : +0.03;
    const by = sy * 0.10;
    addBootVz27(leatherWoodMb, uniformMb, sx, by, 0, 1.0);
    const knee = pt(sx + 0.028, by, 0.44);
    uniformMb.addLimb(pt(sx, by, 0.21), knee, 0.060, 0.068, 14);
    uniformMb.addSphere(knee[0], knee[1], knee[2], 0.069, 7, 12);
    // Flared riding-breeches outer thigh contour
    uniformMb.addLimb(knee, pt(-0.01, sy * 0.090, 0.91), 0.072, 0.096, 14);
    uniformMb.addSphere(sx - 0.005, sy * 0.122, 0.67 * H, 0.060, 6, 10);
  }

  // 2. Tunic `blůza vz. 30`
  addTunicVz30(groups, lean, H, { includeButtons: true, includeCollar: true });

  // 3. Full 1938 combat webbing
  addCombatWebbing(groups, lean, H, pose === 'commander');

  // 4. Pose-specific articulated arms (bare cards keep zero handheld props!)
  if (pose === 'gunner') {
    for (const sy of [-1, +1]) {
      addSculptedArm(groups, pt(lean, sy * 0.190, 1.352), pt(lean + 0.10, sy * 0.21, 1.18), pt(lean + 0.198, sy * 0.082, 1.24), [0.9, -sy * 0.2, 0.1]);
    }
  } else if (pose === 'ventilator') {
    addSculptedArm(groups, pt(lean, -0.190, 1.352), pt(lean + 0.12, -0.20, 1.18), pt(lean + 0.24, -0.095, 1.24), [0.9, 0.1, 0.1]);
    addSculptedArm(groups, pt(lean, +0.190, 1.352), pt(lean + 0.04, +0.23, 1.14), pt(lean + 0.12, +0.15, 0.99), [0.7, -0.2, -0.3]);
  } else if (pose === 'periscope') {
    for (const sy of [-1, +1]) {
      addSculptedArm(groups, pt(lean, sy * 0.190, 1.352), pt(lean + 0.11, sy * 0.21, 1.24), pt(lean + 0.19, sy * 0.10, 1.47), [0.85, -sy * 0.3, 0.15]);
    }
  } else if (pose === 'commander') {
    addSculptedArm(groups, pt(lean, -0.190, 1.352), pt(lean + 0.12, -0.21, 1.20), pt(lean + 0.18, -0.07, 1.45), [0.85, 0.2, 0.2]);
    addSculptedArm(groups, pt(lean, +0.190, 1.352), pt(lean + 0.06, +0.22, 1.14), pt(lean + 0.16, +0.12, 1.06), [0.8, -0.3, -0.2]);
    if (includeBunkerHandheld) {
      // Bunker-mode field binoculars raised in right hand
      metalMb.addLimb(pt(lean + 0.15, -0.096, 1.47), pt(lean + 0.23, -0.096, 1.48), 0.022, 0.027, 10);
      metalMb.addLimb(pt(lean + 0.15, -0.044, 1.47), pt(lean + 0.23, -0.044, 1.48), 0.022, 0.027, 10);
      metalMb.addRotatedBox(lean + 0.19, -0.070, 0.032, 0.062, 0, 1.455 * H, 1.485 * H);
    }
  } else {
    // Loader pose
    for (const sy of [-1, +1]) {
      addSculptedArm(groups, pt(lean, sy * 0.190, 1.352), pt(lean + 0.10, sy * 0.20, 1.14), pt(lean + 0.205, sy * 0.11, 1.08), [0.85, -sy * 0.2, -0.05]);
    }
    if (includeBunkerHandheld) {
      // Bunker-mode compact steel ammo box held in both hands
      metalMb.addRotatedBox(lean + 0.225, 0, 0.098, 0.205, 0, 1.018 * H, 1.142 * H);
    }
  }

  // 5. Sculpted head + face + iconic Czechoslovak helmet `přilba vz. 32`
  addSculptedHead(skinMb, pt(lean + 0.01, 0, 1.36), pt(lean + 0.03, 0, 1.59), false);
  addHelmetVz32(metalMb, leatherWoodMb, lean + 0.020, 0, 1.608 * H, pose === 'gunner' ? 0.04 : 0.0);

  return groups;
}

/**
 * Build a merged single-MeshBuilder soldier figure (with bare or bunker handheld defaults).
 */
export function buildSoldierFigure(pose = 'loader', opts = {}) {
  const key = CREW_POSES.includes(pose) ? pose : 'loader';
  const groups = buildSoldierFigureGroups(key, opts);
  const mesh = mergeGroupsToSingle(groups);
  return { pose: key, mesh, groups, verts: mesh.verts, faces: mesh.faces };
}

/**
 * Build paired historical accessory for a soldier pose (in local coordinates, soldier facing +X at origin).
 * Returns `{ pose, accessoryNameCz, groups, soldierOffset: [dx, dy, dz, yaw] }`.
 */
export function buildCrewAccessory(pose = 'loader') {
  const key = CREW_POSES.includes(pose) ? pose : 'loader';
  const groups = makeCrewGroups();
  const { uniformMb, metalMb, leatherWoodMb, ceramicMb } = groups;
  let soldierOffset = [0, 0, 0, 0];

  if (key === 'gunner') {
    // Firing table + steel fortress lafeta + heavy machine gun TK vz. 37 + R410 cover plate
    const zTbl = 0.90;
    const zGun = 1.29;
    // Wooden firing table (in front of gunner at x = 0.42..0.96)
    leatherWoodMb.addRotatedBox(0.69, 0, 0.56, 0.92, 0, zTbl - 0.055, zTbl);
    for (const lx of [0.46, 0.92]) {
      for (const ly of [-0.40, +0.40]) {
        leatherWoodMb.addRotatedBox(lx, ly, 0.068, 0.068, 0, 0, zTbl - 0.045);
      }
    }
    // Lower bracing cross-bar
    leatherWoodMb.addRotatedBox(0.69, -0.40, 0.46, 0.048, 0, 0.24, 0.29);
    leatherWoodMb.addRotatedBox(0.69, +0.40, 0.46, 0.048, 0, 0.24, 0.29);
    // R410 wooden cooling groove floor cover
    leatherWoodMb.addRotatedBox(0.76, 0, 0.16, 0.85, 0, 0, 0.018);
    // Steel fortress lafeta base + elevation column + cradle
    metalMb.addRotatedBox(0.64, 0, 0.36, 0.28, 0, zTbl - 0.006, zTbl + 0.055);
    metalMb.addLimb([0.64, 0, zTbl + 0.04], [0.64, 0, zGun - 0.04], 0.048, 0.038, 12);
    metalMb.addRotatedBox(0.62, 0, 0.22, 0.14, 0, zGun - 0.085, zGun - 0.025);
    // TK vz. 37 heavy machine gun receiver, fluted cooling jacket, barrel, flash hider, spade grips, ammo belt box
    metalMb.addRotatedBox(0.62, 0, 0.52, 0.112, 0, zGun - 0.06, zGun + 0.06);
    metalMb.addLimb([0.84, 0, zGun], [1.26, 0, zGun], 0.042, 0.038, 14); // heavy cooling jacket
    for (const xf of [0.92, 1.00, 1.08, 1.16]) {
      metalMb.addCylinder(xf, 0, 0.044, zGun - 0.044, zGun + 0.044, 12); // jacket ribs
    }
    metalMb.addLimb([1.22, 0, zGun], [1.46, 0, zGun], 0.022, 0.019, 10); // barrel tip
    metalMb.addLimb([1.42, 0, zGun], [1.49, 0, zGun], 0.027, 0.024, 10); // flash hider
    // Twin spade grips meeting gunner's hands
    for (const sy of [-1, +1]) {
      metalMb.addRotatedBox(0.32, sy * 0.082, 0.055, 0.032, 0, zGun - 0.04, zGun + 0.045);
      metalMb.addLimb([0.36, sy * 0.055, zGun], [0.32, sy * 0.082, zGun], 0.016, 0.016, 8);
    }
    // Side-mounted steel ammo belt box
    metalMb.addRotatedBox(0.70, -0.145, 0.24, 0.11, 0, zGun - 0.12, zGun + 0.05);
    // Brass cartridge belt draping from box to receiver
    metalMb.addLimb([0.70, -0.095, zGun + 0.03], [0.70, -0.055, zGun + 0.01], 0.026, 0.022, 8);
  } else if (key === 'loader') {
    // Steel ammo belt box held close + open wooden 7,92 mm ammo crate resting beside loader on floor
    // Steel belt box (`schránka na nábojové pásy`) right at loader's hands
    metalMb.addRotatedBox(0.28, 0, 0.125, 0.25, 0, 1.04, 1.19);
    metalMb.addRotatedBox(0.28, 0, 0.132, 0.26, 0, 1.175, 1.202); // hinged lid rim
    metalMb.addLimb([0.28, -0.06, 1.20], [0.28, +0.06, 1.20], 0.012, 0.012, 8); // top handle
    // Open wooden 7,92 mm ammunition crate on floor (x = 0.28..0.62, y = -0.22..+0.22)
    leatherWoodMb.addRotatedBox(0.48, 0, 0.34, 0.56, 0, 0, 0.035); // bottom
    leatherWoodMb.addRotatedBox(0.325, 0, 0.032, 0.56, 0, 0.02, 0.27); // near wall
    leatherWoodMb.addRotatedBox(0.635, 0, 0.032, 0.56, 0, 0.02, 0.27); // far wall
    leatherWoodMb.addRotatedBox(0.48, -0.265, 0.34, 0.032, 0, 0.02, 0.27); // left wall
    leatherWoodMb.addRotatedBox(0.48, +0.265, 0.34, 0.032, 0, 0.02, 0.27); // right wall
    // Hinged lid propped open at rear edge
    leatherWoodMb.addRotatedBox(0.665, 0, 0.035, 0.56, 0, 0.25, 0.56);
    // Steel corner braces & rope carrying handles
    for (const sy of [-1, +1]) {
      metalMb.addRotatedBox(0.48, sy * 0.284, 0.045, 0.016, 0, 0.16, 0.21);
      metalMb.addCylinder(0.48, sy * 0.296, 0.012, 0.15, 0.21, 8);
    }
    // Rows of brass 7,92 mm cartridge clips/belt boxes neatly packed inside crate
    for (let ix = 0; ix < 2; ix++) {
      for (let iy = 0; iy < 3; iy++) {
        metalMb.addRotatedBox(0.415 + ix * 0.13, -0.15 + iy * 0.15, 0.105, 0.125, 0, 0.030, 0.245);
      }
    }
    // Spare brass cartridge box resting on crate corner
    metalMb.addRotatedBox(0.415, -0.15, 0.088, 0.11, 0.12, 0.24, 0.31);
  } else if (key === 'commander') {
    // Officer map desk + rolled map + brass binoculars vz. 24 + field telephone vz. 35
    const zDesk = 0.88;
    leatherWoodMb.addRotatedBox(0.62, 0.02, 0.58, 0.96, 0, zDesk - 0.05, zDesk);
    for (const lx of [0.38, 0.86]) {
      for (const ly of [-0.40, +0.44]) {
        leatherWoodMb.addRotatedBox(lx, ly, 0.062, 0.062, 0, 0, zDesk - 0.04);
      }
    }
    // Angled map board + map sheet
    leatherWoodMb.addRotatedBox(0.62, -0.06, 0.46, 0.58, 0, zDesk - 0.01, zDesk + 0.035);
    uniformMb.addRotatedBox(0.62, -0.06, 0.40, 0.50, 0, zDesk + 0.030, zDesk + 0.044);
    // Rolled sector map tube
    uniformMb.addLimb([0.74, -0.30, zDesk + 0.058], [0.74, +0.16, zDesk + 0.058], 0.032, 0.032, 12);
    // Field telephone vz. 35 in wooden box + coiled handset
    leatherWoodMb.addRotatedBox(0.56, +0.34, 0.26, 0.18, 0.08, zDesk - 0.005, zDesk + 0.185);
    metalMb.addRotatedBox(0.56, +0.34, 0.24, 0.14, 0.08, zDesk + 0.180, zDesk + 0.202);
    metalMb.addLimb([0.46, +0.34, zDesk + 0.215], [0.66, +0.34, zDesk + 0.215], 0.024, 0.024, 10); // handset
    metalMb.addSphere(0.45, +0.34, zDesk + 0.215, 0.032, 5, 8);
    metalMb.addSphere(0.67, +0.34, zDesk + 0.215, 0.032, 5, 8);
    metalMb.addLimb([0.56, +0.43, zDesk + 0.09], [0.56, +0.48, zDesk + 0.09], 0.010, 0.010, 8); // crank handle
    // Brass binoculars vz. 24 positioned right in commander's raised hand
    metalMb.addLimb([0.19, -0.102, 1.535], [0.275, -0.102, 1.545], 0.024, 0.030, 10);
    metalMb.addLimb([0.19, -0.044, 1.535], [0.275, -0.044, 1.545], 0.024, 0.030, 10);
    metalMb.addRotatedBox(0.23, -0.073, 0.036, 0.068, 0, 1.515, 1.555);
  } else if (key === 'periscope') {
    // Authentic ceiling-hung fortress mirror periscope R246 — NOTHING below lower optical head (z >= 1.46 m)!
    // Lower optical head prism cap + eyepiece housing
    metalMb.addRotatedBox(0.39, 0, 0.14, 0.13, 0, 1.46, 1.50);
    metalMb.addRotatedBox(0.39, 0, 0.15, 0.14, 0, 1.48, 1.66);
    // Rubber eyepiece guard facing observer (-X)
    leatherWoodMb.addLimb([0.33, 0, 1.58], [0.24, 0, 1.58], 0.036, 0.044, 12);
    // Twin rotating handles positioned right at observer's raised hands (y = ±0.105, z = 1.46..1.58)
    for (const sy of [-1, +1]) {
      metalMb.addLimb([0.38, sy * 0.065, 1.52], [0.23, sy * 0.105, 1.52], 0.016, 0.015, 8);
      leatherWoodMb.addLimb([0.23, sy * 0.105, 1.46], [0.23, sy * 0.105, 1.58], 0.022, 0.022, 10);
    }
    // Lower elevation collar + locking knob
    metalMb.addCylinder(0.42, 0, 0.088, 1.64, 1.72, 16);
    metalMb.addLimb([0.42, 0.08, 1.68], [0.42, 0.125, 1.68], 0.014, 0.018, 8);
    // Tall vertical sighting tube (~2× taller above eyepiece up through concrete roof slab!)
    metalMb.addCylinder(0.42, 0, 0.056, 1.64, 2.86, 16);
    // Ceiling underside mounting flange (`stropní průchodka`) + 4 bolt heads
    metalMb.addCylinder(0.42, 0, 0.155, 2.00, 2.05, 18);
    for (let bi = 0; bi < 4; bi++) {
      const ba = (Math.PI / 4) + bi * (Math.PI / 2);
      metalMb.addSphere(0.42 + 0.12 * Math.cos(ba), 0.12 * Math.sin(ba), 2.00, 0.014, 4, 6);
    }
    // Cast-in steel roof-slab sleeve + upper collar ring
    metalMb.addCylinder(0.42, 0, 0.086, 2.04, 2.58, 16);
    metalMb.addCylinder(0.42, 0, 0.125, 2.55, 2.61, 16);
    // Upper optical head collar + armored top mushroom dome (~2.955 m total height)
    metalMb.addCylinder(0.42, 0, 0.066, 2.74, 2.85, 16);
    metalMb.addHemisphere(0.42, 0, 2.84, 0.115, 7, 18);
  } else if (key === 'ventilator') {
    // Authentic manual fortress blower R244 on steel pedestal with snail housing, crank handle, air filter & ducts
    // Steel pedestal base & upright legs
    metalMb.addRotatedBox(0.56, 0, 0.44, 0.50, 0, 0, 0.045);
    for (const lx of [0.40, 0.72]) {
      for (const ly of [-0.19, +0.19]) {
        metalMb.addRotatedBox(lx, ly, 0.048, 0.048, 0, 0.04, 0.88);
      }
    }
    metalMb.addRotatedBox(0.56, 0, 0.40, 0.44, 0, 0.86, 0.92);
    // Snail-shell blower housing (spiral volute cylinder facing +Y/-Y)
    metalMb.addLimb([0.56, -0.14, 1.18], [0.56, +0.14, 1.18], 0.255, 0.255, 22);
    metalMb.addLimb([0.56, -0.18, 1.18], [0.56, +0.18, 1.18], 0.115, 0.115, 14);
    // Gear box & crank handle reaching soldier's hands
    metalMb.addRotatedBox(0.42, -0.12, 0.16, 0.10, 0, 1.10, 1.28);
    metalMb.addLimb([0.36, -0.12, 1.19], [0.27, -0.10, 1.29], 0.018, 0.018, 8);
    leatherWoodMb.addLimb([0.27, -0.10, 1.29], [0.16, -0.10, 1.29], 0.024, 0.024, 10); // wooden crank grip
    // Exhaust vertical elbow duct rising above blower
    metalMb.addRotatedBox(0.56, 0, 0.18, 0.18, 0, 1.38, 1.88);
    metalMb.addCylinder(0.56, 0, 0.115, 1.85, 1.92, 14);
    // Cylindrical chemical air filter drum (`filtr`) beside pedestal
    metalMb.addCylinder(0.58, +0.44, 0.195, 0.04, 1.16, 20);
    metalMb.addCylinder(0.58, +0.44, 0.210, 1.12, 1.18, 20);
    metalMb.addRotatedBox(0.58, +0.44, 0.44, 0.44, 0, 0, 0.045);
    // Connecting elbow pipe from filter drum to blower intake
    metalMb.addLimb([0.58, +0.44, 1.18], [0.58, +0.44, 1.30], 0.072, 0.072, 12);
    metalMb.addLimb([0.58, +0.44, 1.26], [0.56, +0.16, 1.20], 0.072, 0.072, 12);
  } else if (key === 'resting') {
    // Authentic TO barracks steel bed (`palanda`) with wooden slats, mattress, folded olive blanket & pillow
    const zMattBot = 0.42;
    const zMattTop = 0.56;
    const halfL = 1.00;
    const halfW = 0.44;
    // 4 steel corner legs + headboard & footboard bars
    for (const lx of [-halfL, +halfL]) {
      for (const ly of [-halfW, +halfW]) {
        metalMb.addCylinder(lx, ly, 0.028, 0, lx > 0 ? 0.94 : 0.80, 10);
      }
      // Cross rails
      metalMb.addLimb([lx, -halfW, 0.42], [lx, +halfW, 0.42], 0.024, 0.024, 8);
      metalMb.addLimb([lx, -halfW, lx > 0 ? 0.90 : 0.76], [lx, +halfW, lx > 0 ? 0.90 : 0.76], 0.026, 0.026, 8);
      // Vertical bars in headboard / footboard
      for (const ly of [-0.24, 0, +0.24]) {
        metalMb.addLimb([lx, ly, 0.42], [lx, ly, lx > 0 ? 0.90 : 0.76], 0.014, 0.014, 8);
      }
    }
    // Side frame rails
    for (const ly of [-halfW, +halfW]) {
      metalMb.addLimb([-halfL, ly, 0.42], [+halfL, ly, 0.42], 0.026, 0.026, 8);
    }
    // Wooden bed slats
    for (let sx = -0.85; sx <= 0.85 + 1e-4; sx += 0.24) {
      leatherWoodMb.addRotatedBox(sx, 0, 0.14, halfW * 2 - 0.04, 0, zMattBot - 0.015, zMattBot + 0.015);
    }
    // Plush mattress (`matrace`)
    uniformMb.addRotatedBox(0, 0, halfL * 2 - 0.06, halfW * 2 - 0.06, 0, zMattBot, zMattTop);
    // Folded olive wool blanket across foot of bed
    leatherWoodMb.addRotatedBox(-0.62, 0, 0.66, halfW * 2 - 0.04, 0, zMattTop - 0.01, zMattTop + 0.042);
    // Soft pillow at head end (+X)
    ceramicMb.addRotatedBox(0.76, 0, 0.34, 0.56, 0, zMattTop - 0.01, zMattTop + 0.095);
    // Neat pair of taken-off `střevíce vz. 27` boots on floor underneath the bunk (no puttees)
    for (const [bx, by] of [[-0.58, -0.10], [-0.54, +0.11]]) {
      leatherWoodMb.addRotatedBox(bx + 0.042, by, 0.228, 0.098, 0, 0, 0.020);
      leatherWoodMb.addRotatedBox(bx - 0.040, by, 0.074, 0.096, 0, 0, 0.032);
      leatherWoodMb.addRotatedBox(bx + 0.015, by, 0.168, 0.094, 0, 0.016, 0.078);
      leatherWoodMb.addLimb([bx + 0.005, by, 0.068], [bx + 0.105, by, 0.038], 0.050, 0.044, 10);
      leatherWoodMb.addSphere(bx + 0.130, by, 0.034, 0.046, 6, 10);
      leatherWoodMb.addCylinder(bx, by, 0.057, 0.035, 0.118, 12);
      leatherWoodMb.addCylinder(bx, by, 0.061, 0.108, 0.126, 12);
    }
    soldierOffset = [0, 0, zMattTop, 0];
  } else if (key === 'sitting_wc') {
    // Authentic fortress WC unit: ceramic pedestal bowl, flared rim, wooden seat ring, high cistern, flush pipe & pull-chain
    // Ceramic pedestal base & bowl (strictly <= 0.425 m height so seated soldier clears cleanly!)
    ceramicMb.addRotatedBox(-0.04, 0, 0.38, 0.26, 0, 0, 0.045);
    ceramicMb.addFrustum(-0.02, 0, 0.135, 0.175, 0.04, 0.36, 18);
    ceramicMb.addFrustum(0.00, 0, 0.185, 0.200, 0.30, 0.405, 18);
    // Wooden seat ring (`prkénko`) top at z = 0.428 m
    leatherWoodMb.addCylinder(0.01, 0, 0.195, 0.398, 0.428, 18);
    // Rear ceramic connector stub + wall flange plate
    ceramicMb.addRotatedBox(-0.22, 0, 0.20, 0.18, 0, 0.30, 0.415);
    // High wall-mounted flushing cistern (`nádržka`) behind soldier
    ceramicMb.addRotatedBox(-0.34, 0, 0.22, 0.48, 0, 1.50, 1.80);
    ceramicMb.addRotatedBox(-0.34, 0, 0.24, 0.50, 0, 1.78, 1.825);
    // Rear support bracket / backing strip
    metalMb.addRotatedBox(-0.46, 0, 0.035, 0.56, 0, 0, 1.86);
    // Vertical steel flush pipe from cistern to bowl inlet
    metalMb.addCylinder(-0.30, 0, 0.026, 0.36, 1.52, 12);
    metalMb.addLimb([-0.30, 0, 0.38], [-0.14, 0, 0.38], 0.026, 0.026, 10);
    // Side pull-lever arm + pull-chain + wooden handle fused to cistern
    metalMb.addLimb([-0.30, +0.20, 1.56], [-0.26, +0.27, 1.56], 0.010, 0.010, 8);
    metalMb.addLimb([-0.26, +0.27, 1.56], [-0.26, +0.27, 1.18], 0.006, 0.006, 6);
    leatherWoodMb.addCylinder(-0.26, +0.27, 0.018, 1.11, 1.19, 10);
  } else if (key === 'washing') {
    // Authentic fortress washroom trough (`umývárna`): ceramic basin, splashback, steel legs, drain pipe, soap & 2 brass faucets
    const tx = 0.46;
    const zRim = 0.86;
    // Sturdy steel support legs + mounting rail
    for (const ly of [-0.42, +0.42]) {
      metalMb.addRotatedBox(tx + 0.08, ly, 0.048, 0.048, 0, 0, zRim - 0.14);
      metalMb.addRotatedBox(tx + 0.08, ly, 0.14, 0.14, 0, 0, 0.025);
    }
    metalMb.addLimb([tx + 0.08, -0.42, 0.28], [tx + 0.08, +0.42, 0.28], 0.020, 0.020, 8);
    // Ceramic washbasin trough with raised perimeter rim + interior recess wall
    ceramicMb.addRotatedBox(tx, 0, 0.42, 0.96, 0, zRim - 0.18, zRim - 0.10); // trough floor
    ceramicMb.addRotatedBox(tx - 0.18, 0, 0.055, 0.96, 0, zRim - 0.16, zRim); // front lip
    ceramicMb.addRotatedBox(tx + 0.18, 0, 0.055, 0.96, 0, zRim - 0.16, zRim + 0.34); // tall splashback
    ceramicMb.addRotatedBox(tx, -0.455, 0.42, 0.055, 0, zRim - 0.16, zRim); // left rim
    ceramicMb.addRotatedBox(tx, +0.455, 0.42, 0.055, 0, zRim - 0.16, zRim); // right rim
    // Bottom drain fitting + S-trap steel waste pipe to floor
    metalMb.addCylinder(tx, 0, 0.042, zRim - 0.26, zRim - 0.17, 12);
    metalMb.addCylinder(tx, 0, 0.028, 0, zRim - 0.24, 12);
    // Horizontal supply pipe + 2 brass faucets (`kohoutky`)
    metalMb.addLimb([tx + 0.145, -0.40, zRim + 0.19], [tx + 0.145, +0.40, zRim + 0.19], 0.018, 0.018, 10);
    for (const fy of [-0.20, +0.20]) {
      metalMb.addLimb([tx + 0.14, fy, zRim + 0.19], [tx + 0.02, fy, zRim + 0.18], 0.018, 0.015, 10);
      metalMb.addLimb([tx + 0.02, fy, zRim + 0.18], [tx + 0.01, fy, zRim + 0.11], 0.014, 0.013, 8);
      // Cross valve handle
      metalMb.addCylinder(tx + 0.10, fy, 0.012, zRim + 0.19, zRim + 0.25, 8);
      metalMb.addLimb([tx + 0.065, fy, zRim + 0.25], [tx + 0.135, fy, zRim + 0.25], 0.009, 0.009, 8);
      metalMb.addLimb([tx + 0.10, fy - 0.035, zRim + 0.25], [tx + 0.10, fy + 0.035, zRim + 0.25], 0.009, 0.009, 8);
    }
    // Bar of soap resting on trough rim & fused cleanly against splashback
    uniformMb.addRotatedBox(tx + 0.145, 0, 0.065, 0.105, 0.12, zRim - 0.015, zRim + 0.032);
  }

  return {
    pose: key,
    accessoryNameCz: CREW_ACCESSORY_NAMES[key] || CREW_ACCESSORY_NAMES.loader,
    groups,
    mesh: mergeGroupsToSingle(groups),
    soldierOffset,
  };
}

/**
 * Retrieve (and cache) the canonical bunker-mode soldier template (single merged mesh).
 * Keeps legacy bunker handheld props (`loader` box, `commander` binoculars, `resting` pillow) ON.
 */
export function getSoldierTemplate(pose = 'loader') {
  const key = CREW_POSES.includes(pose) ? pose : 'loader';
  let tpl = _templateCache.get(key);
  if (!tpl) {
    const { mesh, groups } = buildSoldierFigure(key, { includeBunkerHandheld: true });
    const matTemplates = [];
    for (const ms of CREW_MAT_SPEC) {
      const mb = groups[ms.field];
      if (mb && mb.faces.length) {
        matTemplates.push({ key: ms.key, color: ms.color, verts: mb.verts, faces: mb.faces });
      }
    }
    tpl = { verts: mesh.verts, faces: mesh.faces, matTemplates };
    _templateCache.set(key, tpl);
  }
  return tpl;
}

/**
 * Instantiate a cached 1938 ČS soldier figure into `crewMb` at (x, y, hFloor) rotated by `facingAngle`.
 * Also records per-material channels in `crewMb._crewMatMbs` for full 5-color 3D rendering.
 */
export function addSoldierFromLibrary(crewMb, x, y, facingAngle, hFloor, pose = 'gunner') {
  const tpl = getSoldierTemplate(pose);
  const c = Math.cos(facingAngle);
  const s = Math.sin(facingAngle);
  const off = crewMb.verts.length;
  for (const [lx, ly, lz] of tpl.verts) {
    crewMb.addVertex(x + lx * c - ly * s, y + lx * s + ly * c, hFloor + lz);
  }
  for (const [i0, i1, i2] of tpl.faces) {
    crewMb.faces.push([i0 + off, i1 + off, i2 + off]);
  }
  if (!crewMb._crewMatMbs) crewMb._crewMatMbs = {};
  for (const mt of tpl.matTemplates || []) {
    let mb = crewMb._crewMatMbs[mt.key];
    if (!mb) { mb = new MeshBuilder(1e-5); crewMb._crewMatMbs[mt.key] = mb; }
    const mOff = mb.verts.length;
    for (const [lx, ly, lz] of mt.verts) {
      mb.addVertex(x + lx * c - ly * s, y + lx * s + ly * c, hFloor + lz);
    }
    for (const [i0, i1, i2] of mt.faces) {
      mb.faces.push([i0 + mOff, i1 + mOff, i2 + mOff]);
    }
  }
}

/**
 * Build a crew submesh entry preserving `key: 'crew'` and single merged `positionsMm`
 * (for per-soldier STL ZIP export & QA compatibility) while attaching multi-color `renderSubmeshes`
 * for 3D viewer rendering matching the `"ČS posádka 1938"` showcase cards.
 */
export function makeCrewSubmesh(crewMb, mmPerM, fallbackColor = 0x556b45) {
  const renderSubmeshes = [];
  if (crewMb && crewMb._crewMatMbs) {
    for (const ms of CREW_MAT_SPEC) {
      const mb = crewMb._crewMatMbs[ms.key];
      if (mb && mb.faces.length) {
        renderSubmeshes.push({
          key: ms.key,
          color: ms.color,
          positionsMm: mb.toPositionArray(mmPerM),
        });
      }
    }
  }
  return {
    key: 'crew',
    color: fallbackColor,
    positionsMm: crewMb.toPositionArray(mmPerM),
    ...(renderSubmeshes.length ? { renderSubmeshes } : {}),
  };
}

// Keep unused ensureCCW import tree-shake safe without lint complaints
void ensureCCW;
