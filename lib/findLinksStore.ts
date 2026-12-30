// Server only. Asks Spotify's public pages and MusicBrainz where else a release is (lib/findLinks.ts).
// MusicBrainz allows one question a second, so they are spaced out.
import { aboutAlbum, albumOfSong, fillIn, likely, linksOf, missing, question, sameTitle, spotifySong, type Group, type Issue, type Links, type OnSpotify } from './findLinks.ts';
import type { Release } from './listeningLog.ts';

const page = async (url: string) => {
  const answer = await fetch(url, { signal: AbortSignal.timeout(12000) });
  if (!answer.ok) throw new Error(`Spotify answered ${answer.status}`);
  return answer.text();
};
// The release that a song is on, from the song's own page.
export async function spotifyAlbum(song: string): Promise<(OnSpotify & { url: string }) | null> {
  if (!/^[A-Za-z0-9]+$/.test(song)) return null;
  const url = albumOfSong(await page(`https://open.spotify.com/track/${song}`)), about = url && aboutAlbum(await page(url));
  return url && about ? { ...about, url } : null;
}

let next = 0;
async function musicBrainz<T>(path: string): Promise<T> {
  for (let go = 0; ; go++) {
    const now = Date.now(), at = Math.max(now, next);
    next = at + 1100;
    if (at > now) await new Promise((done) => setTimeout(done, at - now));
    const answer = await fetch(`https://musicbrainz.org/ws/2/${path}&fmt=json`, { signal: AbortSignal.timeout(20000), headers: { 'user-agent': 'heard-listening-log/1.0' } });
    if (answer.ok) return answer.json();
    if (answer.status !== 503 || go >= 14) throw new Error(answer.status === 503 ? 'MusicBrainz is busy. Try again in a minute' : `MusicBrainz answered ${answer.status}`);
    // Busy: programs share one allowance there, which comes back within seconds. It says how long to wait.
    next = Math.max(next, Date.now() + 1000 * (Number(answer.headers.get('retry-after')) || 1) + 100);
  }
}

// What was found, and whether both sources answered: a busy one leaves the release to be looked for again.
export async function findLinks(r: Pick<Release, 'artist' | 'title' | 'kind' | 'year' | 'links'>): Promise<{ links: Links; busy?: string }> {
  let found: Links = {}, edition: Links = {}, busy: string | undefined;
  const failed = (error: unknown) => { busy = error instanceof Error ? error.message : 'A source did not answer'; return null; };
  const song = spotifySong(r.links.spotify);
  if (song) {
    const album = await spotifyAlbum(song).catch(failed);
    // (The playlist's song may be from another edition: that one is only used when nothing else is found.)
    if (album?.title === r.title) found = { spotify: album.url }; else if (album && sameTitle(album.title, r.title)) edition = { spotify: album.url };
  }
  const known = { ...r, links: fillIn(r.links, found) };
  if (missing(known).length) try {
    const { 'release-groups': groups = [] } = await musicBrainz<{ 'release-groups'?: Group[] }>(`release-group?limit=10&query=${encodeURIComponent(question(r))}`);
    for (const g of likely(r, groups).slice(0, 2)) {
      const { releases = [] } = await musicBrainz<{ releases?: Issue[] }>(`release?release-group=${g.id}&inc=url-rels&limit=100`);
      const links = linksOf(known, g, releases);
      if (links) { found = { ...links, ...found }; break; }
    }
  } catch (error) { failed(error); }
  return { links: { ...edition, ...found }, ...(busy ? { busy } : {}) };
}
