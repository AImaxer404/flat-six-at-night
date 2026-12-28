// Loads the car models, merges them per material and re-shades them with the game's own car shader.
import * as THREE from 'three';
import { GLTFLoader } from '../lib/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from '../lib/jsm/libs/meshopt_decoder.module.js';
import { U, CAR_VERT, CAR_FRAG } from './shaders.js';
import { buildCockpit, steeringPivot } from './cockpit.js';

const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
export const loadGLB = (n, onP) => loader.loadAsync(`assets/${n}.glb`, onP).then(g => (g.scene.updateMatrixWorld(true), g.scene));

export function carMat(o) {
  const glass = o.alpha !== undefined && o.alpha < .99;
  return new THREE.ShaderMaterial({ vertexShader: CAR_VERT, fragmentShader: CAR_FRAG, defines: o.map ? { USE_TEX: 1 } : {}, side: o.side ?? THREE.DoubleSide,
    uniforms: { ...U, uColor: { value: new THREE.Color(...(o.color || [1, 1, 1])) }, uEmis: o.emis || { value: new THREE.Color(0, 0, 0) }, uRough: { value: o.rough ?? .5 }, uMetal: { value: o.metal ?? 0 },
      uAlpha: { value: o.alpha ?? 1 }, uMask: o.mask || { value: 0 }, uCoat: { value: o.coat ?? 0 }, tMap: { value: o.map || null } },
    ...(glass ? { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor } : {}) });
}

// collect meshes into buckets, baking world transforms
export function bake(root, bucketOf) {
  const B = new Map(), v = new THREE.Vector3(), nm = new THREE.Matrix3();
  root.traverse(o => {
    if (!o.isMesh) return; const key = bucketOf(o); if (!key) return;
    let b = B.get(key); if (!b) B.set(key, b = { p: [], n: [], u: [], i: [], src: o.material });
    const g = o.geometry, P = g.attributes.position, N = g.attributes.normal, T = g.attributes.uv, m = o.matrixWorld, off = b.p.length / 3; nm.getNormalMatrix(m); const flip = m.determinant() < 0;
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m); b.p.push(v.x, v.y, v.z);
      if (N) { v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); b.n.push(v.x, v.y, v.z); } else b.n.push(0, 1, 0);
      T ? b.u.push(T.getX(i), T.getY(i)) : b.u.push(0, 0);
    }
    const I = g.index, c = I ? I.count : P.count; for (let i = 0; i < c; i += 3) { const a = I ? I.getX(i) : i, d = I ? I.getX(i + 1) : i + 1, e = I ? I.getX(i + 2) : i + 2; flip ? b.i.push(a + off, e + off, d + off) : b.i.push(a + off, d + off, e + off); }
  });
  return B;
}
export function toGeo(b, c) {
  const g = new THREE.BufferGeometry(); if (c) for (let i = 0; i < b.p.length; i += 3) { b.p[i] -= c.x; b.p[i + 1] -= c.y; b.p[i + 2] -= c.z; }
  g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); g.setIndex(b.i); return g;
}
const path = o => { let s = ''; for (let p = o; p; p = p.parent) s += '/' + p.name; return s; };

// number plate
export function makePlate(w, h) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 112; const x = cv.getContext('2d');
  x.fillStyle = '#e9dfae'; x.fillRect(0, 0, 512, 112); x.strokeStyle = '#1b1710'; x.lineWidth = 6; x.strokeRect(6, 6, 500, 100); x.fillStyle = '#17130d'; x.font = '700 82px "DIN Alternate","Barlow Condensed","Arial Narrow",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.letterSpacing = '6px'; x.fillText('NIRMAL', 259, 60, 330);
  for (const [cx, col] of [[52, '#a3271c'], [462, '#8a5a1c']]) { x.fillStyle = col; x.beginPath(); x.moveTo(cx - 20, 30); x.lineTo(cx + 20, 30); x.lineTo(cx + 18, 64); x.lineTo(cx, 84); x.lineTo(cx - 18, 64); x.fill(); x.fillStyle = '#e9c95a'; x.fillRect(cx - 9, 42, 18, 16); }
  const pt = new THREE.CanvasTexture(cv); pt.colorSpace = THREE.SRGBColorSpace; pt.anisotropy = 8;
  const plateGlow = { value: new THREE.Color(0, 0, 0) };
  const pm = carMat({ map: pt, rough: .5 }); pm.fragmentShader = pm.fragmentShader.replace('c+=uEmis;', 'c+=b.rgb*uEmis;'); pm.uniforms.uEmis = plateGlow; plateGlow.value.setRGB(.34, .31, .24);
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), pm);
}

