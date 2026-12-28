// Things only a race needs: garage cars driven by bots, and the start and finish gantries.
import * as THREE from 'three';
import { mergeGeometries } from '../lib/jsm/utils/BufferGeometryUtils.js';
import { carMat } from './cars.js';
import { curve, slope, inTunnel } from './shaders.js';

// ---------- a garage car as a rival ----------
const known = new WeakMap(), inside = (o, p) => { for (; o; o = o.parent) if (o === p) return true; return false; };
// the middle of the lamp glass at one end of the car, as [out from the centre line, height, distance from the middle of the car]
function lampSpot(meshes, lamps, end, hw, hl, y0) {
  let A = 0, X = 0, Y = 0, Z = 0; const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  for (const [o, M] of meshes) if (lamps.includes(o.material.uniforms.uEmis)) {
    const q = o.geometry.attributes.position, ix = o.geometry.index, N = ix ? ix.count : q.count, at = i => ix ? ix.getX(i) : i;
    for (let i = 0; i < N; i += 3) {
      a.fromBufferAttribute(q, at(i)).applyMatrix4(M); b.fromBufferAttribute(q, at(i + 1)).applyMatrix4(M); c.fromBufferAttribute(q, at(i + 2)).applyMatrix4(M);
      const x = Math.abs(a.x + b.x + c.x) / 3, y = (a.y + b.y + c.y) / 3, z = (a.z + b.z + c.z) / 3 * end; if (x < hw * .42 || z < hl - 1.1) continue;
      const w = n.crossVectors(b.sub(a), c.sub(a)).length(); A += w; X += x * w; Y += y * w; Z += z * w;
    }
  }
  return A > 1e-4 ? [X / A, Y / A, Z / A] : [hw * .74, y0, hl - .1];
}
// car: what buildHyper, buildCoupe, buildPlayer or buildRacer return. The result can stand in for a traffic car: { p, m }
export function rivalFrom(car, name = '') {
  let r = known.get(car);
  if (!r) {
    const g = car.group, masks = new Set(), meshes = [], inv = new THREE.Matrix4(), bb = new THREE.Box3(), one = new THREE.Box3(); g.updateMatrixWorld(true); inv.copy(g.matrixWorld).invert();
    g.traverse(o => {
      if (!o.isMesh) return; for (const m of [].concat(o.material)) if (m.uniforms?.uMask) masks.add(m.uniforms.uMask);
      if (inside(o, car.cockpit.cab) || !o.material.uniforms?.uMask) return; const M = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld); meshes.push([o, M]);
      o.geometry.boundingBox || o.geometry.computeBoundingBox(); bb.union(one.copy(o.geometry.boundingBox).applyMatrix4(M));
    });
    const hw = Math.min(Math.max(bb.max.x, -bb.min.x), 1.08) * .92, hl = Math.min((bb.max.z - bb.min.z) / 2, 2.5), all = v => { for (const u of masks) u.value = v; };
    const p = { name, T: {}, big: false, hw, hl, h: bb.max.y, tailAt: lampSpot(meshes, [car.brake, car.run, car.sig].filter(Boolean), 1, hw, hl, .8), headAt: lampSpot(meshes, [car.lamp], -1, hw, hl, .68) };
    const m = {
      g, mask: { get value() { return this.v; }, set value(v) { this.v = v; all(Math.max(v, .03)); }, v: 1 },   // under .01 the shader takes it for the player's own car
      tail: { value: { setRGB(x) { const on = x > 4; car.brake.value.setRGB(...(on ? [9, .22, .06] : [.30, .006, .003])); car.run.value.setRGB(...(on ? [7, .16, .05] : [1.7, .04, .015])); if (car.sig) car.sig.value.setRGB(...(on ? [13, .4, .5] : [3, .03, .06])); } } },
      blink: { value: { setRGB() { } } },
      wheels(dt, v) { for (const k in car.wheels) { const w = car.wheels[k]; w.a = ((w.a || 0) + v / w.r * dt) % 6.2832; w.spin.rotation.x = w.a; } },
    };
    known.set(car, r = { p, m, release() { all(0); car.body.rotation.set(0, 0, 0); car.body.position.y = 0; g.removeFromParent(); g.visible = true; } });
  }
  if (name) r.p.name = name;
  car.cockpit.cab.visible = false; for (const q of car.panes) q.uniforms.uAlpha.value = .72; car.body.rotation.set(0, 0, 0); car.body.position.y = 0; for (const k in car.wheels) car.wheels[k].piv.rotation.y = 0; r.m.mask.value = 1;
  return r;
}

