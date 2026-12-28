// The garage: pick a car and its paint. The car stands on the real road, so it is lit and mirrored like in the game.
import * as THREE from 'three';
import { U } from './shaders.js';
import { view, point } from './stage.js';
import { buildHyper } from './hyper.js';
import { buildCoupe } from './coupe.js';
import { buildVision } from './vision.js';
import { buildChevelle } from './chevelle.js';
import { buildZ4 } from './z4.js';
import { buildRakshas } from './rakshas.js';
import { buildGaruda } from './garuda.js';
import { buildToofan } from './toofan.js';

const $ = i => document.getElementById(i), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const FLEET = {
  n12: { name: 'Nirmal N12', desc: 'Your own hypercar. V12 behind the seat, driver in the middle, and an N of light across the tail.', spec: [['Engine', 'V12'], ['Power', '830 hp'], ['Seats', '1']], power: 1.32, cyl: 12, paint: 'white' },
  r10: { name: 'Nirmal R10', desc: 'Your own drift coupe. Long bonnet, V10 up front, wide rear arches and a ducktail.', spec: [['Engine', 'V10'], ['Power', '640 hp'], ['Seats', '2']], power: 1.16, cyl: 10, paint: 'orange' },
  rakshas: { name: 'Nirmal Rakshas', desc: 'The demon. A Le Mans car let loose on the road: W16, four turbos, a fin down its back and an air brake that stands up when you hit the pedal.', spec: [['Engine', 'W16'], ['Power', '1,800 hp'], ['Seats', '2']], power: 1.5, tall: .88, cyl: 'w16', paint: 'red' },
  garuda: { name: 'Nirmal Garuda', desc: 'A fighter jet with number plates. Glass canopy, blade wings that move with the steering, and one huge afterburner.', spec: [['Engine', 'V12 + turbine'], ['Power', '1,250 hp'], ['Seats', '1']], power: 1.42, tall: .90, cyl: 'jet', paint: 'silver' },
  toofan: { name: 'Nirmal Toofan', desc: 'The storm. A brutal wide wedge with louvres down its back, side pipes and a four-rotor that screams.', spec: [['Engine', '4-rotor'], ['Power', '900 hp'], ['Seats', '2']], power: 1.34, tall: .95, cyl: 'rot', paint: 'violet' },
  gt3: { name: 'Porsche GT3 RS', desc: 'The black one from the tunnel. Flat-six, big wing, loud on the overrun.', spec: [['Engine', 'Flat-six'], ['Power', '518 hp'], ['Seats', '2']], power: 1, cyl: 6, paint: 'black' },
  gt3r: { name: 'Porsche GT3 R', desc: 'The green dinosaur. A race car with teeth: wide arches, a roll cage and a straight-piped flat-six that spits fire.', spec: [['Engine', 'Flat-six'], ['Power', '565 hp'], ['Exhaust', 'Straight']], power: 1.1, cyl: '6r', paint: 'lime' },
  z4: { name: 'BMW Z4 GT3', desc: 'The black race car. Fat arches, a vented bonnet, yellow lamps, a white roll cage and a V8 that howls through straight-cut gears.', spec: [['Engine', 'V8'], ['Power', '515 hp'], ['Gearbox', 'Race']], power: 1.12, cyl: 'z4', paint: 'black' },
  z: { name: 'Nissan 350Z', desc: 'The street racer. Matte green with purple flames and a dragon, a carbon bonnet, gold wheels and a glow underneath.', spec: [['Engine', 'V6'], ['Power', '480 hp'], ['Finish', 'Matte']], power: 1.05, cyl: '6z', paint: 'moss' },
  vgt: { name: 'Mercedes-AMG Vision GT', desc: 'The silver show car. A nose full of polished blades, turbine wheels and eight pipes inside a band of red light.', spec: [['Engine', 'V8'], ['Power', '585 hp'], ['Seats', '2']], power: 1.18, cyl: 'v8f', paint: 'alu' },
  ss: { name: 'Chevrolet Chevelle SS 454', desc: 'The muscle car. Metallic silver, twin black stripes, deep chrome wheels and a supercharged big-block that shakes the road.', spec: [['Engine', 'Blown V8'], ['Power', '700 hp'], ['Seats', '2']], power: 1.2, cyl: 'v8b', paint: 'alu' },
};
export const PAINTS = {       // id: [name, swatch, linear colour]
  white: ['Pearl white', '#ece9e2', [.56, .555, .55]], black: ['Black', '#15141a', [.0075, .0068, .0085]], silver: ['Silver', '#8f949c', [.20, .21, .23]],
  red: ['Red', '#b3121a', [.38, .006, .008]], orange: ['Orange', '#e8590c', [.62, .085, .004]], blue: ['Blue', '#1546b8', [.006, .045, .34]], green: ['Green', '#0d5c3a', [.004, .075, .032]], lime: ['Dino green', '#b4d84a', [.40, .64, .055]], moss: ['Street green', '#2f8f33', [.028, .275, .033]], alu: ['Liquid silver', '#c3c7cb', [.66, .668, .68]], violet: ['Violet', '#5b21b6', [.105, .014, .47]], yellow: ['Acid yellow', '#e6d80a', [.79, .69, .004]],
};
const SPOT = 7560;            // where on the loop the garage stands: inside the white tunnel

