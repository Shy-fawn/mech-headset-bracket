// node selftest.mjs : the starter must pass, and each deliberately broken copy must be reported
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, copyFileSync, rmSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
const HERE = dirname(fileURLToPath(import.meta.url)), T = join(HERE, '..', 'assets', 'template'), W = mkdtempSync(join(tmpdir(), 'kit-selftest-'));
const S = readFileSync(join(T, 'design.scad'), 'utf8');
const cases = [
  ['starter', '', '', /^0 FAIL, 0 WARN/m],
  ['pins too thick', 'pin_gap = 0.2;', 'pin_gap = -0.3;', /FAIL.*overlap by/],
  ['cannot be removed', '"signal"], 1, [0, -45, 0]', '"signal"], 1, [30, 0, 0]', /FAIL.*hits another part/],
  ['mirrored part', 'if (p == "face") translate', 'if (p == "face") mirror([1,0,0]) translate', /FAIL.*mirrors the part/],
  ['object too big', 'strap_t]);', 'strap_t]); translate([-15,-24,20]) cube([30,20,30]);', /FAIL.*gauge strap and/],
  ['ledge in mid-air', 'cylinder(d1 = peg_d, d2 = peg_d + 6, h = 3);', 'cylinder(d = peg_d + 16, h = 3);', /FAIL.*unsupported ledge/],
  ['floating piece', '// end flange', 'translate([0,0,plate_t+peg_l+12]) cylinder(d=9,h=3); //', /FAIL.*(separate|island)/],
  ['thin wall', 'holes(pins, pin_d + pin_gap, -1, 5);', 'holes(pins, pin_d + pin_gap, -1, 5); translate([-20,10,-1]) cube([0.8,20,9]); translate([-18.6,10,-1]) cube([0.8,20,9]);', /WARN.*thinner than/],
  ['hairline art', 'square([36, 2]);', 'square([36, 0.3]);', /WARN.*strokes under/],
  ['overlapping inks', 'translate([-18, 31.5]) square([36, 2]);', 'translate([-18, 34]) square([36, 6]);', /FAIL.*inlays overlap/],
  ['size drifted', 'plate_h = 70;', 'plate_h = 74;', /FAIL.*agreed 46/],
  ['syntax error', 'pin_l   = 10;', 'pin_l   = 10 10;', /FAIL/],
];
let bad = 0; const queue = [...cases];
async function lane() {
  for (let c; (c = queue.shift());) {
    const [name, a, b, want] = c, d = join(W, name.replace(/\W/g, '-')); mkdirSync(d);
    if (!S.includes(a)) { bad++; console.log('STALE  ', name); continue; }
    for (const f of ['kit.scad', 'kit.json']) copyFileSync(join(T, f), join(d, f)); writeFileSync(join(d, 'design.scad'), S.replace(a, () => b));
    const out = await new Promise(r => execFile(process.execPath, [join(HERE, 'kit.mjs'), 'build', d, '--quick'], { timeout: 60000 }, (e, o, err) => r(o + err)));
    const ok = want.test(out); if (!ok) bad++; console.log(ok ? 'ok     ' : 'MISSED ', name, ok ? '' : '\n' + out.slice(0, 600));
  }
}
await Promise.all([lane(), lane(), lane()]);
rmSync(W, { recursive: true, force: true });
console.log(bad ? `${bad} problem(s)` : `all ${cases.length} checks behave`); process.exitCode = bad ? 1 : 0;
