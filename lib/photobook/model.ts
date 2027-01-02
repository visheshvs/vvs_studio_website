// The photobook model. Positions and sizes are fractions of ONE page, so changing
// the page shape scales everything. An element may run past its page's inner edge
// onto the facing page: that is how a photo stretches across a spread.

export type Shape = { w: number; h: number }; // inches

export const SHAPE_GROUPS: { group: string; shapes: Shape[] }[] = [
  { group: 'Square', shapes: [s(8, 8), s(10, 10), s(12, 12)] },
  { group: 'Landscape', shapes: [s(8, 6), s(10, 8), s(11, 8.5), s(12, 9), s(14, 11), s(8.27, 5.83), s(11.69, 8.27)] },
  { group: 'Portrait', shapes: [s(5, 8), s(6, 9), s(8, 10), s(8.5, 11), s(9, 12), s(5.83, 8.27), s(8.27, 11.69)] },
];

function s(w: number, h: number): Shape {
  return { w, h };
}

export function shapeName({ w, h }: Shape): string {
  const names: Record<string, string> = { '8.27x5.83': 'A5 landscape', '11.69x8.27': 'A4 landscape', '5.83x8.27': 'A5 portrait', '8.27x11.69': 'A4 portrait' };
  return names[`${w}x${h}`] ?? `${w} × ${h} in`;
}

export const FONTS = [
  { id: 'lora', label: 'Lora', css: 'var(--font-lora), serif', group: 'Serif' },
  { id: 'inter', label: 'Inter', css: 'var(--font-inter), sans-serif', group: 'Sans' },
  { id: 'playfair', label: 'Playfair Display', css: 'var(--font-playfair), serif', group: 'Display' },
  { id: 'garamond', label: 'EB Garamond', css: 'var(--font-garamond), serif', group: 'Serif' },
  { id: 'mono', label: 'Space Mono', css: 'var(--font-mono-book), monospace', group: 'Typewriter' },
  { id: 'caveat', label: 'Caveat', css: 'var(--font-caveat), cursive', group: 'Handwriting' },
  { id: 'cormorant', label: 'Cormorant Garamond', css: 'var(--font-cormorant), serif', group: 'Serif' },
  { id: 'fraunces', label: 'Fraunces', css: 'var(--font-fraunces), serif', group: 'Serif' },
  { id: 'newsreader', label: 'Newsreader', css: 'var(--font-newsreader), serif', group: 'Serif' },
  { id: 'caslon', label: 'Libre Caslon Text', css: 'var(--font-caslon), serif', group: 'Serif' },
  { id: 'instrument', label: 'Instrument Serif', css: 'var(--font-instrument), serif', group: 'Display' },
  { id: 'bodoni', label: 'Bodoni Moda', css: 'var(--font-bodoni), serif', group: 'Display' },
  { id: 'dmserif', label: 'DM Serif Display', css: 'var(--font-dmserif), serif', group: 'Display' },
  { id: 'syne', label: 'Syne', css: 'var(--font-syne), sans-serif', group: 'Display' },
  { id: 'bricolage', label: 'Bricolage Grotesque', css: 'var(--font-bricolage), sans-serif', group: 'Display' },
  { id: 'dmsans', label: 'DM Sans', css: 'var(--font-dmsans), sans-serif', group: 'Sans' },
  { id: 'hanken', label: 'Hanken Grotesk', css: 'var(--font-hanken), sans-serif', group: 'Sans' },
  { id: 'spacegrotesk', label: 'Space Grotesk', css: 'var(--font-spacegrotesk), sans-serif', group: 'Sans' },
  { id: 'jost', label: 'Jost', css: 'var(--font-jost), sans-serif', group: 'Sans' },
  { id: 'manrope', label: 'Manrope', css: 'var(--font-manrope), sans-serif', group: 'Sans' },
  { id: 'plexmono', label: 'IBM Plex Mono', css: 'var(--font-plexmono), monospace', group: 'Typewriter' },
  { id: 'courier', label: 'Courier Prime', css: 'var(--font-courier), monospace', group: 'Typewriter' },
  { id: 'reenie', label: 'Reenie Beanie', css: 'var(--font-reenie), cursive', group: 'Handwriting' },
  { id: 'homemade', label: 'Homemade Apple', css: 'var(--font-homemade), cursive', group: 'Handwriting' },
] as const;

