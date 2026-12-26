// cs-posadka.js — Standalone 1938 ČS crew figure & accessory showcase engine (`ČS posádka 1938`).
// Builds multi-material 3D soldier figures (optionally paired with their historical accessory),
// orients them facing +Y (hero camera & "Z čela"), centers them on Z = 0, and renders live
// orthographic CAD SVG blueprints (Půdorys shora, Nárys zpředu, Bokorys z boku) directly from 3D mesh.

import { MeshBuilder } from '../geometry/polygon-ops.js?v=LATEST';
import {
  CREW_POSES,
  CREW_ACCESSORY_NAMES,
  buildSoldierFigureGroups,
  buildCrewAccessory,
} from '../mesh/crew-library.js?v=LATEST';
import {
  fmtM,
  fmtDual,
  svgDefs,
  dimLineH,
  dimLineV,
} from '../mesh/lo-shared.js?v=LATEST';

export const CREW_COLORS = {
  uniform: '#5d6b47',     // čs. khaki sukno vz. 30
  skin: '#d8a984',        // pleť
  leatherWood: '#7a4f2b', // kůže, řemení a dřevo
  metal: '#47505a',       // ocel přilby vz. 32, zbraně a mosaz
  ceramic: '#dedad2',     // smalt / keramika / polštář
};

const GROUP_META = [
  { field: 'uniformMb',     key: 'uniform',     color: CREW_COLORS.uniform },
  { field: 'skinMb',        key: 'skin',        color: CREW_COLORS.skin },
  { field: 'leatherWoodMb', key: 'leatherWood', color: CREW_COLORS.leatherWood },
  { field: 'metalMb',       key: 'metal',       color: CREW_COLORS.metal },
  { field: 'ceramicMb',     key: 'ceramic',     color: CREW_COLORS.ceramic },
];

export const CS_POSADKA_ROLE_NAMES = {
  gunner: 'Střelec u kulometu / zbraně',
  loader: 'Nabíječ a podavač střeliva',
  commander: 'Velitel objektu (důstojník / poddůstojník)',
  periscope: 'Pozorovatel u periskopu R246',
  ventilator: 'Obsluha ručního ventilátoru R244',
  resting: 'Odpočívající voják na palandě',
  sitting_wc: 'Voják na pevnostním WC',
  washing: 'Voják v pevnostní umývárně',
};

export const CS_POSADKA_SWITCHERS = [
  {
    key: 'crewPose',
    label: 'Typ postavičky ČS posádky 1938',
    stringValues: true,
    options: CREW_POSES.map((p) => ({
      value: p,
      label: CS_POSADKA_ROLE_NAMES[p] || p,
    })),
  },
];

function cloneGroups(srcGroups) {
  const out = {};
  for (const { field } of GROUP_META) {
    const mb = new MeshBuilder(1e-5);
    if (srcGroups[field] && srcGroups[field].faces.length) {
      mb.mergeFrom(srcGroups[field], 1.0);
    }
    out[field] = mb;
  }
  return out;
}

/**
 * Rotate local +X (facing direction) to world +Y: [lx, ly, lz] -> [-ly, lx, lz], then apply offset.
 */
function transformGroupsYaw90(groups, offset = [0, 0, 0]) {
  const [ox, oy, oz] = offset;
  // Also rotate offset from local to world +Y
  const wx = -oy;
  const wy = ox;
  const wz = oz;
  for (const { field } of GROUP_META) {
    const mb = groups[field];
    if (!mb) continue;
    for (const v of mb.verts) {
      const lx = v[0], ly = v[1], lz = v[2];
      v[0] = -ly + wx;
      v[1] = lx + wy;
      v[2] = lz + wz;
    }
  }
}

function mergeGroups(groupsA, groupsB = null) {
  const out = {};
  for (const { field } of GROUP_META) {
    const mb = new MeshBuilder(1e-5);
    if (groupsA && groupsA[field] && groupsA[field].faces.length) mb.mergeFrom(groupsA[field], 1.0);
    if (groupsB && groupsB[field] && groupsB[field].faces.length) mb.mergeFrom(groupsB[field], 1.0);
    out[field] = mb;
  }
  return out;
}

