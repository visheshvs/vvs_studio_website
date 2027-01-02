// What to look at before a book is published.
import { isBlank } from './layout.ts';
import type { Page, Photobook, TextElement } from './model.ts';

export type Problem = { where: 'front' | 'back' | number; text: string };

const WEB_EDGE = 2400; // the web copy's longer side (components/photobook/webCopy.ts)
const SHARP = 1000; // pixels along a page's longer side, below which a photo looks soft on a large screen
const FOLD = 0.03; // the part of a page by the binding, as the Designer shows it

// Roughly where the words themselves are in their box: an empty part of the box does no harm.
function ink(e: TextElement, pageRatio: number): [number, number] {
  const longest = Math.max(...e.text.split('\n').map((line) => line.trim().length));
  const width = Math.min(e.w, longest * e.size * (0.5 + e.letterSpacing) * pageRatio);
  const from = e.x + (e.align === 'left' ? 0 : e.align === 'right' ? e.w - width : (e.w - width) / 2);
  return [from, from + width];
}

export function bookProblems(book: Photobook): Problem[] {
  const { w, h } = book.shape;
  const out: Problem[] = [];
  const look = (page: Page, where: Problem['where']) => {
    const say = (text: string) => {
      if (!out.some((p) => p.where === where && p.text === text)) out.push({ where, text });
    };
    for (const e of page.elements) {
      if (e.type === 'photo') {
        const photo = book.photos.find((p) => p.id === e.photoId);
        if (!photo) {
          say('An empty photo frame. Readers will not see it.');
          continue;
        }
        const web = Math.min(1, WEB_EDGE / Math.max(photo.width, photo.height));
        const long = Math.max(w, h);
        // How many of the web copy's pixels there are for the length of a page.
        const pixels = Math.min((photo.width * web) / ((e.w * w) / long), (photo.height * web) / ((e.h * h) / long)) / (e.zoom ?? 1);
        if (pixels < SHARP) say(`${photo.name || 'A photo'} may look blurry at this size.`);
        continue;
      }
      if (!e.text.trim()) {
        say('An empty text box.');
        continue;
      }
      if (e.text.trim() === 'Your words here') say('A text box still says “Your words here”.');
      const [from, to] = ink(e, h / w);
      if (typeof where === 'number') {
        const right = where % 2 === 0;
        const facing = Boolean(book.pages[right ? where - 1 : where + 1]);
        if (right ? from < FOLD && to > (facing ? -1 : 0) : to > 1 - FOLD) say(`“${short(e.text)}” runs into the fold.`);
        if (right ? to > 1.002 : from < -0.002) say(`“${short(e.text)}” runs off the page.`);
      } else if (from < -0.002 || to > 1.002) say(`“${short(e.text)}” runs off the page.`);
      if (e.y < -0.002 || e.y + e.text.trim().split('\n').length * e.size * e.lineHeight > 1.002) say(`“${short(e.text)}” runs off the page.`);
    }
    if (book.checkPages.includes(page.id)) say('Marked to look at again, and not opened since.');
  };
  if (!book.front.elements.length) out.push({ where: 'front', text: 'The front cover is blank.' });
  look(book.front, 'front');
  book.pages.forEach((page, i) => {
    if (isBlank(book.pages, i)) out.push({ where: i, text: 'A blank page.' });
    look(page, i);
  });
  look(book.back, 'back');
  return out;
}

const short = (text: string) => {
  const line = text.trim().replace(/\s+/g, ' ');
  return line.length > 30 ? `${line.slice(0, 29)}…` : line;
};

export const placeName = (where: Problem['where']) => (where === 'front' ? 'Front cover' : where === 'back' ? 'Back cover' : `Page ${where + 1}`);
