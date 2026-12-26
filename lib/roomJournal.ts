// What the 3D room's notebook shows, worked out from the journal entries. Plain functions with
// no file reading, so `npm test` can check them. lib/roomContent.ts feeds them the real entries.

export type EntryLike = { slug: string; title?: string; date: string; externalLink?: string; excerpt?: string; content: string };

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// '2026-07-15' becomes '15 Jul 2026'. Anything else is returned as it is.
export function shortDate(date: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(date);
  if (!match) return date;
  const month = MONTHS[Number(match[2]) - 1];
  return month ? Number(match[3]) + ' ' + month + ' ' + match[1] : date;
}

const newestFirst = <T extends { date: string }>(entries: T[]) => [...entries].sort((a, b) => b.date.localeCompare(a.date));

// Straight quotes to curly ones, as a printed page has them.
function curly(text: string): string {
  return text
    .replace(/(^|[\s(\[])"/g, '$1\u201c')
    .replace(/"/g, '\u201d')
    .replace(/(^|[\s(\[])'/g, '$1\u2018')
    .replace(/'/g, '\u2019');
}

export type LatelyItem = { date: string; title: string; href: string; external: boolean };

// The newest entries beside the notebook's entry, newest first. One that lives on Substack
// links out; the others link to their own page here.
export function latelyList(entries: EntryLike[], count: number, leaveOut?: string): LatelyItem[] {
  return newestFirst(entries)
    .filter((entry) => entry.slug !== leaveOut)
    .slice(0, count)
    .map((entry) => ({
      date: shortDate(entry.date),
      title: curly(entry.title || entry.slug),
      href: entry.externalLink || '/journal/' + entry.slug,
      external: !!entry.externalLink,
    }));
}

// ---- the notebook's list ----

// Vishesh's Substack. The journal page embeds this address's sign-up box (app/journal/page.tsx)
// and every entry that links out starts with it.
export const SUBSTACK_URL = 'https://visheshvsingh.substack.com';

export type JournalItem = LatelyItem & { slug: string; line?: string }; // line: what it is about, in a few words

// Every entry, newest first. One that lives on Substack links there; the others have a page here.
export const journalList = (entries: EntryLike[]): JournalItem[] =>
  newestFirst(entries).map((entry) => ({ slug: entry.slug, ...latelyList([entry], 1)[0], ...(entry.excerpt && { line: curly(entry.excerpt) }) }));

// ---- reading it ----

// A phone, or a window too narrow for two pages side by side: the notebook shows one page that
// scrolls. (journal.module.css asks the same in its media query.)
export const onePage = (width: number, height: number) => width / height <= 0.8 || width < 760;
export const ONE_PAGE = '(max-aspect-ratio: 4/5), (max-width: 759px)';

// Turning an entry's pages with the wheel or a trackpad: one push, one page. A push is over when
// the events pause, or grow again after dying down (the next flick over the tail of the last).
export type PagePush = { sum: number; last: number; low: number; spent: boolean };
export const noPush: PagePush = { sum: 0, last: -1e9, low: Infinity, spent: false };
export function pagePush(was: PagePush, delta: number, now: number): { push: PagePush; turn: -1 | 0 | 1 } {
  const size = Math.abs(delta), fresh = now - was.last > 160 || (was.spent && size > 10 && size > was.low * 2);
  const same = !fresh && Math.sign(delta) === Math.sign(was.sum || delta);
  const push: PagePush = { sum: same ? was.sum + delta : delta, last: now, low: fresh ? size : Math.min(was.low, size), spent: !fresh && was.spent };
  if (push.spent || Math.abs(push.sum) < 50) return { push, turn: 0 };
  return { push: { ...push, spent: true, low: size }, turn: delta > 0 ? 1 : -1 };
}
