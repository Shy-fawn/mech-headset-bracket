// ============================================================
//  MECH HEADSET BRACKET 07 / V2 - 模組化圖形版（原創造型）
//  單位 mm。Y=0 為牆面，+Y 朝外，Z=0 為耳機承托面。
//
//  part  : assembly / body / chest / shoulder_l / shoulder_r /
//          tag / mask / jaw / lens / pins
//  layer : base    主色本體（圖形處為 0.6 mm 凹槽，單色列印就用這個）
//          black / green / white / magenta   嵌色片（多色列印用）
//          solid   未刻圖形的實心版
//  F6 算圖 -> F7 匯出 STL
// ============================================================
part  = "assembly";
layer = "base";

/* [主要尺寸] */
body_w     = 44;    // 主體寬度
plate_t    = 10;    // 背板厚度
plate_top  = 80;
plate_bot  = 62;
saddle_in  = 24;    // 承托面起點（離牆）
saddle_len = 46;    // 頭梁可用寬度
arm_t      = 18;
lip_h      = 10;
lip_t      = 8;     // 前端擋塊厚度

/* [螺絲：4 mm 沉頭木螺絲] */
screw_d = 4.5;
head_d  = 9;
screw_z = [34, 64];

/* [配合公差] */
pin_d    = 5;
pin_gap  = 0.2;     // 太緊改 0.3，太鬆改 0.1
lens_d   = 16;
lens_gap = 0.3;
slot_gap = 0.25;    // 卡榫間隙
seam     = 1;       // 模組接縫

/* [圖形] */
ink_d = 0.6;        // 嵌色深度（0.2 層高 = 3 層）

/* [Hidden] */
$fn   = 48;
eps   = 0.01;
c     = 3;
nose0 = saddle_in + saddle_len;
nose1 = nose0 + lip_t;
nose_mid  = (lip_h - arm_t) / 2;
chest_mid = 48;
chest_pins = [[-9, 3], [13, 3]];
mask_pins  = [[-11, -9], [11, -9]];
chest_pin_len = 14;
mask_pin_len  = 18;
H_chest = 10; H_sl = 13; H_sr = 11; H_tag = 8;
H_face = 9; H_brow1 = 14; H_brow2 = 17.5; H_jaw = 9; H_strap = 10.5;

// ============ 工具 ============
module side(w) { rotate([90, 0, 90]) linear_extrude(w, center = true) children(); }
module slab(pts, w = body_w, ch = c) {
    hull() { side(w - 2*ch) polygon(pts); side(w) offset(delta = -ch) polygon(pts); }
}
module front(y, z) { translate([0, y, z]) rotate([90, 0, 180]) children(); }
module round2(r) { offset(r = r) offset(delta = -r) children(); }
// 圓潤外殼（凸輪廓）：頂緣為 1/4 圓角
module shell(pts, h, r = 1.5, corner = 3) {
    hull() {
        linear_extrude(h - r) round2(corner) polygon(pts);
        for (a = [25, 50, 90]) linear_extrude(h - r + r*sin(a))
            offset(delta = -r*(1 - cos(a))) round2(corner) polygon(pts);
    }
}
module box(x0, y0, x1, y1) { translate([x0, y0]) square([x1 - x0, y1 - y0]); }
module box3(x0, y0, x1, y1, z0, z1) { translate([0, 0, z0]) linear_extrude(z1 - z0) box(x0, y0, x1, y1); }
// 嵌色：h 為所在平面高度；cut=true 時多切一點穿出表面
module ink(h, cut) { translate([0, 0, h - ink_d]) linear_extrude(ink_d + (cut ? 0.5 : 0)) children(); }

