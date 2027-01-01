// ============================================================
//  WALL HOOK 01 - minimal worked example. Replace with your object.
//  Export by hand: set part + layer, F6, F7.
//  part : assembly / face / pin / base      layer : base / solid / <role>
// ============================================================
include <kit.scad>
part  = "assembly";
layer = "base";
$fn   = 48;

/* [Measured from the real object] */
strap_w = 20;      // width of the strap that hangs on the hook
strap_t = 4;       // its thickness

/* [Design] */
plate_w = 46;
plate_h = 70;
plate_t = 8;
face_t  = 6;
peg_d   = 14;
peg_z   = 20;      // peg centre above the bottom edge
screw_d = 4.5;
head_d  = 9;

/* [Fit] */
pin_d   = 5;
pin_gap = 0.2;     // added to hole diameter: tight -> 0.3, loose -> 0.1
pin_l   = 10;
gap     = 0.5;     // face around the peg

peg_l  = face_t + strap_w + 2;   // free length follows the strap
pins   = [[-16, 52], [16, 52]];
screws = [[0, 40], [0, 60]];

// ---------- data read by kit.mjs ----------
ROLES = [["white", "#cfd3d5"], ["black", "#17191b"], ["signal", "#b5e01c"]];
// [name, label, base role, [ink roles], quantity, removal vector in the assembly frame]
// Rows are in DISASSEMBLY order; the last part stays put. The vector is checked for collisions.
PARTS = [
    ["face", "面板", "white",  ["black", "signal"], 1, [0, -45, 0]],
    ["pin",  "定位銷", "black", [],                  2, [0, -18, 0]],
    ["base", "底座", "signal", [],                  1, [0, 0, 0]],
];
// Real objects at real size; they must not intersect anything
GAUGES = [["strap", "背帶"]];
// [label, point A, point B] in the assembly frame; the number shown is the computed distance
DIMS = [["掛勾可用長度", [0, -plate_t - face_t, peg_z + peg_d/2], [0, -plate_t - face_t - strap_w, peg_z + peg_d/2]],
        ["螺絲孔距", [0, -plate_t, screws[0][1]], [0, -plate_t, screws[1][1]]]];

// ---------- parts, each in PRINT orientation with its lowest face on Z=0 ----------
module solid(p) {
    if (p == "base") difference() {
        union() {
            shell(rect(-plate_w/2, 0, plate_w/2, plate_h), plate_t, 1, 4);
            translate([0, peg_z, 0]) {
                cylinder(d = peg_d, h = plate_t + peg_l);
                // end flange widens at 45 degrees, so it needs no support
                translate([0, 0, plate_t + peg_l]) cylinder(d1 = peg_d, d2 = peg_d + 6, h = 3);
                translate([0, 0, plate_t + peg_l + 3 - eps]) cylinder(d = peg_d + 6, h = 1.5);
            }
        }
        holes(pins, pin_d + pin_gap, plate_t - 5.5, plate_t + 1);
        for (s = screws) translate([s[0], s[1], 0]) screw_cs(screw_d, head_d, plate_t, plate_t + 1);
    }
    if (p == "face") difference() {
        shell(rect(-plate_w/2, 0, plate_w/2, plate_h), face_t, 1.5, 4);
        // open at the bottom so that the face slides over the peg flange
        translate([0, peg_z, -1]) cylinder(d = peg_d + 6 + 2*gap, h = face_t + 2);
        holes(pins, pin_d + pin_gap, -1, 5);
    }
    if (p == "pin") pin(pin_d, pin_l);
}
// colour inlays in the top face of each part
module art(p, role, cut) {
    if (p == "face") ink(face_t, cut) {
        if (role == "black") { translate([-18, 36]) big0(14, 28); translate([2, 36]) big7(16, 28);
            translate([-18, 4]) hazard(36, 3, 12); }
        if (role == "signal") translate([-18, 31.5]) square([36, 2]);
    }
}
// print orientation -> assembly, for instance i
module place(p, i = 0) {
    if (p == "base") rotate([90, 0, 0]) children();
    if (p == "face") translate([0, -plate_t, 0]) rotate([90, 0, 0]) children();
    if (p == "pin")  translate([0, -plate_t + 5.2, 0]) rotate([90, 0, 0])
        translate([pins[i][0], pins[i][1], 0]) pin_up(pin_d, pin_l) children();
}
module gauge(g) {
    if (g == "strap") translate([0, -plate_t - face_t - 0.5, peg_z + peg_d/2 + 0.01])
        rotate([90, 0, 0]) linear_extrude(strap_w) translate([-15, 0]) square([30, strap_t]);
}
kit_main();
