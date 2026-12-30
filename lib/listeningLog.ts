// Heard, the listening log: music Vishesh has listened to and rated, owned or not (GLOSSARY.md). The log is
// one file, content/listening-log.json, written by the Designer on the Mac and read by the site.
// Covers are never kept here: each release has the address of its cover at its source.

export const KINDS = ['album', 'ep', 'single', 'compilation'] as const;
export type Kind = (typeof KINDS)[number];
export const KIND_NAME: Record<Kind, string> = { album: 'Album', ep: 'EP', single: 'Single', compilation: 'Compilation' };

// Vishesh's own short list. A release has one or more of these, and any number of free tags.
export const GENRES = ['Alt', 'Ambient', 'Classical', 'Country', 'Disco', 'Dub and Reggae', 'Electronic', 'Experimental', 'Folk', 'Funk', 'Hip-hop', 'House', 'Indie', 'Jazz', 'Pop', 'R&B and Soul', 'Rock', 'Techno', 'World', 'Others'];

export const PLACES = ['bandcamp', 'spotify', 'apple', 'youtube'] as const;
export type Place = (typeof PLACES)[number];
export const PLACE_NAME: Record<Place, string> = { bandcamp: 'Bandcamp', spotify: 'Spotify', apple: 'Apple Music', youtube: 'YouTube Music' };

export type Release = {
  id: string;
  artist: string;             // the first artist, the one the release is filed under
  others?: string[];          // the other artists on it, if any
  title: string;
  kind: Kind;
  year: number;               // the year it came out
  genres: string[];           // one or more of GENRES
  tags?: string[];
  rating: number | null;      // 0.0 to 10.0, one decimal place; null while it is not rated yet
  heart?: boolean;
  rated: string;              // the day it was rated (or logged, while not rated), YYYY-MM-DD
  thoughts?: string;
  cover?: string;             // at its source
  colors?: [string, string];  // two colours taken from the cover, for the room around it
  links: Partial<Record<Place, string>>;
  // For the Designer only, and never sent to visitors (forVisitors):
  check?: string;             // what has to be checked by hand, until it is
  coming?: Coming;            // the album this single will be on, once that is out
  looked?: string;            // the day its other links were looked for
};
export type Coming = { title: string; date: string; link: string };
// A year's lists are made by hand: which releases, in which order, and how many.
// `published` names the ones visitors see; a list that is not in it is kept, and shown in the Designer only.
export type Which = 'albums' | 'singles';
export type Top = Record<Which, string[]> & { published?: Which[] };
const WHICH: Which[] = ['albums', 'singles'];
// (An empty list is never published.)
const topWith = (albums: string[], singles: string[], published: unknown): Top => {
  const top: Top = { albums, singles }, out = WHICH.filter((w) => Array.isArray(published) && published.includes(w) && top[w].length);
  return out.length ? { ...top, published: out } : top;
};
// (A compilation goes with the albums.)
export const WHICH_NAME: Record<Which, string> = { albums: 'albums and EPs', singles: 'singles' };
// Says how many are in the list: My Top 100 albums and EPs of 2026.
export const topName = (year: number, which: Which, count = 0) => `My Top ${count ? `${count} ` : ''}${WHICH_NAME[which]} of ${year}`;
export type Log = { releases: Release[]; tops: Record<string, Top> };
export const EMPTY: Log = { releases: [], tops: {} };

// ---- A release, checked ----

export const oneDecimal = (n: number) => Math.round(n * 10) / 10;
// Who a release is by: the first artist, then the others.
export const byline = (r: Pick<Release, 'artist' | 'others'>) => (r.others?.length ? `${r.artist} with ${r.others.join(', ')}` : r.artist);
// A rating as it is shown: 8.5, or NR for a release that is not rated yet.
export const ratingOf = (r: Pick<Release, 'rating'>) => (r.rating === null ? 'NR' : r.rating.toFixed(1));
export const slug = (text: string) => text.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
export function idOf(artist: string, title: string, taken: string[]) {
  const base = slug(`${artist} ${title}`) || 'release';
  let id = base;
  for (let n = 2; taken.includes(id); n++) id = `${base}-${n}`;
  return id;
}

const HOSTS: Record<Place, RegExp> = {
  bandcamp: /(^|\.)bandcamp\.com$/, spotify: /^open\.spotify\.com$/, apple: /^music\.apple\.com$/, youtube: /(^|\.)youtube\.com$|^youtu\.be$/,
};
const hostOf = (url: string) => { try { const u = new URL(url); return u.protocol === 'https:' ? u.hostname : null; } catch { return null; } };
// Where a link leads. (A Bandcamp page on a label's own address can't be told from any other site.)
export const placeOf = (url: string): Place | null => { const host = hostOf(url); return host ? PLACES.find((p) => HOSTS[p].test(host)) ?? null : null; };

