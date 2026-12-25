// The studio's own recordings, played on the DJ Sets page and at the room's record player. Plain
// data, no page code, so `npm test` can check it. lib/musicStore.ts keeps and publishes the files.
export type Track = { file: string; title: string; note: string; size: number };

// The public bucket's address for them, beside the room's photos and the photobooks.
export const PUBLIC_MUSIC = 'https://media.visheshvs.com/music';
export const LOCAL_MUSIC = '/api/music/files';

// What every browser plays. A WAV or an AIFF is ten times the size, so those are turned away.
const TYPES: Record<string, string> = { mp3: 'audio/mpeg', m4a: 'audio/mp4' };
export const MAX_MB = 300; // one upload goes out in a single piece
export const extensionOf = (name: string) => name.toLowerCase().split('.').pop() ?? '';
export const audioType = (name: string): string | null => (Object.hasOwn(TYPES, extensionOf(name)) ? TYPES[extensionOf(name)] : null);
export const isTrackFile = (name: string) => /^[a-z0-9-]+\.(mp3|m4a)$/.test(name);

export function whyNot(name: string, size: number): string | null {
  if (!audioType(name)) return 'Only MP3 and M4A files. In the Music app: File, Convert, Create AAC Version makes an M4A.';
  if (size > MAX_MB * 1024 * 1024) return `Larger than ${MAX_MB} MB. Save it at a lower quality, such as 192 kbps.`;
  return null;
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
