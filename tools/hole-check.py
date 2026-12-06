#!/usr/bin/env python3
"""
hole-check.py — ray-crossing test otvorů (vchod, střílny, ...) modelů ŘOP.

Ověřuje, že otvory jsou SKUTEČNÉ průchody (nie recess), jak to vyžaduje skill
rop-katalog (lekce v9: portálek neotevřel dutinu). Metoda: paprsek přes otvor
→ 2 průchody = prošel skrz; 4 = narazil na dvojitou stěnu (zavřeno).

Použití:
  python3 tools/hole-check.py renders/korpus-v10.stl --scale 8.70 \
      --vchod "0,0:1;5;10;16;20;25" ...  (jednodušší: viz --checks)
Defaultní checks (A-180): vchod (+x, y=0, z mm 6/12/16/20/25), střílny (±y,
x=střed otvoru, z=střed otvoru mm).
"""
import argparse, sys
import numpy as np

def mm_at_scale(v_m, scale):
    return v_m * 1000.0 / scale

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('stl')
    ap.add_argument('--scale', type=float, default=87.0)
    ap.add_argument('--strel-x', type=float, default=3.55)   # m od týlu
    ap.add_argument('--strel-z', type=float, default=1.43)   # m (střed otvoru)
    ap.add_argument('--door-z', type=float, default=1.0)     # m (střed vchodu)
    ap.add_argument('--door-top', type=float, default=1.69)  # m (top vchodu)
    ap.add_argument('--h-corpus', type=float, default=2.29)  # m
    args = ap.parse_args()

    import trimesh
    m = trimesh.load(args.stl)
    ri = trimesh.ray.ray_triangle.RayMeshIntersector(m)

    def crossings(o, d):
        loc, _, _ = ri.intersects_location([np.array(o, float)], [np.array(d, float)], multiple_hits=True)
        return len(loc)

    ok = True
    print(f"== {args.stl} (1:{args.scale})")
    # vchod: y=0, jedeme v +x od zvenčí
    for z in [args.door_z, args.door_top - 0.15]:
        c = crossings([-mm_at_scale(5, args.scale), 0, mm_at_scale(z, args.scale)],
                      [1, 0, 0])
        state = 'PROCHOD' if c == 2 else 'ZAVRENO'
        ok &= (c == 2)
        print(f"  VCHOD z={z:.2f} m: {c} průchodů → {state}")
    c = crossings([-mm_at_scale(5, args.scale), 0, mm_at_scale(args.door_top + 0.4, args.scale)], [1, 0, 0])
    state = 'zavřeno' if c >= 2 and c != 2 else '?'
    print(f"  VCHOD nadpraží z={args.door_top + 0.4:.2f} m: {c} průchodů ({'nad stropem vchodu, stěna zavřená' if c >= 2 else 'PŘEKVAPENÍ'})")
    # střílny: paprsek z DUTINY (y=0) venku — 0 průchodů = otvor otevřený (skutečný průchod),
    # 2 = zavřená stěna (otvor chybí). (Lekce 6.12.: 0 NEznamená „nic", ale čistý průchod!)
    x = mm_at_scale(args.strel_x, args.scale)
    for side, d in [('+y', 1), ('-y', -1)]:
        c = crossings([x, 0, mm_at_scale(args.strel_z, args.scale)], [0, d, 0])
        state = 'OTEVŘENÁ' if c == 0 else ('ZAVŘENÁ' if c == 2 else f'ANOMALIE ({c})')
        ok &= (c == 0)
        print(f"  STŘÍLNA {side} x={args.strel_x:.2f} z={args.strel_z:.2f} m: {c} průchodů → {state}")
    print(f"VYSLEDEK: {'OK — otvory jsou průchody' if ok else 'FAIL'}")

if __name__ == '__main__':
    main()
