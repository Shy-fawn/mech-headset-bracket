// ============================================================
//  kit.scad - shared library. Keep it next to design.scad.
//  Units mm. Assembly frame: X right, Z up, the FRONT faces -Y.
// ============================================================
eps   = 0.01;
ink_d = 0.6;     // depth of flush colour inlays (3 layers at 0.2 mm)

// ---------- solids ----------
module round2(r) { offset(r = r) offset(delta = -r) children(); }
module box(x0, y0, x1, y1) { translate([x0, y0]) square([x1 - x0, y1 - y0]); }
module box3(x0, y0, x1, y1, z0, z1) { translate([0, 0, z0]) linear_extrude(z1 - z0) box(x0, y0, x1, y1); }
// Soft product shell from a CONVEX outline: rounded plan corners, quarter-round top edge, flat bottom
module shell(pts, h, r = 1.5, corner = 3) {
    hull() {
        linear_extrude(h - r) round2(corner) polygon(pts);
        for (a = [20, 45, 70, 90]) linear_extrude(h - r + r*sin(a))
            offset(delta = -r*(1 - cos(a))) round2(corner) polygon(pts);
    }
}
function rect(x0, y0, x1, y1) = [[x0,y0],[x1,y0],[x1,y1],[x0,y1]];
// 45 degree chamfered slab from a CONVEX (Y,Z) side profile, extruded along X over width w, centred.
// Union several of these for a hook or bracket that prints lying on its side without supports.
module side(w) { rotate([90, 0, 90]) linear_extrude(w, center = true) children(); }
module slab(pts, w, ch = 3) {
    hull() { side(w - 2*ch) polygon(pts); side(w) offset(delta = -ch) polygon(pts); }
}

// ---------- joints ----------
module pin(d, l) {   // printed lying down, flat underneath
    translate([0, 0, d/2 - d*0.1]) intersection() {
        rotate([90, 0, 0]) hull() {
            cylinder(d = d, h = l - 1, center = true);
            cylinder(d = d - 1, h = l, center = true);
        }
        translate([-d, -l, -d/2 + d*0.1]) cube([2*d, 2*l, d]);
    }
}
// Moves a lying pin so that it stands on Z=0 pointing up
module pin_up(d, l) { translate([0, 0, l/2]) rotate([-90, 0, 0]) translate([0, 0, -(d/2 - d*0.1)]) children(); }
module holes(ps, d, z0, z1) { for (p = ps) translate([p[0], p[1], z0]) cylinder(d = d, h = z1 - z0); }
// Countersunk screw hole along Z, head flush with z = top
module screw_cs(d, head, top, depth) {
    translate([0, 0, top - depth]) cylinder(d = d, h = depth + 1);
    translate([0, 0, top - (head - d)/2]) cylinder(d1 = d, d2 = head, h = (head - d)/2 + eps);
    translate([0, 0, top]) cylinder(d = head, h = 5);
}

// ---------- graphics (2D). Everything here keeps strokes >= 0.55 mm ----------
// Put 2D art flush into a flat top face at height h. cut=true opens it past the surface.
module ink(h, cut) { translate([0, 0, h - ink_d]) linear_extrude(ink_d + (cut ? 0.5 : 0)) children(); }

