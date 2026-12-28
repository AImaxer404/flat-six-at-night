import * as THREE from 'three';
import { U, CYC, NCAR, follow, grade, CITY, BRIDGE, HILLS, TOWN, COOL, AREAS, areaAt, within, inTunnel, curve, slope } from './shaders.js';
import { buildWorld, additive } from './world.js';
import { createRush, lens } from './rush.js';
import { loadGLB, buildPlayer, prepTraffic, spawnMesh, TYPES } from './cars.js';
import { buildRacer } from './racer.js';
import { buildZ } from './zcar.js';
import { Post } from './post.js';
import { Sound } from './audio.js';
import { makeQuality } from './quality.js';
import { createSteering } from './steering.js';
import { FLEET, PAINTS, createGarage } from './garage.js';
import { view, measure, widen } from './stage.js';
import { createRace } from './race.js';
import { createRaceUI } from './raceui.js';
import { rivalFrom, createGantry } from './racekit.js';
import { createFriends } from './friends.js';
import { pattern, FLOW, SLOT } from './net.js';

const $ = i => document.getElementById(i), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('flatsix.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('flatsix.' + k, JSON.stringify(v)); } catch { } } };
const LANES = [-3.6, 0, 3.6], OPP = [13.7, 17.3, 20.9], touch = matchMedia('(pointer:coarse)').matches;

// ---------- renderer ----------
const canvas = $('c'); let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false }); } catch (e) { $('loadmsg').textContent = 'This game needs WebGL 2, which this browser has turned off.'; throw e; }
renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.info.autoReset = false; renderer.setClearColor(0x000000, 1);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, .15, 1600), mirror = new THREE.PerspectiveCamera();
const post = new Post(renderer, 2); const snd = new Sound();
const Q = { low: [.62, .4], medium: [1, .55], high: [1.5, .8], auto: [touch ? 1.1 : 1.5, .55] }; let quality = store.get('quality', 'auto'), scale = 1;
function resize() {
  const { w, h } = measure(), cap = Math.min(devicePixelRatio || 1, Q[quality][0]); let pw = Math.max(2, w * cap | 0), ph = Math.max(2, h * cap | 0); const mx = Math.min(1, Math.sqrt((quality === 'high' ? 3.4e6 : 2.1e6) / (pw * ph))) * scale; pw = pw * mx | 0; ph = ph * mx | 0;
  renderer.setPixelRatio(1); renderer.setSize(pw, ph, false); post.resize(pw, ph); camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
// a lost graphics context also wipes the signs and leaves that were painted at the start, so load again once it is back (at most once a minute)
canvas.addEventListener('webglcontextrestored', () => { const t = Date.now(); if (t - store.get('reset', 0) > 60e3) { store.set('reset', t); location.reload(); } });

// ---------- state ----------
const G = window.G = { mode: 'load', s: +store.get('start', 0) + 260, x: 0, v: 45, psi: 0, yaw: 0, beta: 0, steer: 0, thr: 0, brk: 0, gear: 4, rpm: 4000, shiftT: 0, auto: true, manual: false, cam: clamp(store.get('cam', 1) | 0, 0, 4), roll: 0, pitch: 0, scrape: 0, hit: 0, score: 0, combo: 0, comboT: 0, best: store.get('best', 0), top: 0, dist: 0, time: 0, lights: true, traffic: store.get('traffic', 'normal'), start: +store.get('start', 0) || 0, hud: true };
let player, garage, world, protos = {}, cars = [], opps = [];
const steering = createSteering(), road = { lane: 3.6, lanes: 3, edge: 6.38 }; G.feel = store.get('feel2', 'street'); steering.feel(G.feel);
const keys = {}, tk = { l: 0, r: 0, b: 0 };

// ---------- engine ----------
const RAT = [3.75, 2.38, 1.72, 1.34, 1.11, .96, .84], FIN = 4.27, RW = .352, MASS = 1450, RED = 9000;
const TQ = [[900, 230], [3000, 370], [5000, 430], [6300, 465], [8500, 436], [9000, 405], [9200, 0]];
const torque = r => { for (let i = 1; i < TQ.length; i++) if (r < TQ[i][0]) { const [a, b] = TQ[i - 1], [c, d] = TQ[i]; return lerp(b, d, clamp((r - a) / (c - a), 0, 1)); } return 0; };
// the best this engine can do at a speed, whatever the gear: bots accelerate by the same rules as you
const pull = (v, power) => { let F = 0; for (let g = 1; g <= 7; g++) { const r = rpmAt(v, g, 1); if (r < 8750) F = Math.max(F, torque(Math.max(r, 4200)) * RAT[g - 1]); } return Math.min(F * 1.12 * power * FIN * .9 / RW, MASS * 10.5) / MASS - .00036 * v * v - .12; };
// tall: longer gearing for the fastest cars, so they keep pulling where the others run out of revs
const tall = () => player.tall || 1, rpmAt = (v, g, f = tall()) => v / RW * RAT[g - 1] * FIN * f * 60 / (2 * Math.PI);
function shift(d) { const g = G.gear + d; if (g < 1 || g > 7 || G.shiftT > 0 || (d < 0 && rpmAt(G.v, g) > RED + 100)) return; G.gear = g; G.shiftT = .09; if (d > 0 && G.thr > .7 && G.rpm > 7200) { G.flame = .12; snd.pop(); } }

function input(dt) {
  let st = 0, th = 0, br = 0, hb = 0; const k = c => keys[c] ? 1 : 0;
  if (G.mode !== 'play' || G.demo) {                                  // autopilot for the title screen
    const near = all().filter(c => c.s - G.s > -7 && c.s - G.s < 80), free = l => 1 - near.reduce((a, c) => a + (Math.abs(c.x - LANES[l]) < 2.4 ? (90 - (c.s - G.s)) / 60 : 0), 0);
    G.aT = (G.aT || 0) - dt; if (G.aT < 0) { G.aT = .8; let b = G.aL ?? 1; for (let l = 0; l < 3; l++) if (Math.abs(l - (G.aL ?? 1)) < 2 && free(l) > free(b) + .25) b = l; G.aL = b; }
    const e = LANES[G.aL ?? 1] - G.x; st = clamp(e * .16 - G.psi * 3.2, -.5, .5); const ahead = near.filter(c => Math.abs(c.x - G.x) < 2.1 && c.s > G.s).sort((a, b) => a.s - b.s)[0]; const tgt = ahead && ahead.s - G.s < 26 ? ahead.v : 47; th = G.v < tgt ? .55 : 0; br = G.v > tgt + 4 ? .5 : 0;
  } else {
    st = (k('ArrowRight') | k('KeyD')) - (k('ArrowLeft') | k('KeyA')); th = k('ArrowUp') | k('KeyW'); br = k('ArrowDown') | k('KeyS'); hb = k('Space');
    if (touch && !th && !br) { th = tk.b ? 0 : 1; br = tk.b; } if (tk.l || tk.r) st = tk.r - tk.l;
    const gp = navigator.getGamepads?.()[0]; if (gp) { const a = gp.axes[0] || 0; if (Math.abs(a) > .12) st = Math.sign(a) * Math.pow((Math.abs(a) - .12) / .88, 1.4); th = Math.max(th, gp.buttons[7]?.value || 0); br = Math.max(br, gp.buttons[6]?.value || 0); hb = Math.max(hb, gp.buttons[0]?.pressed ? 1 : 0); }
  }
  G.want = -st; G.thr = damp(G.thr, th, 14, dt); G.brk = damp(G.brk, br, 18, dt); G.hb = hb;
}

// the body on its springs: it leans out of a turn, swings back past level and settles. Passing traffic and lane studs push it too
const LINES = [-2.6, -1.0, 1.0, 2.6];                               // where a tyre meets a lane line
function sway(dt, v) {
  const want = clamp(-G.yaw * v * .0026, -.062, .062); G.rv = (G.rv || 0) + ((want - G.roll) * 95 - (G.rv || 0) * 9.5) * dt; G.roll = clamp(G.roll + G.rv * dt, -.085, .085);
  G.bv = (G.bv || 0) + (-(G.bob || 0) * 900 - (G.bv || 0) * 26) * dt; G.bob = (G.bob || 0) + G.bv * dt; G.air = damp(G.air || 0, 0, 5.5, dt);
  if (G.mode === 'play' && v > 14 && G.lx !== undefined && Math.abs(G.x - G.lx) < 1) for (const l of LINES) if ((G.x - l) * (G.lx - l) < 0) { G.bv += .10; G.rv += Math.sign(G.x - G.lx) * .035; snd.stud(clamp(l / 3, -.7, .7), Math.min(1, v / 55)); }
  G.lx = G.x;
}

function drive(dt) {
  input(dt); const v0 = G.v; G.shiftT = Math.max(0, G.shiftT - dt); G.flame = Math.max(0, (G.flame || 0) - dt);
  const rp = rpmAt(G.v, G.gear); if (!G.manual && G.shiftT <= 0) { if (rp > 8750 - (1 - G.thr) * 2600 && G.gear < 7) shift(1); else if (G.gear > 1) { const lower = rpmAt(G.v, G.gear - 1); if (rp < 2600 + G.thr * 2700 && lower < 8100) { G.gear--; G.shiftT = .07; } } }
  let F = 0; if (G.shiftT <= 0) F = Math.min(torque(Math.max(rp, 1800 + G.thr * 2400)) * 1.12 * (player.power || 1) * RAT[G.gear - 1] * FIN * tall() * .9 / RW * G.thr, MASS * 10.5);
  let a = F / MASS - .00036 * G.v * G.v - .12 - (1 - G.thr) * (.5 + rp * .00016) - G.brk * (12.5 + G.v * .07) - G.hb * 5; G.v = Math.max(0, G.v + a * dt); if (race.on && race.t < 0) G.v = 0;
  G.rpm = damp(G.rpm, clamp(Math.max(rp, 950 + (G.v < 5 ? G.thr * 4200 : 0)), 950, 9100), G.shiftT > 0 ? 18 : 30, dt);
  // steering: 1 = left, -1 = right, 0 = none
  const v = G.v; road.edge = inTunnel(G.s) ? 5.68 : 6.38; steering.step(dt, G, G.want, road);
  G.beta = damp(G.beta, G.hb && v > 12 ? G.steer * .42 : G.steer * .018, G.hb ? 4 : 5, dt);
  const vx = G.vx; G.s += v * Math.cos(G.psi) * dt;
  // barriers
  G.scrape = damp(G.scrape, 0, 10, dt); const lim = inTunnel(G.s) ? 5.68 : 6.38;
  if (Math.abs(G.x) > lim) { const sd = Math.sign(G.x), imp = Math.abs(vx); G.x = sd * lim; if (vx * sd > 0) { if (imp > 3.4) impact(imp / 12, sd, 0); G.psi *= -.25; steering.bump(sd); G.yaw *= .2; G.v *= 1 - Math.min(.16, imp * .012); } G.v -= Math.min(G.v, (3 + G.v * .05) * dt); if (v > 6) { G.scrape = 1; sparks(sd * .98 + G.x, .35 + Math.random() * .4, -1.6 + Math.random() * 3.4, 13, sd); } drop(); }
  // body motion
  const acc = (G.v - v0) / dt; G.pitch = damp(G.pitch, clamp(-acc * .0022, -.02, .035), 6, dt); sway(dt, v); G.hit = damp(G.hit, 0, 4, dt); G.time += dt;
  if (G.mode === 'play') {
    G.dist += v * dt; G.top = Math.max(G.top, v); if (v > 28 && !race.on) G.score += v * dt * .35 * (1 + G.combo * .1);
    if (G.combo) { G.comboT -= dt * (v < 28 ? 2.5 : 1); if (G.comboT <= 0) G.combo = 0; }
  }
}
function drop() { G.combo = 0; }
function impact(k, side, traffic) {
  k = clamp(k, .15, 1); G.hit = Math.max(G.hit, k); snd.crash(k); if (touch && navigator.vibrate) navigator.vibrate(60 * k | 0);
  if (G.mode === 'play' && traffic && !race.on) { if (k > .32) bank(); else drop(); }
}
function bank() { const sc = Math.round(G.score); if (sc > 250) { const rec = sc > G.best; if (rec) { G.best = sc; store.set('best', sc); } toast(rec ? 'New best run' : 'Run over', sc.toLocaleString() + ' points'); } G.score = 0; G.combo = 0; }

// ---------- traffic ----------
// ---------- the race against bots ----------
const race = createRace({ G, pull, cars: () => cars, inTunnel, event: raceEvent }), mates = () => friends?.on ? friends.near : race.on ? race.bots : [], all = () => race.on || friends?.on ? cars.concat(mates()) : cars, flow = () => race.on ? 'race' : G.traffic; let gantry, friends;
const DENS = { race: [15, 0], light: [9, 2], normal: [19, 3], heavy: [32, 4] };                 // cars on your side of the road, and how many of them drive fast
// The road must always have a way through: over any stretch this long, traffic may use two of the three lanes at most.
const ROOM = { race: 72, light: 75, normal: 62, heavy: 48 }, room = () => ROOM[flow()] * (.72 + G.v / 130);
// two cars in neighbouring lanes are either side by side or far enough apart to weave between them, never in a boxing-in diagonal
const PAIR = 7, weave = () => (G.traffic === 'heavy' ? 13 : 17) + Math.max(0, G.v - 26) * 1.05;
function open(c, l, s, w) {
  if (race.on && race.bots.some(o => Math.abs(o.s - s) < 45 && Math.abs(o.x - LANES[l]) < 2.7)) return false;
  if (cars.some(o => o !== c && Math.abs(o.x - LANES[l]) < 2.7 && Math.abs(o.s - s) < 20)) return false;
  const wv = weave(); for (const o of cars) if (o !== c && !racing(o) && Math.abs(o.lane - l) === 1) { const d = Math.abs(o.s - s); if (d > PAIR && d < wv) return false; }
  const near = []; for (const o of cars) if (o !== c && !racing(o) && Math.abs(o.s - s) < w && o.s > -1e8) { if (o.lane === l && Math.abs(o.s - s) < w * .8) return false; near.push(o); }
  for (const a of [{ s, lane: l }, ...near]) { if (a.s > s) continue; let m = 1 << l; for (const o of near) if (o.s >= a.s && o.s < a.s + w) m |= 1 << o.lane; if (m === 7 && s < a.s + w) return false; }
  return true;
}
function place(c, near, far) {
  dress(c); if (c.fast) return enter(c, near, far); const w = room(); c.s = -1e9; let l = 0, s = 0, ok = false;
  for (let t = 0; t < 40 && !ok; t++) { l = Math.random() * 3 | 0; s = G.s + near + Math.random() * (far - near) + t * 6; ok = open(c, l, s, w); }
  if (!ok) s = Math.max(G.s + far, ...cars.map(o => o.s)) + w;
  c.lane = l; c.x = c.tx = LANES[l]; c.s = s; c.v0 = (25.4 + l * .4 + Math.random() * 1.6) * (c.p.big ? .96 : 1); c.v = c.v0; c.rel = c.s - G.s; c.done = false; c.spin = c.sv = c.px = c.sig = 0; c.wait = 3 + Math.random() * 9;
}
// Quick drivers thread through the traffic too. When you are slower than them they come up from behind.
function clear(c, l, s, back, front) { return !cars.some(o => o !== c && Math.abs(o.x - LANES[l]) < 2.5 && o.s - s > -back - o.p.hl && o.s - s < front + o.p.hl) && !(Math.abs(G.x - LANES[l]) < 2.5 && G.s - s > -back - 2.3 && G.s - s < front + 2.3); }
function enter(c, near, far) {
  c.v0 = 37.5 + Math.random() * 7; const behind = G.v < c.v0 - 4 && G.mode === 'play' && near > 100; let l = 1, s = 0; c.s = -1e9; for (let t = 0; t < 30; t++) { l = Math.random() * 3 | 0; s = G.s + (behind ? -150 - t * 4 : near + Math.random() * (far - near)); if (clear(c, l, s, 22, 26)) break; }
  c.lane = l; c.x = c.tx = LANES[l]; c.s = s; c.v = behind ? c.v0 : c.v0 * .85; c.rel = s - G.s; c.done = false; c.spin = c.sv = c.px = c.vx = c.sig = 0; c.wait = .5; c.calm = false;
}
// They pick the lane with the most room ahead and never cut in close in front of you. As you catch one up it settles down and
// drives like everyone else, so the way through stays open; once you are past, or slower than it, it gets going again.
function thread(c, lead, lv) {
  const near = G.mode === 'play' && c.rel > -14 && c.rel < 100 + Math.max(0, G.v - 26) * 5.6 && G.v > c.v0 - (c.calm ? 7 : 5);
  const free = l => clear(c, l, c.s, 7, 12) && !(Math.abs(G.x - LANES[l]) < 2.6 && c.rel > -14 && c.rel < 14 + Math.max(0, G.v - c.v) * 3.2);
  if (near) { if (!c.calm) { c.calm = true; const w = room(); if (!open(c, c.lane, c.s, w)) for (const l of [c.lane - 1, c.lane + 1]) if (l >= 0 && l < 3 && free(l) && open(c, l, c.s, w)) { c.lane = l; c.sig = .3; break; } } return; }
  c.calm = false; if (c.wait > 0 || lead > 16 + c.v * 1.15 || lv > c.v0 - 2) return;
  const ahead = l => cars.reduce((a, o) => o !== c && Math.abs(o.x - LANES[l]) < 2.3 && o.s > c.s - 6 ? Math.min(a, o.s - c.s - o.p.hl) : a, 220); let b = c.lane, g = ahead(b) + 14;
  for (const l of [c.lane - 1, c.lane + 1]) if (l >= 0 && l < 3) { const a = ahead(l); if (a > g && free(l)) { g = a; b = l; } }
  if (b !== c.lane) { c.lane = b; c.sig = .35; c.wait = 1.1; }
}
const racing = o => o.fast && !o.calm;                                // on its way through: the others take no notice of it
// Cars are dealt from a shuffled deck, so the same model does not come round again until the others have been out.
let deck = [], lastType = ''; const spare = {};
function deal(fast) {
  const has = n => protos[n] && (!fast || TYPES[n].fast);
  if (!deck.some(has)) { deck = Object.entries(TYPES).flatMap(([n, t]) => protos[n] ? Array(t.w).fill(n) : []); for (let i = deck.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0;[deck[i], deck[j]] = [deck[j], deck[i]]; } }
  let i = deck.findIndex(n => has(n) && n !== lastType); if (i < 0) i = deck.findIndex(has); return lastType = deck.splice(i, 1)[0];
}
function dress(c, kind) {                                                   // give this place in the traffic another car
  if (c.m) { c.m.g.visible = false; (spare[c.p.name] ||= []).push(c.m); } const n = kind ? protos[kind] ? kind : 'm4' : deal(c.fast); c.p = protos[n]; c.m = spare[n]?.pop(); if (!c.m) { c.m = spawnMesh(c.p); scene.add(c.m.g); } c.m.pick();
}
function buildTraffic() {
  cars.concat(opps).forEach(c => { c.m.g.visible = false; (spare[c.p.name] ||= []).push(c.m); }); cars = []; opps = [];
  jam.clear(); const [n0, nf] = friends?.on ? [0, 0] : DENS[flow()]; for (let n = 0; n < n0 + nf; n++) { const c = { fast: n >= n0, s: -1e9 }; cars.push(c); place(c, 90, 950); }
  for (let n = 0; n < 9; n++) { const c = { s: G.s + Math.random() * 900, x: OPP[n % 3], v: 24 + Math.random() * 9 }; dress(c); opps.push(c); }
}
// a car that is about to close the last free lane drops back instead
function hold(c, w) {
  let m = 1 << c.lane, v = 1e9; for (const o of cars) if (o !== c && !racing(o) && o.s > c.s && o.s < c.s + w * 1.12) { m |= 1 << o.lane; v = Math.min(v, o.v); }
  if (m === 7) return Math.max(14, v - 3);
  let h = 1e9; const wv = weave(); for (const o of cars) if (o !== c && !racing(o) && Math.abs(o.lane - c.lane) === 1) { const d = o.s - c.s; if (d > PAIR && d < wv) h = Math.min(h, Math.max(14, o.v - 3)); else if (d > 0 && d <= PAIR) h = Math.min(h, o.v); }
  return h;
}
function goTo(s) { G.s = lastS = s; G.x = G.psi = G.yaw = 0; steering.reset(); G.v = Math.max(G.v, 40); if (!friends?.on) { cars.forEach(c => c.s = -1e9); cars.forEach(c => place(c, 90, 950)); } opps.forEach(c => { c.s = G.s + Math.random() * 900; }); wasT = inTunnel(s); }
G.goTo = goTo;
// your car, put down at a place on the road
function stand(s, x, v) { G.s = lastS = s; G.x = x; G.v = v; G.psi = G.yaw = G.beta = G.steer = G.vx = G.brk = G.thr = G.scrape = G.hit = 0; steering.reset(); G.gear = v > 60 ? 5 : v > 20 ? 3 : 1; G.rpm = 950; G.lx = undefined; G.demo = false; for (const c of cars) c.rel = c.s - G.s; opps.forEach(c => { c.s = G.s + Math.random() * 900; }); wasT = inTunnel(s); }
// With friends the traffic is worked out from the room's clock, so all of you thread through the same cars (net.js). A car you hit is knocked about on your road only, then finds its place again.
const jam = new Map(), PLACES = CYC / SLOT, KINDS = Object.keys(TYPES).flatMap(n => Array(TYPES[n].w).fill(n)), SLIM = KINDS.filter(n => !TYPES[n].big);
function convoy(dt) {
  const g = friends.go, t = friends.time() / 1000, flow0 = t * FLOW, lo = Math.ceil((G.s - 110 - flow0) / SLOT), hi = Math.floor((G.s + 1250 - flow0) / SLOT), at0 = g.at / 1000 * FLOW, front = race.on ? 210 : 160;
  for (const [id, c] of jam) if (c.k < lo - 1 || c.k > hi + 1) { jam.delete(id); c.m.g.visible = false; (spare[c.p.name] ||= []).push(c.m); cars.splice(cars.indexOf(c), 1); }
  for (let k = lo; k <= hi; k++) { const list = pattern(k, g.tr, PLACES); for (let i = 0; i < list.length; i++) { if (jam.has(k * 2 + i)) continue; const q = list[i], w = at0 + q.at - g.s; if (w > -700 && w < front) continue;      // nobody parked on the start line
    const c = { k, base: q.at, lane: q.lane, x: LANES[q.lane], tx: LANES[q.lane], v: FLOW, v0: FLOW, off: 0, dv: 0, spin: 0, sv: 0, px: 0, vx: 0, sig: 0, brk: 0, done: false, calm: true }; c.s = flow0 + q.at; c.rel = c.pr = c.s - G.s; dress(c, (q.slim ? SLIM : KINDS)[q.type * (q.slim ? SLIM : KINDS).length | 0]); jam.set(k * 2 + i, c); cars.push(c); } }
  for (const c of cars) {
    const pr = c.rel; c.dv = damp(c.dv, 0, .7, dt); c.off += c.dv * dt; if (Math.abs(c.rel) > 60) c.off = damp(c.off, 0, .5, dt); const s0 = flow0 + c.base; c.s = s0 + c.off; c.v = FLOW + c.dv; c.brk = damp(c.brk, c.dv < -2 ? 1 : 0, 8, dt);
    c.tx = LANES[c.lane] + (c.rel > -12 && c.rel < 40 + G.v ? (c.lane === 1 ? -Math.sign(G.x) * .35 * Math.min(1, Math.abs(G.x) / 1.6) : (c.lane - 1) * (c.p.big ? .25 : .42)) : 0); c.vx = damp(c.vx, clamp((c.tx - c.x) * .9, -1.5, 1.5), 3, dt); c.x = clamp(c.x + (c.vx + c.px) * dt, -5.6, 5.6); c.px = damp(c.px, 0, 2.2, dt); c.spin = damp(c.spin + c.sv * dt, 0, 1.4, dt); c.sv = damp(c.sv, 0, 3, dt);
    c.rel = c.s - G.s; if (Math.abs(c.rel - pr) < 40) meet(c, pr, dt); c.off = c.s - s0; c.dv = c.v - FLOW;
  }
  oncoming(dt);
}
// passing close by, and contact. pr: how far ahead the car was a moment ago
function meet(c, pr, dt) {
  const gx = Math.abs(c.x - G.x) - c.p.hw - .90, gz = Math.abs(c.rel) - c.p.hl - 2.28;
  if (G.mode === 'play' && !c.done && pr > 0 && c.rel <= 0) { c.done = true; const rv = G.v - c.v; if (rv > 7) { snd.pass(clamp((c.x - G.x) / 4, -1, 1), rv); if (gx < 2.2) { const k = (1 - Math.max(0, gx) / 2.4) * clamp(rv / 32, .3, 1.2) * (c.p.big ? 1.7 : 1), sd = Math.sign(G.x - c.x) || 1; G.rv += sd * .22 * k; G.air = sd * k; } if (gx < 2.15 && gx > 0 && !race.on) { G.combo++; G.comboT = 5.5; const pts = Math.round((60 + rv * 4) * (gx < .7 ? 2 : 1) * (1 + (G.combo - 1) * .25)); G.score += pts; pop(gx < .7 ? 'Inches' : gx < 1.35 ? 'Close' : 'Clean', '+' + pts); snd.tick(G.combo); } } }
  if (gx < 0 && gz < 0) {
    const sd = Math.sign(G.x - c.x) || 1;
    if (gx > gz * .55 || Math.abs(c.rel) < c.p.hl * .7) { const push = -gx; G.x += sd * push * .7; c.x -= sd * push * .3; c.px = -sd * 1.6; const cv = Math.abs((G.vx || 0) - (c.vx || 0)); if (!(c.cool > G.time)) { impact(clamp(cv / 14, .15, .5), sd, 1); c.cool = G.time + .6; } G.psi = sd * .03; steering.bump(-sd); G.v *= 1 - .5 * dt; sparks(G.x - sd * .97, .5, -c.rel * .4, 6, -sd); G.scrape = Math.max(G.scrape, .7); }
    else { const rv = G.v - c.v; if (c.rel > 0) { G.s = c.s - c.p.hl - 2.3; if (rv > 1) { impact(rv / 30, 0, 1); G.v = c.bot ? c.v * .92 : c.v * .55 + G.v * .18; c.v += rv * .45; c.sv = (Math.random() - .5) * rv * .09; c.px = (c.x - G.x) * 1.4; sparks(G.x, .4, -2.3, 40, 0); } } else { c.s = G.s - c.p.hl - 2.3; c.v = Math.min(c.v, G.v) * (c.bot ? .96 : .8); } }
  }
}
function traffic(dt) {
  const w = room(), field = all();
  for (const c of cars) {
    const pr = c.rel; let lead = 1e9, lv = 0; for (const o of field) if (o !== c && o.s > c.s && Math.abs(o.x - c.x) < 2.2) { const g = o.s - c.s - o.p.hl - c.p.hl; if (g < lead) { lead = g; lv = o.v; } }
    if (Math.abs(G.x - c.x) < 1.9 && G.s > c.s) { const g = G.s - c.s - 2.3 - c.p.hl; if (g < lead) { lead = g; lv = G.v; } }
    const top = c.calm ? 26.5 : c.v0, want = lead < 9 + c.v * .7 ? Math.min(top, lv * .97 * clamp(lead / 9, .4, 1)) : top, dv = clamp((racing(c) ? want : Math.min(want, c.fast ? Math.max(14, hold(c, w) - 7) : hold(c, w))) - c.v, (c.fast ? -10 : -7) * dt, (c.fast ? 4 : 2.2) * dt); c.v += dv; c.brk = damp(c.brk || 0, dv < -1.5 * dt ? 1 : 0, 8, dt);
    c.wait -= dt; if (c.fast) thread(c, lead, lv); else if (c.wait < 0 && !c.p.big) { const l = clamp(c.lane + (Math.random() < .5 ? -1 : 1), 0, 2); if (l !== c.lane && (c.rel > 110 + G.v * 1.3 || c.rel < -40) && open(c, l, c.s, w)) { c.sig = 1.4; c.sd = l - c.lane; c.lane = l; } c.wait = 6 + Math.random() * 12; }
    if (c.sig > 0) { c.sig -= dt; } else c.tx = LANES[c.lane] + (c.fast ? 0 : c.rel > -12 && c.rel < 40 + G.v ? (c.lane === 1 ? -Math.sign(G.x) * .35 * Math.min(1, Math.abs(G.x) / 1.6) : (c.lane - 1) * (c.p.big ? .25 : .42)) : 0); const ex = c.tx - c.x; c.vx = damp(c.vx || 0, c.fast ? clamp(ex * 1.7, -3.1, 3.1) : clamp(ex * .9, -1.5, 1.5), c.fast ? 5 : 3, dt); c.x += (c.vx + (c.px || 0)) * dt; c.px = damp(c.px || 0, 0, 2.2, dt); c.spin = damp((c.spin || 0) + (c.sv || 0) * dt, 0, 1.4, dt); c.sv = damp(c.sv || 0, 0, 3, dt); c.x = clamp(c.x, -5.6, 5.6);
    c.s += c.v * dt; c.rel = c.s - G.s;
    meet(c, pr, dt);
    if (c.rel < (c.fast && c.v > G.v ? -240 : -90) || c.rel > (c.fast ? (G.v < c.v0 - 4 ? 480 : 1050) : 1500)) place(c, 420, 1000);
  }
  oncoming(dt);
}
function oncoming(dt) {
  for (const c of opps) { c.s -= c.v * dt; c.rel = c.s - G.s; if (c.rel < -60) { c.s = G.s + 700 + Math.random() * 400; c.x = OPP[Math.random() * 3 | 0]; dress(c); } }
}

// ---------- sparks ----------
const NS = 1100, SP = { p: new Float32Array(NS * 3), v: new Float32Array(NS * 3), l: new Float32Array(NS), i: 0 }; let sparkMesh, sparkE = 0;
function initSparks() {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NS * 12), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('c', new THREE.BufferAttribute(new Float32Array(NS * 4), 1).setUsage(THREE.DynamicDrawUsage)); const ix = []; for (let i = 0; i < NS; i++) { const o = i * 4; ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } g.setAttribute('e', new THREE.BufferAttribute(Float32Array.from({ length: NS * 4 }, (_, i) => i % 2 ? 1 : -1), 1)); g.setIndex(ix);
  sparkMesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: 'attribute float c,e; varying float k,h; void main(){ k=c; h=e; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: 'precision highp float; varying float k,h; void main(){ float w=1.-h*h; gl_FragColor=vec4(w*w*mix(vec3(1.,.42,.08),vec3(1.,.80,.42),clamp(k,0.,1.))*k*16.,0.); }', ...additive, blendDstAlpha: THREE.ZeroFactor, side: THREE.DoubleSide })); sparkMesh.frustumCulled = false; sparkMesh.renderOrder = 10; scene.add(sparkMesh);
}
function sparks(x, y, z, n, side) {                         // positions in road space; z = metres behind the player's centre
  for (let j = 0; j < n; j++) { const i = SP.i++ % NS, o = i * 3; SP.p[o] = x; SP.p[o + 1] = y; SP.p[o + 2] = G.s - z - Math.random() * .8; const f = G.v * (.45 + Math.random() * .5); SP.v[o] = -side * (Math.random() * 5) + (Math.random() - .5) * 3.4; SP.v[o + 1] = 1 + Math.random() * Math.random() * 7; SP.v[o + 2] = f; SP.l[i] = .25 + Math.random() * Math.random() * 1.5; }
  sparkE = Math.min(9, sparkE + n * .5); U.uSpark.value.set(x, y, -z, sparkE);
}
const _a = new THREE.Vector3(), _d = new THREE.Vector3(), _s = new THREE.Vector3();
function stepSparks(dt) {
  sparkE = damp(sparkE, 0, 9, dt); U.uSpark.value.w = sparkE * (.6 + Math.random() * .5); const P = sparkMesh.geometry.attributes.position, C = sparkMesh.geometry.attributes.c, c0 = curve(G.s);
  for (let i = 0; i < NS; i++) {
    const o = i * 3, b = i * 4; if (SP.l[i] <= 0) { C.array[b] = C.array[b + 1] = C.array[b + 2] = C.array[b + 3] = 0; for (let q = 0; q < 12; q++) P.array[i * 12 + q] = 0; continue; }
    SP.l[i] -= dt; SP.v[o + 1] -= 11 * dt; const dr = Math.exp(-1.1 * dt); SP.v[o] *= dr; SP.v[o + 2] *= dr; for (let q = 0; q < 3; q++) SP.p[o + q] += SP.v[o + q] * dt; if (SP.p[o + 1] < .02) { SP.p[o + 1] = .02; SP.v[o + 1] = Math.abs(SP.v[o + 1]) * .42; }
    const X = SP.p[o] + curve(SP.p[o + 2]) - c0, Y = SP.p[o + 1], Z = -(SP.p[o + 2] - G.s); _a.set(X, Y, Z); _d.set(SP.v[o], SP.v[o + 1], G.v - SP.v[o + 2]).multiplyScalar(.0125); _s.copy(_a).sub(camera.position); const dl = _s.length(); _s.cross(_d).normalize().multiplyScalar(.0028 + dl * .0007);
    P.setXYZ(b, X - _s.x, Y - _s.y, Z - _s.z); P.setXYZ(b + 1, X + _s.x, Y + _s.y, Z + _s.z); P.setXYZ(b + 2, X - _d.x - _s.x, Y - _d.y - _s.y, Z - _d.z - _s.z); P.setXYZ(b + 3, X - _d.x + _s.x, Y - _d.y + _s.y, Z - _d.z + _s.z); const k = clamp(SP.l[i] * 2, 0, 1); C.array[b] = C.array[b + 1] = k; C.array[b + 2] = C.array[b + 3] = k * .15;
  }
  P.needsUpdate = C.needsUpdate = true;
}

