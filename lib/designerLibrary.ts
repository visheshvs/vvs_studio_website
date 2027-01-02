// Server only. Every photo that is on this Mac for the site: the photobooks', the gallery wall's and the
// room's. The library only reads: the three folders and their lists belong to the editors that fill them,
// and nothing here writes to them, or makes a file in them.
import { createHash } from 'node:crypto';
import { createReadStream, promises as fs } from 'node:fs';
import path from 'node:path';
import { isSlug, type Photobook } from './photobook/model.ts';
import { slotOf } from './roomPictures.ts';
import type { Wall } from './galleryWall.ts';
import { mergeSame, typeOf, type Found, type LibraryEntry, type Use } from './designerLibraryView.ts';

export type LibraryPhoto = {
  id: string;                       // unique in the library
  source: 'book' | 'wall' | 'room'; // where it was put in
  from: string;                     // in words: the book's title, "Gallery wall", "Pictures for the room"
  name: string;                     // the file's name as it was given
  width: number; height: number;
  thumb: string;                    // a small copy's address on this Mac
  full: string;                     // the original's address on this Mac
};

export const LIBRARY_FILES = '/api/designer-library/files';
// Where a photo's two files are on this Mac. Only the file route sees these, and only by a photo's id.
export type Place = { small: string; original: string };
export type Library = { photos: LibraryEntry[]; places: Map<string, Place> };

const readJson = async <T>(file: string): Promise<T | null> => {
  try { return JSON.parse(await fs.readFile(file, 'utf8')); } catch { return null; }
};
const sizeOf = (file: string) => fs.stat(file).then((s) => (s.isFile() ? s : null), () => null);
// The pictures in a folder, by name. The notes beside them (".backed-up") and anything else are left out.
const picturesIn = async (folder: string) => (await fs.readdir(folder).catch(() => [] as string[])).filter((n) => !n.startsWith('.') && typeOf(n)).sort();
const base = (name: string) => name.replace(/\.[^.]+$/, '');

// Things worked out from a file are kept for as long as the file stays as it is.
const kept = new Map<string, Promise<unknown>>();
function once<T>(what: string, file: string, stat: { size: number; mtimeMs: number }, work: () => Promise<T>): Promise<T> {
  const key = `${what} ${file} ${stat.size} ${stat.mtimeMs}`;
  if (kept.size > 3000) kept.clear();
  if (!kept.has(key)) kept.set(key, work());
  return kept.get(key) as Promise<T>;
}
const fingerprint = (file: string) => new Promise<string>((resolve) => {
  const hash = createHash('sha1');
  createReadStream(file).on('data', (d) => hash.update(d)).on('end', () => resolve(hash.digest('hex'))).on('error', () => resolve(''));
});
// A photo's size in pixels, the way up it is shown. 0 by 0 when the file cannot be read as a picture.
async function pixels(file: string): Promise<{ width: number; height: number }> {
  try {
    const { default: sharp } = await import('sharp'); // only here, so the site's build never needs it
    const { width = 0, height = 0, orientation = 1 } = await sharp(file).metadata();
    return orientation >= 5 ? { width: height, height: width } : { width, height };
  } catch { return { width: 0, height: 0 }; }
}

type Raw = Omit<Found, 'same' | 'thumb' | 'full' | 'bytes' | 'copies' | 'width' | 'height'> & { width?: number; height?: number; small: string; original: string };

async function fromBooks(root: string): Promise<Raw[]> {
  const drafts = path.join(root, 'photobook-drafts'), raw: Raw[] = [];
  for (const slug of (await fs.readdir(drafts).catch(() => [] as string[])).filter(isSlug).sort()) {
    const book = await readJson<Photobook>(path.join(drafts, slug, 'book.json'));
    if (!book || !Array.isArray(book.photos)) continue;
    const from = book.title || slug;
    for (const photo of book.photos) {
      // Only names the Designer itself gives: nothing in a list can point out of the book's folder.
      if (!/^[a-z0-9]+$/.test(String(photo.id)) || !/^[a-z0-9]+\.[a-z0-9]{1,5}$/.test(String(photo.original))) continue;
      raw.push({
        id: `book-${slug}-${photo.id}`, source: 'book', from, name: photo.name || photo.original, width: photo.width, height: photo.height,
        small: path.join(drafts, slug, 'web', `${photo.id}.jpg`), original: path.join(drafts, slug, 'originals', photo.original),
        uses: [{ source: 'book', from, href: `/designer/${slug}`, slug }],
      });
    }
  }
  return raw;
}

