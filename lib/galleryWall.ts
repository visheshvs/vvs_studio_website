// The gallery wall: Vishesh's single photographs, framed, on the right wall of the room (GLOSSARY.md). The
// wall is one file, content/gallery-wall.json, written by the Designer on the Mac and read by the site.
// Plain functions and tables, used by the Designer's canvas, the 3D room and the Photo Gallery page.
// Everything on the wall is measured in centimetres, from the top left corner of the part that is free.
import { align, type Way } from './photobook/layout.ts';
import type { At } from './roomPictures.ts';
export type { Way };

// The free part of the wall in the room's own metres: from the paper lantern (z0) to the projector's
// picture (z1), and from just above the speakers to just under the ceiling. Seen from the room, z
// runs to the right.
export const WALL = { x: 2.3, z0: 0.55, z1: 3.05, y0: 1.05, y1: 2.45 };
export const WALL_W = Math.round((WALL.z1 - WALL.z0) * 100), WALL_H = Math.round((WALL.y1 - WALL.y0) * 100);
export const MOST = 16;

// The shape of the photo a frame shows, width to height. A frame is made bigger or smaller, never stretched.
export const SHAPES = ['1:1', '4:5', '5:4', '3:4', '4:3', '2:3', '3:2', '5:7', '7:5', '16:9', '9:16'] as const;
export type Shape = (typeof SHAPES)[number];
export const ratioOf = (shape: Shape) => { const [w, h] = shape.split(':').map(Number); return w / h; };

// The shape nearest to a photo's own.
export const nearestShape = (width: number, height: number) => SHAPES.reduce((a, b) => (Math.abs(Math.log(ratioOf(b) * height / width)) < Math.abs(Math.log(ratioOf(a) * height / width)) ? b : a));

// A colour is one of these names, or any other as #rrggbb.
export const MATS: Record<string, { name: string; hex: string }> = {
  white: { name: 'White', hex: '#ffffff' }, offwhite: { name: 'Off-white', hex: '#f3efe6' }, black: { name: 'Black', hex: '#1b1b1c' },
};
export const BARS: Record<string, { name: string; hex: string }> = {
  black: { name: 'Black', hex: '#1b1b1c' }, white: { name: 'White', hex: '#f4f3ef' }, oak: { name: 'Oak', hex: '#c39a66' }, walnut: { name: 'Walnut', hex: '#6b4630' },
};
const isHex = (s: unknown): s is string => typeof s === 'string' && /^#[0-9a-f]{6}$/i.test(s);
export const hexOf = (table: typeof MATS, color: string) => (Object.hasOwn(table, color) ? table[color].hex : color);

// `file` is the web copy and `small` a smaller one, for the room while the whole wall is in view.
// `up` says both are on the media site; until then the photo is on the Mac only and visitors don't see its frame.
export type WallPhoto = { file: string; small: string; original: string; width: number; height: number; at: At; up?: boolean };
export type Frame = {
  id: string;
  shape: Shape;
  x: number; y: number;   // the frame's own top left corner
  width: number;          // how wide the photo shows, without the mat and the frame round it
  mat: string | null;     // null is no mat
  color: string;
  photo?: WallPhoto;
  title?: string; caption?: string; place?: string; year?: number;
  camera?: string;        // what the photo was taken with, for the label
};
// `order` is there once the walk has been arranged by hand; until then it goes left to right.
// `remove` names files that are still on the media site though no frame has them any more.
export type Wall = { frames: Frame[]; order?: string[]; remove?: string[] };
export const EMPTY_WALL: Wall = { frames: [] };

// ---- sizes ----

export const BAR = 1.6;            // how wide the frame itself is
const MAT = 0.14;                  // the mat, as a share of the photo's shorter side
export const SMALLEST = 10;        // the photo's shorter side is never less than this
const short = (shape: Shape, width: number) => Math.min(width, width / ratioOf(shape));
export const matOf = (f: Pick<Frame, 'shape' | 'width' | 'mat'>) => (f.mat ? MAT * short(f.shape, f.width) : 0);

