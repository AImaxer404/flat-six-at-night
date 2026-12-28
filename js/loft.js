// Tools for modelling cars in code: splines through body lines, surfaces lofted across them, and a mesh collector.
// Car space: x = left, y = up, z = forward, metres. A point is [z, x, y]; a body line is a list of points, one per station, nose to tail.
import * as THREE from 'three';

const cr = (a, b, c, d, t) => { const m = (c - a) / 2, n = (d - b) / 2, u = t * t, w = u * t; return (2 * w - 3 * u + 1) * b + (w - 2 * u + t) * m + (3 * u - 2 * w) * c + (w - u) * n; };
export const spl = (P, t) => { const n = P.length - 1, i = Math.min(n - 1, Math.max(0, Math.floor(t))), f = t - i, g = k => P[Math.min(n, Math.max(0, k))], e = (a, b) => a.map((v, j) => 2 * v - b[j]); const p = P[i], q = P[i + 1], o = i ? g(i - 1) : e(p, q), r = i < n - 1 ? g(i + 2) : e(q, p); return p.map((v, j) => cr(o[j], v, q[j], r[j], f)); };
export const surf = L => (u, v) => { const n = L.length, j = Math.min(n - 2, Math.max(0, Math.floor(v))), at = k => spl(L[k], u); const P = []; for (let k = Math.max(0, j - 1); k <= Math.min(n - 1, j + 2); k++) P.push(at(k)); return spl(P, v - Math.max(0, j - 1)); };   // u: station, v: line
export const uAt = (S, v, z) => { let a = 0, b = 10; for (let i = 0; i < 26; i++) { const m = (a + b) / 2; S(m, v)[0] > z ? a = m : b = m; } return (a + b) / 2; };   // station of a given z on a line

// ---------- mesh helpers: every shape is collected into one buffer per material ----------
export class Mesher {
  constructor() { this.b = {}; }
  put(m, geo) { (this.b[m] ||= []).push(geo.index ? geo.toNonIndexed() : geo); }
  // grid of points f(i, j) -> [z, x, y]; keep(p) may drop triangles. Mirrored to the right side unless one is set
  grid(m, nu, nv, f, o = {}) {
    for (const s of o.one ? [1] : [1, -1]) {
      const p = [], n = [], ix = [], P = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = f(i / nu, j / nv); P.push(q); }
      const id = (i, j) => j * (nu + 1) + i, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), N = P.map(() => new THREE.Vector3()), cut = o.cut ? P.map(q => o.cut(q)) : null;
      const V = (t, q) => t.set(q[1], q[2], q[0]);
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) for (const t of [[id(i, j), id(i + 1, j), id(i, j + 1)], [id(i + 1, j), id(i + 1, j + 1), id(i, j + 1)]]) { V(a, P[t[0]]); V(b, P[t[1]]).sub(a); V(c, P[t[2]]).sub(a); b.cross(c); for (const k of t) N[k].add(b); if (!cut || !t.every(k => cut[k])) ix.push(t); }
      const Q = P.map((q, k) => cut && cut[k] ? cut[k] : q); N.forEach((v, k) => { if (Math.abs(P[k][1]) < 1e-5) v.x = 0; v.normalize(); });
      for (const t of ix) for (const k of s > 0 ? t : [t[0], t[2], t[1]]) { p.push(Q[k][1] * s, Q[k][2], Q[k][0]); n.push(N[k].x * s, N[k].y, N[k].z); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); this.put(m, g);
    }
  }
  // panel lying on a surface between two curves given as [z, line] points, lifted off by h
  patch(m, S, A, B, h = .006, nu = 24, nv = 6) {
    const at = (C, t) => spl(C, t * (C.length - 1));
    this.grid(m, nu, nv, (i, j) => { const a = at(A, i), b = at(B, i), z = a[0] + (b[0] - a[0]) * j, v = a[1] + (b[1] - a[1]) * j, u = uAt(S, v, z), p = S(u, v), e = .03, q = S(u + e, v), r = S(u, v + e), X = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], Y = [r[0] - p[0], r[1] - p[1], r[2] - p[2]]; let c = [X[1] * Y[2] - X[2] * Y[1], X[2] * Y[0] - X[0] * Y[2], X[0] * Y[1] - X[1] * Y[0]]; const l = Math.hypot(...c) || 1, s = c[1] * (p[1] > .2 ? p[1] : 0) + c[2] * .6 < 0 ? -1 : 1; return p.map((w, k) => w + c[k] / l * s * h); });
  }
  // convex outline in one plane pushed out to a thickness: pts [z, x, y], dir [z, x, y]
  slab(m, pts, dir, one) { for (const s of one ? [1] : [1, -1]) { const q = [], n = pts.length, P = (a, k) => q.push((a[1] + dir[1] * k) * s, a[2] + dir[2] * k, a[0] + dir[0] * k); for (const k of [0, 1]) for (let i = 1; i < n - 1; i++) { P(pts[0], k); P(pts[i], k); P(pts[i + 1], k); } for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; P(a, 0); P(b, 0); P(b, 1); P(a, 0); P(b, 1); P(a, 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); g.computeVertexNormals(); this.put(m, g); } }
  // straight bar between two points, w wide (across, in the x-y plane) and t deep
  bar(m, a, b, w, t, one) { const A = new THREE.Vector3(a[1], a[2], a[0]), B = new THREE.Vector3(b[1], b[2], b[0]), d = B.clone().sub(A), g = new THREE.BoxGeometry(w, d.length(), t); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); g.translate(...A.add(B).multiplyScalar(.5).toArray()); this.put(m, g); if (!one) this.put(m, g.clone().scale(-1, 1, 1)); }
  add(m, g, one) { this.put(m, g); if (!one) this.put(m, g.clone().scale(-1, 1, 1)); }
  build(mats, root) { for (const m in this.b) { let c = 0; for (const g of this.b[m]) c += g.attributes.position.count; const p = new Float32Array(c * 3), n = new Float32Array(c * 3); let o = 0; for (const g of this.b[m]) { p.set(g.attributes.position.array, o); n.set(g.attributes.normal.array, o); o += g.attributes.position.array.length; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(c * 2), 2)); const x = new THREE.Mesh(g, mats[m]); x.name = m; root.add(x); } }
}
export const ln = (x, y, z) => z.map((q, i) => [q, x[i], y[i]]);