const isDay = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
const isColor = (s: unknown) => typeof s === 'string' && /^#[0-9a-f]{6}$/i.test(s);

// What is wrong with a release, in words for the Designer, or null.
export function whyNot(r: Partial<Release>): string | null {
  if (!r.artist?.trim()) return 'It needs an artist';
  if (!r.title?.trim()) return 'It needs a title';
  if (!KINDS.includes(r.kind as Kind)) return 'Choose album, EP, single or compilation';
  if (!Number.isInteger(r.year) || r.year! < 1900 || r.year! > 2100) return 'The year it came out is missing';
  if (!Array.isArray(r.genres) || !r.genres.some((g) => String(g).trim())) return 'Choose at least one genre';
  if (r.rating != null && (typeof r.rating !== 'number' || Number.isNaN(r.rating) || r.rating < 0 || r.rating > 10)) return 'The rating is a number from 0 to 10, or empty while it is not rated';
  if (!isDay(r.rated)) return 'The day it was rated is missing';
  if (r.cover && !hostOf(r.cover)) return 'The cover must be an https address';
  for (const place of PLACES) if (r.links?.[place] && !hostOf(r.links[place]!)) return `The ${PLACE_NAME[place]} link must be an https address`;
  return null;
}

// What came from the Designer, as a release to keep. It throws what whyNot says.
export function clean(input: Partial<Release>, taken: string[]): Release {
  const why = whyNot(input);
  if (why) throw new Error(why);
  const r = input as Release, links: Release['links'] = {};
  for (const place of PLACES) if (r.links?.[place]?.trim()) links[place] = r.links[place]!.trim();
  const tags = [...new Set((r.tags ?? []).map((t) => String(t).trim()).filter(Boolean))];
  const others = [...new Set((r.others ?? []).map((a) => String(a).trim()).filter((a) => a && a !== r.artist.trim()))];
  return {
    id: r.id && /^[a-z0-9-]+$/.test(r.id) ? r.id : idOf(r.artist, r.title, taken),
    artist: r.artist.trim(), ...(others.length ? { others } : {}), title: r.title.trim(), kind: r.kind, year: r.year, genres: [...new Set(r.genres.map((g) => String(g).trim()).filter(Boolean))],
    ...(tags.length ? { tags } : {}),
    rating: r.rating == null ? null : oneDecimal(r.rating), ...(r.heart ? { heart: true } : {}), rated: r.rated,
    ...(r.thoughts?.trim() ? { thoughts: r.thoughts.trim() } : {}),
    ...(r.cover?.trim() ? { cover: r.cover.trim() } : {}),
    ...(Array.isArray(r.colors) && r.colors.length === 2 && r.colors.every(isColor) ? { colors: [r.colors[0], r.colors[1]] as [string, string] } : {}),
    links,
    ...(r.check?.trim() ? { check: r.check.trim() } : {}),
    ...(r.coming && isDay(r.coming.date) && r.coming.title && hostOf(r.coming.link) ? { coming: { title: String(r.coming.title), date: r.coming.date, link: r.coming.link } } : {}),
    ...(isDay(r.looked) ? { looked: r.looked } : {}),
  };
}
// Why a release needs a look, or null: something could not be found out, or its album has come out since.
export const toCheck = (r: Pick<Release, 'check' | 'coming'>, today: string) =>
  r.check ?? (r.coming && r.coming.date <= today ? `Its album, ${r.coming.title}, is out now` : null);
export const forVisitors = (log: Log): Log => ({
  tops: Object.fromEntries(Object.entries(log.tops).filter(([, t]) => t.published?.length).map(([year, t]) => [year, { albums: t.published!.includes('albums') ? t.albums : [], singles: t.published!.includes('singles') ? t.singles : [] }])),
  releases: log.releases.map((r) => { const { check, coming, looked, ...rest } = r; void check; void coming; void looked; return rest; }),
});

export function withRelease(log: Log, release: Release): Log {
  const there = log.releases.some((r) => r.id === release.id);
  return { ...log, releases: there ? log.releases.map((r) => (r.id === release.id ? release : r)) : [release, ...log.releases] };
}
export function withoutRelease(log: Log, id: string): Log {
  const tops = Object.fromEntries(Object.entries(log.tops).map(([year, t]) => [year, topWith(t.albums.filter((x) => x !== id), t.singles.filter((x) => x !== id), t.published)]));
  return { releases: log.releases.filter((r) => r.id !== id), tops };
}

// ---- Order and choice ----

