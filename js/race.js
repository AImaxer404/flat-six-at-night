// Racing against bots: the grid, the start, how the bots drive, places and times. Drawing is done by main.js (bots are laid out like traffic).
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

// pow: engine compared with the same car driven by you. top: speed they dare in traffic, m/s. side: how sharply they change lane.
// ease: how much a bot far ahead backs off. push: how much harder one behind you drives. slip: small mistakes per minute. grip: braking, m/s2
// Every race each bot has a good or a bad day (form), so it is not the same rival, or the same result, twice.
export const LEVELS = {
  easy: { pow: .95, top: 71, side: .95, ease: .52, push: .08, slip: 3, grip: 10 },
  normal: { pow: 1.2, top: 86, side: 1.2, ease: .44, push: .16, slip: 1.2, grip: 12 },
  hard: { pow: 1.4, top: 95, side: 1.4, ease: .28, push: .20, slip: .4, grip: 14 },
};
const DRIVERS = ['Kaito', 'Vega', 'Blaze', 'Rin', 'Mako', 'Nova', 'Zed'], ME = { hw: .9, hl: 2.28 };
const XS = [-4.7, -3.6, -1.8, 0, 1.8, 3.6, 4.7], STEP = .2, LOOK = 15;       // where on the road a bot may aim, and how far it thinks ahead (3 s)

