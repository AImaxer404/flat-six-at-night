// Snow Pass: ploughed snow walls, a moonlit valley of white peaks, a lodge village, a floodlit piste with a chairlift, a snow gallery, a frozen waterfall, a snowplough.
// The first part holds the tools it shares with the Torii Forest next door (land_shrine.js).
import * as THREE from 'three';
import { U, COMMON, LIGHT, PROP_VERT } from './shaders.js';

// ---------- shared tools ----------
const PM = new Uint8Array(512), RV = new Float32Array(256); { let q = 90210; const r = () => (q = q * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 256; i++) { PM[i] = i; RV[i] = r(); } for (let i = 255; i > 0; i--) { const j = r() * (i + 1) | 0, t = PM[i]; PM[i] = PM[j]; PM[j] = t; } PM.copyWithin(256, 0, 256); }
export const n2 = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u *= u * (3 - 2 * u); v *= v * (3 - 2 * v); const a = PM[i & 255], b = PM[(i + 1) & 255], c = j & 255, e = (j + 1) & 255; const p = RV[PM[a + c]], q = RV[PM[b + c]], r = RV[PM[a + e]], s = RV[PM[b + e]]; return p + (q - p) * u + (r - p + (p - q - r + s) * u) * v; };
export const sm = (a, b, x) => { x = (x - a) / (b - a); x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t;
export const verge = (d, sd) => sd < 0 ? -8.62 - d : 25.2 + d;     // d metres beyond the edge of the free ground
export const border = d => .5 * sm(0, 1.5, d) + 9 * Math.pow(Math.max(0, d - 6) / 60, 1.4) * (1 - .5 * sm(60, 400, d));   // the same low hills on both sides where the two places meet
const VARY = 'varying vec3 vR,vN,vW;', BLEND = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, transparent: true, depthWrite: false };

// The land beside the road, baked once: H(d, s, side) = height, lights = [x, y, s, r, g, b] shining on it. sets = [distances from the road, step along it, how far the first column is sunk]
export function terrain(k, H, lights, frag, sets) {
  const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...U }, vertexShader: `${COMMON} attribute vec3 glow; ${VARY} varying vec3 vG;
    void main(){ vec3 p=position; float d=mod(p.z-uS+900.,CYC)-900.; p.y=min(p.y,34.)+max(p.y-34.,0.)*smoothstep(1500.,850.,d); vR=vec3(p.x,p.y,d); vN=normal; vG=glow; vW=vec3(p.x+bend(d),p.y,-d); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`, fragmentShader: `${COMMON}${LIGHT}${VARY} varying vec3 vG; ${frag}` });   // high ground rises over the last 600 m instead of popping up
  for (const [cols, step, sink] of sets) for (let s0 = k.a; s0 < k.b; s0 += 750) {
    const s1 = Math.min(k.b, s0 + 750), n = Math.round((s1 - s0) / step), ds = (s1 - s0) / n, C = cols.length, P = new Float32Array((n + 1) * C * 6), N = new Float32Array(P.length), G = new Float32Array(P.length), I = new Uint32Array(n * (C - 1) * 12), ls = lights.filter(l => l[2] > s0 - 60 && l[2] < s1 + 60); let o = 0, q = 0;
    for (const sd of [-1, 1]) {
      const h = new Float32Array((n + 3) * C), at = o / 3; for (let i = 0; i < n + 3; i++) for (let c = 0; c < C; c++) h[i * C + c] = H(cols[c], s0 + (i - 1) * ds, sd) - (c ? 0 : sink);
      for (let i = 0; i <= n; i++) { const near = ls.filter(l => Math.abs(l[2] - s0 - i * ds) < (l[6] || 60)); for (let c = 0; c < C; c++, o += 3) {
        const j = (i + 1) * C + c, a = Math.max(0, c - 1), b = Math.min(C - 1, c + 1), nx = -(h[j - c + b] - h[j - c + a]) / (cols[b] - cols[a]) * sd, nz = -(h[j + C] - h[j - C]) / (2 * ds), l = 1 / Math.hypot(nx, 1, nz), x = verge(cols[c], sd), y = h[j], s = s0 + i * ds;
        P[o] = x; P[o + 1] = y; P[o + 2] = s; N[o] = nx * l; N[o + 1] = l; N[o + 2] = nz * l;
        for (const [lx, ly, lz, r, g, bl, R = 60] of near) { const X = lx - x, Y = ly - y, Z = lz - s, d2 = X * X + Y * Y + Z * Z; if (d2 > R * R) continue; const e = (Math.max(0, (N[o] * X + l * Y + N[o + 2] * Z) / Math.sqrt(d2)) * .8 + .2) / (d2 + 6) * (1 - d2 / (R * R)); G[o] += r * e; G[o + 1] += g * e; G[o + 2] += bl * e; } } }
      for (let i = 0; i < n; i++) for (let c = 0; c < C - 1; c++) { const v = at + i * C + c; I[q++] = v; I[q++] = v + 1; I[q++] = v + C; I[q++] = v + 1; I[q++] = v + C + 1; I[q++] = v + C; } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('glow', new THREE.BufferAttribute(G, 3)); g.setIndex(new THREE.BufferAttribute(I, 1));
    const M = new THREE.Mesh(g, m); M.frustumCulled = false; k.scene.add(M); k.chunks.push({ m: M, a: s0, b: s1, ext: 0 }); }
}

// Things lit by lamps at their feet: vals = [strength, height where it starts to fade, how fast]. ink = a texture written in black on parts with emis < 0
export const uplit = (up, ink) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...U, uUp: { value: new THREE.Vector3(...up) }, tInk: { value: ink || null } }, vertexShader: PROP_VERT, fragmentShader: `${COMMON}${LIGHT}${VARY} varying vec3 vC,vI,vL; varying float vE; varying vec2 vUv; uniform vec3 uUp; uniform sampler2D tInk;
  void main(){ float dist=length(vW-cameraPosition); vec3 N=normalize(vN), c; vec3 vv=cameraPosition-vW; if(dot(N,vec3(vv.xy,-vv.z))<0.) N=-N; if(vE>=.5) c=vC*vE; else {
    float s=vR.z+uS, ny=1.-abs(N.y), near=smoothstep(70.,15.,dist), g=mix(1.,.62+.45*vn(vec2(vL.x+vL.z,vL.y*.35)*9.)+.35*vn(vL.xz*2.+vL.y),near);
    if(vC.r>vC.b*1.7&&vC.r<.4) g*=1.-.45*near*smoothstep(.40,.48,abs(fract(vL.y*3.1)-.5))*ny;                       // boards and logs
    vec3 li=lamps(vR,N,.2)+ambient(N,s)+extras(vR,N)+uUp*(vI.x*exp(-max(vL.y-vI.y,0.)*vI.z)*(.07+1.1*max(-N.y,0.)+ny*(.12+.70*max(dot(N,vec3(vR.x>0.?-.62:.62,0.,-.78)),0.)))+max(vE,0.)); c=vC*g*li;
    ${ink ? 'if(vE<-.05) c*=1.-.93*texture2D(tInk,vec2((vUv.x+floor(-vE*10.-.5))*.25,vUv.y)).r;' : ''} }
  gl_FragColor=vec4(fogged(c,vR,dist),1.); }` });

