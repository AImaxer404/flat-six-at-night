// Driver's-seat view: live screens, ambient light strips, mirrors and the steering wheel pivot.
// Coordinates are the car model's own: x = left, y = up, z = forward.
import * as THREE from 'three';
import { carMat } from './cars.js';
import { curve, slope, inTunnel, AREAS, areaAt, wrap, CYC, U } from './shaders.js';

const F = '"Saira Semi Condensed","DIN Alternate","Arial Narrow",sans-serif';
export function buildCockpit(car, body) {
  const cab = new THREE.Group(); cab.visible = false; body.add(cab);
  const mkScreen = (w, h, gain) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return { c, x: c.getContext('2d'), t, m: lit(t, gain) }; };
  const lit = (t, g) => { const m = carMat({ map: t, rough: .5, side: THREE.DoubleSide }); m.fragmentShader = m.fragmentShader.replace(/void main\(\)\{[\s\S]*$/, 'void main(){ gl_FragColor=vec4(texture2D(tMap,vUv).rgb*uEmis,0.); }'); m.uniforms.uEmis = { value: new THREE.Color(g, g, g) }; return m; };
  // plane whose visible side faces the driver (towards -z)
  const plane = (w, h, x, y, z, tilt, mat, bow = 0) => { const g = new THREE.PlaneGeometry(w, h, bow ? 24 : 1, 1); if (bow) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, bow * Math.pow(p.getX(i) / (w / 2), 2)); } const m = new THREE.Mesh(g, mat); m.rotation.set(-tilt, Math.PI, 0, 'YXZ'); m.position.set(x, y, z); cab.add(m); return m; };

  const cl = mkScreen(1024, 300, .85), nav = mkScreen(640, 256, .62), cli = mkScreen(320, 400, .5);
  const parts = { cluster: plane(.328, .098, .353, .824, .334, .16, cl.m, .014), nav: plane(.300, .117, -.030, .774, .336, .10, nav.m), climate: plane(.118, .146, 0, .606, .222, .95, cli.m) };

  // ambient light strips
  const red = new THREE.ShaderMaterial({ vertexShader: 'void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'void main(){ gl_FragColor=vec4(1.9,.03,.025,0.); }' });
  const line = (pts, r = .0013) => { const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), 40, r, 6), red); cab.add(m); return m; };
  for (const s of [-1, 1]) line([[s * .652, .705, -.42], [s * .650, .700, -.1], [s * .652, .712, .16], [s * .640, .735, .30]]);
  line([[-.60, .700, .300], [-.42, .698, .288], [-.24, .694, .290]]);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.036, .0016, 8, 40).rotateX(Math.PI / 2), red); ring.position.set(-.055, .575, -.02); cab.add(ring);

  // mirrors share one rear-facing render
  const rt = new THREE.WebGLRenderTarget(640, 200, { type: THREE.HalfFloatType, depthBuffer: true, samples: 0 }), rear = new THREE.PerspectiveCamera(20, 3.2, .3, 900);
  const mir = (r, rx, sx, g = .9) => new THREE.ShaderMaterial({ vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `precision highp float; varying vec2 v; uniform sampler2D t; void main(){ vec2 q=abs(v-.5)*2.; float e=smoothstep(1.,.93,pow(q.x,${r}.)+pow(q.y,${r}.)); if(e<.02) discard; vec3 c=texture2D(t,vec2(${rx.toFixed(3)}+(1.-v.x)*${sx.toFixed(3)},v.y)).rgb; gl_FragColor=vec4(min(c,vec3(6.))*vec3(.82,.90,1.)*${g}*e+.0025,0.); }`, uniforms: { t: { value: rt.texture } }, side: THREE.DoubleSide });
  parts.mirror = plane(.268, .060, -.012, 1.095, .184, -.06, mir(6, 0, 1)); parts.mirror.rotation.y = Math.PI - .07;
  // door mirrors: each has its own picture, taken from its glass and turned outwards a little, with a strip of the car's own flank on the inner side
  const doors = [1, -1].map(side => {
    const t = new THREE.WebGLRenderTarget(512, 320, { type: THREE.HalfFloatType, depthBuffer: true, samples: 0 }), e = { value: 1 }, half = { value: new THREE.Vector2(.08, .05) };
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'precision highp float; varying vec2 v; uniform sampler2D t; uniform float e; uniform vec2 h; void main(){ vec2 q=abs(v-.5)*2.; float r=e>0.?pow(pow(q.x,2./e)+pow(q.y,2./e),e*.5):0.; if(r>1.) discard; vec3 c=texture2D(t,vec2(1.-v.x,v.y)).rgb; gl_FragColor=vec4(min(c,vec3(6.))*vec3(.82,.90,1.)*.92*(1.-.55*smoothstep(1.-.006/h.y,1.,r))+.0025,0.); }', uniforms: { t: { value: t.texture }, e, h: half }, side: THREE.DoubleSide }));
    m.visible = false; m.name = 'door-mirror'; cab.add(m); return { side, t, e, half, m, at: null, cam: new THREE.PerspectiveCamera(20, 1.6, .02, 900) };
  }); parts.mL = doors[0].m; parts.mR = doors[1].m;
  const aim = (d, at, w, h) => { d.at = at; d.half.value.set(w / 2, h / 2); d.cam.aspect = w / h; d.cam.fov = 2 * Math.atan(Math.tan(.33) / (w / h)) * 180 / Math.PI; d.cam.updateProjectionMatrix(); d.m.visible = true; };
  // glass in a housing made by doorMirror. The right one is its mirror image
  const glass = ({ at: [x, y, z], yaw, w, h, e, d }) => { for (const D of doors) { const s = D.side; D.e.value = e; D.m.scale.set(w, h, 1); D.m.rotation.set(0, Math.PI + yaw * s, 0); D.m.position.set((x + Math.sin(yaw) * d) * s, y, z + Math.cos(yaw) * d); aim(D, [x * s, y, z], w, h); } };
  // glass of a car that came as a model: the live picture goes on the model's own mirror faces. pick: names of the meshes, box: where to look on the left side
  const glassOn = (pick, [lo, hi]) => {
    body.updateMatrixWorld(true); const inv = body.matrixWorld.clone().invert(), M = new THREE.Matrix4(), v = [0, 1, 2].map(() => new THREE.Vector3()), a = new THREE.Vector3(), b = new THREE.Vector3();
    for (const D of doors) {
      const p = [], N = new THREE.Vector3(); body.traverse(o => { if (!o.isMesh || !pick.test(o.name)) return; const q = o.geometry.attributes.position, ix = o.geometry.index, n = ix ? ix.count : q.count; M.multiplyMatrices(inv, o.matrixWorld);
        for (let i = 0; i < n; i += 3) { v.forEach((t, k) => t.fromBufferAttribute(q, ix ? ix.getX(i + k) : i + k).applyMatrix4(M)); if (!v.every(t => t.x * D.side > lo[0] && t.x * D.side < hi[0] && t.y > lo[1] && t.y < hi[1] && t.z > lo[2] && t.z < hi[2])) continue; b.crossVectors(a.subVectors(v[1], v[0]), b.subVectors(v[2], v[0])); const l = b.length(); if (l < 1e-9 || b.z / l > -.8) continue; N.add(b); for (const t of v) p.push(t.x, t.y, t.z); } });
      if (!p.length) throw new Error('mirror glass not found'); N.normalize(); const X = new THREE.Vector3(0, 1, 0).cross(N).normalize(), Y = new THREE.Vector3().crossVectors(N, X), uv = [], r = [9, -9, 9, -9]; if (X.x < 0) X.negate();
      for (let i = 0; i < p.length; i += 3) { a.set(p[i], p[i + 1], p[i + 2]); const s = a.dot(X), t = a.dot(Y); uv.push(s, t); r[0] = Math.min(r[0], s); r[1] = Math.max(r[1], s); r[2] = Math.min(r[2], t); r[3] = Math.max(r[3], t); }
      const w = r[1] - r[0], h = r[3] - r[2], g = new THREE.BufferGeometry(), mid = N.clone().multiplyScalar(a.dot(N)).addScaledVector(X, (r[0] + r[1]) / 2).addScaledVector(Y, (r[2] + r[3]) / 2); for (let i = 0; i < uv.length; i += 2) { uv[i] = 1 - (uv[i] - r[0]) / w; uv[i + 1] = (uv[i + 1] - r[2]) / h; } for (let i = 0; i < p.length; i += 3) { p[i] += N.x * .0012; p[i + 1] += N.y * .0012; p[i + 2] += N.z * .0012; }
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); D.m.geometry.dispose(); D.m.geometry = g; D.m.position.set(0, 0, 0); D.m.rotation.set(0, 0, 0); D.m.scale.set(1, 1, 1); D.e.value = 0; aim(D, mid.toArray(), w, h);
    }
  };
  // one door mirror: the road behind plus the outside of this car
  const from = new THREE.Vector3(), to = new THREE.Vector3(), own = /paint|livery|glass|gloss/i; let hide = null;
  const door = (r, scene, d) => {
    if (!hide) { const keep = new Set(); body.traverse(o => { if (o.isMesh && own.test(o.name)) for (let p = o; p; p = p.parent) keep.add(p); }); hide = [cab]; body.traverse(o => { if (o !== cab && !keep.has(o) && o.isMesh) hide.push(o); }); for (const o of car.children) if (o !== body) hide.push(o); }
    const was = hide.map(o => o.visible), [x, y, z] = d.at, glassy = []; for (const o of hide) o.visible = false; body.traverse(o => { const a = o.isMesh && o.material.uniforms?.uAlpha; if (a && a.value < .99) { glassy.push([a, a.value]); a.value = .72; } });
    body.localToWorld(from.set(x, y, z - .03)); body.localToWorld(to.set(x + d.side * 20 * Math.tan(.19), y - .9, z - 20)); d.cam.position.copy(from); d.cam.up.set(0, 1, 0); d.cam.lookAt(to); d.cam.updateMatrixWorld(true); const c = U.uCab.value; U.uCab.value = 0; r.setRenderTarget(d.t); r.clear(); r.render(scene, d.cam); U.uCab.value = c; hide.forEach((o, i) => { o.visible = was[i]; }); for (const [a, q] of glassy.reverse()) a.value = q;
  };
  const seen = (d, camera) => { if (!d.at) return false; const w = d.half.value.x * 1.3; for (const s of [-1, 0, 1]) { body.localToWorld(to.set(d.at[0] + s * w, d.at[1], d.at[2])).project(camera); if (to.z < 1 && Math.abs(to.x) < 1.02 && Math.abs(to.y) < 1.1) return true; } return false; };

  // ---------- drawing ----------
  const arc = (x, cx, cy, r, a, b, w, col) => { x.beginPath(); x.arc(cx, cy, r, a, b); x.lineWidth = w; x.strokeStyle = col; x.stroke(); };
  function map(x, w, h, G, cars, scale, ox, oy) {            // heading-up map of the real road ahead
    x.save(); x.beginPath(); x.rect(0, 0, w, h); x.clip(); x.fillStyle = '#070d22'; x.fillRect(0, 0, w, h); const c0 = curve(G.s), m0 = Math.atan(slope(G.s)); x.translate(ox, oy); x.rotate(-m0);
    const P = d => [(curve(G.s + d) - c0) * scale, -d * scale]; x.strokeStyle = '#24407e'; x.lineWidth = 1.6; const st = 90, b = Math.floor(G.s / st) * st - G.s;
    for (let i = -5; i < 16; i++) { const d = b + i * st, [X, Y] = P(d), h1 = Math.abs(Math.sin((G.s + d) * 12.9898) * 43758.5) % 1; x.beginPath(); x.moveTo(X - 900 * scale, Y + (h1 - .5) * 60 * scale); x.lineTo(X + 900 * scale, Y - (h1 - .5) * 60 * scale); x.stroke(); }
    for (const o of [-420, -270, -130, 120, 250, 400]) { x.beginPath(); for (let d = -400; d <= 1300; d += 50) { const [X, Y] = P(d); d > -400 ? x.lineTo(X + o * scale, Y) : x.moveTo(X + o * scale, Y); } x.stroke(); }
    const road = (a, z, col, lw) => { x.beginPath(); for (let d = a; d <= z; d += 25) { const [X, Y] = P(d); d > a ? x.lineTo(X, Y) : x.moveTo(X, Y); } x.strokeStyle = col; x.lineWidth = lw; x.lineCap = 'round'; x.lineJoin = 'round'; x.stroke(); };
    road(-400, 1300, '#0d2f86', 15); road(0, 1300, '#4f8dff', 8); for (const c of cars) { x.fillStyle = c.bot ? '#ffd23c' : '#ff6a4d'; const d = c.s - G.s; if (d > -300 && d < 1100) { const [X, Y] = P(d); x.beginPath(); x.arc(X + c.x * 1.7, Y, c.bot ? 5.4 : 4.2, 0, 7); x.fill(); } }
    x.rotate(m0 + G.psi); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(0, -13); x.lineTo(9, 10); x.lineTo(0, 5); x.lineTo(-9, 10); x.fill(); x.restore();
  }
  function drawCluster(G, cars) {
    const x = cl.x; x.fillStyle = '#04081a'; x.fillRect(0, 0, 1024, 300); x.save(); x.beginPath(); x.rect(300, 0, 424, 300); x.clip(); x.translate(300, 0); map(x, 424, 300, G, cars, .30, 212, 262); x.restore();
    let g = x.createLinearGradient(300, 0, 724, 0); g.addColorStop(0, '#04081a'); g.addColorStop(.22, '#04081a00'); g.addColorStop(.78, '#04081a00'); g.addColorStop(1, '#04081a'); x.fillStyle = g; x.fillRect(300, 0, 424, 300); g = x.createLinearGradient(0, 0, 0, 160); g.addColorStop(0, '#04081af2'); g.addColorStop(1, '#04081a00'); x.fillStyle = g; x.fillRect(300, 0, 424, 160);
    // tachometer
    const a0 = Math.PI * .78, a1 = Math.PI * 2.22, cx = 165, cy = 152, at = r => a0 + (a1 - a0) * r / 10; arc(x, cx, cy, 130, a0, a1, 3, '#8fa6d8'); arc(x, cx, cy, 126, at(9), a1, 9, '#ff3b2a'); x.textAlign = 'center'; x.textBaseline = 'middle';
    for (let i = 0; i <= 20; i++) { const a = at(i / 2), b = i % 2 ? 118 : 110; x.beginPath(); x.moveTo(cx + Math.cos(a) * 128, cy + Math.sin(a) * 128); x.lineTo(cx + Math.cos(a) * b, cy + Math.sin(a) * b); x.lineWidth = i % 2 ? 2 : 4; x.strokeStyle = i >= 18 ? '#ff5a48' : '#dfe8ff'; x.stroke(); if (!(i % 2)) { x.fillStyle = i >= 18 ? '#ff7a6a' : '#dfe8ff'; x.font = `600 27px ${F}`; x.fillText(i / 2, cx + Math.cos(a) * 90, cy + Math.sin(a) * 90); } }
    const n = at(Math.min(9.4, G.rpm / 1000)); x.save(); x.translate(cx, cy); x.rotate(n); x.fillStyle = '#ff4a2e'; x.fillRect(34, -2.5, 90, 5); x.restore(); x.fillStyle = '#fff'; x.font = `700 62px ${F}`; x.fillText(G.v < 1 && G.thr < .1 ? 'N' : G.gear, cx, cy + 4); x.fillStyle = '#8fa6d8'; x.font = `500 20px ${F}`; x.fillText('×1000 rpm', cx, cy + 106);
    // speed
    x.fillStyle = '#fff'; x.font = `700 92px ${F}`; x.fillText(Math.round(G.v * 3.6), 512, 58); x.font = `500 24px ${F}`; x.fillStyle = '#b9c8f0'; x.fillText('km/h', 512, 112);
    // run
    const rx = 859, R = G.race; arc(x, rx, cy, 130, 0, 7, 3, '#8fa6d8');
    if (R) { const left = Math.max(0, R.to - G.s); arc(x, rx, cy, 124, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, 1 - left / R.len), 8, '#ffb648'); x.fillStyle = '#ffb648'; x.font = `700 84px ${F}`; x.fillText('P' + R.pos, rx, cy - 30); x.fillStyle = '#fff'; x.font = `600 34px ${F}`; x.fillText(left > 950 ? (left / 1000).toFixed(1) + ' km' : Math.round(left / 10) * 10 + ' m', rx, cy + 34, 200); x.fillStyle = '#8fa6d8'; x.font = `500 22px ${F}`; x.fillText('of ' + R.total, rx, cy + 72, 180); cl.t.needsUpdate = true; return; }
    arc(x, rx, cy, 124, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (G.combo ? Math.max(0, G.comboT / 5.5) : 0), 8, '#ffb648'); x.fillStyle = '#ffb648'; x.font = `700 58px ${F}`; x.fillText(G.combo > 1 ? '×' + G.combo : 'RUN', rx, cy - 42); x.fillStyle = '#fff'; x.font = `600 42px ${F}`; x.fillText(Math.round(G.score).toLocaleString(), rx, cy + 16, 200); x.fillStyle = '#8fa6d8'; x.font = `500 22px ${F}`; x.fillText('best ' + G.best.toLocaleString(), rx, cy + 58, 180); cl.t.needsUpdate = true;
  }
  let clock = ''; function drawNav(G, cars) {
    const x = nav.x; map(x, 640, 256, G, cars, .40, 330, 205); x.fillStyle = '#0a1230e8'; x.fillRect(0, 0, 58, 256); x.fillStyle = '#dbe6ff'; for (let i = 0; i < 5; i++) { x.globalAlpha = i === 1 ? 1 : .55; x.beginPath(); x.roundRect(18, 20 + i * 47, 22, 22, i % 2 ? 11 : 5); x.fill(); } x.globalAlpha = 1;
    x.fillStyle = '#0a1230d9'; x.beginPath(); x.roundRect(74, 14, 330, 40, 9); x.fill(); x.fillStyle = '#dbe6ff'; x.font = `600 23px ${F}`; x.textAlign = 'left'; x.textBaseline = 'middle'; const ai = areaAt(G.s), nx = AREAS[(ai + 1) % AREAS.length], left = wrap(nx[0] - G.s); x.fillText(`${nx[1]}  ${left > 950 ? (left / 1000).toFixed(1) + ' km' : Math.round(left / 50) * 50 + ' m'}`, 90, 35, 305);
    const d = new Date(); clock = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); x.textAlign = 'right'; x.fillStyle = '#fff'; x.fillText(clock, 624, 35); nav.t.needsUpdate = true;
  }
  (function drawClimate() { const x = cli.x; x.fillStyle = '#0b1440'; x.fillRect(0, 0, 320, 400); x.fillStyle = '#121d57'; x.fillRect(0, 215, 320, 125); x.textAlign = 'center'; x.textBaseline = 'middle'; for (const [cx, t] of [[98, '19.0'], [222, '19.0']]) { arc(x, cx, 112, 44, 0, 7, 3, '#7f97e6'); arc(x, cx, 112, 44, 2.4, 4.4, 5, '#ff5a48'); x.fillStyle = '#fff'; x.font = `600 32px ${F}`; x.fillText(t, cx, 113); } x.fillStyle = '#cfdcff'; x.font = `600 20px ${F}`; ['Auto', 'A/C', 'Sync'].forEach((t, i) => x.fillText(t, 62 + i * 98, 186)); ['Sport', 'PDK', 'Lift'].forEach((t, i) => x.fillText(t, 62 + i * 98, 372)); for (let i = 0; i < 6; i++) { x.fillStyle = i === 1 ? '#ff5a48' : '#8fa6e8'; x.beginPath(); x.arc(38 + i * 49, 36, 9, 0, 7); x.fill(); } x.strokeStyle = '#8fa6e8'; x.lineWidth = 5; x.lineCap = 'round'; x.beginPath(); for (let i = 0; i <= 44; i++) { const y = 278 + Math.sin(i * .9) * 24 * Math.sin(i / 44 * Math.PI); i ? x.lineTo(50 + i * 5, y) : x.moveTo(50, y); } x.stroke(); cli.t.needsUpdate = true; })();
  let k = 0;
  // a cabin of its own can replace what the screens show: face(G, cars) draws the cluster on cl, screen(G, cars) the centre display on nav, live(G, k) moves real needles and lamps
  return { cab, parts, cl, nav, cli, rt, rear, mkScreen, plane, map, arc, face: drawCluster, screen: drawNav, live: null,
    draw(G, cars) { if (k % 2 === 0) this.face?.(G, cars); if (k % 6 === 1) this.screen?.(G, cars); this.live?.(G, k); k++; },
    glass, glassOn, doors,
    mirrors(r, scene, G, group, camera) {
      if (k > 4 && k % 2) { const v = doors.filter(d => seen(d, camera)); if (v.length) door(r, scene, v[(k >> 1) % v.length]); return; } if (k <= 4) for (const d of doors) if (d.at) door(r, scene, d);                              // look straight back past the engine lid
      rear.position.set(G.x, 1.12, .9); const d = -60; rear.up.set(0, 1, 0); rear.lookAt(G.x + (curve(G.s + d) - curve(G.s)) * .9, .6, 60); rear.updateMatrixWorld(true); group.visible = false; r.setRenderTarget(rt); r.clear(); r.render(scene, rear); group.visible = true; } };
}