async function fromWall(root: string): Promise<Raw[]> {
  const folder = path.join(root, 'room-pictures', 'gallery'), from = 'Gallery wall';
  const wall = await readJson<Wall>(path.join(root, 'content', 'gallery-wall.json'));
  const frames = (Array.isArray(wall?.frames) ? wall.frames : []).filter((f) => f?.photo);
  return (await picturesIn(path.join(folder, 'originals'))).map((name) => {
    const hung = frames.filter((f) => f.photo!.original === name), photo = hung[0]?.photo;
    const uses: Use[] = hung.map((f) => ({ source: 'wall', from, href: '/designer/wall', detail: [f.title, f.place, f.year].filter(Boolean).join(', ') || undefined }));
    return {
      id: `wall-${name}`, source: 'wall', from, name, width: photo?.width, height: photo?.height,
      small: path.join(folder, 'web', /^[a-z0-9-]+\.jpg$/.test(photo?.small ?? '') ? photo!.small : `${base(name)}-s.jpg`),
      original: path.join(folder, 'originals', name),
      uses: uses.length ? uses : [{ source: 'wall', from, href: '/designer/wall', detail: 'not in a frame now', unused: true }],
    };
  });
}

async function fromRoom(root: string): Promise<Raw[]> {
  const folder = path.join(root, 'room-pictures'), from = 'Pictures for the room';
  // A place has one photo, and may have others that take turns with it (`more`).
  type Shown = { original?: string; more?: { original?: string }[] };
  const list = (await readJson<Record<string, Shown>>(path.join(folder, 'pictures.json'))) ?? {};
  const has = (p: Shown | undefined, name: string) => p?.original === name || (Array.isArray(p?.more) && p.more.some((m) => m?.original === name));
  return (await picturesIn(path.join(folder, 'originals'))).map((name) => {
    const places = Object.entries(list).filter(([id, p]) => has(p, name) && slotOf(id)).map(([id]) => slotOf(id)!.name);
    const uses: Use[] = places.map((detail) => ({ source: 'room', from, href: '/designer/pictures', detail }));
    return {
      id: `room-${name}`, source: 'room', from, name,
      small: path.join(folder, 'web', `${base(name)}.jpg`), original: path.join(folder, 'originals', name),
      uses: uses.length ? uses : [{ source: 'room', from, href: '/designer/pictures', detail: 'not in a frame now', unused: true }],
    };
  });
}

// Reads the three folders under `root` (the project's folder). A photo whose original is not there is
// left out: there would be nothing to hand on. One without a small copy shows its original instead.
export async function findLibrary(root = process.cwd()): Promise<Library> {
  const raw = [...(await fromBooks(root)), ...(await fromWall(root)), ...(await fromRoom(root))];
  const places = new Map<string, Place>(), found: (Found & { stat: { size: number; mtimeMs: number }; original: string })[] = [];
  for (const { small, original, ...photo } of raw) {
    const stat = await sizeOf(original);
    if (!stat || !typeOf(original)) continue;
    const size = photo.width && photo.height ? { width: photo.width, height: photo.height } : await once('pixels', original, stat, () => pixels(original));
    places.set(photo.id, { small: (await sizeOf(small)) ? small : original, original });
    const at = `${LIBRARY_FILES}/${encodeURIComponent(photo.id)}`;
    found.push({ ...photo, ...size, thumb: `${at}?size=small`, full: at, bytes: stat.size, copies: 1, same: '', stat, original });
  }
  // Two files can only be the same photo if they are the same size, so only those are read through.
  const sizes = new Map<number, number>();
  for (const f of found) sizes.set(f.bytes, (sizes.get(f.bytes) ?? 0) + 1);
  for (const f of found) if (sizes.get(f.bytes)! > 1) f.same = await once('same', f.original, f.stat, () => fingerprint(f.original));
  return { photos: mergeSame(found.map(({ stat: _stat, original: _original, ...f }) => f)), places };
}

// The project's own library, read again at most once every few seconds: a page of small copies asks for it
// once a photo.
let last: { at: number; library: Promise<Library> } | null = null;
export function readLibrary(): Promise<Library> {
  if (!last || Date.now() - last.at > 3000) last = { at: Date.now(), library: findLibrary() };
  last.library.catch(() => { last = null; });
  return last.library;
}

export async function listLibrary(): Promise<LibraryPhoto[]> {
  return (await readLibrary()).photos;
}

// The file behind an id of the list, or null. The id is only ever looked up in the list, never made into
// a path, so no address can reach a file outside the three folders.
export async function placeOf(id: string): Promise<Place | null> {
  return (await readLibrary()).places.get(id) ?? null;
}

// A small copy to show in a grid, made in memory from the copy the editors already keep (nothing is
// written). A copy that is small already is sent as it is.
const SMALL = 150_000;
export async function smallCopy(file: string): Promise<{ data: Buffer; type: string } | null> {
  const stat = await sizeOf(file);
  if (!stat) return null;
  return once('small', file, stat, async () => {
    if (stat.size > SMALL || !/^image\/(jpeg|png|webp|gif)$/.test(typeOf(file))) {
      try {
        const { default: sharp } = await import('sharp');
        return { data: await sharp(file).rotate().resize(480, 480, { fit: 'inside', withoutEnlargement: true }).flatten({ background: '#ffffff' }).jpeg({ quality: 78 }).toBuffer(), type: 'image/jpeg' };
      } catch { /* not a picture sharp can read: the file itself, below */ }
    }
    return { data: await fs.readFile(file), type: typeOf(file) || 'application/octet-stream' };
  });
}
