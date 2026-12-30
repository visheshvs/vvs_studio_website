// Vishesh's own photos in the 3D room: which places take one, and the sums to fit it. Plain
// functions and one table, used by the room, by the computer's desktop and by the local page
// /designer/pictures that takes the photos in.

export type At = [number, number];                 // the point of the photo to keep in the middle, 0 to 1 each way
export type RoomPhoto = { src: string; at?: At };
export type RoomPhotos = Record<string, RoomPhoto>; // by slot

// `ratio` is the shape the place shows, width over height (room.js, addFrame and the monitor).
export type Slot = { id: string; name: string; where: string; ratio: number };
export const SLOTS: Slot[] = [
  { id: 'wallpaper', name: 'Desktop background', where: 'The computer, on its screen and when it is open', ratio: 16 / 9 },
  { id: 'deskPhoto', name: 'Frame above the computer', where: 'The narrow upright frame on the wall', ratio: 0.53 },
  { id: 'shelfPrint', name: 'Large black frame', where: 'The bookshelf, middle', ratio: 1.36 },
  { id: 'shelfSmall', name: 'Small black frame', where: 'The bookshelf, in front of the large one', ratio: 0.75 },
];
export const slotOf = (id: string) => SLOTS.find((s) => s.id === id);

// One photo as it is kept: the names of its two files, and the point to keep in sight.
export type KeptPhoto = { file: string; original: string; at: At };
export type Kept = Record<string, KeptPhoto>;

export const PUBLIC_ROOM = 'https://media.visheshvs.com/room';
// What the room is told: only the photos whose place is still in the room.
export function photosFrom(kept: Kept, base: string): RoomPhotos {
  return Object.fromEntries(Object.entries(kept).filter(([id]) => slotOf(id)).map(([id, p]) => [id, { src: `${base}/${p.file}`, at: p.at }]));
}

// The part of an image (x, y, width, height) that fills a surface w by h, with `at` as near the
// middle as the image's edges allow.
export function coverCrop(iw: number, ih: number, w: number, h: number, at: At = [0.5, 0.5]): [number, number, number, number] {
  const k = Math.max(w / iw, h / ih), cw = w / k, ch = h / k;
  const place = (point: number, whole: number, part: number) => Math.min(whole - part, Math.max(0, point * whole - part / 2));
  return [place(at[0], iw, cw), place(at[1], ih, ch), cw, ch];
}