// ============ 圖形語彙（自製字型，不需安裝字體） ============
function gl(ch) =
    ch=="0" ? [[[0,0],[4,0],[4,6],[0,6],[0,0]]] :
    ch=="1" ? [[[1,6],[2.4,6],[2.4,0]]] :
    ch=="2" ? [[[0,6],[4,6],[4,3],[0,3],[0,0],[4,0]]] :
    ch=="3" ? [[[0,6],[4,6],[4,0],[0,0]],[[1,3],[4,3]]] :
    ch=="4" ? [[[0,6],[0,2.5],[4,2.5]],[[3,6],[3,0]]] :
    ch=="5" ? [[[4,6],[0,6],[0,3],[4,3],[4,0],[0,0]]] :
    ch=="6" ? [[[4,6],[0,6],[0,0],[4,0],[4,3],[0,3]]] :
    ch=="7" ? [[[0,6],[4,6],[1.5,0]]] :
    ch=="8" ? [[[0,0],[4,0],[4,6],[0,6],[0,0]],[[0,3],[4,3]]] :
    ch=="A" ? [[[0,0],[0,6],[4,6],[4,0]],[[0,2.5],[4,2.5]]] :
    ch=="C" ? [[[4,6],[0,6],[0,0],[4,0]]] :
    ch=="D" ? [[[0,0],[0,6],[2.6,6],[4,4.4],[4,1.6],[2.6,0],[0,0]]] :
    ch=="E" ? [[[4,6],[0,6],[0,0],[4,0]],[[0,3],[3.2,3]]] :
    ch=="H" ? [[[0,0],[0,6]],[[4,0],[4,6]],[[0,3],[4,3]]] :
    ch=="K" ? [[[0,0],[0,6]],[[4,6],[0.6,3],[4,0]]] :
    ch=="L" ? [[[0,6],[0,0],[4,0]]] :
    ch=="M" ? [[[0,0],[0,6],[2,3.4],[4,6],[4,0]]] :
    ch=="O" ? [[[0,0],[4,0],[4,6],[0,6],[0,0]]] :
    ch=="P" ? [[[0,0],[0,6],[4,6],[4,2.5],[0,2.5]]] :
    ch=="S" ? [[[4,6],[0,6],[0,3],[4,3],[4,0],[0,0]]] :
    ch=="U" ? [[[0,6],[0,0],[4,0],[4,6]]] :
    ch=="-" ? [[[0.6,3],[3.4,3]]] : [];
module txt(s, h, t = 0.55) {
    u = (h - t) / 6;
    for (i = [0 : len(s) - 1]) translate([i * (4*u + t + 0.7) + t/2, t/2])
        for (pl = gl(s[i])) for (k = [0 : len(pl) - 2]) hull() {
            translate(pl[k] * u) square(t, center = true);
            translate(pl[k+1] * u) square(t, center = true);
        }
}
module chevron(w, h, t) { polygon([[0,0],[w/2,h],[w,0],[w,t],[w/2,h+t],[0,t]]); }
module hazard(w, h, n, dir = 1) {
    p = w / n;
    intersection() { square([w, h]); for (i = [-2 : n + 2])
        translate([i*p, 0]) polygon([[0,0],[p*0.52,0],[p*0.52 + dir*h*0.7,h],[dir*h*0.7,h]]); }
}
module bars(ws, h, g = 0.6, i = 0) {
    if (i < len(ws)) { square([ws[i], h]); translate([ws[i] + g, 0]) bars(ws, h, g, i + 1); }
}
module target(s) { // 對位方框 + 十字
    difference() { square(s, center = true); square(s - 1.1, center = true); }
    square([s*0.5, 0.55], center = true); square([0.55, s*0.5], center = true);
}
module pixels(rows, p) { // 像素圖騰，略為重疊避免僅以角點相接
    for (r = [0 : len(rows) - 1]) for (k = [0 : len(rows[r]) - 1]) if (rows[r][k] == "#")
        translate([k*p - 0.04, (len(rows) - 1 - r)*p - 0.04]) square(p + 0.08);
}
module big0(w, h) { difference() {
    polygon([[0,0],[w-3,0],[w,3],[w,h],[3,h],[0,h-3]]);
    translate([w*0.34, h*0.2]) round2(0.9) square([w*0.32, h*0.6]); } }
module big7(w, h) {
    polygon([[0,h],[w,h],[w,h-7],[0,h-7]]);
    polygon([[w-6,h-8],[w,h-8],[w-5.5,0],[w-12,0]]);   // 與上橫槓留 1 mm 斷縫
}

