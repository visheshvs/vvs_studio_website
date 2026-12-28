// The studio's music: records for the turntable (the Now Playing page) and Vishesh's DJ sets. Plain
// data, no page code, so `npm test` can check it. lib/musicStore.ts keeps and publishes the files.
export type Track = {
  file: string; title: string; note: string; size: number;
  artist?: string; album?: string; number?: number;  // read from the file where it says so (lib/id3.ts)
  link?: string;   // where the music lives: its page on Bandcamp and the like
  art?: string;    // the artwork's file, beside the music
  set?: boolean;   // one of Vishesh's DJ sets: it is on the DJ Sets page too
};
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
