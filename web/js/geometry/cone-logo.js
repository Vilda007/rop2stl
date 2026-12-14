// cone-logo.js — Watertight negative-deboss Traffic Cone logo (0.2 mm recess, constant size).
// Used on the underside of every Mode 2 ("Přesný tvar na LEČO dílky") piece.
// Narrowest feature >= 0.42 mm (> 0.4 mm nozzle extrusion width); total footprint 3.60 x 4.80 mm
// so it fits cleanly between 8.0 mm-pitch anti-studs on upper layers as well as flat bottoms.

import { ensureCCW, ensureCW } from './polygon-ops.js?v=202612132130';

export const CONE_LOGO_W = 3.60;
export const CONE_LOGO_H = 4.80;
export const CONE_LOGO_DEPTH = 0.20;

function roundedRectRing(cx, y0, w, h, r, segs = 3) {
  const hw = w / 2;
  const rr = Math.min(r, hw * 0.45, h * 0.45);
  const pts = [];
  const corners = [
    [cx + hw - rr, y0 + rr, -Math.PI / 2, 0],
    [cx + hw - rr, y0 + h - rr, 0, Math.PI / 2],
    [cx - hw + rr, y0 + h - rr, Math.PI / 2, Math.PI],
    [cx - hw + rr, y0 + rr, Math.PI, 1.5 * Math.PI],
  ];
  for (const [kx, ky, a0, a1] of corners) {
    for (let s = 0; s <= segs; s++) {
      const a = a0 + ((a1 - a0) * s) / segs;
      pts.push([kx + rr * Math.cos(a), ky + rr * Math.sin(a)]);
    }
  }
  return pts;
}

/**
 * Return the 4 CCW/CW polygon rings for the traffic cone logo centered at (cx, cy).
 * Each black region in the reference image becomes a 0.2 mm upward recess into the bottom face.
 */
export function getConeLogoShapes(cx, cy, rotated90 = false) {
  const yBase = -CONE_LOGO_H / 2;
  // Cone body trapezoid: y = 0.87..4.80, hw(0.87) = 1.40, hw(4.80) = 0.34
  const hwAt = (y) => 1.40 - ((y - 0.87) * (1.40 - 0.34)) / (4.80 - 0.87);

  const rawShapes = [
    // 1. Bottom base bar (y: 0.00..0.45, w: 3.60)
    roundedRectRing(0, yBase + 0.00, 3.60, 0.45, 0.16, 3),
    // 2. Bottom black band (y: 0.87..1.62)
    [
      [-hwAt(0.87), yBase + 0.87],
      [ hwAt(0.87), yBase + 0.87],
      [ hwAt(1.62), yBase + 1.62],
      [-hwAt(1.62), yBase + 1.62],
    ],
    // 3. Middle black band (y: 2.17..2.97)
    [
      [-hwAt(2.17), yBase + 2.17],
      [ hwAt(2.17), yBase + 2.17],
      [ hwAt(2.97), yBase + 2.97],
      [-hwAt(2.97), yBase + 2.97],
    ],
    // 4. Top black band with rounded top cap (y: 3.52..4.80)
    (() => {
      const yb = yBase + 3.52;
      const yt = yBase + 4.80;
      const rTop = 0.14;
      const hwB = hwAt(3.52);
      const hwT = hwAt(4.80) - rTop;
      const pts = [
        [-hwB, yb],
        [ hwB, yb],
      ];
      for (let s = 0; s <= 3; s++) {
        const a = (Math.PI / 2) * (s / 3);
        pts.push([hwT + rTop * Math.cos(a), yt - rTop + rTop * Math.sin(a)]);
      }
      for (let s = 0; s <= 3; s++) {
        const a = Math.PI / 2 + (Math.PI / 2) * (s / 3);
        pts.push([-hwT + rTop * Math.cos(a), yt - rTop + rTop * Math.sin(a)]);
      }
      return pts;
    })(),
  ];

  return rawShapes.map((ring) => {
    const mapped = ring.map(([lx, ly]) => {
      const px = rotated90 ? -ly : -lx;
      const py = rotated90 ? lx : ly;
      return [cx + px, cy + py];
    });
    return {
      ccw: ensureCCW(mapped),
      cw: ensureCW(mapped),
    };
  });
}

/**
 * Extrude the 0.2 mm negative recesses of the cone logo upward from zBot into the solid.
 */
