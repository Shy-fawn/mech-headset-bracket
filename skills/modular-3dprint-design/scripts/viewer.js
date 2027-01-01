// Generic viewer. All geometry, placements, removal paths and numbers come from the compiled model.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

const K = window.__KIT__, $ = s => document.querySelector(s), wall = K.cfg.scene === 'wall';
const S = K.cfg.lang === 'en'
  ? { asm: 'Assembled', exp: 'Take apart', bed: 'Print layout', dims: 'Size mm', ghost: 'Real object', n: ['Drag to turn, scroll to zoom', 'Drag the slider: parts leave in their real order', 'Print orientation on the real bed size'], w: 'W', d: 'D', h: 'H', step: 'Disassembly step' }
  : { asm: '組合', exp: '拆解', bed: '列印排版', dims: '尺寸 mm', ghost: '實物對照', n: ['拖曳旋轉，滾輪縮放', '拖曳滑桿，零件依實際順序拆下', '列印方向與實際列印床大小'], w: '寬', d: '深', h: '高', step: '拆解步驟' };
const V = a => new THREE.Vector3(...a), floats = s => new Float32Array(Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer);
// assembly frame (front = -Y, Z up) -> three.js (front = +Z, Y up)
const toScene = new THREE.Matrix4().makeRotationX(-Math.PI / 2), conv = a => V(a).applyMatrix4(toScene);

const renderer = new THREE.WebGLRenderer({ canvas: $('#c'), antialias: true });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NeutralToneMapping;
const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.42;
const camera = new THREE.PerspectiveCamera(28, 1, 5, 20000), ctl = new OrbitControls(camera, renderer.domElement); ctl.enableDamping = true;
const key = new THREE.DirectionalLight('#fff6ea', 2.1), rim = new THREE.DirectionalLight('#c3d4ff', 0.7);
key.castShadow = true; key.shadow.mapSize.set(4096, 4096); key.shadow.radius = 3; key.shadow.normalBias = 0.35; scene.add(key, key.target, rim);

const N = 256, px = new Uint8Array(N * N * 4); let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
for (let i = 0; i < N * N; i++) { const v = 110 + rnd() * 90; px.set([v, v, v, 255], i * 4); }
const grain = new THREE.DataTexture(px, N, N); grain.wrapS = grain.wrapT = THREE.RepeatWrapping; grain.magFilter = THREE.LinearFilter; grain.minFilter = THREE.LinearMipmapLinearFilter; grain.generateMipmaps = true; grain.needsUpdate = true;
const mats = {}, mat = (role, gloss) => mats[role + gloss] ??= Object.assign(gloss ? new THREE.MeshPhysicalMaterial({ roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 3 }) : new THREE.MeshStandardMaterial({ roughness: 0.92, bumpMap: grain, bumpScale: 0.3 }), { userData: { role } });
function geo(b64) {
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(floats(b64), 3)); g.computeVertexNormals(); g = toCreasedNormals(g, 0.55);
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { const a = [n.getX(i), n.getY(i), n.getZ(i)].map(Math.abs), q = [p.getX(i), p.getY(i), p.getZ(i)], k = a.indexOf(Math.max(...a)), r = q.filter((_, j) => j !== k); uv[i * 2] = r[0] / 40; uv[i * 2 + 1] = r[1] / 40; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
const surface = new THREE.Mesh(new THREE.PlaneGeometry(20000, 20000), new THREE.MeshStandardMaterial({ roughness: 1 })); surface.receiveShadow = true; scene.add(surface);
const label = text => { const el = document.createElement('span'); el.className = 'tag'; el.textContent = text; document.body.append(el); return el; };

// shelf-pack every printed copy onto as many real-size plates as needed
const [BX, BY] = K.cfg.bed, gapP = 6, plates = []; let cur;
const jobs = K.parts.flatMap(p => p.inst.map((_, i) => ({ p, i, turn: p.size[0] > BX - 10 && p.size[1] <= BX - 10 }))).map(j => ({ ...j, w: j.turn ? j.p.size[1] : j.p.size[0], h: j.turn ? j.p.size[0] : j.p.size[1] })).sort((a, b) => b.h - a.h);
for (const j of jobs) {
  if (!cur) plates.push(cur = { x: 5, y: 5, row: 0 });
  if (cur.x + j.w > BX - 5) { cur.x = 5; cur.y += cur.row + gapP; cur.row = 0; }
  if (cur.y + j.h > BY - 5 && cur.y > 5) plates.push(cur = { x: 5, y: 5, row: 0 });
  j.plate = plates.length - 1; j.x = cur.x; j.y = cur.y; cur.x += j.w + gapP; cur.row = Math.max(cur.row, j.h);
}
const plateX = i => i * (BX + 30), allW = plateX(plates.length - 1) + BX, bedGroup = new THREE.Group(); scene.add(bedGroup);
plates.forEach((_, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(BX, BY), new THREE.MeshStandardMaterial({ color: '#565b5f', roughness: 0.95 })); m.rotation.x = -Math.PI / 2; m.position.set(plateX(i) + BX / 2 - allW / 2, 0.02, 0); m.receiveShadow = true; bedGroup.add(m); });

