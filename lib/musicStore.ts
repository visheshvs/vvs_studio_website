// Server only. The studio's music (lib/musicTracks.ts) and its artwork. While they are being put together they live in studio-music/
// (outside git). Publishing sends them to the public bucket and writes content/music-tracks.json,
// which the published site reads.
import { execFile } from 'node:child_process';
import { promises as fs } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { deletePublic, putPublic, r2Ready } from './photobook/r2.ts';
import { imageKind, readTags } from './id3.ts';
import { audioType, fromName, inOrder, isArtFile, isLink, isTrackFile, isWav, levelled, LOCAL_MUSIC, PUBLIC_MUSIC, readTracklist, sameAlbum, shownOnSite, trackFile, uploadPlan, whyNot, withTrack, type Playable, type Track } from './musicTracks.ts';

// (STUDIO_MUSIC_ROOT is for the tests alone, which work in a folder of their own.)
const ROOT = process.env.STUDIO_MUSIC_ROOT || process.cwd();
const LOCAL = path.join(ROOT, 'studio-music');
const LIST = path.join(LOCAL, 'tracks.json');
const PUBLISHED = path.join(ROOT, 'content', 'music-tracks.json');

const read = async (file: string): Promise<Track[] | null> => {
  try { return JSON.parse(await fs.readFile(file, 'utf8')); } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  }
};
// Every change to the list works out again how far each record is turned down (levelled): a new
// or a hidden one can move the level they all meet at. Reading never writes.
const write = async (changed: Track[]) => {
  const tracks = levelled(changed);
  await fs.mkdir(LOCAL, { recursive: true });
  await fs.writeFile(LIST, JSON.stringify(tracks, null, 2));
  return tracks;
};
export const readPublished = async () => (await read(PUBLISHED)) ?? [];
export const readTracks = async () => (await read(LIST)) ?? (await readPublished());

// On the Mac the tracks being put together play at once; the published site has the published ones.
// A hidden one is played nowhere on the site, here or there.
const filesOf = (tracks: Track[]) => new Set(tracks.flatMap((t) => (t.art ? [t.file, t.art] : [t.file])));
export async function getTracks(): Promise<Playable[]> {
  const published = shownOnSite(await readPublished()), online = filesOf(published);
  if (process.env.NODE_ENV !== 'development') return published.map((t) => ({ ...t, src: `${PUBLIC_MUSIC}/${t.file}`, artSrc: t.art && `${PUBLIC_MUSIC}/${t.art}` }));
  const address = async (file: string) => {
    const here = await fs.access(path.join(LOCAL, file)).then(() => true, () => false);
    return `${here || !online.has(file) ? LOCAL_MUSIC : PUBLIC_MUSIC}/${file}`;
  };
  return Promise.all(shownOnSite(await readTracks()).map(async (t) => ({ ...t, src: await address(t.file), artSrc: t.art && (await address(t.art)) })));
}

const keepArt = async (data: Uint8Array) => {
  const kind = imageKind(data);
  if (!kind) throw new Error('The artwork must be a JPEG or a PNG');
  const file = `art-${Date.now().toString(36)}.${kind}`;
  await fs.mkdir(LOCAL, { recursive: true });
  await fs.writeFile(path.join(LOCAL, file), data);
  return file;
};

// A WAV becomes an M4A (AAC, 256 kbps) with the converter that every Mac has.
async function toM4a(wav: Uint8Array): Promise<Uint8Array<ArrayBuffer>> {
  const folder = await fs.mkdtemp(path.join(tmpdir(), 'studio-music-'));
  try {
    const from = path.join(folder, 'in.wav'), to = path.join(folder, 'out.m4a');
    await fs.writeFile(from, wav);
    await promisify(execFile)('/usr/bin/afconvert', ['-f', 'm4af', '-d', 'aac', '-b', '256000', from, to]);
    return new Uint8Array(await fs.readFile(to));
  } catch { throw new Error('This WAV could not be converted. Save it as an MP3 and try that.'); } finally { await fs.rm(folder, { recursive: true, force: true }); }
}

