// Vishesh's own photos in the 3D room: which places take one, and the sums to fit it. Plain
// functions and one table, used by the room, by the computer's desktop and by the local page
// /pictures that takes the photos in (app/pictures).

export type At = [number, number];                 // the point of the photo to keep in the middle, 0 to 1 each way
export type RoomPhoto = { src: string; at?: At };
export type RoomPhotos = Record<string, RoomPhoto>; // by slot

// `ratio` is the shape the place shows, width over height (room.js, addFrame and the monitor).
// `kind`: a photo is shown in the room as it is. A reference is a photo of a real artwork from
// which a simplified drawing is made by hand; it is kept private and never published.
export type Slot = { id: string; name: string; where: string; ratio: number; kind: 'photo' | 'reference' };
export const SLOTS: Slot[] = [
  { id: 'wallpaper', name: 'Desktop background', where: 'The computer, on its screen and when it is open', ratio: 16 / 9, kind: 'photo' },
  { id: 'deskPhoto', name: 'Frame above the computer', where: 'The narrow upright frame on the wall', ratio: 0.53, kind: 'photo' },
  { id: 'shelfPrint', name: 'Large black frame', where: 'The bookshelf, middle', ratio: 1.36, kind: 'photo' },
  { id: 'shelfSmall', name: 'Small black frame', where: 'The bookshelf, in front of the large one', ratio: 0.75, kind: 'photo' },
  { id: 'gallery1', name: 'Wall art 1', where: 'Bottom row, nearest the corner', ratio: 0.7, kind: 'reference' },
  { id: 'gallery2', name: 'Wall art 2', where: 'Bottom row, middle', ratio: 0.74, kind: 'reference' },
  { id: 'gallery3', name: 'Wall art 3', where: 'Bottom row, nearest the projector', ratio: 0.72, kind: 'reference' },
  { id: 'gallery4', name: 'Wall art 4', where: 'Top row, nearest the corner', ratio: 0.81, kind: 'reference' },
  { id: 'gallery5', name: 'Wall art 5', where: 'Top row, middle', ratio: 1.1, kind: 'reference' },
  { id: 'gallery6', name: 'Wall art 6', where: 'Top row, nearest the projector', ratio: 0.71, kind: 'reference' },
];
export const slotOf = (id: string) => SLOTS.find((s) => s.id === id);

// One photo as it is kept: the names of its two files, and the point to keep in sight.
export type KeptPhoto = { file: string; original: string; at: At };
export type Kept = Record<string, KeptPhoto>;

export const PUBLIC_ROOM = 'https://media.visheshvs.com/room';
// What the room is told: photos only, never a reference.
export function photosFrom(kept: Kept, base: string): RoomPhotos {
  return Object.fromEntries(Object.entries(kept).filter(([id]) => slotOf(id)?.kind === 'photo').map(([id, p]) => [id, { src: `${base}/${p.file}`, at: p.at }]));
}

// The part of an image (x, y, width, height) that fills a surface w by h, with `at` as near the
// middle as the image's edges allow.
export function coverCrop(iw: number, ih: number, w: number, h: number, at: At = [0.5, 0.5]): [number, number, number, number] {
  const k = Math.max(w / iw, h / ih), cw = w / k, ch = h / k;
  const place = (point: number, whole: number, part: number) => Math.min(whole - part, Math.max(0, point * whole - part / 2));
  return [place(at[0], iw, cw), place(at[1], ih, ch), cw, ch];
}
