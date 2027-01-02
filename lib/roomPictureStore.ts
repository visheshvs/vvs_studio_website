// Server only. Vishesh's photos for the 3D room. While they are being chosen they live in
// room-pictures/ (outside git): the untouched originals and the smaller web copies. Publishing
// sends the originals to the private bucket and the web copies to the public one, and writes
// content/room-pictures.json, which the published site reads. What left a place is remembered in
// room-pictures/history.json, so it can be put back.
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { deletePublic, putPrivate, putPublic, r2Ready } from './photobook/r2.ts';
import { changed, photosFrom, PUBLIC_ROOM, putBack, remembered, shotsOf, slotOf, withShots, type At, type Kept, type Past, type RoomPhotos, type Shot } from './roomPictures.ts';

const LOCAL = path.join(process.cwd(), 'room-pictures');
const LIST = path.join(LOCAL, 'pictures.json');
const HISTORY = path.join(LOCAL, 'history.json');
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

// The history of what left each place (room-pictures/history.json, on this Mac only). It is a help
// for putting a photo back and nothing more, so a file that cannot be read counts as no history.
const readPast = async (): Promise<Past> => {
  try { const past = JSON.parse(await fs.readFile(HISTORY, 'utf8')); return past && typeof past === 'object' && !Array.isArray(past) ? past : {}; } catch { return {}; }
};
// Everything the pictures page shows: the photos being chosen, what left each place, and what is published.
export type Room = { kept: Kept; past: Past; live: Kept };
export const readRoom = async (): Promise<Room> => ({ kept: await readKept(), past: await readPast(), live: await readPublished() });
// Writes a change down, the list and then the history, and answers with the page's new state.
const save = async (kept: Kept, past?: Past): Promise<Room> => {
  await write(kept);
  if (past) await fs.writeFile(HISTORY, JSON.stringify(past, null, 2));
  return readRoom();
};
const inPlace = (kept: Kept, slot: string, file: unknown) => {
  const shots = shotsOf(kept[slot]), i = shots.findIndex((s) => s.file === file);
  if (i < 0) throw new Error('That photo is not in this place any more. Reload the page.');
  return { shots, i };
};

// Takes a photo in. With `add` it joins the end of the place's photos; otherwise it takes the place
// of the photo named `instead` (or of the first one), which goes into the history.
export async function keepPhoto(slot: string, original: File, web: File, how: { add?: boolean; instead?: string } = {}): Promise<Room> {
  if (!slotOf(slot)) throw new Error('There is no such place in the room');
  const extension = (path.extname(original.name).toLowerCase().match(/^\.[a-z0-9]{1,5}$/) ?? ['.jpg'])[0];
  const name = `${slot}-${Date.now().toString(36)}`, photo = { file: `${name}.jpg`, original: `${name}${extension}`, at: [0.5, 0.5] as At };
  for (const [folder, file, data] of [['originals', photo.original, original], ['web', photo.file, web]] as const) {
    await fs.mkdir(path.join(LOCAL, folder), { recursive: true });
    await fs.writeFile(path.join(LOCAL, folder, file), Buffer.from(await data.arrayBuffer()));
  }
  const kept = await readKept(), shots = shotsOf(kept[slot]);
  if (how.add || !shots.length) return save(withShots(kept, slot, [...shots, photo]));
  const i = Math.max(0, shots.findIndex((s) => s.file === how.instead)), [old] = shots.splice(i, 1, photo);
  return save(withShots(kept, slot, shots), remembered(await readPast(), slot, [{ ...old, instead: photo.file }]));
}

// The point to keep in sight, the zoom or the season of one photo.
export async function changePhoto(slot: string, file: string, change: { at?: unknown; zoom?: unknown; season?: unknown }): Promise<Room> {
  const kept = await readKept(), { shots, i } = inPlace(kept, slot, file);
  shots[i] = changed(shots[i], change);
  return save(withShots(kept, slot, shots));
}

// The order of a place's photos: `files` names every one of them once, in the new order.
export async function orderPhotos(slot: string, files: unknown): Promise<Room> {
  const kept = await readKept(), shots = shotsOf(kept[slot]);
  const next = Array.isArray(files) ? files.map((file) => shots.find((s) => s.file === file)) : [];
  if (next.length !== shots.length || next.some((s) => !s) || new Set(next).size !== shots.length) throw new Error('The photos in this place have changed. Reload the page.');
  return save(withShots(kept, slot, next as Shot[]));
}

// One photo leaves its place, or all of them when none is named: the place gets its drawing back.
// The files stay in room-pictures/, and the history remembers them so they can be put back.
export async function takeOut(slot: string, file?: string): Promise<Room> {
  const kept = await readKept(), shots = shotsOf(kept[slot]);
  const out = file === undefined ? shots : [shots[inPlace(kept, slot, file).i]];
  return save(withShots(kept, slot, shots.filter((s) => !out.includes(s))), remembered(await readPast(), slot, out));
}

// "Put the previous photo back".
export async function putPhotoBack(slot: string): Promise<Room> {
  const next = putBack(await readKept(), await readPast(), slot);
  if (!next) throw new Error('There is no earlier photo for this place');
  return save(next.kept, next.past);
}

export const readWeb = (file: string) => (/^[A-Za-z0-9-]+\.jpg$/.test(file) ? fs.readFile(path.join(LOCAL, 'web', file)).catch(() => null) : null);

// A photo's file for uploading. One that has gone from the folder stops the upload before anything is sent in its name.
const fileFor = (folder: 'originals' | 'web', name: string) => fs.readFile(path.join(LOCAL, folder, name)).catch(() => {
  throw new Error(`The file ${name} is missing from the folder room-pictures/${folder}, so nothing more was uploaded. Take that photo out of its place, or add it again.`);
});

export async function publishPhotos(): Promise<Room> {
  if (!r2Ready()) throw new Error('Cloudflare is not set up: fill in the R2_ values in .env.local and restart npm run dev');
  const kept = await readKept(), before = await readPublished();
  // Originals first, all of them private: every photo of every place.
  for (const photo of Object.values(kept).flatMap(shotsOf)) {
    const done = path.join(LOCAL, 'originals', `${photo.original}.backed-up`);
    if (await fs.access(done).then(() => true, () => false)) continue;
    await putPrivate(`room/originals/${photo.original}`, await fileFor('originals', photo.original));
    await fs.writeFile(done, '');
  }
  const shown = Object.fromEntries(Object.entries(kept).filter(([id]) => slotOf(id)));
  const files = (list: Kept) => new Set(Object.values(list).flatMap(shotsOf).map((p) => p.file));
  const old = files(before), now = files(shown);
  for (const file of now) if (!old.has(file)) await putPublic(`room/${file}`, await fileFor('web', file));
  await fs.writeFile(PUBLISHED, JSON.stringify(shown, null, 2) + '\n');
  for (const file of old) if (!now.has(file)) await deletePublic(`room/${file}`);
  return readRoom();
}
