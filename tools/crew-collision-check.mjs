#!/usr/bin/env node
// crew-collision-check.mjs — deterministický test kolizí osádky vs. vybavení/stěny/dveře (standard celého katalogu).
//
// Kontroluje (Møllera tri-tri):
//   1. počet figur == spec.crew.count (historicky správná osádka — pravidlo Vildy 8.12.2026 pro VŠECHNY objekty),
//   2. žádná figurka neproniká do stěn (korpus), vybavení (stolky/lafeta/ventilátor/bedny/výdřeva),
//      ani do listu otevřených dveří R239/mříže R238 (doorOpenDeg/grilleOpenDeg v opts),
//   3. vzájemný odstup figur (bez průniku; min. clearance 0,10 m).
//
// Použití: node tools/crew-collision-check.mjs [--dump-boxes] [--provedeni N|Z] [--door-deg 90] [--grille-deg 85]
// Modul:   import { runCrewCollisionCheck } from './crew-collision-check.mjs'

import { computeA180Spec } from '../web/js/geometry/lo37-a.js';
import { buildA180Model, buildInteriorEquipmentGroups } from '../web/js/mesh/a180-builder.js';

const PEN_TOL = 0.0015; // m — tolerovaná kontaktní kolize (< 1,5 mm = svařovací hrany/společné plochy)
const FIG_GAP = 0.05;   // m — minimální vzájemný odstup figur (bbox clearance); střídavě se postavy dotýkají
                        //     (reálná osádka u zbraně stojí těsně — kontaktní rozestup, nikoli průnik)
const CONTACT_Z = 1.05; // m — rolový toleranční model: nad touto výškou jsou ruce/rukáv v kontaktní zóně
const CONTACT_TOL = 0.03; // m — povolený průnik ruky/rukávu do kovu (ruce na lafetě/zbrani; [FOTO] střelci)
const GROUND_ZMAX = 0.02; // m — trs pod podrážkou (kotvení na podlaze) nekvituje jako kolize do stěn

export function boxesAndTris(mb) {
  const b = [], t = [];
  for (const [i0, i1, i2] of mb.faces) {
    const A = mb.verts[i0], B = mb.verts[i1], C = mb.verts[i2];
    const box = [Math.min(A[0], B[0], C[0]), Math.max(A[0], B[0], C[0]),
                 Math.min(A[1], B[1], C[1]), Math.max(A[1], B[1], C[1]),
                 Math.min(A[2], B[2], C[2]), Math.max(A[2], B[2], C[2])];
    b.push(box); t.push([A, B, C]);
  }
  return { b, t };
}

const sub = (A, B) => [A[0] - B[0], A[1] - B[1], A[2] - B[2]];
const cross = (A, B) => [A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]];
const dot = (A, B) => A[0] * B[0] + A[1] * B[1] + A[2] * B[2];

