// Rooms for the game on an ordinary website, with no account and no server of its own. It looks like the room net.js expects:
//   lobby().join(name) -> { presence(patch), peers(), onPeers(f), connected(), leave() }
// Every page keeps one small object (its presence) up to date and everybody in the room sees it.
//  direct  a WebRTC link between each two players, set up by two letters (offer, answer) that go through the relay
//  relay   relay.js: finds the others in the room, and carries the game for two players whose networks do not allow a direct link
// Switches for tests: ?direct=0 never links directly.
import { open as openRelay } from './relay.js';

const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
const HELLO = 2500, FAST = 45, SLOW = 120, QUIET = 4500, ALONE = 7500, MOST = 12, ID = /^[a-z0-9]{12}$/;
const now = () => performance.now(), wait = ms => new Promise(r => setTimeout(r, ms)), obj = v => v && typeof v === 'object' && !Array.isArray(v);
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('');
const NODIRECT = typeof RTCPeerConnection === 'undefined' || new URLSearchParams(location.search).get('direct') === '0';

async function openRoom(name) {
  const me = newId(), folk = new Map(), subs = new Set(), ends = new Set(), read = new Set(), dead = new Set();        // folk: id -> { presence, q, heard, link }
  let mine = {}, seq = 0, relay = null, live = true, timer = 0, late = 0, lastFast = -1e9, lastSlow = -1e9, lastHello = -1e9, lastTick = now(), lastAsk = 0, letters = 0, list = [];
  const self = { peer: me, kind: 'viewer', sameTab: true, isMe: true, presence: mine };
  const tell = () => { list = [self, ...[...folk].filter(([, P]) => P.presence).map(([id, P]) => P.entry ||= { peer: id, kind: 'viewer', sameTab: false, isMe: false, presence: P.presence })]; for (const f of subs) f({ peers: list }); };

  // ---------- sending ----------
  const linked = P => P.link?.ch?.readyState === 'open', letter = o => relay?.control(JSON.stringify({ i: me, l: ++letters, ...o }));
  function flush() {
    clearTimeout(late); late = 0; if (!live) return; const t = now(); lastFast = t; let text = '', all = true;
    for (const P of folk.values()) if (linked(P)) { if (P.link.ch.bufferedAmount < 32768) try { P.link.ch.send(text ||= JSON.stringify({ q: ++seq, p: mine })); } catch { } } else all = false;
    if (!all && t - lastSlow > SLOW) { lastSlow = t; relay?.state(JSON.stringify({ i: me, q: ++seq, p: mine })); }
  }
  const hello = () => { lastHello = now(); letter({ q: ++seq, p: mine }); };
  const soon = () => { if (!late) { const w = FAST - (now() - lastFast); if (w <= 0) flush(); else late = setTimeout(flush, w); } };

  // ---------- hearing ----------
  function person(id) { let P = folk.get(id); if (!P && folk.size < MOST) { folk.set(id, P = { presence: null, q: 0, heard: now(), link: null, tries: 0, next: 0, turn: 0 }); if (now() - lastHello > 250) hello(); else setTimeout(() => { if (live) hello(); }, 260); listen(); } return P; }
  const listen = () => relay?.listen([...folk].filter(([, P]) => !linked(P)).map(([id]) => id));
  function news(P, m) { P.heard = now(); if (!(Number.isSafeInteger(m.q) && m.q > P.q) || !obj(m.p)) return; P.q = m.q; P.presence = m.p; P.entry = null; tell(); }
  function gone(id) { dead.add(id); const P = folk.get(id); if (!P) return; if (P.presence && !P.presence.z) { P.presence = { ...P.presence, z: 1 }; P.entry = null; P.q = Infinity; tell(); } cut(P); setTimeout(() => { if (folk.get(id) === P) { folk.delete(id); if (live) { listen(); tell(); } } }, 1500); }
  function post(text) {                                                      // from the relay; both brokers bring everything, so each thing comes twice
    let m; try { m = JSON.parse(text); } catch { return; } if (!live || !obj(m) || typeof m.i !== 'string' || !ID.test(m.i) || m.i === me || (dead.has(m.i) && !m.bye)) return;
    if (m.bye) return gone(m.i); if (m.l) { const k = m.i + m.l; if (read.has(k)) return; read.add(k); if (read.size > 600) read.delete(read.values().next().value); }
    const P = person(m.i); if (!P) return; if (m.p) news(P, m); if (m.to === me && typeof m.s === 'string' && Number.isSafeInteger(m.n)) (m.k === 'offer' ? answer : m.k === 'answer' ? agree : () => { })(m.i, P, m).catch(() => cut(P));
  }

  // ---------- direct links: the smaller id calls ----------
  function cut(P) { const L = P.link; P.link = null; if (L) { L.off = true; try { L.pc.close(); } catch { } } listen(); }
  function start(id, P, n) {
    cut(P); const pc = new RTCPeerConnection({ iceServers: ICE }), L = P.link = { pc, n, at: now(), heard: 0 }, ch = L.ch = pc.createDataChannel('game', { negotiated: true, id: 0, ordered: false, maxRetransmits: 0 });
    ch.onopen = () => { if (L.off) return; L.heard = now(); P.tries = 0; listen(); flush(); }; ch.onclose = () => { if (!L.off) cut(P); };
    ch.onmessage = e => { if (L.off || typeof e.data !== 'string' || e.data.length > 6000) return; L.heard = now(); let m; try { m = JSON.parse(e.data); } catch { return; } if (!obj(m)) return; if (m.bye) gone(id); else news(P, m); };
    pc.onconnectionstatechange = () => { if (!L.off && pc.connectionState === 'failed') cut(P); }; return L;
  }
  const gather = pc => new Promise(ok => { if (pc.iceGatheringState === 'complete') return ok(); const t = setTimeout(ok, 1500); pc.onicegatheringstatechange = () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); ok(); } }; });
  const words = pc => pc.localDescription.sdp.split('\r\n').filter(l => !(l.startsWith('a=candidate') && / tcp /i.test(l))).join('\r\n');
  async function call(id, P) {
    P.tries++; P.next = now() + Math.min(60, 9 + P.tries * P.tries) * 1000; const L = start(id, P, P.turn = Math.max(P.turn + 1, Date.now())); await L.pc.setLocalDescription(await L.pc.createOffer()); await gather(L.pc); if (!L.off) letter({ to: id, k: 'offer', n: L.n, s: words(L.pc) });
  }
  async function answer(id, P, m) {
    if (NODIRECT || me < id || m.n <= P.turn) return; P.turn = m.n; const L = start(id, P, m.n); await L.pc.setRemoteDescription({ type: 'offer', sdp: m.s }); await L.pc.setLocalDescription(await L.pc.createAnswer()); await gather(L.pc); if (!L.off) letter({ to: id, k: 'answer', n: L.n, s: words(L.pc) });
  }
  async function agree(id, P, m) { const L = P.link; if (L && !L.off && L.n === m.n && L.pc.signalingState === 'have-local-offer') await L.pc.setRemoteDescription({ type: 'answer', sdp: m.s }); }

  // ---------- four times a second: who is still there ----------
  function tick() {
    const t = now(), slept = t - lastTick > 2500; lastTick = t; relay.tick(); const heard = Math.max(0, ...[...folk.values()].map(P => P.heard));
    if (slept) relay.check(); else if (folk.size && t - heard > 2000 && t - lastAsk > 3000) { lastAsk = t; relay.check(); }     // nobody at all: is it them, or my own line?
    const online = relay.up || t - heard < 2000;
    for (const [id, P] of folk) {
      if (slept || !online) P.heard = Math.max(P.heard, t - 1500);                                                             // I was away, not they
      if (t - P.heard > (t - heard < 2000 ? QUIET : ALONE)) { cut(P); folk.delete(id); listen(); tell(); continue; }
      const L = P.link; if (L && (linked(P) ? t - L.heard > 3500 : t - L.at > 12000)) cut(P); if (!P.link && !NODIRECT && me < id && relay.up && t > P.next) call(id, P).catch(() => cut(P));
    }
    if (t - lastHello > HELLO && relay.up) hello(); if ([...folk.values()].some(P => !linked(P)) && t - lastSlow > 450) flush();
  }

  const R = {
    name, connected: () => live && (!!relay?.up || [...folk.values()].some(linked)), peers: () => list,
    onPeers(f, end) { subs.add(f); if (end) ends.add(end); queueMicrotask(() => { if (subs.has(f)) f({ peers: list }); }); return () => { subs.delete(f); ends.delete(end); }; },
    async presence(patch) { if (!live) return; mine = { ...mine }; for (const k in patch) if (patch[k] === null) delete mine[k]; else mine[k] = patch[k]; self.presence = mine; if (patch.z) return bye(); const first = patch.n !== undefined; tell(); soon(); if (first) hello(); },
    async leave() { bye(); },
    how: () => [...folk].map(([id, P]) => [id, linked(P) ? 'direct' : 'relay']),
  };
  function bye() {                                                           // also when the page is being closed, so nothing in here may wait
    if (!live) return; live = false; clearInterval(timer); clearTimeout(late); for (const P of folk.values()) if (linked(P)) for (let i = 0; i < 2; i++) try { P.link.ch.send('{"bye":1}'); } catch { }
    relay?.close(true); subs.clear(); setTimeout(() => { for (const P of folk.values()) cut(P); folk.clear(); }, 250);
  }
  tell(); relay = await openRelay(name, me, JSON.stringify({ i: me, bye: 1 }), { text: post, change: () => { if (relay?.up && live) { lastHello = -1e9; } } });
  for (let i = 0; i < 90 && !relay.up; i++) { relay.tick(); await wait(100); } if (!relay.up) { bye(); throw new Error('no relay'); }
  timer = setInterval(tick, 250); hello(); return R;
}

// the list of open rooms stays empty on a website: a room is only for those who have its code
export async function lobby() {
  if (!globalThis.crypto?.subtle) return null;
  return { join: openRoom, peers: () => [], presence: async () => { }, connected: () => true, onPeers: () => () => { }, onConnection: () => () => { } };
}
