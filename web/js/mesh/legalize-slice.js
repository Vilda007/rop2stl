// legalize-slice.js — ŘOP2STL fortification adapter for Lečalizuj! Mode 2 (Exact LEČO Slicer).
// Generic slicer, CSG, interlocking, Cone logo, and ZIP/plate packers live in ../leco-core/legalize-slice-core.js.

export * from '../leco-core/legalize-slice-core.js?v=LATEST';

import { MeshBuilder, ensureCCW } from '../leco-core/polygon-ops.js?v=LATEST';
import { LEGO_BRICK_PITCH } from '../leco-core/legalize-core.js?v=LATEST';
import {
  sliceShellsIntoLegoPieces,
  verticalRayHits,
  scaleMeshToMm,
  meshBBox,
  computeTriComponents,
  buildVerticalRayIndex,
  circleRing,
} from '../leco-core/legalize-slice-core.js?v=LATEST';

/**
 * Extract active R246 periscopes in mm-space aligned with centered slicer shells.
 */
function extractActivePeriscopesMm(spec, mmPerM, centerXY) {
  if (spec && spec.isCorrugated) return [];
  const det = (spec && spec.opts && spec.opts.details) || {};
  if (det.periscopes === false || !Array.isArray(spec.periscopes) || !spec.periscopes.length) return [];
  const sgn = spec.mirrored ? -1 : 1;
  return spec.periscopes.map((p, idx) => {
    const px = sgn * p.x * mmPerM - centerXY[0];
    const py = p.y * mmPerM - centerXY[1];
    const rTube = Math.max(1.25, p.r * mmPerM);
    const rDome = Math.max(1.65, rTube * 1.38);
    // Peg fits cleanly into roof slot AND passes comfortably through grass hole (rDome + 0.28 mm)
    const rPeg = +Math.max(0.95, Math.min(rTube * 0.90, rDome - 0.18)).toFixed(2);
    const rSlot = +(rPeg + 0.16).toFixed(2); // +0.32 mm diametral clearance!
    return { idx, px, py, rTube, rDome, rPeg, rSlot };
  });
}

/**
 * Strip connected metal periscope sub-shells protruding from the roof before slicing so concrete
 * layers slice cleanly AND periscopes can be emitted as standalone peg-mounted printable parts.
 */
function stripPeriscopesFromShell(sh, periscopes) {
  if (!periscopes || !periscopes.length || !sh || !sh.mb || !sh.mb.faces.length) return;
  const mb = sh.mb;
  const faceComp = computeTriComponents(mb);
  const compStats = new Map();
  for (let i = 0; i < mb.faces.length; i++) {
    const cid = faceComp[i];
    let st = compStats.get(cid);
    if (!st) {
      st = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity, minZ: Infinity, maxZ: -Infinity };
      compStats.set(cid, st);
    }
    const f = mb.faces[i];
    for (let k = 0; k < 3; k++) {
      const v = mb.verts[f[k]];
      if (v[0] < st.minX) st.minX = v[0]; if (v[0] > st.maxX) st.maxX = v[0];
      if (v[1] < st.minY) st.minY = v[1]; if (v[1] > st.maxY) st.maxY = v[1];
      if (v[2] < st.minZ) st.minZ = v[2]; if (v[2] > st.maxZ) st.maxZ = v[2];
    }
  }
  const shHeight = sh.bb.maxZ - sh.bb.minZ;
  const stripComps = new Set();
  for (const [cid, st] of compStats) {
    if (st.maxZ < sh.bb.maxZ - 8.0) continue;
    const compH = st.maxZ - st.minZ;
    if (sh.role !== 'strecha' && compH > Math.max(26.0, shHeight * 0.85)) continue;
    const spanX = st.maxX - st.minX, spanY = st.maxY - st.minY;
    const cx = (st.minX + st.maxX) / 2, cy = (st.minY + st.maxY) / 2;
    for (const p of periscopes) {
      if (spanX < p.rTube * 4.2 && spanY < p.rTube * 4.2 && Math.hypot(cx - p.px, cy - p.py) <= Math.max(p.rTube * 1.6, 2.5)) {
        stripComps.add(cid);
        break;
      }
    }
  }
  if (!stripComps.size) return;

  const clean = new MeshBuilder(1e-4);
  for (let i = 0; i < mb.faces.length; i++) {
    if (stripComps.has(faceComp[i])) continue;
    const [ia, ib, ic] = mb.faces[i];
    const va = mb.verts[ia], vb = mb.verts[ib], vc = mb.verts[ic];
    clean.addTri(
      clean.addVertex(va[0], va[1], va[2]),
      clean.addVertex(vb[0], vb[1], vb[2]),
      clean.addVertex(vc[0], vc[1], vc[2])
    );
  }
  sh.mb = clean;
  sh.bb = meshBBox(clean);
  sh.ray = buildVerticalRayIndex(
    clean, sh.bb.minX - 1, sh.bb.minY - 1, LEGO_BRICK_PITCH,
    Math.max(1, Math.ceil((sh.bb.maxX - sh.bb.minX + 2) / LEGO_BRICK_PITCH)),
    Math.max(1, Math.ceil((sh.bb.maxY - sh.bb.minY + 2) / LEGO_BRICK_PITCH))
  );
}

