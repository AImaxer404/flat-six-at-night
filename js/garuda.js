// NIRMAL GARUDA: the divine eagle, a fighter jet with number plates. An original design, modelled entirely in code: every panel is lofted from the lines below.
// A slim fuselage with a beak and a bubble canopy, four wheel pods hung off it on wing blades, open air in between, and one big afterburner.
// Points are [z, x, y]: z forward, x left, y up, metres. Only the left half is described. Flat strips between the lines give the creases.
import * as THREE from 'three';
import { carMat, makePlate } from './cars.js';
import { ln, spl, Mesher } from './loft.js';
import { own, twill, BASE, turn, FONT } from './gran.js';
import { Trim, rbox } from './trim.js';
import { doorMirror } from './mirrors.js';
import { garudaCabin } from './cabin_garuda.js';

const FA = 1.46, RA = -1.36, RF = .355, RR = .374, AF = .386, AR = .405, NZ = -2.06, NY = .587, NR = .285;     // axles, wheel and arch radii, nozzle: start, height, radius
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); }, sm = t => t * t * (3 - 2 * t);
const L = P => t => spl(P, t * (P.length - 1));                                    // a body line as a function of 0..1, nose to tail
// smooth curve through [position, value] pairs, falling positions
const pro = (z, v) => q => { const n = z.length; if (q >= z[0]) return v[0]; if (q <= z[n - 1]) return v[n - 1]; let i = 0; while (q < z[i + 1]) i++; const s = k => k <= 0 || k >= n - 1 ? (v[Math.min(n - 1, Math.max(1, k))] - v[Math.min(n - 1, Math.max(1, k)) - 1]) / (z[Math.min(n - 1, Math.max(1, k))] - z[Math.min(n - 1, Math.max(1, k)) - 1]) : (v[k + 1] - v[k - 1]) / (z[k + 1] - z[k - 1]), h = z[i + 1] - z[i], t = (q - z[i]) / h, u = t * t, w = u * t; return (2 * w - 3 * u + 1) * v[i] + (w - 2 * u + t) * h * s(i) + (3 * u - 2 * w) * v[i + 1] + (w - u) * h * s(i + 1); };

// ---------- fuselage: crest, deck crease, shoulder, lower chine, keel ----------
const Z = [2.42, 2.35, 2.14, 1.75, 1.40, 1.02, .50, 0, -.50, -1.0, -1.5, NZ], o3 = Z.map(() => .0002);
const C = L(ln(o3, [.372, .432, .512, .595, .655, .712, .770, .805, .835, .852, .862, NY + NR], Z));
const M_ = L(ln([.006, .026, .066, .118, .165, .245, .405, .436, .420, .365, .295, .2015], [.368, .418, .488, .560, .612, .655, .692, .712, .738, .768, .792, NY + .2015], Z));
const S = L(ln([.012, .055, .135, .235, .320, .410, .495, .530, .520, .468, .395, NR], [.360, .390, .436, .488, .528, .568, .605, .635, .662, .682, .672, NY], Z));
const B = L(ln([.008, .042, .105, .195, .265, .335, .415, .445, .435, .378, .300, .2015], [.352, .325, .278, .218, .188, .170, .160, .160, .170, .200, .270, NY - .2015], Z));
const K = L(ln(o3, [.348, .305, .245, .182, .150, .130, .125, .125, .130, .150, .210, NY - NR], Z));
const at = (F, z) => { let a = 0, b = 1; for (let i = 0; i < 22; i++) { const m = (a + b) / 2; F(m)[0] > z ? a = m : b = m; } return F((a + b) / 2); };       // point of a line at a given z

// ---------- canopy: half width at its foot and height of its crest, nose to tail ----------
const CF = 1.13, CB = -1.92, belt = pro([CF, 1.0, .84, .60, .30, 0, -.30, -.70, -1.15, -1.55, CB], [0, .125, .222, .325, .384, .398, .388, .335, .225, .115, 0]);
const crest = pro([CF, .95, .70, .40, .10, -.18, -.50, -.90, -1.30, -1.65, CB], [.700, .785, .898, 1.004, 1.066, 1.084, 1.062, .998, .932, .886, .862]);
const foot = z => { const c = at(C, z), m = at(M_, z), k = Math.min(1, belt(z) / m[1]); return mix(c, m, k); };
const can = (z, t, h = 0) => { const f = foot(z), w = belt(z), a = t * Math.PI / 2, y = Math.max(.002, crest(z) - f[2]); return [z, (w + h) * Math.pow(Math.max(0, Math.cos(a)), .86) * (1 + .05 * Math.sin(2 * a)), f[2] - .004 + (y + h) * Math.pow(Math.sin(a), .94)]; };   // t: 0 foot .. 1 crest
const tub = z => Math.max(.12, at(S, z)[1] - .055);                                 // inside half width of the cockpit

// ---------- wheel pods: ridge, creases either side of it, and the two lower edges ----------
const arc = (z, r, y, x, a0) => t => { const a = -a0 + (Math.PI + 2 * a0) * t; return [z + Math.cos(a) * r, x - .016 * Math.pow(2 * t - 1, 4), y + Math.sin(a) * r]; };
const PF = {
  r: L(ln([.845, .845, .850, .864, .878, .884, .894, .908, .922], [.13, .31, .545, .728, .808, .766, .625, .405, .185], [2.06, 2.05, 1.99, 1.815, 1.46, 1.11, .76, .40, .05])),
  o: L(ln([.915, .930, .955, .985, 1.004, 1.000, .990, .970, .945], [.13, .275, .445, .615, .705, .660, .525, .335, .155], [2.00, 1.985, 1.915, 1.745, 1.46, 1.14, .82, .44, .06])),
  i: L(ln([.785, .765, .728, .694, .688, .708, .775, .855, .905], [.13, .295, .510, .680, .750, .705, .57, .365, .170], [2.00, 1.985, 1.93, 1.765, 1.46, 1.14, .82, .44, .06])),
  a: arc(FA, AF, RF, 1.006, .60), b: L(ln([.785, .760, .712, .670, .664, .680, .760, .850, .905], [.128, .128, .128, .128, .128, .128, .130, .135, .150], [1.995, 1.97, 1.90, 1.73, 1.46, 1.14, .82, .44, .06])), c: [1.4, .86, .40] };
