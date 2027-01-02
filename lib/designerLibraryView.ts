// The photo library's plain sums: which photos are the same one, which to show for a filter, and a
// size in words. No file is read here, so the Designer's pages in the browser can use it too.
import type { LibraryPhoto } from './designerLibrary.ts';

export type Source = LibraryPhoto['source'];
// One place a photo is used. `detail` says where exactly, when there is something to say: the frame's
// title or place on the wall, the place in the room. `slug` is the photobook's.
// `unused` marks a photo that is only kept in the folder: no frame or place shows it now.
export type Use = { source: Source; from: string; detail?: string; href: string; slug?: string; unused?: true };
// A photo of the library with what the Photo library page shows besides: the room one original takes,
// how many copies of it are on this Mac, and every place it is used.
export type LibraryEntry = LibraryPhoto & { bytes: number; copies: number; uses: Use[] };
// A photo as it was found, before the same ones are put together. Two with the same `same` are one photo.
export type Found = LibraryEntry & { same: string };

export const SOURCES: { id: Source; name: string }[] = [
  { id: 'book', name: 'Photobooks' },
  { id: 'wall', name: 'Gallery wall' },
  { id: 'room', name: 'Room' },
];

// The editors give a photo's file a name of their own when they take it in ("photo-my9yuc5b.jpg",
// "wallpaper-my3oww8h.jpg", "aavpymtg.jpg"). A name that is not one of those is the one the photo came with.
export const isGiven = (name: string) => !/^(photo-[a-z0-9]+|[A-Za-z0-9]+-[a-z0-9]{6,10}|[a-z0-9]{8})\.[a-z0-9]+$/.test(name);

// The same photo put in twice shows once, with all the places it is used. The first one found stays, and
// takes the name the photo was given if a later copy still has it.
export function mergeSame(found: Found[]): LibraryEntry[] {
  const byKey = new Map<string, LibraryEntry>();
  for (const { same, ...photo } of found) {
    const key = same || photo.id, first = byKey.get(key);
    if (!first) { byKey.set(key, { ...photo, uses: [...photo.uses] }); continue; }
    first.copies += photo.copies;
    if (!isGiven(first.name) && isGiven(photo.name)) first.name = photo.name;
    if (!first.width || !first.height) { first.width = photo.width; first.height = photo.height; }
    for (const use of photo.uses) {
      if (!first.uses.some((u) => u.source === use.source && u.from === use.from && u.detail === use.detail)) first.uses.push(use);
    }
  }
  // "Not in a frame now" is left out where a copy of the photo is in a frame of the same editor.
  for (const photo of byKey.values()) {
    photo.uses = photo.uses.filter((u) => !u.unused || !photo.uses.some((o) => !o.unused && o.source === u.source));
  }
  return [...byKey.values()];
}

// The photos whose name or place has every word typed, among the kinds that are switched on (none
// switched on means all of them).
export function filterLibrary<T extends LibraryEntry>(photos: T[], text: string, only: Source[] = []): T[] {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  return photos.filter((photo) => {
    if (only.length && !photo.uses.some((u) => only.includes(u.source))) return false;
    const hay = [photo.name, ...photo.uses.flatMap((u) => [u.from, u.detail ?? ''])].join(' ').toLowerCase();
    return words.every((word) => hay.includes(word));
  });
}

// How much room all the originals take, copies counted.
export const roomTaken = (photos: LibraryEntry[]) => photos.reduce((sum, p) => sum + p.bytes * p.copies, 0);

export function sizeWords(bytes: number): string {
  if (bytes < 1000) return `${bytes} bytes`;
  if (bytes < 1e6) return `${Math.round(bytes / 1000)} KB`;
  if (bytes < 1e9) return `${(bytes / 1e6).toFixed(bytes < 1e7 ? 1 : 0)} MB`;
  return `${(bytes / 1e9).toFixed(1)} GB`;
}

const TYPES: Record<string, string> = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', avif: 'image/avif',
  heic: 'image/heic', heif: 'image/heif', tif: 'image/tiff', tiff: 'image/tiff',
};
export const extensionOf = (name: string) => (name.toLowerCase().match(/\.([a-z0-9]{1,5})$/) ?? ['', ''])[1];
// What kind of file a name says it is, or '' when it is not a picture the library takes.
export const typeOf = (name: string) => TYPES[extensionOf(name)] ?? '';

// The name a photo's file gets when it is handed on: the photo's own, ending the way its kind of file
// does (`type`, as the file route says it), so that what takes it in knows what it has.
export function fileNameFor(name: string, type: string): string {
  const ending = Object.keys(TYPES).find((e) => TYPES[e] === type);
  if (!ending || typeOf(name) === type) return name || `photo.${ending ?? 'jpg'}`;
  return `${name.replace(/\.[A-Za-z0-9]{1,5}$/, '') || 'photo'}.${ending}`;
}

// What to call a photo on screen. One that only has the name an editor made up for its file is called by
// where it hangs instead, when that says more: "Oakland, CA, 2026", "Desktop background".
export function titleOf(photo: LibraryEntry): string {
  const place = isGiven(photo.name) ? undefined : photo.uses.find((u) => u.detail && !u.unused)?.detail;
  return place ?? photo.name;
}
// Where a photo is used, in a few words: "Buckskin Gulch", "Gallery wall, Pictures for the room".
export const whereOf = (photo: LibraryEntry) => [...new Set(photo.uses.map((u) => u.from))].join(', ');
