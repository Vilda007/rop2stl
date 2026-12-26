// equipment-export.js — Split bunker equipment submeshes into individual printable STL parts
// and package them into a clean ZIP archive (with flat Z=0 placement per part).

import { buildZipArchive } from './legalize.js?v=LATEST';

const SUBMESH_FOLDER = {
  metal:         { dir: 'kov',          prefix: 'kov' },
  periscope:     { dir: 'periskopy',    prefix: 'periskop' },
  woodFurniture: { dir: 'nabytek',      prefix: 'nabytek' },
  woodLining:    { dir: 'vydreva',      prefix: 'vydreva' },
  crew:          { dir: 'osadka',       prefix: 'vojak' },
};

/**
 * Serialize a raw triangle array `trisMm` (array of [ax,ay,az,bx,by,bz,cx,cy,cz] in mm)
 * into a binary STL Uint8Array centered at XY=0 and resting flat on Z=0.
 */
function trisMmToBinarySTL(trisMm, headerText) {
  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  let minZ = Infinity;
  for (const t of trisMm) {
    for (let k = 0; k < 9; k += 3) {
      const x = t[k], y = t[k + 1], z = t[k + 2];
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
      if (z < minZ) minZ = z;
    }
  }
  const ox = (minX + maxX) * 0.5;
  const oy = (minY + maxY) * 0.5;
  const oz = minZ;

  const numTris = trisMm.length;
  const buffer = new ArrayBuffer(84 + numTris * 50);
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < Math.min(80, headerText.length); i++) {
    bytes[i] = headerText.charCodeAt(i) & 0x7f;
  }
  view.setUint32(80, numTris, true);

  let off = 84;
  for (let i = 0; i < numTris; i++) {
    const t = trisMm[i];
    const ax = t[0] - ox, ay = t[1] - oy, az = t[2] - oz;
    const bx = t[3] - ox, by = t[4] - oy, bz = t[5] - oz;
    const cx = t[6] - ox, cy = t[7] - oy, cz = t[8] - oz;
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl; ny /= nl; nz /= nl;

    view.setFloat32(off, nx, true);
    view.setFloat32(off + 4, ny, true);
    view.setFloat32(off + 8, nz, true);
    view.setFloat32(off + 12, ax, true);
    view.setFloat32(off + 16, ay, true);
    view.setFloat32(off + 20, az, true);
    view.setFloat32(off + 24, bx, true);
    view.setFloat32(off + 28, by, true);
    view.setFloat32(off + 32, bz, true);
    view.setFloat32(off + 36, cx, true);
    view.setFloat32(off + 40, cy, true);
    view.setFloat32(off + 44, cz, true);
    view.setUint16(off + 48, 0, true);
    off += 50;
  }
  return bytes;
}

/**
 * Split a flat Float32Array `positionsMm` into separate physical items:
 * 1) Connected triangle components (by welded vertex coordinates).
 * 2) Cluster components whose 3D AABBs overlap (keeps multi-shell parts like
 *    a soldier figure or a gun table together as 1 printable piece).
 */