export const FONT_GROUPS = ['Serif', 'Display', 'Sans', 'Typewriter', 'Handwriting'] as const;
export type FontId = (typeof FONTS)[number]['id'];

type Box = { id: string; x: number; y: number; w: number; h: number };
export type PhotoElement = Box & { type: 'photo'; photoId: string | null; focusX: number; focusY: number;
  zoom?: number; // 1 (or none) fills the frame, 2 shows half as much of the photo
  locked?: boolean; // the frame keeps the photo's own proportions
};
export type TextElement = Box & {
  type: 'text';
  text: string;
  font: FontId;
  size: number; // fraction of page height
  color: string;
  align: 'left' | 'center' | 'right';
  lineHeight: number;
  letterSpacing: number; // em
};
export type Element = PhotoElement | TextElement;

export type Page = { id: string; background: string; elements: Element[] };
export type Photo = { id: string; name: string; width: number; height: number; original: string };
export type Spine = { text: string; font: FontId; color: string; background: string };

// A track on another site, played there in its own little player. `player` is that player's address (see track.ts).
export type Track = { service: 'bandcamp' | 'soundcloud' | 'spotify'; title: string; link: string; player: string };

export type Photobook = {
  slug: string;
  title: string;
  shape: Shape;
  front: Page;
  back: Page;
  spine: Spine;
  insideColor?: string; // endpapers; the front cover's colour until chosen
  cover?: 'hard' | 'soft'; // stiff boards or a cover that bends like the pages; hard until chosen
  pages: Page[];
  photos: Photo[];
  track?: Track; // music suggested to the reader
  checkPages: string[]; // page ids to look over after a shape change
  updatedAt: string;
};

export const newId = () => Math.random().toString(36).slice(2, 10);

export const newPage = (background = '#ffffff'): Page => ({ id: newId(), background, elements: [] });

export function slugify(title: string): string {
  return title.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
}

export const isSlug = (value: string) => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(value);

// A book lives at /designer/<slug>, beside the Designer's own pages, so these names are never a book's.
export const RESERVED = ['wall', 'pictures', 'music', 'log', 'photos', 'waiting'];

// The slug for a new book. A title that would take one of the Designer's own addresses gets "-book" after it
// ("Music" is music-book), and then a number for as long as a book in `taken` has that too. A title that
// is simply another book's is left alone: the caller says that the book already exists.
export function freeSlug(title: string, taken: string[] = []): string {
  const plain = slugify(title);
  if (!RESERVED.includes(plain)) return plain;
  const safe = `${plain}-book`;
  for (let n = 1; ; n++) {
    const slug = n === 1 ? safe : `${safe}-${n}`;
    if (!taken.includes(slug)) return slug;
  }
}

export function newText(partial: Partial<TextElement> = {}): TextElement {
  return {
    id: newId(), type: 'text', x: 0.15, y: 0.42, w: 0.7, h: 0.16, text: 'Your words here',
    font: 'lora', size: 0.05, color: '#1c1917', align: 'center', lineHeight: 1.3, letterSpacing: 0,
    ...partial,
  };
}

export function newPhoto(partial: Partial<PhotoElement> = {}): PhotoElement {
  return { id: newId(), type: 'photo', photoId: null, x: 0.1, y: 0.1, w: 0.8, h: 0.8, focusX: 0.5, focusY: 0.5, ...partial };
}

