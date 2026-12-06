#!/usr/bin/env python3
"""
gen-profile2.py — generátor geometrie A-180 **v11** (per Denkschrift plán + Vildova korekce
6.12.2026: půdorys A-180 (osy střílen 180°), střecha bez ostré hrany).

Pravda-zdroj čísel pro scad/ropik-a.scad (PROFILE/POLY/POLY_VOID) a renders/strecha-v11.stl
(bullnose loft, vodotěsné). Geometrie dle specs/a-180-v11/spec.md.

Použití:
  python3 tools/gen-profile2.py scad    # zapíše bloky do scad/ropik-a.scad (celý blok)
  python3 tools/gen-profile2.py roof    # renders/strecha-v11.stl (loft, watertight assert)
  python3 tools/gen-profile2.py check   # self-check čísel
"""
import sys, math, os
import numpy as np

# ---- konstanty (m) — provenience v spec.md ----
W_CELLO      = 8.70            # [ZDENK] šířka přes rohové ústí
HALF_W_CELLO = W_CELLO/2       # 4.35
ROVNA_CAST   = 6.00            # [ZDENK-vid ≈] rovná část čela
R_ROH        = HALF_W_CELLO - ROVNA_CAST/2   # =1.35 ⇒ 3,00+2×1,35 = 8,70
Y_ARC        = R_ROH
HLOUBKA      = 3.45            # [ZDENK] čelo → týlní stěna
HW_TYL       = 3.70            # [ZDENK-px ≈] půl šířky týlní stěny (7,40)
MZ_W         = 0.65            # [ZDENK] vnitřní šířka meziprostoru
MZ_L         = 0.50            # [ZDENK-vid] vysunutí meziprostoru
MZ_WALL      = 0.40            # [≈] tloušťka stěn koridoru
Z_BASE       = 0.50            # [ZDENK] podkladní deska/podlaha
Z_KORP       = 2.65            # [ZDENK] korpus vrcholí (0,50+2,15)
Z_TOP        = 3.45            # [ZDENK] plató střechy (0,50+2,15+0,80)
K_RISE       = 0.34            # [ZREF] bullnose skok (0,27/2,76 poměr)
K_HALF       = 0.85            # [ZREF] polovina šířky bullnose
DOOR_W, DOOR_H   = 0.65, 1.40  # [ZDENK]
STRI_W, STRI_H   = 0.30, 0.30  # [≈] (konflikt KST 0,20×0,20 → karta)
STRI_YC          = 1.95        # [ZDENK-px] střed střílny od čela
STRI_ZSILL       = Z_BASE + 1.00  # spodek střílny 1,00 nad podlahou [≈]
STRI_WALL        = 0.62        # [≈] hloubka tunelu střílny přes bočnici (0,55 stěna + rezerva)
STENA_BOC, STENA_CELNI = 0.50, 0.80  # [ZDENK]
SCALE = 1000.0 / 87.0          # 1:87 (H0)

def _hw_anchors():
    """kotvící body hw(y) z pixelového měření DENK plánu ([ZDENK-px], kalibrace 8,70/695 px,
    vyhlazeno; rohy čela i zóna kót vymyty) + týl 3,70 [ZDENK-px ≈ 7,40]"""
    a = [
        (0.00, 3.00), (0.08, 4.06), (0.15, 4.12), (0.30, 4.27), (0.45, 4.34),
        (0.60, 4.35), (0.83, 4.33), (0.98, 4.17), (1.05, 4.03), (1.13, 3.89),
        (1.20, 3.77), (1.43, 3.72), (1.58, 3.80), (1.73, 3.79), (1.88, 3.81),
        (2.03, 3.80), (2.18, 3.77), (2.25, 3.75), (2.33, 3.72), (2.40, 3.68),
        (2.48, 3.69), (2.62, 3.70), (3.45, 3.70),
    ]
    ys, hs = np.array([p[0] for p in a]), np.array([p[1] for p in a])
    return ys, hs

_HWY, _HWH = _hw_anchors()

def cello_hw(y):
    """půl šířky bloku v hloubce y (m) — interpolace kotvicích bodů [ZDENK-px]"""
    return float(np.interp(y, _HWY, _HWH))

def side_pts(n=70):
    """ukotvený profil pořadnic (y, hw) 0..3.45 — husté vzorky + kotvící body [ZDENK-px]"""
    ys = np.unique(np.concatenate([np.linspace(0, HLOUBKA, n), _HWY]))
    return [(float(y), cello_hw(y)) for y in ys]

