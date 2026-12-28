// The second half of the loop: six open places and two special tunnels, from 27.6 km on. Each place has a look_ file (light, sky, ground) and a land_ file (what stands there).
import snow from './look_snow.js'; import shrine from './look_shrine.js'; import canyon from './look_canyon.js'; import airport from './look_airport.js'; import fest from './look_fest.js'; import coast from './look_coast.js';
export const LANDS = [snow, shrine, canyon, airport, fest, coast], L0 = 27600, AQUA = [27600, 29100], RAINBOW = [37500, 38700];
export const landAt = s => LANDS.find(l => s >= l.a && s < l.b);
const v3 = c => `vec3(${(c || [0, 0, 0]).map(v => v.toFixed(4))})`;
// light of the lamp standing at m, and whether the lamps there stand on the outer edges
export const LAND_LAMP = LANDS.map(l => `m<${l.a}.?vec3(0.):m<${l.b}.?${v3(l.lamp)}:`).join('') + 'vec3(0.)', LAND_EDGE = LANDS.filter(l => l.edge).map(l => `(m>=${l.a}.&&m<${l.b}.)`).join('||') || 'false';
export const LAND_GROUND = LANDS.map(l => l.ground).join('\n'), LAND_SKY = LANDS.map(l => l.sky).join('\n');
export const GROUND_CALL = LANDS.map(l => `if(m>=${l.a}.&&m<${l.b}.) ground_${l.key}(alb,wet,vec2(x,s-${l.a}.),grd,dist);`).join(' else ');
export const SKY_CALL = LANDS.map((l, i) => `if(uLw[${i}]>.002) c=mix(c,sky_${l.key}(d,c,uS-${l.a}.),uLw[${i}]);`).join('\n      ');
// How it looks where the camera is: neighbours blend into each other over the last and first 200 m
const F = ['amb', 'moon', 'fog', 'env', 'hz', 'top'], N = ['stars', 'disc', 'fogD', 'tun'], out = { w: LANDS.map(() => 0) };
export function lookAt(S) {
  let i = S < 2000 ? LANDS.length - 1 : LANDS.findIndex(l => S < l.b); if (i < 0) i = LANDS.length - 1; const l = LANDS[i], n = LANDS[i + 1], p = LANDS[i - 1], e = 200; out.w.fill(0);
  let j = i, k = 0; if (S >= 2000 && n && n.a === l.b && S > l.b - e) { j = i + 1; k = (S - l.b + e) / e / 2; } else if (S >= 2000 && p && p.b === l.a && S < l.a + e) { j = i - 1; k = .5 - (S - l.a) / e / 2; }
  k = k * k * (3 - 2 * k); out.w[i] = 1 - k; if (k) out.w[j] += k; const m = LANDS[j];
  for (const f of F) out[f] = l[f].map((v, q) => v + (m[f][q] - v) * k); for (const f of N) out[f] = l[f] + (m[f] - l[f]) * k; return out;
}
