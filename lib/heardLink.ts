// What Heard is showing, as the end of its address: a top list (?top=2026-albums) or the filters
// (?kind=ep&genre=Jazz&year=2026). The address follows what is chosen, so any of it can be shared.
import { ANY, EVERYTHING, FIRST_ORDER, genresOf, KINDS, ORDER_NAME, topsOf, UNRATED, yearsOf, type Choice, type Kind, type Log, type Order } from './listeningLog.ts';

export const RATINGS = [9, 8, 7, 6, 5];
// `top` is a year and which of its lists, as '2026:albums', or '' for none.
export type Showing = { top: string; choice: Choice; order: Order };

export function linkOf({ top, choice: c, order }: Showing): string {
  const q = new URLSearchParams();
  if (top) q.set('top', top.replace(':', '-'));
  else {
    if (c.kind !== 'all') q.set('kind', c.kind);
    for (const g of c.genres) q.append('genre', g);
    if (c.year) q.set('year', String(c.year));
    if (c.atLeast !== ANY) q.set('rated', c.atLeast === UNRATED ? 'no' : String(c.atLeast));
    if (c.hearts) q.set('loved', 'yes');
    if (order !== FIRST_ORDER) q.set('order', order);
  }
  return q.size ? `?${q}` : '';
}

// Read back. What the log does not have is left out, so an old link still opens the page.
export function readLink(query: string, log: Log): Showing {
  const q = new URLSearchParams(query), [year, which] = (q.get('top') ?? '').split('-');
  // (?top=2026 alone is that year's first list.)
  const list = topsOf(log).find((t) => String(t.year) === year && (!which || t.which === which));
  const kind = q.get('kind') as Kind, order = q.get('order') as Order, rated = q.get('rated'), genres = genresOf(log.releases);
  return {
    top: list ? `${list.year}:${list.which}` : '',
    order: order && Object.hasOwn(ORDER_NAME, order) ? order : FIRST_ORDER,
    choice: {
      kind: KINDS.includes(kind) ? kind : EVERYTHING.kind,
      genres: [...new Set(q.getAll('genre'))].filter((g) => genres.includes(g)),
      year: yearsOf(log.releases).find((y) => String(y) === q.get('year')) ?? 0,
      atLeast: rated === 'no' ? UNRATED : [0, ...RATINGS].find((n) => String(n) === rated) ?? ANY,
      hearts: q.get('loved') === 'yes',
    },
  };
}