// ---------- player ----------
// o: hooks for a car built on the same body. bucket(path, material) may move a part to another bucket or drop it (null), shape(B) may reshape the baked vertices, livery is the material of the 'b|livery' bucket
export function buildPlayer(src, o = {}) {
  const brake = { value: new THREE.Color(.12, .002, .001) }, lamp = { value: new THREE.Color(5, 5.4, 6) }, run = { value: new THREE.Color(.10, .002, .001) };
  const skip = /arm_|transaxle|tierod|swaybar|subframe|steeringbox|radiators?_|_radiator_|pushrod|muffler|_hub_|halfshaft|driveshaft|heatshield|intake|coilover|brakelines|fuellines|coolantlines|fueltank|bumperbar|diff_F|_engine|exhaust_TT|exhausttip_3_chrome|_9000|shifter_[bkA]|pedal|signalstalk|accessories|needle|gauges_screen|chrome_end/i;
  const wheel = /chrome_wheels|Object_4|brakedisc/i;
  const B = bake(src, m => {
    const p = path(m), own = o.bucket?.(p, m.material.name); if (own !== undefined) return own; return sort(m, p); });
  function sort(o, p) {
    if (wheel.test(p)) {
      const c = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()), k = (c.x > 0 ? 'L' : 'R') + (c.z > 0 ? 'F' : 'B');
      return `w${/caliper/i.test(o.material.name) ? 's' : 'r'}|${k}|${o.material.name}`; }
    if (/steer_3/.test(p)) return 's|' + o.material.name;
    if (/dash_9000|dash_noclock|signalstalk|black_dash/.test(p)) return /gps_screen|gauges_9000|gauges_1/.test(o.material.name) ? null : 'c|' + o.material.name;
    const q = p.replace(/^\/[^/]*/, '/' + o.name); return skip.test(q) ? null : 'b|' + o.material.name; }
  o.shape?.(B);
  // the door mirrors reach further forward here, so the driver sees the whole glass and not just the edge of the housing
  for (const [k, b] of B) if (k[0] === 'b') for (let i = 0, P = b.p, S = THREE.MathUtils.smoothstep; i < P.length; i += 3) if (P[i + 2] > -.1 && P[i + 2] < .55) P[i + 2] += .165 * S(Math.abs(P[i]), .795, .818) * S(P[i + 1], .828, .860);
  const car = new THREE.Group(), body = new THREE.Group(), wheels = {}, panes = []; car.add(body);
  const matOf = m => {
    const n = m.name, c = m.color, base = [c.r, c.g, c.b], map = m.map || null, t = r => r.test(n);
    if (t(/carPaint/i)) return { color: [.0075, .0068, .0085], rough: .34, metal: .55, coat: 1 };
    if (t(/brakelight/i)) return { color: [.09, .004, .004], rough: .15, emis: brake, coat: 1, map };
    if (t(/taillight_running/i)) return { color: [.06, .003, .003], rough: .2, emis: run, coat: 1 };
    if (t(/headlight_high|led_lights/i)) return { color: [.5, .5, .5], emis: lamp };
    if (t(/glass/i) && !t(/blackGlass/i)) return { color: [.006, .006, .007], rough: .03, alpha: .72 };
    if (t(/blackGlass/i)) return { color: [.004, .004, .005], rough: .04, coat: 1 };
    if (t(/carbon_roof/i)) return { color: map ? [.5, .5, .5] : [.012, .012, .013], map, rough: .3, coat: 1 };
    if (t(/GT3RS_black/i)) return { color: [.014, .014, .016], rough: .34, metal: .4, coat: .5 };
    if (t(/wheels_chrome/i)) return { color: [.05, .05, .055], rough: .25, metal: 1 };
    if (t(/Scene_-_Root|rubber/i)) return { color: [.012, .012, .012], rough: .85 };
    if (t(/exhausttip/i)) return { color: [.32, .30, .29], rough: .2, metal: 1 };
    if (t(/chrome/i)) return { color: [.16, .16, .17], rough: .2, metal: 1 };
    if (t(/brake\.?0/i)) return { color: [.2, .2, .2], rough: .35, metal: 1 };
    if (t(/caliper/i)) return { color: [.5, .33, .02], rough: .3, coat: .6 };
    if (t(/plastic|radiator|undercarriage|TwiXeR_992\.?0/i)) return { color: [.011, .011, .012], rough: .42 };
    if (map) return { color: base.map(v => v * .5), map, rough: .7 };
    return { color: base.map(v => Math.min(v, .5) * .35), rough: Math.max(m.roughness ?? .6, .35), metal: Math.min(m.metalness ?? 0, .6) };
  };
  const cockpit = buildCockpit(car, body), sw = [], paint = new THREE.Color(.0075, .0068, .0085);
  for (const [k, b] of B) {
    const [t, w] = k.split('|'); const mat = w === 'livery' ? o.livery : carMat(matOf(b.src)); if (/carPaint/i.test(b.src.name)) mat.uniforms.uColor.value = paint; if (mat.transparent) panes.push(mat);
    if (t === 'c') { const m = new THREE.Mesh(toGeo(b), mat); m.name = b.src.name; cockpit.cab.add(m); continue; }
    if (t === 's') { const geo = toGeo(b); geo.computeBoundingBox(); sw.push({ geo, mat }); continue; }
    if (t === 'b') { const m = new THREE.Mesh(toGeo(b), mat); m.name = w === 'livery' ? 'paint' : b.src.name; body.add(m); continue; }
    (wheels[w] ||= { parts: [] }).parts.push({ t, b, mat });
  }
  for (const k in wheels) {
    const W = wheels[k], tyre = W.parts.find(p => /Root/.test(p.b.src.name)) || W.parts[0]; const bb = new THREE.Box3().setFromArray(tyre.b.p), c = bb.getCenter(new THREE.Vector3());
    W.piv = new THREE.Group(); W.piv.position.copy(c); W.spin = new THREE.Group(); W.piv.add(W.spin); W.r = (bb.max.y - bb.min.y) / 2; car.add(W.piv);
    for (const p of W.parts) (p.t === 'wr' ? W.spin : W.piv).add(new THREE.Mesh(toGeo(p.b, c), p.mat));
  }
  const steer = steeringPivot(sw); body.add(steer.piv);
  // number plate, seated on the rear bumper by raycast
  car.updateMatrixWorld(true); let z = -2.3; const rc = new THREE.Raycaster(new THREE.Vector3(0, .50, -6), new THREE.Vector3(0, 0, 1)), hit = rc.intersectObjects(body.children, false)[0]; if (hit) z = hit.point.z;
  const plate = makePlate(.56, .122); plate.position.set(0, .50, z - .025); plate.rotation.y = Math.PI; body.add(plate);
  const g = new THREE.Group(); car.rotation.y = Math.PI; g.add(car);
  cockpit.glassOn(/headlight_1/, [[.80, .83, .10], [1.06, 1.0, .45]]);
  const bb = new THREE.Box3().setFromObject(car); car.position.y = -Math.min(...Object.values(wheels).map(w => w.piv.position.y - w.r)); car.position.z = 0;
  return { group: g, cockpit, steer, panes, car, body, wheels, brake, run, lamp, plate, paint, bounds: bb, eye: { x: .315, y: 1.0, z: -.265, yaw: .018, pitch: -.155 }, flame: [0, .345, 2.30] };
}