def block_outline_ccw(n=80):
    """polygon bloku (bez meziprostoru) CCW: levá strana →typ, pravá strana → čelo (m)"""
    sp = side_pts(n)
    pts = [( -ROVNA_CAST/2, 0.0)]
    for (y, hw) in sp[1:]:
        if y > 0: pts.append((-hw, y))
    for (y, hw) in reversed(sp[:-1]):
        pts.append((+hw, y))
    return pts

def void_outline(n=80):
    """vnitřní dutina korpusu: blok −0,50 (boky+týl), čelo posunuto na 0,80; (m)"""
    from shapely.geometry import Polygon
    from shapely.ops import clip_by_rect
    from shapely.geometry import box
    inner = Polygon(block_outline_ccw(n)).buffer(-STENA_BOC, join_style=2, resolution=16)
    inner = inner.intersection(box(-1e4, STENA_CELNI, 1e4, HLOUBKA - STENA_BOC))
    if inner.is_empty or inner.geom_type != "Polygon":
        raise RuntimeError(f"void: nepodařil se polygon ({inner.geom_type})")
    ring = list(inner.exterior.coords)
    if len(ring) < 30:
        raise RuntimeError(f"void: ring příliš hrubý ({len(ring)} bodů)")
    return ring[:-1]

def full_outline(n=70):
    """blok + meziprostor (koridor ±(MZ_W/2), stěny MZ_WALL) — ukotvený profil, CCW (m)"""
    hw_bay = MZ_W/2 + MZ_WALL
    sp = side_pts(n)
    pts = [(-ROVNA_CAST/2, 0.0)]
    for (y, hw) in sp[1:]:
        if y > 0: pts.append((-hw, y))
    pts.append((-hw_bay, HLOUBKA))
    pts.append((-hw_bay, HLOUBKA + MZ_L))
    pts.append((+hw_bay, HLOUBKA + MZ_L))
    pts.append((+hw_bay, HLOUBKA))
    for (y, hw) in reversed(sp[:-1]):
        pts.append((+hw, y))
    return pts

def profile_rows():
    return [(y, cello_hw(y)) for y in np.linspace(0, HLOUBKA, 34)]

def scad_blocks():
    L = []
    L.append("// PROFILE-BEGIN — generováno tools/gen-profile2.py (v11 dle Denkschrift A-180) [v11]")
    L.append("PROFIL = [  // [y od čela (m), půl šířky (m)] — půdorys per Denkschrift (180° = osy)")
    for (y, hw) in profile_rows():
        L.append(f"  [ {y:6.3f}, {hw:6.3f} ],")
    L.append("];")
    L.append(f"PROFIL_HLOUBKA = {HLOUBKA:.2f};  // [ZDENK] 3,45 — čelo → týlní stěna")
    L.append(f"HLOUBKA_Z   = {HLOUBKA*SCALE:8.3f};  // mm — čelo → týlní stěna")
    L.append(f"PROFIL_TYL     = {2*HW_TYL:.2f};  // [ZDENK-px ≈] 7,40 — šířka týlní stěny")
    L.append("SC = 11.4943;  // mm/m, 1:87")
    L.append("")
    L.append("// POLY — plný půdorys korpusu (blok+meziprostor), CCW mm 1:87 [v11]")
    L.append("POLY = [")
    for (x, y) in full_outline():
        L.append(f"  [ {x*SCALE:8.3f}, {y*SCALE:8.3f} ],")
    L.append("];")
    L.append("// POLY_VOID — vnitřní dutina korpusu (stěny 0,50/čelo 0,80), CCW mm [v11]")
    L.append("POLY_VOID = [")
    vx0 = min(x for (x, y) in void_outline()); 
    for (x, y) in void_outline():
        L.append(f"  [ {x*SCALE:8.3f}, {y*SCALE:8.3f} ],")
    L.append("];")
    L.append(f"H_KORPUS = {Z_KORP*SCALE:8.3f};  // 2,65 = 0,50+2,15 [ZDENK]")
    L.append(f"H_PLATO  = {Z_TOP*SCALE:8.3f};   // 3,45 = 0,50+2,15+0,80 [ZDENK]")
    L.append(f"Z_BASE_M = {Z_BASE*SCALE:8.3f};  // podlaha")
    L.append("// meziprostor (mm, absolutní y mm i se signem podle POLY souřadnic)")
    L.append(f"MZ_HWIN  = {MZ_W/2*SCALE:8.3f};  // koridor vnitřní ±")
    L.append(f"MZ_Y0    = {HLOUBKA*SCALE:8.3f};  // týlní stěna")
    L.append(f"MZ_Y1    = {(HLOUBKA+MZ_L)*SCALE:8.3f};  // vysunutí")
    L.append("// vchod [mm]")
    L.append(f"DOOR_HW  = {DOOR_W/2*SCALE:8.3f}; DOOR_ZB = {Z_BASE*SCALE:8.3f}; DOOR_ZT = {(Z_BASE+DOOR_H)*SCALE:8.3f};")
    L.append("// střílny [mm]: slot y 1,80-2,10 m, z nad podlahou 1,00-1,30, tunel přes bočnici")
    L.append(f"STRI_Y0  = {(STRI_YC-STRI_W/2)*SCALE:8.3f}; STRI_Y1 = {(STRI_YC+STRI_W/2)*SCALE:8.3f};")
    L.append(f"STRI_Z0  = {STRI_ZSILL*SCALE:8.3f}; STRI_Z1 = {(STRI_ZSILL+STRI_H)*SCALE:8.3f};")
    L.append(f"STRI_XIN = {(cello_hw(STRI_YC)-STRI_WALL)*SCALE:8.3f}; STRI_XOUT = {(cello_hw(STRI_YC)+0.20)*SCALE:8.3f};")
    L.append("// PROFILE-END")
    return "\n".join(L) + "\n"