// ---------- start and finish ----------
export function createGantry(scene) {
  const FONT = '"Saira Semi Condensed","DIN Alternate","Arial Narrow",sans-serif', solid = { value: 1 }, off = () => ({ value: new THREE.Color(0, 0, 0) });
  const picture = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return [t, c]; };
  const printed = (map, glow, o) => { const m = carMat({ map, mask: solid, side: THREE.FrontSide, ...o }); m.fragmentShader = m.fragmentShader.replace('c+=uEmis;', 'c+=b.rgb*uEmis;'); m.uniforms.uEmis = { value: new THREE.Color(glow, glow, glow) }; return m; };
  const checks = (x, x0, w, h, q) => { for (let i = 0; i * q < w; i++) for (let j = 0; j * q < h; j++) { x.fillStyle = (i + j) % 2 ? '#0c0b0a' : '#efe9da'; x.fillRect(x0 + i * q, j * q, q, q); } };

  const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), steel = carMat({ color: [.028, .028, .032], rough: .42, metal: .5, mask: solid });
  // the feet stand against the wall in a tunnel, behind the rail outside, so a car that scrapes along never meets them
  const posts = x => mergeGeometries([-1, 1].flatMap(s => [box(.24, 5.7, .24, s * x, 2.85, -.16), box(.46, .12, .5, s * x, .06, -.16)])), beam = box(16.1, .95, .3, 0, 5.225, -.16);
  const panel = mergeGeometries([box(2.5, .62, .16, 0, 4.44, -.1), box(.08, .5, .08, -1, 4.8, -.1), box(.08, .5, .08, 1, 4.8, -.1)]);
  const [lineT] = picture(1024, 128, x => checks(x, 0, 1024, 128, 64)), floor = printed(lineT, .03, { rough: .3 }); floor.polygonOffset = true; floor.polygonOffsetFactor = -2; floor.polygonOffsetUnits = -8;
  const lineG = new THREE.PlaneGeometry(12.8, 1.6).rotateX(-Math.PI / 2).translate(0, .02, 0);

  const lamp = [0, 1, 2].map(() => off());
  function make(kind) {
    const g = new THREE.Group(), word = kind === 'start' ? 'START' : 'FINISH', draw = x => { x.fillStyle = '#0a0a0c'; x.fillRect(0, 0, 2048, 128); checks(x, 0, 640, 128, 32); checks(x, 1408, 640, 128, 32); x.fillStyle = '#f3ead2'; x.font = `700 118px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.letterSpacing = '14px'; x.fillText(word, 1031, 69, 720); };
    const [t, c] = picture(2048, 128, draw), sign = new THREE.Mesh(new THREE.PlaneGeometry(14.4, .9).translate(0, 5.225, .005), printed(t, .75, { rough: .5 }));
    document.fonts?.load(`700 118px ${FONT}`).then(() => { draw(c.getContext('2d')); t.needsUpdate = true; }).catch(() => { });
    const wide = new THREE.Mesh(mergeGeometries([beam, ...(kind === 'start' ? [panel] : [])]), steel), inT = new THREE.Mesh(posts(7.02), steel), out = new THREE.Mesh(posts(7.9), steel), line = new THREE.Mesh(lineG, floor); g.add(sign, wide, inT, out, line);
    if (kind === 'start') lamp.forEach((e, i) => { const x = (i - 1) * .8; g.add(new THREE.Mesh(mergeGeometries([-.17, .17].flatMap(d => [-.14, .14].map(y => new THREE.CircleGeometry(.115, 20).translate(x + d, 4.44 + y, 0)))), carMat({ color: [.02, .02, .022], rough: .2, coat: .6, emis: e, mask: solid }))); });
    g.visible = false; scene.add(g); return { g, inT, out, s: null };
  }
  const G = {};
  return {
    show(kind, s) { const o = G[kind] ||= make(kind); o.s = s; const t = inTunnel(s); o.inT.visible = t; o.out.visible = !t; },
    lights(n) { lamp.forEach((e, i) => n === 4 ? e.value.setRGB(.25, 7, 1.3) : i < n ? e.value.setRGB(9, .22, .06) : e.value.setRGB(.05, .003, .002)); },
    sync(S) { for (const k in G) { const o = G[k], d = o.s === null ? 1e9 : o.s - S; if (!(o.g.visible = d > -40 && d < 900)) continue; o.g.position.set(curve(o.s) - curve(S), 0, -d); o.g.rotation.y = -Math.atan(slope(o.s)); } },
    hide() { for (const k in G) { G[k].s = null; G[k].g.visible = false; } },
  };
}
