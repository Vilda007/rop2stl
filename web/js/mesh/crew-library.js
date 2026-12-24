// crew-library.js — Cached, 100% watertight, printable 1938 ČS soldier figure library.
// Every pose is built once in local coordinates (origin at feet, facing +X) and cached.
// All joints (ankles, knees, hips/waist, shoulders, elbows, wrists, collar/neck/head/helmet)
// overlap generously so there are ZERO floating gaps when 3D printed.

import { MeshBuilder } from '../geometry/polygon-ops.js?v=LATEST';

const _templateCache = new Map();

/**
 * Build a resting (sleeping/off-duty) 1938 ČS soldier lying supine on a bunk bed.
 * Local coordinates: lying along +X (feet near x = -0.82, head on pillow near x = +0.76),
 * back resting on mattress at z = 0, bare head without helmet, arms folded/resting at sides.
 * Every joint overlaps generously -> 100% watertight 2-manifold, zero floating parts.
 */
function buildRestingSoldierTemplate() {
  const mb = new MeshBuilder(1e-5);

  // Small pillow under head (resting on bunk mattress z = 0)
  mb.addRotatedBox(0.73, 0, 0.26, 0.34, 0, 0.00, 0.065);

  // 1. Legs (lying supine from pelvis at x = -0.02 toward feet at x = -0.82)
  for (const sy of [-1, +1]) {
    const by = sy * 0.095;
    const hip = [-0.02, sy * 0.088, 0.095];
    const knee = [-0.44, by, 0.088];
    const ankle = [-0.79, by, 0.065];
    // Thigh -> knee sphere -> shin -> ankle -> foot pointing up
    mb.addLimb(hip, knee, 0.086, 0.066, 12);
    mb.addSphere(knee[0], knee[1], knee[2], 0.067, 6, 10);
    mb.addLimb(knee, ankle, 0.064, 0.052, 12);
    mb.addSphere(ankle[0], ankle[1], ankle[2], 0.052, 6, 10);
    // Boot/foot resting heel-down, toes pointing upward (+Z)
    mb.addRotatedBox(-0.81, by, 0.092, 0.092, 0, 0.004, 0.215);
    mb.addSphere(-0.81, by, 0.215, 0.044, 5, 10);
  }

  // 2. Pelvis & waist (overlapping thighs & torso)
  mb.addLimb([-0.10, 0, 0.095], [0.12, 0, 0.105], 0.165, 0.145, 16);
  mb.addRotatedBox(0.01, 0, 0.22, 0.30, 0, 0.005, 0.155);

  // 3. Torso & chest (overlapping pelvis at x = 0.06 to shoulders at x = 0.50)
  mb.addLimb([0.05, 0, 0.105], [0.51, 0, 0.115], 0.142, 0.166, 16);
  // Broad shoulder girdle
  mb.addLimb([0.48, -0.185, 0.110], [0.48, +0.185, 0.110], 0.072, 0.072, 12);
  // Standing tunic collar (stojáček)
  mb.addLimb([0.48, 0, 0.115], [0.59, 0, 0.125], 0.076, 0.068, 14);

  // 4. Arms resting comfortably at sides / hands on abdomen
  const addArm = (sh, el, hd) => {
    mb.addSphere(sh[0], sh[1], sh[2], 0.064, 6, 10);
    mb.addLimb(sh, el, 0.056, 0.048, 10);
    mb.addSphere(el[0], el[1], el[2], 0.050, 6, 10);
    mb.addLimb(el, hd, 0.046, 0.038, 10);
    mb.addSphere(hd[0], hd[1], hd[2], 0.040, 6, 10);
  };
  addArm([0.48, -0.185, 0.110], [0.24, -0.215, 0.085], [0.08, -0.09, 0.195]);
  addArm([0.48, +0.185, 0.110], [0.24, +0.215, 0.085], [0.06, +0.09, 0.195]);

  // 5. Neck + bare head resting on pillow (no helmet while sleeping!)
  mb.addLimb([0.52, 0, 0.118], [0.68, 0, 0.135], 0.060, 0.052, 12);
  mb.addSphere(0.73, 0, 0.145, 0.094, 8, 14);
  // Chin & nose facing upward (+Z)
  mb.addSphere(0.685, 0, 0.185, 0.046, 6, 10);
  mb.addSphere(0.725, 0, 0.232, 0.022, 5, 8);

  // Shift entire resting figure so lowest back/buttocks surface sits cleanly on z = 0 (mattress top)
  let minZ = Infinity;
  for (const v of mb.verts) if (v[2] < minZ) minZ = v[2];
  if (Number.isFinite(minZ) && Math.abs(minZ) > 1e-4) {
    for (const v of mb.verts) v[2] -= minZ;
  }

  return { verts: mb.verts, faces: mb.faces };
}