export type Box = { x: number; y: number; w: number; h: number };
type Sized = Pick<Frame, 'shape' | 'width' | 'mat'>;
// The whole frame, from outer edge to outer edge.
export function sizeOf(f: Sized) {
  const round = 2 * (matOf(f) + BAR);
  return { w: f.width + round, h: f.width / ratioOf(f.shape) + round };
}
export const boxOf = (f: Sized & Pick<Frame, 'x' | 'y'>): Box => ({ x: f.x, y: f.y, ...sizeOf(f) });
// The photo's width in a frame that measures `long` from outer edge to outer edge, across or (way 'h') down.
export function widthFor(f: Pick<Frame, 'shape' | 'mat'>, long: number, way: 'w' | 'h' = 'w') {
  return (long - 2 * BAR) / ((way === 'w' ? 1 : 1 / ratioOf(f.shape)) + (f.mat ? 2 * MAT * short(f.shape, 1) : 0));
}
export const smallestWidth = (shape: Shape) => SMALLEST * Math.max(1, ratioOf(shape));

// ---- what may hang where ----

const HAIR = 0.05; // half a millimetre: frames may touch
export const overlap = (a: Box, b: Box) => a.x < b.x + b.w - HAIR && b.x < a.x + a.w - HAIR && a.y < b.y + b.h - HAIR && b.y < a.y + a.h - HAIR;
export const onWall = (b: Box) => b.x >= -HAIR && b.y >= -HAIR && b.x + b.w <= WALL_W + HAIR && b.y + b.h <= WALL_H + HAIR;
export const fits = (f: Frame, frames: Frame[]) => {
  const box = boxOf(f);
  return f.width >= smallestWidth(f.shape) - HAIR && onWall(box) && !frames.some((o) => o.id !== f.id && overlap(box, boxOf(o)));
};

// What is wrong with a wall, in words for the Designer, or null.
export function whyNot(frames: Frame[]): string | null {
  if (frames.length > MOST) return `The wall takes ${MOST} frames at most`;
  if (new Set(frames.map((f) => f.id)).size !== frames.length) return 'Two frames have the same name';
  for (const f of frames) {
    if (f.width < smallestWidth(f.shape) - HAIR) return 'A frame is too small';
    if (!onWall(boxOf(f))) return 'A frame hangs over the edge of the wall';
    if (!fits(f, frames)) return 'Two frames overlap';
  }
  return null;
}

// The first free place for a new frame, looking from the middle of the wall outwards, or null.
export function freePlace(f: Omit<Frame, 'x' | 'y'>, frames: Frame[], gap = 5): { x: number; y: number } | null {
  const { w, h } = sizeOf(f), wide = { ...f, x: 0, y: 0 };
  const taken = frames.map((o) => { const b = boxOf(o); return { x: b.x - gap, y: b.y - gap, w: b.w + 2 * gap, h: b.h + 2 * gap }; });
  let best: { x: number; y: number } | null = null, near = Infinity;
  for (let y = 0; y <= WALL_H - h; y += 1) for (let x = 0; x <= WALL_W - w; x += 1) {
    const far = Math.hypot(x + w / 2 - WALL_W / 2, 1.5 * (y + h / 2 - WALL_H / 2));
    if (far < near && !taken.some((t) => overlap({ ...boxOf(wide), x, y }, t))) { near = far; best = { x, y }; }
  }
  return best;
}

// ---- lining up ----

// While a frame is dragged, its edges and its middle catch on the edges and middles of the others and
// of the wall, and on a place `GAP` away from a neighbour. The answer is the nudged corner and the lines to draw.
export const GAP = 5;
export type Guide = { at: number; way: 'x' | 'y' };
export function snap(box: Box, others: Box[], reach = 1.5): { x: number; y: number; guides: Guide[] } {
  const guides: Guide[] = [];
  const one = (way: 'x' | 'y') => {
    const size = way === 'x' ? 'w' : 'h', from = box[way], long = box[size], whole = way === 'x' ? WALL_W : WALL_H;
    // Each candidate: where a line is, and where the box's corner would be if it caught on it.
    const found: { at: number; to: number }[] = [{ at: whole / 2, to: (whole - long) / 2 }];
    for (const o of others) {
      const a = o[way], b = a + o[size], mid = (a + b) / 2;
      found.push({ at: a, to: a }, { at: b, to: b - long }, { at: mid, to: mid - long / 2 }, { at: b + GAP, to: b + GAP }, { at: a - GAP, to: a - GAP - long });
    }
    const best = found.reduce((p, q) => (Math.abs(q.to - from) < Math.abs(p.to - from) - 1e-9 ? q : p));
    if (Math.abs(best.to - from) > reach) return from;
    guides.push({ at: best.at, way });
    return best.to;
  };
  return { x: one('x'), y: one('y'), guides };
}

