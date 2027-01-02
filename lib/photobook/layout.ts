// What the Designer does to frames and words: resizing, lining up, copying, and laying out photos by itself.
import { newId, newPage, newPhoto, photoRatio, type Element, type Page, type Photobook } from './model.ts';

export type Box = { x: number; y: number; w: number; h: number };
// A page on screen, and how many page widths it sits from the left.
export type Slot = { pageId: string; offset: number };

// A resized box, put back into its proportions (`ratio`: height for one of width). The side or corner
// across from the handle stays; with a side handle, the middle of the other two sides does.
export function keepRatio(start: Box, next: Box, handle: string, ratio: number): Box {
  const upright = handle === 'n' || handle === 's';
  const w = upright ? next.h / ratio : next.w;
  const h = w * ratio;
  const along = (from: number, size: number, now: number, first: boolean, last: boolean) => (first ? from + size - now : last ? from : from + (size - now) / 2);
  return { x: along(start.x, start.w, w, handle.includes('w'), handle.includes('e')), y: along(start.y, start.h, h, handle.includes('n'), handle.includes('s')), w, h };
}

export type Way = 'left' | 'centre' | 'right' | 'top' | 'middle' | 'bottom' | 'across' | 'down';

// Lines boxes up with each other, or spaces them evenly (across, down). One box alone lines up with `page`.
export function align(boxes: Box[], way: Way, page: Box = { x: 0, y: 0, w: 1, h: 1 }): Box[] {
  const over = way === 'left' || way === 'centre' || way === 'right' || way === 'across';
  const [at, size] = over ? (['x', 'w'] as const) : (['y', 'h'] as const);
  const group = boxes.length > 1 ? boxes : [page];
  const from = Math.min(...group.map((b) => b[at]));
  const to = Math.max(...group.map((b) => b[at] + b[size]));
  if (way === 'across' || way === 'down') {
    if (boxes.length < 3) return boxes;
    const order = boxes.map((_, i) => i).sort((a, b) => boxes[a][at] + boxes[a][size] / 2 - boxes[b][at] - boxes[b][size] / 2);
    const gap = (to - from - boxes.reduce((sum, b) => sum + b[size], 0)) / (boxes.length - 1);
    const out = [...boxes];
    let next = from;
    for (const i of order) {
      out[i] = { ...boxes[i], [at]: next };
      next += boxes[i][size] + gap;
    }
    return out;
  }
  const part = way === 'left' || way === 'top' ? 0 : way === 'right' || way === 'bottom' ? 1 : 0.5;
  return boxes.map((b) => ({ ...b, [at]: from + (to - from - b[size]) * part }));
}

const eachPage = (book: Photobook, edit: (page: Page) => Page): Photobook => ({ ...book, front: edit(book.front), back: edit(book.back), pages: book.pages.map(edit) });

export const editElements = (book: Photobook, ids: string[], edit: (e: Element) => Element): Photobook =>
  eachPage(book, (p) => (p.elements.some((e) => ids.includes(e.id)) ? { ...p, elements: p.elements.map((e) => (ids.includes(e.id) ? edit(e) : e)) } : p));

export const removeElements = (book: Photobook, ids: string[]): Photobook =>
  eachPage(book, (p) => (p.elements.some((e) => ids.includes(e.id)) ? { ...p, elements: p.elements.filter((e) => !ids.includes(e.id)) } : p));

// Hands each element to whichever page on screen holds its middle. One that lies exactly across stays.
export function rehome(book: Photobook, slots: Slot[], ids: string[]): Photobook {
  let next = book;
  for (const from of slots) {
    const page = [book.front, book.back, ...book.pages].find((p) => p.id === from.pageId);
    for (const e of page?.elements ?? []) {
      if (!ids.includes(e.id)) continue;
      const middle = e.x + from.offset + e.w / 2;
      const to = slots.find((s) => middle > s.offset && middle < s.offset + 1);
      if (!to || to.pageId === from.pageId) continue;
      const moved = { ...e, x: e.x + from.offset - to.offset };
      next = eachPage(removeElements(next, [e.id]), (p) => (p.id === to.pageId ? { ...p, elements: [...p.elements, moved] } : p));
    }
  }
  return next;
}

// What was copied: each element, and whether it came from a right-hand page (which decides where one lying across goes).
export type Copied = { element: Element; right: boolean }[];

// New elements from copied ones. Beside an original on the same page they come a little lower to the right.
export function pasted(copied: Copied, page: Page, right: boolean): Element[] {
  const beside = (e: Element) => page.elements.some((o) => o.type === e.type && Math.abs(o.x - e.x) < 0.005 && Math.abs(o.y - e.y) < 0.005);
  const placed = copied.map(({ element: e, right: was }) => ({ ...e, id: newId(), x: e.x + (e.x < -0.02 || e.x + e.w > 1.02 ? Number(was) - Number(right) : 0) }));
  let step = 0;
  while (step < 20 && placed.some((e) => beside({ ...e, x: e.x + step * 0.03, y: e.y + step * 0.03 }))) step++;
  return placed.map((e) => ({ ...e, x: e.x + step * 0.03, y: e.y + step * 0.03 }));
}

