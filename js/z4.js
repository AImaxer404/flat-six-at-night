// BMW Z4 GT3 (E89): the gloss black race car, modelled entirely in code. No model file: every panel is lofted from the lines below.
// Points are [z, x, y]: z forward, x left, y up, metres. The right half is the mirror image.
import * as THREE from 'three';
import { carMat, makePlate } from './cars.js';
import { ln, spl, uAt } from './loft.js';
import { fast } from './coupe.js';
import { doorMirror } from './mirrors.js';
import { z4Cabin, roundel } from './cabin_z4.js';
import { own, tailLamp, twill, BASE, turn, picture, FONT } from './gran.js';
import { Trim, rbox } from './trim.js';

const FA = 1.44, RA = -1.14, RF = .335, RR = .352, AF = .370, AR = .390, XF = .990, XR = 1.020;      // axles, wheel radii, arch radii, how far out the box arches stand
const zs = (f, r) => [...f, 1.44, 1.00, .60, .10, -.46, -1.14, -1.72, r];
const LINES = [
  ln([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], [.628, .672, .732, .788, .830, .864, .893, .904, .912, .913, .900], zs([2.250, 2.170, 1.920], -2.050)),                       // bonnet centre
  ln([.165, .175, .190, .205, .220, .25, .30, .35, .32, .30, .29], [.627, .671, .732, .789, .831, .863, .892, .902, .910, .911, .898], zs([2.244, 2.165, 1.918], -2.050)),   // edge of the raised spine
  ln([.215, .230, .252, .274, .294, .325, .38, .42, .39, .37, .36], [.621, .660, .717, .771, .815, .855, .888, .899, .907, .908, .895], zs([2.240, 2.160, 1.915], -2.049)),   // valley beside it
  ln([.42, .435, .465, .50, .52, .54, .58, .60, .60, .58, .57], [.590, .642, .704, .758, .799, .836, .875, .891, .902, .901, .886], zs([2.200, 2.125, 1.900], -2.045)),     // outer bonnet
  ln([.62, .645, .69, .735, .745, .745, .755, .765, .775, .755, .70], [.525, .622, .706, .768, .785, .813, .851, .872, .890, .880, .862], zs([2.095, 2.025, 1.835], -2.020)), // wing crown
  ln([.785, .805, .85, .882, .878, .872, .872, .882, .900, .877, .812], [.475, .565, .664, .730, .736, .742, .757, .782, .808, .815, .803], zs([1.985, 1.925, 1.765], -1.955)), // shoulder crease
  ln([.800, .820, .858, .884, .873, .862, .861, .873, .896, .873, .812], [.440, .525, .625, .698, .705, .713, .728, .753, .778, .784, .772], zs([1.965, 1.905, 1.755], -1.945)), // tucked in just under it
  ln([.835, .845, .862, .876, .852, .836, .835, .852, .884, .868, .825], [.36, .40, .46, .50, .52, .53, .54, .55, .58, .60, .61], zs([1.940, 1.875, 1.740], -1.925)),         // hollow of the door
  ln([.850, .860, .872, .880, .872, .868, .868, .876, .888, .860, .815], [.22, .23, .25, .27, .28, .285, .29, .30, .33, .40, .45], zs([1.930, 1.865, 1.735], -1.900)),         // waist
  ln([.840, .850, .862, .870, .872, .872, .872, .875, .870, .830, .780], [.115, .115, .115, .115, .115, .115, .115, .115, .150, .250, .340], zs([1.930, 1.865, 1.735], -1.880)), // sill
];
const CZ = [.64, .45, .22, -.02, -.28, -.54, -.80, -1.00, -1.16, -1.30, -1.42];
const CAB = [       // roof centre, inner roof, rail, middle of the side glass, base
  ln([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], [.875, .985, 1.105, 1.192, 1.228, 1.226, 1.196, 1.140, 1.055, .965, .880], CZ),
  ln([.26, .315, .355, .378, .382, .372, .355, .340, .330, .320, .310], [.868, .976, 1.095, 1.181, 1.217, 1.215, 1.185, 1.129, 1.045, .956, .872], CZ),
  ln([.50, .535, .560, .572, .572, .560, .540, .520, .505, .490, .480], [.850, .938, 1.046, 1.124, 1.156, 1.154, 1.126, 1.072, .994, .915, .845], CZ),
  ln([.62, .655, .678, .690, .693, .686, .670, .650, .630, .610, .600], [.828, .880, .945, .990, 1.010, 1.012, 1.000, .965, .915, .860, .810], CZ),
  ln([.70, .738, .762, .776, .780, .776, .762, .745, .725, .700, .680], [.770, .775, .785, .800, .815, .830, .842, .850, .845, .820, .780], CZ),
];
const body = fast(LINES), roof = fast(CAB), PI = Math.PI, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], along = (C, t) => spl(C, t * (C.length - 1));

// front face (under the leading edge) and rear face (under the boot lip). v: 0 middle to 6 corner, j: 0 top to 1 bottom. At the corner both follow the edge of the flank
const corner = u => { const T = Array.from({ length: 41 }, (_, i) => body(u, 6 + i * .075)); return y => { let i = 0; while (i < 39 && T[i + 1][2] > y) i++; return mix(T[i], T[i + 1], clamp((T[i][2] - y) / (T[i][2] - T[i + 1][2] || 1), 0, 1)); }; };
const endFace = (u, low, bulge) => { const c0 = body(u, 6), G = corner(u); return (v, j) => { const e = body(u, v), y = e[2] + (low - e[2]) * j, g = G(c0[2] + (low - c0[2]) * j), k = Math.pow(v / 6, 5); return [e[0] + bulge(j) * (1 - k) + (g[0] - c0[0]) * k, e[1] + (g[1] - c0[1]) * Math.pow(v / 6, 3), y]; }; };
const F = endFace(0, .118, j => .058 * Math.sin(PI * Math.pow(j, .62)) - .050 * j), T = endFace(10, .345, j => .012 * Math.sin(PI * clamp(j / .22, 0, 1)) - .058 * Math.sin(PI * .72 * Math.pow(j, 1.3)));

// a view of one surface along an axis: finds the surface point behind a pair of flat coordinates, so details can be drawn like on a blueprint
function view(S, [u0, u1, v0, v1], [A, B], out, sign) {
  const t = []; for (let i = 0; i <= 44; i++) for (let j = 0; j <= 30; j++) { const u = u0 + (u1 - u0) * i / 44, v = v0 + (v1 - v0) * j / 30, p = S(u, v); t.push(u, v, p[A], p[B]); }
  const at = (a, b) => { let d = 1e9, u = 0, v = 0; for (let k = 0; k < t.length; k += 4) { const x = t[k + 2] - a, y = t[k + 3] - b, q = x * x + y * y; if (q < d) { d = q; u = t[k]; v = t[k + 1]; } }
    for (let n = 0; n < 7; n++) { const p = S(u, v), e = 4e-3, p1 = S(u + e, v), p2 = S(u, v + e), a1 = (p1[A] - p[A]) / e, a2 = (p2[A] - p[A]) / e, b1 = (p1[B] - p[B]) / e, b2 = (p2[B] - p[B]) / e, D = a1 * b2 - a2 * b1, x = a - p[A], y = b - p[B]; if (Math.abs(D) < 1e-9 || Math.abs(x) + Math.abs(y) < 1e-6) break; u = clamp(u + clamp((x * b2 - y * a2) / D, -.4, .4), u0, u1); v = clamp(v + clamp((y * a1 - x * b1) / D, -.4, .4), v0, v1); } return [u, v]; };
  const spot = (a, b) => { const [u, v] = at(a, b), p = S(u, v), e = .02, U = u + e > u1 ? -e : e, Q = v + e > v1 ? -e : e; let n = unit(cross(sub(S(u + U, v), p), sub(S(u, v + Q), p))); if (n[out] * sign < 0) n = n.map(k => -k); return { p, n }; };
  return { A, B, spot, on: (a, b, h = 0) => { const { p, n } = spot(a, b); return add(p, n, h); } };
}
// polygon with rounded corners, cut into short steps
const soft = (P, r = .02, open, d = .022) => { const n = P.length, q = [], put = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(1, Math.ceil(l / d)); for (let i = 0; i < m; i++) q.push([a[0] + (b[0] - a[0]) * i / m, a[1] + (b[1] - a[1]) * i / m]); }, toward = (a, b, k) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = Math.min(k / l, .48); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
  let last = null; const end = open ? n - 1 : n; if (open) last = P[0]; for (let i = open ? 1 : 0; i < end; i++) { const c = P[i], a = toward(c, P[(i + n - 1) % n], c[2] ?? r), b = toward(c, P[(i + 1) % n], c[2] ?? r); if (last) put(last, a); else q.first = a; for (let k = 0; k < 5; k++) { const t = k / 5; q.push([a[0] * (1 - t) ** 2 + 2 * c[0] * t * (1 - t) + b[0] * t * t, a[1] * (1 - t) ** 2 + 2 * c[1] * t * (1 - t) + b[1] * t * t]); } last = b; }
  if (open) { put(last, P[n - 1]); q.push(P[n - 1].slice(0, 2)); } else put(last, q.first); return q; };