export type Order = 'rating' | 'low' | 'new' | 'year';
export const ORDER_NAME: Record<Order, string> = { rating: 'Highest rated', low: 'Lowest rated', new: 'Newest rated', year: 'Year it came out' };
export const FIRST_ORDER: Order = 'rating'; // what Heard opens with
const newest = (a: Release, b: Release) => b.rated.localeCompare(a.rated) || a.title.localeCompare(b.title);
// (A release that is not rated comes after every one that is.)
const points = (r: Release) => r.rating ?? -1;
const best = (a: Release, b: Release) => points(b) - points(a) || Number(b.heart ?? false) - Number(a.heart ?? false) || newest(a, b);
const worst = (a: Release, b: Release) => Number(a.rating === null) - Number(b.rating === null) || points(a) - points(b) || newest(a, b);
export const inOrder = (list: Release[], order: Order) =>
  [...list].sort(order === 'rating' ? best : order === 'low' ? worst : order === 'year' ? (a, b) => b.year - a.year || newest(a, b) : newest);

// What a visitor chooses to see. `genres` is any number of genres (none means all of them).
// `atLeast` is the lowest rating shown: 0 for everything rated, UNRATED for
// what is not rated yet, and ANY (where the page starts) for both.
export const UNRATED = -1, ANY = -2;
export type Choice = { kind: Kind | 'all'; genres: string[]; year: number; atLeast: number; hearts: boolean };
export const EVERYTHING: Choice = { kind: 'all', genres: [], year: 0, atLeast: ANY, hearts: false };
export const pick = (list: Release[], c: Choice) => list.filter((r) =>
  (c.kind === 'all' || r.kind === c.kind) && (!c.genres.length || c.genres.some((g) => r.genres.includes(g))) && (!c.year || r.year === c.year)
  && (c.atLeast === ANY || (c.atLeast === UNRATED ? r.rating === null : r.rating !== null && r.rating >= c.atLeast)) && (!c.hearts || r.heart));
// How many of the choices are narrowing what is shown.
export const narrowing = (c: Choice) => [c.kind !== 'all', c.genres.length, c.year, c.atLeast !== ANY, c.hearts].filter(Boolean).length;
export const yearsOf = (list: Release[]) => [...new Set(list.map((r) => r.year))].sort((a, b) => b - a);
export const genresOf = (list: Release[]) => [...new Set(list.flatMap((r) => r.genres))].sort((a, b) => a.localeCompare(b));

// ---- The top of a year ----

export const whichOf = (kind: Kind): Which => (kind === 'single' ? 'singles' : 'albums');
// Where a new list starts: that year's releases by rating, hearts first among equals, then the one
// rated earlier. From there it is Vishesh's to change.
export const startTop = (list: Release[], year: number, which: Which) =>
  list.filter((r) => r.year === year && r.rating !== null && whichOf(r.kind) === which)
    .sort((a, b) => points(b) - points(a) || Number(b.heart ?? false) - Number(a.heart ?? false) || a.rated.localeCompare(b.rated)).map((r) => r.id);
export const topOf = (log: Log, year: number | string, which: Which) =>
  (log.tops[String(year)]?.[which] ?? []).flatMap((id) => log.releases.find((r) => r.id === id) ?? []);
// The lists that have something in them, newest year first: what a visitor can choose.
export const topsOf = (log: Log) => Object.keys(log.tops).sort((a, b) => Number(b) - Number(a))
  .flatMap((year) => WHICH.filter((w) => topOf(log, year, w).length).map((which) => ({ year: Number(year), which })));
export function cleanTops(input: unknown, releases: Release[]): Log['tops'] {
  const ids = new Set(releases.map((r) => r.id)), tops: Log['tops'] = {};
  const list = (x: unknown) => [...new Set(Array.isArray(x) ? x.map(String).filter((id) => ids.has(id)) : [])];
  for (const [year, top] of Object.entries((input ?? {}) as Record<string, Partial<Top>>)) {
    if (!/^\d{4}$/.test(year)) continue;
    const albums = list(top?.albums), singles = list(top?.singles);
    if (albums.length || singles.length) tops[year] = topWith(albums, singles, top?.published);
  }
  return tops;
}

// ---- What a pasted link says about a release ----

export type Found = Partial<Pick<Release, 'artist' | 'title' | 'year' | 'kind' | 'cover'>> & { genre?: string; links: Release['links']; note?: string };

const ENTITIES: Record<string, string> = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ' };
export const plain = (html: string) => html.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (all, code: string) =>
  code[0] === '#' ? String.fromCodePoint(code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : Number(code.slice(1))) : ENTITIES[code.toLowerCase()] ?? all);
