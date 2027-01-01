// ============================================================
//  MECH HEADSET BRACKET 07  -  壁掛式耳機支架（原創機甲造型）
//  單位 mm。座標：Y=0 為牆面，+Y 朝外，Z=0 為耳機承托面。
//
//  匯出：把 part 改成下列其中一個 -> F6 (Render) -> F7 (Export STL)
//    "assembly" 組合預覽（不要拿來列印）
//    "body" 主體 x1   "chest" 胸甲 x1   "mask" 面罩 x1
//    "optic" 鏡片 x1  "pins" 定位銷（一次 4 支）
// ============================================================
part = "assembly";

/* [主要尺寸] */
body_w      = 44;   // 主體寬度
plate_t     = 10;   // 背板厚度
plate_top   = 80;   // 背板頂端高度（承托面以上）
plate_bot   = 62;   // 背板底端深度（承托面以下）
saddle_in   = 24;   // 承托面起點（離牆）
saddle_len  = 46;   // 承托面長度 = 可容納的頭梁寬度
arm_t       = 18;   // 托臂厚度
lip_h       = 10;   // 前端防滑擋塊高度

/* [螺絲：4 mm 沉頭木螺絲] */
screw_d     = 4.5;  // 穿孔直徑
head_d      = 9;    // 沉頭直徑
screw_z     = [34, 64];

/* [配合公差] */
pin_d       = 5;    // 定位銷直徑
pin_len     = 12;
pin_gap     = 0.2;  // 銷孔直徑加大量；太緊改 0.3，太鬆改 0.1
optic_d     = 13;
optic_gap   = 0.3;

/* [Hidden] */
$fn   = 64;
eps   = 0.01;
c     = 3;                        // 側邊 45 度倒角
nose0 = saddle_in + saddle_len;   // 擋塊起點
nose1 = nose0 + 14;               // 前端面
nose_mid   = (lip_h - arm_t) / 2; // 面罩中心高度
chest_mid  = 48;                  // 胸甲中心高度
chest_pins = [[-13, 4], [13, 4]];
mask_pins  = [[11, 10], [-11, -10]];

// ---------- 工具 ----------
// 側面輪廓 (Y,Z) 沿 X 擠出，兩側 45 度倒角（側躺列印免支撐）
module side(w) { rotate([90, 0, 90]) linear_extrude(w, center = true) children(); }
module slab(pts, w = body_w, ch = c) {
    hull() {
        side(w - 2*ch) polygon(pts);
        side(w) offset(delta = -ch) polygon(pts);
    }
}
// 正面零件：局部 XY 為正面，+Z 朝觀看者
module front(y, z) { translate([0, y, z]) rotate([90, 0, 180]) children(); }
module plate(pts, h, ch = 1.5) {
    hull() {
        linear_extrude(h - ch) polygon(pts);
        linear_extrude(h) offset(delta = -ch) polygon(pts);
    }
}
module block(x0, y0, x1, y1, h) { translate([x0, y0, 0]) cube([x1 - x0, y1 - y0, h]); }

// ---------- 主體 ----------
module arm() {
    top_ch = 7;   // 承托面兩側大倒角，貼合頭梁弧度
    hull() {
        side(body_w - 2*top_ch) polygon([[2,-arm_t],[nose0+2,-arm_t],[nose0+2,0],[2,0]]);
        side(body_w - 2*c)      polygon([[2,-arm_t],[nose0+2,-arm_t],[nose0+2,-top_ch+c],[2,-top_ch+c]]);
        side(body_w)            polygon([[2+c,-arm_t+c],[nose0+2,-arm_t+c],[nose0+2,-top_ch],[2+c,-top_ch]]);
    }
}
module body() {
    difference() {
        union() {
            slab([[0,-plate_bot],[plate_t,-plate_bot],[plate_t,plate_top],[0,plate_top]], ch = 2);
            arm();
            // 內側肩部
            slab([[4,-10],[saddle_in,-10],[saddle_in,0],[plate_t,14],[4,14]]);
            // 前端擋塊
            slab([[nose0,-arm_t],[nose1,-arm_t],[nose1,lip_h],[nose0+7,lip_h],[nose0,0]]);
            // 斜撐
            slab([[3,-plate_bot],[13,-plate_bot],[nose0+2,-arm_t+4],[nose0-16,-arm_t+4]]);
        }
        // 螺絲孔 + 沉頭
        for (z = screw_z) translate([0, 0, z]) rotate([-90, 0, 0]) {
            translate([0, 0, -1]) cylinder(d = screw_d, h = plate_t + 2);
            translate([0, 0, plate_t - 1 - (head_d - screw_d)/2])
                cylinder(d1 = screw_d, d2 = head_d, h = (head_d - screw_d)/2);
            translate([0, 0, plate_t - 1 - eps]) cylinder(d = head_d, h = 2);
        }
        // 定位銷孔
        front(plate_t - 7, chest_mid) for (p = chest_pins)
            translate([p[0], p[1], 0]) cylinder(d = pin_d + pin_gap, h = 8);
        front(nose1 - 7, nose_mid) for (p = mask_pins)
            translate([p[0], p[1], 0]) cylinder(d = pin_d + pin_gap, h = 8);
        // 側面凹槽細節
        for (s = [-1, 1]) translate([s * body_w/2, 0, 0]) {
            side(2.4) polygon([[30,-13],[58,-13],[61,-10],[33,-10]]);
            side(2.4) translate([nose0 + 7, -6]) circle(d = 7, $fn = 6);
            side(2.4) translate([plate_t/2 + 4, -arm_t/2]) circle(d = 7, $fn = 6);
            for (i = [0:3]) side(2.4) translate([27 + i*6, -41 + i*5.2])
                rotate(41) square([3, 5], center = true);
        }
    }
}