const bodies = [], n = K.parts.length;
K.parts.forEach((p, k) => p.inst.forEach((M, i) => {
  const g = new THREE.Group(); for (const [role, b64] of p.layers) { const m = new THREE.Mesh(p['g' + role] ??= geo(b64), mat(role, K.cfg.gloss.includes(p.name))); m.castShadow = m.receiveShadow = true; g.add(m); }
  const A = new THREE.Matrix4().makeBasis(V(M.cols[0]), V(M.cols[1]), V(M.cols[2])).setPosition(...M.o).premultiply(toScene), a = { p: new THREE.Vector3(), q: new THREE.Quaternion() }; A.decompose(a.p, a.q, new THREE.Vector3());
  const j = jobs.find(x => x.p === p && x.i === i), b = { q: new THREE.Quaternion().setFromRotationMatrix(toScene) };
  const cx = plateX(j.plate) + j.x - allW / 2, cz = BY / 2 - j.y;
  if (j.turn) { b.q.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2)); b.p = new THREE.Vector3(cx + p.lo[1] + p.size[1], 0.05, cz + p.lo[0]); }
  else b.p = new THREE.Vector3(cx - p.lo[0], 0.05, cz + p.lo[1]);
  scene.add(g); g.position.copy(a.p); g.quaternion.copy(a.q); g.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(g), top = box.getCenter(new THREE.Vector3()); top.y = box.max.y; top.sub(a.p);
  bodies.push({ p, k, g, a, b, top, out: conv(p.removal), el: i ? null : label(p.label) });
}));
// turned parts: put them exactly on their reserved rectangle, whatever the rotation did
for (const q of bodies) { const j = jobs.find(x => x.p === q.p && x.i === bodies.filter(o => o.p === q.p).indexOf(q)); if (!j.turn) continue; q.g.position.copy(q.b.p); q.g.quaternion.copy(q.b.q); q.g.updateMatrixWorld(true); const bx = new THREE.Box3().setFromObject(q.g); q.b.p.x += plateX(j.plate) + j.x - allW / 2 - bx.min.x; q.b.p.z += BY / 2 - j.y - bx.max.z; }

const ghost = new THREE.Group(), gm = new THREE.MeshStandardMaterial({ color: '#2f5f8f', roughness: 0.9, transparent: true, opacity: 0.45, depthWrite: false });
for (const g of K.gauges) { const m = new THREE.Mesh(geo(g.v), gm); m.applyMatrix4(toScene); ghost.add(m); } scene.add(ghost);

