#!/usr/bin/env node
// node kit.mjs init <dir>     copy the starter project
// node kit.mjs build <dir>    compile, check, export STL, write report + viewer.html
//   --quick   skip the variants while iterating on looks
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync, copyFileSync, rmSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fork } from 'node:child_process';
import { availableParallelism } from 'node:os';

const SELF = fileURLToPath(import.meta.url), HERE = dirname(SELF);

// ---------------------------------------------------------------- worker: one OpenSCAD run
if (process.argv[2] === '--worker') {
  const M = await import('openscad-wasm');
  process.on('message', async ({ id, files, extra, defs }) => {
    const log = [], o = { noInitialRun: true, print: t => log.push(t), printErr: t => log.push(t) };
    let rc, text = '';
    try {
      let i = await (M.createOpenSCAD ?? M.default)(o); if (i.getInstance) i = i.getInstance();
      for (const [n, s] of Object.entries(files)) i.FS.writeFile('/' + n, s);
      i.FS.writeFile('/main.scad', 'include <design.scad>\n' + extra);
      rc = i.callMain(['/main.scad', '-o', '/o.stl', ...defs.flatMap(d => ['-D', d]), '--backend=manifold']);
      if (rc === 0) text = i.FS.readFile('/o.stl', { encoding: 'utf8' });
    } catch (e) { log.push('ERROR: ' + (e?.message ?? e)); rc = rc || 1; }
    const v = new Float64Array([...text.matchAll(/vertex\s+(\S+)\s+(\S+)\s+(\S+)/g)].flatMap(m => [+m[1], +m[2], +m[3]]));
    process.send({ id, rc, v, log });
  });
}

async function main() {
  const [cmd, dirArg] = process.argv.slice(2).filter(a => !a.startsWith('--')), flags = process.argv.slice(2).filter(a => a.startsWith('--'));
  if (!dirArg || !['init', 'build'].includes(cmd)) { console.log('usage: node kit.mjs init|build <dir> [--quick]'); process.exit(2); }
  const dir = resolve(dirArg);
  if (cmd === 'init') {
    const src = join(HERE, '..', 'assets', 'template'); mkdirSync(dir, { recursive: true });
    for (const f of readdirSync(src)) { if (existsSync(join(dir, f))) { console.log('kept existing', f); continue; } copyFileSync(join(src, f), join(dir, f)); console.log('created', f); }
    return;
  }
  if (!existsSync(join(HERE, 'node_modules', 'openscad-wasm'))) { console.log(`Dependencies missing. Run: npm ci --ignore-scripts   (in ${HERE})`); process.exit(2); }
  await build(dir, flags);
}

// ---------------------------------------------------------------- process pool
function makePool(files) {
  const n = Math.max(1, Math.min(6, Math.floor(availableParallelism() / 2))), idle = [], queue = [], wait = new Map(); let seq = 0;
  const kids = Array.from({ length: n }, () => {
    const k = fork(SELF, ['--worker'], { serialization: 'advanced' });
    k.on('message', r => { const done = wait.get(r.id); wait.delete(r.id); k.job = null; idle.push(k); pump(); done(r); });
    k.on('exit', c => { if (k.job != null && wait.has(k.job)) { wait.get(k.job)({ rc: 1, v: new Float64Array(), log: ['ERROR: worker stopped, code ' + c] }); wait.delete(k.job); } });
    idle.push(k); return k;
  });
  const pump = () => { while (idle.length && queue.length) { const k = idle.pop(), j = queue.shift(); k.job = j.id; k.send(j); } };
  return {
    run: (extra, defs = []) => new Promise(r => { const id = ++seq; wait.set(id, r); queue.push({ id, files, extra, defs }); pump(); }),
    close: () => kids.forEach(k => k.disconnect()),
  };
}

