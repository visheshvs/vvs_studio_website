// The Pages view's scroll: which section is being read. A plain function, so `npm test` can check it.

// The last section whose top has passed the middle of the window. 0 is the first picture.
export function sectionAt(y: number, tops: number[], tall: number): number {
  let at = 0;
  tops.forEach((top, i) => { if (y + tall * 0.5 >= top) at = i; });
  return at;
}
