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
  { id: 'lora', label: 'Lora', css: 'var(--font-lora), serif' },
  { id: 'inter', label: 'Inter', css: 'var(--font-inter), sans-serif' },
  { id: 'playfair', label: 'Playfair Display', css: 'var(--font-playfair), serif' },
  { id: 'garamond', label: 'EB Garamond', css: 'var(--font-garamond), serif' },
  { id: 'mono', label: 'Space Mono', css: 'var(--font-mono-book), monospace' },
  { id: 'caveat', label: 'Caveat', css: 'var(--font-caveat), cursive' },
] as const;

export type FontId = (typeof FONTS)[number]['id'];

type Box = { id: string; x: number; y: number; w: number; h: number };
export type PhotoElement = Box & { type: 'photo'; photoId: string | null; focusX: number; focusY: number };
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
  checkPages: string[]; // page ids to look over after a shape change
  updatedAt: string;
};

export const newId = () => Math.random().toString(36).slice(2, 10);

export const newPage = (background = '#ffffff'): Page => ({ id: newId(), background, elements: [] });

export function slugify(title: string): string {
  return title.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
}

export const isSlug = (value: string) => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(value);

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

export function newBook(title: string, shape: Shape): Photobook {
  const front = newPage('#f4f1ea');
  front.elements.push(newText({ text: title, size: 0.08 }));
  return {
    slug: slugify(title),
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
  return { ...book, shape, checkPages: used.map((p) => p.id) };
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