// `taken` names the slugs other books have, which matters only for a title the Designer uses itself (freeSlug).
export function newBook(title: string, shape: Shape, taken: string[] = []): Photobook {
  const front = newPage('#f4f1ea');
  front.elements.push(newText({ text: title, size: 0.08 }));
  return {
    slug: freeSlug(title, taken),
    title,
    shape,
    front,
    back: newPage('#f4f1ea'),
    spine: { text: title, font: 'lora', color: '#1c1917', background: '#f4f1ea' },
    pages: [newPage(), newPage(), newPage(), newPage()],
    photos: [],
    checkPages: [],
    updatedAt: new Date().toISOString(),
  };
}

export function changeShape(book: Photobook, shape: Shape): Photobook {
  const used = [book.front, book.back, ...book.pages].filter((p) => p.elements.length > 0);
  const next = { ...book, shape, checkPages: used.map((p) => p.id) };
  const refit = (page: Page): Page => ({ ...page, elements: page.elements.map((e) => fitToPhoto(next, e)) });
  return { ...next, front: refit(next.front), back: refit(next.back), pages: next.pages.map(refit) };
}

// How much taller than wide a photo is, counted in parts of the page; null without a photo.
export function photoRatio(book: Photobook, photoId: string | null): number | null {
  const photo = book.photos.find((p) => p.id === photoId);
  return photo && photo.width > 0 && photo.height > 0 ? (photo.height / photo.width) * (book.shape.w / book.shape.h) : null;
}

// A locked frame takes its photo's proportions round the same middle: about as large as it was, or within where it was.
export function fitToPhoto<E extends Element>(book: Photobook, e: E, within = false): E {
  const ratio = e.type === 'photo' && e.locked ? photoRatio(book, e.photoId) : null;
  if (!ratio) return e;
  const w = within ? Math.min(e.w, e.h / ratio) : Math.sqrt((e.w * e.h) / ratio);
  const h = w * ratio;
  return { ...e, w, h, x: e.x + (e.w - w) / 2, y: e.y + (e.h - h) / 2 };
}

// How thick the spine looks, from a rough paper thickness.
export const spineWidth = (book: Photobook) => Math.max(0.1, book.pages.length * 0.0025);

// Page 1 sits alone on the right, as in a printed book. Each entry is [left, right] page indexes.
export function spreads(pageCount: number): [number | null, number | null][] {
  const out: [number | null, number | null][] = [];
  for (let left = -1; left < pageCount; left += 2) {
    const right = left + 1;
    out.push([left < 0 ? null : left, right < pageCount ? right : null]);
  }
  return out;
}

// What shows on one page: its own elements, plus any spilling over from the facing page.
export function visibleElements(pages: Page[], index: number): Element[] {
  const isRight = index % 2 === 0;
  const facing = pages[isRight ? index - 1 : index + 1];
  const shift = isRight ? -1 : 1;
  const spill = (facing?.elements ?? [])
    .map((e) => ({ ...e, x: e.x + shift }))
    .filter((e) => e.x < 1 && e.x + e.w > 0);
  // Same stacking on both halves of a spread: the left page's elements, then the right's.
  return isRight ? [...spill, ...pages[index].elements] : [...pages[index].elements, ...spill];
}

export type Preset = { id: string; label: string; boxes: [number, number, number, number][] };

export const PRESETS: Preset[] = [
  { id: 'bleed', label: 'Full bleed', boxes: [[0, 0, 1, 1]] },
  { id: 'framed', label: 'Framed', boxes: [[0.08, 0.08, 0.84, 0.84]] },
  { id: 'two', label: 'Side by side', boxes: [[0.06, 0.2, 0.43, 0.6], [0.51, 0.2, 0.43, 0.6]] },
  { id: 'stack', label: 'Stacked', boxes: [[0.1, 0.06, 0.8, 0.43], [0.1, 0.51, 0.8, 0.43]] },
  { id: 'grid', label: 'Four up', boxes: [[0.06, 0.06, 0.43, 0.43], [0.51, 0.06, 0.43, 0.43], [0.06, 0.51, 0.43, 0.43], [0.51, 0.51, 0.43, 0.43]] },
  { id: 'spread', label: 'Across spread', boxes: [[0, 0, 2, 1]] },
];

