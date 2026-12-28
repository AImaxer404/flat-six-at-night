// Cabin kit for the cars modelled in code: upholstery materials with real grain, contact shadows, and the shapes interiors are made of.
// Everything here is written in car space as [x, y, z]: x = left, y = up, z = forward, metres.
import * as THREE from 'three';
import { carMat } from './cars.js';
import { U, CAR_VERT } from './shaders.js';
import { Mesher } from './loft.js';

// ---------- grain: small tiling textures drawn once. rg = slope, b = how much light the hollow keeps ----------
const N = 256, made = {}, rnd = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, y, n) => { const i = Math.floor(x * n), j = Math.floor(y * n), f = x * n - i, g = y * n - j, r = (a, b) => rnd((a + n) % n + n * 3.1, (b + n) % n), u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (r(i, j) * (1 - u) + r(i + 1, j) * u) * (1 - v) + (r(i, j + 1) * (1 - u) + r(i + 1, j + 1) * u) * v; };
const cells = n => (x, y) => { let a = 9, b = 9; const i = Math.floor(x * n), j = Math.floor(y * n); for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const I = (i + p + n) % n, J = (j + q + n) % n, d = Math.hypot(i + p + .15 + .7 * rnd(I, J + 9) - x * n, j + q + .15 + .7 * rnd(I + 31, J) - y * n); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return Math.min(1, (b - a) * 2.6); };
const hide = cells(18), HEIGHT = {
  leather: (x, y) => { const c = hide(x, y); return [c * (2 - c) * .9 + noise(x, y, 64) * .12, .62 + .38 * c]; },
  perf: (x, y) => { const c = hide(x, y), n = 10, row = Math.floor(y * n), d = Math.hypot((x * n + (row % 2) * .5) % 1 - .5, y * n % 1 - .5), h = Math.min(1, Math.max(0, (d - .15) / .10)); return [c * .35 * h + h, (.75 + .25 * c) * (.12 + .88 * h)]; },
  suede: (x, y) => { const a = noise(x, y, 128), b = noise(x, y, 40), c = noise(x, y, 7); return [a * .55 + b * .35, .62 + .22 * c + .10 * b + .12 * a]; },
  weave: (x, y) => { const u = x * 8, v = y * 8, i = Math.floor(u), j = Math.floor(v), up = ((i - j) % 4 + 4) % 4 < 2, a = up ? u - i : v - j, along = up ? v : u, w = Math.sin(a * Math.PI), s = ((along + (up ? i : j)) % 2) / 2; return [Math.pow(w, .6) * .9 + Math.sin(s * Math.PI) * .5, (up ? 1 : .52) * (.45 + .55 * Math.pow(w, .5)) * (.86 + .14 * noise(up ? x * 1 : y, .5, 128))]; },
  brush: (x, y) => { const a = noise(.37, y, 128), b = noise(x, y, 32); return [a * .6, .82 + .14 * a + .04 * b]; },
};
function grain(k) {
  if (made[k]) return made[k]; const f = HEIGHT[k], h = new Float32Array(N * N), d = new Uint8Array(N * N * 4), S = { leather: 5, perf: 5, suede: 1.6, weave: 7, brush: 1.6 }[k];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const [a, b] = f((i + .5) / N, (j + .5) / N), o = j * N + i; h[o] = a; d[o * 4 + 2] = Math.min(255, b * 255); d[o * 4 + 3] = 255; }
  const at = (i, j) => h[((j + N) % N) * N + (i + N) % N], c = v => Math.max(0, Math.min(255, 127.5 - v * S * 127.5 / 2)); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const o = (j * N + i) * 4; d[o] = c(at(i + 1, j) - at(i - 1, j)); d[o + 1] = c(at(i, j + 1) - at(i, j - 1)); }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return made[k] = t;
}

