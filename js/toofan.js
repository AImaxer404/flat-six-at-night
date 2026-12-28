// NIRMAL TOOFAN ("the storm"): an original mid-engined wedge with bolted box arches, side pipes and a slatted back over a four-rotor engine.
// No model file: flat panels are stretched between the body lines below, with a small rounded edge where two panels meet.
// Points are [z, x, y]: z forward, x left, y up, metres. Only the left half is described; the right half is its mirror image.
import * as THREE from 'three';
import { carMat, makePlate } from './cars.js';
import { ln, spl, Mesher } from './loft.js';
import { own, tailLamp, twill, BASE, turn, picture, FONT } from './gran.js';
import { doorMirror } from './mirrors.js';
import { Trim, rbox } from './trim.js';
import { toofanCabin } from './cabin_toofan.js';

const FA = 1.38, RA = -1.27, RF = .345, RR = .370;
const z0 = [2.27, 2.02, 1.72, 1.38, 1.00, .50, -.10, -.60, -1.27, -1.85, -2.24], zs = (f, r) => z0.map((z, i) => i < 3 ? f[i] : i === 10 ? r : z);
const LINES = [      // bonnet centre, bonnet crease, wing edge, belt, rising flank crease, tuck, sill
  ln([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], [.408, .470, .538, .610, .692, .760, .790, .805, .822, .828, .824], z0),
  ln([.36, .38, .40, .42, .46, .52, .56, .57, .56, .54, .54], [.403, .464, .531, .603, .685, .752, .785, .800, .816, .822, .818], zs([2.255, 2.010, 1.716], -2.238)),
  ln([.735, .78, .81, .82, .82, .81, .79, .78, .80, .86, .87], [.386, .440, .498, .560, .628, .680, .715, .745, .790, .806, .802], zs([2.165, 1.960, 1.695], -2.225)),
  ln([.872, .895, .908, .912, .905, .88, .85, .82, .84, .91, .92], [.362, .405, .455, .510, .575, .625, .660, .690, .735, .752, .750], zs([2.045, 1.900, 1.660], -2.212)),
  ln([.898, .918, .930, .934, .922, .897, .865, .835, .86, .925, .932], [.290, .320, .358, .400, .440, .470, .495, .520, .550, .562, .560], zs([2.035, 1.890, 1.655], -2.212)),
  ln([.892, .905, .912, .912, .890, .865, .835, .80, .82, .89, .900], [.200, .205, .210, .215, .220, .225, .230, .240, .270, .330, .370], zs([2.022, 1.880, 1.650], -2.195)),
  ln([.880, .888, .892, .892, .875, .850, .820, .790, .80, .85, .860], [.110, .110, .110, .110, .110, .110, .110, .110, .130, .200, .280], zs([2.005, 1.870, 1.640], -2.180)),
];
const CZ = [.97, .72, .42, .13, .03, -.25, -.50, -.66, -1.35, -2.08], EZ = [.80, .58, .31, .06, -.03, -.27, -.51, -.66, -1.35, -2.08];
const CAB = [        // roof centre, roof edge, foot of the side glass
  ln(CZ.map(() => 0), [.702, .799, .915, 1.022, 1.043, 1.050, 1.040, 1.018, .925, .828], CZ),
  ln([.655, .628, .590, .553, .542, .535, .530, .530, .548, .575], [.700, .787, .892, .985, 1.006, 1.015, 1.007, .990, .902, .808], EZ),
  ln([.748, .744, .737, .730, .727, .722, .716, .712, .690, .665], [.650, .668, .690, .704, .708, .718, .728, .738, .772, .792], EZ),
];
// Panels between the lines, r = size of the rounded edge. Parameter v counts lines: x.1 to x.9 is the flat part of a panel, the rest is its edge
const panels = (L, r) => {
  const n = L.length, m = L[0].length, h = (a, b, c, d, t) => { const u = t * t, w = u * t; return (2 * w - 3 * u + 1) * b + (w - 2 * u + t) * (c - a) / 2 + (3 * u - 2 * w) * c + (w - u) * (d - b) / 2; };
  const at = (k, u) => { const l = L[k], i = Math.min(m - 2, Math.max(0, Math.floor(u))), f = u - i, p = l[i], q = l[i + 1], o = i ? l[i - 1] : null, s = i < m - 2 ? l[i + 2] : null; return [0, 1, 2].map(c => h(o ? o[c] : 2 * p[c] - q[c], p[c], q[c], s ? s[c] : 2 * q[c] - p[c], f)); };
  const to = (a, b, d) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1, t = Math.min(.45, d / l); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }, bez = (a, p, c, t) => { const s = 1 - t; return [0, 1, 2].map(k => s * s * a[k] + 2 * s * t * p[k] + t * t * c[k]); };
  return (u, v) => { const k = Math.min(n - 2, Math.max(0, Math.floor(v))), f = v - k, P = at(k, u), Q = at(k + 1, u);
    if (f < .1 && k) return bez(to(P, at(k - 1, u), r), P, to(P, Q, r), .5 + f * 5); if (f > .9 && k < n - 2) return bez(to(Q, P, r), Q, to(Q, at(k + 2, u), r), (f - .9) * 5);
    const a = k ? to(P, Q, r) : P, b = k < n - 2 ? to(Q, P, r) : Q, t = k ? (k < n - 2 ? (f - .1) / .8 : (f - .1) / .9) : f / .9; if (!k) return [b[0] + (a[0] - b[0]) * (1 - t * t), a[1] + (b[1] - a[1]) * t, b[2] + (a[2] - b[2]) * (1 - t * t)]; return a.map((q, c) => q + (b[c] - q) * t); };
};
const body = panels(LINES, .016), roof = panels(CAB, .012);
const rows = (a, b) => { const o = []; for (let k = a; k < b; k++) o.push(...(k ? [0, .034, .067, .1, .3, .5, .7, .9, .934, .967] : [0, .15, .30, .38, .46, .54, .62, .70, .78, .84, .90, .934, .967]).map(f => k + f)); return [...o, b]; };      // where a skin needs its mesh lines
// opening in the bodywork under the glasshouse and the slats: how far it reaches out at a given length
const HB = [[.97, .60], [.72, .665], [.42, .685], [.10, .685], [-.30, .680], [-.66, .665], [-1.35, .625], [-2.02, .60]];
const inHole = z => { for (let i = 0; i < HB.length - 1; i++) if (z <= HB[i][0] && z >= HB[i + 1][0]) { const t = (HB[i][0] - z) / (HB[i][0] - HB[i + 1][0]); return HB[i][1] + (HB[i + 1][1] - HB[i][1]) * t; } return 0; };