const meta = (html: string, property: string) => {
  const found = html.match(new RegExp(`<meta[^>]+property="${property}"[^>]+content="([^"]*)"`, 'i'));
  return found ? plain(found[1]).trim() : undefined;
};
const kindBy = (tracks: number | undefined): Kind | undefined => (tracks === undefined ? undefined : tracks <= 3 ? 'single' : tracks <= 6 ? 'ep' : 'album');
const ownGenre = (name: string | undefined) => GENRES.find((g) => name && (g.toLowerCase() === name.toLowerCase() || g.toLowerCase().split(' and ').some((part) => name.toLowerCase().includes(part))));

// Apple Music: music.apple.com/us/album/kind-of-blue/268443092. Its public catalogue answers by that number.
export const appleId = (url: string) => (placeOf(url) === 'apple' ? url.match(/\/(\d{6,})(?:[/?#]|$)/)?.[1] ?? null : null);
export const largeCover = (url: string) => url.replace(/\/\d+x\d+bb\.(jpg|png|webp)$/, '/600x600bb.$1');
type AppleAlbum = { collectionName?: string; artistName?: string; releaseDate?: string; primaryGenreName?: string; trackCount?: number; artworkUrl100?: string; collectionViewUrl?: string };
export function fromApple(album: AppleAlbum): Found {
  const name = album.collectionName ?? '', marked = name.match(/\s+-\s+(Single|EP)$/);
  const year = Number(album.releaseDate?.slice(0, 4));
  return {
    artist: album.artistName, title: marked ? name.slice(0, marked.index) : name,
    kind: marked ? (marked[1] === 'EP' ? 'ep' : 'single') : kindBy(album.trackCount) === 'single' ? 'single' : 'album',
    ...(year ? { year } : {}), genre: ownGenre(album.primaryGenreName),
    cover: album.artworkUrl100 && largeCover(album.artworkUrl100),
    links: album.collectionViewUrl ? { apple: album.collectionViewUrl.split('?')[0] } : {},
  };
}
// Spotify: open.spotify.com/album/<id>. Its embed page names the release, the artist and the cover, not the year.
export const spotifyId = (url: string) => (placeOf(url) === 'spotify' ? url.match(/\/album\/([A-Za-z0-9]+)/)?.[1] ?? null : null);
export function fromSpotify(html: string, url: string): Found {
  const data = html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/);
  const entity = data ? JSON.parse(data[1])?.props?.pageProps?.state?.data?.entity : null;
  const images: { url: string; maxWidth?: number }[] = entity?.visualIdentity?.image ?? [];
  const cover = [...images].sort((a, b) => (b.maxWidth ?? 0) - (a.maxWidth ?? 0))[0]?.url;
  return { title: entity?.title ?? entity?.name, artist: entity?.subtitle, cover, links: { spotify: url.split('?')[0] } };
}
// Bandcamp: the album's page describes itself for search engines.
export function fromBandcamp(html: string, url: string): Found {
  const block = html.match(/<script type="application\/ld\+json">\s*([\s\S]*?)<\/script>/);
  let about: { name?: string; datePublished?: string; numTracks?: number; byArtist?: { name?: string }; image?: string; keywords?: string[]; '@type'?: string } = {};
  try { if (block) about = JSON.parse(block[1]); } catch { /* the page's own words below will do */ }
  const title = meta(html, 'og:title'), by = title?.match(/^(.*), by (.*)$/);
  const year = Number(about.datePublished?.match(/\b(19|20)\d{2}\b/)?.[0]);
  return {
    title: about.name ?? by?.[1] ?? title, artist: about.byArtist?.name ?? by?.[2],
    kind: about['@type'] === 'MusicRecording' ? 'single' : kindBy(about.numTracks), ...(year ? { year } : {}),
    genre: (about.keywords ?? []).map(ownGenre).find(Boolean),
    cover: meta(html, 'og:image') ?? about.image, links: { bandcamp: url.split('?')[0] },
  };
}
// When Bandcamp will not show its page (it turns away anything that is not a person's browser), the
// address still names the artist and the release: khruangbin.bandcamp.com/album/mordechai.
const words = (text: string) => text.split('-').filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
export function fromBandcampAddress(url: string): Found {
  const u = new URL(url), found = u.pathname.match(/^\/(album|track)\/([a-z0-9-]+)/i);
  return {
    artist: words(u.hostname.split('.')[0]), ...(found ? { title: words(found[2]), ...(found[1] === 'track' ? { kind: 'single' as Kind } : {}) } : {}),
    links: { bandcamp: url.split('?')[0] },
  };
}
// Two names for the same thing, however they are written.
export const sameName = (a: string | undefined, b: string | undefined) => Boolean(a && b) && slug(a!) === slug(b!);