// ---------- traffic ----------
const MUTED = [[.012, .012, .014], [.012, .012, .014], [.55, .54, .52], [.55, .54, .52], [.30, .31, .32], [.30, .31, .32], [.09, .092, .095], [.016, .03, .075], [.22, .012, .010], [.42, .40, .34], [.10, .13, .16], [.02, .045, .035]];
const VIVID = [[.012, .012, .014], [.55, .54, .52], [.30, .31, .32], [.42, .014, .010], [.42, .014, .010], [.012, .05, .30], [.03, .16, .42], [.62, .30, .012], [.60, .13, .01], [.02, .09, .05], [.09, .092, .095], [.10, .02, .16]];
// w: how often it turns up. v: pace. fast: may also appear as a quick driver who overtakes. first: loaded before the game starts, the rest follow in the background
export const TYPES = {
  sonata: { w: 3, first: 1 }, ioniq5: { w: 2, first: 1 }, cx5: { w: 3, first: 1 }, crv: { w: 3, first: 1 }, cclass: { w: 3, first: 1 }, chaser: { w: 2 }, cayenne: { w: 2, fast: 1 }, sc300: { w: 1, fast: 1, vivid: 1 },
  m4: { w: 2, fast: 1, vivid: 1, first: 1 }, r34: { w: 2, fast: 1, vivid: 1, first: 1 }, gt500: { w: 1, fast: 1, vivid: 1, first: 1 }, rx7fd: { w: 1, fast: 1, vivid: 1 }, rx7fc: { w: 1, vivid: 1 }, s14: { w: 1, fast: 1, vivid: 1 }, e36: { w: 1, fast: 1, vivid: 1 }, e30: { w: 1, vivid: 1 }, mx5: { w: 1, vivid: 1 }, s63: { w: 1, fast: 1 }, sl63: { w: 1, fast: 1, vivid: 1 },
  gclass: { w: 1, paint: /Material\.001$/ }, damas: { w: 1, first: 1 }, bongo: { w: 2, first: 1 }, xcient: { w: 2, truck: 1, big: 1, first: 1 }, bus: { w: 1, big: 1 } };
