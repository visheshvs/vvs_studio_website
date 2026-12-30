// Server only. The questions behind "Bring in a playlist" (lib/playlistImport.ts): what one artist has
// out, asked of Apple's public catalogue, and a cover from Spotify for what Apple does not know.
// Apple's search leaves out recent releases, so an artist is found by name and then asked for
// everything they have out. Apple allows about twenty questions a minute, so they are spaced out.
import { spotifyAlbum } from './findLinksStore.ts';
import { bySong, comingOf, flat, fromColl, fromPlaylist, holder, isOut, kindOfColl, mightHold, named, regularOf, type Asked, type Coll, type Group, type Piece, type Track } from './playlistImport.ts';

const GAP = 3100;
let next = 0;
async function apple<T>(path: string): Promise<T[]> {
  const now = Date.now(), at = Math.max(now, next);
  next = at + GAP;
  if (at > now) await new Promise((done) => setTimeout(done, at - now));
  const answer = await fetch(`https://itunes.apple.com/${path}`, { signal: AbortSignal.timeout(20000) });
  if (answer.status === 403 || answer.status === 429) throw new Error('Apple Music asks for a pause. Wait a minute, then carry on');
  if (!answer.ok) throw new Error(`Apple Music answered ${answer.status}`);
  return (await answer.json()).results ?? [];
}

async function spotifyCover(songId: string): Promise<string | undefined> {
  if (!/^[A-Za-z0-9]+$/.test(songId)) return undefined;
  try {
    const answer = await fetch(`https://open.spotify.com/oembed?url=${encodeURIComponent(`https://open.spotify.com/track/${songId}`)}`, { signal: AbortSignal.timeout(12000) });
    const cover = answer.ok ? (await answer.json()).thumbnail_url : undefined;
    return typeof cover === 'string' && cover.startsWith('https://') ? cover : undefined;
  } catch { return undefined; }
}

function checked(input: unknown): Asked {
  const asked = input as Asked, text = (t: unknown, most: number) => typeof t === 'string' && t.length > 0 && t.length <= most;
  const fine = asked && text(asked.artist, 1000) && Array.isArray(asked.groups) && asked.groups.length > 0 && asked.groups.length <= 80
    && asked.groups.every((g) => g && text(g.title, 2000) && typeof g.date === 'string' && Array.isArray(g.songs) && g.songs.length > 0 && g.songs.length <= 300
      && g.songs.every((s) => s && text(s.title, 2000) && Array.isArray(s.artists) && typeof s.id === 'string'));
  if (!fine) throw new Error('That is not an artist and their songs');
  return { artist: asked.artist, groups: asked.groups.map((g) => ({ ...g, artist: asked.artist })) };
}

// Every release behind one artist's songs in the playlist.
export async function matchArtist(input: unknown): Promise<Piece[]> {
  const { artist, groups } = checked(input);
  const unknown = async (g: Group) => { const id = g.songs[0].id; return fromPlaylist(g, ...await Promise.all([spotifyCover(id), spotifyAlbum(id).catch(() => null)])); };
  // A name with no letters or numbers in it cannot be asked of Apple: the playlist's own words are kept.
  if (!flat(artist)) return Promise.all(groups.map(unknown));
  const today = new Date().toISOString().slice(0, 10);
  type Artist = { artistId: number; artistName: string };
  // Several artists can share a name: the first whose releases include one that the playlist names.
  const ids = (await apple<Artist>(`search?media=music&entity=musicArtist&limit=8&term=${encodeURIComponent(artist)}`)).filter((a) => flat(a.artistName) === flat(artist)).map((a) => a.artistId).slice(0, 3);
  let colls: Coll[] = [], picks: (Coll | null)[] = groups.map(() => null);
  for (const id of ids) {
    const out = (await apple<Coll & { wrapperType?: string }>(`lookup?id=${id}&entity=album&limit=200`)).filter((r) => r.wrapperType === 'collection' && r.collectionName);
    const found = groups.map((g) => named(g, out.filter((c) => isOut(c, today))));
    if (!colls.length || found.some(Boolean)) { colls = out; picks = found; }
    if (found.some(Boolean)) break;
  }
  // A single, or a release not found by its name: is there an album or an EP that holds its songs?
  const open = groups.map((g, i) => (!picks[i] || kindOfColl(picks[i]!) === 'single' ? mightHold(g, colls) : []));
  const ask = [...new Set(open.flatMap((wide) => wide.slice(0, 4)).concat(open.flat()).map((c) => c.collectionId))].slice(0, 8);
  const tracks = ask.length ? (await apple<Track & { wrapperType?: string }>(`lookup?id=${ask.join(',')}&entity=song&limit=200`)).filter((r) => r.wrapperType === 'track' && r.trackName) : [];
  return Promise.all(groups.map(async (g: Group, i) => {
    const pick = picks[i], wide = open[i].filter((c) => ask.includes(c.collectionId));
    const held = holder(g, wide.filter((c) => isOut(c, today)), tracks), later = held ? null : holder(g, wide.filter((c) => !isOut(c, today)), tracks);
    const taken = held ?? pick ?? bySong(g, colls.filter((c) => isOut(c, today)));
    if (!taken) return { ...await unknown(g), ...(later ? { coming: comingOf(later) } : {}) };
    const regular = regularOf(taken, colls.filter((c) => isOut(c, today)));
    const notes = [held && pick && 'A single, filed under its album or EP', held && !pick && 'Found by its song', regular !== taken && 'The regular edition was taken', later && `Its album, ${comingOf(later).title}, comes out on ${comingOf(later).date}`].filter(Boolean).join('. ');
    return { ...fromColl(regular, g, notes || undefined), ...(later ? { coming: comingOf(later) } : {}) };
  }));
}