// station of a given z on line v: whole stations first, then a few secant steps
const uAt = (S, v, z) => { let a = 0, b = 10; while (b - a > 1) { const m = (a + b) >> 1; S(m, v)[0] > z ? a = m : b = m; } let fa = S(a, v)[0] - z, fb = S(b, v)[0] - z; if (fa < 0) return a; if (fb > 0) return b; for (let i = 0; i < 5; i++) { const m = a + (b - a) * fa / (fa - fb || 1), f = S(m, v)[0] - z; if (Math.abs(f) < 2e-5) return m; if (f > 0) { a = m; fa = f; fb *= .6; } else { b = m; fb = f; fa *= .6; } } return a + (b - a) * fa / (fa - fb || 1); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); }, add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
// point and outward normal of a skin at road-facing position z on line v
const spotOn = S => (z, v) => { const u = uAt(S, v, z), p = S(u, v), n = unit(cross(sub(S(u + .03, v), p), sub(S(u, v + .03), p))); return { p, n: n.map(q => -q) }; }, spot = spotOn(body), side = spotOn(roof);
const on = (z, v, h) => { const q = spot(z, v); return add(q.p, q.n, h); }, along = (C, t) => spl(C, t * (C.length - 1));
const sideAt = (z, y) => { let a = 2, b = 6; for (let i = 0; i < 18; i++) { const m = (a + b) / 2; body(uAt(body, m, z), m)[2] > y ? a = m : b = m; } return body(uAt(body, a, z), a)[1]; };
// a sunk duct: the area between two curves of [z, line] points, with its outline in space
function opening(A, B, d, n = 12) {
  const zv = []; for (let i = 0; i < n; i++) zv.push(along(A, i / n)); for (let i = 0; i < 5; i++) zv.push(mix(along(A, 1), along(B, 1), i / 5)); for (let i = 0; i < n; i++) zv.push(along(B, 1 - i / n)); for (let i = 0; i < 5; i++) zv.push(mix(along(B, 0), along(A, 0), i / 5));
  const S = zv.map(q => spot(...q)), L = S.map(q => q.p), N = S.map(q => q.n), z = zv.map(q => q[0]), v = zv.map(q => q[1]), box = [Math.min(...z), Math.max(...z), Math.min(...v), Math.max(...v)];
  const snap = (q, v) => { if (q[0] < box[0] || q[0] > box[1] || v < box[2] || v > box[3]) return null; let ins = false; for (let i = 0, j = zv.length - 1; i < zv.length; j = i++) { const a = zv[i], b = zv[j]; if (a[1] > v !== b[1] > v && q[0] < (b[0] - a[0]) * (v - a[1]) / (b[1] - a[1]) + a[0]) ins = !ins; } if (!ins) return null;
    let bd = 1e9, bp = q; L.forEach((a, i) => { const e = sub(L[(i + 1) % L.length], a), g = sub(q, a), t = clamp((g[0] * e[0] + g[1] * e[1] + g[2] * e[2]) / (e[0] * e[0] + e[1] * e[1] + e[2] * e[2] || 1)), p = add(a, e, t), w = Math.hypot(...sub(q, p)); if (w < bd) { bd = w; bp = p; } }); return bp; };
  return { A, B, L, N, d, snap };
}
const DUCT = { hood: [[[1.58, .30], [1.28, .30]], [[1.58, .90], [1.28, .90]], .055], naca: [[[.40, 3.50], [.10, 3.44], [-.10, 3.22], [-.30, 3.14]], [[.40, 3.54], [.10, 3.60], [-.10, 3.82], [-.30, 3.88]], .060] };

// letters made of square lamps, five wide and seven high
const PIX = { T: [31, 4, 4, 4, 4, 4, 4], O: [14, 17, 17, 17, 17, 17, 14], F: [31, 16, 16, 30, 16, 16, 16], A: [14, 17, 17, 31, 17, 17, 17], N: [17, 25, 25, 21, 19, 19, 17] };

// deep dish: polished lip, gold cover with five round holes and a ring of fan blades, centre lock
function wheel(mats) { return (r, h, front) => {
  const g = new THREE.Group(), T = new Trim(), Q = r * .795, dish = front ? .050 : .105, f = h - dish, TAU = Math.PI * 2, O = { one: 1 }, P = (q, a, x) => [Math.cos(a) * q, x, Math.sin(a) * q];
  T.add('tyre', turn([[Q, -h + .02], [Q + .012, -h], [r - .028, -h - .003], [r - .007, -h + .018], [r, -h + .042], [r, h - .042], [r - .007, h - .018], [r - .028, h + .003], [Q + .012, h], [Q, h - .02]], 88), 1); T.add('tyre', new THREE.TorusGeometry(r - .030, .0022, 6, 80).rotateY(Math.PI / 2).translate(h + .002, 0, 0), 1); T.add('tyre', new THREE.TorusGeometry(Q + .022, .0022, 6, 80).rotateY(Math.PI / 2).translate(h + .001, 0, 0), 1);
  T.add('chrome', turn([[Q - .040, f - .004], [Q - .036, f + .004], [Q - .026, f + dish * .45], [Q - .016, h - .012], [Q - .004, h - .001], [Q + .006, h - .001], [Q + .007, h - .012]], 96), 1); T.add('barrel', turn([[Q - .004, -h + .03], [Q - .02, -h + .05], [Q - .042, f - .04], [Q - .040, f - .004]]), 1);
  const R1 = Q - .040, R0 = Q - .074, hr = Q * .150, hq = Q * .50, face = q => f - .010 + .022 * (1 - Math.pow(clamp(q / R0), 2)), cen = Array.from({ length: 5 }, (_, i) => (i + .5) / 5 * TAU);
  T.grid('gold', 125, 17, (i, j) => { const q = .040 + (R0 - .040) * j; return P(q, i * TAU, face(q)); }, { one: 1, cut: p => { for (const c of cen) { const y = Math.cos(c) * hq, z = Math.sin(c) * hq, a = p[2] - y, b = p[0] - z, d = Math.hypot(a, b); if (d < hr) { const q = [z + b * hr / Math.max(d, 1e-4), p[1], y + a * hr / Math.max(d, 1e-4)]; q[1] = face(Math.hypot(q[0], q[2])); return q; } } return null; } });
  for (const c of cen) { const y = Math.cos(c) * hq, z = Math.sin(c) * hq, x = face(hq); T.add('gold', turn([[hr + .007, x - .002], [hr + .004, x + .004], [hr - .001, x + .004], [hr - .005, x - .002], [hr - .008, x - .034]], 36).translate(0, y, z), 1); }
  // fan blades between the cover and the lip
  for (let k = 0; k < 40; k++) { const a = k / 40 * TAU; T.grid('gold', 2, 1, (i, j) => { const q = R0 - .002 + (R1 - R0 + .002) * i; return P(q, a + .020 + j * .085 + i * .05, f - .006 - j * .020); }, O); } T.add('gold', turn([[R0 - .006, f - .009], [R0, f - .004], [R0 + .003, f - .012], [R0 + .002, f - .034]], 90), 1); T.add('barrel', turn([[R0, f - .034], [R1 + .002, f - .036]], 72), 1);
  for (let k = 0; k < 20; k++) { const a = (k + .5) / 20 * TAU, q = Q - .031; T.add('steel', new THREE.CylinderGeometry(.0040, .0048, .009, 6).rotateZ(-Math.PI / 2).translate(f + .010, Math.sin(a) * q, Math.cos(a) * q), 1); }
  T.add('gold', turn([[.052, f + .006], [.048, f + .018], [.040, f + .022], [.036, f + .020]], 40), 1); T.add('steel', turn([[.036, f + .010], [.036, f + .026], [.030, f + .032], [.020, f + .032], [.018, f + .024], [0, f + .024]], 6), 1); T.add('pink', turn([[.0425, f + .0215], [.0400, f + .0235], [.0375, f + .0215]], 40), 1);
  T.build(mats, g); return g; }; }

