// stl-exporter.js — Fast binary STL serializer & browser download helper.
// Works identically in Browser and Node.js (returns Uint8Array / ArrayBuffer).

/**
 * Serialize a MeshBuilder (in meters) scaled by `scaleFactor` (mm/m) to binary STL Uint8Array.
 * Automatically shifts Z so the bottom of the mesh rests cleanly on Z = 0 (ready for 3D printer build plate!)
 * and centers X, Y around (0, 0).
 */
export function meshToBinarySTL(meshBuilder, scaleFactor = 1.0, {
  headerText = 'rop2stl parametric fortification model',
  placeOnBed = true,
  centerXY = true,
  flipUpsideDown = false,
} = {}) {
  const verts = meshBuilder.verts;
  const faces = meshBuilder.faces;
  const numTris = faces.length;

  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  let minZ = Infinity, maxZ = -Infinity;
  for (const [x, y, z] of verts) {
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
    if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
  }

  const ox = centerXY ? (minX + maxX) / 2 : 0;
  const oy = centerXY ? (minY + maxY) / 2 : 0;
  const oz = placeOnBed ? (flipUpsideDown ? maxZ : minZ) : 0;

  const buffer = new ArrayBuffer(84 + numTris * 50);
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);

  // 80-byte ASCII header
  for (let i = 0; i < Math.min(80, headerText.length); i++) {
    bytes[i] = headerText.charCodeAt(i) & 0x7f;
  }
  view.setUint32(80, numTris, true);

  let offset = 84;
  for (let t = 0; t < numTris; t++) {
    const [i0, i1, i2] = faces[t];
    const v0 = verts[i0], v1 = verts[i1], v2 = verts[i2];

    let ax = (v0[0] - ox) * scaleFactor, ay = (v0[1] - oy) * scaleFactor, az = (v0[2] - oz) * scaleFactor;
    let bx = (v1[0] - ox) * scaleFactor, by = (v1[1] - oy) * scaleFactor, bz = (v1[2] - oz) * scaleFactor;
    let cx = (v2[0] - ox) * scaleFactor, cy = (v2[1] - oy) * scaleFactor, cz = (v2[2] - oz) * scaleFactor;

    if (flipUpsideDown) {
      // Rotate 180 deg around X: (x, y, z) -> (x, -y, -z) — preserves right-handed winding!
      ay = -ay; az = -az;
      by = -by; bz = -bz;
      cy = -cy; cz = -cz;
    }

    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl; ny /= nl; nz /= nl;

    view.setFloat32(offset,      nx, true);
    view.setFloat32(offset + 4,  ny, true);
    view.setFloat32(offset + 8,  nz, true);
    view.setFloat32(offset + 12, ax, true);
    view.setFloat32(offset + 16, ay, true);
    view.setFloat32(offset + 20, az, true);
    view.setFloat32(offset + 24, bx, true);
    view.setFloat32(offset + 28, by, true);
    view.setFloat32(offset + 32, bz, true);
    view.setFloat32(offset + 36, cx, true);
    view.setFloat32(offset + 40, cy, true);
    view.setFloat32(offset + 44, cz, true);
    view.setUint16(offset + 48, 0, true);
    offset += 50;
  }

  return bytes;
}

/**
 * Trigger a file download in the browser from a Uint8Array or string.
 */
export function triggerDownload(data, filename, mimeType = 'application/octet-stream') {
  const blob = new Blob([data], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 100);
}
