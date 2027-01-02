// The jump box's list: everything the Designer holds, and its own pages, each as one line that can be
// found by typing. Plain functions over plain data, so `npm test` can check them; the list is put
// together on this Mac by app/api/designer-index/route.dev.ts.
import { inOrder, nameOf, whereWhen, type Wall } from './galleryWall.ts';
import { byline, KIND_NAME, ratingOf, type Release } from './listeningLog.ts';
import type { Track } from './musicTracks.ts';
import type { Slot } from './roomPictures.ts';

export type Entry = {
  kind: string;    // in a word or two: "Photobook", "Wall frame", "Page"
  title: string;
  sub?: string;    // a few words more, shown beside the title
  href: string;
  out?: boolean;   // a page of the site itself: it opens in its own tab
  words?: string;  // more to be found by, not shown
};

// Without capitals and accents, so "bjork" finds "Björk".
export const fold = (text: string) => text.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export type Ready = { entry: Entry; title: string; sub: string; all: string };
export const prepare = (entries: Entry[]): Ready[] =>
  entries.map((entry) => ({ entry, title: fold(entry.title), sub: fold(entry.sub ?? ''), all: fold([entry.title, entry.sub, entry.kind, entry.words].filter(Boolean).join(' ')) }));

// Every typed word must be found somewhere in the line. Lines whose title starts with what was typed come
// first, then those whose words beside it do ("Frame 2", an artist), then those with every word in the
// title, then the rest; inside each the list's own order stays.
export function search(list: Ready[], typed: string, most = 50): Entry[] {
  const query = fold(typed).trim(), words = query.split(/\s+/).filter(Boolean);
  if (!words.length) return list.slice(0, most).map((r) => r.entry);
  const found: Entry[][] = [[], [], [], []];
  for (const r of list) {
    if (!words.every((w) => r.all.includes(w))) continue;
    found[r.title.startsWith(query) ? 0 : r.sub.startsWith(query) ? 1 : words.every((w) => r.title.includes(w)) ? 2 : 3].push(r.entry);
  }
  return found.flat().slice(0, most);
}

const LIVE = 'https://www.visheshvs.com';

// The Designer's own pages and actions. They come first, so the empty box shows them.
export const PAGES: Entry[] = [
  { kind: 'Page', title: 'Designer', sub: 'The first page', href: '/designer', words: 'home start departments' },
  { kind: 'Page', title: 'Waiting to go live', sub: 'What is not live yet', href: '/designer#waiting', words: 'publish upload push pending' },
  { kind: 'Page', title: 'Photobooks', href: '/designer#photobooks', words: 'books shelf' },
  { kind: 'Action', title: 'Start a new photobook', href: '/designer#new-book', words: 'create add book' },
  { kind: 'Page', title: 'Gallery wall', sub: 'The framed photos over the record player', href: '/designer/wall', words: 'frames photo gallery' },
  { kind: 'Page', title: 'Pictures for the room', sub: 'The desktop background and the frames', href: '/designer/pictures', words: 'room pictures wallpaper' },
  { kind: 'Page', title: 'Photo library', sub: 'Every photo on this Mac', href: '/designer/photos', words: 'photos pictures images' },
  { kind: 'Page', title: 'Music for the studio', sub: 'Records and DJ sets', href: '/designer/music', words: 'studio music recordings tracks turntable' },
  { kind: 'Page', title: 'Heard', sub: 'The listening log', href: '/designer/log', words: 'releases ratings albums top lists' },
  { kind: 'Action', title: 'Rate the waiting', sub: 'Heard', href: '/designer/log/rate', words: 'rating queue unrated' },
  { kind: 'Action', title: 'Bring in a playlist', sub: 'Heard', href: '/designer/log/playlist', words: 'import spotify' },
  { kind: 'Page', title: 'Heard in numbers', sub: 'Heard', href: '/designer/log/stats', words: 'statistics stats counts years genres' },
  { kind: 'Page', title: 'Storage', sub: 'Cloudflare, where the files live', href: '/designer#storage', words: 'buckets keys r2' },
  { kind: 'Site', title: 'Shelf on this Mac', href: '/photobooks', out: true, words: 'photobooks preview' },
  { kind: 'Site', title: 'Site on this Mac', href: '/', out: true, words: 'room preview home' },
  { kind: 'Site', title: 'Heard on this Mac', href: '/heard', out: true, words: 'listening log preview' },
  { kind: 'Site', title: 'Now Playing on this Mac', href: '/music/now-playing', out: true, words: 'music turntable preview' },
  { kind: 'Site', title: 'DJ Sets on this Mac', href: '/music/dj-sets', out: true, words: 'music preview' },
  { kind: 'Site', title: 'Live shelf', href: `${LIVE}/photobooks`, out: true, words: 'photobooks online' },
  { kind: 'Site', title: 'Live site', href: LIVE, out: true, words: 'online visitors' },
];

export type Held = {
  books: { slug: string; title: string; hasDraft: boolean; live: boolean }[];
  wall: Pick<Wall, 'frames' | 'order'>;
  slots: Pick<Slot, 'id' | 'name' | 'where'>[];
  tracks: Pick<Track, 'file' | 'title' | 'artist' | 'album' | 'set'>[];
  releases: Pick<Release, 'id' | 'artist' | 'others' | 'title' | 'kind' | 'year' | 'rating'>[];
};

export function buildIndex({ books, wall, slots, tracks, releases }: Held): Entry[] {
  return [
    ...PAGES,
    // A published book with no draft on this Mac has no editor page until Edit is pressed on the first page.
    ...books.map((b): Entry => ({ kind: 'Photobook', title: b.title, sub: b.hasDraft ? (b.live ? 'Live' : 'Draft') : 'Live, press Edit to change it', href: b.hasDraft ? `/designer/${b.slug}` : '/designer#photobooks', words: `book ${b.slug}` })),
    ...inOrder(wall as Wall).map((f, n): Entry => ({ kind: 'Wall frame', title: nameOf(f, n + 1), sub: [`Frame ${n + 1}`, whereWhen(f), f.photo ? '' : 'no photo yet'].filter(Boolean).join(' · '), href: `/designer/wall?frame=${encodeURIComponent(f.id)}`, words: `${n + 1} ${f.caption ?? ''}` })),
    ...slots.map((s): Entry => ({ kind: 'Room picture', title: s.name, sub: s.where, href: `/designer/pictures#${s.id}` })),
    ...tracks.map((t): Entry => ({ kind: t.set ? 'DJ set' : 'Recording', title: t.title, sub: [t.artist, t.album].filter(Boolean).join(' · ') || undefined, href: `/designer/music#${encodeURIComponent(t.file)}`, words: 'music' })),
    ...releases.map((r): Entry => ({ kind: 'Heard', title: r.title, sub: `${byline(r)} · ${KIND_NAME[r.kind] ?? r.kind} · ${r.year} · ${r.rating === null ? 'not rated yet' : ratingOf(r)}`, href: `/designer/log?change=${encodeURIComponent(r.id)}`, words: 'release' })),
  ];
}