export function splitPositionsMmIntoPieces(positionsMm, { mergeOverlappingAabbs = true } = {}) {
  const numTris = Math.floor((positionsMm?.length || 0) / 9);
  if (numTris === 0) return [];

  const parent = new Int32Array(numTris);
  for (let i = 0; i < numTris; i++) parent[i] = i;
  const find = (x) => {
    while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; }
    return x;
  };
  const unite = (a, b) => {
    const ra = find(a), rb = find(b);
    if (ra !== rb) parent[rb] = ra;
  };

  const vertOwner = new Map();
  for (let t = 0; t < numTris; t++) {
    const b = t * 9;
    for (let k = 0; k < 9; k += 3) {
      const key = `${Math.round(positionsMm[b + k] * 200)},${Math.round(positionsMm[b + k + 1] * 200)},${Math.round(positionsMm[b + k + 2] * 200)}`;
      const prev = vertOwner.get(key);
      if (prev === undefined) vertOwner.set(key, t);
      else unite(prev, t);
    }
  }

  const compMap = new Map();
  for (let t = 0; t < numTris; t++) {
    const r = find(t);
    let arr = compMap.get(r);
    if (!arr) { arr = []; compMap.set(r, arr); }
    const b = t * 9;
    arr.push([
      positionsMm[b], positionsMm[b + 1], positionsMm[b + 2],
      positionsMm[b + 3], positionsMm[b + 4], positionsMm[b + 5],
      positionsMm[b + 6], positionsMm[b + 7], positionsMm[b + 8],
    ]);
  }
  const comps = [...compMap.values()];
  if (!mergeOverlappingAabbs || comps.length <= 1) return comps;

  // Compute AABB per component and merge overlapping AABBs
  const boxes = comps.map((tris) => {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const t of tris) {
      for (let k = 0; k < 9; k += 3) {
        const x = t[k], y = t[k + 1], z = t[k + 2];
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
        if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
      }
    }
    return [minX, minY, minZ, maxX, maxY, maxZ];
  });

  const n = comps.length;
  const cParent = new Int32Array(n);
  for (let i = 0; i < n; i++) cParent[i] = i;
  const cFind = (x) => { while (cParent[x] !== x) { cParent[x] = cParent[cParent[x]]; x = cParent[x]; } return x; };
  const eps = 0.05; // 0.05 mm overlap tolerance
  for (let i = 0; i < n; i++) {
    const a = boxes[i];
    for (let j = i + 1; j < n; j++) {
      const b = boxes[j];
      if (a[0] <= b[3] + eps && a[3] >= b[0] - eps &&
          a[1] <= b[4] + eps && a[4] >= b[1] - eps &&
          a[2] <= b[5] + eps && a[5] >= b[2] - eps) {
        const ra = cFind(i), rb = cFind(j);
        if (ra !== rb) cParent[rb] = ra;
      }
    }
  }

  const merged = new Map();
  for (let i = 0; i < n; i++) {
    const r = cFind(i);
    let arr = merged.get(r);
    if (!arr) { arr = []; merged.set(r, arr); }
    for (const tri of comps[i]) arr.push(tri);
  }
  return [...merged.values()];
}

/**
 * Package `equipmentPart.submeshes` into a per-part ZIP archive (Uint8Array).
 */
export function buildEquipmentPartsZip(equipmentPart, {
  varId = 'rop',
  provedeni = 'N',
  scaleDenom = 48,
  section = 'vybaveni',
} = {}) {
  const entries = [];
  const manifestLines = [
    `ROP2STL — Vybavení po dílech (${varId} ${provedeni}, 1:${scaleDenom})`,
    `Sekce: ${section}`,
    '',
  ];

  const submeshes = equipmentPart?.submeshes || [];
  let totalFiles = 0;
  for (const sub of submeshes) {
    if (!sub?.positionsMm?.length) continue;
    const info = SUBMESH_FOLDER[sub.key] || { dir: sub.key || 'ostatni', prefix: sub.key || 'dil' };

    // Keep wall timber lining (`woodLining`) as a single file (dozens of identical small planks),
    // while splitting metal, furniture, and crew soldiers into individual printable pieces.
    let pieces;
    if (sub.key === 'woodLining') {
      const tris = [];
      for (let t = 0; t + 8 < sub.positionsMm.length; t += 9) {
        tris.push([
          sub.positionsMm[t], sub.positionsMm[t + 1], sub.positionsMm[t + 2],
          sub.positionsMm[t + 3], sub.positionsMm[t + 4], sub.positionsMm[t + 5],
          sub.positionsMm[t + 6], sub.positionsMm[t + 7], sub.positionsMm[t + 8],
        ]);
      }
      pieces = tris.length ? [tris] : [];
    } else {
      pieces = splitPositionsMmIntoPieces(sub.positionsMm, { mergeOverlappingAabbs: true });
    }

    for (let i = 0; i < pieces.length; i++) {
      const idx = String(i + 1).padStart(2, '0');
      const fname = pieces.length === 1
        ? `${info.dir}/${info.prefix}.stl`
        : `${info.dir}/${info.prefix}-${idx}.stl`;
      const stl = trisMmToBinarySTL(pieces[i], `rop2stl ${varId} ${provedeni} ${info.prefix}-${idx} 1:${scaleDenom}`);
      entries.push({ name: fname, data: stl });
      manifestLines.push(`${fname}  (${pieces[i].length} trojúhelníků)`);
      totalFiles++;
    }
  }

  manifestLines.push('', `Celkem dílů: ${totalFiles}`);
  entries.push({ name: 'soupiska.txt', data: manifestLines.join('\n') });
  return { zipBytes: buildZipArchive(entries), fileCount: totalFiles };
}