// ============ 1 主體 ============
module body_solid() {
    top_ch = 7;
    difference() {
        union() {
            slab([[0,-plate_bot],[plate_t,-plate_bot],[plate_t,plate_top],[0,plate_top]], ch = 2);
            hull() {
                side(body_w - 2*top_ch) polygon([[2,-arm_t],[nose0+2,-arm_t],[nose0+2,0],[2,0]]);
                side(body_w - 2*c) polygon([[2,-arm_t],[nose0+2,-arm_t],[nose0+2,-top_ch+c],[2,-top_ch+c]]);
                side(body_w) polygon([[2+c,-arm_t+c],[nose0+2,-arm_t+c],[nose0+2,-top_ch],[2+c,-top_ch]]);
            }
            slab([[4,-10],[saddle_in,-10],[saddle_in,0],[plate_t,14],[4,14]]);
            slab([[nose0,-arm_t],[nose1,-arm_t],[nose1,lip_h],[nose0+1,lip_h],[nose0,0]]);
            slab([[3,-plate_bot],[13,-plate_bot],[nose0+2,-arm_t+4],[nose0-16,-arm_t+4]]);
        }
        for (z = screw_z) translate([0, 0, z]) rotate([-90, 0, 0]) {
            translate([0, 0, -1]) cylinder(d = screw_d, h = plate_t + 2);
            translate([0, 0, plate_t - 1 - (head_d - screw_d)/2])
                cylinder(d1 = screw_d, d2 = head_d, h = (head_d - screw_d)/2);
            translate([0, 0, plate_t - 1 - eps]) cylinder(d = head_d, h = 2);
        }
        front(plate_t - 7, chest_mid) pinholes(chest_pins, 0, 8);
        front(nose1 - 7, nose_mid) pinholes(mask_pins, 0, 8);
    }
}
module pinholes(ps, z0, z1) { for (p = ps) translate([p[0], p[1], z0]) cylinder(d = pin_d + pin_gap, h = z1 - z0); }
module body_ink(col, cut) {
    if (col == "black") translate([body_w/2, 0, 0]) rotate([90, 0, 90]) ink(0, cut) {
        translate([27, -13]) txt(str("SADDLE ", saddle_len), 4, 0.6);
        translate([61.5, -13]) pixels(["##.#", "#.##"], 1.8);
        for (i = [0:2]) translate([2.6, 58 + i*4]) chevron(4.8, 2.4, 1.6);
        translate([2.6, 24]) square([4.8, 14]);
    }
}

// ============ 2 胸甲 ============
module chest_solid() {
    difference() {
        shell([[-16,-27],[-12,-30],[17,-30],[24,-23],[24,15],[-16,15]], H_chest, 1.2, 2);
        // 肩甲舌片槽 + 正面可見的卡榫缺口
        g = slot_gap;
        box3(-20, -2-g, -4+g, 8+g, -1, 3+g);
        box3(8-g, -2-g, 30, 8+g, -1, 3+g);
        box3(-20, -1.5, -11.5, 7.5, -1, 20);
        box3(19.5, -1.5, 30, 7.5, -1, 20);
        // 吊牌 T 形槽
        box3(-g, 12, 8+g, 20, -1, 3+g);
        box3(-4-g, 10.5-g, 12+g, 13.5+g, -1, 3+g);
        pinholes(chest_pins, -1, 8);
        // 底部撬開缺口
        box3(-2, -32, 8, -27.5, -1, 1.6);
        // 分件線
        box3(-20, -13.9, 30, -13.3, H_chest - 0.6, 20);
    }
}
module chest_ink(col, cut) ink(H_chest, cut) {
    if (col == "black") {
        translate([-10.6, -12.2]) big0(13.4, 25);
        translate([4.4, -12.2]) big7(14.4, 25);
        translate([-14, -19.8]) bars([0.6,1.4,0.6,0.6,2,0.6,1,0.6], 5);
        translate([-0.5, -19.8]) pixels(["#.##.#", ".##.##", "#.#.#."], 1.67);
        translate([6, -28]) for (i = [0:2]) translate([i*2.4, 0]) rotate(-90) mirror([1, 0]) chevron(6.5, 1.8, 1.2);
        translate([12.4, -19.4]) txt("02A", 3.6, 0.6);
        translate([-11.6, -26.4]) txt("MOD02", 3.6, 0.65);
        translate([20.9, 11.4]) square([0.6, 2.4], center = true);
        translate([20.9, 11.4]) square([2.4, 0.6], center = true);
        translate([-11.6, -12]) rotate(90) txt("U-7", 2.9);
    }
    if (col == "green") difference() {
        box(-12.5, -28, 5, -21.2);
        translate([-11.6, -26.4]) txt("MOD02", 3.6, 0.65);
    }
    if (col == "magenta") difference() {
        box(14.6, -27, 19.4, -21.2);
        translate([15.5, -26.1]) txt("3", 4, 0.7);
    }
}

