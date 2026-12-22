// =============================================================================
// ROP - Lehke opevneni vz. 37: CHLADICI DRAZKA NA HLAVNE (vykres R 410)
// =============================================================================
// Soubory trojice:
//   - Technicky vykres : R410-chladici-drazka.svg
//   - 3D CAD model     : R410-chladici-drazka.scad
//   - Specifikace AI   : popis-R410-chladici-drazka.md
// Zdrojovy podklad:
//   - Archivni vykres MNO H. st. ROP. II. b., znacka R, cislo 410, 29. I. 1938
//     ("ROPIKY - Chladici drazka", M 1:5 / 1:100, Kopie cis. 13, Evid. cis. 18)
//
// Jednotky: milimetry (mm), meritko 1:1 (1 cm na vykresu = 10 mm v modelu)
// Souradnicovy system:
//   X = 0 : pricna osa symetrie chladici drazky (+X doprava k melkemu konci)
//   Y = 0 : vnitrni lic dreveneho salovani obvodove steny (+Y do mistnosti)
//   Z = 0 : uroven ciste vnitrni podlahy (+Z nahoru, -Z do zakladove desky)
// =============================================================================

// --- Hlavni uzivatelske parametry ---
scale_factor                = 1.0;    // 1.0 = 1:1, 0.2 = 1:5, 0.02 = 1:50, 0.01389 = 1:72, 0.01 = 1:100
include_roof                = false;  // kompatibilni prepinac (zvyseny vyrez prilehle steny)
include_leveling_concrete   = true;   // zakladova betonova deska pod 20 mm poterem
include_firing_sectors      = false;  // kompatibilni prepinac (schematicky obrys zel. sklap. stolku)
include_cutaway_I           = false;  // rez I-I' v rovine X = 0 (odstrani levou polovinu X < 0)

// --- Parametry stavebniho detailu ---
include_cover_plank         = true;   // 3/4" (19 mm) drevene kryci prkno se sklopnym uchem
cover_plank_lift_mm         = 0.0;    // svisle vysunuti kryciho prkna pro inspekci (mm)
include_waterproof_plaster  = true;   // 10 mm vodotesna cementova palena omitka
include_wall_and_shuttering = true;   // prilehla obvodova stena a drevene salovani
cover_clearance_mm          = 1.0;    // montazni vule prkna po obvodu polodrazky (mm)

// --- Overene rozmery (mm, 1:1) ---
groove_len      = 850.0;   // 85 cm svetla delka (42.5 + 42.5)
groove_w        = 150.0;   // 15 cm svetla sirka
rabbet_w        = 20.0;    // 2 cm polodrazka po celem obvodu
cover_len       = 890.0;   // 89 cm (2 + 85 + 2)
cover_w         = 190.0;   // 19 cm (2 + 15 + 2)
screed_thk      = 20.0;    // 2 cm sil. poter
plank_thk       = 19.0;    // 3/4" sil. prkno (~19.05 mm)
plaster_thk     = 10.0;    // 1 cm sil. cem. palena omitka s nepropust. prisadou
dist_shutt_rab  = 80.0;    // 8 cm od salovani k okraji polodrazky
dist_shutt_grv  = 100.0;   // 10 cm od salovani k vnitrni stene zlabku
shutt_thk       = 35.0;    // ~3.5 cm drevene salovani

// Rozsah kontextoveho vyrezu okoli (mm)
ctx_x_half      = 580.0;
ctx_y_front     = 440.0;
ctx_wall_depth  = 300.0;
ctx_wall_h      = 220.0;
ctx_slab_bot    = -280.0;

// Exaktni 2D profily v rovine X-Z (mm, CCW)
groove_clear_xz = [[-425.0, -180.0], [-225.0, -180.0], [-175.0, -130.0], [425.0, -120.0], [425.0, -20.0], [-425.0, -20.0]];
groove_rough_xz = [[-435.0, -190.0], [-220.86, -190.0], [-170.79, -139.93], [435.0, -129.83], [435.0, -20.0], [-435.0, -20.0]];