// ---- walking the wall ----

export function leftToRight(frames: Frame[]): string[] {
  const middle = (f: Frame) => { const b = boxOf(f); return [b.x + b.w / 2, b.y + b.h / 2]; };
  return [...frames].sort((a, b) => { const [ax, ay] = middle(a), [bx, by] = middle(b); return Math.abs(ax - bx) > 1 ? ax - bx : ay - by; }).map((f) => f.id);
}
// The frames in the order they are walked. One hung after the order was arranged comes last.
export function inOrder(wall: Wall): Frame[] {
  const known = (wall.order ?? leftToRight(wall.frames)).flatMap((id) => wall.frames.find((f) => f.id === id) ?? []);
  return [...known, ...wall.frames.filter((f) => !known.includes(f))];
}
// The one before (-1) or after (1), round and round.
export function nextId(ids: string[], id: string, way: number): string {
  const at = ids.indexOf(id);
  return at < 0 ? ids[0] : ids[(at + way + ids.length) % ids.length];
}

// ---- a wall as it is kept ----

const num = (n: unknown) => Math.round((Number(n) || 0) * 100) / 100;
const text = (s: unknown, most: number) => (typeof s === 'string' ? s.trim().slice(0, most) : '') || undefined;
const FILE = /^[a-z0-9-]+\.[a-z0-9]{1,5}$/;
const share = (n: unknown) => Math.round(Math.min(1, Math.max(0, Number(n) || 0)) * 1000) / 1000;

function cleanPhoto(p: Partial<WallPhoto> | undefined): WallPhoto | undefined {
  if (!p || ![p.file, p.small, p.original].every((f) => typeof f === 'string' && FILE.test(f)) || !(Number(p.width) > 0) || !(Number(p.height) > 0)) return undefined;
  return { file: p.file!, small: p.small!, original: p.original!, width: Number(p.width), height: Number(p.height), at: [share(p.at?.[0] ?? 0.5), share(p.at?.[1] ?? 0.5)], ...(p.up ? { up: true } : {}) };
}
function cleanFrame(f: Partial<Frame>): Frame {
  if (!/^[a-z0-9-]{1,40}$/.test(f.id ?? '')) throw new Error('A frame has no name');
  if (!SHAPES.includes(f.shape as Shape)) throw new Error('A frame has an unknown shape');
  const year = Number(f.year), mat = f.mat ?? null, color = f.color ?? '';
  const out: Frame = {
    id: f.id!, shape: f.shape!, x: num(f.x), y: num(f.y), width: num(f.width),
    mat: mat === null || Object.hasOwn(MATS, mat) || isHex(mat) ? mat : 'offwhite',
    color: Object.hasOwn(BARS, color) || isHex(color) ? color : 'black',
    photo: cleanPhoto(f.photo), title: text(f.title, 120), caption: text(f.caption, 400), place: text(f.place, 120), camera: text(f.camera, 80),
    year: Number.isInteger(year) && year >= 1800 && year <= 2100 ? year : undefined,
  };
  return JSON.parse(JSON.stringify(out)); // leaves out what is not there
}
// Checks what the Designer sent. `before` is what the file holds: only it knows which photos are on the media site.
export function cleanWall(input: unknown, before: Wall = EMPTY_WALL): Wall {
  const given = input as Partial<Wall> | null;
  if (!Array.isArray(given?.frames)) throw new Error('The wall did not arrive');
  const frames = given.frames.map(cleanFrame), wrong = whyNot(frames);
  if (wrong) throw new Error(wrong);
  const online = new Set([...(before.remove ?? []), ...before.frames.flatMap((f) => (f.photo?.up ? [f.photo.file, f.photo.small] : []))]);
  for (const { photo } of frames) if (photo) { delete photo.up; if (online.has(photo.file) && online.has(photo.small)) photo.up = true; }
  const used = new Set(frames.flatMap((f) => (f.photo ? [f.photo.file, f.photo.small] : [])));
  const remove = [...online].filter((file) => !used.has(file));
  const order = Array.isArray(given.order) ? [...new Set(given.order)].filter((id) => frames.some((f) => f.id === id)) : null;
  return { frames, ...(order?.length ? { order } : {}), ...(remove.length ? { remove } : {}) };
}

