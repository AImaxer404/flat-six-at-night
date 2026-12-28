// Static scenery. Everything is generated once and scrolled on the GPU.
import * as THREE from 'three';
import { buildAreas } from './areas.js';
import { landAt, AQUA, RAINBOW } from './lands.js';
import { U, CYC, TUNNELS, COOL, TOWN, CITY, PALM, ledLamp, BRIDGE, HILLS, within, wrap, inTunnel, BENT_VERT, ROAD_FRAG, WALL_FRAG, PROP_VERT, PROP_FRAG, GLOW_VERT, GLOW_FRAG } from './shaders.js';

const keepAlpha = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
export const additive = { ...keepAlpha, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true, depthWrite: false };
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

const dist = (() => { const d = []; let z = -70; for (let q = -330; q < -70; q += 20) d.push(q); while (z < 1500) { d.push(z); z += z < 260 ? 4 : z < 600 ? 8 : 20; } return d; })();

function strip(profile, id) {                             // extrude an (x,y) profile along the road
  const pos = [], nor = [], uv = [], idx = [];
  for (let p = 0; p < profile.length - 1; p++) {
    const [ax, ay] = profile[p], [bx, by] = profile[p + 1], l = Math.hypot(bx - ax, by - ay) || 1;
    const nx = -(by - ay) / l, ny = (bx - ax) / l, b0 = pos.length / 3;
    for (const d of dist) { pos.push(ax, ay, -d, bx, by, -d); nor.push(nx, ny, 0, nx, ny, 0); uv.push(id, 0, id, 1); }
    for (let i = 0; i < dist.length - 1; i++) { const a = b0 + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  return { pos, nor, uv, idx };
}
function join(list) {
  const pos = [], nor = [], uv = [], idx = [];
  for (const g of list) { const o = pos.length / 3; for (const v of g.pos) pos.push(v); for (const v of g.nor) nor.push(v); for (const v of g.uv) uv.push(v); for (const v of g.idx) idx.push(v + o); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
const box2 = (x0, y0, x1, y1) => [[x0, y0], [x0, y1], [x1, y1], [x1, y0]];      // left, top, right faces (normals outwards)

const chunks = [], SPLIT = 750;
const split = (ids, at) => { const M = new Map(); for (const i of ids) { const s = wrap(at(i)), k = s / SPLIT | 0; if (!M.has(k)) M.set(k, [[], s, s]); const e = M.get(k); e[0].push(i); e[1] = Math.min(e[1], s); e[2] = Math.max(e[2], s); } return [...M.values()]; };
// what overlaps the stretch lo..hi around the car (road coordinates, the loop wraps)
const hits = (a, b, lo, hi) => b >= lo && a <= hi || b - CYC >= lo && a - CYC <= hi || b + CYC >= lo && a + CYC <= hi;
let S0 = 0; const zones = [], rows = [], seen = { main: 0, refl: 0, rear: 0 };
// Each pass gets its own list just before it is drawn: the main view, the mirrored one for the wet road, and the rear-view mirrors.
function show(cam) {
  const e = cam.matrixWorld.elements, d = -e[14], view = e[13] < 0 ? 'refl' : e[10] < -.8 ? 'rear' : 'main', all = !seen[view]++;   // the first pass of a kind draws everything once: uploads and shader builds happen here, not on the road
  const ahead = e[10] > .8, back = e[10] < -.8, lo = ahead ? S0 + d - 45 : S0 - 125, hi = back ? S0 + d + 45 : S0 + 1520;
  for (let i = 0; i < chunks.length; i++) { const c = chunks[i]; c.m.visible = all || hits(c.a, c.b, lo, hi + c.ext); }
  for (let i = 0; i < zones.length; i++) { const z = zones[i]; let v = all; for (let k = 0; k < z.R.length && !v; k++) v = hits(z.R[k][0], z.R[k][1], ahead ? S0 + d - 25 : S0 - 330, back ? S0 + d + 25 : S0 + 1510); z.m.visible = v; }
  for (let i = 0; i < rows.length; i++) rows[i].show(view, ahead ? d - 20 : -125, back ? d + 20 : 1610, all);
  traffic(view === 'refl' ? 1 : 0, all);
}
const cull = S => { S0 = wrap(S); measure(); };

// Things repeated along the road whose fine detail is only drawn near the camera. kits: [near, far...], cuts: distances where the next one takes over.
class Row {
  constructor(kits, mat, places, vals, cuts, ext) {
    const f = (a, n) => new THREE.Float32BufferAttribute(a, n), order = places.map((_, i) => i).sort((a, b) => places[a][2] - places[b][2]);
    this.n = order.length; this.s = Float32Array.from(order, i => places[i][2]); this.P = new Float32Array(order.flatMap(i => places[i])); this.V = new Float32Array(order.flatMap(i => vals ? vals[i] : [0, 0, 0])); this.ext = ext; this.group = new THREE.Group(); this.views = {};
    const done = new Map(), geo = kits.map(k => { const b = k.base || k; if (!done.has(b)) done.set(b, { position: f(b.p, 3), normal: f(b.n, 3), color: f(b.c, 3), emis: f(b.e, 1), uv: f(b.u, 2) }); return [done.get(b), new THREE.BufferGeometry().setIndex(k.i).index]; });
    for (const view of ['main', 'refl', 'rear']) this.views[view] = kits.map((_, q) => {
      const c = cuts[view === 'main' ? 'main' : 'refl'], a = q ? c[q - 1] : -1e4, b = q < c.length ? c[q] : 1e4; let cap = 1; for (let i = 0, j = 0; i < this.n; i++) { while (this.s[i] - this.s[j] > Math.min(b, 1610 + ext) - Math.max(a, -125) + 1) j++; cap = Math.max(cap, i - j + 2); }
      cap = Math.min(cap, this.n); const g = new THREE.InstancedBufferGeometry(), at = (A, n) => new THREE.InstancedBufferAttribute(A.slice(0, cap * n), n).setUsage(THREE.DynamicDrawUsage); for (const k in geo[q][0]) g.setAttribute(k, geo[q][0][k]); g.setIndex(geo[q][1]); g.setAttribute('iP', at(this.P, 4)); g.setAttribute('iV', at(this.V, 3));
      const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.visible = false; this.group.add(m); return { m, g, a, b, cap, i: -1, n: -1 }; });
    rows.push(this);
  }
  idx(s) { let k = 0; while (s < 0) { s += CYC; k -= this.n; } while (s >= CYC) { s -= CYC; k += this.n; } let a = 0, b = this.n; while (a < b) { const m = a + b >> 1; this.s[m] < s ? a = m + 1 : b = m; } return a + k; }   // things before s
  show(view, lo, hi, all) {
    for (const v in this.views) for (const l of this.views[v]) {
      if (v !== view) { l.m.visible = false; continue; } if (all) { l.g.instanceCount = l.cap; l.m.visible = true; continue; }
      const i0 = this.idx(S0 + Math.max(l.a, lo)), n = Math.min(l.cap, this.idx(S0 + Math.min(l.b, hi + this.ext)) - i0); l.m.visible = n > 0; if (n <= 0 || l.i === i0 && l.n === n) { if (n > 0) l.g.instanceCount = n; continue; }
      const p = l.g.attributes.iP, q = l.g.attributes.iV; for (let j = 0; j < n; j++) { const i = ((i0 + j) % this.n + this.n) % this.n; for (let k = 0; k < 4; k++) p.array[j * 4 + k] = this.P[i * 4 + k]; for (let k = 0; k < 3; k++) q.array[j * 3 + k] = this.V[i * 3 + k]; }
      p.needsUpdate = q.needsUpdate = true; l.i = i0; l.n = n; l.g.instanceCount = n;
    }
  }
}

// Traffic models carry seats, wheel arches and trim that dark glass hides. Count once how much of each part can be seen from outside, then leave out what cannot be told apart at that distance.
const cover = new Map(), T3 = {}; let gpu = null, root = null;
const parts = g => g.isGroup && g.children.length === 1 && g.children[0].children.length > 3 && g.children[0].children.every(m => m.isMesh && m.material.uniforms?.uMask) ? g.children[0].children : null;
function measure() {
  if (!gpu) return; for (const g of root.children) {
    if (g.userData.parts === undefined) g.userData.parts = parts(g); const P = g.userData.parts; if (!P || g.userData.cover) continue; const key = P[0].geometry; let c = cover.get(key);
    if (!c) {
      const N = 160, rt = T3.rt ||= new THREE.WebGLRenderTarget(N, N), buf = T3.buf ||= new Uint8Array(N * N * 4), cam = T3.cam ||= new THREE.OrthographicCamera(-4, 4, 4, -4, .1, 60), sc = new THREE.Scene(), n = P.map(() => 0); let sum = 0, len = 4;
      const ms = P.map((p, i) => { const m = new THREE.Mesh(p.geometry, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { i: { value: (i + 1) / 255 } }, vertexShader: 'void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform float i; void main(){ gl_FragColor=vec4(i,0.,0.,1.); }' })); m.frustumCulled = false; sc.add(m); p.geometry.computeBoundingBox(); len = Math.max(len, Math.abs(p.geometry.boundingBox.min.z) + .3, p.geometry.boundingBox.max.z + .3); return m; });
      cam.left = cam.bottom = -len; cam.right = cam.top = len; cam.updateProjectionMatrix(); const old = gpu.getRenderTarget();
      for (let a = 0; a < 12; a++) for (const y of [.05, .35]) { const t = a / 12 * 6.283; cam.position.set(Math.sin(t) * Math.cos(y) * 25, 1 + Math.sin(y) * 25, Math.cos(t) * Math.cos(y) * 25); cam.lookAt(0, 1, 0); gpu.setRenderTarget(rt); gpu.clear(); gpu.render(sc, cam); gpu.readRenderTargetPixels(rt, 0, 0, N, N, buf); for (let q = 0; q < buf.length; q += 4) if (buf[q]) { n[buf[q] - 1]++; sum++; } }
      gpu.setRenderTarget(old); ms.forEach(m => m.material.dispose()); cover.set(key, c = n.map(v => 100 * v / sum));
    }
    g.userData.cover = c; return;                             // one model per frame
  }
}
function traffic(refl, all) {
  for (const g of root.children) { const c = g.userData.cover; if (!c || !g.visible) continue; const P = g.userData.parts, D = Math.abs(g.position.z), min = all || !refl && D < 25 ? -1 : refl ? (D < 100 ? .35 : 2) : D < 150 ? .02 : D < 400 ? .35 : 1;
    for (let i = 0; i < P.length; i++) { const u = P[i].material.uniforms.uEmis.value; P[i].visible = c[i] > (u.r > .05 && min > .02 ? .02 : min); } }
}

class Kit {                                               // little box modeller for props
  constructor() { this.p = []; this.n = []; this.c = []; this.e = []; this.u = []; this.i = []; }
  box(x, y, z, w, h, l, col, emis = 0) {
    const g = new THREE.BoxGeometry(w, h, l); g.translate(x, y, z); return this.add(g, col, emis);
  }
  cyl(x, y, z, r0, r1, h, col, emis = 0, rot) { const g = new THREE.CylinderGeometry(r1, r0, h, 14); if (rot) g.rotateX(rot); g.translate(x, y, z); return this.add(g, col, emis); }
  add(g, col, emis = 0) {
    const o = this.p.length / 3, P = g.attributes.position, N = g.attributes.normal, T = g.attributes.uv;
    for (let i = 0; i < P.count; i++) { this.p.push(P.getX(i), P.getY(i), P.getZ(i)); this.n.push(N.getX(i), N.getY(i), N.getZ(i)); this.u.push(T.getX(i), T.getY(i)); this.c.push(...col); this.e.push(emis); }
    for (let i = 0; i < g.index.count; i++) this.i.push(g.index.getX(i) + o); return this;
  }
  bar(a, b, r, col, emis = 0) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), l = A.distanceTo(B), g = new THREE.BoxGeometry(r, r, l), m = new THREE.Matrix4().lookAt(A, B, Math.abs(A.y - B.y) > l * .99 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0)); g.applyMatrix4(m); const c = A.add(B).multiplyScalar(.5); g.translate(c.x, c.y, c.z); return this.add(g, col, emis); }
  inst(places, mat, vals, ext = 0) {                    // split along the road so only what is near gets drawn
    const f = (a, n) => new THREE.Float32BufferAttribute(a, n), A = { position: f(this.p, 3), normal: f(this.n, 3), color: f(this.c, 3), emis: f(this.e, 1), uv: f(this.u, 2) }, top = new THREE.Group(); let I = null;
    split(places.map((p, i) => i), i => places[i][2]).forEach(([ids, a, b]) => {
      const g = new THREE.InstancedBufferGeometry(); for (const k in A) g.setAttribute(k, A[k]); I ? g.setIndex(I) : (g.setIndex(this.i), I = g.index);
      g.setAttribute('iP', new THREE.InstancedBufferAttribute(new Float32Array(ids.flatMap(i => places[i])), 4));
      g.setAttribute('iV', new THREE.InstancedBufferAttribute(new Float32Array(vals ? ids.flatMap(i => vals[i]) : ids.length * 3), 3));
      const m = new THREE.Mesh(g, mat); m.frustumCulled = false; top.add(m); chunks.push({ m, a, b, ext });
    }); return top;
  }
  row(far, mat, places, vals, cuts, ext = 0) { return new Row([this, ...far], mat, places, vals, cuts, ext).group; }   // like inst(), with simpler versions further away
}