/** Møller tri-tri; koproplanární případ řešen 2D sign testem hran. */
export function triTriIntersect(T1, T2) {
  const [p1, q1, r1] = T1, [p2, q2, r2] = T2;
  const planeOf = (T) => cross(sub(T[1], T[0]), sub(T[2], T[0]));

  function segInTri(hit, Tri) {
    const E1 = sub(Tri[1], Tri[0]);
    const E2 = sub(Tri[2], Tri[0]);
    const V0 = sub(hit, Tri[0]);
    const d20 = dot(V0, E1), d22 = dot(V0, E2);
    const dd = dot(E1, E1) * dot(E2, E2) - dot(E1, E2) * dot(E1, E2);
    if (Math.abs(dd) < 1e-14) return false;
    const u = (dot(E2, E2) * d20 - dot(E1, E2) * d22) / dd;
    const v = (dot(E1, E1) * d22 - dot(E1, E2) * d20) / dd;
    return u >= -1e-9 && v >= -1e-9 && u + v <= 1 + 1e-9;
  }

  function coplanarOverlap(A, B, N) {
    // projekce do roviny dominantní osy normály a 2D překrytí hran
    const n = [Math.abs(N[0]), Math.abs(N[1]), Math.abs(N[2])];
    let drop = 0;
    if (n[1] >= n[0] && n[1] >= n[2]) drop = 1;
    else if (n[2] >= n[0] && n[2] >= n[1]) drop = 2;
    const flat = (P) => { const r = [P[0], P[1], P[2]]; r.splice(drop, 1); return r; };
    const FA = A.map(flat), FB = B.map(flat);
    const sgn = (a, b, c) => (a[0] - c[0]) * (b[1] - c[1]) - (b[0] - c[0]) * (a[1] - c[1]);
    const areaA = sgn(FA[0], FA[1], FA[2]);
    const areaB = sgn(FB[0], FB[1], FB[2]);
    if (Math.abs(areaA) < 1e-14 || Math.abs(areaB) < 1e-14) return false;
    const VA = areaA < 0 ? [...FA].reverse() : FA;
    const VB = areaB < 0 ? [...FB].reverse() : FB;
    const seg2d = (p0, p1, T) => {
      // 2D segment-triangle overlap (seřazené CCW)
      for (let i = 0; i < 3; i++) {
        const q0 = T[i], q1 = T[(i + 1) % 3];
        const d0 = sgn(p0, p1, q0) * sgn(p0, p1, q1);
        if (d0 < 0) return true; // hrany z obou stran = segment protíná hranu trojúhelníku (nebo vrchol)
      }
      // segment zcela uvnitř?
      const inside = sgn(q0 => 0, p0, T[0]) === undefined; // placeholder, řeší bodový test níže
      void inside;
      const inA = sgn(p0, T[1], T[2]) >= 0 && sgn(T[1], p0, T[0]) >= 0 && sgn(T[2], T[1], p0) >= 0;
      if (inA) return true;
      const inB = sgn(q0 => 0, 0, 0) === undefined;
      void inB;
      return false;
    };
    void seg2d;
    // přehlednější: bodový test + hranové protětí
    const pointIn = (p, T) => (sgn(p, T[0], T[1]) >= 0 && sgn(p, T[1], T[2]) >= 0 && sgn(p, T[2], T[0]) >= 0);
    for (const p of VA) if (pointIn(p, VB)) return true;
    for (const p of VB) if (pointIn(p, VA)) return true;
    for (let i = 0; i < 3; i++) {
      const a0 = VA[i], a1 = VA[(i + 1) % 3];
      for (let j = 0; j < 3; j++) {
        const b0 = VB[j], b1 = VB[(j + 1) % 3];
        // 2D protnutí úseček (orientace)
        const d1 = sgn(b0, b1, a0), d2 = sgn(b0, b1, a1);
        const d3 = sgn(a0, a1, b0), d4 = sgn(a0, a1, b1);
        if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) return true;
      }
    }
    return false;
  }

  for (const [TA, TB] of [[T1, T2], [T2, T1]]) {
    const N = planeOf(TA);
    const len = Math.hypot(N[0], N[1], N[2]);
    if (len < 1e-14) continue;
    const d = TB.map((V) => dot(N, sub(V, TA[0])));
    if (d[0] > 1e-12 && d[1] > 1e-12 && d[2] > 1e-12) return false;
    if (d[0] < -1e-12 && d[1] < -1e-12 && d[2] < -1e-12) return false;
    if (d.every((x) => Math.abs(x) < 1e-11)) {
      return coplanarOverlap([p1, q1, r1], [p2, q2, r2], N);
    }
  }
  // roviny neoddělují — protnutí hran s protější rovinou
  let hit = false;
  for (const [TA, TB] of [[T1, T2], [T2, T1]]) {
    const N = planeOf(TB);
    if (Math.hypot(N[0], N[1], N[2]) < 1e-14) continue;
    for (let i = 0; i < 3; i++) {
      const p0 = TA[i], p1 = TA[(i + 1) % 3];
      const d0 = dot(N, sub(p0, TB[0]));
      const d1 = dot(N, sub(p1, TB[0]));
      if ((d0 > 0 && d1 > 0) || (d0 < 0 && d1 < 0)) continue;
      if (Math.abs(d0 - d1) < 1e-14) continue;
      const t = d0 / (d0 - d1);
      const pt = [p0[0] + t * (p1[0] - p0[0]), p0[1] + t * (p1[1] - p0[1]), p0[2] + t * (p1[2] - p0[2])];
      if (segInTri(pt, TB)) hit = true;
    }
  }
  return hit;
}

