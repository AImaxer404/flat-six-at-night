// NIRMAL N12: a mid-engined V12 hypercar modelled entirely in code. No model file: every panel is lofted from the lines below.
// Car space: x = left, y = up, z = forward, metres. Only the left half is described; the right half is its mirror image.
import * as THREE from 'three';
import { carMat, makePlate } from './cars.js';
import { n12Cabin } from './cabin_n12.js';
import { doorMirror } from './mirrors.js';
import { U } from './shaders.js';
import { spl, surf, uAt, Mesher } from './loft.js';

const FA = 1.40, RA = -1.32, RF = .345, RR = .362, AF = .392, AR = .412;   // axles, wheel radii, arch radii
// Body lines from the bonnet centre down to the sill. Each has the same 11 stations, nose to tail: [z, x, y]
const Z = [2.30, 2.10, 1.80, 1.38, .92, .45, -.10, -.62, -1.34, -1.90, -2.20], ln = (x, y, z = Z) => z.map((q, i) => [q, x[i], y[i]]);
const LINES = [
  ln([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], [.375, .455, .525, .60, .68, .74, .80, .87, .905, .885, .87]),
  ln([.17, .22, .26, .30, .34, .40, .46, .46, .42, .40, .40], [.37, .447, .512, .582, .665, .725, .78, .845, .872, .855, .85], [2.29, 2.09, 1.79, 1.38, .92, .45, -.10, -.62, -1.34, -1.90, -2.20]),
  ln([.36, .45, .51, .55, .57, .61, .64, .63, .61, .60, .60], [.36, .43, .50, .575, .625, .655, .68, .735, .835, .84, .835], [2.23, 2.04, 1.77, 1.38, .92, .45, -.10, -.62, -1.34, -1.90, -2.20]),
  ln([.55, .66, .735, .785, .78, .75, .74, .78, .825, .805, .775], [.355, .475, .665, .805, .735, .655, .645, .755, .945, .925, .865], [2.12, 1.98, 1.74, 1.38, .92, .45, -.10, -.62, -1.34, -1.90, -2.19]),
  ln([.70, .815, .90, .945, .905, .84, .82, .90, .98, .955, .905], [.33, .42, .56, .695, .625, .565, .555, .63, .80, .80, .785], [2.00, 1.90, 1.71, 1.38, .92, .45, -.10, -.62, -1.34, -1.90, -2.17]),
  ln([.775, .885, .96, .995, .945, .845, .80, .885, 1.015, .985, .93], [.275, .325, .41, .48, .455, .425, .415, .44, .55, .615, .65], [1.92, 1.84, 1.69, 1.38, .92, .45, -.10, -.62, -1.34, -1.90, -2.15]),
  ln([.80, .905, .97, .99, .955, .90, .885, .925, 1.005, .97, .915], [.18, .19, .215, .235, .225, .205, .20, .21, .25, .37, .47], [1.90, 1.82, 1.68, 1.38, .92, .45, -.10, -.62, -1.34, -1.90, -2.13]),
  ln([.79, .895, .96, .975, .955, .935, .93, .945, .97, .91, .86], [.10, .10, .10, .10, .10, .10, .10, .10, .12, .19, .30], [1.90, 1.82, 1.68, 1.38, .92, .45, -.10, -.62, -1.34, -1.88, -2.10]),
];
// Cabin lines from the roof centre down to the glass base
const CZ = [1.06, .78, .46, .12, -.22, -.60, -1.05, -1.50, -1.92];
const CAB = [
  ln([0, 0, 0, 0, 0, 0, 0, 0, 0], [.655, .80, .955, 1.075, 1.115, 1.10, 1.045, .965, .885], CZ),
  ln([.18, .24, .29, .31, .31, .28, .22, .15, .08], [.65, .79, .942, 1.062, 1.102, 1.085, 1.03, .95, .875], CZ),
  ln([.34, .43, .49, .515, .51, .46, .36, .24, .13], [.635, .745, .875, .985, 1.03, 1.01, .955, .89, .84], CZ),
  ln([.43, .545, .625, .66, .655, .60, .47, .32, .18], [.61, .665, .755, .835, .875, .875, .855, .83, .80], CZ),
  ln([.47, .60, .69, .735, .735, .68, .54, .37, .21], [.55, .575, .60, .62, .64, .68, .72, .74, .74], CZ),
];
const body = surf(LINES), roof = surf(CAB);
const arch = q => { for (const [z, r] of [[FA, AF], [RA, AR]]) { const a = q[0] - z, b = q[2] - RF, d = Math.hypot(a, b); if (d < r && q[1] > .6) { const k = r / Math.max(d, 1e-4); return [z + a * k, q[1], RF + b * k]; } } return null; };

// opening in the bodywork under the glasshouse, so the driver sits in the car and not in a solid block
const HB = [[1.00, .36], [.78, .53], [.46, .61], [.12, .65], [-.22, .65], [-.60, .60], [-1.00, .46]];
const hole = q => { if (q[0] > 1 || q[0] < -1 || q[2] < .5) return null; for (let i = 0; i < HB.length - 1; i++) if (q[0] <= HB[i][0] && q[0] >= HB[i + 1][0]) { const t = (HB[i][0] - q[0]) / (HB[i][0] - HB[i + 1][0]); const x = HB[i][1] + (HB[i + 1][1] - HB[i][1]) * t; return q[1] < x ? [q[0], x, q[2]] : null; } return null; };

