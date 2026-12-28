// Everything the race mode shows on screen: the setup panel, the start lights, live positions and the results.
const $ = i => document.getElementById(i), nth = n => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th');
const clock = t => { const h = Math.round(t * 100), m = Math.floor(h / 6000), s = ((h % 6000) / 100).toFixed(2); return m ? `${m}:${s.padStart(5, '0')}` : s + ' s'; };
const dist = m => m >= 1000 ? (m / 1000).toFixed(1) + ' km' : Math.max(0, Math.round(m / 10) * 10) + ' m';

export function createRaceUI({ store, onStart, onBack, onCar, onAgain, onSetup, onMenu }) {
  const body = document.body.classList, level = $('rlevel'), len = $('rlen'), lamps = [...$('lights').children], quit = $('quit').textContent;
  let fade = 0, was = {}, rows = [];
  for (const [e, k, d] of [[level, 'rlevel', 'normal'], [len, 'rlen', '4000']]) { e.value = store.get(k, d); if (e.selectedIndex < 0) e.value = d; e.onchange = () => store.set(k, e.value); }
  for (const [id, f] of [['rgo', onStart], ['rback', onBack], ['rgar', onCar], ['ragain', onAgain], ['rnew', onSetup], ['rmenu', onMenu]]) $(id).onclick = () => f?.();

  const on = () => { if (!body.contains('race')) { body.add('race'); $('quit').textContent = 'End race'; } };
  const set = (k, v, f) => { if (was[k] !== v) { was[k] = v; f(v); } }, text = (k, e, v) => set(k, String(v), t => { e.textContent = t; });
  function gap(k, e, g) { set(k + '?', !!g, v => e.classList.toggle('off', !v)); if (g) { text(k + 'n', e.children[1], g.name); text(k + 'g', e.children[2], Math.round(g.gap) + ' m'); } }
  function lights(n) {
    clearTimeout(fade); if (n < 0) { $('lights').className = ''; return; } on(); $('lights').className = 'on';
    lamps.forEach((l, i) => { l.className = n > 3 ? 'g' : i < n ? 'r' : ''; }); if (n > 3) fade = setTimeout(() => { $('lights').className = ''; }, 1100);
  }

  return {
    setup(carName) { $('rcar').textContent = carName; $('rgo').focus({ preventScroll: true }); },
    choice: () => ({ level: level.value, len: +len.value }),
    lights,
    hud({ pos, total, left, len: L, ahead, behind, rows: list = [] }) {
      on(); text('p', $('rp'), pos); text('t', $('rt'), '/' + total); text('l', $('rleft'), dist(left) + ' to go');
      set('b', Math.round(Math.min(1, Math.max(0, 1 - left / L)) * 200) / 200, v => { $('rbar').style.transform = `scaleX(${v})`; });
      gap('a', $('rah'), ahead); gap('z', $('rbe'), behind);
      while (rows.length < list.length) { const li = document.createElement('li'), b = document.createElement('b'), s = document.createElement('span'); b.textContent = rows.length + 1; li.append(b, s); $('rlist').append(li); rows.push(li); }
      while (rows.length > list.length) rows.pop().remove();
      list.forEach((r, i) => { text('r' + i, rows[i].children[1], r.name); set('c' + i, (r.me ? 'me' : '') + (r.out ? ' out' : ''), v => { rows[i].className = v; }); });
    },
    results({ pos, time, best, isBest, rows: list }, again) {
      $('rhead').textContent = pos === 1 ? 'You won the race' : `You finished ${nth(pos)}`;
      $('rtime').textContent = `Your time ${clock(time)}` + (isBest ? ', a new best' : best ? `. Best ${clock(best)}` : '');
      $('rtab').tBodies[0].replaceChildren(...list.map((r, i) => { const tr = document.createElement('tr'); if (r.me) tr.className = 'me'; for (const v of [i + 1, r.name, r.car, r.time != null ? (i && r.gap != null ? '+' + r.gap.toFixed(2) + ' s' : clock(r.time)) : r.gap != null ? '+' + r.gap.toFixed(1) + ' s' : 'Still racing']) { const td = document.createElement('td'); td.textContent = v; tr.append(td); } return tr; }));
      if (!again) $('result').scrollTop = 0; if (!again) $($('ragain').hidden ? 'rnew' : 'ragain').focus({ preventScroll: true });
    },
    clear() { lights(-1); body.remove('race'); $('quit').textContent = quit; $('rlist').replaceChildren(); rows = []; was = {}; },
  };
}