const PR = {
  r: L(ln([.938, .922, .902, .886, .876, .874, .872, .870, .868], [.175, .365, .580, .768, .868, .862, .790, .600, .275], [.18, -.14, -.50, -.92, -1.36, -1.78, -2.10, -2.255, -2.285])),
  o: L(ln([.958, .978, .998, 1.014, 1.022, 1.012, .975, .915, .895], [.145, .290, .470, .645, .752, .742, .680, .520, .265], [.17, -.18, -.57, -.96, -1.36, -1.74, -2.05, -2.225, -2.255])),
  i: L(ln([.918, .848, .764, .688, .684, .688, .745, .822, .842], [.160, .325, .530, .705, .800, .792, .725, .545, .265], [.16, -.17, -.55, -.94, -1.36, -1.74, -2.05, -2.225, -2.255])),
  a: arc(RA, AR, RR, 1.022, .56), b: L(ln([.918, .848, .762, .680, .668, .674, .735, .815, .842], [.130, .130, .130, .130, .130, .140, .170, .215, .255], [.15, -.18, -.55, -.94, -1.36, -1.74, -2.03, -2.20, -2.25])), c: [-1.2, .86, .40] };

// thin sharp fan blades, swept like a compressor, inside a dark outer ring
function wheel(mats) { return (r, h) => {
  const g = new THREE.Group(), T = new Trim(), Q = r * .872, f = h - .016, n = 18;
  T.add('tyre', turn([[Q, -h + .02], [Q + .008, -h], [r - .022, -h - .003], [r - .006, -h + .016], [r, -h + .036], [r, h - .036], [r - .006, h - .016], [r - .022, h + .003], [Q + .008, h], [Q, h - .02]], 88), 1);
  T.add('ring', turn([[Q - .046, f - .034], [Q - .043, f - .004], [Q - .034, h - .002], [Q - .004, h + .001], [Q + .004, h - .010]], 88), 1); T.add('blade', turn([[Q - .046, f - .006], [Q - .0425, f - .0005], [Q - .039, h - .0035]], 88), 1); T.add('barrel', turn([[Q - .002, -h + .03], [Q - .016, -h + .05], [Q - .040, f - .06], [Q - .046, f - .034]], 72), 1);
  for (let k = 0; k < n; k++) { const a0 = k / n * Math.PI * 2, P = (t, e) => { const q = .052 + (Q - .040 - .052) * t, w = .0085 + .0235 * Math.pow(t, .9), a = a0 + .62 * Math.pow(t, 1.25) + e * w / q; return [f - .008 - .030 * Math.pow(1 - t, 1.8) - (e * .5 + .5) * (.010 + .020 * t), Math.cos(a) * q, Math.sin(a) * q]; };
    T.sheet('blade', 3, 12, (i, j) => { const e = i * 2 - 1, p = P(j, e); return [p[0] + .003 * (1 - e * e), p[1], p[2]]; }, 1); T.sheet('ring', 1, 12, (i, j) => { const p = P(j, -1); return [p[0] - i * .024, p[1], p[2]]; }, 1); T.sheet('blade', 1, 12, (i, j) => { const p = P(j, -1 + i * .16); return [p[0] + .0014, p[1], p[2]]; }, 1); }
  for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + .2; T.add('blade', new THREE.CylinderGeometry(.0052, .0052, .010, 6).rotateZ(Math.PI / 2).translate(f - .030, Math.cos(a) * .046, Math.sin(a) * .046), 1); }
  T.add('ring', turn([[0, f - .020], [.030, f - .021], [.050, f - .032], [.058, f - .044], [.060, f - .08]], 48), 1); T.add('gold', turn([[0, f - .002], [.014, f - .002], [.020, f - .006], [.027, f - .022]], 6), 1);
  T.add('barrel', turn([[.085, h - .072], [r * .66, h - .072], [r * .66, h - .098], [.085, h - .098]], 56), 1); T.build(mats, g); return g; }; }

// stencils: one sheet of small print, laid on the panels as cut-out decals. Name: [x, y, w, h] on a 1024 square
const ART = { tail: [0, 0, 512, 200], step: [512, 0, 512, 90], tri: [512, 100, 160, 160], jet: [680, 100, 344, 160], name: [0, 270, 1024, 130], eagle: [0, 410, 420, 420], rescue: [430, 410, 594, 110], fuel: [430, 530, 594, 110], hatch: [430, 650, 594, 60] };
function stencils() {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d'), t = (s, X, Y, px, w = 700, max) => { x.font = `${w} ${px}px ${FONT}`; x.fillText(s, X, Y, max); }; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#d9dde2'; x.strokeStyle = '#d9dde2'; x.lineJoin = 'miter';
  t('N-07', 256, 108, 190, 700, 480); t('NO STEP', 768, 48, 84, 700, 480); x.fillStyle = '#e8482c'; x.beginPath(); x.moveTo(592, 108); x.lineTo(668, 250); x.lineTo(516, 250); x.fill(); x.fillStyle = '#d9dde2'; t('!', 592, 200, 90);
  x.lineWidth = 8; x.strokeRect(690, 110, 324, 140); t('DANGER', 852, 150, 62, 700, 290); t('JET INTAKE', 852, 212, 50, 700, 290); t('NIRMAL GARUDA', 512, 338, 120, 700, 1000);
  x.save(); x.translate(210, 620); x.lineWidth = 12; x.beginPath(); x.arc(0, 0, 196, 0, 7); x.stroke(); for (const s of [1, -1]) { x.save(); x.scale(s, 1); for (let k = 0; k < 6; k++) { x.beginPath(); x.moveTo(16, -26 + k * 15); x.lineTo(172 - k * 24, -92 + k * 34); x.lineTo(150 - k * 20, -62 + k * 34); x.lineTo(16, -8 + k * 16); x.fill(); } x.restore(); } x.beginPath(); x.moveTo(0, -120); x.lineTo(22, -78); x.lineTo(14, 60); x.lineTo(44, 128); x.lineTo(0, 104); x.lineTo(-44, 128); x.lineTo(-14, 60); x.lineTo(-22, -78); x.fill(); x.restore();
  t('RESCUE', 640, 466, 84, 700, 380); x.beginPath(); x.moveTo(850, 440); x.lineTo(940, 440); x.lineTo(940, 418); x.lineTo(1010, 466); x.lineTo(940, 514); x.lineTo(940, 492); x.lineTo(850, 492); x.fill(); t('JET A-1  /  98 OCT', 727, 586, 74, 600, 570); for (let k = 0; k < 13; k++) { x.beginPath(); x.moveTo(440 + k * 45, 705); x.lineTo(464 + k * 45, 705); x.lineTo(484 + k * 45, 655); x.lineTo(460 + k * 45, 655); x.fill(); }
  const m = new THREE.CanvasTexture(c); m.colorSpace = THREE.SRGBColorSpace; m.anisotropy = 8; return m;
}

