// The engines are real recordings (see CREDITS.md). Each pull through the revs was followed cylinder by cylinder, straightened to a constant
// speed and woven into loops of 64 engine cycles, one loop per rev step. All loops start at the same crank position and hold the same number of
// samples per cycle, so they stay locked together at any rpm and blend without beating. Wind, tyres and scrapes are synthesised.
import { BANK } from './bank.js';
const CYC = 2048, LOOP = 64, ALT = 45, SR = 48000; // samples per 720 degree engine cycle, engine cycles per loop, and in the second, shorter loop cut from it
const mix = (a, b, k) => a + (b - a) * k, sat = x => x < 0 ? 0 : x > 1 ? 1 : x, ramp = (a, b, x) => { x = sat((x - a) / (b - a)); return x * x * (3 - 2 * x); };

// vol: loudness match. drive: how hard the exhaust is pushed. eq: fixed tone [Hz, Q, dB]. bite: extra edge at full load. bass: level of the low pressure wave
// lift: the crackle when you lift off [pops, gap s, extra gap s, strength, fade per pop, every second pop], then rate pops per second with a share of big ones, dying away over tail s. shift: the same for an upshift
// pop: playback speed [slowest, spread] and level of the recorded pops. press: extra push into the soft ceiling at high revs. rev: engine speed heard per rpm on the dial, for engines with a red line below the dial's
export const ENGINES = {
  6: { vol: 3.1, drive: 1.6, eq: [[110, .8, 3], [900, .7, 2], [2600, .8, 3]], bite: .5, bass: .9, idle: 1, pop: [.95, .3, .75], lift: [7, .062, .03, 1.2, .9, .6], shift: [2, .05, .01, 1.1, .8, .8], rate: 11, big: .3, tail: .7 },
  10: { vol: 3.6, drive: 1.8, eq: [[90, .8, 4], [420, .8, 2], [2200, .8, 2]], bite: .5, bass: 1.2, idle: 1.6, pop: [.8, .25, .7], lift: [4, .13, .09, 1.6, .85, .8], shift: [1, .1, 0, 1.6, 1, 1], rate: 6, big: .5, tail: .9 },
  12: { vol: 3.5, drive: 1.5, eq: [[140, .8, 2], [1600, .8, 2], [4200, .8, 3]], bite: .6, bass: .6, idle: .5, pop: [1.2, .4, .6], lift: [12, .03, .03, 1, .94, .55], shift: [3, .03, .012, 1, .8, .7], rate: 20, big: .15, tail: .6 },
  '6r': { press: 2, vol: 3.4, drive: 2.3, eq: [[95, .8, 5], [700, .7, 1], [3200, .6, 8]], bite: .9, bass: 1.2, idle: 1.4, pop: [.78, .3, .92], lift: [6, .125, .08, 1.35, .92, .75], shift: [2, .085, .02, 1.25, .85, .9], rate: 6, big: .5, tail: .9 },
  '6z': { vol: 3.4, drive: 2, eq: [[80, .8, 4], [1150, .8, 5], [2400, .9, 3]], bite: .7, bass: 1.3, idle: 1.3, pop: [1, .3, .7], lift: [3, .1, .07, 1, .85, .7], shift: [1, .05, 0, 1, 1, 1], rate: 4, big: .25, tail: .6 },
  'v8f': { rev: .96, vol: 3.4, drive: 2, eq: [[110, .8, 3], [1300, .8, 4], [3400, .7, 4]], bite: .75, bass: 1, idle: 1, pop: [1.15, .3, .75], lift: [4, .07, .04, 1.05, .88, .7], shift: [1, .05, 0, 1, 1, 1], rate: 4, big: .2, tail: .5 },
  'v8b': { rev: .765, vol: 3.9, drive: 2.2, eq: [[65, .8, 5], [600, .7, 5], [1700, .7, 5]], bite: .6, bass: 1.6, idle: 2.2, pop: [.72, .25, 1], lift: [3, .16, .1, 1.5, .85, .7], shift: [1, .06, 0, 1.4, 1, 1], rate: 3, big: .6, tail: .8 },
  // bank: whose recordings it plays. add: a second engine bolted on, half a firing step later [engine, level, samples later]. fx: what sings along: turbo whistle and blow-off, straight-cut gears, a jet turbine
  w16: { bank: 'v8f', add: ['v8b', .8, 128], rev: .80, vol: 3.5, drive: 2.4, eq: [[58, .8, 6], [310, .8, 4], [1500, .8, 2]], bite: .55, bass: 1.7, idle: 1.4, pop: [.62, .22, 1.05], lift: [5, .11, .07, 1.6, .9, .8], shift: [2, .07, .02, 1.5, .85, .9], rate: 5, big: .6, tail: 1, fx: { turbo: 1.7 } },
  jet: { bank: 12, rev: .93, vol: 3.2, drive: 1.7, eq: [[120, .8, 4], [820, .8, 3], [3000, .8, 2]], bite: .5, bass: 1, idle: .4, pop: [.68, .3, .8], lift: [2, .2, .12, 1.8, .9, .9], shift: [1, .08, 0, 1.6, 1, 1], rate: 2.5, big: .8, tail: 1.3, fx: { jet: 1.4 } },
  rot: { bank: '6r', rev: 1.30, vol: 3.2, drive: 2.6, eq: [[150, .8, 2], [1250, .9, 6], [2500, .9, 4], [6500, .7, -4]], bite: .85, bass: .8, idle: 3, pop: [.9, .5, 1], lift: [9, .055, .05, 1.35, .95, .5], shift: [3, .04, .02, 1.3, .8, .8], rate: 14, big: .4, tail: 1.1, fx: { turbo: 1.1 } },
  z4: { bank: 'v8b', rev: .94, vol: 3.5, drive: 2.3, eq: [[75, .8, 2], [480, .8, 4], [2100, .8, 5]], bite: .8, bass: 1, idle: 1.6, pop: [1.05, .3, .8], lift: [4, .085, .05, 1.2, .88, .7], shift: [2, .045, .01, 1.15, .8, .9], rate: 7, big: .35, tail: .6, fx: { gear: 2.3 } },
};
const RECS = [6, 10, 12, '6r', '6z', 'v8f', 'v8b'];