// station of a given z on body line v: whole stations first, then a few secant steps
const uZ = (v, z) => { let a = 0, b = 10; while (b - a > 1) { const m = (a + b) >> 1; body(m, v)[0] > z ? a = m : b = m; } let fa = body(a, v)[0] - z, fb = body(b, v)[0] - z; if (fa < 0) return a; if (fb > 0) return b; for (let i = 0; i < 5; i++) { const m = a + (b - a) * fa / (fa - fb || 1), f = body(m, v)[0] - z; if (Math.abs(f) < 1e-5) return m; if (f > 0) { a = m; fa = f; fb *= .6; } else { b = m; fb = f; fa *= .6; } } return a + (b - a) * fa / (fa - fb || 1); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], unit = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
// point and outward normal of the bodywork at road-facing position z on line v
const spot = (z, v) => { const u = uZ(v, z), p = body(u, v), n = unit(cross(sub(body(u + .03, v), p), sub(body(u, v + .03), p))), s = -1; return { p, n: [n[0] * s, n[1] * s, n[2] * s] }; };
const on = (z, v, h) => { const q = spot(z, v); return add(q.p, q.n, h); }, along = (C, t) => spl(C, t * (C.length - 1));
// an opening in the bodywork: the area between two curves of [z, line] points, with its outline in space
function opening(A, B, n = 14) {
  const zv = []; for (let i = 0; i < n; i++) zv.push(along(A, i / n)); for (let i = 0; i < 5; i++) zv.push(mix(along(A, 1), along(B, 1), i / 5)); for (let i = 0; i < n; i++) zv.push(along(B, 1 - i / n)); for (let i = 0; i < 5; i++) zv.push(mix(along(B, 0), along(A, 0), i / 5));
  const S = zv.map(q => spot(q[0], q[1])), L = S.map(q => q.p), N = S.map(q => q.n), c = L.reduce((a, p) => add(a, p, 1 / L.length), [0, 0, 0]), O = L.map((p, i) => { const t = sub(L[(i + 1) % L.length], L[(i + L.length - 1) % L.length]), o = unit(cross(t, N[i])), d = sub(p, c); return o[0] * d[0] + o[1] * d[1] + o[2] * d[2] < 0 ? [-o[0], -o[1], -o[2]] : o; });
  const z0 = Math.min(...zv.map(q => q[0])), z1 = Math.max(...zv.map(q => q[0])), v0 = Math.min(...zv.map(q => q[1])), v1 = Math.max(...zv.map(q => q[1]));
  const snap = (q, v) => { if (q[0] < z0 || q[0] > z1 || v < v0 || v > v1) return null; let ins = false; for (let i = 0, j = zv.length - 1; i < zv.length; j = i++) { const a = zv[i], b = zv[j]; if (a[1] > v !== b[1] > v && q[0] < (b[0] - a[0]) * (v - a[1]) / (b[1] - a[1]) + a[0]) ins = !ins; } if (!ins) return null;
    let bd = 1e9, bp = q; for (let i = 0; i < L.length; i++) { const a = L[i], e = sub(L[(i + 1) % L.length], a), d = sub(q, a), t = Math.min(1, Math.max(0, (d[0] * e[0] + d[1] * e[1] + d[2] * e[2]) / (e[0] * e[0] + e[1] * e[1] + e[2] * e[2] || 1))), p = add(a, e, t), w = Math.hypot(...sub(q, p)); if (w < bd) { bd = w; bp = p; } } return bp; };
  return { A, B, L, N, O, snap };
}
const DUCT = {                 // every recess cut into the body: outline curves, then depth in metres
  side: [[[-.22, 4.62], [-.52, 4.0], [-.88, 3.55]], [[-.22, 4.75], [-.55, 5.72], [-.86, 5.80]], .085], front: [[[.86, 4.35], [.60, 4.5], [.34, 4.95]], [[.90, 5.80], [.66, 5.66], [.34, 5.1]], .055],
  bonnet: [[[1.62, .55], [1.40, .42], [1.18, .5]], [[1.60, 1.55], [1.36, 1.75], [1.16, 1.65]], .05], shoulder: [[[-.42, 1.9], [-.62, 1.7], [-.92, 1.6]], [[-.42, 2.05], [-.62, 2.55], [-.92, 2.6]], .04],
  wing: [[[1.70, 2.22], [1.42, 2.12], [1.13, 2.20]], [[1.655, 2.70], [1.41, 2.80], [1.15, 2.66]], .035],
  lamp: [[[1.985, 3.08], [1.85, 2.97], [1.64, 2.91], [1.46, 2.94]], [[1.915, 3.95], [1.80, 4.12], [1.62, 3.8], [1.46, 2.99]], .05] };