// ============ 3 左肩（大） ============
module shoulder_l_solid() {
    difference() {
        union() {
            shell([[-32,-3],[-25,-10],[-17,-10],[-17,32],[-25,32],[-32,24]], H_sl, 2, 2.5);
            box3(-19, -2, -4, 8, 0, 3);              // 舌片
            box3(-19, -1, -12, 7, 0, H_chest + 0.8); // 可見卡榫
        }
        pinholes([chest_pins[0]], -1, 20);
        // 外側握槽與分件線
        for (i = [0:3]) box3(-40, 8 + i*3.4, -30.6, 9.6 + i*3.4, 2.5, 20);
        box3(-40, 2.6, -16.9, 3.2, H_sl - 0.6, 20);
    }
}
module shoulder_l_ink(col, cut) ink(H_sl, cut) {
    if (col == "black") {
        translate([-29.2, 18.6]) chevron(9.6, 5, 4);
        translate([-29.2, 11.4]) chevron(9.6, 5, 4);
        box(-25.7, 6, -23.1, 14.4);
        translate([-27.4, -3.6]) txt("01", 5, 0.9);
    }
    if (col == "white") { box(-28.4, 5.8, -26.8, 9.8); box(-22, 5.8, -19.6, 7.4); box(-22, 8.2, -19.6, 9.8); }
}

// ============ 4 右肩（小） ============
module shoulder_r_solid() {
    difference() {
        union() {
            shell([[25,-6],[29,-6],[32,-2],[32,12],[29,16],[25,16]], H_sr, 1.2, 1.2);
            box3(8, -2, 27, 8, 0, 3);
            box3(20, -1, 27, 7, 0, H_chest + 0.8);
        }
        pinholes([chest_pins[1]], -1, 20);
        for (i = [0:2]) box3(31, 1 + i*3, 40, 2.4 + i*3, 2.5, 8.5);
    }
}
module shoulder_r_ink(col, cut) ink(H_sr, cut) {
    if (col == "black") { box(26.4, 2.4, 30.6, 9.4); translate([27.4, -4.6]) rotate(0) bars([0.6, 1.2], 5, 0.6); }
    if (col == "magenta") box(26.4, 10.4, 29.4, 13.4);
}

// ============ 5 吊牌 ============
module tag_solid() {
    difference() {
        union() {
            shell([[-16,16],[24,16],[24,26],[16,32],[-8,32],[-16,26]], H_tag, 1, 1.5);
            box3(0, 12, 8, 18, 0, 3);
            box3(-4, 10.5, 12, 13.5, 0, 3);
        }
        translate([0, 0, -1]) linear_extrude(20) round2(2.4) box(-4, 24.4, 12, 29.4);
    }
}
module tag_ink(col, cut) ink(H_tag, cut) {
    if (col == "white") {
        translate([-2.5, 18.4]) txt("PULL", 4, 0.7);
        translate([-14, 18]) hazard(9, 4.6, 4, 1);
        translate([13, 18]) hazard(9, 4.6, 4, -1);
        translate([-13.2, 23.6]) txt("05", 3.4, 0.65);
        difference() { round2(2.9) box(-5.5, 23.2, 13.5, 30.6); round2(2.6) box(-4.9, 23.8, 12.9, 30); }
    }
    if (col == "green") box(15.6, 23.8, 21, 26);
}