// Replaces the page's photo frames, keeping its photos in order and all its text.
export function applyPreset(page: Page, preset: Preset, pageIndex: number | null): Page {
  const photos = page.elements.filter((e): e is PhotoElement => e.type === 'photo');
  const texts = page.elements.filter((e) => e.type === 'text');
  const frames = preset.boxes.map(([x, y, w, h], i) => {
    // A spread-wide frame on a right-hand page starts on the left page.
    const left = preset.id === 'spread' && pageIndex !== null && pageIndex % 2 === 0 ? x - 1 : x;
    return newPhoto({ x: left, y, w, h, photoId: photos[i]?.photoId ?? null });
  });
  return { ...page, elements: [...frames, ...texts] };
}

// Moves `value` onto the nearest target within `tolerance`. `offsets` are the parts
// of the box that may stick: its start, middle and end.
export function snap(value: number, offsets: number[], targets: number[], tolerance: number): { value: number; guide: number | null } {
  let best = { value, guide: null as number | null, distance: tolerance };
  for (const offset of offsets) {
    for (const target of targets) {
      const distance = Math.abs(value + offset - target);
      if (distance < best.distance) best = { value: target - offset, guide: target, distance };
    }
  }
  return { value: best.value, guide: best.guide };
}

export function updatePage(book: Photobook, id: string, edit: (page: Page) => Page): Photobook {
  if (book.front.id === id) return { ...book, front: edit(book.front) };
  if (book.back.id === id) return { ...book, back: edit(book.back) };
  return { ...book, pages: book.pages.map((p) => (p.id === id ? edit(p) : p)) };
}

export const PUBLIC_MEDIA = 'https://media.visheshvs.com';
export const publicPhotoBase = (slug: string) => `${PUBLIC_MEDIA}/photobooks/${slug}`;

export const usedPhotoIds = (book: Photobook) =>
  new Set([book.front, book.back, ...book.pages].flatMap((p) => p.elements.flatMap((e) => (e.type === 'photo' && e.photoId ? [e.photoId] : []))));

// What goes into the public repo: only placed photos, without their file names.
export function publishedDesign(book: Photobook): Photobook {
  const used = usedPhotoIds(book);
  return { ...book, checkPages: [], photos: book.photos.filter((p) => used.has(p.id)).map((p) => ({ ...p, name: '', original: '' })) };
}

// Whether two versions look the same to a visitor.
const comparable = (book: Photobook) => JSON.stringify({ ...publishedDesign(book), updatedAt: '' });
export const sameDesign = (a: Photobook, b: Photobook) => comparable(a) === comparable(b);

// ---- Page order. The covers are not in `pages`, so they never move.

const OVERHANG = 0.02; // less than this past the edge is a slip of the hand, not a photo across the spread
const overRight = (page: Page) => page.elements.some((e) => e.x < 1 && e.x + e.w > 1 + OVERHANG);
const overLeft = (page: Page) => page.elements.some((e) => e.x < -OVERHANG && e.x + e.w > 0);

// Single pages, and facing pages that share something across the fold, which move as one.
function blocks(pages: Page[]): Page[][] {
  const out: Page[][] = [];
  for (let i = 0; i < pages.length; i++) {
    const shared = i % 2 === 1 && i + 1 < pages.length && (overRight(pages[i]) || overLeft(pages[i + 1]));
    out.push(shared ? [pages[i], pages[++i]] : [pages[i]]);
  }
  return out;
}

export const movesWith = (pages: Page[], index: number): number[] => {
  const block = blocks(pages).find((b) => b.includes(pages[index])) ?? [];
  return block.map((p) => pages.indexOf(p));
};

