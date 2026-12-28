// What every two-seat cabin needs whatever its dash looks like: floor, pedals, seats and roof lining.
// I: a Trim. Points are [x, y, z] in car space. EX: the driver's place, metres left of the middle
import * as THREE from 'three';
import { rbox } from './trim.js';

export function floor(I) {
  I.sheet('carpet', 10, 12, (i, j) => [i * .80, .275 + .16 * Math.pow(Math.max(0, j - .72) / .28, 2), -1.0 + j * 1.70]); I.sheet('carpet', 14, 10, (i, j) => [i * .70, .27 + j * .60, -.80 - .15 * j]); I.sheet('black', 14, 8, (i, j) => [i * (.70 - .22 * j), .865 + j * .02, -.88 - j * .95]);
}
export function pedals(I, EX) {
  const one = { one: 1 };
  for (const [x, w] of [[EX + .075, .050], [EX - .070, .062]]) { const pm = new THREE.Matrix4().makeRotationX(-.55).setPosition(x, .42, .55); I.add('metal', rbox(w, .115, .007, .003).applyMatrix4(pm), 1); for (let r = 0; r < 5; r++) for (let c = -1; c <= 1; c++) I.add('gloss', new THREE.CylinderGeometry(.005, .005, .004, 10).rotateX(Math.PI / 2).translate(c * w * .3, -.042 + r * .021, -.005).applyMatrix4(pm), 1); I.sweep('satin', [[x, .44, .565], [x, .52, .64], [x, .60, .68]], .008, .008, one); }
}
export function seats(I, EX, hide = 'hide', perf = 'perf', thread = 'thread') {
  const one = { one: 1 };
  for (const s of [1, -1]) {
    const seat = (e, a) => { const side = Math.pow(Math.abs(e), 3); if (a < .38) { const t = a / .38; return [s * EX + e * .245, .36 + side * .085 - t * .035 + .02 * Math.sin(t * Math.PI), .08 - t * .46]; } const t = (a - .38) / .62, w = .245 * (1 - Math.pow(Math.max(0, t - .55) / .45, 2) * .42) * (1 - .28 * Math.max(0, Math.min(1, (t - .72) * 8)) * Math.max(0, 1 - (t - .72) * 6)); return [s * EX + e * w, .325 + t * .80, -.38 - t * .27 + side * .095 * (1 - t * .5)]; };
    I.sheet(hide, 26, 40, (i, j) => seat(i * 2 - 1, j), 1); I.pad(perf, 26, 70, (i, j) => { const p = seat((i * 2 - 1) * .62, .02 + j * .78); return [p[0], p[1] + .002, p[2] + .003]; }, .010, 1); for (const e of [.66, -.66]) I.seam(thread, t => { const p = seat(e, .01 + t * .88); return [p[0], p[1] + .001, p[2] + .002]; }, one);
    I.sheet('black', 14, 14, (i, j) => { const e = i * 2 - 1, t = j; return [s * EX + e * (.25 - .08 * Math.pow(t, 3)), .30 + t * .82, -.42 - t * .25 - .09 * Math.sqrt(1 - e * e * .98)]; }, 1); I.sheet(hide, 20, 5, (i, j) => { const e = i * 2 - 1; return [s * EX + e * .245, .36 + Math.pow(Math.abs(e), 3) * .085 - j * .09, .08 + .012 * Math.sin(j * Math.PI)]; }, 1);
  }
}
export function lining(I, roof) {
  I.sheet('suede', 30, 14, (i, j) => { const p = roof(3.05 + i * 2.95, j * 2.2); return [p[1] * .985, p[2] - .016, p[0]]; }); I.sheet('suede', 30, 5, (i, j) => { const p = roof(i * 3.05, 1.99 + j * .28); return [p[1] * .985, p[2] - .010, p[0] - .012]; });
}
