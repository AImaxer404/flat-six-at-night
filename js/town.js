// Old Town Expressway: a raised road between old brick and concrete apartment blocks, with big leafy trees along the parapet.
import * as THREE from 'three';
import { U, CYC, TOWN, within, PROP_VERT, PROP_FRAG } from './shaders.js';

export function buildTown({ scene, add, Kit, strip, wall, props, bMat, glow, every, zones, steel, dark, grow, tC, tC2 }) {
  let seed = 4711; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, [t0, t1] = TOWN[0], town = s => within(TOWN, s), pick = a => a[rnd() * a.length | 0];
  const mat = (defines, extra) => new THREE.ShaderMaterial({ vertexShader: PROP_VERT, fragmentShader: PROP_FRAG, defines, side: THREE.DoubleSide, uniforms: { ...U, tSign: { value: null }, ...extra } });

  // ---------- the edge of the road: concrete parapet with a steel rail on top ----------
  const L = -8.75, R = 25.35, m = wall([strip([[L, 0], [L, 1.02], [L - .05, 1.1], [L - .32, 1.1], [L - .32, 0]].reverse(), 6), strip([[R + .32, 0], [R + .32, 1.1], [R + .05, 1.1], [R, 1.02], [R, 0]].reverse(), 6),
    strip([[L - .10, 1.42], [L - .10, 1.52], [L - .20, 1.52], [L - .20, 1.42]].reverse(), 4), strip([[R + .20, 1.42], [R + .20, 1.52], [R + .10, 1.52], [R + .10, 1.42]].reverse(), 4), strip([[L - .12, 1.08], [L - .12, 1.44]].reverse(), 5), strip([[R + .12, 1.08], [R + .12, 1.44]], 5)], 3);
  zones.push({ m, R: TOWN });
  // tall street lights with a bent arm, standing on the parapet and leaning over the road
  const lk = new Kit(), arm = [[0, 1.1], [0, 7.6], [.10, 8.5], [.42, 9.15], [.95, 9.5], [1.75, 9.6]]; for (let i = 0; i < arm.length - 1; i++) lk.bar([arm[i][0], arm[i][1], 0], [arm[i + 1][0], arm[i + 1][1], 0], i ? .10 : .15, [.40, .41, .40]);
  lk.box(2.1, 9.58, 0, .85, .15, .34, dark).box(2.1, 9.49, 0, .66, .06, .26, [1, .68, .30], 26); const ls = every(48, 24, town, s => s);
  add(lk.inst(ls.flatMap(s => [[-8.8, 0, s, 1], [25.4, 0, s, -1]]), props)); ls.forEach(s => { for (const x of [-6.7, 23.3]) glow(x, 9.38, s, 1.5, .95, .36, 3.6); });

  // ---------- buildings: real slabs, balconies and stairs, windows in the shader ----------
  const fm = mat({ TOWN: 1 }, { tC: { value: tC }, tC2: { value: tC2 }, tShop: { value: null } }), F = 3.05;
  const quad = (k, a, b, h0, h1, st, col) => {                 // an upright wall from a to b ([x, z], left to right seen from outside)
    const o = k.p.length / 3, w = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / w, 0, (b[0] - a[0]) / w];
    for (const [p, h, u] of [[a, h0, 0], [b, h0, w], [b, h1, w], [a, h1, 0]]) { k.p.push(p[0], h, p[1]); k.n.push(...n); k.c.push(...col); k.e.push(st); k.u.push(u, h); } k.i.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  // body: the front looks at the road (+x), "end" at the driver coming towards it (+z)
  const body = (k, W, D, H, col, front, end, back = end) => { const x = W / 2, z = D / 2; quad(k, [x, z], [x, -z], 0, H, front, col); quad(k, [-x, z], [x, z], 0, H, end, col); quad(k, [x, -z], [-x, -z], 0, H, back, col); quad(k, [-x, -z], [-x, z], 0, H, 0, col); k.box(0, H, 0, W - .05, .1, D - .05, [.16, .16, .16]);
    for (const [a, b, c, d] of [[x - .1, 0, .2, D], [-x + .1, 0, .2, D], [0, z - .1, W, .2], [0, -z + .1, W, .2]]) k.box(a, H + .45, b, c, .9, d, col); return k; };
  const top = (k, H, x, z, o = 1) => { k.box(x, H + 1.7, z, 4.2, 3.4, 5, k.col).box(x, H + 3.5, z, 4.6, .25, 5.4, k.col); if (o & 1) k.cyl(x - .3, H + 4.7, z, 1.15, 1.15, 2.1, [.42, .43, .43]); if (o & 2) { k.box(x + 1, H + 7, z + 1.6, .07, 7, .07, steel).box(x + 1, H + 9.6, z + 1.6, .05, .05, 1.7, steel).box(x + 1, H + 8.8, z + 1.6, .05, .05, 1.2, steel); } return k.box(-x, H + .8, -z * .6, 1.7, 1.2, 1.1, [.4, .41, .41]).box(-x, H + .8, -z * .6 + 2, 1.7, 1.2, 1.1, [.4, .41, .41]); };
  const kit = col => { const k = new Kit(); k.col = col; return k; }, brick = [.52, .245, .125], tan = [.50, .345, .21], conc = [.44, .42, .37], pale = [.56, .54, .49], grey = [.30, .31, .32];
  const P = {
    // brick tower with small punched windows
    tower(n = 11) { const k = kit(brick), H = .6 + n * F; body(k, 14.5, 20.3, H, brick, 1, 1); for (const y of [.6 + F * 1, H - .05]) k.box(0, y, 0, 14.8, .28, 20.6, conc); return top(k, H, -2, 3, 3); },
    slab(n = 9) { const k = kit(tan), H = .6 + n * F; body(k, 11.6, 31.9, H, tan, 1, 5); k.box(0, H, 0, 11.9, .3, 32.2, conc); return top(k, H, -2, -9, 1); },
    // long block with a balcony for every flat
    balcony(n = 8, col = conc) { const k = kit(col), H = .6 + n * F, W = 11, D = 36, x = W / 2; body(k, W, D, H, col, 2, 5); for (let f = 0; f < n; f++) { const y = .6 + f * F; k.box(x + .75, y - .07, 0, 1.5, .16, D, col).box(x + 1.44, y + .55, 0, .12, 1.05, D, col); } for (let q = 0; q <= D / 6; q++) k.box(x + .72, .6 + n * F / 2, -D / 2 + q * 6, 1.38, n * F, .12, col); k.box(x + .8, H + .1, 0, 1.7, .2, D + .1, col); return top(k, H, -2, 8, 3); },
    // block with open corridors on the road side and a stair tower
    corridor(n = 7) { const k = kit(pale), H = .6 + n * F, W = 10, D = 30, x = W / 2; body(k, W, D, H, pale, 3, 5); for (let f = 0; f < n; f++) { const y = .6 + f * F; k.box(x + .7, y - .07, 0, 1.4, .18, D, pale); if (f) { k.box(x + 1.36, y + 1.08, 0, .07, .07, D, steel).box(x + 1.36, y + .42, 0, .05, .72, D, [.30, .33, .33]); } } for (let q = 0; q <= D / 6; q++) k.box(x + 1.2, H / 2, -D / 2 + q * 6, .3, H, .3, pale); k.box(x + .8, H + .1, 0, 1.7, .2, D, pale).box(x + .2, H / 2 + 1.4, D / 2 + 1.9, 4.2, H + 2.8, 3.8, pale); for (let f = 0; f < n; f++) k.box(x + 2.33, 2.1 + f * F, D / 2 + 1.9, .06, 1.1, 1.3, [1, .84, .58], 20.32 + .1 * (f % 3)); return top(k, H, -2, -6, 2); },
    white(n = 14) { const k = kit(pale), H = .6 + n * F; body(k, 13, 18.2, H, pale, 6, 5); for (let f = 0; f <= n; f++) k.box(.2, .6 + f * F - .1, 0, 13, .2, 18.3, pale); return top(k, H, -1, 2, 3); },
    // dark glass front behind concrete fins, blank concrete end wall
    fins(n = 12) { const k = kit(pale), H = .6 + n * F, W = 15, D = 24, x = W / 2; body(k, W, D, H, pale, 4, 5); for (let q = 0; q <= D / 1.5; q++) k.box(x + .22, H / 2, -D / 2 + q * 1.5, .44, H, .14, q % 4 ? [.13, .12, .11] : pale); for (let f = 1; f <= n; f++) k.box(x + .06, .6 + f * F - .2, 0, .14, .5, D, [.05, .05, .055]); return top(k, H, -2, 3, 1); },
    office(n = 5) { const k = kit(conc), H = .6 + n * F, W = 14, D = 24, x = W / 2; body(k, W, D, H, conc, 6, 6); for (let f = 0; f <= n; f++) k.box(.25, .6 + f * F - .05, .25, W + .5, .55, D + .5, conc); return top(k, H, -2, 5, 1); },
    shed() { const k = kit(grey), W = 20, D = 27, H = 7.5, x = W / 2, z = D / 2, c = [.30, .32, .33]; quad(k, [x, z], [x, -z], 0, H, 6, c); quad(k, [-x, z], [x, z], 0, H, 6, c); quad(k, [x, -z], [-x, -z], 0, H, 6, c);
      for (const [a, b] of [[z, 1], [-z, -1]]) { const o = k.p.length / 3; for (const [px, py] of [[-x, H], [x, H], [0, H + 4.2]]) { k.p.push(px, py, a); k.n.push(0, 0, b); k.c.push(...c); k.e.push(6); k.u.push(px, py); } k.i.push(o, o + 1, o + 2); }
      k.bar([x + .5, H - .1, 0], [0, H + 4.3, 0], .1, c); for (const q of [1, -1]) { const g = new THREE.BoxGeometry(Math.hypot(x + .6, 4.4), .16, D + 1); g.rotateZ(-q * Math.atan2(4.4, x + .6)); g.translate(q * (x + .6) / 2, H + 2.1, 0); k.add(g, [.24, .26, .27], 0); }
      for (const a of [-8, 0, 8]) k.box(x + .05, 2.4, a, .12, 4.8, 5.6, [.10, .11, .12]).box(x + .5, 5.4, a, .3, .16, .5, [1, .84, .6], 23); return k; },
  };
  const depth = { tower: 20.3, slab: 31.9, balcony: 36, corridor: 36, white: 18.2, fins: 24, office: 24, shed: 27 }, half = { tower: 7.3, slab: 5.8, balcony: 7, corridor: 6.6, white: 6.6, fins: 7.8, office: 7.4, shed: 10 };
  const make = [['tower', 11], ['tower', 14], ['slab', 9], ['balcony', 8], ['balcony', 11, tan], ['corridor', 7], ['corridor', 10], ['white', 14], ['fins', 12], ['office', 5], ['shed']], at = make.map(() => []), av = make.map(() => []), gaps = [];
  for (const sd of [-1, 1]) { let bag = []; for (let s = t0 + 22; s < t1 - 34;) {
    if (!bag.length) { bag = make.map((_, i) => i); for (let i = bag.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; [bag[i], bag[j]] = [bag[j], bag[i]]; } }
    const i = bag.pop(), [n] = make[i], D = depth[n], x = (sd < 0 ? -21 : 37.5) + sd * (rnd() * rnd() * 13 + half[n]); if (s + D > t1 - 20) break; at[i].push([x, -1.5 - rnd() * 1.5, s + D / 2, -sd]); av[i].push([rnd(), .82 + rnd() * .36, .24 + rnd() * .28]); const g = rnd() < .35 ? 14 + rnd() * 16 : 4 + rnd() * 7; if (g > 9) gaps.push([sd, s + D, g]); s += D + g; } }
  make.forEach(([n, ...a], i) => at[i].length && add(P[n](...a).inst(at[i], fm, av[i])));
  // a second and third row behind them, so there is always city between the blocks
  const bp = [], bv = []; for (let s = t0 - 40; s < t1 - 60; s += 13) for (const sd of [-1, 1]) { const w = 14 + rnd() * 20, h = 18 + rnd() * rnd() * 62; bp.push([(sd < 0 ? -62 : 78) + sd * rnd() * 150, 0, s + rnd() * 9, 1]); bv.push([w, h, 14 + rnd() * 24]); if (h > 62) glow(bp.at(-1)[0], h + 2, bp.at(-1)[2], 2.6, .1, .05, -6); }
  add(new Kit().add(new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), [1, 1, 1]).inst(bp, bMat, bv));

  // ---------- trees ----------
  const c = document.createElement('canvas'); c.width = c.height = 1024; const y = c.getContext('2d'); y.lineCap = 'round';
  for (let q = 0; q < 4; q++) { const ox = q % 2 * 512 + 256, oy = (q >> 1) * 512 + 256; y.save(); y.beginPath(); y.rect(ox - 254, oy - 254, 508, 508); y.clip(); const tips = [];
    for (let i = 0; i < 10; i++) { let a = rnd() * 6.283, px = ox, py = oy; for (let k = 0; k < 4; k++) { a += (rnd() - .5) * .9; const nx = px + Math.cos(a) * 52, ny = py + Math.sin(a) * 52; y.strokeStyle = '#2c2318'; y.lineWidth = 6 - k * 1.3; y.beginPath(); y.moveTo(px, py); y.lineTo(nx, ny); y.stroke(); px = nx; py = ny; tips.push([px, py, a]); } }
    for (let i = 0; i < 330; i++) { const [tx, ty, ta] = tips[rnd() * tips.length | 0], X = tx + (rnd() - .5) * 92, Y = ty + (rnd() - .5) * 92, r = 17 + rnd() * 15, f = i / 330; if (Math.hypot(X - ox, Y - oy) > 230) continue; y.save(); y.translate(X, Y); y.rotate(ta + (rnd() - .5) * 2.4); y.scale(1, .5 + rnd() * .5);
      const h = 62 + rnd() * 34, l = 30 + f * 26 + rnd() * 8, g = y.createLinearGradient(-r, 0, r, 0); g.addColorStop(0, `hsl(${h} 38% ${l - 10}%)`); g.addColorStop(1, `hsl(${h - 8} 42% ${l + 6}%)`); y.fillStyle = g; y.beginPath(); y.moveTo(-r, 0); y.quadraticCurveTo(-r * .2, -r * .62, r, 0); y.quadraticCurveTo(-r * .2, r * .62, -r, 0); y.fill(); y.strokeStyle = `hsl(${h} 40% ${l + 14}%)`; y.lineWidth = 1.2; y.beginPath(); y.moveTo(-r, 0); y.lineTo(r * .8, 0); y.stroke(); y.restore(); } y.restore(); }
  const lt = new THREE.CanvasTexture(c); lt.premultiplyAlpha = true; lt.anisotropy = 4; const leaf = mat({ TREE: 1, LEAF: 1 }, { tSign: { value: lt } });
  const T = [], Tv = []; const tree = (x, s, k = 1) => { T.push([x, -3.2 - rnd() * 1.2, s, rnd() < .5 ? -1 : 1]); Tv.push([(1.05 + rnd() * .45) * k, 1, rnd()]); };
  for (const sd of [-1, 1]) for (let s = t0 + 16; s < t1 - 30;) { const n = 1 + (rnd() * 4 | 0); for (let i = 0; i < n && s < t1 - 30; i++) { tree(sd < 0 ? -13.4 - rnd() * 1.6 : 30 + rnd() * 1.6, s); s += 7 + rnd() * 5; } s += rnd() < .4 ? 26 + rnd() * 34 : 9 + rnd() * 12; }
  for (const [sd, s, g] of gaps) tree(sd < 0 ? -21 - rnd() * 7 : 38 + rnd() * 7, s + g / 2, 1.15);
  const far = { main: [70, 220], refl: [0, 60] }; for (let q = 0; q < 3; q++) { const k = grow(190, { rnd, tall: 1 }), sel = T.map((_, i) => i).filter(i => i % 3 === q); add(k.row(k.far, leaf, sel.map(i => T[i]), sel.map(i => Tv[i]), far)); }
}
