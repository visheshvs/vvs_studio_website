// Server only. The Listening Log's one file (lib/listeningLog.ts), and what a pasted link says about a
// release. Nothing is uploaded: the file is part of the project, and goes live at the next push.
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { appleId, clean, cleanTops, COPY_NAME, copiesToRemove, copyName, difference, EMPTY, fromApple, fromBandcamp, fromBandcampAddress, fromSpotify, holds, matchWords, placeOf, repeatOf, sameName, spotifyId, tooMuchLost, withoutRelease, withRelease, type Difference, type Found, type Log, type Match, type Release } from './listeningLog.ts';
import { fillIn } from './findLinks.ts';
import { findLinks } from './findLinksStore.ts';

// Where the log is, and where its safety copies go. Both can be set to another place (HEARD_LOG_FILE,
// HEARD_COPIES), which the tests do, so that they never touch the real ones.
const fileOf = () => process.env.HEARD_LOG_FILE || path.join(process.cwd(), 'content', 'listening-log.json');
const copiesOf = () => process.env.HEARD_COPIES || path.join(process.cwd(), 'listening-log-backups');
const missing = (error: unknown) => (error as NodeJS.ErrnoException).code === 'ENOENT';

export async function readLog(): Promise<Log> {
  try { return { ...EMPTY, ...JSON.parse(await fs.readFile(fileOf(), 'utf8')) }; } catch (error) {
    if (missing(error)) return EMPTY;
    throw error;
  }
}
// One change at a time: two saves pressed together each start from what the other has written.
let last: Promise<unknown> = Promise.resolve();
const inTurn = <T>(work: () => Promise<T>): Promise<T> => { const mine = last.then(work, work); last = mine.catch(() => {}); return mine; };

// ---- Writing, with a safety copy first ----

// Said when a save would make the log much smaller at once (tooMuchLost), so that a fault cannot empty it.
export class TooSmall extends Error {}
// Said when the safety copy could not be made. Nothing is written then.
export class NoCopy extends Error {
  constructor(why: unknown) { super(`A safety copy of the log could not be made first, so nothing was changed (${why instanceof Error ? why.message : 'the reason is not known'})`); }
}
// The file as it stands, copied to the folder of safety copies under the moment's name. The copy is
// read back, to be sure that it is whole.
async function copyFirst(text: string): Promise<void> {
  try {
    const folder = copiesOf();
    await fs.mkdir(folder, { recursive: true });
    for (let tries = 0; ; tries++) {
      const to = path.join(folder, copyName(new Date()));
      try { await fs.writeFile(to, text, { flag: 'wx' }); } catch (error) {
        // (A copy with this very name: one was made in the same thousandth of a second. The next one is free.)
        if ((error as NodeJS.ErrnoException).code === 'EEXIST' && tries < 20) { await new Promise((done) => setTimeout(done, 2)); continue; }
        throw error;
      }
      if (await fs.readFile(to, 'utf8') !== text) throw new Error('the copy did not come out the same as the log');
      return;
    }
  } catch (error) { throw new NoCopy(error); }
}
// Old copies are thinned out (copiesToRemove). A copy that cannot be removed is left: tidying never stops a save.
async function thin(): Promise<void> {
  try {
    const folder = copiesOf();
    for (const name of copiesToRemove(await fs.readdir(folder), new Date())) if (COPY_NAME.test(name)) await fs.rm(path.join(folder, name), { force: true });
  } catch { /* the folder stays as it is */ }
}
// The only place the log is written. In order: nothing is done when the file says this already; a
// save that would lose much is refused unless `smaller` says that it is meant; the file as it stands
// is copied, and the save is given up if that fails; then the new file is written beside the old one
// and put in its place in one step, so that a fault halfway never leaves half a file.
async function keep(text: string, log: Log, smaller = false): Promise<Log> {
  const file = fileOf();
  let before: string | null = null;
  try { before = await fs.readFile(file, 'utf8'); } catch (error) { if (!missing(error)) throw error; }
  if (before === text) return log;
  if (before !== null) {
    let was: Log | null = null;
    try { was = { ...EMPTY, ...JSON.parse(before) }; } catch { /* a file that cannot be read has nothing to compare with: it is copied and replaced */ }
    const why = was && !smaller ? tooMuchLost(was, log) : null;
    if (why) throw new TooSmall(`${why}, so it was stopped. The log is as it was`);
    await copyFirst(before);
  }
  const beside = `${file}.saving`;
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(beside, text);
  await fs.rename(beside, file);
  await thin();
  return log;
}
const write = (log: Log, smaller = false) => keep(JSON.stringify(log, null, 2) + '\n', log, smaller);

// Said when a release is in the log already, so that nothing is kept twice by accident.
export class AlreadyThere extends Error {
  constructor(match: Match) { super(matchWords(match)); }
}
// What a save may be told: `twice` that a release which is in the log already is added again on
// purpose, `smaller` that a save which takes much out of the log is meant.
export type Meant = { twice?: boolean; smaller?: boolean };
const added = (log: Log, input: Partial<Release>, meant: Meant) => {
  const repeat = meant.twice ? null : repeatOf(input, log.releases);
  if (repeat) throw new AlreadyThere(repeat);
  return withRelease(log, clean(input, log.releases.map((r) => r.id)));
};
export const saveRelease = (input: Partial<Release>, meant: Meant = {}) => inTurn(async () => write(added(await readLog(), input, meant), meant.smaller));
// Several changes at once, in one write: either all of them are kept or none.
export const saveAll = (releases: Partial<Release>[], tops?: unknown, meant: Meant = {}) => inTurn(async () => {
  let log = await readLog();
  for (const input of releases) log = added(log, input, meant);
  return write(tops ? { ...log, tops: cleanTops(tops, log.releases) } : log, meant.smaller);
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

// ---- The safety copies, for the Designer ----

export type Copy = { name: string; releases: number | null; rated: number | null; same: boolean };
// Every copy, the newest first, with how much each holds. `same` marks one that says what the log says now.
export async function listCopies(): Promise<Copy[]> {
  const folder = copiesOf();
  let names: string[] = [];
  try { names = await fs.readdir(folder); } catch (error) { if (!missing(error)) throw error; }
  const now = await fs.readFile(fileOf(), 'utf8').catch(() => null);
  return Promise.all(names.filter((n) => COPY_NAME.test(n)).sort().reverse().map(async (name) => {
    try {
      const text = await fs.readFile(path.join(folder, name), 'utf8');
      return { name, ...holds({ ...EMPTY, ...JSON.parse(text) }), same: text === now };
    } catch { return { name, releases: null, rated: null, same: false }; }
  }));
}
// Puts a copy back as the log, exactly as it was written. The log as it stands is copied first, like
// before any other save, so putting a copy back can itself be undone.
export const restoreCopy = (name: string, meant: Meant = {}) => inTurn(async (): Promise<{ log: Log; changed: Difference }> => {
  // (Only a copy's own name is taken: nothing outside the folder can be asked for.)
  if (!COPY_NAME.test(name)) throw new Error('That is not a safety copy');
  let text: string, log: Log;
  try {
    text = await fs.readFile(path.join(copiesOf(), name), 'utf8');
    const read = JSON.parse(text);
    if (!Array.isArray(read?.releases)) throw new Error('no releases');
    log = { ...EMPTY, ...read };
  } catch { throw new Error('That safety copy cannot be read, so nothing was changed'); }
  const before = await readLog().catch(() => EMPTY);
  await keep(text, log, meant.smaller);
  return { log, changed: difference(before, log) };
});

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
