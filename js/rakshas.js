// NIRMAL RAKSHAS ("the demon"): a Le Mans prototype let loose on the road. No model file: every panel is lofted from the lines below.
// Four separate wings stand round a narrow teardrop cabin, with open air channels between them from the nose to the tail.
// Points are [z, x, y]: z forward, x left, y up, metres. Only the left half is described; the right half is its mirror image.
import * as THREE from 'three';
import { carMat, makePlate } from './cars.js';
import { ln, spl, Mesher } from './loft.js';
import { fast } from './coupe.js';
import { own, tailLamp, twill, turn, badge, BASE, FONT } from './gran.js';
import { Trim, rbox } from './trim.js';
import { doorMirror } from './mirrors.js';
import { rakshasCabin } from './cabin_rakshas.js';

const FA = 1.52, RA = -1.53, RF = .345, RR = .372, AF = .380, AR = .402, PI = Math.PI, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

// ---------- body lines ----------
// the core: a narrow hull from the beak to the tail. Centre, crest, belt, side, undercut, floor
const Z0 = [2.425, 2.18, 1.80, 1.40, .98, .50, .05, -.40, -.90, -1.50, -2.08], cz = (a, b) => [a, b, ...Z0.slice(2)];
const CORE = [
  ln([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], [.308, .390, .475, .545, .612, .70, .74, .76, .755, .72, .62], Z0),
  ln([.050, .105, .155, .205, .27, .33, .35, .34, .29, .20, .12], [.306, .384, .468, .537, .602, .69, .725, .745, .745, .705, .61], cz(2.405, 2.175)),
  ln([.105, .175, .235, .32, .435, .505, .535, .525, .45, .32, .19], [.288, .353, .43, .50, .570, .625, .662, .682, .682, .64, .56], cz(2.362, 2.165)),
  ln([.110, .180, .24, .32, .43, .49, .505, .495, .425, .30, .18], [.235, .283, .33, .38, .42, .43, .43, .43, .43, .42, .42], cz(2.352, 2.160)),
  ln([.095, .15, .20, .27, .375, .435, .45, .44, .38, .27, .16], [.20, .21, .21, .21, .21, .21, .21, .21, .22, .26, .33], cz(2.345, 2.155)),
  ln([.080, .14, .19, .265, .38, .45, .465, .455, .39, .28, .17], [.165, .15, .14, .135, .135, .135, .135, .135, .14, .17, .28], cz(2.340, 2.150)),
];
// the canopy: a teardrop that runs into the engine cover. Centre, dome, cant rail, belt, tucked foot
const CZ = [1.00, .74, .44, .12, -.22, -.62, -1.08, -1.58, -2.06];
const CAB = [
  ln([0, 0, 0, 0, 0, 0, 0, 0, 0], [.610, .768, .922, 1.018, 1.048, 1.034, .980, .880, .760], CZ),
  ln([.19, .26, .305, .33, .33, .295, .225, .15, .085], [.602, .753, .902, .996, 1.026, 1.012, .958, .858, .742], CZ),
  ln([.355, .43, .465, .48, .475, .425, .325, .215, .125], [.585, .697, .812, .888, .920, .906, .862, .775, .675], CZ),
  ln([.437, .502, .528, .545, .542, .495, .395, .27, .165], [.572, .604, .638, .668, .688, .692, .685, .648, .578], CZ),
  ln([.425, .488, .515, .53, .525, .478, .378, .255, .15], [.55, .58, .61, .64, .66, .664, .655, .615, .545], CZ),
];
// a wing: inner foot, inner wall, inner crest, crest, outer crest, shoulder, flank, foot
const fz = (f, e) => [...f, 1.52, 1.18, .95, e], rz = (s, e) => [s, .10, -.35, -.90, -1.53, -2.05, e];
const FRONT = [
  ln([.43, .45, .50, .545, .55, .565, .60], [.345, .335, .25, .16, .14, .14, .14], fz([2.260, 2.100, 1.90], .72)),
  ln([.435, .46, .515, .56, .565, .585, .625], [.385, .425, .47, .49, .48, .43, .37], fz([2.275, 2.120, 1.90], .74)),
  ln([.475, .525, .595, .645, .655, .675, .715], [.418, .515, .625, .718, .700, .620, .525], fz([2.275, 2.130, 1.90], .80)),
  ln([.60, .655, .715, .765, .780, .795, .815], [.430, .530, .660, .775, .755, .665, .555], fz([2.235, 2.100, 1.88], .82)),
  ln([.78, .835, .885, .925, .925, .92, .91], [.415, .505, .625, .745, .725, .630, .520], fz([2.130, 2.020, 1.84], .80)),
  ln([.885, .93, .98, 1.012, 1.005, .985, .96], [.365, .435, .530, .610, .590, .500, .415], fz([2.020, 1.940, 1.80], .74)),
  ln([.90, .945, .992, 1.022, 1.012, .985, .955], [.27, .31, .38, .44, .42, .34, .28], fz([1.985, 1.910, 1.79], .68)),
  ln([.885, .925, .97, .995, .985, .96, .935], [.15, .15, .15, .15, .14, .14, .14], fz([1.970, 1.900, 1.785], .64)),
];
const REAR = [
  ln([.72, .70, .655, .61, .58, .585, .60], [.14, .14, .14, .14, .16, .28, .40], rz(.30, -2.24)),
  ln([.705, .69, .645, .60, .575, .585, .605], [.32, .36, .41, .48, .52, .53, .53], rz(.34, -2.31)),
  ln([.735, .715, .685, .655, .65, .665, .69], [.465, .545, .635, .73, .795, .765, .705], rz(.40, -2.37)),
  ln([.82, .80, .79, .79, .80, .805, .80], [.505, .595, .69, .80, .862, .832, .765], rz(.44, -2.39)),
  ln([.905, .905, .91, .925, .945, .935, .905], [.485, .565, .65, .755, .818, .785, .715], rz(.38, -2.37)),
  ln([.955, .962, .975, 1.0, 1.028, 1.008, .962], [.415, .46, .525, .605, .665, .655, .62], rz(.28, -2.34)),
  ln([.965, .968, .97, .985, 1.030, 1.005, .955], [.28, .295, .32, .37, .43, .47, .51], rz(.22, -2.29)),
  ln([.94, .945, .945, .96, .985, .95, .90], [.14, .14, .14, .14, .17, .28, .40], rz(.20, -2.22)),
];

