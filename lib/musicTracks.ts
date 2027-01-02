// The studio's music: records for the turntable (the Now Playing page) and Vishesh's DJ sets. Plain
// data, no page code, so `npm test` can check it. lib/musicStore.ts keeps and publishes the files.
export type Track = {
  file: string; title: string; note: string; size: number;
  artist?: string; album?: string; number?: number;  // read from the file where it says so (lib/id3.ts)
  link?: string;   // where the music lives: its page on Bandcamp and the like
  art?: string;    // the artwork's file, beside the music
  set?: boolean;   // one of Vishesh's DJ sets: it is on the DJ Sets page too
  hidden?: boolean;      // kept on this Mac only: the site neither shows nor plays it, and it is not uploaded
  loudness?: number;     // how loud it is, in LUFS, measured on the Designer's music page (lib/loudness.ts)
  down?: number;         // how many dB quieter it is played, so that all records sound about as loud (levelled)
  tracklist?: Line[];    // what is played when in a DJ set
};
// One line of a set's tracklist: the second it starts at, and what it is.
export type Line = { at: number; title: string; artist?: string };
// With its addresses, ready to play.
export type Playable = Track & { src: string; artSrc?: string };

// The record that is on the turntable first, played with its makers' permission. Files of this
// album get its page and credit by themselves; until there are any, its name and link are shown.
export const FIRST_RECORD = { title: 'Sketches.23', album: 'Sketches.23', artist: 'Jing Ru & Radhika', link: 'https://jingru.bandcamp.com/album/sketches-23', note: 'Cover art by Nix Cai' };

const same = (a?: string, b?: string) => !!a && !!b && a.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '') === b.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
export const sameAlbum = (a: Pick<Track, 'album'>, b: Pick<Track, 'album'>) => same(a.album, b.album);

// A new record goes to the end, so it never takes the first one's place on the turntable; an album
// stays together, in its own order. What one of its tracks already knows (the link, the artwork),
// the new one gets too. The order can then be changed by hand (inOrder).
export function withTrack(tracks: Track[], added: Track): Track[] {
  const album = tracks.filter((t) => sameAlbum(t, added));
  const known = [...album, ...(sameAlbum(FIRST_RECORD, added) ? [FIRST_RECORD as Partial<Track>] : [])];
  const track = { ...added, link: added.link ?? known.find((t) => t.link)?.link, art: added.art ?? known.find((t) => t.art)?.art, note: added.note || known.find((t) => t.note)?.note || '' };
  if (!album.length) return [...tracks, track];
  const whole = [...album, track].sort((a, b) => (a.number ?? 999) - (b.number ?? 999)), first = tracks.indexOf(album[0]);
  return [...tracks.slice(0, first), ...whole, ...tracks.slice(first).filter((t) => !album.includes(t))];
}

// The list in the order asked for. Anything the order leaves out keeps its place at the end, so a
// record is never lost by it.
export function inOrder(tracks: Track[], files: string[]): Track[] {
  const place = (t: Track) => { const at = files.indexOf(t.file); return at < 0 ? files.length : at; };
  return [...tracks].sort((a, b) => place(a) - place(b));
}

// Whether a frame on the page is another site's player, by its address.
export const isOtherPlayer = (src: string): boolean => /^https:\/\/([\w-]+\.)*(spotify|soundcloud|youtube|youtube-nocookie|vimeo|bandcamp)\.com\//.test(src);

// "Listen on Bandcamp", from the link's address.
export function linkWords(link: string): string {
  const host = (() => { try { return new URL(link).hostname; } catch { return ''; } })();
  const shop = [['bandcamp.com', 'Bandcamp'], ['soundcloud.com', 'SoundCloud'], ['spotify.com', 'Spotify'], ['youtube.com', 'YouTube']].find(([end]) => host === end || host.endsWith('.' + end));
  return shop ? 'Listen on ' + shop[1] : 'More about this music';
}
export const isLink = (link: string) => /^https:\/\/[^\s]+$/.test(link);

// The public bucket's address for them, beside the room's photos and the photobooks.
export const PUBLIC_MUSIC = 'https://media.visheshvs.com/music';
export const LOCAL_MUSIC = '/api/music/files';