// 16 point windowed sinc, used once while a loop is unpacked
const SINC = (() => { const T = 16, R = 256, a = new Float32Array((R + 1) * T); for (let r = 0; r <= R; r++) for (let k = 0; k < T; k++) { const x = k - T / 2 + 1 - r / R, y = Math.PI * x; a[r * T + k] = Math.abs(x) >= T / 2 ? 0 : (Math.abs(x) < 1e-9 ? 1 : Math.sin(y) / y) * (.5 + .5 * Math.cos(2 * Math.PI * x / T)); } return a; })();
const LOUD = 4.8, EDGE = 3.5, POPS = 1.35, TUNNEL = 1.22; // how far the levelled engine is pushed into the soft ceiling, and dB of extra presence where the ear is sharpest; level of the crackle; how much louder the walls make it
const files = {}, banks = {}, breathe = () => new Promise(r => setTimeout(r));
const file = cyl => files[cyl] ||= Promise.resolve().then(() => fetch(new URL('../' + BANK[cyl].file, import.meta.url))).then(r => { if (!r.ok) throw Error('sound ' + r.status); return r.arrayBuffer(); }).catch(e => { delete files[cyl]; throw e; });
// unpack an engine: decode, find the marker click at the front, then stretch every loop to the common grid
export function loadBank(cyl) {
  const P = ENGINES[cyl]; if (P?.add) return banks[cyl] ||= twin(P).catch(e => { delete banks[cyl]; throw e; }); if (P?.bank) cyl = P.bank;
  return banks[cyl] ||= (async () => {
    const B = BANK[cyl], raw = await file(cyl), x = (await new OfflineAudioContext(1, 1, SR).decodeAudioData(raw.slice(0))).getChannelData(0); let c = 0; for (let i = 0; i < 9600; i++) if (Math.abs(x[i]) > Math.abs(x[c])) c = i;
    const n = B.rpm.length, len = LOOP * CYC, buf = new AudioBuffer({ numberOfChannels: n, length: len + ALT * CYC, sampleRate: SR });
    for (let k = 0; k < n; k++) { const S = B.S[k], p = c + B.at[k], st = S / CYC, o = new Float32Array(len + ALT * CYC), g = B.g[k]; for (let i = 0; i < len; i++) { const q = p + i * st, j = q | 0, r = ((q - j) * 256 + .5 | 0) * 16; let v = 0; for (let t = 0; t < 16; t++) v += x[j - 7 + t] * SINC[r + t]; o[i] = v * g; }
      // the second loop: cycles 9 to 54 of the first, its last cycle blended into what comes before its first one
      o.copyWithin(len, 9 * CYC, (9 + ALT) * CYC); for (let i = 0, e = len + (ALT - 1) * CYC; i < CYC; i++) { const u = .5 - .5 * Math.cos(Math.PI * i / CYC); o[e + i] = o[e + i] * (1 - u) + o[8 * CYC + i] * u; } buf.copyToChannel(o, k); if (k & 1) await breathe(); }
    const pops = B.pops.map(([a, l, g]) => { const b = new AudioBuffer({ numberOfChannels: 1, length: l, sampleRate: SR }), d = b.getChannelData(0); for (let i = 0; i < l; i++) d[i] = x[c + a + i] * g; return b; });
    delete files[cyl]; return { cyl, buf, pops, rpm: B.rpm, on: B.on };
  })().catch(e => { delete banks[cyl]; throw e; });
}

