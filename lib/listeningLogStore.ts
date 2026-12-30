// Server only. The Listening Log's one file (lib/listeningLog.ts), and what a pasted link says about a
// release. Nothing is uploaded: the file is part of the project, and goes live at the next push.
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { appleId, clean, cleanTops, EMPTY, fromApple, fromBandcamp, fromBandcampAddress, fromSpotify, placeOf, sameName, spotifyId, withoutRelease, withRelease, type Found, type Log, type Release } from './listeningLog.ts';
import { fillIn } from './findLinks.ts';
import { findLinks } from './findLinksStore.ts';
import { alreadyThere } from './sameRelease.ts';

const FILE = path.join(process.cwd(), 'content', 'listening-log.json');

export async function readLog(): Promise<Log> {
  try { return { ...EMPTY, ...JSON.parse(await fs.readFile(FILE, 'utf8')) }; } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return EMPTY;
    throw error;
  }
}
// One change at a time: two saves pressed together each start from what the other has written.
let last: Promise<unknown> = Promise.resolve();
const inTurn = <T>(work: () => Promise<T>): Promise<T> => { const mine = last.then(work, work); last = mine.catch(() => {}); return mine; };
const write = async (log: Log) => { await fs.writeFile(FILE, JSON.stringify(log, null, 2) + '\n'); return log; };

// Said when a release is in the log already, so that nothing is ever kept twice.
export class AlreadyThere extends Error {
  constructor(there: Release) { super(`${there.title} by ${there.artist} is in Heard already`); }
}
export const saveRelease = (input: Partial<Release>) => inTurn(async () => {
  const log = await readLog(), there = alreadyThere(input, log.releases);
  if (there) throw new AlreadyThere(there);
  return write(withRelease(log, clean(input, log.releases.map((r) => r.id))));
});
// Several changes at once, in one write: either all of them are kept or none.
export const saveAll = (releases: Partial<Release>[], tops?: unknown) => inTurn(async () => {
  let log = await readLog();
  for (const input of releases) {
    const there = alreadyThere(input, log.releases);
    if (there) throw new AlreadyThere(there);
    log = withRelease(log, clean(input, log.releases.map((r) => r.id)));
  }
  return write(tops ? { ...log, tops: cleanTops(tops, log.releases) } : log);
});
// Looks for the other places a release can be heard, and keeps what is found. The release is read again
// before it is written, since the looking takes a few seconds.
export async function addLinks(id: string, today: string): Promise<Release> {
  const asked = (await readLog()).releases.find((r) => r.id === id);
  if (!asked) throw new Error('That release is not in Heard');
  const { links, busy } = await findLinks(asked);
  return inTurn(async () => {
    const log = await readLog(), now = log.releases.find((r) => r.id === id);
    if (!now) throw new Error('That release is not in Heard any more');
    const next = clean({ ...now, links: fillIn(now.links, links), ...(busy ? {} : { looked: today }) }, []);
    await write(withRelease(log, next));
    return next;
  });
}
export const dropRelease = (id: string) => inTurn(async () => write(withoutRelease(await readLog(), id)));

// ---- A pasted link ----

const ask = async (url: string) => {
  const answer = await fetch(url, { signal: AbortSignal.timeout(12000), headers: { 'user-agent': 'Mozilla/5.0 (Macintosh) listening-log', accept: 'text/html,application/json' } });
  if (!answer.ok) throw new Error(`That page answered ${answer.status}`);
  return answer;
};
const filled = (found: Found): Found => Object.fromEntries(Object.entries(found).filter(([, v]) => v !== undefined && v !== '')) as Found;

// The same release in Apple's public catalogue, when artist and title match exactly: it knows the
// year, the kind and the genre that Spotify's page leaves out.
async function appleMatch(artist: string, title: string): Promise<Found | null> {
  try {
    const found = await (await ask(`https://itunes.apple.com/search?entity=album&limit=10&term=${encodeURIComponent(`${artist} ${title}`)}`)).json();
    const match = (found.results ?? []).map(fromApple).find((a: Found) => sameName(a.artist, artist) && sameName(a.title, title));
    return match ? filled(match) : null;
  } catch { return null; }
}

export async function lookUp(url: string): Promise<Found> {
  const place = placeOf(url);
  if (place === 'apple') {
    const id = appleId(url);
    if (!id) throw new Error('That Apple Music link has no album number in it');
    const album = (await (await ask(`https://itunes.apple.com/lookup?id=${id}&entity=album`)).json()).results?.find((r: { collectionName?: string }) => r.collectionName);
    if (!album) throw new Error('Apple Music does not know that album');
    const day = String(album.releaseDate ?? '').slice(0, 10);
    return filled({ ...fromApple(album), ...(Date.parse(day) > Date.now() ? { note: `This is not out until ${day}. Until then, log the single you heard from it.` } : {}) });
  }
  if (place !== 'spotify' && place !== 'bandcamp') throw new Error('Paste an album link from Spotify, Apple Music or Bandcamp');
  let own: Found;
  if (place === 'spotify') {
    const id = spotifyId(url);
    if (!id) throw new Error('That Spotify link is not an album, EP or single');
    own = filled(fromSpotify(await (await ask(`https://open.spotify.com/embed/album/${id}`)).text(), url));
  } else {
    own = filled(fromBandcamp(await ask(url).then((page) => page.text(), () => ''), url));
    // Bandcamp turns this server away with a robot check, which is left alone: the address still
    // names the artist and the release, and Apple's catalogue may know the rest.
    if (!own.title) {
      const named = filled(fromBandcampAddress(url)), apple = named.artist && named.title ? await appleMatch(named.artist, named.title) : null;
      return apple
        ? { ...named, ...apple, links: { ...apple.links, ...named.links }, note: 'Bandcamp would not show its page, so the details and the cover come from Apple Music. Check them.' }
        : { ...named, note: 'Bandcamp would not show its page. The names come from the link itself: check them, and add the year and the cover address by hand.' };
    }
  }
  if (!own.artist || !own.title) return own;
  const apple = await appleMatch(own.artist, own.title);
  // (The pasted link's own cover and words win; Apple only fills what is missing.)
  return apple ? { ...apple, ...own, links: { ...apple.links, ...own.links } } : own;
}

// A cover, fetched for the Designer so that it can read colours from it. Only from the three stores.
const COVER_HOSTS = /(^|\.)(mzstatic\.com|scdn\.co|spotifycdn\.com|bcbits\.com)$/;
export async function fetchCover(url: string): Promise<Response> {
  let host = '';
  try { const u = new URL(url); if (u.protocol === 'https:') host = u.hostname; } catch { /* refused below */ }
  if (!COVER_HOSTS.test(host)) throw new Error('Colours can only be read from a Spotify, Apple Music or Bandcamp cover');
  const answer = await ask(url), type = answer.headers.get('content-type') ?? '';
  if (!type.startsWith('image/')) throw new Error('That address is not a picture');
  return new Response(await answer.arrayBuffer(), { headers: { 'content-type': type, 'cache-control': 'no-store' } });
}
