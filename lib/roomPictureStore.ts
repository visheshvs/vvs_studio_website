// Server only. Vishesh's photos for the 3D room. While they are being chosen they live in
// room-pictures/ (outside git): the untouched originals and the smaller web copies. Publishing
// sends the originals to the private bucket and the web copies to the public one, and writes
// content/room-pictures.json, which the published site reads.
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { deletePublic, putPrivate, putPublic, r2Ready } from './photobook/r2.ts';
import { photosFrom, PUBLIC_ROOM, slotOf, type At, type Kept, type RoomPhotos } from './roomPictures.ts';

const LOCAL = path.join(process.cwd(), 'room-pictures');
const LIST = path.join(LOCAL, 'pictures.json');
const PUBLISHED = path.join(process.cwd(), 'content', 'room-pictures.json');

const read = async (file: string): Promise<Kept | null> => {
  try { return JSON.parse(await fs.readFile(file, 'utf8')); } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  }
};
const write = async (kept: Kept) => {
  await fs.mkdir(LOCAL, { recursive: true });
  await fs.writeFile(LIST, JSON.stringify(kept, null, 2));
};
export const readPublished = async () => (await read(PUBLISHED)) ?? {};
export const readKept = async () => (await read(LIST)) ?? {};

// On the Mac the photos being chosen show at once; the published site shows the published ones.
export async function getRoomPhotos(): Promise<RoomPhotos> {
  const published = photosFrom(await readPublished(), PUBLIC_ROOM);
  if (process.env.NODE_ENV !== 'development') return published;
  const local = await read(LIST);
  return local ? photosFrom(local, '/api/room-pictures/files') : published;
}

export async function keepPhoto(slot: string, original: File, web: File): Promise<Kept> {
  if (!slotOf(slot)) throw new Error('There is no such place in the room');
  const extension = (path.extname(original.name).toLowerCase().match(/^\.[a-z0-9]{1,5}$/) ?? ['.jpg'])[0];
  const name = `${slot}-${Date.now().toString(36)}`, photo = { file: `${name}.jpg`, original: `${name}${extension}`, at: [0.5, 0.5] as At };
  for (const [folder, file, data] of [['originals', photo.original, original], ['web', photo.file, web]] as const) {
    await fs.mkdir(path.join(LOCAL, folder), { recursive: true });
    await fs.writeFile(path.join(LOCAL, folder, file), Buffer.from(await data.arrayBuffer()));
  }
  const kept = { ...(await readKept()), [slot]: photo };
  await write(kept);
  return kept;
}

export async function setPoint(slot: string, at: At): Promise<Kept> {
  const kept = await readKept();
  if (!kept[slot]) throw new Error('There is no photo in that place yet');
  kept[slot].at = at.map((n) => Math.round(Math.min(1, Math.max(0, Number(n) || 0)) * 1000) / 1000) as At;
  await write(kept);
  return kept;
}

// The place gets its drawing back. The files stay in room-pictures/.
export async function emptySlot(slot: string): Promise<Kept> {
  const kept = await readKept();
  delete kept[slot];
  await write(kept);
  return kept;
}

export const readWeb = (file: string) => (/^[A-Za-z0-9-]+\.jpg$/.test(file) ? fs.readFile(path.join(LOCAL, 'web', file)).catch(() => null) : null);

export async function publishPhotos(): Promise<void> {
  if (!r2Ready()) throw new Error('Cloudflare is not set up: fill in the R2_ values in .env.local and restart npm run dev');
  const kept = await readKept(), before = await readPublished();
  // Originals first, all of them private, the references for the wall art too.
  for (const photo of Object.values(kept)) {
    const done = path.join(LOCAL, 'originals', `${photo.original}.backed-up`);
    if (await fs.access(done).then(() => true, () => false)) continue;
    await putPrivate(`room/originals/${photo.original}`, await fs.readFile(path.join(LOCAL, 'originals', photo.original)));
    await fs.writeFile(done, '');
  }
  const shown = Object.fromEntries(Object.entries(kept).filter(([id]) => slotOf(id)?.kind === 'photo'));
  const old = new Set(Object.values(before).map((p) => p.file)), now = new Set(Object.values(shown).map((p) => p.file));
  for (const file of now) if (!old.has(file)) await putPublic(`room/${file}`, await fs.readFile(path.join(LOCAL, 'web', file)));
  await fs.writeFile(PUBLISHED, JSON.stringify(shown, null, 2) + '\n');
  for (const file of old) if (!now.has(file)) await deletePublic(`room/${file}`);
}
