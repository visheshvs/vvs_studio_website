// Bringing a playlist into Heard: the releases behind a playlist's songs. Pure rules only; the
// questions to Apple's catalogue are asked in lib/playlistImportStore.ts.
// The playlist comes as a CSV file from Exportify, one line a song. The rules, as Vishesh set them:
//   - a song may have several artists, and it is filed under the first one;
//   - when a release exists in a regular edition and another (deluxe, expanded, ...), the regular one is taken;
//   - a song that came out as a single is filed under its album or EP when one holds it, and stays
//     a single otherwise. An album that is not out yet does not count: the song stays a single, and
//     the album is kept beside it until its day comes. A remix or a live take is only filed under a
//     release that holds that very version.
import { GENRES, largeCover, type Coming, type Kind, type Release } from './listeningLog.ts';
import { baseTitle } from './sameRelease.ts';

export type Song = { title: string; album: string; artists: string[]; date: string; added: string; genres: string; id: string };

// ---- The CSV file ----

function rowsOf(text: string): string[][] { // quoted fields, doubled quotes, line breaks inside quotes
  const rows: string[][] = []; let row: string[] = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') quoted = false; else cell += c; }
    else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (c !== '\r') cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}
export function songsOf(csv: string): Song[] {
  const rows = rowsOf(csv), head = (rows.shift() ?? []).map((h) => h.replace(/^\uFEFF/, '').trim());
  const at = (name: string) => head.indexOf(name), need = ['Track Name', 'Album Name', 'Artist Name(s)'];
  const missing = need.filter((n) => at(n) < 0);
  if (missing.length) throw new Error(`This file is not a playlist from Exportify: it has no column called ${missing.join(' or ')}`);
  const get = (row: string[], name: string) => (at(name) < 0 ? '' : (row[at(name)] ?? '').trim());
  return rows.filter((r) => r.length > 1).map((r) => ({
    title: get(r, 'Track Name'), album: get(r, 'Album Name'), artists: get(r, 'Artist Name(s)').split(';').map((a) => a.trim()).filter(Boolean),
    date: get(r, 'Release Date'), added: get(r, 'Added At').slice(0, 10), genres: get(r, 'Genres'), id: get(r, 'Track URI').split(':').pop() ?? '',
  })).filter((s) => s.title && s.album && s.artists.length);
}

// ---- Names ----

// A name with nothing but its letters and numbers, to compare two spellings of it.
export const flat = (text: string | undefined) => (text ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '');
const MARK = /\s+-\s+(Single|EP)$/i;
export const isEdition = (title: string) => baseTitle(title) !== title.replace(MARK, '').trim();
// A song's name without its guests, but with what makes it a version of its own (remix, live, ...).
export const songKey = (title: string) => flat(title.replace(/\s*[([][^)\]]*\b(feat\.?|featuring|with|ft\.?)\s[^)\]]*[)\]]/gi, ''));
const sameArtist = (theirs: string | undefined, ours: string) => { const a = flat(theirs), b = flat(ours); return Boolean(a && b) && (a === b || a.includes(b)); };

// ---- Songs into groups: one for each first artist and release, whatever its edition ----

export type Group = { artist: string; title: string; date: string; songs: Song[] };
export function groupsOf(songs: Song[]): Group[] {
  const groups = new Map<string, Group>();
  for (const s of songs) {
    // (A name written without letters or numbers is compared as it is.)
    const key = `${flat(s.artists[0]) || s.artists[0]}|${flat(baseTitle(s.album)) || s.album}`;
    if (!groups.has(key)) groups.set(key, { artist: s.artists[0], title: baseTitle(s.album), date: s.date, songs: [] });
    groups.get(key)!.songs.push(s);
  }
  return [...groups.values()];
}
export type Asked = { artist: string; groups: Group[] };
export function byArtist(groups: Group[]): Asked[] {
  const artists = new Map<string, Asked>();
  for (const g of groups) { const key = flat(g.artist) || g.artist; if (!artists.has(key)) artists.set(key, { artist: g.artist, groups: [] }); artists.get(key)!.groups.push(g); }
  return [...artists.values()];
}

// ---- Apple's catalogue ----

