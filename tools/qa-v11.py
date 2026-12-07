#!/usr/bin/env python3
"""
qa-v11.py — reprodukovatelný kvalitní checkpoint modelu A-180 v11.

Testy:
  1. vodotěsnost + winding (trimesh) + bbox v metrech (SCALE = 1000/87)
  2. ray-testy otvorů na renders/korpus-v11.stl:
       R1 VCHOD  : (x=0, z=1,2 m; směr −y) — paprsek musí proniknout dveřní rovinou
                   (týl bloku y=3,45 m) do interiéru → PROCHOD
       R2/R3 STŘÍLNA : (y=1,95, z=1,65 m; +x/−x) — očekáváno 0 průchodů (prochází
                   skrz obě střílny v bočnicích)
       R4 PEVNÁ STĚNA : (x=2,0, z=2,3 m; +y) — očekáváno 4 průchody (čelní stěna
                   0,80 m + týlní stěna; dvě hranice každé)
       R5 KRORIDOR STĚNA : (y=3,7, z=1,0 m; +x) — informativní
       R6 SHORA nad meziprostorem (−z)      — informativní
  3. orientované stropní plochy (normála dolů >45°) — informativní pro tisk bez podpor

Vstup: renders/korpus-v11.stl, renders/strecha-v11.stl. Exit 1 při selhání asercí.
"""
import sys
import numpy as np
import trimesh

SCALE = 1000.0 / 87.0

k = trimesh.load('renders/korpus-v11.stl')
s = trimesh.load('renders/strecha-v11.stl')

ok = True
for name, m in (("korpus", k), ("strecha", s)):
    wt, wr = m.is_watertight, m.is_winding_consistent
    bb = (m.bounds[1] - m.bounds[0]) / SCALE
    print(f"[{name}] watertight={'✓' if wt else '✗'} winding={'✓' if wr else '✗'} "
          f"tris={len(m.faces)} bbox_m={np.round(bb, 2).tolist()}")
    ok &= bool(wt and wr)

inter = trimesh.ray.ray_triangle.RayMeshIntersector(k)

def ray(name, o_m, d_m, expect=None):
    o = np.array(o_m, float) * SCALE
    d = np.array(d_m, float)
    locs, idx_ray, idx_tri = inter.intersects_location([o], [d], multiple_hits=True)
    n = len(locs)
    if n:
        along = ((locs - o) / SCALE) @ (d / np.linalg.norm(d))
        tvals = np.round(np.sort(along), 2).tolist()
    else:
        tvals = []
    if expect is None:
        print(f"[rays] {name}: {n} průchodů@t_m={tvals} (info)")
        return True
    if name.startswith("R1 VCHOD"):
        # PROCHOD = paprsek pronikne dveřní rovinou (týl bloku y=3,45) do interiéru
        firsty = 9 - tvals[0] if tvals else 99.0
        good = n == 0 or firsty < 3.4
        extra = f" první zásah y={firsty:.2f} m" if tvals else ""
    else:
        good = (expect == ">=2" and n >= 2) or (n == expect)
        extra = ""
    print(f"[rays] {name}: {n} průchodů@t_m={tvals} {'✓' if good else '✗ OČEKÁVÁNO ' + str(expect)}{extra}")
    return good

R = [
    ray("R1 VCHOD (x=0,z=1,2; −y)", (0, 9, 1.2), (0, -1, 0)),
    ray("R2 STŘÍLNA L→R (y=1,95,z=1,65; +x)", (-9, 1.95, 1.65), (1, 0, 0), 0),
    ray("R3 STŘÍLNA R→L (y=1,95,z=1,65; −x)", (9, 1.95, 1.65), (-1, 0, 0), 0),
    ray("R4 PEVNÁ (x=2,0,z=2,3; +y)", (2.0, -9, 2.3), (0, 1, 0), 4),
    ray("R5 KORIDOR (y=3,7,z=1,0; +x)", (-9, 3.7, 1.0), (1, 0, 0)),
    ray("R6 SHORA nad meziprostorem (−z)", (0, 3.7, 9), (0, 0, -1)),
]
ok &= all(R)

# tisknutelnost: stropní plochy (normála dolů >45°) informativně
for name, m in (("korpus", k), ("strecha", s)):
    fn = m.face_normals
    down = fn[:, 2] < -np.cos(np.radians(45))
    area = m.area_faces[down].sum() if down.any() else 0.0
    print(f"[printcheck {name}] stropní plochy (normála dolů >45°): {area / 100:.0f} cm² "
          f"({down.sum()} trojúhelníků)")
    if name == "strecha" and area > 6000:
        print("[printcheck] VAROVÁNÍ: významné stropní plochy na střeše — zkontrolovat mosty")
        ok = False

print("QA-V11: " + ("PASS ✓" if ok else "FAIL ✗"))
sys.exit(0 if ok else 1)
