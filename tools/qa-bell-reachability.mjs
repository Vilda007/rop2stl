// qa-bell-reachability.mjs — Automated 2D BFS Interior Reachability QA for ALL TO Armored Elements
// (zvony AJ/N, Zlk, Zk, Zp, kopule JA/M, K2k, věže RO/OR, minometná kopule G/JA)
// + 3-part vertical split verification for ALL two-story objects (TO Srub, T-S 20, StM-S 33, LI/27/A-140Z)
// + removable pull-out armored elements (parts.pancir) manifold verification.

import { computeTOSrubSpec, buildTOSrubModel } from '../web/js/engines/to-srub.js';
import { computeTOKonkretniSpec, buildTOKonkretniModel } from '../web/js/engines/to-konkretni.js';
import { computeTOTvrzSpec, buildTOTvrzModel } from '../web/js/engines/to-tvrz.js';
import { computeLO37AtypSpec, buildLO37AtypModel } from '../web/js/engines/lo37-atyp.js';
import { splitPositionsMmIntoPieces } from '../web/js/mesh/equipment-export.js';
import { loadManifold, mbToManifold } from '../web/js/mesh/csg-manifold.js';

let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => {
  if (cond) { pass++; console.log(`  \u2713 ${name}${extra ? ' \u2014 ' + extra : ''}`); }
  else { fail++; console.log(`  \u2717 ${name}${extra ? ' \u2014 ' + extra : ''}`); }
};

function pointInPoly2D(px, py, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
    if (((yi > py) !== (yj > py)) && (px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-15) + xi)) inside = !inside;
  }
  return inside;
}

/**
 * Rasterize interior floor cavity `roomPolyCCW` minus solid segments of `walls` (leaving doorway gaps OPEN!)
 * and run 4-neighbor BFS from `startXY` (entrance E or fortress shaft Vý exit).
 * Checks that EVERY armored target `{ name, x, y }` lies strictly inside `roomPolyCCW` AND is reachable on foot!
 */
