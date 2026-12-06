#!/usr/bin/env python3
"""
build-meshes-js.py — regeneruje web/meshes-a180.js (window.MODEL) z renders/*.stl.
Úprava pro v11: model y-centrovaný (hloubka ±1,975), střecha z-bazovaná 0 + sit_z (sedák mm).
Struktura kompatibilní s web/preview-a180.html (parts.korpus/strecha: color, v, [sit_z]).
"""
import json, sys
import numpy as np
import trimesh

OUT = 'web/meshes-a180.js'

k = trimesh.load('renders/korpus-v11.stl')
s = trimesh.load('renders/strecha-v11.stl')

def flat_tris(m):
    a = np.asarray(m.triangles, dtype=float).reshape(-1, 3)
    return a

kc = np.array(k.triangles, dtype=float).reshape(-1, 3)
# center: x už ~0; y-center = (min+max)/2
cy = (k.bounds[0][1] + k.bounds[1][1]) / 2
kc[:, 1] -= cy
sit_z = float((s.bounds[0][2]))          # mm (sedák, abs)
sc = np.array(s.triangles, dtype=float).reshape(-1, 3)
sc[:, 1] -= cy
sc[:, 2] -= sit_z                        # z-báze 0

model = {
    "name": "LO vz. 37 A-180 v11 (půdorys Denkschrift, osy střílen 180°; střecha bullnose)",
    "scale": 87,
    "params": {
        "W": 8.70, "HL": 3.45, "MZ": 0.50,
        "V_podlaha": 0.50, "V_int": 2.15, "V_strecha": 0.80,
        "Tyl": 7.40, "Strelny_y": 1.95, "Strelny_osy": 180,
        "Vchod": "0,65 × 1,40 v meziprostoru 0,65×0,50",
    },
    "parts": {
        "korpus": {"color": "#8a8f98", "v": [round(x, 2) for t in kc for x in t]},
        "strecha": {"color": "#d9a441", "sit_z": round(sit_z, 2),
                    "v": [round(x, 2) for t in sc for x in t]},
    },
}
js = "window.MODEL = " + json.dumps(model, ensure_ascii=False, separators=(',', ':')) + "\n"
open(OUT, 'w', encoding='utf-8').write(js)
print(f"OK {OUT}: korpus {len(kc)} vrcholů, strecha {len(sc)} vrcholů, sit_z {sit_z:.1f} mm, "
      f"y-center {cy:.1f} mm, {(len(js)/1024):.0f} kB")
