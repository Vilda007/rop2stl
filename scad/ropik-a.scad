// ropik-a.scad — LO vz. 37, typ A-180 — parametrický OpenSCAD model (v12)
// Jednotná geometrie s webovým generátorem (web/js/geometry/lo37-a.js):
//   - Půdorys dle Denkschrift OKH 1941 (8,70 × 3,45 m N; osy střílen 180°, vějíř 60°)
//   - Řezy dle KST A140Z_rezy.pdf + Pril-37-detaily-a.pdf (podlaha 0,50 + interiér 2,00 + strop 0,60 N / 1,00 Z,
//     obruba stropu r=40/60 cm, vnitřní šířka 4,65 m, osa střílen 1,30 m, vchod 0,65 × 1,60 m)
//
// Příklady exportu:
//   openscad -o renders/a180-n-h0-exterier.stl -D 'scale_denom=87' -D 'provedeni="N"' -D 'part="exterior"' scad/ropik-a.scad
//   openscad -o renders/a180-n-h0-korpus.stl   -D 'scale_denom=87' -D 'provedeni="N"' -D 'part="korpus"'   scad/ropik-a.scad
//   openscad -o renders/a180-n-h0-strecha.stl  -D 'scale_denom=87' -D 'provedeni="N"' -D 'part="strecha"'  scad/ropik-a.scad

/* [Hlavní parametry] */
scale_denom = 87;          // 160 (N), 144, 120 (TT), 87 (H0), 72, 48, 35 nebo libovolné
provedeni   = "N";         // ["N": Normální, "Z": Zesílený]
part        = "korpus";    // ["exterior": Exteriér 1 díl, "korpus": Korpus s interiérem, "strecha": Oddělávací střecha, "assembled": Náhled]

/* [Detaily] */
show_periscopes = true;
show_curb       = true;
show_roof_pins  = true;    // 4 zarovnávací čepy (samec korpus / samice stropnice)
show_tables     = true;

$fn = 32;

// ---- Odvozené rozměry v metrech (1:1) ----
is_z      = (provedeni == "Z");
t_front   = is_z ? 1.20 : 0.80;
t_side    = is_z ? 0.80 : 0.60;
t_rear    = is_z ? 0.80 : 0.50;
h_floor   = 0.50;
h_int     = 2.00;
h_roof    = is_z ? 1.00 : 0.60;
r_roof    = is_z ? 0.60 : 0.40;
r_ear     = is_z ? 0.50 : 0.40;
r_corner  = is_z ? 0.60 : 0.40;

w_int     = 4.65;
d_int     = 2.15;
w_body    = w_int + 2 * t_side;
w_ears    = is_z ? 9.50 : 8.70;
d_total   = t_front + d_int + t_rear;
h_korpus  = h_floor + h_int;
h_total   = h_korpus + h_roof;

y_front_in   = -t_front;
y_rear_in    = -(t_front + d_int);
y_rear_out   = -d_total;
y_embr       = y_front_in - 0.95;
z_embr       = h_floor + 1.30;
y_vest_front = y_rear_in + 0.70;
y_baf_front  = y_rear_in + 1.15;

// Převod m -> mm ve zvoleném měřítku
S = 1000 / scale_denom;

// ---- 2D Půdorys vnějšího obrysu (v metrech, +Y = čelo nahoře) ----
module outer_footprint_2d(ins = 0) {
  yF = -ins;
  yEB = y_front_in + min(ins, t_front/2 - 0.08);
  xET = w_ears/2 - ins;
  xB  = w_body/2 - ins;
  yRO = y_rear_out + ins;
  rE  = max(0.02, min(r_ear - ins * 0.7, (yF - yEB)/2 - 0.01));
  rC  = max(0.05, r_corner - ins * 0.8);

  // Čelní stěna s ochrannými ušima (zaoblené konce)
  hull() {
    translate([-xET + rE, yF - rE]) circle(r = rE);
    translate([-xET + rE, yEB + rE]) circle(r = rE);
    translate([+xET - rE, yF - rE]) circle(r = rE);
    translate([+xET - rE, yEB + rE]) circle(r = rE);
  }
  // Hlavní tělo se zkosenými zadními rohy (asymetrie L/R dle Denkschrift & KST)
  l_cy = y_front_in - 1.48 - t_rear * 0.54 + ins * 0.4;
  r_cy = y_front_in - 1.73 - t_rear * 0.76 + ins * 0.4;
  l_rx = -1.22 - t_rear * 0.45 + ins * 0.5;
  r_rx = +0.88 + t_rear * 0.12 - ins * 0.5;