function computeGroupsBbox(groups) {
  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  let minZ = Infinity, maxZ = -Infinity;
  for (const { field } of GROUP_META) {
    const mb = groups[field];
    if (!mb) continue;
    for (const v of mb.verts) {
      if (v[0] < minX) minX = v[0];
      if (v[0] > maxX) maxX = v[0];
      if (v[1] < minY) minY = v[1];
      if (v[1] > maxY) maxY = v[1];
      if (v[2] < minZ) minZ = v[2];
      if (v[2] > maxZ) maxZ = v[2];
    }
  }
  if (!Number.isFinite(minX)) {
    return { minX: 0, maxX: 0, minY: 0, maxY: 0, minZ: 0, maxZ: 0 };
  }
  return { minX, maxX, minY, maxY, minZ, maxZ };
}

/**
 * Shift groups so minZ = 0, centered on X = 0, and maxY = 0 (minY = -dTotal).
 * Matches `app-object.js` centerXY = [0, -spec.dimsMm.dTotal / 2] convention!
 */
function normalizeGroupsToBuildPlate(groups) {
  const bb = computeGroupsBbox(groups);
  const cx = (bb.minX + bb.maxX) * 0.5;
  const maxY = bb.maxY;
  const minZ = bb.minZ;
  for (const { field } of GROUP_META) {
    const mb = groups[field];
    if (!mb) continue;
    for (const v of mb.verts) {
      v[0] -= cx;
      v[1] -= maxY;
      v[2] -= minZ;
    }
  }
  return {
    w: Math.max(0.01, bb.maxX - bb.minX),
    d: Math.max(0.01, bb.maxY - bb.minY),
    h: Math.max(0.01, bb.maxZ - bb.minZ),
  };
}

function groupsToSingleMesh(groups) {
  const merged = new MeshBuilder(1e-5);
  for (const { field } of GROUP_META) {
    const mb = groups[field];
    if (mb && mb.faces.length) merged.mergeFrom(mb, 1.0);
  }
  return merged;
}

function groupsToSubmeshes(groups, mmPerM) {
  const submeshes = [];
  for (const { field, key, color } of GROUP_META) {
    const mb = groups[field];
    if (mb && mb.faces.length) {
      submeshes.push({ key, color, positionsMm: mb.toPositionArray(mmPerM) });
    }
  }
  return submeshes;
}