export function createGarage({ G, scene, snd, store, gt3, gt3r, z, use, begin, mode, goTo, render, hideTraffic }) {
  const built = {}, make = { n12: buildHyper, r10: buildCoupe, gt3, gt3r, z, vgt: buildVision, ss: buildChevelle, rakshas: buildRakshas, garuda: buildGaruda, toofan: buildToofan, z4: buildZ4 }, ids = Object.keys(FLEET); let id = null, cur = null, yaw = 2.5, pitch = .16, spin = 0, drag = null, scan = null, wire = null, rev = 0, came = 0, dist = 6.2;

  function paint(k) { const d = PAINTS[k] ? k : FLEET[id].paint; cur.repaint ? cur.repaint(PAINTS[d][1]) : cur.paint.setRGB(...PAINTS[d][2]); store.set('paint.' + id, d); for (const b of $('gpaint').children) b.setAttribute('aria-pressed', b.dataset.k === d); }
  function select(k, quiet) {
    if (!FLEET[k]) k = 'n12'; const F = FLEET[k]; if (k === id) return; if (cur) { scene.remove(cur.group); dropWire(); }
    id = k; cur = built[k] ||= make[k](); cur.power = F.power; cur.tall = F.tall; scene.add(cur.group); use(cur); snd.engine(F.cyl); store.set('car', k); G.car = k; paint(store.get('paint.' + k, F.paint));
    $('gname').textContent = F.name; $('gdesc').textContent = F.desc; $('gcount').textContent = `${ids.indexOf(k) + 1} / ${ids.length}`; $('gspec').replaceChildren(...F.spec.map(([a, b]) => { const d = document.createElement('div'), t = document.createElement('dt'), v = document.createElement('dd'); t.textContent = a; v.textContent = b; d.append(t, v); return d; }));
    if (!quiet) { reveal(); rev = 1.1; }
  }
  // hologram: a wire drawing runs along the car first, then the real bodywork follows behind it
  function dropWire() { if (wire) { wire.removeFromParent(); wire = null; } U.uScan.value.set(9, 0); scan = null; }
  function reveal() {
    dropWire(); if (matchMedia('(prefers-reduced-motion:reduce)').matches) return; scan = 0; U.uScan.value.set(-9, 1);
    if (!cur.wire) {
      const pos = cur.cage || []; if (!cur.cage) { cur.car.updateMatrixWorld(true); const inv = cur.body.matrixWorld.clone().invert(), m = new THREE.Matrix4();
      cur.body.traverse(o => { if (!o.isMesh || !o.visible || o === cur.plate || o.parent === cur.cockpit.cab || !/paint|carbon|glass|gloss|carPaint/i.test(o.name)) return; const a = o.geometry.attributes.position, ix = o.geometry.index, n = ix ? ix.count : a.count, step = Math.max(1, Math.round(n / 3 / 5200)); m.multiplyMatrices(inv, o.matrixWorld); const v = new THREE.Vector3(); for (let t = 0; t < n / 3; t += step) for (const [p, q] of [[0, 1], [1, 2]]) for (const e of [p, q]) { const i = ix ? ix.getX(t * 3 + e) : t * 3 + e; v.fromBufferAttribute(a, i).applyMatrix4(m); pos.push(v.x, v.y, v.z); } }); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      cur.wire = new THREE.LineSegments(g, new THREE.ShaderMaterial({ uniforms: { uScan: U.uScan, uLead: { value: 0 } }, vertexShader: 'varying float z; void main(){ z=position.z; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'precision highp float; varying float z; uniform vec2 uScan; uniform float uLead; void main(){ if(z>uLead||z<uScan.x-.05) discard; float e=smoothstep(.35,0.,uLead-z); gl_FragColor=vec4(mix(vec3(.22,.62,1.05),vec3(3.2,1.3,.3),e),0.); }', transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor })); cur.wire.frustumCulled = false;
    }
    wire = cur.wire; cur.body.add(wire);
  }
  function open() { snd.start(); snd.hush(false); came = G.start + 260; goTo(SPOT); hideTraffic(); Object.assign(G, { v: 0, thr: 0, brk: 0, steer: 0, wheel: 0, beta: 0, gear: 1, rpm: 950, pitch: 0, roll: 0, scrape: 0, hit: 0, fire: 0 }); yaw = 2.5; pitch = .16; mode('garage'); reveal(); rev = 1.1; $('gdrive').focus({ preventScroll: true }); }
  function leave() { dropWire(); goTo(came); G.v = 45; G.gear = 4; }
  const back = () => { leave(); mode('menu'); }, drive = () => { leave(); G.score = G.combo = 0; begin(); }, step = d => select(ids[(ids.indexOf(id) + d + ids.length) % ids.length]);

  for (const [k, [n, c]] of Object.entries(PAINTS)) { const b = document.createElement('button'); b.dataset.k = k; b.title = n; b.setAttribute('aria-label', n); b.style.background = c; b.onclick = () => paint(k); $('gpaint').append(b); }
  $('garb').onclick = open; $('gback').onclick = back; $('gdrive').onclick = drive; $('gprev').onclick = () => step(-1); $('gnext').onclick = () => step(1);
  const el = $('garage'); el.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; drag = point(e); el.setPointerCapture(e.pointerId); }); el.addEventListener('pointermove', e => { if (!drag) return; const at = point(e); yaw -= (at[0] - drag[0]) * .007; pitch = clamp(pitch + (at[1] - drag[1]) * .004, .03, .62); drag = at; spin = -2.5; }); for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, () => { drag = null; });

  return {
    // build a car that has not been looked at yet and get its shaders ready, so picking it is quick
    async warm(k, ready) { if (!built[k]) { const c = make[k](); built[k] ||= c; await ready(c.group); } },
    take(k) { return built[k] ||= make[k](); },                       // for the race: the cars you are not driving line up as rivals
    another: k => make[k](),                                          // a second one of the same model, for a friend
    select, open, back, drive, get id() { return id; }, view(y, p, d) { yaw = y; pitch = p; if (d) dist = d; spin = -1e9; },
    key(c) { if (c === 'ArrowLeft' || c === 'KeyA') step(-1); else if (c === 'ArrowRight' || c === 'KeyD') step(1); else if (c === 'Escape' || c === 'KeyG') back(); else if (c === 'Enter' && document.activeElement?.tagName !== 'BUTTON') drive(); },
    camera(cam) {
      const h = cur.group.position, y = .62, tall = view.w < view.h, d = tall ? dist * 1.05 : dist, cp = Math.cos(pitch); cam.position.set(clamp(h.x + Math.sin(yaw) * cp * d, -5.4, 5.4), Math.max(.22, y + Math.sin(pitch) * d), Math.cos(yaw) * cp * d); cam.up.set(0, 1, 0); cam.lookAt(h.x, y - .06, 0); cam.fov = tall ? 58 : 36; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
    },
    tick(dt) {
      G.time += dt; spin += dt; if (!drag && spin > 0) yaw += dt * .22 * Math.min(1, spin); rev = Math.max(0, rev - dt); const up = rev > .55 ? 1 : 0; G.thr = up; G.rpm += ((up ? 7600 : 950) - G.rpm) * (1 - Math.exp(-(up ? 7 : 3.2) * dt));
      if (scan !== null) { scan += dt; const lead = -2.6 + scan * 4.2, solid = -2.7 + Math.max(0, scan - 1.05) * 3.6; if (wire) wire.material.uniforms.uLead.value = lead; U.uScan.value.set(solid, 1); if (solid > 2.6) dropWire(); }
      G.v = 0; render(dt); snd.update({ rpm: G.rpm, thr: G.thr, speed: 0, tunnel: true, cabin: false, scrape: 0, skid: 0, mix: .7 });
    },
  };
}