/**
 * Build a seated 1938 ČS soldier using the latrine (WC).
 * Pelvis sits cleanly at z >= 0.435 m above the 0.425 m WC rim, boots flat at z = 0 (x ~ 0.36 m).
 */
function buildSittingWCTemplate() {
  const mb = new MeshBuilder(1e-5);
  // 1. Legs (thighs forward from hip x=0.04 to knee x=0.35, shins straight down to boots at z=0)
  for (const sy of [-1, +1]) {
    const by = sy * 0.105;
    const hip = [0.02, sy * 0.095, 0.535];
    const knee = [0.34, by, 0.515];
    const ankle = [0.35, by, 0.055];
    mb.addSphere(hip[0], hip[1], hip[2], 0.072, 6, 10);
    mb.addLimb(hip, knee, 0.084, 0.066, 12);
    mb.addSphere(knee[0], knee[1], knee[2], 0.066, 6, 10);
    mb.addLimb(knee, ankle, 0.062, 0.050, 12);
    mb.addCylinder(ankle[0], by, 0.056, 0.042, 0.18, 12);
    // Flat boot on floor (z = -0.004..0.068)
    mb.addRotatedBox(ankle[0] + 0.045, by, 0.21, 0.096, 0, -0.004, 0.068);
    mb.addSphere(ankle[0] + 0.135, by, 0.032, 0.044, 5, 10);
  }
  // 2. Seated pelvis (strictly z >= 0.435 m to sit cleanly on top of 0.425 m WC seat!)
  mb.addFrustum(0.00, 0, 0.185, 0.155, 0.435, 0.67, 16);
  mb.addCylinder(0.02, 0, 0.160, 0.62, 0.72, 16);
  // 3. Torso upright / slightly leaned forward + collar
  mb.addLimb([0.01, 0, 0.66], [0.08, 0, 1.13], 0.145, 0.168, 16);
  mb.addLimb([0.08, -0.185, 1.09], [0.08, +0.185, 1.09], 0.072, 0.072, 12);
  mb.addCylinder(0.09, 0, 0.076, 1.08, 1.21, 14);
  // 4. Arms resting forward on knees
  const addArm = (sh, el, hd) => {
    mb.addSphere(sh[0], sh[1], sh[2], 0.064, 6, 10);
    mb.addLimb(sh, el, 0.056, 0.048, 10);
    mb.addSphere(el[0], el[1], el[2], 0.050, 6, 10);
    mb.addLimb(el, hd, 0.046, 0.038, 10);
    mb.addSphere(hd[0], hd[1], hd[2], 0.040, 6, 10);
  };
  for (const sy of [-1, +1]) {
    addArm([0.08, sy * 0.185, 1.09], [0.19, sy * 0.195, 0.85], [0.30, sy * 0.11, 0.56]);
  }
  // 5. Neck + bare head (no helmet on WC!)
  mb.addLimb([0.09, 0, 1.16], [0.10, 0, 1.29], 0.060, 0.052, 12);
  mb.addSphere(0.11, 0, 1.335, 0.094, 8, 14);
  mb.addSphere(0.155, 0, 1.29, 0.048, 6, 10);
  mb.addSphere(0.195, 0, 1.33, 0.022, 5, 8);
  return { verts: mb.verts, faces: mb.faces };
}

/**
 * Build a standing 1938 ČS soldier washing hands at the washroom trough (umývárna).
 * Feet at (0,0), hands extended forward over washbasin at x ~ 0.40 m, z ~ 0.88 m.
 */