// Conifers: a trunk and overlapping skirts of hanging branches cut out of a texture
export function boughs(rnd, snow, hue) {
  const W = 1024, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.lineCap = 'round';
  const line = (a, b, p, q, w, col) => { x.strokeStyle = col; x.lineWidth = w; for (const o of [-W, 0, W]) { if (Math.max(a, p) + o < -20 || Math.min(a, p) + o > W + 20) continue; x.beginPath(); x.moveTo(a + o, b); x.lineTo(p + o, q); x.stroke(); } };
  for (let i = 0; i < 84; i++) { const X = rnd() * W, y0 = i / 84 * H * .52 - 24, L = H * (.36 + rnd() * .16), sway = (rnd() - .5) * 70, dk = (snow ? 15 : 17) + i / 84 * 10;
    const at = t => [X + sway * t * t, y0 + L * t], tw = []; for (let j = 0; j < 17; j++) { const t = .06 + j / 17 * .92, [px, py] = at(t), l = 74 * Math.pow(1 - t, .7) * (.7 + rnd() * .5) + 12, sd = j % 2 ? 1 : -1, qx = px + sd * l * .78, qy = py + l * (.42 + rnd() * .3); tw.push([px, py, qx, qy]);
      for (let n = 0; n < 6; n++) { const u = (n + .5) / 6, nx = px + (qx - px) * u, ny = py + (qy - py) * u; for (const s2 of [-1, 1]) line(nx, ny, nx + sd * 7 + s2 * 5, ny + 11 + rnd() * 8, 4.2, `hsl(${hue + rnd() * 14} 30% ${dk + rnd() * 6}%)`); } line(px, py, qx, qy, 4.5, `hsl(${hue - 60} 25% 8%)`); }
    if (snow) { for (const [px, py, qx, qy] of tw) { if (rnd() < .07) continue; const e = .66 + rnd() * .36, mx = px + (qx - px) * e, my = py + (qy - py) * e; line(px, py + 4, mx, my + 4, 21, '#8497b2'); line(px, py - 1, mx, my - 1, 17, '#bccbe0'); line(px, py - 5, px + (mx - px) * .8, py - 5 + (my - py) * .8, 9, '#eef4ff'); } } else for (const [px, py, qx, qy] of tw) line(px, py - 1, qx, qy - 1, 3, `hsl(${hue - 8} 34% ${dk + 9}%)`); }
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.premultiplyAlpha = true; t.anisotropy = 4; return t;
}
export const firMat = (tex, up, defines = {}) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, defines, uniforms: { ...U, tF: { value: tex }, uUp: { value: new THREE.Vector3(...up) } },
  vertexShader: `${COMMON}${LIGHT} attribute vec4 iP; attribute vec3 iV, color; attribute float emis; uniform vec3 uUp; ${VARY} varying vec3 vLi; varying vec4 vC; varying vec2 vU;
#ifdef BAMBOO
    const float SEEN=24.;
#else
    const float SEEN=46.;
#endif
    void main(){ if(cameraPosition.y<0.&&abs(iP.x-8.3)>SEEN){ gl_Position=vec4(2.,2.,2.,1.); return; }       // hardly seen in the wet road
      float a=iV.z*6.283, co=cos(a), si=sin(a); mat2 r=mat2(co,si,-si,co); vec3 p=position, n=normal; p.xz=r*p.xz; n.xz=r*n.xz; float y=p.y; p*=vec3(iV.x,iV.x*iV.y,iV.x); p.xz+=sin(uTime*vec2(.9,.7)+iP.z)*p.y*p.y*.00035;
      float d=mod(iP.z-uS+120.,CYC)-120.-p.z; vR=vec3(p.x+iP.x,p.y+iP.y,d); vN=vec3(n.xy,-n.z); vU=uv; vC=vec4(color,emis); vW=vec3(vR.x+bend(d),vR.y,-d); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);
      vec3 N=normalize(vN), v=cameraPosition-vW; if(emis>.5) N=normalize(N+vec3(0.,.25,0.)); vLi=ambient(N,d+uS)*1.25; if(abs(vR.x-8.3)<44.&&d>-25.&&d<300.) vLi+=(lamps(vR,N,.7)*1.15+extras(vR,N)*.8)*smoothstep(300.,220.,d); vLi+=uUp*exp(-p.y*(emis>.5?.060:.125))*exp(-max(abs(vR.x-8.3)-19.,0.)*.055)*(emis>.5?.42:.30+1.35*max(dot(N,vec3(vR.x>0.?-.62:.62,0.,-.78)),0.))
#ifdef SPOTS
        *(.30+1.5*pow(.5+.5*cos((iP.z-p.z)*.5236),3.))
#endif
        ; }`,
  fragmentShader: `${COMMON} uniform sampler2D tF; ${VARY} varying vec3 vLi; varying vec4 vC; varying vec2 vU;
    void main(){ float dist=length(vW-cameraPosition); vec3 al; if(vC.a>.5){ vec4 m=texture2D(tF,vU); if(m.a<mix(.50,.26,smoothstep(20.,120.,dist))) discard; al=m.rgb/max(m.a,.05); al*=al; al*=vC.x; } else {
#ifdef BAMBOO
      float q=abs(fract(vR.y*2.6+vC.r*40.)-.5); al=vC.rgb*(.75+.4*vn(vec2(vR.y*1.3,vC.g*90.)))*(1.+(.5*smoothstep(.40,.47,q)-1.1*smoothstep(.475,.49,q))*smoothstep(45.,12.,dist));
#else
      { float b=vn(vec2(vU.x*46.+vn(vec2(vU.x*9.,vR.y*.7))*.7,vR.y*.30)); al=vC.rgb*(.30+1.25*b*b+.35*vn(vec2(vU.x*110.,vR.y*1.4))); }
#endif
      }
      gl_FragColor=vec4(mix(al*vLi,uLfog.xyz,1.-exp(-dist*(.0016+uLfog.w))),1.); }` });
