// Shared shell for the two long-bonnet V8 cars (vision.js, chevelle.js). Each car brings its own body lines, nose, tail and wheels;
// this file lofts the skin, cuts the wheel openings and the cabin, and fits the cockpit.
// Car space: x = left, y = up, z = forward, metres. Points are [z, x, y]; only the left half is described.
import * as THREE from 'three';
import { carMat, makePlate } from './cars.js';
import { CAR_VERT } from './shaders.js';
import { r10Cabin } from './cabin_r10.js';
import { doorMirror } from './mirrors.js';
import { spl, uAt, Mesher } from './loft.js';
import { fast } from './coupe.js';
import { Trim, FONT } from './trim.js';

// a material that also knows where on the car it is (vO). head: extra GLSL, rows: [text, replacement]
export function own(o, head, rows) {
  const m = carMat(o); m.vertexShader = CAR_VERT.replace('void main(){', 'varying vec3 vO; void main(){ vO=position;'); let f = m.fragmentShader;
  for (const [a, b] of rows) { if (!f.includes(a)) throw new Error('gran: shader text not found: ' + a); f = f.replace(a, b); }
  m.fragmentShader = f.replace('void main(){', `varying vec3 vO; ${head}\nvoid main(){`); return m;
}
export const BASE = 'vec4 b=vec4(uColor,uAlpha);';
// tail lamps that never go fully dark: the light line is what you see of these cars at night
export const tailLamp = emis => own({ color: [.12, .004, .004], rough: .2, coat: 1, emis }, '', [['c+=uEmis;', 'c+=max(uEmis,vec3(1.5,.025,.018));']]);
export const twill = 'float twill(vec2 p){ vec2 q=p/.0075, i=floor(q); float k=mod(i.x+i.y,4.); vec2 f=fract(q); float w=k<2.?.55+.45*sin(3.1416*f.x):.30+.30*sin(3.1416*f.y), e=max(fwidth(q.x),fwidth(q.y)); return mix(w,.60,smoothstep(.35,1.1,e)); }';
export const picture = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.textAlign = 'center'; x.textBaseline = 'middle'; draw(x, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
export const V2 = q => new THREE.Vector2(q[0], q[1]);
// lathe round the wheel axis: points are [radius, distance out from the middle of the wheel]
export const turn = (p, s = 72) => new THREE.LatheGeometry(p.map(V2), s).rotateZ(-Math.PI / 2);
// a badge on a flat plate, facing +z
export const badge = (w, h, px, draw, o = {}) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), carMat({ map: picture(px, Math.round(px * h / w), draw), rough: .35, coat: .6, ...o }));
export { FONT };