  hull() {
    translate([-xB, yEB - 0.01]) square([2 * xB, 0.05]);
    translate([-xB + rC, l_cy + rC]) circle(r = rC);
    translate([+xB - rC, r_cy + rC]) circle(r = rC);
    translate([l_rx, yRO + 0.08]) circle(r = 0.08);
    translate([r_rx, yRO + 0.08]) circle(r = 0.08);
  }
}

// ---- 2D Vnitřní místnosti (bojová komora + vstupní chodbička) ----
module room_void_2d() {
  polygon([
    [-w_int/2, y_front_in],
    [-w_int/2, y_front_in - 1.48],
    [-1.22,    y_rear_in],
    [-0.825,   y_rear_in],
    [-0.825,   y_baf_front],
    [+0.825,   y_baf_front],
    [+0.825,   y_rear_in],
    [+0.88,    y_rear_in],
    [+w_int/2, y_front_in - 1.73],
    [+w_int/2, y_front_in],
  ]);
}

module vestibule_void_2d() {
  translate([-0.36, y_rear_in]) square([0.72, 0.70]);
}

// ---- 5-stupňová odskoková střílna R245 (historicky věrné schodky a užší průřez) ----
module embrasure_cutout(side = 1, through = true) {
  x_out = side * w_body/2;
  d_max = through ? (t_side + 0.12) : (t_side * 0.80);
  translate([0, y_embr, z_embr]) {
    translate([x_out - side * (t_side * 0.16)/2 + side * 0.04, 0, 0]) cube([t_side * 0.16 + 0.08, 0.72, 0.62], center = true);
    translate([x_out - side * (t_side * 0.31)/2, 0, 0])              cube([t_side * 0.31, 0.58, 0.50], center = true);
    translate([x_out - side * (t_side * 0.46)/2, 0, 0])              cube([t_side * 0.46, 0.45, 0.39], center = true);
    translate([x_out - side * (t_side * 0.60)/2, 0, 0])              cube([t_side * 0.60, 0.33, 0.29], center = true);
    translate([x_out - side * (t_side * 0.74)/2, 0, 0])              cube([t_side * 0.74, 0.23, 0.22], center = true);
    translate([x_out - side * d_max/2, 0, 0])                        cube([d_max, 0.14, 0.18], center = true);
    if (through) {
      translate([side * w_int/2 + side * 0.08, 0, 0])
        cube([0.24, 0.54, 0.48], center = true);
    }
  }
}

// ---- Pozice 4 zarovnávacích čepů (v obvodových zdech) ----
PIN_POS = [
  [-2.55, -t_front * 0.50],
  [+2.55, -t_front * 0.50],
  [-0.62, y_rear_out + t_rear * 0.50],
  [+0.62, y_rear_out + t_rear * 0.50],
];

// ---- Zaoblený strop (čtvrtkruhová obruba r = 40/60 cm + recesní 1:3 vana záhozu) ----
module roof_shell(z_start) {
  z_fillet = h_total - r_roof;
  layers = 10;
  difference() {
    union() {
      if (z_start < z_fillet) {
        translate([0, 0, z_start])
          linear_extrude(height = z_fillet - z_start + 0.005)
            outer_footprint_2d(0);
      }
      for (i = [0 : layers - 1]) {
        th0 = 90 * i / layers;
        th1 = 90 * (i + 1) / layers;
        ins0 = r_roof * (1 - cos(th0));
        ins1 = r_roof * (1 - cos(th1));
        z0 = z_fillet + r_roof * sin(th0);
        z1 = z_fillet + r_roof * sin(th1);
        hull() {
          translate([0, 0, z0]) linear_extrude(0.004) outer_footprint_2d(ins0);
          translate([0, 0, z1]) linear_extrude(0.004) outer_footprint_2d(ins1);
        }
      }
    }
    // Historická obruba záhozu stropu (10 cm lem + 1:3 sklon dovnitř do prohloubené vany)
    if (show_curb) {
      hull() {
        translate([0, 0, h_total + 0.02]) linear_extrude(0.01)
          intersection() {
            offset(delta = -(r_roof + 0.10)) outer_footprint_2d(0);
            translate([-w_body/2, -d_total]) square([w_body, d_total]);
          }
        translate([0, 0, h_total - 0.10]) linear_extrude(0.01)
          intersection() {
            offset(delta = -(r_roof + 0.40)) outer_footprint_2d(0);
            translate([-w_body/2, -d_total]) square([w_body, d_total]);
          }
      }
    }
  }
  // Periskopové trubice R246 s polokulovým hříbkem
  if (show_periscopes) {
    for (sx = [-1.55, 1.55]) {
      translate([sx, y_front_in - 0.38, h_total - 0.14]) {
        cylinder(h = 0.36, r = 0.075);
        translate([0, 0, 0.36]) difference() {
          sphere(r = 0.105);
          translate([-0.2, -0.2, -0.2]) cube([0.4, 0.4, 0.2]);
        }
      }
    }
  }
}