export function fir(Kit, rnd, tiers, seg, { h = 15, y0 = 1.2, r = 3.3, t = .26, bark = [.075, .055, .045], sides = 7 } = {}) {
  const k = new Kit(); k.add(new THREE.CylinderGeometry(.05, t, h, sides, 1, true).translate(0, h / 2 - .3, 0), bark);
  for (let i = 0; i < tiers; i++) { const f = (i + .35) / tiers, R = r * (.10 + .92 * Math.pow(f, .82)), y = h - (h - y0) * Math.pow(f, 1.06) + R * .42, dr = R * .62 + h * .045, o = k.p.length / 3, u0 = rnd(), rep = Math.max(1, Math.round(R * 1.1)), off = rnd() * 6.283, J = [];
    for (let j = 0; j < seg; j++) J.push([.68 + rnd() * .56, .66 + rnd() * .66]); J.push(J[0]);
    for (let j = 0; j <= seg; j++) { const a = off + j / seg * 6.283, c = Math.cos(a), s = Math.sin(a), [jr, jd] = J[j]; for (const [q, v, b] of [[.04, 1, .34], [.60, .55, .78], [1, 0, 1]]) { k.p.push(c * R * q * jr, y - dr * jd * Math.pow(q, 1.5), s * R * q * jr); k.n.push(c * .72, .62, s * .72); k.u.push(u0 + j / seg * rep * .5, v); k.c.push(b, 0, 0); k.e.push(1); } }
    for (let j = 0; j < seg; j++) for (const q of [0, 1]) { const v = o + j * 3 + q; k.i.push(v, v + 1, v + 3, v + 1, v + 4, v + 3); } }
  return k;
}
export const turn = (k, a, x = 0, z = 0) => { const c = Math.cos(a), s = Math.sin(a); for (const [A, t, u] of [[k.p, x, z], [k.n, 0, 0]]) for (let i = 0; i < A.length; i += 3) { const X = A[i], Z = A[i + 2]; A[i] = X * c + Z * s + t; A[i + 2] = -X * s + Z * c + u; } return k; };   // turn a model about its own axis
// small specks in the air round the car: snow, fireflies. vert sets vec3 q (road space), float sz, vec3 col from the four random numbers r
export function specks(k, n, vert, blend) {
  const a = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) a[i] = k.rnd(); const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('r', new THREE.InstancedBufferAttribute(a, 4));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...(blend ? BLEND : {}), side: THREE.DoubleSide, uniforms: { ...U }, vertexShader: `${COMMON}${LIGHT} attribute vec4 r; varying vec2 vQ; varying vec3 vC; void main(){ vec3 q=vec3(0.), col=vec3(0.); float sz=0., t=uTime; ${vert}
      vQ=position.xy; vC=col; vec4 v=viewMatrix*vec4(q.x+bend(q.z),q.y,-q.z,1.); v.xy+=position.xy*sz*smoothstep(1.2,6.,-v.z); gl_Position=sz<=0.?vec4(2.,2.,2.,1.):projectionMatrix*v; }`,
    fragmentShader: `precision highp float; varying vec2 vQ; varying vec3 vC; void main(){ float d=dot(vQ,vQ); if(d>1.) discard; gl_FragColor=vec4(vC${blend ? '*(1.-d)*(1.-d)' : ''},1.); }` })); m.frustumCulled = false; if (blend) m.renderOrder = 60; k.scene.add(m); k.chunks.push({ m, a: k.a, b: k.b, ext: 0 });
}
// see-through sheets of light: places = [x, y, s, width, height, kind, seed, brightness], frag sets c from uv v, seed sd, kind kd
export function sheets(k, list, vert, frag) {
  const by = new Map(); for (const p of list) { const q = p[2] / 750 | 0; if (!by.has(q)) by.set(q, []); by.get(q).push(p); }
  const mat = new THREE.ShaderMaterial({ ...BLEND, side: THREE.DoubleSide, uniforms: { ...U }, vertexShader: `${COMMON} attribute vec4 iA,iB; ${VARY} varying vec2 v; varying vec4 vB; void main(){ v=uv; vB=iB; vec3 o; ${vert} float d=mod(iA.z-uS+200.,CYC)-200.+o.z; vR=vec3(iA.x+o.x,iA.y+o.y,d); vW=vec3(vR.x+bend(d),vR.y,-d); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
    fragmentShader: `${COMMON}${VARY} varying vec2 v; varying vec4 vB; void main(){ float dist=length(vW-cameraPosition), sd=vB.z; vec3 c=vec3(0.); ${frag} gl_FragColor=vec4(c*vB.w*exp(-dist*.004),0.); }` });
  for (const L of by.values()) { const g = new THREE.InstancedBufferGeometry(), b = new THREE.PlaneGeometry(1, 1, 6, 1); for (const n of ['position', 'uv']) g.setAttribute(n, b.attributes[n]); g.setIndex(b.index); g.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(L.flatMap(p => p.slice(0, 4))), 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(new Float32Array(L.flatMap(p => p.slice(4, 8))), 4));
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 55; k.scene.add(m); const s = L.map(p => p[2]); k.chunks.push({ m, a: Math.min(...s) - 30, b: Math.max(...s) + 30, ext: 0 }); }
}

// ---------- Snow Pass ----------
const CORR = [29330, 29800], VIL = [29980, 30330], PIS = 30800, GAL = [31300, 31500], ICE = 31900, BAY = 32520;
export function build(k) {
  const { a, b, rnd, Kit, add, glow, props, steel, dark, conc, every } = k, inR = (s, [p, q], f) => sm(p - f, p + f, s) * sm(q + f, q - f, s), white = [.74, .80, .90];
  // how the land lies
  const corr = s => inR(s, CORR, 60), vil = s => inR(s, VIL, 50), pist = (d, s) => { const w = 62 + d * .10, c = PIS - 160 + d * .30; return sm(w + 16, w, Math.abs(s - c)) * sm(14, 40, d); }, bay = s => inR(s, [BAY - 26, BAY + 26], 7), end = s => sm(32950, 33560, s);
  const edge = s => 27 - (s - ICE + 30) * .30;                                                     // foot of the cliff with the frozen waterfall: it comes closer as you drive on
  const H = (d, s, sd) => {
    const L = sd < 0, r = s - a, z = sd * 37; let w = .75 + 1.5 * n2(r / 47, z) * (.6 + .8 * n2(r / 190, z + 5)); w = mix(w, 3.5 + .5 * n2(r / 23, z), corr(s)); w = mix(w, .8, L ? Math.max(vil(s), .8 * sm(130, 90, Math.abs(s - PIS + 160))) : vil(s) * .5); w *= 1 - .45 * end(s);
    let dd = d; if (L) { const y = bay(s); if (y > .02) dd = Math.max(0, d - 7.5 * y); }
    let y = w * Math.pow(sm(0, .35 + .32 * w, dd), .6) + (n2(r / 1.9, dd * 1.4 + z) - .5) * .30 * w * sm(.1, .6, dd) + (n2(r / 6.5, dd * .5 + z) - .5) * .5 * sm(.2, 2, dd); y *= 1 - .38 * sm(1.6, 6, dd) * (1 - corr(s) * .6);
    const steep = .55 + .9 * n2(r / 330, z + 9), e = 1 - end(s); let rise = 21 * Math.pow(Math.max(0, d - 6) / 60, 1.3) * steep;
    if (d > 40) { const q = sm(30, 470, d), R1 = 1 - Math.abs(2 * n2(r / 260, d / 210 + z) - 1), R2 = 1 - Math.abs(2 * n2(r / 95 + 7, d / 88 + z) - 1), R3 = 1 - Math.abs(2 * n2(r / 38, d / 40 + z) - 1); rise = mix(rise, 40 + 330 * q * (.20 + .62 * R1 * R1 + .30 * R2 * R1 + .10 * R3), sm(40, 170, d) * .92); }
    rise += (n2(r / 17, d / 15 + z) - .5) * 3.2 * sm(8, 40, d) + (n2(r / 6, d / 6 + z) - .5) * .9 * sm(5, 20, d);
    if (L) { const p = pist(d, s); if (p > 0) rise = mix(rise, 2 + 128 * Math.pow(Math.max(0, d - 10) / 330, .92), p); const v = vil(s); if (v > 0) rise = mix(rise, 1.2 + 5.5 * sm(12, 34, d) + 8 * sm(34, 62, d), v * sm(100, 60, d)); 
      const c = sm(ICE - 60, ICE - 26, s) * sm(ICE + 105, ICE + 60, s); if (c > 0) rise += c * 44 * sm(0, 4.5, d - Math.max(11, edge(s)) + 2 * n2(r / 5, 3)) * sm(260, 60, d); }
    y += rise * e + border(d) * (1 - e) - .5 * sm(0, 1.5, d) * (1 - e);
    if (s > GAL[0] - 48 && s < GAL[1] + 48) { const g = inR(s, GAL, 4), e2 = sm(GAL[0] - 46, GAL[0] - 1, s) * sm(GAL[1] + 46, GAL[1] + 1, s); y = L ? mix(mix(y, Math.max(y, 10.4 + (d - .7) * .55), e2 * sm(1.5, 9 - 5 * e2, d)), d < .7 ? 0 : 10.4 + (d - .7) * .55 + (n2(r / 5, d / 4) - .5) * .8 * sm(1, 3, d), g) : y * (1 - .5 * g * sm(3, 0, d)); }
    return y; };
  const at = (x, s) => { const L = x < 8; return H(L ? -8.62 - x : x - 25.2, s, L ? -1 : 1); };
  // lamps that light the snow around them (baked into the land)
  const lit = [], lamp = (x, y, s, r, g, bl, size, pow = 60) => { lit.push([x, y, s, r * pow, g * pow, bl * pow]); if (size) glow(x, y, s, r, g, bl, size); };

  // ---------- lodge village ----------
  let ws = 1, lite = false; const wr = () => (ws = (ws * 16807) % 2147483647) / 2147483647;                         // the plain version for far away has the same windows lit
  const wood = [.20, .105, .050], wood2 = [.13, .070, .036], win = (q, W, Y, w, h, z, dir = 0) => { const e = 1.1 + wr() * 1.6, c = wr() < .8 ? [1, .56, .22] : [1, .74, .42]; const B = (x, y, a, b2, t, col, em) => dir ? q.box(z + t, Y + y, W + x, .06, b2, a, col, em) : q.box(W + x, Y + y, z + t, a, b2, .06, col, em);
    B(0, 0, w + .24, h + .24, 0, wood2); B(0, 0, w, h, .03, c, wr() < .16 ? .5 : e); if (wr() < .6 && !lite) for (const s of [-1, 1]) B(s * w * .39, 0, w * .2, h, .04, [.9, .42, .16], e * .55); if (lite) return; B(0, 0, .07, h, .06, wood2); B(0, h * .1, w, .06, .06, wood2); for (const s of [-1, 1]) B(s * (w * .5 + .32), 0, .42, h + .1, .02, [.16, .045, .025]); };
  const lodge = (W, D, fl, bays, li) => { ws = W * 977 | 0; lite = li; const q = new Kit(), h = .9 + fl * 2.8, rh = W * .34, z = D / 2, x = W / 2, ov = 1.3, sl = Math.atan2(rh, x), ln = Math.hypot(x + ov, rh + ov * rh / x);
    q.box(0, .1, 0, W + .3, 2, D + .3, [.26, .25, .24]).box(0, h / 2 + .4, 0, W, h - .8, D, wood); for (const e of [z, -z]) { const o = q.p.length / 3; for (const [px, py] of [[-x, h], [x, h], [0, h + rh]]) { q.p.push(px, py, e); q.n.push(0, 0, Math.sign(e)); q.c.push(...wood); q.e.push(0); q.u.push(0, 0); } q.i.push(o, o + 1, o + 2); }
    for (const s of [-1, 1]) { const f = (t, y, col, l, d, em = 0) => { const g = new THREE.BoxGeometry(l, t, d); g.rotateZ(-s * sl); g.translate(s * (x + ov) / 2, h + rh - (rh + ov * rh / x) / 2 + y, 0); q.add(g, col, em); }; f(.24, .12, wood2, ln, D + 2.8); f(.62, .62, white, ln + .1, D + 3.0); f(.34, 1.0, white, ln * .9, D + 2.3);
      if (!lite) for (let i = 0; i <= D * 1.5; i++) q.bar([s * (x + ov), h - ov * rh / x + .1, -z - 1.2 + i / 1.5], [s * (x + ov), h - ov * rh / x - .15 - rnd() * .7, -z - 1.2 + i / 1.5], .06, [.6, .8, 1], .30); }
    for (let i = 0; i < W * 1.7; i++) { const t = (i + .5) / (W * 1.7) * 2 - 1, X = t * (x + ov); q.box(X, h + rh - Math.abs(X) * rh / x - .10, z + 1.36, .09, .09, .09, [1, .66, .30], 5); }                          // string of bulbs along the gable
    for (let f = 0; f < fl; f++) { const Y = 2.0 + f * 2.8, n = bays; for (let i = 0; i < n; i++) win(q, (i + .5) / n * W - x, Y, W / n * .52, f ? 1.35 : 1.6, z + .02); for (let i = 0; i < 3; i++) win(q, (i + .5) / 3 * D - z, Y, 1.25, 1.25, x + .02, 1);
      if (f) { q.box(0, Y - 1.25, z + .75, W + .4, .14, 1.5, wood2).box(0, Y - .22, z + 1.44, W + .4, .10, .1, wood2).box(0, Y - .08, z + 1.44, W + .4, .16, .22, white); if (!lite) for (let i = 0; i <= W * 1.6; i++) q.box(-x + i / 1.6, Y - .72, z + 1.44, .1, .95, .05, wood); } }
    win(q, 0, h + rh * .38, 1.3, 1.1, z + .02); return q.box(x * .45, h + rh + .2, -z * .3, .9, 2.4, .9, [.24, .23, .22]).box(x * .45, h + rh + 1.55, -z * .3, 1.2, .36, 1.2, white); };
  const warm = uplit([1, .50, .19]), V = [[-24, 30012, 0], [-41, 30040, 2], [-22, 30058, 1], [-58, 30086, 0], [-23.5, 30100, 2], [-40, 30128, 3], [-24, 30178, 0], [-60, 30176, 1], [-42, 30205, 2], [-23, 30222, 1], [-57, 30250, 0], [-25, 30276, 2], [-40, 30300, 1], [40, 30040, -1], [43, 30090, -2], [39.5, 30150, -1], [45, 30215, -2]];
  const kinds = [[8.5, 9.5, 2, 3], [10.5, 11, 2, 4], [8, 9, 1, 3], [19, 13, 4, 8]].map(v => [turn(lodge(...v, false), .62), turn(lodge(...v, true), .62)]); [0, 1, 2, 3].forEach(i => { const P = V.filter(v => (v[2] < 0 ? -v[2] - 1 : v[2]) === i).map(([x, s]) => [x, at(x, s) - .5, s, x < 8 ? 1 : -1]); add(kinds[i][0].row([kinds[i][1]], warm, P, P.map(() => [.42, 2, .16]), { main: [130], refl: [0] })); });
  for (const [x, s] of V) { const o = x < 8 ? 6 : -6, y = at(x, s); lamp(x + o, y + 2.6, s - 6, 1.5, .72, .24, 5, 26); lamp(x + o * .2, y + 3, s - 9, 1.2, .55, .18, 0, 20); }
  { const q = new Kit().cyl(0, 1.5, 0, .05, .04, 3, dark).box(0, 3.1, 0, .30, .42, .30, [1, .62, .26], 6).box(0, 3.4, 0, .42, .2, .42, white), P = []; for (let s = 29975; s < 30335; s += 15) for (const x of [-11.6, 27.9]) { P.push([x, at(x, s) - .1, s, 1]); lamp(x, at(x, s) + 3.1, s, 1.1, .56, .19, 2.8, 9); } add(q.inst(P, props)); }   // little lanterns along the village street

  // ---------- floodlit piste and the chairlift over the road ----------
  { const P = [], q = new Kit().cyl(0, 8, 0, .16, .10, 16, steel).box(0, 16, .1, 2.6, .9, .3, dark).box(-.7, 16, .28, 1, .62, .05, [.92, .97, 1], 16).box(.7, 16, .28, 1, .62, .05, [.92, .97, 1], 16); for (let d = 34; d < 330; d += 54) for (const e of [-1, 1]) { const x = -8.62 - d, s = PIS - 160 + d * .30 + e * (62 + d * .10), y = at(x, s); P.push([x, y - .3, s, 1]); glow(x, y + 16, s - .4, 1.2, 1.35, 1.6, 6); } add(q.inst(P, props));
    const T = PIS + 4, Z = 0, c = new Kit(), pts = [[-300, 0], [-205, 0], [-120, 0], [-62, 0], [-17, 17], [36, 15.5], [58, 6]].map(([x, h]) => [x, h ? h : at(x, T) + 11.5]);
    for (const e of [-2.4, 2.4]) { for (let i = 0; i < pts.length - 1; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], n = 7, g = t => y0 + (y1 - y0) * t - 4 * Math.min(2.2, (x1 - x0) * .02) * t * (1 - t); for (let j = 0; j < n; j++) c.bar([x0 + (x1 - x0) * j / n, g(j / n), e], [x0 + (x1 - x0) * (j + 1) / n, g((j + 1) / n), e], .06, [.5, .55, .62], .3);
        for (let x = Math.ceil((x0 + (e > 0 ? 6 : 0)) / 12) * 12 - (e > 0 ? 6 : 0); x < x1; x += 12) { const y = g((x - x0) / (x1 - x0)); if (y - at(x, T) < 4) continue; c.bar([x, y, e], [x, y - 2, e], .05, steel).box(x, y - 2.5, e, 1.1, .1, 1.9, dark).box(x - .5, y - 2.0, e, .08, 1, 1.9, [.62, .05, .03], .22).box(x, y - .15, e, .22, .16, .22, [1, .82, .5], 5); } }          // chairs, each with a small lamp on its hanger
      }
    for (let i = 1; i < 6; i++) { const [x, y] = pts[i], g0 = i === 4 || i === 5 ? at(x, T) : at(x, T); c.cyl(x, (y + g0) / 2, 0, .34, .24, y - g0 + 1.2, [.42, .45, .48]).box(x, y + .35, 0, .5, .4, 6.2, [.42, .45, .48]).box(x, y + .62, 0, .6, .2, 6.3, white); for (const e of [-2.4, 2.4]) c.box(x, y + .1, e, 2.4, .3, .3, dark).box(x + .4, y + .75, e * 1.2, .14, .14, .14, [1, .12, .06], 6); }
    const st = at(56, T) - .4; c.box(58, st + 2.6, 0, 13, 5.2, 11, wood2).box(51.4, st + 3.0, 0, .1, 2.6, 9, [1, .68, .34], 2.2).box(58, st + 3, 5.55, 11, 2.2, .1, [1, .68, .34], 1.8).box(58, st + 5.6, 0, 16, .5, 14, dark).box(58, st + 6.2, 0, 15.6, .8, 13.6, white); for (let i = -2; i < 3; i++) c.box(51.3, st + 3, i * 2, .16, 2.8, .16, wood2).box(58 + i * 2.2, st + 3, 5.62, .16, 2.4, .16, wood2); lamp(49, st + 4, T, 1.6, .9, .4, 5, 60);
    add(c.inst([[0, 0, T, 1]], props));
    const sl = [[], []]; for (let i = 0; i < 34; i++) { const d = 22 + i * 8.5, w = i % 2 ? 1 : -1, s = PIS - 160 + d * .3 + w * 13 + 16 * Math.sin(i * .5), X = verge(d, -1); sl[i >> 1 & 1].push([X, at(X, s) - .1, s, 1]); } sl.forEach((P, i) => { const col = i ? [.05, .20, .75] : [.85, .06, .03], g = new Kit(); for (const z of [-.6, .6]) g.box(0, .9, z, .07, 1.8, .07, col, .12); add(g.box(0, 1.3, 0, .05, .7, 1.2, col, .12).inst(P, props)); }); }   // slalom gates

  // ---------- snow gallery: a roof against avalanches, open towards the other carriageway ----------
  { const q = new Kit(), cc = [.40, .41, .42]; q.box(-9.35, 5.4, 0, .7, 10.8, 8, cc).box(-.4, 10.9, 0, 19.4, .5, 8, cc).box(-.4, 11.7, 0, 19.8, 1.2, 8.02, white).box(9.1, 10.6, 0, .5, 1.3, 8, cc).box(-.4, 10.35, 0, 18, .8, .7, cc).box(8.95, 5, 0, .72, 10.2, .72, cc).box(8.95, .5, 0, .9, 1.1, .9, [.55, .40, .05]);
    q.bar([-8.95, 8.6, 0], [-7.2, 10.2, 0], .5, cc).bar([8.7, 8.6, 0], [7.2, 10.2, 0], .5, cc); q.box(-2.4, 9.9, .38, 7.2, .10, .08, [.62, .88, 1], 7).box(-8.96, 1.2, 0, .06, .12, 7.4, [1, .55, .12], 1.6).box(-8.96, 3.4, 2, .05, .5, 1.2, [.10, .75, .34], 1.4);
    const f = new Kit().box(-9.35, 5.4, 0, .7, 10.8, 8, cc).box(-.4, 11.4, 0, 19.6, 1.8, 8, cc).box(8.95, 5, 0, .72, 10.2, .72, cc).box(-2.4, 9.9, .38, 7.2, .14, .08, [.62, .88, 1], 7), P = []; for (let s = GAL[0] + 4; s < GAL[1]; s += 8) { P.push([0, 0, s, 1]); if ((s / 8 | 0) % 2) glow(-2.4, 9.7, s - .3, .30, .45, .56, 3); } const gm = uplit([.55, .80, 1]); add(q.row([f], gm, P, P.map(() => [.10, 99, 0]), { main: [150], refl: [30] }));
    add(new Kit().box(-.4, 11.8, 0, 20.6, 2.4, .8, cc).box(-.4, 13.2, 0, 20.8, .7, 1.4, white).box(-3.6, 11.7, .45, 5.2, 1.0, .06, [.10, .30, .85], .9).inst([[0, 0, GAL[0] - .4, 1], [0, 0, GAL[1] + .4, 1]], props)); }

  // ---------- frozen waterfall ----------
  { const nu = 60, nv = 15, P = [], N = [], I = [], X = [], hgt = 45; for (let i = 0; i <= nu; i++) { const u = i / nu, s = ICE - 36 + u * 58, col = Math.pow(1 - Math.abs(2 * n2(u * 19, 1) - 1), .7), big = n2(u * 6, 4); for (let j = 0; j <= nv; j++) { const v = j / nv, d = Math.max(11, edge(s)) - .4 - (1.0 + 2.6 * col + 2.4 * big) * (1.12 - .55 * v) * sm(0, .14, u) * sm(1, .86, u) - 3.4 * Math.pow(1 - v, 5) + .8 * n2(u * 30, v * 7) + 5 * Math.pow(v, 7) + 2.5 * (sm(.10, 0, u) + sm(.90, 1, u)); P.push(verge(Math.max(1.6, d), -1), v * hgt * (.74 + .26 * n2(u * 8, 9) + .10 * n2(u * 27, 4)) + 1, -(s - ICE)); X.push(col * .6 + .4 * big, v); } }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const q = i * (nv + 1) + j; I.push(q, q + 1, q + nv + 1, q + 1, q + nv + 2, q + nv + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(X, 2)); g.setIndex(I); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...U }, vertexShader: `${COMMON}${VARY} varying vec2 v; void main(){ vec3 p=position; float d=mod(${ICE}.-uS+200.,CYC)-200.-p.z; v=uv; vR=vec3(p.x,p.y,d); vN=vec3(normal.xy,-normal.z); vW=vec3(p.x+bend(d),p.y,-d); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
      fragmentShader: `${COMMON}${LIGHT}${VARY} varying vec2 v; void main(){ float dist=length(vW-cameraPosition), z=vR.z+uS-${ICE}.; vec3 N=normalize(vN), vv=normalize(cameraPosition-vW); if(dot(N,vec3(vv.xy,-vv.z))<0.) N=-N; float f=vn(vec2(z*3.1+vn(vec2(z*.6,vR.y*.12))*2.,vR.y*.10)), g=vn(vec2(z*11.+f*2.,vR.y*.22)), h=vn(vec2(z*27.,vR.y*.55)); N=normalize(N+vec3(0.,0.,(f-.5)*1.5+(g-.5)*1.7));
        float beam=.55+.45*cos(z*.62), up=exp(-vR.y*.050)*(.30+.80*beam); vec3 ice=mix(vec3(.015,.24,.42),vec3(.62,.93,1.),clamp(v.x*.70+f*.45+g*.40-.45,0.,1.)); ice*=.45+.75*g*(.6+.8*h); float side=.35+.65*max(dot(N,normalize(vec3(.75,-.05,-.66))),0.);
        ice*=.62+.55*vn(vec2(z*.42+3.,vR.y*.21)); vec3 c=ice*(up*side*.92*(.40+.9*f)+vec3(.012,.020,.036)+lamps(vR,N,.4)*.8)+vec3(.02,.55,.80)*up*(1.-v.x)*.16; c+=vec3(.8,.95,1.)*pow(max(dot(reflect(-vec3(vv.xy,-vv.z),N),normalize(vec3(.35,-.75,-.5))),0.),18.)*up*1.3*g; gl_FragColor=vec4(fogged(c,vR,dist),1.); }` })); m.frustumCulled = false; k.scene.add(m); k.chunks.push({ m, a: ICE - 40, b: ICE + 40, ext: 0 });
    const q = new Kit().box(0, .3, 0, .9, .6, .5, dark).box(0, .5, -.27, .8, .4, .06, [.55, .95, 1], 14), F = []; for (let i = 0; i < 9; i++) { const s = ICE - 34 + i * 10.5, d = Math.max(8.2, edge(s) - 9.5), x = verge(d, -1); F.push([x, at(x, s) + .1, s, 1]); lamp(x - 2, at(x, s) + 1.4, s, .35, .95, 1.25, 0, 44); glow(x, at(x, s) + .8, s, .35, .85, 1.1, 3); } add(q.inst(F, props)); }

  // ---------- snowplough waiting in a bay, beacons going ----------
  { const or = [.85, .27, .02], q = new Kit(), blk = [.02, .02, .022], tyre = (x, z) => { const g = new THREE.CylinderGeometry(.56, .56, .42, 16); g.rotateZ(Math.PI / 2); q.add(g.translate(x, .56, z), blk); q.box(x, .56, z, .46, .5, .5, [.35, .36, .37]); };
    for (const x of [-1.05, 1.05]) for (const z of [2.3, -1.4, -2.7]) tyre(x, z); q.box(0, 1.0, -.4, 2.3, .35, 8, blk).box(0, 2.15, 2.5, 2.5, 2.1, 2.0, or).box(0, 2.62, 3.36, 2.2, .85, .4, [.04, .06, .08]).box(0, 3.24, 2.45, 2.4, .14, 1.9, or).box(0, 1.35, 3.62, 2.3, .55, .3, blk);
    for (const x of [-.85, .85]) q.box(x, 1.55, 3.80, .42, .22, .06, [1, .93, .78], 9).box(x, 3.5, 2.6, .3, .3, .3, [1, .42, .04], 4); q.box(0, 3.4, 2.6, 1.5, .1, .4, blk); q.box(0, 2.2, -1.6, 2.5, 1.5, 5, [.70, .22, .02]).box(0, 3.05, -1.6, 2.2, .3, 4.6, [.55, .57, .6]); for (let i = 0; i < 6; i++) q.box(1.27, 2.2, -3.8 + i * .9, .08, 1.5, .1, [.5, .16, .02]).box(-1.27, 2.2, -3.8 + i * .9, .08, 1.5, .1, [.5, .16, .02]);
    for (const x of [-1, 1]) q.box(x * 1.28, 1.4, -4.05, .1, .3, .1, [1, .04, .02], 4); for (let i = 0; i < 7; i++) { const t = i / 6, an = t * 1.9 - .95; for (const s of [-1, 1]) { q.bar([s * .05, .25 + t * 1.35, 5.6 - Math.cos(an) * .55], [s * 1.95, .25 + t * 1.55, 4.55 - Math.cos(an) * .55], .26, i % 2 ? [.75, .10, .03] : [.72, .70, .66]); } } q.bar([0, 1, 3.6], [0, .9, 5], .3, blk);   // V-blade in warning stripes
    turn(q, .30); const x = -13.6, y = at(-12.5, BAY) + .05; add(q.inst([[x, y, BAY + 3, 1]], uplit([1, .45, .10]), [[.35, 1, .3]])); for (const e of [-.85, .85]) { glow(x + e + .6, y + 3.5, BAY + .6, 2.4, .85, .08, -7); lamp(x + e + 1, y + 1.55, BAY - .9, 1.1, 1.0, .82, 3, 6); } lit.push([x + 1, y + 5, BAY - 2, 42, 15, 1.2], [x - 1, y + 5, BAY + 9, 26, 9, .8]); }

  // ---------- along the road: striped snow poles with a lit arrow showing where the edge is, the sign at the top of the pass ----------
  { const rd = [.75, .05, .03], q = new Kit(), f = new Kit(); for (let i = 0; i < 9; i++) q.cyl(0, .3 + i * .6, 0, .055, .055, .6, i % 2 ? white : rd, .06); q.bar([0, 5.4, 0], [.95, 5.85, 0], .09, white, .08).box(.95, 5.62, 0, .13, .40, .07, [1, .16, .05], 1.1).box(.95, 5.38, 0, .42, .09, .07, [1, .16, .05], 1.1).box(.95, 5.29, 0, .28, .09, .07, [1, .16, .05], 1.1).box(.95, 5.20, 0, .13, .09, .07, [1, .16, .05], 1.1); f.box(0, 1.35, 0, .11, 2.7, .11, rd, .06).box(0, 4.0, 0, .11, 2.6, .11, white, .06).box(.95, 5.42, 0, .22, .6, .07, [1, .16, .05], .9);
    const P = every(32, 8, s => k.in(s) && s > a + 30 && s < 33420 && (s < GAL[0] - 6 || s > GAL[1] + 6), s => s).flatMap(s => [[-8.75, .1, s, 1], [25.4, .1, s, -1]]); add(q.row([f], props, P, null, { main: [120], refl: [50] }));
    const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#0b3f8c'; x.fillRect(0, 0, 512, 512); x.strokeStyle = x.fillStyle = '#eef4ff'; x.lineWidth = 5; x.strokeRect(9, 9, 238, 110); x.font = '700 34px "Helvetica Neue",Arial,sans-serif'; x.fillText('SNOW PASS', 26, 52, 204); x.font = '600 26px "Hiragino Sans","Helvetica Neue",sans-serif'; x.fillText('雪見峠  1842 m', 26, 96, 204);
    x.fillStyle = '#5a2c12'; x.fillRect(256, 0, 256, 128); x.fillStyle = '#ffe2b0'; x.font = '700 38px Georgia,serif'; x.fillText('NIRMAL', 300, 56); x.font = '600 27px Georgia,serif'; x.fillText('ski lodge village', 280, 98, 208); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const S = [[-11.4, 31130, 0], [-11.6, 29900, 1]], g = new Kit().box(0, 0, 0, 4.4, 2.2, .1, [1, 1, 1]), leg = new Kit().box(-1.7, -2.2, -.12, .16, 4.8, .16, steel).box(1.7, -2.2, -.12, .16, 4.8, .16, steel).box(0, 1.24, 0, 4.7, .3, .4, white); const Q = S.map(([x, s]) => [x, at(x, s) + 3.4, s, 1]); add(g.inst(Q, k.mat({ SIGN: 1 }, { tSign: { value: t } }), S.map(v => [v[2], 0, 0]))); add(leg.inst(Q, props)); }

  // ---------- pines heavy with snow ----------
  { const m = firMat(boughs(rnd, 1, 140), [0, 0, 0]), P = [[], []], v = [[], []], put = (x, s, z) => { const L = x < 8, d = L ? -8.62 - x : x - 25.2; if (L && (pist(d, s) > .02 || d < 90 && vil(s) > .3 && V.some(q => Math.abs(q[1] - s) < 13 && Math.abs(q[0] - x) < 12) || d < 34 && bay(s) > .02 && d < 16 || s > ICE - 48 && s < ICE + 66 && d > edge(s) - 12 && d < 62) || !L && V.some(q => q[0] > 8 && Math.abs(q[1] - s) < 12 && Math.abs(q[0] - x) < 12) || Math.abs(s - PIS - 4) < 6 && d < 330) return; if (d < 14 && s > GAL[0] - 6 && s < GAL[1] + 6) return; const i = rnd() * 2 | 0; P[i].push([x, at(x, s) - .5, s, rnd() < .5 ? -1 : 1]); v[i].push([z, .85 + rnd() * .4, rnd()]); };
    for (const sd of [-1, 1]) { for (let s = a + 22; s < b;) { const g = n2((s - a) / 90, sd * 9); if (g > .30 + .25 * (1 - end(s)) && !(sd < 0 && s > 30400 && s < 30760)) { put(verge(4.2 + rnd() * 5, sd), s, .55 + rnd() * .55); } s += 4.5 + rnd() * 7; } for (let i = 0; i < 1500; i++) { const s = a + 6 + rnd() * (b - a - 8), d = 11 + Math.pow(rnd(), 1.7) * 150; if (sd < 0 && s > 30340 && s < 30600 && d < 60 && rnd() < .85) continue; if (n2((s - a) / 60, d / 40 + sd * 9) > .36 + d * .0011) put(verge(d, sd), s, .7 + rnd() * .75); } }
    [[10, 9], [12, 8]].forEach(([t, g], i) => add(fir(Kit, rnd, t, g, i ? { h: 17, r: 3.0 } : { h: 13, r: 3.5 }).row([fir(Kit, rnd, 6, 6, i ? { h: 17, r: 3.0, sides: 4 } : { h: 13, r: 3.5, sides: 4 }), fir(Kit, rnd, 4, 5, i ? { h: 17, r: 3.0, sides: 3 } : { h: 13, r: 3.5, sides: 3 })], m, P[i], v[i], { main: [75, 260], refl: [0, 45] }))); }

  // ---------- the land itself ----------
  terrain(k, H, lit, `void main(){ float s=vR.z+uS, a=s-${a}., D=length(vW-cameraPosition), x=vR.x, dx=x<8.?-8.62-x:x-25.2, near=smoothstep(60.,8.,D); vec3 N=normalize(vN);
    float n=vn(vec2(a,x)*.23), n1=vn(vec2(a*1.7,x*1.7+vR.y*1.3)), st=1.-N.y; N=normalize(N+vec3(n1-.5,0.,n-.5)*.55);
    float lx=step(x,8.), c0=${PIS}.-160.+dx*.30, w=62.+dx*.10, ps=lx*smoothstep(w+10.,w-2.,abs(s-c0))*smoothstep(16.,40.,dx);                                     // the groomed piste
    float rock=smoothstep(.36,.50,st+(n1-.5)*.26+(n-.5)*.18)*smoothstep(5.,14.,dx)*(1.-ps), end=smoothstep(4100.,4500.,a);
    vec3 al=mix(vec3(.70,.77,.88)*(.80+.28*n1),vec3(.13,.135,.150)*(.35+1.1*n1),rock); al=mix(al,vec3(.030,.040,.014)*(.5+n1),end*smoothstep(.35,.65,n1+(1.-N.y)));
    if(dx<3.&&vR.y<4.6){ float yy=vR.y+n*.25; al*=1.-near*.34*smoothstep(.36,.50,abs(fract(yy*2.3)-.5))-.42*smoothstep(.55,.0,vR.y)*(1.-end); }          // layers in the cut snow, road dirt at its foot
    vec3 li=ambient(N,s)*(1.-.25*rock)+vec3(.050,.066,.104)*pow(max(dot(N,normalize(vec3(-.66,.52,-.22))),0.),1.5)*(.35+.65*smoothstep(10.,120.,dx))*1.7+vec3(.0015,.012,.007)*N.y; if(dx<56.) li+=lamps(vR,N,.35)*1.9*smoothstep(56.,40.,dx)+extras(vR,N)*1.1; li+=vG;
    if(ps>.01){ float q=mod(dx-34.,54.)-27., e=1.-abs(s-c0)/w; li+=ps*vec3(.95,.97,1.)*(.16+.62*exp(-(27.-abs(q))*(27.-abs(q))*.0030-e*e*3.2)); al*=1.-.16*ps*step(.5,fract(s*1.1+dx*.02))*smoothstep(160.,40.,D); }
    vec3 c=al*li; float sp=h21(floor(vec2(a*34.,x*26.+vR.y*30.))); c+=step(.9965,sp)*near*(1.-rock)*li*2.4; gl_FragColor=vec4(mix(c,vec3(.0140,.0225,.0430),1.-exp(-D*mix(.00095,.0024,end))),1.); }`,
    [[[0, .22, .5, .9, 1.5, 2.5, 4, 6.5, 9.5, 13, 17, 22, 28, 34], 3, 0], [[32, 42, 54, 68, 84, 102, 122, 144, 168, 193, 218, 243, 268, 293, 318, 343, 368, 393, 418, 443, 468, 495, 525, 560], 12.5, 1.5]]);
  { const M = new Kit(), cs = [[-.95, .02], [-.7, .42], [-.2, .58], [.35, .50], [.85, .36], [1.15, .02]]; const o = []; for (let j = 0; j <= 4; j++) for (const [x, y] of cs) { M.p.push(8.75 + x, y * (1 + .22 * Math.sin(j * 1.57 + x * 2)), 6 - j * 3); M.n.push(x * .5, .85, .1 * Math.cos(j * 1.57)); M.c.push(...white); M.e.push(0); M.u.push(0, 0); } for (let j = 0; j < 4; j++) for (let i = 0; i < 5; i++) { const v = j * 6 + i; M.i.push(v, v + 1, v + 6, v + 1, v + 7, v + 6); } add(M.inst(every(12, 6, s => k.in(s) && s < b - 120, s => [0, 0, s, 1]), props)); }   // snow lying on the median

  // ---------- falling snow ----------
  specks(k, 1500, `float d=mod(r.x*64.-uS+t*1.5,64.)-3.; q=vec3(-15.+45.*r.z+sin(t*(.6+r.w)+r.x*50.)*.7,mod(r.y*9.-t*(.9+.9*r.w),9.)+.03,d); sz=.012+.020*r.w*r.w; vec3 N=vec3(0.,1.,0.); col=vec3(.85,.92,1.)*(lamps(q,N,.9)*1.5+extras(q,vec3(0.,0.,-1.))*1.1+vec3(.05,.065,.09)); if(inT(uS+d)>.5) sz=0.;`);
}