export function computeCsPosadkaSpec(rawOpts = {}) {
  const crewPose = CREW_POSES.includes(rawOpts.crewPose) ? rawOpts.crewPose : 'gunner';
  const scaleDenom = Math.max(5, Number(rawOpts.scaleDenom) || 35);
  const mmPerM = 1000 / scaleDenom;
  const crewAccessory = !(rawOpts.details && rawOpts.details.crewAccessory === false);

  // Build bare figure (no bunker-mode handheld props like loader box / binoculars / pillow)
  const figBareRaw = buildSoldierFigureGroups(crewPose, { includeBunkerHandheld: false });
  const figBareWorld = cloneGroups(figBareRaw);
  transformGroupsYaw90(figBareWorld, [0, 0, 0]);
  const figDims = normalizeGroupsToBuildPlate(figBareWorld);

  let accWorld = null;
  let activeGroups = null;
  if (crewAccessory) {
    const accBuilt = buildCrewAccessory(crewPose);
    const figSeated = cloneGroups(figBareRaw);
    transformGroupsYaw90(figSeated, accBuilt.soldierOffset || [0, 0, 0]);
    const accCopy = cloneGroups(accBuilt.groups);
    transformGroupsYaw90(accCopy, [0, 0, 0]);
    activeGroups = mergeGroups(figSeated, accCopy);
    accWorld = accCopy;
    normalizeGroupsToBuildPlate(accWorld);
  } else {
    activeGroups = cloneGroups(figBareWorld);
  }
  const dims = normalizeGroupsToBuildPlate(activeGroups);

  const wM = dims.w;
  const dM = dims.d;
  const hM = dims.h;
  const accessoryNameCz = CREW_ACCESSORY_NAMES[crewPose] || CREW_ACCESSORY_NAMES.loader;
  const roleNameCz = CS_POSADKA_ROLE_NAMES[crewPose] || crewPose;

  return {
    id: `posadka-1938-${crewPose}`,
    engine: 'cs-posadka-1938',
    crewPose,
    roleNameCz,
    accessoryNameCz,
    figureHeightM: figDims.h,
    name: `ČS posádka 1938 — ${roleNameCz}`,
    scaleDenom,
    mmPerM,
    frontHeroCamera: true,
    doorsRecommended: false,
    warnings: [],
    opts: {
      mode: 'exterior',
      scaleDenom,
      crewPose,
      provedeni: 'N',
      lego: false,
      details: {
        crewAccessory,
        embrasureSteps: false,
        grenadeChute: false,
        periscopes: false,
        roofCurb: false,
        roofPins: false,
        grassMound: false,
        earthMound: false,
        removableArmor: false,
        separateEmbrasures: false,
        doorsGrille: false,
      },
      equipment: {
        tables: false,
        ventilator: false,
        lining: false,
        crates: false,
        crew: false,
      },
    },
    dimsM: {
      wEars: wM,
      wBody: wM,
      wInt: wM,
      dTotal: dM,
      dInt: dM,
      hTotal: hM,
      hFloor: 0,
      hInt: hM,
      hRoof: 0,
      rRoof: 0,
      tFront: 0,
      tSide: 0,
      tRear: 0,
      doorOuterW: 0,
      doorOuterH: 0,
    },
    dimsMm: {
      wEars: +(wM * mmPerM).toFixed(1),
      wBody: +(wM * mmPerM).toFixed(1),
      wInt: +(wM * mmPerM).toFixed(1),
      dTotal: +(dM * mmPerM).toFixed(1),
      dInt: +(dM * mmPerM).toFixed(1),
      hTotal: +(hM * mmPerM).toFixed(1),
      hFloor: 0,
      hInt: +(hM * mmPerM).toFixed(1),
      hRoof: 0,
      rRoof: 0,
      tFront: 0,
      tSide: 0,
      tRear: 0,
      doorOuterW: 0,
      doorOuterH: 0,
    },
    variant: { id: crewPose },
    _groups: {
      active: activeGroups,
      bare: figBareWorld,
      accessory: accWorld,
    },
  };
}

export function buildCsPosadkaModel(spec) {
  const { mmPerM } = spec;
  const { active, bare, accessory } = spec._groups;
  const hasAcc = Boolean(spec.opts.details.crewAccessory && accessory);

  const activeMesh = groupsToSingleMesh(active);
  const parts = {
    exterior: {
      label: hasAcc ? `Postavička + příslušenství (${spec.accessoryNameCz})` : 'Samotná postavička ČS 1938',
      mesh: activeMesh,
      qa: activeMesh.verifyManifold(),
      submeshes: groupsToSubmeshes(active, mmPerM),
    },
  };

  if (hasAcc) {
    const bareMesh = groupsToSingleMesh(bare);
    const accMesh = groupsToSingleMesh(accessory);
    parts.postavicka = {
      label: 'Samotná postavička STL (bez příslušenství)',
      mesh: bareMesh,
      qa: bareMesh.verifyManifold(),
      submeshes: [], // hidden from 3D scene to prevent double rendering
    };
    parts.prislusenstvi = {
      label: `Pouze příslušenství STL (${spec.accessoryNameCz})`,
      mesh: accMesh,
      qa: accMesh.verifyManifold(),
      submeshes: [], // hidden from 3D scene to prevent double rendering
    };
  }

  return { spec, parts };
}