def write_scad_blocks(path, marker_begin="// PROFILE-BEGIN", marker_end="// PROFILE-END"):
    with open(path) as f:
        cur = f.read()
    i0 = cur.index(marker_begin)
    i1 = cur.index(marker_end) + len(marker_end) + 1  # + newline
    cur = cur[:i0] + scad_blocks() + cur[i1:]
    with open(path, "w") as f:
        f.write(cur)

# ---------- střecha: bullnose loft → STL ----------
def roof_stl(out_path, n_ring=256, layers=18):
    from shapely.geometry import Polygon, LineString
    import trimesh
    poly = Polygon(block_outline_ccw(160))
    assert poly.is_valid
    # korekce otáčení: zajistit CCW (earcut netrápí, buffer ne; konzistence pro ringy)
    if abs(poly.exterior.coords[0][0] - poly.exterior.coords[1][0]) < 1e-12 and poly.exterior.coords[0][1] < poly.exterior.coords[1][1]:
        pass
    rings = []
    for i in range(layers + 1):
        t = i / layers
        inset = K_HALF * t * t
        z = Z_TOP - K_RISE * (1 - t) ** 2
        p = poly if inset < 1e-9 else poly.buffer(-inset, join_style=2, resolution=16)
        if p.is_empty: raise RuntimeError(f"inset {inset} prázdný")
        line = LineString(p.exterior.coords)
        ring = np.array([(line.interpolate(j/n_ring, normalized=True).x,
                          line.interpolate(j/n_ring, normalized=True).y) for j in range(n_ring)])
        rings.append((inset, z, ring))
    verts, rings_v = [], []
    zbot = Z_KORP + 0.25/SCALE   # tolerance sedáku 0,25 mm (1:87) nad korpus (2,65)
    # ring0 dvakrát: zbot (spodek) a z0 (3,11) — vertikální bullnose pásek
    for (x, y) in rings[0][2]: verts.append((x*SCALE, y*SCALE, zbot*SCALE))
    for ring in rings:
        zl = ring[1]
        rv = []
        for (x, y) in ring[2]:
            idx = len(verts); verts.append((x*SCALE, y*SCALE, zl*SCALE)); rv.append(idx)
        rings_v.append(rv)
    faces = []
    # boční vertikální pás: spodní ring0 (z_bot) → ring0_v (z0)
    N = n_ring
    low_ring = list(range(N))
    side_band = [a + N for a in low_ring]
    for j in range(N):
        j2 = (j+1) % N
        a, b = low_ring[j], low_ring[j2]
        c, d = side_band[j2], side_band[j]
        faces.append((a, b, c)); faces.append((a, c, d))
    # loft pásy mezi ring_v vrstvami
    for i in range(layers):
        ra, rb = rings_v[i], rings_v[i+1]
        for k in range(N):
            k2 = (k+1) % N
            a, b = ra[k], ra[k2]
            c, d = rb[k2], rb[k]
            faces.append((a, b, c)); faces.append((a, c, d))
    # triangulace hladin (earcut) — mapování hranice na ring (vódotěsnost)
    from mapbox_earcut import triangulate_float64
    def tri_seam(coords):
        """earcut triangulace polygonu coords (uzavřený, bez opakování koncového bodu),
        hranice mapována ve stejném pořadí na ring — vrací (verts_xy, faces, imap)"""
        pts = [tuple(p) for p in np.asarray(coords)]
        if np.allclose(pts[0], pts[-1], atol=1e-12): pts = pts[:-1]
        polyd = Polygon(pts)
        rings_v2 = [list(polyd.exterior.coords)[:-1]]
        coords = np.array(rings_v2[0], dtype=np.float64)
        ring_idx = np.array([len(coords)], dtype=np.uint32)
        fs = triangulate_float64(coords, ring_idx)
        return pts, coords, np.asarray(fs).reshape(-1, 3)

    pts_t, vs_t, fs_t = tri_seam(rings[-1][2])
    imap = {}
    for vi, v in enumerate(vs_t):
        imap[int(vi)] = None  # později
    # hranice triangulace = pts_t pořadí == ring pořadí (earcut zachovává)
    for vi in range(len(pts_t)):
        imap[vi] = rings_v[-1][vi]
    for vi in range(len(pts_t), len(vs_t)):
        imap[vi] = len(verts); verts.append((vs_t[vi][0]*SCALE, vs_t[vi][1]*SCALE, rings[-1][1]*SCALE))
    for f in fs_t:
        idx = [imap[int(k)] for k in np.atleast_1d(f)]
        if idx[0] != idx[1] != idx[2] != idx[0]:
            faces.append(tuple(idx))
    # spodní lid na outline (earcut, hranice = spodní ring)
    pts_b, vs_b, fs_b = tri_seam(rings[0][2])
    imapb = {}
    for vi in range(len(pts_b)):
        imapb[vi] = low_ring[vi]
    for vi in range(len(pts_b), len(vs_b)):
        imapb[vi] = len(verts); verts.append((vs_b[vi][0]*SCALE, vs_b[vi][1]*SCALE, zbot*SCALE))
    for f in fs_b:
        idx = [imapb[int(k)] for k in np.atleast_1d(f)]
        if idx[0] != idx[1] != idx[2] != idx[0]:
            faces.append(tuple(idx))
    mesh = trimesh.Trimesh(vertices=np.array(verts), faces=np.array(faces), process=True)
    trimesh.repair.fix_normals(mesh)
    mesh.update_faces(mesh.unique_faces())
    mesh.remove_unreferenced_vertices()
    assert mesh.is_watertight, f"střecha netěsná: V={len(mesh.vertices)} euler={mesh.euler_number}"
    assert mesh.is_winding_consistent, "střecha winding"
    mesh.export(out_path)
    return mesh

