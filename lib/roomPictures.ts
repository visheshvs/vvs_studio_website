// Vishesh's own photos in the 3D room: which places take one, and the sums to fit it. Plain
// functions and one table, used by the room, by the computer's desktop and by the local page
// /designer/pictures that takes the photos in.
import type { StopId } from './studioHotspots.ts';

export type At = [number, number];                 // the point of the photo to keep in the middle, 0 to 1 each way
export type Season = 'spring' | 'summer' | 'autumn' | 'winter';
export const SEASONS: Season[] = ['spring', 'summer', 'autumn', 'winter'];
// One photo as the room is told of it. `zoom` (1 to MAX_ZOOM) shows a smaller part of it, larger;
// without it the photo fills its place as it always has. `season` keeps it for that time of year.
export type RoomShot = { src: string; at?: At; zoom?: number; season?: Season };
// A place's photo, and the others that take turns with it (`more`), in the order Vishesh set.
export type RoomPhoto = RoomShot & { more?: RoomShot[] };
export type RoomPhotos = Record<string, RoomPhoto>; // by slot

// `ratio` is the shape the place shows, width over height (room.js, addFrame and the monitor).
// `stop` is where the room's camera sees the place best.
export type Slot = { id: string; name: string; where: string; ratio: number; stop: StopId };
export const SLOTS: Slot[] = [
  { id: 'wallpaper', name: 'Desktop background', where: 'The computer, on its screen and when it is open', ratio: 16 / 9, stop: 'computer' },
  { id: 'deskPhoto', name: 'Frame above the computer', where: 'The narrow upright frame on the wall', ratio: 0.53, stop: 'computer' },
  { id: 'shelfPrint', name: 'Large black frame', where: 'The bookshelf, middle', ratio: 1.36, stop: 'shelf' },
  { id: 'shelfSmall', name: 'Small black frame', where: 'The bookshelf, in front of the large one', ratio: 0.75, stop: 'shelf' },
];
export const slotOf = (id: string) => SLOTS.find((s) => s.id === id);

// One photo as it is kept: the names of its two files, the point to keep in sight, and, only when
// they were set, its zoom and its season.
export type Shot = { file: string; original: string; at: At; zoom?: number; season?: Season };
// A place as it is kept. It began as one photo and still reads as one: the photos added to the
// place afterwards are in `more`, so a list written before there could be several loads as it is.
export type KeptPhoto = Shot & { more?: Shot[] };
export type Kept = Record<string, KeptPhoto>;

// A place's photos as one list in their order, and the list as a place again.
export function shotsOf(place?: KeptPhoto): Shot[] {
  if (!place) return [];
  const { more, ...first } = place;
  return [first, ...(more ?? [])];
}
export function placeOf(shots: Shot[]): KeptPhoto | undefined {
  const [first, ...more] = shots;
  return first && (more.length ? { ...first, more } : first);
}
// The kept list with one place's photos changed. A place left without any is taken off the list.
export function withShots(kept: Kept, slot: string, shots: Shot[]): Kept {
  const { [slot]: _, ...rest } = kept, place = placeOf(shots);
  return place ? { ...kept, [slot]: place } : rest;
}

export const MAX_ZOOM = 4;
const unit = (n: unknown) => Math.round(Math.min(1, Math.max(0, Number(n) || 0)) * 1000) / 1000;
// What may be changed on a photo, made safe: the point inside the photo, the zoom between 1 and
// MAX_ZOOM (1 is no zoom, so it is not written down), the season one of the four or none.
export function changed(shot: Shot, change: { at?: unknown; zoom?: unknown; season?: unknown }): Shot {
  const { zoom: oldZoom, season: oldSeason, ...next } = shot;
  if (Array.isArray(change.at)) next.at = [unit(change.at[0]), unit(change.at[1])];
  const zoom = 'zoom' in change ? Math.round(Math.min(MAX_ZOOM, Math.max(1, Number(change.zoom) || 1)) * 100) / 100 : oldZoom;
  const season = 'season' in change ? SEASONS.find((s) => s === change.season) : oldSeason;
  return { ...next, ...(zoom && zoom > 1 ? { zoom } : {}), ...(season ? { season } : {}) };
}