const ROLES = 20, ROLE_VEC = () => Array.from({ length: ROLES }, () => new THREE.Vector3());
// what each part of a traffic car is made of
function finish(p, T) {
  if (p.own) return p.own.tail ? { color: [.2, .01, .01], glow: 'tail' } : p.own;
  const m = p.src, n = m.name, c = [m.color.r, m.color.g, m.color.b], see = m.transparent || m.opacity < .95 || (m.transmission || 0) > 0;
  if (/TTail/.test(n)) return { color: [.16, .006, .006], glow: 'tail', rough: .2 };
  if (/THead/.test(n)) return { color: [.6, .6, .6], glow: 'head' };
  if (/TBlink/.test(n)) return { color: [.2, .1, .02], glow: 'blink' };
  if (/Glass/i.test(n) || see) return { color: [.006, .006, .007], rough: .06, coat: 1 };
  if ((T.paint || /TBody/).test(n)) return { color: [1, 1, 1], rough: .35, metal: .2, coat: .9, paint: 1, map: m.map };
  if (/Wheel|Tire/i.test(n)) return { color: [.03, .03, .032], rough: .6, map: m.map };
  return { color: c.map(v => v * .62), map: m.map, rough: Math.max(.3, m.roughness ?? .5), metal: Math.min(.5, m.metalness ?? 0), coat: (m.roughness ?? 1) < .5 ? .6 : .15 };
}
// every part without a picture on it goes into one mesh, so a car costs one draw instead of ten
function merge(list) {
  let nv = 0, ni = 0; for (const { geo } of list) { nv += geo.attributes.position.count; ni += geo.index.count; }
  const P = new Float32Array(nv * 3), N = new Int8Array(nv * 4), R = new Uint8Array(nv), I = new (nv > 65535 ? Uint32Array : Uint16Array)(ni); let v = 0, i = 0;
  list.forEach(({ geo }, r) => { const p = geo.attributes.position, n = geo.attributes.normal, x = geo.index; for (let k = 0; k < p.count; k++) { P[(v + k) * 3] = p.getX(k); P[(v + k) * 3 + 1] = p.getY(k); P[(v + k) * 3 + 2] = p.getZ(k); N[(v + k) * 4] = Math.round(n.getX(k) * 127); N[(v + k) * 4 + 1] = Math.round(n.getY(k) * 127); N[(v + k) * 4 + 2] = Math.round(n.getZ(k) * 127); } R.fill(r, v, v + p.count); for (let k = 0; k < x.count; k++) I[i + k] = x.getX(k) + v; v += p.count; i += x.count; });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('role', new THREE.BufferAttribute(R, 1)); g.setIndex(new THREE.BufferAttribute(I, 1)); return g;
}
// where the light of a pair of lamps comes from: the middle of the lamp glass at one end of the car, as [out from the centre line, height, distance from the middle of the car]
function lampSpot(parts, kind, end, hw, hl, y0) {
  let A = 0, X = 0, Y = 0, Z = 0; const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  for (const p of parts) if (p.o.glow === kind) { const q = p.geo.attributes.position, ix = p.geo.index; for (let i = 0; i < ix.count; i += 3) {
    a.fromBufferAttribute(q, ix.getX(i)); b.fromBufferAttribute(q, ix.getX(i + 1)); c.fromBufferAttribute(q, ix.getX(i + 2)); const x = Math.abs(a.x + b.x + c.x) / 3, z = (a.z + b.z + c.z) / 3 * end; if (x < hw * .42 || z < hl - 1) continue;
    const w = n.crossVectors(b.sub(a), c.sub(a)).length(); A += w; X += x * w; Y += (a.y * 3 + b.y + c.y) / 3 * w; Z += z * w; } }
  return A > 1e-4 ? [X / A, Y / A, Z / A] : [hw * .74, y0, hl];
}
export function prepTraffic(name, src) {
  const T = TYPES[name], sc = T.truck ? .8 : 1; const parts = [];
  for (const [, b] of bake(src, o => o.material.name || 'x')) { if (sc !== 1) b.p = b.p.map(v => v * sc); parts.push({ geo: toGeo(b), src: b.src }); }
  let bb = new THREE.Box3(); parts.forEach(p => { p.geo.computeBoundingBox(); bb.union(p.geo.boundingBox); });
  if (T.truck) {                                          // the tractor needs a box trailer
    const G = (w, h, l, x, y, z) => new THREE.BoxGeometry(w, h, l).translate(x, y, z), zc = bb.min.z;
    parts.push({ geo: G(2.5, 2.75, 10.4, 0, 2.42, zc - 2.6), own: { color: [.30, .30, .28], rough: .5 } }, { geo: G(2.3, .22, 10.2, 0, .95, zc - 2.6), own: { color: [.02, .02, .02], rough: .7 } });
    for (const z of [0, 1.25]) for (const x of [-1, 1]) parts.push({ geo: new THREE.CylinderGeometry(.5, .5, .5, 20).rotateZ(Math.PI / 2).translate(x * .95, .5, zc - 6.6 + z), own: { color: [.012, .012, .012], rough: .85 } });
    for (const x of [-1, 1]) parts.push({ geo: G(.42, .14, .04, x * .92, .98, zc - 7.82), own: { tail: 1 } }); parts.push({ geo: G(2.3, .05, .03, 0, 1.12, zc - 7.82), own: { color: [.4, .02, .02], rough: .3 } });
    bb = new THREE.Box3(new THREE.Vector3(-1.27, 0, zc - 7.85), new THREE.Vector3(1.27, 3.8, bb.max.z));
  }
  const zo = (bb.max.z + bb.min.z) / 2; parts.forEach(p => { p.geo.translate(0, 0, -zo); p.o = finish(p, T); }); const hl = (bb.max.z - bb.min.z) / 2, hw = Math.min((bb.max.x - bb.min.x) / 2, 1.27) * (T.truck ? 1 : .92);
  const plain = parts.filter(p => !p.o.map).slice(0, ROLES), rest = parts.filter(p => !plain.includes(p));
  return { name, T, big: !!T.big, tailAt: lampSpot(parts, 'tail', -1, hw, hl, T.big ? 1 : .85), headAt: lampSpot(parts, 'head', 1, hw, hl, .72), plain: { geo: merge(plain), looks: plain.map(p => p.o) }, rest, hl, hw, h: bb.max.y };
}
export function spawnMesh(proto) {
  const g = new THREE.Group(), inner = new THREE.Group(); inner.rotation.y = Math.PI; g.add(inner);
  const mask = { value: 1 }, off = new THREE.Color(0, 0, 0), paint = new THREE.Color(), glow = { tail: { value: new THREE.Color(1, .03, .01) }, head: { value: new THREE.Color(4, 3.8, 3.2) }, blink: { value: new THREE.Color(0, 0, 0) } };
  const C = ROLE_VEC(), E = ROLE_VEC(), M = ROLE_VEC(); proto.plain.looks.forEach((o, i) => { C[i] = o.paint ? paint : new THREE.Color(...o.color); E[i] = o.glow ? glow[o.glow].value : off; M[i].set(o.rough ?? .5, o.metal ?? 0, o.coat ?? 0); });
  const mat = carMat({ mask }); mat.defines.ROLES = ROLES; Object.assign(mat.uniforms, { uRC: { value: C }, uRE: { value: E }, uRM: { value: M } }); inner.add(new THREE.Mesh(proto.plain.geo, mat));
  for (const p of proto.rest) { const m = carMat({ ...p.o, emis: p.o.glow && glow[p.o.glow], mask }); if (p.o.paint) m.uniforms.uColor.value = paint; inner.add(new THREE.Mesh(p.geo, m)); }
  const list = proto.T.vivid ? VIVID : MUTED, pick = () => paint.setRGB(...list[Math.random() * list.length | 0]); pick();
  return { g, inner, mask, tail: glow.tail, head: glow.head, blink: glow.blink, pick };
}
