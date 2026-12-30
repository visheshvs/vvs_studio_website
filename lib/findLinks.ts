// Where else a release can be heard. Two open sources are read (lib/findLinksStore.ts asks them):
//   - Spotify's public page of a song names the release the song is on;
//   - MusicBrainz, the open music database, lists a release's addresses at the stores.
// YouTube and Bandcamp ask programs not to use their search, so what these two do not know is found by hand.
import { appleId, PLACES, plain, spotifyId, type Kind, type Place, type Release } from './listeningLog.ts';
import { baseTitle, key, plainTitle } from './sameRelease.ts';

export type Links = Release['links'];

// ---- Spotify ----

export const spotifySong = (url: string | undefined) => url?.match(/^https:\/\/open\.spotify\.com\/track\/([A-Za-z0-9]+)/)?.[1] ?? null;
const content = (html: string, property: string) => plain(html.match(new RegExp(`(?:property|name)="${property}" content="([^"]*)"`))?.[1] ?? '');
export const albumOfSong = (html: string) => content(html, 'music:album').match(/^https:\/\/open\.spotify\.com\/album\/[A-Za-z0-9]+/)?.[0] ?? null;
export type OnSpotify = { title: string; kind?: Kind };
// "Listen to USB - Album by Fred again.. | Spotify"
export function aboutAlbum(html: string): OnSpotify | null {
  const said = content(html, 'og:title').match(/^(?:Listen to )?(.*) - (Album|Single|EP|Compilation) by .*$/i);
  return said ? { title: said[1], kind: said[2].toLowerCase() as Kind } : null;
}
// The same release, in any edition.
export const sameTitle = (a: string, b: string) => key(plainTitle(a)) === key(plainTitle(b));
const exactly = (a: string, b: string) => key(a) === key(b);

// ---- MusicBrainz ----

export type Group = { id: string; title: string; 'primary-type'?: string; 'first-release-date'?: string; 'artist-credit'?: { name: string; artist?: { name: string } }[] };
export type Issue = { title: string; relations?: { url?: { resource: string } }[] };
const quoted = (text: string) => `"${text.replace(/["\\]/g, ' ').trim()}"`;
export const question = (r: Pick<Release, 'artist' | 'title'>) => `releasegroup:${quoted(plainTitle(r.title))} AND artist:${quoted(r.artist)}`;
// The entries that carry the release's name and artist, the likeliest first.
export function likely(r: Pick<Release, 'artist' | 'title' | 'kind' | 'year'>, groups: Group[]): Group[] {
  const single = (g: Group) => (g['primary-type'] === 'Single') === (r.kind === 'single'), off = (g: Group) => Math.abs(Number(g['first-release-date']?.slice(0, 4) || 0) - r.year);
  return groups.filter((g) => sameTitle(g.title, r.title) && (g['artist-credit'] ?? []).some((a) => [a.name, a.artist?.name].some((n) => n && key(n) === key(r.artist))))
    .sort((a, b) => Number(single(b)) - Number(single(a)) || off(a) - off(b));
}
const TAKES: Record<Place, RegExp> = {
  bandcamp: /^https:\/\/[^/]+\.bandcamp\.com\/(album|track)\/[^/?#]+/, spotify: /^https:\/\/open\.spotify\.com\/album\/[A-Za-z0-9]+/,
  apple: /^https:\/\/music\.apple\.com\/.*\/\d{6,}/, youtube: /^https:\/\/(music|www)\.youtube\.com\/(playlist\?list=|browse\/)[A-Za-z0-9_-]+/,
};
// The addresses of an entry. It is surely the release when one of them is an address the release has
// already; otherwise its kind and year have to agree as well as its name.
export function linksOf(r: Pick<Release, 'title' | 'kind' | 'year' | 'links'>, group: Group, issues: Issue[]): Links | null {
  const urls = (i: Issue) => (i.relations ?? []).flatMap((x) => x.url?.resource ?? []);
  const apple = appleId(r.links.apple ?? ''), spotify = spotifyId(r.links.spotify ?? '');
  const sure = (i: Issue) => urls(i).some((u) => (apple && appleId(u) === apple) || (spotify && spotifyId(u) === spotify));
  const agrees = (group['primary-type'] === 'Single') === (r.kind === 'single') && Math.abs(Number(group['first-release-date']?.slice(0, 4) || 0) - r.year) <= 1;
  if (!issues.some(sure) && !agrees) return null;
  // The very issue first, then those with its exact title, so that a deluxe edition is the last resort.
  const order = [...issues].sort((a, b) => Number(sure(b)) - Number(sure(a)) || Number(exactly(b.title, r.title)) - Number(exactly(a.title, r.title)));
  const all = order.flatMap(urls), found: Links = {};
  for (const place of PLACES) {
    const hits = all.flatMap((u) => u.replace(/^http:/, 'https:').match(TAKES[place])?.[0] ?? []);
    const hit = place === 'youtube' ? hits.find((u) => u.includes('//music.')) ?? hits[0] : hits[0];
    if (hit) found[place] = hit;
  }
  return found;
}

// ---- What is kept ----

// Only an empty place is ever filled; what was put there by hand stays. (A link to one song gives way to its album.)
export function fillIn(links: Links, found: Links): Links {
  const all = { ...links };
  for (const place of PLACES) if (found[place] && (!all[place] || (place === 'spotify' && spotifySong(all.spotify)))) all[place] = found[place];
  return all;
}
export const missing = (r: Pick<Release, 'links'>) => PLACES.filter((p) => !r.links[p] || (p === 'spotify' && spotifySong(r.links.spotify)));
// The store's own search, for a person to open.
export function searchAt(place: Place, r: { artist?: string; title?: string }) {
  const words = encodeURIComponent(`${r.artist ?? ''} ${baseTitle(r.title ?? '')}`.trim());
  return { bandcamp: `https://bandcamp.com/search?item_type=a&q=${words}`, spotify: `https://open.spotify.com/search/${words}/albums`, apple: `https://music.apple.com/us/search?term=${words}`, youtube: `https://music.youtube.com/search?q=${words}` }[place];
}