export type Coll = { collectionId: number; collectionName: string; artistName?: string; releaseDate?: string; trackCount?: number; primaryGenreName?: string; artworkUrl100?: string; collectionViewUrl?: string };
export type Track = { collectionId: number; trackName: string };
export const kindOfColl = (c: Coll): Kind => { const mark = c.collectionName.match(MARK)?.[1].toLowerCase(), n = c.trackCount ?? 0; return mark === 'ep' ? 'ep' : mark === 'single' || n <= 3 ? 'single' : n <= 6 ? 'ep' : 'album'; };
const apart = (a: string | undefined, b: string) => Math.abs(Date.parse(a ?? '') - Date.parse(b)) || 0;
// Of several: the regular edition before any other, then the one that came out nearest the song.
const best = (list: Coll[], date: string) => [...list].sort((a, b) => Number(isEdition(a.collectionName)) - Number(isEdition(b.collectionName)) || apart(a.releaseDate, date) - apart(b.releaseDate, date))[0] as Coll | undefined;

// The release a group names, among everything its artist has out.
export function named(g: Group, colls: Coll[]) {
  const same = colls.filter((c) => flat(baseTitle(c.collectionName)) === flat(g.title)), songs = new Set(g.songs.map((s) => songKey(s.title))).size;
  // (An album and the single of its title song share a name: the one with room for the group's songs is meant.)
  const roomy = same.filter((c) => (c.trackCount ?? 0) >= songs);
  return best(roomy.length ? roomy : same, g.date) ?? null;
}
// A lone song whose release is named after it in other words ("DANCE... (Edit)" for "DANCE... - Edit").
export const bySong = (g: Group, colls: Coll[]) => (g.songs.length === 1
  ? best(colls.filter((c) => flat(baseTitle(c.collectionName)) === songKey(g.songs[0].title) && sameArtist(c.artistName, g.artist)), g.date) ?? null : null);
// The albums and EPs of the artist that might hold a song: the eight that came out nearest to it.
export const mightHold = (g: Group, colls: Coll[]) => colls.filter((c) => kindOfColl(c) !== 'single' && sameArtist(c.artistName, g.artist))
  .sort((a, b) => apart(a.releaseDate, g.date) - apart(b.releaseDate, g.date)).slice(0, 8);
// The album or EP that holds every song of a group, in that very version.
export function holder(g: Group, wide: Coll[], tracks: Track[]) {
  const holds = wide.filter((c) => g.songs.every((s) => tracks.some((t) => t.collectionId === c.collectionId && songKey(t.trackName) === songKey(s.title))));
  return best(holds, g.date) ?? null;
}
export const isOut = (c: Coll, today: string) => (c.releaseDate ?? '').slice(0, 10) <= today;
// The regular edition of a release, when the artist has one out.
export const regularOf = (c: Coll, colls: Coll[]) => (isEdition(c.collectionName)
  ? best(colls.filter((o) => !isEdition(o.collectionName) && (kindOfColl(o) !== 'single' || kindOfColl(c) === 'single') && flat(o.collectionName.replace(MARK, '')) === flat(baseTitle(c.collectionName))), c.releaseDate ?? '') ?? c : c);

// ---- What is shown for a yes or a no ----

