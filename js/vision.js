// MERCEDES-AMG VISION GRAN TURISMO: the silver show car, modelled entirely in code. No model file: every panel is lofted from the lines below.
// Points are [z, x, y]: z forward, x left, y up, metres. The right half is the mirror image.
import * as THREE from 'three';
import { carMat } from './cars.js';
import { ln, spl } from './loft.js';
import { visionCabin } from './cabin_vision.js';
import { shell, own, tailLamp, twill, BASE, turn } from './gran.js';
import { Trim, rbox } from './trim.js';

const FA = 1.48, RA = -1.44, RF = .362, RR = .372;
const z0 = [2.36, 2.20, 1.92, 1.48, 1.00, .47, -.05, -.60, -1.44, -2.00, -2.40], zs = (f, r, a = 0) => z0.map((z, i) => i < 3 ? f[i] : i === 10 ? r : i === 9 ? z + a : z);
const LINES = [      // bonnet centre, dome edge, valley, wing top, shoulder, flank, waist, sill
  ln([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], [.560, .640, .728, .808, .852, .874, .90, .91, .905, .845, .770], z0),
  ln([.22, .25, .28, .31, .335, .36, .42, .45, .46, .47, .46], [.559, .639, .727, .806, .848, .871, .903, .912, .905, .845, .770], zs([2.352, 2.194, 1.918], -2.40)),
  ln([.50, .52, .535, .545, .56, .60, .65, .67, .65, .65, .64], [.540, .612, .686, .752, .797, .838, .872, .885, .908, .855, .775], zs([2.300, 2.155, 1.895], -2.395)),
  ln([.73, .77, .80, .81, .80, .79, .80, .83, .845, .85, .83], [.520, .602, .722, .838, .820, .803, .826, .862, .950, .893, .785], zs([2.185, 2.075, 1.850], -2.375)),
  ln([.865, .91, .95, .968, .912, .876, .872, .908, .998, .988, .935], [.480, .545, .645, .732, .705, .697, .720, .758, .812, .782, .715], zs([2.035, 1.950, 1.785], -2.330)),
  ln([.905, .945, .988, 1.0, .922, .872, .868, .912, 1.012, 1.0, .950], [.365, .400, .455, .505, .500, .510, .525, .545, .580, .580, .570], zs([2.010, 1.915, 1.755], -2.300)),
  ln([.905, .94, .978, .985, .885, .832, .822, .855, .985, .970, .915], [.225, .228, .238, .255, .285, .300, .305, .310, .315, .380, .430], zs([2.000, 1.905, 1.750], -2.275)),
  ln([.890, .925, .962, .972, .955, .950, .955, .962, .968, .930, .870], [.112, .112, .112, .112, .112, .112, .112, .112, .130, .220, .320], zs([1.995, 1.900, 1.750], -2.245)),
];
const CZ = [.68, .47, .23, -.03, -.30, -.60, -.95, -1.34, -1.72, -2.06, -2.34];
const CAB = [
  ln([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], [.868, .993, 1.122, 1.214, 1.252, 1.250, 1.214, 1.134, 1.025, .905, .795], CZ),
  ln([.27, .325, .365, .388, .392, .382, .365, .35, .335, .32, .30], [.862, .983, 1.111, 1.203, 1.241, 1.239, 1.203, 1.124, 1.016, .897, .788], CZ),
  ln([.52, .555, .578, .588, .588, .576, .555, .53, .51, .49, .47], [.846, .945, 1.060, 1.142, 1.176, 1.174, 1.142, 1.072, .975, .866, .765], CZ),
  ln([.64, .672, .692, .704, .706, .698, .682, .665, .65, .63, .61], [.825, .885, .955, 1.003, 1.024, 1.028, 1.018, .982, .920, .830, .735], CZ),
  ln([.72, .755, .778, .792, .797, .792, .778, .765, .76, .74, .72], [.77, .775, .785, .80, .815, .83, .845, .860, .835, .775, .68], CZ),
];

