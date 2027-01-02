// The photobooks as the 3D room's shelf shows them. Plain functions with no file reading, so
// `npm test` can check them: a book from lib/photobook becomes the few things the room needs to
// draw its cover, and a list of books becomes places along the shelf.
import type { Page, Photobook } from './photobook/model.ts';

export type RoomCover = {
  background: string;
  texts: { x: number; y: number; w: number; h: number; text: string; font: string; size: number; color: string; align: 'left' | 'center' | 'right'; lineHeight: number; letterSpacing?: number }[];
  photos: { src: string; x: number; y: number; w: number; h: number; focusX: number; focusY: number; zoom?: number }[];
};

// A photobook as the room draws it. Sizes are in inches, as in the book's own shape; places
// and sizes on the cover are fractions of the cover, as in the book's own pages.
export type RoomBook = {
  slug: string; title: string; width: number; height: number;
  soft: boolean; // a soft cover has no hinge beside its spine
  spine: { text: string; color: string; background: string; font?: string };
  cover: RoomCover; // the front
  back: RoomCover;
};

function toCover(book: Photobook, page: Page, photoBase: string, fonts: Record<string, string>): RoomCover {
  const cover: RoomCover = { background: page.background, texts: [], photos: [] };
  for (const e of page.elements) {
    if (e.type === 'text') {
      if (!e.text.trim()) continue;
      cover.texts.push({ x: e.x, y: e.y, w: e.w, h: e.h, text: e.text, font: fonts[e.font] ?? e.font, size: e.size, color: e.color, align: e.align, lineHeight: e.lineHeight, ...(e.letterSpacing ? { letterSpacing: e.letterSpacing } : {}) });
    } else {
      const photo = book.photos.find((p) => p.id === e.photoId);
      if (photo) cover.photos.push({ src: photoBase + '/' + photo.id + '.jpg', x: e.x, y: e.y, w: e.w, h: e.h, focusX: e.focusX, focusY: e.focusY, ...(e.zoom && e.zoom > 1 ? { zoom: e.zoom } : {}) });
    }
  }
  return cover;
}

// `photoBase` is the folder the book's web pictures are served from (see publicPhotoBase).
// `fonts` may name a real font family for a book font id; without it the id is kept, and the
// room looks it up in its own list.
export function toRoomBook(book: Photobook, photoBase: string, fonts: Record<string, string> = {}): RoomBook {
  return {
    slug: book.slug, title: book.title, width: book.shape.w, height: book.shape.h, soft: book.cover === 'soft',
    spine: { text: book.spine.text, color: book.spine.color, background: book.spine.background, font: fonts[book.spine.font] ?? book.spine.font },
    cover: toCover(book, book.front, photoBase, fonts),
    back: toCover(book, book.back, photoBase, fonts),
  };
}

// How the books stand on the shelf: as on any bookshelf, spines out, with one book drawn out of the
// row to face the room. The row opens round that book, so its place moves along as the books are
// looked through. It ends at the shelf's right end, clear of the menu at the left of the window.
// Metres. The spines are thicker than such books are, so that their titles can be read; `room` is the
// space either side of the one in front, `end` what is left free at the shelf's end.
export const BOOK_HEIGHT = 0.255; // the shelf's bay is 0.278 clear
export const ROW = { most: 28, wide: 0.3, thick: 0.03, gap: 0.004, room: 0.034, end: 0.015 };

// A book's size in the row: as large as the shelf's depth and height allow, in its own shape.
export function rowSize(book: { width: number; height: number }): { w: number; h: number } {
  const ratio = book.height > 0 ? book.width / book.height : 1, h = Math.min(BOOK_HEIGHT, ROW.wide / ratio);
  return { w: h * ratio, h };
}

const FRONT = ROW.wide + 2 * ROW.room; // what the widest one in front takes

// How thick the spines are drawn: a long row takes the whole shelf first, and only then thinner books.
export const rowThick = (count: number, shelfWidth: number) => (count < 2 ? ROW.thick : Math.min(ROW.thick, (shelfWidth - ROW.end - FRONT) / (count - 1) - ROW.gap));

// How much of the shelf, from its right end, the row takes whichever book is in front.
export const rowTakes = (widths: number[], shelfWidth: number) =>
  (widths.length - 1) * (rowThick(widths.length, shelfWidth) + ROW.gap) + Math.max(...widths) + 2 * ROW.room + ROW.end;

// The middle of each book in a row with the book `at` in front, measured from the shelf's left end.
export function rowPlaces(widths: number[], at: number, shelfWidth: number): number[] {
  const thick = rowThick(widths.length, shelfWidth), takes = widths.map((w, i) => (i === at ? w + 2 * ROW.room : thick + ROW.gap));
  let x = shelfWidth - ROW.end - takes.reduce((sum, t) => sum + t, 0);
  return takes.map((t) => { x += t; return x - t / 2; });
}
