// NISSAN 350Z: a street racer in matte paint. The body is a model (see CREDITS.md); the paintwork, bonnet louvres, wheels, wing,
// lamps, underglow and cabin are made here. Coordinates are the car's own: x = left, y = up, z = forward.
import * as THREE from 'three';
import { carMat, bake, toGeo, makePlate } from './cars.js';
import { CAR_VERT, U } from './shaders.js';
import { zCabin } from './cabin_z.js';
import { surf, ln } from './loft.js';
import { Trim, FONT } from './trim.js';

const FA = 1.243, RA = -1.365, R = .335;     // axles, wheel radius
// ---------- paint: one picture holds the left side and the right side ----------
const W = 3072, Z1 = 2.15, LEN = 4.45, SC = W / LEN, H1 = Math.round(1.16 * SC), H = H1 * 2;
export const LIV = /* glsl */`
uniform sampler2D tLiv;
vec3 livery(vec3 o){ float l=step(0.,o.x);
  vec2 u=vec2(l>.5?(${Z1}-o.z)/${LEN}:1.-(${Z1}-o.z)/${LEN}, ((1.16-o.y)*${SC.toFixed(2)}+(1.-l)*${H1}.)/${H}.);
  return texture2D(tLiv,vec2(u.x,1.-clamp(u.y,l>.5?.001:.501,l>.5?.499:.999))).rgb; }`;