function buildWashingSoldierTemplate() {
  const mb = new MeshBuilder(1e-5);
  const H = 1.042;
  const pt = (lx, ly, lz) => [lx, ly, lz * H];
  const lean = 0.075;
  for (const sy of [-1, +1]) {
    const sx = sy < 0 ? -0.025 : +0.025;
    const by = sy * 0.10;
    mb.addRotatedBox(sx + 0.04, by, 0.225, 0.098, 0, -0.004, 0.068 * H);
    mb.addRotatedBox(sx - 0.035, by, 0.075, 0.094, 0, -0.004, 0.080 * H);
    mb.addSphere(sx + 0.135, by, 0.032 * H, 0.046, 5, 10);
    mb.addCylinder(sx, by, 0.058, 0.045 * H, 0.22 * H, 12);
    const knee = pt(sx + 0.02, by, 0.44);
    mb.addLimb(pt(sx, by, 0.05), knee, 0.056, 0.065, 12);
    mb.addSphere(knee[0], knee[1], knee[2], 0.067, 6, 10);
    mb.addLimb(knee, pt(0, sy * 0.088, 0.91), 0.066, 0.088, 12);
  }
  mb.addFrustum(0, 0, 0.184, 0.150, 0.72 * H, 1.01 * H, 16);
  mb.addCylinder(0.01, 0, 0.156, 0.92 * H, 1.01 * H, 16);
  mb.addLimb(pt(0, 0, 0.91), pt(lean, 0, 1.38), 0.144, 0.172, 16);
  mb.addLimb(pt(lean, -0.185, 1.34), pt(lean, +0.185, 1.34), 0.074, 0.074, 12);
  mb.addCylinder(lean + 0.01, 0, 0.078, 1.33 * H, 1.46 * H, 14);
  const addArm = (sh, el, hd) => {
    mb.addSphere(sh[0], sh[1], sh[2], 0.065, 6, 10);
    mb.addLimb(sh, el, 0.057, 0.048, 10);
    mb.addSphere(el[0], el[1], el[2], 0.051, 6, 10);
    mb.addLimb(el, hd, 0.046, 0.038, 10);
    mb.addSphere(hd[0], hd[1], hd[2], 0.042, 6, 10);
  };
  // Both hands together over washbasin (z ~ 0.88 m, x ~ 0.40 m)
  for (const sy of [-1, +1]) {
    addArm(pt(lean, sy * 0.185, 1.34), pt(lean + 0.13, sy * 0.17, 1.08), [0.39, sy * 0.032, 0.88]);
  }
  // Bare head tilted slightly toward basin
  mb.addLimb(pt(lean + 0.01, 0, 1.35), pt(lean + 0.04, 0, 1.53), 0.062, 0.054, 12);
  mb.addSphere(lean + 0.055, 0, 1.57 * H, 0.094, 8, 14);
  mb.addSphere(lean + 0.10, 0, 1.525 * H, 0.048, 6, 10);
  mb.addSphere(lean + 0.145, 0, 1.565 * H, 0.022, 5, 8);
  return { verts: mb.verts, faces: mb.faces };
}

/**
 * Build a canonical 1938 ČS soldier template in local coordinates:
 * facing +X, feet at z = 0, bare head crown = 1.750 m, vz. 32 helmet top = 1.792 m.
 */