/**
 * Build a 100% watertight, single-shell printable R246 periscope piece with bottom cylindrical peg
 * (`Z = 0 .. pegLen`), 45° support-free collar, shaft, and hemispherical mushroom dome!
 */
function buildStandalonePeriscopeMm(rPeg, pegLen, rTube, rDome, topRiseMm) {
  const mb = new MeshBuilder(1e-4);
  const rCollar = Math.max(rTube * 1.28, rPeg + 0.35);
  const segs = 18;
  const totalH = pegLen + topRiseMm;
  const zDomeBase = Math.max(pegLen + 2.2, totalH - rDome);
  const rings = [
    { z: 0,                                  r: rPeg },
    { z: pegLen,                             r: rPeg },
    { z: pegLen + Math.max(0.55, rCollar - rPeg), r: rCollar },
    { z: pegLen + Math.max(1.05, rCollar - rPeg + 0.45), r: rCollar },
    { z: pegLen + Math.max(1.15, rCollar - rPeg + 0.55), r: rTube },
    { z: Math.max(pegLen + 1.6, zDomeBase - 0.50), r: rTube },
  ];
  const domeSteps = 6;
  for (let s = 0; s < domeSteps; s++) {
    const phi = (Math.PI / 2) * (s / domeSteps);
    const rad = Math.max(0.18, rDome * Math.cos(phi));
    const z = zDomeBase + rDome * Math.sin(phi);
    if (s === 0) rings.push({ z: zDomeBase - 0.05, r: rad });
    rings.push({ z, r: rad });
  }
  const ringPts = rings.map(rg => ensureCCW(circleRing(0, 0, rg.r, segs)));
  mb.addHorizontalCap(ringPts[0], [], rings[0].z, false);
  for (let i = 0; i < ringPts.length - 1; i++) {
    const a = ringPts[i], b = ringPts[i + 1];
    const za = rings[i].z, zb = rings[i + 1].z;
    for (let k = 0; k < segs; k++) {
      const kn = (k + 1) % segs;
      mb.addQuadPts([a[k][0], a[k][1], za], [a[kn][0], a[kn][1], za], [b[kn][0], b[kn][1], zb], [b[k][0], b[k][1], zb]);
    }
  }
  const lastR = ringPts[ringPts.length - 1];
  const lastZ = rings[rings.length - 1].z;
  const apex = mb.addVertex(0, 0, zDomeBase + rDome);
  const topIds = lastR.map(p => mb.addVertex(p[0], p[1], lastZ));
  for (let k = 0; k < segs; k++) {
    mb.addTri(topIds[k], topIds[(k + 1) % segs], apex);
  }
  return mb;
}