export function buildToofan() {
  const C = (r, g, b) => ({ value: new THREE.Color(r, g, b) }), brake = C(.1, .002, .001), run = C(.16, .003, .001), lamp = C(6, 6.2, 6.8), paint = new THREE.Color(.105, .014, .47);
  // three thin stripes along the black sill: white, orange, hot pink
  const stripes = `vec3 deco(vec3 o,vec3 c){ if(abs(o.x)<.94||o.z>.80||o.z<-.28) return c; float w=fwidth(o.y)+.0002, e=o.y-.172; c=mix(c,vec3(.62,.60,.56),smoothstep(w,-w,abs(e-.018)-.0046)); c=mix(c,vec3(.72,.16,.006),smoothstep(w,-w,abs(e)-.0046)); return mix(c,vec3(.70,.02,.20),smoothstep(w,-w,abs(e+.018)-.0046)); }`;
  const M = {
    paint: carMat({ color: [1, 1, 1], rough: .27, metal: .48, coat: .95 }), carbon: own({ color: [.034, .034, .037], rough: .32, metal: .1, coat: .6 }, twill, [[BASE, 'vec4 b=vec4(uColor*twill(vec2(vO.x+vO.y*.5,vO.z+vO.y)),uAlpha);']]), sill: own({ color: [.012, .012, .014], rough: .34, metal: .2, coat: .5 }, stripes, [[BASE, 'vec4 b=vec4(deco(vO,uColor),uAlpha);']]),
    matt: carMat({ color: [.007, .007, .008], rough: .8 }), black: carMat({ color: [.012, .012, .014], rough: .36, metal: .25, coat: .3 }), glass: carMat({ color: [.006, .006, .008], rough: .03, alpha: .72 }), gloss: carMat({ color: [.004, .004, .005], rough: .05, coat: 1 }), mir: carMat({ color: [.55, .57, .60], rough: .02, metal: 1 }), edge: carMat({ color: [.24, .24, .26], rough: .30, metal: .7, coat: .4 }),
    chrome: carMat({ color: [.84, .84, .85], rough: .14, metal: .92 }), barrel: carMat({ color: [.09, .085, .08], rough: .35, metal: 1 }), steel: carMat({ color: [.50, .49, .48], rough: .28, metal: 1 }), blued: carMat({ color: [.20, .15, .42], rough: .20, metal: 1 }), straw: carMat({ color: [.52, .30, .12], rough: .22, metal: 1 }), gold: carMat({ color: [.52, .30, .085], rough: .26, metal: .85, coat: .5 }),
    pink: carMat({ color: [.70, .02, .20], rough: .35, coat: .6 }), tyre: carMat({ color: [.011, .011, .012], rough: .85 }), disc: carMat({ color: [.24, .24, .24], rough: .32, metal: 1 }), caliper: carMat({ color: [.62, .02, .17], rough: .3, coat: .7 }), lamp: carMat({ color: [.5, .5, .5], emis: lamp }), pearl: carMat({ color: [.20, .20, .22], rough: .1, coat: 1, emis: C(.05, .05, .06) }), tail: tailLamp(run), brake: carMat({ color: [.08, .004, .004], rough: .2, coat: 1, emis: brake }), ember: carMat({ color: [.3, .01, .004], emis: C(2.6, .10, .03) }),
  };
  M.paint.uniforms.uColor.value = paint;
  const car = new THREE.Group(), bodyG = new THREE.Group(), wheels = {}, W = new Trim(); car.add(bodyG);
  const holes = Object.fromEntries(Object.entries(DUCT).map(([k, q]) => [k, opening(...q)])), holeL = Object.values(holes);
  const arch = q => { if (q[1] < .66) return null; for (const [z, c, r] of [[FA, RF, .400], [RA, RR, .420]]) { const a = q[0] - z, b = q[2] - c, d = Math.hypot(a, b); if (d < r) { if (q.v < 2) return q; const k = r / Math.max(d, 1e-4); return [z + a * k, q[1], c + b * k]; } } return null; }, bay = q => q[2] > .5 && q[0] < .955 - .17 * Math.pow(q[1] / .655, 2) && q[1] < inHole(q[0]) ? q : null;
  const strip = (m, a, b, S = body, u0 = 0, u1 = 10, nu = 230, o = {}) => { const v = rows(a, b), n = v.length - 1; W.grid(m, nu, n, (i, j) => { const p = S(u0 + (u1 - u0) * i, v[Math.round(j * n)]); p.v = v[Math.round(j * n)]; return p; }, o); };
  W.patch = (m, S, A, B, h = .006, nu = 24, nv = 6) => { const s = S === roof ? side : spot; W.grid(m, nu, nv, (i, j) => { const a = along(A, i), b = along(B, i), q = s(a[0] + (b[0] - a[0]) * j, a[1] + (b[1] - a[1]) * j); return add(q.p, q.n, h); }); };
  const cutLine = (a, w = .006, S = body) => W.patch('matt', S, a.map(p => [p[0] + w / 2, p[1]]), a.map(p => [p[0] - w / 2, p[1]]), .0022, 40, 1), runLine = (a, w = .03, S = body) => W.patch('matt', S, a, a.map(p => [p[0], p[1] + w]), .0022, 60, 1);
  const seat = (m, g, z, v, h = 0, one) => { const q = spot(z, v); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(q.n[1], q.n[2], q.n[0]))); g.translate(q.p[1] + q.n[1] * h, q.p[2] + q.n[2] * h, q.p[0] + q.n[0] * h); W.add(m, g, one); };
  // cap-head bolt on a washer, looking outwards from the flank
  const bolt = (x, y, z, r = .0085) => { W.add('edge', new THREE.CylinderGeometry(r * 1.5, r * 1.6, .003, 20).rotateZ(-Math.PI / 2).translate(x + .001, y, z)); W.add('steel', new THREE.CylinderGeometry(r * .88, r, .007, 6).rotateZ(-Math.PI / 2).translate(x + .005, y, z)); };

  // ---------- main skin ----------
  strip('paint', 0, 6, body, 0, 10, 200, { cut: q => { const a = arch(q) || bay(q); if (a) return a; for (const H of holeL) { const s = H.snap(q, q.v); if (s) return s; } return null; } });
  // sunk ducts: walls, floor, a dark rim and blades standing in them
  const duct = (k, m = 'matt') => { const H = holes[k], n = H.L.length, ring = i => { const t = i * n, a = Math.floor(t) % n, b = (a + 1) % n; return [mix(H.L[a], H.L[b], t % 1), mix(H.N[a], H.N[b], t % 1)]; }; W.grid(m, n, 2, (i, j) => { const [p, q] = ring(i); return add(p, q, -H.d * j); }); W.patch('matt', body, H.A, H.B, -H.d, 14, 6); W.sweep('black', Array.from({ length: n }, (_, i) => { const [p, q] = ring(i / n), s = add(p, q, .0005); return [s[1], s[2], s[0]]; }), .0040, .0040, { loop: true, n: n * 2, k: 6 });     for (const [t, d] of [[0, .10], [1, .90]]) for (const [a, b] of [[H.A, H.B], [H.B, H.A]]) { const c = along(a, t), e = along(a, d), f = along(b, t), l = .030 / Math.max(.02, Math.hypot(...sub(spot(...f).p, spot(...c).p))), s = .026 / Math.max(.02, Math.hypot(...sub(spot(...e).p, spot(...c).p))), P = c, Q = mix(c, e, Math.min(1, s)), R = mix(c, f, Math.min(.5, l)); W.grid('black', 2, 2, (i, j) => { const g = mix(mix(P, Q, i), R, j); return on(g[0], g[1], .0012); }); }      // gussets in the corners
    return H; };
  duct('hood'); for (let k = 0; k < 5; k++) { const z = 1.572 - k * .055; W.grid('black', 14, 3, (i, j) => on(z - j * .040, .31 + i * .58, -.034 + .033 * j)); W.grid('edge', 14, 1, (i, j) => on(z - .040 - j * .004, .31 + i * .58, -.0005)); }
  duct('naca'); W.grid('black', 14, 6, (i, j) => { const q = on(-.26 - i * .036, 3.18 + j * .66, -.012 - .040 * Math.sin(j * Math.PI)); return q; });

  // ---------- box arches: a flat face round a trapezoid opening, a chamfer, and a top that runs into the body ----------
  const ray = (Q, a) => { const c = Math.cos(a), s = Math.sin(a); let best = .3; for (let i = 0; i < Q.length - 1; i++) { const [x1, y1] = Q[i], [x2, y2] = Q[i + 1], dx = x2 - x1, dy = y2 - y1, D = c * dy - s * dx; if (Math.abs(D) < 1e-9) continue; const t = (x1 * dy - y1 * dx) / D, w = (x1 * s - y1 * c) / D; if (t > 0 && w > -.001 && w < 1.001) best = Math.max(best, t); } return best; }, soft = (Q, a, w) => { let t = 0; for (let k = -3; k <= 3; k++) t += ray(Q, a + k * w / 3); return t / 7; };
  const flare = ({ z, y, out, open, X, xi, gaps, nose = 0, n = 132 }) => {
    const rel = q => [q[0] - z, q[1] - y], O = open, K = out.map(rel), a0 = Math.atan2(K[0][1], K[0][0]), e = K[K.length - 1], a1 = Math.atan2(e[1], e[0]) + (e[1] < 0 ? Math.PI * 2 : 0), lerpA = i => a0 + (a1 - a0) * i;
    const Kx = [[K[0][0] * 1.4, K[0][1] * 1.4], ...K, [e[0] * 1.4, e[1] * 1.4]], Ox = [[O[0][0], O[0][1] - .5], ...O, [O[O.length - 1][0], O[O.length - 1][1] - .5]], RC = Array.from({ length: n + 1 }, (_, i) => soft(Kx, lerpA(i / n), .022)), RO = Array.from({ length: n + 1 }, (_, i) => soft(Ox, lerpA(i / n), .05));
    const at = (i, q, x) => { const a = lerpA(i / n); return [z + Math.cos(a) * q, x, y + Math.sin(a) * q]; }, tilt = p => { p[1] -= .055 * Math.max(0, p[2] - .52); return p; }, face = (i, q, dx = 0) => { const p = at(i, q, X + dx); p[1] -= nose * Math.pow(clamp((p[0] - 1.66) / .28), 1.4); return tilt(p); };
    const lay = (m, A, B, nv = 1, skip) => { let s = 0; for (let i = 1; i <= n + 1; i++) if (i === n + 1 || (skip && skip(i))) { if (i - 1 > s) { const b = i - 1, c = s; W.grid(m, b - c, nv, (u, v) => mix(A(c + Math.round(u * (b - c))), B(c + Math.round(u * (b - c))), v)); } s = i; } };
    const inGap = i => { const p = at(i, RC[i], 0); return gaps.some(g => p[0] > g[0] && p[0] < g[1] && p[2] > g[2] && p[2] < g[3]); };
    lay('matt', i => face(i, RO[i], -.13), i => face(i, RO[i], -.006)); lay('black', i => face(i, RO[i], -.006), i => face(i, RO[i] + .007, .003)); lay('black', i => face(i, RO[i] + .007, .003), i => face(i, RO[i] + .016, 0));
    lay('paint', i => face(i, RO[i] + .016), i => face(i, RC[i] - .030), 3); lay('paint', i => face(i, RC[i] - .030), i => face(i, RC[i] - .004, -.026)); lay('paint', i => face(i, RC[i] - .004, -.026), i => face(i, RC[i], -.036)); lay('paint', i => face(i, RC[i], -.036), i => at(i, RC[i], xi), 6, inGap); lay('paint', i => at(i, RC[i], xi), i => { const p = at(i, RC[i], xi - .012); p[2] = Math.max(.12, Math.min(p[2], p[2] - .22 * clamp((p[2] - .55) / .1))); return p; }, 1, inGap);
    lay('matt', i => face(i, RO[i], -.012), i => face(i, RC[i], -.040)); lay('matt', i => face(i, RO[i] + .020, -.012), i => at(i, RO[i] + .020, xi), 2);          // the hollow behind the face
    return { at, face, RC, RO, n, bolts: (list, o = .040) => { for (const t of list) { const i = Math.round(t * n), p = face(i, Math.min(RO[i] + o, (RO[i] + .016 + RC[i] - .022) / 2)); bolt(p[1], p[2], p[0]); } } };
  };
  const trap = (b, d, t, h) => [[b, d], [t, h], [-t, h], [-b, d]];
  const fl = flare({ z: FA, y: RF, out: [[1.945, .12], [1.925, .40], [1.705, .742], [1.055, .770], [.880, .620], [.855, .12]], open: trap(.455, -.23, .270, .366), X: 1.020, xi: .640, nose: .085, gaps: [[.80, .90, .25, .64]] }); fl.bolts([.10, .20, .30, .40, .5, .60, .70, .80, .90]);
  const rl = flare({ z: RA, y: RR, out: [[-.640, .12], [-.560, .46], [-.670, .790], [-.810, .845], [-1.800, .876], [-1.975, .780], [-2.010, .400], [-1.940, .220]], open: trap(.472, -.24, .285, .392), X: 1.031, xi: .70, gaps: [[-.70, -.50, .26, .80], [-2.05, -1.95, .36, .76]] }); rl.bolts([.08, .19, .30, .40, .5, .60, .70, .81, .92]);
  // louvres in the top of the front arches let the air out over the tyre
  for (let k = 0; k < 5; k++) { const z = 1.585 - k * .088, y = q => .742 + (1.705 - q) * .0431; W.grid('matt', 3, 1, (i, j) => [z - .058 * j, .735 + i * .170, y(z - .058 * j) + .0015]); W.grid('black', 3, 3, (i, j) => [z + .004 - .050 * j, .728 + i * .184, y(z - .05 * j) + .002 + .016 * j]); W.grid('edge', 3, 1, (i, j) => [z - .046 - .003 * j, .728 + i * .184, y(z - .05) + .0185 - .004 * j]); }
  // blades: air box mouth, front arch outlet, rear arch outlet
  const blade = (z, y, x0, x1, d, lean = 0) => { W.add('black', rbox(x1 - x0, .007, d, .003, 1).rotateX(lean).translate((x0 + x1) / 2, y, z)); W.add('edge', rbox(x1 - x0, .0085, .005, .002, 1).translate((x0 + x1) / 2, y + Math.sin(lean) * d / 2 * -1, z + Math.sign(z > 0 ? -1 : z < -1.5 ? -1 : 1) * d / 2 * Math.cos(lean))); };
  for (let k = 0; k < 4; k++) blade(.928, .315 + k * .082, .84, .992, .075, 0); for (let k = 0; k < 5; k++) blade(-.645 - (k > 1 ? (k - 1) * .030 : (1 - k) * .012), .335 + k * .090, .79, 1.008, .10, 0); for (let k = 0; k < 4; k++) blade(-1.925, .42 + k * .088, .88, 1.010, .07, 0);

  // ---------- skirts, stripes and side pipes ----------
  W.grid('sill', 90, 20, (i, j) => { const z = .90 - i * 1.66, t = j * 5, S = [[sideAt(z, .28) - .02, .286], [.962, .250], [.988, .236], [.988, .128], [.966, .106], [.72, .106]], k = Math.min(4, Math.floor(t)), q = t - k, a = S[k], b = S[k + 1]; return [z, a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q]; }); W.grid('edge', 60, 1, (i, j) => [.86 - i * 1.58, .9895 - j * .012, .2365 + j * .0065]);
  { const ax = new THREE.Vector3(.80, .02, -.60).normalize(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), ax), L = (p, s = 40) => new THREE.LatheGeometry(p.map(v => new THREE.Vector2(...v)), s); W.add('gloss', rbox(.012, .118, .335, .005).translate(.986, .182, -.470));
    for (const z of [-.400, -.540]) { const put = (m, g) => W.add(m, g.scale(1, 1, 1).applyQuaternion(q).scale(1, .86, 1).translate(.962, .182, z)); put('blued', L([[.052, -.05], [.052, .030]])); put('straw', L([[.052, .030], [.0525, .046]])); put('steel', L([[.0525, .046], [.0535, .054], [.0510, .057], [.0475, .053]])); put('blued', L([[.0475, .053], [.0460, .020], [.0455, -.04]])); put('matt', L([[.0455, -.035], [0, -.035]])); } }

  // ---------- nose ----------
  const edge0 = i => body(0, 3 * i), F = (i, dz, y) => { const e = edge0(i), k = 1 - Math.pow(i, 8); return [e[0] + dz * k, e[1] + (y === null ? 0 : .012 * Math.pow(i, 10)), y === null ? e[2] : y]; }, sheetF = (m, a, b, nv = 1, i0 = 0, i1 = 1) => W.grid(m, 70, nv, (i, j) => { const t = i0 + (i1 - i0) * i; return mix(F(t, ...a), F(t, ...b), j); });
  sheetF('paint', [0, null], [.002, .372 - .0], 1, 0, 0); sheetF('gloss', [0, null], [-.050, .302], 3); sheetF('paint', [-.050, .302], [-.012, .290], 1); sheetF('paint', [-.012, .290], [-.020, .232], 2); sheetF('paint', [-.020, .232], [-.032, .222], 1);
  sheetF('black', [-.032, .222], [-.120, .226], 1, 0, .84); sheetF('matt', [-.120, .226], [-.120, .108], 1, 0, .84); W.grid('black', 2, 2, (i, j) => { const a = F(.84, -.032 - .09 * i, .224 - .114 * j); return a; }); sheetF('paint', [-.032, .222], [-.055, .112], 2, .84, 1);
  for (let k = 0; k < 3; k++) { const t = .195 - k * .030; sheetF('black', [-.050 - k * .004, t], [-.105, t + .010], 1, 0, .84); sheetF('edge', [-.050 - k * .004, t], [-.050 - k * .004, t - .004], 1, 0, .84); } for (const i of [0, .28, .56]) { const a = F(i, -.036, .224); W.add('black', rbox(.010, .112, .080, .003, 1).translate(a[1], .168, a[0] - .046)); }
  // light bar along the foot of the visor, square lamps above it
  const vis = (i, t, h) => { const p = mix(F(i, 0, null), F(i, -.050, .302), t); return [p[0] + h, p[1], p[2]]; };
  W.grid('lamp', 90, 2, (i, j) => vis(i * .985, .86 + j * .085, .004 + .003 * Math.sin(j * Math.PI))); { const iv = x => { let a = 0, b = 1; for (let k = 0; k < 24; k++) { const m = (a + b) / 2; edge0(m)[1] < x ? a = m : b = m; } return a; }; for (let k = 0; k < 7; k++) { const x = .345 + k * .058, a = iv(x), b = iv(x + .042), at = (m, g, t0, t1, h) => W.grid(m, 3, 3, (i, j) => vis(a + g + (b - a - 2 * g) * i, t0 + (t1 - t0) * j, h)); at('edge', -.002, .20, .74, .003); at('gloss', .002, .235, .705, .0045); at(k < 2 ? 'pearl' : 'lamp', .006, .30, .64, .0062); } }
  // splitter with end plates and a second blade
  const lip = (t, o) => { const i = Math.min(1, t * 1.25), e = F(i, 0, .1), s = clamp((t - .8) / .2); return [e[0] + o * (1 - .3 * i) - s * .27, e[1] * (1 + o * .16) + .055 * s + .02 * i, .100]; };
  W.grid('carbon', 80, 4, (i, j) => { const p = lip(i, .085); return [p[0] - j * .5, p[1] * (1 - .1 * j), p[2] + .010]; }); W.grid('edge', 80, 2, (i, j) => { const p = lip(i, .085 + .004 * Math.sin(j * Math.PI)); return [p[0], p[1], p[2] + .010 - j * .016]; }); W.grid('carbon', 80, 2, (i, j) => { const p = lip(i, .085); return [p[0] - j * .5, p[1] * (1 - .1 * j), p[2] - .006]; });
  W.slab('carbon', [[2.045, .972, .098], [2.025, .972, .165], [1.95, .972, .215], [1.80, .985, .215], [1.80, .985, .098]], [0, .009, 0]); W.slab('edge', [[2.048, .971, .098], [2.028, .971, .167], [2.022, .971, .165], [2.041, .971, .098]], [0, .011, 0]);

  // ---------- shut lines and small fittings ----------
  cutLine([[2.10, .02], [2.095, .5], [2.08, .95]], .007); runLine([[2.08, .95], [1.6, .95], [1.1, .95]], .014); cutLine([[.66, 2.12], [.60, 2.9], [.56, 3.5], [.50, 4.5], [.44, 5.3]]); cutLine([[-.38, 2.12], [-.40, 2.9], [-.42, 3.9], [-.36, 4.6], [-.30, 5.3]]); 
  W.patch('gloss', body, [[-.20, 2.36], [-.325, 2.36]], [[-.20, 2.60], [-.325, 2.60]], .002, 10, 3); W.patch('paint', body, [[-.206, 2.40], [-.300, 2.40]], [[-.206, 2.56], [-.300, 2.56]], .007, 10, 3);
  for (const [z, v] of [[1.98, .72], [1.12, .80]]) { seat('edge', new THREE.CylinderGeometry(.017, .018, .003, 24), z, v, .002); seat('steel', new THREE.CylinderGeometry(.009, .010, .007, 6), z, v, .005); }

  // ---------- glasshouse: a black visor wrapped round the front, a painted roof ----------
  const cab = (m, u0, u1, v0, v1, nu, nv, h = 0) => W.grid(m, nu, nv, (i, j) => { const p = roof(u0 + (u1 - u0) * i, v0 + (v1 - v0) * j); return [p[0], p[1] + h, p[2] + h]; });
  cab('glass', .10, 3.18, 0, .90, 30, 14); cab('gloss', 0, .10, 0, .90, 1, 14); cab('gloss', 3.18, 3.36, 0, .90, 2, 14); cab('gloss', 0, 3.36, .90, 1.10, 40, 6); cab('paint', 3.36, 7.0, 0, .90, 40, 16); cab('paint', 3.36, 7.0, .90, 1.0, 40, 3); cab('gloss', 3.36, 6.35, 1.0, 1.10, 36, 3);
  const kick = u => 1.90 - .80 * Math.pow(clamp((u - 5.15) / 1.20), .92); W.grid('glass', 60, 8, (i, j) => { const u = .55 + i * 5.80; return roof(u, 1.10 + (kick(u) - 1.10) * j); }); cab('gloss', 0, .55, 1.10, 2, 6, 8); cab('gloss', .55, 5.15, 1.90, 2, 40, 1);
  W.grid('paint', 50, 10, (i, j) => { const u = 5.15 + i * 3.85, a = u < 6.35 ? kick(u) : 1.0; return roof(u, a + (2 - a) * j); }); W.grid('gloss', 30, 1, (i, j) => { const u = 5.15 + i * 1.20, p = roof(u, clamp(kick(u) + .02 - j * .07, 1.02, 1.95)); return [p[0], p[1] + .002, p[2] + .001]; });
  W.sweep('matt', [[.02, .757, .845], [.30, .752, .815], [.56, .725, .725]], .004, .007, { one: 1, n: 20, k: 8 }); W.sweep('black', [[.02, .757, .845], [.10, .775, .82], [.16, .772, .83]], .007, .005, { one: 1, n: 12, k: 8 }); 
  // squared door mirrors on a flat blade
  W.sweep('black', [[.790, .690, .670], [.840, .738, .660], [.890, .772, .640]], .030, .0065, { n: 20, flat: 3 }); const looking = doorMirror(W, { at: [.930, .815, .560], yaw: .25, w: .190, h: .088, depth: .125, e: .34, rise: -.012, low: 'gloss', rim: 'black' });

  // ---------- the back: painted sails either side of the slats, the engine glowing below ----------
  const SX = .470, back = z => { const u = uAt(roof, .5, z), p = roof(u, .5); return p[2]; };
  W.grid('paint', 40, 2, (i, j) => { const p = roof(7 + i * 2, 1.0); return [p[0], p[1] + (SX - p[1]) * j, p[2] + .003 * j]; }); W.grid('black', 40, 2, (i, j) => { const p = roof(7 + i * 2, 1.0); return [p[0], SX - .004 * j, p[2] + .003 - j * (.10 + .10 * (1 - i))]; });
  for (let k = 0; k < 8; k++) { const zf = -.655 - k * .176, D = .134, Y = back(zf) + .003, q = [[zf, Y - .005], [zf - .010, Y], [zf - D, Y - .003], [zf - D - .006, Y - .009], [zf - D, Y - .017], [zf - .012, Y - .014], [zf, Y - .005]]; for (let e = 0; e < 6; e++) W.grid(e > 3 ? 'black' : 'paint', 16, 1, (i, j) => { const a = q[e + j]; return [a[0], i * SX, a[1] - .003 * i * i]; }); }
  for (const x of [.235]) W.grid('black', 40, 4, (i, j) => { const z = -.70 - i * 1.32, y = back(z) - .030, a = j * Math.PI * 2; return [z, x + Math.cos(a) * .008, y + Math.sin(a) * .012]; });
  // four rotor housings in a row, inlet trumpets, hot turbos and red light in the bay
  W.grid('matt', 8, 8, (i, j) => [-.70 - j * 1.35, i * .62, .50]); W.grid('matt', 8, 4, (i, j) => [-.70, i * (.62 - .16 * j), .50 + j * .45]); W.grid('matt', 8, 4, (i, j) => [-2.05, i * .60, .50 + j * .32]);
  for (let k = 0; k < 4; k++) { const z = -.90 - k * .20, sh = new THREE.Shape(Array.from({ length: 56 }, (_, i) => { const a = i / 56 * Math.PI * 2; return new THREE.Vector2(Math.cos(a) * .135 + Math.cos(3 * a) * .018, Math.sin(a) * .150 + Math.sin(3 * a) * .018); })); for (const [m, o, d, s] of [['steel', 0, .085, 1], ['gold', .092, .012, 1.05], ['barrel', .110, .070, .94]]) W.add(m, new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false }).deleteAttribute('uv').scale(s, s, 1).translate(0, .640, z - o), 1); W.add('chrome', new THREE.LatheGeometry([[.030, 0], [.030, .05], [.040, .068], [.046, .070]].map(p => new THREE.Vector2(...p)), 24).rotateZ(-.9).translate(.14, .72, z - .04)); }
  for (const z of [-.72, -1.0, -1.2, -1.4, -1.6, -1.86]) W.add('ember', rbox(.80, .010, .010, .003, 1).translate(0, .545, z), 1); for (const x of [.33, .43]) W.add('ember', rbox(.008, .008, 1.25, .003, 1).translate(x, .60, -1.30));

  // ---------- tail ----------
  const TW = .922, zt = x => -2.238 + .028 * Math.pow(Math.abs(x) / TW, 4), tx = (m, a, b, nv = 1, x0 = 0, x1 = TW, nu = 40) => W.grid(m, nu, nv, (i, j) => { const x = x0 + (x1 - x0) * i, dz = a[0] + (b[0] - a[0]) * j, y = a[1] + (b[1] - a[1]) * j; return [zt(x) + dz, x, y]; }), top = i => body(10, 3 * i);
  W.grid('paint', 60, 3, (i, j) => { const e = top(i); return [e[0] - [0, .010, .010, .004][Math.round(j * 3)], e[1], [e[2], e[2] - .010, .742, .734][Math.round(j * 3)]]; }); tx('black', [-.004, .734], [.045, .728]); tx('matt', [.045, .728], [.045, .572], 2); tx('black', [.045, .572], [-.010, .566]); tx('paint', [-.010, .566], [-.022, .556]); tx('paint', [-.022, .556], [-.030, .490]); tx('paint', [-.030, .490], [.004, .392]);
  W.grid('paint', 2, 24, (i, j) => { const p = body(10, 3 + 3 * j); return [p[0] + (p[2] > .566 && p[2] < .734 ? .055 : -.004) * i, p[1] - .004 * i, p[2]]; });
  for (let k = 0; k < 6; k++) tx('black', [.004, .588 + k * .0265], [.012, .594 + k * .0265], 1); for (let k = 0; k < 6; k++) tx('edge', [.0035, .5865 + k * .0265], [.0035, .5885 + k * .0265], 1);
  // light signature: stacks of square lamps, the name in between in the same square dots
  for (let a = 0; a < 6; a++) for (let b = 0; b < 3; b++) { const x = .888 - a * .056, y = .698 - b * .0495, z = zt(x); W.add('gloss', rbox(.050, .043, .030, .004, 1).translate(x, y, z + .006)); W.add(a === 5 - b * 1 || a < 5 - b ? (a + b) % 3 === 1 ? 'brake' : 'tail' : 'barrel', rbox(.038, .031, .008, .004, 2).translate(x, y, z - .0105)); }
  { const px = .0118, w = 'TOOFAN', X0 = (w.length * 6 - 1) * px / 2 * 1.35; W.add('gloss', rbox(X0 * 2 + .050, .118, .016, .005).translate(0, .650, zt(0) + .008), 1); [...w].forEach((c, n) => PIX[c].forEach((r, row) => { for (let b = 0; b < 5; b++) if (r >> (4 - b) & 1) W.add('tail', rbox(px * 1.35 * .84, px * .84, .005, .0014, 1).translate(-(-X0 + (n * 6 + b + .5) * px * 1.35), .650 + (3 - row) * px, zt(0) - .0015), 1); })); }
  // diffuser with deep strakes, rain light
  W.grid('carbon', 40, 14, (i, j) => { const x = i * .86; return [zt(x) + .004 + j * .72, x, .392 - .275 * Math.pow(j, .72)]; }); W.grid('edge', 40, 1, (i, j) => [zt(i * .88) - .002, i * .88, .396 - j * .008]); W.grid('carbon', 3, 14, (i, j) => { const y = .392 - .275 * Math.pow(j, .72); return [zt(.86) + .004 + j * .72, .86 + .03 * i, y + .08 * i]; });
  for (const x of [.13, .30, .47, .64, .80]) { W.slab('carbon', [[-2.236, x, .370], [-2.258, x, .318], [-2.240, x, .245], [-2.10, x, .175], [-1.62, x, .112], [-1.62, x, .16]], [0, .009, 0]); W.slab('edge', [[-2.238, x - .001, .370], [-2.261, x - .001, .318], [-2.243, x - .001, .245], [-2.238, x - .001, .245], [-2.255, x - .001, .318], [-2.233, x - .001, .370]], [0, .011, 0]); }
  W.add('carbon', rbox(1.68, .012, .110, .005, 1).rotateX(-.12).translate(0, .246, -2.165), 1); W.add('edge', rbox(1.68, .007, .006, .002, 1).translate(0, .2405, -2.221), 1);      // blade across the strakes
  for (let a = 0; a < 2; a++) W.add('brake', rbox(.034, .034, .010, .004).translate(.021, .30 - a * .041, -2.262)); W.add('gloss', rbox(.098, .100, .03, .006).translate(0, .279, -2.244), 1);

  // ---------- wing: a thick plank on two pylons that grow out of the arches ----------
  { const sec = [[-1.985, 1.012], [-2.000, 1.034], [-2.06, 1.050], [-2.385, 1.078], [-2.400, 1.070], [-2.398, 1.030], [-2.385, 1.022], [-2.05, .998], [-1.998, 1.000], [-1.985, 1.012]]; for (const [a, b, m] of [[0, 3, 'paint'], [3, 5, 'black'], [5, 9, 'black']]) W.grid(m, 30, b - a, (i, j) => { const q = sec[a + Math.round(j * (b - a))]; return [q[0], i * .985, q[1]]; }); W.grid('brake', 50, 1, (i, j) => [-2.4015, i * .60, 1.054 - j * .010]); W.grid('edge', 30, 1, (i, j) => [-2.386 - j * .012, i * .985, 1.0785 - j * .0065]);
    const E = [[-1.60, .858], [-1.93, 1.050], [-2.00, 1.072], [-2.405, 1.098], [-2.420, 1.075], [-2.405, .960], [-2.30, .925], [-2.02, .850], [-1.80, .830]]; W.slab('paint', E.map(p => [p[0], .980, p[1]]), [0, .038, 0]); W.slab('black', E.map(p => [-2.02 + (p[0] + 2.02) * .90, 1.0175, .985 + (p[1] - .985) * .80]).slice(1, 8), [0, .003, 0]); for (const [z, y] of [[-2.05, 1.03], [-2.35, 1.05], [-2.34, .965], [-2.08, .925]]) bolt(1.0205, y, z, .007); }

  // ---------- wheel wells, floor ----------
  for (const [z, r, c, x0] of [[FA, .392, RF, .672], [RA, .402, RR, .57]]) { const b = Math.asin((c - .125) / r); W.add('matt', new THREE.CylinderGeometry(r, r, .93 - x0, 48, 1, true, -b, Math.PI + b * 2).rotateZ(Math.PI / 2).translate((.93 + x0) / 2, c, z)); W.add('matt', new THREE.RingGeometry(z > 0 ? .20 : .01, r, 40, 1, -b, Math.PI + b * 2).rotateY(Math.PI / 2).translate(x0, c, z)); if (z > 0) { W.add('matt', new THREE.CylinderGeometry(.20, .20, .13, 40, 1, true).rotateZ(Math.PI / 2).translate(.607, c, z)); W.add('matt', new THREE.CircleGeometry(.20, 40).rotateY(Math.PI / 2).translate(.545, c, z)); } } W.grid('matt', 2, 2, (i, j) => [1.98 - j * 3.60, i * .86, .114]);

  const { cockpit, piv, spin, ...more } = toofanCabin(car, bodyG, inHole, roof, side); cockpit.glass(looking); W.build(M, bodyG);
  // ---------- wheels ----------
  const make = wheel(M); for (const [k, sx, z, r, w, d, X] of [['LF', 1, FA, RF, .275, .095, .990], ['RF', -1, FA, RF, .275, .095, .990], ['LB', 1, RA, RR, .365, .155, 1.008], ['RB', -1, RA, RR, .365, .155, 1.008]]) {
    const p = new THREE.Group(), sp = new THREE.Group(), t = make(r, w / 2, z > 0), B = new Mesher(); p.position.set((X - w / 2) * sx, r, z); p.add(sp); if (sx < 0) t.rotation.y = Math.PI; sp.add(t);
    const q = w / 2 - d; B.put('disc', turn([[.09, .013], [r * .56, .013], [r * .56, -.013], [.09, -.013]], 56).translate(q * sx, 0, 0)); B.put('caliper', new THREE.TorusGeometry(r * .50, .032, 10, 18, 1.0).rotateZ(z > 0 ? 2.6 : -.5).rotateY(Math.PI / 2).scale(1.3, 1, 1).translate((q + .002) * sx, 0, 0)); B.build(M, p); car.add(p); wheels[k] = { piv: p, spin: sp, r }; }
  const plate = makePlate(.36, .080); plate.position.set(0, .478, -2.268); plate.rotation.y = Math.PI; bodyG.add(plate);
  // coarse wire cage for the garage hologram
  const cage = [], seg = (a, b) => { for (const s of [1, -1]) cage.push(a[1] * s, a[2], a[0], b[1] * s, b[2], b[0]); }, span = (a, b, d) => Array.from({ length: Math.round((b - a) / d) + 1 }, (_, i) => a + i * d);
  const net = (S, us, vs, skip) => { for (let j = 0; j < vs.length; j++) for (let i = 0; i < us.length; i++) { const p = S(us[i], vs[j]); if (skip && skip(p)) continue; for (const [a, b] of [[1, 0], [0, 1], (i + j) % 2 ? [1, 1] : [-1, 1]]) if (us[i + a] !== undefined && vs[j + b] !== undefined) { const q = S(us[i + a], vs[j + b]); if (!(skip && skip(q))) seg(p, q); } } };
  net(body, span(0, 10, .4), span(0, 6, .5), q => arch(q) || bay(q)); net(roof, span(0, 9, .4), span(0, 2, .5)); for (const f of [fl, rl]) for (let i = 0; i < f.n; i += 4) { const a = f.face(i, f.RO[i]), b = f.face(i, f.RC[i]), c = f.face(i + 4, f.RO[i + 4]), d = f.face(i + 4, f.RC[i + 4]); seg(a, b); seg(a, c); seg(b, d); seg(a, d); }
  for (const [z, r] of [[FA, RF], [RA, RR]]) for (let i = 0; i < 24; i++) { const Q = (k, q) => [z + Math.cos(k / 24 * 6.2832) * q, .97, r + Math.sin(k / 24 * 6.2832) * q]; seg(Q(i, r), Q(i + 1, r)); seg(Q(i, r * .78), Q(i + 1, r * .78)); }
  const g = new THREE.Group(); car.rotation.y = Math.PI; g.add(car);
  return { group: g, cage, cockpit, steer: { piv, spin, tilt: .32 }, panes: [M.glass], car, body: bodyG, wheels, plate, bounds: new THREE.Box3().setFromObject(bodyG), eye: { x: .34, y: .872, z: -.300, yaw: .02, pitch: -.118 }, ...more, brake, run, lamp, paint, flame: [1.03, .185, .60], flame2: [-1.03, .185, .60] };
}