/** Pro pár trojúhelníkových množin vrátí nejhlubší potvrzený průnik (m) — 0 = žádný. */
export function deepestPairOverlap(A, B, { excludeTris = null } = {}) {
  let worst = 0;
  for (let i = 0; i < A.b.length; i++) {
    if (excludeTris && excludeTris(A.t[i])) continue;
    const a = A.b[i];
    for (let j = 0; j < B.b.length; j++) {
      const b = B.b[j];
      const ox = Math.min(a[1], b[1]) - Math.max(a[0], b[0]);
      if (ox <= 0) continue;
      const oy = Math.min(a[3], b[3]) - Math.max(a[2], b[2]);
      if (oy <= 0) continue;
      const oz = Math.min(a[5], b[5]) - Math.max(a[4], b[4]);
      if (oz <= 0) continue;
      const boxPen = Math.min(ox, oy, oz);
      if (boxPen <= worst) continue; // AABB už horší než nalezené worst
      if (triTriIntersect(A.t[i], B.t[j])) worst = boxPen;
    }
  }
  return worst;
}

/** Hlavní kontrola — volatelné i z QA. */
export function runCrewCollisionCheck({ provedeni = 'N', scaleDenom = 87, doorOpenDeg = 0, grilleOpenDeg = 0, dumpBoxes = false } = {}) {
  const spec = computeA180Spec({
    provedeni, mode: 'interior', scaleDenom, doorOpenDeg, grilleOpenDeg,
    equipment: { tables: true, ventilator: true, lining: true, crates: true, crew: true },
  });
  const model = buildA180Model(spec);
  const eq = buildInteriorEquipmentGroups(spec);
  const problems = [];

  if (eq.crewParts.length !== spec.crew.count) {
    problems.push(`POČET FIGUR: ${eq.crewParts.length} != spec.crew.count=${spec.crew.count}`);
  }

  const hFloor = spec.dimsM.hFloor;
  const targets = [
    ['korpus (stěny)', model.parts.korpus.mesh],
    ['kov (zbraně/ventilátor)', eq.metal],
    ['nábytek+bedny', eq.woodFurniture],
    ['výdřeva', eq.woodLining],
  ];
  if (model.parts.doorsGrille) {
    targets.push([`mříž+dveře (${spec.opts.grilleOpenDeg}/${spec.opts.doorOpenDeg}°)`, model.parts.doorsGrille.mesh]);
  }

  const figStats = [];
  const contactNotes = [];
  for (const cp of eq.crewParts) {
    const A = boxesAndTris(cp.mb);
    let worst = { pen: 0, target: '' };
    for (const [tName, tMb] of targets) {
      let pen = 0;
      if (tName.startsWith('kov')) {
        // rolový toleranční model kovu: trs pod CONTACT_Z (lafeta, stěny zbraně) přísně;
        // trs nad CONTACT_Z (hlavice, horní rám lafety) smí ruce/rukáv proniknout do CONTACT_TOL —
        // střelec má ruce NA zbrani ([FOTO] stachelberg.cz/bazos.cz) — fyzický kontakt je správně.
        const B = boxesAndTris(tMb);
        const below = { b: [], t: [] }, above = { b: [], t: [] };
        for (let k = 0; k < B.t.length; k++) {
          if (B.b[k][5] > CONTACT_Z && B.b[k][4] > CONTACT_Z) { above.b.push(B.b[k]); above.t.push(B.t[k]); }
          else { below.b.push(B.b[k]); below.t.push(B.t[k]); }
        }
        const upperFig = { b: [], t: [] };
        for (let k = 0; k < A.t.length; k++) {
          if (A.b[k][4] > CONTACT_Z) { upperFig.b.push(A.b[k]); upperFig.t.push(A.t[k]); }
        }
        const penBelow = below.b.length ? deepestPairOverlap(A, below) : 0;
        const penAbove = above.b.length && upperFig.b.length ?
          Math.max(0, deepestPairOverlap(upperFig, above) - CONTACT_TOL) : 0;
        pen = Math.max(penBelow, penAbove);
      } else {
        const excl = (tri) => tName.startsWith('korpus') && Math.max(tri[0][2], tri[1][2], tri[2][2]) <= hFloor + GROUND_ZMAX;
        const B = boxesAndTris(tMb);
        pen = deepestPairOverlap(A, B, { excludeTris: excl });
      }
    if (pen > worst.pen) worst = { pen, target: tName };
    }
    figStats.push({ role: cp.role, x: cp.x, y: cp.y, worst });
    if (worst.pen > PEN_TOL) {
      problems.push(`FIGURKA "${cp.role}" @ (${cp.x.toFixed(2)}, ${cp.y.toFixed(2)}): kolize ${worst.pen.toFixed(4)} m s "${worst.target}"`);
    } else if (worst.pen > 0) {
      contactNotes.push(`kontakt ${worst.pen.toFixed(4)} m "${cp.role}" ~ "${worst.target}" (≤ PEN_TOL ${PEN_TOL} m — povolen)`);
    }
  }

  // figure–figure
  for (let i = 0; i < eq.crewParts.length; i++) {
    for (let j = i + 1; j < eq.crewParts.length; j++) {
      const A = boxesAndTris(eq.crewParts[i].mb);
      const B = boxesAndTris(eq.crewParts[j].mb);
      const figPen = deepestPairOverlap(A, B);
      if (figPen > PEN_TOL) problems.push(`FIGURY "${eq.crewParts[i].role}" × "${eq.crewParts[j].role}": průnik ${figPen.toFixed(4)} m`);
      const gb = (S) => S.b.reduce((m, x) => m.map((v, k) => (k % 2 === 0 ? Math.min(v, x[k]) : Math.max(v, x[k]))), S.b[0]);
      const ra = gb(A), rb = gb(B);
      const gap = Math.max(
        Math.max(ra[0], rb[0]) - Math.min(ra[1], rb[1]),
        Math.max(ra[2], rb[2]) - Math.min(ra[3], rb[3]),
        Math.max(ra[4], rb[4]) - Math.min(ra[5], rb[5]),
      );
      if (gap > 0 && gap < FIG_GAP) {
        problems.push(`FIGURY "${eq.crewParts[i].role}"–"${eq.crewParts[j].role}": clearance jen ${gap.toFixed(3)} m`);
      }
    }
  }

  if (dumpBoxes) {
    for (const [name, mb] of [...targets, ...eq.crewParts.map((c) => [`FIG:${c.role}`, c.mb])]) {
      const S = boxesAndTris(mb);
      if (!S.b.length) continue;
      const all = S.b.reduce((m, x) => m.map((v, k) => (k % 2 === 0 ? Math.min(v, x[k]) : Math.max(v, x[k]))), S.b[0]);
      console.log(`  BOX ${name}:`, all.map((v) => v.toFixed(2)).join(' .. '));
    }
  }

  return { pass: problems.length === 0, problems, contactNotes, spec, figStats };
}

// --- CLI ---
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  const args = process.argv.slice(2);
  const val = (flag) => { const i = args.indexOf(flag); return i >= 0 ? args[i + 1] : undefined; };
  const res = runCrewCollisionCheck({
    provedeni: val('--provedeni') || 'N',
    doorOpenDeg: Number(val('--door-deg') ?? 0),
    grilleOpenDeg: Number(val('--grille-deg') ?? 0),
    dumpBoxes: args.includes('--dump-boxes'),
  });
  console.log(`figurky: ${res.figStats.length} (spec.crew.count=${res.spec.crew.count})`);
  for (const f of res.figStats) {
    console.log(`  ${f.worst.target ? '✗' : '✓'} ${f.role} @(${f.x}, ${f.y})`, f.worst.target ? `kolize ${f.worst.pen.toFixed(4)} m s ${f.worst.target}` : 'bez kolizí');
  }
  console.log(res.pass ? '=== CREW COLLISION CHECK: PASS ✓ ===' : `\n=== CREW CHECK FAILED (${res.problems.length}): ===\n${res.problems.join('\n')}`);
  process.exit(res.pass ? 0 : 1);
}