// a hole in a surface, given by its outline in a view. open: the outline starts and ends on the car's middle line
function opening(V, pts, { r, open } = {}) {
  const zv = soft(pts, r, open), n = zv.length, S = zv.map(q => V.spot(q[0], q[1])), L = S.map(q => q.p), N = S.map(q => q.n), c = open ? [L[0][0], 0, (L[0][2] + L[n - 1][2]) / 2] : L.reduce((a, p) => add(a, p, 1 / n), [0, 0, 0]);
  let O = L.map((p, i) => unit(cross(sub(L[open ? Math.min(n - 1, i + 1) : (i + 1) % n], L[open ? Math.max(0, i - 1) : (i + n - 1) % n]), N[i]))), s = 0; O.forEach((o, i) => { const d = sub(L[i], c); s += o[0] * d[0] + o[1] * d[1] + o[2] * d[2]; }); if (s < 0) O = O.map(o => o.map(k => -k)); if (open) for (const i of [0, n - 1]) O[i] = unit([O[i][0], 0, O[i][2]]);
  const poly = open ? [[-.05, zv[0][1]], ...zv, [-.05, zv[n - 1][1]]] : zv, lo = [0, 1, 2].map(k => Math.min(...L.map(p => p[k])) - .05), hi = [0, 1, 2].map(k => Math.max(...L.map(p => p[k])) + .05), m = open ? n - 1 : n;
  const inside = (a, b) => { let w = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const p = poly[i], q = poly[j]; if (p[1] > b !== q[1] > b && a < (q[0] - p[0]) * (b - p[1]) / (q[1] - p[1]) + p[0]) w = !w; } return w; };
  const snap = q => { for (let k = 0; k < 3; k++) if (q[k] < lo[k] || q[k] > hi[k]) return null; const a = q[V.A], b = q[V.B]; if (!inside(a, b)) return null; let bd = 1e9, bp = q; for (let i = 0; i < m; i++) { const p = zv[i], w = zv[(i + 1) % n], x = w[0] - p[0], y = w[1] - p[1], t = clamp(((a - p[0]) * x + (b - p[1]) * y) / (x * x + y * y || 1), 0, 1), d = (p[0] + x * t - a) ** 2 + (p[1] + y * t - b) ** 2; if (d < bd) { bd = d; bp = mix(L[i], L[(i + 1) % n], t); } } return bp; };
  const ring = i => { const t = i * m, a = Math.min(Math.floor(t), m) % n, b = (a + 1) % n, f = t - Math.floor(t); return f < 1e-6 ? [L[a], N[a], O[a]] : [mix(L[a], L[b], f), mix(N[a], N[b], f), mix(O[a], O[b], f)]; };
  return { V, L, N, O, c, n: m, snap, ring };
}

// split Y-spoke mesh wheel sunk deep behind its rim, red centre lock, racing tyre with yellow marks
function wheel(mats) { return (r, h, front) => {
  const g = new THREE.Group(), W = new Trim(), Q = r * .742, f = h - (front ? .050 : .078), N = 9, UX = { up: [1, 0, 0] };
  W.add('tyre', turn([[Q, -h + .02], [Q + .010, -h + .004], [Q + .035, -h - .004], [r - .030, -h - .003], [r - .009, -h + .014], [r, -h + .036], ...[-.42, 0, .42].flatMap(k => [[r, k * h - .005], [r - .007, k * h - .004], [r - .007, k * h + .004], [r, k * h + .005]]), [r, h - .036], [r - .009, h - .014], [r - .030, h + .003], [Q + .035, h + .004], [Q + .010, h - .004], [Q, h - .02]], 72), 1);
  // rim: rolled outer lip, long inner slope, then the barrel
  W.add('lip', turn([[Q + .006, h - .012], [Q + .009, h - .004], [Q + .004, h + .001], [Q - .005, h - .003], [Q - .010, h - .014], [Q - .016, f + .012], [Q - .024, f - .004], [Q - .030, f - .030]], 72), 1); W.add('rim', turn([[Q - .030, f - .030], [Q - .020, -h + .05], [Q - .004, -h + .02]], 56), 1);
  for (let k = 0; k < 20; k++) { const a = k / 20 * PI * 2; W.add('lip', new THREE.CylinderGeometry(.0034, .0034, .005, 5).rotateZ(PI / 2).translate(f + .007, Math.cos(a) * (Q - .0195), Math.sin(a) * (Q - .0195)), 1); }
  const P = (q, a, x) => [x, Math.cos(a) * q, Math.sin(a) * q], R = Q - .024;
  for (let i = 0; i < N; i++) { const a = i / N * PI * 2, s = PI / N * .56, q1 = R * .50;
    W.sweep('rim', [P(.040, a, f - .034), P(R * .32, a, f - .022), P(q1 + .012, a, f - .014)], .0125, .0135, { one: 1, n: 6, k: 10, flat: 3.2, ...UX });
    for (const e of [1, -1]) W.sweep('rim', [P(q1 - .012, a, f - .015), P(R * .66, a + e * s * .46, f - .008), P(R * .84, a + e * s * .86, f - .004), P(R + .006, a + e * s * 1.02, f - .004)], t => .0105 - .0025 * Math.sin(PI * t), .0115, { one: 1, n: 10, k: 10, flat: 3.2, ...UX }); }
  // hub and centre lock
  W.add('rim', turn([[0, f - .028], [.044, f - .028], [.056, f - .034], [.062, f - .048], [.062, f - .075]], 48), 1); W.add('red', turn([[0, f + .004], [.017, f + .004], [.019, f + .001], [.021, f - .010], [.034, f - .012], [.037, f - .018], [.037, f - .030]], 40), 1);
  for (let k = 0; k < 10; k++) { const a = k / 10 * PI * 2; W.add('red', rbox(.014, .009, .008, .0015, 1).rotateX(-a).translate(f - .016, Math.sin(a) * .036, Math.cos(a) * .036), 1); } W.add('lip', turn([[0, f + .006], [.009, f + .006], [.0115, f + .003]], 20), 1);
  // yellow and blue marks on the sidewall
  const mark = (m, a, w, q0, q1) => W.grid(m, 10, 2, (i, j) => { const b = a + (i - .5) * w, q = q0 + (q1 - q0) * j, x = h + .0052 - .0012 * Math.abs(j - .5) * 2; return [Math.cos(b) * q, x, Math.sin(b) * q]; }, { one: 1 });
  for (const a of [.5, .5 + PI]) { mark('yellow', a, .17, r - .040, r - .026); mark('yellow', a + .15, .055, Q + .030, r - .026); mark('yellow', a - .20, .10, r - .040, r - .028); mark('yellow', a - .75, .55, r - .037, r - .031); mark('yellow', a + 1.6, .05, Q + .022, r - .024); }
  W.build(mats, g); return g; }; }