// ---------- contact shadows: the cabin is sampled into a small block of voxels; the shader feels around each point for nearby surfaces ----------
const VO = [-.8, .24, -1.0], VS = [1.6, 1.0, 2.0], VN = [128, 80, 160];
export function occupancy(meshes) {
  const D = new Uint8Array(VN[0] * VN[1] * VN[2]), K = VN.map((n, i) => n / VS[i]);
  for (const m of meshes) { const p = m.geometry.attributes.position.array; for (let t = 0; t < p.length; t += 9) {
    const ax = p[t], ay = p[t + 1], az = p[t + 2], ux = p[t + 3] - ax, uy = p[t + 4] - ay, uz = p[t + 5] - az, vx = p[t + 6] - ax, vy = p[t + 7] - ay, vz = p[t + 8] - az, n = Math.min(160, Math.ceil(Math.max(Math.hypot(ux, uy, uz), Math.hypot(vx, vy, vz)) / .011));
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const a = i / n || 0, b = j / n || 0, x = (ax + ux * a + vx * b - VO[0]) * K[0] | 0, y = (ay + uy * a + vy * b - VO[1]) * K[1] | 0, z = (az + uz * a + vz * b - VO[2]) * K[2] | 0; if (x > 0 && y > 0 && z > 0 && x < VN[0] && y < VN[1] && z < VN[2]) D[(z * VN[1] + y) * VN[0] + x] = 255; } } }
  const t = new THREE.Data3DTexture(D, ...VN); t.format = THREE.RedFormat; t.type = THREE.UnsignedByteType; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}

