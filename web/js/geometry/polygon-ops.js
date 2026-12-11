// polygon-ops.js — 2D computational geometry, earcut triangulation with holes,
// safe polygon inward offsetting, and watertight 3D manifold mesh primitives.
// Pure ES module (works identically in Browser and Node.js).

export function signedArea(pts) {
  let a = 0;
  for (let i = 0, n = pts.length; i < n; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % n];
    a += x1 * y2 - x2 * y1;
  }
  return 0.5 * a;
}

export function ensureCCW(pts) {
  return signedArea(pts) < 0 ? [...pts].reverse() : [...pts];
}

export function ensureCW(pts) {
  return signedArea(pts) > 0 ? [...pts].reverse() : [...pts];
}

/**
 * Remove consecutive duplicate or near-duplicate points from a closed ring.
 */
export function cleanRing(pts, eps = 1e-6) {
  const out = [];
  for (const p of pts) {
    if (!out.length || Math.hypot(p[0] - out[out.length - 1][0], p[1] - out[out.length - 1][1]) > eps) {
      out.push([p[0], p[1]]);
    }
  }
  while (out.length > 2 && Math.hypot(out[0][0] - out[out.length - 1][0], out[0][1] - out[out.length - 1][1]) <= eps) {
    out.pop();
  }
  return out;
}

/**
 * Build a closed polygon with optional corner fillets.
 * Each spec entry is { x, y, r?: number, segs?: number }.
 */
export function buildFilletedPolygon(specs, defaultSegs = 8) {
  const n = specs.length;
  const pts = [];
  for (let i = 0; i < n; i++) {
    const prev = specs[(i - 1 + n) % n];
    const curr = specs[i];
    const next = specs[(i + 1) % n];
    const r = curr.r || 0;
    if (r <= 1e-6) {
      pts.push([curr.x, curr.y]);
      continue;
    }
    const v1x = prev.x - curr.x, v1y = prev.y - curr.y;
    const v2x = next.x - curr.x, v2y = next.y - curr.y;
    const l1 = Math.hypot(v1x, v1y), l2 = Math.hypot(v2x, v2y);
    if (l1 < 1e-6 || l2 < 1e-6) {
      pts.push([curr.x, curr.y]);
      continue;
    }
    const u1x = v1x / l1, u1y = v1y / l1;
    const u2x = v2x / l2, u2y = v2y / l2;
    const dot = Math.max(-1, Math.min(1, u1x * u2x + u1y * u2y));
    const angle = Math.acos(dot);
    if (Math.abs(Math.PI - angle) < 1e-4 || angle < 1e-4) {
      pts.push([curr.x, curr.y]);
      continue;
    }
    const tanHalf = Math.tan(angle / 2);
    const maxDist = Math.min(l1, l2) * 0.49;
    const dist = Math.min(r / tanHalf, maxDist);
    const effR = dist * tanHalf;
    const p1x = curr.x + u1x * dist, p1y = curr.y + u1y * dist;
    const p2x = curr.x + u2x * dist, p2y = curr.y + u2y * dist;

    // Bisector points from vertex toward circle center
    const bx = u1x + u2x, by = u1y + u2y;
    const bl = Math.hypot(bx, by);
    const centerDist = effR / Math.sin(angle / 2);
    const cx = curr.x + (bx / bl) * centerDist;
    const cy = curr.y + (by / bl) * centerDist;

    let a1 = Math.atan2(p1y - cy, p1x - cx);
    let a2 = Math.atan2(p2y - cy, p2x - cx);
    let da = a2 - a1;
    while (da > Math.PI) da -= 2 * Math.PI;
    while (da < -Math.PI) da += 2 * Math.PI;

    const segs = Math.max(2, curr.segs || defaultSegs);
    for (let s = 0; s <= segs; s++) {
      const a = a1 + (da * s) / segs;
      pts.push([cx + effR * Math.cos(a), cy + effR * Math.sin(a)]);
    }
  }
  return cleanRing(pts);
}

/**
 * Sample a closed CCW polygon uniformly by arc length into exactly N points.
 */
