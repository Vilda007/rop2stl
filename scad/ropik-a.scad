// ============================================================
// LO vz. 37 — typ A (řopík) — parametrický model pro 3D tisk
// Katalog ŘOP — klepeto.kuzelovi.cz/rop | GitHub: Vilda007/rop2stl
//
// HISTORICKÁ VĚRNOST v9 — PŮDORYS dle Vilda 20:41 (pohled zespodu):
//   „Tvar kotle: široké zaoblené okraj s ušima u čela, tělo se
//    zužuje k ploché základně (týl)."
//   => ČELO (k nepříteli): rovná stěna 7,40 m + ZAOBLENÁ půlkruhová
//      UŠI střílen na předních rozích (R ~0,65 m)
//   => BOKY: rovné šikmé linie — PLYNULÉ zužování 7,40 → 4,0 m
//      (žádné konstantní tělo! korigováno z v8.5)
//   => TÝL: plochá rovná stěna 4,0 m (50–60 % max šířky) s VCHODEM,
//      rohy s malým zkosením (chamfer)
//
// POUŽITÍ:
//   openscad -o korpus.stl -D "scale_denom=87" -D "part=0" -D "variant=180" ropik-a.scad
//   openscad -o strecha.stl -D "scale_denom=87" -D "part=1" -D "variant=180" ropik-a.scad
// ============================================================

/* [Parametry] */
scale_denom = 87;       // jmenovatel měřítka (87=H0, 144=N, 72, 48, 35)
part = 0;               // 0=korpus, 1=střecha
variant = 180;          // úhel os střílen (120–220)
provedeni = "normal";   // zeslabene/normal/zesilene
roof_tol_mm = 0.25;     // vůle střechy (mm)
strilny = 1;            // 1=prostříznuté střílnové otvory (ZA ušima)

// ---------- Šířky variant [DENK; A-160 s KST konfliktem] ----------
function width_variant(v) =
  v==120 ? 7.70 :
  v==140 ? 6.95 :
  v==160 ? 6.93 :
  v==180 ? 8.70 :
  v==200 ? 8.40 : 8.70;

W = width_variant(variant);   // MAX šířka přes UŠI [m, DENK]

// ---------- Půdorys v9 — tvar kotle (Vilda 20:41) ----------
// x=0 čelo (k nepříteli), +x k týlu; y=0 osa
X_cel   = 0;                       // rovná čelní stěna
W_cel   = 7.40;                     // šířka čelní stěny [REF: 90/105 mm]
R_ear   = (W - W_cel) / 2;          // poloměr UCHA — půlkruh [Vilda: zaoblená]
X_ear   = 0.65;                     // střed ucha: hloubka středů půlkruhů [≈ REF]
X_tyl   = 5.30;                     // TÝL — plochá základna kotle
W_tyl   = 4.00;                     // šířka týlu [Vilda: 50-60 % max; REF: 48/105]
ch_tyl  = 0.40;                     // zkosení rohů týlu (chamfer) [Vilda: diagonála u základny]

h_int   = 1.70;   // světlá vnitřní výška [≈ — ověřit z KST A140Z_rezy]
h_cor   = 1.40;   // výška vstupní chodby [≈]
w_door  = 0.65;   // šířka vchodu [DENK]
d_alc   = 0.50;   // hloubka zapuštěného portálku [≈ fotodok.]
w_strel = 0.30;   // šířka střílny [≈]
h_strel = 0.28;   // výška střílny [≈]
z_strel = 0.95;   // spodní hrana střílny nad podlahou [≈]

prov = provedeni == "zeslabene" ? [0.60,0.55] : provedeni == "zesilene" ? [1.00,1.20] : [0.80,0.80];
t_wall = prov[0];
t_roof = prov[1];

// ---------- Měřítko ----------
function mm(m) = m * 1000 / scale_denom;
S = 1000 / scale_denom;

// ---------- Půdorys (tvar kotle) ----------
module hull2d() {
  scale([S, S])
  union() {
    // kuželové tělo: čelní stěna → šikmé boky → zkosené rohy → týl
    polygon([
      [X_cel,            W_cel/2      ],  // ČELO P (rovná hrana)
      [X_cel,           -W_cel/2      ],  // ČELO L
      [X_ear + R_ear,   -W_cel/2 - 0.0001],  // tangenta ucha L (bok začíná za uchem)
      [X_tyl - ch_tyl,  -W_tyl/2 - 0.0 ],  // šikmý bok L → chamfer rohu
      [X_tyl,           -W_tyl/2 - 0.6 ],  // (horní mez pro chamfer viz níže)
    ]);
    // tělo přes zrcadlení: vyrobím symetrii pomocí obou polygonů
    mirror([0, 1, 0])
      polygon([
        [X_cel,            W_cel/2      ],
        [X_cel,           -W_cel/2      ],
        [X_ear + R_ear,   -W_cel/2 - 0.0001],
        [X_tyl - ch_tyl,  -W_tyl/2 - 0.0 ],
        [X_tyl,           -W_tyl/2 - 0.6 ],
      ]);
    // ale tohle je komplikované — radši jeden celistvý polygon:
  }
}