// two recorded engines on one crankshaft: every loop starts at the same crank angle, so the second one only has to be moved by half a firing step
async function twin({ bank, add: [other, k, off] }) {
  const A = await loadBank(bank), B = await loadBank(other), len = A.buf.length, L0 = LOOP * CYC, buf = new AudioBuffer({ numberOfChannels: A.rpm.length, length: len, sampleRate: SR }), m = 1 / Math.sqrt(1 + k * k);
  for (let i = 0; i < A.rpm.length; i++) {
    const [a, b] = i < A.on ? [0, B.on] : [B.on, B.rpm.length]; let j = a; for (let q = a; q < b; q++) if (Math.abs(Math.log(B.rpm[q] / A.rpm[i])) < Math.abs(Math.log(B.rpm[j] / A.rpm[i]))) j = q;
    const x = A.buf.getChannelData(i), y = B.buf.getChannelData(j), o = new Float32Array(len); for (const [s, n] of [[0, L0], [L0, len - L0]]) for (let q = 0; q < n; q++) o[s + q] = (x[s + q] + k * y[s + (q + off) % n]) * m; buf.copyToChannel(o, i); if (i & 1) await breathe();
  }
  return { buf, pops: [...A.pops, ...B.pops], rpm: A.rpm, on: A.on };
}