// ============================================================================
// LIVE ORTHOGRAPHIC CAD SVG PROJECTION (from actual 3D submeshes)
// ============================================================================
function hexToRgb(hex) {
  const h = String(hex || '#888888').replace('#', '');
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function shadeHex(hex, factor) {
  const [r, g, b] = hexToRgb(hex);
  const cl = (v) => Math.max(0, Math.min(255, Math.round(v * factor)));
  return `rgb(${cl(r)},${cl(g)},${cl(b)})`;
}

/**
 * Project 3D triangles orthographically with back-face culling, painter's depth sort & directional shading.
 * Views:
 *   - 'top'   (půdorys shora): looking from +Z -> (u = x, v = y, depth = z)
 *   - 'front' (nárys zpředu):  looking from +Y -> (u = -x, v = z, depth = y)
 *   - 'side'  (bokorys z boku): looking from +X -> (u = -y, v = z, depth = x)
 */
function renderOrthographicSVG(spec, view, title, subtitle) {
  const W = 780;
  const H = 500;
  const groups = spec._groups.active;
  const tris = [];

  let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
  const light = view === 'top' ? [0.25, 0.35, 0.90] : (view === 'front' ? [-0.35, 0.80, 0.48] : [0.80, -0.35, 0.48]);
  const lLen = Math.hypot(light[0], light[1], light[2]);
  const lx = light[0] / lLen, ly = light[1] / lLen, lz = light[2] / lLen;

  const projectPt = (p) => {
    if (view === 'top')   return [p[0], p[1], p[2]];
    if (view === 'front') return [-p[0], p[2], p[1]];
    return [-p[1], p[2], p[0]]; // side (+X looking toward origin)
  };

  for (const { field, color } of GROUP_META) {
    const mb = groups[field];
    if (!mb || !mb.faces.length) continue;
    for (const [i0, i1, i2] of mb.faces) {
      const a = mb.verts[i0], b = mb.verts[i1], c = mb.verts[i2];
      // 3D face normal
      const ex1 = b[0] - a[0], ey1 = b[1] - a[1], ez1 = b[2] - a[2];
      const ex2 = c[0] - a[0], ey2 = c[1] - a[1], ez2 = c[2] - a[2];
      const nx = ey1 * ez2 - ez1 * ey2;
      const ny = ez1 * ex2 - ex1 * ez2;
      const nz = ex1 * ey2 - ey1 * ex2;
      const nl = Math.hypot(nx, ny, nz);
      if (nl < 1e-9) continue;
      // Back-face cull relative to orthographic view vector
      const viewDot = view === 'top' ? nz : (view === 'front' ? ny : nx);
      if (viewDot <= 1e-6) continue;

      const pa = projectPt(a), pb = projectPt(b), pc = projectPt(c);
      const u0 = pa[0], v0 = pa[1], u1 = pb[0], v1 = pb[1], u2 = pc[0], v2 = pc[1];
      if (u0 < minU) minU = u0; if (u0 > maxU) maxU = u0;
      if (u1 < minU) minU = u1; if (u1 > maxU) maxU = u1;
      if (u2 < minU) minU = u2; if (u2 > maxU) maxU = u2;
      if (v0 < minV) minV = v0; if (v0 > maxV) maxV = v0;
      if (v1 < minV) minV = v1; if (v1 > maxV) maxV = v1;
      if (v2 < minV) minV = v2; if (v2 > maxV) maxV = v2;

      const ndl = Math.max(0, (nx * lx + ny * ly + nz * lz) / nl);
      const shade = 0.56 + 0.54 * ndl;
      tris.push({
        depth: (pa[2] + pb[2] + pc[2]) / 3,
        pts: [u0, v0, u1, v1, u2, v2],
        fill: shadeHex(color, shade),
        stroke: shadeHex(color, shade * 0.72),
      });
    }
  }

  tris.sort((a, b) => a.depth - b.depth);

  const spanU = Math.max(0.10, maxU - minU);
  const spanV = Math.max(0.10, maxV - minV);
  const padL = 120, padR = 110, padT = 82, padB = 92;
  const s = Math.min((W - padL - padR) / spanU, (H - padT - padB) / spanV);
  const drawW = spanU * s;
  const drawH = spanV * s;
  const x0 = padL + (W - padL - padR - drawW) * 0.5;
  const yBot = H - padB - (H - padT - padB - drawH) * 0.5;

  const mapU = (u) => x0 + (u - minU) * s;
  const mapV = (v) => yBot - (v - minV) * s;

  const paths = tris.map((t) => {
    const p0x = mapU(t.pts[0]).toFixed(1), p0y = mapV(t.pts[1]).toFixed(1);
    const p1x = mapU(t.pts[2]).toFixed(1), p1y = mapV(t.pts[3]).toFixed(1);
    const p2x = mapU(t.pts[4]).toFixed(1), p2y = mapV(t.pts[5]).toFixed(1);
    return `<polygon points="${p0x},${p0y} ${p1x},${p1y} ${p2x},${p2y}" fill="${t.fill}" stroke="${t.stroke}" stroke-width="0.35" stroke-linejoin="round"/>`;
  }).join('');

  const dimLabelH = fmtDual(spanU, spec.mmPerM);
  const dimLabelV = fmtDual(spanV, spec.mmPerM);
  const groundY = mapV(minV);
  const showGround = view !== 'top';

  const defsId = `csp-${spec.crewPose}-${view}`;
  const accTag = spec.opts.details.crewAccessory ? `+ příslušenství: ${spec.accessoryNameCz}` : 'pouze samotná postavička';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" class="cad-svg">
    ${svgDefs(defsId)}
    <rect width="${W}" height="${H}" fill="#11161d"/>
    <text x="24" y="30" fill="#dbe4ef" font-size="16" font-weight="700" font-family="system-ui,sans-serif">${title}</text>
    <text x="24" y="49" fill="#9fb0c3" font-size="11.5" font-family="system-ui,sans-serif">${subtitle} · Měřítko 1:${spec.scaleDenom} · ${accTag}</text>
    ${showGround ? `<line x1="${Math.max(40, x0 - 48).toFixed(1)}" y1="${groundY.toFixed(1)}" x2="${Math.min(W - 40, x0 + drawW + 48).toFixed(1)}" y2="${groundY.toFixed(1)}" stroke="#4e637a" stroke-width="1.4" stroke-dasharray="6,4"/>
    <text x="${Math.max(44, x0 - 44).toFixed(1)}" y="${(groundY - 5).toFixed(1)}" fill="#7e94ac" font-size="10" font-family="monospace">Z = 0,00 m</text>` : ''}
    <g>${paths}</g>
    ${dimLineH(x0, x0 + drawW, yBot + 32, dimLabelH)}
    ${dimLineV(x0 - 38, yBot - drawH, yBot, dimLabelV)}
    <text x="${W - 22}" y="${H - 18}" text-anchor="end" fill="#7e94ac" font-size="10.5" font-family="monospace">ŘOP2STL · ČS posádka 1938 · ${fmtM(spec.dimsM.wEars)}×${fmtM(spec.dimsM.dTotal)}×${fmtM(spec.dimsM.hTotal)} m</text>
  </svg>`;
}

export function renderCsPosadkaPlanSVG(spec) {
  return renderOrthographicSVG(spec, 'top', `${spec.roleNameCz} — Půdorys (shora)`, 'Pohled shora (+Z), pohled postavičky směrem nahoru (+Y)');
}

export function renderCsPosadkaFrontSVG(spec) {
  return renderOrthographicSVG(spec, 'front', `${spec.roleNameCz} — Nárys (zpředu)`, 'Čelní pohled (+Y → origin)');
}

export function renderCsPosadkaSideSVG(spec) {
  return renderOrthographicSVG(spec, 'side', `${spec.roleNameCz} — Bokorys (z boku)`, 'Boční pohled (+X → origin), pohled postavičky vlevo');
}