// POZNÁMKA: výše uvedený pokus je zavrhnutý; skutečný modul je níže.
// (Nechejme jeden čistý polygon bez union.)

module hull2d() {
  scale([S, S])
  union() {
    // HLAVNÍ TĚLO — kotel: čelo → šikmé boky → chamfer rohy → týl
    polygon([
      [X_cel,           -W_cel/2      ],  // ČELO L
      [X_cel,            W_cel/2      ],  // ČELO P
      [X_ear + R_ear,    W_cel/2      ],  // bok P začíná za uchem
      [X_tyl - ch_tyl,   W_tyl/2 + 0.0],  // šikmý bok P k rohu týlu
      [X_tyl,            W_tyl/2     ],  // chamfer → týl P
      [X_tyl,           -W_tyl/2     ],  // TÝL (rovná základna)
      [X_tyl - ch_tyl,  -W_tyl/2     ],  // chamfer L
      [X_ear + R_ear,   -W_cel/2     ],  // šikmý bok L k uchu
    ]);
    // UCHO P — půlkruh na rohu čela [Vilda: zaoblená uši]
    translate([X_ear, W_cel/2])
      intersection() {
        circle(r = R_ear);
        translate([-R_ear, 0]) square([2*R_ear, 2*R_ear]);  // horní půlka (ven +Y)
      }
    // UCHO L
    translate([X_ear, -W_cel/2])
      intersection() {
        circle(r = R_ear);
        translate([-R_ear, -2*R_ear]) square([2*R_ear, 2*R_ear]);  // dolní půlka
      }
  }
}

// ---------- KORPUS ----------
module korpus() {
  difference() {
    linear_extrude(height = mm(h_int))
      hull2d();
    // vnitřní dutina (otevřená shora — oddělávací střecha)
    translate([0, 0, mm(0.08)])
      linear_extrude(height = mm(h_int))
        offset(delta = -mm(t_wall))
          hull2d();
    // zapuštěný portálek + průchod V TÝLNÍ STĚNĚ [Vilda: vchod v tylové straně]
    translate([mm(X_tyl - d_alc), -mm(w_door)/2, mm(0.10)])
      cube([mm(d_alc + t_wall + 0.05), mm(w_door), mm(h_cor)]);
    // STŘÍLNY — v bocích ZA ušima [Vilda 11:22], v polovině šířky stěny,
    // palba PODÉL linie (kolmo na bok, skrz)
    if (strilny) {
      // střed šikmého boku P: mezi (X_ear+R_ear, 3.70) a (X_tyl-ch, 2.0+)
      x_mid = ((X_ear + R_ear) + (X_tyl - ch_tyl)) / 2;
      y_mid = (W_cel/2 + W_tyl/2) / 2;
      ang   = atan2(W_cel/2 - W_tyl/2, (X_tyl - ch_tyl) - (X_ear + R_ear)); // sklon boku
      for (m = [1, -1]) {
        translate([mm(x_mid), m*mm(y_mid), mm(z_strel)])
          rotate([0, 0, -m*ang])
            cube([mm(1.2), mm(w_strel), mm(h_strel)], center=[true, false, false]);
      }
    }
  }
}

// ---------- STŘECHA (oddělávací deska) ----------
module strecha() {
  linear_extrude(height = mm(t_roof))
    offset(delta = roof_tol_mm)
      hull2d();
}

// ---------- Export ----------
$fn = 96;
if (part == 0) { korpus(); } else { strecha(); }

echo(str("LO vz.37 A-", variant, " v9 PŮDORYS-KOTEL | 1:", scale_denom, " | part: ", part==0?"KORPUS":"STŘECHA"));
echo(str("Čelo 7,40 rovné + zaoblená uši R", R_ear, " | boky šikmé (taper 7,40→4,00) | týl 4,00 s vchodem"));
echo(str("Max šířka přes uši ", W, " m [DENK] | hloubka ", X_tyl, " m [REF]"));