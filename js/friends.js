// Driving with friends: the room on screen, their cars on your road, and starting and ending a round together. Who and where comes from net.js.
import * as THREE from 'three';
import { CYC, curve } from './shaders.js';
import { FLEET, PAINTS } from './garage.js';
import { rivalFrom } from './racekit.js';
import { createNet, cleanCode, cleanName, MAX, CODE } from './net.js';
import { view, widen } from './stage.js';

// WEB: the page stands on its own on a website, and the players link up directly (web.js). Otherwise the rooms are the ones claude.ai gives an artifact
const WEB = document.documentElement.dataset.rooms === 'web', HOME = WEB ? location.origin + location.pathname : 'https://claude.ai/artifact/LJ2tJeqU1AqKJvAu3meG6n', GRID = [-3.6, 0, 3.6];
const $ = i => document.getElementById(i), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = d => ((d + CYC / 2) % CYC + CYC) % CYC - CYC / 2, own = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);
const far = m => { const a = Math.abs(m); return a >= 1000 ? (a / 1000).toFixed(1) + ' km' : Math.round(a / 10) * 10 + ' m'; };
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; return e; };

// H: what the game lends: { G, store, scene, camera, race, ui, gantry(), garage(), compile(group), toast, mode, stand(s, x, v), clearRoad(), endRace(), sound }
export function createFriends(H) {
  const { G, store, race, ui } = H, F = { on: false, kind: '', go: null, cars: [], near: [], choosing: false };
  const net = F.net = createNet({ valid: { car: k => own(FLEET, k) ? k : 'gt3', paint: k => own(PAINTS, k) ? k : '', traffic: ['light', 'normal', 'heavy'], loop: CYC }, on: event });
  const who = () => ({ name: $('fname').value, car: H.garage().id, paint: store.get('paint.' + H.garage().id, FLEET[H.garage().id].paint) });
  F.time = net.time; F.inRoom = () => !!net.code;

  // ---------- friends' cars ----------
  // Each friend gets a car of their own, never one from your garage, so two of you can turn up in the same one.
  const idle = {}, stub = () => ({ p: { name: '', T: {}, big: false, hw: .95, hl: 2.2, h: 1.2, tailAt: [.7, .8, 2.1], headAt: [.7, .65, 2.1] }, m: { g: new THREE.Group(), mask: { value: 1 }, tail: { value: { setRGB() { } } }, blink: { value: { setRGB() { } } } } });
  const tint = (car, k, c) => { const d = PAINTS[c] ? c : FLEET[k].paint; car.repaint ? car.repaint(PAINTS[d][1]) : car.paint.setRGB(...PAINTS[d][2]); };
  const held = new Map(); let line = Promise.resolve();                      // peer -> { k, c, car, f }
  function drop(id) { const h = held.get(id); if (!h) return; held.delete(id); if (h.car) { h.f?.release(); (idle[h.k] ||= []).push(h.car); } }
  async function fetchCar(id) {
    const P = net.of(id); if (!P || !net.seats.includes(id)) return; let h = held.get(id); if (h && h.k !== P.car) { drop(id); h = null; }
    if (!h) { h = { k: P.car, c: '' }; held.set(id, h); const car = idle[h.k]?.pop() || H.garage().another(h.k); try { await H.compile(car.group); } catch { } if (held.get(id) !== h) { (idle[h.k] ||= []).push(car); return; } h.car = car; }
    if (h.c !== P.paint) { h.c = P.paint; tint(h.car, h.k, h.c); } dress(id);
  }
  function dress(id) { const h = held.get(id), c = F.cars.find(q => q.peer === id); if (!c || !h?.car || c.m.g === h.car.group) return; h.f = rivalFrom(h.car); H.scene.add(h.f.m.g); h.f.m.g.visible = false; c.p = h.f.p; c.m = h.f.m; c.car = FLEET[h.k].name; }
  const cast = () => { for (const id of [...held.keys()]) if (!net.seats.includes(id)) drop(id); for (const id of net.seats) if (id !== net.me) line = line.then(() => fetchCar(id)).catch(e => console.warn('friend car', e)); return line; };
  const add = (id, slot) => { const P = net.of(id), c = { ...stub(), peer: id, name: P?.name || 'Driver', car: FLEET[P?.car]?.name || '', remote: true, bot: true, hero: true, slot, s: 0, x: 0, tx: 0, v: 0, vx: 0, px: 0, sv: 0, spin: 0, sig: 0, brk: 0, fire: 0, rel: -1e6, pr: 0, done: true, time: 0, lane: 1, hide: true }; F.cars.push(c); dress(id); return c; };
  const lose = c => { c.m.g.visible = false; F.cars = F.cars.filter(q => q !== c); };

  // ---------- a round ----------
  let turn = 0;
  async function go(g) {
    const me = ++turn; stop(); if (G.mode === 'garage') { F.choosing = false; $('gdrive').textContent = 'Drive'; H.garage().back(); } H.endRace(); net.fresh(g.k === 'race' ? g.at - 6000 : net.time() + 400); $('fnote2').textContent = 'Getting everyone to the start'; H.sound();
    await Promise.race([cast(), new Promise(r => setTimeout(r, Math.max(300, g.at - net.time() - 900)))]); if (me !== turn || !net.code) return; $('fnote2').textContent = '';
    F.on = true; F.go = g; F.kind = g.k; F.cars = []; document.body.classList.add('room'); const slot = Math.max(0, g.q.indexOf(net.me));
    if (g.k === 'race') {
      g.q.forEach((id, i) => { if (id !== net.me) add(id, i); }); H.clearRoad(); race.startNet(F.cars, g.len, g.s, slot, () => (net.time() - g.at) / 1000); race.myCar = FLEET[H.garage().id].name; G.race = race; document.body.classList.add('race'); H.stand(G.s, G.x, 0); H.gantry().show('start', g.s); H.gantry().show('finish', g.s + g.len);
    } else {
      net.seats.forEach((id, i) => { if (id !== net.me) add(id, i); }); H.clearRoad(); H.stand(g.s - slot * 12, GRID[slot % 3], 32); if (net.time() - g.at > 12000) meetUp = 40;
    }
    $('quit').textContent = 'Leave room'; H.mode('play'); $('c').focus();
  }
  let meetUp = 0;
  function stop() { if (!F.on) return; for (const c of F.cars) c.m.g.visible = false; for (const h of held.values()) if (h.f) { h.f.release(); h.f = null; } F.on = false; F.go = null; F.cars = []; F.near = []; tags.forEach(t => { t.hidden = true; }); $('mlist').replaceChildren(); rows = []; document.body.classList.remove('room', 'race'); if (race.on) { race.stop(); G.race = null; H.gantry().hide(); } ui.clear(); G.demo = false; clearInterval(board); H.clearRoad(); net.park(); }
  F.toRoom = () => { stop(); net.rest(); H.stand(G.s, 0, 40); F.open(); };
  F.leave = () => { turn++; stop(); net.leave(); for (const id of [...held.keys()]) drop(id); };
  F.jump = id => { const P = net.of(id); if (P?.on && F.kind === 'cruise') { const free = GRID.reduce((a, b) => Math.abs(b - P.x) > Math.abs(a - P.x) ? b : a); H.stand(P.s - 16, free, P.v); } };

  // once a step, before anything touches: where the friends' cars are
  F.step = dt => {
    net.step(dt); const racing_ = F.kind === 'race', t = net.time() - F.go.at; if (!racing_) for (const id of net.seats) if (id !== net.me && net.of(id) && !F.cars.some(c => c.peer === id)) { add(id, 0); cast(); }
    for (const c of [...F.cars]) {
      const P = net.of(c.peer); c.pr = c.rel; if (!P) { if (racing_ && c.time) { c.hide = true; continue; } if (racing_) race.drop(c); lose(c); continue; }
      c.name = P.name; if (P.fin && racing_ && P.fin[0] === F.go.id && !c.time) c.time = P.fin[1];
      if (P.on) { c.s = racing_ ? P.s : G.s + wrap(P.s - G.s); c.x = c.tx = P.x; c.v = P.v; c.vx = P.vx; c.brk = P.brk; c.fire = P.fire; c.spin = -P.y + c.vx * .03; c.seen = true; c.hide = false; } else { c.hide = !racing_ || !!c.seen || t > 9000; c.fire = 0; }
      c.rel = c.s - G.s; if (Math.abs(c.rel - c.pr) > 60) c.pr = c.rel; if (c.rel > 8) c.done = false; if (c.hide) c.m.g.visible = false;
    }
    F.near = F.cars.filter(c => !c.hide);
    if (meetUp && --meetUp >= 0) { const c = F.near[0]; if (c) { meetUp = 0; F.jump(c.peer); } }
  };
  let v0 = 0, acc = 0;
  F.send = dt => { acc += ((G.v - v0) / Math.max(dt, .004) - acc) * (1 - Math.exp(-10 * dt)); v0 = G.v; net.send({ s: G.s, x: G.x, v: G.v, vx: G.vx || 0, a: clamp(acc, -20, 12), y: (G.psi || 0) + (G.beta || 0), brk: G.brk > .1 || G.hb ? 1 : 0, fire: G.fire || 0 }); };
  F.finished = time => net.finish(F.go.id, time);

  // ---------- names over the cars, and who is where ----------
  const tags = Array.from({ length: MAX - 1 }, () => { const e = el('div'); e.append(el('b'), el('span')); e.hidden = true; $('tags').append(e); return e; }), _p = new THREE.Vector3(); let rows = [], hudT = 0;
  F.tags = () => {
    const c0 = curve(G.s), put = [], order = F.near.length > 1 ? [...F.near].sort((a, b) => a.rel - b.rel) : F.near; tags.forEach((t, i) => {
      const c = order[i], see = c && G.mode === 'play' && c.rel > (G.cab ? 3 : -3) && c.rel < 900; if (see) { _p.set(c.x + curve(c.s) - c0, c.p.h + .42 + Math.max(0, c.rel) * .012, -c.rel).project(H.camera); } if (!see || _p.z > 1 || Math.abs(_p.x) > 1.05 || Math.abs(_p.y) > 1.05) { if (!t.hidden) t.hidden = true; return; }
      // names that would cover each other are stacked, the nearest car's at the bottom
      const X = (_p.x * .5 + .5) * view.w; let Y = (.5 - _p.y * .5) * view.h; for (const q of put) if (Math.abs(q[0] - X) < 74 && Y > q[1] - 21) Y = Math.min(Y, q[1] - 21); put.push([X, Y]); if (t.hidden) t.hidden = false; t.style.transform = `translate(${X.toFixed(1)}px,${Y.toFixed(1)}px) translate(-50%,-100%)`; const d = c.rel > 45 ? far(c.rel) : ''; if (t.n !== c.name) t.firstChild.textContent = t.n = c.name; if (t.d !== d) t.lastChild.textContent = t.d = d; const o = clamp(1.25 - c.rel / 700, .35, 1).toFixed(2); if (t.o !== o) t.style.opacity = t.o = o;
    });
    if (F.kind !== 'cruise' || performance.now() - hudT < 250) return; hudT = performance.now(); while (rows.length < F.cars.length) { const r = el('li'); r.append(el('span'), el('b')); $('mlist').append(r); rows.push(r); } while (rows.length > F.cars.length) rows.pop().remove();
    F.cars.forEach((c, i) => { const d = c.hide ? 'away' : Math.abs(c.rel) < 12 ? 'with you' : far(c.rel) + (c.rel > 0 ? ' ahead' : ' behind'); if (rows[i].n !== c.name) rows[i].firstChild.textContent = rows[i].n = c.name; if (rows[i].d !== d) rows[i].lastChild.textContent = rows[i].d = d; });
  };

  // ---------- the result: those still driving fill in as they come home ----------
  let board = 0;
  F.result = () => {
    clearInterval(board); const show = first => {
      const all = [race.me, ...race.bots], done = all.filter(c => c.time).sort((a, b) => a.time - b.time), out = all.filter(c => !c.time).sort((a, b) => b.s - a.s), list = [...done, ...out].map(c => ({ name: c.me ? 'You' : c.name, me: !!c.me, car: c.me ? race.myCar : c.car, time: c.time || null, gap: c.time ? c.time - done[0].time : null }));
      const key = JSON.stringify(list); if (key === F.lastBoard && !first) return; F.lastBoard = key; ui.results({ pos: done.indexOf(race.me) + 1, time: race.me.time, best: 0, isBest: false, rows: list }, !first); $('ragain').hidden = !net.host; $('rnew').textContent = 'Back to room'; $('rmenu').textContent = 'Leave room';
    };
    H.mode('result'); show(true); board = setInterval(() => { if (G.mode === 'result' && F.on) { net.step(.05); for (const c of race.bots) { const P = net.of(c.peer); if (P?.fin?.[0] === F.go.id) c.time ||= P.fin[1]; if (P?.on) c.s = P.s; } show(false); } else clearInterval(board); }, 400);
  };
  F.plain = () => { $('ragain').hidden = false; $('rnew').textContent = 'Change race'; $('rmenu').textContent = 'Menu'; };

  // ---------- the room on screen ----------
  const say = t => { $('fnote').textContent = t; }, link = () => `${HOME}#room-${net.code}`; let busy = false, up = '', openedAt = 0;
  const WHY = { offline: WEB ? 'Not connected. Check your internet and try again.' : 'Not connected. Playing together needs a Claude account: sign in, then open the game from the link you were sent.', none: 'No room with that code right now. Check it with your friend.', full: `That room is full. ${MAX} drivers is the most.`, busy: 'Too many rooms are open at the moment. Try again in a minute.', lost: 'The connection to the room was lost.' };
  F.connect = () => { if (up === 'wait' || up === 'ok') return; up = 'wait'; openedAt = performance.now(); net.connect(async () => WEB ? (await import('./web.js')).lobby() : window.claude?.use ? window.claude.use('room') : null).then(ok => { up = ok ? 'ok' : 'no'; paint(); if (ok && !WEB) net.check().then(yes => { $('pals').classList.toggle('live', yes); if (yes) $('pals').title = 'Ready to drive with friends'; }); }).catch(() => { up = 'no'; paint(); }); };
  F.open = code => { F.choosing = false; if (up !== 'ok') F.connect(); if (code) $('fcode').value = cleanCode(code); H.mode('friends'); paint(); setTimeout(() => { if (G.mode !== 'friends' || net.code) return; (!$('fname').value ? $('fname') : $('fcode').value ? $('fjoin') : $('fmake')).focus({ preventScroll: true }); }, 60); };
  async function enter(job) {
    if (busy) return; busy = true; $('fname').value = cleanName($('fname').value) || 'Driver ' + (10 + Math.random() * 90 | 0); store.set('name', $('fname').value); widen(); H.sound(); say('Connecting'); paint(); if (up !== 'ok') F.connect();
    try { for (let i = 0; i < 200 && up === 'wait'; i++) await new Promise(r => setTimeout(r, 100)); if (up !== 'ok') throw { code: 'offline' }; await job(); say(''); } catch (e) { say(WHY[e.code] || WHY.lost); if (!WHY[e.code]) console.error(e); } finally { busy = false; paint(); }
  }
  const join = code => { if (code.length !== CODE) { say(`A room code has ${CODE} letters or numbers.`); $('fcode').focus(); return; } enter(() => net.join(code, who())); };
  function event(k, a) {
    if (k === 'go') go(a); else if (k === 'came' && a) H.toast(a.name, 'joined the room'); else if (k === 'left') H.toast(a.name, 'left the room'); else if (k === 'host') H.toast('You are the host now', 'You start the rounds');
    else if (k === 'closed') { stop(); for (const id of [...held.keys()]) drop(id); say(WHY[a] || WHY.lost); H.mode('friends'); }
    if (k !== 'rooms') cast(); paint();
  }
  let last = '';
  function paint() {
    if (!H.garage()) return; const inn = !!net.code && !busy, g = net.go; $('fin').hidden = inn; $('froom').hidden = !inn; $('fmake').disabled = $('fjoin').disabled = busy; $('proom').hidden = $('pjump').hidden = !inn;
    if (!inn) {
      const list = net.rooms(), open = list.length ? `Friends, ${list.length} room${list.length > 1 ? 's' : ''} open` : 'Friends'; if ($('pals').textContent !== open) $('pals').textContent = open; const key = 'o' + JSON.stringify(list) + up; if (key === last) return; last = key; if (!busy && up === 'no') say(WHY.offline); else if ($('fnote').textContent === WHY.offline && up === 'ok') say('');
      $('fopen').hidden = !list.length; $('frooms').replaceChildren(...list.map(r => { const li = el('li'), b = el('button', r.n >= MAX ? 'Full' : 'Join'); b.disabled = r.n >= MAX; b.onclick = () => { $('fcode').value = r.code; join(r.code); }; li.append(el('b', r.code, 'code'), el('span', `${r.host}'s room, ${r.n} of ${MAX}${r.mode === 'race' ? ', racing' : r.mode === 'cruise' ? ', driving' : ''}`), b); return li; })); return;
    }
    const folk = net.people(), key = 'i' + JSON.stringify([net.code, net.host, net.hostName(), g?.id, H.garage().id, folk.map(q => [q.peer, q.name, q.car, q.host])]); if (key === last) return; last = key;
    $('fshow').textContent = net.code; $('flink').value = link(); $('fwho').replaceChildren(...Array.from({ length: MAX }, (_, i) => { const q = folk[i], li = el('li', undefined, q ? q.me ? 'me' : '' : 'none'); li.append(el('b', q ? q.name + (q.me ? ' (you)' : '') : 'Free seat'), el('span', q ? FLEET[q.me ? H.garage().id : q.car].name + (q.host ? ', host' : '') : '')); return li; }));
    $('fhost').hidden = !net.host; $('fguest').hidden = net.host; $('fguest').textContent = g?.k === 'race' ? `${net.hostName()} is racing with the others. You are in the next one.` : `${net.hostName()} picks what to drive and starts it. You go together.`; $('fgo2').hidden = net.host || g?.k !== 'cruise';
    $('pjumps').replaceChildren(...folk.filter(q => !q.me).map(q => { const b = el('button', q.name); b.onclick = () => { F.jump(q.peer); H.begin(); }; return b; })); $('pjump').hidden = folk.length < 2;
  }
  F.refresh = () => { if (net.code) net.update(who()); last = ''; paint(); };
  const begin = k => { const o = { k, s: +$('fstart').value + 330, len: +$('flen').value, tr: $('ftraf').value }; store.set('flen', $('flen').value); store.set('ftraf', o.tr); net.begin(o); };
  $('fname').value = cleanName(store.get('name', '')); $('flen').value = store.get('flen', '8000'); if ($('flen').selectedIndex < 0) $('flen').value = '8000'; $('ftraf').value = store.get('ftraf', 'normal');
  $('fcode').oninput = e => { e.target.value = cleanCode(e.target.value); }; $('fcode').onkeydown = e => { if (e.key === 'Enter') join(cleanCode($('fcode').value)); }; $('fname').onkeydown = e => { if (e.key === 'Enter') e.target.blur(); };
  $('pals').onclick = () => F.open(); $('fmake').onclick = () => enter(() => net.create(who())); $('fjoin').onclick = () => join(cleanCode($('fcode').value)); $('fback').onclick = () => H.mode('menu'); $('fleave').onclick = () => { F.leave(); H.mode('menu'); };
  const copy = async (btn, text) => { const was = btn.dataset.t ||= btn.textContent; try { await navigator.clipboard.writeText(text); btn.textContent = 'Copied'; } catch { $('flink').focus(); $('flink').select(); btn.textContent = 'Press copy'; } setTimeout(() => { btn.textContent = was; }, 1600); };
  $('fcopy').onclick = e => copy(e.currentTarget, link()); $('fcopy2').onclick = e => copy(e.currentTarget, net.code); $('flink').onclick = e => e.currentTarget.select();
  $('frace').onclick = () => begin('race'); $('fcruise').onclick = () => begin('cruise'); $('fgo2').onclick = () => { if (net.go?.k === 'cruise') go(net.go); }; $('fcar').onclick = () => { F.choosing = true; H.garage().open(); $('gdrive').textContent = 'Take this car'; };
  $('proom').onclick = () => F.toRoom(); F.again = () => { if (net.host && F.go) { const { k, s, len, tr } = F.go; net.begin({ k, s, len, tr }); } };
  // a link to a room carries its code: #room-K7P3M
  F.fromLink = () => { const m = /^#room-([A-Za-z0-9]{5})$/.exec(location.hash); if (m && !net.code && /menu|friends/.test(G.mode)) { F.open(m[1]); say('Your friend sent you this code. Put in your name and press Join.'); return true; } }; addEventListener('hashchange', () => F.fromLink());
  addEventListener('pagehide', () => { if (net.code) net.leave(); });
  setInterval(() => { if (G.mode === 'friends' && !net.code && !busy) { if (up === 'wait' && performance.now() - openedAt > 9000) say(WEB ? 'Still connecting. Check your internet.' : 'Still connecting. If this takes long, sign in to Claude and open the game from the link you were sent.'); paint(); } }, 1500);
  return F;
}
