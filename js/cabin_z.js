// NISSAN 350Z cabin: a street tuner. Three round white dials on the steering column, a row of extra gauges on the dash, a deep-dish wheel,
// a stereo with a light show, a phone for the map, a tall gear lever and a drift handbrake. Points are [x, y, z] in car space.
import * as THREE from 'three';
import { mergeGeometries } from '../lib/jsm/utils/BufferGeometryUtils.js';
import { buildCockpit } from './cockpit.js';
import { spl } from './loft.js';
import { floor, pedals, seats, lining } from './cabin_base.js';
import { AREAS, areaAt, wrap } from './shaders.js';
import { cabinKit, install, nearest, glowMat, legend, rbox, Trim, FONT } from './trim.js';

const TAU = Math.PI * 2, PUR = '#a45cff', INK = '#170c26';
const text = (x, t, X, Y, s, c, w = 600, max) => { x.font = `${w} ${s}px ${FONT}`; x.fillStyle = c; x.fillText(t, X, Y, max); };
// round windows cut from one picture: [local x, local y, radius, picture x, picture y, picture radius]
const discs = (list, W, H) => mergeGeometries(list.map(([x, y, r, cx, cy, R]) => { const g = new THREE.CircleGeometry(r, 48), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, (cx + p.getX(i) / r * R) / W, 1 - (cy - p.getY(i) / r * R) / H); return g.translate(x, y, 0); }));
const sheetOf = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.textAlign = 'center'; x.textBaseline = 'middle'; return [c, x]; };
const A0 = Math.PI * .75, A1 = Math.PI * 2.25;

// a white dial lit violet from its rim
function face(x, cx, cy, R, { max, step, small, red, label, size = .20, num = v => v }) {
  let g = x.createRadialGradient(cx, cy, R * .2, cx, cy, R); g.addColorStop(0, '#d6cdec'); g.addColorStop(.72, '#bcaee2'); g.addColorStop(1, '#7a4fd0'); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, R, 0, TAU); x.fill();
  const at = v => A0 + (A1 - A0) * v / max; if (red) { x.beginPath(); x.arc(cx, cy, R * .90, at(red), A1); x.lineWidth = R * .07; x.strokeStyle = '#e0162a'; x.stroke(); }
  for (let v = 0; v <= max + 1e-6; v += small) { const big = Math.abs(v / step - Math.round(v / step)) < 1e-6, a = at(v), b = big ? .80 : .87; x.beginPath(); x.moveTo(cx + Math.cos(a) * R * .94, cy + Math.sin(a) * R * .94); x.lineTo(cx + Math.cos(a) * R * b, cy + Math.sin(a) * R * b); x.lineWidth = R * (big ? .032 : .014); x.strokeStyle = INK; x.stroke(); if (big) text(x, num(v), cx + Math.cos(a) * R * .64, cy + Math.sin(a) * R * .64, R * size, red && v >= red ? '#c40f22' : INK, 700); }
  if (label) text(x, label, cx, cy + R * .80, R * .13, '#4a2f7a', 600);
}
function needle(x, cx, cy, R, a, w = .035) { x.save(); x.translate(cx, cy); x.rotate(a); x.fillStyle = '#ff3b14'; x.beginPath(); x.moveTo(-R * .16, -R * w); x.lineTo(R * .86, -R * .010); x.lineTo(R * .86, R * .010); x.lineTo(-R * .16, R * w); x.fill(); x.restore(); }
const cap = (x, cx, cy, r) => { x.fillStyle = INK; x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill(); };

