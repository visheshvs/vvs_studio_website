'use client';
// PROTOTYPE (branch claude/leafthrough-prototype): the photobook's pages as real paper that bends,
// with LeafThrough by Dmytro Barylo (github.com/dmtrbrl/leafthrough, MIT). The library prints images,
// and our pages are live HTML, so each page is drawn to an image first, by the code that makes the PDF.
// Until that is done, and wherever it fails, the Reader's own page turn stays.
import { useEffect, useRef } from 'react';
import type { LeafThrough, PageDescriptor } from 'leafthrough';
import { visibleElements, type Element, type Page, type Photobook } from '@/lib/photobook/model';
import styles from './photobook.module.css';

const LONG = 2000; // pixels along a page's longer side

// The pages in order. Two at a time, the insides of the covers are pages too, so that the covers turn as sheets.
function leaves(book: Photobook, single: boolean): { page: Page; elements: Element[]; name: string }[] {
  const inside = { page: { id: 'inside', background: book.insideColor ?? book.front.background, elements: [] }, elements: [], name: 'Inside of the cover' };
  const pages = book.pages.map((page, i) => ({ page, elements: visibleElements(book.pages, i), name: `Page ${i + 1}` }));
  const front = { page: book.front, elements: book.front.elements, name: `Front cover of ${book.title}` };
  const back = { page: book.back, elements: book.back.elements, name: 'Back cover' };
  if (single) return [front, ...pages, back];
  return [front, inside, ...pages, ...(book.pages.length % 2 ? [] : [inside]), back];
}

export type Paper = { next: () => void; prev: () => void };
type Props = {
  book: Photobook; photoBase: string; single: boolean;
  start: number;                       // the view that is open: 0 the front cover
  onReady: (paper: Paper) => void;
  onView: (view: number) => void;
  onFail: () => void;
};

export default function PaperBook({ book, photoBase, single, start, onReady, onView, onFail }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const now = useRef({ start, onReady, onView, onFail });
  useEffect(() => { now.current = { start, onReady, onView, onFail }; });

  // LeafThrough measures how far it may draw where the book stands, so the book is only moved to the middle
  // once that is done, and stands in its own place again while the window changes size.
  useEffect(() => {
    const el = box.current!, home = () => { el.dataset.home = ''; };
    home();
    window.addEventListener('resize', home);
    return () => window.removeEventListener('resize', home);
  }, []);

  useEffect(() => {
    let gone = false, magazine: LeafThrough | null = null;
    const urls: string[] = [];
    const make = async () => {
      const [{ LeafThrough }, { drawElements }] = await Promise.all([import('leafthrough'), import('./pdfRender')]);
      // The web copies in place of the originals.
      const job = { book: { ...book, photos: book.photos.map((p) => ({ ...p, original: `${p.id}.jpg` })) }, originals: process.env.NODE_ENV === 'development' ? `/api/photobooks/${book.slug}/photos` : photoBase, host: box.current! };
      const { w, h } = book.shape, scale = LONG / Math.max(w, h);
      const pages: PageDescriptor[] = [];
      for (const { page, elements, name } of leaves(book, single)) {
        if (gone) return;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(w * scale); canvas.height = Math.round(h * scale);
        const context = canvas.getContext('2d')!;
        context.fillStyle = page.background;
        context.fillRect(0, 0, canvas.width, canvas.height);
        await drawElements(context, job, elements, { x: 0, y: 0, w: canvas.width, h: canvas.height });
        const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.93));
        canvas.width = 0; // gives its memory back
        if (!blob) throw new Error('A page could not be drawn');
        const src = URL.createObjectURL(blob);
        urls.push(src);
        pages.push({ src, alt: name, text: elements.flatMap((e) => (e.type === 'text' ? [e.text] : [])).join('\n\n') });
      }
      if (gone || !box.current) return;
      const at = now.current.start;
      magazine = new LeafThrough(box.current, {
        pages, layout: single ? 'single' : 'spread', pageAspect: h / w, loop: false, label: book.title,
        startPage: single ? at : Math.max(0, at * 2 - 1),
        // Photos come first: hardly any grain or print showing through, and light that keeps white white.
        paper: { grainStrength: 0.04, showThrough: 0.02, inkGloss: 0.15, wrinkles: 0.5, metalness: 0 },
        lighting: { ambient: { sky: '#ffffff', ground: '#dcdcdc', intensity: 2.1 } },
        interaction: { keyboard: false }, // the Reader's arrow keys turn it
        onReady: () => { delete box.current?.dataset.home; if (!gone && magazine) now.current.onReady({ next: () => magazine?.next(), prev: () => magazine?.prev() }); },
        onPageChange: ({ page }) => { if (box.current?.dataset.home !== undefined && magazine) delete box.current.dataset.home; now.current.onView(single ? page : Math.ceil(page / 2)); },
      });
      if (magazine.plain) throw new Error('This browser has no 3D'); // the Reader's own turn is better than flat pages
    };
    make().catch((error) => { if (!gone) { console.warn('photobook: the paper pages are off:', error); now.current.onFail(); } });
    return () => { gone = true; magazine?.dispose(); urls.forEach((url) => URL.revokeObjectURL(url)); };
  }, [book, photoBase, single]);

  // Two at a time, a closed book sits in the middle.
  const last = Math.floor(book.pages.length / 2) + 2;
  return <div ref={box} className={styles.paper} data-closed={single ? undefined : start === 0 ? 'front' : start === last ? 'back' : undefined} data-single={single || undefined} />;
}