export function createRace({ G, pull, cars, inTunnel, event }) {
  const R = { on: false, t: 0, len: 0, from: 0, to: 0, pos: 8, total: 8, over: false, bots: [], order: [], lit: 0 }; let L = LEVELS.normal;

  // riders: [{ p, m, car, power }] in grid order, best first. You start at the back.
  function start(riders, level, len, s) {
    L = LEVELS[level] || LEVELS.normal; R.on = true; R.over = false; R.t = -4.2; R.len = len; R.from = s; R.to = s + len; R.lit = -1; R.total = riders.length + 1; R.pos = R.total; R.rubs = 0; R.me = { me: true, time: 0 };
    R.bots = riders.map((q, i) => ({ ...q, bot: true, name: DRIVERS[i % DRIVERS.length], s: s - 3 - i * 6, x: [-3.6, 0, 3.6][i % 3], tx: [-3.6, 0, 3.6][i % 3], v: 0, vx: 0, px: 0, sv: 0, spin: 0, sig: 0, brk: 1, rel: 0, wait: i * .02, time: 0, slip: 0,
      skill: 1.03 - Math.random() * .09, line: (Math.random() - .5) * 5, f: 1, top: 40, late: .08 + Math.random() * .28, done: true, lane: i % 3 }));
    G.s = s - 3 - riders.length * 6; G.x = [-3.6, 0, 3.6][riders.length % 3]; G.v = 0; G.gear = 1; for (const c of R.bots) c.rel = c.s - G.s; rank();
  }
  // friends instead of bots: riders are the cars friends.js keeps up to date, clock is the time since the lights that everybody shares
  function startNet(riders, len, s, slot, clock) {
    R.on = true; R.over = false; R.net = clock; R.t = clock(); R.len = len; R.from = s; R.to = s + len; R.lit = -1; R.total = riders.length + 1; R.rubs = 0; R.me = { me: true, time: 0 }; R.bots = riders;
    for (const c of riders) { c.s = s - 3 - c.slot * 6; c.x = c.tx = [-3.6, 0, 3.6][c.slot % 3]; c.hide = false; } G.s = s - 3 - slot * 6; G.x = [-3.6, 0, 3.6][slot % 3]; G.v = 0; G.gear = 1; for (const c of riders) c.pr = c.rel = c.s - G.s; R.pos = rank();
  }
  function drop(c) { R.bots = R.bots.filter(q => q !== c); R.total = R.bots.length + 1; R.pos = rank(); }
  function stop() { R.on = false; R.net = null; R.bots = []; R.order = []; }

  // everything a bot has to keep clear of
  function around(c, far) {
    const o = []; for (const q of cars()) { const z = q.s - c.s; if (z > -16 && z < far) o.push({ z, x: q.x, v: q.v, vx: q.vx || 0, tx: q.tx, hw: q.p.hw, hl: q.p.hl }); }
    for (const q of R.bots) if (q !== c) { const z = q.s - c.s; if (z > -14 && z < far) o.push({ z, x: q.x, v: q.v, vx: q.vx, tx: q.tx, hw: q.p.hw, hl: q.p.hl }); }
    const z = G.s - c.s; if (z > -14 && z < far) o.push({ z, x: G.x, v: G.v, vx: G.vx || 0, tx: G.x + (G.vx || 0) * .5, hw: ME.hw, hl: ME.hl }); return o;
  }
  // try lines through the next seconds, each a first move and a second one, and take the one that gets furthest without touching anyone
  function plan(c, top) {
    const o = around(c, 40 + c.v * 3), edge = inTunnel(c.s + 40) ? 4.4 : 4.9, side = (2.8 + Math.min(c.v, 90) * .065) * L.side; let best = c.tx, bc = 1e9;
    for (const p1 of XS) for (const p2 of XS) {
      const a = clamp(p1, -edge, edge), b = clamp(p2, -edge, edge); let x = c.x, v = c.v, z = 0, cost = Math.abs(a - c.x) * .08 + Math.abs(b - a) * .10 + Math.abs(a - c.tx) * .20 + Math.abs(a - c.line) * .04;
      for (let k = 1; k <= LOOK; k++) {
        const t = k * STEP; x += clamp(((t > 1 ? b : a) - x) * 2.2, -side, side) * STEP; v = Math.min(top, v + 3 * STEP); z += v * STEP;
        for (const q of o) {
          const dz = q.z + q.v * t - z, gz = Math.abs(dz) - q.hl - c.p.hl; if (gz > 1.5) continue; const ox = q.x + clamp((q.tx ?? q.x) - q.x, -2.2 * t, 2.2 * t), gx = Math.abs(ox - x) - q.hw - c.p.hw; if (gx > .4) continue;
          if (gx > .18) { cost += .25; continue; }
          if (dz > 0 && k > 1 && gz > -(v - q.v) * STEP - 1) { cost += (v - q.v) * .10 * (1.3 - t / 4); z = Math.min(z, dz + z - q.hl - c.p.hl - 1.5); v = Math.min(v, Math.max(q.v, 2)); } else cost += 14 * (1.2 - t / 4);
        }
      }
      cost -= z * .085; if (cost < bc) { bc = cost; best = a; }
    }
    c.tx = best;
  }
  function ride(c, dt) {
    c.wait -= dt; if (c.wait <= 0) {
      c.wait = .11 + Math.random() * .04; const gap = c.s - G.s, f = R.over ? 1 : gap > 35 ? 1 - clamp((gap - 35) / 260, 0, 1) * L.ease : 1 + clamp((-gap - 5) / 90, 0, 1) * L.push;
      c.f = f; c.top = c.time ? 44 : L.top * c.skill * f; plan(c, c.top); if (Math.random() < L.slip / 60 * .13) c.slip = .3 + Math.random() * .5;
    }
    c.slip = Math.max(0, c.slip - dt);
    // whoever is in the way: go round if there is time for it, otherwise brake as late as the car allows
    const side = (2.8 + Math.min(c.v, 90) * .065) * L.side * clamp(c.v / 12, 0, 1); let lim = c.top;
    for (const q of around(c, 30 + c.v * 2.4)) {
      if (q.z <= 0) continue; const w = q.hw + c.p.hw + .1, g = q.z - q.hl - c.p.hl, dv = c.v - q.v, now = Math.abs(q.x - c.x), then = Math.abs(q.x - c.tx); if (now > w && (then > w || g > 12)) continue;
      const hit = dv > 0 ? g / dv : 9; if (hit > 2.6) continue; if (then > w && hit > (Math.abs(c.tx - c.x) - then + w) / side + .12 && g > 1) continue;
      lim = Math.min(lim, g > 1.6 ? q.v + Math.sqrt(2 * L.grip * (g - 1.6)) : q.v - (1.6 - g) * 2);
    }
    const go = c.v > lim ? Math.max(-(L.grip + 3), (lim - c.v) / dt) : c.slip > 0 ? -1.5 : Math.min(pull(c.v, c.power * L.pow * (c.f > 1 ? c.f * c.f : 1)), (lim - c.v) / dt); c.v = Math.max(0, c.v + go * dt); c.brk = damp(c.brk, go < -2.5 ? 1 : 0, 9, dt);
    c.vx = damp(c.vx, clamp((c.tx - c.x) * 2.8, -side, side), 9, dt);
  }
  // cars that touch slide apart instead of through each other
  function apart(c, q, hold) {
    const gx = Math.abs(c.x - q.x) - c.p.hw - q.p.hw, dz = c.s - q.s, gz = Math.abs(dz) - c.p.hl - q.p.hl; if (gx >= 0 || gz >= 0) return; if (hold) R.rubs++;
    if (gx > gz * .45) { const d = Math.sign(c.x - q.x) || 1; c.x -= d * gx * (hold ? 1 : .5); if (!hold) q.x += d * gx * .5; if (c.vx * d < 0) c.vx = 0; }
    else if (dz < 0) { c.s += gz; c.rel += gz; c.v = Math.min(c.v, q.v * .96); } else if (!hold) { q.s += gz; q.rel += gz; q.v = Math.min(q.v, c.v * .96); } else { c.s -= gz; c.v = Math.max(c.v, q.v); }
  }
  function rank() {
    const key = c => c.me ? (R.me.time ? 1e7 - R.me.time : G.s) : c.time ? 1e7 - c.time : c.s; R.order = [R.me, ...R.bots].sort((a, b) => key(b) - key(a)); return R.order.indexOf(R.me) + 1;
  }
  // t runs from the first moment on the grid; the lights go out at 0
  function step(dt) {
    if (!R.on) return; const was = R.t; if (R.net) R.t = Math.max(R.t, R.net()); else R.t += dt; const lit = R.t < -3.2 ? 0 : R.t < -2.2 ? 1 : R.t < -1.2 ? 2 : R.t < 0 ? 3 : R.t < 1.5 ? 4 : -1; if (lit !== R.lit) { R.lit = lit; event('lights', lit); }
    if (!R.net) for (const c of R.bots) {
      if (R.t > c.late) ride(c, dt); else { c.v = 0; c.brk = 1; }
      const lim = inTunnel(c.s) ? 4.6 : 5.2; c.x = clamp(c.x + (c.vx + (c.px || 0)) * dt, -lim, lim); c.px = damp(c.px || 0, 0, 2.2, dt); c.spin = damp((c.spin || 0) + (c.sv || 0) * dt, 0, 1.6, dt); c.sv = damp(c.sv || 0, 0, 3, dt); c.s += c.v * dt;
    }
    if (!R.net) for (let i = 0; i < R.bots.length; i++) { const c = R.bots[i]; for (let j = i + 1; j < R.bots.length; j++) apart(c, R.bots[j]); for (const q of cars()) if (Math.abs(q.s - c.s) < 16) apart(c, q, true); }
    if (!R.net) for (const c of R.bots) { c.rel = c.s - G.s; if (!c.time && c.s >= R.to) c.time = R.t - (c.s - R.to) / Math.max(c.v, 1); }
    if (!R.over && G.s >= R.to) { R.over = true; R.me.time = R.t - (G.s - R.to) / Math.max(G.v, 1); R.pos = rank(); event('finish', R.pos); return; }
    if (was < 0 && R.t >= 0) event('go');
    if (!R.over) { const p = rank(); if (p !== R.pos) { const up = p < R.pos, o = R.order[up ? p : p - 2]; if (R.t > 2.5) event(up ? 'gain' : 'lose', p, o?.name); R.pos = p; } }
  }
  const gapTo = o => o && !o.me ? { name: o.name, gap: Math.abs(o.s - G.s) } : null;
  const live = () => { const i = R.order.indexOf(R.me); return { pos: R.pos, total: R.total, left: Math.max(0, R.to - G.s), len: R.len, ahead: gapTo(R.order[i - 1]), behind: gapTo(R.order[i + 1]), rows: R.order.map(c => ({ name: c.me ? 'You' : c.name, me: !!c.me, out: !!c.time })) }; };
  // those still on the road are timed by the distance they have left
  const table = () => { const all = [R.me, ...R.bots].map(c => ({ name: c.me ? 'You' : c.name, car: c.me ? R.myCar : c.car, me: !!c.me, time: c.time || Math.max(R.t, R.me.time) + (R.to - c.s) / Math.max(c.v, 45) })).sort((a, b) => a.time - b.time); return all.map(r => ({ ...r, gap: r.time - all[0].time })); };
  return Object.assign(R, { start, startNet, drop, stop, step, live, table });
}
