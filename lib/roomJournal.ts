// What the 3D room's notebook shows, worked out from the journal entries. Plain functions with
// no file reading, so `npm test` can check them. lib/roomContent.ts feeds them the real entries.

export type EntryLike = { slug: string; title?: string; date: string; externalLink?: string; content: string };

// The shapes scene/room.js draws on the notebook's pages.
export type JournalBlock = { p: string } | { h: string } | { list: string[] };

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// '2026-07-15' becomes '15 Jul 2026'. Anything else is returned as it is.
export function shortDate(date: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(date);
  if (!match) return date;
  const month = MONTHS[Number(match[2]) - 1];
  return month ? Number(match[3]) + ' ' + month + ' ' + match[1] : date;
}

const newestFirst = <T extends { date: string }>(entries: T[]) => [...entries].sort((a, b) => b.date.localeCompare(a.date));

// The notebook shows the newest entry that has its own text on this site: no link out, and a
// body that is not empty. (An entry that links out may still carry template text; it is never picked.)
export function pickNotebookEntry<T extends EntryLike>(entries: T[]): T | null {
  return newestFirst(entries).find((entry) => !entry.externalLink && entry.content.trim().length > 0) ?? null;
}

// Straight quotes to curly ones, as a printed page has them.
function curly(text: string): string {
  return text
    .replace(/(^|[\s(\[])"/g, '$1\u201c')
    .replace(/"/g, '\u201d')
    .replace(/(^|[\s(\[])'/g, '$1\u2018')
    .replace(/'/g, '\u2019');
}

// Markdown marks that a drawn page cannot show: bold, italics, code, links, images.
function plain(text: string): string {
  return curly(
    text
      .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/(\*\*|__)(.+?)\1/g, '$2')
      .replace(/(^|[^\w*])[*_]([^*_]+)[*_](?!\w)/g, '$1$2')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/\s+/g, ' ')
      .trim(),
  );
}

// An entry's markdown as the blocks the notebook draws: paragraphs, headings and dash lists.
export function markdownToBlocks(body: string): JournalBlock[] {
  const blocks: JournalBlock[] = [];
  let paragraph: string[] = [], list: string[] = [];
  const flush = () => {
    if (paragraph.length) blocks.push({ p: plain(paragraph.join(' ')) });
    if (list.length) blocks.push({ list });
    paragraph = [];
    list = [];
  };
  for (const raw of body.replace(/\r/g, '').split('\n')) {
    const line = raw.trim();
    const heading = /^#{1,6}\s+(.*)$/.exec(line);
    const item = /^(?:[-*+]|\d+[.)])\s+(.*)$/.exec(line);
    if (!line) flush();
    else if (heading) { flush(); blocks.push({ h: plain(heading[1]) }); }
    else if (item) {
      if (paragraph.length) { blocks.push({ p: plain(paragraph.join(' ')) }); paragraph = []; }
      list.push(plain(item[1]));
    }
    else {
      if (list.length) { blocks.push({ list }); list = []; }
      paragraph.push(line);
    }
  }
  flush();
  return blocks;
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