// How often each photo is placed.
export function photoUses(book: Photobook): Map<string, number> {
  const uses = new Map<string, number>();
  for (const page of [book.front, ...book.pages, book.back]) for (const e of page.elements) if (e.type === 'photo' && e.photoId) uses.set(e.photoId, (uses.get(e.photoId) ?? 0) + 1);
  return uses;
}

// ---- Laying out photos by itself

export const PACES = [
  { id: 'calm', label: 'Calm: one photo a page' },
  { id: 'mixed', label: 'Mixed: one or two, some full pages' },
  { id: 'full', label: 'Full: up to four a page' },
] as const;
export type Pace = (typeof PACES)[number]['id'];

const EDGE = 0.08;
const BETWEEN = 0.03;

// The largest box of the photo's proportions in the middle of a cell.
function within(cell: Box, ratio: number): Box {
  const w = Math.min(cell.w, cell.h / ratio);
  const h = w * ratio;
  return { x: cell.x + (cell.w - w) / 2, y: cell.y + (cell.h - h) / 2, w, h };
}

// Cells in rows and columns, as the page's even margins leave them. `tall` is the page's width over its height.
function cells(columns: number, rows: number, tall: number): Box[] {
  const ex = EDGE, ey = EDGE * tall, gx = BETWEEN, gy = BETWEEN * tall;
  const w = (1 - 2 * ex - gx * (columns - 1)) / columns;
  const h = (1 - 2 * ey - gy * (rows - 1)) / rows;
  return Array.from({ length: columns * rows }, (_, i) => ({ x: ex + (i % columns) * (w + gx), y: ey + Math.floor(i / columns) * (h + gy), w, h }));
}

const area = (boxes: Box[]) => boxes.reduce((sum, b) => sum + b.w * b.h, 0);

// Makes pages from photos, in the order given. No photo is cropped, except one of nearly the page's own
// shape that may fill a whole page. Blank pages are used first; new ones come at the end.
export function autoLayout(book: Photobook, photoIds: string[], pace: Pace): { book: Photobook; firstId: string } | null {
  const photos = photoIds.flatMap((id) => {
    const ratio = photoRatio(book, id);
    return ratio ? [{ id, ratio }] : [];
  });
  if (!photos.length) return null;
  const tall = book.shape.w / book.shape.h;
  // The better of two ways to divide a page, by how much of it the photos then cover.
  const best = (group: typeof photos): Box[] => {
    const ways = group.length === 1 ? [[1, 1]] : group.length === 2 ? [[2, 1], [1, 2]] : [[2, 2]];
    return ways.map(([c, r]) => cells(c, r, tall).slice(0, group.length).map((cell, i) => within(cell, group[i].ratio))).sort((a, b) => area(b) - area(a))[0];
  };
  const filled: Element[][] = [];
  for (let at = 0; at < photos.length; ) {
    const n = filled.length;
    const left = photos.length - at;
    const take = Math.min(left, pace === 'calm' ? 1 : pace === 'mixed' ? [1, 2, 1, 1, 2][n % 5] : left === 3 ? 2 : [4, 2, 1, 4, 1][n % 5]);
    const group = photos.slice(at, at + take);
    at += take;
    const whole = pace !== 'calm' && take === 1 && n % 5 === 2 && Math.abs(Math.log(group[0].ratio)) < 0.15;
    const boxes = whole ? [{ x: 0, y: 0, w: 1, h: 1 }] : best(group);
    filled.push(boxes.map((box, i) => newPhoto({ ...box, photoId: group[i].id })));
  }
  const pages = [...book.pages];
  // Blank also means that nothing reaches onto it from the facing page.
  const blank = pages.flatMap((p, i) => (isBlank(book.pages, i) ? [i] : []));
  let firstId = '';
  for (const elements of filled) {
    const at = blank.shift();
    const page = at === undefined ? newPage(pages[pages.length - 1]?.background) : pages[at];
    firstId ||= page.id;
    if (at === undefined) pages.push({ ...page, elements });
    else pages[at] = { ...page, elements };
  }
  return { book: { ...book, pages }, firstId };
}

export function isBlank(pages: Page[], index: number): boolean {
  if (pages[index].elements.length) return false;
  const right = index % 2 === 0;
  const facing = pages[right ? index - 1 : index + 1];
  return !facing?.elements.some((e) => (right ? e.x + e.w > 1 : e.x < 0));
}
