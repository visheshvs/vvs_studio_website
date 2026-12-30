// What Vishesh adds to a release by hand, as it stands in the boxes of the Designer's list before it is saved.
import type { Coming, Release } from './listeningLog.ts';

export type Edit = { rating: string; heart: boolean; rated: string; tags: string; thoughts: string; check: string; coming?: Coming };
export const listOf = (text: string) => text.split(',').map((t) => t.trim()).filter(Boolean);
export const editOf = (r: Release): Edit => ({ rating: r.rating === null ? '' : r.rating.toFixed(1), heart: Boolean(r.heart), rated: r.rated, tags: (r.tags ?? []).join(', '), thoughts: r.thoughts ?? '', check: r.check ?? '', coming: r.coming });

// A first rating is dated today, and taking it away again gives the old day back, unless a day was chosen by hand.
export function dayFor(r: Pick<Release, 'rating' | 'rated'> | undefined, rating: string, rated: string, today: string) {
  if (!r || r.rating !== null) return rated;
  return rating.trim() && rated === r.rated ? today : !rating.trim() && rated === today ? r.rated : rated;
}
// The boxes after one change, or null when they say what is saved already.
export function edited(r: Release, was: Edit | undefined, change: Partial<Edit>, today: string): Edit | null {
  const next = { ...(was ?? editOf(r)), ...change }, saved = editOf(r);
  if (change.rating !== undefined) next.rated = dayFor(r, next.rating, next.rated, today);
  const number = (text: string) => (text.trim() ? Number(text) : null);
  const same = number(next.rating) === number(saved.rating) && next.heart === saved.heart && next.rated === saved.rated
    && listOf(next.tags).join() === listOf(saved.tags).join() && next.thoughts.trim() === saved.thoughts
    && next.check === saved.check && next.coming?.title === saved.coming?.title;
  return same && next.tags.trim() === saved.tags ? null : next;
}
export const withEdit = (r: Release, e: Edit): Release => ({ ...r, rating: e.rating.trim() ? Number(e.rating) : null, heart: e.heart, rated: e.rated, tags: listOf(e.tags), thoughts: e.thoughts, check: e.check, coming: e.coming });
