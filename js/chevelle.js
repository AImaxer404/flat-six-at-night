// CHEVROLET CHEVELLE SS 454: a widebody concept in silver with twin black stripes, modelled entirely in code. No model file: every panel is lofted from the lines below.
// Points are [z, x, y]: z forward, x left, y up, metres. The right half is the mirror image.
import * as THREE from 'three';
import { carMat } from './cars.js';
import { ln, spl, uAt } from './loft.js';
import { shell, own, tailLamp, twill, BASE, turn, picture, badge, FONT } from './gran.js';
import { chevelleCabin } from './cabin_chevelle.js';
import { Trim, rbox } from './trim.js';

const FA = 1.46, RA = -1.42, RF = .362, RR = .376;
const z0 = [2.34, 2.20, 1.92, 1.46, 1.00, .47, -.05, -.60, -1.42, -1.95, -2.32], zs = (f, r) => z0.map((z, i) => i < 3 ? f[i] : i === 10 ? r : z);
const LINES = [      // bonnet centre, dome edge, valley, wing top, shoulder, flank, waist, sill
  ln([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], [.705, .765, .808, .840, .862, .880, .90, .91, .925, .935, .935], z0),
  ln([.27, .285, .30, .32, .34, .37, .42, .45, .46, .46, .46], [.706, .767, .811, .843, .864, .881, .905, .912, .925, .935, .933], zs([2.335, 2.195, 1.918], -2.318)),
  ln([.53, .55, .56, .565, .575, .60, .65, .67, .65, .64, .64], [.700, .752, .787, .812, .836, .856, .872, .885, .920, .932, .926], zs([2.312, 2.175, 1.905], -2.312)),
  ln([.76, .80, .82, .825, .81, .79, .80, .83, .855, .85, .83], [.684, .738, .792, .838, .828, .820, .838, .872, .968, .955, .915], zs([2.255, 2.125, 1.875], -2.295)),
  ln([.888, .927, .957, .972, .908, .876, .873, .916, 1.004, .988, .948], [.618, .655, .698, .736, .710, .706, .730, .770, .826, .820, .788], zs([2.160, 2.050, 1.825], -2.265)),
  ln([.922, .952, .985, 1.0, .925, .885, .882, .925, 1.016, 1.002, .962], [.460, .475, .495, .512, .500, .525, .545, .565, .595, .612, .622], zs([2.120, 2.012, 1.797], -2.245)),
  ln([.912, .942, .976, .986, .930, .910, .910, .930, .992, .978, .940], [.250, .250, .250, .256, .245, .235, .230, .235, .285, .365, .435], zs([2.090, 1.990, 1.785], -2.225)),
  ln([.895, .925, .958, .970, .945, .930, .925, .938, .957, .912, .872], [.112, .112, .112, .112, .112, .112, .112, .112, .130, .215, .305], zs([2.090, 1.990, 1.785], -2.195)),
];
const CZ = [.68, .47, .23, -.03, -.30, -.60, -.94, -1.30, -1.64, -1.94, -2.16];
const CAB = [
  ln([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], [.868, .993, 1.124, 1.220, 1.260, 1.258, 1.222, 1.152, 1.067, .985, .895], CZ),
  ln([.27, .325, .365, .388, .392, .382, .365, .35, .33, .31, .29], [.862, .983, 1.113, 1.209, 1.249, 1.247, 1.211, 1.141, 1.056, .976, .887], CZ),
  ln([.52, .555, .578, .588, .588, .576, .555, .525, .49, .45, .41], [.846, .945, 1.061, 1.146, 1.182, 1.180, 1.148, 1.086, 1.010, .942, .865], CZ),
  ln([.64, .672, .692, .704, .706, .698, .680, .655, .62, .57, .52], [.825, .885, .955, 1.004, 1.026, 1.031, 1.022, .990, .950, .915, .885], CZ),
  ln([.72, .755, .778, .792, .797, .790, .772, .745, .71, .65, .59], [.77, .775, .785, .80, .815, .83, .84, .855, .865, .865, .860], CZ),
];