// ---------------------------------------------------------------- mesh maths
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = a => Math.hypot(...a);
const cross = (u, w) => [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
const at = (v, i) => [v[i * 3], v[i * 3 + 1], v[i * 3 + 2]], r2 = x => Math.round(x * 100) / 100;
function finder(n) { const p = [...Array(n).keys()], f = x => { while (p[x] !== x) x = p[x] = p[p[x]]; return x; }; return { f, join: (a, b) => { p[f(a)] = f(b); } }; }
function analyse(v) {
  const nv = v.length / 3, nt = nv / 3, ids = new Map(), t = new Int32Array(nv), pos = [];
  for (let i = 0; i < nv; i++) { const p = at(v, i), k = p.map(x => x.toFixed(4)).join(); if (!ids.has(k)) { ids.set(k, ids.size); pos.push(p); } t[i] = ids.get(k); }
  const edges = new Map(), uf = finder(ids.size), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], tris = []; let vol = 0;
  for (let i = 0; i < nt; i++) {
    const p = [0, 1, 2].map(k => at(v, i * 3 + k)), q = [0, 1, 2].map(k => t[i * 3 + k]), n = cross(sub(p[1], p[0]), sub(p[2], p[0])), L = len(n);
    vol += (p[0][0] * (p[1][1] * p[2][2] - p[1][2] * p[2][1]) - p[0][1] * (p[1][0] * p[2][2] - p[1][2] * p[2][0]) + p[0][2] * (p[1][0] * p[2][1] - p[1][1] * p[2][0])) / 6;
    for (let k = 0; k < 3; k++) { const e = q[k] + '_' + q[(k + 1) % 3]; edges.has(e) ? edges.get(e).push(i) : edges.set(e, [i]); uf.join(q[k], q[(k + 1) % 3]); for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], p[k][c]); hi[c] = Math.max(hi[c], p[k][c]); } }
    tris.push({ p, q, nz: L ? n[2] / L : 0, area: L / 2 });
  }
  let open = 0; for (const [k, l] of edges) { const [a, b] = k.split('_'); if ((edges.get(b + '_' + a)?.length ?? 0) !== l.length) open++; }
  return { tris, edges, vol, lo, hi, open, shells: nv ? new Set(pos.map((_, i) => uf.f(i))).size : 0, size: hi.map((x, i) => r2(x - lo[i])) };
}
// Group steep undersides and decide whether they are bridges, ledges or islands in mid-air
function overhangs(m) {
  const z0 = m.lo[2], down = m.tris.map((t, i) => t.area > 1e-7 && t.nz < -0.77 && Math.max(...t.p.map(p => p[2])) > z0 + 0.05 ? i : -1).filter(i => i >= 0);
  const idx = new Map(down.map((i, k) => [i, k])), uf = finder(down.length), nb = (a, b) => m.edges.get(b + '_' + a)?.[0];
  for (const i of down) for (let k = 0; k < 3; k++) { const j = nb(m.tris[i].q[k], m.tris[i].q[(k + 1) % 3]); if (idx.has(j)) uf.join(idx.get(i), idx.get(j)); }
  const g = new Map();
  for (const i of down) {
    const r = uf.f(idx.get(i)), c = g.get(r) ?? { area: 0, sup: 0, all: 0, lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9] }; g.set(r, c);
    const t = m.tris[i]; c.area += t.area;
    for (let k = 0; k < 3; k++) {
      for (let a = 0; a < 3; a++) { c.lo[a] = Math.min(c.lo[a], t.p[k][a]); c.hi[a] = Math.max(c.hi[a], t.p[k][a]); }
      const j = nb(t.q[k], t.q[(k + 1) % 3]); if (j === undefined || idx.has(j)) continue;
      const L = len(sub(t.p[k], t.p[(k + 1) % 3])), zm = (t.p[k][2] + t.p[(k + 1) % 3][2]) / 2, o = m.tris[j], far = o.p[o.q.findIndex(x => x !== t.q[k] && x !== t.q[(k + 1) % 3])];
      c.all += L; if (far && far[2] < zm - 0.005) c.sup += L;
    }
  }
  return [...g.values()].filter(c => c.area > 0.8).map(c => ({ z: r2(c.lo[2] - z0), area: r2(c.area), span: r2(Math.min(c.hi[0] - c.lo[0], c.hi[1] - c.lo[1])), held: c.all ? c.sup / c.all : 0, at: [0, 1].map(a => r2((c.lo[a] + c.hi[a]) / 2)) }));
}
function patches(v) { // separate little prisms, used by the thin-feature test
  if (!v.length) return []; const m = analyse(v), uf = finder(m.tris.length), first = new Map();
  m.tris.forEach((t, i) => t.q.forEach(q => first.has(q) ? uf.join(i, first.get(q)) : first.set(q, i)));
  const g = new Map();
  m.tris.forEach((t, i) => { const r = uf.f(i), c = g.get(r) ?? { area: 0, lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9] }; g.set(r, c); if (t.nz > 0.9) c.area += t.area; for (const p of t.p) for (let a = 0; a < 3; a++) { c.lo[a] = Math.min(c.lo[a], p[a]); c.hi[a] = Math.max(c.hi[a], p[a]); } });
  return [...g.values()];
}
// The probe is a tetrahedron with legs 10/20/30, so every vertex can be told apart by its distances
function decode(v) {
  const p = [], seen = new Set(); for (let i = 0; i < v.length / 3; i++) { const q = at(v, i), k = q.map(x => x.toFixed(3)).join(); if (!seen.has(k)) { seen.add(k); p.push(q); } }
  if (p.length !== 4) return null;
  for (const o of p) {
    const r = p.filter(q => q !== o).sort((a, b) => len(sub(a, o)) - len(sub(b, o))), d = r.map(q => len(sub(q, o)));
    if ([10, 20, 30].every((x, i) => Math.abs(d[i] - x) < 0.02)) { const a = r.map((q, i) => sub(q, o).map(c => c / [10, 20, 30][i])); return { cols: a, o, det: a[0].reduce((s, x, i) => s + x * cross(a[1], a[2])[i], 0) }; }
  }
  return null;
}
const mul = (M, p) => [0, 1, 2].map(i => M.cols[0][i] * p[0] + M.cols[1][i] * p[1] + M.cols[2][i] * p[2] + M.o[i]);
function placedBox(v, M) { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < v.length / 3; i++) { const q = mul(M, at(v, i)); for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], q[c]); hi[c] = Math.max(hi[c], q[c]); } } return { lo, hi }; }
const touch = (a, b) => [0, 1, 2].every(c => a.lo[c] < b.hi[c] - 1e-3 && b.lo[c] < a.hi[c] - 1e-3);
function stlBuffer(v) {
  const n = v.length / 9, b = Buffer.alloc(84 + n * 50); b.writeUInt32LE(n, 80);
  for (let i = 0; i < n; i++) { const p = [0, 1, 2].map(k => at(v, i * 3 + k)), c = cross(sub(p[1], p[0]), sub(p[2], p[0])), L = len(c) || 1; [...c.map(x => x / L), ...p.flat()].forEach((x, k) => b.writeFloatLE(x, 84 + i * 50 + k * 4)); }
  return b;
}