// What every browser plays. A WAV is ten times the size, so the Mac makes an M4A of it on the way in.
const TYPES: Record<string, string> = { mp3: 'audio/mpeg', m4a: 'audio/mp4' };
export const MAX_MB = 300; // one upload goes out in a single piece
export const MAX_WAV_MB = 1500; // more than two hours at the quality of a CD
export const extensionOf = (name: string) => name.toLowerCase().split('.').pop() ?? '';
export const audioType = (name: string): string | null => (Object.hasOwn(TYPES, extensionOf(name)) ? TYPES[extensionOf(name)] : null);
export const isWav = (name: string) => extensionOf(name) === 'wav';
export const isArtFile = (name: string) => /^[a-z0-9-]+\.(jpg|png)$/.test(name);
export const isTrackFile = (name: string) => /^[a-z0-9-]+\.(mp3|m4a)$/.test(name);

export function whyNot(name: string, size: number): string | null {
  if (isWav(name)) return size > MAX_WAV_MB * 1024 * 1024 ? `Larger than ${MAX_WAV_MB} MB. Save it as an MP3 first.` : null;
  if (!audioType(name)) return 'Only MP3, M4A and WAV files. In the Music app: File, Convert, Create AAC Version makes an M4A.';
  if (size > MAX_MB * 1024 * 1024) return `Larger than ${MAX_MB} MB. Save it at a lower quality, such as 192 kbps.`;
  return null;
}

// A file that says nothing about itself often does so in its name, as Bandcamp writes it:
// "Artist - Album - 02 Title.wav".
export function fromName(name: string): Pick<Track, 'title' | 'artist' | 'album' | 'number'> {
  const bare = name.replace(/\.[^.]*$/, ''), said = /^(.+?) - (.+) - (\d{1,3}) (.+)$/.exec(bare);
  return said ? { artist: said[1], album: said[2], number: Number(said[3]), title: said[4] } : { title: bare };
}

