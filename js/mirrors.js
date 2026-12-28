// Door mirrors for the cars modelled in code: a hollow shell that tapers forwards, a rolled rim, and glass set inside it.
// The shell and the live glass are laid out from the same numbers, so the glass always sits in its housing. Points are [z, x, y], left side; the Mesher mirrors them.
// at: [x, y, z] middle of the glass. yaw: how far it is turned in towards the driver. w, h: glass size. b: width of the rim. e: corner shape, 1 = oval, less = squarer. rise, out: how the nose of the shell sits against the glass
export function doorMirror(W, { at, yaw = .22, w, h, depth = .12, b = .007, e = .62, rise = 0, out = 0, top = 'paint', low = 'gloss', rim = 'gloss', glass = 'mir' }) {
  const c = Math.cos(yaw), s = Math.sin(yaw), se = v => Math.sign(v) * Math.pow(Math.abs(v), e), PI = Math.PI;
  const P = (u, v, d) => [at[2] - s * u + c * d, at[0] + c * u + s * d, at[1] + v], ring = (a, g, d, k = 1, t = 0) => P(se(Math.cos(a)) * (w / 2 + g) * k + out * t, se(Math.sin(a)) * (h / 2 + g) * k + rise * t, d);
  const shell = (a, t) => ring(a, b, t * depth, Math.sqrt(Math.max(0, 1 - Math.pow(t, 2.5))), t * t);
  W.grid(top, 30, 18, (i, j) => shell(i * PI, 1 - Math.pow(1 - j, 1.6))); W.grid(low, 30, 18, (i, j) => shell(PI + i * PI, 1 - Math.pow(1 - j, 1.6)));
  W.grid(rim, 60, 8, (i, j) => { const q = j * PI; return ring(i * PI * 2, b * (.5 + .5 * Math.cos(q)), -.0045 * Math.sin(q) + (j > .99 ? .004 : 0)); }); W.grid(rim, 60, 1, (i, j) => ring(i * PI * 2, 0, .010 * j));
  W.grid(glass, 60, 2, (i, j) => ring(i * PI * 2, 0, .0055, j));
  return { at, yaw, w, h, e, d: .0035 };
}
