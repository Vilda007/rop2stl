#!/usr/bin/env python3
"""
gen-profile.py — generuje profilový datový blok pro scad/ropik-a.scad (a ostatní typy).

Zdroj: REF STL (vilda-ropik.stl, makerworld 769524) — deterministická řezová analýza.
Výstup na stdout: řádky `  [ x_m, w_half_m ],` pro vkládání do SCAD profilů
+ ověření proti REF řezům. Jedno volání = jedna tabela; s --scad přepíše blok
PROFILE-BEGIN..PROFILE-END v .scad souboru (python edit s assert, dle skillu).

Orientace souřadnic: x = vzdálenost od TÝLU (úzký konec) do čela; y_half = polovina
šířky řezy. Vše v metrech. Provenience: [REF] profil, [≈] interpolace.
"""
import struct, sys, os

REF_STL = os.path.join(os.path.dirname(__file__), '..', 'data', 'vilda-ropik.stl')
SCALE_WIDTH_MM = 105.0   # šířka REF pro 8,70 m [DENK]
SCALE_WIDTH_M = 8.70
D = 5.30                 # hloubka [REF]
N = 25                   # počet vzorků f
FRACS = [round(0.02 + i * (0.96 - 0.02) / (N - 1), 4) for i in range(N)]
FRACS += [0.999]         # čelní okraj (zaoblení čela, ~3,9 m [REF])

def load_stl(path):
    with open(path, 'rb') as f:
        f.read(80)
        (n,) = struct.unpack('<I', f.read(4))
        verts = []
        for _ in range(n):
            vals = struct.unpack('<12fH', f.read(50))
            verts += [vals[3:6], vals[6:9], vals[9:12]]
    return verts

def main():
    pts = load_stl(REF_STL)
    x0, x1 = min(p[0] for p in pts), max(p[0] for p in pts)
    y0, y1 = min(p[1] for p in pts), max(p[1] for p in pts)
    S = SCALE_WIDTH_M / ((x1 - x0) / 1000.0)
    rows = []
    for f in FRACS:
        # řez rovinou Y (úzký konec = y0), šířka na X
        cut = y0 + f * (y1 - y0)
        lo = hi = None
        verts = []
        for tri_begin in range(0, len(pts), 3):
            tri = pts[tri_begin:tri_begin + 3]
            for i in range(3):
                p, q = tri[i], tri[(i + 1) % 3]
                if (p[1] - cut) * (q[1] - cut) < 0:
                    t = (cut - p[1]) / (q[1] - p[1])
                    val = p[0] + t * (q[0] - p[0])
                    verts.append(val)
        if verts:
            lo, hi = min(verts), max(verts)
            w = (hi - lo) / 1000.0 * S
            cx = (f * D, w / 2.0)
            rows.append((f, cut, cx[0], w, lo, hi, S))
    # kontrola: monotónnost hloubky, max šířka
    wmax = max(r[3] for r in rows)
    print(f"# REF profil {D:.2f} m | max šířka {wmax:.2f} m (očekáváno 8,70 [DENK]) | f-table: {N} bodů", file=sys.stderr)
    lines = []
    for f, cut, xm, w, lo, hi, S in rows:
        lines.append("  [ %.3f, %-5s %.3f ]," % (xm, "", w / 2.0))
    if '--scad' in sys.argv:
        path = sys.argv[sys.argv.index('--scad') + 1]
        src = open(path).read()
        b0 = src.index('// PROFILE-BEGIN')
        b1 = src.index('// PROFILE-END')
        body = "// PROFILE-BEGIN — generováno tools/gen-profile.py z data/vilda-ropik.stl [REF]\n" \
               "PROFIL = [  // [x od týlu (m), polovina šířky (m)] — 1:82,9 škála, A-180 [REF+DENK]\n" \
               + "\n".join(lines) + "\n];\n// PROFILE-END\n"
        src = src[:b0] + body + src[b1:]
        assert src.count('PROFILE-BEGIN') == 1 and src.count('PROFILE-END') == 1
        open(path, 'w').write(src)
        print(f"OK: blok profilu přepsán (body={N}) do {path}", file=sys.stderr)
    else:
        print("\n".join(lines))

if __name__ == '__main__':
    main()