function art(c, base) {
  const x = c.getContext('2d'), P = (z, y) => [(Z1 - z) * SC, (1.16 - y) * SC], V = '#6d22c4', V2 = '#9b3df0', PALE = '#e4d3ff', INK = '#0d0b12', IVORY = '#f1efe9';
  // a tapering tongue along a bezier (points in metres), w metres wide at its fullest
  const tongue = (a, b, c1, d, w, k = 1) => { const n = 34, L = [], Q = []; for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t, f = j => u * u * u * a[j] + 3 * u * u * t * b[j] + 3 * u * t * t * c1[j] + t * t * t * d[j], g = j => u * u * (b[j] - a[j]) + 2 * u * t * (c1[j] - b[j]) + t * t * (d[j] - c1[j]), dx = g(0), dy = g(1), l = Math.hypot(dx, dy) || 1, h = w / 2 * Math.pow(u, .85) * Math.pow(Math.min(1, t / .16), .6) * (1 + .55 * Math.sin(Math.PI * Math.min(1, t * 1.25))) * k; L.push(P(f(0) - dy / l * h, f(1) + dx / l * h)); Q.push(P(f(0) + dy / l * h, f(1) - dx / l * h)); } const p = new Path2D(); [...L, ...Q.reverse()].forEach((q, i) => i ? p.lineTo(...q) : p.moveTo(...q)); p.closePath(); return p; };
  const blob = pts => { const p = new Path2D(), q = pts.map(v => P(...v)), m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], n = q.length; p.moveTo(...m(q[n - 1], q[0])); for (let i = 0; i < n; i++) p.quadraticCurveTo(...q[i], ...m(q[i], q[(i + 1) % n])); p.closePath(); return p; };
  const poly = pts => { const p = new Path2D(); pts.forEach((v, i) => i ? p.lineTo(...P(...v)) : p.moveTo(...P(...v))); p.closePath(); return p; };
  const group = (S, fill, line, w) => { x.lineJoin = 'round'; if (line) { x.strokeStyle = line; x.lineWidth = w * 2; for (const s of S) x.stroke(s); } x.fillStyle = fill; for (const s of S) x.fill(s); };
  x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = base; x.fillRect(0, 0, W, H);
  for (const side of [0, 1]) {
    x.save(); x.beginPath(); x.rect(0, side * H1, W, H1); x.clip(); if (side) x.transform(-1, 0, 0, 1, W, H1);
    const g1 = x.createLinearGradient(...P(1.65, 0), ...P(.1, 0)); g1.addColorStop(0, V); g1.addColorStop(1, V2); const g2 = x.createLinearGradient(...P(-.1, 0), ...P(-2.0, 0)); g2.addColorStop(0, V); g2.addColorStop(1, V2);
    // shadow of the flames, offset, gives the matte film some depth
    const F = [
      tongue([1.66, .735], [1.30, .90], [.92, .70], [.30, .805], .085), tongue([1.60, .70], [1.18, .80], [.98, .52], [.50, .600], .080), tongue([1.02, .72], [.78, .60], [.86, .40], [.42, .385], .080), tongue([1.50, .80], [1.10, .93], [.70, .86], [.12, .895], .055), tongue([.92, .52], [.72, .36], [.72, .24], [.24, .265], .062), tongue([1.20, .76], [.90, .74], [.82, .64], [.60, .705], .05),
    ], B = [
      tongue([-.02, .70], [-.60, .52], [-.88, 1.00], [-1.62, .795], .115), tongue([.02, .60], [-.44, .36], [-.68, .74], [-1.18, .760], .100), tongue([-.05, .52], [-.40, .22], [-.62, .50], [-.965, .335], .085), tongue([-.05, .77], [-.55, .92], [-1.10, .90], [-1.86, .905], .070), tongue([-1.05, .79], [-1.40, .66], [-1.62, .88], [-2.10, .735], .065), tongue([-.34, .40], [-.52, .27], [-.72, .33], [-.95, .255], .050), tongue([-1.45, .82], [-1.70, .76], [-1.86, .64], [-2.12, .600], .050),
    ];
    x.save(); x.translate(10, 16); x.globalAlpha = .35; group([...F, ...B], '#05140a'); x.restore();
    group(F, g1, PALE, 7); group(B, g2, PALE, 7);
    // white licks inside and beside the purple
    group([tongue([1.02, .782], [.88, .790], [.74, .775], [.46, .806], .010), tongue([1.12, .690], [1.00, .68], [.92, .60], [.70, .588], .010), tongue([.86, .56], [.74, .46], [.76, .40], [.56, .390], .020), tongue([-.50, .665], [-.74, .72], [-.98, .88], [-1.34, .835], .028), tongue([-.42, .50], [-.60, .56], [-.76, .74], [-1.00, .755], .024), tongue([-.38, .395], [-.54, .36], [-.66, .42], [-.84, .372], .020), tongue([-.62, .872], [-.95, .90], [-1.25, .90], [-1.62, .900], .018)], IVORY);

    // the dragon: mane first, then horns, jaws and face. (0, 0) is the hinge of the jaw, s metres per unit, facing forward
    const O = [.10, .555], s = .56, D = (a, b) => [O[0] - a * s, O[1] - b * s], tq = (a, b, c1, d, w, k) => tongue(D(...a), D(...b), D(...c1), D(...d), w * s, k);
    const mane = [[[.02, -.20], [.25, -.46], [.52, -.40], [.86, -.56], .11], [[.06, -.14], [.34, -.32], [.60, -.22], [1.00, -.34], .12], [[.08, -.06], [.36, -.16], [.62, -.04], [.98, -.10], .12], [[.08, .03], [.34, -.02], [.55, .13], [.88, .10], .12], [[.05, .11], [.26, .12], [.44, .28], [.74, .30], .11], [[.00, .18], [.16, .24], [.28, .42], [.54, .50], .10], [[-.08, .22], [.02, .34], [.08, .50], [.28, .64], .08]];
    const horns = [[[-.10, -.24], [-.02, -.52], [.20, -.66], [.52, -.74], .085], [[-.20, -.24], [-.20, -.44], [-.08, -.58], [.10, -.70], .060]];
    const beard = [[[-.18, .25], [-.14, .36], [-.18, .46], [-.08, .60], .055], [[-.30, .28], [-.30, .38], [-.36, .46], [-.30, .58], .048], [[-.40, .27], [-.46, .34], [-.52, .38], [-.52, .48], .036]];
    const all = [...mane, ...horns, ...beard];
    const skull = blob([[-.60, -.06], [-.66, -.13], [-.60, -.21], [-.52, -.19], [-.44, -.14], [-.32, -.16], [-.25, -.25], [-.10, -.30], [.06, -.24], [.14, -.10], [.13, .06], [.04, .14], [-.08, .10], [-.20, .055], [-.38, .045], [-.55, .035]].map(v => D(...v)));
    const jaw = blob([[.08, .10], [.04, .22], [-.10, .285], [-.30, .315], [-.44, .305], [-.52, .235], [-.49, .195], [-.38, .225], [-.22, .205], [-.06, .115]].map(v => D(...v)));
    group([...all.map(a => tq(...a)), skull, jaw], INK, PALE, 6);
    group(mane.map(([a, b, c1, d, w]) => tq([a[0] + .10, a[1] + .005], b, c1, [d[0] - .05, d[1]], w * .42)), IVORY); group(horns.map(([a, b, c1, d, w]) => tq([a[0] + .01, a[1] - .03], b, c1, [d[0] - .03, d[1] + .005], w * .40)), IVORY); group(beard.map(([a, b, c1, d, w]) => tq([a[0], a[1] + .02], b, c1, [d[0], d[1] - .02], w * .40)), IVORY);
    // mouth, tongue, teeth
    group([blob([[-.02, .10], [-.10, .175], [-.24, .195], [-.38, .205], [-.47, .175], [-.52, .055], [-.38, .060], [-.20, .070]].map(v => D(...v)))], '#4b0d6b'); group([tq([-.04, .125], [-.20, .135], [-.32, .20], [-.60, .125], .050)], '#c21f4e');
    group([[-.545, -.004, .010, .135, .050], [-.455, .035, .008, .075, .036], [-.375, .040, .006, .065, .034], [-.295, .045, .006, .060, .032], [-.215, .050, .006, .055, .030], [-.140, .070, .004, .045, .026]].map(([a, b, da, h, w]) => poly([D(a - w / 2, b), D(a + w / 2, b), D(a + da, b + h)])), IVORY, INK, 2);
    group([[-.480, .225, -.012, .110, .040], [-.400, .232, 0, .070, .032], [-.325, .232, .004, .060, .030], [-.250, .222, .006, .055, .030], [-.175, .195, .006, .048, .026]].map(([a, b, da, h, w]) => poly([D(a - w / 2, b), D(a + w / 2, b), D(a + da, b - h)])), IVORY, INK, 2);
    // face: muzzle folds, cheek, brow and a burning eye
    group([tq([-.585, -.135], [-.54, -.175], [-.49, -.135], [-.40, -.105], .030), tq([-.42, -.075], [-.34, -.120], [-.27, -.100], [-.20, -.030], .030), tq([-.52, -.035], [-.40, -.010], [-.28, -.005], [-.13, .030], .024), tq([.06, -.17], [.07, -.06], [.03, .02], [-.06, .055], .042), tq([-.24, -.225], [-.14, -.262], [-.04, -.235], [.04, -.160], .032), tq([.02, .175], [-.10, .245], [-.26, .270], [-.42, .268], .030)], IVORY);
    group([poly([D(-.225, -.150), D(-.120, -.190), D(-.055, -.135), D(-.125, -.108)])], '#d8ff3a', INK, 3); group([poly([D(-.150, -.176), D(-.128, -.180), D(-.128, -.112), D(-.146, -.116)])], INK); { const [a, b] = P(...D(-.585, -.085)); x.fillStyle = '#4b0d6b'; x.beginPath(); x.ellipse(a, b, 9, 6, -.4, 0, 7); x.fill(); }
    for (const [w, col] of [[11, INK], [5, IVORY]]) { x.strokeStyle = col; x.lineWidth = w; x.lineCap = 'round'; for (const q of [[[-.60, -.14], [-.86, -.34], [-.62, -.52], [-.88, -.62]], [[-.61, -.07], [-.90, -.08], [-.84, .22], [-1.02, .30]]]) { x.beginPath(); x.moveTo(...P(...D(...q[0]))); x.bezierCurveTo(...q.slice(1).flatMap(v => P(...D(...v)))); x.stroke(); } }
    x.restore();
    // lettering reads the right way on both sides
    x.save(); x.translate(0, side * H1); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = IVORY; const X = z => side ? W - P(z, 0)[0] : P(z, 0)[0]; x.font = `italic 800 46px ${FONT}`; x.letterSpacing = '9px'; x.fillText('NIRMAL', X(-.31), P(0, .208)[1]); x.font = `italic 800 60px ${FONT}`; x.fillText('350Z', X(-1.98), P(0, .46)[1]); x.restore();
  }
}