// a lofted surface that can be asked where it is. mid(z): a point inside it, so its normals know which way is out
function hull(L, mid) {
  const f = fast(L), n = L[0].length - 1, C = [0, 0, 0];
  const u = (z, v) => { let a = 0, b = n; while (b - a > 1) { const m = (a + b) >> 1; f(m, v)[0] > z ? a = m : b = m; } let p = f(a, v)[0] - z, q = f(b, v)[0] - z; if (p < 0) return a; if (q > 0) return b; for (let i = 0; i < 7; i++) { const m = a + (b - a) * p / (p - q || 1), d = f(m, v)[0] - z; if (Math.abs(d) < 2e-5) return m; if (d > 0) { a = m; p = d; q *= .6; } else { b = m; q = d; p *= .6; } } return a + (b - a) * p / (p - q || 1); };
  const at = (a, v, h) => { const p = f(a, v); if (!h) return p; const e = .02, q = f(a + e, v), r = f(a, v + e), X = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], Y = [r[0] - p[0], r[1] - p[1], r[2] - p[2]]; C[0] = X[1] * Y[2] - X[2] * Y[1]; C[1] = X[2] * Y[0] - X[0] * Y[2]; C[2] = X[0] * Y[1] - X[1] * Y[0]; const l = Math.hypot(...C) || 1, m = mid(p[0]), s = C[1] * (p[1] - m[0]) + C[2] * (p[2] - m[1]) < 0 ? -h / l : h / l; return [p[0] + C[0] * s, p[1] + C[1] * s, p[2] + C[2] * s]; };
  const on = (z, v, h) => at(u(z, v), v, h), find = (z, k, want, a, b) => { const up = on(z, b)[k] > on(z, a)[k]; for (let i = 0; i < 14; i++) { const m = (a + b) / 2; (on(z, m)[k] < want) === up ? a = m : b = m; } return (a + b) / 2; };   // line where x (k = 1) or y (k = 2) has a wanted value
  return { f, n, u, at, on, find };
}
const core = hull(CORE, () => [0, .4]), cab = hull(CAB, () => [0, .5]), P = hull(FRONT, () => [.79, .40]), Q = hull(REAR, () => [.80, .42]);
// where a point of the front view lies on the front wing: the claws are drawn in this view
const face = (() => { const g = []; for (let i = 0; i <= 26; i++) for (let j = 0; j <= 40; j++) { const u = i / 26 * 3, v = 2.02 + j / 40 * 4.6, p = P.f(u, v); g.push([u, v, p[1], p[2]]); }
  return (x, y, h) => { let b = null, d = 9; for (const q of g) { const e = Math.hypot(q[2] - x, q[3] - y); if (e < d) { d = e; b = q; } } let [u, v] = b; for (let k = 0; k < 6; k++) { const p = P.f(u, v), a = P.f(u + .01, v), c = P.f(u, v + .01), ax = (a[1] - p[1]) * 100, ay = (a[2] - p[2]) * 100, bx = (c[1] - p[1]) * 100, by = (c[2] - p[2]) * 100, D = ax * by - ay * bx || 1e-6, ex = x - p[1], ey = y - p[2]; u = clamp(u + clamp((ex * by - ey * bx) / D, -.4, .4), 0, 3.3); v = clamp(v + clamp((ax * ey - ay * ex) / D, -.4, .4), 2.02, 7); } return P.at(u, v, h); }; })();
const arch = q => { for (const [z, r, c] of [[FA, AF, RF], [RA, AR, RR]]) { const a = q[0] - z, b = q[2] - c, d = Math.hypot(a, b); if (d < r && q[1] > .84) { const k = r / Math.max(d, 1e-4); return [z + a * k, q[1], c + b * k]; } } return null; };

// ---------- wheels: carbon turbine blades in a metal ring, with the hot disc glowing behind them ----------
const wheel = mats => (r, h, front) => {
  const g = new THREE.Group(), T = new Trim(), R = r * .815, f = h - (front ? .012 : .020), dish = front ? .040 : .075;
  T.add('tyre', turn([[R, -h + .02], [R + .012, -h], [r - .024, -h - .003], [r - .007, -h + .018], [r, -h + .040], [r, h - .040], [r - .007, h - .018], [r - .024, h + .003], [R + .012, h], [R, h - .02]], 80), 1);
  T.add('steel', turn([[R - .030, f - .055], [R - .030, f - .012], [R - .018, h - .006], [R + .003, h - .002], [R + .006, h - .014]], 80), 1); T.add('line', turn([[R - .0315, f - .010], [R - .026, f - .0045], [R - .021, h - .0065]], 80), 1);
  T.add('matt', turn([[R - .004, -h + .02], [R - .016, -h + .05], [R - .030, f - .055]], 56), 1);
  const N = front ? 11 : 9, q0 = .058, q1 = R - .026, sweep = front ? .62 : .34, fill = front ? .60 : .80, lift = front ? .020 : .015, depth = t => f - .006 - dish * Math.pow(1 - t, front ? 1.7 : 2.4);
  for (let k = 0; k < N; k++) { const a0 = k / N * PI * 2, B = (t, e, o = 0) => { const q = q0 + (q1 - q0) * t, a = a0 + sweep * Math.pow(t, 1.2) + e * PI / N * (front ? fill * (.62 + .38 * t) : fill + .12 * (1 - t)); return [depth(t) + e * lift * (.35 + .65 * Math.sin(PI * Math.min(1, t * 1.15))) - o, Math.cos(a) * q, Math.sin(a) * q]; };
    T.sheet('blade', 5, 14, (i, j) => B(j, i * 2 - 1), 1); T.sheet('matt', 1, 14, (i, j) => B(j, 1, i * .016), 1); T.sheet('steel', 1, 14, (i, j) => { const p = B(j, 1), q = B(j, 1 - .05); return i ? [q[0] + .0012, q[1], q[2]] : [p[0] + .0012, p[1], p[2]]; }, 1); T.sheet('blade', 1, 14, (i, j) => B(j, -1, i * .016), 1); }
  T.add('steel', turn([[0, f - dish + .012], [.034, f - dish + .012], [.050, f - dish + .006], [.064, f - dish - .010], [.066, f - dish - .05]], 40), 1); T.add('nut', turn([[0, f - dish + .040], [.020, f - dish + .040], [.027, f - dish + .034], [.031, f - dish + .010]], 6), 1); T.add('steel', turn([[0, f - dish + .044], [.011, f - dish + .044], [.012, f - dish + .036]], 20), 1);
  T.build(mats, g); return g; };