export function buildGaruda() {
  const Co = (r, g, b) => ({ value: new THREE.Color(r, g, b) }), brake = Co(.1, .002, .001), run = Co(.16, .003, .001), lamp = Co(6.2, 6.9, 7.8), burn = Co(5, 1.5, .22), open = { value: 0 }, paint = new THREE.Color(.30, .31, .33);
  // panel lines with stealth-jet teeth, drawn by the paint itself so they stay sharp. saw: a toothed line across the car at z0; the strip behind it is a shade darker
  const deco = `float tri(float a){ return abs(fract(a)-.5)*2.; }
    vec2 saw(vec3 o,float z0,float w0){ float q=abs(o.x)+o.y*.9, d=o.z-z0-.022*tri(q/.085), w=fwidth(d)*.8+.0011; return vec2(smoothstep(w,w*.4,abs(d)),step(d,0.)*step(-w0,d)); }
    vec3 deco(vec3 o,vec3 c){ float a=abs(o.x), l=0., b=0.; vec2 r;
      if(a<.56){ r=saw(o,1.56,.0); l=max(l,r.x); r=saw(o,-1.06,.10); l=max(l,r.x); b=max(b,r.y); r=saw(o,-1.98,.0); l=max(l,r.x); r=saw(o,2.18,.5); l=max(l,r.x); b=max(b,r.y); r=saw(o,.10,.0); l=max(l,r.x*step(o.y,.66)); }
      else { r=saw(o,.98,.09); l=max(l,r.x); b=max(b,r.y); r=saw(o,1.70,.0); l=max(l,r.x); r=saw(o,-.80,.09); l=max(l,r.x); b=max(b,r.y); r=saw(o,-1.90,.0); l=max(l,r.x); }
      return c*(1.-.20*b)*(1.-.80*l); }`;
  const M = {
    paint: own({ color: [1, 1, 1], rough: .30, metal: .46, coat: .5 }, deco, [[BASE, 'vec4 b=vec4(deco(vO,uColor),uAlpha);']]), carbon: own({ color: [.034, .034, .037], rough: .46, metal: .08, coat: .3 }, twill, [[BASE, 'vec4 b=vec4(uColor*twill(vec2(vO.x+vO.y*.5,vO.z+vO.y)),uAlpha);']]),
    dark: carMat({ color: [.035, .036, .040], rough: .38, metal: .7, coat: .3 }), matt: carMat({ color: [.006, .006, .007], rough: .8 }), glass: carMat({ color: [.110, .046, .005], rough: .03, alpha: .72, metal: .35 }), gloss: carMat({ color: [.004, .004, .005], rough: .05, coat: 1 }), mir: carMat({ color: [.55, .57, .60], rough: .02, metal: 1 }),
    steel: carMat({ color: [.60, .60, .61], rough: .28, metal: .95 }), edge: carMat({ color: [.24, .24, .26], rough: .35, metal: .7, coat: .4 }), petal: carMat({ color: [.17, .155, .15], rough: .36, metal: .9 }), scorch: carMat({ color: [.34, .22, .14], rough: .34, metal: 1, emis: Co(.05, .012, .002) }),
    blade: carMat({ color: [.34, .345, .36], rough: .22, metal: .95 }), ring: carMat({ color: [.018, .018, .020], rough: .30, metal: .6, coat: .6 }), barrel: carMat({ color: [.13, .13, .135], rough: .33, metal: .95 }), gold: carMat({ color: [.75, .42, .08], rough: .25, metal: 1 }), tyre: carMat({ color: [.011, .011, .012], rough: .85 }), caliper: carMat({ color: [.72, .36, .03], rough: .32, coat: .6 }),
    slot: carMat({ color: [.004, .004, .005], rough: .05, coat: 1 }), fan: carMat({ color: [.42, .44, .48], rough: .38, metal: .6, emis: Co(.016, .021, .030) }), lamp: carMat({ color: [.5, .5, .5], emis: lamp }), ice: carMat({ color: [.1, .1, .1], emis: Co(.55, .75, 1.05) }), tail: own({ color: [.12, .004, .004], rough: .2, coat: 1, emis: run }, '', [['c+=uEmis;', 'c+=max(uEmis,vec3(3.0,.05,.035));']]), brake: carMat({ color: [.08, .004, .004], rough: .2, coat: 1, emis: brake }), burn: carMat({ color: [.1, .04, .01], rough: .6, emis: burn }), ember: carMat({ color: [.20, .10, .06], rough: .5, metal: .6, emis: Co(.5, .11, .012) }),
  };
  for (const k in M) M[k].fragmentShader = M[k].fragmentShader.replace('abs(vM.x)<.79', 'abs(vM.x)<-1.');      // the bodywork is all outside the bubble: it keeps the road's light when seen from the seat
  for (const k of ['lamp', 'slot']) M[k].fragmentShader = M[k].fragmentShader.replace('void main(){', 'void main(){ if(uCab>.5) discard;');      // seen from behind, from the seat, the brows are only their painted backs
  M.paint.uniforms.uColor.value = paint;
  for (const k of ['petal', 'scorch']) { M[k].vertexShader = M[k].vertexShader.replace('void main(){', `uniform float uOpen; vec3 iris(vec3 p){ float k=clamp((${NZ.toFixed(3)}-p.z)/.30,0.,1.); p.xy=vec2(0.,${NY})+(p.xy-vec2(0.,${NY}))*(1.+uOpen*k); return p; }\nvoid main(){`).replace('vec4(position,1.)', 'vec4(iris(position),1.)'); M[k].uniforms.uOpen = open; }      // the petals breathe with the throttle

  const W = new Trim(), car = new THREE.Group(), body = new THREE.Group(), wheels = {}, NET = []; car.add(body);
  // strip of skin between two lines, swelling by h in the middle, away from a point inside. Remembered for the hologram and the stencils
  const skin = (m, A, B2, nu, nv, h = 0, ref = [null, 0, .45], o = {}) => { const f = (i, j) => { const a = A(i), b = B2(i), p = mix(a, b, j); if (!h || j <= 0 || j >= 1) return p; const e = i > .5 ? -.01 : .01, q = mix(A(i + e), B2(i + e), j), n = unit(cross(sub(q, p), sub(b, a))), s = (ref[0] === null ? 0 : n[0] * (p[0] - ref[0])) + n[1] * (p[1] - ref[1]) + n[2] * (p[2] - ref[2]) < 0 ? -1 : 1; return add(p, n, s * h * 4 * j * (1 - j)); }; f.nor = (i, j) => { const e = i > .5 ? -.01 : .01, d = j > .5 ? -.02 : .02, p = f(i, j), n = unit(cross(sub(f(i + e, j), p), sub(f(i, j + d), p))), s = (ref[0] === null ? 0 : n[0] * (p[0] - ref[0])) + n[1] * (p[1] - ref[1]) + n[2] * (p[2] - ref[2]) < 0 ? -1 : 1; return n.map(v => v * s); };
    // o.hole: [i0, i1, j0, j1, slant] leaves an opening, so ducts are really sunk into the panel
    if (m && o.hole) { const [a, b, c, d] = o.hole, part = (i0, i1, j0, j1) => { const n = Math.max(2, Math.round(nu * (i1 - i0))), k = Math.max(1, Math.round(nv * (j1 - j0))); W.grid(m, n, k, (i, j) => f(i0 + (i1 - i0) * i, j0 + (j1 - j0) * j)); }; part(0, a, 0, 1); part(b, 1, 0, 1); part(a, b, 0, c); part(a, b, d, 1); } else if (m) W.grid(m, nu, nv, f, o); NET.push(f); return f; };
  // a sunk duct with walls, a dark floor and n leaning vanes standing in it. way: vanes run across (0) or along (1) the strip
  const duct = (f, [a, b, c, d], dep, n, way = 0, m = 'dark') => { const at2 = (i, j, h) => add(f(i, j), f.nor(i, j), h), ring = [[a, c, b, c], [b, c, b, d], [b, d, a, d], [a, d, a, c]]; for (const [i0, j0, i1, j1] of ring) { W.grid('dark', 14, 2, (i, j) => at2(i0 + (i1 - i0) * i, j0 + (j1 - j0) * i, .0015 - (dep + .0015) * j)); }
    { const e = (b - a) * .03, g = (d - c) * .03, q = [[a, c, 1, 1], [b, c, -1, 1], [b, d, -1, -1], [a, d, 1, -1]]; for (let k = 0; k < 4; k++) { const [i0, j0, x0, y0] = q[k], [i1, j1, x1, y1] = q[(k + 1) % 4]; W.grid('edge', 14, 2, (i, j) => at2(i0 + (i1 - i0) * i + (x0 + (x1 - x0) * i) * e * (j - .5), j0 + (j1 - j0) * i + (y0 + (y1 - y0) * i) * g * (j - .5), j === .5 ? .0032 : .0004)); } }
    W.grid('matt', 14, 6, (i, j) => at2(a + (b - a) * i, c + (d - c) * j, -dep)); for (let k = 0; k < n; k++) { const t = (k + .35) / n, w = .62 / n; W.grid(m, way ? 14 : 3, way ? 3 : 10, (i, j) => { const l = way ? i : j, q = way ? j : i, x = t + w * q; return way ? at2(a + (b - a) * l, c + (d - c) * x, .003 - dep * .8 * (1 - q) ) : at2(a + (b - a) * x, c + (d - c) * l, .003 - dep * .8 * (1 - q)); }); W.grid('edge', way ? 14 : 1, way ? 1 : 10, (i, j) => { const l = way ? i : j, q = way ? j : i, x = t + w * (.9 + .1 * q); return way ? at2(a + (b - a) * l, c + (d - c) * x, .0042) : at2(a + (b - a) * x, c + (d - c) * l, .0042); }); } };
  // blade with a sharp nose, four facets: LE and TE are lines from root to tip, th its thickness
  const blade = (w, m, LE, TE, th, n = 20, o = {}) => { const A = L(LE), D = L(TE), t = s => typeof th === 'function' ? th(s) : th * (1 - .35 * s), G = (k, y) => s => { const a = A(s), d = D(s), p = mix(a, d, k), u = unit(cross(sub(d, a), sub(A(Math.min(1, s + .02)), A(Math.max(0, s - .02))))), g = u[2] + u[1] * .5 < 0 ? -1 : 1; return add(p, u, g * y * t(s)); }, q = [A, G(.32, .55), D, G(.32, -.45)];
    for (let k = 0; k < 4; k++) w.grid(m, n, 4, (i, j) => mix(q[k](i), q[(k + 1) % 4](i), j), o); for (const s of [0, 1]) w.grid(m, 1, 1, (i, j) => i ? (j ? q[2](s) : q[1](s)) : (j ? q[3](s) : q[0](s)), o); return { top: (s, k) => k < .32 ? mix(q[0](s), q[1](s), k / .32) : mix(q[1](s), q[2](s), (k - .32) / .68), A, D }; };
  const lz = (p, s = 48) => new THREE.LatheGeometry(p.map(v => new THREE.Vector2(v[0], v[1])), s).rotateX(Math.PI / 2);        // turned round the length of the car: [radius, z]

  // ---------- fuselage ----------
  const deckIn = u => { const c = C(u); return belt(c[0]) > 0 ? mix(c, M_(u), Math.min(1, belt(c[0]) / M_(u)[1])) : c; };
  const fDeck = skin('paint', deckIn, M_, 220, 5, .003), fSh = skin('paint', M_, S, 160, 6, .008, undefined, { hole: [.705, .775, .24, .78] }), fSide = skin('paint', S, B, 160, 8, .012); skin('carbon', B, K, 120, 4);

  duct(fSh, [.705, .775, .24, .78], .035, 4, 1);
  for (const s of [1, -1]) W.sweep('steel', [[.050 * s, .392, 2.27], [.066 * s, .386, 2.29], [.070 * s, .385, 2.35], [.070 * s, .385, 2.41]], t => .0048 - .003 * t, t => .0048 - .003 * t, { one: 1, n: 18, k: 8 });      // air-data probes on the beak

  // ---------- canopy: smoked gold glass, dark frames, and a spine that runs into the tail ----------
  const GB = t => -.60 - .045 * (1 - Math.abs((t * 5) % 1 * 2 - 1)), zz = (i, a, b) => a + (b - a) * i;
  W.grid('glass', 80, 26, (i, j) => can(zz(i * i * .35 + i * .65, CF, GB(j)), j)); W.grid('paint', 70, 40, (i, j) => can(zz(i, GB(j), CB), j)); NET.push((i, j) => can(zz(i, CF, CB), j));
  const hoop = (m, z0, z1, h, t0 = 0) => { W.grid(m, 4, 40, (i, j) => can(zz(i, z0, z1), t0 + (1 - t0) * j, i > 0 && i < 1 ? h : -.004)); };
  hoop('dark', .385, .345, .007); W.grid('dark', 4, 60, (i, j) => can(GB(j) + .012 - i * .030, j, i > 0 && i < 1 ? .005 : -.003));
  W.grid('dark', 120, 4, (i, j) => { const z = zz(i, CF + .006, -.64); return can(z, .012 + .085 * j * (.45 + .55 * Math.min(1, (CF - z) * 1.6)), j > 0 && j < 1 ? .006 : .001); }); W.grid('gloss', 120, 2, (i, j) => { const z = zz(i, CF, -.66), f = foot(z); return [z, f[1] + .006 - j * .016, f[2] + .0035 - Math.abs(j - .5) * .008]; });
  for (const z of [.62, .10, -.36]) { const p = can(z, .055, .008); W.add('steel', rbox(.006, .012, .038, .002).translate(p[1] + .001, p[2], z)); }           // canopy latches

  // ---------- jet intakes: outer shell, rolled lip, duct, compressor fan, splitter plate ----------
  const TZ = [1.915, 1.70, 1.45, 1.10, .75, .40, 0, -.28], TO = L(ln([.682, .640, .606, .596, .590, .572, .528, .455], [.522, .532, .536, .534, .525, .515, .505, .49], TZ)), TB = L(ln([.622, .600, .580, .570, .562, .545, .490, .410], [.150, .148, .146, .144, .144, .144, .146, .16], [1.835, 1.66, 1.43, 1.10, .75, .40, 0, -.28])), TI = t => { const p = TO(t), s = at(S, p[0]); return [p[0], s[1] - .035, s[2] - .006]; };
  const fTr = skin('dark', TI, TO, 70, 5, .004), fTs = skin('paint', TO, TB, 70, 8, .010, [null, .3, .35]);
  const IN = [[1.950, .232, .444], [1.905, .664, .506], [1.835, .606, .165], [1.895, .232, .165]], per = s => { const q = (s % 1 + 1) % 1 * 4, k = Math.floor(q), t = q - k, a = IN[k], b = IN[(k + 1) % 4], c = .07; const P = mix(a, b, t); if (t < c || t > 1 - c) { const v = t < c ? a : b, w = t < c ? IN[(k + 3) % 4] : IN[(k + 2) % 4], d = t < c ? (c - t) / c : (t - 1 + c) / c; return mix(P, mix(v, w, c * .5), d * .5); } return P; };
  const FX = .425, FY = .345, FR = .150, FZ = 1.54, fan = s => { const a = Math.PI * (.75 - 2 * s); return [FZ, FX + Math.cos(a) * FR, FY + Math.sin(a) * FR]; }, mid = [1.9, .435, .34];
  W.grid('dark', 96, 14, (i, j) => { const a = per(i), b = fan(i), k = sm(j), p = mix(a, b, k); p[0] = a[0] + (b[0] - a[0]) * j; return p; }); W.grid('paint', 96, 6, (i, j) => { const a = per(i), o = add(a, unit(sub(a, mid)), .020), t = j * Math.PI, p = mix(a, o, (1 - Math.cos(t)) / 2); p[0] += Math.sin(t) * .016; return p; });
  W.add('ring', lz([[FR, FZ + .02], [FR - .012, FZ], [FR - .012, FZ - .08], [0, FZ - .08]], 40).translate(FX, FY, 0)); W.add('ice', new THREE.TorusGeometry(FR - .004, .0022, 6, 60).translate(FX, FY, FZ + .012)); W.add('steel', lz([[0, FZ + .075], [.012, FZ + .070], [.036, FZ + .030], [.046, FZ - .005], [.046, FZ - .06]], 28).translate(FX, FY, 0));
  for (let k = 0; k < 15; k++) { const a0 = k / 15 * Math.PI * 2; W.grid('fan', 3, 8, (i, j) => { const q = .044 + (FR - .058) * j, w = .0048 + .0100 * j, a = a0 + .35 * j + (i * 2 - 1) * w / q; return [FZ + .004 - i * (.030 - .012 * j), FX + Math.cos(a) * q, FY + Math.sin(a) * q]; }); }
  W.slab('steel', [[2.06, .214, .452], [1.90, .222, .480], [1.86, .222, .165], [1.985, .214, .175]], [0, .005, 0]);

  // ---------- pods ----------
  const HO = { fo: [.43, .575, .22, .80], fs: [.80, .905, .24, .74], ro: [.425, .56, .22, .80], rs: [.845, .945, .20, .74], sh: [.705, .775, .24, .78] };
  const pod = (P, n, ho, hs) => ({ out: skin('paint', P.r, P.o, n, 6, .010, P.c, { hole: ho }), in: skin('paint', P.r, P.i, n, 6, .008, P.c), side: skin('paint', P.o, P.a, n, 8, .007, [P.c[0], .8, .38], { hole: hs }), wall: skin('paint', P.i, P.b, n, 6, .004, [P.c[0], .9, .38]) }), pF = pod(PF, 110, HO.fo, HO.fs), pR = pod(PR, 120, HO.ro, HO.rs); duct(pF.out, HO.fo, .030, 6); duct(pF.side, HO.fs, .035, 4); duct(pR.out, HO.ro, .030, 6); duct(pR.side, HO.rs, .035, 5);      // wheel-well louvres and the slots that let the air out behind the wheels
  for (const [P, z, r, y] of [[PF, FA, AF, RF], [PR, RA, AR, RR]]) { W.grid('edge', 70, 4, (i, j) => { const p = P.a(i), a = Math.atan2(p[2] - y, p[0] - z), d = [[.004, -.001], [.002, .005], [-.006, .004], [-.010, -.012], [-.010, -.05]][Math.round(j * 4)]; return [p[0] + Math.cos(a) * d[0], p[1] + d[1], p[2] + Math.sin(a) * d[0]]; });     // rolled arch lips and dark wells
    const rim = t => { const a = -.66 + (Math.PI + 1.32) * t; return [z + Math.cos(a) * (r + .001), y + Math.sin(a) * (r + .001)]; }; W.grid('matt', 56, 1, (i, j) => { const q = rim(i); return [q[0], .698 + .304 * j, q[1]]; }); W.grid('matt', 56, 4, (i, j) => { const q = rim(i); return [z + (q[0] - z) * j, .698, Math.max(.128, y + (q[1] - y) * j)]; }); }

  // ---------- blades that carry the pods ----------
  const brow = blade(W, 'paint', [[2.075, .130, .438], [2.02, .36, .486], [1.965, .58, .542], [1.915, .800, .604]], [[1.36, .30, .530], [1.38, .45, .548], [1.40, .60, .585], [1.42, .75, .655]], .050, 24);
  const but = blade(W, 'paint', [[-.22, .40, .715], [-.55, .56, .800], [-.93, .74, .836], [-1.12, .85, .828]], [[-.70, .40, .740], [-1.00, .56, .826], [-1.32, .73, .868], [-1.48, .85, .862]], .040, 24);
  const RW = [[[-1.52, .34, .690], [-1.60, .74, .752]], [[-1.96, .29, .680], [-1.96, .755, .742]]], rw = blade(W, 'carbon', ...RW, .036, 8);
  for (const [z, y, m] of [[RA + .15, .27, 'dark'], [RA - .16, .25, 'dark'], [RA + .10, .50, 'dark'], [RA - .13, .52, 'dark']]) W.sweep(m, [[.33, y + .02, RA + (z - RA) * .5], [.70, y, z]], .016, .009, { n: 6, k: 10 }); W.sweep('steel', [[.30, .40, RA], [.70, .374, RA]], .021, .021, { n: 6, k: 16 }); W.sweep('gold', [[.35, .60, RA + .16], [.66, .30, RA + .02]], .020, .020, { n: 20, k: 12 });     // suspension and drive shaft in the gap

  // ---------- light: two brows, red blades down the tail ----------
  W.grid('slot', 50, 2, (i, j) => { const s = .03 + i * .97, p = brow.top(s, j * .115); return [p[0] + .004, p[1], p[2] + .003]; }); W.grid('lamp', 50, 3, (i, j) => { const s = .07 + i * .86, w = Math.min(1, i * 5) * (.55 + .45 * i), p = brow.top(s, .012 + j * .050 * w); return [p[0] + .007 * (1 - j), p[1], p[2] + .007]; });
  for (const s of [.52, .61, .70]) { const p = brow.A(s), q = [p[0] - .052, p[1], p[2] - .040]; W.add('gloss', lz([[.026, .030], [.023, .034], [.021, .026], [.017, .006], [0, .002]], 26).translate(q[1], q[2], q[0])); W.add('gloss', new THREE.CylinderGeometry(.026, .020, .07, 26).rotateX(Math.PI / 2).translate(q[1], q[2], q[0] - .030)); W.add('steel', new THREE.TorusGeometry(.0235, .0016, 6, 30).translate(q[1], q[2], q[0] + .033)); W.add('lamp', new THREE.SphereGeometry(.0085, 12, 8).translate(q[1], q[2], q[0] + .008)); }      // three projectors tucked under each brow
  W.grid('slot', 40, 3, (i, j) => { const u = .185 + i * .225, p = pF.in(u, .98 - j * .30 * (1 - i)); return add(p, [.004, -.004, .004]); }); W.grid('lamp', 40, 2, (i, j) => { const u = .190 + i * .205, p = pF.in(u, .965 - j * .10 * (1 - i)); return add(p, [.007, -.006, .008]); });
  const fin = blade(W, 'paint', [[-1.55, .872, .850], [-2.08, .985, 1.085]], [[-2.225, .872, .700], [-2.36, .995, 1.085]], .030, 10); W.grid('tail', 40, 4, (i, j) => { const p = fin.D(i), a = j * Math.PI; return [p[0] + .004 - Math.sin(a) * .013, p[1] + Math.cos(a) * .0085, p[2]]; });
  W.grid('tail', 50, 4, (i, j) => { const p = PR.r(.80 + i * .195), a = j * Math.PI; return [p[0] - .002 - Math.sin(a) * .010, p[1] + Math.cos(a) * .0065, p[2]]; });

  // ---------- afterburner: collar, two layers of overlapping petals, flame ring, glowing turbine ----------
  W.add('dark', lz([[NR + .004, NZ + .10], [NR + .010, NZ + .02], [NR + .008, NZ - .012], [NR - .004, NZ - .018]], 72).translate(0, NY, 0), 1);
  const petal = (m, n, r, len, off, w, tip) => { for (let k = 0; k < n; k++) { const a0 = (k + off) / n * Math.PI * 2, P = (i, j, q = 0) => { const e = i * 2 - 1, z = j * (len + tip * (1 - Math.abs(e))), R = r(z / len) + q + (off ? 0 : .004 * Math.sin(1.6 * j)), a = a0 + e * Math.PI / n * w * (1 - .10 * j); return [NZ - .012 - z, Math.cos(a) * R, NY + Math.sin(a) * R]; }; W.grid(m, 6, 10, (i, j) => P(i, j), { one: 1 }); W.grid('scorch', 6, 6, (i, j) => P(i, j, -.007), { one: 1 }); W.grid('steel', 6, 1, (i, j) => { const p = P(i, 1, -.007 * j); return [p[0] - .0006, p[1], p[2]]; }, { one: 1 }); if (!off) W.grid('edge', 2, 8, (i, j) => P(.42 + i * .16, .08 + j * .75, .0045), { one: 1 }); } };
  petal('petal', 16, t => NR - .002 - .052 * Math.pow(t, 1.5), .215, 0, .93, .045); petal('scorch', 16, t => NR - .010 - .056 * Math.pow(t, 1.5), .215, .5, .8, .02);
  W.add('scorch', lz([[NR - .014, NZ - .02], [NR - .022, NZ + .12], [NR - .030, NZ + .30]], 64).translate(0, NY, 0), 1); W.add('burn', lz([[NR - .034, NZ + .11], [NR - .050, NZ + .10], [NR - .052, NZ + .085], [NR - .034, NZ + .075]], 64).translate(0, NY, 0), 1);
  for (const r of [.10, .175]) W.add('burn', new THREE.TorusGeometry(r, .008, 8, 56).translate(0, NY, NZ + .14), 1); for (let k = 0; k < 10; k++) W.add('petal', new THREE.BoxGeometry(.012, .15, .04).translate(0, .155, 0).rotateZ(k / 10 * Math.PI * 2).translate(0, NY, NZ + .17), 1);
  W.add('matt', new THREE.CircleGeometry(NR - .024, 40).translate(0, NY, NZ + .285), 1); W.add('ember', new THREE.CircleGeometry(NR - .028, 48).rotateY(Math.PI).translate(0, NY, NZ + .28), 1); W.add('scorch', lz([[0, NZ + .02], [.02, NZ + .035], [.055, NZ + .12], [.072, NZ + .24]], 32).translate(0, NY, 0), 1);

  // ---------- floor: splitter, sill blades, diffuser ----------
  const plan = (m, zs, xa, xb, y, n = 30) => { const a = pro(zs, xa), b = pro(zs, xb), z = i => zs[0] + (zs[zs.length - 1] - zs[0]) * i; W.grid(m, n, 3, (i, j) => [z(i), a(z(i)) + (b(z(i)) - a(z(i))) * j, y]); W.grid('matt', n, 2, (i, j) => [z(i), a(z(i)) + (b(z(i)) - a(z(i))) * j, y - .022]); W.grid('edge', n, 1, (i, j) => [z(i), b(z(i)), y - .022 * j]); };
  plan('carbon', [1.86, -1.75], [0, 0], [.665, .665], .128, 2); plan('carbon', [1.05, .8, -.75, -.90], [.60, .60, .60, .60], [.985, .965, .975, .990], .130);
  { const F = x => 2.150 - .15 * Math.pow(x / .985, 2.6), y = x => .116 + .022 * Math.pow(x / .985, 4); W.grid('carbon', 44, 4, (i, j) => { const x = i * .985; return [F(x) + (1.80 - F(x)) * j, x, y(x)]; }); W.grid('matt', 44, 1, (i, j) => { const x = i * .985; return [F(x) + (1.80 - F(x)) * j, x, y(x) - .022]; }); W.grid('edge', 44, 2, (i, j) => { const x = i * .985; return [F(x) + .005 * Math.sin(j * Math.PI), x, y(x) - .022 * j]; }); W.slab('carbon', [[F(.97) - .01, .985, .115], [1.82, .985, .115], [1.84, .985, .27], [F(.97) - .06, .985, .21]], [0, -.010, 0]); }
  for (const [x, z, h] of [[.232, 2.09, .05], [.425, 2.08, .038], [.606, 2.05, .038]]) W.slab('dark', [[z, x, .118], [z - .10, x, .118 + h], [1.86, x, .120 + h], [1.84, x, .118]], [0, .005, 0]);      // fences on the splitter
  for (const x of [.055]) W.sweep('dark', [[x * .6, .30, 2.24], [x, .235, 2.225], [x * 1.5, .165, 2.17], [x * 1.9, .116, 2.095]], t => .013 - .006 * t, t => .022 - .008 * t, { n: 16, k: 8, up: [0, 0, 1] });      // talons: the beak holds the splitter
  W.grid('paint', 40, 6, (i, j) => { const x = .30 + i * .62, a = j * Math.PI * 2, z = 2.118 - .15 * Math.pow(x / .985, 2.6), k = Math.min(1, i * 6, (1 - i) * 6); return [z - .030 + Math.cos(a) * .030 * k, x, .150 + .022 * i + Math.sin(a) * .0045]; });      // second blade floating over the splitter
  W.grid('carbon', 50, 3, (i, j) => { const z = 1.03 - i * 1.90; return [z, .967 + .014 * j, .118 + j * (.040 + .055 * Math.sin(Math.PI * Math.min(1, i * 1.25 + .05)))]; }); W.grid('edge', 50, 1, (i, j) => { const z = 1.03 - i * 1.90; return [z, .981 + .005 * j, .158 + .055 * Math.sin(Math.PI * Math.min(1, i * 1.25 + .05))]; });
  W.grid('carbon', 30, 14, (i, j) => [-1.62 - j * .62, i * (.665 + .20 * sm(Math.min(1, j * 2.2))), .128 + .145 * Math.pow(j, 1.25)]); W.grid('edge', 30, 1, (i, j) => [-2.242, i * .865, .273 - j * .012]); W.grid('matt', 30, 2, (i, j) => [-2.236 + j * .45, i * .865, .262 - .06 * j]);
  for (const x of [.27, .43, .59, .75]) { W.slab('carbon', [[-2.27, x, .268], [-2.30, x, .13], [-2.16, x, .095], [-1.74, x, .10], [-1.74, x, .13]], [0, .009, 0]); W.slab('edge', [[-2.272, x - .001, .268], [-2.303, x - .001, .13], [-2.294, x - .001, .13], [-2.263, x - .001, .268]], [0, .011, 0]); }
  W.slab('brake', [[-2.250, .24, .286], [-2.246, .80, .286], [-2.246, .79, .276], [-2.250, .24, .276]], [.012, 0, 0]); W.add('gloss', rbox(.42, .100, .030, .006).translate(0, .215, -2.248), 1);

  for (const [y, x0, x1] of [[.300, .935, 1.000], [.420, .950, 1.005]]) blade(W, 'carbon', [[1.975 - (y - .3) * .5, x0 - .03, y], [1.80, x1 + .022, y + .045]], [[1.90 - (y - .3) * .5, x0 - .03, y + .012], [1.70, x1 - .02, y + .075]], .010, 6);      // dive planes on the pods

  // ---------- mirrors on blades, hollow housings ----------
  W.sweep('carbon', [[.455, .640, .70], [.56, .700, .735], [.665, .745, .775]], t => .040 - .012 * t, t => .0065, { n: 18, flat: 2.6 });
  const looking = doorMirror(W, { at: [.735, .772, .735], yaw: .30, w: .176, h: .076, depth: .165, b: .005, e: .55, rise: -.006, top: 'paint', low: 'dark', rim: 'edge' });

  // ---------- stencils ----------
  const DP = [], DN = [], DU = [], sten = (k, f, i0, i1, j0, j1, h = .0022, o = {}) => { const [ax, ay, aw, ah] = ART[k], nu = 8, nv = 4; for (const s of o.one ? [1] : [1, -1]) { const V = (a, b) => { const p = f(i0 + (i1 - i0) * a, j0 + (j1 - j0) * b), e = .01, q = f(i0 + (i1 - i0) * a + e, j0 + (j1 - j0) * b), r = f(i0 + (i1 - i0) * a, j0 + (j1 - j0) * b + e), n = unit(cross(sub(q, p), sub(r, p))), g = n[1] * (o.in ? -1 : 1) + n[2] * .6 < 0 ? -1 : 1, w = add(p, n, g * h), fa = s > 0 ? a : 1 - a; return [w[1] * s, w[2], w[0], n[1] * g * s, n[2] * g, n[0] * g, (ax + aw * fa) / 1024, 1 - (ay + ah * b) / 1024]; };
    for (let a = 0; a < nu; a++) for (let b = 0; b < nv; b++) { const q = [V(a / nu, b / nv), V((a + 1) / nu, b / nv), V(a / nu, (b + 1) / nv), V((a + 1) / nu, (b + 1) / nv)]; for (const t of [0, 1, 2, 1, 3, 2]) { DP.push(...q[t].slice(0, 3)); DN.push(...q[t].slice(3, 6)); DU.push(...q[t].slice(6)); } } } };
  sten('tail', (i, j) => { const a = fin.A(1 - j), d = fin.D(1 - j), p = mix(a, d, i); return [p[0], p[1] + .014, p[2]]; }, .42, .90, .18, .52); sten('step', fTr, .32, .43, .25, .60); sten('jet', fTs, .025, .16, .30, .62); sten('tri', fSh, .515, .535, .20, .72); sten('rescue', fSh, .545, .60, .30, .62); sten('eagle', pR.side, .115, .205, .06, .30, .003); sten('name', pF.side, .77, .93, .035, .19, .003); sten('fuel', fSh, .795, .865, .3, .55); sten('step', pR.in, .36, .43, .25, .6);
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(DP, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(DN, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(DU, 2)); const m = new THREE.Mesh(g, carMat({ map: stencils(), color: [.40, .40, .40], rough: .5 })); m.name = 'stencil'; body.add(m); }

  // ---------- elevons: the only panels that move. Each is its own small group on a hinge at the back of the rear blade ----------
  const el = [1, -1].map(s => { const g = new THREE.Group(), w = new Mesher(), y = .7135, X = v => (v - .52) * s; g.position.set(.52 * s, y, -1.968); blade(w, 'paint', [[0, X(.325), -.026], [0, X(.735), .026]], [[-.165, X(.345), -.030], [-.165, X(.735), .022]], .026, 4, { one: 1 }); w.grid('tail', 8, 2, (i, j) => [-.165 - .004 * Math.sin(j * Math.PI), X(.36 + i * .36), -.0275 + i * .046 + .0045 * (j - .5) * 2], { one: 1 }); w.build(M, g); body.add(g); return g; });

  // ---------- wheels, brakes ----------
  const make = wheel(M);
  for (const [k, sx, z, r, w, x] of [['LF', 1, FA, RF, .262, .992], ['RF', -1, FA, RF, .262, .992], ['LB', 1, RA, RR, .300, 1.006], ['RB', -1, RA, RR, .300, 1.006]]) { const p = new THREE.Group(), sp = new THREE.Group(), t = make(r, w / 2), Q = new Mesher(), q = w / 2 - .085; p.position.set((x - w / 2) * sx, r, z); p.add(sp); if (sx < 0) t.rotation.y = Math.PI; sp.add(t);
    Q.put('caliper', new THREE.TorusGeometry(r * .585, .034, 10, 18, 1.0).rotateZ(z > 0 ? 2.6 : -.5).rotateY(Math.PI / 2).scale(1.25, 1, 1).translate(q * sx, 0, 0)); Q.build(M, p); car.add(p); wheels[k] = { piv: p, spin: sp, r }; }

  const { cockpit, piv, spin, ...more } = garudaCabin(car, body, { tub, can, foot, belt, flank: (z, y) => { const s = at(S, z), b = at(B, z); return s[1] + (b[1] - s[1]) * Math.max(0, Math.min(1, (s[2] - y) / (s[2] - b[2]))); } }); cockpit.glass(looking); W.build(M, body);
  const plate = makePlate(.36, .080); plate.position.set(0, .215, -2.2645); plate.rotation.y = Math.PI; body.add(plate);

  // coarse wire cage for the garage hologram
  const cage = [], seg = (a, b) => { for (const s of [1, -1]) cage.push(a[1] * s, a[2], a[0], b[1] * s, b[2], b[0]); };
  for (const f of NET) for (let j = 0; j <= 2; j++) for (let i = 0; i < 16; i++) { const p = f(i / 16, j / 2); seg(p, f((i + 1) / 16, j / 2)); if (j < 2) { seg(p, f(i / 16, (j + 1) / 2)); seg(p, f((i + 1) / 16, (j + 1) / 2)); } }
  for (const [z, r] of [[FA, RF], [RA, RR]]) for (let i = 0; i < 24; i++) { const Q = (k, q) => [z + Math.cos(k / 24 * 6.2832) * q, .97, r + Math.sin(k / 24 * 6.2832) * q]; seg(Q(i, r), Q(i + 1, r)); seg(Q(i, r * .86), Q(i + 1, r * .86)); if (i % 2) seg(Q(i, .05), Q(i + 1.6, r * .86)); }
  for (const r of [NR, NR - .05]) for (let i = 0; i < 16; i++) { const Q = k => [r === NR ? NZ : NZ - .22, Math.cos(k / 16 * Math.PI) * r, NY + Math.sin(k / 16 * Math.PI) * r]; seg(Q(i), Q(i + 1)); const a = Q(i), b = Q(i + 1); a[2] = 2 * NY - a[2]; b[2] = 2 * NY - b[2]; seg(a, b); }

  // moving parts: elevons tilt against each other with the steering and both stand up under braking; the burner follows the throttle
  let last = 0, st = 0, br = 0, th = 0;
  const live = G => { const dt = Math.min(.1, Math.max(0, G.time - last)); last = G.time; const k = 1 - Math.exp(-9 * dt); st += ((G.steer || 0) - st) * k; br += ((G.brk || 0) - br) * k; th += ((G.thr || 0) * (G.brk > .1 ? 0 : 1) - th) * (1 - Math.exp(-5 * dt)); el[0].rotation.x = -.42 * st * (1 - br * .6) + .85 * br; el[1].rotation.x = .42 * st * (1 - br * .6) + .85 * br; const f = .5 + 1.9 * th + .12 * th * Math.sin(G.time * 47) ; burn.value.setRGB(5 * f, 1.5 * f, .22 * f + .5 * th * th); open.value = -.05 + .20 * th; };
  const g = new THREE.Group(); car.rotation.y = Math.PI; g.add(car);
  return { group: g, cage, cockpit, steer: { piv, spin, tilt: .3 }, panes: [M.glass], car, body, wheels, plate, bounds: new THREE.Box3().setFromObject(body), eye: { x: 0, y: .925, z: -.24, yaw: 0, pitch: -.115 }, brake, run, lamp, paint, flame: [0, NY, 2.36], live, ...more };
}