// deep polished dish round a flat black centre, red bow tie, raised white letters on the tyre
const BOW = [[-.5, -.13], [-.22, -.13], [-.17, -.27], [.27, -.27], [.22, -.13], [.55, -.13], [.45, .13], [.17, .13], [.12, .27], [-.32, .27], [-.27, .13], [-.60, .13]];
function wheel(mats) {
  const face = mats.letters = carMat({ rough: .8, map: picture(1024, 1024, (x, w) => { x.fillStyle = '#1c1c1d'; x.fillRect(0, 0, w, w); x.fillStyle = '#f2f1ec'; x.font = `800 92px ${FONT}`; const word = (s, a0) => { const st = .128; [...s].forEach((c, i) => { const a = a0 + (i - (s.length - 1) / 2) * st; x.save(); x.translate(w / 2 + Math.sin(a) * 472, w / 2 - Math.cos(a) * 472); x.rotate(a); x.fillText(c, 0, 0); x.restore(); }); }; word('CHEVELLE SS', 0); word('NIRMAL 454', Math.PI); }) });
  return (r, h, front) => {
    const g = new THREE.Group(), T = new Trim(), Q = r * .77, dish = front ? .085 : .150, f = h - dish;
    T.add('tyre', turn([[Q, -h + .02], [Q + .012, -h], [r - .030, -h - .004], [r - .008, -h + .020], [r, -h + .046], [r, h - .046], [r - .008, h - .020], [r - .028, h + .003], [Q + .010, h + .003], [Q, h - .02]], 88), 1);
    T.add('chrome', turn([[Q - .060, f + .002], [Q - .046, f + .006], [Q - .034, f + dish * .35], [Q - .018, h - .012], [Q - .004, h - .002], [Q + .006, h - .002], [Q + .007, h - .014]], 96), 1); T.add('barrel', turn([[Q - .004, -h + .03], [Q - .02, -h + .06], [Q - .060, f - .03], [Q - .060, f + .002]]), 1);
    T.add('black', turn([[Q - .058, f + .003], [Q - .075, f + .008], [Q - .090, f + .004], [.150, f + .006], [.142, f + .018], [.080, f + .022], [.078, f + .030], [0, f + .031]], 80), 1); T.add('chrome', turn([[.0800, f + .021], [.0815, f + .033], [.0765, f + .033], [.0760, f + .028]], 64), 1);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, q = Q - .070, at = (o, rr = q) => [f + o, Math.cos(a) * rr, Math.sin(a) * rr]; T.add('chrome', new THREE.CylinderGeometry(.0085, .0105, .024, 6).rotateZ(-Math.PI / 2).translate(...at(.020)), 1); T.add('chrome', rbox(.012, .030, .020, .004).rotateX(a).translate(...at(.010, q + .010)), 1); T.add('black', new THREE.CylinderGeometry(.0042, .0042, .004, 10).rotateZ(-Math.PI / 2).translate(...at(.0165 + .008, .114)), 1); }
    T.add('red', new THREE.ExtrudeGeometry(new THREE.Shape(BOW.map(([a, b]) => new THREE.Vector2(a * .082, b * .082))), { depth: .004, bevelEnabled: true, bevelThickness: .0012, bevelSize: .0012, bevelSegments: 1 }).rotateY(Math.PI / 2).translate(f + .031, 0, 0), 1);
    T.build(mats, g); const ring = new THREE.Mesh(new THREE.RingGeometry(Q + .008, r - .022, 96, 1).rotateY(Math.PI / 2).translate(h + .0042, 0, 0), face); ring.name = 'tyre'; g.add(ring); return g; };
}

