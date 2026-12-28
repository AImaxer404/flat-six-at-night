// The picture is always landscape on a phone. Held upright (or with rotation locked) the whole page is laid on its side, so you just turn the phone.
// view.w and view.h are the size the game should use instead of innerWidth and innerHeight.
const phone = matchMedia('(pointer:coarse)').matches, root = document.documentElement;
export const view = { w: innerWidth, h: innerHeight, turned: false };
export function measure() {
  const w = innerWidth, h = innerHeight, t = phone && h > w; view.turned = t; view.w = t ? h : w; view.h = t ? w : h;
  root.classList.toggle('turned', t); root.style.setProperty('--w', view.w + 'px'); root.style.setProperty('--h', view.h + 'px'); return view;
}
// where a finger is, in the page's own left-right and up-down
export const point = e => view.turned ? [e.clientY, view.h - e.clientX] : [e.clientX, e.clientY];
// on phones that allow it: full screen, held in landscape by the phone itself
export function widen() {
  if (!phone || document.fullscreenElement || !root.requestFullscreen) return;
  try { root.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation?.lock?.('landscape')).catch(() => { }); } catch { }
}
measure();
