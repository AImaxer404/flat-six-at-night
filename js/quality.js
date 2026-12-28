// Dynamic resolution. Feed frame() the raw time between animation frames; it returns a new linear scale when one is needed, else null.
// It counts missed refreshes instead of averaging, because dropping one frame in eight is visible judder yet barely moves the average.
const WARM = 40, N = 64;                       // frames ignored after a change (buffer reallocation hitches) / frames judged at a time
const MISS = .06, BAD = .25, SLOW = 18.5;      // miss share that costs a step / a big step / fastest frames above this (ms) = under 60 fps
const CLEAN = 10e3, BLOCK = 60e3, CAP = 30e3;  // ms: clean time before a step up / retry wait for a failed level / re-check of a capped rate

export function makeQuality({ lo, hi = 1, start = 1 }) {
  const buf = new Float32Array(N), sorted = new Float32Array(N);
  let warm, n, clock, clean, interval;         // interval = display refresh, or a slower rate that is still 60 fps or better
  let refScale, refMean, tries;                // last scale that really helped, and steps since then that did not
  let capped, capAt, capWait;                  // steady browser cap (ms per frame, 0 = none), when to re-check, how long to wait next time
  let trialFrom, trialEnd, blocked, blockEnd, blockWait;   // step up on probation, and the level not to retry yet
  const q = { scale: start, frame, reset };

  function reset(scale = start) {
    q.scale = scale; warm = WARM; n = clock = clean = 0; interval = 1000 / 60;
    refScale = refMean = tries = 0; capped = capAt = 0; capWait = CAP;
    trialFrom = trialEnd = 0; blocked = Infinity; blockEnd = 0; blockWait = BLOCK;
  }
  function set(s) {
    s = s < lo * 1.03 ? lo : s > hi * .985 ? hi : Math.round(s * 1000) / 1000;
    warm = WARM; n = 0; clean = 0; if (s === q.scale) return null;
    return q.scale = s;
  }
  function block(level) { blocked = level; blockEnd = clock + blockWait; }

  function frame(ms) {
    if (!(ms > 0) || ms > 250) return null;
    clock += ms; if (warm > 0) { warm--; return null; }
    buf[n++] = ms; if (n < N) return null;
    n = 0; return judge();
  }

  function judge() {
    // refresh interval: average of the fastest group of frames, which cancels timer jitter
    sorted.set(buf); sorted.sort(); const p = sorted[N * .12 | 0]; let sum = 0, k = 0, mean = 0, span = 0;
    for (let i = 0; i < N; i++) { const v = buf[i]; span += v; mean += Math.min(v, 100) / N; if (v > p * .7 && v < p * 1.4) { sum += v; k++; } }
    const fast = sum / k, slow = fast > SLOW, steady = slow && sorted[N * .9 | 0] - p < 5;
    if (!slow) interval = fast; if (capped && fast < capped * .8) { capped = 0; return null; }   // cap lifted: this window mixes both rates
    // above 60 Hz several refreshes per frame are fine as long as the result is 60 fps or better
    const target = capped || interval * Math.max(1, Math.floor(17.6 / interval)), limit = slow && !capped ? 0 : target * 1.4;
    let miss = 0, first = -1, end = 0; for (let i = 0; i < N; i++) if (buf[i] > limit) { miss++; end = i; if (first < 0) first = i; }
    const spread = end - first > N / 4, share = miss / N;   // one burst of long frames is a hitch, not a slow GPU

    if (trialFrom) {
      if (share > .04 && spread) { const back = trialFrom; trialFrom = 0; block(q.scale); blockWait = Math.min(blockWait * 2, 480e3); return set(back); }
      if (clock > trialEnd) { trialFrom = 0; blockWait = BLOCK; if (q.scale >= blocked) blocked = Infinity; }
    }
    if (share > MISS && spread) {
      clean = 0;
      if (!refScale || mean < refMean * .95) { refScale = q.scale; refMean = mean; tries = 0; } else tries++;
      if (steady && !capped && refScale > q.scale && (tries >= 2 || q.scale <= lo)) {   // resolution is not what limits the rate
        const s = refScale; refScale = 0; capped = fast; capAt = clock + capWait; capWait = Math.min(capWait * 2, 480e3); return set(s);
      }
      if (q.scale <= lo) return null;
      block(q.scale); return set(q.scale * (share > BAD ? .8 : .9));
    }
    refScale = 0; if (!capped && !slow) capWait = CAP;
    if (capped && clock > capAt && q.scale > lo) { refScale = q.scale; refMean = mean; tries = 0; capped = 0; return set(lo); }   // one short probe settles it
    clean = miss ? 0 : clean + span;
    if (clean >= CLEAN && q.scale < hi) {
      const up = Math.min(hi, q.scale * 1.07);
      if (up < blocked * .98 || clock > blockEnd) { trialFrom = q.scale; trialEnd = clock + CLEAN; return set(up); }
    }
    return null;
  }
  reset(start); return q;
}