/**
 * Main Mode 2 entry point for ŘOP2STL bunkers:
 * Works on BOTH interior and exterior modes, single-story and two-story bunkers, at all scales <= 1:48.
 */
export function sliceModelIntoLegoPieces(spec, parts, fitOpts = {}) {
  const mmPerM = spec.mmPerM;
  const centerXY = [0, -spec.dimsMm.dTotal / 2];
  const isExtMode = spec.opts.mode === 'exterior';

  const concreteRaw = [];
  const topAddonRaw = [];
  if (isExtMode) {
    if (parts.exterior && parts.exterior.mesh) concreteRaw.push({ key: 'concrete', role: 'body', mb: parts.exterior.mesh });
    if (parts.grass && parts.grass.mesh) topAddonRaw.push({ key: 'grass', role: 'grass', mb: parts.grass.mesh });
    if (parts.mound && parts.mound.mesh) topAddonRaw.push({ key: 'grass', role: 'mound', mb: parts.mound.mesh });
  } else {
    if (parts.sliceShell && parts.sliceShell.mesh) {
      concreteRaw.push({ key: 'concrete', role: 'body', mb: parts.sliceShell.mesh });
    } else {
      if (parts.korpus && parts.korpus.mesh) concreteRaw.push({ key: 'concrete', role: 'korpus', mb: parts.korpus.mesh });
      if (parts.horniPatro && parts.horniPatro.mesh) concreteRaw.push({ key: 'concrete', role: 'horniPatro', mb: parts.horniPatro.mesh });
      if (parts.strecha && parts.strecha.mesh) concreteRaw.push({ key: 'concrete', role: 'strecha', mb: parts.strecha.mesh });
    }
    // Zához stropnice (tráva) lečalizujeme VŽDY, i když je attachedToRoof
    if (parts.grass && parts.grass.mesh) topAddonRaw.push({ key: 'grass', role: 'grass', mb: parts.grass.mesh });
    if (parts.mound && parts.mound.mesh) topAddonRaw.push({ key: 'grass', role: 'mound', mb: parts.mound.mesh });
  }
  if (!concreteRaw.length && !topAddonRaw.length) return null;

  const activePeriscopes = extractActivePeriscopesMm(spec, mmPerM, centerXY);

  return sliceShellsIntoLegoPieces(concreteRaw, topAddonRaw, {
    ...fitOpts,
    spec,
    mmPerM,
    // Hlášení #9: engine-placed LEČO studs/sockets — x/y/z řezy musí padat mezi study.
    // (A-sikmy/lomený: shear/transformy mění souřadnice → prázdný seznam, follow-up.)
    avoidJointPts: Array.isArray(spec.__lecoStudPtsMm) ? spec.__lecoStudPtsMm : [],
    centerXY,
    scaleDenom: spec.scaleDenom,
    isCorrugated: Boolean(spec && spec.isCorrugated),
    allowMultiLayerRoofStuds: !!(spec.variant && spec.variant.slope && spec.variant.slope.isLomeny),
    thinDenseCore: isExtMode,
    activePeriscopes,
    onStripPeriscopes: stripPeriscopesFromShell,
    meta: {
      appTitle: 'ŘOP2STL',
      scaleLabel: ` · 1:${spec.scaleDenom}`,
      objectLabel: spec.name || spec.id,
      webUrl: 'https://klepeto.kuzelovi.cz/rop/',
    },
    onEmitAddonPieces: ({
      pieces, periIz, activePeriscopes: peris, placedPeriscopeResults,
      grassShell, gMaxZ, globalMinZ,
    }) => {
      // Pass 6: Emit standalone printable R246 periscope pieces
      for (const peri of peris) {
        const info = placedPeriscopeResults.get(peri.idx);
        if (!info) continue;
        const { zRoofHere, pegLen } = info;
        let zGrassNear = zRoofHere + 2.5;
        if (grassShell) {
          const rSample = peri.rDome + 1.1;
          let maxZG = -Infinity;
          for (let k = 0; k < 8; k++) {
            const a = (k / 8) * Math.PI * 2;
            const gh = verticalRayHits(grassShell.ray, peri.px + rSample * Math.cos(a), peri.py + rSample * Math.sin(a));
            if (gh && gh.length >= 2 && gh[gh.length - 1] > maxZG) maxZG = gh[gh.length - 1];
          }
          if (Number.isFinite(maxZG)) zGrassNear = maxZG;
        }
        const topRiseMm = Math.max(4.5, grassShell ? Math.max(3.0, (zGrassNear - zRoofHere) + 2.4) : 3.4);
        const pMb = buildStandalonePeriscopeMm(peri.rPeg, pegLen, peri.rTube, peri.rDome, topRiseMm);
        const pQa = pMb.verifyManifold();
        if (!pQa.watertight) continue;
        const pBb = meshBBox(pMb);
        pieces.push({
          id: pieces.length,
          iz: periIz,
          role: 'periscope',
          mat: 'metal',
          mesh: pMb,
          qa: pQa,
          bbox: pBb,
          botSockets: 0,
          topStuds: 0,
          topSlots: 0,
          botPegs: 1,
          pegDiamMm: +(2 * peri.rPeg).toFixed(2),
          slotDiamMm: +(2 * peri.rSlot).toFixed(2),
          botJointPts: [],
          topJointPts: [],
          exposedTopStudPts: [],
          slotPts: [],
          hadBotCut: false,
          hadTopCut: false,
          components: [{ minX: pBb.minX, maxX: pBb.maxX, minY: pBb.minY, maxY: pBb.maxY, minZ: pBb.minZ, maxZ: pBb.maxZ, botSockets: 1, topStuds: 0 }],
          wMm: +(pBb.maxX - pBb.minX).toFixed(1),
          dMm: +(pBb.maxY - pBb.minY).toFixed(1),
          hMm: +(pBb.maxZ - pBb.minZ).toFixed(1),
          cxMm: peri.px,
          cyMm: peri.py,
          czMm: zRoofHere + topRiseMm / 2 - pegLen / 2,
          periscopeWorldMm: { x: peri.px, y: peri.py, zSlotTop: zRoofHere, pegLen },
        });
      }

      // Pass 6b: Standalone printable hinged steel hatch (for H-40/16/A-120 postwar PAO shaft)
      if (parts.poklop && parts.poklop.mesh) {
        const hFlatMb = scaleMeshToMm(parts.poklop.mesh, mmPerM, [0, 0], 0);
        const hFlatQa = hFlatMb.verifyManifold();
        if (hFlatQa.watertight) {
          const fBb = meshBBox(hFlatMb);
          const fCx = (fBb.minX + fBb.maxX) / 2, fCy = (fBb.minY + fBb.maxY) / 2;
          const centeredMb = new MeshBuilder(1e-4);
          for (const v of hFlatMb.verts) centeredMb.verts.push([v[0] - fCx, v[1] - fCy, v[2] - fBb.minZ]);
          for (const f of hFlatMb.faces) centeredMb.faces.push([f[0], f[1], f[2]]);
          const cBb = meshBBox(centeredMb);
          let hatchWorldMm = { x: 0, y: 0, zTop: gMaxZ + 1.0 };
          if (parts.poklop.assembledMesh) {
            const aMb = scaleMeshToMm(parts.poklop.assembledMesh, mmPerM, centerXY, globalMinZ);
            const aBb = meshBBox(aMb);
            hatchWorldMm = {
              x: (aBb.minX + aBb.maxX) / 2,
              y: (aBb.minY + aBb.maxY) / 2,
              zBot: aBb.minZ,
            };
          }
          pieces.push({
            id: pieces.length,
            iz: periIz,
            role: 'hatch',
            mat: 'metal',
            mesh: centeredMb,
            qa: centeredMb.verifyManifold(),
            bbox: cBb,
            botSockets: 0,
            topStuds: 0,
            topSlots: 0,
            botPegs: 2,
            botJointPts: [],
            topJointPts: [],
            exposedTopStudPts: [],
            slotPts: [],
            hadBotCut: false,
            hadTopCut: false,
            components: [{ minX: cBb.minX, maxX: cBb.maxX, minY: cBb.minY, maxY: cBb.maxY, minZ: cBb.minZ, maxZ: cBb.maxZ, botSockets: 2, topStuds: 0 }],
            wMm: +(cBb.maxX - cBb.minX).toFixed(1),
            dMm: +(cBb.maxY - cBb.minY).toFixed(1),
            hMm: +(cBb.maxZ - cBb.minZ).toFixed(1),
            cxMm: hatchWorldMm.x,
            cyMm: hatchWorldMm.y,
            czMm: hatchWorldMm.zBot + (cBb.maxZ - cBb.minZ) / 2,
            hatchWorldMm,
          });
        }
      }

      // Pass 6c: Standalone printable cast-steel embrasures (when separateEmbrasures is enabled)
      if (parts.embrasures && Array.isArray(parts.embrasures.items) && parts.embrasures.items.length > 0) {
        for (const it of parts.embrasures.items) {
          if (!it.plateMb || !it.assembledMb) continue;
          const eFlatMb = scaleMeshToMm(it.plateMb, mmPerM, [0, 0], 0);
          const eFlatQa = eFlatMb.verifyManifold();
          if (!eFlatQa.watertight) continue;
          const fBb = meshBBox(eFlatMb);
          const fCx = (fBb.minX + fBb.maxX) / 2, fCy = (fBb.minY + fBb.maxY) / 2;
          const centeredMb = new MeshBuilder(1e-4);
          for (const v of eFlatMb.verts) centeredMb.verts.push([v[0] - fCx, v[1] - fCy, v[2] - fBb.minZ]);
          for (const f of eFlatMb.faces) centeredMb.faces.push([f[0], f[1], f[2]]);
          const cBb = meshBBox(centeredMb);

          const aMb = scaleMeshToMm(it.assembledMb, mmPerM, centerXY, globalMinZ);
          const aBb = meshBBox(aMb);
          pieces.push({
            id: pieces.length,
            iz: periIz,
            role: 'embrasure',
            mat: 'metal',
            embrasureLabel: it.label || '',
            mesh: centeredMb,
            assembledMeshMm: aMb,
            explodeDir: it.explodeDir || [0, 0, 0],
            qa: centeredMb.verifyManifold(),
            bbox: cBb,
            botSockets: 0,
            topStuds: 0,
            topSlots: 0,
            botPegs: 0,
            botJointPts: [],
            topJointPts: [],
            exposedTopStudPts: [],
            slotPts: [],
            hadBotCut: false,
            hadTopCut: false,
            components: [{ minX: cBb.minX, maxX: cBb.maxX, minY: cBb.minY, maxY: cBb.maxY, minZ: cBb.minZ, maxZ: cBb.maxZ, botSockets: 0, topStuds: 0 }],
            wMm: +(cBb.maxX - cBb.minX).toFixed(1),
            dMm: +(cBb.maxY - cBb.minY).toFixed(1),
            hMm: +(cBb.maxZ - cBb.minZ).toFixed(1),
            cxMm: (aBb.minX + aBb.maxX) / 2,
            cyMm: (aBb.minY + aBb.maxY) / 2,
            czMm: (aBb.minZ + aBb.maxZ) / 2,
          });
        }
      }
    },
  });
}
