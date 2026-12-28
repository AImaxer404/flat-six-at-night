// Playing with friends: the room, who has a seat in it, one clock for everybody and where every car is. Nothing here draws.
// Everything travels as presence: each page keeps one small object up to date and the whole room sees it.
//   n name, c car, p paint, w this page's clock when sent, o what to add to it to get the room's clock
//   d the car on the road [time, s, x, v, vx, accel, yaw, brake, fire], f the finish [round, seconds]
//   from the host: h its turn as host, q who has a seat, g the round everybody drives, e the others' clocks sent back to them
// What others send is only ever read as numbers in a range, names cut short, or ids from a list.
export const MAX = 6, ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', CODE = 5;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (k, dt) => 1 - Math.exp(-k * dt), num = (v, a, b, d = 0) => typeof v === 'number' && isFinite(v) ? clamp(v, a, b) : d, cut = (v, k) => Math.round(v * k) / k;
export const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(CODE)), b => ABC[b % ABC.length]).join('');
export const cleanCode = s => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE);
export const cleanName = s => typeof s === 'string' ? Array.from(s.slice(0, 80).replace(/[^\p{L}\p{M}\p{N}\p{Extended_Pictographic} _.\-'!]/gu, '').replace(/\s+/g, ' ').trim()).slice(0, 14).join('') : '';
const wait = ms => new Promise(r => setTimeout(r, ms)), oops = code => Object.assign(new Error(code), { code });

// valid: { car(id) -> id, paint(id) -> id, traffic: [ids], loop: metres round the map }.  on(event, data): people, go, came, left, host, closed, rooms
export function createNet({ valid, on, raw = () => performance.timeOrigin + performance.now() }) {
  const N = { me: '', code: '', name: '', host: false, hostId: '', seats: [], go: null, off: 0, synced: false, since: 0 };
  let lobby = null, room = null, stops = [], timer = 0, here = new Set(), folk = new Map(), turn = 0, probe = [], rough = false, sent = 0, handled = '', left = -1e9, noHost = 0, noSeat = 0, advert = '', ended = false;
  N.time = () => raw() + N.off;                                              // the room's clock, ms

  // ---------- what I tell the others ----------
  function put(patch = {}) {
    if (!room) return; const t = raw(); sent = t; const m = { ...patch, w: Math.round(t), o: Math.round(N.off) };
    if (N.host) m.e = N.seats.filter(p => folk.get(p)?.w).map(p => { const P = folk.get(p); return [p, P.w, Math.round(t - P.wAt)]; });
    room.presence(m).catch(() => { });
  }
  const show = () => {                                                       // the host lists its room for everyone who has the game open
    if (!lobby) return; const r = room && N.host ? { c: N.code, n: N.name, k: N.seats.length, m: N.go ? N.go.k : 'open' } : null, s = JSON.stringify(r); if (s === advert) return; advert = s; lobby.presence({ r }).catch(() => { });
  };
  N.rooms = () => {
    const seen = new Set(), out = []; for (const q of lobby?.peers() || []) { const r = q.kind === 'viewer' && !q.sameTab && q.presence?.r; if (!r || typeof r !== 'object') continue; const code = cleanCode(r.c); if (code.length !== CODE || seen.has(code)) continue; seen.add(code); out.push({ code, host: cleanName(r.n) || 'Driver', n: num(r.k, 1, MAX, 1) | 0, mode: r.m === 'race' ? 'race' : r.m === 'cruise' ? 'cruise' : 'open' }); }
    return out;
  };

  // ---------- what the others tell me ----------
  const readGo = g => g && typeof g === 'object' && typeof g.id === 'string' ? { id: g.id.slice(0, 12), k: g.k === 'race' ? 'race' : 'cruise', at: num(g.at, 0, 1e15), s: num(g.s, 0, valid.loop), len: num(g.len, 1000, 60000, 4000), tr: valid.traffic.includes(g.tr) ? g.tr : 'normal', q: Array.isArray(g.q) ? g.q.filter(p => typeof p === 'string').slice(0, MAX) : [] } : null;
  function read(P, a, t) {
    P.raw = a; P.bye = !!a.z; const name = cleanName(a.n) || 'Driver', car = valid.car(a.c), paint = valid.paint(a.p), h = num(a.h, 0, 1e6) | 0, news = name !== P.name || car !== P.car || paint !== P.paint || h !== P.h; Object.assign(P, { name, car, paint, h });
    const w = num(a.w, 0, 1e15); if (w !== P.w) { P.w = w; P.wAt = t; } P.o = num(a.o, -1e15, 1e15);
    if (h) { P.q = Array.isArray(a.q) ? a.q.filter(p => typeof p === 'string').slice(0, MAX) : []; P.g = readGo(a.g); }
    const d = a.d; if (!Array.isArray(d)) P.st = null; else { const at = num(d[0], 0, 1e15); if (at !== P.st?.t) { P.st = { t: at, s: num(d[1], -1e4, 1e8), x: num(d[2], -6.4, 6.4), v: num(d[3], 0, 160), vx: num(d[4], -14, 14), a: num(d[5], -25, 14), y: num(d[6], -.7, .7), brk: num(d[7], 0, 1), fire: num(d[8], 0, 1.5) }; P.stAt = t; } }
    if (Array.isArray(a.f) && typeof a.f[0] === 'string') P.fin = [a.f[0].slice(0, 12), num(a.f[1], 1, 1e5, 0)]; return news;
  }
  // the host sends my own clock back to me with how long it kept it, which gives the way there and back and so the difference between our clocks
  function sync(P, t) {
    const e = Array.isArray(P.raw.e) ? P.raw.e.find(q => Array.isArray(q) && q[0] === N.me) : null; if (!e) { if (!rough && !N.synced) { rough = true; N.off = P.w + P.o - t; } return; }
    const trip = t - num(e[1], 0, 1e15) - num(e[2], 0, 1e7); if (!(trip >= 0 && trip < 4000)) return; probe.push([trip, P.w + trip / 2 - t + P.o]); if (probe.length > 60) probe.shift();
    const best = probe.reduce((a, b) => b[0] < a[0] ? b : a), d = best[1] - N.off; N.off += !N.synced || Math.abs(d) > 120 ? d : clamp(d, -1.5, 1.5); N.synced = true; N.trip = best[0];
  }
  function hear({ peers }) {
    if (!room) return; const t = raw(); let news = false; here = new Set();
    for (const q of peers) {
      if (q.kind !== 'viewer') continue; here.add(q.peer); if (q.sameTab) { N.me = q.peer; continue; } const a = q.presence; if (!a || typeof a.n !== 'string') continue; if (a.z) { here.delete(q.peer); if (!folk.has(q.peer)) continue; }
      let P = folk.get(q.peer); if (!P) { P = { peer: q.peer, st: null, fin: null, q: [], g: null, w: 0, wAt: 0, s: 0, x: 0, v: 0 }; folk.set(q.peer, P); news = true; } if (!a.z) P.gone = 0; if (P.raw !== a) news = read(P, a, t) || news;
    }
    let H = N.host ? { peer: N.me, h: turn } : null; for (const P of folk.values()) if (P.h && here.has(P.peer) && (!H || P.h > H.h || (P.h === H.h && P.peer < H.peer))) H = P;
    if (H && H.peer !== N.me) {
      if (N.host) { N.host = false; put({ h: null, q: null, g: null, e: null }); show(); news = true; } if (N.hostId !== H.peer) { N.hostId = H.peer; probe = []; news = true; }
      turn = Math.max(turn, H.h); noHost = 0; if (H.q.join() !== N.seats.join()) { N.seats = H.q; news = true; } if (N.me) sync(H, t);
      if ((H.g?.id || '') !== (N.go?.id || '')) { N.go = H.g; news = true; } if (N.go && N.go.id !== handled && N.joined && N.seats.includes(N.me)) { handled = N.go.id; if (N.go.q.includes(N.me)) on('go', N.go); }
    }
    if (news) on('people');
  }

  // ---------- ten times a second: seats, a lost host, a sign of life ----------
  function pulse() {
    if (!room) return; const t = raw();
    for (const [id, P] of folk) if (!here.has(id)) { P.gone ||= t; if (P.bye || t - P.gone > 8000) { folk.delete(id); if (id === N.hostId && P.bye) noHost = 1; if (N.seats.includes(id)) on('left', P); on('people'); } }
    if (N.host) {
      const s = N.seats.filter(p => p === N.me || here.has(p) || (folk.get(p) && !folk.get(p).bye && t - folk.get(p).gone < 8000)); for (const P of folk.values()) if (here.has(P.peer) && !s.includes(P.peer) && s.length < MAX) s.push(P.peer);
      if (s.join() !== N.seats.join()) { const fresh = s.filter(p => !N.seats.includes(p)); N.seats = s; put({ q: s }); for (const p of fresh) on('came', folk.get(p)); on('people'); } show();
    } else if (N.joined) {
      if (here.has(N.hostId)) noHost = 0; else { noHost ||= t; if (t - noHost > 3500 && N.seats.find(p => p !== N.hostId && here.has(p)) === N.me) lead(N.seats.filter(p => p !== N.hostId)); }
      if (N.seats.includes(N.me) || !here.has(N.hostId)) noSeat = 0; else { noSeat ||= t; if (t - noSeat > 3000 && N.seats.length >= MAX) { shut(); on('closed', 'full'); return; } }
    }
    if (t - sent > 450) put();
  }
  function lead(seats) { N.host = true; N.hostId = N.me; turn++; N.seats = seats.includes(N.me) ? seats : [N.me, ...seats]; noHost = 0; put({ h: turn, q: N.seats, g: N.go }); on('host'); on('people'); show(); }

  // ---------- in and out ----------
  N.connect = async use => {                                                 // use: () => the room capability, or null
    if (lobby) return true; const r = await use(); if (!r) return false; lobby ||= r; lobby.onPeers(() => on('rooms'), () => { ended = true; on('rooms'); }); lobby.onConnection(() => on('rooms')); return true;
  };
  // can a room really be opened from here? Steps into an empty one and out again
  N.check = async () => { for (let i = 0; i < 300 && !lobby?.connected(); i++) { if (ended) return false; await wait(100); } try { const r = await lobby.join('ready'); if (!room) await r.leave(); return true; } catch { return false; } };
  N.ready = () => !!lobby && !ended && lobby.connected();
  async function enter(code) {
    if (!lobby) throw oops('offline'); shut(); if (raw() - left < 250) await wait(250); for (let i = 0; i < 80 && !lobby.connected(); i++) { if (ended) throw oops('offline'); await wait(100); } if (!lobby.connected()) throw oops('offline');
    try { room = await lobby.join('race-' + code.toLowerCase()); } catch (e) { throw oops(e?.code === 'limit_reached' ? 'busy' : 'offline'); }
    Object.assign(N, { code, host: false, hostId: '', seats: [], go: null, off: 0, synced: false, joined: false, since: 0 }); turn = 0; probe = []; rough = false; handled = ''; noHost = noSeat = 0; folk = new Map(); here = new Set();
    const R = room; stops = [R.onPeers(hear, () => { if (room === R) { shut(); on('closed', 'lost'); } })]; for (let i = 0; i < 50 && !N.me; i++) { N.me = R.peers().find(q => q.sameTab)?.peer || ''; if (!N.me) await wait(60); } if (!N.me) { shut(); throw oops('offline'); }
    timer = setInterval(pulse, 100);
  }
  N.create = async who => { await enter(newCode()); me(who); N.joined = true; put({ n: N.name, c: who.car, p: who.paint, g: null, z: null }); lead([N.me]); };
  N.join = async (code, who) => {
    await enter(code); for (let i = 0; i < 70 && !N.hostId; i++) await wait(100); if (!N.hostId) { shut(); throw oops('none'); } if (N.seats.length >= MAX && !N.seats.includes(N.me)) { shut(); throw oops('full'); }
    handled = N.go?.id || ''; me(who); put({ n: N.name, c: who.car, p: who.paint, z: null }); for (let i = 0; i < 80 && room && !N.seats.includes(N.me); i++) await wait(100); if (!room) throw oops('lost'); if (!N.seats.includes(N.me)) { shut(); throw oops('full'); } N.joined = true;
  };
  function me(who) { N.name = cleanName(who.name) || 'Driver'; }
  N.update = who => { if (who.name !== undefined) me(who); put({ n: N.name, c: who.car, p: who.paint }); };
  function shut() { const R = room; room = null; clearInterval(timer); for (const f of stops) f(); stops = []; if (R) { left = raw(); R.presence({ z: 1 }).catch(() => { }); setTimeout(() => R.leave().catch(() => { }), 120); } Object.assign(N, { code: '', host: false, hostId: '', seats: [], go: null, joined: false }); folk = new Map(); show(); }
  N.leave = shut;

  // ---------- rounds ----------
  N.begin = o => { if (!N.host) return; const g = readGo({ ...o, id: Math.random().toString(36).slice(2, 10), at: Math.round(N.time() + (o.k === 'race' ? 7500 : 1200)), q: o.k === 'race' ? N.seats.map(p => [Math.random(), p]).sort((a, b) => a[0] - b[0]).map(a => a[1]) : N.seats }); N.go = g; handled = g.id; put({ g, f: null }); show(); on('go', g); };
  N.rest = () => { if (N.host && N.go) { N.go = null; put({ g: null }); show(); } N.park(); };                                     // the host is back in the room: the next one to arrive waits there too
  N.park = () => put({ d: null });
  N.fresh = since => { N.since = since; for (const P of folk.values()) { P.st = null; P.on = false; P.s = NaN; } put({ f: null }); };   // a new round: forget where everyone was before it
  N.finish = (id, time) => put({ f: [id, cut(time, 1000)] });
  N.send = q => { if (room && raw() - sent > 52) put({ d: [Math.round(N.time()), cut(q.s, 100), cut(q.x, 100), cut(q.v, 100), cut(q.vx, 100), cut(q.a, 10), cut(q.y, 1000), cut(q.brk, 10), cut(q.fire, 10)] }); };
  N.people = () => N.seats.map(p => p === N.me ? { peer: p, me: true, name: N.name, host: N.host } : folk.get(p) && { ...pick(folk.get(p)), host: p === N.hostId }).filter(Boolean);
  const pick = P => ({ peer: P.peer, name: P.name, car: P.car, paint: P.paint, P }); N.of = p => folk.get(p);
  N.hostName = () => N.host ? N.name : folk.get(N.hostId)?.name || 'the host';

  // where every car is right now: what its driver last said, moved on by the time that has passed since
  N.step = dt => {
    const T = N.time(), t = raw(); for (const P of folk.values()) {
      const q = P.st; P.on = !!q && !P.gone && q.t > N.since && t - P.stAt < 2500; if (!P.on) { P.s = NaN; continue; }
      const age = clamp((T - q.t) / 1000, 0, 1), k = Math.min(age, .35), s = q.s + q.v * age + q.a * k * (age - k / 2), v = Math.max(0, q.v + q.a * k), x = clamp(q.x + q.vx * Math.min(age, .22), -6.38, 6.38);
      if (!(Math.abs(P.s + P.v * dt - s) < 45)) { P.s = s; P.x = x; P.v = v; P.vx = q.vx; P.y = q.y; P.brk = q.brk; } else { P.s += P.v * dt; P.s += (s - P.s) * ease(8, dt); P.v += (v - P.v) * ease(12, dt); const x0 = P.x; P.x += (x - P.x) * ease(13, dt); P.vx += ((P.x - x0) / Math.max(dt, .001) - P.vx) * ease(9, dt); P.y += (q.y - P.y) * ease(12, dt); P.brk += (q.brk - P.brk) * ease(12, dt); }
      P.fire = Math.max(q.fire * (age < .2 ? 1 : 0), (P.fire || 0) * Math.exp(-14 * dt));
    }
  };
  return N;
}

// ---------- the same traffic for everybody ----------
// Worked out from the room's clock, so nobody has to send it: every car keeps to its lane at one speed, in a pattern that repeats once round the map.
export const FLOW = 25, SLOT = 80;
const hash = (k, i) => { let h = Math.imul(k + 1, 374761393) ^ Math.imul(i + 7, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const THICK = { light: [.34, .10], normal: [.10, .32], heavy: [0, .58] };        // how often a place in the pattern is empty, and how often it holds two cars side by side
// the cars at place k: [{ lane, at (metres from the pattern's start), type 0..1, slim }]. One lane is always free, and the next place is far enough on to change lane before it
export function pattern(k, how, places) {
  const m = ((k % places) + places) % places, [none, two] = THICK[how] || THICK.normal, r = hash(m, 0); if (r < none) return []; const l = hash(m, 1) * 3 | 0, at = k * SLOT + (hash(m, 2) - .5) * 14;
  if (r > 1 - two) return [(l + 1) % 3, (l + 2) % 3].map((lane, i) => ({ lane, at: at + (hash(m, 3 + i) - .5) * 4, type: hash(m, 5 + i), slim: i > 0 })); return [{ lane: l, at, type: hash(m, 5), slim: false }];
}