// What the file says about itself is kept with it; what it leaves out may be in its name.
export async function addTrack(upload: File): Promise<Track[]> {
  const problem = whyNot(upload.name, upload.size);
  if (problem) throw new Error(problem);
  const wav = isWav(upload.name), named = fromName(upload.name);
  const file = trackFile(wav ? upload.name.replace(/wav$/i, 'm4a') : upload.name, Date.now().toString(36));
  await fs.mkdir(LOCAL, { recursive: true });
  const sent = new Uint8Array(await upload.arrayBuffer()), data = wav ? await toM4a(sent) : sent, tags = readTags(sent), art = tags.art;
  const tooLarge = whyNot(file, data.length);
  if (tooLarge) throw new Error(tooLarge);
  await fs.writeFile(path.join(LOCAL, file), data);
  const tracks = await readTracks(), about = tags.title ? tags : named;
  const track: Track = { file, title: about.title!, note: '', size: data.length, artist: about.artist, album: about.album, number: about.number };
  // (An album has one picture, however many files bring it.)
  if (art && !tracks.some((t) => t.art && sameAlbum(t, track))) track.art = await keepArt(art.data);
  return write(withTrack(tracks, track));
}

// The artwork chosen by hand, for the track and the rest of its album.
export async function setArt(file: string, upload: File): Promise<Track[]> {
  const tracks = await readTracks(), track = tracks.find((t) => t.file === file);
  if (!track) throw new Error('That track is not on the list');
  const art = await keepArt(new Uint8Array(await upload.arrayBuffer()));
  return write(tracks.map((t) => (t === track || sameAlbum(t, track) ? { ...t, art } : t)));
}

// A link goes to the album's other tracks too, where they have none.
// The tracklist arrives as the lines that were typed; left out, the one it has stays.
export async function nameTrack({ file, title, artist, note, link, set, tracklist }: { file: string; title: string; artist: string; note: string; link: string; set: boolean; tracklist?: string }): Promise<Track[]> {
  const tracks = await readTracks(), track = tracks.find((t) => t.file === file), to = String(link ?? '').trim();
  if (!track) throw new Error('That track is not on the list');
  if (to && !isLink(to)) throw new Error('The link has to begin with https://');
  const typed = typeof tracklist === 'string' ? readTracklist(tracklist) : null;
  if (typed?.problems.length) throw new Error('Nothing was saved, because the tracklist has a mistake. ' + typed.problems[0]);
  const lines = typed ? (typed.lines.length ? typed.lines : undefined) : track.tracklist;
  return write(tracks.map((t) => {
    if (t === track) return { ...t, title: String(title).trim() || t.title, artist: String(artist ?? '').trim() || undefined, note: String(note ?? '').trim(), link: to || undefined, set: !!set || undefined, tracklist: lines };
    return to && !t.link && sameAlbum(t, track) ? { ...t, link: to } : t;
  }));
}

// Hidden from the site or shown on it again. It stays on this Mac and on the list here.
export async function hideTrack(file: string, hidden: boolean): Promise<Track[]> {
  const tracks = await readTracks();
  if (!tracks.some((t) => t.file === file)) throw new Error('That track is not on the list');
  return write(tracks.map((t) => (t.file === file ? { ...t, hidden: !!hidden || undefined } : t)));
}

// How loud it was measured to be on the Designer's page (lib/loudness.ts), in LUFS.
export async function setLoudness(file: string, loudness: number): Promise<Track[]> {
  const tracks = await readTracks();
  if (!tracks.some((t) => t.file === file)) throw new Error('That track is not on the list');
  if (typeof loudness !== 'number' || !(loudness > -70 && loudness < 10)) throw new Error('That is not a loudness');
  return write(tracks.map((t) => (t.file === file ? { ...t, loudness: Math.round(loudness * 10) / 10 } : t)));
}

// The order they stand and play in. The first is on the turntable when the room opens.
export const orderTracks = async (files: string[]) => write(inOrder(await readTracks(), files));

// Off the list. The file itself stays in studio-music/.
export const dropTrack = async (file: string) => write((await readTracks()).filter((t) => t.file !== file));

export const fileType = (file: string) => audioType(file) ?? (file.endsWith('.png') ? 'image/png' : 'image/jpeg');
export const trackPath = (file: string) => (isTrackFile(file) || isArtFile(file) ? path.join(LOCAL, file) : null);

// The site gets the list without the hidden records (uploadPlan), and what it got is the answer.
export async function publishTracks(): Promise<Track[]> {
  if (!r2Ready()) throw new Error('Cloudflare is not set up: fill in the R2_ values in .env.local and restart npm run dev');
  const { list, send, remove } = uploadPlan(await readTracks(), await readPublished());
  for (const file of send) await putPublic(`music/${file}`, await fs.readFile(path.join(LOCAL, file)), fileType(file));
  await fs.writeFile(PUBLISHED, JSON.stringify(list, null, 2) + '\n');
  for (const file of remove) await deletePublic(`music/${file}`);
  return list;
}