// ---------------------------------------------------------------- build
async function build(dir, flags) {
  const t0 = Date.now(), cfg = JSON.parse(readFileSync(join(dir, 'kit.json'), 'utf8').replace(/^\uFEFF/, ''));
  const files = Object.fromEntries(readdirSync(dir).filter(f => f.endsWith('.scad')).map(f => [f, readFileSync(join(dir, f), 'utf8').replace(/^\uFEFF/, '')]));
  const pool = makePool(files), res = [], add = (level, name, msg) => res.push({ level, name, msg });
  const REF = '\ntranslate([9000,0,0]) cube(10);';              // keeps an empty result exportable
  const none = ['part="none"'], warned = new Set();
  const run = async (what, extra, defs) => {
    const r = await pool.run(extra, defs);
    for (const l of r.log) if (/^(WARNING|ERROR|DEPRECATED)|Parser error/i.test(l) && !warned.has(l)) { warned.add(l); add(/^ERROR|Parser/i.test(l) ? 'FAIL' : 'WARN', 'openscad', `${what}: ${l}`); }
    return r;
  };
  const overlap = async (what, code, defs = []) => { const r = await run(what, code + REF, [...none, ...defs]); return r.rc === 0 && r.v.length ? analyse(r.v).vol - 1000 : NaN; };

  // 1. read the part table from the model itself
  const head = await run('load', REF, none), line = head.log.find(l => l.includes('"KIT"'));
  if (!line) { pool.close(); console.log(head.log.slice(-25).join('\n')); console.log('FAIL: design.scad did not load, or kit_main() is missing'); process.exit(1); }
  const [, PARTS, GAUGES, DIMS, ROLES] = JSON.parse('[' + line.replace(/^ECHO:\s*/, '') + ']');
  const roleSet = new Set(ROLES.map(r => r[0])), names = new Set(PARTS.map(p => p[0]));
  for (const p of PARTS) for (const r of [p[2], ...p[3]]) if (!roleSet.has(r)) add('FAIL', 'roles', `${p[0]} uses undefined role "${r}"`);
  for (const pal of cfg.palettes ?? []) for (const r of roleSet) if (!pal.roles[r]) add('FAIL', 'roles', `palette ${pal.label} has no colour for "${r}"`);
  if (names.size !== PARTS.length) add('FAIL', 'parts', 'duplicate part names');

  // 2. compile every part and colour layer, and read its placement
  const nozzle = cfg.printer?.nozzle ?? 0.4, bedSize = cfg.printer?.bed ?? [220, 220, 250], bridge = cfg.printer?.bridge ?? 12, minWall = cfg.minWall ?? 1.2;
  const layerDefs = (p, l) => [`part="${p}"`, `layer="${l}"`];
  const parts = await Promise.all(PARTS.map(async ([name, label, role, inks, qty, removal]) => {
    const [solid, base, ...ink] = await Promise.all(['solid', 'base', ...inks].map(l => run(`${name}/${l}`, '', layerDefs(name, l))));
    const inst = await Promise.all(Array.from({ length: qty }, async (_, i) => decode((await run(`${name} placement`, `kit_probe("${name}",${i});`, none)).v)));
    return { name, label, role, inks, qty, removal, solid, base, ink, inst };
  }));
  const bad = parts.filter(p => p.solid.rc || p.base.rc || !p.base.v.length);
  for (const p of bad) add('FAIL', p.name, 'produces no geometry');
  for (const p of parts) p.inst.forEach((M, i) => { if (!M) add('FAIL', p.name, `place() gives no rigid transform for instance ${i}`); else if (M.det < 0.99) add('FAIL', p.name, 'place() mirrors the part; the printed part would be the wrong hand'); });
  const fatal = () => res.some(r => r.level === 'FAIL');
  if (bad.length || parts.some(p => p.inst.some(M => !M))) { pool.close(); finish(); return; }

  // 3. per part: mesh, inlays, bed, overhangs, thin features
  await Promise.all(parts.map(async p => {
    const s = p.sm = analyse(p.solid.v), b = p.bm = analyse(p.base.v), im = p.ink.map(k => analyse(k.v));
    const open = s.open + b.open + im.reduce((a, m) => a + m.open, 0);
    add(open ? 'FAIL' : 'PASS', p.name, open ? `${open} open edges` : 'closed mesh');
    if (b.shells !== 1) add('FAIL', p.name, `base is ${b.shells} separate or hollow bodies; it must be 1`);
    if (Math.abs(b.lo[2]) > 0.02) add('FAIL', p.name, `lowest point is Z=${r2(b.lo[2])}, must sit on Z=0 in print orientation`);
    if (p.inks.length) { const e = b.vol + im.reduce((a, m) => a + m.vol, 0) - s.vol; p.inks.forEach((k, i) => { if (!p.ink[i].v.length) add('FAIL', p.name, `inlay "${k}" is empty`); }); add(Math.abs(e) > 0.05 ? 'FAIL' : 'PASS', p.name, Math.abs(e) > 0.05 ? `inlays overlap each other by ${r2(e)} mm3` : 'inlays fill their recesses exactly'); }
    const [X, Y, Z] = b.size, fits = Z <= bedSize[2] && ((X <= bedSize[0] && Y <= bedSize[1]) || (Y <= bedSize[0] && X <= bedSize[1]));
    add(fits ? 'PASS' : 'FAIL', p.name, `${b.size.join(' x ')} mm ${fits ? 'fits' : 'does NOT fit'} the bed`);
    const contact = b.tris.filter(t => t.nz < -0.99 && t.p.every(q => q[2] < b.lo[2] + 0.02)).reduce((a, t) => a + t.area, 0); p.contact = r2(contact);
    if (Z > 3 * Math.sqrt(contact)) add('WARN', p.name, `stands ${Z} mm tall on ${r2(contact)} mm2; add a brim or turn it`);
    if (!(cfg.supports ?? []).includes(p.name)) {
      let worst = 'PASS';
      for (const o of overhangs(b)) {
        const where = `at z=${o.z}, xy=${o.at}`;
        if (o.held < 0.02) { worst = 'FAIL'; add('FAIL', p.name, `island in mid-air ${where} (${o.area} mm2)`); }
        else if (o.held < 0.4 && o.span > 2) { worst = 'FAIL'; add('FAIL', p.name, `unsupported ledge ${o.span} mm ${where}`); }
        else if (o.span > bridge) { worst = worst === 'PASS' ? 'WARN' : worst; add(o.span > 2 * bridge ? 'FAIL' : 'WARN', p.name, `bridge of ${o.span} mm ${where}`); }
      }
      if (worst === 'PASS') add('PASS', p.name, 'prints without supports');
    } else add('WARN', p.name, 'declared as needing supports');
    // opening test: whatever a minWall-wide tool cannot reach is too thin
    const N = 9, slice = `for(i=[0:${N - 1}]) translate([0,0,i*2]) linear_extrude(1) difference(){ S(i); offset(delta=${minWall / 2}+0.005) offset(delta=${-minWall / 2}) S(i);} module S(i) projection(cut=true) translate([0,0,-(0.15+i*${(Z - 0.3) / (N - 1)})]) solid("${p.name}");`;
    const thin = patches((await run(`${p.name} walls`, slice + REF, none)).v).filter(c => c.area > 1 && c.lo[0] < 8000);
    if (thin.length) { const c = thin.sort((a, b2) => b2.area - a.area)[0]; add('WARN', p.name, `thinner than ${minWall} mm near z=${r2(0.15 + Math.round(c.lo[2] / 2) * (Z - 0.3) / (N - 1))}, xy=${[0, 1].map(a => r2((c.lo[a] + c.hi[a]) / 2))} (${thin.length} spots)`); }
    else add('PASS', p.name, `walls are at least ${minWall} mm in ${N} sampled slices`);
    const line = nozzle * 1.1;
    for (const k of p.inks) { const t = patches((await run(`${p.name}/${k} strokes`, `linear_extrude(1) difference(){ S(); offset(delta=${line / 2}+0.005) offset(delta=${-line / 2}) S();} module S() projection() ink_of("${p.name}","${k}");` + REF, none)).v).filter(c => c.area > 0.15 && c.lo[0] < 8000); if (t.length) add('WARN', p.name, `inlay "${k}" has ${t.length} strokes under ${r2(line)} mm, first at xy=${[0, 1].map(a => r2((t[0].lo[a] + t[0].hi[a]) / 2))}`); }
  }));

  // 4. assembled: interference, real-object gauges, removal paths
  const bodies = parts.flatMap(p => p.inst.map((M, i) => ({ id: p.qty > 1 ? `${p.name}#${i + 1}` : p.name, p, i, box: placedBox(p.solid.v, M), code: `place("${p.name}",${i}) solid("${p.name}");` })));
  const gauges = await Promise.all(GAUGES.map(async ([name, label]) => { const r = await run(`gauge ${name}`, `gauge("${name}");`, none); if (!r.v.length) add('FAIL', `gauge ${name}`, 'is empty'); return { name, label, v: r.v, box: placedBox(r.v, { cols: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], o: [0, 0, 0] }), code: `gauge("${name}");` }; }));
  const both = (a, b) => `intersection(){ union(){${a}} union(){${b}} }`;
  const pairs = []; bodies.forEach((a, x) => bodies.slice(x + 1).forEach(b => { if (touch(a.box, b.box)) pairs.push([a.id, b.id, both(a.code, b.code)]); }));
  const gp = gauges.flatMap(g => bodies.filter(b => touch(g.box, b.box)).map(b => [`gauge ${g.name}`, b.id, both(g.code, b.code)]));
  let clash = 0, gclash = 0;
  await Promise.all([...pairs, ...gp].map(async ([a, b, code], n) => {
    const x = await overlap(`${a} x ${b}`, code), key = [a, b].map(s => s.split('#')[0]), ok = (cfg.allowClash ?? {})[key.join('/')] ?? (cfg.allowClash ?? {})[key.reverse().join('/')] ?? 0.05;
    if (!(x <= ok)) { n < pairs.length ? clash++ : gclash++; add('FAIL', 'fit', `${a} and ${b} overlap by ${r2(x)} mm3`); }
  }));
  if (!clash) add('PASS', 'fit', `no interference between parts (${pairs.length} neighbouring pairs computed)`);
  if (gauges.length && !gclash) add('PASS', 'fit', `real-size objects fit: ${gauges.map(g => g.label).join(', ')}`);
  if (!gauges.length) add('WARN', 'fit', 'no gauge: nothing proves the real object fits');
  await Promise.all(parts.slice(0, -1).map(async (p, k) => {
    const D = len(p.removal); if (!D) { add('WARN', p.name, 'has no removal vector, so its assembly is unproven'); return; }
    const rest = bodies.filter(b => parts.indexOf(b.p) > k).map(b => b.code).join(' '), mine = bodies.filter(b => b.p === p).map(b => b.code).join(' ');
    const steps = [0.5, 1, 2, 3.5, 5, 7, 10, 14, 19, 25, 33, 45, 60, 80].filter(s => s < D).concat(D), dirv = p.removal.map(c => c / D);
    const x = await overlap(`${p.name} removal`, `for(s=[${steps}]) ${both(`translate([${dirv}]*s){${mine}}`, rest)}`);
    add(x <= 0.05 ? 'PASS' : 'FAIL', p.name, x <= 0.05 ? `slides out freely over ${r2(D)} mm (${steps.length} positions)` : `hits another part while sliding out along [${p.removal}] (${r2(x)} mm3)`);
  }));

  // 5. outside dimensions, measured on the meshes
  const env = bodies.reduce((e, b) => ({ lo: e.lo.map((x, c) => Math.min(x, b.box.lo[c])), hi: e.hi.map((x, c) => Math.max(x, b.box.hi[c])) }), { lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9] }), dimsReal = env.hi.map((x, c) => r2(x - env.lo[c]));
  if (cfg.envelope) { const ok = cfg.envelope.every((x, c) => Math.abs(x - dimsReal[c]) < 0.1); add(ok ? 'PASS' : 'FAIL', 'size', `assembled ${dimsReal.join(' x ')} mm (X x Y x Z)${ok ? ', as agreed' : `, agreed ${cfg.envelope.join(' x ')}`}`); }
  else add('WARN', 'size', `assembled ${dimsReal.join(' x ')} mm; no agreed envelope in kit.json`);

  // 6. parameters stay usable when changed
  if (!flags.includes('--quick')) await Promise.all((cfg.variants ?? []).map(async v => {
    const ms = await Promise.all(parts.map(p => run(`variant ${v} ${p.name}`, '', [...layerDefs(p.name, 'base'), ...v])));
    const broken = parts.filter((p, i) => { if (ms[i].rc || !ms[i].v.length) return true; const m = analyse(ms[i].v); return m.open || m.shells !== 1; }).map(p => p.name);
    const all = [...bodies.flatMap((a, x) => bodies.slice(x + 1).map(b => [a, b])), ...gauges.flatMap(g => bodies.map(b => [g, b]))].map(([a, b]) => both(a.code, b.code)).join(' ');
    const x = await overlap(`variant ${v}`, all, v);
    add(broken.length || !(x <= 0.05) ? 'FAIL' : 'PASS', 'variant', `${v.join(', ')}: ${broken.length ? 'broken ' + broken : x <= 0.05 ? 'valid, still fits' : `overlap ${r2(x)} mm3`}`);
  }));
  pool.close();

  // 7. export
  const out = join(dir, 'stl'), old = join(dir, 'report.json');
  if (existsSync(old)) for (const f of JSON.parse(readFileSync(old, 'utf8')).files ?? []) rmSync(join(out, f), { force: true });
  mkdirSync(out, { recursive: true });
  const made = [];
  for (const p of parts) { const q = p.qty > 1 ? `-x${p.qty}` : ''; for (const [n, v] of [[`${p.name}${q}-base-${p.role}`, p.base.v], ...p.inks.map((k, i) => [`${p.name}${q}-ink-${k}`, p.ink[i].v])]) { writeFileSync(join(out, n + '.stl'), stlBuffer(v)); made.push(n + '.stl'); } }
  finish({ made, dimsReal, parts });
  await viewer(dir, cfg, { parts, gauges, DIMS, ROLES, env, res, bedSize });

  function finish(x) {
    const order = { FAIL: 0, WARN: 1, PASS: 2 }; res.sort((a, b) => order[a.level] - order[b.level]);
    const n = l => res.filter(r => r.level === l).length, sum = `${n('FAIL')} FAIL, ${n('WARN')} WARN, ${n('PASS')} PASS`;
    for (const r of res) if (r.level !== 'PASS' || flags.includes('--verbose')) console.log(`${r.level}  ${r.name}: ${r.msg}`);
    const table = x ? x.parts.map(p => `| ${p.name} | ${p.qty} | ${p.bm.size.join(' x ')} | ${r2(p.sm.vol / 1000)} | ${r2(p.sm.vol / 1000 * (cfg.density ?? 1.24))} |`).join('\n') : '';
    writeFileSync(join(dir, 'report.json'), JSON.stringify({ summary: sum, size: x?.dimsReal, files: x?.made ?? [], results: res }, null, 1));
    writeFileSync(join(dir, 'report.md'), `# ${cfg.title}\n\n${sum}\n\nAssembled size (X x Y x Z): ${x?.dimsReal?.join(' x ') ?? '-'} mm\n\n| Part | Qty | Print size mm | cm3 each | g each if solid |\n|---|---|---|---|---|\n${table}\n\n${res.map(r => `- ${r.level} **${r.name}** ${r.msg}`).join('\n')}\n\nNot covered: slicing, a real print, strength, or how tight the fits feel.\n`);
    console.log(`${sum}${x ? ` | ${x.dimsReal.join(' x ')} mm | ${x.made.length} STL` : ''} | ${((Date.now() - t0) / 1000).toFixed(1)} s`);
    process.exitCode = fatal() ? 1 : 0;
  }
}