// ============ 6 面罩 ============
module jaw_2d() { polygon([[-17,-6],[17,-6],[14,-13],[11,-22],[-11,-22],[-16,-14]]); }
module mask_solid() {
    difference() {
        union() {
            shell([[-28,16],[-20,24],[18,24],[25,19],[28,8],[28,-6],[17,-25],[-15,-25],[-30,-8]], H_face, 1.2, 3);
            shell([[-26.5,13.3],[-26.5,15.5],[-19.5,22.5],[3,22.5],[3,13.3]], H_brow1, 1.5, 0.8);
            shell([[1,10],[4,7.5],[24.5,7.5],[24.5,17],[17,22.5],[1,22.5]], H_brow2, 2, 1);
            shell([[22.5,-4],[30,-4],[30,8.5],[22.5,8.5]], 12.5, 1.2, 1.5);           // 側耳
            shell([[23,8],[27.5,8],[27.5,28],[25.5,30],[23,30]], 7, 1, 0.8);          // 短天線
        }
        translate([-12, 4.6, 4]) cylinder(d = lens_d + lens_gap, h = 30);
        // 下顎模組槽
        translate([0, 0, 6]) linear_extrude(20) round2(1) offset(delta = seam) jaw_2d();
        pinholes(mask_pins, -1, 10);
        // 散熱鰭片、側耳凹槽、分件線
        for (i = [0:6]) box3(-17.5 + i*2.7, 19.6, -16.2 + i*2.7, 30, 6, 40);
        for (i = [0:2]) box3(28.6, -2 + i*3.2, 40, -0.6 + i*3.2, 3, 10.5);
        box3(13.9, 6, 14.5, 30, H_brow2 - 0.7, 40);
    }
}
module mask_ink(col, cut) {
    if (col == "black") {
        ink(H_brow2, cut) {
            difference() { box(4.4, 10, 12.8, 18.4); translate([5.4, 11]) pixels(["#.##", ".##.", "##.#", "#..#"], 1.6); }
            translate([15.8, 10.2]) txt("06", 3.8, 0.7);
        }
        ink(H_brow1, cut) translate([-23.4, 15]) hazard(21, 3.8, 9, 1);
        ink(H_face, cut) {
            translate([0, -3.4]) pixels(["#.#..##.", ".##.#..#", "#..##.#."], 2.4);
            translate([-24.6, 1.5]) target(4.4);
            translate([22.2, -8.8]) target(3.8);
            translate([-25.8, -9.6]) txt("6A", 3.2);
        }
        ink(12.5, cut) translate([24.4, 0.2]) { square([3.8, 1]); translate([0, 2]) square([3.8, 1]); }
    }
    if (col == "green") {
        ink(H_brow2, cut) box(15.8, 15.6, 18, 18.4);
        ink(H_face, cut) { box(0, 4.4, 9.6, 6.6); box(12, 4.4, 14.4, 6.6); }
        ink(7, cut) box(24.2, 23, 26.3, 27);
    }
    if (col == "magenta") ink(H_brow2, cut) box(18.8, 15.6, 21.2, 18.4);
}

// ============ 7 下顎快拆匣 ============  （局部 Z=0 對應面罩 Z=6）
module jaw_solid() {
    difference() {
        union() {
            shell([[-17,-6],[17,-6],[14,-13],[11,-22],[-11,-22],[-16,-14]], H_jaw, 1.2, 1);
            shell([[-5.6,-6],[5.6,-6],[5.6,-22],[-5.6,-22]], H_strap, 0.8, 0.6);   // 束帶
        }
        pinholes(mask_pins, -1, 6);
        for (s = [-1, 1]) for (i = [0:1]) box3(s*(8 + i*2.6) - 0.7, -19.6, s*(8 + i*2.6) + 0.7, -14, 4, 20);
        box3(-20, -12.9, -5.6, -12.4, H_jaw - 0.6, 20);
        box3(5.6, -12.9, 20, -12.4, H_jaw - 0.6, 20);
    }
}
module jaw_ink(col, cut) {
    if (col == "black") {
        ink(H_strap, cut) {
            translate([-4.5, -20.4]) { difference() { square([9, 6]); translate([0.95, 1.3]) scale([1, 1]) txt("07", 3.4, 0.7); } }
            box(-0.35, -13.6, 0.35, -9.6);
            translate([-4, -9]) hazard(8, 1.9, 4, 1);
        }
        ink(H_jaw, cut) {
            translate([-14, -11.2]) chevron(5, 2.2, 1.4);
            translate([8.2, -11]) txt("07", 3.2, 0.6);
        }
    }
    if (col == "white") ink(H_strap, cut) { box(-4.4, -13.6, -1.4, -10); box(1.4, -13.6, 4.4, -10); }
}