// Built-in stroke font (A-Z 0-9 and a few signs): no installed font, no missing glyphs
FONT = [
 ["0",[[[0,0],[4,0],[4,6],[0,6],[0,0]]]], ["1",[[[1,6],[2.4,6],[2.4,0]]]],
 ["2",[[[0,6],[4,6],[4,3],[0,3],[0,0],[4,0]]]], ["3",[[[0,6],[4,6],[4,0],[0,0]],[[1,3],[4,3]]]],
 ["4",[[[0,6],[0,2.5],[4,2.5]],[[3,6],[3,0]]]], ["5",[[[4,6],[0,6],[0,3],[4,3],[4,0],[0,0]]]],
 ["6",[[[4,6],[0,6],[0,0],[4,0],[4,3],[0,3]]]], ["7",[[[0,6],[4,6],[1.5,0]]]],
 ["8",[[[0,0],[4,0],[4,6],[0,6],[0,0]],[[0,3],[4,3]]]], ["9",[[[4,3],[0,3],[0,6],[4,6],[4,0],[0,0]]]],
 ["A",[[[0,0],[0,6],[4,6],[4,0]],[[0,2.5],[4,2.5]]]], ["B",[[[0,0],[0,6],[3.2,6],[3.2,3],[4,3],[4,0],[0,0]],[[0,3],[3.2,3]]]],
 ["C",[[[4,6],[0,6],[0,0],[4,0]]]], ["D",[[[0,0],[0,6],[2.6,6],[4,4.4],[4,1.6],[2.6,0],[0,0]]]],
 ["E",[[[4,6],[0,6],[0,0],[4,0]],[[0,3],[3.2,3]]]], ["F",[[[4,6],[0,6],[0,0]],[[0,3],[3.2,3]]]],
 ["G",[[[4,6],[0,6],[0,0],[4,0],[4,3],[2.2,3]]]], ["H",[[[0,0],[0,6]],[[4,0],[4,6]],[[0,3],[4,3]]]],
 ["I",[[[2,0],[2,6]]]], ["J",[[[4,6],[4,0],[0,0],[0,2]]]],
 ["K",[[[0,0],[0,6]],[[4,6],[0.6,3],[4,0]]]], ["L",[[[0,6],[0,0],[4,0]]]],
 ["M",[[[0,0],[0,6],[2,3.4],[4,6],[4,0]]]], ["N",[[[0,0],[0,6],[4,0],[4,6]]]],
 ["O",[[[0,0],[4,0],[4,6],[0,6],[0,0]]]], ["P",[[[0,0],[0,6],[4,6],[4,2.5],[0,2.5]]]],
 ["Q",[[[0,0],[4,0],[4,6],[0,6],[0,0]],[[2.4,1.8],[4,0]]]], ["R",[[[0,0],[0,6],[4,6],[4,2.8],[0,2.8]],[[2,2.8],[4,0]]]],
 ["S",[[[4,6],[0,6],[0,3],[4,3],[4,0],[0,0]]]], ["T",[[[0,6],[4,6]],[[2,6],[2,0]]]],
 ["U",[[[0,6],[0,0],[4,0],[4,6]]]], ["V",[[[0,6],[2,0],[4,6]]]],
 ["W",[[[0,6],[0,0],[2,2.6],[4,0],[4,6]]]], ["X",[[[0,0],[4,6]],[[0,6],[4,0]]]],
 ["Y",[[[0,6],[2,3],[4,6]],[[2,3],[2,0]]]], ["Z",[[[0,6],[4,6],[0,0],[4,0]]]],
 ["-",[[[0.6,3],[3.4,3]]]], ["+",[[[0.4,3],[3.6,3]],[[2,1.4],[2,4.6]]]], ["/",[[[0,0],[4,6]]]], [".",[[[0.4,0],[0.5,0]]]]
];
function glyph(ch) = let(i = search([ch], FONT)) i[0] == [] ? [] : FONT[i[0]][1];
function txt_w(s, h, t = 0.55) = len(s) * (4*(h - t)/6 + t + 0.7) - 0.7;   // real width, for layout
module txt(s, h, t = 0.55) {   // h >= 3 stays readable from a 0.4 nozzle
    u = (h - t) / 6;
    for (i = [0 : len(s) - 1]) translate([i * (4*u + t + 0.7) + t/2, t/2])
        for (pl = glyph(s[i])) for (k = [0 : len(pl) - 2]) hull() {
            translate(pl[k] * u) square(t, center = true);
            translate(pl[k+1] * u) square(t, center = true);
        }
}
module big0(w, h) { difference() {
    polygon([[0,0],[w*0.78,0],[w,w*0.22],[w,h],[w*0.22,h],[0,h-w*0.22]]);
    translate([w*0.34, h*0.2]) square([w*0.32, h*0.6]); } }
module big7(w, h) { a = h*0.28; polygon([[0,h],[w,h],[w,h-a],[0,h-a]]);
    polygon([[w*0.58,h-a-1],[w,h-a-1],[w*0.62,0],[w*0.18,0]]); }
module chevron(w, h, t) { polygon([[0,0],[w/2,h],[w,0],[w,t],[w/2,h+t],[0,t]]); }
module hazard(w, h, n, dir = 1) { p = w / n;
    intersection() { square([w, h]); for (i = [-2 : n + 2])
        translate([i*p, 0]) polygon([[0,0],[p*0.52,0],[p*0.52 + dir*h*0.7,h],[dir*h*0.7,h]]); } }
module bars(ws, h, g = 0.6, i = 0) {
    if (i < len(ws)) { square([ws[i], h]); translate([ws[i] + g, 0]) bars(ws, h, g, i + 1); } }
module target(s, t = 0.55) { difference() { square(s, center = true); square(s - 2*t, center = true); }
    square([s*0.5, t], center = true); square([t, s*0.5], center = true); }
module pixels(rows, p) {   // rows of "#" and ".", top row first
    for (r = [0 : len(rows) - 1]) for (k = [0 : len(rows[r]) - 1]) if (rows[r][k] == "#")
        translate([k*p - 0.04, (len(rows) - 1 - r)*p - 0.04]) square(p + 0.08); }
module dots(nx, ny, p, d0, d1) {   // halftone: dot size runs d0 -> d1 along X
    for (i = [0 : nx - 1]) for (j = [0 : ny - 1])
        translate([(i + (j % 2)*0.5)*p, j*p*0.87]) circle(d = d0 + (d1 - d0)*i/max(1, nx - 1), $fn = 16); }
module rings(d, n, t = 0.6, g = 0.8) { for (i = [0 : n - 1]) difference() {
    circle(d = d - 2*i*(t + g)); circle(d = d - 2*i*(t + g) - 2*t); } }

// ---------- export plumbing (used by kit.mjs; do not edit) ----------
function role_hex(r) = let(i = search([r], ROLES)) i[0] == [] ? "#ff00ff" : ROLES[i[0]][1];
function row(p) = PARTS[search([p], PARTS)[0]];
module ink_of(p, role) { intersection() { solid(p); art(p, role, false); } }
module base_of(p) { difference() { solid(p); for (r = row(p)[3]) art(p, r, true); } }
module kit_main() {
    echo("KIT", PARTS, GAUGES, DIMS, ROLES);
    if (part == "assembly") {
        for (q = PARTS) for (i = [0 : q[4] - 1]) place(q[0], i) {
            color(role_hex(q[2])) base_of(q[0]);
            for (r = q[3]) color(role_hex(r)) ink_of(q[0], r);
        }
    } else if (part != "none") {
        if (layer == "base") base_of(part);
        else if (layer == "solid") solid(part);
        else ink_of(part, layer);
    }
}
module kit_probe(p, i) { place(p, i) polyhedron([[0,0,0],[10,0,0],[0,20,0],[0,0,30]], [[0,1,2],[0,3,1],[0,2,3],[1,3,2]]); }