export type Piece = { key: string; artist: string; title: string; kind: Kind; year: number; cover?: string; links: Release['links']; appleGenre?: string; songs: Song[]; notes: string[]; unsure?: boolean; coming?: Coming };
// A song of the group that is on this very release leads to its page on Spotify (lib/findLinks.ts).
const songLink = (g: Group, title: string) => {
  const on = g.songs.filter((s) => s.id && flat(baseTitle(s.album)) === flat(baseTitle(title))), song = on.find((s) => flat(s.album) === flat(title)) ?? on[0];
  return song ? { spotify: `https://open.spotify.com/track/${song.id}` } : {};
};
export const comingOf = (c: Coll): Coming => ({ title: c.collectionName.replace(MARK, '').trim(), date: (c.releaseDate ?? '').slice(0, 10), link: (c.collectionViewUrl ?? '').split('?')[0] });
export function fromColl(c: Coll, g: Group, note?: string): Piece {
  const title = c.collectionName.replace(MARK, '').trim();
  return {
    key: `apple:${c.collectionId}`, artist: g.artist, title, kind: kindOfColl(c), year: Number((c.releaseDate ?? g.date).slice(0, 4)) || 0,
    cover: c.artworkUrl100 && largeCover(c.artworkUrl100), links: { ...(c.collectionViewUrl ? { apple: c.collectionViewUrl.split('?')[0] } : {}), ...songLink(g, title) },
    appleGenre: c.primaryGenreName, songs: g.songs, notes: [...(note ? [note] : []), ...(isEdition(title) ? ['Only this edition was found'] : [])],
  };
}
// A release Apple does not know: what the playlist itself says, to be checked by hand.
export function fromPlaylist(g: Group, cover?: string, spotify?: { url: string; title: string; kind?: Kind } | null): Piece {
  const one = g.songs.length === 1 && songKey(g.songs[0].title).startsWith(flat(g.title)), id = g.songs[0].id;
  return {
    key: `playlist:${flat(g.artist) || g.artist}|${flat(g.title) || g.title}`, artist: g.artist, title: g.title, kind: spotify?.kind ?? (one ? 'single' : 'album'), year: Number(g.date.slice(0, 4)) || 0,
    ...(cover ? { cover } : {}), links: id ? { spotify: spotify?.url ?? `https://open.spotify.com/track/${id}` } : {}, songs: g.songs,
    notes: ['Not found in Apple Music: check the kind' + (cover ? '' : ' and add a cover')], unsure: true,
  };
}
// Pieces of the same release become one.
export function joined(pieces: Piece[]): Piece[] {
  const all = new Map<string, Piece>();
  for (const p of pieces) {
    const had = all.get(p.key);
    all.set(p.key, had ? { ...had, songs: [...had.songs, ...p.songs.filter((s) => !had.songs.some((o) => o.id === s.id && o.title === s.title))], notes: [...new Set([...had.notes, ...p.notes])] } : p);
  }
  return [...all.values()];
}

const ALSO: [RegExp, string][] = [[/\balt(ernative)?\b/, 'Alt'], [/pop\b/, 'Pop'], [/\b(rap|hip hop|hip-hop|trap|drill)\b/, 'Hip-hop'], [/\b(edm|idm|electro\w*|bass|garage|drum and bass|dnb|jungle|breakbeat|dubstep|dance|downtempo)\b/, 'Electronic'],
  [/\b(soul|r&b|rnb)\b/, 'R&B and Soul'], [/\b(reggae|dub|dancehall)\b/, 'Dub and Reggae'], [/\b(singer-songwriter|singer\/songwriter|americana)\b/, 'Folk'], [/\b(punk|metal|shoegaze|grunge|emo)\b/, 'Rock'],
  [/\b(afrobeat|afrobeats|latin|bossa nova|mpb|world)\b/, 'World'], [/\b(experimental|avant-garde|noise)\b/, 'Experimental'], [/\b(orchestral|classical|neoclassical)\b/, 'Classical']];
// Vishesh's own genres in a store's words for them ("alt country, indie folk").
export function ownGenres(words: string | undefined): string[] {
  const text = (words ?? '').toLowerCase(), hits = new Set<string>();
  for (const g of GENRES) if (g !== 'Others' && new RegExp(`(^|[^a-z])${g.toLowerCase().replace(/[-&]/g, '.')}([^a-z]|$)`).test(text)) hits.add(g);
  for (const [like, g] of ALSO) if (like.test(text)) hits.add(g);
  return [...hits];
}

// The release as it would go into Heard: not rated, dated the day its last song joined the playlist.
export function toRelease(p: Piece, today: string): Partial<Release> {
  const every = p.songs.map((s) => s.artists);
  const others = [...new Set(every.flat())].filter((a) => flat(a) !== flat(p.artist) && every.every((names) => names.some((n) => flat(n) === flat(a))));
  const tally = new Map<string, number>();
  for (const s of p.songs) for (const g of ownGenres(s.genres)) tally.set(g, (tally.get(g) ?? 0) + 1);
  let genres = [...tally].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([g]) => g);
  if (!genres.length) genres = ownGenres(p.appleGenre).slice(0, 1);
  return {
    artist: p.artist, ...(others.length ? { others } : {}), title: p.title, kind: p.kind, year: p.year, genres: genres.length ? genres : ['Others'],
    ...(p.unsure ? { check: 'Not found in Apple Music. Check its names, kind, year and genres' } : {}), ...(p.coming ? { coming: p.coming } : {}),
    rating: null, rated: p.songs.map((s) => s.added).filter(Boolean).sort().pop() || today, ...(p.cover ? { cover: p.cover } : {}), links: p.links,
  };
}
