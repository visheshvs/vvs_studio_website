// Server only. Vishesh's own recordings. While they are being put together they live in studio-music/
// (outside git). Publishing sends them to the public bucket and writes content/music-tracks.json,
// which the published site reads.
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { deletePublic, putPublic, r2Ready } from './photobook/r2.ts';
import { audioType, isTrackFile, LOCAL_MUSIC, PUBLIC_MUSIC, trackFile, whyNot, type Track } from './musicTracks.ts';

const LOCAL = path.join(process.cwd(), 'studio-music');
const LIST = path.join(LOCAL, 'tracks.json');
const PUBLISHED = path.join(process.cwd(), 'content', 'music-tracks.json');

const read = async (file: string): Promise<Track[] | null> => {
  try { return JSON.parse(await fs.readFile(file, 'utf8')); } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  }
};
const write = async (tracks: Track[]) => {
  await fs.mkdir(LOCAL, { recursive: true });
  await fs.writeFile(LIST, JSON.stringify(tracks, null, 2));
  return tracks;
};
const readPublished = async () => (await read(PUBLISHED)) ?? [];
export const readTracks = async () => (await read(LIST)) ?? (await readPublished());

// On the Mac the tracks being put together play at once; the published site has the published ones.
export async function getTracks(): Promise<(Track & { src: string })[]> {
  const published = await readPublished(), online = new Set(published.map((t) => t.file));
  if (process.env.NODE_ENV !== 'development') return published.map((t) => ({ ...t, src: `${PUBLIC_MUSIC}/${t.file}` }));
  return Promise.all((await readTracks()).map(async (t) => {
    const here = await fs.access(path.join(LOCAL, t.file)).then(() => true, () => false);
    return { ...t, src: here || !online.has(t.file) ? `${LOCAL_MUSIC}/${t.file}` : `${PUBLIC_MUSIC}/${t.file}` };
  }));
}

// The newest stands first.
export async function addTrack(upload: File): Promise<Track[]> {
  const problem = whyNot(upload.name, upload.size);
  if (problem) throw new Error(problem);
  const file = trackFile(upload.name, Date.now().toString(36));
  await fs.mkdir(LOCAL, { recursive: true });
  await fs.writeFile(path.join(LOCAL, file), Buffer.from(await upload.arrayBuffer()));
  return write([{ file, title: upload.name.replace(/\.[^.]*$/, ''), note: '', size: upload.size }, ...(await readTracks())]);
}

export const nameTrack = async (file: string, title: string, note: string) =>
  write((await readTracks()).map((t) => (t.file === file ? { ...t, title: String(title).trim() || t.title, note: String(note).trim() } : t)));

// Off the list. The file itself stays in studio-music/.
export const dropTrack = async (file: string) => write((await readTracks()).filter((t) => t.file !== file));

export const trackPath = (file: string) => (isTrackFile(file) ? path.join(LOCAL, file) : null);

export async function publishTracks(): Promise<void> {
  if (!r2Ready()) throw new Error('Cloudflare is not set up: fill in the R2_ values in .env.local and restart npm run dev');
  const tracks = await readTracks(), before = await readPublished();
  const old = new Set(before.map((t) => t.file)), now = new Set(tracks.map((t) => t.file));
  for (const { file } of tracks) if (!old.has(file)) await putPublic(`music/${file}`, await fs.readFile(path.join(LOCAL, file)), audioType(file)!);
  await fs.writeFile(PUBLISHED, JSON.stringify(tracks, null, 2) + '\n');
  for (const file of old) if (!now.has(file)) await deletePublic(`music/${file}`);
}