function checkInteriorReachability(label, roomPolyCCW, walls, startXY, targets, cellM = 0.12) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const [x, y] of roomPolyCCW) {
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
  }
  minX -= 0.4; maxX += 0.4; minY -= 0.4; maxY += 0.4;
  const nx = Math.ceil((maxX - minX) / cellM);
  const ny = Math.ceil((maxY - minY) / cellM);
  const free = new Uint8Array(nx * ny);

  // Build list of solid wall segments (splitting each wall by its doorways!)
  const solidSegs = [];
  for (const w of walls || []) {
    const dx = w.x1 - w.x0, dy = w.y1 - w.y0;
    const L = Math.hypot(dx, dy);
    if (L < 0.05) continue;
    const ux = dx / L, uy = dy / L;
    const halfT = Math.max(0.08, (w.t || 0.30) * 0.5);
    const doors = [...(w.doors || [])]
      .map(d => ({ s0: Math.max(0.04, d.s - d.w / 2), s1: Math.min(L - 0.04, d.s + d.w / 2) }))
      .filter(d => d.s1 > d.s0 + 0.10)
      .sort((a, b) => a.s0 - b.s0);
    let cur = 0;
    for (const d of doors) {
      if (d.s0 > cur + 0.03) solidSegs.push({ x0: w.x0 + ux * cur, y0: w.y0 + uy * cur, x1: w.x0 + ux * d.s0, y1: w.y0 + uy * d.s0, ux, uy, len: d.s0 - cur, halfT });
      cur = Math.max(cur, d.s1);
    }
    if (L - cur > 0.03) solidSegs.push({ x0: w.x0 + ux * cur, y0: w.y0 + uy * cur, x1: w.x1, y1: w.y1, ux, uy, len: L - cur, halfT });
  }

  const hitsWall = (px, py) => {
    for (const s of solidSegs) {
      const rx = px - s.x0, ry = py - s.y0;
      const proj = rx * s.ux + ry * s.uy;
      if (proj < -0.02 || proj > s.len + 0.02) continue;
      const perp = Math.abs(-rx * s.uy + ry * s.ux);
      if (perp <= s.halfT - 0.02) return true;
    }
    return false;
  };

  for (let iy = 0; iy < ny; iy++) {
    const py = minY + (iy + 0.5) * cellM;
    for (let ix = 0; ix < nx; ix++) {
      const px = minX + (ix + 0.5) * cellM;
      if (pointInPoly2D(px, py, roomPolyCCW) && !hitsWall(px, py)) {
        free[iy * nx + ix] = 1;
      }
    }
  }

  // Find nearest free seed cell to startXY (within 1.0 m)
  const toIdx = (x, y) => [Math.floor((x - minX) / cellM), Math.floor((y - minY) / cellM)];
  const findNearestFree = (x, y, maxR = 8) => {
    const [cx, cy] = toIdx(x, y);
    for (let r = 0; r <= maxR; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          const ix = cx + dx, iy = cy + dy;
          if (ix >= 0 && ix < nx && iy >= 0 && iy < ny && free[iy * nx + ix]) return iy * nx + ix;
        }
      }
    }
    return -1;
  };

  const seed = findNearestFree(startXY[0], startXY[1], 10);
  if (seed < 0) {
    ok(`${label} start bod (${startXY[0].toFixed(2)}, ${startXY[1].toFixed(2)}) v interiéru`, false);
    return;
  }

  const visited = new Uint8Array(nx * ny);
  const queue = new Int32Array(nx * ny);
  let head = 0, tail = 0;
  visited[seed] = 1;
  queue[tail++] = seed;
  while (head < tail) {
    const idx = queue[head++];
    const ix = idx % nx, iy = (idx / nx) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const jx = ix + dx, jy = iy + dy;
      if (jx < 0 || jx >= nx || jy < 0 || jy >= ny) continue;
      const nIdx = jy * nx + jx;
      if (free[nIdx] && !visited[nIdx]) {
        visited[nIdx] = 1;
        queue[tail++] = nIdx;
      }
    }
  }

  for (const tgt of targets) {
    const inside = pointInPoly2D(tgt.x, tgt.y, roomPolyCCW);
    const [tx, ty] = toIdx(tgt.x, tgt.y);
    // Check if any cell within observer shaft radius (0.35 m) of bell center is reachable
    let reached = false;
    const radCells = Math.max(1, Math.round(0.35 / cellM));
    for (let dy = -radCells; dy <= radCells && !reached; dy++) {
      for (let dx = -radCells; dx <= radCells && !reached; dx++) {
        const ix = tx + dx, iy = ty + dy;
        if (ix >= 0 && ix < nx && iy >= 0 && iy < ny && visited[iy * nx + ix]) reached = true;
      }
    }
    ok(
      `${label} -> ${tgt.name} (${tgt.x.toFixed(2)}, ${tgt.y.toFixed(2)}) dosažitelnost uvnitř`,
      inside && reached,
      inside ? (reached ? 'dosažitelný pěšky z E/Vý' : 'NEPROCHODNÉ DVEŘE/ZEĎ!') : 'MIMO VNITŘNÍ PROSTOR!'
    );
  }
}

console.log('=== 1. BFS DOSAH POD ZVONY/KOPULE — TO SAMOSTATNÝ PĚCHOTNÍ SRUB (27 variant) ===');
for (const layout of ['oboustranny', 'pravostranny', 'levostranny']) {
  for (const odolnost of ['I', 'II', 'III']) {
    for (const zvony of ['2z', '1z1k', '2z1k']) {
      const spec = computeTOSrubSpec({ layout, odolnost, zvony, mode: 'interior' });
      const startXY = [spec.coords.doorX, spec.coords.yRearIn + 0.50];
      const targets = spec.bells.map((b, i) => ({ name: `${b.kind}#${i + 1}`, x: b.x, y: b.y }));
      checkInteriorReachability(`TO-Srub ${layout}/${odolnost}/${zvony}`, spec.roomPolyCCW, spec.interiorPlan.upperWalls, startXY, targets);
    }
  }
}

