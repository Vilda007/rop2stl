// ============================================================================
// ČS. LEHKÉ OPEVNĚNÍ VZ. 37 (ŘOP) — B1 LOMENÝ - 90
// Soubor: B1-90-lomeny.scad
// Doprovodné soubory: B1-90-lomeny.svg, popis-B1-90-lomeny.md
// Zdroje: Sken 1 (Polírní plán 1:25, 15. 5. 1937, PO, sv. A č. 48), Sken 3 (Příloha č. 20 - periskopy), Sken 4 (B1-90 1:50), Sken 10 (B1 rovný 90)
// ============================================================================
// JEDNOTKY: milimetry (1:1 reálné měřítko; 1 cm z plánu = 10 mm)
// SOUŘADNICOVÝ SYSTÉM:
//   X = 0   : osa vchodové chodbičky (šířka 650 mm -> [-325, +325])
//   Y = 0   : vnější týlový líc vchodové stěny (+Y = vpřed / k nepříteli)
//   Z = 0   : úroveň vnitřní podlahy čelní místnosti (+Z = nahoru)
// ============================================================================

/* [Parametry tisku a zobrazení] */
scale_factor = 1.0;                // 1.0 = 1:1, 0.02 = 1:50, 0.01389 = 1:72, 0.01 = 1:100
include_roof = true;               // false = odkrytý interiér
include_leveling_concrete = false; // vyrovnávací beton 60 mm
include_firing_sectors = false;    // náhled palebných vějířů 60° (netisknout)
include_cutaway_I = false;         // podélný řez v rovině I-I' (Y = 1650 mm)

/* [Hlavní ověřené rozměry v mm (1:1)] */
L_ear_total = 7650.0;
L_body      = 6550.0;
D_total     = 3450.0;
D_body      = 3250.0;
H_base      = 300.0;
H_leveling  = 60.0;
H_interior  = 2000.0;
H_roof      = 600.0;
H_total     = H_base + H_interior + H_roof;
Z_emb_front = 1300.0;
Z_emb_flank = 300.0;
R_periscope = 60.0;
R_drain     = 25.0;

outer_poly = [[-2128.7, 62.1], [-2109.3, 50.5], [-2089.3, 40.1], [-2068.7, 30.8], [-2047.6, 22.7], [-2026.1, 15.8], [-2004.3, 10.2], [-1982.1, 5.7], [-1959.8, 2.5], [-1937.3, 0.6], [-1914.7, 0.0], [2525.0, 0.0], [2587.6, 4.9], [2648.6, 19.6], [2706.6, 43.6], [2760.1, 76.4], [2807.8, 117.2], [2848.6, 164.9], [2881.4, 218.4], [2905.4, 276.4], [2920.1, 337.4], [2925.0, 400.0], [2925.0, 2650.0], [3641.0, 2650.0], [3701.1, 2654.7], [3759.7, 2668.8], [3815.3, 2691.9], [3866.7, 2723.3], [3912.5, 2762.5], [3951.7, 2808.3], [3983.1, 2859.7], [4006.2, 2915.3], [4020.3, 2973.9], [4025.0, 3034.0], [4025.0, 3066.0], [4020.3, 3126.1], [4006.2, 3184.7], [3983.1, 3240.3], [3951.7, 3291.7], [3912.5, 3337.5], [3866.7, 3376.7], [3815.3, 3408.1], [3759.7, 3431.2], [3701.1, 3445.3], [3641.0, 3450.0], [2325.0, 3450.0], [-1200.0, 3250.0], [-3225.0, 3250.0], [-3287.6, 3245.1], [-3348.6, 3230.4], [-3406.6, 3206.4], [-3460.1, 3173.6], [-3507.8, 3132.8], [-3548.6, 3085.1], [-3581.4, 3031.6], [-3605.4, 2973.6], [-3620.1, 2912.6], [-3625.0, 2850.0], [-3625.0, 1229.8], [-3623.0, 1189.7], [-3616.9, 1149.9], [-3606.9, 1110.9], [-3593.0, 1073.2], [-3575.4, 1037.0], [-3554.3, 1002.8], [-3529.8, 970.8], [-3502.2, 941.5], [-3471.9, 915.1], [-3439.0, 891.9]];
inner_hall = [[-1325.0, 500.0], [-825.0, 500.0], [-825.0, 1650.0], [825.0, 1650.0], [825.0, 500.0], [2325.0, 500.0], [2325.0, 2650.0], [-2825.0, 2650.0], [-2825.0, 1450.0]];
vestibule  = [[-325.0, 0.0], [325.0, 0.0], [325.0, 1150.0], [-325.0, 1150.0]];
door_r239  = [[-825.0, 550.0], [-325.0, 550.0], [-325.0, 1150.0], [-825.0, 1150.0]];
r244_rect  = [[-125.0, 1150.0], [125.0, 1150.0], [125.0, 1650.0], [-125.0, 1650.0]];
r241a_rect = [[150.0, 1150.0], [675.0, 1150.0], [675.0, 1550.0], [150.0, 1550.0]];

