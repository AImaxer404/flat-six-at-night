// NIRMAL R10: a front-engined V10 fastback modelled entirely in code. No model file: every panel is lofted from the lines below.
// Car space: x = left, y = up, z = forward, metres. Only the left half is described; the right half is its mirror image.
import * as THREE from 'three';
import { carMat, makePlate } from './cars.js';
import { r10Cabin } from './cabin_r10.js';
import { doorMirror } from './mirrors.js';
import { spl, uAt, Mesher } from './loft.js';
import { Trim } from './trim.js';

const FA = 1.42, RA = -1.38, RF = .345, RR = .358, AF = .392, AR = .408;   // axles, wheel radii, arch radii
// Body lines from the bonnet centre down to the sill. Each has the same 11 stations, nose to tail: [z, x, y]
const Z = [2.30, 2.15, 1.86, 1.42, .95, .45, -.05, -.60, -1.38, -1.90, -2.22], ln = (x, y, z = Z) => z.map((q, i) => [q, x[i], y[i]]);
const LINES = [
  ln([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], [.60, .655, .70, .755, .815, .872, .90, .91, .925, .935, .95]),
  ln([.20, .235, .27, .30, .325, .36, .42, .45, .46, .46, .46], [.603, .665, .718, .782, .842, .885, .905, .912, .925, .935, .95], [2.295, 2.145, 1.86, 1.42, .95, .45, -.05, -.60, -1.38, -1.90, -2.22]),
  ln([.45, .49, .515, .535, .555, .60, .65, .67, .65, .63, .63], [.595, .65, .695, .748, .80, .85, .872, .885, .915, .93, .945], [2.26, 2.12, 1.84, 1.42, .95, .45, -.05, -.60, -1.38, -1.90, -2.215]),
  ln([.65, .73, .785, .815, .80, .79, .80, .83, .85, .84, .81], [.575, .645, .745, .828, .815, .81, .832, .868, .965, .965, .945], [2.19, 2.07, 1.81, 1.42, .95, .45, -.05, -.60, -1.38, -1.90, -2.20]),
  ln([.785, .86, .92, .952, .895, .872, .872, .912, .988, .968, .925], [.53, .585, .665, .725, .70, .705, .73, .77, .825, .84, .845], [2.07, 1.98, 1.77, 1.42, .95, .45, -.05, -.60, -1.38, -1.90, -2.17]),
  ln([.845, .91, .968, .992, .918, .882, .882, .925, 1.0, .985, .95], [.42, .44, .48, .51, .50, .525, .545, .565, .60, .64, .67], [1.99, 1.92, 1.75, 1.42, .95, .45, -.05, -.60, -1.38, -1.90, -2.15]),
  ln([.86, .92, .97, .988, .945, .925, .922, .945, .99, .965, .925], [.24, .24, .245, .255, .245, .235, .23, .235, .28, .37, .44], [1.97, 1.90, 1.74, 1.42, .95, .45, -.05, -.60, -1.38, -1.90, -2.13]),
  ln([.845, .905, .955, .97, .945, .93, .925, .938, .955, .91, .87], [.11, .11, .11, .11, .11, .11, .11, .11, .13, .21, .30], [1.97, 1.90, 1.74, 1.42, .95, .45, -.05, -.60, -1.38, -1.88, -2.10]),
];
// Cabin lines from the roof centre down to the glass base: a set-back glasshouse that runs into the tail
const CZ = [.68, .47, .23, -.03, -.30, -.60, -.92, -1.26, -1.58, -1.86, -2.06];
const CAB = [
  ln([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], [.868, .995, 1.128, 1.225, 1.265, 1.262, 1.226, 1.162, 1.084, 1.003, .945], CZ),
  ln([.27, .325, .365, .388, .392, .382, .36, .33, .30, .27, .24], [.862, .985, 1.117, 1.214, 1.253, 1.250, 1.213, 1.149, 1.071, .992, .936], CZ),
  ln([.52, .555, .578, .588, .588, .576, .552, .512, .462, .405, .35], [.846, .945, 1.062, 1.148, 1.185, 1.183, 1.150, 1.092, 1.020, .955, .915], CZ),
  ln([.64, .672, .692, .704, .706, .696, .672, .628, .568, .498, .43], [.825, .885, .955, 1.005, 1.027, 1.032, 1.022, .990, .950, .918, .895], CZ),
  ln([.72, .755, .778, .792, .797, .788, .760, .708, .640, .560, .48], [.77, .775, .785, .80, .815, .83, .84, .85, .86, .865, .865], CZ),
];
// the same surface as loft.js surf(), without the garbage: these cars ask for a few hundred thousand points
export const fast = L => {
  const n = L.length, m = L[0].length, D = new Float64Array(n * m * 3); L.forEach((l, a) => l.forEach((p, b) => p.forEach((q, c) => { D[(a * m + b) * 3 + c] = q; })));
  const h = (a, b, c, d, t) => { const u = t * t, w = u * t; return (2 * w - 3 * u + 1) * b + (w - 2 * u + t) * (c - a) / 2 + (3 * u - 2 * w) * c + (w - u) * (d - b) / 2; };
  const line = (k, u, c) => { const i = Math.min(m - 2, Math.max(0, Math.floor(u))), o = k * m, p = D[(o + i) * 3 + c], q = D[(o + i + 1) * 3 + c]; return h(i ? D[(o + i - 1) * 3 + c] : 2 * p - q, p, q, i < m - 2 ? D[(o + i + 2) * 3 + c] : 2 * q - p, u - i); };
  return (u, v) => { const j = Math.min(n - 2, Math.max(0, Math.floor(v))), out = [0, 0, 0]; for (let c = 0; c < 3; c++) { const p = line(j, u, c), q = line(j + 1, u, c); out[c] = h(j ? line(j - 1, u, c) : 2 * p - q, p, q, j < n - 2 ? line(j + 2, u, c) : 2 * q - p, v - j); } return out; };
};
const body = fast(LINES), roof = fast(CAB);
// body side: how far out the skin is at a given height and length
const sideAt = (z, y) => { let a = 2.4, b = 7; const u = uAt(body, 4, z); for (let i = 0; i < 22; i++) { const m = (a + b) / 2; body(u, m)[2] > y ? a = m : b = m; } return body(u, (a + b) / 2); };   // the lines share their stations between the axles, so one u serves all of them
const arch = q => { for (const [z, r] of [[FA, AF], [RA, AR]]) { const a = q[0] - z, b = q[2] - RF, d = Math.hypot(a, b); if (d < r && q[1] > .6) { const k = r / Math.max(d, 1e-4); return [z + a * k, q[1], RF + b * k]; } } return null; };
// opening in the bodywork under the glasshouse
const HB = [[.62, .40], [.47, .66], [.23, .70], [-.03, .72], [-.30, .725], [-.60, .715], [-.95, .68]];
const inHole = z => { for (let i = 0; i < HB.length - 1; i++) if (z <= HB[i][0] && z >= HB[i + 1][0]) { const t = (HB[i][0] - z) / (HB[i][0] - HB[i + 1][0]); return HB[i][1] + (HB[i + 1][1] - HB[i][1]) * t; } return 0; };
const hole = q => q[2] > .5 && q[1] < inHole(q[0]) ? q : null;