console.log('\n=== 2. BFS DOSAH POD ZVONY/KOPULE/VĚŽE — KONKRÉTNÍ HISTORICKÉ OBJEKTY TO (7 objektů) ===');
for (const toObject of ['ts-20', 'ts-73', 'ts-72', 'ts-76a', 'ts-80', 'mjs-13a', 'stm-s33', 'ks-14', 'ks-15', 'ts-70', 'ts-71', 'ts-27', 'ts-28']) {
  const spec = computeTOKonkretniSpec({ toObject, mode: 'interior', details: { removableArmor: true } });
  const cfg = spec.cfg;
  let startXY;
  if (cfg.door) {
    startXY = [cfg.door.inXY[0] - cfg.door.dir[0] * 0.55, cfg.door.inXY[1] - cfg.door.dir[1] * 0.55];
  } else if (cfg.vyShaft) {
    const v = cfg.vyShaft;
    const off = v.doorSide === 'N' ? [0, v.dY / 2 + 0.45]
              : v.doorSide === 'S' ? [0, -v.dY / 2 - 0.45]
              : v.doorSide === 'E' ? [v.wX / 2 + 0.45, 0]
              : [-v.wX / 2 - 0.45, 0];
    startXY = [v.cx + off[0], v.cy + off[1]];
  }
  const targets = spec.bells.map((b, i) => ({ name: b.kind || `Bell#${i + 1}`, x: b.x, y: b.y }));
  if (cfg.turretOR) targets.push({ name: 'Věž OR', x: cfg.turretOR.x, y: cfg.turretOR.y });
  if (cfg.mortarGJA) targets.push({ name: 'Kopule G/JA', x: cfg.mortarGJA.x, y: cfg.mortarGJA.y });
  checkInteriorReachability(`TO-${cfg.code}`, spec.roomPolyCCW, cfg.interiorWalls, startXY, targets);
}

console.log('\n=== 3. BFS DOSAH POD ZVONY/VĚŽE — TVRZOVÉ OBJEKTY TO (vez-ro, del-srub, vchodovy) ===');
for (const tvrzObject of ['vez-ro', 'del-srub', 'vchodovy']) {
  const spec = computeTOTvrzSpec({ tvrzObject, mode: 'interior', details: { removableArmor: true } });
  let startXY;
  if (spec.vyShaft) {
    const v = spec.vyShaft;
    const off = v.doorSide === 'E' ? [v.wX / 2 + 0.45, 0] : [0, v.dY / 2 + 0.45];
    startXY = [v.cx + off[0], v.cy + off[1]];
  } else {
    // vchodovy: pedestrian entrance SAS + vehicle portal
    startXY = [spec.coords.portalX, spec.coords.yInF - 0.65];
  }
  const targets = (spec.bells || []).map((b, i) => ({ name: b.kind || `Zlk#${i + 1}`, x: b.x, y: b.y }));
  if (tvrzObject === 'vez-ro') targets.push({ name: 'Věž RO', x: 0, y: spec.coords.wellY });
  checkInteriorReachability(`TO-Tvrz ${tvrzObject}`, spec.roomPolyCCW, spec.interiorWalls, startXY, targets);
}