def self_check():
    assert abs(max(_HWH)*2 - W_CELLO) < 1e-9          # šířka přes ústi 8,70 [ZDENK]
    assert abs(2*_HWH[0] - ROVNA_CAST) < 1e-9           # rovná část čela 6,0 [ZDENK-vid]
    assert abs(2*_HWH[-1] - 2*HW_TYL) < 1e-9            # týl 7,40 [ZDENK-px]
    assert abs(2*cello_hw(STRI_YC) - 7.62) < 0.06       # šířka u střílen [ZDENK-px]
    fo = full_outline()
    ys = [y for (x, y) in fo]; assert abs(max(ys) - (HLOUBKA+MZ_L)) < 1e-9
    print(f"CHECK OK: čelo {2*_HWH[0]:.2f} | max {2*max(_HWH):.2f} | hw@{STRI_YC} "
          f"{cello_hw(STRI_YC):.3f} | týl {2*cello_hw(HLOUBKA):.2f} | "
          f"meziprostor do {max(ys):.2f} m | R_kat {R_ROH:.2f}")

if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "check"
    if cmd == "scad":
        write_scad_blocks("scad/ropik-a.scad")
        print("OK: PROFILE/POLY bloky zapsány do scad/ropik-a.scad")
    elif cmd == "roof":
        os.makedirs("renders", exist_ok=True)
        m = roof_stl("renders/strecha-v11.stl")
        b = m.bounds[1] - m.bounds[0]
        print(f"OK renders/strecha-v11.stl: V={len(m.vertices)}, F={len(m.faces)}, "
              f"bbox {b[0]:.2f}×{b[1]:.2f}×{b[2]:.2f} mm (1:87), watertight ✓")
    else:
        self_check()