// A shared pair must start on a left page: an odd number of single pages before it.
// Where that is not so, a single page from beside it changes sides.
function settle(order: Page[][], moved: Page[]): Page[][] {
  const left = [...order];
  const out: Page[][] = [];
  while (left.length) {
    const next = left.shift()!;
    if (next.length === 2 && out.flat().length % 2 === 0) {
      const other = left.findIndex((b) => b.length === 1 && b !== moved);
      const any = left.findIndex((b) => b.length === 1);
      if (other >= 0) out.push(...left.splice(other, 1), next);
      else if (out.length) out.splice(-1, 1, next, out[out.length - 1]);
      else out.push(...left.splice(any, 1), next);
    } else out.push(next);
  }
  return out;
}

// A photo that ran off the outer edge can now run onto a neighbour: that page is marked to be looked at.
function withOrder(book: Photobook, order: Page[][]): Photobook {
  const pages = order.flat();
  const loose = order.flatMap((b) => (b.length === 1 ? b : [])).filter((p) => {
    const i = pages.indexOf(p);
    return i % 2 === 1 ? i + 1 < pages.length && overRight(p) : i > 0 && overLeft(p);
  });
  return { ...book, pages, checkPages: [...new Set([...book.checkPages, ...loose.map((p) => p.id)])] };
}

function reorder(book: Photobook, index: number, place: number, direction: 1 | -1): Photobook {
  const before = blocks(book.pages);
  const moved = before.find((b) => b.includes(book.pages[index]));
  if (!moved) return book;
  const rest = before.filter((b) => b !== moved);
  for (let at = place; at >= 0 && at <= rest.length; at += direction) {
    const order = settle([...rest.slice(0, at), moved, ...rest.slice(at)], moved);
    const pages = order.flat();
    if (pages.every((p, i) => p === book.pages[i])) continue; // settled back where it was: go one further
    return withOrder(book, order);
  }
  return book;
}

// Puts the page at `index` in the gap before the page now at `gap` (or at the end).
export function movePage(book: Photobook, index: number, gap: number): Photobook {
  const own = movesWith(book.pages, index);
  if (!own.length || (gap >= own[0] && gap <= own[own.length - 1] + 1)) return book;
  const moved = book.pages[index];
  let start = 0;
  let place = 0;
  for (const block of blocks(book.pages)) {
    if (start < gap && !block.includes(moved)) place++;
    start += block.length;
  }
  return reorder(book, index, place, gap > index ? 1 : -1);
}

// One step earlier or later.
export function nudgePage(book: Photobook, index: number, direction: 1 | -1): Photobook {
  const at = blocks(book.pages).findIndex((b) => b.includes(book.pages[index]));
  return at < 0 ? book : reorder(book, index, at + direction, direction);
}

const copyOf = (page: Page): Page => ({ ...page, id: newId(), elements: page.elements.map((e) => ({ ...e, id: newId() })) });

// A copy right after the page, or after both pages when they share a photo. Returns the copy's first page id too.
export function duplicatePage(book: Photobook, index: number): { book: Photobook; id: string } | null {
  const before = blocks(book.pages);
  const at = before.findIndex((b) => b.includes(book.pages[index]));
  if (at < 0) return null;
  const copy = before[at].map(copyOf);
  const order = settle([...before.slice(0, at + 1), copy, ...before.slice(at + 1)], copy);
  return { book: withOrder(book, order), id: copy[0].id };
}

// The pages that go when these are removed: a page sharing a photo with its facing page takes that one along.
export const goesWith = (pages: Page[], ids: string[]): string[] =>
  blocks(pages).filter((b) => b.some((p) => ids.includes(p.id))).flatMap((b) => b.map((p) => p.id));

// A book keeps at least one page, so removing them all changes nothing.
export function removePages(book: Photobook, ids: string[]): Photobook {
  const going = goesWith(book.pages, ids);
  const left = blocks(book.pages).filter((b) => !going.includes(b[0].id));
  if (!going.length || !left.length) return book;
  // With no single page before it, a shared pair cannot start on a left page: an empty one goes first.
  const order = left.some((b) => b.length === 1) ? settle(left, []) : [[newPage()], ...left];
  const next = withOrder(book, order);
  return { ...next, checkPages: next.checkPages.filter((id) => !going.includes(id)) };
}