module extrude_xz_along_y(pts_xz, y_min, y_max) {
    translate([0, y_max, 0])
        rotate([90, 0, 0])
            linear_extrude(height = y_max - y_min)
                polygon(points = pts_xz);
}

module concrete_base_slab() {
    color([0.74, 0.74, 0.72])
    difference() {
        translate([-ctx_x_half, -(ctx_wall_depth + shutt_thk), ctx_slab_bot])
            cube([2 * ctx_x_half, ctx_wall_depth + shutt_thk + ctx_y_front, -screed_thk - ctx_slab_bot]);
        extrude_xz_along_y(groove_rough_xz, dist_shutt_grv - plaster_thk, dist_shutt_grv + groove_w + plaster_thk);
    }
}

module floor_screed() {
    color([0.84, 0.84, 0.82])
    difference() {
        translate([-ctx_x_half, 0, -screed_thk])
            cube([2 * ctx_x_half, ctx_y_front, screed_thk]);
        translate([-cover_len / 2, dist_shutt_rab, -screed_thk - 1.0])
            cube([cover_len, cover_w, screed_thk + 2.0]);
    }
}

module waterproof_plaster_lining() {
    color([0.55, 0.65, 0.73])
    difference() {
        extrude_xz_along_y(groove_rough_xz, dist_shutt_grv - plaster_thk, dist_shutt_grv + groove_w + plaster_thk);
        extrude_xz_along_y(groove_clear_xz, dist_shutt_grv, dist_shutt_grv + groove_w);
    }
}

module cover_plank_assembly() {
    w_p = cover_w - 2 * cover_clearance_mm;
    l_p = cover_len - 2 * cover_clearance_mm;
    translate([0, 0, cover_plank_lift_mm]) {
        color([0.78, 0.60, 0.38])
        difference() {
            translate([-l_p / 2, dist_shutt_rab + cover_clearance_mm, -plank_thk])
                cube([l_p, w_p, plank_thk]);
            translate([280, dist_shutt_grv + 55, -7.0])
                cube([60, 40, 8.0]);
        }
        color([0.32, 0.34, 0.36])
        difference() {
            translate([284, dist_shutt_grv + 59, -5.0])
                cube([52, 32, 5.0]);
            translate([292, dist_shutt_grv + 67, -6.0])
                cube([36, 16, 7.0]);
        }
    }
}

module wall_and_shuttering() {
    wall_h = include_roof ? ctx_wall_h + 100.0 : ctx_wall_h;
    color([0.70, 0.70, 0.68])
    translate([-ctx_x_half, -(ctx_wall_depth + shutt_thk), -screed_thk])
        cube([2 * ctx_x_half, ctx_wall_depth, wall_h + screed_thk]);
    color([0.65, 0.48, 0.28])
    translate([-ctx_x_half, -shutt_thk, -screed_thk])
        cube([2 * ctx_x_half, shutt_thk, wall_h + screed_thk]);
}

module folding_table_schematic() {
    %color([0.75, 0.35, 0.15, 0.35])
    translate([-130, 0, 750])
        cube([360, 220, 20]);
}

module chladici_drazka_assembly() {
    if (include_leveling_concrete) {
        concrete_base_slab();
    }
    floor_screed();
    if (include_waterproof_plaster) {
        waterproof_plaster_lining();
    }
    if (include_cover_plank) {
        cover_plank_assembly();
    }
    if (include_wall_and_shuttering) {
        wall_and_shuttering();
    }
    if (include_firing_sectors) {
        folding_table_schematic();
    }
}

scale([scale_factor, scale_factor, scale_factor]) {
    if (include_cutaway_I) {
        difference() {
            chladici_drazka_assembly();
            translate([-ctx_x_half - 10, -(ctx_wall_depth + shutt_thk) - 10, ctx_slab_bot - 10])
                cube([ctx_x_half + 10, ctx_wall_depth + shutt_thk + ctx_y_front + 20, ctx_wall_h - ctx_slab_bot + 140]);
        }
    } else {
        chladici_drazka_assembly();
    }
}