export function steeringPivot(parts) {                          // parts: [{ geo, mat }] in car space; returns a group that spins about the column
  const rim = parts.slice().sort((a, b) => b.geo.boundingBox.getSize(new THREE.Vector3()).y - a.geo.boundingBox.getSize(new THREE.Vector3()).y)[0], P = rim.geo.attributes.position, c = new THREE.Vector3(); let sy = 0, sz = 0; for (let i = 0; i < P.count; i++) { sy += P.getY(i); sz += P.getZ(i); } sy /= P.count; sz /= P.count; let vy = 0, vz = 0, cv = 0; for (let i = 0; i < P.count; i++) { const y = P.getY(i) - sy, z = P.getZ(i) - sz; vy += y * y; vz += z * z; cv += y * z; }
  const th = .5 * Math.atan2(2 * cv, vy - vz); rim.geo.boundingBox.getCenter(c);
  const piv = new THREE.Group(), spin = new THREE.Group(), un = new THREE.Group(); piv.position.copy(c); piv.rotation.x = th; un.rotation.x = -th; piv.add(spin); spin.add(un); for (const p of parts) { p.geo.translate(-c.x, -c.y, -c.z); un.add(new THREE.Mesh(p.geo, p.mat)); } return { piv, spin, tilt: th };
}
