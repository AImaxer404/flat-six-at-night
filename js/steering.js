// Steering for one car. The car answers the key at once, a longer hold moves it faster, and letting go stops it where it is.
// It never drives itself into another lane: with no key held there is only a faint pull to the middle of the lane it is in.
//
//   import { createSteering } from './steering.js';
//   const steering = createSteering();       // steering.feel('street' | 'soft' | 'normal' | 'quick') changes the sensitivity
//   steering.step(dt, car, steer, road);      // every frame. steer: 1 = left, -1 = right, 0 = none (sticks may send values between)
//
// car:  { x, v, psi, hb }   x = metres right of the road centre, v = speed in m/s, psi = heading (positive = right), hb = handbrake on
//       step() moves x and psi, and writes steer, yaw, wheel and vx (positive = right) for the visuals and sound
// road: { lane, lanes, edge }   lane width in m, number of lanes (odd), how far x can go before the barrier
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

export const FEEL = {
  rise: 11, fall: 20,          // how fast the wheel follows the key, per second: pressing / letting go or reversing
  start: .55, build: .4,       // a press starts at this share of full speed and reaches all of it after this many seconds
  hold: [2.6, .062],           // full sideways speed: base m/s, plus this much per m/s of road speed
  settle: .45,                 // hands off: fastest drift back to the middle of the lane, m/s
  stiff: 170, calm: 24,        // heading spring and its damping while steering: higher stiff = sharper, higher calm = softer
  back: [340, 36],             // the same two when the car straightens up after the key is let go
};
export const LEVELS = {
  street: { rise: 15, fall: 22, start: .62, build: .3, hold: [2.8, .066], stiff: 150, calm: 18.5, back: [235, 23] },   // quick to answer, with a little weight as it settles
  soft: { rise: 7, fall: 14, start: .5, build: .5, hold: [2.2, .05], stiff: 110, calm: 20, back: [240, 30] },
  normal: {},
  quick: { rise: 16, fall: 26, start: .7, build: .28, hold: [3.2, .078], stiff: 260, calm: 30, back: [460, 42] },
};

export function createSteering(feel = {}) {
  let F = { ...FEEL, ...feel }, turn, held, side0;   // heading speed, how long this direction has been held, and which it is

  function reset() { turn = held = side0 = 0; }
  function bump() { turn = 0; held = 0; }          // the car touched something: start again from here

  function step(dt, car, steer, road) {
    const want = -steer, W = road.lane, max = (road.lanes - 1) / 2, v = car.v, now = car.steer || 0, active = Math.abs(want) > .05;
    const rate = Math.abs(want) > Math.abs(now) && want * now >= 0 ? F.rise : F.fall; car.steer = now + clamp(want - now, -rate * dt, rate * dt);
    if (active && Math.sign(want) === side0) held += dt; else { held = 0; side0 = active ? Math.sign(want) : 0; }
    const full = (F.hold[0] + Math.min(v, 85) * F.hold[1]) * (car.hb ? 1.35 : 1), k = clamp(held / F.build, 0, 1);
    let vt = car.steer * full * (F.start + (1 - F.start) * k * k * (3 - 2 * k));                       // wanted sideways speed
    if (!active && v > 12 && !car.hb) { const e = clamp(Math.round(car.x / W), -max, max) * W - car.x; vt += clamp(e * .7, -F.settle, F.settle) * (1 - Math.min(1, Math.abs(car.steer) * 3)); }
    if (road.edge && vt * car.x > 0) vt = Math.sign(vt) * Math.min(Math.abs(vt), .7 + Math.max(0, road.edge - Math.abs(car.x)) * 5);   // ease off near the barrier
    const psi0 = car.psi, aim = clamp(vt / Math.max(v, 9), -.36, .36) * clamp(v / 4, 0, 1);
    const [K, C] = active ? [F.stiff, F.calm] : F.back; turn += ((aim - car.psi) * K - turn * C) * dt; car.psi = clamp(car.psi + turn * dt, -.42, .42) * (v < 1 ? .9 : 1);
    car.yaw = damp(car.yaw || 0, (car.psi - psi0) / dt, 9, dt); // hands on the wheel: turned in to start the move, eased while it runs, then turned the other way to catch the car
    car.wheel = damp(car.wheel || 0, clamp(turn * 1.25 * clamp(v / 40, .5, 1.3) + car.steer * lerp(.75, .34, clamp(v / 45, 0, 1)), -1, 1), 15, dt);
    car.vx = v * Math.sin(car.psi); car.x += car.vx * dt;
  }

  reset(); return { step, reset, bump, feel(name) { F = { ...FEEL, ...feel, ...(LEVELS[name] || {}) }; } };
}
