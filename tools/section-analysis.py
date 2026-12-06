#!/usr/bin/env python3
"""
section-analysis.py — deterministická řezová validace STL modelů ŘOP (skill rop-katalog §3).

Použití:
  python3 tools/section-analysis.py data/vilda-ropik.stl --scale 8.70     # REF: měř. z šířky 8,70 m
  python3 tools/section-analysis.py renders/korpus-v9.stl data/vilda-ropik.stl --scale 8.70

První STL analyzuje (bbox + řezy Y-extrémů podél hloubky); dva STL srovná řez po řezu.
Orientace os: větší z vodorovných hran bbox = ŠÍŘKA (mapováno na --scale m), menší = HLOUBKA.
Řez: protni hrany trojúhelníků rovinou f*depth, extrémní souřadnice na šířkové ose = šířka řezy.
"""
import struct, sys, json

def load_stl(path):
    """Detekuje ASCII vs binární STL. Binární: 80 B hlavička + u32 + 50 B/tri. ASCII: 'solid' text."""
    with open(path, 'rb') as f:
        head = f.read(80)
        start = f.read(1024)
    if head[:5].lower().lstrip() == b'solid' and b'vertex' in start.lower():
        tris = []
        with open(path, 'r', errors='replace') as f:
            v = []
            for line in f:
                parts = line.split()
                if len(parts) >= 4 and parts[0].lower() == 'vertex':
                    v.append([float(parts[1]), float(parts[2]), float(parts[3])])
                    if len(v) == 3:
                        tris.append((tuple(v[0]), tuple(v[1]), tuple(v[2])))
                        v = []
        return tris
    with open(path, 'rb') as f:
        head = f.read(80)
        (n,) = struct.unpack('<I', f.read(4))
        tris = []
        for i in range(n):
            data = f.read(50)
            if len(data) < 50:
                break
            vals = struct.unpack('<12fH', data)
            v0, v1, v2 = vals[3:6], vals[6:9], vals[9:12]
            tris.append((v0, v1, v2))
    return tris

def bbox(tris):
    pts = [v for t in tris for v in t]
    x = (min(p[0] for p in pts), max(p[0] for p in pts))
    y = (min(p[1] for p in pts), max(p[1] for p in pts))
    z = (min(p[2] for p in pts), max(p[2] for p in pts))
    return x, y, z

def sections(tris, axis, cut_axis, fractions, origin, depth):
    """Plán cut = origin + f*depth na ose cut_axis; vrací (f, min, max) na ose axis.
    (Pozn.: dřívější bug „cut = f" vzorkoval všechny řezy u počátku osy — opraveno 6.12.2026.)"""
    out = []
    for f in fractions:
        lo, hi = None, None
        cut = origin + f * depth
        for (v0, v1, v2) in tris:
            a, b = v0, v1
            for (p, q) in ((v0, v1), (v1, v2), (v2, v0)):
                pa, qa = p[cut_axis], q[cut_axis]
                if (pa - cut) * (qa - cut) < 0:
                    t = (cut - pa) / (qa - pa)
                    val = p[axis] + t * (q[axis] - p[axis])
                    lo = val if lo is None else min(lo, val)
                    hi = val if hi is None else max(hi, val)
        out.append((f, lo, hi))
    return out

def analyze(path, width_m=None, fractions=None):
    tris = load_stl(path)
    (x0, x1), (y0, y1), (z0, z1) = bbox(tris)
    dx, dy, dz = x1 - x0, y1 - y0, z1 - z0
    horizontals = sorted([(dx, 0), (dy, 1)], key=lambda t: -t[0])
    (width_mm, w_axis), (depth_mm, d_axis) = horizontals
    scale = width_m / (width_mm / 1000.0) if width_m else None
    m_per_mm = scale / 1000.0 if scale else None
    if fractions is None:
        fractions = [round(0.05 + i * 0.9 / 18, 4) for i in range(19)]
    origin = x0 if d_axis == 0 else y0
    depth_mm = (x1 - x0) if d_axis == 0 else (y1 - y0)
    frac = sections(tris, w_axis, d_axis, fractions, origin, depth_mm)
    rows = []
    for f, lo, hi in frac:
        cut_mm = origin + f * depth_mm
        rows.append({
            'f': f,
            'width_mm': None if lo is None else hi - lo,
            'width_m': None if lo is None else (hi - lo) * m_per_mm,
            'left_m': None if lo is None else lo * m_per_mm,
            'right_m': None if lo is None else hi * m_per_mm,
        })
    return {
        'file': path, 'n_tri': len(tris),
        'bbox_mm': {'X': dx, 'Y': dy, 'Z': dz},
        'width_axis': w_axis, 'depth_axis': d_axis,
        'scale': scale, 'depth_m': depth_mm * m_per_mm, 'height_m': dz * m_per_mm,
        'fractions': rows,
    }

def compare(a, b):
    fa = {r['f']: r for r in a['fractions']}
    fb = {r['f']: r for r in b['fractions']}
    rows = []
    devs = []
    for f in fa:
        wa, wb = fa[f]['width_m'], fb[f]['width_m']
        if wa is None or wb is None:
            continue
        d = wa - wb
        devs.append(abs(d))
        rows.append((f, wa, wb, d))
    return rows, (sum(devs) / len(devs) if devs else None), (max(devs) if devs else None)

if __name__ == '__main__':
    args = sys.argv[1:]
    width_m = 8.70
    if '--scale' in args:
        i = args.index('--scale')
        width_m = float(args[i + 1])
        args = args[:i] + args[i + 2:]
    paths = [a for a in args if not a.startswith('-')]
    reports = [analyze(p, width_m) for p in paths]
    for r in reports:
        print(f"=== {r['file']}")
        print(f"  trojúhelníků: {r['n_tri']} | bbox(mm): X={r['bbox_mm']['X']:.1f} Y={r['bbox_mm']['Y']:.1f} Z={r['bbox_mm']['Z']:.1f}")
        print(f"  šířková osa: {'XY'[r['width_axis']]}, hloubková: {'XY'[r['depth_axis']]} | měřítko 1:{r['scale']:.2f}")
        print(f"  HLOUBKA = {r['depth_m']:.2f} m | VÝŠKA = {r['height_m']:.2f} m (šířka {width_m:.2f} m)")
        print("  f(?)   šířka řezy [m]   -š/ +š od osy [m]")
        for row in r['fractions']:
            if row['width_m'] is None:
                print(f"   {row['f']:.2f}   (žádný řez)")
                continue
            print(f"   {row['f']:.2f}   {row['width_m']:6.2f}        {row['left_m']:6.2f}/{row['right_m']:6.2f}")
    if len(reports) == 2:
        rows, avg, mx = compare(reports[0], reports[1])
        print(f"\n=== SROVNÁNÍ {reports[0]['file']} vs {reports[1]['file']}")
        print("  f      model[m]  REF[m]   delta")
        for f, wa, wb, d in rows:
            mark = '  ✓' if abs(d) < 0.5 else ('  ~' if abs(d) < 0.8 else '  ✗')
            print(f"  {f:.2f}   {wa:6.2f}   {wb:6.2f}   {d:+.2f}{mark}")
        print(f"  PRŮMĚRNÁ ODCHYLKA: {avg:.2f} m | MAX: {mx:.2f} m | právě dobré: <0,50 m")