export const PUBLIC_ROOM = 'https://media.visheshvs.com/room';
// What the room is told: only the photos whose place is still in the room.
const told = (p: Shot, base: string): RoomShot => ({ src: `${base}/${p.file}`, at: p.at, ...(p.zoom ? { zoom: p.zoom } : {}), ...(p.season ? { season: p.season } : {}) });
export function photosFrom(kept: Kept, base: string): RoomPhotos {
  return Object.fromEntries(Object.entries(kept).filter(([id]) => slotOf(id)).map(([id, p]) => [id, { ...told(p, base), ...(p.more?.length ? { more: p.more.map((m) => told(m, base)) } : {}) }]));
}

// The season on a day, as it is in the northern hemisphere: spring is March to May.
export const seasonOn = (date: Date): Season => SEASONS[Math.floor(((date.getMonth() + 10) % 12) / 3)];
// The photo a place shows on a day, out of its list: the same one all day and the next one the day
// after, by the visitor's own calendar. When some of them are for the season it is, only those take turns.
// Otherwise the ones for any time of year do, so that a winter photo is not shown in summer; and when
// every photo is for another season, all of them, so that the place is not left without one.
export function pickForDay<T extends { season?: Season }>(list: T[], date: Date): T | undefined {
  const season = seasonOn(date), inSeason = list.filter((p) => p.season === season), anyTime = list.filter((p) => !p.season);
  const turn = inSeason.length ? inSeason : anyTime.length ? anyTime : list;
  const day = Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
  return turn[day % turn.length];
}
// The room's photos for a day: each place with several is given the one whose turn it is. A room
// where no place has several is handed back as it came.
export function photosForDay(photos: RoomPhotos, date: Date): RoomPhotos {
  if (!Object.values(photos).some((p) => p.more?.length)) return photos;
  return Object.fromEntries(Object.entries(photos).map(([id, { more, ...first }]) => [id, more?.length ? pickForDay([first, ...more], date)! : first]));
}
// The part of an image (x, y, width, height) that fills a surface w by h, with `at` as near the
// middle as the image's edges allow. `zoom` takes a part that many times smaller each way: 1, or
// none, is the largest part that fits, as before there was a zoom.
export function coverCrop(iw: number, ih: number, w: number, h: number, at: At = [0.5, 0.5], zoom = 1): [number, number, number, number] {
  const k = Math.max(w / iw, h / ih) * Math.min(MAX_ZOOM, Math.max(1, zoom || 1)), cw = w / k, ch = h / k;
  const place = (point: number, whole: number, part: number) => Math.min(whole - part, Math.max(0, point * whole - part / 2));
  return [place(at[0], iw, cw), place(at[1], ih, ch), cw, ch];
}

// What was in a place before: the photos taken out or replaced, newest first, so that one can be
// put back. `instead` is the photo that took its place, when one did.
export type Gone = Shot & { instead?: string };
export type Past = Record<string, Gone[]>;
export const PAST_KEPT = 5;
// The history with more photos that left a place. One that is already there moves to the front.
export function remembered(past: Past, slot: string, gone: Gone[]): Past {
  if (!gone.length) return past;
  const names = new Set(gone.map((g) => g.file));
  return { ...past, [slot]: [...gone, ...(past[slot] ?? []).filter((g) => !names.has(g.file))].slice(0, PAST_KEPT) };
}
// Puts the newest photo of a place's history back. It takes its old place again if the photo that
// replaced it is still there (which then goes into the history, so the two can be swapped back
// and forth); otherwise it joins the end of the place's photos.
export function putBack(kept: Kept, past: Past, slot: string): { kept: Kept; past: Past } | null {
  const [back, ...older] = past[slot] ?? [];
  if (!back) return null;
  const { instead, ...shot } = back, shots = shotsOf(kept[slot]).filter((s) => s.file !== shot.file), i = shots.findIndex((s) => s.file === instead);
  const out = i >= 0 ? shots.splice(i, 1, shot) : (shots.push(shot), []);
  return { kept: withShots(kept, slot, shots), past: remembered({ ...past, [slot]: older }, slot, out.map((s) => ({ ...s, instead: shot.file }))) };
}