// ---------- wheel: six thick spokes in matte gold inside a deep polished lip ----------
function goldWheel(half, dish, mats) {
  const g = new THREE.Group(), T = new Trim(), lathe = (p, s = 64) => new THREE.LatheGeometry(p.map(([r, x]) => new THREE.Vector2(r, x)), s).rotateZ(-Math.PI / 2), Q = .250, o = half, f = o - dish;
  T.add('tyre', lathe([[Q, -o + .02], [Q + .015, -o], [R - .045, -o - .006], [R - .012, -o + .012], [R, -o + .035], [R, o - .035], [R - .012, o - .012], [R - .045, o + .006], [Q + .015, o], [Q, o - .02]], 80), 1);
  T.add('lip', lathe([[Q - .042, f - .002], [Q - .030, f], [Q - .026, f + .006], [Q - .020, o - .022], [Q - .014, o - .010], [Q + .006, o - .004], [Q + .008, o - .016]], 80), 1); T.add('gold', lathe([[Q - .010, -o + .03], [Q - .024, -o + .06], [Q - .040, f - .03], [Q - .042, f - .002]]), 1);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, at = (r, x) => [x, Math.cos(a) * r, Math.sin(a) * r]; T.sweep('gold', [at(.045, f - .040), at(.105, f - .026), at(.165, f - .014), at(Q - .034, f - .004)], t => .031 - .006 * Math.sin(Math.PI * Math.min(1, t * 1.1)), t => .017 - .003 * t, { one: 1, n: 14, k: 16, up: [1, 0, 0], flat: 3.6 }); }
  for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; T.add('bolt', new THREE.CylinderGeometry(.0034, .0040, .006, 6).rotateZ(-Math.PI / 2).translate(f + .003, Math.cos(a) * (Q - .034), Math.sin(a) * (Q - .034)), 1); }
  T.add('gold', lathe([[0, f - .022], [.026, f - .022], [.030, f - .028], [.066, f - .032], [.074, f - .050], [.074, f - .080]], 40), 1); T.add('cap', lathe([[0, f - .012], [.021, f - .014], [.025, f - .024]], 30), 1); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + .3; T.add('bolt', new THREE.CylinderGeometry(.0068, .0078, .016, 6).rotateZ(-Math.PI / 2).translate(f - .024, Math.cos(a) * .050, Math.sin(a) * .050), 1); }
  T.build(mats, g); return g;
}