export class Sound {
  constructor() { this.on = false; this.vol = 1; this.cyl = 6; this.pops = 0; for (const c of RECS) file(c).catch(() => {}); }
  start() {
    if (this.c) { this.c.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; this.build(new AC()); this.on = true;
  }
  gain(v) { const g = this.c.createGain(); g.gain.value = v; return g; }
  filt(type, f, q = .7, db = 0) { const b = this.c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.gain.value = db; return b; }
  chain(...n) { for (let i = 1; i < n.length; i++) n[i - 1].connect(n[i]); return n[n.length - 1]; }
  // a sound that plays once: every node of it is unhooked as soon as its source ends
  once(src, ...n) { src.onended = () => { src.onended = null; src.disconnect(); for (const x of n) x.disconnect(); }; return src; }
  // move a parameter towards v. Nothing is queued while the wanted value stays the same, or more often than the ear can follow
  set(p, v, k = .04, eps = .004, gap = .024) { const t = this.c.currentTime, q = p.last; if (q !== undefined && (v === q || (Math.abs(v - q) < Math.max(Math.abs(q) * eps, 1e-4) && v !== 0) || t - p.at < gap)) return; p.last = v; p.at = t; p.setTargetAtTime(v, t, k); }
  // works on any BaseAudioContext, so the engine can also be rendered offline and measured
  build(c) {
    this.c = c; const gain = v => this.gain(v), filt = (...a) => this.filt(...a), chain = (...n) => this.chain(...n);
    this.out = gain(this.muted ? 0 : this.vol); const comp = c.createDynamicsCompressor(); comp.threshold.value = -3; comp.knee.value = 3; comp.ratio.value = 10; comp.attack.value = .002; comp.release.value = .09; const safe = c.createWaveShaper(), sc = new Float32Array(4097); for (let i = 0; i < 4097; i++) { const x = i / 2048 - 1, a = Math.abs(x) * 2; sc[i] = Math.sign(x) * (a < .7 ? a : .7 + .24 * Math.tanh((a - .7) / .24)); } safe.curve = sc; safe.oversample = '2x';
    this.last = gain(1 / 2); chain(this.out, comp, this.last, safe, c.destination); // the last stage is linear up to .7 and can never clip
    // tunnel reverb: a flutter of hard early reflections from walls and roof, then a long tail that loses its top first
    const L = c.sampleRate * 2.4 | 0, ir = c.createBuffer(2, L, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); let lp = 0, b = 0; for (let i = 0; i < L; i++) { const t = i / c.sampleRate; lp += ((Math.random() * 2 - 1) - lp) * (.10 + .55 * Math.exp(-t * 3.2)); b += (lp - b) * .02; d[i] = (lp - b * .7) * Math.exp(-t * 2.6) * (1 - Math.exp(-t * 60)) * .9; } for (let j = 0; j < 14; j++) { const t = .011 + j * .0127 + (k ? .0031 : 0) + Math.random() * .004, q = t * c.sampleRate | 0, a = 2.6 * Math.pow(.8, j) * (j & 1 ? -1 : 1); for (let i = 0; i < 40; i++) d[q + i] += a * Math.exp(-i / 9) * (1 - i / 40); } }
    this.rev = c.createConvolver(); this.rev.buffer = ir; this.wet = gain(0); chain(this.rev, this.wet, this.out);
    this.bus = gain(1); this.bus.connect(this.out); this.bus.connect(this.rev);
    const nb = this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    const nz = (type, f, q, to) => { const s = c.createBufferSource(); s.buffer = nb; s.loop = true; const b = filt(type, f, q), g = gain(0); chain(s, b, g, to); s.start(0, Math.random()); return { g: g.gain, f: b.frequency }; };
    this.eng = gain(1); this.bodyF = filt('lowshelf', 140, .7, 0); 
    // loudness: level the engine out, lift all of it, then round the peaks off softly, so it is dense and loud at any load without hard clipping
    const lev = c.createDynamicsCompressor(); lev.threshold.value = -20; lev.knee.value = 10; lev.ratio.value = 5; lev.attack.value = .006; lev.release.value = .12; const press = c.createWaveShaper(), pc = new Float32Array(4097); for (let i = 0; i < 4097; i++) pc[i] = .86 * Math.tanh((i / 2048 - 1) * 4 / .86); press.curve = pc; press.oversample = '4x';
    this.push = gain(LOUD / 4); chain(this.eng, this.bodyF, lev, filt('peaking', 2600, .6, EDGE), this.push, press, this.bus);
    // crackle has its own path past the compressor, so the engine never ducks it
    this.popBus = gain(this.muted ? 0 : POPS); chain(this.popBus, filt('highpass', 38, .6), safe); this.popBus.connect(this.rev);
    this.voice = null; this.want(this.cyl);
    this.windLP = filt('lowpass', 12000, .4); this.windLP.connect(this.out);
    this.wind = nz('lowpass', 500, .3, this.windLP); this.tyre = nz('bandpass', 190, .7, this.bus); this.scr = nz('bandpass', 2600, 1.6, this.bus); this.scr2 = nz('bandpass', 5200, 4, this.bus); this.skid = nz('bandpass', 1050, 5, this.bus); this.intake = nz('bandpass', 900, 1.4, this.eng);
    this.load = 0; this.lastT = c.currentTime; this.refT = c.currentTime; this.refR = 950; this.over = 0; this.cutT = -1; this.cabK = 0; return this;
  }