// ---- several frames at once ----

// The named frames, all moved by the same amount.
export const shift = (frames: Frame[], ids: string[], dx: number, dy: number): Frame[] => frames.map((f) => (ids.includes(f.id) ? { ...f, x: num(f.x + dx), y: num(f.y + dy) } : f));
// The box round several frames.
export function around(frames: (Sized & Pick<Frame, 'x' | 'y'>)[]): Box {
  const boxes = frames.map(boxOf), x = Math.min(...boxes.map((b) => b.x)), y = Math.min(...boxes.map((b) => b.y));
  return { x, y, w: Math.max(...boxes.map((b) => b.x + b.w)) - x, h: Math.max(...boxes.map((b) => b.y + b.h)) - y };
}
// Lines the named frames up with each other, or spaces them evenly (across, down), by the same rule as the
// photobook Designer. One frame alone lines up with the wall. The answer may not hang: ask whyNot.
export function lineUp(frames: Frame[], ids: string[], way: Way): Frame[] {
  const chosen = frames.filter((f) => ids.includes(f.id)), placed = align(chosen.map(boxOf), way, { x: 0, y: 0, w: WALL_W, h: WALL_H });
  return frames.map((f) => { const i = chosen.indexOf(f); return i < 0 ? f : { ...f, x: num(placed[i].x), y: num(placed[i].y) }; });
}

// Two frames change photos. The label goes with its photo, since it tells about the photo; the frame
// keeps its place, its size, its shape and its colours.
const ABOUT = ['photo', 'title', 'caption', 'place', 'year', 'camera'] as const;
export function swapPhotos(frames: Frame[], a: string, b: string): Frame[] {
  const one = frames.find((f) => f.id === a), other = frames.find((f) => f.id === b);
  if (!one || !other || one === other) return frames;
  const carry = (to: Frame, from: Frame) => { const out: Record<string, unknown> = { ...to }; for (const key of ABOUT) { delete out[key]; if (from[key] !== undefined) out[key] = from[key]; } return out as Frame; };
  return frames.map((f) => (f === one ? carry(one, other) : f === other ? carry(other, one) : f));
}

// What a photo's own data says, and what of it a frame's label still lacks. What is typed already stays.
export type Facts = { taken?: string; year?: number; camera?: string };
export function missing(f: Pick<Frame, 'year' | 'camera'>, facts: Facts): Pick<Frame, 'year' | 'camera'> {
  return { ...(f.year === undefined && facts.year ? { year: facts.year } : {}), ...(!f.camera && facts.camera ? { camera: facts.camera.slice(0, 80) } : {}) };
}

// ---- arrangements ----

// Ready-made ones, as a place to start from. Every frame keeps its photo, its colours and its shape.
export const READY = { grid: 'Grid', row: 'Row', salon: 'Salon' } as const;
export type Ready = keyof typeof READY;
const GAPS = [GAP, 3, 1.5]; // between the frames, and as much again from the wall's edges
const MOST_SIDE = 50; // a frame in a grid or a row is never longer than this
const sized = (f: Frame, width: number) => ({ ...f, width: Math.floor(width * 100) / 100 });
const roomy = (f: Frame) => f.width >= smallestWidth(f.shape) - HAIR;