// ---------- 胸甲（遮住螺絲，可拆） ----------
module digit0() { difference() { square([8, 12]); translate([2.2, 2.2]) square([3.6, 7.6]); } }
module digit7() { polygon([[0,12],[8,12],[8,8.6],[4.6,0],[2,0],[5.2,9.6],[0,9.6]]); }
module chest() {
    difference() {
        union() {
            plate([[-18,32],[18,32],[32,20],[32,2],[20,-14],[-20,-14],[-32,2],[-32,20]], 5);
            plate([[-20,-8],[20,-8],[20,-26],[16,-30],[-16,-30],[-20,-26]], 5);
            // 左右裝甲片（刻意不對稱）
            plate([[-16.5,30],[3,30],[3,8],[-2,0],[-19,0],[-30,3],[-30,19.5]], 9, 2);
            plate([[6,30],[16.5,30],[30,19.5],[30,3],[19,0],[6,0]], 9, 2);
            // 腹部裝甲
            plate([[-17,-4],[17,-4],[17,-24],[14,-27],[-17,-27]], 7.5, 1.5);
        }
        for (p = chest_pins) translate([p[0], p[1], -1]) cylinder(d = pin_d + pin_gap, h = 7);
        // 刻印 07、條碼、散熱槽
        translate([-22, 11, 7]) linear_extrude(3) { digit0(); translate([10, 0]) digit7(); }
        for (i = [0:3]) translate([10 + i*4, 15, 7.6]) rotate(-25) block(0, -4, 1.8, 6, 3);
        for (i = [0:4]) block(-13 + i*3.6, -23, -13 + i*3.6 + [1,2,1,1.6,2.2][i], -15, 20);
        // 底部撬開缺口（拆下時用一字起子）
        block(-5, -32, 5, -27.5, 1.6);
    }
}

// ---------- 面罩 ----------
module mask() {
    difference() {
        union() {
            plate([[-20,22],[20,22],[27,14],[27,-6],[16,-24],[-16,-24],[-27,-6],[-27,14]], 5);
            // 眉甲：右側下壓，形成不對稱視線
            plate([[-19,21],[19,21],[25.5,13],[25.5,4],[6,4],[2,8.5],[-25.5,8.5],[-25.5,13]], 11, 2.5);
            // 下顎
            plate([[-25.5,-6],[3,-6],[7,-3],[25.5,-3],[25.5,-6],[15,-22.5],[-15,-22.5]], 9, 2);
            // 鼻樑凸脊
            plate([[-5,-9],[5,-9],[3,-22.5],[-3,-22.5]], 11.5, 1.5);
            // 側耳模組與短天線
            plate([[21,15],[29,15],[29,-5],[21,-5]], 8, 1.5);
            plate([[23,10],[28,10],[28,28],[26,30],[23,30]], 5, 1);
        }
        // 鏡片座
        translate([-10, 1, 2]) cylinder(d = optic_d + optic_gap, h = 20);
        // 下顎散熱槽
        for (s = [-1, 1]) for (i = [0:2])
            translate([s*(9 + i*3.6), -13 + i*1.2, 7]) block(-0.9, -4, 0.9, 4, 5);
        // 眉甲刻線
        translate([0, 0, 9.2]) block(8, 9, 20, 10.4, 3);
        translate([0, 0, 9.2]) block(8, 12, 15, 13.4, 3);
        for (p = mask_pins) translate([p[0], p[1], -1]) cylinder(d = pin_d + pin_gap, h = 7);
    }
}

// ---------- 鏡片 ----------
module optic() {
    difference() {
        union() {
            cylinder(d = optic_d, h = 5);
            translate([0, 0, 5]) cylinder(d1 = optic_d, d2 = optic_d - 3, h = 1.5);
        }
        translate([0, 0, 5]) difference() {
            cylinder(d = 8.4, h = 3);
            translate([0, 0, -1]) cylinder(d = 5, h = 5);
        }
    }
}

// ---------- 定位銷（平躺列印，底部切平） ----------
module pin() {
    intersection() {
        rotate([90, 0, 0]) hull() {
            cylinder(d = pin_d, h = pin_len - 1, center = true);
            cylinder(d = pin_d - 1, h = pin_len, center = true);
        }
        translate([-pin_d, -pin_len, -pin_d/2 + 0.5]) cube([2*pin_d, 2*pin_len, pin_d]);
    }
}

// ---------- 輸出（各零件皆已轉到列印方向，底面 Z=0） ----------
if (part == "body")  translate([0, 0, body_w/2]) rotate([0, -90, 0]) body();
if (part == "chest") chest();
if (part == "mask")  mask();
if (part == "optic") optic();
if (part == "pins")  for (i = [0:3]) translate([i*9, 0, pin_d/2 - 0.5]) pin();
if (part == "assembly") {
    color("#2b2e31") body();
    color("#d9d6cb") front(plate_t, chest_mid) chest();
    color("#d9d6cb") front(nose1, nose_mid) mask();
    color("#c6f135") front(nose1, nose_mid) translate([-10, 1, 2]) optic();
}