function buildSoldierTemplate(pose = 'loader') {
  if (pose === 'resting') return buildRestingSoldierTemplate();
  if (pose === 'sitting_wc') return buildSittingWCTemplate();
  if (pose === 'washing') return buildWashingSoldierTemplate();
  const mb = new MeshBuilder(1e-5);
  const H = 1.042;
  const pt = (lx, ly, lz) => [lx, ly, lz * H];
  const lean = pose === 'gunner' ? 0.04 : (pose === 'periscope' ? 0.01 : 0.015);

  // 1. Boots, puttees (ovinky), calves, knees & thighs (extending deep into pelvis)
  for (const sy of [-1, +1]) {
    const sx = sy < 0 ? -0.03 : +0.03;
    const by = sy * 0.10;
    // Flat-soled boot + heel + rounded toe cap
    mb.addRotatedBox(sx + 0.04, by, 0.225, 0.098, 0, -0.004, 0.068 * H);
    mb.addRotatedBox(sx - 0.035, by, 0.075, 0.094, 0, -0.004, 0.080 * H);
    mb.addSphere(sx + 0.135, by, 0.032 * H, 0.046, 5, 10);
    // Ankle & puttee wrap (ovinka) overlapping boot & shin
    mb.addCylinder(sx, by, 0.058, 0.045 * H, 0.22 * H, 12);
    // Shin -> knee sphere -> shaped thigh (reaches z=0.91 inside pelvis!)
    const knee = pt(sx + 0.028, by, 0.44);
    mb.addLimb(pt(sx, by, 0.05), knee, 0.056, 0.065, 12);
    mb.addSphere(knee[0], knee[1], knee[2], 0.067, 6, 10);
    mb.addLimb(knee, pt(-0.01, sy * 0.088, 0.91), 0.066, 0.088, 12);
  }

  // 2. Pelvis & tunic skirt (blůza vz. 21/30) — generous overlap with thighs & torso
  mb.addFrustum(-0.01, 0, 0.186, 0.150, 0.72 * H, 1.01 * H, 16);

  // 3. Waist belt (opasek) + buckle + twin cartridge pouches (sumky vz. 24) + gas-mask + breadbag + bayonet
  mb.addCylinder(0, 0, 0.158, 0.925 * H, 1.015 * H, 16);
  // Belt buckle front
  mb.addRotatedBox(0.152, 0, 0.032, 0.058, 0, 0.942 * H, 1.004 * H);
  // Twin front leather cartridge pouches (sumky vz. 24)
  mb.addRotatedBox(0.136, -0.09, 0.058, 0.086, 0, 0.905 * H, 1.032 * H);
  mb.addRotatedBox(0.136, +0.09, 0.058, 0.086, 0, 0.905 * H, 1.032 * H);
  // Gas-mask cylindrical canister (plechovka plynové masky) on left rear hip
  mb.addLimb(pt(-0.11, -0.135, 0.79), pt(-0.145, -0.145, 0.99), 0.050, 0.050, 12);
  // Breadbag (chlebník) on right rear hip
  mb.addRotatedBox(-0.125, +0.105, 0.082, 0.132, 0, 0.785 * H, 0.945 * H);
  // Bayonet scabbard (bodák) on left hip
  mb.addLimb(pt(-0.05, -0.155, 0.66), pt(-0.09, -0.150, 0.95), 0.018, 0.020, 8);

  // 4. Sculpted torso (starts at 0.91 -> 10 cm overlap with pelvis!) + chest pockets + shoulders + collar
  mb.addLimb(pt(0, 0, 0.91), pt(lean, 0, 1.395), 0.144, 0.174, 16);
  // Broad sculpted shoulder girdle
  mb.addLimb(pt(lean, -0.185, 1.355), pt(lean, +0.185, 1.355), 0.074, 0.074, 12);
  // Breast pockets with flaps
  mb.addRotatedBox(lean + 0.134, -0.075, 0.032, 0.076, 0, 1.18 * H, 1.285 * H);
  mb.addRotatedBox(lean + 0.134, +0.075, 0.032, 0.076, 0, 1.18 * H, 1.285 * H);
  // Shoulder straps (nárameníky)
  mb.addLimb(pt(lean, -0.085, 1.415), pt(lean, -0.185, 1.395), 0.024, 0.024, 8);
  mb.addLimb(pt(lean, +0.085, 1.415), pt(lean, +0.185, 1.395), 0.024, 0.024, 8);
  // Standing tunic collar (stojáček) overlapping deep into torso (1.34 < 1.395)
  mb.addCylinder(lean + 0.01, 0, 0.078, 1.34 * H, 1.47 * H, 14);

  // 5. Continuous articulated arms (overlapping shoulder, elbow & wrist spheres -> ZERO gaps!)
  const addArm = (sh, el, hd) => {
    mb.addSphere(sh[0], sh[1], sh[2], 0.066, 6, 10);
    mb.addLimb(sh, el, 0.058, 0.049, 10);
    mb.addSphere(el[0], el[1], el[2], 0.052, 6, 10);
    mb.addLimb(el, hd, 0.047, 0.038, 10);
    mb.addSphere(hd[0], hd[1], hd[2], 0.041, 6, 10);
  };

  if (pose === 'gunner') {
    for (const sy of [-1, +1]) {
      addArm(pt(lean, sy * 0.185, 1.355), pt(lean + 0.12, sy * 0.21, 1.18), pt(lean + 0.24, sy * 0.08, 1.24));
    }
  } else if (pose === 'ventilator') {
    addArm(pt(lean, -0.185, 1.355), pt(lean + 0.12, -0.20, 1.18), pt(lean + 0.25, -0.10, 1.26));
    addArm(pt(lean, +0.185, 1.355), pt(lean + 0.02, +0.23, 1.14), pt(lean + 0.10, +0.15, 0.98));
  } else if (pose === 'periscope') {
    // Periscope observer: both hands raised holding periscope handles at eye level
    for (const sy of [-1, +1]) {
      addArm(pt(lean, sy * 0.185, 1.355), pt(lean + 0.11, sy * 0.21, 1.24), pt(lean + 0.20, sy * 0.10, 1.47));
    }
  } else if (pose === 'commander') {
    addArm(pt(lean, -0.185, 1.355), pt(lean + 0.12, -0.21, 1.20), pt(lean + 0.18, -0.07, 1.46));
    addArm(pt(lean, +0.185, 1.355), pt(lean + 0.06, +0.22, 1.14), pt(lean + 0.16, +0.12, 1.06));
    // Field binoculars (dalekohled) in raised right hand
    mb.addLimb(pt(lean + 0.16, -0.095, 1.48), pt(lean + 0.23, -0.095, 1.49), 0.022, 0.026, 8);
    mb.addLimb(pt(lean + 0.16, -0.045, 1.48), pt(lean + 0.23, -0.045, 1.49), 0.022, 0.026, 8);
  } else {
    // Loader holding compact ammo box (schránka na náboje)
    for (const sy of [-1, +1]) {
      addArm(pt(lean, sy * 0.185, 1.355), pt(lean + 0.10, sy * 0.20, 1.14), pt(lean + 0.21, sy * 0.11, 1.08));
    }
    mb.addRotatedBox(lean + 0.22, 0, 0.095, 0.20, 0, 1.02 * H, 1.14 * H);
  }

  // 6. Neck (overlaps deep into torso/collar AND head!) + sculpted face + Czech Přilba vz. 32
  mb.addLimb(pt(lean + 0.01, 0, 1.36), pt(lean + 0.025, 0, 1.545), 0.062, 0.054, 12);
  const headC = pt(lean + 0.03, 0, 1.59); // crown = 1.750 m
  mb.addSphere(headC[0], headC[1], headC[2], 0.094, 8, 14);
  // Jaw/chin + nose bridge + ears
  const chin = pt(lean + 0.074, 0, 1.545);
  mb.addSphere(chin[0], chin[1], chin[2], 0.049, 6, 10);
  const nose = pt(lean + 0.118, 0, 1.585);
  mb.addSphere(nose[0], nose[1], nose[2], 0.022, 5, 8);
  // Iconic Czech vz. 32 helmet: smooth rounded dome + flared continuous rim (hříbek), top = 1.792 m
  const helmC = pt(lean + 0.02, 0, 1.605);
  mb.addHemisphere(helmC[0], helmC[1], helmC[2], 0.122, 8, 18);
  mb.addFrustum(helmC[0], helmC[1], 0.144, 0.122, helmC[2] - 0.040, helmC[2] + 0.008, 18);

  return { verts: mb.verts, faces: mb.faces };
}

/**
 * Retrieve (and cache) the canonical template for a soldier pose.
 */
export function getSoldierTemplate(pose = 'loader') {
  const key = (
    pose === 'gunner' || pose === 'ventilator' || pose === 'commander' ||
    pose === 'loader' || pose === 'periscope' || pose === 'resting' ||
    pose === 'sitting_wc' || pose === 'washing'
  ) ? pose : 'loader';
  let tpl = _templateCache.get(key);
  if (!tpl) {
    tpl = buildSoldierTemplate(key);
    _templateCache.set(key, tpl);
  }
  return tpl;
}

/**
 * Instantiate a cached 1938 ČS soldier figure into `crewMb` at (x, y, hFloor) rotated by `facingAngle`.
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
}