$fn = 36;

module embrasure_r245(px, py, pz, dir_deg) {
    translate([px, py, pz])
    rotate([0, 0, dir_deg]) {
        hull() {
            translate([-20, 0, 0]) cube([40, 160, 220], center=true);
            translate([460, 0, 0]) cube([20, 660, 440], center=true);
        }
        hull() {
            translate([-20, 0, 0]) cube([40, 160, 220], center=true);
            translate([-260, 0, 0]) cube([20, 460, 380], center=true);
        }
    }
}

module grenade_chute(sx, sy, sz, dir_deg) {
    translate([sx, sy, sz])
    rotate([0, 0, dir_deg])
    rotate([0, 45, 0])
        cube([900, 150, 150], center=true);
}

module firing_sector_cone(px, py, pz, dir_deg, dist=2500) {
    %color([0.85, 0.15, 0.15, 0.22])
    translate([px, py, pz])
    rotate([0, 0, dir_deg - 30])
    linear_extrude(height = 40, center = true)
        polygon(concat([[0,0]], [for (a=[0:5:60]) [dist*cos(a), dist*sin(a)]]));
}

// --- LOMENÝ OBJEKT (-100 cm v pravé boční místnosti, schody 4x25/25 cm) ---
module lomeny_lower_shell() {
    intersection() {
        translate([0, 0, -1300]) linear_extrude(height = 1300) polygon(outer_poly);
        translate([625, -500, -1350]) cube([5000, 5000, 1400]);
    }
}

module lomeny_lower_cavity() {
    intersection() {
        translate([0, 0, -1000]) linear_extrude(height = 2000) polygon(inner_hall);
        translate([1825, -500, -1050]) cube([3000, 5000, 2100]);
    }
    for (k = [0:3]) {
        intersection() {
            translate([0, 0, -(k+1)*250]) linear_extrude(height = 2000) polygon(inner_hall);
            translate([825 + k*250, -500, -(k+1)*250 - 5]) cube([260, 5000, 2050]);
        }
    }
}

module lomeny_roof_cut() {
    hull() {
        translate([825, -500, 2600]) cube([10, 5000, 1000]);
        translate([1825, -500, 1600]) cube([3500, 5000, 2000]);
    }
}

module bunker_body() {
    top_z = include_roof ? (H_interior + H_roof) : H_interior;
    difference() {
        union() {
            translate([0, 0, -H_base])
                linear_extrude(height = H_base + top_z)
                    polygon(outer_poly);
            if (include_leveling_concrete) {
                translate([0, 0, -(H_base + H_leveling)])
                    linear_extrude(height = H_leveling)
                        polygon(outer_poly);
            }
            lomeny_lower_shell();
        }

        translate([0, 0, 0])
            linear_extrude(height = H_interior + (include_roof ? 0 : 100))
                polygon(inner_hall);

        lomeny_lower_cavity();
        if (include_roof) lomeny_roof_cut();

        translate([0, 0, 0])
            linear_extrude(height = H_interior)
                polygon(vestibule);

        translate([-300, -50, 300])
            cube([600, 600, 1200]);

        translate([0, 0, 0])
            linear_extrude(height = 1500)
                polygon(door_r239);

        translate([0, 0, 1180])
            linear_extrude(height = 240)
                polygon(r244_rect);

        translate([0, 0, 350])
            linear_extrude(height = 1350)
                polygon(r241a_rect);

        embrasure_r245(-1825.0, 2850.0, Z_emb_front, 90.0);
        embrasure_r245(2525.0, 1650.0, Z_emb_flank, 0.0);

        translate([1975.0, 2350.0, 900.0])
            cylinder(h = 900, r = R_periscope);
        translate([-1000.0, 2150.0, 1900])
            cylinder(h = 900, r = R_periscope);

        grenade_chute(1650.0, 250.0, 100.0, -90.0);

        translate([-180.0, -100, -120])
            rotate([-90, 0, 0])
                cylinder(h = 1300, r = R_drain);
    }

    translate([-325, 120, 0]) cube([650, 250, 300]);
    translate([-325, 370, 0]) cube([650, 250, 150]);
}

scale([scale_factor, scale_factor, scale_factor]) {
    difference() {
        bunker_body();
        if (include_cutaway_I) {
            translate([-5000, 1650, -2000]) cube([10000, 5000, 6000]);
        }
    }
    if (include_firing_sectors) {
        firing_sector_cone(-1825.0, 2850.0, Z_emb_front, 90.0);
        firing_sector_cone(2525.0, 1650.0, Z_emb_flank, 0.0);
    }
}