export function buildCoupe() {
  const C = (r, g, b) => ({ value: new THREE.Color(r, g, b) }), brake = C(.1, .002, .001), run = C(.16, .003, .001), lamp = C(6, 6.3, 7), sig = C(3, .03, .06), paint = new THREE.Color(.62, .085, .004);
  const M = { paint: carMat({ color: [1, 1, 1], rough: .32, metal: .14, coat: 1 }), carbon: carMat({ color: [.012, .012, .0135], rough: .3, metal: .3, coat: .8 }), matt: carMat({ color: [.007, .007, .008], rough: .75 }), glass: carMat({ color: [.006, .006, .008], rough: .03, alpha: .72 }), gloss: carMat({ color: [.004, .004, .005], rough: .05, coat: 1 }), mir: carMat({ color: [.55, .57, .60], rough: .02, metal: 1 }),
    metal: carMat({ color: [.34, .33, .32], rough: .22, metal: 1 }), rim: carMat({ color: [.075, .068, .058], rough: .28, metal: .95, coat: .5 }), tyre: carMat({ color: [.012, .012, .012], rough: .85 }), disc: carMat({ color: [.20, .20, .20], rough: .35, metal: 1 }), caliper: carMat({ color: [.42, .008, .008], rough: .3, coat: .7 }),
    lamp: carMat({ color: [.5, .5, .5], emis: lamp }), tail: carMat({ color: [.1, .004, .004], emis: sig }), brake: carMat({ color: [.08, .004, .004], rough: .2, emis: brake, coat: 1 }), hide: carMat({ color: [.19, .17, .14], rough: .65 }), dark: carMat({ color: [.03, .03, .033], rough: .7 }), strip: carMat({ color: [.1, .06, .02], emis: C(1.5, .62, .10) }) };
  M.paint.uniforms.uColor.value = paint;
  const car = new THREE.Group(), bodyG = new THREE.Group(), wheels = {}, W = new Trim(); car.add(bodyG);

  // ---------- outer skin ----------
  const skin = (m, v0, v1, nv) => W.grid(m, 230, nv, (i, j) => body(i * 10, v0 + (v1 - v0) * j), { cut: q => arch(q) || hole(q) });
  skin('paint', 0, 4, 34); skin('paint', 4, 5, 12); skin('paint', 5, 6, 12); skin('carbon', 6, 7, 5);
  // wide-body flares: a black band standing proud of the skin around each wheel opening
  for (const [z, r, a0, a1, d] of [[FA, AF, -.30, 3.36, .024], [RA, AR, -.22, 3.44, .026]]) {
    const ring = (a, q, h) => { const Y = Math.max(.125, RF + Math.sin(a) * q), zz = z + Math.cos(a) * q, p = sideAt(zz, Math.min(Y, .80)); return [zz, p[1] + h, Y]; };
    const S = [[-.004, -.09], [-.004, d], [.012, d + .006], [.046, d - .004], [.062, -.004]];
    W.grid('carbon', 64, 20, (i, j) => { const s = spl(S, j * 4), a = a0 + (a1 - a0) * i; return ring(a, r + s[0], s[1]); });
  }

  // ---------- nose ----------
  const F = (v, j) => { const e = body(0, v), k = 1 - Math.pow(v / 5, 5); return [e[0] + (.055 * Math.sin(Math.PI * Math.min(1, j * 1.05)) - .035 * j) * k - .02 * j * (1 - k), e[1] + .012 * j * (1 - k), e[2] + (.125 - e[2]) * j]; };
  const VM = 3.35, top = v => .20 + .26 * Math.max(0, v / VM - .42) / .58, bot = v => .87 - .05 * Math.pow(v / VM, 6);
  W.grid('paint', 40, 5, (i, j) => F(i * VM, top(i * VM) * j)); W.grid('paint', 40, 5, (i, j) => F(i * VM, bot(i * VM) + (1 - bot(i * VM)) * j)); W.grid('paint', 18, 26, (i, j) => F(VM + (5 - VM) * i, j));
  W.grid('carbon', 40, 3, (i, j) => { const p = F(i * VM, top(i * VM)); return [p[0] - j * .16, p[1], p[2] - j * .01]; }); W.grid('carbon', 40, 3, (i, j) => { const p = F(i * VM, bot(i * VM)); return [p[0] - j * .16, p[1], p[2] + j * .02]; }); W.grid('carbon', 3, 16, (i, j) => { const p = F(VM, top(VM) + (bot(VM) - top(VM)) * j); return [p[0] - i * .14, p[1] - i * .03, p[2]]; });
  W.grid('matt', 30, 8, (i, j) => { const v = i * VM, p = F(v, top(v) + (bot(v) - top(v)) * j); return [p[0] - .13, p[1], p[2]]; });
  // grille: three thin blades that sweep up towards the corners
  for (const [k, w] of [[.30, .011], [.54, .011], [.78, .011]]) W.grid('metal', 36, 6, (i, j) => { const v = i * (VM - .06), p = F(v, top(v) + (bot(v) - top(v)) * (k - .10 * i * i)), a = j * Math.PI * 2; return [p[0] - .045 + Math.sin(a) * .016, p[1], p[2] + Math.cos(a) * w * .5]; });
  // corner ducts, splitter and dive planes
  W.grid('matt', 12, 12, (i, j) => { const p = F(3.72 + i * (.80 - .25 * j), .34 + j * .46); return [p[0] + .006, p[1] + .005, p[2]]; }); W.grid('paint', 10, 3, (i, j) => { const p = F(3.74 + i * .66, .555 + j * .035 - i * .05); return [p[0] + .018, p[1] + .012, p[2]]; });
  const lip = (v, o) => { const e = body(0, v); return [e[0] + o * (1 - .5 * Math.pow(v / 7, 3)), e[1] * (1 + o * .25) + (v > 6 ? .012 : 0), .118]; };
  W.grid('carbon', 44, 3, (i, j) => { const p = lip(i * 7, .085); return [p[0] - j * .62, p[1], p[2]]; }); W.grid('carbon', 44, 2, (i, j) => { const p = lip(i * 7, .085); return [p[0], p[1], p[2] - j * .02]; }); W.grid('carbon', 44, 3, (i, j) => { const p = lip(i * 7, .085); return [p[0] - j * .62, p[1], p[2] - .02]; });

  // headlights: a slim dark slot wrapping round the corner with two stacked blades of light
  W.patch('gloss', body, [[2.165, 2.78], [2.02, 3.02], [1.84, 3.16], [1.66, 3.30]], [[2.115, 3.62], [1.98, 3.82], [1.82, 3.74], [1.66, 3.40]], .004, 40, 10);
  W.patch('lamp', body, [[2.155, 2.90], [2.01, 3.10], [1.84, 3.22], [1.70, 3.30]], [[2.146, 3.00], [2.002, 3.19], [1.834, 3.28], [1.70, 3.325]], .010, 36, 2);
  W.patch('lamp', body, [[2.128, 3.34], [2.00, 3.52], [1.88, 3.56]], [[2.120, 3.44], [1.993, 3.61], [1.878, 3.62]], .010, 26, 2);
  for (const z of [2.10, 2.04]) { const v = 3.27 + (2.10 - z) * 1.6, u = uAt(body, v, z), p = body(u, v); W.add('metal', new THREE.SphereGeometry(.021, 16, 10).translate(p[1], p[2] - .003, p[0])); W.add('lamp', new THREE.SphereGeometry(.009, 10, 8).translate(p[1] + .004, p[2] + .013, p[0] + .012)); }

  // ---------- bonnet and sides ----------
  W.patch('matt', body, [[1.60, 0], [1.585, .55], [1.52, 1.02]], [[1.20, 0], [1.22, .50], [1.30, .92]], .004, 24, 10);
  for (let k = 0; k < 3; k++) W.patch('paint', body, [[1.52 - k * .105, 0], [1.51 - k * .10, .5], [1.475 - k * .085, .94]], [[1.475 - k * .105, 0], [1.468 - k * .10, .5], [1.445 - k * .085, .90]], .018, 22, 4);
  W.patch('matt', body, [[1.08, 1.62], [.86, 1.72], [.70, 1.86]], [[1.05, 1.92], [.84, 1.98], [.70, 1.94]], .004, 20, 3);
  const cut = (a, w = .006) => W.patch('matt', body, a.map(p => [p[0] + w / 2, p[1]]), a.map(p => [p[0] - w / 2, p[1]]), .0025, 30, 1), run_ = (a, w = .045) => W.patch('matt', body, a.map(p => [p[0], p[1]]), a.map(p => [p[0], p[1] + w]), .0025, 60, 1);
  run_([[1.96, 2.42], [1.6, 2.40], [1.1, 2.36], [.72, 2.30]]); cut([[2.07, 0], [2.06, 1.0], [2.02, 1.9], [1.96, 2.45]], .008);                                        // bonnet shut line
  cut([[.50, 2.95], [.52, 4.0], [.50, 5.0], [.44, 5.9]]); cut([[-.78, 3.0], [-.70, 3.8], [-.58, 4.7], [-.52, 5.9]]); run_([[.44, 5.88], [0, 5.9], [-.52, 5.88]], .035);
  // gill behind the front wheel with two blades, and a scoop ahead of the rear one
  W.patch('matt', body, [[.93, 4.15], [.78, 4.25], [.62, 4.55]], [[.90, 5.80], [.80, 5.70], [.66, 5.30]], .004, 22, 14); for (const v of [4.62, 5.08]) W.patch('paint', body, [[.94, v], [.80, v + .02], [.66, v + .05]], [[.94, v + .14], [.80, v + .13], [.66, v + .09]], .022, 16, 4);
  W.patch('matt', body, [[-.66, 4.42], [-.80, 4.25], [-.94, 4.12]], [[-.66, 4.60], [-.80, 5.10], [-.94, 5.35]], .004, 22, 12); W.patch('paint', body, [[-.70, 4.52], [-.82, 4.56], [-.95, 4.58]], [[-.70, 4.58], [-.82, 4.72], [-.95, 4.80]], .024, 14, 4);
  W.patch('carbon', body, [[-.44, 4.36], [-.58, 4.36]], [[-.44, 4.47], [-.58, 4.47]], .010, 12, 3);              // door handle
  W.grid('carbon', 50, 6, (i, j) => { const z = .93 - i * 1.84, t = Math.sin(Math.PI * i), p = body(uAt(body, 6.6, z), 6.6); const o = spl([[0, 0], [.055, 0], [.06, -.012], [.0, -.02]], j * 3); return [z, p[1] + .004 + o[0] * (.55 + .45 * t), .150 + o[1]]; });    // side blade

  // ---------- cabin ----------
  const R = (m, u0, u1, v0, v1, nu, nv, h = 0) => W.grid(m, nu, nv, (i, j) => { const p = roof(u0 + (u1 - u0) * i, v0 + (v1 - v0) * j); return [p[0], p[1] + h * (p[1] > .05 ? 1 : 0), p[2] + h]; });
  R('glass', 0, 3.05, 0, 2.02, 34, 14); R('paint', 3.05, 6.0, 0, 2.16, 30, 16); R('paint', 0, 3.05, 2.02, 2.16, 34, 2); R('gloss', 6.0, 9.35, 0, 1.75, 34, 14); R('paint', 6.0, 9.35, 1.75, 2.16, 34, 3); R('paint', 9.35, 10, 0, 4, 6, 26);
  R('glass', .62, 5.0, 2.25, 3.55, 40, 8); R('gloss', 5.0, 5.35, 2.25, 3.55, 4, 8); R('gloss', 5.35, 7.35, 2.25, 3.55, 22, 8); R('gloss', 0, 7.35, 2.16, 2.25, 60, 2); R('gloss', 0, .62, 2.25, 3.55, 8, 8); R('gloss', 0, 7.35, 3.55, 4, 60, 4); R('paint', 7.35, 9.35, 2.16, 4, 20, 12);
  R('paint', 6.0, 9.35, 0, .055, 30, 1, .004);                                                       // spine down the rear window
  R('gloss', 3.05, 3.45, 0, 1.98, 5, 12, .0015);
  W.patch('matt', body, [[.77, 0], [.75, 1.0], [.66, 2.0], [.55, 2.6]], [[.585, 0], [.565, 1.0], [.50, 2.0], [.42, 2.6]], .003, 30, 6); for (const q of [[[.02, .884, .664], [.26, .893, .640], [.50, .884, .598]], [[-.56, .862, .650], [-.30, .884, .655], [-.05, .893, .652]]]) { W.sweep('matt', q, .0035, .0065, { one: 1, n: 16, k: 8 }); W.sweep('carbon', [q[0], [q[0][0] + .12, q[0][1] + .012, q[0][2] - .002], [q[1][0], q[1][1] + .008, q[1][2]]], .006, .004, { one: 1, n: 16, k: 8 }); }   // scuttle and wipers
  // mirrors
  W.sweep('gloss', [[.755, .808, .525], [.800, .850, .512], [.860, .886, .496], [.930, .905, .480]], t => .030 - .008 * t, t => .011 - .002 * t, { n: 24, flat: 2.4 }); const looking = doorMirror(W, { at: [.950, .945, .420], yaw: .24, w: .176, h: .104, depth: .125, rise: -.006 });

  // ---------- tail ----------
  const T = (v, j) => { const e = body(10, v), k = 1 - Math.pow(v / 5, 4); return [e[0] - (.075 * Math.sin(Math.PI * Math.pow(j, 1.5) * .72)) * k - .012 * j, e[1], e[2] + (.40 - e[2]) * j]; };
  const L0 = .10, L1 = .37;                                                                          // lamp band
  W.grid('paint', 44, 3, (i, j) => T(i * 5, L0 * j)); W.grid('gloss', 44, 8, (i, j) => { const p = T(i * 4.72, L0 + (L1 - L0) * j); return [p[0] + .035 * Math.sin(j * Math.PI) + .004, p[1] * .995, p[2]]; }); W.grid('paint', 6, 8, (i, j) => T(4.72 + i * .28, L0 + (L1 - L0) * j)); W.grid('paint', 44, 16, (i, j) => T(i * 5, L1 + (1 - L1) * j));
  // the signature: one line across the whole tail that forks into three at each end
  const on = (x, y) => { let a = 0, b = 4.9; for (let i = 0; i < 20; i++) { const m = (a + b) / 2; body(10, m)[1] < x ? a = m : b = m; } const v = (a + b) / 2, e = body(10, v), p = T(v, (e[2] - y) / (e[2] - .40)); return [p[0] - .001, x, y]; };
  const glow = (pts, w) => { W.grid('tail', 40, 6, (i, j) => { const q = spl(pts, i * (pts.length - 1)), p = on(q[0], q[1]), a = j * Math.PI * 2; return [p[0] + .004 - Math.max(0, Math.cos(a)) * .010, p[1], p[2] + Math.sin(a) * w]; }); };
  glow([[0, .800], [.25, .800], [.50, .800]], .0085); glow([[.50, .800], [.60, .806], [.72, .842], [.86, .848]], .0080); glow([[.50, .800], [.66, .800], [.88, .800]], .0075); glow([[.50, .800], [.60, .794], [.72, .760], [.86, .752]], .0080);
  // ducktail
  const D0 = v => { const u = uAt(body, v, -1.93); return body(u, v); }, DT = i => { const v = i * 3.75, a = D0(v), e = body(10, v), k = 1 - .55 * Math.pow(i, 5); return [a, [e[0] - .055 * k, e[1] * 1.0, e[2] + .085 * k], [e[0] + .002, e[1], e[2] - .012]]; };
  W.grid('paint', 40, 14, (i, j) => { const [a, b] = DT(i), t = j, h = t * t * (1.6 - .6 * t); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + .001 + (b[2] - a[2]) * h]; }); W.grid('carbon', 40, 3, (i, j) => { const [, b] = DT(i); return [b[0] - .004 * Math.sin(j * Math.PI), b[1], b[2] - j * .014]; }); W.grid('carbon', 40, 6, (i, j) => { const [, b, c] = DT(i); return [b[0] + (c[0] - b[0]) * j, b[1], b[2] - .014 + (c[2] - b[2] + .014) * j]; });
  W.grid('paint', 1, 14, (i, j) => { const [a, b] = DT(1), h = j * j * (1.6 - .6 * j), p = body(uAt(body, 3.75, a[0] + (b[0] - a[0]) * j), 3.75); return [a[0] + (b[0] - a[0]) * j, a[1] + (b[1] - a[1]) * j, i ? p[2] - .004 : a[2] + .001 + (b[2] - a[2]) * h]; });
  W.bar('brake', [-2.279, 0, 1.0], [-2.276, .24, .999], .010, .008);
  // bumper outlets, diffuser and four pipes in a row
  W.grid('matt', 10, 12, (i, j) => { const x = .66 + i * (.22 - .06 * j), y = .60 - j * .15, p = on(x, y); return [p[0] - .005, p[1], p[2]]; }); for (const y of [.565, .525, .485]) W.grid('carbon', 10, 3, (i, j) => { const p = on(.667 + i * .145, y + j * .008); return [p[0] - .014, p[1], p[2]]; });
  W.grid('carbon', 30, 14, (i, j) => { const e = T(i * 5, 1), y = .40 + (.115 - .40) * Math.pow(j, .75), k = 1 - Math.pow(i, 6); return [e[0] + .012 + j * (.62 - .10 * i), e[1] * (1 - .02 * j), y + (1 - k) * .0]; }); W.grid('matt', 24, 3, (i, j) => { const e = T(i * 5, 1); return [e[0] + .002 + j * .012, e[1], .402 - j * .012]; });
  W.grid('gloss', 24, 6, (i, j) => { const a = i * Math.PI / 2, x = i * .345; return [-2.235 + .02 * j, x, .372 - j * .135 - Math.pow(i, 8) * .0]; });
  for (const x of [.095, .255]) { W.add('metal', new THREE.LatheGeometry([[.044, 0], [.056, 0], [.060, -.010], [.060, -.17], [.048, -.17], [.044, -.02]].map(p => new THREE.Vector2(...p)), 36).rotateX(-Math.PI / 2).translate(x, .305, -2.315)); W.add('matt', new THREE.CircleGeometry(.047, 28).rotateY(Math.PI).translate(x, .305, -2.245)); }
  for (const x of [.42, .56, .70]) W.slab('carbon', [[-2.235, x, .33], [-2.255, x, .20], [-2.10, x, .125], [-1.62, x, .115], [-1.62, x, .16]], [0, .010, 0]);
  // wheel wells and floor
  for (const [z, r] of [[FA, AF], [RA, AR]]) { W.add('matt', new THREE.CylinderGeometry(r + .004, r + .004, .40, 48, 1, true).rotateZ(Math.PI / 2).translate(.745, RF, z)); W.add('matt', new THREE.CircleGeometry(r, 40).rotateY(Math.PI / 2).translate(.55, RF, z)); }
  W.grid('matt', 2, 2, (i, j) => [1.95 - j * 3.6, i * .93, .118]);

  const { cockpit, piv, spin } = r10Cabin(car, bodyG, inHole, roof); cockpit.glass(looking);

  W.build(M, bodyG);

  // ---------- wheels ----------
  for (const [k, x, z, r, w] of [['LF', .835, FA, RF, .27], ['RF', -.835, FA, RF, .27], ['LB', .825, RA, RR, .335], ['RB', -.825, RA, RR, .335]]) {
    const s = Math.sign(x), p = new THREE.Group(), sp = new THREE.Group(), A = new Mesher(), B = new Mesher(), h = w / 2, ri = r * .735, V = q => new THREE.Vector2(q[0], q[1]), dish = z > 0 ? .050 : .095; p.position.set(x, r, z); p.add(sp);
    const out = g => g.rotateZ(-Math.PI / 2 * s);
    A.put('tyre', out(new THREE.LatheGeometry([[ri, -h + .02], [ri + .012, -h], [r - .035, -h - .004], [r - .008, -h + .022], [r, -h + .05], [r, h - .05], [r - .008, h - .022], [r - .035, h + .004], [ri + .012, h], [ri, h - .02]].map(V), 64)));
    A.put('metal', out(new THREE.LatheGeometry([[ri - .016, h - dish], [ri - .012, h - .020], [ri + .004, h - .010], [ri + .006, h - .002]].map(V), 64))); A.put('rim', out(new THREE.LatheGeometry([[ri, -h + .02], [ri - .014, -h + .03], [ri - .028, 0], [ri - .016, h - dish]].map(V), 64)));
    // six forked spokes, each a tapered solid that narrows and dips towards the hub
    for (let i = 0; i < 6; i++) for (const d of [-1, 1]) {
      const q = [], a = i / 6 * Math.PI * 2, X = (t, e, f) => { const rr = .045 + (ri - .017 - .045) * t, an = a + d * (.02 + .235 * Math.pow(t, 1.6)) + e * (.020 / rr) * (1 - .30 * t), y = h - dish - .030 * (1 - t) * (1 - t) - (f ? .026 : 0) - Math.abs(e) * .004; return [y * s, Math.cos(an) * rr, Math.sin(an) * rr]; }, n = 8;
      const quad = (A1, B1, C1, D1) => { for (const v of [A1, B1, C1, A1, C1, D1]) q.push(...v); };
      for (let m = 0; m < n; m++) { const t = m / n, u = (m + 1) / n; quad(X(t, -1), X(u, -1), X(u, 0), X(t, 0)); quad(X(t, 0), X(u, 0), X(u, 1), X(t, 1)); quad(X(t, -1), X(t, -1, 1), X(u, -1, 1), X(u, -1)); quad(X(t, 1), X(u, 1), X(u, 1, 1), X(t, 1, 1)); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); g.computeVertexNormals(); A.put('rim', g);
    }
    A.put('rim', out(new THREE.CylinderGeometry(.050, .064, .05, 30).translate(0, h - dish - .040, 0))); A.put('metal', out(new THREE.CylinderGeometry(.026, .030, .018, 24).translate(0, h - dish - .008, 0)));
    B.put('disc', out(new THREE.LatheGeometry([[.10, .012], [ri * .82, .012], [ri * .82, -.012], [.10, -.012]].map(V), 48)).translate(-.03 * s, 0, 0));
    B.put('caliper', new THREE.TorusGeometry(ri * .72, .032, 8, 14, .95).rotateZ(z > 0 ? 2.6 : -.45).rotateY(Math.PI / 2).scale(1.3, 1, 1).translate(-.02 * s, 0, 0)); A.build(M, sp); B.build(M, p); car.add(p); wheels[k] = { piv: p, spin: sp, r };
  }
  const pz = on(0, .555)[0], plate = makePlate(.40, .088); plate.position.set(0, .555, pz - .012); plate.rotation.y = Math.PI; bodyG.add(plate); { const f = new Mesher(); f.slab('matt', [[pz - .009, 0, .604], [pz - .009, .206, .604], [pz - .009, .206, .506], [pz - .009, 0, .506]], [.02, 0, 0]); f.build(M, bodyG); }

  // ---------- coarse wire cage for the garage hologram ----------
  const cage = [], seg = (a, b) => { for (const s of [1, -1]) cage.push(a[1] * s, a[2], a[0], b[1] * s, b[2], b[0]); };
  const net = (S, us, vs, skip) => { for (let j = 0; j < vs.length; j++) for (let i = 0; i < us.length; i++) { const p = S(us[i], vs[j]); if (skip && skip(p)) continue; for (const [a, b] of [[1, 0], [0, 1], (i + j) % 2 ? [1, 1] : [-1, 1]]) if (us[i + a] !== undefined && vs[j + b] !== undefined) { const q = S(us[i + a], vs[j + b]); if (!(skip && skip(q))) seg(p, q); } } };
  const span = (a, b, d) => Array.from({ length: Math.round((b - a) / d) + 1 }, (_, i) => a + i * d);
  net(body, span(0, 10, .32), span(0, 7, .7), q => arch(q) || hole(q)); net(roof, span(0, 10, .4), span(0, 4, .8)); net(T, span(0, 5, .5), span(0, 1, .25)); net(F, span(0, 5, .5), span(0, 1, .25));
  for (const [z, r] of [[FA, RF], [RA, RR]]) for (let i = 0; i < 24; i++) { const Q = (k, q) => [z + Math.cos(k / 24 * 6.2832) * q, .97, r + Math.sin(k / 24 * 6.2832) * q]; seg(Q(i, r), Q(i + 1, r)); seg(Q(i, r * .74), Q(i + 1, r * .74)); if (i % 4 === 0) { seg(Q(i, .05), Q(i + 1, r * .74)); seg(Q(i, .05), Q(i - 1, r * .74)); } }

  const g = new THREE.Group(); car.rotation.y = Math.PI; g.add(car);
  return { group: g, cage, cockpit, steer: { piv, spin, tilt: .32 }, panes: [M.glass], car, body: bodyG, wheels, brake, run, sig, lamp, plate, paint, bounds: new THREE.Box3().setFromObject(bodyG), eye: { x: .34, y: 1.015, z: -.285, yaw: .025, pitch: -.135 }, flame: [0, .305, 2.36] };
}
