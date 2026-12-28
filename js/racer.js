// PORSCHE GT3 R: a race car built on the road car's body. Wider arches, a swan-neck wing, splitter, race wheels, a cage, a yoke,
// and a dinosaur painted on it. Coordinates are the car's own: x = left, y = up, z = forward.
import * as THREE from 'three';
import { buildPlayer, carMat } from './cars.js';
import { CAR_VERT } from './shaders.js';
import { Trim, FONT } from './trim.js';
import { gt3rCabin, STRIP } from './cabin_gt3r.js';

const st = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const FRONT = 1.166, REAR = -1.289;          // axles
// how far the bodywork stands out from the road car at (y, z)
const flare = (y, z) => (.030 + .040 * (1 - st(.42, .80, Math.abs(z - FRONT))) + .055 * (1 - st(.45, .95, Math.abs(z - REAR)))) * (1 - st(.62, 1.0, y));

// ---------- livery ----------
// One picture holds five views of the car: left, right, top, and the nose and tail unrolled round their corners, so the mouth runs on without a break
const W = 2048, SC = W / 4.9, H1 = 606, H2 = 878, H3 = 560, H = H1 * 2 + H2 + H3 * 2, AR = 70 * Math.PI / 180, YS = 680;
export const LIV = /* glsl */`
uniform sampler2D tLiv;
vec3 livery(vec3 o, vec3 n){
  const float H=${H}.; vec2 a=vec2(o.z>0.?1.:-1.,0.);
  vec2 s=vec2(n.x>0.?(2.45-o.z)/4.9:(o.z+2.45)/4.9, ((1.35-o.y)*${SC.toFixed(2)}+(n.x>0.?0.:${H1}.))/H);
  vec2 t=vec2((2.45-(o.y<1.04?max(o.z,-1.84):o.z))/4.9, ((1.05+(n.y<0.&&o.y>1.04&&o.z<-1.7?.9:o.x))*${SC.toFixed(2)}+${H1 * 2}.)/H);
  vec2 f=vec2(.5+atan(o.x,o.z-1.)/${(2 * AR).toFixed(5)}, ((.80-o.y)*${YS}.+${H1 * 2 + H2}.)/H);
  vec2 r=vec2(.5-atan(o.x,-1.-o.z)/${(2 * AR).toFixed(5)}, ((.86-o.y)*${YS}.*.93+${H1 * 2 + H2 + H3}.)/H);
  vec2 u; vec4 g;
  if(o.z>1.42&&o.y<.60){ u=f; g=vec4(dFdx(f),dFdy(f)); } else if(o.z<-1.72&&o.y<.84){ u=r; g=vec4(dFdx(r),dFdy(r)); }
  else if(abs(n.y)>.60||(abs(n.z)>abs(n.x)*1.3&&o.y>.6)){ u=t; g=vec4(dFdx(t),dFdy(t)); } else { u=s; g=vec4(dFdx(s),dFdy(s)); }
  g=clamp(g,-.02,.02); return textureGrad(tLiv,vec2(u.x,1.-u.y),g.xy*vec2(1.,-1.),g.zw*vec2(1.,-1.)).rgb;
}`;
function art(c, base) {
  const x = c.getContext('2d'), B = new THREE.Color(base), mixc = (k, d) => '#' + B.clone().lerp(new THREE.Color(d), k).getHexString();
  const lime = B.g > B.r * 1.2 && B.g > .3, low = B.r * .3 + B.g * .6 + B.b * .1 < .05, off = lime ? '#0b3a12' : low ? '#8a9490' : '#' + B.clone().multiplyScalar(.035).getHexString();
  const dark = mixc(low ? .22 : .55, off), deep = lime ? mixc(.80, '#0a2410') : low ? '#23282b' : mixc(.85, off), print = low ? '#dfe5e2' : deep, plate = lime ? mixc(.72, '#0f8f35') : mixc(low ? .12 : .5, off), ink = '#3a1210', gum = '#7a1f1c', ivory = '#fbf9f0', shade = '#d9cfae';
  x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = base; x.fillRect(0, 0, W, H); x.lineJoin = x.lineCap = 'round';
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const view = (y0, h, f) => { x.save(); x.beginPath(); x.rect(0, y0, W, h); x.clip(); x.translate(0, y0); f(); x.restore(); };
  const path = (P, close) => { x.beginPath(); P.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); if (close) x.closePath(); };
  const curve = P => { x.beginPath(); x.moveTo(...P[0]); for (let i = 1; i < P.length - 1; i++) { const a = P[i], b = P[i + 1]; x.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); } x.lineTo(...P[P.length - 1]); };
  const spot = (X, Y, r) => { const q = []; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, k = r * (.8 + rnd() * .4); q.push([X + Math.cos(a) * k * 1.3, Y + Math.sin(a) * k * .9]); } const m = (i, j) => [(q[i % 8][0] + q[j % 8][0]) / 2, (q[i % 8][1] + q[j % 8][1]) / 2]; x.beginPath(); x.moveTo(...m(0, 1)); for (let i = 1; i <= 8; i++) x.quadraticCurveTo(...q[i % 8], ...m(i, i + 1)); x.fillStyle = dark; x.globalAlpha = .8; x.fill(); x.globalAlpha = 1; };
  // a claw or tooth: root at (X, Y), pointing along (dx, dy), w wide at the root
  const fang = (X, Y, dx, dy, w, bend = 0) => { const L = Math.hypot(dx, dy), nx = -dy / L * w / 2, ny = dx / L * w / 2, tx = X + dx + nx * bend, ty = Y + dy + ny * bend, shape = () => { x.beginPath(); x.moveTo(X + nx, Y + ny); x.quadraticCurveTo(X + dx * .55 + nx * .85, Y + dy * .55 + ny * .85, tx, ty); x.quadraticCurveTo(X + dx * .55 - nx * .85, Y + dy * .55 - ny * .85, X - nx, Y - ny); x.closePath(); }; shape(); x.fillStyle = ivory; x.fill(); x.save(); shape(); x.clip(); x.fillStyle = shade; path([[X - nx * 1.1, Y - ny * 1.1], [X - nx * .2, Y - ny * .2], [tx, ty]], 1); x.fill(); x.restore(); shape(); x.strokeStyle = ink; x.lineWidth = Math.max(3, w * .09); x.stroke(); };
  const word = (t, X, Y, px, col, line, wt = 800) => { x.font = `italic ${wt} ${px}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; if (line) { x.strokeStyle = line; x.lineWidth = px * .16; x.strokeText(t, X, Y); } x.fillStyle = col; x.fillText(t, X, Y); };
  const board = (X, Y, s) => { x.fillStyle = deep; x.beginPath(); x.roundRect(X - s * .62, Y - s * .5, s * 1.24, s, s * .10); x.fill(); x.strokeStyle = '#ffffff'; x.lineWidth = s * .035; x.stroke(); word('80', X, Y + s * .04, s * .92, '#ffffff'); };

  // sides
  for (const k of [0, 1]) view(H1 * k, H1, () => {
    const X = z => (k ? z + 2.45 : 2.45 - z) * SC, Y = y => (1.35 - y) * SC, P = (z, y) => [X(z), Y(y)], d = k ? 1 : -1;
    for (const [z, y, r] of [[1.35, .80, 15], [1.10, .83, 11], [.86, .80, 14], [-.66, .83, 13], [-.90, .88, 20], [-1.12, .82, 15], [-1.36, .90, 19], [-1.58, .84, 14], [-1.0, .72, 11], [.62, .74, 10], [-.45, .77, 11], [-1.22, .96, 12], [-.78, .74, 9], [-1.62, .74, 12]]) spot(...P(z, y), r * 1.35);
    // haunch: the outline of a big hind leg round the rear arch
    x.strokeStyle = dark; x.lineWidth = 9; curve([P(-.72, .20), P(-.60, .42), P(-.70, .62), P(-.92, .74), P(-1.10, .80)]); x.stroke();
    board(...P(.17, .52), 118);
    word('NIRMAL', ...P(-.33, .56), 62, print); word('RACING', ...P(-.335, .465), 30, print, null, 700);
    // toes along the sill, in front of the rear wheel and behind the front one
    for (const z0 of [-.62, .52]) for (let i = 0; i < 3; i++) { const [a0, b0] = P(z0 + i * .085 * (z0 < 0 ? 1 : -1), .235), [a1, b1] = P(z0 + i * .085 * (z0 < 0 ? 1 : -1) + .055, .135); fang(a0, b0 - 4, a1 - a0, b1 - b0, 38, .5 * d); }
    x.strokeStyle = ink; x.lineWidth = 5; curve([P(.70, .245), P(0, .235), P(-.72, .245)]); x.stroke();
    // wing end plate
    x.fillStyle = plate; x.fillRect(X(-1.80) - (k ? 300 : 0), Y(1.345), 300, 150); const [ex, ey] = P(-2.13, 1.185); x.strokeStyle = '#fff'; x.lineWidth = 9; x.beginPath(); x.moveTo(ex - 24, ey + 27); x.lineTo(ex - 24, ey - 27); x.lineTo(ex + 24, ey + 27); x.lineTo(ex + 24, ey - 27); x.stroke();
  });

  // top, nose to the left
  view(H1 * 2, H2, () => {
    const P = (z, q) => [(2.45 - z) * SC, (1.05 + q) * SC];
    for (let i = 0; i < 46; i++) { const z = -1.7 + rnd() * 3.3, q = (rnd() * 2 - 1) * .92; if (Math.abs(q) < .17 || (Math.abs(q) < .42 && z > 1.0) || (z > -.35 && z < .1 && Math.abs(q) < .4)) continue; spot(...P(z, q), 9 + rnd() * 13); }
    // ridge of scales down the back
    for (let z = 1.62; z > -1.6; z -= .115) { const w = .040 + .035 * st(1.7, .2, z), a = P(z, -w), b = P(z, w), t = P(z - .105, 0), m = P(z - .02, 0); x.fillStyle = dark; x.beginPath(); x.moveTo(...a); x.quadraticCurveTo(...m, ...b); x.lineTo(...t); x.closePath(); x.fill(); x.strokeStyle = deep; x.lineWidth = 3; x.stroke(); }
    // nostrils and brows
    for (const s of [1, -1]) {
      const [nx, ny] = P(1.915, s * .150); x.save(); x.translate(nx, ny); x.rotate(-s * .55); x.fillStyle = ink; x.beginPath(); x.ellipse(0, 0, 22, 9, 0, 0, 7); x.fill(); x.strokeStyle = dark; x.lineWidth = 8; x.beginPath(); x.ellipse(3, 0, 32, 17, 0, 1.4, 4.9); x.stroke(); x.restore();
      x.strokeStyle = deep; x.lineWidth = 20; curve([P(1.80, s * .47), P(1.64, s * .46), P(1.46, s * .60), P(1.40, s * .80)]); x.stroke(); x.strokeStyle = dark; x.lineWidth = 9; curve([P(1.82, s * .39), P(1.60, s * .37), P(1.36, s * .54)]); x.stroke();
    }
    const [bx, by] = P(1.18, 0); x.save(); x.translate(bx, by); x.rotate(Math.PI / 2); board(0, 0, 120); x.restore(); const [rx, ry] = P(-.35, 0); x.save(); x.translate(rx, ry); x.rotate(-Math.PI / 2); board(0, 0, 150); x.restore();
    x.fillStyle = plate; x.fillRect(P(-1.90, 0)[0], 0, 300, H2); const [wx, wy] = P(-2.10, 0); x.save(); x.translate(wx, wy); x.rotate(-Math.PI / 2); word('NIRMAL', 0, 0, 104, '#ffffff'); x.restore();
  });

  // nose: a is the angle round the front in degrees, + is the car's left
  view(H1 * 2 + H2, H3, () => {
    const P = (a, y) => [W / 2 + a / 70 * W / 2, (.80 - y) * YS], lip = a => .470 + .085 * Math.pow(Math.abs(a) / 60, 2.2), jaw = a => .125 + .40 * Math.pow(Math.abs(a) / 60, 3.4), E = 58, line = (f, o = 0) => { const q = []; for (let a = -E; a <= E; a += 2) q.push(P(a, f(a) + o)); return q; };
    x.strokeStyle = dark; x.lineWidth = 9; curve(line(lip, .052)); x.stroke();
    x.fillStyle = '#170706'; path([...line(lip), ...line(jaw).reverse()], 1); x.fill();
    x.strokeStyle = gum; x.lineWidth = 26; path(line(lip, -.010)); x.stroke(); x.strokeStyle = ink; x.lineWidth = 9; path(line(lip, .010)); x.stroke();
    x.strokeStyle = gum; x.lineWidth = 20; path(line(jaw, .008)); x.stroke();
    // lower teeth stand at the sides only: the middle is the radiator
    for (let a = 30; a < 56; a += 5.4) for (const s of [1, -1]) { const [X, Y] = P(a * s, jaw(a) + .006), g = lip(a) - jaw(a); fang(X, Y, -4 * s, -Math.min(.085, g * .55) * YS, 66 * Math.min(1, g / .15), 0); }
    const n = 19; for (let i = 0; i < n; i++) { const a = -54 + 108 * i / (n - 1), q = Math.abs(a) / 54, [X, Y] = P(a, lip(a) - .002), len = (.112 - .038 * q + (i % 2 ? .014 : 0)) * YS; fang(X, Y, a * .10, Math.min(len, (lip(a) - jaw(a)) * .66 * YS), 94 - 20 * q, 0); }
    // corners of the grin, cheek spots
    for (const [a, y, q] of [[63, .47, 20], [66, .40, 14], [58, .64, 17], [50, .66, 12], [-63, .47, 20], [-66, .40, 14], [-58, .64, 17], [-50, .66, 12]]) spot(...P(a, y), q);
    for (const s of [1, -1]) { x.strokeStyle = ink; x.lineWidth = 11; curve([P(s * 55, .545), P(s * 60, .575), P(s * 63, .560)]); x.stroke(); }
    x.fillStyle = '#0b0c0b'; x.fillRect(0, (.80 - .128) * YS, W, 200);
  });

  // tail
  view(H1 * 2 + H2 + H3, H3, () => {
    const k = YS * .93, P = (a, y) => [W / 2 - a / 70 * W / 2, (.86 - y) * k];
    for (const s of [1, -1]) for (let i = 0; i < 3; i++) { const a = s * (25 + i * 6.5); curve([P(a, .665 - i * .008), P(a - s * 5, .60), P(a - s * 12, .535 + i * .012)]); x.strokeStyle = ink; x.lineWidth = 17; x.stroke(); x.strokeStyle = gum; x.lineWidth = 7; x.stroke(); }
    word('80', ...P(46, .52), 92, '#ffffff', deep); word('N', ...P(-46, .52), 92, '#ffffff', deep);
    for (const [a, y, r] of [[55, .62, 16], [-55, .64, 15], [60, .45, 12], [-61, .43, 13]]) spot(...P(a, y), r);
    x.fillStyle = '#0b0c0b'; { const [l, t] = P(31, .335), [q] = P(-31, .335); x.beginPath(); x.roundRect(l, t, q - l, 420, 46); x.fill(); }
  });
}

// ---------- wheel: five twin spokes, centre lock, slick with a painted band ----------
function raceWheel(R, half, mats, nut) {
  const g = new THREE.Group(), T = new Trim(), lathe = (p, s = 56) => new THREE.LatheGeometry(p.map(([r, x]) => new THREE.Vector2(r, x)), s).rotateZ(-Math.PI / 2), Q = .252, o = half;   // lathe axis turned on to x, + = outside
  T.add('tyre', lathe([[Q, -o + .02], [Q + .02, -o], [R - .05, -o - .004], [R - .012, -o + .02], [R, -o + .05], [R, o - .05], [R - .012, o - .02], [R - .05, o + .004], [Q + .02, o], [Q, o - .02]], 72), 1);
  T.add('rim', lathe([[Q - .012, -o + .03], [Q - .022, -o + .10], [Q - .030, o - .09], [Q - .020, o - .035], [Q - .008, o - .022], [Q + .004, o - .014], [Q + .004, o - .030]]), 1);
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { const a0 = i / 5 * Math.PI * 2, a1 = a0 + s * .20, a = a0 + s * .10, P = [[Math.sin(a) * .050, Math.cos(a) * .050, o - .098], [Math.sin(a1 * .7 + a * .3) * .14, Math.cos(a1 * .7 + a * .3) * .14, o - .078], [Math.sin(a1) * (Q - .020), Math.cos(a1) * (Q - .020), o - .036]].map(([q, y, x]) => [x, y, q]); T.sweep('rim', P, t => .0175 - .003 * t, t => .022 - .004 * t, { one: 1, n: 12, k: 10, up: [1, 0, 0], flat: 3.5 }); }
  T.add('rim', new THREE.CylinderGeometry(.066, .078, .036, 30).rotateZ(-Math.PI / 2).translate(o - .104, 0, 0), 1); T.add(nut, new THREE.CylinderGeometry(.027, .034, .040, 6).rotateZ(-Math.PI / 2).translate(o - .078, 0, 0), 1); T.build(mats, g);
  const n = 72, p = [], u = [], ix = []; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2; for (const [r, v] of [[Q + .030, 0], [R - .030, 1]]) { p.push(o + .0052, Math.cos(a) * r, Math.sin(a) * r); u.push(1 - i / n, v); } if (i < n) { const k = i * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
  const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => i % 3 ? 0 : 1), 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); b.setIndex(ix); g.add(new THREE.Mesh(b, mats.band)); return g;
}
function bandMat() {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 96; const x = c.getContext('2d'); x.fillStyle = '#0b0b0b'; x.fillRect(0, 0, 2048, 96); x.textAlign = 'center'; x.textBaseline = 'middle';
  for (const k of [0, 1]) { const o = k * 1024; x.fillStyle = '#f2c500'; x.fillRect(o + 40, 14, 944, 11); x.fillStyle = '#f4f2ea'; x.font = `italic 800 62px ${FONT}`; x.letterSpacing = '8px'; x.fillText('NIRMAL', o + 330, 62); x.fillStyle = '#f2c500'; x.fillText('RACING', o + 720, 62); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return carMat({ map: t, color: [.75, .75, .75], rough: .8 });
}

export function buildRacer(src) {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const liv = carMat({ color: [.80, .80, .80], rough: .34, metal: 0, coat: .8 }); liv.uniforms.tLiv = { value: tex }; liv.userData.liv = 1;
  liv.vertexShader = CAR_VERT.replace('void main(){', 'varying vec3 vO, vON; void main(){ vO=position; vON=normal;');
  liv.fragmentShader = liv.fragmentShader.replace('void main(){', `varying vec3 vO, vON; ${LIV}\nvoid main(){`).replace('vec4 b=vec4(uColor,uAlpha);', 'vec4 b=vec4(uColor*livery(vO,normalize(vON)),uAlpha);');
  if (!liv.fragmentShader.includes('livery(vO')) throw new Error('racer: shader text not found');

  const car = buildPlayer(src, {
    livery: liv,
    bucket(p, m) {
      if (/gt3rs_(carbon_Wing|left_leg|right_leg)|exhausttip|hoodbadge/i.test(p) || /CSR2_Badge/i.test(p) || STRIP.test(p)) return null;
      if (/carPaint/i.test(m) || (/carbon_roof/i.test(m) && /carbon_(roof|hood)/.test(p)) || (/plastic_mgl_060606FF/.test(m) && /bumper_[FR]|sideskirts/.test(p))) return 'b|livery';
    },
    shape(B) { for (const [k, b] of B) { if (k[0] !== 'b') continue; const P = b.p; for (let i = 0; i < P.length; i += 3) { const a = Math.abs(P[i]); if (a > .56) P[i] += Math.sign(P[i]) * flare(P[i + 1], P[i + 2]) * st(.56, .86, a); } } },
  });
  const { body, wheels } = car;

  // ---------- wheels, moved out under the arches and up into them ----------
  const mats = { tyre: carMat({ color: [.011, .011, .012], rough: .78 }), rim: carMat({ color: [.018, .018, .020], rough: .28, metal: .7, coat: .6 }), red: carMat({ color: [.45, .012, .010], rough: .3, metal: .5 }), blue: carMat({ color: [.012, .06, .42], rough: .3, metal: .5 }), band: bandMat() };
  for (const k in wheels) {
    const w = wheels[k], s = k[0] === 'L' ? 1 : -1, back = k[1] === 'B'; w.piv.position.x += s * (back ? .062 : .048); w.piv.position.y += .034;
    for (const m of [...w.spin.children]) if (!/brake/i.test(m.material.name || '') && m.geometry.boundingBox === null) m.geometry.computeBoundingBox();
    for (const m of [...w.spin.children]) { const b = m.geometry.boundingBox || (m.geometry.computeBoundingBox(), m.geometry.boundingBox), r = (b.max.y - b.min.y) / 2; if (r > .215 || b.max.y < .1) w.spin.remove(m); }
    const n = raceWheel(w.r, back ? .176 : .166, mats, s > 0 ? 'red' : 'blue'); if (s < 0) n.rotation.y = Math.PI; w.spin.add(n);
  }

  // ---------- bodywork ----------
  const M = new Trim(), C = 'carbon', P = 'livery', S = {
    carbon: carMat({ color: [.012, .012, .013], rough: .55, metal: .2, coat: .22 }), floor: carMat({ color: [.012, .012, .013], rough: .93 }), livery: liv, steel: carMat({ color: [.30, .29, .28], rough: .22, metal: 1 }), blued: carMat({ color: [.16, .13, .30], rough: .2, metal: 1 }), soot: carMat({ color: [.004, .004, .004], rough: .9 }), red: carMat({ color: [.55, .012, .010], rough: .45 }), cage: carMat({ color: [.34, .35, .36], rough: .35, metal: .3, coat: .3 }) };
  // flat shape in the x-z plane (pts [x, z]), t thick, bottom at y
  const plan = (m, pts, y, t, one) => { const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b))), { depth: t, bevelEnabled: false, curveSegments: 6 }); g.rotateX(Math.PI / 2).translate(0, y + t, 0); M.add(m, g, one); };
  // flat shape in the z-y plane (pts [z, y]), standing at x, t thick
  const fin = (m, pts, x, t, one) => { const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(-a, b))), { depth: t, bevelEnabled: true, bevelThickness: .003, bevelSize: .003, bevelSegments: 2, curveSegments: 6 }); g.rotateY(Math.PI / 2).translate(x - t / 2, 0, 0); M.add(m, g, one); };
  const half = [...new THREE.SplineCurve([[0, 2.290], [.30, 2.275], [.55, 2.225], [.76, 2.125], [.92, 1.965], [1.005, 1.80], [1.020, 1.60]].map(v => new THREE.Vector2(...v))).getPoints(36).map(v => [v.x, v.y]), [.90, 1.60]]; plan('floor', [...half, ...half.slice(1).reverse().map(([a, b]) => [-a, b])], .088, .014, 1);
  for (const [a, y] of [[1.84, .215], [1.79, .315]]) M.grid(C, 10, 2, (i, j) => { const z = a - i * .25, x = .925 + .055 * i + j * (.075 * (1 - i * .3)); return [z, x, y + i * i * .060 - j * .012]; });
  plan('floor', [[.86, .74], [1.000, .70], [1.030, .50], [1.045, -.70], [1.015, -.80], [.86, -.80]], .082, .014); fin(C, [[-.42, .09], [-.80, .09], [-.80, .185], [-.70, .185]], 1.036, .010);
  // diffuser
  M.grid('floor', 14, 2, (i, j) => [-1.78 - i * .57, (j * 2 - 1) * .70, .085 + .13 * i * i], { one: 1 }); for (const x of [.17, .34, .51, .70]) fin(C, [[-1.90, .085], [-2.33, .095], [-2.365, .215], [-2.10, .16]], x, .007); fin(C, [[-1.80, .09], [-2.31, .105], [-2.355, .235], [-2.12, .22]], .715, .010);
  // wing: one foil from end plate to end plate, held from above
  const foil = t => { const u = t < .5 ? 1 - t * 2 : t * 2 - 1, q = u * u, th = .13 * (1.4845 * Math.sqrt(q) - .63 * q - 1.758 * q * q + 1.4215 * q * q * q - .5075 * q * q * q * q), cam = -.075 * 4 * q * (1 - q); return [q, cam + (t < .5 ? th : -th) * .5 * 1.0]; }, CH = .40, Z0 = -1.935, Y0 = 1.165, TA = .17;
  M.grid(P, 40, 30, (i, j) => { const x = (i * 2 - 1) * .985, [a, b] = foil(1 - j), sw = .035 * Math.pow(Math.abs(x), 3), c = Math.cos(TA), s = Math.sin(TA); return [Z0 - sw - (a * c - b * s) * CH, x, Y0 + (a * s + b * c) * CH]; }, { one: 1 });
  M.bar(C, [Z0 - CH * .985 - .02, .97, Y0 + .078], [Z0 - CH * .985 - .02, -.97, Y0 + .078], .004, .022, 1);
  const ep = (z0, z1, y0, y1, r) => { const q = []; for (const [z, y, a0] of [[z0 - r, y1 - r, 0], [z1 + r, y1 - r, 1], [z1 + r, y0 + r, 2], [z0 - r, y0 + r, 3]]) for (let k = 0; k <= 5; k++) { const a = (a0 + k / 5) * Math.PI / 2; q.push([z + Math.cos(a) * r, y + Math.sin(a) * r]); } return q; }; fin(P, ep(-1.86, -2.40, 1.045, 1.305, .045), .993, .012);
  { const o = [], q = []; const A = [[-1.60, .885], [-1.655, 1.02], [-1.73, 1.16], [-1.86, 1.262], [-2.00, 1.275], [-2.12, 1.222]], D = [[-1.76, .885], [-1.775, 1.00], [-1.825, 1.115], [-1.905, 1.205], [-1.985, 1.222], [-2.07, 1.180]]; const sp = L => new THREE.SplineCurve(L.map(v => new THREE.Vector2(...v))).getPoints(24).map(v => [v.x, v.y]); o.push(...sp(A)); q.push(...sp(D).reverse()); fin(C, [...o, ...q], .345, .012); }
  // two straight pipes, blued by the heat
  for (const s of [1, -1]) { const L = p => new THREE.LatheGeometry(p.map(v => new THREE.Vector2(...v)), 40).rotateX(-Math.PI / 2).translate(s * .078, .292, -2.20); M.add('steel', L([[.050, 0], [.057, .02], [.058, .17], [.060, .176], [.057, .180], [.052, .176], [.051, .06]]), 1); M.add('blued', L([[.0586, .115], [.0606, .1745], [.0600, .1775]]), 1); M.add('soot', L([[0, .05], [.052, .05], [.0512, .150]]), 1); }
  // tow straps, bonnet pins, aerial
  for (const [z, y, x] of [[2.225, .165, .42], [-2.37, .32, -.42]]) M.tube('red', [[x - .016, y + .01, z - Math.sign(z) * .05], [x - .012, y, z + Math.sign(z) * .035], [x + .012, y, z + Math.sign(z) * .035], [x + .016, y + .01, z - Math.sign(z) * .05]], .0055, { one: 1 });
  M.add('carbon', new THREE.CylinderGeometry(.002, .004, .20, 8).rotateX(-.45).translate(.0, 1.33, -.62), 1);
  // sun strip across the top of the windscreen, laid on the glass
  const glass = body.children.filter(o => /glass/i.test(o.name)).map(o => new THREE.Mesh(o.geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))), ray = new THREE.Raycaster(), on = (x, y) => { ray.set(new THREE.Vector3(x, y, 1.2), new THREE.Vector3(0, 0, -1)); const h = ray.intersectObjects(glass, false).find(h => h.point.z < .75); return h ? h.point.z : null; };
  { const n = 40, m = 3, p = [], u = [], ix = []; let ok = true; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const q = i / n * 2 - 1, x = q * (.60 - .03 * j / m), y = 1.092 + .068 * j / m - .035 * q * q, z = on(x, y); if (z === null) { ok = false; } p.push(x, y + .003, (z ?? 0) + .006); u.push(i / n, j / m); if (i < n && j < m) { const k = j * (n + 1) + i; ix.push(k, k + 1, k + n + 1, k + 1, k + n + 2, k + n + 1); } }
    const c = document.createElement('canvas'); c.width = 2048; c.height = 144; const x = c.getContext('2d'); x.fillStyle = '#0d100e'; x.fillRect(0, 0, 2048, 144); x.fillStyle = '#fff'; x.font = `italic 800 112px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.letterSpacing = '26px'; x.fillText('NIRMAL RACING', 1024, 78); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    if (ok) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals(); const b = new THREE.Mesh(g, carMat({ map: t, color: [.7, .7, .7], rough: .35, coat: .6 })); b.name = 'banner'; b.material.side = THREE.FrontSide; body.add(b); } }
  M.build(S, body); for (const o of body.children) if (o.name === 'livery') o.name = 'paint';

  // headlights: a grid of small lamps behind a dark lens, like eyes
  for (const o of body.children) if (/headlight_high|led_lights/.test(o.name)) { const m = carMat({ color: [.012, .012, .014], rough: .15, coat: .5, emis: car.lamp }), f = m.fragmentShader; m.fragmentShader = f.replace('c+=uEmis;', 'vec2 gd=abs(fract(vM.xy/vec2(.024,.021))-.5); c+=uEmis*smoothstep(.36,.26,max(gd.x,gd.y));'); if (m.fragmentShader === f) throw new Error('racer: shader text not found'); o.material = m; }

  // ---------- inside: roll cage, race cockpit ----------
  const T = new Trim(), cage = pts => T.tube('cage', pts, .0195, { k: 12 }), one = pts => T.tube('cage', pts, .0195, { k: 12, one: 1 });
  cage([[.60, .30, -.56], [.62, .70, -.58], [.585, .95, -.60], [.50, 1.105, -.62], [.40, 1.148, -.625]]); one([[.42, 1.146, -.625], [0, 1.160, -.63], [-.42, 1.146, -.625]]); one([[.60, .74, -.58], [-.60, .74, -.58]]); one([[.585, .95, -.60], [0, .55, -.60], [-.60, .32, -.56]]);
  cage([[.52, 1.10, -.62], [.535, 1.118, -.30], [.545, 1.092, .02], [.60, .985, .245], [.665, .845, .50], [.69, .70, .62]]); cage([[.62, .70, -.57], [.655, .52, -.15], [.66, .44, .25], [.66, .40, .55]]); cage([[.62, .40, -.57], [.655, .50, -.15], [.665, .62, .25], [.68, .72, .52]]); T.build(S, body);
  const old = car.steer.piv; body.remove(old); const yk = gt3rCabin(car, { at: [old.position.x, old.position.y + .004, old.position.z - .012], tilt: .30 });

  // the glow in the footwells is green here
  const seen = new Set(); body.traverse(o => { const m = o.material; if (!m?.fragmentShader || seen.has(m)) return; seen.add(m); m.fragmentShader = m.fragmentShader.replace('vec3(1.,.022,.018)*(r*5.', 'vec3(.05,.40,.03)*(r*5.'); });

  Object.assign(car, { steer: { piv: yk.piv, spin: yk.spin, tilt: .30 }, revs: yk.revs, flame: [0, .292, 2.39], livery: tex, repaint(hex) { if (hex === car.hex) return; car.hex = hex; art(cv, hex); tex.needsUpdate = true; yk.tint(hex); } });
  car.cockpit.glassOn(/headlight_1/, [[.80, .83, .10], [1.06, 1.0, .45]]);      // the wider body moved its mirrors
  car.car.position.y = -Math.min(...Object.values(wheels).map(w => w.piv.position.y - w.r)); car.repaint('#b4d84a');
  return car;
}
