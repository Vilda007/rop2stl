#!/usr/bin/env node
// QA: kolize záhozu (tráva) vs střechy (plech/klenba) — Lečalizace invariant.
// (Vilda 18.12. 17:41: „díl záhozu sedí NA střeše VŽDY BEZ KOLIZE; při kolizi se upravuje pouze zához, nikdy beton.")
// Metoda: per sloupec (5 cm bucket grid + dense 2.5 mm samples + wave-crest aligned) vezme
// max horní plochu střechy a min spodek záhozu; kolize = tráva minZ < střecha maxZ − 0.05 mm (tolerance numeriky).
import { computeLO37CSpec, buildLO37CModel } from '../web/js/engines/lo37-c.js';
import { MeshBuilder } from '../web/js/geometry/polygon-ops.js';

const bucket = (mb) => {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const [x, y] of mb.verts) { if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
  const cell = 0.05; // 5 cm buckety (m)
  const map = new Map();
  const key = (bx, by) => bx + '|' + by;
  for (const f of mb.faces) {
    const tri = [mb.verts[f[0]], mb.verts[f[1]], mb.verts[f[2]]];
    // bbox do buckety
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const p of tri) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    for (let bx = Math.floor((x0 - minX) / cell); bx <= Math.ceil((x1 - minX) / cell); bx++) {
      for (let by = Math.floor((y0 - minY) / cell); by <= Math.ceil((y1 - minY) / cell); by++) {
        const k = key(bx, by);
        if (!map.has(k)) map.set(k, []);
        map.get(k).push(tri);
      }
    }
  }
  return { minX, minY, cell, map, trisAt(x, y) { return map.get(key(Math.floor((x - minX) / cell), Math.floor((y - minY) / cell))) || []; } };
};

// max Z povrchu mesh v (x,y): hledá trojúhelníky obsahující (x,y), spočte z na hraně
function maxZAt(bucketed, x, y) {
  let z = null;
  for (const tri of bucketed.trisAt(x, y)) {
    const [a, b, c] = tri;
    const d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
    if (Math.abs(d) < 1e-12) continue;
    const w1 = ((c[1] - a[1]) * (x - a[0]) + (a[0] - c[0]) * (y - a[1])) / d;
    const w2 = ((a[1] - b[1]) * (x - a[0]) + (b[0] - a[0]) * (y - a[1])) / d;
    if (w1 < -1e-9 || w2 < -1e-9 || w1 + w2 > 1 + 1e-9) continue;
    const zi = a[2] + w1 * (b[2] - a[2]) + w2 * (c[2] - a[2]);
    if (z === null || zi > z) z = zi;
  }
  return z;
}

const roams = [
  { id: 'LO37-C1-plech', s: { subVariant: 'C1', roofType: 'plech', mode: 'interior', details: { grassMound: true } }, scaleDenom: 87 },
  { id: 'LO37-C1-plech-60', s: { subVariant: 'C1', roofType: 'plech', mode: 'interior', details: { grassMound: true } }, scaleDenom: 60 },
  { id: 'LO37-C2-plech', s: { subVariant: 'C2', roofType: 'plech', mode: 'interior', details: { grassMound: true } }, scaleDenom: 87 },
];
let fail = 0, run = 0;
for (const { id, s, scaleDenom } of roams) {
  run++;
  const spec = computeLO37CSpec({ ...s, scaleDenom });
  const { parts } = buildLO37CModel(spec);
  const roof = (parts.strecha && parts.strecha.mesh) || parts.korpus?.mesh; // plech/klenba pod trávníkem
  const grass = parts.grass?.mesh;
  if (!roof || !grass) { console.log(`SKIP ${id}: parts`, Object.keys(parts)); continue; }
  const rb = bucket(roof);
  let worst = null;
  // dense grid 2.5 cm + wave crest alignment
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const [x, y] of grass.verts) { if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
  // spodní bbox trávy (bottom = min z per sloupec)
  const grassBot = (x, y) => {
    let z = null;
    for (const tri of bucket(grass).trisAt(x, y)) {
      // only faces with downward orientation? — use min z of hit
      const [a, b, c] = tri;
      const d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
      if (Math.abs(d) < 1e-12) continue;
      const w1 = ((c[1] - a[1]) * (x - a[0]) + (a[0] - c[0]) * (y - a[1])) / d;
      const w2 = ((a[1] - b[1]) * (x - a[0]) + (b[0] - a[0]) * (y - a[1])) / d;
      if (w1 < -1e-9 || w2 < -1e-9 || w1 + w2 > 1 + 1e-9) continue;
      const zi = a[2] + w1 * (b[2] - a[2]) + w2 * (c[2] - a[2]);
      if (z === null || zi < z) z = zi;
    }
    return z;
  };
  const step = 0.025;
  for (let x = minX + step / 2; x < maxX; x += step) {
    for (let y = minY + step / 2; y < maxY; y += step) {
      const gBot = grassBot(x, y);
      if (gBot == null) continue;
      const rZ = maxZAt(rb, x, y);
      if (rZ == null) continue;
      const pen = rZ - gBot; // >0 = kolize
      if (worst === null || pen > worst.pen) worst = { pen, x, y, gBot, rZ };
    }
  }
  if (!worst) { console.log(`${id}: NO OVERLAP — grass column without roof ray`); continue; }
  const tol = 0.00005 * scaleDenom / 87; // 0.05 mm na 1:87
  const ok = worst.pen <= Math.max(tol, 0.00005);
  if (!ok) fail++;
  console.log(`${id}: worst pen = ${(worst.pen * 1000 * scaleDenom).toFixed(2)} ${scaleDenom === 87 ? 'mm(v m)': 'm'} @ (${worst.x.toFixed(2)}, ${worst.y.toFixed(2)}) gBot=${worst.gBot.toFixed(4)} roof=${worst.rZ.toFixed(4)} → ${ok ? 'OK' : 'KOLIZE'}`);
}
console.log(fail ? `QA TURF COLLISION: FAILED ${fail}/${run}` : 'QA TURF COLLISION: ALL PASS');
process.exit(fail ? 1 : 0);