// ---------- materials ----------
const swap = (s, a, b) => { if (!s.includes(a)) throw new Error('trim: shader text not found: ' + a.slice(0, 40)); return s.replace(a, b); };
// amb: colour of the footwell light. glow: extra GLSL that adds light to q at point vM with normal Nm
export function cabinKit({ amb = [.5, .011, .009], glow = '' }) {
  const occ = { value: null }, uAmb = { value: new THREE.Vector3(...amb) };
  const mat = (color, kind, size, bump, o = {}) => {
    const m = carMat({ color, rough: .6, ...o });
    m.vertexShader = swap(CAR_VERT, 'void main(){', 'varying vec3 vL; varying vec3 vLN; void main(){ vL=position; vLN=normal;');
    let f = m.fragmentShader; f = swap(f, 'vec3(1.,.022,.018)*(r*5.', 'uAmb*(r*5.');
    f = swap(f, 'vec3 cabin(vec3 M', 'uniform vec3 uAmb; uniform sampler2D tGrain; uniform highp sampler3D tOcc; uniform vec4 uGr; uniform mat4 modelMatrix; varying vec3 vL; varying vec3 vLN;\nvec3 cabin(vec3 M');
    f = swap(f, 'vec3 Nm=normalize(mat3(uCarI)*N), Vm=mat3(uCarI)*V; vec3 q=cabin(vM,Nm,vR);', `
    vec3 Ng=mat3(uCarI)*N, al=abs(vLN), T0=vec3(1.,0.,0.), B0=vec3(0.,1.,0.); vec2 gu=vL.xy;
    if(al.y>al.x&&al.y>al.z){ gu=vL.xz; B0=vec3(0.,0.,1.); } else if(al.x>al.z){ gu=vL.zy; T0=vec3(0.,0.,1.); }
    vec4 gt=texture2D(tGrain,gu/uGr.x); vec2 gn=(gt.xy*2.-1.)*uGr.y;
    N=normalize(N+mat3(modelMatrix)*(T0*gn.x+B0*gn.y)); n=vec3(N.xy,-N.z); R=reflect(-v,n); nv=clamp(dot(n,v),0.,1.); b.rgb*=mix(1.,gt.z,uGr.z);
    vec3 Nm=normalize(mat3(uCarI)*N), Vm=mat3(uCarI)*V; vec3 q=cabin(vM,Nm,vR)+vec3(.92,.96,1.)*(.042+.040*Nm.y); ${glow}
    vec3 oq=(vM-vec3(${VO.map(v => v.toFixed(3))}))/vec3(${VS.map(v => v.toFixed(3))}), od=Ng/vec3(${VS.map(v => v.toFixed(3))});
    float oc=.35*textureLod(tOcc,oq+od*.016,0.).r+.8*textureLod(tOcc,oq+od*.036,1.).r+1.5*textureLod(tOcc,oq+od*.075,2.).r+2.2*textureLod(tOcc,oq+od*.15,3.).r;
    q*=exp(-1.35*oc); vec3 rl=reflect(-Vm,Nm);`);
    f = swap(f, 'float g=(.03+.25*fr)*(1.-uRough);', `cc=mix(cc,b.rgb*q*(.30+2.6*smoothstep(-.1,1.1,rl.y*.6-rl.z*.55+.25)),uMetal); cc+=b.rgb*q*uGr.w*pow(1.-nv,2.5);
    { vec3 hl=normalize(vec3(-.10,.80,-.42)); cc+=q*(.02+.35*uMetal)*(1.-uRough)*pow(max(dot(rl,hl),0.),mix(40.,5.,uRough))*2.5; }
    { float sL=vR.z+uS, tnl=inT(sL), gapL=mix(48.,12.,tnl), b0=floor(sL/gapL), hL=mix(9.4,5.95,tnl)-vR.y; vec3 Lc=mix(vec3(1.,.60,.22)*1.5,sodAt(sL)*.55,tnl);   // each lamp overhead runs a streak along rims, bezels and leather
      for(int i=0;i<2;i++){ float lsL=(b0+float(i)+.5)*gapL; if(abs(inT(lsL)-tnl)>.5) continue; for(int k=0;k<2;k++){ vec3 lL=vec3((tnl>.5?(k==0?2.9:-2.9):(k==0?7.:10.4))-vR.x,hL,lsL-uS-vR.z), dL=normalize(lL), cL=vec3(-dL.x,dL.y,dL.z);
        float w=through(vM,cL); if(w>.01) cc+=Lc*w*(uMetal>.5?b.rgb*2.2+.05:vec3(.16))*(1.-uRough*.85)*pow(max(dot(rl,cL),0.),mix(90.,7.,uRough)); } } }
    float g=(.035+.30*fr+.25*uMetal*b.r)*(1.-uRough);`);
    m.fragmentShader = f; Object.assign(m.uniforms, { uAmb, tGrain: { value: grain(kind) }, tOcc: occ, uGr: { value: new THREE.Vector4(size, bump, o.cav ?? 1, o.sheen ?? 0) } }); return m;
  };
  return { mat, occ };
}
// a line or a legend that glows. Lines also light up the garage hologram's edge correctly
const GV = 'varying float z; varying vec2 v; void main(){ z=position.z; v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';
export const glowMat = c => new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color(...c) }, uScan: U.uScan }, vertexShader: GV, fragmentShader: 'uniform vec3 c; uniform vec2 uScan; varying float z; void main(){ if(uScan.y>.5&&z>uScan.x) discard; gl_FragColor=vec4(c,0.); }', side: THREE.DoubleSide });
// backlit print on a panel: draw(x, w, h) paints on black, black stays clear. Faces the local -z side
export function legend(w, h, px, draw, gain = 1) {
  const c = document.createElement('canvas'); c.width = px; c.height = Math.round(px * h / w); const x = c.getContext('2d'); x.textAlign = 'center'; x.textBaseline = 'middle'; draw(x, c.width, c.height);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.ShaderMaterial({ uniforms: { t: { value: t }, g: { value: gain }, uCab: U.uCab }, vertexShader: GV, fragmentShader: 'uniform sampler2D t; uniform float g, uCab; varying vec2 v; varying float z; void main(){ if(uCab<.5) discard; gl_FragColor=vec4(texture2D(t,v).rgb*g,0.); }', transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateY(Math.PI), m);
}
// put the cabin in the car. Small parts live in the driver's-seat group, so the outside views never draw them; nearer things are drawn first
const FINE = new Set(['thread', 'metal', 'satin', 'gloss', 'mark', 'red', 'amber', 'blue']);
export function install(kit, S, glowing, I, L, bodyG, cab) {
  const big = new THREE.Group(), fine = new THREE.Group(), split = k => { const t = new Mesher(); for (const m in I.b) if (FINE.has(m) === k) t.b[m] = I.b[m]; return t; };
  split(false).build(S, big); split(true).build(S, fine); L.build(glowing, fine); for (const o of cab.children) o.renderOrder = -7; for (const o of fine.children) o.renderOrder = -6; for (const o of big.children) o.renderOrder = -5; bodyG.add(big); cab.add(fine);
  kit.occ.value = occupancy([...big.children, ...fine.children].filter(o => !glowing[o.name]));
}
// a tablet home screen for the centre display: warm colour fields and round app tiles
export function homeScreen({ c, x, t }) {
  const W = c.width, H = c.height, blob = (X, Y, R, col) => { const g = x.createRadialGradient(X, Y, R * .72, X, Y, R); g.addColorStop(0, col); g.addColorStop(1, col + '00'); x.fillStyle = g; x.fillRect(0, 0, W, H); };
  x.fillStyle = '#0b2a45'; x.fillRect(0, 0, W, H); blob(W * .10, H * .16, W * .62, '#2f86b8'); blob(W * .98, H * .22, W * .60, '#f0a02c'); blob(W * .92, H * .86, W * .66, '#b3261c'); blob(W * .20, H * .98, W * .52, '#123a63'); blob(W * .62, H * .40, W * .22, '#f6cf6a');
  x.fillStyle = '#ffffff'; x.font = `600 25px ${FONT}`; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText('Nirmal', 20, 27); x.textAlign = 'right'; x.fillText('21°', W - 20, 27);
  const icon = [i => { x.moveTo(-9, -11); x.lineTo(12, 0); x.lineTo(-9, 11); x.closePath(); x.fill(); }, () => { x.arc(0, 0, 11, 0, 7); x.stroke(); x.moveTo(0, -6); x.lineTo(0, 1); x.lineTo(6, 4); x.stroke(); }, () => { for (const [k, h] of [[-9, 8], [-3, 16], [3, 22], [9, 12]]) x.rect(k - 2, -h / 2, 4, h); x.fill(); }, () => { x.moveTo(0, 13); x.lineTo(-9, -2); x.arc(0, -3, 9, Math.PI, 0); x.closePath(); x.fill(); }, () => { x.rect(-12, -8, 24, 16); x.stroke(); x.moveTo(-12, -8); x.lineTo(0, 3); x.lineTo(12, -8); x.stroke(); }, () => { x.arc(-6, 8, 5, 0, 7); x.fill(); x.beginPath(); x.moveTo(-2, 8); x.lineTo(-2, -11); x.lineTo(9, -7); x.stroke(); }, () => { x.arc(0, 0, 6, 0, 7); x.stroke(); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; x.moveTo(Math.cos(a) * 9, Math.sin(a) * 9); x.lineTo(Math.cos(a) * 13, Math.sin(a) * 13); } x.stroke(); }, () => { x.arc(0, -4, 6, 0, 7); x.fill(); x.beginPath(); x.arc(0, 13, 11, Math.PI, 0); x.fill(); }, () => { for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) x.rect(i * 8 - 2.5, j * 8 - 2.5, 5, 5); x.fill(); }], col = ['#e8503a', '#ffffff', '#23a559', '#3b7cf0', '#ffffff', '#f0568c', '#6b7687', '#f59b22', '#2b3442'];
  icon.forEach((f, i) => { const X = W * (.2 + (i % 3) * .3), Y = 100 + (i / 3 | 0) * 92; x.fillStyle = col[i]; x.beginPath(); x.arc(X, Y, 31, 0, 7); x.fill(); x.save(); x.translate(X, Y); x.fillStyle = x.strokeStyle = col[i] === '#ffffff' ? '#2458b8' : '#ffffff'; x.lineWidth = 3; x.lineCap = x.lineJoin = 'round'; x.beginPath(); f(); x.restore(); });
  x.fillStyle = '#00000059'; x.beginPath(); x.roundRect(18, H - 58, W - 36, 42, 21); x.fill(); x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = `600 21px ${FONT}`; x.fillText('Night drive', W / 2, H - 37); t.needsUpdate = true;
}
export const nearest = g => g.traverse(o => { if (o.isMesh && !o.material.transparent) o.renderOrder = -8; });
export const FONT = '"Saira Semi Condensed","DIN Alternate","Arial Narrow",sans-serif';

