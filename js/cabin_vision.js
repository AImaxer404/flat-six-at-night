// Mercedes-AMG Vision GT cabin: one red leather wing that runs from door to door over a carbon spine, a single curved display, four jet vents and a floating bridge.
// Points are [x, y, z] in car space.
import * as THREE from 'three';
import { buildCockpit } from './cockpit.js';
import { AREAS, areaAt, curve, slope, wrap, CYC } from './shaders.js';
import { floor, pedals, seats, lining } from './cabin_base.js';
import { cabinKit, install, nearest, glowMat, legend, rbox, Trim, FONT } from './trim.js';

const EX = .34, RED = '#ff3423';
export function visionCabin(car, bodyG, inHole, roof) {
  const kit = cabinKit({ amb: [.40, .012, .009], glow: `{ vec3 a=vec3(abs(vM.x),vM.yz), na=vec3(Nm.x*sign(vM.x),Nm.yz);
    q+=vec3(1.,.90,.86)*(glowAt(a,na,vec3(.640,.838,clamp(a.z,-.7,.22)),.0016)+glowAt(vM,Nm,vec3(clamp(vM.x,-.56,.56),.826,.300),.0020)+glowAt(vM,Nm,vec3(clamp(vM.x,-.08,.52),.786,.280),.0022))
      +vec3(1.,.05,.03)*(glowAt(vM,Nm,vec3(clamp(vM.x,-.60,.60),.700,.300),.0014)+glowAt(vM,Nm,vec3(0.,.585,clamp(vM.z,-.4,.28)),.0016)+glowAt(vM,Nm,vec3(0.,.655,.250),.0008)); }` });
  const mat = kit.mat, S = {
    hide: mat([.40, .014, .010], 'leather', .055, .50, { rough: .46 }), rib: mat([.30, .010, .008], 'perf', .042, .55, { rough: .55 }), black: mat([.030, .029, .031], 'suede', .070, .45, { rough: .95, sheen: 1.0, cav: .9 }), suede: mat([.045, .043, .046], 'suede', .070, .45, { rough: .95, sheen: 1.1, cav: .9 }), carpet: mat([.034, .030, .030], 'suede', .022, 1.0, { rough: 1, sheen: .8 }),
    weave: mat([.052, .052, .057], 'weave', .030, .30, { rough: .22, metal: .25, coat: .8 }), gloss: mat([.008, .008, .010], 'brush', .06, .03, { rough: .10, cav: 0 }), satin: mat([.075, .075, .082], 'brush', .05, .10, { rough: .38, metal: .6, cav: .6 }), metal: mat([.56, .56, .57], 'brush', .05, .08, { rough: .22, metal: 1, cav: .5 }),
    red: mat([.55, .012, .008], 'brush', .05, .05, { rough: .25, cav: .3 }), mark: mat([.85, .85, .85], 'brush', .05, 0, { rough: .5, cav: 0 }), thread: mat([.62, .60, .58], 'brush', .02, .1, { rough: .8, cav: .3 }) };
  const cockpit = buildCockpit(car, bodyG), P = cockpit.parts, I = new Trim(), L = new Trim(), one = { one: 1 }, glowing = { white: glowMat([1.25, 1.18, 1.12]), line: glowMat([1.8, .05, .03]) };
  const txt = (x, t, X, Y, s, c = '#f2efee', w = 600, m) => { x.font = `${w} ${s}px ${FONT}`; x.fillStyle = c; x.fillText(t, X, Y, m); };
  P.nav.visible = P.climate.visible = false; cockpit.cab.children.forEach(o => { if (/Tube|Torus/.test(o.geometry.type)) o.visible = false; });

  // ---------- the wing: one leather sweep, door to door ----------
  const DX = z => Math.max(.60, z > .47 ? .66 - (z - .47) * 1.2 : inHole(z)) + .022, both = h => [...h, ...h.slice(0, -1).reverse().map(p => [-p[0], p[1], p[2]])];
  const wing = both([...[-.84, -.60, -.35, -.10, .08].map(z => [DX(z) - .038, .868, z]), [DX(.20) - .055, .866, .20], [.585, .860, .300], [.490, .855, .354], [.300, .852, .378], [0, .851, .386]]), W = new THREE.CatmullRomCurve3(wing.map(p => new THREE.Vector3(...p)), false, 'centripetal');
  const beside = (t, o, y) => { const p = W.getPoint(t), d = W.getTangent(t), l = Math.hypot(d.x, d.z); return [p.x + d.z / l * o, p.y + y, p.z - d.x / l * o]; }, side = beside(.5, 1, 0)[2] < 0 ? 1 : -1, by = (t, o, y) => beside(t, o * side, y);   // o: metres towards the driver
  const span = t => .5 - .5 * Math.cos(Math.min(1, Math.max(0, (Math.abs(t - .5) - .16) / .14)) * Math.PI);          // 0 across the dash, 1 along the doors
  I.sweep('hide', wing, t => .052 - .018 * span(t), t => .0135 + .006 * span(t), { one: 1, n: 150, k: 20, flat: 2.5 });
  I.seam('thread', t => { const u = .05 + t * .90; return by(u, .028 * (1 - .45 * span(u)), .0122 + .006 * span(u)); }, { one: 1, len: .008, gap: .004, r: .0009 });
  L.tube('white', Array.from({ length: 91 }, (_, k) => { const t = .03 + .94 * k / 90; return by(t, .043 - .012 * span(t), -.0135 - .006 * span(t)); }), .0016, { one: 1, n: 260 });
  // deck between the wing and the windscreen, and the filler under each screen pillar
  I.sheet('suede', 60, 10, (i, j) => { const u = i * 2 - 1, z = .385 + (.70 - .385) * j, w = Math.max(.60, z > .47 ? .66 - (z - .47) * .9 : inHole(z)) + .02, s = Math.pow(Math.abs(u), 2.6); return [u * Math.min(.725, w), .838 - .006 * j - .012 * s, z - .035 * s]; }, 1);
  I.sweep('suede', [.625, .58, .52, .45, .36, .27, .20].map(z => [Math.max(.36, inHole(z)) - .030, .862 - .03 * Math.max(0, z - .5), z]), t => .050 - .022 * t, .013, { n: 30, flat: 2.6 });

  // ---------- behind and below it: fluted red leather, the carbon spine, dark knee roll ----------
  const across = (i, z, y) => { const s = Math.pow(Math.abs(i), 3.2); return [i * .70, y, z - .085 * s]; };
  I.sheet('weave', 40, 8, (i, j) => across(i * 2 - 1, .392 - .012 * Math.sin(j * Math.PI), .850 - .125 * j), 1);
  I.pad('hide', 90, 10, (i, j) => { const p = across(-.93 + i * .72, .374 + .010 * j, .832 - .092 * j); return p; }, .013, 1, 7);
  const spine = both([[DX(-.70) - .020, .700, -.70], [DX(-.45) - .034, .702, -.45], [DX(-.15) - .044, .712, -.15], [DX(.08) - .046, .722, .08], [.600, .727, .235], [.500, .728, .312], [.300, .727, .336], [0, .726, .342]]), C = new THREE.CatmullRomCurve3(spine.map(p => new THREE.Vector3(...p)), false, 'centripetal'), cs = (t, o, y) => { const p = C.getPoint(t), d = C.getTangent(t), l = Math.hypot(d.x, d.z); return [p.x + d.z / l * o * side, p.y + y, p.z - d.x / l * o * side]; };
  I.sweep('weave', spine, .040, .0095, { one: 1, n: 120, k: 16, flat: 2.8 }); I.tube('metal', Array.from({ length: 61 }, (_, k) => cs(.03 + k / 60 * .94, .0405, .001)), .0013, { one: 1, n: 160 }); L.tube('line', Array.from({ length: 61 }, (_, k) => cs(.05 + k / 60 * .90, .032, -.0115)), .0013, { one: 1, n: 160 });
  I.sheet('hide', 60, 16, (i, j) => { const a = -1.25 + j * 2.85; return across(i * 2 - 1, .372 - .050 * Math.cos(a) + .03 * j, .672 - .050 * Math.sin(a)); }, 1); I.sheet('carpet', 30, 6, (i, j) => [(i * 2 - 1) * .70, .628 - .30 * j, .37 + .36 * j], 1);

  // ---------- the display: one pane from the driver to the middle of the car ----------
  const DW = .68, DH = .090, BOW = .034, cl = cockpit.cl; cl.c.width = 1664; cl.c.height = 220;
  { const g = new THREE.PlaneGeometry(DW, DH, 40, 1), q = g.attributes.position; for (let i = 0; i < q.count; i++) q.setZ(i, BOW * Math.pow(q.getX(i) / DW * 2, 2)); P.cluster.geometry.dispose(); P.cluster.geometry = g; P.cluster.position.set(.225, .7885, .322); P.cluster.rotation.set(-.15, Math.PI, 0, 'YXZ'); P.cluster.updateMatrix();
    const at = (x, y, o) => new THREE.Vector3(x, y, BOW * Math.pow(x / DW * 2, 2) + o).applyMatrix4(P.cluster.matrix).toArray(), X = DW / 2 + .007, Y = DH / 2 + .0055, c = .012, loop = [];
    I.sheet('gloss', 40, 2, (i, j) => at((i * 2 - 1) * X, (j * 2 - 1) * Y, -.003), 1); I.sheet('satin', 40, 5, (i, j) => { const a = j * Math.PI; return at((i * 2 - 1) * (X - .002), Math.cos(a) * (Y - .001), -.004 - .013 * Math.sin(a)); }, 1);
    const edge = (x0, y0, x1, y1, n) => { for (let k = 0; k < n; k++) loop.push(at(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n, -.0025)); }; edge(-X + c, Y, X - c, Y, 20); edge(X - c * .2, Y - c * .2, X, -Y + c, 3); edge(X - c * .2, -Y + c * .2, -X + c, -Y, 20); edge(-X + c * .2, -Y + c * .2, -X, Y - c, 3); loop.push(at(-X + c * .2, Y - c * .2, -.0025)); I.tube('metal', loop, .0015, { one: 1, loop: 1, n: 220 });
    for (const x of [-.16, .16]) I.sweep('metal', [at(x, -.03, -.016), [.225 - x, .752, .362], [.225 - x, .735, .372]], .012, .006, { one: 1, flat: 3 }); }
  // white and red: revs along the top, gear in front of you, the road at the inner end
  const REV = 9.4, bar = (x, r) => 60 + 1010 * r / REV;
  cockpit.screen = null; cockpit.face = (G, cars) => {
    const x = cl.x, MX = 563; x.fillStyle = '#050405'; x.fillRect(0, 0, 1664, 220); x.textAlign = 'center'; x.textBaseline = 'middle';
    const r = Math.min(REV, G.rpm / 1000), hot = r > 8.6; for (let k = 0; k < 47; k++) { const v = (k + .5) / 47 * REV, on = v <= r; x.fillStyle = on ? (hot || v > 8.2 ? '#ff2414' : v > 6.6 ? '#ff8f7e' : '#ffffff') : (v > 8.2 ? '#4a0e0a' : '#232123'); x.fillRect(60 + k * 1010 / 47, 14 + 6 * Math.max(0, 1 - v / 4), 17, 30 - 6 * Math.max(0, 1 - v / 4)); }
    for (let k = 1; k <= 9; k++) txt(x, k, bar(x, k), 60, 20, k > 8 ? RED : '#9d9797', 600);
    txt(x, G.v < 1 && G.thr < .1 ? 'N' : G.gear, MX, 134, 124, hot ? '#ff2414' : '#ffffff', 700); x.fillStyle = RED; x.fillRect(MX - 92, 84, 3, 100); x.fillRect(MX + 89, 84, 3, 100);
    txt(x, Math.round(G.v * 3.6), 752, 122, 92, '#ffffff', 700); txt(x, 'km/h', 868, 136, 28, '#b5adac', 500);
    const R = G.race, RX = 350; if (R) { const left = Math.max(0, R.to - G.s); txt(x, 'P' + R.pos, RX - 58, 118, 84, RED, 700, 130); txt(x, 'of ' + R.total, RX + 62, 104, 28, '#b5adac', 500, 100); txt(x, left > 950 ? (left / 1000).toFixed(1) + ' km' : Math.round(left / 10) * 10 + ' m', RX + 62, 140, 34, '#ffffff', 600, 118); x.fillStyle = '#2b2728'; x.fillRect(RX - 115, 168, 230, 7); x.fillStyle = RED; x.fillRect(RX - 115, 168, 230 * Math.min(1, Math.max(0, 1 - left / R.len)), 7); }
    else { txt(x, G.combo > 1 ? '×' + G.combo + ' RUN' : 'RUN', RX - 72, 90, 28, RED, 700, 100); txt(x, 'best ' + G.best.toLocaleString(), RX + 45, 91, 22, '#b5adac', 500, 130); txt(x, Math.round(G.score).toLocaleString(), RX, 132, 58, '#ffffff', 700, 230); if (G.combo) { x.fillStyle = RED; x.fillRect(RX - 115, 164, 230 * Math.max(0, G.comboT / 5.5), 5); } }
    // pedals: thin bars either side of the pane's main field
    for (const [X, v, c] of [[92, G.thr, '#ffffff'], [114, G.brk, '#ff2414']]) { x.fillStyle = '#232123'; x.fillRect(X, 88, 9, 100); x.fillStyle = c; x.fillRect(X, 188 - 100 * Math.min(1, v || 0), 9, 100 * Math.min(1, v || 0)); }
    const nx = AREAS[(areaAt(G.s) + 1) % AREAS.length], far = wrap(nx[0] - G.s); txt(x, nx[1], 1010, 104, 30, '#ffffff', 600, 190); txt(x, far > 950 ? (far / 1000).toFixed(1) + ' km' : Math.round(far / 50) * 50 + ' m', 1010, 142, 30, RED, 600, 190);
    // road ahead, lying on its side: the car is at the left, the road runs to the right
    x.save(); x.beginPath(); x.rect(1130, 0, 534, 220); x.clip(); x.translate(1190, 110); const c0 = curve(G.s), m0 = slope(G.s), Q = d => [d * .40, (curve(G.s + d) - c0 - m0 * d) * .40]; x.lineCap = x.lineJoin = 'round';
    for (const [o, c, w] of [[-34, '#3a2422', 2], [34, '#3a2422', 2], [0, '#5c100a', 22], [0, '#ff4a38', 3]]) { x.beginPath(); for (let d = -150; d <= 1250; d += 35) { const [X, Y] = Q(d); d > -150 ? x.lineTo(X, Y + o) : x.moveTo(X, Y + o); } x.strokeStyle = c; x.lineWidth = w; x.stroke(); }
    for (const c of cars) { let d = c.s - G.s; if (d < -CYC / 2) d += CYC; if (d > -140 && d < 1200) { const [X, Y] = Q(d); x.fillStyle = c.bot ? '#ffd23c' : '#ffffff'; x.beginPath(); x.arc(X, Y + c.x * 1.7, c.bot ? 6.5 : 4.6, 0, 7); x.fill(); } } x.fillStyle = '#fff'; x.beginPath(); x.moveTo(15, G.x * 1.7); x.lineTo(-10, G.x * 1.7 - 11); x.lineTo(-4, G.x * 1.7); x.lineTo(-10, G.x * 1.7 + 11); x.fill(); x.restore(); cl.t.needsUpdate = true;
  };

  // ---------- four jets in a cross ----------
  for (const [x, y] of [[0, .704], [.047, .657], [-.047, .657], [0, .610]]) { const d = [.30, .52, -1], at = [x, y, .292], q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...d).normalize()); I.vent(at, d, .0268, { one: 1, lit: 'line', L }); I.add('weave', new THREE.LatheGeometry([[.0306, -.004], [.0330, -.014], [.0330, -.040], [.022, -.085], [.004, -.105]].map(p => new THREE.Vector2(...p)), 32).rotateX(Math.PI / 2).applyQuaternion(q).translate(...at), 1); I.add('metal', new THREE.ConeGeometry(.0058, .017, 20).rotateX(Math.PI / 2).applyQuaternion(q).translate(...at), 1); }
  I.sweep('satin', [[0, .657, .300], [0, .672, .345]], .012, .012, one);

  // ---------- floating bridge: one rotary and the start button ----------
  const bridge = [[0, .560, .372], [0, .566, .300], [0, .589, .225], [0, .587, .110], [0, .568, -.06], [0, .540, -.24], [0, .505, -.42], [0, .43, -.56]];
  I.sweep('hide', bridge, t => .047 + .008 * Math.sin(t * Math.PI), .0085, { one: 1, n: 60, k: 20, flat: 3 }); for (const s of [1, -1]) { I.tube('metal', bridge.map((p, k) => [s * (.0485 + .008 * Math.sin(k / 7 * Math.PI)), p[1] - .001, p[2]]), .0016, one); L.tube('line', bridge.slice(1, 7).map(p => [s * .034, p[1] - .0105, p[2]]), .0014, one); I.seam('thread', t => [s * .037, .5945 - .043 * Math.pow(Math.max(0, t), 1.6), .06 - t * .34], one); }
  I.sheet('black', 16, 24, (i, j) => { const a = (i * 2 - 1); return [a * .125, .470 + .020 * (1 - a * a) - .10 * Math.pow(Math.abs(a), 6), .42 - j * 1.25]; });
  const BM = new THREE.Matrix4().makeRotationX(.05).setPosition(0, .5982, .206); I.add('weave', rbox(.078, .004, .124, .0018).applyMatrix4(BM), 1);
  I.dial(BM, 0, -.018, .0215, .017, { one: 1, n: 40, top: 'gloss', a: .5 }); L.add('white', new THREE.TorusGeometry(.0285, .0009, 5, 44).rotateX(Math.PI / 2).translate(0, .0026, -.018).applyMatrix4(BM), 1);
  I.add('metal', new THREE.CylinderGeometry(.0175, .0185, .005, 36).translate(0, .0035, .034).applyMatrix4(BM), 1); I.add('red', new THREE.CylinderGeometry(.0145, .0150, .006, 32).translate(0, .0055, .034).applyMatrix4(BM), 1); L.add('line', new THREE.TorusGeometry(.0205, .0009, 5, 40).rotateX(Math.PI / 2).translate(0, .0026, .034).applyMatrix4(BM), 1);
  { const d = legend(.030, .030, 128, (x, w, h) => { txt(x, 'START', w / 2, h / 2, 34, '#ffffff', 700); }, .9); d.geometry.rotateY(Math.PI).rotateX(-Math.PI / 2).rotateY(Math.PI).translate(0, .0088, .034).applyMatrix4(BM); bodyG.add(d); }

  // ---------- doors: the wing and the spine carry on, with ribbed leather between them ----------
  const D = (z, y, o = 0) => [DX(z) - o - .012 * Math.sin(Math.max(0, Math.min(1, (.885 - y) / .5)) * Math.PI), y, z];
  I.sheet('black', 36, 20, (i, j) => D(.54 - i * 1.42, .30 + j * .575)); I.pad('hide', 90, 12, (i, j) => { const z = .27 - i * 1.05; return D(z, .842 - j * (.112 - .012 * i), .008); }, .013, 0, 9);
  I.pad('rib', 60, 14, (i, j) => { const z = .30 - i * 1.06; return D(z, .694 - j * (.20 + .06 * Math.sin(i * Math.PI)), .008); }, .012);
  I.sweep('hide', [D(.115, .722, .055), D(.100, .772, .062), D(.030, .792, .062), D(-.060, .775, .062), D(-.080, .722, .055)], .0045, .011, { n: 40, flat: 3 });
  for (let k = 0; k < 2; k++) { const p = cs(.245 - k * .022, .010, .0125); I.add('metal', rbox(.020, .006, .030, .0025).translate(...p)); }

  floor(I); pedals(I, EX); seats(I, EX, 'hide', 'rib'); lining(I, roof);
  I.sweep('weave', [[EX, .726, .205], [EX, .716, .27], [EX, .700, .37]], t => .032 + .010 * t, t => .024 + .006 * t, { one: 1, flat: 3.4 });
  // a slim frameless mirror on a blade
  P.mirror.position.set(0, 1.118, .118); P.mirror.scale.set(.92, .74, 1); P.mirror.rotation.y = Math.PI - .12; I.frame(P.mirror, .244, .0425, { b: .0025, d: .008, back: .0052, r: .004 }); I.sweep('satin', [[0, 1.132, .126], [0, 1.160, .140], [0, 1.190, .128]], .011, .003, one);
  
  install(kit, S, glowing, I, L, bodyG, cockpit.cab);

  // ---------- steering wheel: a rounded rectangle, open at the top. Local -z faces the driver ----------
  const piv = new THREE.Group(), spin = new THREE.Group(), Y = new Trim(), G = new Trim(), UZ = { up: [0, 0, 1] }; piv.position.set(EX, .730, .150); piv.rotation.x = .32; piv.add(spin); bodyG.add(piv);
  const half = [[.070, .0800, .004], [.100, .0850, .001], [.132, .0810, -.001], [.1535, .0600, -.002], [.1600, .0250, -.003], [.1610, -.0150, -.003], [.1560, -.0550, -.002], [.1360, -.0790, 0], [.1000, -.0870, .002], [.050, -.0885, .003], [0, -.0888, .003]], K = new THREE.CatmullRomCurve3(both(half).map(p => new THREE.Vector3(...p)), false, 'centripetal');
  const fat = t => { const q = Math.min(t, 1 - t); return .0118 + .0052 * Math.exp(-Math.pow((q - .245) / .115, 2)); }, part = (m, a, b, g = 0, n = 34) => Y.sweep(m, Array.from({ length: 13 }, (_, k) => K.getPoint(a + (b - a) * k / 12).toArray()), t => fat(a + (b - a) * t) + g, t => (fat(a + (b - a) * t) + g) * 1.06, { one: 1, n, k: 20, flat: 2.5, ...UZ });
  part('weave', 0, .100, 0, 16); part('hide', .098, .385, .0004, 46); part('weave', .383, .617, 0, 26); part('hide', .615, .902, .0004, 46); part('weave', .900, 1, 0, 16);
  for (const t of [.099, .384, .616, .901]) { const r = fat(t) * 1.05, p = K.getPoint(t); Y.add('metal', new THREE.TorusGeometry(r, .0014, 8, 32).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), K.getTangent(t).normalize())).translate(p.x, p.y, p.z), 1); }
  for (const [a, b] of [[.115, .370], [.630, .885]]) Y.seam('thread', t => { const u = a + (b - a) * t, p = K.getPoint(u), d = K.getTangent(u), r = fat(u), l = Math.hypot(d.x, d.y), s = p.x * d.y - p.y * d.x > 0 ? 1 : -1; return [p.x - d.y / l * r * .78 * s, p.y + d.x / l * r * .78 * s, p.z - r * .72]; }, one);
  // spokes: a pair of drilled metal blades each side, and one down
  for (const s of [1, -1]) { const o = { one: 1, flat: 3.6, n: 22, k: 14, ...UZ }; Y.sweep('metal', [[.030 * s, .016, .004], [.080 * s, .020, .003], [.150 * s, .028, 0]], t => .0100 - .0025 * t, .0036, o); Y.sweep('metal', [[.030 * s, -.014, .004], [.080 * s, -.018, .003], [.150 * s, -.030, 0]], t => .0100 - .0025 * t, .0036, o); Y.sweep('metal', [[.014 * s, -.030, .004], [.016 * s, -.060, .003], [.022 * s, -.086, .002]], .0060, .0036, o);
    for (const [x, y] of [[.078, .0197], [.098, .0218], [.118, .0240], [.078, -.0178], [.098, -.0205], [.118, -.0240]]) Y.add('gloss', new THREE.CylinderGeometry(.0040 - (x - .078) * .02, .0040 - (x - .078) * .02, .0012, 18).rotateX(Math.PI / 2).translate(x * s, y, -.0012), 1);
    Y.sweep('metal', [[.066 * s, .030, .024], [.106 * s, .042, .028], [.134 * s, .062, .034]], t => .014 + .011 * t, .0022, { one: 1, flat: 4.5, n: 20, k: 12, ...UZ });
    // round satellite dials under the spokes
    const X = .066 * s, Q = -.0585; Y.add('metal', new THREE.TorusGeometry(.0190, .0020, 10, 44).translate(X, Q, -.0100), 1); Y.add('satin', new THREE.CylinderGeometry(.0190, .0165, .016, 36).rotateX(Math.PI / 2).translate(X, Q, -.0030), 1); Y.add('gloss', new THREE.CylinderGeometry(.0182, .0182, .002, 36).rotateX(Math.PI / 2).translate(X, Q, -.0108), 1); Y.sweep('satin', [[.040 * s, -.030, .006], [.056 * s, -.046, .004]], .008, .004, { one: 1, ...UZ }); G.add('line', new THREE.TorusGeometry(.0158, .00065, 4, 34).translate(X, Q, -.0121), 1);
    const d = legend(.030, .030, 192, (x, w, h) => { x.strokeStyle = '#8b8584'; x.lineWidth = 3; for (let k = 0; k < 9; k++) { const a = Math.PI * (.75 + k * 1.5 / 8); x.beginPath(); x.moveTo(w / 2 + Math.cos(a) * 82, h / 2 + Math.sin(a) * 82); x.lineTo(w / 2 + Math.cos(a) * 68, h / 2 + Math.sin(a) * 68); x.stroke(); } txt(x, s > 0 ? 'S+' : 'TC', w / 2, h / 2 - 2, 70, '#ffffff', 700); txt(x, s > 0 ? 'MODE' : '5 / 9', w / 2, h / 2 + 46, 25, '#ff6a58', 600); }, .85); d.position.set(X, Q, -.0122); spin.add(d); }
  // hub: a red leather disc in a metal ring
  Y.add('gloss', new THREE.CylinderGeometry(.0440, .0400, .024, 48).rotateX(Math.PI / 2).translate(0, 0, .003), 1); Y.add('metal', new THREE.TorusGeometry(.0425, .0026, 10, 56).translate(0, 0, -.0090), 1);
  Y.add('hide', new THREE.LatheGeometry([[.0405, .009], [.0395, .0120], [.034, .0142], [.022, .0160], [0, .0166]].map(p => new THREE.Vector2(...p)), 48).rotateX(-Math.PI / 2), 1); Y.seam('thread', t => [Math.cos(t * Math.PI * 2) * .0345, Math.sin(t * Math.PI * 2) * .0345, -.0144], one); Y.add('gloss', rbox(.056, .019, .004, .0018).translate(0, .001, -.0158), 1);
  { const b = legend(.054, .017, 432, (x, w, h) => { for (let k = 0; k < 4; k++) { x.fillStyle = ['#8f8a89', '#b9b4b2', '#dedad8', '#ff3423'][k]; x.beginPath(); const X = 18 + k * 30; x.moveTo(X + 34, 28); x.lineTo(X + 52, 28); x.lineTo(X + 18, h - 28); x.lineTo(X, h - 28); x.fill(); } txt(x, 'AMG', w * .68, h / 2 + 4, 104, '#ffffff', 700, 230); }, .85); b.position.set(0, .001, -.0181); spin.add(b); }
  Y.build(S, spin); G.build(glowing, spin); nearest(spin); return { cockpit, piv, spin };
}
