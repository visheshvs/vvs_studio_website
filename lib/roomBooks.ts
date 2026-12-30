// The photobooks as the 3D room's shelf shows them. Plain functions with no file reading, so
// `npm test` can check them: a book from lib/photobook becomes the few things the room needs to
// draw its cover, and a list of books becomes places along the shelf.
import type { Photobook } from './photobook/model.ts';

// A photobook as the room draws it. Sizes are in inches, as in the book's own shape; places
// and sizes on the cover are fractions of the cover, as in the book's own pages.
export type RoomBook = {
  slug: string; title: string; width: number; height: number;
  spine: { text: string; color: string; background: string };
  cover: {
    background: string;
    texts: { x: number; y: number; w: number; h: number; text: string; font: string; size: number; color: string; align: 'left' | 'center' | 'right'; lineHeight: number }[];
    photos: { src: string; x: number; y: number; w: number; h: number; focusX: number; focusY: number }[];
  };
};

// `photoBase` is the folder the book's web pictures are served from (see publicPhotoBase).
// `fonts` may name a real font family for a book font id; without it the id is kept and the
// room picks a near stand-in.
export function toRoomBook(book: Photobook, photoBase: string, fonts: Record<string, string> = {}): RoomBook {
  const texts: RoomBook['cover']['texts'] = [];
  const photos: RoomBook['cover']['photos'] = [];
  for (const e of book.front.elements) {
    if (e.type === 'text') {
      if (!e.text.trim()) continue;
      texts.push({ x: e.x, y: e.y, w: e.w, h: e.h, text: e.text, font: fonts[e.font] ?? e.font, size: e.size, color: e.color, align: e.align, lineHeight: e.lineHeight });
    } else {
      const photo = book.photos.find((p) => p.id === e.photoId);
      if (photo) photos.push({ src: photoBase + '/' + photo.id + '.jpg', x: e.x, y: e.y, w: e.w, h: e.h, focusX: e.focusX, focusY: e.focusY });
    }
  }
  return {
    slug: book.slug, title: book.title, width: book.shape.w, height: book.shape.h,
    spine: { text: book.spine.text, color: book.spine.color, background: book.spine.background },
    cover: { background: book.front.background, texts, photos },
  };
}

// How the books stand on the shelf, in metres.
export const BOOK_HEIGHT = 0.255;      // every book is drawn this tall (the shelf's bay is 0.278 clear)
export const BOOK_WIDTHS = [0.16, 0.38]; // the narrowest and the widest a book may be drawn
export const SIDE_BY_SIDE = 3;         // up to this many stand apart
export const MOST = 7;                 // more than this and only the first (newest) ones are shown
export const STEP = 0.13;              // overlapping books: the strip each one shows past the last, at most
export const STEP_BACK = 0.015;        // and this much further back
const GAP = 0.05;                      // between books that stand apart

// `seen` is the middle of the part of the book that no other book covers.
export type ShelfSlot = { index: number; slug: string; x: number; seen: number; back: number; w: number; h: number };

// A book's width on the shelf, from its shape.
export function bookWidth(book: { width: number; height: number }): number {
  const wide = book.height > 0 ? (BOOK_HEIGHT * book.width) / book.height : BOOK_HEIGHT;
  return Math.min(BOOK_WIDTHS[1], Math.max(BOOK_WIDTHS[0], wide));
}

// Where each book stands on a shelf `shelfWidth` wide. `x` is the middle of the book, measured
// from the shelf's left end; `back` is how far behind the front book it stands. Up to three
// stand side by side with a gap. Four to seven overlap like sleeves in a record shop: the
// first one (the newest) is at the left and in front, each next one further along and further
// back. Past seven, only the first seven are shown. The row is centred on the shelf.
export function shelfSlots(books: { slug: string; width: number; height: number }[], shelfWidth: number): ShelfSlot[] {
  const shown = books.slice(0, MOST);
  if (!shown.length) return [];
  const widths = shown.map(bookWidth);
  if (shown.length <= SIDE_BY_SIDE) {
    const total = widths.reduce((sum, w) => sum + w, 0);
    const gap = shown.length > 1 ? Math.max(0.005, Math.min(GAP, (shelfWidth - total) / (shown.length - 1))) : 0;
    let x = (shelfWidth - total - gap * (shown.length - 1)) / 2;
    return shown.map((book, index) => {
      const slot = { index, slug: book.slug, x: x + widths[index] / 2, seen: x + widths[index] / 2, back: 0, w: widths[index], h: BOOK_HEIGHT };
      x += widths[index] + gap;
      return slot;
    });
  }
  // Overlapping: every book shows the same strip past the ones in front of it, whatever its
  // width. The strip shrinks if the row would not fit. (No book reaches past the first one's
  // left side: a wide book behind a narrow one shows a little more instead.)
  const place = (strip: number) => {
    let right = widths[0];
    return widths.map((w, i) => {
      if (i === 0) return { from: 0, right };
      const from = right;
      right = Math.max(right + strip, w);
      return { from, right };
    });
  };
  let strip = STEP, places = place(strip);
  while (places[places.length - 1].right > shelfWidth && strip > 0.01) { strip -= 0.002; places = place(strip); }
  const start = (shelfWidth - places[places.length - 1].right) / 2;
  return shown.map((book, index) => ({
    index, slug: book.slug, x: start + places[index].right - widths[index] / 2, seen: start + (places[index].from + places[index].right) / 2,
    back: STEP_BACK * index, w: widths[index], h: BOOK_HEIGHT,
  }));
}

// The other way to stand them (on trial: ?shelf=new): as on any bookshelf, spines out, with one book
// drawn out of the row to face the room. The row opens round that book, so its place moves along
// as the books are looked through.
export const ROW = { most: 28, wide: 0.3, thick: 0.018, gap: 0.004, room: 0.034 }; // metres; `room` is the space either side of the one in front

// A book's size in the row: as large as the shelf's depth and height allow, in its own shape.
export function rowSize(book: { width: number; height: number }): { w: number; h: number } {
  const ratio = book.height > 0 ? book.width / book.height : 1, h = Math.min(BOOK_HEIGHT, ROW.wide / ratio);
  return { w: h * ratio, h };
}

// The middle of each book in a row with the book `at` in front, measured from the shelf's left end.
export function rowPlaces(widths: number[], at: number, shelfWidth: number): number[] {
  const takes = widths.map((w, i) => (i === at ? w + 2 * ROW.room : ROW.thick + ROW.gap));
  let x = (shelfWidth - takes.reduce((sum, t) => sum + t, 0)) / 2;
  return takes.map((t) => { x += t; return x - t / 2; });
}