// Equal squares in rows, each frame as big as its square lets it be, the last row in the middle.
function grid(frames: Frame[]): Frame[] | null {
  const n = frames.length;
  let best: { side: number; across: number; gap: number } | null = null;
  for (const gap of GAPS) {
    for (let across = 1; across <= n; across++) {
      const down = Math.ceil(n / across), side = Math.min(MOST_SIDE, (WALL_W - (across + 1) * gap) / across, (WALL_H - (down + 1) * gap) / down);
      if ((!best || side > best.side + HAIR) && frames.every((f) => roomy(sized(f, Math.min(widthFor(f, side), widthFor(f, side, 'h')))))) best = { side, across, gap };
    }
    if (best) break;
  }
  if (!best) return null;
  const { side, across, gap } = best, down = Math.ceil(n / across), top = (WALL_H - down * side - (down - 1) * gap) / 2;
  return frames.map((f, i) => {
    const row = Math.floor(i / across), inRow = Math.min(across, n - row * across), left = (WALL_W - inRow * side - (inRow - 1) * gap) / 2;
    const fitted = sized(f, Math.min(widthFor(f, side), widthFor(f, side, 'h'))), { w, h } = sizeOf(fitted);
    return { ...fitted, x: num(left + (i % across) * (side + gap) + (side - w) / 2), y: num(top + row * (side + gap) + (side - h) / 2) };
  });
}
// One line at one height, in the middle of the wall.
function row(frames: Frame[]): Frame[] | null {
  const at = (high: number) => frames.map((f) => sized(f, widthFor(f, high, 'h')));
  const long = (high: number, gap: number) => at(high).reduce((sum, f) => sum + sizeOf(f).w, 0) + (frames.length - 1) * gap;
  const least = Math.max(...frames.map((f) => sizeOf({ ...f, width: smallestWidth(f.shape) }).h)) + 0.01;
  for (const gap of GAPS) {
    const room = WALL_W - 2 * gap;
    if (long(least, gap) > room) continue;
    let low = least, high = Math.min(MOST_SIDE, WALL_H - 2 * gap);
    if (long(high, gap) > room) { for (let i = 0; i < 40; i++) { const mid = (low + high) / 2; if (long(mid, gap) > room) high = mid; else low = mid; } high = low; }
    let x = (WALL_W - long(high, gap)) / 2;
    return at(high).map((f) => { const { w, h } = sizeOf(f), placed = { ...f, x: num(x), y: num((WALL_H - h) / 2) }; x += w + gap; return placed; });
  }
  return null;
}
// A loose cluster round the middle: the biggest first, each next one in the free place nearest the middle.
// The frames keep their sizes, and all get smaller together only where the wall is too full.
function salon(frames: Frame[]): Frame[] | null {
  const bigFirst = [...frames].sort((a, b) => sizeOf(b).w * sizeOf(b).h - sizeOf(a).w * sizeOf(a).h);
  for (let scale = 1; scale > 0.2; scale *= 0.9) {
    const placed: Frame[] = [];
    for (const f of bigFirst) {
      const smaller = sized(f, Math.max(smallestWidth(f.shape), f.width * scale)), place = freePlace(smaller, placed);
      if (!place) break;
      placed.push({ ...smaller, ...place });
    }
    if (placed.length < frames.length) continue;
    const box = around(placed), dx = (WALL_W - box.w) / 2 - box.x, dy = (WALL_H - box.h) / 2 - box.y;
    return frames.map((f) => { const p = placed.find((o) => o.id === f.id)!; return { ...p, x: num(p.x + dx), y: num(p.y + dy) }; });
  }
  return null;
}
// The wall's frames in a ready-made arrangement, in the order they are walked, or null where they cannot all hang so.
export function arrange(wall: Wall, how: Ready): Frame[] | null {
  if (!wall.frames.length) return null;
  const laid = { grid, row, salon }[how](inOrder(wall));
  if (!laid) return null;
  const out = wall.frames.map((f) => laid.find((o) => o.id === f.id)!);
  return whyNot(out) ? null : out;
}