// ---------------------------------------------------------------- viewer: one offline HTML file
async function viewer(dir, cfg, d) {
  const { build: bundle } = await import('esbuild');
  const r = await bundle({ entryPoints: [join(HERE, 'viewer.js')], bundle: true, minify: true, format: 'iife', write: false });
  const b64 = v => Buffer.from(new Float32Array(v).buffer).toString('base64'), esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
  const data = {
    cfg: { title: cfg.title, scene: cfg.scene ?? 'table', gloss: cfg.gloss ?? [], lang: cfg.lang ?? 'zh', bed: d.bedSize },
    palettes: [{ label: cfg.paletteLabel ?? (cfg.lang === 'en' ? 'Default' : '預設配色'), bg: cfg.bg ?? '#858b8e', roles: Object.fromEntries(d.ROLES) }, ...(cfg.palettes ?? [])],
    parts: d.parts.map(p => ({ name: p.name, label: p.label, removal: p.removal, size: p.bm.size, lo: p.bm.lo, inst: p.inst.map(M => ({ cols: M.cols, o: M.o })), layers: [[p.role, b64(p.base.v)], ...p.inks.map((k, i) => [k, b64(p.ink[i].v)])] })),
    gauges: d.gauges.map(g => ({ label: g.label, v: b64(g.v) })), dims: d.DIMS, env: d.env,
    checks: ['FAIL', 'WARN', 'PASS'].map(l => d.res.filter(x => x.level === l).length),
  };
  const safe = s => s.replace(/<\/script/gi, '<\\/script');
  writeFileSync(join(dir, 'viewer.html'), readFileSync(join(HERE, 'viewer.html'), 'utf8')
    .replaceAll('__TITLE__', () => esc(cfg.title)).replace('__LANG__', () => cfg.lang === 'en' ? 'en' : 'zh-Hant')
    .replace('__DATA__', () => JSON.stringify(data).replace(/</g, '\\u003c')).replace('__JS__', () => safe(r.outputFiles[0].text)));
  console.log('viewer ' + join(dir, 'viewer.html'));
}

if (process.argv[2] !== '--worker') await main();
