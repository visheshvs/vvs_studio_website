// What the 3D room's notebook shows, worked out from the journal entries. Plain functions with
// no file reading, so `npm test` can check them. lib/roomContent.ts feeds them the real entries.

export type EntryLike = { slug: string; title?: string; date: string; externalLink?: string; content: string };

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

export type JournalItem = LatelyItem & { slug: string };

// Every entry, newest first. One that lives on Substack links there; the others have a page here.
export const journalList = (entries: EntryLike[]): JournalItem[] =>
  newestFirst(entries).map((entry) => ({ slug: entry.slug, ...latelyList([entry], 1)[0] }));