// ============ DÍL 1: EXTERIÉR (1 KUS) ============
module model_exterior() {
  difference() {
    union() {
      linear_extrude(height = h_total - r_roof) outer_footprint_2d(0);
      roof_shell(h_total - r_roof);
    }
    embrasure_cutout(-1, false);
    embrasure_cutout(+1, false);
    // Zapuštěný vchod R238
    translate([-0.325, y_rear_out - 0.05, h_floor * 0.35])
      cube([0.65, t_rear * 0.78 + 0.05, 1.60 + h_floor * 0.65]);
  }
}

// ============ DÍL 2: KORPUS S INTERIÉREM ============
module model_korpus() {
  difference() {
    linear_extrude(height = h_korpus) outer_footprint_2d(0);
    // Vnitřní bojová komora + vstupní chodbička
    translate([0, 0, h_floor]) linear_extrude(height = h_int + 0.05) {
      room_void_2d();
      vestibule_void_2d();
    }
    // Průchozí odskokové střílny R245
    embrasure_cutout(-1, true);
    embrasure_cutout(+1, true);
    // Vchod R238 se zvýšeným prahem (+18 cm práh ven)
    translate([-0.325, y_rear_out - 0.05, h_floor + 0.18])
      cube([0.65, t_rear + 0.12, 1.56]);
    // Vnitřní pancéřové dveře R239 se zvýšeným prahem (+14 cm práh dovnitř)
    translate([0.32, y_rear_in + 0.05, h_floor + 0.14])
      cube([0.55, 0.60, 1.50]);
    // Schodková vchodová střílna R241A v ochranné příčce
    translate([-0.20, y_vest_front - 0.04, h_floor + 1.06]) cube([0.40, 0.16, 0.38]);
    translate([-0.15, y_vest_front + 0.08, h_floor + 1.11]) cube([0.30, 0.16, 0.29]);
    translate([-0.06, y_vest_front - 0.04, h_floor + 1.17]) cube([0.12, 0.55, 0.16]);
  }
  // 4 zarovnávací čepy (samec na korpusu)
  if (show_roof_pins) {
    pin_r = min(0.14, max(0.10, 1.05 / S));
    pin_h = min(0.26, max(0.16, 2.4 / S));
    for (p = PIN_POS) {
      translate([p[0], p[1], h_korpus - 0.02])
        cylinder(h = pin_h + 0.02, r1 = pin_r, r2 = pin_r * 0.84);
    }
  }
  // Volitelné stolky pod střílnami (90 cm)
  if (show_tables) {
    for (s = [-1, 1]) {
      translate([s > 0 ? (w_int/2 - 0.56) : (-w_int/2), y_embr - 0.48, h_floor + 0.84])
        cube([0.56, 0.96, 0.06]);
    }
  }
}

// ============ DÍL 3: ODDĚLÁVACÍ STŘECHA (hladká spodní strana + 4 samice pro čepy) ============
module model_strecha() {
  difference() {
    roof_shell(h_korpus);
    if (show_roof_pins) {
      pin_r = min(0.14, max(0.10, 1.05 / S)) + 0.28 / S;
      pin_h = min(0.26, max(0.16, 2.4 / S)) + 0.35 / S;
      for (p = PIN_POS) {
        translate([p[0], p[1], h_korpus - 0.02])
          cylinder(h = pin_h + 0.02, r = pin_r);
      }
    }
  }
}

// ============ VÝSTUP VE ZVOLENÉM MĚŘÍTKU (mm) ============
scale([S, S, S]) {
  if (part == "exterior") {
    model_exterior();
  } else if (part == "korpus") {
    model_korpus();
  } else if (part == "strecha") {
    translate([0, 0, -h_korpus]) model_strecha();
  } else if (part == "assembled") {
    color("#8f97a0") model_korpus();
    color("#d4a44a") translate([0, 0, 0.8]) model_strecha();
  }
}
