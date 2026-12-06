// ============================================================
// LO vz. 37 — typ A (řopík) — parametrický model pro 3D tisk
// Katalog ŘOP — klepeto.kuzelovi.cz/rop | GitHub: Vilda007/rop2stl
//
// v10 — PŮDORYS-KOTEL (Vilda 20:41 pohled zespodu + 11:22), profil
//   DETERMINISTICKY generovaný z REF STL (makerworld 769524, 1:82,9):
//   rovný TÝL 4,00 m s VCHODEM (průchod 0,65×1,40, portálek 0,50),
//   kotel: konvexní rozvírání k ramenům (7,44 @30 %), plynulé zúžení
//   (6,72 @72 %), kupola UŠI (8,70 @88 % [DENK]), čelní okraj [REF].
//   Střílny ZA ušima — palba podél linie (±Y). Podlaha 0,29 [REF] +
//   interiér 2,00 [≈ REF] + strop dle provedení [DENK]; oddělávací
//   střecha = part=1 (prohlídka interiéru).
// Vývoj: specs/a-180-v10/ (SDD), validace tools/section-analysis.py.
// ============================================================

/* [Parametry] */
scale_denom = 87;       // jmenovatel měřítka (87=H0, 144=N, 72, 48, 35)
part = 0;               // 0=korpus, 1=střecha
variant = 180;          // rozevření os střílen (120–220)
provedeni = "normal";   // zeslabene/normal/zesilene
roof_tol_mm = 0.25;     // vůle střechy (mm při tisku)
strilny = 1;            // 1=prostříznuté střílnové otvory (za ušima)

// ---------- Varianty: šířka v ústí (ušima) [DENK; A-160 KST konflikt] ----------
function width_variant(v) =
  v==120 ? 7.70 :
  v==140 ? 6.95 :
  v==160 ? 6.93 :
  v==180 ? 8.70 :
  v==200 ? 8.40 : 8.70;

W_VARIANT = width_variant(variant);
WR        = W_VARIANT / 8.70;   // laterální poměr vůči měřenému profilu [≈ DENK]

// ---------- Výšky + provedení [DENK, REF] ----------
prov  = provedeni == "zeslabene" ? [0.60, 0.60]
      : provedeni == "zesilene"   ? [1.00, 1.20]
      :                             [0.80, 0.80];
t_wall  = prov[0];  // stěny [DENK]
t_roof  = prov[1];  // strop/oddělávací deska [DENK]
t_floor = 0.29;     // podlahová deska [REF]
h_int   = 2.00;     // světlá vnitřní výška [≈ REF 1,99]

// ---------- Vchod [DENK šířka; REF top 1,37 ≈ 1,40; portálek Vilda] ----------
w_door = 0.65;
h_door = 1.40;
d_alc  = 0.50;

// ---------- Střílny: za ušima, otvor ve stěně, palba podél linie (±Y) ----------
w_strel = 0.30;   // šířka otvoru podél x [≈]
h_strel = 0.28;   // výška otvoru [≈]
z_strel = 1.00;   // spodní hrana nad vnitřní podlahou [≈ TK]
X_STREL = 3.55;   // osa střílny od týlu — za rokem kupole (f≈0,67) [≈/REF]

// ---------- Měřítko ----------
function mm(m) = m * 1000 / scale_denom;  // m -> jedn. modelu (= mm při tisku)
S = 1000 / scale_denom;