export function buildHyper() {
  const C = (r, g, b) => ({ value: new THREE.Color(r, g, b) }), brake = C(.1, .002, .001), run = C(.16, .003, .001), lamp = C(6, 6.6, 7.6), sig = C(3, .06, .03), paint = new THREE.Color(.56, .555, .55);
  const M = { paint: carMat({ color: [1, 1, 1], rough: .32, metal: .12, coat: 1 }), carbon: carMat({ color: [.012, .012, .0135], rough: .3, metal: .3, coat: .8 }), matt: carMat({ color: [.007, .007, .008], rough: .75 }), sill: carMat({ color: [.012, .012, .0135], rough: .55, metal: .2, coat: .12 }), edge: carMat({ color: [.17, .17, .18], rough: .42, metal: .5, coat: .4 }), mesh: carMat({ color: [.17, .172, .18], rough: .5, metal: .35 }), mir: carMat({ color: [.55, .57, .60], rough: .02, metal: 1 }), lens: carMat({ color: [.02, .022, .026], rough: .02, alpha: .10 }), blued: carMat({ color: [.16, .13, .22], rough: .25, metal: 1 }), glass: carMat({ color: [.006, .006, .008], rough: .03, alpha: .72 }), gloss: carMat({ color: [.004, .004, .005], rough: .05, coat: 1 }),
    metal: carMat({ color: [.34, .33, .32], rough: .22, metal: 1 }), rim: carMat({ color: [.085, .085, .092], rough: .26, metal: .9, coat: .6 }), tyre: carMat({ color: [.012, .012, .012], rough: .85 }), disc: carMat({ color: [.20, .20, .20], rough: .35, metal: 1 }), caliper: carMat({ color: [.62, .30, .01], rough: .3, coat: .7 }),
    lamp: carMat({ color: [.5, .5, .5], emis: lamp }), tail: carMat({ color: [.1, .004, .004], emis: sig }), brake: carMat({ color: [.08, .004, .004], rough: .2, emis: brake, coat: 1 }), tan: carMat({ color: [.16, .075, .03], rough: .7 }), dark: carMat({ color: [.03, .03, .033], rough: .7 }) };
  M.paint.uniforms.uColor.value = paint;
  const car = new THREE.Group(), bodyG = new THREE.Group(), wheels = {}, W = new Mesher(); car.add(bodyG);
  const holes = Object.fromEntries(Object.entries(DUCT).map(([k, [a, b, d]]) => [k, { ...opening(a, b), d }])), holeL = Object.values(holes);
  // panel on the bodywork between two curves, lifted by h (negative = sunk)
  W.patch = (m, S, A, B, h = .006, nu = 24, nv = 6) => W.grid(m, nu, nv, (i, j) => { const a = along(A, i), b = along(B, i); return on(a[0] + (b[0] - a[0]) * j, a[1] + (b[1] - a[1]) * j, h); });
  const ring = (H, i) => { const n = H.L.length, t = i * n, a = Math.floor(t) % n, b = (a + 1) % n, f = t % 1; return [mix(H.L[a], H.L[b], f), mix(H.N[a], H.N[b], f), mix(H.O[a], H.O[b], f)]; };
  const duct = (k, floor, frame = 'gloss', w = .008) => { const H = holes[k], n = H.L.length; W.grid('matt', n, 2, (i, j) => { const [p, q, o] = ring(H, i); return add(add(p, q, -H.d * j), o, -H.d * .18 * j); }); W.patch(floor || 'matt', body, H.A, H.B, -H.d, 16, 8); if (frame) W.grid(frame, n, 2, (i, j) => { const [p, q, o] = ring(H, i); return add(add(p, q, j === .5 ? .006 : j ? .001 : -.012), o, j ? (j - .35) * w * 1.5 : 0); }); return H; };
  // vane standing in a duct at share r of its width (or at share r of its length when x is set)
  const vane = (H, r, x, m = 'gloss', top = -.004) => { const P = (i, k, h) => { const t = x ? r + k : .03 + i * .94, g = x ? .03 + i * .94 : r + k, a = along(H.A, t), b = along(H.B, t); return on(a[0] + (b[0] - a[0]) * g, a[1] + (b[1] - a[1]) * g, h); }; const e = x ? .010 : .016; W.grid(m, 12, 1, (i, j) => P(i, 0, -H.d * (1 - j) + top * j)); W.grid('edge', 12, 1, (i, j) => P(i, (j - .5) * e * 2, top + .0015)); };
  const wire = (H, n, h, t0 = 0, t1 = 1) => { for (const d of [1, -1]) for (let k = -n; k < n * 2; k++) { const pt = (g, w) => { const t = (k + (d > 0 ? g : 1 - g) * n * .55 + w) / n; if (t < -.6 / n || t > 1 + .6 / n) return null; const T = t0 + (t1 - t0) * Math.min(1, Math.max(0, t)), a = along(H.A, T), b = along(H.B, T); return on(a[0] + (b[0] - a[0]) * g, a[1] + (b[1] - a[1]) * g, h); }; for (let g = 0; g < 4; g++) { const a = pt(g / 4, 0), b = pt((g + 1) / 4, 0), c = pt((g + 1) / 4, .13), e = pt(g / 4, .13); if (a && b && c && e) W.grid('mesh', 1, 1, (i, j) => mix(mix(a, b, i), mix(e, c, i), j)); } } };
  // faceted beam through points [z, x, y]: w wide, t thick, 'up' is where its broad face looks
  const beam = (M, m, pts, w, t, up, one) => { const n = pts.length - 1, F = pts.map((p, i) => { const T = unit(sub(pts[Math.min(n, i + 1)], pts[Math.max(0, i - 1)])), S = unit(cross(T, up)), U = cross(S, T), W2 = (Array.isArray(w) ? w[i] : w) / 2, H2 = (Array.isArray(t) ? t[i] : t) / 2; return [[-1, -.2], [-.55, 1], [.55, 1], [1, -.2], [.5, -1], [-.5, -1]].map(([a, b]) => add(add(p, S, a * W2), U, b * H2)); }); for (let k = 0; k < 6; k++) M.grid(m, n, 1, (i, j) => F[Math.round(i * n)][j ? (k + 1) % 6 : k], { one }); for (const e of [0, n]) M.grid(m, 2, 1, (i, j) => F[e][j ? 5 - Math.round(i * 2) : Math.round(i * 2)], { one }); };
  // small part (built around the y axis) seated on the bodywork, y pointing outwards
  const seat = (m, g, z, v, h = 0, one) => { const q = spot(z, v); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(q.n[1], q.n[2], q.n[0]))); g.translate(q.p[1] + q.n[1] * h, q.p[2] + q.n[2] * h, q.p[0] + q.n[0] * h); W.add(m, g, one); };
  const bolt = (r = .007, h = .006) => new THREE.CylinderGeometry(r * .85, r, h, 6);

  // ---------- outer skin ----------
  const skin = (m, v0, v1, nv) => W.grid(m, 230, nv, (i, j) => { const v = v0 + (v1 - v0) * j, p = body(i * 10, v); p.v = v; return p; }, { cut: q => { const a = (q.v > 2.99 && arch(q)) || hole(q); if (a) return a; for (const H of holeL) { const s = H.snap(q, q.v); if (s) return s; } return null; } });
  skin('paint', 0, 4, 34); skin('paint', 4, 5, 12); skin('paint', 5, 6, 12); skin('sill', 6, 7, 5);
  W.grid('edge', 60, 1, (i, j) => { const z = .98 - i * 1.86, p = spot(z, 6.86 + j * .1); return add(p.p, p.n, .003); });   // bright line along the sill
  // rolled wheel-arch lips, found where the arch circle meets the skin
  for (const [z, r] of [[FA, AF], [RA, AR]]) { const pt = [], n = 44; for (let k = 0; k <= n; k++) { const a = -.55 + (Math.PI + 1.1) * k / n, qz = z + Math.cos(a) * r, qy = RF + Math.sin(a) * r; let lo = 2.9, hi = 7; if (qy < .115) continue; for (let i = 0; i < 9; i++) { const m = (lo + hi) / 2; body(uZ(m, qz), m)[2] > qy ? lo = m : hi = m; } pt.push([body(uZ(lo, qz), lo), a]); } const m = pt.length - 1; W.grid('gloss', m, 3, (i, j) => { const [p, a] = pt[Math.round(i * m)], k = [[.006, -.002], [.004, .005], [-.006, .004], [-.010, -.045]][Math.round(j * 3)]; return [p[0] + Math.cos(a) * k[0], p[1] + k[1], p[2] + Math.sin(a) * k[0]]; }); }
  // nose: a carbon mouth under the painted edge, with painted blades and a splitter
  const edge = v => body(0, v), rearEdge = v => body(10, v);
  W.grid('matt', 40, 8, (i, j) => { const e = edge(i * 6), k = Math.sin(j * Math.PI) * .10; return [e[0] - .02 - k - j * .03, e[1], e[2] + (.105 - e[2]) * j]; });
  W.grid('carbon', 40, 2, (i, j) => { const e = edge(i * 7); return [e[0] + .075 - j * .55, e[1] * (1 + .03 * (1 - j)), .098]; }); W.grid('carbon', 40, 1, (i, j) => { const e = edge(i * 7); return [e[0] + .075, e[1] * 1.03, .098 - j * .018]; });
  W.slab('paint', [[2.27, .20, .345], [2.255, .29, .335], [2.23, .44, .115], [2.24, .36, .115]], [-.10, 0, 0]); W.slab('paint', [[2.02, .69, .305], [1.93, .775, .27], [1.95, .80, .115], [2.02, .74, .115]], [-.08, 0, 0]);
  W.slab('carbon', [[1.98, .80, .11], [1.74, .99, .11], [1.72, 1.0, .30], [1.80, .955, .24]], [0, .012, 0]);
  for (let i = 0; i < 5; i++) W.bar('carbon', [2.17 - i * .012, 0, .15 + i * .042], [2.05 - i * .012, .52 + i * .02, .15 + i * .042], .008, .02);

  W.grid('edge', 40, 1, (i, j) => { const e = edge(i * 7); return [e[0] + .077, e[1] * 1.031, .097 - j * .010]; });                    // lit front edge of the splitter
  for (const x of [.34]) { W.add('metal', new THREE.CylinderGeometry(.005, .005, .15, 10).rotateX(-.35).translate(x, .165, 2.235)); }
  beam(W, 'carbon', [[1.99, .775, .245], [1.88, .86, .262], [1.74, .955, .292]], [.05, .09, .10], .007, [0, .3, 1]); beam(W, 'edge', [[2.013, .797, .248], [1.905, .896, .265], [1.76, 1.003, .296]], .008, .009, [0, .3, 1]);   // canards
  W.add('caliper', new THREE.TorusGeometry(.020, .006, 8, 22).rotateY(.35).translate(-.50, .235, 2.20), 1); W.add('metal', new THREE.CylinderGeometry(.006, .006, .05, 8).rotateX(Math.PI / 2).translate(-.50, .235, 2.165), 1);   // tow hook

  // headlights: a dark recess, a long bright blade along the crest and a short one dropping down the nose
  { const H = duct('lamp', 'gloss', 'gloss', .010); for (let k = 0; k < 4; k++) vane(H, .22 + k * .17, 0, 'gloss', -.022); W.patch('lens', body, H.A, H.B, -.003, 26, 8);
    for (const [z, v, q] of [[1.875, 3.42, .030], [1.785, 3.45, .027], [1.70, 3.36, .021]]) { seat('metal', new THREE.TorusGeometry(q, .0045, 8, 26).rotateX(Math.PI / 2), z, v, -.016); seat('gloss', new THREE.CylinderGeometry(q, q * .8, .03, 26, 1, true), z, v, -.03); seat('blued', new THREE.SphereGeometry(q * .74, 18, 10, 0, 7, 0, 1.4), z, v, -.036); seat('lamp', new THREE.TorusGeometry(q * .52, .0028, 6, 22).rotateX(Math.PI / 2), z, v, -.0125); seat('lamp', new THREE.SphereGeometry(q * .2, 10, 6), z, v, -.014); } }
  W.patch('lamp', body, [[2.03, 2.95], [1.84, 2.84], [1.60, 2.80], [1.34, 2.86]], [[2.02, 3.06], [1.84, 2.95], [1.60, 2.88], [1.34, 2.88]], .011, 36, 2);
  W.patch('lamp', body, [[1.99, 3.05], [1.90, 3.8], [1.85, 4.45]], [[1.965, 3.1], [1.872, 3.8], [1.838, 4.45]], .011, 20, 2);
  // vents: bonnet ducts, front wing slots, side intake with a floating blade, shoulder scoop. All real holes with a floor, walls and vanes
  { const H = duct('bonnet'); wire(H, 9, -.034); for (const t of [.16, .84]) vane(H, t, 1, 'carbon', -.010); W.patch('paint', body, [[1.485, .43], [1.40, .42], [1.335, .44]], [[1.455, 1.66], [1.36, 1.75], [1.285, 1.70]], .010, 10, 6); W.patch('gloss', body, [[1.485, .43], [1.335, .44]], [[1.455, 1.66], [1.285, 1.70]], -.004, 6, 4); }
  for (let i = 0; i < 4; i++) { W.patch('matt', body, [[1.46 - i * .075, 2.72], [1.45 - i * .075, 3.15]], [[1.42 - i * .075, 2.72], [1.41 - i * .075, 3.15]], .004, 10, 2); W.grid('carbon', 10, 3, (a, j) => on(1.462 - i * .075 - a * .01 - j * .034, 2.73 + a * .41, .005 + .013 * Math.sin(j * 2.2))); }
  { const H = duct('wing'); for (let k = 0; k < 6; k++) vane(H, .12 + k * .155, 1, 'carbon', .003); }
  { const H = duct('front'); wire(H, 9, -.040); vane(H, .36, 0, 'carbon', -.006); vane(H, .68, 0, 'carbon', -.006); }
  { const H = duct('side'); wire(H, 13, -.066, .3, 1); vane(H, .20, 0, 'carbon', -.020); vane(H, .74, 0, 'carbon', -.020); const A = [[-.33, 4.74], [-.62, 4.66], [-.90, 4.56]], B = [[-.33, 4.86], [-.62, 5.04], [-.90, 5.04]]; W.patch('paint', body, A, B, .022, 16, 4); W.patch('gloss', body, A, B, .002, 16, 2); for (const C of [A, B]) W.grid('paint', 16, 1, (i, j) => { const q = along(C, i); return on(q[0], q[1], .002 + .02 * j); }); }
  { const H = duct('shoulder'); wire(H, 6, -.028); vane(H, .5, 0, 'carbon', -.008); }
  // engine deck louvres: raised blades over dark slots
  for (let i = 0; i < 6; i++) { const z = -1.18 - i * .13; W.patch('matt', body, [[z, .50], [z - .02, 1.55]], [[z - .065, .50], [z - .085, 1.5]], .005, 14, 2); W.grid('carbon', 14, 3, (a, j) => on(z + .012 - a * .02 - j * .058, .52 + a * 1.0, .004 + .020 * Math.sin(j * 2.3))); }
  // door handle, fuel cap, bonnet and deck fasteners
  W.patch('gloss', body, [[-.02, 4.30], [-.20, 4.26]], [[-.02, 4.52], [-.20, 4.48]], .003, 10, 3); W.patch('paint', body, [[-.030, 4.33], [-.165, 4.30]], [[-.030, 4.47], [-.165, 4.44]], .010, 10, 3); W.patch('edge', body, [[-.17, 4.28], [-.193, 4.275]], [[-.17, 4.49], [-.193, 4.485]], .006, 2, 2);
  seat('gloss', new THREE.CylinderGeometry(.066, .068, .006, 40), -1.60, 3.02, .002, 1); seat('edge', new THREE.TorusGeometry(.060, .0035, 8, 40).rotateX(Math.PI / 2), -1.60, 3.02, .005, 1); seat('carbon', new THREE.CylinderGeometry(.052, .054, .008, 40), -1.60, 3.02, .005, 1); seat('metal', new THREE.BoxGeometry(.062, .008, .012), -1.60, 3.02, .011, 1);
  for (const [z, v] of [[1.98, 1.4], [1.02, 1.55], [-1.10, 2.35], [-1.95, 2.1]]) { seat('gloss', new THREE.CylinderGeometry(.017, .018, .003, 22), z, v, .002); seat('metal', new THREE.CylinderGeometry(.010, .011, .006, 18), z, v, .004); }
  const cut = (a, b, w = .006) => W.patch('matt', body, a.map(p => [p[0] + w / 2, p[1]]), a.map((p, i) => [p[0] - w / 2, p[1] + (b || 0)]), .0025, 26, 1);
  cut([[.62, 3.0], [.56, 4.0], [.50, 5.0], [.42, 5.9]]); cut([[-.42, 3.0], [-.36, 3.8], [-.24, 4.6], [-.20, 5.9]]); cut([[.42, 5.86], [.1, 5.88], [-.20, 5.86]], .05, 0); const seam = pts => W.grid('matt', 40, 1, (i, j) => { const a = along(pts, i), b = along(pts, Math.min(1, i + .02)), c = along(pts, Math.max(0, i - .02)), d = [b[0] - c[0], (b[1] - c[1]) * .2], l = Math.hypot(...d) || 1; return on(a[0] - d[1] / l * .006 * (j - .5), a[1] + d[0] / l * .006 * (j - .5) / .2, .0022); }); seam([[2.02, .0], [2.00, .9], [1.93, 1.75], [1.75, 2.12], [1.45, 2.22], [1.10, 2.25]]); seam([[-1.02, 1.75], [-1.30, 2.35], [-1.75, 2.45], [-2.12, 2.5]]);

  // ---------- cabin ----------
  const R = (m, u0, u1, v0, v1, nu, nv, h = 0) => W.grid(m, nu, nv, (i, j) => { const p = roof(u0 + (u1 - u0) * i, v0 + (v1 - v0) * j); return [p[0], p[1] + h * (p[1] > .05 ? 1 : 0), p[2] + h]; });
  R('glass', 0, 3.25, 0, 2.25, 34, 14); R('glass', .9, 5.1, 2.45, 3.5, 40, 8); R('gloss', 3.25, 5.4, 0, 2.25, 26, 14, .001); R('carbon', 5.4, 8, 0, 4, 34, 22, .001); R('gloss', 5.1, 5.45, 2.2, 4, 6, 10, .001);
  R('gloss', 0, 5.4, 2.22, 2.48, 50, 3, .0025); R('gloss', 0, 5.4, 3.48, 4, 50, 4, .001); R('gloss', 0, .9, 2.45, 3.5, 10, 6, .001); R('gloss', 3.3, 3.5, 2.4, 3.5, 3, 6, .002);
  W.grid('carbon', 12, 30, (i, j) => { const a = i * Math.PI / 2, t = j, w = .115 * (1 - .55 * t * t), h = .075 * Math.pow(1 - t, .7) + .004, z = -.36 - t * .95 - .05 * Math.sin(a) * (1 - t); return [z, w * Math.cos(a), roof(uAt(roof, 0, z), 0)[1 + 1] - .006 + h * Math.sin(a) * 1.1]; });   // roof scoop
  W.grid('matt', 12, 1, (i, j) => { const a = i * Math.PI / 2; return [-.375 - .05 * Math.sin(a) * j, .108 * Math.cos(a) * j, 1.098 + .078 * Math.sin(a) * j]; });
  W.slab('carbon', [[-1.0, 0, 1.03], [-1.30, 0, 1.045], [-1.95, 0, 1.06], [-2.08, 0, 1.02], [-2.02, 0, .87]], [0, .007, 0]);    // tail fin
  // mirrors on thin arms, standing on the front wings where the driver sees them
  beam(W, 'carbon', [[.80, .765, .672], [.785, .805, .700], [.755, .845, .722], [.720, .880, .735]], [.070, .052, .046, .050], .018, [.35, -.5, .8]);
  const looking = doorMirror(W, { at: [.905, .775, .640], yaw: .30, w: .206, h: .092, depth: .150, e: .62, rise: -.004, top: 'carbon', low: 'carbon', rim: 'edge' });

  // ---------- tail ----------
  W.grid('carbon', 44, 14, (i, j) => { const e = rearEdge(i * 5), low = .40 + .10 * Math.pow(i, 4); return [e[0] + .035 + Math.sin(j * Math.PI) * .035 + j * .06, e[1] * (1 - .05 * j), e[2] - .012 + (low - e[2] + .012) * j]; });
  W.grid('paint', 44, 2, (i, j) => { const e = rearEdge(i * 5); return [e[0] - .028 * Math.sin(j * Math.PI / 2 + .001), e[1], e[2] - j * .018]; });
  for (const [z, x0, x1, y0, y1] of [[-2.170, .26, .74, .475, .600]]) for (const d of [1, -1]) for (let k = -5; k < 17; k++) { const n = 5, P = (g, w) => { const x = x0 + (k + (d > 0 ? g : 1 - g) * 5 + w) * (x1 - x0) / 16; return x < x0 || x > x1 ? null : [z - .045 * (1 - Math.pow(x / .84, 4)) - .012, x, y0 + (y1 - y0) * g]; }; for (let g = 0; g < n; g++) { const a = P(g / n, 0), b = P((g + 1) / n, 0), c = P((g + 1) / n, .16), e = P(g / n, .16); if (a && b && c && e) W.grid('mesh', 1, 1, (i, j) => mix(mix(a, b, i), mix(e, c, i), j)); } }
  for (const y of [.468, .606]) beam(W, 'gloss', [[-2.226, .245, y], [-2.215, .50, y], [-2.190, .755, y]], .014, .016, [-1, 0, 0]); for (const [x, z] of [[.25, -2.226], [.75, -2.190]]) beam(W, 'gloss', [[z, x, .468], [z, x, .606]], .012, .016, [-1, 0, 0]);
  // the signature: one stretched N of light across the whole tail
  const T = (a, b, w) => { W.bar('gloss', [-2.196, ...a], [-2.196, ...b], w + .022, .03, 1); W.bar('tail', [-2.214, ...a], [-2.214, ...b], w, .012, 1); };
  T([.80, .625], [.745, .775], .022); T([.745, .775], [-.745, .625], .020); T([-.745, .625], [-.80, .775], .022);
  // twin exhausts in the middle
  for (const x of [.088]) { W.add('metal', new THREE.LatheGeometry([[.058, 0], [.074, 0], [.078, -.01], [.078, -.16], [.062, -.16], [.058, -.02]].map(p => new THREE.Vector2(...p)), 40).rotateX(-Math.PI / 2).translate(x, .515, -2.245)); W.add('blued', new THREE.LatheGeometry([[.0575, -.012], [.052, -.02], [.049, -.05], [.047, -.15]].map(p => new THREE.Vector2(...p)), 36).rotateX(-Math.PI / 2).translate(x, .515, -2.245)); W.add('metal', new THREE.LatheGeometry([[.034, -.028], [.038, -.026], [.040, -.032], [.040, -.14], [.034, -.14], [.034, -.028]].map(p => new THREE.Vector2(...p)), 30).rotateX(-Math.PI / 2).translate(x, .515, -2.245)); W.add('matt', new THREE.CircleGeometry(.06, 30).rotateY(Math.PI).translate(x, .515, -2.105)); for (let k = 0; k < 3; k++) W.add('metal', new THREE.BoxGeometry(.018, .004, .05).translate(.046, 0, 0).rotateZ(k * 2.094 + .5).translate(x, .515, -2.19)); W.add('edge', new THREE.TorusGeometry(.0765, .0028, 8, 44).translate(x, .515, -2.246)); }
  W.add('gloss', new THREE.CylinderGeometry(.105, .115, .05, 40, 1, true).rotateX(Math.PI / 2).translate(.088, .515, -2.17));
  // diffuser with fins
  W.grid('carbon', 20, 12, (i, j) => [-2.26 + j * .85, i * .84, .335 - .235 * Math.pow(j, .8) + .02 * i * (1 - j)]); W.grid('carbon', 20, 1, (i, j) => [-2.26 + j * .14, i * .84, .335 + .02 * i + j * .08]);
  for (const x of [.10, .30, .50, .70]) W.slab('carbon', [[-2.30, x, .345], [-2.32, x, .16], [-2.16, x, .10], [-1.75, x, .10], [-1.75, x, .16]], [0, .010, 0]);
  for (const x of [.10, .30, .50, .70]) W.slab('edge', [[-2.302, x - .001, .345], [-2.323, x - .001, .16], [-2.314, x - .001, .16], [-2.293, x - .001, .345]], [0, .012, 0]); W.grid('edge', 20, 1, (i, j) => [-2.262, i * .84, .330 + .02 * i + j * .006]);
  W.slab('brake', [[-2.275, 0, .30], [-2.275, .05, .30], [-2.275, .03, .245], [-2.275, 0, .245]], [.02, 0, 0]);
  // rear wing: swan-neck mounts holding it from above
  const foil = (t, c, th) => { const a = t * Math.PI * 2, x = (1 - Math.cos(a)) / 2, y = th * 2.6 * Math.sqrt(x) * (1 - x) * (a < Math.PI ? 1 : -.45); return [c * (.5 - x), y + .05 * c * Math.sin(x * Math.PI) * -1]; };
  const wing = (m, z0, y0, c, tilt, half) => W.grid(m, 30, 28, (i, j) => { const f = foil(j, c * (1 - .12 * i * i), .10), k = tilt, cs = Math.cos(k), sn = Math.sin(k); return [z0 + f[0] * cs + f[1] * sn - .05 * i * i, i * half, y0 - f[0] * sn + f[1] * cs + .03 * Math.sin(i * Math.PI / 2) - .035 * Math.pow(i, 3)]; });
  wing('carbon', -2.10, 1.235, .36, .13, .93); wing('carbon', -2.315, 1.30, .11, .42, .93);
  W.slab('carbon', [[-1.90, .925, 1.30], [-2.10, .925, 1.385], [-2.45, .925, 1.40], [-2.42, .925, 1.13], [-2.16, .925, 1.09], [-1.94, .925, 1.18]], [0, .012, 0]); W.slab('tail', [[-2.452, .927, 1.385], [-2.425, .927, 1.15], [-2.420, .927, 1.15], [-2.447, .927, 1.385]], [0, .008, 0]);
  const neck = [[-1.52, .875], [-1.60, 1.04], [-1.72, 1.20], [-1.90, 1.31], [-2.06, 1.315], [-2.12, 1.285]], wide = [.17, .10, .075, .065, .06, .05];
  for (let i = 0; i < neck.length - 1; i++) { const n = (a, k) => { const p = neck[Math.max(0, a - 1)], q = neck[Math.min(neck.length - 1, a + 1)], d = [q[0] - p[0], q[1] - p[1]], l = Math.hypot(...d); return [neck[a][0] - d[1] / l * wide[a] / 2 * k, .40, neck[a][1] + d[0] / l * wide[a] / 2 * k]; }; W.slab('carbon', [n(i, 1), n(i + 1, 1), n(i + 1, -1), n(i, -1)], [0, .014, 0]); }
  for (const [z, y] of [[-2.02, 1.27], [-2.17, 1.255], [-2.33, 1.30]]) W.add('metal', bolt(.010, .008).rotateZ(Math.PI / 2).translate(.940, y, z)); for (const [z, y] of [[-1.545, .955], [-1.575, 1.0], [-1.98, 1.316], [-2.04, 1.318]]) W.add('metal', bolt(.0075, .022).rotateZ(Math.PI / 2).translate(.407, y, z));
  W.patch('gloss', body, [[-1.42, 1.62], [-1.62, 1.62]], [[-1.42, 1.95], [-1.62, 1.95]], .004, 8, 3); beam(W, 'edge', [[-1.93, .932, 1.305], [-2.10, .932, 1.388], [-2.45, .932, 1.402]], .010, .006, [0, 0, 1]); W.grid('edge', 30, 1, (i, j) => [-1.915 - .05 * i * i + j * .004 - .02, i * .925, 1.2135 + .03 * Math.sin(i * Math.PI / 2) - .035 * Math.pow(i, 3) + j * .008]);
  // wheel wells, floor
  for (const [z, r] of [[FA, AF], [RA, AR]]) { const x0 = z > 0 ? .725 : .56; W.add('matt', new THREE.CylinderGeometry(z > 0 ? .351 : r + .004, r + .004, .942 - x0, 48, 1, true, -.58, Math.PI + 1.16).rotateZ(Math.PI / 2).translate((.942 + x0) / 2, RF, z)); W.add('matt', new THREE.CircleGeometry(z > 0 ? .335 : r, 40).rotateY(Math.PI / 2).translate(z > 0 ? .692 : .55, RF, z)); }
  W.grid('matt', 2, 2, (i, j) => [1.9 - j * 3.6, i * .93, .115]);

  const { cockpit, piv, spin, revs } = n12Cabin(car, bodyG, HB, roof); cockpit.glass(looking);

  W.build(M, bodyG);

  // ---------- wheels ----------
  const wc = document.createElement('canvas'); wc.width = 2048; wc.height = 64; { const x = wc.getContext('2d'); x.fillStyle = '#c9c9c4'; x.font = '700 50px "Saira Semi Condensed","DIN Alternate","Arial Narrow",sans-serif'; x.textBaseline = 'middle'; x.textAlign = 'center'; x.letterSpacing = '10px'; for (const [t, c] of [['NIRMAL', 260], ['N12 CORSA', 1284]]) x.fillText(t, c, 35); x.font = '600 26px "Saira Semi Condensed","Arial Narrow",sans-serif'; x.letterSpacing = '4px'; x.fillText('325/30 ZR21', 770, 35); x.fillText('TUBELESS', 1790, 35); }
  const wt = new THREE.CanvasTexture(wc); wt.colorSpace = THREE.SRGBColorSpace; wt.anisotropy = 8; const wall = carMat({ map: wt, color: [.22, .22, .21], rough: .8 });
  for (const [k, x, z, r, w] of [['LF', .835, FA, RF, .27], ['RF', -.835, FA, RF, .27], ['LB', .825, RA, RR, .335], ['RB', -.825, RA, RR, .335]]) {
    const s = Math.sign(x), p = new THREE.Group(), sp = new THREE.Group(), A = new Mesher(), B = new Mesher(), h = w / 2, ri = r * .745, V = q => new THREE.Vector2(q[0], q[1]); p.position.set(x, r, z); p.add(sp);
    const out = g => g.rotateZ(-Math.PI / 2 * s);                      // lathe axis y -> outboard
    A.put('tyre', out(new THREE.LatheGeometry([[ri, -h + .02], [ri + .012, -h], [r - .035, -h - .004], [r - .008, -h + .022], [r, -h + .05], [r, h - .05], [r - .008, h - .022], [r - .035, h + .004], [ri + .012, h], [ri, h - .02]].map(V), 64)));
    A.put('rim', out(new THREE.LatheGeometry([[ri, -h + .02], [ri - .014, -h + .03], [ri - .03, 0], [ri - .024, h - .06], [ri - .012, h - .026]].map(V), 64))); A.put('edge', out(new THREE.LatheGeometry([[ri - .012, h - .026], [ri + .003, h - .012], [ri + .006, h - .004], [ri + .002, h + .001], [ri - .004, h - .008]].map(V), 64)));
    const pol = (q, a, f) => [Math.sin(a) * q, f * s, Math.cos(a) * q], face = [0, s, 0], prof = q => h - .070 + .052 * Math.pow(Math.max(0, (q - .06) / (ri - .06)), 1.7);
    for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2, q0 = .046, q1 = ri * .60, q2 = ri - .008; beam(A, 'rim', [0, .34, .67, 1].map(t => { const q = q0 + (q1 - q0) * t; return pol(q, a, prof(q)); }), [.052, .040, .036, .040], [.030, .026, .024, .022], face, 1);
      for (const d of [-1, 1]) beam(A, 'rim', [0, .3, .65, 1].map(t => { const q = q1 - .012 + (q2 - q1 + .012) * t; return pol(q, a + d * (.02 + .235 * Math.pow(t, .8)), prof(q)); }), [.026, .023, .023, .030], [.024, .022, .022, .024], face, 1);
      for (const d of [-.224, 0, .224]) { const p = pol(ri - .002, a + d + .224, h - .012); A.put('metal', bolt(.0055, .008).rotateZ(-Math.PI / 2 * s).translate(p[1], p[2], p[0])); } const lk = pol(.047, a + .449, h - .066); A.put('metal', bolt(.0065, .012).rotateZ(-Math.PI / 2 * s).translate(lk[1], lk[2], lk[0])); }
    A.put('rim', out(new THREE.LatheGeometry([[.070, h - .115], [.068, h - .082], [.056, h - .070], [.034, h - .066], [.030, h - .080]].map(V), 40))); A.put('caliper', out(new THREE.CylinderGeometry(.027, .030, .026, 6).translate(0, h - .060, 0))); A.put('edge', out(new THREE.CylinderGeometry(.015, .017, .034, 20).translate(0, h - .058, 0))); A.put('metal', out(new THREE.CylinderGeometry(.004, .004, .02, 8).translate(ri - .014, h - .022, 0)));
    // tyre: two raised beads and lettering on the wall
    for (const q of [ri + .016, r - .022]) A.put('tyre', new THREE.TorusGeometry(q, .0022, 6, 64).rotateY(Math.PI / 2).translate((h + .0035) * s, 0, 0));
    { const g = new THREE.RingGeometry(ri + .020, r - .027, 72, 1).rotateY(Math.PI / 2 * s), U = g.attributes.uv, P = g.attributes.position; for (let q = 0; q < U.count; q++) { const c = q % 73, o = Math.floor(q / 73); U.setXY(q, 1 - c / 72, o); } g.translate((h + .0062) * s, 0, 0); const t = new THREE.Mesh(g, wall); t.name = 'wall'; sp.add(t); }
    // vented, drilled disc on a dark bell; it turns with the wheel
    const rd = ri * .835, dx = -.02 * s; for (const f of [.013, -.006]) A.put('disc', out(new THREE.LatheGeometry([[.098, f - .003], [rd, f - .003], [rd, f + .003], [.098, f + .003]].map(V), 56)).translate(dx, 0, 0)); A.put('rim', out(new THREE.LatheGeometry([[.050, .034], [.090, .028], [.100, .017], [.101, .004]].map(V), 40)).translate(dx, 0, 0));
    for (let k = 0; k < 36; k++) { const a = k / 36 * Math.PI * 2; A.put('matt', new THREE.BoxGeometry(.013, .040, .004).translate(0, rd - .022, 0).rotateX(a).translate(dx + .0035 * s, 0, 0)); for (const [q, o] of [[.122, 0], [.150, .06], [.178, .12]]) if (q < rd - .012) A.put('matt', new THREE.CircleGeometry(.0048, 7).rotateY(Math.PI / 2 * s).translate(dx + .0168 * s, Math.cos(a + o) * q, Math.sin(a + o) * q)); }
    // six-pot caliper: a curved body over the disc edge with piston covers and a bridge
    { const a0 = z > 0 ? 2.72 : -.42, span = .88, q0 = ri * .50, q1 = ri * .93, sec = [[q0, .020], [q0 + .012, .044], [q0 + .05, .050], [q1 - .022, .048], [q1, .034], [q1, -.034], [q1 - .02, -.044], [q0 + .012, -.040], [q0, -.018]], P = (q, a, f) => [Math.cos(a) * q, dx + f * s, Math.sin(a) * q]; for (let k = 0; k < sec.length - 1; k++) B.grid('caliper', 12, 1, (i, j) => { const [q, f] = sec[k + j], e = 1 - .22 * Math.pow(Math.abs(i * 2 - 1), 6); return P(q0 + (q - q0) * e, a0 + i * span, f); }, { one: 1 }); for (const i of [0, 12]) { const A2 = a0 + i / 12 * span; B.grid('caliper', 4, 1, (t, j) => { const [q, f] = sec[Math.round(j ? t * 4 : 8 - t * 4)]; return P(q0 + (q - q0) * .78, A2, f); }, { one: 1 }); }
      for (let k = 0; k < 3; k++) { const a = a0 + span * (.2 + k * .3), q = (q0 + q1) / 2, p = P(q, a, .050); B.put('caliper', out(new THREE.CylinderGeometry(.017, .020, .008, 18)).translate(p[1], p[2], p[0])); B.put('metal', out(new THREE.CylinderGeometry(.007, .007, .012, 6)).translate(p[1], p[2], p[0])); } }
    A.build(M, sp); B.build(M, p); car.add(p); wheels[k] = { piv: p, spin: sp, r };
  }
  const plate = makePlate(.40, .088); plate.position.set(0, .405, -2.262); plate.rotation.y = Math.PI; bodyG.add(plate);
  // coarse wire cage for the garage hologram
  const cage = [], seg = (a, b) => { for (const s of [1, -1]) cage.push(a[1] * s, a[2], a[0], b[1] * s, b[2], b[0]); };
  const net = (S, us, vs, skip) => { for (let j = 0; j < vs.length; j++) for (let i = 0; i < us.length; i++) { const p = S(us[i], vs[j]); if (skip && skip(p)) continue; for (const [a, b] of [[1, 0], [0, 1], (i + j) % 2 ? [1, 1] : [-1, 1]]) if (us[i + a] !== undefined && vs[j + b] !== undefined) { const q = S(us[i + a], vs[j + b]); if (!(skip && skip(q))) seg(p, q); } } };
  const span = (a, b, d) => Array.from({ length: Math.round((b - a) / d) + 1 }, (_, i) => a + i * d);
  net(body, span(0, 10, .32), span(0, 7, .7), q => arch(q) || hole(q)); net(roof, span(0, 8, .4), span(0, 4, .8)); net((u, v) => { const e = rearEdge(u), t = v; return [e[0], e[1], e[2] + (.42 - e[2]) * t]; }, span(0, 5, .5), span(0, 1, .25));
  net((u, v) => { const f = foil(v, .36, .10); return [-2.10 + f[0], u, 1.235 + f[1]]; }, span(0, .93, .155), span(0, 1, .125));
  for (const [z, r] of [[FA, RF], [RA, RR]]) for (let i = 0; i < 28; i++) { const P = (k, q) => [z + Math.cos(k / 28 * 6.2832) * q, .97, r + Math.sin(k / 28 * 6.2832) * q]; seg(P(i, r), P(i + 1, r)); seg(P(i, r * .74), P(i + 1, r * .74)); if (i % 3 === 0) seg(P(i, r * .74), P(i, .05)); }
  const g = new THREE.Group(); car.rotation.y = Math.PI; g.add(car);
  return { group: g, cage, cockpit, steer: { piv, spin, tilt: .3 }, panes: [M.glass], car, body: bodyG, wheels, brake, run, sig, lamp, plate, paint, bounds: new THREE.Box3().setFromObject(bodyG), eye: { x: 0, y: .915, z: -.23, yaw: 0, pitch: -.115 }, flame: [0, .515, 2.31], revs };
}