  // fetch an engine and bring it in once it is unpacked; the others follow while nothing else happens
  want(cyl) {
    const c = this.c; loadBank(cyl).then(b => { if (this.c !== c || this.cyl !== cyl || (this.E && this.E.cyl === cyl)) return; const old = this.E; this.makeVoice(b, old ? 0 : 1, cyl); if (old) { old.end(); const t = c.currentTime; for (const g of [this.E.out, this.E.side]) { g.gain.setValueAtTime(0, t); g.gain.setTargetAtTime(1, t + .01, .035); } } setTimeout(() => { for (const k of RECS) if (k !== cyl) loadBank(k).catch(() => {}); }, 2500); }).catch(e => console.warn('engine sound', e));
  }
  // ---- one complete engine: the loops, the exhaust behind them, and the ways out. end() fades it out and removes every node
  makeVoice(B, level, cyl = B.cyl) {
    const c = this.c, P = ENGINES[cyl], n = B.rpm.length, E = { P, B, cyl, w: [] }, all = [], srcs = [], keep = x => (all.push(x), x);
    const gain = v => keep(this.gain(v)), filt = (...a) => keep(this.filt(...a)), chain = (...x) => this.chain(...x), curve = (k, o = 0) => { const s = keep(c.createWaveShaper()), v = new Float32Array(2049), z = Math.tanh(o), m = 1 / (k * (1 - z * z)); for (let i = 0; i < 2049; i++) v[i] = (Math.tanh((i / 1024 - 1) * k + o) - z) * m; s.curve = v; s.oversample = '2x'; return s; };
    E.out = gain(level); E.side = gain(level); E.out.connect(this.eng); E.side.connect(this.bus);
    // three players of the same engine, locked to the same crank angle: the long loop in the middle, the short one left and right, half a loop apart.
    // The two lengths share no common beat and the blend between them keeps wandering, so a steady speed never settles into a repeating pattern
    const join = keep(c.createChannelMerger(2)), sum = E.sum = gain(1), t0 = c.currentTime + .005; join.connect(sum); for (let i = 0; i < n; i++) E.w.push([]); E.rates = []; E.mid = []; E.far = [];
    for (let s = 0; s < 3; s++) { const q = keep(c.createBufferSource()), sp = keep(c.createChannelSplitter(n)), one = gain(1), a = s ? LOOP : 0; q.buffer = B.buf; q.loop = true; q.loopStart = a * CYC / SR; q.loopEnd = (a + (s ? ALT : LOOP)) * CYC / SR; q.playbackRate.value = this.rate(950); q.connect(sp); for (let i = 0; i < n; i++) { const g = gain(0); sp.connect(g, i); g.connect(one); E.w[i].push(g.gain); }
      for (const ear of s ? [s - 1] : [0, 1]) { const g = gain(.5); chain(one, g); g.connect(join, 0, ear); (s ? E.far : E.mid)[ear] = g.gain; } q.start(t0, (a + (s === 2 ? 22 : 0)) * CYC / SR); E.rates.push(q.playbackRate); srcs.push(q); }
    // exhaust: pushed harder with load, tone, an edge that only comes in at full throttle, and how far the pipes open
    E.drive = gain(1); E.lp = filt('lowpass', 6000, .5); E.cut = gain(1); E.exh = gain(0); E.cab = filt('lowpass', 19000, .5); E.exIn = gain(1); E.top = filt('highshelf', 2400, .7, 0);
    chain(sum, filt('highpass', 34, .7), E.drive, curve(1.5, .12), ...P.eq.map(q => filt('peaking', ...q)), E.top, E.lp, E.cut, E.exh); E.bite = gain(0); chain(sum, filt('highpass', 1300, .6), gain(3), curve(4), filt('highpass', 1800, .6), E.bite, E.cut);
    E.bass = gain(0); chain(sum, filt('lowpass', 125, .8), gain(2.2), curve(2.2), filt('lowpass', 190, .7), E.bass, E.cut); chain(E.exIn, E.exh); chain(E.exh, E.cab, E.out);
    for (const [T, pan] of [[.0093, -.85], [.0137, .85]]) { const d = keep(c.createDelay(.05)), p = keep(c.createStereoPanner()); d.delayTime.value = T; p.pan.value = pan; chain(E.cab, d, filt('highpass', 350, .5), gain(.18), p, E.side); } // road and barrier reflections
    this.exIn = E.exIn; this.E = E; const F = P.fx || {}, tone = (type, to, v = 0) => { const s = keep(c.createOscillator()), g = gain(v); s.type = type; s.frequency.value = 200; chain(s, g, to); s.start(t0); srcs.push(s); return { f: s.frequency, g: g.gain }; };
    const air = (type, f, q, to) => { const s = keep(c.createBufferSource()), b = filt(type, f, q), g = gain(0); s.buffer = this.noise; s.loop = true; chain(s, b, g, to); s.start(t0, Math.random()); srcs.push(s); return { f: b.frequency, g: g.gain }; };
    // turbos: a breathy whistle that climbs with boost. Gears: two teeth rows beating against each other. Turbine: a high whine over the roar of the burner
    if (F.turbo) { const s = filt('lowpass', 9000, .5); s.connect(E.side); E.turbo = { a: tone('sine', s), b: tone('sine', s), n: air('bandpass', 5000, 5, s), rush: air('bandpass', 1400, .8, s), k: 0 }; }
    if (F.gear) { const s = filt('lowpass', 5200, .6); s.connect(E.side); E.gears = [tone('triangle', s), tone('sawtooth', s), tone('sine', s)]; }
    if (F.jet) { const s = filt('lowpass', 12000, .5); s.connect(E.side); E.jet = { a: tone('sine', s), b: tone('sine', s), c: tone('triangle', s), n: air('bandpass', 6000, 6, s), roar: air('lowpass', 420, .5, s), hiss: air('bandpass', 1900, .6, s), k: .2, burn: 0 }; }
    E.end = () => { const t = c.currentTime; for (const g of [E.out, E.side]) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, .035); } srcs[0].onended = () => { srcs[0].onended = null; for (const x of all) x.disconnect(); }; for (const s of srcs) s.stop(t + .4); };
    return E;
  }
  // 6 = flat-six, '6r' = flat-six with open race pipes, '6z' = V6 with a loud modified exhaust, 'v8f' = flat-plane V8, 'v8b' = big V8 with a blower, 10 = V10, 12 = V12, w16 = two V8s and four turbos, jet = V12 and turbine, rot = four-rotor, z4 = race V8 with straight-cut gears. Fades over about a tenth of a second
  engine(cyl) { if (!ENGINES[cyl]) cyl = 6; if (this.cyl === cyl) return; this.cyl = cyl; if (this.c) this.want(cyl); }
  rate(rpm) { return rpm / 120 * CYC / SR; }
  update(o) {
    if (!this.c) return; const c = this.c, t = c.currentTime, dt = Math.min(.1, Math.max(0, t - this.lastT)), set = (p, v, k, e) => this.set(p, v, k, e); this.lastT = t;
    const r = Math.min(9200, Math.max(900, o.rpm)), n = r / 9000, was = this.load, L = this.load = mix(o.thr, this.load, Math.exp(-dt / .04)), cab = this.cabK = mix(o.cabin ? 1 : 0, this.cabK, Math.exp(-dt / .08)), E = this.E;
    if (E) {
      const P = E.P, B = E.B, q = r * (P.rev || 1), vol = o.mix * P.vol, hi = ramp(3800, 8600, r);
      // a real engine never turns perfectly evenly
      this.flut = (this.flut || 0) * Math.exp(-dt / .12) + (Math.random() - .5) * Math.sqrt(dt) * .012; const hunt = 1 + this.flut * (1 - .6 * n) + (1 - ramp(900, 2600, r)) * (Math.sin(t * 7.3) + Math.sin(t * 11.9)) * .007 * P.idle;
      for (const p of E.rates) this.set(p, this.rate(q * hunt), .014, .0003, 0);
      for (const ear of [0, 1]) { const x = .5 + .3 * Math.sin(t * (1.13 + ear * .37) + ear * 2) + .2 * Math.sin(t * (2.71 - ear * .53) + 1); this.set(E.mid[ear], x, .06, .02, .05); this.set(E.far[ear], 1 - x, .06, .02, .05); }
      // loaded and lifted loops on either side of these revs
      for (const [a, b, lv] of [[0, B.on, Math.sqrt(L)], [B.on, B.rpm.length, Math.sqrt(1 - L)]]) { let i = a; while (i < b - 2 && q > B.rpm[i + 1]) i++; const k = sat(Math.log(q / B.rpm[i]) / Math.log(B.rpm[i + 1] / B.rpm[i])); for (let j = a; j < b; j++) { const w = j === i ? 1 - k : j === i + 1 ? k : 0; for (const g of E.w[j]) this.set(g, w ? Math.pow(w, .8) * lv : 0, .016, .004, .012); } }
      const push = mix(.8, .9 + .9 * hi, L) * P.drive; set(E.drive.gain, push); set(E.top.gain, mix(-9, 3 * hi, L)); set(E.bite.gain, L * L * (.12 + .88 * hi) * P.bite * mix(1, .8, cab)); set(E.bass.gain, (.25 + .75 * L) * (1 - .35 * hi) * P.bass);
      set(E.lp.frequency, mix(1500 + r * .25, 5200 + r * 1.5, L), .05); set(E.exh.gain, mix(.30 + .22 * n, .42 + .78 * n, L) * vol / Math.pow(push, .55), .03);
      set(this.push.gain, LOUD / 4 * mix(1, P.press || 1, o.tunnel ? 0 : hi * L) * mix(.5, 1, L) * Math.sqrt(o.mix), .03); // the levelling would hide the throttle, so the foot sets the loudness here
      set(E.cab.frequency, mix(19000, 5200 + 5200 * hi * L, cab), .06); set(this.bodyF.gain, 4.5 * cab, .06);
      this.extras(E, P.fx, o, r, n, L, dt, cab);
      // rpm falling much faster than the car can slow = upshift: short ignition cut, then the torque comes back with a bark
      if (t - this.refT > .024) { const slope = (r - this.refR) / (t - this.refT); this.refT = t; this.refR = r;
        if (slope < -11000 && L > .3 && t - this.cutT > .3) { this.cutT = t; const g = E.cut.gain; g.cancelScheduledValues(t); g.setTargetAtTime(.06, t, .005); g.setTargetAtTime(1.35, t + .06, .009); g.setTargetAtTime(1, t + .15, .07); } }
      // lift from high revs: unburnt fuel goes off in the pipes for a second or so
      if (was > .45 && L <= .45 && r > 3600) { this.over = 1; this.salvo(P.lift, o.mix); } if (L > .5) this.over = 0;
      if (this.over > .04 && r > 2300) { this.over *= Math.exp(-dt / P.tail); if (Math.random() < dt * P.rate * this.over) this.crack((Math.random() < P.big ? 1.5 : .4 + Math.random() * .6) * (.45 + .55 * this.over) * o.mix, Math.random() * .016); }
    }
    const v = o.speed; set(this.wet.gain, o.tunnel ? mix(.6, .42, cab) : .05, .18); set(this.last.gain, o.tunnel ? .5 * TUNNEL : .5, .18);
    set(this.intake.g, L * n * .04 * mix(1, 1.5, cab) * o.mix); set(this.wind.g, Math.min(.42, v * v * 5.5e-5) * mix(1, .6, cab) * o.mix); set(this.wind.f, 260 + v * 13); set(this.windLP.frequency, mix(12000, 420, cab)); set(this.tyre.g, Math.min(.22, v * .0034) * mix(1, 1.35, cab) * o.mix);
    set(this.scr.g, o.scrape * .55, .02); set(this.scr2.g, o.scrape * .25, .02); set(this.skid.g, o.skid * .16, .05);
  }

  // everything that turns or blows next to the engine
  extras(E, F, o, r, n, L, dt, cab) {
    if (!F) return; const set = (p, v, k = .03) => this.set(p, v, k), out = o.mix * mix(1, .75, cab), v = o.speed;
    if (E.turbo) { const T = E.turbo, want = L * ramp(1800, 5200, r), was = T.k; T.k = mix(want, T.k, Math.exp(-dt / (want > T.k ? .32 : .10))); const k = T.k, f = 2300 + 5200 * k, g = F.turbo * out;
      set(T.a.f, f); set(T.b.f, f * 1.052); set(T.a.g, .020 * k * k * g); set(T.b.g, .012 * k * k * g); set(T.n.f, f); set(T.n.g, .30 * k * k * g); set(T.rush.f, 700 + 1300 * k); set(T.rush.g, .13 * k * n * g);
      if (L < .35 && was > .55 && this.c.currentTime - (T.at || 0) > 2) { T.at = this.c.currentTime; this.blow(out * was); } }
    if (E.gears) { const g = F.gear * out * ramp(3, 22, v) * (.45 + .55 * L), a = 90 + v * 17.5, b = r * .172; set(E.gears[0].f, a); set(E.gears[1].f, b); set(E.gears[2].f, a * 2.03); set(E.gears[0].g, .062 * g * mix(1, 1.5, cab)); set(E.gears[1].g, .020 * g * (.4 + .6 * n)); set(E.gears[2].g, .020 * g); }
    if (E.jet) { const J = E.jet, want = .22 + .78 * Math.max(L * (.35 + .65 * n), Math.min(1, v / 110) * .8); J.k = mix(want, J.k, Math.exp(-dt / (want > J.k ? .5 : .9))); J.burn = mix(L * ramp(.45, .9, J.k), J.burn, Math.exp(-dt / .12)); const k = J.k, f = 1500 + 3900 * k, g = F.jet * out;
      set(J.a.f, f); set(J.b.f, f * 1.334); set(J.c.f, f * .251); set(J.a.g, (.010 + .022 * k) * g); set(J.b.g, .011 * k * g); set(J.c.g, .016 * k * g); set(J.n.f, f * 1.02); set(J.n.g, (.03 + .16 * k) * g); set(J.roar.f, 260 + 520 * J.burn); set(J.roar.g, (.05 * k + .62 * J.burn) * g); set(J.hiss.g, (.015 * k + .10 * J.burn) * g); }
  }
  // blow-off: the boost has nowhere to go and chops its way back out
  blow(g) { for (let i = 0; i < 4; i++) this.puff(i * .05, .30 * g * Math.pow(.6, i), 2400 - i * 260); }
  puff(wait, g, f) {
    const c = this.c, t = c.currentTime + wait, s = c.createBufferSource(), b = c.createBiquadFilter(), a = c.createGain(); s.buffer = this.noise; b.type = 'bandpass'; b.Q.value = 1.1; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(f * .55, t + .10);
    a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + .008); a.gain.exponentialRampToValueAtTime(.0008, t + .10); s.connect(b).connect(a).connect(this.bus); s.start(t, Math.random()); s.stop(t + .12); this.once(s, b, a);
  }

  salvo([n, gap, more, k, fade, alt], mix = 1) { let w = .02; for (let i = 0; i < n; i++) { this.crack(k * Math.pow(fade, i) * (i & 1 ? alt : 1) * mix * (.85 + Math.random() * .3), w); w += gap + Math.random() * more; } }
  // one real exhaust pop, never the same twice: another recording, another speed, small ones duller than big ones
  crack(k, wait = 0) {
    this.onCrack?.(k, wait); const E = this.E; if (!this.c || !E || !E.B.pops.length || this.pops > 24) return; const c = this.c, P = E.P.pop, t = c.currentTime + wait, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(), N = E.B.pops.length; let i = Math.random() * N | 0; if (i === this.lastPop) i = (i + 1) % N; this.lastPop = i;
    s.buffer = E.B.pops[i]; s.playbackRate.value = P[0] + Math.random() * P[1]; b.type = 'lowpass'; b.Q.value = .5; b.frequency.value = Math.min(16000, 2600 + 9000 * k) * mix(1, .7, this.cabK || 0); g.gain.value = k * P[2]; p.pan.value = (Math.random() - .5) * .5; s.connect(b).connect(g).connect(p).connect(this.popBus); s.start(t); this.pops++; this.once(s, b, g, p); const end = s.onended; s.onended = () => { this.pops--; end(); };
  }
  burst(f, q, g, dur, pan = 0, type = 'bandpass', f1 = f) {
    if (!this.c) return; const c = this.c, t = c.currentTime, s = c.createBufferSource(); s.buffer = this.noise; const b = c.createBiquadFilter(); b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const a = c.createGain(); a.gain.setValueAtTime(.0001, t); a.gain.linearRampToValueAtTime(g, t + Math.min(.03, dur * .2)); a.gain.exponentialRampToValueAtTime(.0008, t + dur); const p = c.createStereoPanner(); p.pan.value = pan; s.connect(b).connect(a).connect(p).connect(this.bus); s.start(t, Math.random()); s.stop(t + dur + .05); this.once(s, b, a, p);
  }
  pass(pan, rel) { this.burst(1100, .8, Math.min(.6, .12 + rel * .009), .42, pan, 'bandpass', 320); }
  stud(pan, k) { if (!this.c || this.c.currentTime - (this.studT || 0) < .3) return; this.studT = this.c.currentTime; this.burst(150, .7, .34 * k, .07, pan, 'lowpass', 60); this.burst(120, .7, .26 * k, .09, pan * .6, 'lowpass', 50); }   // tyre over a lane stud
  crash(k) { this.burst(700, .4, .9 * k, .5, 0, 'lowpass', 90); this.burst(3200, 1, .5 * k, .35); }
  pop() { this.salvo(ENGINES[this.cyl].shift); }
  tick(n) { if (!this.c) return; const c = this.c, t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = 520 * Math.pow(2, Math.min(n, 14) / 12); g.gain.setValueAtTime(.09, t); g.gain.exponentialRampToValueAtTime(.0008, t + .22); o.connect(g).connect(this.out); o.start(); o.stop(t + .25); this.once(o, g); }
  mute(m) { this.muted = m; if (this.c) this.popBus.gain.setTargetAtTime(m ? 0 : POPS, this.c.currentTime, .03); if (this.c) this.out.gain.setTargetAtTime(m ? 0 : this.vol, this.c.currentTime, .03); }
  hush(p) { if (this.c) p ? this.c.suspend() : this.c.resume(); }
}
