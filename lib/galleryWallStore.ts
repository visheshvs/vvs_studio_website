// Server only. The gallery wall's one file, content/gallery-wall.json (lib/galleryWall.ts), and its photos.
// The photos stay on this Mac in room-pictures/gallery/ (outside git) until Vishesh presses Upload: then the
// originals go to the private bucket and the web copies to the public one. The wall itself goes live at the next push.
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { deletePublic, putPrivate, putPublic, r2Ready } from './photobook/r2.ts';
import { cleanArrangements, cleanWall, EMPTY_WALL, hungFrom, PUBLIC_WALL, type Arrangement, type Facts, type Hung, type Wall, type WallPhoto } from './galleryWall.ts';
import { factsOf } from './galleryWallFacts.ts';

const FILE = path.join(process.cwd(), 'content', 'gallery-wall.json');
const LOCAL = path.join(process.cwd(), 'room-pictures', 'gallery');
export const LOCAL_WALL = '/api/gallery-wall/files';
// The saved arrangements: the Designer's working material, kept beside the photos and never part of the site.
const SAVED = path.join(LOCAL, 'arrangements.json');

export async function readWall(): Promise<Wall> {
  try { return JSON.parse(await fs.readFile(FILE, 'utf8')); } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return EMPTY_WALL;
    throw error;
  }
}
// One change at a time.
let last: Promise<unknown> = Promise.resolve();
const inTurn = <T>(work: () => Promise<T>): Promise<T> => { const mine = last.then(work, work); last = mine.catch(() => {}); return mine; };
const write = async (wall: Wall) => { await fs.writeFile(FILE, JSON.stringify(wall, null, 2) + '\n'); return wall; };

export const saveWall = (input: unknown) => inTurn(async () => write(cleanWall(input, await readWall())));

// On the Mac every photo shows at once; visitors see the uploaded ones.
export async function getHung(): Promise<Hung[]> {
  const wall = await readWall();
  return process.env.NODE_ENV === 'development' ? hungFrom(wall, LOCAL_WALL, true) : hungFrom(wall, PUBLIC_WALL);
}

// Takes a photo in: the original as it is, and the two web copies the Designer made of it. It is on the
// wall only once the wall that has it in a frame is saved.
export async function takePhoto(original: File, web: File, small: File, width: number, height: number): Promise<WallPhoto> {
  if (!(width > 0) || !(height > 0)) throw new Error('The photo did not arrive whole');
  const extension = (path.extname(original.name).toLowerCase().match(/^\.[a-z0-9]{1,5}$/) ?? ['.jpg'])[0];
  const name = `photo-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  const photo: WallPhoto = { file: `${name}.jpg`, small: `${name}-s.jpg`, original: `${name}${extension}`, width, height, at: [0.5, 0.5] };
  for (const [folder, file, data] of [['originals', photo.original, original], ['web', photo.file, web], ['web', photo.small, small]] as const) {
    await fs.mkdir(path.join(LOCAL, folder), { recursive: true });
    await fs.writeFile(path.join(LOCAL, folder, file), Buffer.from(await data.arrayBuffer()));
  }
  return photo;
}
// What the original of a photo says about itself: the day it was taken and the camera (lib/galleryWallFacts.ts).
// Null where the original is not on this Mac.
export async function photoFacts(original: string): Promise<Facts | null> {
  if (!/^[a-z0-9-]+\.[a-z0-9]{1,5}$/.test(original)) return null;
  const data = await fs.readFile(path.join(LOCAL, 'originals', original)).catch(() => null);
  return data && factsOf(data);
}
export const readWeb = (file: string) => (/^[a-z0-9-]+\.jpg$/.test(file) ? fs.readFile(path.join(LOCAL, 'web', file)).catch(() => null) : null);

// A file that cannot be read (cut short, or changed by hand) counts as none saved: it must not keep the
// wall's page from opening. Before the list is next kept, such a file is put aside, not written over.
export async function readArrangements(file = SAVED): Promise<Arrangement[]> {
  try { return cleanArrangements(JSON.parse(await fs.readFile(file, 'utf8')).arrangements); } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') console.warn(`${path.basename(file)} cannot be read: ${(error as Error).message}`);
    return [];
  }
}
export const saveArrangements = (input: unknown, file = SAVED) => inTurn(async () => {
  const arrangements = cleanArrangements(input);
  await fs.mkdir(path.dirname(file), { recursive: true });
  const old = await fs.readFile(file, 'utf8').catch(() => null);
  if (old?.trim()) { try { cleanArrangements(JSON.parse(old).arrangements); } catch { await fs.writeFile(file.replace(/\.json$/, `-unreadable-${Date.now().toString(36)}.json`), old); } }
  await fs.writeFile(file, JSON.stringify({ arrangements }, null, 2) + '\n');
  return arrangements;
});

// Sends what is not there yet, and takes down what no frame has any more.
export const uploadWall = () => inTurn(async () => {
  if (!r2Ready()) throw new Error('Cloudflare is not set up: fill in the R2_ values in .env.local and restart npm run dev');
  let wall = await readWall();
  for (const { id, photo } of wall.frames) {
    if (!photo || photo.up) continue;
    await putPrivate(`gallery/originals/${photo.original}`, await fs.readFile(path.join(LOCAL, 'originals', photo.original)));
    for (const file of [photo.file, photo.small]) await putPublic(`gallery/${file}`, await fs.readFile(path.join(LOCAL, 'web', file)));
    // Noted after each photo, so that one that fails half way is not started over from the first.
    wall = await write({ ...wall, frames: wall.frames.map((f) => (f.id === id ? { ...f, photo: { ...photo, up: true } } : f)) });
  }
  for (const file of wall.remove ?? []) await deletePublic(`gallery/${file}`);
  const { remove: _gone, ...rest } = wall;
  return write(rest);
});
