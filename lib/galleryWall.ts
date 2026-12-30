// The gallery wall: Vishesh's single photographs, framed, on the right wall of the room (GLOSSARY.md). The
// wall is one file, content/gallery-wall.json, written by the Designer on the Mac and read by the site.
// Plain functions and tables, used by the Designer's canvas, the 3D room and the Photo Gallery page.
// Everything on the wall is measured in centimetres, from the top left corner of the part that is free.
import type { At } from './roomPictures.ts';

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
    photo: cleanPhoto(f.photo), title: text(f.title, 120), caption: text(f.caption, 400), place: text(f.place, 120),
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
