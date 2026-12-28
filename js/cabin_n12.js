// NIRMAL N12 cabin: one seat in the middle, a suede cowl over a carbon crossbeam, switch consoles either side and a race yoke.
// Points are [x, y, z] in car space.
import * as THREE from 'three';
import { buildCockpit } from './cockpit.js';
import { spl } from './loft.js';
import { cabinKit, homeScreen, install, nearest, glowMat, legend, rbox, Trim, FONT } from './trim.js';

export function n12Cabin(car, bodyG, HB, roof) {
  const kit = cabinKit({ amb: [.42, .012, .009], glow: `{ vec3 a=vec3(abs(vM.x),vM.yz), na=vec3(Nm.x*sign(vM.x),Nm.yz);
    q+=vec3(1.,.05,.035)*(glowAt(a,na,vec3(.600,.625,clamp(a.z,-.6,.36)),.0032)+glowAt(vM,Nm,vec3(clamp(vM.x,-.55,.55),.672,.428-.36*vM.x*vM.x),.0026))
      +vec3(.50,.66,1.)*(glowAt(vM,Nm,vec3(clamp(vM.x,-.12,.12),.785,.325),.0040)+glowAt(vM,Nm,vec3(-.345,.705,.340),.0022)+glowAt(vM,Nm,vec3(.335,.70,.340),.0016)); }` });
  const mat = kit.mat, S = {
    suede: mat([.066, .066, .072], 'suede', .070, .45, { rough: .95, sheen: 1.1, cav: .9 }), hide: mat([.250, .108, .042], 'leather', .055, .55, { rough: .52 }), perf: mat([.030, .030, .032], 'perf', .042, .6, { rough: .6 }), black: mat([.046, .046, .050], 'leather', .055, .5, { rough: .55 }),
    weave: mat([.055, .056, .062], 'weave', .030, .30, { rough: .24, metal: .25, coat: .8 }), gloss: mat([.008, .008, .010], 'brush', .06, .03, { rough: .10, cav: 0 }), satin: mat([.075, .075, .082], 'brush', .05, .10, { rough: .38, metal: .6, cav: .6 }), metal: mat([.46, .45, .44], 'brush', .05, .10, { rough: .26, metal: 1, cav: .5 }),
    red: mat([.42, .014, .010], 'brush', .05, .05, { rough: .28, cav: .3 }), amber: mat([.62, .22, .015], 'brush', .05, .05, { rough: .28, cav: .3 }), blue: mat([.03, .12, .42], 'brush', .05, .05, { rough: .28, cav: .3 }), belt: mat([.30, .012, .010], 'weave', .012, .4, { rough: .8 }), mark: mat([.85, .85, .82], 'brush', .05, 0, { rough: .5, cav: 0 }), thread: mat([.52, .045, .030], 'brush', .02, .1, { rough: .8, cav: .3 }) };
  const cockpit = buildCockpit(car, bodyG), P = cockpit.parts, I = new Trim(), L = new Trim(), glowing = { line: glowMat([1.9, .035, .028]), white: glowMat([.75, .85, 1.0]), amb: glowMat([1.9, .70, .05]) };
  const tub = z => { if (z >= HB[0][0]) return HB[0][1]; for (let i = 0; i < HB.length - 1; i++) if (z >= HB[i + 1][0]) return HB[i][1] + (HB[i + 1][1] - HB[i][1]) * (HB[i][0] - z) / (HB[i][0] - HB[i + 1][0]); return HB[HB.length - 1][1]; }, topY = z => z > .5 ? .60 + (1 - z) * .10 : z > -.3 ? .65 + (.5 - z) * .1375 : .76;

  // ---------- cowl: one suede sweep from the screen base to a rolled lip, then a carbon beam, then a leather knee roll ----------
  const across = (sec, i, t, dy = 0) => { const p = spl(sec, t * (sec.length - 1)), z = p[0] - .13 * i * i; return [i * Math.min(.615, tub(z) + .012), p[1] - .022 * i * i + dy, z]; };
  const TOP = [[.93, .672], [.80, .702], [.66, .722], [.55, .729], [.480, .727], [.446, .716], [.432, .699], [.436, .682], [.450, .676]], BEAM = [[.446, .678], [.437, .672], [.436, .640], [.440, .606], [.450, .598]], KNEE = [[.452, .600], [.424, .592], [.408, .568], [.416, .540], [.450, .520], [.55, .505]];
  I.sheet('suede', 34, 34, (i, j) => across(TOP, i, j)); I.sheet('weave', 34, 10, (i, j) => across(BEAM, i, j)); I.sheet('hide', 34, 16, (i, j) => across(KNEE, i, j)); I.sheet('black', 20, 4, (i, j) => [i * .60, .51 - .06 * j, .54 + .32 * j]);
  I.seam('thread', t => { const p = across(TOP, t, .565); return [p[0], p[1] + .0008, p[2]]; }); I.seam('thread', t => { const p = across(TOP, t, .600); return [p[0], p[1] + .0008, p[2]]; }); I.seam('thread', t => { const p = across(KNEE, t, .24); return [p[0], p[1] + .001, p[2] - .001]; });
  I.tube('metal', [0, .2, .4, .6, .8, 1].map(i => { const p = across(BEAM, i, .16); return [p[0], p[1], p[2] - .001]; }), .0014); L.tube('line', [0, .2, .4, .6, .8, 1].map(i => { const p = across(BEAM, i, .02); return [p[0], p[1] - .002, p[2] - .006]; }), .0013); I.tube('metal', [0, .2, .4, .6, .8, 1].map(i => { const p = across(BEAM, i, .93); return [p[0], p[1], p[2] - .001]; }), .0012);
  // demister slot in the cowl, and the vents
  I.sheet('gloss', 24, 2, (i, j) => { const p = across(TOP, .12 + i * .72, .20 + j * .035, .0012); return p; }); for (let k = 0; k < 26; k++) { const a = across(TOP, .13 + k * .0275, .20, .0016), b = across(TOP, .13 + k * .0275 + .006, .235, .0016); I.tube('satin', [a, b], .0011, { n: 2, k: 4 }); }
  I.vent([.505, .634, .336], [-.42, .16, -1], .0335, { lit: 'line', L }); I.vent([.418, .644, .372], [-.34, .14, -1], .0235, { lit: 'line', L });

  // ---------- screens in housings on struts ----------
  P.cluster.position.set(0, .785, .352); P.cluster.scale.setScalar(1.05); P.nav.position.set(-.345, .712, .350); P.nav.rotation.set(-.10, Math.PI + .34, 0, 'YXZ'); P.nav.scale.setScalar(.84); P.climate.position.set(.330, .712, .350); P.climate.rotation.set(-.10, Math.PI - .34, 0, 'YXZ'); P.climate.scale.setScalar(.74);
  I.frame(P.cluster, .346, .105, { b: .008, d: .020, back: .013, r: .010 }); I.frame(P.nav, .252, .098, { b: .008, d: .012 }); I.frame(P.climate, .0873, .108, { b: .007, d: .012 });
  for (const [x, y] of [[-.345, .665], [.330, .665]]) I.sweep('satin', [[x * 1.0, .715, .366], [x * .99, .692, .392], [x * .97, y, .418]], .020, .007, { one: 1 });
  { const arc = (a, g, z) => { const c = Math.cos(a), s = Math.sin(a), e = .42; return [Math.sign(c) * Math.pow(Math.abs(c), e) * (.196 + g), .775 + Math.pow(Math.max(0, s), e) * (.066 + g), z]; };      // hood over the main screen
    I.sheet('suede', 60, 12, (i, j) => arc(i * Math.PI, .006 - .010 * j * j, .312 + j * .17 + .010 * Math.pow(Math.cos(i * Math.PI), 2)), 1); I.sheet('suede', 60, 6, (i, j) => { const a = j * Math.PI; return arc(i * Math.PI, .003 + .003 * Math.cos(a), .312 - .005 * Math.sin(a) + .010 * Math.pow(Math.cos(i * Math.PI), 2)); }, 1); I.sheet('gloss', 60, 4, (i, j) => arc(i * Math.PI, 0, .312 + j * .05 + .010 * Math.pow(Math.cos(i * Math.PI), 2)), 1);
    I.seam('thread', t => arc(.12 + t * (Math.PI - .24), .0078, .324), { one: 1 }); I.sheet('weave', 24, 6, (i, j) => [-.18 + i * .36, .728 + j * .10, .375 + .05 * Math.sin(j * 2)], 1); I.add('satin', rbox(.30, .020, .06, .008).translate(0, .728, .395), 1); }

  // ---------- consoles beside the driver ----------
  const lift = z => .585 - .115 * Math.min(1, (.385 - z) / .95 * 2.2), cs = [[.272, -.32], [.272, -.10], [.271, -.030], [.275, -.010], [.286, .003], [.302, .006], [.318, .001], [.335, -.002], [.45, -.002], [.575, -.001], [.600, .006], [.622, .016], [.640, .012]];
  I.sheet('suede', 60, 30, (i, j) => { const p = spl(cs, i * 12), z = .40 - j * 1.0; return [Math.min(p[0], tub(z) + .01), lift(z) + p[1], z]; }); I.seam('thread', t => { const z = .37 - t * .62; return [.3175, lift(z) + .0022, z]; });
  L.tube('line', [.38, .2, .0, -.05, -.3, -.5].map(z => [.2705, lift(z) - .034, z]), .0012);
  const SL = Math.atan(.115 * 2.2 / .95), PM = new THREE.Matrix4().makeRotationX(-SL).setPosition(.452, lift(.165) + .0015, .165);
  I.add('weave', rbox(.224, .006, .372, .0028).applyMatrix4(PM)); { const q = [], X = .113, Z = .187, c = .010; for (const [sx, sz, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let k = 0; k <= 4; k++) { const a = (a0 + k / 4) * Math.PI / 2; q.push(new THREE.Vector3(sx * (X - c) + Math.cos(a) * c, .0026, sz * (Z - c) + Math.sin(a) * c).applyMatrix4(PM).toArray()); } I.tube('metal', q, .0013, { loop: 1, n: 90 }); }
  for (const [px, pz] of [[.105, .179], [-.105, .179], [.105, -.179], [-.105, -.179]]) I.add('metal', new THREE.CylinderGeometry(.0032, .0036, .0016, 6).translate(px, .0036, pz).applyMatrix4(PM));
  const up = PM.clone().multiply(new THREE.Matrix4().makeTranslation(0, .003, 0)), T = [[-.072, .142, .32], [-.024, .142, -.32], [.024, .142, .32], [.072, .142, .32], [-.072, .076, -.32], [-.024, .076, .32], [.024, .076, -.32], [.072, .076, .32]];
  for (const [x, z, a] of T) I.toggle(up, x, z, a); for (const z of [.142, .076]) for (const x of [-.096, -.048, 0, .048, .096]) I.guard(up, x, z);
  I.dial(up, -.060, .010, .0165, .017, { a: .7, m: 'satin', top: 'metal' }); I.dial(up, .004, .010, .0165, .017, { a: -.9, m: 'satin', top: 'metal' }); I.dial(up, .066, .010, .0125, .013, { a: .2, m: 'red' });
  // start button under a flip-up cover on the left, launch and lift keys on the right
  I.dial(up, 0, -.075, .026, .010, { one: 1, m: 'satin', top: 'red', n: 34 }); L.add('line', new THREE.TorusGeometry(.0335, .0011, 5, 44).rotateX(Math.PI / 2).translate(0, .001, -.075).applyMatrix4(up), 1);
  { const mr = new THREE.Matrix4().makeScale(-1, 1, 1).multiply(up); for (let k = 0; k < 6; k++) { const x = -.050 + (k % 3) * .050, z = -.055 - (k / 3 | 0) * .042; I.add('satin', rbox(.042, .005, .034, .0025).translate(x, .0025, z).applyMatrix4(mr), 1); I.add(k === 0 ? 'red' : 'gloss', rbox(.036, .005, .028, .0025).translate(x, .0052, z).applyMatrix4(mr), 1); } }
  const txt = (x, t, X, Y, s, c = '#dfe6f5', w = 600) => { x.font = `${w} ${s}px ${FONT}`; x.fillStyle = c; x.fillText(t, X, Y); };
  for (const s of [1, -1]) {                                                              // printed legends, lit from behind
    const names = s > 0 ? ['PUMP 1', 'PUMP 2', 'IGN', 'FUEL', 'FAN', 'RAIN', 'WIPER', 'BEAM'] : ['LIFT', 'ERS', 'AERO', 'DRS', 'RADIO', 'BOX', 'LOG', 'PIT'], d = legend(.216, .364, 640, (x, w, h) => { const U1 = v => (s * v / .216 + .5) * w, V1 = v => (.5 - v / .364) * h; x.strokeStyle = '#8f97a8'; x.lineWidth = 2.2;
      for (const z of [.142, .076]) { x.beginPath(); x.moveTo(U1(-.100), V1(z - .031)); x.lineTo(U1(.100), V1(z - .031)); x.stroke(); } T.forEach(([a, z], k) => { txt(x, names[k], U1(a), V1(z - .0235), 21); x.fillStyle = k % 3 ? '#4dff8a' : '#ffb13d'; x.fillRect(U1(a) - 8, V1(z + .0165) - 2.5, 16, 5); });
      for (const [a, z, R, t] of [[-.060, .010, .0245, 'BRAKE BIAS'], [.004, .010, .0245, 'DIFF'], [.066, .010, .0195, 'MAP']]) { for (let k = 0; k <= 10; k++) { const q = -2.3 + k * .46, r = R / .216 * w; x.beginPath(); x.moveTo(U1(a) + Math.sin(q) * r, V1(z) - Math.cos(q) * r); x.lineTo(U1(a) + Math.sin(q) * (r + (k % 5 ? 7 : 12)), V1(z) - Math.cos(q) * (r + (k % 5 ? 7 : 12))); x.stroke(); } txt(x, t, U1(a), V1(z - .0315), 18); }
      if (s > 0) { txt(x, 'ENGINE', U1(0), V1(-.028), 22, '#ff6a55'); txt(x, 'START', U1(0), V1(-.122), 22, '#ff6a55'); txt(x, 'NIRMAL  N12', U1(0), V1(-.160), 26, '#c9cede', 700); } else { ['STOP', 'R', 'N', 'D', 'M', 'TC'].forEach((t, k) => txt(x, t, U1(-.050 + (k % 3) * .050), V1(-.055 - (k / 3 | 0) * .042) + 30 * 0 + 1, 25, k ? '#eef2ff' : '#ffb7a8', 700)); txt(x, 'V12  6.5', U1(0), V1(-.150), 26, '#c9cede', 700); } }, .62);
    d.geometry.rotateY(Math.PI).rotateX(-Math.PI / 2).rotateY(Math.PI); d.geometry.translate(0, s > 0 ? .0034 : .0034, 0); const m = PM.clone(); m.setPosition(s * .452, lift(.165) + .0015, .165); d.geometry.applyMatrix4(m); bodyG.add(d);
    if (s < 0) { const e = legend(.150, .080, 420, (x, w, h) => ['STOP', 'R', 'N', 'D', 'M', 'TC'].forEach((t, k) => txt(x, t, w * (.5 + ((k % 3) - 1) * .3333), h * (.2375 + (k / 3 | 0) * .525), 34, k ? '#eef2ff' : '#ffb7a8', 700)), .8); e.geometry.rotateY(Math.PI).rotateX(-Math.PI / 2).rotateY(Math.PI).translate(0, .0114, -.076).applyMatrix4(m); bodyG.add(e); }
  }

  // ---------- doors ----------
  const wall = (z, y, o = 0) => [tub(z) - o + .012 * (topY(z) - y), y, z];
  I.sheet('black', 30, 14, (i, j) => { const z = .98 - i * 1.95; return wall(z, .30 + j * (topY(z) - .30), 0); }); I.sweep('suede', [.62, .50, .36, .20, .04, -.14, -.34, -.56].map(z => [tub(z) - .018, topY(z) - .012, z]), .026, .017, { n: 60 }); I.seam('thread', t => { const z = .56 - t * 1.05; return [tub(z) - .034, topY(z) + .0025, z]; });
  I.pad('hide', 90, 14, (i, j) => { const z = .26 - i * .74; return wall(z, topY(z) - .045 - j * .098, .012); }, .017, 0, 9); I.tube('metal', [.28, .1, -.1, -.3, -.5].map(z => wall(z, topY(z) - .038, .014)), .0015); L.tube('line', [.28, .1, -.1, -.3, -.5].map(z => wall(z, topY(z) - .0435, .017)), .0012);
  I.sweep('black', [[.608, .592, .31], [.600, .592, .20], [.605, .590, .02], [.612, .590, -.20], [.618, .592, -.42]], .030, .017, { flat: 2.8 }); I.seam('thread', t => [.592 + .012 * t, .6085, .27 - t * .62]);
  I.sweep('metal', [[.640, .640, .22], [.606, .640, .205], [.604, .640, .13], [.604, .640, .06], [.640, .640, .045]], .0065, .010, { n: 40 }); 

  homeScreen(cockpit.cli);

  // ---------- floor, pedals, seat, harness, bulkhead, roof ----------
  I.sheet('suede', 8, 10, (i, j) => [i * .62, .300 + .12 * Math.pow(Math.max(0, j - .7) / .3, 2), -.95 + j * 1.90]); I.sheet('black', 10, 6, (i, j) => [i * .56, .30 + j * .62, -.88]);
  for (const [x, w] of [[-.085, .052], [.060, .078]]) { const pm = new THREE.Matrix4().makeRotationX(-.55).setPosition(x, .425, .77); I.add('metal', rbox(w, .125, .007, .003).applyMatrix4(pm), 1); for (let r = 0; r < 5; r++) for (let c = -1; c <= 1; c++) I.add('gloss', new THREE.CylinderGeometry(.005, .005, .004, 10).rotateX(Math.PI / 2).translate(c * w * .3, -.045 + r * .0225, -.005).applyMatrix4(pm), 1); I.sweep('satin', [[x, .45, .785], [x, .52, .86], [x, .60, .90]], .008, .008, { one: 1 }); }
  { const seat = (i, j) => { const e = i, side = Math.pow(e, 3) * .09, a = j; return a < .4 ? [e * .24, .40 + side - a * .06, .15 - a * 1.35] : [e * (.24 - Math.max(0, a - .75) * .45), .376 + (a - .4) * .95, -.39 - (a - .4) * .52 + side]; }; I.sheet('hide', 16, 40, seat); I.seam('thread', t => { const p = seat(.72, t * .92 + .01); return [p[0], p[1] + .001, p[2] + .002]; }); I.pad('perf', 30, 60, (i, j) => { const p = seat(i * .66, .03 + j * .80); return [p[0], p[1] + .002, p[2] + .003]; }, .010); }
  I.sweep('black', [[-.10, .885, -.655], [0, .885, -.648], [.10, .885, -.655]], .036, .070, { one: 1, flat: 2.6 });
  for (const s of [1, -1]) { I.sweep('belt', [[.085 * s, .82, -.625], [.092 * s, .68, -.485], [.085 * s, .53, -.425], [.060 * s, .432, -.355], [.028 * s, .428, -.24]], .023, .0022, { one: 1, up: [0, .5, 1], flat: 4 }); I.sweep('belt', [[.235 * s, .455, -.36], [.130 * s, .445, -.29], [.035 * s, .435, -.24]], .023, .0022, { one: 1, up: [0, 1, .2], flat: 4 }); I.add('metal', rbox(.054, .032, .007, .003).rotateX(-.75).translate(.092 * s, .655, -.462), 1); } I.add('metal', new THREE.CylinderGeometry(.027, .029, .013, 28).translate(0, .438, -.235), 1); I.add('red', rbox(.018, .006, .040, .002).translate(0, .447, -.235), 1);
  I.sheet('suede', 20, 12, (i, j) => { const p = roof(3.0 + i * .7, j * 2.25); return [p[1] * .985, p[2] - .014, p[0]]; });
  // steering column shroud
  I.sweep('suede', [[0, .702, .262], [0, .694, .32], [0, .682, .40], [0, .676, .46]], t => .046 + .016 * t, t => .034 + .010 * t, { one: 1, flat: 2.6 }); I.sweep('metal', [[0, .7045, .246], [0, .7025, .258]], .047, .035, { one: 1, n: 4, k: 40, flat: 2.6 });
  // mirror
  P.mirror.position.set(0, 1.018, .180); P.mirror.scale.setScalar(.74); P.mirror.rotation.set(.10, Math.PI, 0, 'YXZ'); I.frame(P.mirror, .194, .0415, { b: .005, d: .016, back: .010, r: .010, rim: null }); I.sweep('satin', [[0, 1.030, .196], [0, 1.050, .205], [0, 1.066, .190]], .009, .006, { one: 1 });
  cockpit.cab.children.forEach(o => { if (/Tube|Torus/.test(o.geometry.type)) o.visible = false; });

  install(kit, S, glowing, I, L, bodyG, cockpit.cab);

  return { cockpit, ...yoke({ S, glowing, bodyG }) };
}

export function yoke({ S, glowing, bodyG, at = [0, .715, .20], tilt = .30, label = 'N12' }) {
  const txt = (x, t, X, Y, s, c = '#dfe6f5', w = 600) => { x.font = `${w} ${s}px ${FONT}`; x.fillStyle = c; x.fillText(t, X, Y); };
  // ---------- yoke: carbon hub, perforated grips, lit buttons. Local x across, y up, -z towards the driver ----------
  const piv = new THREE.Group(), spin = new THREE.Group(), Y = new Trim(), G = new Trim(), leds = []; piv.position.set(...at); piv.rotation.x = tilt; piv.add(spin); bodyG.add(piv);
  const grip = [[.128, .082, .006], [.152, .078, .001], [.166, .056, -.003], [.1695, .020, -.004], [.168, -.020, -.004], [.160, -.056, -.002], [.142, -.078, .001], [.116, -.084, .005]], bulge = t => .0150 + .0030 * Math.exp(-Math.pow((t - .62) / .16, 2)) + .0022 * Math.exp(-Math.pow((t - .22) / .07, 2));
  Y.sweep('perf', grip, bulge, t => bulge(t) * 1.12, { n: 60, k: 22, up: [0, 0, 1] }); Y.seam('thread', t => { const p = spl(grip, (.10 + t * .80) * 7), q = spl(grip, (.12 + t * .80) * 7), dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1, r = bulge(.10 + t * .80) * 1.03; return [p[0] + dy / l * r * .90, p[1] - dx / l * r * .90, p[2] - r * .50]; });
  for (const t of [.075, .925]) { const p = spl(grip, t * 7), q = spl(grip, t * 7 + .05), d = new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize(), r = bulge(t) * 1.10; Y.add('metal', new THREE.TorusGeometry(r, .0018, 8, 32).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d)).translate(...p)); }
  Y.sweep('satin', [[.066, .044, .004], [.100, .066, .006], [.132, .081, .006]], t => .013 - .003 * t, .0085, { up: [0, 0, 1], flat: 3 }); Y.sweep('satin', [[.058, -.050, .004], [.088, -.074, .006], [.118, -.084, .005]], t => .013 - .003 * t, .0085, { up: [0, 0, 1], flat: 3 }); Y.sweep('weave', [[-.092, -.076, .007], [0, -.071, .008], [.092, -.076, .007]], .010, .0075, { one: 1, up: [0, 0, 1], flat: 3 });
  Y.add('weave', rbox(.178, .118, .026, .011, 4), 1); Y.add('gloss', rbox(.164, .104, .006, .0028).translate(0, 0, -.0125), 1); { const q = [], X = .083, H = .053, c = .010; for (const [sx, sy, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let k = 0; k <= 4; k++) { const a = (a0 + k / 4) * Math.PI / 2; q.push([sx * (X - c) + Math.cos(a) * c, sy * (H - c) + Math.sin(a) * c, -.0140]); } Y.tube('metal', q, .0011, { one: 1, loop: 1, n: 80 }); }
  const FZ = -.0155, btn = (x, y, r, m, l) => { Y.add('satin', new THREE.TorusGeometry(r * 1.18, r * .20, 8, 26).translate(x, y, FZ), 1); Y.add(m, new THREE.SphereGeometry(r, 20, 10).scale(1, 1, .48).translate(x, y, FZ - .0008), 1); G.add(l, new THREE.TorusGeometry(r * 1.02, .00055, 4, 28).translate(x, y, FZ - .0022), 1); };
  for (const [x, y, m, l] of [[.066, .024, 'amber', 'amb'], [-.066, .024, 'blue', 'white'], [.066, .000, 'gloss', 'white'], [-.066, .000, 'gloss', 'white'], [.066, -.024, 'red', 'line'], [-.066, -.024, 'red', 'line'], [.042, .024, 'gloss', 'white'], [-.042, .024, 'gloss', 'white'], [.042, .000, 'gloss', 'amb'], [-.042, .000, 'gloss', 'amb']]) btn(x, y, .0072, m, l);
  const face = new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(0, 0, FZ); for (const [x, y, m, a] of [[-.030, -.033, 'amber', .6], [0, -.033, 'metal', 0], [.030, -.033, 'blue', -.7]]) Y.dial(face, x, y, .0092, .011, { one: 1, m, n: 18, a: Math.PI + a });
  Y.add('metal', new THREE.TorusGeometry(.0165, .0017, 10, 40).translate(0, .010, FZ), 1); Y.add('satin', new THREE.CylinderGeometry(.0160, .0160, .003, 36).rotateX(Math.PI / 2).translate(0, .010, FZ + .0008), 1);
  const face2 = legend(.164, .104, 1024, (x, w, h) => { const X = v => (.5 - v / .164) * w * 1, Yy = v => (.5 - v / .104) * h; for (const [a, b, t] of [[.066, .024, 'PIT'], [-.066, .024, 'RADIO'], [.066, 0, 'N'], [-.066, 0, 'DRINK'], [.066, -.024, 'FLASH'], [-.066, -.024, 'HORN'], [.042, .024, 'TC+'], [-.042, .024, 'ABS+'], [.042, 0, 'TC-'], [-.042, 0, 'ABS-']]) txt(x, t, X(a), Yy(b - .0115), 21); for (const [a, t] of [[.030, 'STRAT'], [0, 'BIAS'], [-.030, 'DIFF']]) txt(x, t, X(a), Yy(-.0482), 21); }, .75); face2.position.z = FZ - .0004; spin.add(face2);
  const badge = legend(.030, .030, 256, (x, w, h) => { x.strokeStyle = '#ff4a38'; x.lineWidth = 5; x.beginPath(); x.arc(w / 2, h / 2, 112, 0, 7); x.stroke(); txt(x, label, w / 2, h / 2 + 4, 104, '#f2f4ff', 700); }, .9); badge.position.set(0, .010, FZ - .0012); spin.add(badge);
  const revs = (rpm, time) => { const n = (rpm - 5200) / 380, off = rpm > 8700 && time * 14 % 1 < .5; for (let k = 0; k < 9; k++) leds[k].visible = n > k && !off; }, lit = [glowMat([.35, 1.5, .45]), glowMat([1.8, .62, .05]), glowMat([2.4, .04, .03])];
  Y.add('gloss', rbox(.132, .0095, .005, .0022).translate(0, .0425, FZ), 1); for (let k = 0; k < 9; k++) { const g = () => rbox(.0100, .0046, .002, .001, 1).translate((4 - k) * .0137, .0425, FZ - .0028); Y.add('satin', g().translate(0, 0, .0006), 1); const m = new THREE.Mesh(g(), lit[k < 4 ? 0 : k < 7 ? 1 : 2]); m.visible = false; m.name = 'shift'; leds.push(m); spin.add(m); }
  Y.sweep('weave', [[.092, .020, .020], [.126, .026, .026], [.150, .040, .040]], t => .026 + .012 * t, .0028, { up: [0, 0, 1], flat: 4 }); Y.build(S, spin); G.build(glowing, spin); nearest(spin);
  return { piv, spin, revs };
}