export function shell({ LINES, CAB, FA, RA, RF, RR, AF, AR, back = .40, bend = .075, round = 1, tuck = [-.02, .012] }) {
  const body = fast(LINES), roof = fast(CAB), W = new Trim(), car = new THREE.Group(), bodyG = new THREE.Group(), wheels = {}; car.add(bodyG);
  const sideAt = (z, y) => { let a = 2.4, b = 7; const u = uAt(body, 4, z); for (let i = 0; i < 22; i++) { const m = (a + b) / 2; body(u, m)[2] > y ? a = m : b = m; } return body(u, (a + b) / 2); };
  const holes = [[FA, AF, RF], [RA, AR, RR]], arch = q => { for (const [z, r, c] of holes) { const a = q[0] - z, b = q[2] - c, d = Math.hypot(a, b); if (d < r && q[1] > .6) { const k = r / Math.max(d, 1e-4); return [z + a * k, q[1], c + b * k]; } } return null; };
  const HB = [[.62, .40], [.47, .66], [.23, .70], [-.03, .72], [-.30, .725], [-.60, .715], [-.95, .68]];
  const inHole = z => { for (let i = 0; i < HB.length - 1; i++) if (z <= HB[i][0] && z >= HB[i + 1][0]) { const t = (HB[i][0] - z) / (HB[i][0] - HB[i + 1][0]); return HB[i][1] + (HB[i + 1][1] - HB[i][1]) * t; } return 0; }, hole = q => q[2] > .5 && q[1] < inHole(q[0]) ? q : null;
  const skin = (m, v0, v1, nv) => W.grid(m, 230, nv, (i, j) => body(i * 10, v0 + (v1 - v0) * j), { cut: q => arch(q) || hole(q) });
  // rolled lip standing a little proud of the skin round each wheel opening
  const lips = (m, d = .010, low = 7) => { for (const [z, r, c] of holes) { const S = [[-.004, -.10], [-.004, d * .6], [.008, d], [.030, d * .55], [.052, -.003]];
    W.grid(m, 72, 18, (i, j) => { const s = spl(S, j * 4), a = -.30 + 3.74 * i, q = r + s[0], zz = z + Math.cos(a) * q, y = Math.max(body(uAt(body, low, zz), low)[2] + .006, c + Math.sin(a) * q), p = sideAt(zz, Math.min(y, .80)); return [zz, p[1] + s[1], y]; }); } };
  // F: the front face below the leading edge. T: the rear face below the deck. j runs down
  const F = (v, j) => { const e = body(0, v), k = 1 - Math.pow(v / 5, 5); return [e[0] + (.055 * Math.sin(Math.PI * Math.pow(Math.min(1, j * 1.05), round)) - .035 * j) * k + tuck[0] * j * (1 - k), e[1] + tuck[1] * j * (1 - k), e[2] + (.125 - e[2]) * j]; };
  const T = (v, j) => { const e = body(10, v), k = 1 - Math.pow(v / 5, 4); return [e[0] - bend * Math.sin(Math.PI * Math.pow(j, 1.5) * .72) * k - .012 * j, e[1], e[2] + (back - e[2]) * j]; };
  const onT = (x, y) => { let a = 0, b = 4.95; for (let i = 0; i < 20; i++) { const m = (a + b) / 2; body(10, m)[1] < x ? a = m : b = m; } const v = (a + b) / 2, e = body(10, v), p = T(v, (e[2] - y) / (e[2] - back)); return [p[0] - .001, x, y]; };
  const onF = (x, y) => { let a = 0, b = 4.95; for (let i = 0; i < 20; i++) { const m = (a + b) / 2; body(0, m)[1] < x ? a = m : b = m; } const v = (a + b) / 2, e = body(0, v), p = F(v, (e[2] - y) / (e[2] - .125)); return [p[0] + .001, x, y]; };
  // closes the join between the front face and the flank
  const seam = (m, v0, v1) => W.grid(m, 2, 12, (i, j) => { const p = body(0, v0 + (v1 - v0) * j), e = body(0, 5), q = F(5, Math.min(1, Math.max(0, (e[2] - p[2]) / (e[2] - .125)))); return p.map((a, k) => a + (q[k] - a) * i); });
  const cut = (a, w = .006) => W.patch('matt', body, a.map(p => [p[0] + w / 2, p[1]]), a.map(p => [p[0] - w / 2, p[1]]), .0025, 30, 1), run = (a, w = .045) => W.patch('matt', body, a, a.map(p => [p[0], p[1] + w]), .0025, 60, 1);
  const R = (m, u0, u1, v0, v1, nu, nv, h = 0) => W.grid(m, nu, nv, (i, j) => { const p = roof(u0 + (u1 - u0) * i, v0 + (v1 - v0) * j); return [p[0], p[1] + h * (p[1] > .05 ? 1 : 0), p[2] + h]; });
  const lip = (v, o) => { const e = body(0, v); return [e[0] + o * (1 - .5 * Math.pow(v / 7, 3)), e[1] * (1 + o * .25) + (v > 6 ? .012 : 0), .118]; };
  const splitter = (m, o = .085, edge) => { W.grid(m, 44, 3, (i, j) => { const p = lip(i * 7, o); return [p[0] - j * .62, p[1], p[2]]; }); W.grid(edge || m, 44, 2, (i, j) => { const p = lip(i * 7, o); return [p[0], p[1], p[2] - j * .02]; }); W.grid(m, 44, 3, (i, j) => { const p = lip(i * 7, o); return [p[0] - j * .62, p[1], p[2] - .02]; }); };
  // the greenhouse both cars share: windscreen, side windows, scuttle, wipers and mirrors
  let looking = null;
  const glasshouse = arm => {
    R('glass', 0, 3.05, 0, 2.02, 34, 14); R('paint', 3.05, 6.0, 0, 2.16, 30, 16); R('paint', 0, 3.05, 2.02, 2.16, 34, 2); R('glass', .62, 5.0, 2.25, 3.55, 40, 8); R('gloss', 5.0, 5.35, 2.25, 3.55, 4, 8); R('gloss', 5.35, 7.35, 2.25, 3.55, 22, 8); R('gloss', 0, 7.35, 2.16, 2.25, 60, 2); R('gloss', 0, .62, 2.25, 3.55, 8, 8); R('gloss', 0, 7.35, 3.55, 4, 60, 4); R('paint', 7.35, 10, 2.16, 4, 26, 12);
    W.patch('matt', body, [[.77, 0], [.75, 1.0], [.66, 2.0], [.55, 2.6]], [[.585, 0], [.565, 1.0], [.50, 2.0], [.42, 2.6]], .003, 30, 6);
    for (const q of [[[.02, .884, .664], [.26, .893, .640], [.50, .884, .598]], [[-.56, .862, .650], [-.30, .884, .655], [-.05, .893, .652]]]) { W.sweep('matt', q, .0035, .0065, { one: 1, n: 16, k: 8 }); W.sweep('carbon', [q[0], [q[0][0] + .12, q[0][1] + .012, q[0][2] - .002], [q[1][0], q[1][1] + .008, q[1][2]]], .006, .004, { one: 1, n: 16, k: 8 }); }
    W.sweep(arm.stalk, arm.way, t => arm.wide * (1 - .3 * t), t => (arm.flat ? .010 : arm.wide) * (1 - .2 * t), { n: 24, flat: arm.flat || 2 }); looking = doorMirror(W, arm);
  };
  const wells = () => { for (const [z, r, c] of holes) { W.add('matt', new THREE.CylinderGeometry(r + .004, r + .004, .40, 48, 1, true).rotateZ(Math.PI / 2).translate(.745, c, z)); W.add('matt', new THREE.CircleGeometry(r, 40).rotateY(Math.PI / 2).translate(.55, c, z)); } W.grid('matt', 2, 2, (i, j) => [FA + .5 - j * (FA - RA + .9), i * .93, .118]); };
  // make(half): the turning part of a wheel, outer face to +x
  const roll = (M, make, x, wF, wR, dF = .12, dR = .13) => { for (const [k, sx, z, r, w, d] of [['LF', 1, FA, RF, wF, dF], ['RF', -1, FA, RF, wF, dF], ['LB', 1, RA, RR, wR, dR], ['RB', -1, RA, RR, wR, dR]]) {
    const p = new THREE.Group(), sp = new THREE.Group(), t = make(r, w / 2, z > 0), B = new Mesher(); p.position.set((x - w / 2) * sx, r, z); p.add(sp); if (sx < 0) t.rotation.y = Math.PI; sp.add(t);
    const q = w / 2 - d; B.put('disc', turn([[.09, .013], [r * .56, .013], [r * .56, -.013], [.09, -.013]], 56).translate(q * sx, 0, 0)); B.put('caliper', new THREE.TorusGeometry(r * .50, .032, 10, 18, 1.0).rotateZ(z > 0 ? 2.6 : -.5).rotateY(Math.PI / 2).scale(1.3, 1, 1).translate((q + .004) * sx, 0, 0)); B.build(M, p); car.add(p); wheels[k] = { piv: p, spin: sp, r }; } };
  // coarse wire cage for the garage hologram
  const wire = () => {
    const cage = [], seg = (a, b) => { for (const s of [1, -1]) cage.push(a[1] * s, a[2], a[0], b[1] * s, b[2], b[0]); }, span = (a, b, d) => Array.from({ length: Math.round((b - a) / d) + 1 }, (_, i) => a + i * d);
    const net = (S, us, vs, skip) => { for (let j = 0; j < vs.length; j++) for (let i = 0; i < us.length; i++) { const p = S(us[i], vs[j]); if (skip && skip(p)) continue; for (const [a, b] of [[1, 0], [0, 1], (i + j) % 2 ? [1, 1] : [-1, 1]]) if (us[i + a] !== undefined && vs[j + b] !== undefined) { const q = S(us[i + a], vs[j + b]); if (!(skip && skip(q))) seg(p, q); } } };
    net(body, span(0, 10, .32), span(0, 7, .7), q => arch(q) || hole(q)); net(roof, span(0, 10, .4), span(0, 4, .8)); net(T, span(0, 5, .5), span(0, 1, .25)); net(F, span(0, 5, .5), span(0, 1, .25));
    for (const [z, r] of [[FA, RF], [RA, RR]]) for (let i = 0; i < 24; i++) { const Q = (k, q) => [z + Math.cos(k / 24 * 6.2832) * q, .97, r + Math.sin(k / 24 * 6.2832) * q]; seg(Q(i, r), Q(i + 1, r)); seg(Q(i, r * .78), Q(i + 1, r * .78)); if (i % 4 === 0) { seg(Q(i, .05), Q(i + 1, r * .78)); seg(Q(i, .05), Q(i - 1, r * .78)); } }
    return cage;
  };
  const finish = (M, trim, { plate: [y, z, w = .36], ...rest }) => {
    const { cockpit, piv, spin, ...more } = typeof trim === 'function' ? trim(car, bodyG, inHole, roof) : r10Cabin(car, bodyG, inHole, roof, trim); cockpit.glass(looking); W.build(M, bodyG);
    const plate = makePlate(w, w * .22); plate.position.set(0, y, z); plate.rotation.y = Math.PI; bodyG.add(plate);
    const g = new THREE.Group(); car.rotation.y = Math.PI; g.add(car);
    return { group: g, cage: wire(), cockpit, steer: { piv, spin, tilt: .32 }, panes: [M.glass], car, body: bodyG, wheels, plate, bounds: new THREE.Box3().setFromObject(bodyG), eye: { x: .34, y: 1.015, z: -.285, yaw: .025, pitch: -.135 }, ...more, ...rest };
  };
  return { body, roof, W, bodyG, skin, lips, F, T, onT, onF, cut, run, R, splitter, seam, glasshouse, wells, roll, finish, sideAt };
}