// A file's address: from its title, with a mark that makes it new each time (the public copy is
// remembered by browsers for a year).
export function trackFile(name: string, mark: string): string {
  const words = name.replace(/\.[^.]*$/, '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
  return `${words ? words + '-' : ''}${mark}.${extensionOf(name)}`;
}

// Which bytes a player asks for ("bytes=100-" and the like), so that it can jump inside a long mix.
export function rangeOf(header: string | null, size: number): [number, number] | null {
  const asked = header?.match(/^bytes=(\d*)-(\d*)$/);
  if (!asked || (!asked[1] && !asked[2])) return null;
  const from = asked[1] ? Number(asked[1]) : Math.max(0, size - Number(asked[2]));
  const to = asked[1] && asked[2] ? Math.min(size - 1, Number(asked[2])) : size - 1;
  return from <= to ? [from, to] : null;
}

// ---- Even loudness. A browser can only turn a recording down, so all are brought to the level
// of the quietest one. None is turned down by more than MAX_DOWN: a recording that is further than
// that below the loudest does not set the level (one faint file would make the whole site faint).
// It plays as it is, and the Designer points it out.
export const MAX_DOWN = 12;
const measuredOnes = (tracks: Track[]) => tracks.filter((t) => typeof t.loudness === 'number');
// The level they are all brought to, from the ones the site plays; null while none is measured.
export function levelOf(tracks: Track[]): number | null {
  const shown = measuredOnes(tracks.filter((t) => !t.hidden)), all = (shown.length ? shown : measuredOnes(tracks)).map((t) => t.loudness!);
  return all.length ? Math.min(...all.filter((l) => l >= Math.max(...all) - MAX_DOWN)) : null;
}
// The list with each record's `down` worked out again. A record that is not measured, or needs no
// turning down, has none.
export function levelled(tracks: Track[]): Track[] {
  const level = levelOf(tracks);
  return tracks.map((t) => {
    const { down: _before, ...rest } = t; // eslint-disable-line @typescript-eslint/no-unused-vars
    const down = level === null || typeof t.loudness !== 'number' ? 0 : Math.round(Math.min(MAX_DOWN, Math.max(0, t.loudness - level)) * 10) / 10;
    return down ? { ...rest, down } : rest;
  });
}
// Much quieter than the rest: the others are not turned down as far as this one.
export const isFarQuieter = (track: Track, tracks: Track[]) => { const level = levelOf(tracks); return level !== null && !track.hidden && typeof track.loudness === 'number' && track.loudness < level - 0.05; };
// What a player's volume is set to for it: 1 is the recording as it is.
export const volumeFor = (down?: number) => (typeof down === 'number' && down > 0 ? 10 ** (-Math.min(down, MAX_DOWN) / 20) : 1);

// ---- A DJ set's tracklist, typed or pasted as lines: "0:00 Artist - Title", "1:02:30 Title".
export const clock = (s: number) => {
  const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, rest = String(Math.floor(s % 60)).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${rest}` : `${m}:${rest}`;
};
// The lines as a list, and what is wrong with them in plain words. A number before the time
// ("3. 12:40"), brackets round it and a dash after it are fine.
export function readTracklist(text: string): { lines: Line[]; problems: string[] } {
  const lines: Line[] = [], problems: string[] = [];
  String(text ?? '').split(/\r?\n/).forEach((written, i) => {
    const line = written.trim(), name = `Line ${i + 1}`;
    if (!line) return;
    const said = /^(?:\d{1,3}[.)]\s+)?[[(]?(?:(\d{1,2}):)?(\d{1,3}):(\d{2})[\])]?(?:\s*[-–—|:]\s+|\s+|$)(.*)$/.exec(line);
    if (!said) return void problems.push(`${name} does not begin with a time, such as 12:40: "${line.slice(0, 60)}"`);
    const [, h, m, s, rest] = said, what = rest.trim();
    if (Number(s) > 59 || (h && Number(m) > 59)) return void problems.push(`${name}: ${h ? h + ':' : ''}${m}:${s} is not a time. Minutes and seconds stop at 59.`);
    if (!what) return void problems.push(`${name} has a time and no title`);
    const at = Number(h ?? 0) * 3600 + Number(m) * 60 + Number(s), before = lines[lines.length - 1];
    if (before && at <= before.at) problems.push(`${name} (${clock(at)}) is not later than the line before it (${clock(before.at)})`);
    const split = /^(.+?)\s+[-–—]\s+(.+)$/.exec(what);
    lines.push(split ? { at, artist: split[1], title: split[2] } : { at, title: what });
  });
  return { lines, problems };
}
// The list as lines again, to be changed in the same box.
export const tracklistText = (lines: Line[] = []) => lines.map((l) => `${clock(l.at)} ${l.artist ? l.artist + ' - ' : ''}${l.title}`).join('\n');
// Which line is playing at a second of the recording: the last one that has begun, or -1 before the first.
export function lineAt(lines: Line[] | undefined, second: number): number {
  let found = -1;
  (lines ?? []).forEach((l, i) => { if (l.at <= second) found = i; });
  return found;
}

// ---- What the site has of them. The list on this Mac, beside the list that was uploaded last.
export const shownOnSite = <T extends Track>(tracks: T[]): T[] => tracks.filter((t) => !t.hidden);
const filesIn = (tracks: Track[]) => new Set(tracks.flatMap((t) => (t.art ? [t.file, t.art] : [t.file])));
// The same words about it, whatever order they were written in (`hidden` never reaches the site).
const written = (t: Track) => JSON.stringify(Object.entries(JSON.parse(JSON.stringify({ ...t, hidden: undefined }))).sort(([a], [b]) => (a < b ? -1 : 1)));
export type SiteState = 'on' | 'new' | 'changed' | 'hidden';
export function siteState(track: Track, published: Track[]): SiteState {
  if (track.hidden) return 'hidden';
  const there = published.find((p) => p.file === track.file);
  return !there ? 'new' : written(there) === written(track) ? 'on' : 'changed';
}
export const SITE_WORDS: Record<SiteState, string> = { on: 'On the site', new: 'Not uploaded yet', changed: 'Changed since upload', hidden: 'Hidden from the site' };
// What an upload does: the list the site gets (without the hidden ones), the files to send, and
// the files to take away from Cloudflare. Only the files of a record that is off the list on this
// Mac are taken away; a hidden record's files, if they were sent before, stay where they are.
export function uploadPlan(local: Track[], published: Track[]): { list: Track[]; send: string[]; remove: string[] } {
  const list = shownOnSite(local), old = filesIn(published), now = filesIn(list), kept = filesIn(local);
  return { list, send: [...now].filter((f) => !old.has(f)), remove: [...old].filter((f) => !kept.has(f)) };
}