const lo = K.env.lo, hi = K.env.hi, size = hi.map((x, i) => x - lo[i]), R = Math.hypot(...size) / 2, dims = new THREE.Group(), dl = []; scene.add(dims);
function dim(a, b, text) {
  const g = new THREE.BufferGeometry().setFromPoints([conv(a), conv(b)]), c = '#0c0d0e';
  const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: c, depthTest: false })), o = new THREE.Points(g, new THREE.PointsMaterial({ color: c, size: 7, sizeAttenuation: false, depthTest: false })); l.renderOrder = o.renderOrder = 5; dims.add(l, o);
  dl.push({ el: label(`${text} ${Math.round(V(a).distanceTo(V(b)) * 10) / 10}`), p: conv(a).lerp(conv(b), 0.5) });
}
const m = R * 0.14;
dim([lo[0], lo[1], hi[2] + m], [hi[0], lo[1], hi[2] + m], S.w); dim([hi[0] + m, lo[1], lo[2]], [hi[0] + m, hi[1], lo[2]], S.d); dim([lo[0] - m, lo[1], lo[2]], [lo[0] - m, lo[1], hi[2]], S.h);
for (const [t, a, b] of K.dims) dim(a, b, t);

// ---------- state and UI ----------
let mode = 'asm', showG = false, showD = false, auto = null, step = 0, goal = 0;
const btn = (host, text, fn, extra = {}) => { const b = document.createElement('button'); b.textContent = text; b.onclick = fn; Object.assign(b, extra); b.setAttribute('aria-pressed', 'false'); $(host).append(b); return b; };
const modes = Object.fromEntries(['asm', 'exp', 'bed'].map(k => [k, btn('#modes', S[k], () => setMode(k))]));
const bD = btn('#opts', S.dims, () => { showD = !showD; bD.setAttribute('aria-pressed', showD); }), bG = btn('#opts', S.ghost, () => { showG = !showG; bG.setAttribute('aria-pressed', showG); setMode(mode); }, { hidden: !K.gauges.length });
const pals = K.palettes.map((p, i) => { const b = btn('#pals', '', () => palette(i), { ariaLabel: p.label, title: p.label }), c = Object.values(p.roles), w = 100 / c.length; b.style.background = `linear-gradient(90deg,${c.map((x, j) => `${x} ${j * w}% ${(j + 1) * w}%`)})`; return b; });
const slider = $('#step'); slider.max = Math.max(1, n - 1); slider.ariaLabel = S.step; slider.oninput = () => { step = goal = +slider.value; };
function palette(i) { const p = K.palettes[i]; for (const q of Object.values(mats)) q.color.set(p.roles[q.userData.role]); surface.material.color.set(p.bg); scene.background = new THREE.Color(p.bg); pals.forEach((b, j) => b.setAttribute('aria-pressed', i === j)); }
function view(box, dir) { // place the camera so that the box fills the free part of the window
  const c = box.getCenter(new THREE.Vector3()), r = box.getBoundingSphere(new THREE.Sphere()).radius, t = Math.tan(camera.fov * Math.PI / 360), nav = $('nav').offsetHeight + 24, free = Math.max(0.45, 1 - (nav + 60) / innerHeight);
  const d = r / t / Math.min(free, camera.aspect) * 0.98, D = V(dir).normalize(), up = new THREE.Vector3(0, 1, 0), sy = new THREE.Vector3().crossVectors(D, up).cross(D).normalize();
  const shift = (nav - 60) / innerHeight * d * t; c.addScaledVector(sy, sy.y > 0 ? -shift : shift); return { p: c.clone().addScaledVector(D, d), t: c };
}
const ghostBox = new THREE.Box3().setFromObject(ghost);
const asmBox = new THREE.Box3().setFromPoints([conv(lo), conv(hi)]), expBox = asmBox.clone(); for (const q of bodies) expBox.union(asmBox.clone().intersect(new THREE.Box3().setFromPoints([conv(lo), conv(hi)])).translate(q.out.clone().multiplyScalar(0.8)));
function setMode(k, snap) {
  mode = k; for (const q in modes) modes[q].setAttribute('aria-pressed', q === k); const bed = k === 'bed', flat = bed || !wall;
  surface.rotation.x = flat ? -Math.PI / 2 : 0; surface.position.set(0, flat ? (bed ? -0.6 : lo[2] - 0.05) : 0, flat ? 0 : -hi[1] - 0.05);
  const box = bed ? new THREE.Box3(new THREE.Vector3(-allW / 2, 0, -BY / 2), new THREE.Vector3(allW / 2, 20, BY / 2)) : k === 'exp' ? expBox : showG ? asmBox.clone().union(ghostBox) : asmBox, c = box.getCenter(new THREE.Vector3()), r = box.getBoundingSphere(new THREE.Sphere()).radius * 1.5;
  key.target.position.copy(c); key.position.copy(c).add(V(flat ? [-0.55, 1.15, 0.75] : [-0.65, 0.85, 1]).multiplyScalar(r * 1.6)); rim.position.copy(c).add(V([1.2, 0.3, 0.6]).multiplyScalar(r)); Object.assign(key.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: r * 5 }); key.shadow.camera.updateProjectionMatrix();
  bD.disabled = bG.disabled = k !== 'asm'; $('#stepbox').hidden = k !== 'exp'; goal = k === 'exp' ? n - 1 : 0;
  ctl.minAzimuthAngle = flat ? -Infinity : -1.5; ctl.maxAzimuthAngle = flat ? Infinity : 1.5; ctl.maxPolarAngle = flat ? 1.55 : Math.PI;
  auto = view(box, bed ? [0.05, 1, 0.75] : k === 'exp' ? [-0.75, 0.4, 1] : [-0.5, 0.32, 1]); ctl.minDistance = R * 0.6; ctl.maxDistance = camera.far / 2; $('#note').textContent = S.n[['asm', 'exp', 'bed'].indexOf(k)];
  if (snap) { camera.position.copy(auto.p); ctl.target.copy(auto.t); auto = null; }
}
ctl.addEventListener('start', () => { auto = null; });
function resize() { renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', () => { resize(); setMode(mode); }); resize(); palette(0); setMode('asm', true);

const tmp = new THREE.Vector3(), w = new THREE.Vector3(), clock = new THREE.Timer(), calm = matchMedia('(prefers-reduced-motion: reduce)');
const taken = []; // labels drawn this frame; a later one moves down instead of covering an earlier one
const put = (el, p, show) => {
  el.hidden = !show; if (!show) return; tmp.copy(p).project(camera);
  const x = (tmp.x + 1) / 2 * innerWidth, half = el.textContent.length * 7 + 10; let y = (1 - tmp.y) / 2 * innerHeight;
  for (let i = 0; i < 8; i++) { const t = taken.find(t => Math.abs(t.x - x) < t.half + half && Math.abs(t.y - y) < 25); if (!t) break; y = t.y + 25; }
  taken.push({ x, y, half }); el.style.transform = `translate(-50%,-50%) translate(${x}px,${y}px)`;
};
renderer.setAnimationLoop(() => {
  clock.update(); const dt = Math.min(clock.getDelta(), 0.1), k = calm.matches ? 1 : 1 - Math.exp(-7 * dt);
  if (step !== goal) { const s = calm.matches ? 1e9 : dt * Math.max(1.6, n / 1.6); step = step < goal ? Math.min(goal, step + s) : Math.max(goal, step - s); slider.value = step; }
  for (const q of bodies) {
    const o = Math.min(1, Math.max(0, step - q.k)), e = o * o * (3 - 2 * o);
    if (mode === 'bed') { q.g.position.lerp(q.b.p, k); q.g.quaternion.slerp(q.b.q, k); q.home = false; }
    else { w.copy(q.a.p).addScaledVector(q.out, e); if (q.home === false && q.g.position.distanceTo(w) > 0.5) { q.g.position.lerp(w, k); q.g.quaternion.slerp(q.a.q, k); } else { q.g.position.copy(w); q.g.quaternion.copy(q.a.q); q.home = true; } }
  }
  if (auto) { camera.position.lerp(auto.p, k); ctl.target.lerp(auto.t, k); if (camera.position.distanceTo(auto.p) < 0.3) auto = null; }
  ghost.visible = showG && mode === 'asm'; dims.visible = showD && mode === 'asm'; bedGroup.visible = mode === 'bed';
  ctl.update(); renderer.render(scene, camera);
  taken.length = 0;
  for (const d of dl) put(d.el, d.p, dims.visible);
  for (const q of bodies) if (q.el) put(q.el, w.copy(q.top).add(q.g.position), mode === 'exp');
});
window.__look = (p, t) => { auto = null; camera.position.set(...p); ctl.target.set(...t); }; // close-up checks