// five broad blades that twist like a turbine, polished, on a red centre lock
function wheel(mats) { return (r, h, front) => {
  const g = new THREE.Group(), T = new Trim(), Q = r * .845, f = h - (front ? .020 : .030);
  T.add('tyre', turn([[Q, -h + .02], [Q + .012, -h], [r - .026, -h - .004], [r - .007, -h + .018], [r, -h + .042], [r, h - .042], [r - .007, h - .018], [r - .026, h + .004], [Q + .012, h], [Q, h - .02]], 88), 1);
  T.add('chrome', turn([[Q - .030, f - .050], [Q - .024, f - .010], [Q - .012, h - .008], [Q + .003, h - .003], [Q + .005, h - .014]], 88), 1); T.add('barrel', turn([[Q - .004, -h + .03], [Q - .016, -h + .05], [Q - .030, f - .06], [Q - .030, f - .050]], 72), 1);
  for (let i = 0; i < 5; i++) { const a0 = i / 5 * Math.PI * 2, P = (t, e) => { const q = .050 + (Q - .018 - .050) * t, w = .034 + .062 * Math.pow(t, 1.25) - .018 * Math.sin(Math.PI * t), a = a0 + .40 * Math.pow(t, 1.35) + e * w / q * (1 - .12 * t), tw = e * .016 * (.35 + t) + .010 * (1 - e * e); return [f - .012 - .034 * Math.pow(1 - t, 1.6) + tw - .008 * t, Math.cos(a) * q, Math.sin(a) * q]; };
    T.sheet('chrome', 14, 20, (i2, j) => P(j, i2 * 2 - 1), 1); T.sheet('barrel', 14, 20, (i2, j) => { const p = P(j, i2 * 2 - 1); return [p[0] - .010 - .022 * (1 - Math.pow(i2 * 2 - 1, 2)), p[1], p[2]]; }, 1); for (const e of [-1, 1]) T.sheet('chrome', 2, 20, (i2, j) => { const p = P(j, e); return [p[0] - i2 * .011, p[1], p[2]]; }, 1); }
  T.add('chrome', turn([[0, f - .030], [.030, f - .030], [.050, f - .036], [.066, f - .052], [.068, f - .075]], 48), 1); T.add('red', turn([[0, f - .010], [.017, f - .010], [.022, f - .014], [.030, f - .030]], 6), 1); T.add('red', new THREE.TorusGeometry(.043, .0045, 8, 48).rotateY(Math.PI / 2).translate(f - .030, 0, 0), 1);
  T.build(mats, g); return g; }; }