export function buildRakshas() {
  const C = (r, g, b) => ({ value: new THREE.Color(r, g, b) }), brake = C(.1, .002, .001), run = C(.16, .003, .001), lamp = C(6, 6.2, 6.8), ember = C(2.4, .10, .025), heat = C(1.0, .115, .011), paint = new THREE.Color(.38, .006, .008);
  const weave = 'vec4 b=vec4(uColor*twill(vec2(vO.x+vO.y*.5,vO.z+vO.y)),uAlpha);';
  const M = {
    paint: carMat({ color: [1, 1, 1], rough: .28, metal: .30, coat: 1 }), carbon: own({ color: [.062, .062, .068], rough: .40, metal: .18, coat: .42 }, twill, [[BASE, weave]]), blade: own({ color: [.050, .050, .055], rough: .34, metal: .25, coat: .5 }, twill, [[BASE, 'vec4 b=vec4(uColor*twill(vO.yz),uAlpha);']]),
    matt: carMat({ color: [.006, .006, .007], rough: .8 }), glass: carMat({ color: [.006, .006, .008], rough: .03, alpha: .72 }), gloss: carMat({ color: [.004, .004, .005], rough: .05, coat: 1 }), mir: carMat({ color: [.55, .57, .60], rough: .02, metal: 1 }), steel: carMat({ color: [.42, .41, .40], rough: .24, metal: 1 }), edge: carMat({ color: [.16, .16, .17], rough: .36, metal: .6, coat: .5 }),
    line: carMat({ color: [.70, .69, .66], rough: .32, metal: .35, coat: .6 }), tyre: carMat({ color: [.011, .011, .012], rough: .85 }), caliper: carMat({ color: [.48, .008, .008], rough: .35, coat: .6 }), nut: carMat({ color: [.48, .010, .010], rough: .25, metal: .6 }),
    lamp: carMat({ color: [.5, .5, .5], emis: lamp }), tail: tailLamp(run), brake: carMat({ color: [.08, .004, .004], rough: .2, coat: 1, emis: brake }), ember: carMat({ color: [.1, .01, .005], emis: ember }),
    lit: own({ color: [.36, .34, .33], rough: .28, metal: .9 }, '', [['c+=uEmis;', 'c+=b.rgb*vec3(2.6,.10,.035)*smoothstep(.98,.52,vO.y);']]),                      // engine metal in the red light of the bay
    disc: own({ color: [.22, .21, .20], rough: .34, metal: 1, emis: heat }, '', [['c+=uEmis;', 'float rd=length(vO.yz); c+=uEmis*smoothstep(.150,.262,rd)*(.75+.25*sin(atan(vO.y,vO.z)*36.));']]),   // brake disc, hotter towards its edge
  };
  M.paint.uniforms.uColor.value = paint;
  const car = new THREE.Group(), bodyG = new THREE.Group(), W = new Trim(), wheels = {}; car.add(bodyG);

  // ---------- helpers ----------
  const skin = (m, S, u0, u1, v0, v1, nu, nv, o) => W.grid(m, nu, nv, (i, j) => S.at(u0 + (u1 - u0) * i, v0 + (v1 - v0) * j, 0), o), cut = { cut: arch };
  const patch = (m, S, A, B, h, nu = 24, nv = 4) => W.grid(m, nu, nv, (i, j) => { const a = spl(A, i * (A.length - 1)), b = spl(B, i * (B.length - 1)); return S.on(a[0] + (b[0] - a[0]) * j, a[1] + (b[1] - a[1]) * j, h); });
  const seam = (S, A, w = .006, k = .0022) => patch('matt', S, A.map(p => [p[0] + w / 2, p[1]]), A.map(p => [p[0] - w / 2, p[1]]), k, 30, 1);
  const gash = (m, S, A, w, h, nv = 2) => { const n = 26; W.grid(m, n, nv, (i, j) => { const p = spl(A, i * (A.length - 1)), k = w * Math.pow(Math.sin(PI * clamp(.04 + .92 * i)), .6); return S.on(p[0] + (j - .5) * k, p[1], h); }); };         // a claw mark: a strip that tapers to both ends
  // thin plate standing on edge: outline in [z, y], x a number or function of z and y
  const plate2 = (m, pts, x, t) => W.slab(m, pts.map(p => [p[0], typeof x === 'function' ? x(p[0], p[1]) : x, p[1]]), [0, t, 0]);
  const lipOf = (S, m, u, v0, v1, d, back, n = 60) => W.grid(m, n, 3, (i, j) => { const v = v0 + (v1 - v0) * i, q = S.at(u, v, j < .1 ? 0 : -d * j * .5 - .001), s = Math.sin(j * PI / 2); return [q[0] + back * s, q[1], q[2]]; });     // rolled edge of an open shell

  // ---------- the core: beak, hull sides, channels' inner walls ----------
  skin('paint', core, 0, 4.05, 0, 2, 60, 14); skin('carbon', core, 0, 10, 3, 5, 120, 9); skin('paint', core, 0, 3.0, 2, 3, 30, 5); skin('carbon', core, 3.0, 10, 2, 3, 90, 5); gash('gloss', core, [[2.335, .95], [2.26, 1.25], [2.14, 1.55]], .034, .002);
  W.grid('carbon', 24, 3, (i, j) => mix(core.f(0, i * 5), [2.415, 0, .23], j)); W.grid('carbon', 16, 2, (i, j) => mix(core.f(10, i * 5), [-2.08, 0, .45], j));
  patch('gloss', core, [[1.10, 0], [1.10, 1], [1.07, 2]], [[.97, 0], [.97, 1], [.97, 2]], .002, 20, 3);                                                                  // scuttle
  patch('carbon', core, [[2.30, 0], [1.6, 0], [1.08, 0]], [[2.30, .02], [1.6, .55], [1.08, .72]], .004, 40, 4); for (const s of [0]) patch('line', core, [[2.30, .02], [1.6, .55], [1.08, .72]], [[2.31, .10], [1.6, .60], [1.08, .755]], .0045, 40, 1);
  W.sweep('gloss', [[.02, .652, .93], [.20, .668, .905], [.36, .672, .85]], .0035, .006, { one: 1, n: 16, k: 8 }); W.sweep('carbon', [[.02, .640, .955], [.10, .652, .945], [.20, .674, .905]], .007, .004, { one: 1, n: 14, k: 8 });

  // ---------- front wings ----------
  const vb = u => 1.6 * THREE.MathUtils.smoothstep(u, 2.3, 4.1); W.grid('paint', 120, 32, (i, j) => { const b = vb(i * 6); return P.at(i * 6, b + (5 - b) * j, 0); }, cut); W.grid('carbon', 56, 8, (i, j) => { const u = 2.3 + i * 3.7; return P.at(u, vb(u) * j, 0); }); W.grid('line', 56, 1, (i, j) => { const u = 2.45 + i * 3.5; return P.at(u, Math.max(0, vb(u) - .015 + .03 * j), .0025); }); skin('carbon', P, 0, 6, 5, 7, 120, 8, cut);
  W.grid('paint', 50, 7, (i, j) => { const e = P.f(0, i * 5.4); return [e[0] + .016 * Math.sin(PI * j) - .05 * j * j, e[1], e[2] + (.328 - e[2]) * j]; });          // the rolled brow over the mouth
  W.grid('matt', 40, 5, (i, j) => { const e = P.f(0, i * 5.4); return [e[0] - .05 - j * .42, e[1] + (j > 0 ? 0 : 0), .328 - .02 * j]; });
  // rolled lips of the wheel openings, and the inner liners
  for (const [S, z, r, c, a0, a1] of [[P, FA, AF, RF, -.52, PI + .50], [Q, RA, AR, RR, -.56, PI + .20]]) { const pr = [[-.004, -.09], [-.004, .004], [.008, .007], [.026, .004], [.044, -.002]];
    W.grid('carbon', 60, 12, (i, j) => { const s = spl(pr, j * 4), a = a0 + (a1 - a0) * i, q = r + s[0], zz = z + Math.cos(a) * q, y = c + Math.sin(a) * q, v = S.find(zz, 2, y, 3.6, 7), p = S.on(zz, v); return [zz, p[1] + s[1], y]; }); }
  W.add('matt', new THREE.CylinderGeometry(AF + .004, AF + .004, .255, 44, 1, true, -.52, PI + 1.02).rotateZ(PI / 2).translate(.8325, RF, FA)); W.add('matt', new THREE.CylinderGeometry(AR + .004, AR + .004, .29, 36, 1, true, -.55, 2.75).rotateZ(PI / 2).translate(.825, RR, RA));
  // the back edge: a rolled lip, a dark exit and two upright vanes
  lipOf(P, 'carbon', 6, 0, 7, .016, .05); W.grid('matt', 24, 8, (i, j) => { const a = P.at(5.6, i * 3.5, -.01), b = P.at(5.6, 7 - i * 3.5, -.01); return mix(a, b, j); }); for (const x of [.72, .80, .88]) plate2('carbon', [[.93, .15], [.72, .15], [.80, .36], [.86, .50], [.93, .50]], x, .006);
  // louvres over the tyre: the pressure escapes through the top of the wing
  patch('matt', P, [[1.77, 2.45], [1.52, 2.35], [1.24, 2.45]], [[1.72, 3.75], [1.52, 3.85], [1.26, 3.75]], .003, 30, 10);
  for (let k = 0; k < 7; k++) { const z = 1.765 - k * .073; W.grid('carbon', 14, 4, (i, j) => { const v = 2.42 + i * 1.38; return P.on(z - .035 * i - j * .052, v, .004 + .020 * Math.sin(j * 1.9)); }); W.grid('edge', 14, 1, (i, j) => { const v = 2.42 + i * 1.38; return P.on(z - .035 * i - .052 - j * .003, v, .0235); }); }

  // ---------- the face: three claws of light a side, slashing down to the middle ----------
  const CLAW = [[[.560, .500], [.65, .553], [.78, .640], [.915, .700]], [[.565, .438], [.67, .472], [.81, .548], [.962, .592]], [[.66, .402], [.76, .432], [.87, .475], [.968, .505]]];
  CLAW.forEach((c, k) => { const strip = (m, w, h, o = 0, a = 0, b = 1, nv = 2) => W.grid(m, 34, nv, (i, j) => { const t = a + (b - a) * i, p = spl(c, t * 3), q = spl(c, Math.min(3, t * 3 + .05)), r = spl(c, Math.max(0, t * 3 - .05)), dx = q[0] - r[0], dy = q[1] - r[1], l = Math.hypot(dx, dy), g = w * Math.pow(Math.sin(PI * clamp(.06 + .86 * i)), .55), e = (j - .5) * g + o * (.4 + .6 * Math.sin(PI * i)); return face(p[0] - dy / l * e, p[1] + dx / l * e, typeof h === 'function' ? h(j) : h); });
    strip('gloss', .044, .003); strip('lamp', .0125, j => .008 + .010 * Math.sin(PI * j), -.004, .03, .97, 3); strip('paint', .010, j => .003 + .020 * j, .020); strip('gloss', .008, j => .023 - .018 * j, .028); });
  // the bridge between beak and wing, in two layers: air leaves the mouth through the slot between them
  const xc = (z, y) => core.on(z, core.find(z, 2, y, 1.6, 5))[1] - .012, xp = (z, y) => P.on(z, P.find(z, 2, y, 0, 2.4))[1] + .012;
  const span = (m, Z, Y, nu, h = 0) => W.grid(m, 14, nu, (i, j) => { const z = spl(Z.map(v => [v]), j * (Z.length - 1))[0], y = spl(Y.map(v => [v]), j * (Y.length - 1))[0], a = xc(z, y), b = xp(Math.min(z, 2.24), y); return [z - .06 * Math.sin(PI * i) * (1 - j), a + (b - a) * i, y - .018 * Math.sin(PI * i) + h]; });
  span('paint', [2.30, 2.31, 2.27, 2.05, 1.80, 1.62], [.332, .346, .362, .425, .470, .492], 26); span('matt', [2.30, 2.0, 1.62], [.330, .400, .478], 8); span('carbon', [1.62, 1.615], [.492, .478], 1); span('carbon', [1.84, 1.60, 1.34, 1.15, 1.0], [.400, .400, .300, .185, .142], 18);
  { const top = (z, i, h) => { const Z = [2.30, 2.31, 2.27, 2.05, 1.80, 1.62], j = (() => { let a = .4, b = 1; for (let k = 0; k < 16; k++) { const m = (a + b) / 2; spl(Z.map(v => [v]), m * 5)[0] > z ? a = m : b = m; } return (a + b) / 2; })(), y = spl([.332, .346, .362, .425, .470, .492].map(v => [v]), j * 5)[0], a = xc(z, y), b = xp(Math.min(z, 2.24), y); return [z, a + (b - a) * i, y - .018 * Math.sin(PI * i) + h]; };
    for (const [a, b] of [[.050, .066], [.934, .950]]) W.grid('matt', 24, 1, (i, j) => top(2.24 - i * .61, a + (b - a) * j, .0022)); for (let k = 0; k < 3; k++) for (const [m, d, w, h] of [['matt', 0, .034, .0024], ['edge', -.018, .007, .0045]]) W.grid(m, 18, 2, (i, j) => top(1.93 - k * .085 - .060 * i + d + (j - .5) * w * Math.pow(Math.sin(PI * clamp(.05 + .9 * i)), .6), .20 + .60 * i, h)); }   // panel gaps, and three claw slots
  // mouth: a deep dark throat with a mesh, hung with fangs
  W.grid('matt', 20, 6, (i, j) => [1.96 - .05 * i, .10 + i * .80, .09 + j * .30]); for (let k = 0; k < 5; k++) W.bar('edge', [1.985, .16, .125 + k * .042], [1.95, .86, .125 + k * .042], .006, .010); for (let k = 0; k < 9; k++) W.bar('edge', [1.985 - k * .004, .20 + k * .08, .10], [1.985 - k * .004, .20 + k * .08, .33], .004, .008);
  for (const [x, z, y, s] of [[.285, 2.315, .352, 1], [.475, 2.275, .345, .92], [.655, 2.195, .338, .80], [.800, 2.095, .335, .66]]) { const pts = [[x + .012, y, z - .060], [x + .008, y - .075, z - .022], [x, y - .16, z - .018], [x - .016, .096, z - .050]]; W.sweep('carbon', pts, t => (.022 * Math.pow(1 - t, .8) + .0018) * s, t => (.060 * Math.pow(1 - t, .75) + .004) * s, { up: [0, 0, 1], n: 26, k: 16 }); W.tube('line', pts.map((p, i) => [p[0], p[1], p[2] + [.060, .050, .034, .006][i] * s]), .0018, { n: 20, k: 5 }); }
  // splitter: a wide blade, a second one above it, fences and an accent edge
  const zs = x => 2.415 - .12 * x * x - .25 * Math.pow(x, 7), blade = (m, X, back, y, t, c, e) => { const E = i => [zs(i * X) - back, i * X]; W.grid(m, 44, 3, (i, j) => { const p = E(i); return [p[0] - j * c(i * X, p[0]), p[1], y]; }); W.grid(m, 44, 3, (i, j) => { const p = E(i); return [p[0] - j * c(i * X, p[0]), p[1], y - t]; }); W.grid(e || m, 44, 3, (i, j) => { const p = E(i); return [p[0] + .004 * Math.sin(PI * j), p[1] + .002 * Math.sin(PI * j), y - t * j]; }); W.grid(m, 2, 1, (i, j) => { const p = E(1); return [p[0] - i * c(X, p[0]), p[1], y - t * j]; }); };
  blade('carbon', .990, 0, .082, .016, (x, z) => z - (x < .58 ? 1.10 : 1.93), 'line'); blade('carbon', .930, .045, .122, .010, () => .11, 'edge');
  for (const x of [.36, .56, .74]) plate2('carbon', [[zs(x) - .02, .082], [zs(x) - .06, .134], [zs(x) - .17, .134], [zs(x) - .19, .082]], x, .006);
  plate2('carbon', [[2.060, .066], [2.030, .185], [1.94, .275], [1.80, .275], [1.80, .066]], .984, .009); plate2('line', [[2.063, .070], [2.034, .184], [2.028, .182], [2.056, .070]], .983, .011);
  // dive planes
  for (const [y0, y1, z0, z1] of [[.245, .345, 2.00, 1.76], [.375, .470, 1.985, 1.775]]) { const D = (i, j) => { const z = z0 + (z1 - z0) * i, y = y0 + (y1 - y0) * Math.pow(i, 1.5), p = P.on(z, P.find(z, 2, y, 3.5, 7)); return [z - j * .012, Math.min(1.038, p[1] - .012 + j * (.030 + .075 * Math.sin(PI * (.18 + .62 * i)))), y + .012 * j * j]; }; W.grid('carbon', 14, 4, D); W.grid('carbon', 14, 4, (i, j) => { const p = D(i, j); return [p[0], p[1], p[2] - .006]; }); W.grid('line', 14, 1, (i, j) => { const p = D(i, 1); return [p[0], p[1] + .0005, p[2] - .006 * j]; }); W.grid('edge', 4, 1, (i, j) => { const p = D(0, i); return [p[0] + .0005, p[1], p[2] - .006 * j]; }); }

  // ---------- floor, with a turned-up blade in the gap between the wings ----------
  const deck = (z0, z1, w0, w1, y0 = .138, y1 = y0) => { W.grid('carbon', 10, 6, (i, j) => [z0 + (z1 - z0) * j, i * (w0 + (w1 - w0) * j), y0 + (y1 - y0) * j]); W.grid('matt', 4, 2, (i, j) => [z0 + (z1 - z0) * j, i * (w0 + (w1 - w0) * j), .100]); W.grid('carbon', 1, 6, (i, j) => [z0 + (z1 - z0) * j, w0 + (w1 - w0) * j, .100 + i * (y0 - .100 + (y1 - y0) * j)]); };
  deck(1.93, 1.08, .58, .58); deck(1.08, -1.08, .975, .975); deck(-1.08, -1.60, .60, .60); W.grid('carbon', 6, 1, (i, j) => [1.08, .58 + i * .395, .100 + j * .038]);
  W.grid('carbon', 40, 8, (i, j) => { const z = 1.02 - i * 2.05, k = Math.sin(PI * i); return [z, .955 + .045 * j + .018 * j * k, .118 + .085 * Math.pow(j, 1.8) * (.35 + .65 * k)]; }); W.grid('line', 40, 2, (i, j) => { const z = 1.02 - i * 2.05, k = Math.sin(PI * i); return [z, 1.0 + .018 * k + .003 * Math.sin(PI * j), .118 + .085 * (.35 + .65 * k) + .005 * j]; });
  for (const [x, z] of [[.70, .60], [.79, .57], [.88, .54]]) W.grid('carbon', 8, 8, (i, j) => [z - i * .17 - .07 * j, x + .035 * i * i + .02 * j, .138 + j * (.20 - .05 * i)]);           // turning vanes

  // ---------- rear wings ----------
  skin('paint', Q, 0, 6, 1.75, 5, 124, 24, cut); skin('carbon', Q, 0, 6, 0, 1.75, 90, 9); skin('carbon', Q, 0, 6, 5, 7, 124, 8, cut);
  lipOf(Q, 'edge', 0, 0, 7, .020, -.05); lipOf(Q, 'edge', 6, 0, 7, .014, .04); W.grid('matt', 50, 24, (i, j) => Q.at(3.2 + j * 2.78, i * 7, -.012), cut);                            // lips at both ends, dark lining behind the tyre
  // the intake: a dark duct with raked blades
  W.grid('matt', 24, 8, (i, j) => mix(Q.at(.95, i * 3.5, -.01), Q.at(.95, 7 - i * 3.5, -.01), j)); for (const k of [.30, .52, .74]) W.grid('carbon', 8, 6, (i, j) => { const u = .06 + j * .7, a = Q.at(u, 1.0 + k * 1.2, -.012), b = Q.at(u, 6.6 - k * 1.7, -.012), q = mix(a, b, i); return [q[0], q[1], q[2]]; });
  // claw marks cut into the flank, louvres over the rear tyre
  for (let k = 0; k < 3; k++) { const A = [[-.30 - k * .165, 4.22 + k * .04], [-.42 - k * .165, 4.75], [-.60 - k * .165, 5.45], [-.66 - k * .15, 5.85]]; gash('matt', Q, A, .058, .0025, 3); gash('edge', Q, A.map(p => [p[0] - .026, p[1]]), .010, .005); gash('gloss', Q, A.map(p => [p[0] + .012, p[1]]), .016, .0045); }
  patch('matt', Q, [[-1.28, 2.45], [-1.55, 2.35], [-1.86, 2.45]], [[-1.28, 3.75], [-1.55, 3.85], [-1.86, 3.75]], .003, 30, 10); for (let k = 0; k < 7; k++) { const z = -1.285 - k * .080; W.grid('carbon', 14, 4, (i, j) => Q.on(z - j * .058, 2.42 + i * 1.38, .004 + .022 * Math.sin(j * 1.9))); W.grid('edge', 14, 1, (i, j) => Q.on(z - .058 - j * .003, 2.42 + i * 1.38, .0255)); }
  for (const [S, a, b] of [[P, 1.15, .76], [Q, .27, -1.08]]) W.grid('line', 40, 3, (i, j) => S.on(a + (b - a) * i, 4.985 + .05 * j, .0015 + .003 * Math.sin(PI * j)));                    // accent where paint meets carbon

  // ---------- canopy ----------
  skin('glass', cab, 0, 3.2, 0, 1.96, 34, 14); skin('glass', cab, .30, 4.30, 2.10, 2.93, 40, 8); W.grid('gloss', 40, 3, (i, j) => cab.at(i * 5.15, 1.94 + .18 * j, .003)); skin('gloss', cab, 0, .30, 2.10, 2.95, 4, 6); skin('carbon', cab, 0, 8, 2.92, 4, 70, 6); skin('carbon', cab, 4.30, 5.15, 2.10, 2.93, 10, 8);
  skin('paint', cab, 3.2, 5.15, 0, 1.96, 24, 16); W.grid('gloss', 20, 1, (i, j) => cab.at(3.17 + j * .06, i * 1.96, .002)); skin('paint', cab, 5.15, 7.05, 0, .55, 24, 5); skin('carbon', cab, 5.15, 7.05, 2.25, 2.95, 24, 5); skin('paint', cab, 7.05, 8, 0, 2.93, 12, 20); W.grid('carbon', 24, 2, (i, j) => mix(cab.f(8, i * 4), [-2.07, 0, .62], j));
  seam(cab, [[.90, 2.02], [.86, 2.5], [.80, 3.0], [.78, 3.9]]); seam(cab, [[-.36, .9], [-.40, 2.02], [-.44, 2.5], [-.50, 3.0], [-.52, 3.9]]); seam(core, [[.78, 2.1], [.72, 3.0], [.62, 4.0]]); seam(core, [[-.52, 2.1], [-.50, 3.0], [-.42, 4.0]]);

  // ---------- engine under open louvres ----------
  for (let k = 0; k < 9; k++) { const u0 = 5.17 + k * .207, E = (v, j, h) => cab.at(u0 + j * .125, v, h + .020 * Math.sin(j * 1.7)); W.grid('carbon', 14, 4, (i, j) => E(.53 + i * 1.74, j, .001)); W.grid('carbon', 14, 4, (i, j) => E(.53 + i * 1.74, j, -.006)); W.grid('edge', 14, 1, (i, j) => E(.53 + i * 1.74, 1, .001 - .007 * j)); }
  W.grid('matt', 12, 12, (i, j) => { const z = -.70 - j * .92, x = cab.on(z, 3)[1] - .02; return [z, i * x, .56 + .10 * i * i]; }); W.grid('matt', 8, 6, (i, j) => { const x = cab.on(-.70, 3)[1] - .02; return [-.695, i * x, .56 + j * (.44 - .30 * i * i)]; });
  W.add('lit', rbox(.20, .20, .74, .03).translate(0, .70, -1.12), 1); W.add('lit', rbox(.085, .060, .70, .02).rotateZ(-.62).translate(.115, .800, -1.10)); for (let k = 0; k < 8; k++) { W.add('ember', rbox(.012, .012, .040, .004, 1).translate(.150, .815, -.82 - k * .083)); W.sweep('lit', [[.050, .845, -.82 - k * .083], [.075, .880, -.82 - k * .083], [.115, .862, -.82 - k * .083], [.150, .790, -.82 - k * .083]], .011, .011, { n: 12, k: 8 }); }
  for (const z of [-.90, -1.30]) { const x = z > -1 ? .285 : .235, y = z > -1 ? .775 : .735; W.add('lit', new THREE.TorusGeometry(.045, .024, 12, 28).rotateY(PI / 2).translate(x, y, z)); W.add('lit', new THREE.CylinderGeometry(.030, .044, .05, 24).rotateZ(-PI / 2).translate(x + .035, y, z)); W.add('ember', new THREE.TorusGeometry(.028, .005, 8, 24).rotateY(PI / 2).translate(x + .062, y, z)); W.sweep('lit', [[x, y + .045, z - .02], [x - .03, y + .07, z - .10], [x - .10, y + .02, z - .17]], .020, .020, { n: 14, k: 10 }); }
  W.sweep('ember', [[.19, .665, -.76], [.17, .660, -1.1], [.12, .655, -1.55]], .010, .010, { n: 14, k: 8 });

  // ---------- roof: two nostrils that run back into the shark fin ----------
  { const NZ = .02, top = (z, x) => cab.on(z, cab.find(z, 1, x, 0, 3))[2], S = (a, t, g = 0) => { const k = 1 - t, w = (.064 + g) * (1 - .72 * t), h = (.074 + g) * Math.pow(k, .75), q = a * PI, z = NZ - t * .80 + .050 * Math.sin(q) * k * k, x = Math.max(.004, .078 * (1 - .82 * t) + w * Math.sign(Math.cos(q)) * Math.pow(Math.abs(Math.cos(q)), .75)); return [z, x, top(Math.min(NZ, z), Math.min(x, .3)) - .008 + h * Math.pow(Math.sin(q), .8)]; };
    W.grid('paint', 26, 30, (i, j) => S(i, j)); W.grid('matt', 26, 3, (i, j) => { const p = S(i, 0, -.010); return [p[0] - j * .13, p[1], p[2] - j * .01]; }); W.grid('matt', 12, 8, (i, j) => { const p = S(i, 0, -.010), q = S(1 - i, 0, -.010); return [NZ - .10, p[1], p[2] + (.99 - p[2]) * j]; }); W.grid('edge', 26, 3, (i, j) => { const p = S(i, 0, -.010 * j); return [p[0] + .006 * Math.sin(PI * j), p[1], p[2]]; }); W.grid('ember', 20, 1, (i, j) => { const p = S(.08 + i * .84, 0, -.012); return [p[0] - .030 - j * .008, p[1], p[2]]; }); }
  const FT = [1.105, 1.135, 1.152, 1.160, 1.162, 1.158, 1.150].map(v => [v]), fin = (i, j, g = 0) => { const zb = -.34 - i * 1.70, z = zb - (.16 + .10 * i) * j, b = cab.on(Math.max(-2.05, zb), 0)[2] - .015, t = spl(FT, i * 6)[0]; return [z, (.0105 + g) * Math.pow(clamp(Math.sin(PI * clamp(i, .0, 1))), .45) * (1 - .45 * j) * Math.sqrt(Math.max(0, 1 - Math.pow(j, 14))), b + (t - b) * j]; };
  W.grid('carbon', 50, 14, (i, j) => fin(i, j * .78)); W.grid('paint', 50, 8, (i, j) => fin(i, .78 + j * .22, .0004)); W.grid('line', 50, 1, (i, j) => fin(.01 + i * .98, .772 + j * .014, .0014)); W.grid('tail', 10, 2, (i, j) => { const p = fin(1, .30 + i * .62); return [p[0] - .004, .0045 * (1 - 2 * Math.abs(j - .5)) + .001, p[2]]; });

  // ---------- tail: an open skeleton ----------
  const by = x => .712 - .055 * Math.pow(x / .95, 4), bz = x => -2.350 + .030 * Math.pow(x / .95, 4);                                                                    // the light beam from wing to wing
  W.grid('carbon', 50, 14, (i, j) => { const x = i * .950, a = j * PI * 2, c = Math.cos(a), s = Math.sin(a); return [bz(x) + .046 * Math.sign(c) * Math.pow(Math.abs(c), .6), x, by(x) + .028 * Math.sign(s) * Math.pow(Math.abs(s), .6)]; });
  W.grid('tail', 60, 3, (i, j) => { const x = i * .945; return [bz(x) - .0465 - .010 * Math.sin(PI * j), x, by(x) + .004 + .012 * j]; }); W.grid('brake', 60, 3, (i, j) => { const x = i * .945; return [bz(x) - .0465 - .006 * Math.sin(PI * j), x, by(x) - .018 + .014 * j]; });
  const RC = [[[.945, .606], [.85, .560], [.74, .515], [.632, .490]], [[.948, .535], [.86, .490], [.76, .446], [.648, .420]], [[.930, .462], [.86, .424], [.77, .385], [.668, .362]]];                       // three claws a side, the face again
  for (const c of RC) { const pt = (t, z) => { const p = spl(c, t * 3); return [p[0], p[1], z + .02 * Math.pow(p[0] / .95, 4)]; }, along = z => Array.from({ length: 9 }, (_, i) => pt(i / 8, z)); W.sweep('carbon', along(-2.345), t => .004 + .016 * Math.pow(Math.sin(PI * clamp(.10 + .82 * t)), .6), .034, { up: [0, 0, 1], n: 30, k: 12, flat: 3 }); W.sweep('tail', along(-2.374), t => .0015 + .0075 * Math.pow(Math.sin(PI * clamp(.05 + .9 * t)), .7), .010, { up: [0, 0, 1], n: 30, k: 8 }); }
  W.sweep('carbon', [[.605, .725, -2.33], [.618, .56, -2.345], [.655, .36, -2.335], [.70, .31, -2.30]], .012, .040, { up: [0, 0, 1], n: 24, k: 12, flat: 3 });
  // crash structure with the four pipes, plate under them
  W.add('carbon', rbox(.300, .275, .27, .035, 4).translate(0, .565, -2.215), 1); W.add('edge', rbox(.284, .259, .010, .030, 4).translate(0, .565, -2.352), 1); W.add('matt', rbox(.272, .247, .012, .026, 4).translate(0, .565, -2.354), 1); W.add('carbon', rbox(.330, .075, .22, .015).translate(0, .402, -2.265), 1);
  for (const x of [.066]) for (const y of [.506, .624]) { const pipe = (m, p, s = 40) => W.add(m, new THREE.LatheGeometry(p.map(q => new THREE.Vector2(...q)), s).rotateX(-PI / 2).translate(x, y, -2.33)); pipe('steel', [[.046, 0], [.050, .055], [.055, .078], [.0545, .084], [.050, .083], [.046, .070], [.044, .0]]); pipe('lit', [[.044, .062], [.041, .03], [.040, -.06]]); pipe('ember', [[.0, -.05], [.040, -.05]], 24); pipe('steel', [[.012, .02], [.016, .02], [.016, -.04]], 16); }
  // exposed suspension, seen in the channels
  for (const [a, b, r] of [[[.27, .335, -1.30], [.66, .300, -1.50], .011], [[.23, .335, -1.82], [.66, .300, -1.56], .011], [[.27, .520, -1.32], [.66, .500, -1.50], .010], [[.22, .520, -1.78], [.66, .500, -1.56], .010], [[.24, .600, -1.52], [.64, .340, -1.53], .013], [[.24, .400, -1.53], [.68, .372, -1.53], .020]]) W.tube('steel', [a, mix(a, b, .5), b], r, { n: 2, k: 10 });
  W.grid('carbon', 12, 8, (i, j) => [-1.25 - j * .7, .20 + i * .06, .28 + .02 * i + .26 * i]);
  // diffuser: a tall tunnel with deep strakes
  const dy = z => .102 + .262 * Math.pow(clamp((-1.50 - z) / .90), 1.25); W.grid('carbon', 12, 18, (i, j) => { const z = -1.50 - j * .90; return [z, i * .585, dy(z)]; }); W.grid('carbon', 10, 8, (i, j) => { const z = -1.99 - j * .41; return [z, .585 + i * .345, dy(z) - .02 * i]; }); W.grid('edge', 40, 2, (i, j) => [-2.402 - .003 * Math.sin(PI * j), i * .93, dy(-2.40) - .02 * Math.max(0, i * .93 - .585) / .345 + .010 * j - .002]); W.grid('carbon', 24, 3, (i, j) => { const z = -1.60 - j * .80; return [z, i * (j < .5 ? .585 : .585 + (j - .5) * .69), dy(z) + .012]; });
  for (const x of [.105, .235, .370, .510]) { plate2('carbon', [[-2.402, dy(-2.40)], [-2.425, .20], [-2.35, .078], [-1.72, .078], [-1.62, .110], [-2.0, dy(-2.0)]], x, .009); plate2('edge', [[-2.404, dy(-2.40)], [-2.427, .20], [-2.421, .197], [-2.398, dy(-2.40)]], x - .0008, .0106); }
  for (const x of [.66, .80, .925]) { plate2('carbon', [[-2.395, dy(-2.40) - .01], [-2.412, .20], [-2.34, .085], [-2.02, .085], [-2.02, dy(-2.02)]], x, .009); plate2('edge', [[-2.397, dy(-2.40) - .01], [-2.414, .20], [-2.408, .197], [-2.391, dy(-2.40) - .01]], x - .0008, .0106); }
  W.slab('brake', [[-2.40, 0, .300], [-2.40, .040, .300], [-2.40, .020, .215], [-2.40, 0, .205]], [.015, 0, 0]);

  // ---------- rear wing on two swan necks ----------
  const foil = (t, c, th) => { const a = t * PI * 2, x = (1 - Math.cos(a)) / 2, y = th * 2.6 * Math.sqrt(x) * (1 - x) * (a < PI ? .5 : -1); return [c * (.5 - x), c * y - .07 * c * Math.sin(x * PI)]; }, wing = (G, m, z0, y0, c, tilt, half, bow = .03) => G.grid(m, 36, 30, (i, j) => { const f = foil(j, c, .11), cs = Math.cos(tilt), sn = Math.sin(tilt); return [z0 + f[0] * cs + f[1] * sn - .03 * i * i, i * half, y0 - f[0] * sn + f[1] * cs - bow * Math.pow(i, 4)]; });
  wing(W, 'carbon', -2.105, 1.072, .27, .10, .925);
  for (const y of [0]) { const O = [[-1.50, .80], [-1.64, .905], [-1.80, 1.012], [-1.94, 1.090], [-2.05, 1.108], [-2.14, 1.086]], Th = [.20, .115, .078, .060, .050, .040], N = (t, k) => { const p = spl(O, t), a = spl(O, Math.max(0, t - .05)), b = spl(O, Math.min(5, t + .05)), l = Math.hypot(b[0] - a[0], b[1] - a[1]), w = spl(Th.map(v => [v]), t)[0] / 2 * k; return [p[0] - (b[1] - a[1]) / l * w, p[1] + (b[0] - a[0]) / l * w]; };
    W.grid('carbon', 30, 12, (i, j) => { const a = j * PI * 2, q = N(i * 5, Math.cos(a)); return [q[0], .665 + .009 * Math.sin(a), q[1]]; }); }
  // end plates: a blade that drops to the shoulder of the wing below
  W.grid('carbon', 24, 12, (i, j) => { const k = j, z = -1.93 - i * (.47 - .16 * k) - .10 * k, y = 1.115 - .045 * Math.pow(1 - i, 2) * 1 - k * .205; return [z, .930 + .012 * Math.sin(PI * k) - .004, y]; }); W.grid('carbon', 24, 12, (i, j) => { const k = j, z = -1.93 - i * (.47 - .16 * k) - .10 * k, y = 1.115 - .045 * Math.pow(1 - i, 2) - k * .205; return [z, .920 + .012 * Math.sin(PI * k) - .004, y]; });
  W.grid('line', 24, 1, (i, j) => [-1.93 - i * .47, .9155 + .011 * j, 1.1155 - .045 * Math.pow(1 - i, 2)]); W.grid('tail', 10, 1, (i, j) => [-2.401 + .06 * i * .55 - .002, .917 + .008 * j + .012 * Math.sin(PI * i * .8), 1.105 - i * .15]);

  // ---------- mirrors on the back of the front wings ----------
  W.sweep('carbon', [[.800, .640, .965], [.800, .672, .940], [.804, .705, .905]], .050, .014, { n: 14, k: 14, flat: 2.6 }); const looking = doorMirror(W, { at: [.805, .742, .845], yaw: .27, w: .205, h: .082, depth: .165, b: .006, e: .60, rise: -.010, out: .010, top: 'paint', low: 'carbon', rim: 'edge' });

  // ---------- small print ----------
  const plaque = (w, h, px, draw, o, p, ry, rx = 0) => { const b = badge(w, h, px, draw, o); b.position.set(...p); b.rotation.set(rx, ry, 0, 'YXZ'); b.name = 'mark'; bodyG.add(b); };
  plaque(.115, .115, 384, (x, w) => { const k = w / 100, tri = (...p) => { x.beginPath(); p.forEach(([a, b], i) => i ? x.lineTo(a * k, b * k) : x.moveTo(a * k, b * k)); x.fill(); }; x.fillStyle = '#e9e6df'; for (const s of [1, -1]) { const m = v => v.map(([a, b]) => [50 + s * a, b]); tri(...m([[8, 34], [22, 30], [36, 4], [40, 26], [30, 46], [6, 42]])); tri(...m([[4, 50], [30, 48], [22, 58], [10, 60]])); tri(...m([[1, 60], [9, 68], [20, 64], [14, 92], [8, 74], [1, 78]])); } }, { rough: .25, metal: .6 }, [0, .4735, 1.835], 0, -PI / 2 + .20);      // the mask on the beak
  for (const s of [1, -1]) plaque(.50, .075, 1024, (x, w, h) => { x.fillStyle = '#e9e6df'; x.font = `italic 800 128px ${FONT}`; x.letterSpacing = '22px'; x.fillText('RAKSHAS', w / 2 + 10, h * .54); }, {}, [s * .0125, 1.015, -1.52], s * PI / 2);

  // ---------- wheels ----------
  const make = wheel(M); for (const [k, sx, z, r, w] of [['LF', 1, FA, RF, .285], ['RF', -1, FA, RF, .285], ['LB', 1, RA, RR, .345], ['RB', -1, RA, RR, .345]]) {
    const p = new THREE.Group(), sp = new THREE.Group(), t = make(r, w / 2, z > 0), B = new Mesher(); p.position.set((.985 - w / 2) * sx, r, z); p.add(sp); if (sx < 0) t.rotation.y = PI; sp.add(t);
    const q = w / 2 - (z > 0 ? .115 : .150), R = r * .715; B.put('disc', turn([[.075, .016], [R, .016], [R, -.016], [.075, -.016]], 64).translate(q * sx, 0, 0)); B.put('caliper', new THREE.TorusGeometry(r * .60, .034, 10, 18, 1.0).rotateZ(z > 0 ? 2.6 : -.5).rotateY(PI / 2).scale(1.35, 1, 1).translate((q + .002) * sx, 0, 0)); B.build(M, p); car.add(p); wheels[k] = { piv: p, spin: sp, r }; }

  // ---------- the air brake: the upper flap of the wing. It lies flat at speed and stands up when you brake ----------
  const flap = new THREE.Group(), A = new Trim(); flap.position.set(0, 1.083, -2.252);
  wing(A, 'carbon', -.080, .006, .160, .05, .905, .028); A.grid('line', 36, 1, (i, j) => [-.1595 - .03 * i * i - .0015, i * .905, .0015 - .028 * Math.pow(i, 4) + .005 * j]); for (const x of [.14, .46, .78]) A.add('steel', rbox(.012, .030, .060, .004).translate(x, -.012, -.030));
  A.build(M, flap); bodyG.add(flap);
  { const under = badge(.60, .085, 1024, (x, w, h) => { x.fillStyle = '#ff2a18'; x.font = `italic 800 120px ${FONT}`; x.letterSpacing = '34px'; x.fillText('RAKSHAS', w / 2 + 16, h * .54); }, { emis: { value: new THREE.Color(0, 0, 0) } }); under.material.fragmentShader = under.material.fragmentShader.replace('c+=uEmis;', 'c+=b.rgb*uEmis;'); under.material.uniforms.uEmis = brake; under.position.set(0, -.0165, -.082); under.rotation.set(PI / 2 - .0, PI, 0, 'YXZ'); under.name = 'mark'; flap.add(under); }
  let ang = .10, was = 0, hot = 0; flap.rotation.x = ang;
  const live = G => { const dt = clamp(G.time - was, 0, .05), v = clamp((G.v - 25) / 45); was = G.time; const want = G.brk > .25 && G.v > 6 ? 1.12 * clamp(.55 + G.brk * .6) : .26 * (1 - v) + .02; ang += (want - ang) * (1 - Math.exp(-dt * 16)); flap.rotation.x = ang; hot += ((G.brk > .1 ? 1 : 0) * clamp(G.v / 40) - hot) * (1 - Math.exp(-dt * (G.brk > .1 ? 2.2 : .5))); heat.value.setRGB(1.1 + 5 * hot, .13 + 1.2 * hot, .012 + .16 * hot); const e = 1.5 + 2.6 * Math.max(0, G.thr) * clamp(G.rpm / 9000); ember.value.setRGB(e, e * .045, e * .011); };

  // ---------- put it together ----------
  const { cockpit, piv, spin, ...more } = rakshasCabin(car, bodyG, core, cab); cockpit.glass(looking); W.build(M, bodyG);
  const plate = makePlate(.265, .058); plate.position.set(0, .402, -2.378); plate.rotation.y = PI; bodyG.add(plate);
  // coarse wire cage for the garage hologram
  const cage = [], seg = (a, b) => { for (const s of [1, -1]) cage.push(a[1] * s, a[2], a[0], b[1] * s, b[2], b[0]); }, steps = (a, b, d) => Array.from({ length: Math.round((b - a) / d) + 1 }, (_, i) => a + i * d);
  const net = (S, us, vs, skip) => { for (let j = 0; j < vs.length; j++) for (let i = 0; i < us.length; i++) { const p = S(us[i], vs[j]); if (skip && skip(p)) continue; for (const [a, b] of [[1, 0], [0, 1], (i + j) % 2 ? [1, 1] : [-1, 1]]) if (us[i + a] !== undefined && vs[j + b] !== undefined) { const q = S(us[i + a], vs[j + b]); if (!(skip && skip(q))) seg(p, q); } } };
  net(core.f, steps(0, 10, .4), steps(2, 5, 1)); net(core.f, steps(0, 4, .4), steps(0, 2, 1)); net(cab.f, steps(0, 8, .33), steps(0, 3, .6)); net(P.f, steps(0, 6, .4), steps(0, 7, .7), arch); net(Q.f, steps(0, 6, .35), steps(0, 7, .7), arch); net((u, v) => fin(u, v), steps(0, 1, .08), [0, .5, .95]); net((u, v) => [-1.97 - v * .42, u, 1.08], steps(0, .92, .115), [0, .5, 1]);
  for (const [z, r] of [[FA, RF], [RA, RR]]) for (let i = 0; i < 26; i++) { const O = (k, q) => [z + Math.cos(k / 26 * PI * 2) * q, .97, r + Math.sin(k / 26 * PI * 2) * q]; seg(O(i, r), O(i + 1, r)); seg(O(i, r * .8), O(i + 1, r * .8)); if (i % 2 === 0) seg(O(i, .05), O(i + 3, r * .8)); }
  const g = new THREE.Group(); car.rotation.y = PI; g.add(car);
  return { group: g, cage, cockpit, steer: { piv, spin, tilt: .3 }, panes: [M.glass], car, body: bodyG, wheels, plate, bounds: new THREE.Box3().setFromObject(bodyG), eye: { x: .225, y: .888, z: -.22, yaw: .01, pitch: -.115 }, brake, run, lamp, paint, flame: [.066, .565, 2.43], flame2: [-.066, .565, 2.43], live, ...more };
}
