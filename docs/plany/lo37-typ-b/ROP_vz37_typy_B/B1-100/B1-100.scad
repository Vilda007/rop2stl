// ============================================================================
// ČS. LEHKÉ OPEVNĚNÍ VZ. 37 (ŘOP) — B1 ROVNÝ - 100
// Soubor: B1-100.scad
// Doprovodné soubory: B1-100.svg, popis-B1-100.md
// Zdroje: Sken 3 (Příloha č. 20 - periskopy a posun pravé střílny +5 cm), Sken 5 (Přehled B 1:100), Sken 6 (Polírní plán 1:25, B1 rovný - 100, PO 11, Velitelství III. sboru)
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
L_ear_total = 7900.0;
L_body      = 5950.0;
D_total     = 3250.0;
D_body      = 3250.0;
H_base      = 300.0;
H_leveling  = 60.0;
H_interior  = 2000.0;
H_roof      = 600.0;
H_total     = H_base + H_interior + H_roof;
Z_emb_front = 1300.0;
Z_emb_flank = 1300.0;
R_periscope = 60.0;
R_drain     = 25.0;

outer_poly = [[-2128.7, 62.1], [-2109.3, 50.5], [-2089.3, 40.1], [-2068.7, 30.8], [-2047.6, 22.7], [-2026.1, 15.8], [-2004.3, 10.2], [-1982.1, 5.7], [-1959.8, 2.5], [-1937.3, 0.6], [-1914.7, 0.0], [1450.4, 0.0], [1470.3, 0.5], [1490.2, 2.0], [1509.9, 4.5], [1529.6, 7.9], [1549.0, 12.3], [1568.1, 17.7], [1587.0, 24.0], [1605.5, 31.3], [1623.7, 39.5], [1641.4, 48.5], [2648.5, 595.8], [2679.3, 614.4], [2708.3, 635.6], [2735.2, 659.4], [2760.0, 685.4], [2782.2, 713.6], [2801.9, 743.7], [2818.8, 775.4], [2832.7, 808.5], [2843.7, 842.8], [2851.5, 877.8], [3037.0, 1930.2], [3891.0, 1779.6], [3947.8, 1774.6], [4004.6, 1779.6], [4059.7, 1794.4], [4111.4, 1818.5], [4158.1, 1851.2], [4198.4, 1891.5], [4231.2, 1938.2], [4255.3, 1989.9], [4270.0, 2045.0], [4275.0, 2101.9], [4275.0, 2188.7], [4271.1, 2244.3], [4259.5, 2298.9], [4240.4, 2351.4], [4214.2, 2400.6], [4181.4, 2445.8], [4142.7, 2485.9], [4098.7, 2520.3], [4050.3, 2548.2], [3998.6, 2569.1], [3944.5, 2582.6], [159.3, 3250.0], [-3225.0, 3250.0], [-3287.6, 3245.1], [-3348.6, 3230.4], [-3406.6, 3206.4], [-3460.1, 3173.6], [-3507.8, 3132.8], [-3548.6, 3085.1], [-3581.4, 3031.6], [-3605.4, 2973.6], [-3620.1, 2912.6], [-3625.0, 2850.0], [-3625.0, 1229.8], [-3623.0, 1189.7], [-3616.9, 1149.9], [-3606.9, 1110.9], [-3593.0, 1073.2], [-3575.4, 1037.0], [-3554.3, 1002.8], [-3529.8, 970.8], [-3502.2, 941.5], [-3471.9, 915.1], [-3439.0, 891.9]];
inner_hall = [[-1325.0, 500.0], [-825.0, 500.0], [-825.0, 1650.0], [825.0, 1650.0], [825.0, 500.0], [1425.0, 500.0], [2255.1, 951.1], [2480.8, 2231.4], [106.8, 2650.0], [-2825.0, 2650.0], [-2825.0, 1450.0]];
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
            
        }

        translate([0, 0, 0])
            linear_extrude(height = H_interior + (include_roof ? 0 : 100))
                polygon(inner_hall);

        
        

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
        embrasure_r245(2525.0, 1330.0, Z_emb_flank, -10.0);

        translate([2084.0, 1996.7, 1900.0])
            cylinder(h = 900, r = R_periscope);
        translate([-1000.0, 2150.0, 1900])
            cylinder(h = 900, r = R_periscope);

        grenade_chute(1200.0, 250.0, 900.0, -90.0);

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
        firing_sector_cone(2525.0, 1330.0, Z_emb_flank, -10.0);
    }
}