export function buildChevelle() {
  const C = (r, g, b) => ({ value: new THREE.Color(r, g, b) }), brake = C(.1, .002, .001), run = C(.16, .003, .001), lamp = C(6, 6.3, 7), paint = new THREE.Color(.36, .365, .372);
  // lettering: door name on top, tail name below. r = ink
  const ink = picture(2048, 512, (x, w) => { x.fillStyle = '#000'; x.fillRect(0, 0, w, 512); x.fillStyle = '#fff'; x.font = `800 200px ${FONT}`; x.letterSpacing = '34px'; x.save(); x.translate(w / 2 + 17, 134); x.scale(1.28, 1); x.fillText('CHEVROLET', 0, 0); x.restore(); x.save(); x.translate(w / 2 + 17, 390); x.scale(1.42, 1); x.fillText('CHEVELLE', 0, 0); x.restore(); });
  const deco = `uniform sampler2D tInk; float inkAt(vec2 u,float row,vec2 dx,vec2 dy){ if(u.x<0.||u.x>1.||u.y<0.||u.y>1.) return 0.; vec2 k=vec2(1.,.5); return textureGrad(tInk,vec2(u.x,(u.y+row)*.5),dx*k,dy*k).r; }
    vec3 deco(vec3 o,vec3 c){ float a=abs(o.x), w=fwidth(o.x)+.0003, s=0.; vec3 K=mix(vec3(.34,.345,.35),vec3(.0065,.0065,.0075),smoothstep(.012,.03,dot(c,vec3(.21,.72,.07))));
      s=smoothstep(w,-w,abs(a-.150)-.086)+smoothstep(w,-w,abs(a-.050)-.0045); s*=step(a,.3)*smoothstep(.40,.402,o.y); if(o.z<-2.2) s*=1.-smoothstep(.534,.536,o.y)*smoothstep(.657,.655,o.y);
      vec2 sd=vec2(o.x>0.?(.36-o.z)/.66:(o.z+.30)/.66,(o.y-.375)/.105), bk=vec2((.30-o.x)/.60,(o.y-.548)/.094); vec2 sx=dFdx(sd), sy=dFdy(sd), bx=dFdx(bk), by=dFdy(bk);
      if(a>.7) s=max(s,inkAt(sd,1.,sx,sy)); else if(o.z<-2.2){ float t=inkAt(bk,0.,bx,by); s=max(s,t); }
      return mix(c,K,clamp(s,0.,1.)); }`;
  const M = {
    paint: own({ color: [1, 1, 1], rough: .30, metal: .58, coat: .85 }, deco, [[BASE, 'vec4 b=vec4(deco(vO,uColor),uAlpha);']]), carbon: own({ color: [.034, .034, .037], rough: .30, metal: .1, coat: .7 }, twill, [[BASE, 'vec4 b=vec4(uColor*twill(vec2(vO.x+vO.y*.5,vO.z+vO.y)),uAlpha);']]),
    matt: carMat({ color: [.007, .007, .008], rough: .8 }), black: carMat({ color: [.010, .010, .011], rough: .28, metal: .3, coat: .5 }), glass: carMat({ color: [.006, .006, .008], rough: .03, alpha: .72 }), gloss: carMat({ color: [.004, .004, .005], rough: .05, coat: 1 }), mir: carMat({ color: [.55, .57, .60], rough: .02, metal: 1 }), chrome: carMat({ color: [.86, .86, .87], rough: .13, metal: .92 }), barrel: carMat({ color: [.20, .20, .21], rough: .3, metal: 1 }), steel: carMat({ color: [.40, .39, .38], rough: .2, metal: 1 }),
    red: carMat({ color: [.60, .010, .012], rough: .3, coat: .7 }), tyre: carMat({ color: [.011, .011, .012], rough: .85 }), disc: carMat({ color: [.24, .24, .24], rough: .32, metal: 1 }), caliper: carMat({ color: [.45, .008, .008], rough: .35, coat: .5 }), lens: carMat({ color: [.10, .10, .11], rough: .04, metal: .6, coat: 1 }),
    lamp: carMat({ color: [.5, .5, .5], emis: lamp }), tail: tailLamp(run), brake: carMat({ color: [.08, .004, .004], rough: .2, coat: 1, emis: brake }),
  };
  M.paint.uniforms.uColor.value = paint; M.paint.uniforms.tInk = { value: ink };
  const S = shell({ LINES, CAB, FA, RA, RF, RR, AF: .404, AR: .418, bend: .045, tuck: [-.030, -.022] }), { W, body, roof, bodyG, F, T, onT, onF, cut, run: runL, R } = S;
  S.skin('paint', 0, 4, 34); S.skin('paint', 4, 5, 12); S.skin('paint', 5, 6, 12); S.skin('gloss', 6, 7, 6); S.lips('paint', .012, 5.97); S.splitter('matt', .115); S.glasshouse({ stalk: 'chrome', wide: .0085, way: [[.775, .818, .500], [.810, .862, .496], [.870, .902, .486], [.938, .915, .474]], at: [.950, .950, .420], yaw: .24, w: .124, h: .124, depth: .105, b: .008, e: 1, top: 'chrome', low: 'chrome', rim: 'chrome' }); S.wells(); S.seam('paint', 5, 6); S.seam('gloss', 6, 7);

  // ---------- nose: a full-width black mouth with a round lamp at each end ----------
  const VM = 3.42, top = v => .075 + .03 * Math.pow(v / VM, 4), bot = v => .56 + .05 * Math.pow(v / VM, 3), g = (v, k) => F(v, top(v) + (bot(v) - top(v)) * k);
  W.grid('paint', 40, 4, (i, j) => F(i * VM, top(i * VM) * j)); W.grid('gloss', 40, 8, (i, j) => { const p = F(i * VM, bot(i * VM) + (1 - bot(i * VM)) * j); return [p[0] - .03 * (1 - i), p[1], p[2]]; }); W.grid('paint', 40, 8, (i, j) => { const p = F(i * VM, bot(i * VM) + .012 + (.085 + .05 * i * i) * j); return [p[0] + .016 * Math.sin(Math.PI * j) - .030 * (1 - i) * j, p[1], p[2]]; }); const low = v => { const y = body(0, v)[2]; return (y - .252) / (y - .125); }; W.grid('paint', 18, 24, (i, j) => { const v = VM + (5 - VM) * i; return F(v, low(v) * j); }); W.grid('gloss', 18, 5, (i, j) => { const v = VM + (5 - VM) * i; return F(v, low(v) + (1 - low(v)) * j); });
  W.grid('gloss', 40, 3, (i, j) => { const p = g(i * VM, 0); return [p[0] - j * .20, p[1], p[2] - j * .006]; }); W.grid('gloss', 40, 3, (i, j) => { const p = g(i * VM, 1); return [p[0] - j * .20, p[1], p[2] + j * .012]; }); W.grid('gloss', 3, 14, (i, j) => { const p = g(VM, j); return [p[0] - i * .16, p[1] - i * .02, p[2]]; }); W.grid('matt', 30, 8, (i, j) => { const p = g(i * VM, j); return [p[0] - .17, p[1], p[2]]; });
  const X = x => { let a = 0, b = VM; for (let i = 0; i < 20; i++) { const m = (a + b) / 2; F(m, .3)[1] < x ? a = m : b = m; } return (a + b) / 2; };
  for (const k of [.16, .34, .66, .84]) W.grid('black', 40, 6, (i, j) => { const p = g(i * X(.56), k), a = j * Math.PI * 2; return [p[0] - .075 + Math.sin(a) * .016, p[1], p[2] + Math.cos(a) * .0055]; });
  W.grid('chrome', 44, 8, (i, j) => { const p = g(i * X(.57), .50), a = j * Math.PI * 2; return [p[0] - .030 + Math.sin(a) * .013, p[1], p[2] + Math.cos(a) * .0095]; });      // polished bar across the mouth
  { const p = g(0, .50), b = badge(.200, .108, 512, (x, w, h) => { x.fillStyle = '#d9d9d9'; x.fillRect(0, 0, w, h); x.fillStyle = '#0b0b0c'; x.beginPath(); x.roundRect(14, 14, w - 28, h - 28, 26); x.fill(); x.fillStyle = '#d3121c'; x.font = `800 250px ${FONT}`; x.fillText('SS', w / 2, h / 2 + 12); }); b.position.set(0, p[2], p[0] + .006); bodyG.add(b); W.add('chrome', rbox(.208, .116, .022, .010).translate(0, p[2], p[0] - .007), 1); }
  { const x = .665, y = .520, e = onF(x, y)[0], z = e + .012, at = q => q.translate(x, y, z), L = p => new THREE.LatheGeometry(p.map(q => new THREE.Vector2(...q)), 56).rotateX(Math.PI / 2);
    W.add('chrome', at(L([[.108, -.12], [.114, -.02], [.113, .010], [.105, .019], [.095, .014], [.092, -.004]]))); W.add('lens', at(L([[.093, -.004], [.080, -.034], [.045, -.060], [0, -.068]]))); W.add('lamp', at(new THREE.TorusGeometry(.079, .0055, 8, 56).translate(0, 0, .000)));
    for (const dy of [.028, -.028]) { W.add('chrome', at(new THREE.TorusGeometry(.0245, .0035, 8, 32).translate(0, dy, -.012))); W.add('lamp', at(new THREE.SphereGeometry(.0165, 16, 12).translate(0, dy, -.020))); } W.add('black', at(rbox(.150, .010, .010, .003).translate(0, 0, -.018))); }
  // polished blade over the corner of each wing, fangs down to the splitter
  { const bl = (a, b, h, m) => W.patch(m, body, a, b, h, 40, 6); bl([[2.235, 3.22], [2.08, 3.60], [1.90, 3.86], [1.80, 3.96]], [[2.205, 3.62], [2.04, 3.92], [1.88, 4.06], [1.80, 4.03]], .012, 'chrome'); bl([[2.210, 3.36], [2.07, 3.68], [1.91, 3.91]], [[2.196, 3.50], [2.05, 3.80], [1.90, 3.98]], .017, 'gloss'); }
  W.sweep('gloss', [[.70, .175, 2.235], [.80, .195, 2.19], [.885, .215, 2.11], [.925, .235, 2.01]], .030, .005, { n: 26, flat: 3 });

  // ---------- bonnet pins, shut lines, flank slot ----------
  cut([[2.17, 0], [2.165, 1.0], [2.13, 2.0], [2.06, 2.62]], .008); runL([[2.06, 2.60], [1.6, 2.55], [1.1, 2.48], [.72, 2.40]], .040); cut([[.52, 2.95], [.56, 4.0], [.54, 5.0], [.46, 5.9]]); cut([[-.80, 3.0], [-.72, 3.8], [-.60, 4.7], [-.54, 5.9]]); runL([[.46, 5.88], [0, 5.9], [-.54, 5.88]], .035);
  for (const [z, v] of [[2.09, 1.90], [.98, 1.92]]) { const p = body(uAt(body, v, z), v); W.add('chrome', new THREE.CylinderGeometry(.021, .023, .006, 28).translate(p[1], p[2] + .003, p[0])); W.add('chrome', new THREE.SphereGeometry(.0085, 14, 10).translate(p[1], p[2] + .010, p[0])); W.add('chrome', rbox(.050, .004, .009, .002).rotateY(.7).translate(p[1], p[2] + .011, p[0])); }
  W.patch('gloss', body, [[.98, 4.10], [.50, 4.14], [.02, 4.20], [-.42, 4.30]], [[.98, 4.50], [.50, 4.48], [.02, 4.44], [-.42, 4.36]], .004, 60, 6); W.patch('chrome', body, [[.985, 4.05], [.50, 4.09], [.02, 4.16], [-.43, 4.28]], [[.985, 4.09], [.50, 4.13], [.02, 4.19], [-.43, 4.30]], .008, 60, 2); for (let k = 0; k < 5; k++) W.patch('steel', body, [[.93 - k * .085, 4.15], [.90 - k * .085, 4.44]], [[.915 - k * .085, 4.15], [.885 - k * .085, 4.44]], .012, 8, 2);
  W.patch('chrome', body, [[-.46, 4.52], [-.62, 4.50]], [[-.46, 4.59], [-.62, 4.57]], .010, 14, 3);
  W.grid('gloss', 50, 6, (i, j) => { const z = .96 - i * 1.90, t = Math.sin(Math.PI * i), p = body(uAt(body, 6.6, z), 6.6), o = spl([[0, 0], [.055, 0], [.06, -.012], [0, -.02]], j * 3); return [z, p[1] + .004 + o[0] * (.55 + .45 * t), .150 + o[1]]; });
  // side pipe ahead of the rear wheel
  { const z = -.80, p = S.sideAt(z, .185), q = [[-.058, -.030], [.040, -.030], [.062, .030], [-.036, .030]], sh = k => new THREE.Shape(q.map(([a, b]) => new THREE.Vector2(a * k, b * k))), ring = sh(1); ring.holes.push(new THREE.Path(q.map(([a, b]) => new THREE.Vector2(a * .76, b * .70)))); W.add('chrome', new THREE.ExtrudeGeometry(ring, { depth: .045, bevelEnabled: true, bevelThickness: .003, bevelSize: .003, bevelSegments: 2 }).rotateY(Math.PI / 2).translate(p[1] - .022, .186, z)); W.add('matt', new THREE.ShapeGeometry(sh(.9)).rotateY(Math.PI / 2).translate(p[1] + .004, .186, z)); }

  // ---------- fastback ----------
  R('gloss', 6.0, 9.2, 0, 1.85, 34, 14); R('paint', 6.0, 9.2, 1.85, 2.16, 34, 3); R('paint', 9.2, 10, 0, 2.16, 8, 16); W.grid('chrome', 30, 2, (i, j) => { const p = roof(6.0 + i * 3.2, 1.83 + j * .035); return [p[0], p[1], p[2] + .003]; });

  // ---------- tail ----------
  W.grid('paint', 60, 24, (i, j) => T(i * 5, j));
  { const D = v => body(uAt(body, v, -2.17), v); W.grid('paint', 44, 8, (i, j) => { const v = i * 3.5, a = D(v), e = body(10, v), k = 1 - .7 * Math.pow(i, 5), b = [e[0] - .030 * k, e[1], e[2] + .030 * k]; return [a[0] + (b[0] - a[0]) * j, a[1] + (b[1] - a[1]) * j, a[2] + .001 + (b[2] - a[2]) * j * j]; }); W.grid('paint', 44, 4, (i, j) => { const v = i * 3.5, e = body(10, v), k = 1 - .7 * Math.pow(i, 5); return [e[0] - .030 * k * (1 - j), e[1], e[2] + .030 * k - j * (.030 * k + .014)]; }); }      // lip along the deck
  const hex = (x, y, a, b, c) => [[-a, 0], [-a + c, b], [a - c, b], [a, 0], [a - c, -b], [-a + c, -b]].map(([p, q]) => [x + p, y + q]), shape = q => new THREE.Shape(q.map(([a, b]) => new THREE.Vector2(a, b)));
  { const za = onT(.42, .775)[0], zb = onT(.71, .775)[0], zt = onT(.565, .775)[0] - .006, tilt = Math.atan((zb - za) / .29), m = new THREE.Matrix4().makeRotationY(-tilt).setPosition(.565, .775, zt), put = (n, g) => W.add(n, g.applyMatrix4(m));      // two six-sided lamps in one black housing
    const pill = new THREE.Shape(); pill.absarc(-.125, 0, .058, Math.PI / 2, Math.PI * 1.5); pill.absarc(.125, 0, .058, -Math.PI / 2, Math.PI / 2); put('gloss', new THREE.ExtrudeGeometry(pill, { depth: .10, bevelEnabled: true, bevelThickness: .004, bevelSize: .004, bevelSegments: 2, curveSegments: 16 }).translate(0, 0, -.006));
    for (const x of [-.080, .080]) { const o = shape(hex(x, 0, .073, .040, .026)); o.holes.push(new THREE.Path(hex(x, 0, .050, .024, .017).map(([a, b]) => new THREE.Vector2(a, b)))); put('tail', new THREE.ExtrudeGeometry(o, { depth: .012, bevelEnabled: true, bevelThickness: .003, bevelSize: .002, bevelSegments: 2 }).translate(0, 0, -.022)); put('brake', new THREE.ShapeGeometry(shape(hex(x, 0, .046, .021, .016))).translate(0, 0, -.0135)); } }
  // polished blades round the corners with a red marker at the outer end
  { const at = (t, h, o) => { if (t < .5) { const x = .50 + t * 2 * .40, p = onT(x, .640 + h); return [p[0] - o, x, p[2]]; } const k = (t - .5) * 2, z = -2.262 + k * .30, a = onT(.90, .640 + h), p = S.sideAt(Math.min(z, -2.262 + k * .30), .640 + h), s = Math.min(1, k * 5); return [a[0] + (z - a[0]) * Math.min(1, k * 1.0 + s * 0), a[1] + (p[1] + o - a[1]) * s, .640 + h]; };
    W.grid('chrome', 60, 6, (i, j) => { const w = .021 * Math.pow(Math.sin(Math.PI * Math.min(.97, Math.max(.03, i))), .35); return at(i, (1 - 2 * j) * w, .010 + .006 * Math.sin(j * Math.PI)); }); W.grid('gloss', 44, 2, (i, j) => at(.05 + i * .60, (1 - 2 * j) * .0075, .0185)); W.grid('tail', 20, 2, (i, j) => at(.70 + i * .22, (1 - 2 * j) * .0085, .0190)); }
  { const p = onT(0, .775), b = badge(.150, .085, 512, (x, w, h) => { x.fillStyle = '#0b0b0c'; x.fillRect(0, 0, w, h); x.fillStyle = '#d3121c'; x.font = `800 280px ${FONT}`; x.fillText('SS', w / 2, h / 2 + 14); }); b.rotation.y = Math.PI; b.position.set(0, .775, p[0] - .010); bodyG.add(b); W.add('chrome', rbox(.158, .093, .012, .004).translate(0, .775, p[0] - .003), 1); }
  // black lower bumper, diffuser and two wide pipes
  W.grid('gloss', 60, 6, (i, j) => { const v = i * 5, e = T(v, .80 + .06 * Math.pow(i, 4) + (.20 - .06 * Math.pow(i, 4)) * j); return [e[0] - .012 * Math.sin(Math.min(1, j * 3) * Math.PI / 2), e[1] * 1.004, e[2]]; });
  W.grid('gloss', 40, 14, (i, j) => { const e = T(i * 5, 1), y = .40 + (.115 - .40) * Math.pow(j, .75); return [e[0] - .010 * (1 - j) + j * (.60 - .10 * i), e[1] * (1 - .02 * j), y]; });
  for (const x of [.16, .30, .76]) W.slab('gloss', [[-2.36, x, .40], [-2.375, x, .24], [-2.22, x, .125], [-1.66, x, .115], [-1.66, x, .16]], [0, .012, 0]);
  { const q = [[-.115, -.034], [.090, -.034], [.118, .034], [-.090, .034]], sh = k => new THREE.Shape(q.map(([a, b]) => new THREE.Vector2(a * k, b * k))), o = sh(1), z = -2.385; o.holes.push(new THREE.Path(q.map(([a, b]) => new THREE.Vector2(a * .86, b * .66)))); W.add('chrome', new THREE.ExtrudeGeometry(o, { depth: .12, bevelEnabled: true, bevelThickness: .003, bevelSize: .003, bevelSegments: 2 }).translate(.545, .345, z)); W.add('matt', new THREE.ShapeGeometry(sh(.95)).translate(.545, .345, z + .045)); }

  S.roll(M, wheel(M), .992, .29, .35, .19, .24);
  return S.finish(M, chevelleCabin, { plate: [.345, -2.392, .30], brake, run, lamp, paint, flame: [.545, .345, 2.44], flame2: [-.545, .345, 2.44] });
}