// A saved arrangement: where each frame hung and how big it was. Working material of the Designer, kept
// on the Mac beside the photos (lib/galleryWallStore.ts), not part of the site.
export type Place = Pick<Frame, 'id' | 'x' | 'y' | 'width'>;
export type Arrangement = { id: string; name: string; places: Place[] };
export const MOST_SAVED = 30;
export const placesOf = (frames: Frame[]): Place[] => frames.map(({ id, x, y, width }) => ({ id, x, y, width }));
// Is this how the wall hangs now?
export const isOnWall = (frames: Frame[], places: Place[]) => places.length > 0 && frames.length > 0 && frames.every((f) => { const p = places.find((o) => o.id === f.id); return !!p && Math.abs(p.x - f.x) < HAIR && Math.abs(p.y - f.y) < HAIR && Math.abs(p.width - f.width) < HAIR; });
// Back to a saved arrangement. Only frames that still exist are moved and sized; none is taken down, and
// none loses its photo. A frame hung since then keeps its place, or where that is taken now, gets the
// nearest free one. Null where the frames can no longer all hang so.
export function backTo(frames: Frame[], places: Place[]): Frame[] | null {
  const known = (f: Frame) => places.find((p) => p.id === f.id);
  const settled = frames.flatMap((f) => { const p = known(f); return p ? [{ ...f, x: num(p.x), y: num(p.y), width: num(p.width) }] : []; });
  if (whyNot(settled)) return null;
  for (const f of frames.filter((o) => !known(o))) {
    const place = fits(f, [...settled, f]) ? f : freePlace(f, settled) ?? freePlace(f, settled, 0);
    if (!place) return null;
    settled.push({ ...f, x: place.x, y: place.y });
  }
  return frames.map((f) => settled.find((o) => o.id === f.id)!);
}
// Checks the saved arrangements before they are kept.
export function cleanArrangements(input: unknown): Arrangement[] {
  if (!Array.isArray(input)) throw new Error('The arrangements did not arrive');
  if (input.length > MOST_SAVED) throw new Error(`${MOST_SAVED} saved arrangements at most. Remove one first`);
  const list = input.map((a: Partial<Arrangement> | null): Arrangement => {
    const name = text(a?.name, 60);
    if (!/^[a-z0-9-]{1,40}$/.test(a?.id ?? '') || !Array.isArray(a?.places)) throw new Error('An arrangement did not arrive whole');
    if (!name) throw new Error('An arrangement needs a name');
    return { id: a!.id!, name, places: a!.places!.filter((p) => /^[a-z0-9-]{1,40}$/.test(p?.id ?? '') && Number(p.width) > 0).slice(0, MOST).map((p) => ({ id: p.id, x: num(p.x), y: num(p.y), width: num(p.width) })) };
  });
  if (new Set(list.map((a) => a.id)).size !== list.length) throw new Error('Two arrangements have the same name');
  return list;
}

// ---- what the site shows ----

export const PUBLIC_WALL = 'https://media.visheshvs.com/gallery';
// One frame as the room and the Photo Gallery page get it, in walking order.
export type Hung = Omit<Frame, 'photo'> & { photo: { src: string; small: string; width: number; height: number; at: At } };
// `all` is for the Mac: it shows the photos that are not uploaded yet too.
export const hungFrom = (wall: Wall, base: string, all = false): Hung[] => inOrder(wall).flatMap(({ photo, ...f }) => (
  photo && (all || photo.up) ? [{ ...f, photo: { src: `${base}/${photo.file}`, small: `${base}/${photo.small}`, width: photo.width, height: photo.height, at: photo.at } }] : []));

// What a frame is called where it has to be said in words.
export const nameOf = (f: Pick<Frame, 'title' | 'place'>, n: number) => f.title ?? (f.place ? `Photo from ${f.place}` : `Photo ${n}`);
// The small line under a caption: the place and the year.
export const whereWhen = (f: Pick<Frame, 'place' | 'year'>) => [f.place, f.year].filter(Boolean).join(', ');

// Where a frame is in the room: its corners (top left, top right, bottom right, bottom left), in metres.
export function cornersOf(f: Sized & Pick<Frame, 'x' | 'y'>): [number, number, number][] {
  const { x, y, w, h } = boxOf(f), z0 = WALL.z0 + x / 100, z1 = z0 + w / 100, top = WALL.y1 - y / 100, foot = top - h / 100;
  return [[WALL.x, top, z0], [WALL.x, top, z1], [WALL.x, foot, z1], [WALL.x, foot, z0]];
}