// ---------- exhaust flames ----------
const FL = [], flame = (() => {
  const pos = [], q = [], idx = []; for (const sd of [-1, 1]) for (let i = 0; i < 7; i++) { const o = pos.length / 3; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(a, b, 0); q.push(sd, i / 6); } idx.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('q', new THREE.Float32BufferAttribute(q, 2)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { k: { value: 0 }, len: { value: 1 }, sd: { value: 0 }, side: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec2 q; varying vec2 v; varying float t; varying float w; uniform float k,len,sd; float h(float p){ return fract(sin(p*91.7+sd*17.3)*4375.5); }
      void main(){ v=position.xy; t=q.y; w=q.x*3.+q.y*7.+sd; float one=mix(1.,.35+.65*h(q.x+5.),.6); vec3 c=vec3(q.x*.105+(h(w)-.5)*.16*t,(h(w+2.)-.35)*.16*t,t*len*one); vec4 p=modelViewMatrix*vec4(c,1.); float r=(.075+.17*sin(min(t*1.25+.12,1.)*3.1)*len)*(.8+.5*h(w+4.))*step(.02,k); p.xy+=position.xy*r; gl_Position=projectionMatrix*p; }`,
    fragmentShader: `varying vec2 v; varying float t; varying float w; uniform float k; float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*4375.5); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){ float r=length(v), f=n(v*2.4+w*9.)*.6+n(v*5.5-w*4.)*.4, a=smoothstep(1.,.05,r+(f-.42)*1.05)*k*(1.-t*.55); if(a<.01) discard; vec3 c=mix(vec3(1.4,.16,.015),vec3(3.0,.92,.10),smoothstep(.1,.5,a)); c=mix(c,vec3(5.4,3.1,1.1),smoothstep(.45,1.,a)); c=mix(c,vec3(.5,.9,3.4)*1.3,smoothstep(.22,.0,t)*.55*smoothstep(1.,.4,a)); gl_FragColor=vec4(c*a*1.05,min(a*1.6,1.)); }` }));
  m.frustumCulled = false; m.renderOrder = 10; m.visible = false; scene.add(m); return m;
})(), flameB = flame.clone(); scene.add(flameB);          // flameB: for a car with pipes on both sides
snd.onCrack = (k, wait) => { if (k < .62 && Math.random() < .7) return; if (k < .95) k *= .55; if (FL.length < 14) FL.push({ w: wait, t: 0, k: Math.min(1.5, k) }); };
function stepFlames(dt) {
  let k = 0; for (let i = FL.length - 1; i >= 0; i--) { const f = FL[i]; if (f.w > 0) { f.w -= dt; continue; } if (!f.t) { if (G.time - (G.lastF ?? -1) < .13 + Math.random() * .07) { FL.splice(i, 1); continue; } G.lastF = G.time; flame.material.uniforms.sd.value = Math.random() * 40; } f.t += dt; const e = f.k * Math.min(1, .55 + f.t * 30) * Math.exp(-Math.max(0, f.t - .028) / .024); if (f.t > .3) FL.splice(i, 1); k = Math.max(k, e); }
  G.fire = k; const u = flame.material.uniforms; u.k.value = Math.min(1.15, k * 1.25); u.len.value = .25 + k * .85; flame.visible = k > .08; flameB.visible = flame.visible && !!player.flame2; if (!flame.visible) return;
  player.group.updateMatrixWorld(true); flame.position.set(...player.flame); player.group.localToWorld(flame.position); flame.rotation.y = player.group.rotation.y; if (player.flame2) { player.group.localToWorld(flameB.position.set(...player.flame2)); flameB.rotation.y = flame.rotation.y; }
  const s = U.uSpark.value; if (k * 5 > s.w) s.set(G.x, .55, -3.1, k * 5 * (.75 + Math.random() * .4));
}

// ---------- camera ----------
const CAM = [{ d: 6.15, y: 1.93, f: 50, w: 31, ly: 1.50 }, { cab: 1, d: .2, y: 1, f: 66, ly: 1 }, { d: 9.6, y: 2.9, f: 47, w: 31, ly: 1.25 }, { d: 4.9, y: .92, f: 58, w: 25, ly: .95 }, { d: -.55, y: 1.12, f: 62, w: 20, ly: 1.02 }]; const _e = new THREE.Vector3(), _t = new THREE.Vector3(), cs = { x: 0, d: 6.75, y: 1.98, f: 48, ly: 1.4, roll: 0, look: 0 }; let orbit = 0;
const still = matchMedia('(prefers-reduced-motion:reduce)'), calm = () => still.matches, dash = createRush(scene, calm);
function moveCam(dt) {
  const EYE = player.eye; if (G.mode === 'garage') { G.cab = false; document.body.classList.remove('cab'); U.uCab.value = 0; player.cockpit.cab.visible = false; for (const p of player.panes) p.uniforms.uAlpha.value = .72; if (camera.near !== .15) camera.near = .15; garage.camera(camera, dt); cs.x = 0; return; }
  const back0 = keys.KeyB && G.mode === 'play', cab = !!CAM[G.cam].cab && !back0 && !/menu|setup|result|friends/.test(G.mode); if (G.cab !== cab) document.body.classList.toggle('cab', cab); G.cab = cab; U.uCab.value = cab ? 1 : 0; player.cockpit.cab.visible = cab; for (const p of player.panes) p.uniforms.uAlpha.value = cab ? .045 : .72; const near_ = cab ? .035 : .15; if (camera.near !== near_) camera.near = near_;
  if (cab) { dash.step(dt, G, false);                                                // driver's head: leans, nods and shakes with the car
    const f = clamp(G.v / 85, 0, 1), h = G.head ||= { x: 0, z: 0, y: 0, r: 0, l: 0 }, T = G.time, rm = matchMedia('(prefers-reduced-motion:reduce)').matches ? .2 : 1; h.x = damp(h.x, clamp(G.yaw * G.v * .0016, -.03, .03), 5, dt); h.z = damp(h.z, clamp((G.v - (h.pv ?? G.v)) / Math.max(dt, .004) * -.0018, -.025, .035), 4, dt); h.pv = G.v; h.l = damp(h.l, G.steer * .10 + G.psi * .5, 4, dt); h.a = damp(h.a || 0, (G.air || 0) * .012, 14, dt); h.y = -(G.bob || 0) * .55 * rm + ((Math.sin(T * 41) + Math.sin(T * 29.3)) * .0007 * f + Math.sin(T * 63) * (G.scrape * .0025 + G.hit * .02)) * rm;
    player.group.updateMatrixWorld(true); _e.set(EYE.x + h.x - h.a * rm, EYE.y + h.y, EYE.z + h.z); _t.set(EYE.x + h.x - h.a * rm - Math.sin(EYE.yaw + h.l), EYE.y + h.y * .4 + Math.sin(EYE.pitch), EYE.z + h.z + 1); player.car.localToWorld(_e); player.car.localToWorld(_t); camera.position.copy(_e); camera.up.set(Math.sin(G.roll * .55 * rm), 1, 0).normalize(); camera.lookAt(_t); camera.fov = view.w < view.h ? 86 : CAM[G.cam].f + f * f * 5; camera.updateProjectionMatrix(); camera.updateMatrixWorld(true); cs.x = G.x; return;
  }
  // from outside: a wider lens, a lower and closer camera the faster it goes, left behind when the car pulls (rush.js)
  const c = CAM[G.cam].cab ? CAM[0] : CAM[G.cam], hood = G.cam === 4, back = keys.KeyB && G.mode === 'play', rm = calm() ? .2 : 1; dash.step(dt, G, G.mode !== 'garage' && !back);
  const { r, pull, kick } = dash.st, k = 1 - Math.exp(-7 * dt); cs.d = lerp(cs.d, c.d * (hood ? 1 : 1 - .24 * r), k); cs.y = lerp(cs.y, c.y * (hood ? 1 : 1 - .13 * r), k); cs.ly = lerp(cs.ly, c.ly * (hood ? 1 : 1 - .15 * r), k); cs.f = lerp(cs.f, c.f + r * c.w, k);
  cs.x = hood ? G.x : damp(cs.x, G.x + G.psi * .9, 7.4, dt); cs.roll = damp(cs.roll, G.steer * r * .026 - G.roll * .12, 5, dt);
  const c0 = curve(G.s), at = d => curve(G.s + d) - c0, t = G.time, sh = (r * r * r * .016 + kick * .006 + G.scrape * .018 + G.hit * .12) * rm, nx = Math.sin(t * 47) + Math.sin(t * 31.3), ny = Math.sin(t * 53.1) + Math.sin(t * 37.7);
  const D = hood ? cs.d : Math.max(4.1, cs.d + pull + kick * .16), d = back ? -D : D; camera.position.set(cs.x + at(-d) + nx * sh * .5, Math.max(.4, cs.y + ny * sh * .5), d); if (hood && !back) camera.position.x = G.x; const L = back ? -30 : 34; camera.up.set(Math.sin(cs.roll), Math.cos(cs.roll), 0); camera.lookAt((hood ? G.x : cs.x) + at(L) + G.psi * (hood ? 26 : 9), cs.ly, -L); const fov = cs.f + (pull * 3 + kick * 1.2) * rm; camera.fov = view.w < view.h ? Math.min(88, fov * 1.4) : lens(fov, view.w / view.h, c.f, c.w); camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
}

// ---------- frame ----------
const _q = new THREE.Vector3(), motion = { inv: new THREE.Matrix4(), prev: new THREE.Matrix4(), ds: 0, dc: 0, k: 1 }, VP = new THREE.Matrix4(), lastVP = new THREE.Matrix4(); let lastS = 0, wasT = true, expo = 1;
function sync(dt) {
  const S = G.s, c0 = curve(S), m0 = slope(S); world.cull(S); follow(S); U.uPh.value.set(...[1900, 713, 397].map(p => (2 * Math.PI * ((S / p) % 1)))); U.uTime.value = G.time % 1000;
  const yaw = -(Math.atan(m0) + G.psi + G.beta); player.group.position.set(G.x, 0, 0); player.group.rotation.y = yaw; player.body.rotation.set(G.pitch, 0, G.roll); player.body.position.y = -Math.abs(G.pitch) * .2 + (G.bob || 0) + Math.sin(G.time * 38) * .0016 * clamp(G.v / 60, 0, 1); player.live?.(G); if (G.cab && player.revs) player.revs(G.rpm, G.time); if (player.sig) player.sig.value.setRGB(...(G.brk > .1 || G.hb ? [13, .4, .5] : G.lights ? [3.0, .03, .06] : [.3, .006, .003]));
  for (const k in player.wheels) { const w = player.wheels[k]; w.a = ((w.a || 0) + G.v / w.r * dt) % 6.2832; w.spin.rotation.x = w.a; w.piv.rotation.y = k[1] === 'F' ? -(G.wheel || 0) * .17 - G.beta : 0; }
  player.steer.spin.rotation.z = (G.wheel || 0) * (1.7 - .85 * clamp(G.v / 60, 0, 1)); player.group.updateMatrixWorld(true); U.uCarI.value.copy(player.car.matrixWorld).invert(); player.brake.value.setRGB(...(G.brk > .1 || G.hb ? [9, .22, .06] : [.10, .002, .001])); player.run.value.setRGB(...(G.brk > .1 || G.hb ? [7, .16, .05] : [.16, .003, .001]));
  const tun = inTunnel(S); U.uHead.value.set(G.x, m0 * 0 + G.psi, 0, G.lights ? (tun ? .35 : 1.25) : 0); U.uCar.value[0].set(G.x, 0, .98, 2.28);
  const gl = world.glows; gl.begin(); const near = [];
  const lay = (c, dir) => {
    const d = c.s - S, vis = d > -170 && d < 1200 && !(dir < 0 && inTunnel(c.s)); c.m.g.visible = vis; if (!vis) return; const X = c.x + curve(c.s) - c0; c.m.g.position.set(X, 0, -d); c.m.g.rotation.y = -Math.atan(slope(c.s)) + (dir < 0 ? Math.PI : 0) - (c.vx || 0) * (c.fast ? .034 : .03) + (c.spin || 0);
    c.m.mask.value = clamp((G.v - c.v * dir) / Math.max(G.v, 12), .03, 2); const b = c.brk || 0; c.m.tail.value.setRGB(1.7 + b * 9, .05 + b * .22, .02 + b * .05); const on = (c.sig > 0 || Math.abs((c.tx ?? c.x) - c.x) > .5) && (G.time * 1.5 % 1) < .5 ? 5 : .1; c.m.blink.value.setRGB(on, on * .42, on * .03);
    if (dir > 0) near.push([Math.abs(d - 12), c, d, b]); const D = Math.max(d, 1), sz = .75 + Math.min(D * .008, 1.6);
    // the halo sits on the lamp glass and turns with the car: in a bend or a lane change the tail swings well away from the straight line
    const yaw = c.m.g.rotation.y, sn = Math.sin(yaw), cn = Math.cos(yaw), halo = ([x, y, l], end, r, g, b, size) => { const z = end * (l + .04); for (const q of [-x, x]) gl.add(X + q * cn + z * sn, y, -d - q * sn + z * cn, r, g, b, size); };
    if (dir > 0 && d > 2) halo(c.p.tailAt, 1, .75 + b * 2.4, .03 + b * .05, .015, sz); if (dir < 0 && d > 0) halo(c.p.headAt, -1, 2.6, 2.35, 1.9, 1.5 + Math.min(D * .012, 3.4)); if (dir > 0 && d < 0 && (keys.KeyB || G.cab)) halo(c.p.headAt, -1, 2, 1.8, 1.5, 1.4);
  };
  cars.forEach(c => lay(c, 1)); for (const c of mates()) { lay(c, 1); if (c.hero && c.rel > 420) c.m.g.visible = false; c.m.wheels?.(dt, c.v); if (c.fire > .05 && c.rel > -8 && c.rel < 300) gl.add(c.x + curve(c.s) - c0, .42, -c.rel + c.p.hl + .4, 1.5 * c.fire, .5 * c.fire, .1 * c.fire, 1.4 + c.fire); } gantry.sync(S); opps.forEach(c => lay(c, -1)); if (G.fire > .05) { gl.add(G.x + Math.sin(yaw) * 2.7, .42, 2.7, 1.5 * G.fire, .5 * G.fire, .10 * G.fire, 1.4 + G.fire); if (G.cab) gl.add(G.x + Math.sin(yaw) * 7.5, .5, 7.5, 5 * G.fire, 1.9 * G.fire, .4 * G.fire, 3.4); } gl.end();
  near.sort((a, b) => a[0] - b[0]); for (let i = 1; i < NCAR + 1; i++) { const n = near[i - 1]; if (n) { U.uCar.value[i].set(n[1].x, n[2], n[1].p.hw, n[1].p.hl); U.uTail.value[i].set(.55 + n[3] * 2.4, 1.1, 0, 0); } else { U.uCar.value[i].set(0, -999, 1, 1); U.uTail.value[i].set(0, 0, 0, 0); } }
}
function render(dt) {
  sync(dt); stepSparks(dt); stepFlames(dt); moveCam(dt); scene.updateMatrixWorld(true); renderer.info.reset(); const rm = world.road.material.uniforms;
  // mirrored pass for the wet-road reflections
  mirror.position.copy(camera.position); mirror.position.y *= -1; camera.getWorldDirection(_q); _q.y *= -1; mirror.up.set(-camera.up.x, camera.up.y, 0); mirror.lookAt(_q.add(mirror.position)); mirror.projectionMatrix.copy(camera.projectionMatrix); mirror.projectionMatrixInverse.copy(camera.projectionMatrixInverse); mirror.updateMatrixWorld(true);
  world.road.visible = false; player.group.visible = G.mode === 'garage'; renderer.setRenderTarget(post.refl); renderer.clear(); renderer.render(scene, mirror); world.road.visible = true; player.group.visible = G.cam !== 4 || !!keys.KeyB; rm.uRVP.value.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse); rm.tRefl.value = post.refl.texture;
  if (G.cab) { player.cockpit.draw(G, all()); player.cockpit.mirrors(renderer, scene, G, player.group, camera); }
  renderer.setRenderTarget(post.scene); renderer.clear(); renderer.render(scene, camera);
  VP.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); motion.inv.copy(VP).invert(); motion.prev.copy(lastVP); motion.ds = G.s - lastS; motion.dc = curve(G.s) - curve(lastS); motion.k = G.mode === 'pause' || G.mode === 'garage' ? 0 : clamp((.0135 + (G.cab ? 0 : .0155 * dash.st.r)) / Math.max(dt, .002), 0, G.cab ? 1.4 : 3); motion.max = G.cab ? .075 : .075 + .06 * dash.st.r; lastVP.copy(VP); lastS = G.s;
  const tun = inTunnel(G.s + 6); if (tun !== wasT) { expo = tun ? 1.9 : .62; wasT = tun; } expo = damp(expo, tun ? 1.32 : 1.5, 1.7, dt); const f = post.final.uniforms; f.uExp.value = expo * (G.cab ? 1.12 : 1); f.uHit.value = G.hit; f.uTun.value = damp(f.uTun.value, within(CITY, G.s) || within(BRIDGE, G.s) || within(COOL, G.s) ? 1 : within(HILLS, G.s) ? .4 : within(TOWN, G.s) ? .35 : ((G.s % CYC) + CYC) % CYC > 29000 ? grade() : 0, 2.5, dt); post.run(motion, G.time); if (friends?.on) friends.tags();
}

// ---------- HUD ----------
const seg = $('tach'); for (let i = 0; i < 36; i++) seg.append(document.createElement('i')); let toastT, hudT = 0;
function toast(a, b) { $('toast').innerHTML = ''; const h = document.createElement('b'), p = document.createElement('span'); h.textContent = a; p.textContent = b; $('toast').append(h, p); $('toast').className = 'on'; clearTimeout(toastT); toastT = setTimeout(() => $('toast').className = '', 2200); }
function pop(a, b) { const e = document.createElement('div'); e.textContent = `${a}  ${b}`; $('pops').prepend(e); setTimeout(() => e.remove(), 1100); while ($('pops').children.length > 3) $('pops').lastChild.remove(); }
const put = (id, v) => { v = String(v); if (put[id] !== v) { put[id] = v; $(id).textContent = v; } };
let boardT = 0; function hud() { if (race.on && !race.over && performance.now() - boardT > 120) { boardT = performance.now(); ui.hud(race.live()); } const ar = areaAt(G.s); if (ar !== G.area && G.mode === 'play') { G.area = ar; const e = $('area'); e.textContent = AREAS[ar][1]; e.className = ''; void e.offsetWidth; e.className = 'on'; } put('kmh', Math.round(G.v * 3.6)); put('gear', G.gear); const n = Math.round(G.rpm / 9000 * 36); if (n !== hud.n) { for (let i = 0; i < 36; i++) { const c = i < n ? (i > 32 ? 'r' : 'o') : ''; if (seg.children[i].className !== c) seg.children[i].className = c; } hud.n = n; } put('score', Math.round(G.score).toLocaleString()); put('combo', G.combo > 1 ? `×${G.combo}` : ''); $('bar').style.transform = `scaleX(${G.combo ? clamp(G.comboT / 5.5, 0, 1) : 0})`; put('best', `Best ${G.best.toLocaleString()}`); }
function mode(m) { G.mode = m; document.body.dataset.mode = m; snd.hush(m === 'pause'); if (m === 'pause') $('ptitle').textContent = friends?.on ? 'Your car drives itself' : 'Paused'; }
// ---------- race flow ----------
const ui = createRaceUI({ store, onStart: startRace, onAgain: () => friends.on ? friends.again() : startRace(), onBack: () => mode('menu'), onSetup: () => friends.on ? friends.toRoom() : openSetup(), onMenu: () => { friends.on ? friends.leave() : endRace(); mode('menu'); }, onCar: () => { forRace = true; garage.open(); $('gdrive').textContent = 'Race'; } }); let forRace = false, held = [], heldS = 0;
function openSetup() { endRace(); snd.start(); mode('setup'); ui.setup(FLEET[garage.id].name); }
// the other cars from your garage, with quick street cars between them
async function lineup() {
  const mine = player.power || 1, own = p => (p + mine) / 2, heroes = [], street = []; if (!touch) for (const k of Object.keys(FLEET).filter(k => k !== garage.id).map(k => [Math.random(), k]).sort((a, b) => a[0] - b[0]).slice(0, 4).map(q => q[1])) { await garage.warm(k, g => { renderer.setRenderTarget(post.scene); return renderer.compileAsync(g, camera, scene); }); const f = rivalFrom(garage.take(k)); scene.add(f.m.g); heroes.push({ ...f, hero: true, car: FLEET[k].name, power: own(FLEET[k].power) }); }
  const names = ['m4', 'r34', 'rx7fd', 'gt500', 's14', 'sl63', 'sc300', 'e36', 'cclass', 'chaser', 'cx5'].filter(n => protos[n]); for (let i = 0; street.length + heroes.length < 7; i++) { const n = names[i % names.length], m = spare[n]?.pop() || spawnMesh(protos[n]); m.pick(); scene.add(m.g); street.push({ p: protos[n], m, car: STREET[n], power: own(1) }); }
  const out = []; while (street.length || heroes.length) { if (street.length) out.push(street.shift()); if (heroes.length) out.push(heroes.shift()); } return out;
}
const STREET = { m4: 'BMW M4', r34: 'Skyline R34', rx7fd: 'Mazda RX-7', gt500: 'Mustang GT500', s14: 'Silvia S14', sl63: 'Mercedes SL 63', sc300: 'Lexus SC300', e36: 'BMW E36', cclass: 'Mercedes C-Class', chaser: 'Toyota Chaser', cx5: 'Mazda CX-5' };
let lining = false;
function toRoom() { $('gdrive').textContent = 'Drive'; friends.open(); friends.refresh(); }
async function startRace() {
  if (lining) return; lining = true; try {
    widen(); snd.start(); forRace = false; $('gdrive').textContent = 'Drive'; endRace(); held = await lineup(); const { level, len } = ui.choice(), s0 = G.start + 330; race.myCar = FLEET[garage.id].name; race.start(held, level, len, s0); G.race = race; const back = G.s; document.body.classList.add('race');
    G.s = s0; G.v = 60; buildTraffic(); cars.forEach(c => { c.s = -1e9; }); cars.forEach(c => place(c, 190, 1000)); G.s = lastS = back; G.v = 0; G.x = race.x0 ?? G.x; G.psi = G.yaw = G.beta = G.steer = G.vx = G.brk = G.thr = G.scrape = G.hit = 0; steering.reset(); G.gear = 1; G.rpm = 950; G.lx = undefined; G.demo = false; for (const c of cars) c.rel = c.s - G.s; wasT = inTunnel(back);
    gantry.show('start', s0); gantry.show('finish', s0 + len); mode('play'); canvas.focus();
  } finally { lining = false; }
}
function endRace() {
  if (!race.on) return; for (const q of held) if (q.hero) q.release(); else { q.m.g.visible = false; (spare[q.p.name] ||= []).push(q.m); } held = []; race.stop(); G.race = null; G.demo = false; ui.clear(); document.body.classList.remove('race'); gantry.hide(); G.score = G.combo = 0; G.v = Math.max(G.v, 30); buildTraffic();
}
function raceEvent(k, a, b) {
  if (k === 'lights') { ui.lights(a); gantry.lights(Math.max(0, a)); if (a > 0) snd.tick(a === 4 ? 12 : 0); }
  else if (k === 'gain') { pop('P' + a, b ? 'Passed ' + b : ''); snd.tick(7); } else if (k === 'lose') pop('P' + a, b ? b + ' passed you' : '');
  else if (k === 'finish') { G.demo = true; if (friends.on) friends.finished(race.me.time); toast('Finish', 'P' + a + ' of ' + race.total); snd.tick(14); }
}
function showResult() {
  if (friends.on) return friends.result(); friends.plain();
  const key = `race.${race.len}.${G.start}`, time = race.me.time, old = store.get(key, 0), isBest = !old || time < old; if (isBest) store.set(key, time); mode('result'); ui.results({ pos: race.pos, total: race.total, time, best: isBest ? time : old, isBest, rows: race.table() });
}
function begin() { if (G.mode === 'load') return; widen(); snd.start(); if (G.mode === 'menu') { G.score = G.combo = 0; } mode('play'); canvas.focus(); }

// ---------- loop ----------
const dyn = makeQuality({ lo: Q.auto[1] }); let last = 0, acc = 0, ft = 16;
function move(dt) {
  drive(dt); if (friends?.on) { convoy(dt); friends.step(dt); for (const c of friends.near) meet(c, c.pr, dt); race.step(dt); return; } traffic(dt); if (!race.on) return; for (const c of race.bots) { c.pr = c.rel; if (c.rel > 8) c.done = false; } race.step(dt); for (const c of race.bots) meet(c, c.pr, dt);
}
function tick(dt) { if (!(dt > 1e-4)) return; const n = Math.max(1, Math.ceil(dt / .0125)); for (let i = 0; i < n; i++) move(dt / n); if (friends?.on) friends.send(dt); render(dt); if (race.over && G.mode === 'play' && race.t > race.me.time + 1.8) showResult(); snd.update({ rpm: G.rpm, thr: G.thr, speed: G.v, tunnel: inTunnel(G.s), cabin: !!G.cab, scrape: G.scrape, skid: G.hb && G.v > 8 ? 1 : Math.max(0, Math.abs(G.steer * G.yaw * G.v) / 42 - .75) * 2 + (G.brk > .8 && G.v > 20 ? .25 : 0), mix: G.mode === 'play' ? 1 : .5 }); }
// The title screen is only a backdrop: 30 fps, and a still picture once nobody has touched it for a while, so a copy left open costs nothing.
// Browsers also send move and resize events when nothing really changed, so only a new position or size counts.
let wokeAt = performance.now(), seen = {}; const wake = e => { const k = e.type === 'pointermove' ? e.screenX + ',' + e.screenY : e.type === 'resize' ? innerWidth + 'x' + innerHeight : 0; if (k && seen[e.type] === k) return; const first = !(e.type in seen); seen[e.type] = k; if (!(first && e.type === 'pointermove')) wokeAt = performance.now(); };
seen.resize = innerWidth + 'x' + innerHeight; for (const e of ['pointermove', 'pointerdown', 'keydown', 'wheel', 'focus', 'resize']) addEventListener(e, wake, { passive: true });
function frame(t) {
  requestAnimationFrame(frame); if (/menu|setup|garage|result|friends/.test(G.mode)) { if (performance.now() - wokeAt > (/menu|setup|friends/.test(G.mode) ? 8000 : 30000)) { last = t; return; } if (/menu|setup|friends/.test(G.mode) && t - last < 30) return; }
  let dt = (t - last) / 1000; last = t; if (dt > .25 || G.mode === 'load') return; const raw = dt; dt = Math.min(dt, .05); if (G.hold) return; if (G.mode === 'pause' && !friends?.on) return; if (G.mode === 'garage') { garage.tick(dt); return; } tick(dt); hudT += dt; if (hudT > .05) { hudT = 0; hud(); }
  ft = lerp(ft, raw * 1000, .04); G.fps = 1000 / ft;
  if (quality === 'auto' && G.mode === 'play') { const q = dyn.frame(raw * 1000); if (q !== null) { scale = q; resize(); } }
}
G.sim = (n, dt = 1 / 80) => { for (let i = 0; i < n; i++) move(dt); };
G.step = (n = 1, dt = 1 / 60) => { for (let i = 0; i < n; i++) tick(dt); hud(); };
Object.assign(G, { raceCtl: race, startRace, endRace, openSetup, renderer, post, camera, scene, U, cars: () => cars, player: () => player, sparks, snd, resize, setScale(v) { scale = v; resize(); } });

// ---------- input wiring ----------
addEventListener('keydown', e => {
  if (e.target.closest?.('select,input')) return; keys[e.code] = true; if (/Arrow|Space/.test(e.code) && !/setup|result|friends/.test(G.mode)) e.preventDefault(); if (e.repeat || G.mode === 'friends') return;
  if (G.mode === 'garage') { garage.key(e.code); return; } if (G.mode === 'setup') { if (e.code === 'Escape') mode('menu'); else if (e.code === 'Enter' && document.activeElement?.tagName !== 'BUTTON') startRace(); return; } if (G.mode === 'result') { if (e.code === 'Escape') { if (friends.on) friends.toRoom(); else { endRace(); mode('menu'); } } return; } if (G.mode === 'menu') { if (e.code === 'KeyG') garage.open(); else if (e.code === 'KeyR') openSetup(); else if (e.code === 'KeyO') friends.open(); else if (/Enter|Space|Arrow|Key[WASD]/.test(e.code)) begin(); return; } if (e.code === 'Escape' || e.code === 'KeyP') return G.mode === 'pause' ? begin() : mode('pause'); if (G.mode === 'pause') { if (e.code === 'Enter') begin(); return; }
  if (e.code === 'KeyC') G.cam = (G.cam + 1) % 5, store.set('cam', G.cam), document.querySelectorAll('select[data-k=cam]').forEach(o => o.value = G.cam); if (e.code === 'KeyH') document.body.classList.toggle('nohud'); if (e.code === 'KeyL') G.lights = !G.lights; if (e.code === 'KeyM') snd.mute(!snd.muted); if (e.code === 'KeyF') full(); if (e.code === 'KeyT') { G.manual = !G.manual; toast(G.manual ? 'Manual gearbox' : 'Automatic gearbox', G.manual ? 'E shifts up, Q shifts down' : 'PDK shifts for you'); } if (G.manual) { if (e.code === 'KeyE') shift(1); if (e.code === 'KeyQ') shift(-1); }
});
addEventListener('keyup', e => { keys[e.code] = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; if (G.mode === 'play' && !G.hold && !friends?.on) mode('pause'); }); document.addEventListener('visibilitychange', () => { if (document.hidden && G.mode === 'play' && !friends?.on) mode('pause'); });
const full = () => { try { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()?.catch?.(() => { }); } catch { } };
$('go').onclick = begin; $('resume').onclick = begin; $('fs').onclick = full; $('fs').hidden = !document.fullscreenEnabled; $('camb').onclick = () => { G.cam = (G.cam + 1) % 5; store.set('cam', G.cam); }; $('pb').onclick = () => mode('pause'); $('race').onclick = openSetup; $('quit').onclick = () => { if (friends.inRoom()) friends.leave(); else if (race.on) endRace(); else bank(); mode('menu'); snd.hush(false); };
for (const [id, k] of [['tl', 'l'], ['tr', 'r'], ['tb', 'b']]) { const e = $(id), f = v => ev => { ev.preventDefault(); tk[k] = v; }; e.addEventListener('pointerdown', f(1)); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) e.addEventListener(n, f(0)); }
for (const s of document.querySelectorAll('select[data-k=start],#fstart')) for (const [at, name] of AREAS) s.add(new Option(name, at));
for (const s of document.querySelectorAll('select[data-k]')) { s.value = G[s.dataset.k] ?? quality; s.onchange = () => { store.set(s.dataset.k === 'feel' ? 'feel2' : s.dataset.k, s.value); if (s.dataset.k === 'cam') G.cam = +s.value; else if (s.dataset.k === 'start') { G.start = +s.value; goTo(+s.value + 260); } else if (s.dataset.k === 'feel') { G.feel = s.value; steering.feel(G.feel); } else if (s.dataset.k === 'quality') { quality = s.value; scale = 1; dyn.reset(1); resize(); } else { G.traffic = s.value; buildTraffic(); } document.querySelectorAll(`select[data-k=${s.dataset.k}]`).forEach(o => o.value = s.value); }; }
if (touch) document.body.classList.add('touch');

// ---------- boot ----------
(async () => {
  const names = Object.keys(TYPES).filter(n => TYPES[n].first), size = { gt3rs: 6.23e6 }, got = {}; const tot = 9.15e6; const prog = n => e => { got[n] = e.loaded; const p = Math.min(1, Object.values(got).reduce((a, b) => a + b, 0) / tot); $('load').style.transform = `scaleX(${p})`; };
  const [w, src, zsrc, ...tr] = await Promise.all([buildWorld(scene, renderer.capabilities.getMaxAnisotropy()), loadGLB('gt3rs', prog('gt3rs')), loadGLB('z350', prog('z350')), ...names.map(n => loadGLB('traffic_' + n, prog(n)))]); world = w; names.forEach((n, i) => protos[n] = prepTraffic(n, tr[i])); initSparks();
  garage = G.garage = createGarage({ G, scene, snd, store, gt3: () => buildPlayer(src), gt3r: () => buildRacer(src), z: () => buildZ(zsrc), use: p => { player = p; }, begin: () => friends.choosing ? toRoom() : forRace ? startRace() : begin(), mode: m => { if (m === 'menu' && friends.choosing) toRoom(); else if (m === 'menu' && forRace) { forRace = false; $('gdrive').textContent = 'Drive'; openSetup(); } else mode(m); }, goTo, render, hideTraffic: () => { cars.forEach(c => { c.s = -1e9; }); opps.forEach(c => { c.s = -1e9; }); } }); garage.select(store.get('car', 'n12'), true); gantry = createGantry(scene); friends = G.friends = createFriends({ G, store, scene, camera, race, ui, gantry: () => gantry, garage: () => garage, toast, mode, begin, stand, clearRoad: buildTraffic, endRace, sound: () => snd.start(), compile: async g => {
    // shaders first, then its shapes and pictures are sent to the graphics chip by drawing it once into a single dot, so nothing stutters when it turns up on the road
    renderer.setRenderTarget(post.scene); await renderer.compileAsync(g, camera, scene); const cull = []; g.traverse(o => { if (o.isMesh && o.frustumCulled) { cull.push(o); o.frustumCulled = false; } }); const s = new THREE.Scene(), t = post.refl; s.add(g);
    t.scissor.set(0, 0, 1, 1); t.scissorTest = true; renderer.setRenderTarget(t); renderer.render(s, camera); t.scissorTest = false; renderer.setRenderTarget(null); s.remove(g); for (const o of cull) o.frustumCulled = true; await new Promise(r => setTimeout(r, 60));
  } }); buildTraffic(); resize(); lastS = G.s; $('loadmsg').textContent = 'Warming up'; await new Promise(r => setTimeout(r, 30)); G.step(2); mode('menu'); friends.fromLink(); friends.connect(); requestAnimationFrame(t => { last = t; frame(t); });
  for (const n of Object.keys(TYPES)) if (!protos[n]) try { const g = await loadGLB('traffic_' + n); protos[n] = prepTraffic(n, g); await new Promise(r => setTimeout(r, 120)); } catch (e) { console.warn('left out', n, e.message); }   // the other cars join while you are on the menu or driving
  deck = [];
  if (!touch) for (const k of ['rakshas', 'garuda', 'toofan', 'z4', 'vgt', 'ss', 'z', 'gt3r', 'r10', 'gt3']) { await new Promise(r => setTimeout(r, 300)); if (!/menu|friends/.test(G.mode)) break; await garage.warm(k, g => { renderer.setRenderTarget(post.scene); return renderer.compileAsync(g, camera, scene); }); }
})().catch(e => { console.error(e); $('loadmsg').textContent = 'Could not load the game: ' + e.message; });