export function resampleRing(pts, N) {
  const n = pts.length;
  const cum = [0];
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    cum.push(cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = cum[n];
  const out = [];
  let seg = 0;
  for (let i = 0; i < N; i++) {
    const target = (total * i) / N;
    while (seg < n - 1 && cum[seg + 1] < target) seg++;
    const segLen = cum[seg + 1] - cum[seg];
    const t = segLen > 1e-12 ? (target - cum[seg]) / segLen : 0;
    const a = pts[seg], b = pts[(seg + 1) % n];
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  return out;
}

/**
 * Compute inward offset of a simple CCW polygon with miter clamping.
 * For thin protrusions (like bunker protective ears), pass per-vertex or
 * global inset and clamp smoothly so opposing edges never cross.
 */
export function offsetPolygonInward(ccwPts, inset, miterLimit = 2.0) {
  if (inset <= 1e-9) return ccwPts.map(p => [p[0], p[1]]);
  const n = ccwPts.length;
  const out = [];
  for (let i = 0; i < n; i++) {
    const prev = ccwPts[(i - 1 + n) % n];
    const curr = ccwPts[i];
    const next = ccwPts[(i + 1) % n];

    const e1x = curr[0] - prev[0], e1y = curr[1] - prev[1];
    const e2x = next[0] - curr[0], e2y = next[1] - curr[1];
    const l1 = Math.hypot(e1x, e1y) || 1;
    const l2 = Math.hypot(e2x, e2y) || 1;
    // For CCW polygon, inward normal of edge (dx, dy) is (-dy, dx) / len
    const n1x = -e1y / l1, n1y = e1x / l1;
    const n2x = -e2y / l2, n2y = e2x / l2;

    let bx = n1x + n2x, by = n1y + n2y;
    const bl2 = bx * bx + by * by;
    if (bl2 < 1e-10) {
      out.push([curr[0] + n1x * inset, curr[1] + n1y * inset]);
      continue;
    }
    const bl = Math.sqrt(bl2);
    bx /= bl; by /= bl;
    const denom = bx * n1x + by * n1y;
    const miter = denom > 1e-4 ? Math.min(inset / denom, inset * miterLimit) : inset;
    out.push([curr[0] + bx * miter, curr[1] + by * miter]);
  }
  return out;
}

// =========================================================================
// Earcut-style 2D polygon triangulation with holes (self-contained, exact)
// =========================================================================

function cross2(ax, ay, bx, by, cx, cy) {
  return (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
}

function pointInTri(px, py, ax, ay, bx, by, cx, cy) {
  const c1 = cross2(ax, ay, bx, by, px, py);
  const c2 = cross2(bx, by, cx, cy, px, py);
  const c3 = cross2(cx, cy, ax, ay, px, py);
  return c1 >= -1e-11 && c2 >= -1e-11 && c3 >= -1e-11;
}

/**
 * Bridge a single CW hole into a CCW outer ring by finding the rightmost hole
 * vertex and a mutually visible outer vertex (Eberly algorithm).
 */
function bridgeHole(outer, hole) {
  // Find rightmost vertex in hole (tie-break by highest y)
  let hIdx = 0;
  for (let i = 1; i < hole.length; i++) {
    if (hole[i][0] > hole[hIdx][0] || (hole[i][0] === hole[hIdx][0] && hole[i][1] > hole[hIdx][1])) {
      hIdx = i;
    }
  }
  const [mx, my] = hole[hIdx];

  // Shoot horizontal ray +X from M to find closest intersection with outer edges
  let bestX = Infinity;
  let bestEdgeIdx = -1;
  const n = outer.length;
  for (let i = 0; i < n; i++) {
    const a = outer[i], b = outer[(i + 1) % n];
    // For CCW outer, a rightward ray escaping interior ONLY crosses edges going UPWARD (a.y <= my < b.y)!
    // Testing downward edges as well would falsely hit the reverse half of an existing zero-width hole bridge.
    if (a[1] <= my && b[1] > my) {
      const t = (my - a[1]) / (b[1] - a[1]);
      const ix = a[0] + t * (b[0] - a[0]);
      if (ix >= mx - 1e-9 && ix < bestX - 1e-11) {
        bestX = ix;
        bestEdgeIdx = i;
      }
    }
  }
  if (bestEdgeIdx === -1) {
    // Fallback: nearest vertex to the right (or overall nearest)
    let minD = Infinity, bestV = 0;
    for (let i = 0; i < n; i++) {
      const d = Math.hypot(outer[i][0] - mx, outer[i][1] - my);
      if (d < minD) { minD = d; bestV = i; }
    }
    return spliceRings(outer, bestV, hole, hIdx);
  }

  const ea = outer[bestEdgeIdx], eb = outer[(bestEdgeIdx + 1) % n];
  // Candidate visible vertex P = endpoint of edge with larger x (tie-break vertical edges by closer Y)
  let pIdx = Math.abs(ea[0] - eb[0]) < 1e-9
    ? (Math.abs(ea[1] - my) <= Math.abs(eb[1] - my) ? bestEdgeIdx : (bestEdgeIdx + 1) % n)
    : (ea[0] > eb[0] ? bestEdgeIdx : (bestEdgeIdx + 1) % n);
  const [px, py] = outer[pIdx];

  // Check if any reflex vertex of outer lies strictly inside triangle (M, I, P)
  const ix = bestX, iy = my;
  let chosenIdx = pIdx;
  let bestAngle = Infinity;
  let bestDist = Infinity;

  for (let i = 0; i < n; i++) {
    if (i === pIdx) continue;
    const prev = outer[(i - 1 + n) % n];
    const curr = outer[i];
    const next = outer[(i + 1) % n];
    // Reflex vertex in CCW ring has cross < 0
    if (cross2(prev[0], prev[1], curr[0], curr[1], next[0], next[1]) >= 1e-11) continue;
    if (curr[0] < mx - 1e-9) continue;

    // Check if curr is inside triangle (M, I, P)
    const areaMIP = cross2(mx, my, ix, iy, px, py);
    let inside = false;
    if (areaMIP > 1e-11) {
      inside = pointInTri(curr[0], curr[1], mx, my, ix, iy, px, py);
    } else if (areaMIP < -1e-11) {
      inside = pointInTri(curr[0], curr[1], mx, my, px, py, ix, iy);
    }
    if (inside) {
      const ang = Math.abs(Math.atan2(curr[1] - my, curr[0] - mx));
      const dist = Math.hypot(curr[0] - mx, curr[1] - my);
      if (ang < bestAngle - 1e-9 || (Math.abs(ang - bestAngle) <= 1e-9 && dist < bestDist)) {
        bestAngle = ang;
        bestDist = dist;
        chosenIdx = i;
      }
    }
  }
  return spliceRings(outer, chosenIdx, hole, hIdx);
}

function spliceRings(outer, oIdx, hole, hIdx) {
  const res = [];
  for (let i = 0; i <= oIdx; i++) res.push(outer[i]);
  for (let i = 0; i < hole.length; i++) res.push(hole[(hIdx + i) % hole.length]);
  res.push(hole[hIdx]);
  res.push(outer[oIdx]);
  for (let i = oIdx + 1; i < outer.length; i++) res.push(outer[i]);
  return res;
}

/**
 * Triangulate a 2D polygon (outer CCW ring + optional CW/CCW holes).
 * Returns { points: [[x,y], ...], triangles: [[i,j,k], ...] } where triangle indices
 * refer to `points` (which starts with all outer points, then each hole's points in order!).
 */
export function triangulatePolygon(outerRing, holeRings = []) {
  const outer = ensureCCW(outerRing);
  const holes = holeRings.map(h => ensureCW(h));

  // Track original point indices so returned triangles share EXACT boundary indices!
  const points = [];
  const outerTagged = outer.map(p => {
    const idx = points.length;
    points.push([p[0], p[1]]);
    return [p[0], p[1], idx];
  });

  // Sort holes by rightmost X descending (required by Eberly algorithm)
  const holesTagged = holes.map(h => {
    let maxX = -Infinity;
    const tagged = h.map(p => {
      if (p[0] > maxX) maxX = p[0];
      const idx = points.length;
      points.push([p[0], p[1]]);
      return [p[0], p[1], idx];
    });
    return { maxX, tagged };
  });
  holesTagged.sort((a, b) => b.maxX - a.maxX);

  let poly = outerTagged;
  for (const h of holesTagged) {
    poly = bridgeHole(poly, h.tagged);
  }

  // Ear clipping on simple (possibly bridge-touching) CCW polygon
  const work = poly.slice();
  const tris = [];
  let guard = work.length * work.length + 100;

  while (work.length > 3 && guard-- > 0) {
    let earFound = false;
    const m = work.length;
    for (let i = 0; i < m; i++) {
      const a = work[(i - 1 + m) % m];
      const b = work[i];
      const c = work[(i + 1) % m];
      const area = cross2(a[0], a[1], b[0], b[1], c[0], c[1]);
      if (area <= 1e-11) continue; // reflex or collinear

      // Verify no other vertex lies inside triangle (a, b, c)
      let hasInside = false;
      for (let j = 0; j < m; j++) {
        if (j === (i - 1 + m) % m || j === i || j === (i + 1) % m) continue;
        const p = work[j];
        // Ignore bridge vertices coincident with a, b, or c
        if (p[2] === a[2] || p[2] === b[2] || p[2] === c[2]) continue;
        if (Math.hypot(p[0] - a[0], p[1] - a[1]) < 1e-10 ||
            Math.hypot(p[0] - b[0], p[1] - b[1]) < 1e-10 ||
            Math.hypot(p[0] - c[0], p[1] - c[1]) < 1e-10) continue;
        if (pointInTri(p[0], p[1], a[0], a[1], b[0], b[1], c[0], c[1])) {
          hasInside = true;
          break;
        }
      }
      if (!hasInside) {
        if (a[2] !== b[2] && b[2] !== c[2] && c[2] !== a[2]) {
          tris.push([a[2], b[2], c[2]]);
        }
        work.splice(i, 1);
        earFound = true;
        break;
      }
    }
    if (!earFound) {
      // Remove any zero-area collinear vertex to unblock degenerate bridge cases
      let removed = false;
      for (let i = 0; i < work.length; i++) {
        const a = work[(i - 1 + work.length) % work.length];
        const b = work[i];
        const c = work[(i + 1) % work.length];
        if (Math.abs(cross2(a[0], a[1], b[0], b[1], c[0], c[1])) <= 1e-9) {
          work.splice(i, 1);
          removed = true;
          break;
        }
      }
      if (!removed) break;
    }
  }
  if (work.length === 3) {
    const [a, b, c] = work;
    if (a[2] !== b[2] && b[2] !== c[2] && c[2] !== a[2]) {
      tris.push([a[2], b[2], c[2]]);
    }
  }
  return { points, triangles: tris };
}

// =========================================================================
// Watertight 3D MeshBuilder (vertex-welded, outward-wound, verifiable)
// =========================================================================

export class MeshBuilder {
  constructor(weldEps = 1e-6) {
    this.verts = [];    // [[x,y,z], ...]
    this.faces = [];    // [[i,j,k], ...]
    this.weldEps = weldEps;
    this._vmap = new Map();
  }

  _key(x, y, z) {
    const q = 1 / this.weldEps;
    return `${Math.round(x * q)},${Math.round(y * q)},${Math.round(z * q)}`;
  }

  addVertex(x, y, z) {
    const k = this._key(x, y, z);
    let idx = this._vmap.get(k);
    if (idx === undefined) {
      idx = this.verts.length;
      this.verts.push([x, y, z]);
      this._vmap.set(k, idx);
    }
    return idx;
  }

  addTri(i0, i1, i2) {
    if (i0 === i1 || i1 === i2 || i2 === i0) return;
    const a = this.verts[i0], b = this.verts[i1], c = this.verts[i2];
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    if (nx * nx + ny * ny + nz * nz < 1e-20) return; // skip zero-area sliver
    this.faces.push([i0, i1, i2]);
  }

  /** Add quad (p0,p1,p2,p3) in CCW outward order. */
  addQuadPts(p0, p1, p2, p3) {
    const i0 = this.addVertex(p0[0], p0[1], p0[2]);
    const i1 = this.addVertex(p1[0], p1[1], p1[2]);
    const i2 = this.addVertex(p2[0], p2[1], p2[2]);
    const i3 = this.addVertex(p3[0], p3[1], p3[2]);
    this.addTri(i0, i1, i2);
    this.addTri(i0, i2, i3);
  }

  addQuadIdx(i0, i1, i2, i3) {
    this.addTri(i0, i1, i2);
    this.addTri(i0, i2, i3);
  }

  /**
   * Add a flat horizontal cap of a 2D polygon (with optional holes) at z.
   * up = true => normal +Z; up = false => normal -Z.
   */
  addHorizontalCap(outerRing, holeRings, z, up = true) {
    const { points, triangles } = triangulatePolygon(outerRing, holeRings);
    const vIdx = points.map(([x, y]) => this.addVertex(x, y, z));
    for (const [a, b, c] of triangles) {
      if (up) this.addTri(vIdx[a], vIdx[b], vIdx[c]);
      else this.addTri(vIdx[a], vIdx[c], vIdx[b]);
    }
  }

  /**
   * Add a vertical wall segment from 2D point A to 2D point B between z0 and z1.
   * For a CCW outer ring (A -> B), outward normal is to the right of A->B,
   * so outward CCW quad is (A,z0) -> (B,z0) -> (B,z1) -> (A,z1).
   * For a CW hole ring (A -> B), right of A->B points INTO the hole (away from solid!),
   * so the EXACT SAME formula produces outward normals for both CCW outer & CW hole!
   */
  addVerticalWall(a, b, z0, z1) {
    this.addQuadPts([a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], [a[0], a[1], z1]);
  }

  /**
   * Add a vertical wall segment from A to B (zBot..zTop) WITH one or more rectangular openings!
   * Each opening is { u0, u1, z0, z1 } where 0 < u0 < u1 < 1 and zBot < z0 < z1 < zTop.
   * Uses a conformal 4-trapezoid picture-frame per opening so the outer boundary stays strictly
   * 4-cornered (ZERO extra vertices on zBot, zTop, or side edges => ZERO T-junctions!).
   */
  addVerticalWallWithOpenings(a, b, zBot, zTop, openings) {
    if (!openings || openings.length === 0) {
      this.addVerticalWall(a, b, zBot, zTop);
      return;
    }
    const lerp = (u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
    const sorted = [...openings].sort((p, q) => p.u0 - q.u0);

    // For multiple openings on one wall, split into consecutive vertical panels at midpoints
    for (let k = 0; k < sorted.length; k++) {
      const op = sorted[k];
      const uL = k === 0 ? 0 : (sorted[k - 1].u1 + op.u0) / 2;
      const uR = k === sorted.length - 1 ? 1 : (op.u1 + sorted[k + 1].u0) / 2;
      const pL = lerp(uL), pR = lerp(uR);
      const o0 = lerp(op.u0), o1 = lerp(op.u1);

      const bl = [pL[0], pL[1], zBot];
      const br = [pR[0], pR[1], zBot];
      const tr = [pR[0], pR[1], zTop];
      const tl = [pL[0], pL[1], zTop];

      const ibl = [o0[0], o0[1], op.z0];
      const ibr = [o1[0], o1[1], op.z0];
      const itr = [o1[0], o1[1], op.z1];
      const itl = [o0[0], o0[1], op.z1];

      // 4 conformal trapezoids (CCW outward)
      this.addQuadPts(bl, br, ibr, ibl); // bottom
      this.addQuadPts(br, tr, itr, ibr); // right
      this.addQuadPts(tr, tl, itl, itr); // top
      this.addQuadPts(tl, bl, ibl, itl); // left
    }
  }

  /**
   * Add a vertical wall segment from A to B (zBot..zTop) WITH a circular/elliptical opening
   * AND optional additional rectangular openings `extraRectOps` (`[{ u0, u1, z0, z1 }, ...]`).
   * Uses exact 2D polygon-with-holes triangulation in the wall's (u, z) plane so outer boundary
   * stays strictly 4-cornered (ZERO T-junctions!) and returns the 3D ring points of the circular opening
   * (CCW viewed from outside).
   */
  addVerticalWallWithCircularOpening(a, b, zBot, zTop, uCenter, zCenter, rU, rZ, segs = 12, extraRectOps = null) {
    const outer2D = [[0, zBot], [1, zBot], [1, zTop], [0, zTop]];
    const holeCCW = [];
    for (let i = 0; i < segs; i++) {
      const ang = (2 * Math.PI * i) / segs;
      holeCCW.push([uCenter + rU * Math.cos(ang), zCenter + rZ * Math.sin(ang)]);
    }
    const holes = [ensureCW(holeCCW)];
    if (extraRectOps && extraRectOps.length > 0) {
      for (const op of extraRectOps) {
        holes.push(ensureCW([
          [op.u0, op.z0],
          [op.u1, op.z0],
          [op.u1, op.z1],
          [op.u0, op.z1],
        ]));
      }
    }
    const { points, triangles } = triangulatePolygon(outer2D, holes);
    const to3D = ([u, z]) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, z];
    const vIdx = points.map(p => {
      const q = to3D(p);
      return this.addVertex(q[0], q[1], q[2]);
    });
    for (const [i0, i1, i2] of triangles) {
      this.addTri(vIdx[i0], vIdx[i1], vIdx[i2]);
    }
    // Return 3D points of the circular hole in CCW order viewed from OUTSIDE the wall
    return holeCCW.map(to3D);
  }

  /**
   * Connect a sequence of N-corner rings [r0, r1, ..., rk] (each ordered CCW viewed from outside opening)
   * into a watertight tunnel (or blind pocket if closeBack = true).
   */
  addPolyTunnel(rings, closeBack = false) {
    if (rings.length < 2) return;
    const N = rings[0].length;
    for (let s = 0; s < rings.length - 1; s++) {
      const ra = rings[s], rb = rings[s + 1];
      for (let c = 0; c < N; c++) {
        const c2 = (c + 1) % N;
        this.addQuadPts(ra[c], ra[c2], rb[c2], rb[c]);
      }
    }
    if (closeBack) {
      const last = rings[rings.length - 1];
      // Fan from centroid of last ring (viewed from outside -> outward normal)
      let cx = 0, cy = 0, cz = 0;
      for (const p of last) { cx += p[0]; cy += p[1]; cz += p[2]; }
      const cIdx = this.addVertex(cx / N, cy / N, cz / N);
      for (let c = 0; c < N; c++) {
        const c2 = (c + 1) % N;
        this.addTri(cIdx, this.addVertex(...last[c]), this.addVertex(...last[c2]));
      }
    }
  }

  /**
   * Add a closed watertight hemisphere (dome / mushroom cap) resting on z = cz, rising to cz + r.
   */
  addHemisphere(cx, cy, cz, r, latSegs = 6, lonSegs = 16) {
    const topIdx = this.addVertex(cx, cy, cz + r);
    const botCenter = this.addVertex(cx, cy, cz);
    const rings = [];
    for (let i = 1; i <= latSegs; i++) {
      const phi = (Math.PI / 2) * (i / latSegs); // 0 = top pole, PI/2 = equator at z = cz
      const z = cz + r * Math.cos(phi);
      const sr = r * Math.sin(phi);
      const ring = [];
      for (let j = 0; j < lonSegs; j++) {
        const th = (2 * Math.PI * j) / lonSegs;
        ring.push(this.addVertex(cx + sr * Math.cos(th), cy + sr * Math.sin(th), z));
      }
      rings.push(ring);
    }
    // Top pole fan
    for (let j = 0; j < lonSegs; j++) {
      const j2 = (j + 1) % lonSegs;
      this.addTri(topIdx, rings[0][j], rings[0][j2]);
    }
    // Latitude bands
    for (let i = 0; i < rings.length - 1; i++) {
      for (let j = 0; j < lonSegs; j++) {
        const j2 = (j + 1) % lonSegs;
        this.addQuadIdx(rings[i][j], rings[i + 1][j], rings[i + 1][j2], rings[i][j2]);
      }
    }
    // Flat bottom cap at z = cz (facing -Z)
    const eq = rings[rings.length - 1];
    for (let j = 0; j < lonSegs; j++) {
      const j2 = (j + 1) % lonSegs;
      this.addTri(botCenter, eq[j2], eq[j]);
    }
  }

  /**
   * Add a closed watertight tapered cylinder (limb / barrel / pipe) from 3D point p0 (r0) to p1 (r1).
   */
  addLimb(p0, p1, r0, r1 = r0, segs = 10) {
    const dx = p1[0] - p0[0], dy = p1[1] - p0[1], dz = p1[2] - p0[2];
    const len = Math.hypot(dx, dy, dz);
    if (len < 1e-6) return;
    const ax = dx / len, ay = dy / len, az = dz / len;
    // Build orthonormal basis (u, v, axis)
    let ux, uy, uz;
    if (Math.abs(az) < 0.9) {
      ux = -ay; uy = ax; uz = 0;
    } else {
      ux = 0; uy = -az; uz = ay;
    }
    const ul = Math.hypot(ux, uy, uz);
    ux /= ul; uy /= ul; uz /= ul;
    const vx = ay * uz - az * uy;
    const vy = az * ux - ax * uz;
    const vz = ax * uy - ay * ux;

    const ring0 = [], ring1 = [];
    for (let i = 0; i < segs; i++) {
      const th = (2 * Math.PI * i) / segs;
      const c = Math.cos(th), s = Math.sin(th);
      const nx = ux * c + vx * s, ny = uy * c + vy * s, nz = uz * c + vz * s;
      ring0.push(this.addVertex(p0[0] + nx * r0, p0[1] + ny * r0, p0[2] + nz * r0));
      ring1.push(this.addVertex(p1[0] + nx * r1, p1[1] + ny * r1, p1[2] + nz * r1));
    }
    const c0 = this.addVertex(p0[0], p0[1], p0[2]);
    const c1 = this.addVertex(p1[0], p1[1], p1[2]);
    for (let i = 0; i < segs; i++) {
      const j = (i + 1) % segs;
      this.addQuadIdx(ring0[i], ring0[j], ring1[j], ring1[i]);
      this.addTri(c0, ring0[j], ring0[i]);
      this.addTri(c1, ring1[i], ring1[j]);
    }
  }

  /**
   * Connect a sequence of 4-corner rectangular rings [r0, r1, ..., rk] to form a watertight
   * tunnel or blind stepped pocket.
   * Each ring is 4 points [BL, BR, TR, TL] ordered CCW when viewed from OUTSIDE the wall
   * (matching the opening cutout on an outer/inner vertical wall where BL=(p0,z0), BR=(p1,z0), TR=(p1,z1), TL=(p0,z1)).
   * Going from r_i to r_{i+1} inward into the wall: the tunnel interior faces INWARD toward the tunnel axis,
   * so quad (r_i[c], r_{i+1}[c], r_{i+1}[c+1], r_i[c+1]) has outward normal pointing INTO the tunnel!
   * If `closeBack` is true, caps the last ring facing back out toward the opening.
   */
  addSteppedTunnel(rings, closeBack = false) {
    for (let s = 0; s < rings.length - 1; s++) {
      const ra = rings[s];
      const rb = rings[s + 1];
      for (let c = 0; c < 4; c++) {
        const c2 = (c + 1) % 4;
        // Outward normal points INTO the tunnel cavity (matches wall opening edge reversal!)
        this.addQuadPts(ra[c], ra[c2], rb[c2], rb[c]);
      }
    }
    if (closeBack && rings.length > 0) {
      const last = rings[rings.length - 1];
      // Viewed from outside (opening side), [BL, BR, TR, TL] is CCW -> normal points toward outside!
      this.addQuadPts(last[0], last[1], last[2], last[3]);
    }
  }

  /**
   * Add a closed watertight extruded polygon (with optional holes) from z0 to z1.
   */
  addExtrudedPoly(outerRing, holeRings, z0, z1) {
    const outer = ensureCCW(cleanRing(outerRing));
    const holes = (holeRings || []).map(h => ensureCW(cleanRing(h)));
    this.addHorizontalCap(outer, holes, z0, false);
    this.addHorizontalCap(outer, holes, z1, true);
    for (let i = 0; i < outer.length; i++) {
      this.addVerticalWall(outer[i], outer[(i + 1) % outer.length], z0, z1);
    }
    for (const h of holes) {
      for (let i = 0; i < h.length; i++) {
        this.addVerticalWall(h[i], h[(i + 1) % h.length], z0, z1);
      }
    }
  }

  /**
   * Add a closed axis-aligned box [x0,x1] x [y0,y1] x [z0,z1].
   */
  addBox(x0, y0, z0, x1, y1, z1) {
    const ax = Math.min(x0, x1), bx = Math.max(x0, x1);
    const ay = Math.min(y0, y1), by = Math.max(y0, y1);
    const az = Math.min(z0, z1), bz = Math.max(z0, z1);
    if (bx - ax < 1e-7 || by - ay < 1e-7 || bz - az < 1e-7) return;
    this.addExtrudedPoly([[ax, ay], [bx, ay], [bx, by], [ax, by]], [], az, bz);
  }

  /**
   * Add a closed box rotated around Z by angle `theta` (rad), centered at (cx, cy), size (sx, sy), z in [z0, z1].
   */
  addRotatedBox(cx, cy, sx, sy, theta, z0, z1) {
    const c = Math.cos(theta), s = Math.sin(theta);
    const hx = sx / 2, hy = sy / 2;
    const corners = [[-hx, -hy], [hx, -hy], [hx, hy], [-hx, hy]].map(([lx, ly]) => [
      cx + lx * c - ly * s,
      cy + lx * s + ly * c,
    ]);
    this.addExtrudedPoly(corners, [], z0, z1);
  }

  /**
   * Add a closed watertight cylinder along Z at (cx, cy), radius r, from z0 to z1.
   */
  addCylinder(cx, cy, r, z0, z1, segs = 20) {
    const ring = [];
    for (let i = 0; i < segs; i++) {
      const a = (2 * Math.PI * i) / segs;
      ring.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
    this.addExtrudedPoly(ring, [], z0, z1);
  }

  /**
   * Add a closed watertight frustum / cone along Z at (cx, cy), radii r0 (bottom) and r1 (top).
   */
  addFrustum(cx, cy, r0, r1, z0, z1, segs = 16) {
    const bot = [], top = [];
    for (let i = 0; i < segs; i++) {
      const a = (2 * Math.PI * i) / segs;
      const ca = Math.cos(a), sa = Math.sin(a);
      bot.push([cx + r0 * ca, cy + r0 * sa]);
      top.push([cx + r1 * ca, cy + r1 * sa]);
    }
    if (r0 > 1e-6) this.addHorizontalCap(bot, [], z0, false);
    if (r1 > 1e-6) this.addHorizontalCap(top, [], z1, true);
    for (let i = 0; i < segs; i++) {
      const j = (i + 1) % segs;
      const a0 = [bot[i][0], bot[i][1], z0];
      const b0 = [bot[j][0], bot[j][1], z0];
      const b1 = [top[j][0], top[j][1], z1];
      const a1 = [top[i][0], top[i][1], z1];
      if (r0 > 1e-6 && r1 > 1e-6) {
        this.addQuadPts(a0, b0, b1, a1);
      } else if (r1 <= 1e-6) {
        this.addTri(this.addVertex(...a0), this.addVertex(...b0), this.addVertex(cx, cy, z1));
      } else {
        this.addTri(this.addVertex(cx, cy, z0), this.addVertex(...b1), this.addVertex(...a1));
      }
    }
  }

  /**
   * Add a closed watertight UV sphere (for crew figure heads, etc.).
   */
  addSphere(cx, cy, cz, r, latSegs = 8, lonSegs = 14) {
    const topIdx = this.addVertex(cx, cy, cz + r);
    const botIdx = this.addVertex(cx, cy, cz - r);
    const rings = [];
    for (let i = 1; i < latSegs; i++) {
      const phi = (Math.PI * i) / latSegs; // 0 = +Z pole, PI = -Z pole
      const z = cz + r * Math.cos(phi);
      const sr = r * Math.sin(phi);
      const ring = [];
      for (let j = 0; j < lonSegs; j++) {
        const th = (2 * Math.PI * j) / lonSegs;
        ring.push(this.addVertex(cx + sr * Math.cos(th), cy + sr * Math.sin(th), z));
      }
      rings.push(ring);
    }
    // Top cap
    for (let j = 0; j < lonSegs; j++) {
      const j2 = (j + 1) % lonSegs;
      this.addTri(topIdx, rings[0][j], rings[0][j2]);
    }
    // Middle quads
    for (let i = 0; i < rings.length - 1; i++) {
      for (let j = 0; j < lonSegs; j++) {
        const j2 = (j + 1) % lonSegs;
        this.addQuadIdx(rings[i][j], rings[i + 1][j], rings[i + 1][j2], rings[i][j2]);
      }
    }
    // Bottom cap
    const last = rings[rings.length - 1];
    for (let j = 0; j < lonSegs; j++) {
      const j2 = (j + 1) % lonSegs;
      this.addTri(last[j], botIdx, last[j2]);
    }
  }

  /**
   * Add a seamless lofted stack of CCW 2D rings: rings = [{ z, pts }, ...]
   * All rings MUST have the same number of points and aligned start points!
   * Optionally caps bottom and/or top.
   */
  addLoft(rings, capBottom = true, capTop = true) {
    if (rings.length < 2) return;
    const N = rings[0].pts.length;
    const vRings = rings.map(r => r.pts.map(([x, y]) => this.addVertex(x, y, r.z)));
    for (let i = 0; i < rings.length - 1; i++) {
      const ra = vRings[i], rb = vRings[i + 1];
      for (let j = 0; j < N; j++) {
        const j2 = (j + 1) % N;
        this.addQuadIdx(ra[j], ra[j2], rb[j2], rb[j]);
      }
    }
    if (capBottom) this.addHorizontalCap(rings[0].pts, [], rings[0].z, false);
    if (capTop) this.addHorizontalCap(rings[rings.length - 1].pts, [], rings[rings.length - 1].z, true);
  }

  /**
   * Merge another MeshBuilder into this one, optionally scaling by `scaleFactor` (e.g. m -> mm).
   */
  mergeFrom(other, scaleFactor = 1.0) {
    const idxMap = other.verts.map(([x, y, z]) =>
      this.addVertex(x * scaleFactor, y * scaleFactor, z * scaleFactor)
    );
    for (const [a, b, c] of other.faces) {
      this.addTri(idxMap[a], idxMap[b], idxMap[c]);
    }
  }

  /**
   * Export flat Float32Array of triangle vertex positions (length = faces.length * 9),
   * scaled by `scaleFactor` (default 1.0).
   */
  toPositionArray(scaleFactor = 1.0) {
    const out = new Float32Array(this.faces.length * 9);
    let k = 0;
    for (const [i0, i1, i2] of this.faces) {
      const a = this.verts[i0], b = this.verts[i1], c = this.verts[i2];
      out[k++] = a[0] * scaleFactor; out[k++] = a[1] * scaleFactor; out[k++] = a[2] * scaleFactor;
      out[k++] = b[0] * scaleFactor; out[k++] = b[1] * scaleFactor; out[k++] = b[2] * scaleFactor;
      out[k++] = c[0] * scaleFactor; out[k++] = c[1] * scaleFactor; out[k++] = c[2] * scaleFactor;
    }
    return out;
  }

  /**
   * Verify watertightness, consistent orientation (every directed half-edge matched
   * by its reverse half-edge), bounding box, and positive signed volume.
   */
  verifyManifold() {
    const dirEdges = new Map();
    let vol6 = 0;
    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;

    for (const [x, y, z] of this.verts) {
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
      if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
    }

    for (const [i0, i1, i2] of this.faces) {
      const a = this.verts[i0], b = this.verts[i1], c = this.verts[i2];
      vol6 += a[0] * (b[1] * c[2] - b[2] * c[1])
            - a[1] * (b[0] * c[2] - b[2] * c[0])
            + a[2] * (b[0] * c[1] - b[1] * c[0]);
      for (const [u, v] of [[i0, i1], [i1, i2], [i2, i0]]) {
        const key = `${u},${v}`;
        dirEdges.set(key, (dirEdges.get(key) || 0) + 1);
      }
    }

    let boundaryEdges = 0;
    let nonManifoldEdges = 0;
    for (const [key, count] of dirEdges.entries()) {
      const [u, v] = key.split(',');
      const rev = dirEdges.get(`${v},${u}`) || 0;
      if (count !== 1 || rev !== 1) {
        if (count === 1 && rev === 0) boundaryEdges++;
        else nonManifoldEdges++;
      }
    }

    const volume = vol6 / 6;
    const watertight = boundaryEdges === 0 && nonManifoldEdges === 0 && this.faces.length > 0 && volume > 0;
    return {
      watertight,
      boundaryEdges,
      nonManifoldEdges,
      vertices: this.verts.length,
      triangles: this.faces.length,
      volume,
      bbox: {
        min: [minX, minY, minZ],
        max: [maxX, maxY, maxZ],
        size: [maxX - minX, maxY - minY, maxZ - minZ],
      },
    };
  }
}

// ==== LEGO studs — volitelná LEGO podlaha (studs pro minifigky, LEPSO standardní rozměry v mm) ====
// Pitch 8 mm, stud r 2.4 mm, h 1.7 mm (absolutní mm — nezávislé na mmPerM, aby na ně šli
// navléknout skuteční LEGO minifigci). Studs se "vaří" (weld) do horní čelo podlahové desky:
// top face dostane otvor po obvodu studu (hole ring) a stud = boční stěny + čepice bez dna.
export const LEGO_PITCH = 8;    // rozteč výstupků [mm]
export const LEGO_R     = 2.4;  // poloměr studu [mm]
export const LEGO_H     = 1.7;  // výška studu [mm]
export const LEGO_MARGIN = 4.0; // minimální vzdálenost osy studu od stěny/otvoru [mm]

function _segDist2(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const L2 = dx * dx + dy * dy;
  let t = L2 > 1e-12 ? ((px - ax) * dx + (py - ay) * dy) / L2 : 0;
  t = Math.max(0, Math.min(1, t));
  const qx = ax + t * dx - px, qy = ay + t * dy - py;
  return qx * qx + qy * qy;
}

function _pointInRing(px, py, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], yi = ring[i][1], xj = ring[j][0], yj = ring[j][1];
    if (((yi > py) !== (yj > py)) && (px < ((xj - xi) * (py - yi)) / (yj - yi) + xi)) inside = !inside;
  }
  return inside;
}

/** CCW 12gon kruh studu na [x, y]. */
export function legoStudRing(x, y, segs = 12, r = LEGO_R / 11.49) {
  const pts = [];
  for (let k = 0; k < segs; k++) {
    const a = (2 * Math.PI * k) / segs;
    pts.push([x + r * Math.cos(a), y + r * Math.sin(a)]);
  }
  return pts;
}

/** Přidá jeden stud (bez dna — dno je welded na otvor v top face podlahy). */
export function mbAddStud(mb, ringCCW, zBase, h = LEGO_H / 11.49) {
  for (let i = 0; i < ringCCW.length; i++)
    mb.addVerticalWall(ringCCW[i], ringCCW[(i + 1) % ringCCW.length], zBase, zBase + h);
  mb.addHorizontalCap(ringCCW, [], zBase + h, true);
}

/**
 * Horní čelo podlahové desky, volitelně s LEGO studs (lego=true), jinak klasická cap.
 * studs se vynechávají u stěn a otvorů (LEGO_MARGIN), stud dno = welded na otvor v capě.
 */
export function addLegoFloorTop(mb, outerCCW, holeCWs = [], z, lego = false, mmPerM = 1) {
  if (!lego) { mb.addHorizontalCap(outerCCW, holeCWs, z, true); return; }
  // Konstanty LEGO jsou v milimetrech FINÁLNÍHO STL (reálné LEGO); mesh pracuje v metrech → převod přes mmPerM
  const pitch = LEGO_PITCH / mmPerM, r = LEGO_R / mmPerM, h = LEGO_H / mmPerM, margin = LEGO_MARGIN / mmPerM;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const [x, y] of outerCCW) {
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
  }
  const margin2 = margin * margin;
  const ringsHoleCW = [], ringsSideCCW = [];
  const x0 = Math.ceil((minX + margin) / pitch) * pitch;
  const y0 = Math.ceil((minY + margin) / pitch) * pitch;
  for (let x = x0; x <= maxX - margin; x += pitch) {
    for (let y = y0; y <= maxY - margin; y += pitch) {
      if (!_pointInRing(x, y, outerCCW)) continue;
      let ok = true;
      for (let i = 0, j = outerCCW.length - 1; i < outerCCW.length; j = i++) {
        if (_segDist2(x, y, outerCCW[i][0], outerCCW[i][1], outerCCW[j][0], outerCCW[j][1]) < margin2) { ok = false; break; }
      }
      if (!ok) continue;
      for (const h of holeCWs) {
        if (_pointInRing(x, y, h)) { ok = false; break; }
        for (let i = 0, j = h.length - 1; i < h.length; j = i++) {
          if (_segDist2(x, y, h[i][0], h[i][1], h[j][0], h[j][1]) < margin2) { ok = false; break; }
        }
        if (!ok) break;
      }
      if (!ok) continue;
      const ring = legoStudRing(x, y, 12, r);
      ringsSideCCW.push(ring);
      ringsHoleCW.push([...ring].reverse());
    }
  }
  mb.addHorizontalCap(outerCCW, [...(holeCWs || []), ...ringsHoleCW], z, true);
  for (const ring of ringsSideCCW) mbAddStud(mb, ring, z, h);
}