export function zCabin(car, bodyG, inHole, roof) {
  const EX = .34, one = { one: 1 }, kit = cabinKit({ amb: [.17, .040, .44], glow: `{ vec3 a=vec3(abs(vM.x),vM.yz), na=vec3(Nm.x*sign(vM.x),Nm.yz);
    q+=vec3(.46,.13,1.)*(glowAt(a,na,vec3(.655,.560,clamp(a.z,-.5,.30)),.0034)+glowAt(vM,Nm,vec3(clamp(vM.x,-.62,.62),.625,.350),.0030)+glowAt(vM,Nm,vec3(0.,.52,clamp(vM.z,-.2,.30)),.0010))
      +vec3(.62,.50,1.)*(glowAt(vM,Nm,vec3(clamp(vM.x,.24,.44),.820,.290),.0034)+glowAt(vM,Nm,vec3(clamp(vM.x,-.06,.06),.872,.360),.0010)+glowAt(vM,Nm,vec3(-.02,.735,.290),.0014)); }` });
  const mat = kit.mat, S = {
    dash: mat([.042, .041, .046], 'leather', .030, .32, { rough: .72 }), black: mat([.050, .049, .052], 'leather', .055, .5, { rough: .58 }), hide: mat([.058, .018, .100], 'suede', .070, .45, { rough: .95, sheen: 1.0, cav: .9 }), suede: mat([.050, .049, .053], 'suede', .070, .45, { rough: .95, sheen: 1.1, cav: .9 }), perf: mat([.040, .039, .042], 'suede', .070, .45, { rough: .95, sheen: 1.0, cav: .9 }), carpet: mat([.036, .034, .038], 'suede', .022, 1.0, { rough: 1, sheen: .8 }),
    weave: mat([.055, .056, .062], 'weave', .030, .30, { rough: .24, metal: .25, coat: .8 }), gloss: mat([.008, .008, .010], 'brush', .06, .03, { rough: .10, cav: 0 }), satin: mat([.070, .070, .078], 'brush', .05, .10, { rough: .42, metal: .5, cav: .6 }), metal: mat([.50, .50, .52], 'brush', .05, .10, { rough: .24, metal: 1, cav: .5 }),
    blue: mat([.20, .045, .46], 'suede', .05, .3, { rough: .7, sheen: .8, cav: .6 }), red: mat([.42, .014, .010], 'brush', .05, .05, { rough: .28, cav: .3 }), mark: mat([.85, .85, .86], 'brush', .05, 0, { rough: .4, cav: 0 }), thread: mat([.10, .55, .09], 'brush', .02, .1, { rough: .8, cav: .3 }) };
  const cockpit = buildCockpit(car, bodyG), P = cockpit.parts, I = new Trim(), L = new Trim(), glowing = { line: glowMat([.62, .16, 1.9]), white: glowMat([.75, .85, 1.0]) };

  // ---------- dash: one plain dark moulding, cut off square, with an aluminium strip for the passenger ----------
  const wide = z => Math.max(.60, z > .47 ? .66 - (z - .47) * .9 : inHole(z)) + .02, across = (sec, i, t) => { const p = spl(sec, t * (sec.length - 1)), s = Math.pow(Math.abs(i), 6), z = p[0] - .015 * s; return [i * Math.min(.725, wide(z)), p[1] - .010 * s, z]; }, full = f => (i, j) => f(i * 2 - 1, j);
  const TOP = [[.70, .832], [.60, .845], [.50, .850], [.43, .849], [.402, .842], [.392, .826]], FACE = [[.392, .826], [.386, .790], [.378, .740], [.372, .690], [.384, .652], [.43, .632]];
  I.sheet('dash', 64, 24, full((i, j) => across(TOP, i, j)), 1); I.sheet('dash', 64, 16, full((i, j) => across(FACE, i, j)), 1); I.sheet('carpet', 30, 6, full((i, j) => [i * .70, .634 - .30 * j, .42 + .32 * j]), 1);
  const on = (x, t, dz = 0) => { const p = across(FACE, x / .725, t); return [x, p[1], p[2] + dz]; };
  I.seam('thread', k => { const p = across(TOP, k * 2 - 1, .80); return [p[0], p[1] + .001, p[2]]; }, one);
  I.sheet('satin', 24, 3, (i, j) => on(-.19 - i * .40, .30 + j * .10, -.0015 - .002 * Math.sin(j * Math.PI)), 1); I.tube('gloss', [-.17, -.30, -.45, -.62].map(x => on(x, .62, -.001)), .0013, one); I.tube('gloss', [-.17, -.17].map((x, k) => on(x, .10 + k * .52, -.001)), .0013, { one: 1, n: 6 });
  // triangular vents: one in each corner, a pair in the middle
  const vent = (X, Y, Z, w, h, lean, o) => {                     // corners: two along the top, one below
    const c = [[X - w / 2, Y + h / 2], [X + w / 2, Y + h / 2], [X + lean, Y - h / 2]], mid = [(c[0][0] + c[1][0] + c[2][0]) / 3, (c[0][1] + c[1][1] + c[2][1]) / 3], pt = (q, k) => [mid[0] + (q[0] - mid[0]) * k, mid[1] + (q[1] - mid[1]) * k], ring = []; for (let n = 0; n < 3; n++) { const a = c[n], b = c[(n + 1) % 3]; for (const t of [.12, .37, .63, .88]) ring.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Z]); }
    const sh = new THREE.ShapeGeometry(new THREE.Shape(c.map(q => new THREE.Vector2(...pt(q, .98))))), back = sh.toNonIndexed(); I.add('gloss', back.clone().translate(0, 0, Z + .003), o); I.add('gloss', back.rotateY(Math.PI).translate(X * 2, 0, Z + .004).scale(1, 1, 1), o); I.tube('metal', ring, .0030, { ...o, loop: 1, n: 60, k: 8 }); L.tube('line', ring.map(q => [X + (q[0] - X) * .90, mid[1] + (q[1] - mid[1]) * .88, q[2] - .001]), .0007, { ...o, loop: 1, n: 50, k: 4 });
    for (let k = 0; k < 4; k++) { const t = .16 + k * .19, l = (1 - t) * w * .86, x = X + lean * t; I.add('satin', rbox(l, .0022, .012, .0008, 1).rotateX(.35).translate(x, Y + h / 2 - h * t, Z - .001), o); } };
  vent(.600, .772, across(FACE, .600 / .725, .4)[2] - .008, .105, .070, .022, {}); vent(.142, .774, .374, .058, .058, .012, {});

  // ---------- three dials on the column ----------
  { const { c } = cockpit.cl; c.width = 1200; c.height = 400; P.cluster.geometry.dispose(); P.cluster.geometry = discs([[0, .002, .0500, 600, 200, 198], [-.0985, -.006, .0400, 200, 200, 198], [.0985, -.006, .0400, 1000, 200, 198]], 1200, 400); cockpit.cl.m.uniforms.uEmis.value.setScalar(.62); }
  P.cluster.position.set(EX, .820, .322); P.cluster.rotation.set(-.20, Math.PI, 0, 'YXZ'); P.cluster.updateMatrix(); const CM = P.cluster.matrix.clone(), lathe = (p, s = 44) => new THREE.LatheGeometry(p.map(v => new THREE.Vector2(...v)), s).rotateX(Math.PI / 2);
  const cup = (M, x, y, r, m = 'dash', d = .055, lip = .020) => { I.add(m, lathe([[r + .0016, -.003], [r + .0030, lip - .003], [r + .0055, lip], [r + .0085, lip - .003], [r + .0095, lip - .012], [r + .0095, -d * .6], [r * .72, -d]]).translate(x, y, 0).applyMatrix4(M), 1); I.add('metal', new THREE.TorusGeometry(r + .0010, .0014, 8, 48).translate(x, y, .0012).applyMatrix4(M), 1); };
  cup(CM, 0, .002, .0500); cup(CM, -.0985, -.006, .0400); cup(CM, .0985, -.006, .0400);
  I.add('dash', rbox(.215, .052, .050, .016).translate(0, -.026, -.030).applyMatrix4(CM), 1); I.sweep('dash', [[EX, .752, .205], [EX, .750, .27], [EX, .742, .38]], .046, .034, { one: 1, flat: 3 });
  for (const [x, a] of [[-.052, 'metal'], [.052, 'metal']]) I.add(a, new THREE.CylinderGeometry(.0042, .0042, .004, 6).rotateX(Math.PI / 2).translate(x, -.040, -.003).applyMatrix4(CM), 1);
  for (const s of [1, -1]) { I.sweep('satin', [[EX + s * .040, .762, .235], [EX + s * .100, .772, .226], [EX + s * .148, .782, .212]], t => .0045 + .0025 * t, t => .0040 + .0010 * t, { one: 1, flat: 2.6 }); I.add('gloss', rbox(.030, .013, .010, .004).rotateZ(s * .18).translate(EX + s * .158, .784, .209), 1); }
  // shift lamp between tacho and speedo
  const lampM = [glowMat([2.6, .06, .04]), glowMat([.06, .015, .10])], lamp = new THREE.Mesh(new THREE.SphereGeometry(.0052, 16, 10).translate(.0555, .0390, .010).applyMatrix4(CM), lampM[1]); lamp.name = 'shift'; lamp.renderOrder = -7; I.add('satin', new THREE.TorusGeometry(.0062, .0014, 8, 24).translate(.0555, .0390, .009).applyMatrix4(CM), 1); I.add('dash', new THREE.CylinderGeometry(.0068, .0068, .030, 20).rotateX(Math.PI / 2).translate(.0555, .0390, -.007).applyMatrix4(CM), 1);

  // ---------- boost, oil and volts on the dash, water and fuel pressure on the pillar ----------
  { const { c } = cockpit.cli; c.width = 1000; c.height = 200; const at = k => [100 + k * 200, 100, 97]; P.climate.geometry.dispose(); P.climate.geometry = discs([[-.0620, 0, .0235, ...at(0)], [0, 0, .0235, ...at(1)], [.0620, 0, .0235, ...at(2)]], 1000, 200); cockpit.cli.m.uniforms.uEmis.value.setScalar(.62);
    P.climate.position.set(-.004, .8800, .405); P.climate.rotation.set(-.16, Math.PI - .40, 0, 'YXZ'); P.climate.updateMatrix(); const M = P.climate.matrix.clone(); for (const x of [-.062, 0, .062]) { cup(M, x, 0, .0235, 'satin', .040, .014); I.add('dash', rbox(.020, .022, .026, .005).translate(x, -.030, -.014).applyMatrix4(M), 1); }
    I.add('dash', rbox(.176, .010, .034, .004).translate(0, -.0335, -.014).applyMatrix4(M), 1);
    const pil = new THREE.Mesh(discs([[0, .0255, .0215, ...at(3)], [0, -.0255, .0215, ...at(4)]], 1000, 200), cockpit.cli.m), b = roof(1.02, 2.16); pil.position.set(b[1] - .018, b[2] + .022, b[0] - .060).sub(new THREE.Vector3(.34, 1.02, -.285)).multiplyScalar(.84).add(new THREE.Vector3(.34, 1.02, -.285)); /* on the near side of the pillar */ pil.rotation.set(-.10, Math.PI + .40, .50, 'YXZ'); pil.scale.setScalar(.92); pil.updateMatrix(); cockpit.cab.add(pil); for (const y of [.0255, -.0255]) cup(pil.matrix, 0, y, .0215, 'satin', .036, .012); }

  // ---------- stereo and phone ----------
  const st = cockpit.mkScreen(640, 128, .62), radio = cockpit.plane(.128, .0256, .012, .716, .3345, .06, st.m); I.frame(radio, .160, .044, { b: .003, d: .030, back: .017, r: .003 }); radio.updateMatrix();
  { const M = radio.matrix.clone(), F = M.clone().multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)); I.dial(F, -.0725, 0, .0085, .012, { one: 1, n: 20, a: .5 }); for (let k = 0; k < 6; k++) I.add('satin', rbox(.015, .0045, .004, .0015, 1).translate(-.050 + k * .020, -.0180, .001).applyMatrix4(M), 1); for (const y of [.009, -.004]) I.add('satin', rbox(.009, .008, .004, .002, 1).translate(.0720, y, .001).applyMatrix4(M), 1); I.add('gloss', rbox(.100, .0022, .002, .0008, 1).translate(0, .0178, -.0012).applyMatrix4(M), 1); }
  I.add('dash', rbox(.205, .150, .050, .012).rotateX(.05).translate(.012, .690, .374), 1); for (const [x, k] of [[-.046, 0], [.012, 1], [.070, 2]]) { const M = new THREE.Matrix4().makeRotationX(-Math.PI / 2 + .05).setPosition(x, .650, .349); I.dial(M, 0, 0, .0165, .015, { one: 1, n: 30, a: Math.PI + (k - 1) * .9 }); L.add('line', new THREE.TorusGeometry(.0215, .0007, 4, 36).translate(x, .650, .3480), 1); }
  cockpit.nav.c.width = 640; cockpit.nav.c.height = 300; P.nav.geometry.dispose(); P.nav.geometry = new THREE.PlaneGeometry(.146, .0684); P.nav.position.set(-.004, .7990, .292); P.nav.rotation.set(-.16, Math.PI - .34, -.02, 'YXZ'); I.frame(P.nav, .146, .0684, { b: .004, d: .008, back: .0052, r: .0038 }); P.nav.updateMatrix();
  { const M = P.nav.matrix.clone(); for (const y of [1, -1]) I.add('satin', rbox(.030, .010, .016, .003).translate(0, y * .0410, -.004).applyMatrix4(M), 1); I.add('satin', rbox(.044, .060, .010, .004).translate(0, 0, -.015).applyMatrix4(M), 1); I.sweep('satin', [[-.002, .799, .306], [-.003, .806, .345], [-.004, .826, .388]], .0060, .0060, one); I.add('gloss', new THREE.SphereGeometry(.011, 20, 14).translate(-.002, .799, .312), 1); }

  // ---------- console, tall gear lever, drift handbrake ----------
  const drop = z => .560 - .050 * Math.min(1, Math.max(0, (.235 - z) / .30)), cs = [[0, 0], [.060, 0], [.088, .001], [.097, -.004], [.100, -.020], [.103, -.12], [.108, -.24]];
  I.sheet('dash', 28, 30, (i, j) => { const z = .30 - j * 1.10, p = spl(cs, i * 6); return [p[0], drop(z) + p[1], z]; }); I.sheet('dash', 8, 10, (i, j) => [i * .100, .640 - .085 * j, .360 - .075 * j + .012 * i * i]); I.sheet('metal', 10, 14, (i, j) => [i * .070, drop(.205 - j * .16) + .0022, .205 - j * .16]);
  { const bx = -.022, bz = .118, by = drop(bz) + .003, K = [[.052, 0], [.046, .010], [.048, .018], [.036, .030], [.037, .038], [.024, .052], [.024, .060], [.013, .076], [.009, .086]], lx = t => bx + .012 * t, lz = t => bz + .020 * t;      // gaiter: folds that go from square to round
    I.sheet('suede', 48, 36, (i, j) => { const a = i * TAU, p = spl(K, j * 8), e = .5 + .5 * j, c = Math.cos(a), s = Math.sin(a), r = p[0] * (1 + .05 * Math.sin(a * 8) * Math.sin(j * Math.PI)); return [lx(j * .4) - Math.sign(c) * Math.pow(Math.abs(c), e) * r, by + p[1], lz(j * .4) + Math.sign(s) * Math.pow(Math.abs(s), e) * r]; }, 1);
    for (const q of [Math.PI / 4, Math.PI * .75, Math.PI * 1.25, Math.PI * 1.75]) I.seam('thread', t => { const j = .08 + t * .84, p = spl(K, j * 8), e = .5 + .5 * j, c = Math.cos(q), s = Math.sin(q); return [lx(j * .4) - Math.sign(c) * Math.pow(Math.abs(c), e) * p[0] * 1.03, by + p[1], lz(j * .4) + Math.sign(s) * Math.pow(Math.abs(s), e) * p[0] * 1.03]; }, one);
    I.sweep('metal', [[lx(.4), by + .082, lz(.4)], [lx(.7), by + .130, lz(.7)], [lx(1), by + .176, lz(1)]], .0056, .0056, one); I.add('blue', new THREE.CylinderGeometry(.0105, .0125, .014, 24).translate(lx(.97), by + .166, lz(.97)), 1); I.add('mark', new THREE.SphereGeometry(.0225, 32, 22).translate(lx(1), by + .194, lz(1)), 1);
    const n = new THREE.Vector3(.60, .62, -.62).normalize(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), n), pat = legend(.027, .027, 256, (x, w, h) => { text(x, '1 3 5', w / 2, h * .30, 62, '#b98cff', 700); text(x, '2 4 6', w / 2, h * .74, 62, '#b98cff', 700); x.strokeStyle = '#b98cff'; x.lineWidth = 7; x.beginPath(); for (const k of [.27, .5, .73]) { x.moveTo(w * k, h * .42); x.lineTo(w * k, h * .62); } x.moveTo(w * .27, h * .52); x.lineTo(w * .73, h * .52); x.stroke(); }, .55); pat.quaternion.copy(q); pat.position.set(lx(1), by + .194, lz(1)).addScaledVector(n, .0229); cockpit.cab.add(pat); }
  { const x = .066, z = .150, y = drop(z); I.add('satin', rbox(.034, .030, .090, .006).translate(x, y + .014, z + .010), 1); for (const s of [1, -1]) I.add('metal', new THREE.CylinderGeometry(.0060, .0060, .004, 6).rotateZ(Math.PI / 2).translate(x + s * .019, y + .020, z + .012), 1); I.sweep('metal', [[x, y + .020, z + .012], [x + .002, y + .080, z + .004], [x + .004, y + .110, z - .002]], .0070, .0050, { one: 1, flat: 3 }); I.sweep('blue', [[x + .004, y + .100, z], [x + .006, y + .140, z - .006], [x + .008, y + .185, z - .014]], t => .0125 + .0015 * Math.sin(t * Math.PI * 5), t => .0125 + .0015 * Math.sin(t * Math.PI * 5), { one: 1, n: 36 }); I.add('metal', new THREE.CylinderGeometry(.0105, .0105, .006, 24).translate(x + .008, y + .187, z - .014), 1); }
  I.pad('black', 16, 24, (i, j) => [i * .088, .545 + .010 * (1 - i * i), -.110 - j * .30], .010); I.sheet('black', 6, 14, (i, j) => [.088 + .002 * i, .548 - .05 * i, -.110 - j * .30]);

  // ---------- doors: plain panels, a suede wedge and a fabric pull strap ----------
  const DX = z => Math.max(.60, z > .47 ? .66 - (z - .47) * 1.2 : inHole(z)) + .022, W = (z, y, o = 0) => [DX(z) - o - .006 * Math.sin(Math.max(0, Math.min(1, (.885 - y) / .5)) * Math.PI), y, z];
  I.sheet('dash', 36, 18, (i, j) => W(.54 - i * 1.42, .30 + j * .575)); I.sweep('dash', [.50, .36, .20, .02, -.18, -.40, -.64, -.84].map(z => [DX(z) - .010, .872, z]), .024, .016, { n: 50, flat: 3.4 }); I.sweep('dash', [.625, .56, .47, .39].map(z => [Math.max(.36, inHole(z)) - .022, .862 - .03 * Math.max(0, z - .5), z]), .040, .014, { n: 24, flat: 3 });
  I.pad('hide', 60, 12, (i, j) => { const z = .32 - i * 1.02, h = .060 + .115 * i; return W(z, .820 - j * h - .030 * i, .006); }, .010, 0, 1); for (const e of [.06, .94]) I.seam('thread', t => { const i = .02 + t * .94; return W(.32 - i * 1.02, .820 - e * (.060 + .115 * i) - .030 * i, .0085); });
  I.sweep('blue', [[.704, .742, .200], [.682, .730, .170], [.676, .700, .090], [.684, .682, .010], [.704, .678, -.020]], .0020, .0135, { n: 30, flat: 4 }); for (const [y, z] of [[.742, .198], [.678, -.018]]) I.add('metal', new THREE.CylinderGeometry(.0085, .0085, .005, 6).rotateZ(Math.PI / 2).translate(.700, y, z)); L.tube('line', [.34, .2, 0, -.2, -.45].map(z => W(z, .610, .012)), .0012);
  I.add('satin', rbox(.030, .010, .110, .004).translate(.690, .640, .130)); for (let k = 0; k < 2; k++) I.add('gloss', rbox(.016, .006, .026, .002).translate(.688, .647, .150 - k * .038));
  { const q = new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(DX(.22) - .018, .480, .22); I.add('blue', new THREE.TorusGeometry(.074, .0050, 8, 48).applyMatrix4(q)); I.add('satin', lathe([[.072, 0], [.050, -.012], [.026, -.020], [.024, -.012], [0, -.004]], 40).applyMatrix4(q)); }

  floor(I); pedals(I, EX); seats(I, EX); lining(I, roof);
  // a wide clip-on mirror
  P.mirror.position.set(-.010, 1.118, .118); P.mirror.scale.set(1.02, .84, 1); P.mirror.rotation.y = Math.PI - .14; I.frame(P.mirror, .270, .048, { b: .003, d: .010, back: .007, r: .003, rim: null }); I.sweep('satin', [[-.010, 1.130, .135], [-.005, 1.155, .150], [0, 1.185, .130]], .009, .009, one);
  cockpit.cab.children.forEach(o => { if (/Tube|Torus/.test(o.geometry.type)) o.visible = false; }); cockpit.cab.add(lamp);
  install(kit, S, glowing, I, L, bodyG, cockpit.cab); lamp.renderOrder = -7;

  // ---------- what the dials and screens show ----------
  const [fc, fx] = sheetOf(1200, 400), [sc, sx] = sheetOf(1000, 200), cl = cockpit.cl, cli = cockpit.cli, nav = cockpit.nav; for (const x of [cl.x, cli.x, st.x]) { x.textAlign = 'center'; x.textBaseline = 'middle'; }
  const faces = () => { face(fx, 600, 200, 198, { max: 10, step: 1, small: .25, red: 9, label: '×1000 rpm' }); face(fx, 200, 200, 198, { max: 360, step: 60, small: 20, label: 'km/h', size: .19 }); fx.save(); face(fx, 1000, 200, 198, { max: -1, step: 2, small: 2 }); fx.restore();
    [['BOOST', 2, 1, .5], ['OIL °C', 150, 50, 25], ['VOLT', 16, 8, 2], ['WATER', 120, 60, 20], ['FUEL', 6, 3, 1]].forEach(([t, max, step, small], k) => face(sx, 100 + k * 200, 100, 97, { max, step, small, label: t, size: .30 })); };
  faces(); document.fonts?.ready.then(faces);
  cockpit.face = G => {
    const x = cl.x, sw = A1 - A0; x.drawImage(fc, 0, 0); const kmh = G.v * 3.6;
    needle(x, 600, 200, 198, A0 + sw * Math.min(1, G.rpm / 10000)); cap(x, 600, 200, 62); text(x, G.v < 1 && G.thr < .1 ? 'N' : G.gear, 600, 205, 92, '#efe6ff', 700);
    needle(x, 200, 200, 198, A0 + sw * Math.min(1, kmh / 360)); cap(x, 200, 200, 66); text(x, Math.round(kmh), 200, 205, 72, '#efe6ff', 700);
    const R = G.race, cx = 1000, left = R ? Math.max(0, R.to - G.s) : 0, k = R ? Math.min(1, 1 - left / R.len) : G.combo ? Math.max(0, G.comboT / 5.5) : 0; x.beginPath(); x.arc(cx, 200, 172, 0, TAU); x.lineWidth = 20; x.strokeStyle = '#8f7cc0'; x.stroke(); if (k > 0) { x.beginPath(); x.arc(cx, 200, 172, -Math.PI / 2, -Math.PI / 2 + TAU * k); x.strokeStyle = '#ff3b14'; x.stroke(); }
    if (R) { text(x, 'P' + R.pos, cx, 150, 128, INK, 700); text(x, left > 950 ? (left / 1000).toFixed(1) + ' km' : Math.round(left / 10) * 10 + ' m', cx, 242, 58, INK, 700, 270); text(x, 'of ' + R.total, cx, 296, 38, '#4a2f7a'); }
    else { text(x, G.combo > 1 ? '×' + G.combo : 'RUN', cx, 126, 82, '#6a1fd0', 700); text(x, Math.round(G.score).toLocaleString(), cx, 206, 78, INK, 700, 290); text(x, 'best ' + G.best.toLocaleString(), cx, 276, 38, '#4a2f7a', 600, 260); }
    cl.t.needsUpdate = true;
  };
  cockpit.screen = (G, cars) => {
    const x = nav.x; cockpit.map(x, 640, 300, G, cars, .40, 330, 225); x.textBaseline = 'middle'; x.fillStyle = '#1b0d33e6'; x.beginPath(); x.roundRect(14, 12, 612, 58, 14); x.fill(); const nx = AREAS[(areaAt(G.s) + 1) % AREAS.length], left = wrap(nx[0] - G.s); x.textAlign = 'left'; text(x, `${nx[1]}  ${left > 950 ? (left / 1000).toFixed(1) + ' km' : Math.round(left / 50) * 50 + ' m'}`, 34, 42, 38, '#ffffff', 600, 420); x.textAlign = 'right'; text(x, new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }), 606, 42, 36, '#cdb4ff', 600); nav.t.needsUpdate = true;
  };
  let boost = 0, warm = 82, fuel = 3; const bars = new Float32Array(22);
  cockpit.live = (G, k) => {
    const hot = G.rpm > 8450; lamp.material = lampM[hot && k % 8 < 5 ? 0 : 1]; boost += ((G.thr > .1 ? .25 + 1.45 * G.thr * Math.min(1, G.rpm / 6500) : .12) - boost) * .10; warm += (82 + Math.min(1, G.rpm / 9000) * 26 - warm) * .002; fuel += (2.6 + boost - fuel) * .2;
    if (k % 4 === 2) { const x = cli.x; x.drawImage(sc, 0, 0); [boost / 2, warm / 150, (13.6 + .4 * Math.min(1, G.rpm / 3000)) / 16, (warm - 2) / 120, fuel / 6].forEach((v, i) => { needle(x, 100 + i * 200, 100, 97, A0 + (A1 - A0) * Math.min(1, Math.max(0, v)), .05); cap(x, 100 + i * 200, 100, 15); }); cli.t.needsUpdate = true; }
    if (k % 4 === 0) { const x = st.x, t = k / 60, beat = Math.pow(1 - t * 2.1 % 1, 3); x.fillStyle = '#0a0414'; x.fillRect(0, 0, 640, 128); for (let i = 0; i < 22; i++) { const v = Math.min(1, .16 + (i < 6 ? .75 * beat : 0) + .55 * Math.abs(Math.sin(t * (2.1 + i * .37) + i * 1.7)) * (1 - i / 34)); bars[i] = Math.max(v, bars[i] - .09); const n = Math.round(bars[i] * 9); for (let q = 0; q < 9; q++) { x.fillStyle = q < n ? (q > 7 ? '#ff4ad0' : q > 4 ? '#c65cff' : '#7a3cff') : '#1c0d33'; x.fillRect(206 + i * 19, 112 - q * 12, 15, 9); } } x.textAlign = 'left'; text(x, 'NIGHT', 18, 38, 40, '#d9c2ff', 700); text(x, 'DRIVE FM', 18, 80, 36, PUR, 700, 170); x.textAlign = 'center'; st.t.needsUpdate = true; }
  };

  // ---------- steering wheel: round suede rim, three drilled spokes, the hub set well back. Local -z faces the driver ----------
  const piv = new THREE.Group(), spin = new THREE.Group(), Y = new Trim(), R = .1655, DISH = .056; piv.position.set(EX, .776, .150); piv.rotation.x = .32; piv.add(spin); bodyG.add(piv);
  const rim = (a, r = R) => [Math.cos(a) * r, Math.sin(a) * r, 0], UZ = { up: [0, 0, 1] };
  Y.sweep('suede', Array.from({ length: 20 }, (_, k) => rim(k / 20 * TAU)), .0150, .0156, { one: 1, n: 110, k: 20, loop: true, ...UZ });
  Y.sheet('blue', 10, 20, (i, j) => { const a = Math.PI / 2 - .070 + i * .140, q = j * TAU, r = .0154, u = Math.cos(q) * r; return [Math.cos(a) * (R + u), Math.sin(a) * (R + u), Math.sin(q) * r * 1.04]; }, 1);
  Y.seam('thread', t => { const a = t * TAU, p = rim(a, R - .0118); return [p[0], p[1], -.0100]; }, one);
  for (const a of [.10, Math.PI - .10, -Math.PI / 2]) {           // drilled spokes: flat plate from the hub up to the rim
    const s = new THREE.Shape(); s.moveTo(.020, -.024); s.lineTo(.060, -.0165); s.lineTo(.125, -.0150); s.lineTo(.160, -.0215); s.lineTo(.160, .0215); s.lineTo(.125, .0150); s.lineTo(.060, .0165); s.lineTo(.020, .024); s.closePath(); for (const [x, r] of [[.066, .0095], [.092, .0085], [.116, .0075]]) s.holes.push(new THREE.Path().absarc(x, 0, r, 0, TAU, true));
    const g = new THREE.ExtrudeGeometry(s, { depth: .0032, bevelEnabled: true, bevelThickness: .0006, bevelSize: .0006, bevelSegments: 1, curveSegments: 20 }), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + DISH * (1 - Math.min(1, Math.max(0, (p.getX(i) - .020) / .138)))); g.computeVertexNormals(); g.rotateZ(a); Y.add('metal', g, 1); }
  Y.add('satin', new THREE.CylinderGeometry(.040, .046, .040, 40).rotateX(Math.PI / 2).translate(0, 0, DISH + .024), 1); Y.add('gloss', lathe([[0, -.0060], [.022, -.0050], [.0285, -.0010], [.0300, .006], [.0300, .016]].map(([r, z]) => [r, -z]), 44).translate(0, 0, DISH - .014), 1); Y.add('metal', new THREE.TorusGeometry(.0318, .0022, 8, 44).translate(0, 0, DISH - .004), 1);
  for (let k = 0; k < 6; k++) Y.add('gloss', new THREE.CylinderGeometry(.0028, .0028, .003, 10).rotateX(Math.PI / 2).translate(Math.cos(k * TAU / 6 + .52) * .0385, Math.sin(k * TAU / 6 + .52) * .0385, DISH - .001), 1);
  const horn = legend(.052, .052, 256, (x, w, h) => { x.strokeStyle = PUR; x.lineWidth = 8; x.beginPath(); x.arc(w / 2, h / 2, 108, 0, 7); x.stroke(); text(x, '350Z', w / 2, h / 2 + 4, 84, '#f3ecff', 700); }, .85); horn.position.z = DISH - .0212; spin.add(horn);
  Y.build(S, spin); nearest(spin); return { cockpit, piv, spin };
}