export function buildZ(src) {
  const C = (r, g, b) => ({ value: new THREE.Color(r, g, b) }), brake = C(.1, .002, .001), run = C(.16, .003, .001), lamp = C(6, 6.3, 7);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  // (the inside of the painted panels is black for the driver)
  // a material that also knows where on the car it is (vO)
  const own = (o, head, a, b) => { const m = carMat(o); m.vertexShader = CAR_VERT.replace('void main(){', 'varying vec3 vO; void main(){ vO=position;'); const f = m.fragmentShader; m.fragmentShader = f.replace('void main(){', `varying vec3 vO; ${head}\nvoid main(){`).replace(a, b); if (!m.fragmentShader.includes(b)) throw new Error('350Z: shader text not found'); return m; };
  const BASE = 'vec4 b=vec4(uColor,uAlpha);', EM = 'c+=uEmis;';
  const liv = own({ color: [.92, .92, .92], rough: .76, metal: 0, coat: 0 }, LIV, BASE, 'vec4 b=vec4(mix(vec3(.010),uColor*livery(vO),step(1.7,length(vW-cameraPosition))),uAlpha);'); liv.uniforms.tLiv = { value: tex }; liv.userData.liv = 1;
  // woven carbon under a dull lacquer: a 2/2 twill that fades out before it can shimmer
  const twill = 'float twill(vec2 p){ vec2 q=p/.0075, i=floor(q); float k=mod(i.x+i.y,4.); vec2 f=fract(q); float w=k<2.?.55+.45*sin(3.1416*f.x):.30+.30*sin(3.1416*f.y), e=max(fwidth(q.x),fwidth(q.y)); return mix(w,.60,smoothstep(.35,1.1,e)); }';
  const M = {
    paint: liv, carbon: own({ color: [.034, .034, .037], rough: .55, metal: .05, coat: .10 }, twill, BASE, 'vec4 b=vec4(uColor*twill(vec2(vO.x,vO.z+vO.y)),uAlpha);'), matt: carMat({ color: [.007, .007, .008], rough: .85 }), black: carMat({ color: [.012, .012, .013], rough: .60 }), gloss: carMat({ color: [.006, .006, .007], rough: .12, coat: .5 }), glass: carMat({ color: [.006, .006, .008], rough: .03, alpha: .72 }), mirror: carMat({ color: [.25, .26, .28], rough: .04, metal: 1 }),
    steel: carMat({ color: [.36, .35, .34], rough: .20, metal: 1 }), cooler: carMat({ color: [.22, .22, .23], rough: .42, metal: .9 }), amber: carMat({ color: [.60, .16, .01], rough: .3, emis: C(.55, .16, .01) }), brake: carMat({ color: [.08, .004, .004], rough: .2, emis: brake, coat: 1 }),
    gold: carMat({ color: [.52, .285, .060], rough: .48, metal: .85 }), lip: carMat({ color: [.62, .62, .63], rough: .16, metal: 1 }), bolt: carMat({ color: [.30, .30, .31], rough: .3, metal: 1 }), cap: carMat({ color: [.012, .012, .013], rough: .4 }), tyre: carMat({ color: [.011, .011, .012], rough: .88 }), disc: carMat({ color: [.24, .24, .24], rough: .32, metal: 1 }), caliper: carMat({ color: [.50, .010, .010], rough: .45 }),
    // head lamps: two projectors over a line of LEDs in a smoked housing. Tail lamps: rows of LEDs behind dark red glass
    head: own({ color: [.055, .057, .062], rough: .16, metal: .5, coat: 1, emis: lamp }, 'float dot2(vec2 q,vec2 c,float r){ float d=length(q-c); return smoothstep(r,r*.72,d)+.10*smoothstep(r*1.5,r*1.25,d)*smoothstep(r*1.05,r*1.2,d); }', EM, 'vec2 hq=vec2(abs(vO.x),vO.y); float ed=.600+.10*max(0.,hq.x-.66); c+=uEmis*(dot2(hq,vec2(.592,.652),.030)+dot2(hq,vec2(.676,.676),.027)+.55*smoothstep(.0055,.003,abs(hq.y-ed))*step(.505,hq.x)*step(hq.x,.735)); c+=vec3(.05,.053,.06)*smoothstep(.25,.5,fract(vO.z*46.))*smoothstep(.62,.66,hq.y);'),
    tail: own({ color: [.085, .004, .005], rough: .14, coat: 1, emis: run }, '', EM, 'vec2 tq=vec2(vO.z*46.,vO.y*52.), td=abs(fract(tq)-.5); float te=smoothstep(.40,.22,length(td)); c+=uEmis*(.10+te*2.2)*smoothstep(-1.62,-1.72,vO.z)*smoothstep(.735,.76,vO.y);'),
  };
  const car = new THREE.Group(), body = new THREE.Group(), wheels = {}; car.add(body);
  const NAME = { paint: 'paint', lip: 'paint', bonnet: 'carbon', diffuser: 'carbon', blade: 'carbon', lens: 'head', tail: 'tail', stop: 'brake', badge: 'steel', badgeback: 'black', mirror: 'carbon', looking: 'mirror', steel: 'steel', black: 'black', matt: 'matt', gloss: 'gloss', glass: 'glass' };
  const panel = {}; for (const [k, b] of bake(src, o => o.material.name)) { const n = NAME[k]; if (!n) continue; const q = toGeo(b), a = q.attributes.position; if (k === 'mirror' || k === 'looking') for (let i = 0; i < a.count; i++) a.setZ(i, a.getZ(i) + .04 * THREE.MathUtils.smoothstep(Math.abs(a.getX(i)), .752, .80)); if (n === 'paint' || n === 'carbon') for (let i = 0; i < a.count; i++) if (Math.abs(a.getX(i)) < .0045) { a.setX(i, 0); const N = q.attributes.normal, y = N.getY(i), z = N.getZ(i), l = Math.hypot(y, z); if (l > .3) N.setXYZ(i, 0, y / l, z / l); }      // closes the seam where the two halves meet
    const m = new THREE.Mesh(q, M[n]); m.name = n; panel[k] = m; body.add(m); }
  if (!panel.paint || !panel.bonnet) throw new Error('350Z: body parts missing');
  const skins = ['paint', 'bonnet'].map(k => new THREE.Mesh(panel[k].geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))), ray = new THREE.Raycaster(), hit = (x, y, z, dx, dy, dz) => { ray.set(new THREE.Vector3(x, y, z), new THREE.Vector3(dx, dy, dz)); return ray.intersectObjects(skins, false)[0]?.point; };

  const T = new Trim();
  // ---------- nose: intercooler in the mouth, side ducts with an amber marker ----------
  T.grid('matt', 6, 3, (i, j) => [1.80, i * .60, .165 + j * .30]); T.grid('matt', 6, 2, (i, j) => [1.97 - j * .2, i * .50, .172]);
  for (let k = 0; k < 13; k++) T.bar('cooler', [1.88, -.30, .232 + k * .0135], [1.88, .30, .232 + k * .0135], .0052, .030, 1);
  for (let k = 0; k < 30; k++) T.bar('cooler', [1.872, -.29 + k * .02, .226], [1.872, -.29 + k * .02, .402], .0018, .016, 1);
  T.sweep('cooler', [[.325, .222, 1.872], [.330, .315, 1.876], [.325, .408, 1.872]], .030, .024); T.sweep('cooler', [[.33, .37, 1.87], [.41, .375, 1.87], [.45, .35, 1.85], [.46, .28, 1.80]], .024, .024);
  { const on = (x, y, h) => { const p = hit(x, y, 4, 0, 0, -1); return [(p ? p.z : 1.8) + h, x, y]; };
    T.grid('matt', 14, 10, (i, j) => { const y = .245 + j * .150, x = .565 + .035 * (1 - j) + i * (.165 - .035 * (1 - j)); return on(x, y, .0035); }); T.grid('amber', 4, 10, (i, j) => on(.688 + i * .022, .262 + j * .116, .009));
    for (const y of [.290, .325, .360]) T.grid('black', 12, 2, (i, j) => on(.585 + i * .090, y + j * .008, .014)); }
  // ---------- bonnet: louvres over the two openings. The surface is stretched between points on the panel round the opening ----------
  { const X0 = .345, X1 = .595, ZA = 1.355, ZB = .945, top = (x, z) => hit(x, 2, z, 0, -1, 0)?.y ?? .85, N = 12, edge = f => { const q = Array.from({ length: N + 1 }, (_, i) => f(i / N)); return t => { const k = Math.min(N - 1, Math.floor(t * N)), u = t * N - k; return q[k] * (1 - u) + q[k + 1] * u; }; };
    const e0 = edge(i => top(X0 + (X1 - X0) * i, ZA)), e1 = edge(i => top(X0 + (X1 - X0) * i, ZB)), s0 = edge(j => top(X0, ZA + (ZB - ZA) * j)), s1 = edge(j => top(X1, ZA + (ZB - ZA) * j));
    const at = (i, j, h) => [ZA + (ZB - ZA) * j, X0 + (X1 - X0) * i, (1 - j) * e0(i) + j * e1(i) + (1 - i) * s0(j) + i * s1(j) - ((1 - i) * (1 - j) * e0(0) + i * (1 - j) * e0(1) + (1 - i) * j * e1(0) + i * j * e1(1)) + h];
    T.grid('matt', 8, 14, (i, j) => at(i, j, .0015)); const n = 6; for (let k = 0; k < n; k++) { const a = .035 + k * .158, d = .125; T.grid('carbon', 8, 5, (i, j) => at(.03 + i * .94, a + d * j, .003 + .020 * Math.pow(j, 1.3))); T.grid('carbon', 8, 1, (i, j) => at(.03 + i * .94, a + d, .023 - .006 * j)); }
    const loop = []; for (let k = 0; k < 4; k++) for (let i = 0; i < 8; i++) { const t = i / 8, p = at(...[[t, 0], [1, t], [1 - t, 1], [0, 1 - t]][k], .002); loop.push([p[1], p[2], p[0]]); } T.tube('carbon', loop, .0060, { loop: 1 }); }
  // ---------- wing on two stands ----------
  { const foil = t => { const u = t < .5 ? 1 - t * 2 : t * 2 - 1, q = u * u, th = .13 * (1.4845 * Math.sqrt(q) - .63 * q - 1.758 * q * q + 1.4215 * q * q * q - .5075 * q * q * q * q); return [q, -.24 * q * (1 - q) + (t < .5 ? th : -th) * .5]; }, CH = .27, Z0 = -1.835, Y0 = 1.150, A = .15, c = Math.cos(A), s = Math.sin(A);
    T.grid('paint', 34, 26, (i, j) => { const [a, b] = foil(1 - j), X = (i * 2 - 1) * .735; return [Z0 - .02 * Math.pow(Math.abs(X), 2) - (a * c - b * s) * CH, X, Y0 + (a * s + b * c) * CH]; }, { one: 1 });
    const fin = (m, pts, X, t) => { const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(-a, b))), { depth: t, bevelEnabled: true, bevelThickness: .002, bevelSize: .002, bevelSegments: 2 }); g.rotateY(Math.PI / 2).translate(X - t / 2, 0, 0); T.add(m, g); };
    fin('paint', [[-1.80, 1.075], [-1.79, 1.185], [-1.86, 1.215], [-2.10, 1.235], [-2.155, 1.215], [-2.14, 1.10], [-2.06, 1.075]], .738, .008); const p = hit(.44, 2, -1.88, 0, -1, 0), y = p ? p.y : .93; fin('black', [[-1.80, y - .02], [-1.87, 1.150], [-2.00, 1.165], [-1.965, 1.10], [-1.94, y - .02]], .44, .010); }
  T.build(M, body);

  // ---------- cabin ----------
  const CZ = [.68, .47, .23, -.03, -.30, -.60, -.92, -1.26, -1.58, -1.86, -2.06], roof = surf([
    ln([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], [.920, 1.044, 1.171, 1.272, 1.297, 1.268, 1.210, 1.120, 1.010, .958, .905], CZ), ln([.36, .36, .36, .36, .36, .36, .36, .36, .36, .36, .36], [.905, 1.017, 1.145, 1.253, 1.281, 1.252, 1.193, 1.101, .987, .941, .86], CZ),
    ln([.70, .66, .625, .585, .575, .565, .55, .53, .50, .45, .40], [.893, .945, 1.080, 1.212, 1.250, 1.232, 1.170, 1.080, .970, .920, .82], CZ), ln([.735, .715, .695, .685, .686, .680, .66, .60, .55, .50, .45], [.895, .93, .99, 1.08, 1.10, 1.09, 1.06, 1.0, .94, .90, .81], CZ), ln([.75, .755, .765, .772, .780, .780, .765, .72, .66, .60, .50], [.89, .90, .91, .915, .92, .92, .92, .92, .91, .89, .80], CZ)]);
  const HB = [[.62, .42], [.47, .66], [.23, .71], [-.03, .722], [-.30, .730], [-.60, .730], [-.95, .70]], inHole = z => { for (let i = 0; i < HB.length - 1; i++) if (z <= HB[i][0] && z >= HB[i + 1][0]) { const t = (HB[i][0] - z) / (HB[i][0] - HB[i + 1][0]); return HB[i][1] + (HB[i + 1][1] - HB[i][1]) * t; } return 0; };
  const { cockpit, piv, spin } = zCabin(car, body, inHole, roof);
  cockpit.glassOn(/^mirror$/, [[.78, .88, .11], [.98, 1.02, .25]]);      // the car's own mirror glass

  // ---------- wheels ----------
  for (const [k, x, z, half, dish] of [['LF', .772, FA, .122, .050], ['RF', -.772, FA, .122, .050], ['LB', .762, RA, .136, .078], ['RB', -.762, RA, .136, .078]]) {
    const s = Math.sign(x), p = new THREE.Group(), lean = new THREE.Group(), sp = new THREE.Group(), w = goldWheel(half, dish, M), B = new Trim(); p.position.set(x, R, z); lean.rotation.z = s * .035; p.add(lean); lean.add(sp); if (s < 0) w.rotation.y = Math.PI; sp.add(w);
    const F = half - dish - .085; B.add('disc', new THREE.LatheGeometry([[.09, .012], [.180, .012], [.180, -.012], [.09, -.012]].map(q => new THREE.Vector2(...q)), 56).rotateZ(-Math.PI / 2).translate(F * s, 0, 0), 1); B.add('caliper', new THREE.TorusGeometry(.158, .030, 10, 18, 1.05).rotateZ(z > 0 ? 2.6 : -.5).rotateY(Math.PI / 2).scale(1.35, 1, 1).translate((F + .004) * s, 0, 0), 1); B.build(M, lean);
    car.add(p); wheels[k] = { piv: p, spin: sp, r: R };
  }
  for (const z of [FA, RA]) for (const s of [1, -1]) { const g = new THREE.CircleGeometry(.36, 40).rotateY(s * Math.PI / 2).translate(s * .56, R, z), m = new THREE.Mesh(g, M.matt); m.name = 'matt'; body.add(m); }
  const plate = makePlate(.36, .079); plate.position.set(0, .622, -2.174); plate.rotation.y = Math.PI; body.add(plate);

  // ---------- underglow: a pool of light on the road round the sills ----------
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 6.2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { uScan: U.uScan }, vertexShader: 'varying vec2 p; void main(){ p=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'precision highp float; varying vec2 p; uniform vec2 uScan; void main(){ if(uScan.y>.5&&p.y>uScan.x) discard; vec2 q=abs(p)-vec2(.28,1.45); float d=length(max(q,0.)); float g=exp(-pow(max(0.,d-.30)*2.6,1.35))*smoothstep(1.,.6,max(abs(p.x)/1.8,abs(p.y)/3.1)); vec2 a=abs(p)-vec2(.78,1.30); a=max(abs(a)-vec2(.09,.10),0.); g*=1.-.92*exp(-dot(a,a)*90.); gl_FragColor=vec4(mix(vec3(.10,.16,1.15),vec3(.42,.08,1.05),smoothstep(-1.6,1.6,p.y))*g*.34,0.); }',
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor })); pool.position.y = .012; pool.name = 'pool'; car.add(pool);

  const g = new THREE.Group(); car.rotation.y = Math.PI; g.add(car);
  const out = { group: g, cockpit, steer: { piv, spin, tilt: .32 }, panes: [M.glass], car, body, wheels, brake, run, lamp, plate, paint: new THREE.Color(), bounds: new THREE.Box3().setFromObject(body), eye: { x: .34, y: 1.02, z: -.360, yaw: .008, pitch: -.135 }, flame: [.31, .266, 2.20], flame2: [-.31, .266, 2.20], livery: tex, repaint(hex) { if (hex === out.hex) return; out.hex = hex; art(cv, hex); tex.needsUpdate = true; } };
  out.repaint('#2f8f33'); return out;
}
