// pin-sockets.js — Univerzální pravidlo spojů korpus↔střecha (a mezi patry) verze 1.0 (18.12.2026)
//
// (hlášení Vildy 18.12. 17:02 webchat: „Ve střeše musí být otvory tak akorát pro čepy na spodní
//  části, aby střecha seděla přesně na místě, ale zároveň šla sundat (clearance cca 0,2 mm).
//  Tohle je pravidlo pro všechny modely a všechny spoje mezi objektem a střechou, případně
//  mezi patry (u vícepatrových objektů).")
//
// Sokety = slepé válcové hřídele vyfrézované CSG (manifold-3d) do spodní části střechy
// nad čepy korpusu: radiální vůle ~0,2 mm VYTIŠTĚNO (scale-aware: real = printed/mmPerM),
// strop soketu ~1 mm nad temenem čepu → střecha dosedne na rovinu zdiva, čep ji přesně
// vystředí a jde sundat. Nic neprochází skrz povrch střechy.
//
// WASM modul se načítá LAZY+ASYNCNĚ (loadManifold z mold.js, self-hosted + CDN fallback,
// v Node přes fs) a PŘEDÁVÁ SE do engine.buildModel(spec, csg) — samotný carve je pak
// SYNCHRONNÍ (engine pipeline se nemusí měnit na async). Bez modulu (csg=null) engine
// vybuilduje plnou střechu bez soketů (watertight fallback).

import { loadManifold } from './mold.js?v=LATEST';

/** Preload manifold wasm modulu (async, cacheované; fail → reject, caller řeší fallback). */
export { loadManifold as loadSocketCsg };

/**
 * Vyfrézuje sokety do MeshBuilderu střechy (meters!) nad čepy korpusu. SYNCHRONNÍ —
 * `wasm` = již nahraný manifold modul (loadManifold()). Mutuje mb.verts/mb.faces.
 *
 * Konvence geometrie (v metrech reálného objektu):
 *  - čep: frustum z addKorpusTopRimWithJoints, hKorpus-0.02 .. hKorpus+pins.h, r=pins.r
 *  - soket: válec r = pins.r + 0.2 mm vytištěno (= pins.r + 0.2/mmPerM), od hKorpus-0.004
 *    (ústa otevřená ve spodku střechy) po hKorpus+pins.h+0.001 (strop 1 mm nad temenem).
 */
export function carveRoofPinSockets(wasm, mb, spec, hKorpus, outerRing) {
  const mmPerM = spec.mmPerM;
  const pins = spec.pins;
  if (!pins || !pins.list || !pins.list.length || !wasm) return false;

  // MeshBuilder (m) → manifold (mm). Manifold garantuje 2-manifold výstup z watertight vstupu.
  const nV = mb.verts.length, nF = mb.faces.length;
  const vp = new Float32Array(nV * 3);
  for (let i = 0; i < nV; i++) {
    vp[i * 3] = mb.verts[i][0] * mmPerM;
    vp[i * 3 + 1] = mb.verts[i][1] * mmPerM;
    vp[i * 3 + 2] = mb.verts[i][2] * mmPerM;
  }
  const tv = new Uint32Array(nF * 3);
  for (let i = 0; i < nF; i++) {
    tv[i * 3] = mb.faces[i][0]; tv[i * 3 + 1] = mb.faces[i][1]; tv[i * 3 + 2] = mb.faces[i][2];
  }
  // (wasm.Mesh je JS obálka bez .delete — jako v mold.js: vlastnictví přebírá Manifold)
  const mesh = new wasm.Mesh({ numProp: 3, vertProperties: vp, triVerts: tv });
  mesh.merge();
  const roofMf = new wasm.Manifold(mesh);

  // Slepé válcové frézy nad čepy (mm). Kvalita 24 segmentů — jemné kružnice i v 1:160.
  const clearRealM = 0.2 / mmPerM;                       // 0,2 mm vytištěno → metry reálné
  const sockRmm = (pins.r + clearRealM) * mmPerM;
  const zMouthMm = (hKorpus - 0.004) * mmPerM;
  const zCeilMm = (hKorpus + pins.h + 0.001) * mmPerM;
  const cutters = pins.list.map((p) => {
    const cyl = wasm.Manifold.cylinder(zCeilMm - zMouthMm, sockRmm, -1, 24);
    return cyl.translate([p.x * mmPerM, p.y * mmPerM, zMouthMm]);
  });

  let diff;
  try {
    diff = wasm.Manifold.difference([roofMf, ...cutters]);
  } finally {
    roofMf.delete();
    for (const c of cutters) c.delete();
  }

  // Manifold (mm) → MeshBuilder (m). Výměna obsahu pole = následné merge/submeshy
  // v engine pipeline pracují s novou geometrií.
  try {
    const out = diff.getMesh();
    const stride = out.numProp || 3;
    const newVerts = [];
    for (let i = 0; i < out.vertProperties.length / stride; i++) {
      newVerts.push([
        out.vertProperties[i * stride] / mmPerM,
        out.vertProperties[i * stride + 1] / mmPerM,
        out.vertProperties[i * stride + 2] / mmPerM,
      ]);
    }
    const newFaces = [];
    for (let i = 0; i < out.triVerts.length; i += 3) {
      newFaces.push([out.triVerts[i], out.triVerts[i + 1], out.triVerts[i + 2]]);
    }
    mb.verts = newVerts;
    mb.faces = newFaces;
    return true;
  } finally {
    diff.delete();
  }
}