console.log('\n=== 4. OVĚŘENÍ 3DÍLNÉHO SPLITu VŠECH DVOUPATROVÝCH OBJEKTŮ (korpus + horniPatro + strecha) ===');
const twoStoryCases = [
  ['TO-Srub oboustr./II', () => buildTOSrubModel(computeTOSrubSpec({ mode: 'interior', odolnost: 'II', details: { removableArmor: true } }))],
  ['TO-Srub pravostr./I', () => buildTOSrubModel(computeTOSrubSpec({ mode: 'interior', layout: 'pravostranny', odolnost: 'I', details: { removableArmor: true } }))],
  ['TO-Srub levostr./III',() => buildTOSrubModel(computeTOSrubSpec({ mode: 'interior', layout: 'levostranny', odolnost: 'III', details: { removableArmor: true } }))],
  ['TO K-S 14 U cihelny',  () => buildTOKonkretniModel(computeTOKonkretniSpec({ toObject: 'ks-14', mode: 'interior', details: { removableArmor: true } }))],
  ['TO K-S 15 U Lipy',     () => buildTOKonkretniModel(computeTOKonkretniSpec({ toObject: 'ks-15', mode: 'interior', details: { removableArmor: true } }))],
  ['TO T-S 70 Stachelberg',() => buildTOKonkretniModel(computeTOKonkretniSpec({ toObject: 'ts-70', mode: 'interior', details: { removableArmor: true } }))],
  ['TO T-S 71 Stachelberg',() => buildTOKonkretniModel(computeTOKonkretniSpec({ toObject: 'ts-71', mode: 'interior', details: { removableArmor: true } }))],
  ['TO T-S 20 Pláň',      () => buildTOKonkretniModel(computeTOKonkretniSpec({ toObject: 'ts-20', mode: 'interior', details: { removableArmor: true } }))],
  ['TO T-S 73 Polom',     () => buildTOKonkretniModel(computeTOKonkretniSpec({ toObject: 'ts-73', mode: 'interior', details: { removableArmor: true } }))],
  ['TO T-S 72 Chlum',     () => buildTOKonkretniModel(computeTOKonkretniSpec({ toObject: 'ts-72', mode: 'interior', details: { removableArmor: true } }))],
  ['TO T-S 76a Baba',     () => buildTOKonkretniModel(computeTOKonkretniSpec({ toObject: 'ts-76a', mode: 'interior', details: { removableArmor: true } }))],
  ['TO T-S 80 G/JA',      () => buildTOKonkretniModel(computeTOKonkretniSpec({ toObject: 'ts-80', mode: 'interior', details: { removableArmor: true } }))],
  ['TO MJ-S 13a Hrádek',  () => buildTOKonkretniModel(computeTOKonkretniSpec({ toObject: 'mjs-13a', mode: 'interior', details: { removableArmor: true } }))],
  ['TO StM-S 33 Lesík',   () => buildTOKonkretniModel(computeTOKonkretniSpec({ toObject: 'stm-s33', mode: 'interior', details: { removableArmor: true } }))],
  ['TO T-S 27 Nad vesnicí', () => buildTOKonkretniModel(computeTOKonkretniSpec({ toObject: 'ts-27', mode: 'interior', details: { removableArmor: true } }))],
  ['TO T-S 28 Nad pramenem', () => buildTOKonkretniModel(computeTOKonkretniSpec({ toObject: 'ts-28', mode: 'interior', details: { removableArmor: true } }))],
  ['TO-Tvrz Věž RO',      () => buildTOTvrzModel(computeTOTvrzSpec({ tvrzObject: 'vez-ro', mode: 'interior', details: { removableArmor: true } }))],
  ['TO-Tvrz Děl. srub',   () => buildTOTvrzModel(computeTOTvrzSpec({ tvrzObject: 'del-srub', mode: 'interior', details: { removableArmor: true } }))],
  ['TO-Tvrz Vchodový',    () => buildTOTvrzModel(computeTOTvrzSpec({ tvrzObject: 'vchodovy', mode: 'interior', details: { removableArmor: true } }))],
  ['LO LI/27/A-140Z',     () => buildLO37AtypModel(computeLO37AtypSpec({ atypType: 'A-dvoupatrovy', mode: 'interior' }))],
  ['LO LI/27/A-140Z LEGO',() => buildLO37AtypModel(computeLO37AtypSpec({ atypType: 'A-dvoupatrovy', mode: 'interior', lego: true, details: { grassMound: true } }))],
];
for (const [label, fn] of twoStoryCases) {
  const { parts } = fn();
  const has3 = Boolean(parts.korpus && parts.horniPatro && parts.strecha);
  const allWt = Object.values(parts).every(p => p.qa.watertight && !p.qa.boundaryEdges && !p.qa.nonManifoldEdges);
  ok(`${label} má 3 samostatné vertikální díly (korpus/horniPatro/strecha) + 100% vodotěsné`, has3 && allWt, Object.keys(parts).join(', '));
}