function signAtlas() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 1024; const x = c.getContext('2d');
  const S = [
    ['#0b3fa8', '川崎', 'Kawasaki', '横浜  Yokohama', 'B'], ['#0c7a45', '出口', 'EXIT 800m', '空港中央  Airport', '↖'],
    ['#0c7a45', '湾岸線', 'Bayshore Rt.', '横浜  Yokohama', 'B'], ['#0c7a45', '東京', 'Tokyo', '銀座  Ginza', 'C1'],
    ['#0b3fa8', '浮島', 'Ukishima', '川崎港  Kawasaki Port', '↑'], ['#0c7a45', '大黒', 'Daikoku PA', '2 km', 'P'],
    ['#0c7a45', '葛西', 'Kasai', '千葉  Chiba', 'B'], ['#0b3fa8', '羽田', 'Haneda', '蒲田  Kamata', '↑']];
  const jp = '"Hiragino Sans","Noto Sans JP","Yu Gothic",sans-serif';
  S.forEach(([bg, a, b, d, tag], i) => {
    const ox = (i % 2) * 512, oy = (i >> 1) * 256; x.fillStyle = bg; x.fillRect(ox, oy, 512, 256);
    x.strokeStyle = '#fff'; x.lineWidth = 7; x.beginPath(); x.roundRect(ox + 12, oy + 12, 488, 232, 20); x.stroke();
    x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.font = `700 84px ${jp}`; x.fillText(a, ox + 40, oy + 76, 260);
    x.font = `600 46px "Helvetica Neue",${jp}`; x.fillText(b, ox + 40, oy + 146, 330); x.font = `600 34px "Helvetica Neue",${jp}`; x.fillText(d, ox + 40, oy + 202, 340);
    x.fillStyle = '#fff'; x.beginPath(); x.roundRect(ox + 388, oy + 74, 86, 104, 14); x.fill(); x.fillStyle = bg; x.font = '800 60px "Helvetica Neue",sans-serif'; x.textAlign = 'center'; x.fillText(tag, ox + 431, oy + 130, 78); x.textAlign = 'left';
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// American-style guide signs: [exit tab, lines, what is at the foot of the board]. All places are made up.
const PALM_SIGNS = [
  ['', ['Downtown', 'Palm Bay'], 'down', '9'], ['EXIT 12', ['Coral Beach', 'Nirmal Ave'], 'only'],
  ['', ['Palm Bay   1', 'Coral Beach   3', 'Airport   7'], 'list'], ['EXIT 14 A', ['Harbor Key', 'Pelican Way'], '1/2 MILE'],
  ['EXIT 15', ['Airport'], 'only', '', 1], ['EXIT 16', ['Marina Blvd', 'Heron St'], '1 MILE'],
  ['EXIT 21', ['Old Town', 'Lantern Rd'], 'only'], ['', ['Bay Causeway', 'Neon City'], 'down', '27']];
function palmAtlas(aniso) {
  const c = document.createElement('canvas'); c.width = c.height = 2048; const x = c.getContext('2d'), F = '"Overpass","Highway Gothic","Clearview","Helvetica Neue",Arial,sans-serif', gr = '#06573a', wh = '#eef4f0', ye = '#f0b414';
  x.fillStyle = gr; x.fillRect(0, 0, 2048, 2048); x.textBaseline = 'middle';
  const arrow = (X, Y, a, k, col) => { x.save(); x.translate(X, Y); x.rotate(a); x.scale(k, k); x.fillStyle = col; x.beginPath(); for (const [p, q] of [[0, -44], [38, 4], [13, -6], [13, 44], [-13, 44], [-13, -6], [-38, 4]]) x.lineTo(p, q); x.fill(); x.restore(); };
  const plane = (X, Y, k) => { x.save(); x.translate(X, Y); x.rotate(Math.PI / 4); x.scale(k, k); x.fillStyle = wh; x.beginPath(); for (const [p, q] of [[0, -50], [7, -38], [7, -14], [48, 12], [48, 22], [7, 9], [5, 34], [18, 44], [18, 51], [0, 46], [-18, 51], [-18, 44], [-5, 34], [-7, 9], [-48, 22], [-48, 12], [-7, -14], [-7, -38]]) x.lineTo(p, q); x.fill(); x.restore(); };
  PALM_SIGNS.forEach(([tab, L, foot, rt, air], i) => {
    const X = i % 2 * 1024, Y = (i >> 1) * 512; x.save(); x.translate(X, Y); x.beginPath(); x.rect(0, 0, 1024, 512); x.clip(); x.fillStyle = gr; x.fillRect(0, 0, 1024, 512); x.strokeStyle = wh; x.fillStyle = wh; x.lineWidth = 7;
    if (tab) { x.beginPath(); x.roundRect(582, 8, 434, 78, 14); x.stroke(); x.font = `700 62px ${F}`; x.textAlign = 'center'; x.fillText(tab, 799, 50, 400); }
    x.beginPath(); x.roundRect(11, 113, 1002, 388, 30); x.stroke();                                             // the board fills the lower 410 of 512 lines
    if (foot === 'only') { x.save(); x.beginPath(); x.roundRect(22, 404, 980, 88, 20); x.fillStyle = ye; x.fill(); x.restore(); x.fillStyle = '#0c0c0a'; x.font = `800 70px ${F}`; x.textAlign = 'center'; x.fillText('EXIT', 330, 451); x.fillText('ONLY', 694, 451); arrow(512, 448, Math.PI, .8, '#0c0c0a');
      x.fillStyle = wh; x.textAlign = 'left'; x.font = `600 ${L.length > 1 ? 112 : 136}px ${F}`; L.forEach((t, k) => x.fillText(t, air ? 220 : 62, L.length > 1 ? 188 + k * 128 : 262, 700)); if (air) plane(130, 258, 1.35); arrow(912, 256, .75, 1.7, wh);
    } else if (foot === 'list') { x.font = `600 98px ${F}`; L.forEach((t, k) => { const [a, b] = t.split('   '); x.textAlign = 'left'; x.fillText(a, 62, 184 + k * 122, 720); x.textAlign = 'right'; x.fillText(b, 954, 184 + k * 122); });
    } else if (foot === 'down') { x.beginPath(); x.roundRect(56, 146, 170, 170, 34); x.fill(); x.fillStyle = '#101512'; x.textAlign = 'center'; x.font = `800 118px ${F}`; x.fillText(rt, 141, 238, 150); x.fillStyle = wh; x.textAlign = 'left'; x.font = `600 106px ${F}`; L.forEach((t, k) => x.fillText(t, 272, 184 + k * 116, 700)); for (const q of [270, 754]) arrow(q, 436, Math.PI, 1.1, wh);
    } else { x.textAlign = 'left'; x.font = `600 112px ${F}`; L.forEach((t, k) => x.fillText(t, 62, 184 + k * 122, 880)); x.font = `700 84px ${F}`; x.textAlign = 'center'; x.fillText(foot, 512, 440); }
    x.restore();
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t;
}

const every = (step, off, test, f) => { const o = []; for (let s = off; s < CYC; s += step) if (test(s)) o.push(f(s)); return o; };

export async function buildWorld(scene, aniso) {
  const tl = new THREE.TextureLoader();
  const load = async (n, srgb) => { const t = await tl.loadAsync(`assets/tex/${n}.jpg`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const [tA, tN, tC, tC2] = await Promise.all([load('asphalt', 1), load('asphalt_n'), load('concrete', 1), load('concrete2', 1)]);

  // road surface: one wide strip, lanes are painted in the shader
  const xs = [-90, -40, -14, -7.4, 0, 7.4, 11, 17, 24, 50, 90], roadG = join([strip(xs.map(x => [x, 0]), 0)]);
  const road = new THREE.Mesh(roadG, new THREE.ShaderMaterial({ vertexShader: BENT_VERT, fragmentShader: ROAD_FRAG, side: THREE.DoubleSide,
    uniforms: { ...U, tA: { value: tA }, tN: { value: tN }, tRefl: { value: null }, uRVP: { value: new THREE.Matrix4() }, uWet: { value: 1 } } }));
  road.frustumCulled = false; scene.add(road);

  const wall = (list, kind) => { const m = new THREE.Mesh(join(list), new THREE.ShaderMaterial({ vertexShader: BENT_VERT, fragmentShader: WALL_FRAG, side: THREE.DoubleSide, uniforms: { ...U, tC: { value: tC }, tC2: { value: tC2 }, uKind: { value: kind } } })); m.frustumCulled = false; scene.add(m); return m; };
  // tunnel cross-section: panels, haunch, ceiling, lamp rails, kerbs with a steel rail
  const lining = wall([
    strip([[-7.2, .0], [-7.2, 5.2]].reverse(), 0), strip([[7.2, 0], [7.2, 5.2]], 0),
    strip([[-7.2, 5.2], [-6.2, 6.15], [-3.3, 6.15]].reverse(), 1), strip([[-2.5, 6.15], [-.7, 6.3], [.7, 6.3], [2.5, 6.15]].reverse(), 1), strip([[7.2, 5.2], [6.2, 6.15], [3.3, 6.15]], 1),
    strip([[-3.3, 6.15], [-3.3, 6.0], [-2.5, 6.0], [-2.5, 6.15]].reverse(), 2), strip([[3.3, 6.15], [3.3, 6.0], [2.5, 6.0], [2.5, 6.15]], 2),
    strip([[-7.2, .28], [-6.75, .28], [-6.65, .0]], 3), strip([[6.65, 0], [6.75, .28], [7.2, .28]], 3),
    strip([[-7.1, .44], [-6.92, .47], [-6.92, .58], [-7.1, .62]].reverse(), 4), strip([[7.1, .44], [6.92, .47], [6.92, .58], [7.1, .62]], 4),
  ], 0);
  // open road: W-beam rails both sides
  const beam = (x, f) => [[x, .42], [x - .07 * f, .47], [x - .07 * f, .55], [x, .60], [x - .07 * f, .65], [x - .07 * f, .73], [x, .78]];
  const rails = wall([strip(beam(7.45, 1), 4), strip(beam(-7.45, -1).reverse(), 4), strip(beam(10.2, -1).reverse(), 4), strip(beam(24, 1), 4),
    strip(box2(7.46, 0, 7.6, .7), 5), strip(box2(-7.6, 0, -7.46, .7), 5), strip(box2(10.05, 0, 10.19, .7), 5)], 1);
  const noise = wall([strip([[-8.6, 4.6], [-8.6, 0]].reverse().map(p => p), 6), strip([[-8.6, 4.6], [-9.3, 4.6]].reverse(), 6)], 2);

  const outside = TUNNELS.map((t, i) => [t[1], (TUNNELS[i + 1] || [CYC])[0]]);
  // Palm Bay: concrete barriers instead of the steel rail along our side
  const jb = (x, f, h) => [[x, 0], [x + .04 * f, .08], [x + .20 * f, .33], [x + .27 * f, h], [x + .45 * f, h], [x + .52 * f, .33], [x + .70 * f, 0]];
  const jersey = wall([strip(jb(7.44, 1, .84), 7), strip(jb(-7.44, -1, .92).reverse(), 7)], 4);
  zones.push({ m: jersey, R: PALM });
  zones.push({ m: lining, R: TUNNELS }, { m: rails, R: outside }, { m: noise, R: [[14620, 15000]] });

  const props = new THREE.ShaderMaterial({ vertexShader: PROP_VERT, fragmentShader: PROP_FRAG, uniforms: { ...U, tSign: { value: null } }, side: THREE.DoubleSide });
  const steel = [.16, .165, .17], dark = [.05, .05, .055], conc = [.36, .35, .32], open = s => !inTunnel(s), tun = inTunnel, sod = [1, .63, .215];
  const add = m => (scene.add(m), m);

  // tunnel lamps
  const lampS = every(12, 6, tun, s => s);
  const cold = s => within(COOL, s) || within([AQUA], s), hue = new THREE.ShaderMaterial({ vertexShader: PROP_VERT, fragmentShader: PROP_FRAG, defines: { HUE: 1 }, side: THREE.DoubleSide, uniforms: { ...U, tSign: { value: null } } }), rain = s => within([RAINBOW], s); for (const q of [false, true]) add(new Kit().box(0, 5.97, 0, .62, .08, 1.5, dark).box(0, 5.915, 0, .46, .05, 1.25, q ? [.72, .90, 1] : sod, 15).inst(lampS.filter(s => cold(s) === q && !rain(s)).flatMap(s => [[-2.9, 0, s, 1], [2.9, 0, s, 1]]), props));
  { const P = s => [[-2.9, 0, s, 1], [2.9, 0, s, 1]], g = new Kit(), arch = [[-7.12, .75], [-7.12, 5.2], [-6.15, 6.07], [-3.4, 6.07]]; add(new Kit().box(0, 5.97, 0, .62, .08, 1.5, dark, .001).box(0, 5.915, 0, .46, .05, 1.25, sod, 14).inst(lampS.filter(rain).flatMap(P), hue));
    for (const m of [1, -1]) for (let i = 0; i < 3; i++) g.bar([arch[i][0] * m, arch[i][1], 0], [arch[i + 1][0] * m, arch[i + 1][1], 0], .15, [1, 1, 1], 6); g.bar([-2.4, 6.12, 0], [2.4, 6.12, 0], .15, [1, 1, 1], 6); add(g.inst(every(24, 12, rain, s => [0, 0, s, 1]), hue)); }   // rainbow tunnel: rings of light every 24 m
  // exit signs, SOS points, cabinets, fans
  add(new Kit().box(.1, 0, 0, .2, 1.05, .42, dark).box(.13, 0, 0, .19, .92, .34, [.03, 1, .42], 1.5).box(.13, .2, 0, .2, .2, .2, [.7, 1, .8], 2.2)
    .inst(every(100, 0, tun, s => s % 200 ? [7.2, 2.7, s, -1] : [-7.2, 2.7, s, 1]), props));
  add(new Kit().box(.1, 0, 0, .22, .95, .44, [1, .09, .04], .5).box(.13, .18, 0, .2, .16, .3, [1, .85, .75], 1.6).box(.13, -.05, 0, .2, .14, .3, [1, .85, .75], 1.6).box(.13, -.28, 0, .2, .1, .3, [1, .85, .75], 1.4)
    .box(.16, -1.75, 2.2, .3, 1.25, 1.5, [.30, .32, .27]).box(.33, -1.75, 2.2, .03, 1.05, 1.25, [.42, .45, .37]).box(.35, -1.7, 1.75, .05, .3, .06, dark)
    .inst(every(100, 40, tun, s => (s - 40) % 200 ? [7.2, 2.85, s, -1] : [-7.2, 2.85, s, 1]), props));
  add(new Kit().cyl(0, 0, 0, .42, .42, 3.2, [.2, .2, .19], 0, Math.PI / 2).cyl(0, 0, 0, .34, .34, 3.24, [.01, .01, .01], 0, Math.PI / 2).box(0, .4, -1, .08, .4, .1, steel).box(0, .4, 1, .08, .4, .1, steel)
    .inst([470, 530, 950, 1010, 1450, 1510, 7600, 7660, 8300, 8360, 15400, 15460, 16100, 16160, 20800, 20860, 21300, 21360].flatMap(s => [[-.55, 5.6, s, 1], [.55, 5.6, s, 1]]), props));

  // portals: facade with openings for both carriageways
  const portal = new Kit().box(-33.6, 5, 0, 52.8, 10, 2, conc).box(8.9, 3.2, 0, 3.4, 6.4, 2, conc).box(42, 5, 0, 36, 10, 2, conc).box(8, 8.2, 0, 32, 3.9, 2, conc).box(8, 10.3, .2, 134, .5, 2.6, conc)
    .box(0, 6.45, 1.05, 14.6, .22, .1, [.75, .6, .05]).box(17.3, 3.2, -9, 14, 7, .5, [.004, .004, .004]);
  add(portal.inst([...TUNNELS.map(t => [0, 0, t[0], 1]), ...TUNNELS.map(t => [0, 0, t[1], 1])], props));

  // street lights: double arm on the median
  const lampO = every(48, 24, s => open(s) && !within(TOWN, s) && !(landAt(s) && (!landAt(s).lamp || landAt(s).edge)), s => s);
  for (const led of [false, true]) add(new Kit().cyl(8.75, 4.7, 0, .13, .07, 9.4, steel).box(7.9, 9.5, 0, 1.8, .07, .07, steel).box(9.6, 9.5, 0, 1.8, .07, .07, steel)
    .box(7, 9.52, 0, .8, .14, .34, dark).box(10.4, 9.52, 0, .8, .14, .34, dark).box(7, 9.43, 0, .62, .06, .26, led ? [.74, .89, 1] : [1, .68, .30], 26).box(10.4, 9.43, 0, .62, .06, .26, led ? [.74, .89, 1] : [1, .68, .30], 26).inst(lampO.filter(s => ledLamp(s) === led).map(s => [0, 0, s, 1]), props));
  // delineator posts
  add(new Kit().cyl(0, .45, 0, .045, .045, .9, [.55, .55, .52]).box(0, .8, .05, .1, .12, .02, [1, .45, .1], .55).inst(every(24, 12, open, s => s).flatMap(s => [[7.75, .35, s, 1], [-7.75, .35, s, 1]]), props));

  // gantries + signs
  const gan = [2010, 2620, 3240, 4180, 5120, 6060, 6900, 12700, 13500, 14560, 16900, 17900, 18900, 19900, 21900, 22620, 23400, 24440, 25230, 26120, 27000, 30300, 32400, 39700, 41700, 44000, 45300, 46600, 52300, 54100].filter(open), sg = new Kit();
  for (const sx of [-8.2, 8.7]) sg.box(sx, 3.7, 0, .36, 7.4, .36, conc); sg.box(.25, 7.3, 0, 17.3, .5, .36, conc).box(-3.6, 7.85, .9, 3.4, .06, .2, [.9, .95, 1], 1.4).box(3.4, 7.85, .9, 2.6, .06, .2, [.9, .95, 1], 1.4);
  const palm = s => within(PALM, s); add(sg.inst(gan.filter(s => !palm(s)).map(s => [0, 0, s, 1]), props));
  const signMat = new THREE.ShaderMaterial({ vertexShader: PROP_VERT, fragmentShader: PROP_FRAG, defines: { SIGN: 1 }, side: THREE.DoubleSide, uniforms: { ...U, tSign: { value: signAtlas() } } });
  const sp = [], sv = []; let k = 0; const cell = () => { const q = k++ % 8; return [q % 2, q >> 1, 0]; };
  gan.forEach(s => { const a = cell(), b = cell(); if (palm(s)) return; sp.push([-3.6, 6.3, s - .3, 1], [3.4, 6.3, s - .3, 1]); sv.push(a, b); });
  [420, 900, 1400, 7550, 8150, 15350, 16050, 20750, 21250].forEach(s => { sp.push([-3.35, 5.05, s, 1], [-.45, 5.05, s, 1]); sv.push(cell(), cell()); });
  add(new Kit().box(0, 0, 0, 2.8, 1.4, .1, [1, 1, 1]).inst(sp, signMat, sv));

  // Palm Bay: green signs on a steel truss, lit from below
  { const st = [.22, .23, .24], g = new Kit(), at = gan.filter(palm);
    for (const x of [-8.55, 8.75]) { g.cyl(x, 4.1, -.55, .2, .16, 8.2, st).box(x, .3, -.55, .8, .6, .8, conc); }
    for (const y of [5.75, 7.35]) for (const z of [-.2, -.9]) g.box(.1, y, z, 17.3, .11, .11, st);
    for (let i = 0; i < 12; i++) { const x = -8.2 + i * 1.39, up = i % 2; g.bar([x, up ? 5.75 : 7.35, -.2], [x + 1.39, up ? 7.35 : 5.75, -.2], .07, st).bar([x, up ? 5.75 : 7.35, -.2], [x, up ? 5.75 : 7.35, -.9], .06, st); }
    for (const x of [-3, 4.2]) { g.box(x, 5.18, .95, 4.4, .06, .5, dark).bar([x - 1.6, 5.2, -.2], [x - 1.6, 5.2, 1.1], .06, st).bar([x + 1.6, 5.2, -.2], [x + 1.6, 5.2, 1.1], .06, st); for (const q of [-1.3, 1.3]) g.box(x + q, 5.27, .95, .7, .12, .22, dark).box(x + q, 5.34, .93, .6, .03, .16, [.86, .95, 1], 5); }
    add(g.inst(at.map(s => [0, 0, s, 1]), props));
    const face = (w, h, x, y, [u0, v0, u1, v1]) => { const b = new THREE.BoxGeometry(w, h, .1), q = b.attributes.uv; for (let i = 0; i < q.count; i++) q.setXY(i, u0 + (u1 - u0) * q.getX(i), v0 + (v1 - v0) * q.getY(i)); return b.translate(x, y, 0); };
    const main = () => new Kit().add(face(5, 2, 0, 0, [0, 0, 1, .8]), [1, 1, 1]), tab = main().add(face(2.2, .44, 1.4, 1.23, [.56, .82, 1, .998]), [1, 1, 1]);
    const m2 = new THREE.ShaderMaterial({ vertexShader: PROP_VERT, fragmentShader: PROP_FRAG, defines: { SIGN: 1 }, side: THREE.DoubleSide, uniforms: { ...U, tSign: { value: palmAtlas(aniso) } } });
    const order = [[0, 1], [2, 3], [7, 4], [0, 5], [2, 7], [0, 6]], A = [[], []], B = [[], []];                                   // which two boards hang on each gantry
    at.forEach((s, i) => order[i % 6].forEach((c, j) => { const T = PALM_SIGNS[c][0] ? B : A; T[0].push([j ? 4.2 : -3, 6.55, s - .12, 1]); T[1].push([c % 2, c >> 1, 0]); }));
    add(main().inst(A[0], m2, A[1])); add(tab.inst(B[0], m2, B[1])); }

  // overpasses
  add(new Kit().box(0, 9.4, 0, 140, 1.6, 13, conc).box(0, 10.6, 6.4, 140, 1, .25, conc).box(-11, 4.3, 0, 1.6, 8.6, 5, conc).box(26, 4.3, 0, 1.6, 8.6, 5, conc).box(8.75, 4.3, 0, 1, 8.6, 5, conc).inst([[0, 0, 2400, 1], [0, 0, 4620, 1], [0, 0, 6420, 1], [0, 0, 13200, 1], [0, 0, 22180, 1], [0, 0, 25660, 1]], props));

  // skyline
  const bMat = new THREE.ShaderMaterial({ vertexShader: PROP_VERT, fragmentShader: PROP_FRAG, defines: { BUILDING: 1 }, side: THREE.DoubleSide, uniforms: { ...U, tSign: { value: null }, tC: { value: tC }, tC2: { value: tC2 }, tShop: { value: null } } });
  const bp = [], bv = [], beacons = [];
  for (let i = 0; i < 1500; i++) {
    const side = i % 2 ? 1 : -1, near = rnd() < .45, x = side * (near ? 56 + rnd() * 46 : 120 + rnd() * 280) + (side > 0 ? 14 : 0), s = rnd() * 24000;
    const w = 14 + rnd() * 26, l = 16 + rnd() * 40, h = near ? 12 + rnd() * rnd() * 46 : 24 + rnd() * rnd() * 130;
    if (Math.abs(x) - w / 2 < 38 || within(CITY, s) && Math.abs(x) < 130 || within(PALM, s) && Math.abs(x) < 150 || within(BRIDGE, s) || within(HILLS, s) || inTunnel(s) && !open(s + 300) && !open(s - 300) || s > 12200 && s < 15000 && x < 0 && x > -150) continue; bp.push([x, 0, s, 1]); bv.push([w, h, l]); if (h > 58) beacons.push([x, h + 2, s]);
  }
  add(new Kit().add(new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), [1, 1, 1]).inst(bp, bMat, bv));

  // light halos
  const gp = [], gc = [], glow = (x, y, s, r, g, b, size) => { gp.push(x, y, s, 0); gc.push(r, g, b, size); };
  lampS.forEach(s => { for (const x of [-2.9, 2.9]) rain(s) ? glow(x, 5.85, s, .34, .34, .34, 1.2) : cold(s) ? glow(x, 5.85, s, .30, .42, .52, 1.4) : glow(x, 5.85, s, .55, .33, .10, 1.5); });
  lampO.forEach(s => { for (const x of [7, 10.4]) ledLamp(s) ? glow(x, 9.35, s, .95, 1.2, 1.42, 3.1) : glow(x, 9.35, s, 1.5, .95, .36, 3.6); });
  for (let i = 0; i < 900; i++) { const s = rnd() * 24000, sd = rnd() < .5 ? -1 : 1; if (open(s) && !within(CITY, s) && !within(PALM, s) && !within(BRIDGE, s) && !within(HILLS, s)) glow(sd * (32 + rnd() * 190) + (sd > 0 ? 14 : 0), 5 + rnd() * 8, s, ...(rnd() < .75 ? [1, .6, .22] : [.6, .85, 1]), 2.2); }
  beacons.forEach(b => glow(...b, 2.6, .10, .05, -6));
  buildAreas({ scene, add, Kit, strip, join, rnd, props, bMat, glow, every, chunks, zones, conc, steel, dark, wall, tC, tC2 });
  const gMat = new THREE.ShaderMaterial({ vertexShader: GLOW_VERT, fragmentShader: GLOW_FRAG, uniforms: { ...U, uStatic: { value: 1 } }, ...additive });
  split(Array.from({ length: gp.length / 4 }, (_, i) => i), i => gp[i * 4 + 2]).forEach(([ids, a, b]) => { const gm = new THREE.Mesh(quads(ids.flatMap(i => gp.slice(i * 4, i * 4 + 4)), ids.flatMap(i => gc.slice(i * 4, i * 4 + 4))), gMat); gm.frustumCulled = false; gm.renderOrder = 8; scene.add(gm); chunks.push({ m: gm, a, b, ext: 0 }); });

  // moving halos (car lights)
  const N = 200, dyn = quads(new Float32Array(N * 4), new Float32Array(N * 4)); const dm = new THREE.Mesh(dyn, new THREE.ShaderMaterial({ vertexShader: GLOW_VERT, fragmentShader: GLOW_FRAG, uniforms: { ...U, uStatic: { value: 0 } }, ...additive })); dm.frustumCulled = false; dm.renderOrder = 9; scene.add(dm);
  let gi = 0; const A = dyn.attributes.iP, C = dyn.attributes.iC;
  const glows = { begin() { gi = 0; }, add(x, y, z, r, g, b, size) { if (gi >= N) return; A.setXYZW(gi, x, y, z, 0); C.setXYZW(gi++, r, g, b, size); }, end() { for (let i = gi; i < N; i++) C.setW(i, 0); A.needsUpdate = C.needsUpdate = true; } };
  root = scene; scene.onBeforeRender = (r, sc, cam) => { gpu = r; show(cam); };
  return { road, glows, cull };
}
function quads(p, c) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('iP', new THREE.InstancedBufferAttribute(new Float32Array(p), 4)); g.setAttribute('iC', new THREE.InstancedBufferAttribute(new Float32Array(c), 4)); return g;
}