export function buildVision() {
  const C = (r, g, b) => ({ value: new THREE.Color(r, g, b) }), brake = C(.1, .002, .001), run = C(.16, .003, .001), lamp = C(6, 6.3, 7), paint = new THREE.Color(.36, .365, .372);
  const sticker = `vec3 deco(vec3 o,vec3 c){ if(o.y<.70) return c; vec2 q=vec2(o.x,o.z); float w=fwidth(o.x)+fwidth(o.z)+.0004;
    vec2 p=q-vec2(-.30,1.02); if(abs(p.x)>.12||abs(p.y)>.12) p=q-vec2(-.24,-.86); float d=length(p); c=mix(c,vec3(.62,.63,.64),smoothstep(w,-w,d-.066)); c=mix(c,vec3(.60,.010,.008),smoothstep(w,-w,abs(d-.056)-.0085)); c=mix(c,vec3(.60,.010,.008),smoothstep(w,-w,max(abs(p.x)-.030,abs(p.y)-.007))); return c; }`;
  const M = {
    paint: own({ color: [1, 1, 1], rough: .25, metal: .62, coat: .6 }, sticker, [[BASE, 'vec4 b=vec4(deco(vO,uColor),uAlpha);']]), carbon: own({ color: [.030, .030, .033], rough: .52, metal: .05, coat: .18 }, twill, [[BASE, 'vec4 b=vec4(uColor*twill(vec2(vO.x+vO.y*.5,vO.z+vO.y)),uAlpha);']]),
    matt: carMat({ color: [.007, .007, .008], rough: .8 }), glass: carMat({ color: [.006, .006, .008], rough: .03, alpha: .72 }), gloss: carMat({ color: [.004, .004, .005], rough: .05, coat: 1 }), mir: carMat({ color: [.55, .57, .60], rough: .02, metal: 1 }), chrome: carMat({ color: [.84, .84, .85], rough: .17, metal: .92 }), barrel: carMat({ color: [.20, .20, .21], rough: .3, metal: 1 }), steel: carMat({ color: [.62, .61, .60], rough: .34, metal: .8 }),
    red: carMat({ color: [.55, .010, .008], rough: .35, coat: .5 }), line: carMat({ color: [.60, .012, .008], rough: .4, emis: C(.01, 0, 0) }), tyre: carMat({ color: [.011, .011, .012], rough: .85 }), disc: carMat({ color: [.24, .24, .24], rough: .32, metal: 1 }), caliper: carMat({ color: [.45, .008, .008], rough: .35, coat: .5 }),
    lamp: carMat({ color: [.5, .5, .5], emis: lamp }), tail: tailLamp(run), brake: carMat({ color: [.08, .004, .004], rough: .2, coat: 1, emis: brake }),
  };
  M.paint.uniforms.uColor.value = paint;
  const S = shell({ LINES, CAB, FA, RA, RF, RR, AF: .402, AR: .412, bend: .05, round: .62, tuck: [-.015, -.010] }), { W, body, roof, F, T, onT, onF, cut, run: runL, R } = S;
  S.skin('paint', 0, 4, 34); S.skin('paint', 4, 5, 12); S.skin('paint', 5, 6, 12); S.skin('paint', 6, 7, 10); S.lips('paint', .008); S.splitter('carbon', .075, 'line'); S.glasshouse({ stalk: 'carbon', wide: .024, flat: 2.6, way: [[.760, .806, .530], [.806, .858, .516], [.862, .898, .500], [.930, .918, .482]], at: [.950, .942, .420], yaw: .24, w: .188, h: .084, depth: .150, b: .006, e: .70, rise: -.008, out: .010, low: 'carbon' }); S.wells(); S.seam('paint', 5, 7);

  // ---------- nose: a wide grille of upright polished blades round the star ----------
  const VM = 2.55, top = v => .085 + .05 * Math.pow(v / VM, 3), bot = v => .74 - .22 * Math.pow(v / VM, 2.2), g = (v, k) => F(v, top(v) + (bot(v) - top(v)) * k);
  W.grid('paint', 40, 4, (i, j) => F(i * VM, top(i * VM) * j)); W.grid('paint', 40, 6, (i, j) => F(i * VM, bot(i * VM) + (1 - bot(i * VM)) * j)); W.grid('paint', 20, 28, (i, j) => F(VM + (5 - VM) * i, j));
  W.grid('gloss', 40, 3, (i, j) => { const p = g(i * VM, 0); return [p[0] - j * .14, p[1], p[2] - j * .006]; }); W.grid('gloss', 40, 3, (i, j) => { const p = g(i * VM, 1); return [p[0] - j * .14, p[1], p[2] + j * .012]; }); W.grid('gloss', 3, 14, (i, j) => { const p = g(VM, j); return [p[0] - i * .12, p[1] - i * .02, p[2]]; }); W.grid('matt', 30, 8, (i, j) => { const p = g(i * VM, j); return [p[0] - .115, p[1], p[2]]; });
  const xg = v => F(v, .4)[1], vOf = x => { let a = 0, b = VM; for (let i = 0; i < 20; i++) { const m = (a + b) / 2; xg(m) < x ? a = m : b = m; } return (a + b) / 2; };
  for (let k = 0; k < 13; k++) { const x = .030 + k * .0425; if (x > xg(VM) - .015) break; if (x < .118) continue; const v = vOf(x); for (const [a, b] of [[.03, .95]]) W.grid('chrome', 10, 8, (i, j) => { const p = g(v, a + (b - a) * i), q = j * Math.PI * 2, t = Math.sin(Math.PI * Math.min(1, i * 1.0)) * .3 + .7; return [p[0] - .030 + Math.cos(q) * .022, x + Math.sin(q) * .0068 * t, p[2]]; }); }
  { const c = g(0, .5), zc = c[0] + .004, y = c[2], r = .112; W.add('chrome', new THREE.TorusGeometry(r, .0095, 14, 72).translate(0, y, zc), 1);      // the star
    for (let k = 0; k < 3; k++) { const a = Math.PI / 2 + k / 3 * Math.PI * 2, q = [], P = (l, o, h) => [Math.cos(a) * l - Math.sin(a) * o, y + Math.sin(a) * l + Math.cos(a) * o, zc + h]; const tri = (...t) => t.forEach(v => q.push(...v)); for (const s of [1, -1]) { tri(P(0, 0, .016), P(r, 0, .002), P(.012, .0205 * s, .002)); tri(P(0, 0, .016), P(.012, .0205 * s, .002), P(-.012, .0205 * s, .002)); } const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); m.computeVertexNormals(); W.add('chrome', m, 1); } }
  // slim lamps swept back into the wings: a dark lens, a line of light on its upper edge and three projectors
  W.patch('gloss', body, [[2.235, 2.72], [2.10, 2.86], [1.94, 3.10], [1.80, 3.36]], [[2.130, 3.42], [2.02, 3.66], [1.90, 3.70], [1.80, 3.44]], .004, 44, 12); W.patch('lamp', body, [[2.222, 2.80], [2.09, 2.93], [1.94, 3.15], [1.82, 3.36]], [[2.214, 2.87], [2.083, 3.00], [1.935, 3.20], [1.82, 3.385]], .010, 44, 2); W.patch('lamp', body, [[2.132, 3.36], [2.03, 3.57], [1.92, 3.62]], [[2.126, 3.42], [2.025, 3.63], [1.915, 3.66]], .010, 30, 2);
  for (const [z, v] of [[2.150, 3.10], [2.080, 3.22], [2.010, 3.33]]) { let a = 0, b = 10; for (let i = 0; i < 26; i++) { const m = (a + b) / 2; body(m, v)[0] > z ? a = m : b = m; } const p = body((a + b) / 2, v); W.add('chrome', new THREE.SphereGeometry(.019, 16, 10).translate(p[1], p[2] - .002, p[0])); W.add('lamp', new THREE.SphereGeometry(.0085, 10, 8).translate(p[1] + .004, p[2] + .012, p[0] + .011)); }
  // ducts low in the corners
  W.grid('matt', 12, 10, (i, j) => { const p = F(3.05 + i * 1.10, .52 + j * (.34 - .10 * i)); return [p[0] + .005, p[1] + .003, p[2]]; }); for (const k of [.60, .72]) W.grid('chrome', 14, 3, (i, j) => { const p = F(3.10 + i * .98, k + j * .018 - i * .03); return [p[0] + .014, p[1] + .008, p[2]]; });

  // ---------- bonnet and flanks ----------
  W.patch('matt', body, [[1.14, 1.30], [.98, 1.40], [.80, 1.56]], [[1.10, 1.76], [.96, 1.80], [.80, 1.72]], .004, 22, 5); for (let k = 0; k < 4; k++) W.patch('paint', body, [[1.105 - k * .068, 1.36 + k * .045], [1.09 - k * .068, 1.70 + k * .01]], [[1.075 - k * .068, 1.38 + k * .045], [1.06 - k * .068, 1.70 + k * .01]], .012, 10, 3);
  runL([[2.02, 2.30], [1.6, 2.30], [1.1, 2.26], [.72, 2.24]], .035); cut([[2.10, 0], [2.09, 1.0], [2.06, 1.8], [2.02, 2.32]], .007); cut([[.52, 2.95], [.56, 4.0], [.54, 5.0], [.46, 5.75]]); cut([[-.80, 3.0], [-.72, 3.8], [-.60, 4.7], [-.54, 5.75]]); runL([[.46, 5.72], [0, 5.76], [-.54, 5.72]], .03);
  W.patch('steel', body, [[-.40, 4.42], [-.60, 4.40]], [[-.40, 4.50], [-.60, 4.48]], .009, 14, 3);
  W.patch('carbon', body, [[.96, 6.55], [.55, 6.10], [-.10, 5.98], [-.62, 6.06], [-.94, 6.55]], [[.96, 6.58], [.55, 6.80], [-.10, 6.80], [-.62, 6.80], [-.94, 6.58]], .004, 60, 10); W.grid('line', 50, 4, (i, j) => { const z = FA - .43 - i * (FA - RA - .86), p = S.sideAt(z, .125), a = j * Math.PI; return [z, p[1] + .001 + Math.sin(a) * .004, .116 + Math.cos(a) * .0042]; });

  // ---------- roof running into the tail, deck vents ----------
  R('paint', 6.0, 10, 0, 2.16, 44, 16); W.grid('matt', 24, 1, (i, j) => { const p = roof(5.98 + j * .03, i * 2.12); return [p[0], p[1], p[2] + .0025]; });
  W.patch('matt', body, [[-1.90, 2.52], [-2.05, 2.36], [-2.22, 2.28]], [[-1.92, 3.02], [-2.08, 2.98], [-2.24, 2.92]], .004, 24, 8); for (const z of [-1.99, -2.08, -2.17]) W.patch('paint', body, [[z, 2.44], [z - .01, 2.94]], [[z - .030, 2.42], [z - .040, 2.92]], .012, 14, 3);

  // ---------- tail: one dark band edged with light, with the eight pipes inside it ----------
  const L0 = .10, L1 = .44; W.grid('paint', 44, 3, (i, j) => T(i * 5, L0 * j)); W.grid('paint', 44, 16, (i, j) => T(i * 5, L1 + (1 - L1) * j)); W.grid('matt', 48, 8, (i, j) => { const p = T(i * 5, L0 + (L1 - L0) * j), k = 1 - Math.pow(i, 10); return [p[0] + .030 * Math.sin(j * Math.PI) * k + .003 * k, p[1] * (1 - .003 * k), p[2]]; });
  const band = (m, a, b, h) => W.grid(m, 60, 5, (i, j) => { const p = T(i * 5, a + (b - a) * j); return [p[0] - h * Math.sin(Math.PI * (.15 + .7 * j)), p[1] * (1 + .004 * i), p[2]]; });
  band('tail', L0 + .005, L0 + .060, .012); band('tail', L1 - .060, L1 - .005, .012); band('brake', L0 + .022, L0 + .043, .015);
  W.patch('tail', body, [[-2.325, 4.02], [-2.20, 4.05], [-2.02, 4.12]], [[-2.325, 4.22], [-2.20, 4.20], [-2.02, 4.17]], .007, 30, 3);                      // the light runs round the corner
  for (const x of [.085, .235, .385, .535]) { const y = .668, z = onT(x, y)[0]; const o = new Trim(); o.sweep('steel', [[x, y, z + .10], [x, y, z + .02], [x, y, z - .014]], .046, .0185, { n: 10, k: 40, flat: 5, one: 1 }); for (const geo of o.b.steel) W.add('steel', geo); W.add('matt', rbox(.078, .025, .006, .008).translate(x, y, z - .0165)); }
  W.grid('carbon', 40, 14, (i, j) => { const e = T(i * 5, 1), y = .40 + (.115 - .40) * Math.pow(j, .75); return [e[0] + .012 + j * (.62 - .10 * i), e[1] * (1 - .02 * j), y]; }); W.grid('line', 40, 3, (i, j) => { const e = T(i * 5, 1); return [e[0] - .004 * Math.sin(j * Math.PI), e[1], .404 - j * .010]; });
  for (const x of [.20, .40, .60, .76]) W.slab('carbon', [[-2.30, x, .37], [-2.36, x, .22], [-2.22, x, .125], [-1.66, x, .115], [-1.66, x, .16]], [0, .010, 0]);
  W.add('gloss', rbox(.112, .124, .05, .008).translate(0, .235, -2.352), 1); for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) W.add('brake', rbox(.026, .028, .006, .004).translate((a - 1) * .032, .235 + (b - 1) * .035, -2.379), 1);      // square rain light

  S.roll(M, wheel(M), .985, .27, .33);
  return S.finish(M, visionCabin, { plate: [.470, onT(0, .47)[0] - .014, .34], brake, run, lamp, paint, flame: [.31, .668, 2.45], flame2: [-.31, .668, 2.45] });
}