// ---------- shapes ----------
const V3 = p => new THREE.Vector3(...p);
export function rbox(w, h, d, r = .004, s = 3) {                 // box with rounded edges
  const n = 2 * s + 1, g = new THREE.BoxGeometry(1, 1, 1, n, n, n), P = g.attributes.position, Q = g.attributes.normal, H = [w / 2, h / 2, d / 2], R = Math.min(r, ...H), v = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) { const sg = [], c = [P.getX(i), P.getY(i), P.getZ(i)].map((u, a) => { const k = Math.round((u + .5) * n); sg[a] = k <= s ? -1 : 1; return Math.tan((k <= s ? k / s - 1 : (k - s - 1) / s) * Math.PI / 4); }); v.set(...c).normalize(); Q.setXYZ(i, v.x, v.y, v.z); P.setXYZ(i, sg[0] * (H[0] - R) + v.x * R, sg[1] * (H[1] - R) + v.y * R, sg[2] * (H[2] - R) + v.z * R); }
  g.deleteAttribute('uv'); return g;
}
const bare = g => { g.deleteAttribute('uv'); return g; };
export class Trim extends Mesher {
  sheet(m, nu, nv, f, one) { this.grid(m, nu, nv, (i, j) => { const p = f(i, j); return [p[2], p[0], p[1]]; }, one ? { one: 1 } : {}); }
  // pillow: a sheet that swells by h between its edges. div splits it into flutes across i
  pad(m, nu, nv, f, h, one, div = 1) {
    this.sheet(m, nu, nv, (i, j) => { const e = .004, p = f(i, j), a = f(Math.min(1, i + e), j), b = f(Math.max(0, i - e), j), c = f(i, Math.min(1, j + e)), d = f(i, Math.max(0, j - e)), n = new THREE.Vector3(a[0] - b[0], a[1] - b[1], a[2] - b[2]).cross(new THREE.Vector3(c[0] - d[0], c[1] - d[1], c[2] - d[2])).normalize(), q = t => Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(2 * t - 1), 5))), k = h * q(j) * (div > 1 ? .45 + .55 * q(i * div % 1 || (i ? 1 : 0)) : 1) * (i <= 0 || i >= 1 ? 0 : Math.min(1, q(i) * 1.6)); return [p[0] + n.x * k, p[1] + n.y * k, p[2] + n.z * k]; }, one);
  }
  // round or oval bar along a smooth path: rx across, ry up (numbers or functions of 0..1)
  sweep(m, pts, rx, ry = rx, { one, n = pts.length * 7, k = 16, loop = false, up = [0, 1, 0], flat = 2 } = {}) {
    const C = new THREE.CatmullRomCurve3(pts.map(V3), loop, 'centripetal'), F = (r, t) => typeof r === 'function' ? r(t) : r, S = [], Y = V3(up);
    for (let i = 0; i <= n; i++) { const t = i / n, p = C.getPoint(t), d = C.getTangent(t), a = new THREE.Vector3().crossVectors(Y, d).normalize(), b = new THREE.Vector3().crossVectors(d, a); S.push([p, a, b, t]); }
    const cap = t => loop ? 1 : Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, 1 - Math.min(t, 1 - t) * n / 1.5), 2))), pw = v => Math.sign(v) * Math.pow(Math.abs(v), 2 / flat);
    this.sheet(m, n, k, (i, j) => { const [p, a, b, t] = S[Math.round(i * n)], q = j * Math.PI * 2, c = Math.max(.02, cap(t)), u = pw(Math.cos(q)) * F(rx, t) * c, v = pw(Math.sin(q)) * F(ry, t) * c; return [p.x + a.x * u + b.x * v, p.y + a.y * u + b.y * v, p.z + a.z * u + b.z * v]; }, one);
  }
  tube(m, pts, r = .0016, { one, loop, n = pts.length * 8, k = 6 } = {}) { this.add(m, bare(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(V3), !!loop, 'centripetal'), n, r, k, !!loop)), one); }
  // row of stitches along f(t): each one is a short thread pressed into the seam
  seam(m, f, { len = .0062, gap = .0030, r = .00075, one } = {}) {
    let L = 0, p = f(0); for (let i = 1; i <= 40; i++) { const q = f(i / 40); L += Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]); p = q; }
    const n = Math.max(2, Math.round(L / (len + gap))), g = len / (len + gap), Y = new THREE.Vector3(0, 1, 0); for (let i = 0; i < n; i++) { const a = V3(f(i / n)), b = V3(f((i + g) / n)), d = b.clone().sub(a), l = d.length(); if (l < 1e-5) continue; this.add(m, bare(new THREE.CylinderGeometry(r, r, l, 4, 1, true)).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Y, d.normalize())).translate(...a.add(b).multiplyScalar(.5).toArray()), one); }
  }
  // housing around a live screen or a mirror, taken from where that plane sits. w, h: its visible size
  frame(o, w, h, { b = .007, d = .014, m = 'gloss', rim = 'metal', r = .007, back = .0085 } = {}) {
    o.updateMatrix(); const M = new THREE.Matrix4().compose(o.position, o.quaternion, new THREE.Vector3(1, 1, 1)); this.add(m, rbox(w + b * 2, h + b * 2, d, r).translate(0, 0, -back).applyMatrix4(M), 1);
    if (rim) { const X = w / 2 + b + .0002, Y = h / 2 + b + .0002, q = [], c = r; for (const [sx, sy, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let k = 0; k <= 4; k++) { const a = (a0 + k / 4) * Math.PI / 2; q.push(new THREE.Vector3(sx * (X - c) + Math.cos(a) * c, sy * (Y - c) + Math.sin(a) * c, -back + .001).applyMatrix4(M).toArray()); } this.tube(rim, q, .0011, { one: 1, loop: 1, n: 80 }); }
  }
  // turbine air vent facing direction q (a quaternion that turns +z into the way it blows)
  vent(at, dir, R = .030, { one, lit = 'line', L } = {}) {
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), V3(dir).normalize()), put = (m, g, T = this) => T.add(m, bare(g).applyQuaternion(q).translate(...at), one), lathe = (p, s = 40) => new THREE.LatheGeometry(p.map(v => new THREE.Vector2(...v)), s).rotateX(Math.PI / 2);
    put('metal', lathe([[R * .90, -.004], [R * .93, .003], [R, .0055], [R * 1.09, .0045], [R * 1.13, 0], [R * 1.13, -.006]])); put('gloss', lathe([[R * .92, .002], [R * .90, -.020], [R * .2, -.024], [0, -.024]]));
    for (let k = 0; k < 11; k++) put('satin', new THREE.BoxGeometry(.0022, R * .66, .013).rotateY(.65).translate(0, R * .55, -.007).rotateZ(k / 11 * Math.PI * 2)); put('metal', lathe([[0, .003], [R * .16, .0025], [R * .23, 0], [R * .24, -.010]], 24)); if (L) put(lit, new THREE.TorusGeometry(R * 1.17, .0011, 5, 40).translate(0, 0, -.003), L);
  }
  // aircraft-style toggle standing on a panel; M places the panel, t is its lean
  toggle(M, x, z, t, one) { const put = (m, g) => this.add(m, bare(g).translate(x, 0, z).applyMatrix4(M), one); put('satin', new THREE.CylinderGeometry(.0078, .0088, .0036, 6).translate(0, .0018, 0)); put('metal', new THREE.CylinderGeometry(.0050, .0058, .0040, 18).translate(0, .0050, 0)); put('metal', new THREE.LatheGeometry([[.0016, 0], [.0020, .010], [.0032, .0175], [.0036, .0205], [.0026, .0230], [0, .0238]].map(p => new THREE.Vector2(...p)), 14).rotateX(t).translate(0, .005, 0)); }
  guard(M, x, z, one) { this.add('satin', bare(new THREE.TorusGeometry(.0125, .0015, 7, 20, Math.PI)).rotateY(Math.PI / 2).scale(1, 1.55, 1).translate(x, 0, z).applyMatrix4(M), one); }
  // knurled dial, h tall
  dial(M, x, z, R, h, o = {}) { const put = (m, g) => this.add(m, bare(g).translate(x, 0, z).applyMatrix4(M), o.one), n = o.n || 26; put('satin', new THREE.CylinderGeometry(R * 1.16, R * 1.24, h * .22, 32).translate(0, h * .11, 0)); put(o.m || 'metal', new THREE.CylinderGeometry(R * .93, R * .95, h * .8, 32).translate(0, h * .6, 0)); for (let k = 0; k < n; k++) put(o.m || 'metal', new THREE.BoxGeometry(R * .11, h * .66, R * .11).rotateY(.785).translate(0, h * .56, R * .94).rotateY(k / n * Math.PI * 2)); put(o.top || 'satin', new THREE.LatheGeometry([[R * .92, h], [R * .84, h * 1.06], [R * .74, h * 1.04], [0, h * 1.02]].map(p => new THREE.Vector2(...p)), 32)); put('mark', rbox(R * .12, .0010, R * .55, .0004, 1).translate(0, h * 1.055, R * .42).rotateY(o.a || 0)); }
}