// PROFILE-BEGIN — generováno tools/gen-profile.py z data/vilda-ropik.stl [REF]
PROFIL = [  // [x od týlu (m), polovina šířky (m)] — škála 1:82,9, A-180
  [ 0.106,  1.988 ],
  [ 0.314,  2.471 ],
  [ 0.521,  2.929 ],
  [ 0.729,  3.234 ],
  [ 0.937,  3.429 ],
  [ 1.144,  3.584 ],
  [ 1.351,  3.688 ],
  [ 1.559,  3.721 ],
  [ 1.766,  3.717 ],
  [ 1.974,  3.693 ],
  [ 2.182,  3.656 ],
  [ 2.389,  3.619 ],
  [ 2.597,  3.583 ],
  [ 2.805,  3.546 ],
  [ 3.012,  3.509 ],
  [ 3.220,  3.472 ],
  [ 3.428,  3.435 ],
  [ 3.635,  3.399 ],
  [ 3.842,  3.362 ],
  [ 4.050,  3.809 ],
  [ 4.257,  4.180 ],
  [ 4.465,  4.310 ],
  [ 4.673,  4.349 ],
  [ 4.880,  4.316 ],
  [ 5.088,  4.192 ],
  [ 5.295,  3.778 ],
];
PROFIL_END = 5.30;  // čelo — hloubka [REF]
W_TYL      = 4.00;  // rovný týl [REF: 3,98 při prvním řezu 0,11 m]
W_TYL_EDGE = 3.98;  // šířka týlní hrany (bez chamferu — dle REF řezu)
// PROFILE-END

// Polovina šířky u daného x (m, včetně WR); pro otvor střílny.
function half_at(x) =
  (x <= 0) ? (W_TYL / 2) * WR
  : WR * lookup(min(max(x, 0.106), 5.295), PROFIL);

module poligon() {
  scale([S, S]) polygon(concat(
    // týlní hrana — horní bod; (implicitně zavřená hranou s posledním bodem)
    [ [0, (W_TYL_EDGE/2) * WR] ],
    // profil +y strana: týl → čelo (rovné boky → kupole → roh u čela)
    [ for (p = PROFIL) [p[0], p[1]] ],
    // profil −y strana: čelo → zpět k týlu (zrcadlo)
    [ for (i = [len(PROFIL) - 1 : -1 : 0]) [PROFIL[i][0], -PROFIL[i][1]] ],
    // týlní hrana — dolní bod
    [ [0, -(W_TYL_EDGE/2) * WR] ]
  ));
}

// ---------- KORPUS (monolit: podlaha + stěny, strop oddělený; žádný coplanar union) ----------
module korpus() {
  difference() {
    linear_extrude(height = mm(t_floor + h_int))
      poligon();                                      // vnější blok
    // vnitřní dutina: od podlahy po otevřený strop (part 0)
    translate([0, 0, mm(t_floor)])
      linear_extrude(height = mm(h_int))
        offset(delta = -mm(t_wall)) poligon();
    // VCHOD — průchod skrz týlní stěnu (interiér ↔ ven)
    translate([mm(-0.05), -mm(w_door)/2, mm(t_floor)])
      cube([mm(0.95), mm(w_door), mm(h_door)]);
    // ZAPUŠTĚNÝ PORTÁLEK — širší reces od vnějšku
    translate([mm(-0.05), -mm(w_door + 0.40)/2, mm(t_floor) - 0.01])
      cube([mm(d_alc), mm(w_door + 0.40), mm(h_door + 0.10) + 0.01]);
    // STŘÍLNY — za ušima, otvor skrz stěnu, palba podél linie (±Y)
    if (strilny)
      for (m = [1, -1]) {
        yh  = half_at(X_STREL);                       // vnější líc stěny
        yin = yh - t_wall - 0.10;                     // vnitřní konec otvoru
        translate([mm(X_STREL - w_strel/2),
                   mm(min(m * yin, m * yh)),
                   mm(t_floor + z_strel)])
          cube([mm(w_strel), mm(t_wall + 0.20), mm(h_strel)]);
      }
  }
}

// ---------- STŘECHA (oddělávací deska, leží v Z=0 pro tisk) ----------
module strecha() {
  linear_extrude(height = mm(t_roof))
    offset(delta = roof_tol_mm)
      poligon();
}

// ---------- Export ----------
$fn = 96;
if (part == 0) {
  korpus();
} else {
  strecha();
}
echo(str("LO vz.37 A-", variant, " v10 KOTEL | 1:", scale_denom,
  " | part=", part == 0 ? "KORPUS" : "STRECHA",
  " | W=", W_VARIANT, " m (WR=", WR, ") | HL=5,30 [REF]",
  " | V=", t_floor, "+", h_int, "+", t_roof, " [", provedeni, "]"));