// ============ 8 鏡片（亮面） ============  （局部 Z=0 對應面罩 Z=4）
module lens() {
    difference() {
        union() {
            cylinder(d = lens_d, h = 7);
            translate([0, 0, 7 - eps]) hull() for (a = [0 : 10 : 80]) cylinder(d = lens_d - 4*(1 - cos(a)), h = 4*sin(a) + eps);
        }
        translate([0, 0, 8.6]) difference() { cylinder(d = 10.6, h = 9); translate([0, 0, -1]) cylinder(d = 8.4, h = 20); }
        translate([-0.5, -2.6, 9.6]) cube([1, 5.2, 9]);
    }
}

// ============ 定位銷：胸甲 14 mm x2、面罩 18 mm x2 ============
module pin(l) {
    translate([0, 0, pin_d/2 - 0.5]) intersection() {
        rotate([90, 0, 0]) hull() {
            cylinder(d = pin_d, h = l - 1, center = true);
            cylinder(d = pin_d - 1, h = l, center = true);
        }
        translate([-pin_d, -l, -pin_d/2 + 0.5]) cube([2*pin_d, 2*l, pin_d]);
    }
}

// ============ 輸出 ============
inks = ["black", "green", "white", "magenta"];
module solid_of(p) {
    if (p == "body") body_solid();             if (p == "chest") chest_solid();
    if (p == "shoulder_l") shoulder_l_solid(); if (p == "shoulder_r") shoulder_r_solid();
    if (p == "tag") tag_solid();               if (p == "mask") mask_solid();
    if (p == "jaw") jaw_solid();               if (p == "lens") lens();
    if (p == "pins") for (i = [0:3]) translate([i*9, 0, 0]) pin(i < 2 ? chest_pin_len : mask_pin_len);
}
// 嵌色片裁到零件表面以內
module ink_of(p, col, cut = false) {
    if (cut) ink_raw(p, col, true);
    else intersection() { solid_of(p); ink_raw(p, col, false); }
}
module ink_raw(p, col, cut) {
    if (p == "body") body_ink(col, cut);             if (p == "chest") chest_ink(col, cut);
    if (p == "shoulder_l") shoulder_l_ink(col, cut); if (p == "shoulder_r") shoulder_r_ink(col, cut);
    if (p == "tag") tag_ink(col, cut);               if (p == "mask") mask_ink(col, cut);
    if (p == "jaw") jaw_ink(col, cut);
}
module base_of(p) { difference() { solid_of(p); for (k = inks) ink_of(p, k, true); } }
module lay(p) { if (p == "body") translate([0, 0, body_w/2]) rotate([0, -90, 0]) children(); else children(); }

W = "#d5d9dc"; K = "#17191b"; G = "#c6f02c"; M = "#e5187e";
module show(p, col) { color(col) base_of(p); color(K) ink_of(p, "black"); color(G) ink_of(p, "green"); color(W) ink_of(p, "white"); color(M) ink_of(p, "magenta"); }

if (part == "assembly") {
    show("body", W);
    front(plate_t, chest_mid) { show("chest", W); show("shoulder_l", G); show("shoulder_r", W); show("tag", K); }
    front(nose1, nose_mid) { show("mask", W); translate([0, 0, 6]) show("jaw", G); translate([-12, 4.6, 4]) color(M) lens(); }
} else lay(part) {
    if (layer == "base") base_of(part);
    else if (layer == "solid") solid_of(part);
    else ink_of(part, layer);
}
