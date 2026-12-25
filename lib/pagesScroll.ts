// The Pages view's scroll, as sums: which section is being read, and how far the next one's
// picture has come in. Plain functions, so `npm test` can check them.

// How far a section has arrived on the panel, 0 to 1, eased: from when its top is three quarters of
// the way down the window until it is a quarter of the way down.
export function arrival(y: number, top: number, tall: number): number {
  const t = Math.min(1, Math.max(0, (y - (top - 0.75 * tall)) / (0.5 * tall)));
  return t * t * (3 - 2 * t);
}

// The section being read: the last whose top has passed the middle of the window. 0 is the index.
export function sectionAt(y: number, tops: number[], tall: number): number {
  let at = 0;
  tops.forEach((top, i) => { if (y + tall * 0.5 >= top) at = i; });
  return at;
}

// ---- the stops: a push of the wheel or the trackpad halts at the top of the next section, and the
// next push goes on from there. Nothing ever pulls back, and inside a section the scroll is free.

// The section's top that a scroll from `from` to `to` would run past or land on.
export function stopBetween(from: number, to: number, tops: number[]): number | null {
  const passed = tops.filter((top) => (to > from ? top > from + 1 && top <= to : top < from - 1 && top >= to));
  return passed.length ? (to > from ? Math.min(...passed) : Math.max(...passed)) : null;
}

// A push that ends a little short of a top, in the direction it was going, is carried on to it.
export const STOP = { near: 0.12, gap: 60, least: 110 }; // share of the window; ms without a push; ms it holds at least
export const nearStop = (y: number, way: number, tops: number[], tall: number) => stopBetween(y, y + way * tall * STOP.near, tops);

// Is this push still the one that arrived at the stop? A trackpad goes on sending ever smaller
// pushes for a second after the fingers have left it, and only those are held. A pause, a push that
// grows again, fingers that simply keep moving or a mouse wheel turned on are let through at once.
// `earlier` is the size of the push about a tenth of a second ago, `least` the smallest since it arrived.
export function stillHeld({ gap, held, size, earlier, least }: { gap: number; held: number; size: number; earlier: number; least: number }): boolean {
  if (gap > STOP.gap) return false;
  if (held < STOP.least) return true;
  return size < earlier * 0.93 && size <= least * 1.15 + 1;
}