export function extrudeConeLogoRecesses(mb, shapes, zBot, depth = CONE_LOGO_DEPTH) {
  const zCeil = zBot + depth;
  for (const sh of shapes) {
    const cw = sh.cw;
    for (let k = 0; k < cw.length; k++) {
      mb.addVerticalWall(cw[k], cw[(k + 1) % cw.length], zBot, zCeil);
    }
    mb.addHorizontalCap(sh.ccw, [], zCeil, false);
  }
}

function pointInPoly2D(px, py, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], yi = poly[i][1];
    const xj = poly[j][0], yj = poly[j][1];
    if (((yi > py) !== (yj > py)) && (px < ((xj - xi) * (py - yi)) / (yj - yi) + xi)) {
      inside = !inside;
    }
  }
  return inside;
}

function distToPolyEdges2D(px, py, poly) {
  let minD2 = Infinity;
  for (let i = 0, n = poly.length; i < n; i++) {
    const a = poly[i], b = poly[(i + 1) % n];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const l2 = dx * dx + dy * dy;
    let t = l2 > 1e-12 ? ((px - a[0]) * dx + (py - a[1]) * dy) / l2 : 0;
    if (t < 0) t = 0; else if (t > 1) t = 1;
    const qx = a[0] + t * dx, qy = a[1] + t * dy;
    const d2 = (px - qx) * (px - qx) + (py - qy) * (py - qy);
    if (d2 < minD2) minD2 = d2;
  }
  return Math.sqrt(minD2);
}

/**
 * Find a valid placement (cx, cy, rotated90) for the constant-size cone logo on a planar bottom cap,
 * strictly inside `outerPoly` (and outside any `existingHoles`), and clear of all `botSockets`!
 */
export function findConeLogoPlacement(outerPoly, existingHoles = [], botSockets = [], sockR = 2.60) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const [x, y] of outerPoly) {
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
  }
  const cx0 = (minX + maxX) / 2;
  const cy0 = (minY + maxY) / 2;
  const minSocketDist = sockR + 0.25;

  const isClear = (cx, cy, rot90) => {
    const shapes = getConeLogoShapes(cx, cy, rot90);
    for (const sh of shapes) {
      const ring = sh.ccw;
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i], b = ring[(i + 1) % ring.length];
        for (const [sx, sy] of [a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]]) {
          if (!pointInPoly2D(sx, sy, outerPoly)) return null;
          if (distToPolyEdges2D(sx, sy, outerPoly) < 0.25) return null;
          for (const h of existingHoles) {
            if (pointInPoly2D(sx, sy, h) || distToPolyEdges2D(sx, sy, h) < 0.25) return null;
          }
          for (const [bx, by] of botSockets) {
            if (Math.hypot(sx - bx, sy - by) < minSocketDist) return null;
          }
        }
      }
    }
    return shapes;
  };

  const candidates = [[cx0, cy0]];
  // Add midpoints between nearby anti-studs (intersections of the 8mm grid)
  for (let i = 0; i < botSockets.length; i++) {
    for (let j = i + 1; j < botSockets.length; j++) {
      const mx = (botSockets[i][0] + botSockets[j][0]) / 2;
      const my = (botSockets[i][1] + botSockets[j][1]) / 2;
      if (Math.hypot(botSockets[i][0] - botSockets[j][0], botSockets[i][1] - botSockets[j][1]) < 12.5) {
        candidates.push([mx, my], [mx, my + 0.45], [mx, my - 0.45], [mx + 0.45, my], [mx - 0.45, my]);
      }
    }
  }
  // Fine spiral grid around center
  const step = 1.0;
  for (let r = step; r <= Math.max(maxX - minX, maxY - minY) / 2; r += step) {
    for (let dx = -r; dx <= r; dx += step) {
      candidates.push([cx0 + dx, cy0 + r], [cx0 + dx, cy0 - r]);
    }
    for (let dy = -r + step; dy <= r - step; dy += step) {
      candidates.push([cx0 + r, cy0 + dy], [cx0 - r, cy0 + dy]);
    }
  }

  for (const rot90 of [false, true]) {
    for (const [cx, cy] of candidates) {
      const shapes = isClear(cx, cy, rot90);
      if (shapes) {
        return { cx, cy, rotated90: rot90, shapes };
      }
    }
  }
  return null;
}
