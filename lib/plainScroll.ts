// The plain view's scroll, as sums: which section is being read, and how far the next one's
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