console.log('\n=== 5. BUG #13: VĚŽ RO — 3 VYTAHOVACÍ PANCÍŘE, BAJONETOVÝ ZÁMEK & PRŮCHODNOST ===');
{
  const wasm = await loadManifold();
  const M = wasm.Manifold;
  for (const mode of ['exterior', 'interior']) {
    for (const turretPos of ['vysunuta', 'zasunuta']) {
      const spec = computeTOTvrzSpec({ tvrzObject: 'vez-ro', mode, turretPos, details: { removableArmor: true } });
      const { parts } = buildTOTvrzModel(spec, wasm);
      const hasPancir = Boolean(parts.pancir && parts.pancir.mesh && parts.pancir.assembledMesh);
      ok(`vez-ro ${mode}/${turretPos}: parts.pancir + assembledMesh present`, hasPancir);
      if (!hasPancir) continue;
      ok(`vez-ro ${mode}/${turretPos}: parts.pancir watertight`, parts.pancir.qa.watertight && !parts.pancir.qa.boundaryEdges && !parts.pancir.qa.nonManifoldEdges);
      ok(`vez-ro ${mode}/${turretPos}: assembledMesh watertight`, parts.pancir.assembledQa.watertight && !parts.pancir.assembledQa.boundaryEdges && !parts.pancir.assembledQa.nonManifoldEdges);
      const pieces = splitPositionsMmIntoPieces(parts.pancir.mesh.toPositionArray(spec.mmPerM), { mergeOverlappingAabbs: true });
      ok(`vez-ro ${mode}/${turretPos}: print plate has 3 distinct pieces (got ${pieces.length})`, pieces.length === 3);
      for (let pi = 0; pi < pieces.length; pi++) {
        let minZ = Infinity;
        for (const tri of pieces[pi]) for (let k = 2; k < 9; k += 3) if (tri[k] < minZ) minZ = tri[k];
        ok(`vez-ro ${mode}/${turretPos}: plate piece #${pi + 1} sits flat on Z=0 (minZ=${minZ.toFixed(3)} mm)`, Math.abs(minZ) < 0.05);
      }
      // Upper turret cylinder clearance (r <= 2.4001 m < rBore)
      const wellY = spec.coords.wellY;
      const zCut = spec.dimsM.hTotal - 0.50;
      let maxRUpper = 0;
      for (const v of parts.pancir.assembledMesh.verts) {
        if (v[2] >= zCut && v[0] < 1.5 && v[1] > -10 && v[1] < -3) {
          const r = Math.hypot(v[0], v[1] - wellY);
          if (r > maxRUpper) maxRUpper = r;
        }
      }
      const rBore = 2.40 + 0.20 / Math.max(1, spec.mmPerM);
      ok(`vez-ro ${mode}/${turretPos}: upper turret r <= 2.4001 m < rBore (${maxRUpper.toFixed(4)} < ${rBore.toFixed(4)})`, maxRUpper <= 2.4001 && maxRUpper < rBore);
    }
  }
  // Dual-position bayonet lock verification (interior mode)
  const spV = computeTOTvrzSpec({ tvrzObject: 'vez-ro', mode: 'interior', turretPos: 'vysunuta', details: { removableArmor: true } });
  const mV = buildTOTvrzModel(spV, wasm);
  const mm = spV.mmPerM;
  const wellY = spV.coords.wellY;
  const roofMf = mbToManifold(wasm, mV.parts.strecha.mesh, 1.0);
  const asmMf = mbToManifold(wasm, mV.parts.pancir.assembledMesh, 1.0);
  const ovV = roofMf.intersect(asmMf).volume() * mm ** 3;
  ok(`vez-ro interior vysunuta (Shelf B) zero CSG overlap (${ovV.toFixed(3)} mm³)`, ovV < 0.01);
  const turOnly = asmMf.intersect(M.cube([6.5, 6.5, 14], true).translate([0, wellY, 7]));
  const pullUpHit = roofMf.intersect(turOnly.translate([0, 0, 1.0])).volume() * mm ** 3;
  ok(`vez-ro bayonet blocks straight upward pull (${pullUpHit.toFixed(1)} mm³ > 100)`, pullUpHit > 100);
  const inChan = turOnly.translate([0, -wellY, 0]).rotate([0, 0, -40]).translate([0, wellY, 0]);
  const inChanHit = roofMf.intersect(inChan).volume() * mm ** 3;
  const dropDownHit = roofMf.intersect(inChan.translate([0, 0, -2.5])).volume() * mm ** 3;
  ok(`vez-ro Channel A (-40°) insert/remove clearance (inChan=${inChanHit.toFixed(3)}, drop=${dropDownHit.toFixed(3)} mm³)`, inChanHit < 0.01 && dropDownHit < 0.01);

  const spZ = computeTOTvrzSpec({ tvrzObject: 'vez-ro', mode: 'interior', turretPos: 'zasunuta', details: { removableArmor: true } });
  const mZ = buildTOTvrzModel(spZ, wasm);
  const ovZ = mbToManifold(wasm, mZ.parts.strecha.mesh, 1.0).intersect(mbToManifold(wasm, mZ.parts.pancir.assembledMesh, 1.0)).volume() * mm ** 3;
  ok(`vez-ro interior zasunuta (Shelf C) zero CSG overlap (${ovZ.toFixed(3)} mm³)`, ovZ < 0.01);
}

console.log(`\nQA BELL REACHABILITY & 3-PART SPLIT: PASS=${pass} FAIL=${fail}`);
if (fail > 0) process.exit(1);