export function buildZ4() {
  const C = (r, g, b) => ({ value: new THREE.Color(r, g, b) }), brake = C(.1, .002, .001), run = C(.16, .003, .001), lamp = C(6, 6.2, 6.6), paint = new THREE.Color(.0075, .0068, .0085);
  // the light blue, dark blue and red slash on the front wing and the boot corner belongs to the paint
  const slash = `vec3 deco(vec3 o,vec3 c){ float x=abs(o.x), w=fwidth(o.z)+fwidth(o.y)+.0003; if(x<.80||o.y>.44||o.y<.15||o.z>1.1||o.z<-.62) return c; float s=o.z+(o.y-.15)*.55-.86, q=s/.030, f=w/.030*.5;
    float a=smoothstep(-f,f,q)*smoothstep(3.+f,3.-f,q), g=abs(fract(q)-.5); vec3 k=q<1.?vec3(.055,.30,.62):q<2.?vec3(.008,.022,.20):vec3(.60,.012,.010); return mix(c,k,a*smoothstep(.5,.5-f-.05,g)); }`;
  // wire mesh drawn on whatever plane it lies in: square holes turned by 45 degrees
  const mesh = `vec3 net(vec3 o){ vec3 n=abs(cross(dFdx(o),dFdy(o))); vec2 p=n.z>n.x&&n.z>n.y?o.xy:n.y>n.x?o.xz:o.zy; p=mat2(.7071,-.7071,.7071,.7071)*p/.0125; vec2 g=abs(fract(p)-.5); float f=max(fwidth(p.x),fwidth(p.y)), w=smoothstep(.36-f*.6,.36+f*.6,max(g.x,g.y)); return mix(vec3(.002),vec3(.085,.085,.09),mix(w,.42,smoothstep(.5,1.4,f))); }`;
  const M = {
    paint: own({ color: [1, 1, 1], rough: .20, metal: .30, coat: 1 }, slash, [[BASE, 'vec4 b=vec4(deco(vO,uColor),uAlpha);']]), carbon: own({ color: [.026, .026, .029], rough: .42, metal: .1, coat: .4 }, twill, [[BASE, 'vec4 b=vec4(uColor*twill(vec2(vO.x+vO.y*.5,vO.z+vO.y)),uAlpha);']]), mesh: own({ color: [1, 1, 1], rough: .5, metal: .4 }, mesh, [[BASE, 'vec4 b=vec4(net(vO),uAlpha);']]),
    matt: carMat({ color: [.007, .007, .008], rough: .8 }), glass: carMat({ color: [.006, .006, .008], rough: .03, alpha: .66 }), gloss: carMat({ color: [.004, .004, .005], rough: .06, coat: 1 }), edge: carMat({ color: [.13, .13, .14], rough: .34, metal: .7, coat: .4 }), mir: carMat({ color: [.55, .57, .60], rough: .02, metal: 1 }),
    lip: carMat({ color: [.36, .345, .335], rough: .24, metal: .92, coat: .4 }), rim: carMat({ color: [.23, .218, .212], rough: .36, metal: .75, coat: .4 }), tyre: carMat({ color: [.012, .012, .013], rough: .82 }), disc: carMat({ color: [.20, .20, .20], rough: .32, metal: 1 }),
    red: carMat({ color: [.55, .010, .008], rough: .32, coat: .6 }), yellow: carMat({ color: [.80, .52, .01], rough: .6 }), blue: carMat({ color: [.04, .16, .55], rough: .6 }), navy: carMat({ color: [.008, .022, .22], rough: .4 }), white: carMat({ color: [.62, .62, .60], rough: .55 }),
    lamp: carMat({ color: [.5, .5, .5], emis: lamp }), film: carMat({ color: [.72, .68, .08], rough: .05, coat: 1, alpha: .26, emis: C(.105, .098, .012) }), bowl: carMat({ color: [.42, .42, .40], rough: .18, metal: 1 }),
    ruby: carMat({ color: [.17, .006, .005], rough: .12, coat: 1, emis: C(.030, .0007, .0004) }), tail: tailLamp(run), brake: carMat({ color: [.08, .004, .004], rough: .2, coat: 1, emis: brake }),
  };
  M.paint.uniforms.uColor.value = paint;
  const W = new Trim(), car = new THREE.Group(), bodyG = new THREE.Group(), wheels = {}; car.add(bodyG);
  const V = { top: view(body, [0, 10, 0, 4.9], [0, 1], 2, 1), side: view(body, [0, 10, 4.3, 9], [0, 2], 1, 1), nose: view(body, [0, 3.2, 2, 6.6], [1, 2], 0, 1), front: view(F, [0, 6, 0, 1], [1, 2], 0, 1), rear: view(T, [0, 6, 0, 1], [1, 2], 0, -1), roof: view(roof, [0, 10, 0, 2.1], [0, 1], 2, 1), skin: { on: (z, v, h) => { const u = uAt(body, v, z), p = body(u, v), n = unit(cross(sub(body(u, v + .03), p), sub(body(u + .03, v), p))); return add(p, n, n[1] + n[2] < 0 ? -h : h); } } };

  // ---------- holes ----------
  const HB = [[.60, .40], [.45, .63], [.22, .69], [-.02, .705], [-.28, .712], [-.54, .706], [-.80, .690], [-1.00, .60], [-1.18, .48], [-1.30, .36]], inHole = z => { for (let i = 0; i < HB.length - 1; i++) if (z <= HB[i][0] && z >= HB[i + 1][0]) { const t = (HB[i][0] - z) / (HB[i][0] - HB[i + 1][0]); return HB[i][1] + (HB[i + 1][1] - HB[i][1]) * t; } return 0; }, hole = q => q[2] > .5 && q[1] < inHole(q[0]) ? q : null;
  const wells = [[FA, AF, RF], [RA, AR, RR]], arch = q => { for (const [z, r, c] of wells) { const a = q[0] - z, b = q[2] - c, d = Math.hypot(a, b); if (d < r && q[1] > .6) { const k = r / Math.max(d, 1e-4); return [z + a * k, q[1], c + b * k]; } } return null; };
  const H = {
    vent: opening(V.top, [[1.240, .285], [1.135, .500], [.800, .572], [.860, .315]], { r: .030 }),
    lamp: opening(V.nose, [[.430, .602], [.480, .646], [.640, .692], [.785, .706], [.848, .684], [.836, .592], [.750, .528], [.600, .554]], { r: .020 }),
    kidney: opening(V.front, [[.034, .596], [.300, .590], [.372, .555], [.335, .492], [.040, .470]], { r: .030 }),
    mouth: opening(V.front, [[0, .405], [.420, .412], [.610, .345], [.560, .190], [0, .178]], { r: .035, open: 1 }),
    side: opening(V.front, [[.660, .372], [.800, .360], [.806, .262], [.672, .250]], { r: .022 }),
    tail: opening(V.rear, [[.335, .744], [.400, .782], [.640, .802], [.778, .786], [.800, .700], [.792, .632], [.690, .640], [.610, .690], [.430, .712]], { r: .016 }),
    out: opening(V.rear, [[.560, .520], [.770, .535], [.775, .425], [.590, .415]], { r: .024 }),
    handle: opening(V.side, [[-.370, .712], [-.520, .722], [-.535, .672], [-.385, .664]], { r: .024 }),
  };
  const cutBy = (...l) => q => { for (const f of l) { const p = f(q); if (p) return p; } return null; };
  const skin = (v0, v1, nv, nu, ...l) => W.grid('paint', nu, nv, (i, j) => body(i * 10, v0 + (v1 - v0) * j), { cut: cutBy(...l) });
  skin(0, 2, 12, 200, hole, H.vent.snap); skin(2, 4, 16, 200, hole, H.vent.snap, H.lamp.snap); skin(4, 5, 7, 200, arch, hole, H.lamp.snap); skin(5, 6, 5, 200, arch, H.lamp.snap, H.handle.snap); skin(6, 7, 8, 200, arch, H.lamp.snap, H.handle.snap); skin(7, 9, 8, 200, arch);
  W.grid('paint', 80, 38, (i, j) => F(i * 6, j), { cut: cutBy(H.kidney.snap, H.mouth.snap, H.side.snap) }); W.grid('paint', 80, 32, (i, j) => T(i * 6, j), { cut: cutBy(H.tail.snap, H.out.snap) });
  // walls, floor and a rolled frame for a hole. dir: which way it is sunk (default: straight in)
  const duct = (h, d, { wall = 'matt', floor = 'matt', frame = 'gloss', w = .006, up = .004, dir, taper = .1, depth } = {}) => { const deep = (p, n) => add(p, dir || n, dir ? (depth ? depth(p) : d) : -(depth ? depth(p) : d)); W.grid(wall, h.n, 1, (i, j) => { const [p, n, o] = h.ring(i); return add(mix(p, deep(p, n), j), o, -d * taper * j); }); W.grid(floor, h.n, 3, (i, j) => { const [p, n, o] = h.ring(i), q = add(deep(p, n), o, -d * taper), [cp] = [h.c]; return mix(q, add(cp, dir || h.N[0], dir ? (depth ? depth(cp) : d) : -(depth ? depth(cp) : d)), j); });
    if (frame) W.grid(frame, h.n, 4, (i, j) => { const [p, n, o] = h.ring(i), a = j * PI * 1.15; return add(add(p, o, w * (.25 + Math.cos(a) * -1)), n, up * Math.sin(Math.min(PI, a)) - (j > .9 ? .004 : 0) + .0004); }); };
  // thin dark line along a path in a view: shut lines
  const cut = (v, pts, w = .0055, m = 'matt', h = .0016) => { const n = pts.length * 9; W.grid(m, n, 1, (i, j) => { const a = along(pts, i), b = along(pts, Math.min(1, i + .01)), c = along(pts, Math.max(0, i - .01)), x = b[0] - c[0], y = b[1] - c[1], l = Math.hypot(x, y) || 1; return v.on(a[0] - y / l * w * (j - .5), a[1] + x / l * w * (j - .5), h); }); };
  // small round part (built around the y axis) sitting on the skin
  const seat = (v, m, g, a, b, h = 0, one) => { const { p, n } = v.spot(a, b); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(n[1], n[2], n[0]))); g.translate(p[1] + n[1] * h, p[2] + n[2] * h, p[0] + n[0] * h); W.add(m, g, one); };
  // printed picture lying on the skin: corners in view coordinates
  const print = (v, a0, a1, b0, b1, px, py, draw, { h = .0022, flip, gain = {} } = {}) => { const g = new THREE.PlaneGeometry(1, 1, 14, 8), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const p = v.on(a0 + (a1 - a0) * (q.getX(i) + .5), b0 + (b1 - b0) * (q.getY(i) + .5), h); q.setXYZ(i, p[1] * (flip ? -1 : 1), p[2], p[0]); } g.computeVertexNormals(); const m = new THREE.Mesh(g, carMat({ map: picture(px, py, draw), rough: .35, coat: .5, ...gain })); m.name = 'print'; bodyG.add(m); return m; };

  // ---------- box arches: bolted on, standing proud; the front one ends in a blade with air behind it ----------
  const flare = (z, ri, c, Xo, a0, a1, W0, gap, cap) => {
    const row = i => { const a = a0 + (a1 - a0) * i, ca = Math.cos(a), sa = Math.sin(a), w = W0(a), g = gap(a); let r0 = ri + w, y = Math.max(.122, c + sa * r0), zz = z + ca * r0; const top = cap(zz); if (y > top) y = top; const b = V.side.on(zz, clamp(y, .13, top)), xb = b[1] + (Xo - .034 - b[1]) * g, at = (r, x) => [z + ca * r, x, Math.max(.118, c + sa * r)];
      return [[zz, xb, y], ...[[ri + (Math.min(r0, Math.hypot(zz - z, y - c)) - ri) * .62, xb + (Xo - xb) * .62], [ri + .030, Xo - .007], [ri + .018, Xo], [ri + .004, Xo], [ri, Xo - .008], [ri, Xo - .060]].map(q => at(...q))]; };
    const n = 64, R = Array.from({ length: n + 1 }, (_, k) => row(k / n)), at = (i, j) => spl(R[Math.round(i * n)], j * 6); W.grid('paint', n, 15, at); W.grid('matt', n, 5, (i, j) => { const p = at(i, j * .5), a = a0 + (a1 - a0) * i; return add(p, [-.010 * Math.cos(a), -.011, -.010 * Math.sin(a)]); });      // outer skin and its inside
    W.grid('paint', n, 1, (i, j) => { const p = at(i, 0), a = a0 + (a1 - a0) * i; return add(p, [-.010 * Math.cos(a) * j, -.011 * j, -.010 * Math.sin(a) * j]); });
    W.grid('matt', n, 1, (i, j) => { const p = at(i, 0), q = at(i, .12), d = unit(sub(p, q)), g = gap(a0 + (a1 - a0) * i); return add(add(p, d, -.001 + .006 * j * (1 - g)), [0, .0022 * (1 - g), .0010]); });                                        // shadow line where it meets the body
    for (let k = 0; k < 9; k++) { const i = .10 + k * .10, p = at(Math.round(i * n) / n, .42), q = at(Math.round(i * n) / n, .30), d = unit(sub(p, q)), nn = unit([Math.cos(a0 + (a1 - a0) * i) * .45, 1, Math.sin(a0 + (a1 - a0) * i) * .45]); if (d) W.add('edge', new THREE.CylinderGeometry(.0055, .0062, .004, 12).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(nn[1], nn[2], nn[0]))).translate(p[1] + .001, p[2] + .001, p[0])); }
    return at; };
  const sh = z => body(uAt(body, 5, z), 5)[2] + .004;
  flare(FA, AF, RF, XF, -.42, PI + .52, a => .100 + .045 * ease(PI * .80, PI, a) - .02 * ease(.3, -.3, a), a => ease(PI * .74, PI * .96, a), z => Math.min(sh(z), .762));
  flare(RA, AR, RR, XR, -.32, PI + .42, a => .035 + .090 * ease(-.1, .8, a) - .035 * ease(PI * .9, PI * 1.1, a), () => 0, z => Math.min(sh(z) - .004, .812));
  for (const [z, r, c] of wells) { const a0 = -Math.asin((c - .11) / r); W.grid('matt', 48, 1, (i, j) => { const a = a0 + (PI - 2 * a0) * i; return [z + Math.cos(a) * (r + .003), .54 + .335 * j, c + Math.sin(a) * (r + .003)]; }); W.add('matt', new THREE.CircleGeometry(r + .003, 48).rotateY(PI / 2).translate(.54, c, z)); }
  W.grid('matt', 2, 2, (i, j) => [2.18 - j * 4.05, i * .87, .114 + .12 * ease(.75, 1, j)]);

  // ---------- side skirt and the scoop in front of the rear wheel ----------
  const skirt = (z, s) => { const w = .058 + .030 * ease(.55, 1.02, z) + .030 * ease(-.10, -.55, z); return [[.868, .168], [.868 + w * .55, .140], [.868 + w, .122], [.870 + w, .112], [.868 + w, .100], [.86, .098]].map(q => q)[s] || 0; }; W.grid('carbon', 44, 14, (i, j) => { const z = 1.055 - i * 1.78, K = [0, 1, 2, 3, 4, 5].map(s => [0, ...skirt(z, s)]), p = spl(K, j * 5); return [z, p[1], p[2]]; });
  W.grid('edge', 60, 1, (i, j) => { const z = 1.055 - i * 1.78, p = skirt(z, 3); return [z, p[0] + .0012, p[1] + .003 - j * .006]; });
  const pod = (i, j) => { const t = i, X = .880 + (XR - .012 - .880) * ease(0, 1, t), Y = .215 + .285 * Math.pow(t, 1.25), xb = V.side.on(-.40 - .34 * t, clamp(Y, .14, .6))[1] - .003, p = spl([[0, xb, Y], [0, xb + (X - xb) * .55, Y - .004], [0, X - .004, Y - .022], [0, X, Y - .050], [0, X, (Y - .05) * .5 + .055], [0, X, .108]], j * 5), y = p[2], ze = RA + Math.sqrt(Math.max(0, AR * AR - (y - RR) ** 2)) + .002; return [-.40 + (ze + .40) * t, p[1], y]; };
  const podV = view((u, v) => pod(u, v), [0, 1, .3, 1], [0, 2], 1, 1); H.pod = opening(podV, [[-.520, .150], [-.735, .150], [-.722, .385]], { r: .016 }); W.grid('paint', 34, 24, pod, { cut: H.pod.snap }); duct(H.pod, .09, { floor: 'mesh', frame: 'gloss', w: .005, dir: [-.35, -.94, .05] }); W.grid('matt', 2, 14, (i, j) => { const p = pod(1, j); return [p[0], p[1] + (.80 - p[1]) * i, p[2]]; });

  // ---------- nose ----------
  duct(H.kidney, .055, { floor: 'matt', frame: 'edge', w: .009, up: .007, dir: [-1, 0, 0] }); duct(H.mouth, .075, { floor: 'mesh', frame: 'gloss', w: .006, dir: [-1, 0, 0] }); duct(H.side, .10, { frame: 'gloss', w: .006, dir: [-.95, -.25, 0] });
  for (let k = 0; k < 9; k++) { const x = .066 + k * .0335, lo = .484 + .018 * (x - .04) / .3 + (x > .32 ? .014 : 0), hi = .592 - (x > .31 ? (x - .31) * .5 : 0); W.grid('lip', 6, 8, (i, j) => { const p = V.front.on(x, lo + (hi - lo) * i, -.010), a = j * PI * 2; return [p[0] + Math.cos(a) * .013, x + Math.sin(a) * .0060, p[2]]; }); }      // kidney bars
  for (const y of [.262, .330]) W.grid('gloss', 30, 8, (i, j) => { const x = i * (y > .3 ? .590 : .575), p = V.front.on(x, y, -.030), a = j * PI * 2; return [p[0] + Math.cos(a) * .016, x, p[2] + Math.sin(a) * .0055]; });                                     // two bars across the lower mouth
  W.grid('gloss', 6, 8, (i, j) => { const p = V.front.on(.735, .258 + .108 * i, -.022), a = j * PI * 2; return [p[0] + Math.cos(a) * .014, p[1] + Math.sin(a) * .004, p[2]]; });
  W.sweep('red', [[-.742, .318, V.front.on(.742, .318)[0] - .05], [-.748, .322, V.front.on(.742, .318)[0] + .020], [-.744, .300, V.front.on(.742, .318)[0] + .034], [-.738, .284, V.front.on(.742, .29)[0] + .010], [-.736, .286, V.front.on(.742, .29)[0] - .05]], .013, .0028, { one: 1, n: 30, k: 10, flat: 4 });      // tow strap
  // headlamps: a deep dark housing, twin projectors with light rings, yellow film over the top
  duct(H.lamp, .055, { wall: 'gloss', floor: 'rim', frame: 'gloss', w: .004, up: .003, dir: [-.96, -.1, -.1] }); W.grid('film', H.lamp.n, 7, (i, j) => { const [p, n] = H.lamp.ring(i), q = mix(p, H.lamp.c, j); return add(V.nose.on(q[1], q[2], 0), n, .001); });
  for (const [x, y, r] of [[.592, .612, .0420], [.728, .617, .0440]]) { const p = V.nose.on(x, y, 0), z = p[0] - .030, put = (m, g, dz = 0) => W.add(m, g.rotateY(.28).translate(x - dz * .0, y, z + dz)), L = q => new THREE.LatheGeometry(q.map(v => new THREE.Vector2(...v)), 40).rotateX(PI / 2);
    put('bowl', L([[r * .99, .004], [r, .010], [r * .93, .012], [r * .80, -.004], [r * .66, -.020]])); put('lamp', new THREE.TorusGeometry(r * .87, .0034, 6, 36).translate(0, 0, .008)); put('gloss', L([[r * .68, -.012], [r * .62, .002], [r * .56, -.004]])); put('bowl', new THREE.SphereGeometry(r * .60, 24, 10, 0, PI * 2, 0, PI / 2).rotateX(PI / 2).scale(1, 1, .7).translate(0, 0, -.010)); put('lamp', new THREE.SphereGeometry(r * .20, 10, 6).translate(0, 0, .0075)); }
  { const e = [[.478, .622], [.560, .645], [.660, .672], [.770, .678], [.826, .655]]; W.grid('bowl', 40, 3, (i, j) => { const p = along(e, i); return V.nose.on(p[0], p[1] - .010 + .010 * j, -.018 - .010 * Math.sin(j * PI)); }); }      // bright brow inside the lamp
  // splitter: a deep flat blade right across the nose, with stays, strakes and stacked dive planes at the corners
  const rimS = [[2.350, 0], [2.345, .30], [2.315, .58], [2.235, .80], [2.110, .935], [1.960, .985], [1.835, .990]], S2 = (i, k) => { const p = along(rimS, i); return [p[0] - (p[0] - 1.80) * k, p[1] * (1 - .12 * k)]; };
  for (const y of [.106, .088]) W.grid('carbon', 50, 3, (i, j) => { const p = S2(i, j); return [p[0], p[1], y]; }); W.grid('edge', 60, 3, (i, j) => { const p = S2(i, 0), a = j * PI; return [p[0] + .005 * Math.sin(a) * (1 - i), p[1] + .005 * Math.sin(a) * i, .097 + Math.cos(a) * .009]; });
  W.grid('matt', 50, 3, (i, j) => { const p = F(i * 6, 1); return [p[0] - .002, p[1], p[2] + .004 - j * .018]; });
  for (const [x, z] of [[.17, 2.30], [.46, 2.285]]) { const p = V.front.on(x, .172); W.sweep('lip', [[x, .104, z], [x, .140, (z + p[0]) / 2], [x, p[2], p[0] - .004]], .0042, .0042, { n: 6, k: 8 }); W.add('edge', new THREE.CylinderGeometry(.010, .010, .010, 12).translate(x, .110, z)); }
  // dive planes: the inner edge follows the bumper round the corner, the outer edge sweeps out to the arch
  const dive = (y0, y1, x0, x1, out) => { const Q = Array.from({ length: 17 }, (_, k) => { const t = k / 16, x = x0 + (x1 - x0) * Math.sin(t * PI / 2), y = y0 + (y1 - y0) * Math.pow(t, 1.5), p = V.front.on(x, y, -.004), q = along(out, t); return [p, [q[0], q[1], p[2] + .012]]; }), at = (i, j, h) => { const [p, q] = Q[Math.round(i * 16)]; return add(mix(p, q, j), [0, 0, h + .010 * j * j]); };
    for (const h of [0, -.006]) W.grid('carbon', 16, 4, (i, j) => at(i, j, h)); W.grid('edge', 16, 2, (i, j) => add(at(i, 1, -.006 * j), [.0012, .0012, 0])); W.grid('edge', 1, 4, (i, j) => at(1, j, -.006 * i)); };
  dive(.205, .268, .640, .845, [[2.150, .650], [2.130, .800], [2.040, .925], [1.900, .985]]); dive(.394, .432, .690, .798, [[2.095, .702], [2.085, .815], [2.020, .910], [1.905, .968]]);
  for (const [x, z, l, h] of [[.740, 2.200, .15, .050], [.850, 2.125, .16, .060]]) W.slab('carbon', [[z, x, .105], [z - .05, x - .002, .105 + h], [z - l, x - .006, .105 + h * 1.15], [z - l, x - .006, .105]], [0, .006, 0]);
  W.slab('carbon', [[2.075, .952, .100], [1.990, .978, .215], [1.880, .984, .300], [1.835, .984, .290], [1.835, .984, .100]], [0, .007, 0]);      // end fence running into the arch

  // ---------- bonnet ----------
  { const h = H.vent, z0 = 1.24, z1 = .80; duct(h, .080, { floor: 'mesh', frame: 'paint', w: .009, up: .009, dir: [.10, 0, -1], taper: .02, depth: p => .020 + .085 * ease(z1, z0 - .02, p[0]) });
    for (const t of [.34, .67]) W.grid('gloss', 18, 5, (i, j) => { const a = mix([1.205, .300], [.840, .328], t), b = mix([1.125, .490], [.812, .560], t), x = a[1] + (b[1] - a[1]) * i, z = a[0] + (b[0] - a[0]) * i, q = V.top.on(z, x, -.004); return [q[0] - .040 * j, x, q[2] - .034 * j * j]; }); }      // two turning vanes
  { const a = V.nose.on(.462, .636), b = V.nose.on(.800, .704); cut(V.top, [[2.215, 0], [2.200, .20], [mix([2.200, 0], a, .55)[0], .335], [a[0] - .002, a[1]]]); cut(V.top, [[b[0] + .004, b[1]], [1.62, .775], [1.44, .784], [1.05, .792], [.70, .775]]); } cut(V.top, [[.700, .775], [.600, .730], [.560, .690]], .005);
  const pin = (z, x, q) => { for (const [m, k, h] of [['edge', 1.10, .0022], ['gloss', 1, .0042]]) { const P = soft([[-.036, -.014], [-.022, -.025], [.026, -.021], [.036, 0], [.026, .021], [-.022, .025], [-.036, .014]].map(p => [p[0] * k, p[1] * k]), .006, 0, .02), n = P.length, R = i => { const p = P[Math.round(i * n) % n], c = Math.cos(q), s = Math.sin(q); return V.top.on(z + p[0] * c - p[1] * s, x + p[0] * s + p[1] * c, h); }, c = V.top.on(z, x, h); W.grid(m, n, 2, (i, j) => mix(R(i), c, j)); W.grid(m, n, 1, (i, j) => add(R(i), [0, 0, -h * j])); } seat(V.top, 'edge', rbox(.016, .003, .040, .001, 1).rotateY(q), z, x, .0050); seat(V.top, 'lip', new THREE.CylinderGeometry(.0045, .0045, .003, 12), z - .020, x, .0052); };
  pin(1.880, .345, .12); for (const x of [.40]) { seat(V.top, 'gloss', new THREE.CylinderGeometry(.021, .022, .003, 28), .700, x, .002); seat(V.top, 'lip', new THREE.CylinderGeometry(.006, .007, .010, 14), .700, x, .006); }
  { const c = V.top.spot(2.180, 0), d = V.rear.spot(0, .800); for (const [{ p, n }, r] of [[c, .040], [d, .038]]) { const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(n[1], n[2], n[0])), up = n[0] < 0; const m = new THREE.Mesh(new THREE.CircleGeometry(r, 48), carMat({ map: picture(256, 256, roundel), rough: .25, coat: 1 })); if (up) { q.setFromEuler(new THREE.Euler(-Math.asin(n[2]), PI, 0, 'YXZ')); m.quaternion.copy(q); } else { m.quaternion.setFromEuler(new THREE.Euler(-Math.atan2(n[2], n[0]), 0, 0)); } m.position.set(p[1] + n[1] * .0050, p[2] + n[2] * .0050, p[0] + n[0] * .0050); m.name = 'print'; bodyG.add(m);
      const t = new THREE.TorusGeometry(r, .0030, 8, 48).applyQuaternion(m.quaternion).translate(p[1] + n[1] * .0030, p[2] + n[2] * .0030, p[0] + n[0] * .0030); W.add('edge', t, 1); } }

  // ---------- flanks ----------
  cut(V.skin, [[.500, 4.35], [.512, 5], [.522, 6], [.522, 7], [.505, 8], [.480, 8.62]]); cut(V.skin, [[-.590, 4.1], [-.590, 5], [-.586, 6], [-.562, 7], [-.480, 8], [-.440, 8.3]]);
  duct(H.handle, .022, { wall: 'gloss', floor: 'gloss', frame: null }); W.grid('paint', 24, 12, (i, j) => { const z = -.366 - i * .176, y = .694 + .008 * i, a = j * PI * 2, k = Math.sqrt(Math.sin(PI * clamp(i, .02, .98))), p = V.side.on(z, y, .008 + .010 * Math.sin(i * PI)); return [z, p[1] + Math.cos(a) * .0055, y + Math.sin(a) * .0125 * (.55 + .45 * k)]; });
  seat(V.side, 'red', new THREE.CylinderGeometry(.013, .013, .004, 20), .700, .640, .002, 1);

  // ---------- greenhouse: fixed coupe roof, small rear quarter glass running to a point ----------
  const R = (m, u0, u1, v0, v1, nu, nv, h = 0) => W.grid(m, nu, nv, (i, j) => { const u = u0 + (u1 - u0) * i, a = typeof v0 === 'function' ? v0(i) : v0, b = typeof v1 === 'function' ? v1(i) : v1, p = roof(u, a + (b - a) * j); return [p[0], p[1] + h * (p[1] > .05 ? 1 : 0), p[2] + h]; });
  R('glass', 0, 3.05, 0, 2.0, 26, 13); R('gloss', 2.90, 3.05, 0, 2.0, 2, 16, .0015); R('gloss', 0, 3.05, 2.0, 2.06, 34, 1); R('paint', 0, 3.05, 2.06, 2.20, 34, 3); R('paint', 3.05, 6.30, 0, 2.20, 34, 14);
  R('glass', 6.30, 9.60, 0, 1.78, 24, 12); R('gloss', 6.30, 9.60, 1.78, 1.88, 34, 1); R('gloss', 9.60, 10, 0, 1.88, 3, 14); R('paint', 6.30, 10, 1.88, 2.20, 40, 4);
  const q0 = t => 2.30 + .95 * Math.pow(t, 1.5), q1 = t => 3.50 - .10 * t; R('gloss', 0, 5.70, 2.20, 2.30, 40, 1); R('gloss', 0, .62, 2.30, 3.50, 5, 8); R('glass', .62, 5.45, 2.30, 3.50, 30, 7); R('gloss', 5.45, 5.70, 2.30, 3.50, 4, 10, .001); R('glass', 5.70, 6.95, q0, q1, 18, 8); R('paint', 5.70, 6.95, 2.20, q0, 18, 5); R('gloss', 0, 5.70, 3.50, 4, 36, 2); R('gloss', 5.70, 6.95, q1, 4, 18, 4); R('paint', 6.95, 10, 2.20, 4, 26, 11);
  W.grid('gloss', 24, 3, (i, j) => { const u = 5.70 + 1.25 * i, p = roof(u, q0(i) - .035 + .07 * j); return [p[0], p[1] + .002 * Math.sin(j * PI) + .0008, p[2]]; });
  W.grid('matt', 40, 8, (i, j) => { const x = i * .74, zz = .60 - .30 * Math.pow(i, 2.6) + .16 * j * (1 - .3 * i); return V.top.on(zz, x, .0022); });                      // scuttle under the screen
  { const at = (z, x, h = .011) => { const p = V.roof.on(z, x, h); return [p[1], p[2], p[0]]; }, blade = (a, b, s) => { const q = [0, .33, .66, 1].map(t => { const p = at(a[0] + (b[0] - a[0]) * t - .012 * Math.sin(t * PI), Math.abs(a[1] + (b[1] - a[1]) * t)); return [p[0] * Math.sign(a[1] + (b[1] - a[1]) * t || 1), p[1], p[2]]; }); W.sweep('matt', q, .0035, .0070, { one: 1, n: 18, k: 8 }); W.sweep('gloss', [[s, .866, .700], [mix(q[1], q[2], .5)[0] * .6 + s * .4, mix(q[1], q[2], .2)[1] + .006, .650], add(mix(q[1], q[2], .5), [0, .010, 0])], .0065, .0045, { one: 1, n: 14, k: 8 }); W.add('gloss', new THREE.CylinderGeometry(.013, .015, .022, 16).translate(s, .866, .700), 1); }; blade([.575, .46], [.590, -.02], .44); blade([.590, -.06], [.560, -.47], -.02); }
  const looking = (W.sweep('carbon', [[.748, .850, .520], [.806, .876, .512], [.862, .904, .498], [.930, .920, .480]], t => .024 * (1 - .3 * t), t => .010 * (1 - .2 * t), { n: 24, flat: 2.6 }), doorMirror(W, { at: [.948, .944, .420], yaw: .24, w: .186, h: .086, depth: .150, b: .006, e: .58, rise: -.008, out: .010, low: 'carbon' }));
  // driver's name over each door with a small flag, and the race aerial
  for (const s of [1, -1]) { const g = new THREE.PlaneGeometry(1, 1, 16, 2), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const t = (q.getX(i) + .5), p = roof(4.0 + (s > 0 ? t : 1 - t) * 1.5, 2.17 - (q.getY(i) + .5) * .34); q.setXYZ(i, (p[1] + .0028) * s, p[2] + .0028, p[0]); } g.computeVertexNormals(); const m = new THREE.Mesh(g, carMat({ map: picture(1024, 80, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = '#f2f3f5'; x.font = `italic 700 66px ${FONT}`; x.fillText('N. NIRMAL', w * .5, h * .54); ['#5fb2e8', '#1c3f94', '#e0231c'].forEach((c, k) => { for (const a of [.16, .74]) { x.fillStyle = c; x.beginPath(); const X = w * a + k * 26; x.moveTo(X + 16, 12); x.lineTo(X + 38, 12); x.lineTo(X + 22, h - 12); x.lineTo(X, h - 12); x.fill(); } }); }), rough: .4 })); m.name = 'print'; bodyG.add(m); }
  { const p = V.roof.on(-.62, 0); W.add('gloss', new THREE.CylinderGeometry(.011, .015, .014, 20).translate(0, p[2] + .006, p[0]), 1); W.sweep('gloss', [[0, p[2] + .01, p[0]], [0, p[2] + .07, p[0] - .012], [0, p[2] + .13, p[0] - .030]], .0022, .0022, { one: 1, n: 8, k: 6 }); }

  // ---------- tail ----------
  // L-shaped lamps pointing inwards: ruby glass, a line of light round the L and a brake bar inside it
  duct(H.tail, .030, { wall: 'gloss', floor: 'ruby', frame: 'gloss', w: .004, up: .003, dir: [1, 0, 0] });
  W.grid('ruby', H.tail.n, 6, (i, j) => { const [p, n] = H.tail.ring(i), c = [0, p[1] > .69 ? .725 : clamp(p[1], .40, .69), 0]; c[2] = p[1] > .69 ? .728 : .744; const x = p[1] + (c[1] - p[1]) * j, y = p[2] + (c[2] - p[2]) * j; return V.rear.on(x, y, -.010 + .006 * Math.sin(j * PI / 2)); });
  const bar = (m, pts, w, h, n = 40) => W.grid(m, n, 5, (i, j) => { const a = along(pts, i), b = along(pts, Math.min(1, i + .02)), c = along(pts, Math.max(0, i - .02)), x = b[0] - c[0], y = b[1] - c[1], l = Math.hypot(x, y) || 1, k = (j - .5) * w * (.45 + .55 * Math.min(1, Math.sin(PI * clamp(i, .01, .99)) * 3)); return V.rear.on(a[0] - y / l * k, a[1] + x / l * k, h + .005 * Math.sin(j * PI)); });
  bar('tail', [[.375, .748], [.520, .768], [.690, .780], [.765, .760], [.779, .705], [.772, .655]], .0125, .0015); bar('tail', [[.470, .733], [.600, .728], [.690, .705], [.728, .662]], .0075, .0005); bar('brake', [[.430, .741], [.580, .749], [.690, .746], [.738, .715], [.752, .665]], .013, .0005);
  W.grid('gloss', 20, 4, (i, j) => { const z = -1.947 + .125 * i, y = .784 - .014 * i - j * (.140 - .100 * Math.pow(i, .8)); return V.side.on(z, y, .0016); }); W.grid('ruby', 20, 4, (i, j) => { const z = -1.945 + .112 * i, y = .779 - .013 * i - j * (.129 - .100 * Math.pow(i, .8)); return V.side.on(z, y, .0040); });      // round the corner
  W.grid('paint', 70, 8, (i, j) => { const v = i * 4.6, e = body(9.55, v), g = body(10, v), k = 1 - Math.pow(i, 6), a = [[0, 0], [.5, .010], [.96, .026], [1.04, .025], [1.02, .008], [1, -.006]], q = spl(a, j * 5); return [e[0] + (g[0] - e[0]) * q[0] - .014 * q[0] * k, e[1] + (g[1] - e[1]) * q[0], e[2] + (g[2] - e[2]) * q[0] + q[1] * k + .001]; });      // lip on the boot
  cut(V.top, [[-1.460, .52], [-1.60, .640], [-1.80, .660], [-1.94, .640]], .005); cut(V.rear, [[.640, .812], [.600, .800]], .004); cut(V.rear, [[0, .632], [.30, .636], [.52, .652], [.63, .672]], .005); W.grid('gloss', 20, 3, (i, j) => V.rear.on(i * .19, .668 - j * .018, .003 + .006 * Math.sin(j * PI)));
  print(V.rear, .46, .63, .824, .866, 512, 128, (x, w, h) => { x.clearRect(0, 0, w, h); x.font = `700 112px ${FONT}`; x.lineWidth = 12; x.lineJoin = 'round'; x.strokeStyle = '#17181b'; x.strokeText('Z4 GT3', w / 2, h * .54); x.fillStyle = '#d5d9de'; x.fillText('Z4 GT3', w / 2, h * .54); }, { h: .003, flip: 1 });
  duct(H.out, .070, { floor: 'mesh', w: .005, dir: [1, 0, 0] }); for (const x of [.625, .672, .720]) W.grid('gloss', 5, 2, (i, j) => { const p = V.rear.on(x, .420 + .102 * i, -.004); return [p[0] + j * .06, x + .006 * j, p[2]]; });
  // diffuser: an open black tunnel with long fins sticking out, a rain light and the exhaust on the right
  W.grid('carbon', 40, 9, (i, j) => { const e = T(i * 6, 1), t = j; return [e[0] - .050 * (1 - i ** 4) + t * .78, e[1] * (1 - .02 * t), .292 + (.116 - .292) * Math.pow(t, .72)]; }); W.grid('matt', 50, 3, (i, j) => { const e = T(i * 6, 1); return [e[0] - .050 * (1 - i ** 4) * j + .004, e[1], e[2] + (.292 - e[2]) * j]; }); W.grid('edge', 50, 2, (i, j) => { const e = T(i * 6, 1); return [e[0] - .051 * (1 - i ** 4) - .002 * Math.sin(j * PI), e[1], .294 - j * .010]; });
  for (const [x, l] of [[.075, 0], [.225, -.01], [.365, -.02], [.585, -.03], [.715, -.05]]) { const z = -2.225 - l; W.slab('carbon', [[z + .10, x, .285], [z + .01, x, .230], [z, x, .150], [z + .025, x, .098], [-1.62, x, .098], [-1.62, x, .165], [-1.86, x, .255]], [0, .0065, 0]); W.slab('edge', [[z - .001, x - .0006, .150], [z + .004, x - .0006, .150], [z + .029, x - .0006, .098], [z + .024, x - .0006, .098]], [0, .0078, 0]); }
  const EXX = -.475, pipe = (m, q) => W.add(m, new THREE.LatheGeometry(q.map(v => new THREE.Vector2(...v)), 44).rotateX(-PI / 2).translate(EXX, .262, 0), 1); pipe('lip', [[.046, 1.86], [.046, 2.10], [.050, 2.125], [.0525, 2.165], [.0500, 2.168], [.0470, 2.160], [.0440, 2.10], [.0440, 1.90]]); pipe('matt', [[0, 1.93], [.0445, 1.93]]); pipe('lip', [[.060, 2.030], [.066, 2.034], [.066, 2.052], [.060, 2.056], [.046, 2.056]]);
  W.sweep('lip', [[EXX + .02, .262, -1.84], [EXX + .10, .268, -1.87], [EXX + .26, .270, -1.88]], .070, .050, { one: 1, n: 16, k: 24, flat: 3 });
  W.add('gloss', rbox(.150, .046, .040, .008).translate(0, .322, -2.098), 1); for (let k = 0; k < 6; k++) W.add('brake', rbox(.0185, .026, .006, .003).translate((k - 2.5) * .0225, .322, -2.119), 1);
  W.sweep('red', [[.300, .400, V.rear.on(.30, .40)[0] + .03], [.302, .402, V.rear.on(.30, .40)[0] - .030], [.300, .380, V.rear.on(.30, .40)[0] - .040], [.297, .366, V.rear.on(.30, .38)[0] - .016], [.297, .366, V.rear.on(.30, .38)[0] + .03]], .013, .0028, { one: 1, n: 30, k: 10, flat: 4 });
  // big wing on two tall uprights
  const foil = (c, t, m) => { const q = []; for (let k = 0; k <= 32; k++) { const a = k / 32 * PI * 2, s = (1 + Math.cos(a)) / 2, y = Math.sin(a) * t * (1.9 * Math.sqrt(1 - s) * (1 - .25 * (1 - s)) * (s + .02) + .10 * s) - m * Math.sin(PI * (1 - s)); q.push([-(.5 - (s - 0)) * c, y]); } return q; };
  const wing = (mat, zc, yc, c, t, m, tilt, X) => { const P = foil(c, t, m), ct = Math.cos(tilt), st = Math.sin(tilt); W.grid(mat, 10, 32, (i, j) => { const p = P[Math.round(j * 32)]; return [zc + p[0] * ct - p[1] * st, i * X, yc + p[1] * ct + p[0] * st - .010 * i * i]; }); }; wing('carbon', -1.985, 1.158, .285, .020, .022, .10, .905); wing('gloss', -2.112, 1.204, .070, .008, .006, .45, .905);
  { const z = -2.0, end = [[z + .175, .905, 1.170], [z + .150, .905, 1.215], [z - .165, .905, 1.250], [z - .180, .905, 1.235], [z - .175, .905, 1.040], [z - .140, .905, 1.022], [z + .090, .905, 1.050]]; W.slab('carbon', end, [0, .009, 0]); W.grid('edge', end.length, 1, (i, j) => { const p = end[Math.round(i * end.length) % end.length]; return [p[0], p[1] + .001 + j * .007, p[2] + .0012 * (p[2] > 1.15 ? 1 : -1)]; });
    ['blue', 'navy', 'red'].forEach((m, k) => W.slab(m, [[z + .02 - k * .026, .9142, 1.222 + k * .003], [z - .002 - k * .026, .9142, 1.2245 + k * .003], [z - .092 - k * .026, .9142, 1.036], [z - .070 - k * .026, .9142, 1.036]], [0, .0008, 0])); }
  const post = [[-1.800, 0, .885], [-1.990, 0, .885], [-2.105, 0, 1.146], [-1.905, 0, 1.146]], PX = .415, PY = (i, j) => mix(mix(post[0], post[3], j), mix(post[1], post[2], j), i); H.post = null;
  for (const o of [0, .008]) W.grid('carbon', 18, 20, (i, j) => { const p = PY(i, j); return [p[0], PX + o, p[2]]; }, { cut: (() => { const tri = (a, b, c, p) => { const s = (q, r) => (p[0] - r[0]) * (q[1] - r[1]) - (q[0] - r[0]) * (p[1] - r[1]), x = s(a, b), y = s(b, c), z = s(c, a); return (x > 0 && y > 0 && z > 0) || (x < 0 && y < 0 && z < 0); }, A = [PY(.20, .22), PY(.80, .22), PY(.74, .84)], B = A.map(p => [p[0], p[2]]); return q => { const p = [q[0], q[2]]; if (!tri(...B, p)) return null; let d = 1e9, r = q; for (let k = 0; k < 3; k++) { const a = B[k], b = B[(k + 1) % 3], x = b[0] - a[0], y = b[1] - a[1], t = clamp(((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y), 0, 1), e = Math.hypot(a[0] + x * t - p[0], a[1] + y * t - p[1]); if (e < d) { d = e; r = [a[0] + x * t, q[1], a[1] + y * t]; } } return r; }; })() });
  { const rimOf = P => W.grid('edge', P.length, 1, (i, j) => { const p = P[Math.round(i * P.length) % P.length]; return [p[0], PX + .008 * j, p[2]]; }); rimOf(post); rimOf([PY(.20, .22), PY(.80, .22), PY(.74, .84)]); W.add('gloss', rbox(.050, .014, .215, .005).translate(PX + .004, V.top.on(-1.89, PX)[2] + .004, -1.895)); for (const dz of [-.08, .08]) W.add('lip', new THREE.CylinderGeometry(.006, .006, .006, 6).translate(PX + .020, V.top.on(-1.89, PX)[2] + .012, -1.895 + dz)); W.add('gloss', rbox(.034, .012, .190, .004).rotateX(-.08).translate(PX + .004, 1.146, -2.005)); }

  // ---------- wheels ----------
  for (const [k, sx, z, r, w, x] of [['LF', 1, FA, RF, .300, .972], ['RF', -1, FA, RF, .300, .972], ['LB', 1, RA, RR, .325, 1.002], ['RB', -1, RA, RR, .325, 1.002]]) {
    const p = new THREE.Group(), sp = new THREE.Group(), t = wheel(M)(r, w / 2, z > 0), B = new Trim(), q = w / 2 - (z > 0 ? .135 : .165), c = (m, g) => B.add(m, g.translate(q * sx, 0, 0), 1); p.position.set((x - w / 2) * sx, r, z); p.add(sp); if (sx < 0) t.rotation.y = PI; sp.add(t);
    c('disc', turn([[.085, .015], [r * .585, .015], [r * .585, -.015], [.085, -.015]], 64)); c('tyre', turn([[.050, .020], [.100, .020], [.106, .012]], 40)); for (let i = 0; i < 24; i++) { const a = i / 24 * PI * 2; for (const e of [.0156, -.0156]) c('tyre', new THREE.BoxGeometry(.0006, .045, .0035).rotateX(.5).translate(e, r * .45, 0).rotateX(a)); }
    c('lip', new THREE.TorusGeometry(r * .515, .030, 12, 20, 1.05).rotateZ(z > 0 ? 2.6 : -.5).rotateY(PI / 2).scale(1.35, 1, 1)); B.build(M, p); car.add(p); wheels[k] = { piv: p, spin: sp, r }; }

  // coarse wire cage for the garage hologram
  const cage = [], seg = (a, b) => { for (const s of [1, -1]) cage.push(a[1] * s, a[2], a[0], b[1] * s, b[2], b[0]); }, span = (a, b, d) => Array.from({ length: Math.round((b - a) / d) + 1 }, (_, i) => a + i * d), net = (S, us, vs, skip) => { for (let j = 0; j < vs.length; j++) for (let i = 0; i < us.length; i++) { const p = S(us[i], vs[j]); if (skip?.(p)) continue; for (const [a, b] of [[1, 0], [0, 1], (i + j) % 2 ? [1, 1] : [-1, 1]]) if (us[i + a] !== undefined && vs[j + b] !== undefined) { const q = S(us[i + a], vs[j + b]); if (!skip?.(q)) seg(p, q); } } };
  net(body, span(0, 10, .32), span(0, 9, .75), q => arch(q) || hole(q)); net(roof, span(0, 10, .4), span(0, 4, .8)); net(T, span(0, 6, .6), span(0, 1, .25)); net(F, span(0, 6, .6), span(0, 1, .25)); for (const [z, r, x] of [[FA, RF, .97], [RA, RR, 1]]) for (let i = 0; i < 24; i++) { const Q = (k, q) => [z + Math.cos(k / 24 * PI * 2) * q, x, r + Math.sin(k / 24 * PI * 2) * q]; seg(Q(i, r), Q(i + 1, r)); seg(Q(i, r * .74), Q(i + 1, r * .74)); if (i % 3 === 0) seg(Q(i, .05), Q(i, r * .74)); } for (const y of [1.158, 1.05]) seg([-1.85, 0, y + .01], [-1.85, .905, y]); seg([-1.85, .905, 1.2], [-2.18, .905, 1.24]); seg([-1.85, .905, 1.04], [-2.18, .905, 1.03]);

  const { cockpit, piv, spin, ...more } = z4Cabin(car, bodyG, inHole, roof); cockpit.glass(looking); W.build(M, bodyG); for (const o of bodyG.children) if (o.name === 'film') o.renderOrder = 1;
  const P0 = V.rear.on(0, .555, .006), plate = makePlate(.34, .0748); plate.position.set(0, .555, P0[0] - .004); plate.rotation.set(-.06, PI, 0, 'YXZ'); bodyG.add(plate);
  const g = new THREE.Group(); car.rotation.y = PI; g.add(car);
  return { group: g, cage, cockpit, steer: { piv, spin, tilt: .32 }, panes: [M.glass], car, body: bodyG, wheels, plate, bounds: new THREE.Box3().setFromObject(bodyG), eye: { x: .34, y: 1.015, z: -.300, yaw: .025, pitch: -.135 }, brake, run, lamp, paint, flame: [.475, .262, 2.19], ...more };
}
