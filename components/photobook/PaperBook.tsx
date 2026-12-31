'use client';
// PROTOTYPE (branch claude/leafthrough-prototype): the photobook's pages as real paper that bends,
// with LeafThrough by Dmytro Barylo (MIT), kept in vendor/leafthrough because hard covers were added to it. It prints images,
// and our pages are live HTML, so each page is drawn to an image first, by the code that makes the PDF.
// Until that is done, and wherever it fails, the Reader's own page turn stays.
import { useEffect, useRef } from 'react';
import type { LeafThrough } from '@/vendor/leafthrough/LeafThrough';
import type { PageDescriptor } from '@/vendor/leafthrough/options';
import { playTurn } from '@/lib/playPage';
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

// The groove where a hard cover bends away from its spine, as in photobook.module.css (.hinge).
function groove(context: CanvasRenderingContext2D, atRight: boolean) {
  const { width, height } = context.canvas, w = width * 0.07;
  const shade = context.createLinearGradient(atRight ? width : 0, 0, atRight ? width - w : w, 0);
  for (const [at, colour] of [[0, 'rgba(0,0,0,.25)'], [0.2, 'rgba(255,255,255,.12)'], [0.45, 'rgba(0,0,0,0)'], [0.7, 'rgba(0,0,0,.2)'], [0.8, 'rgba(255,255,255,.14)'], [1, 'rgba(255,255,255,0)']] as const) shade.addColorStop(at, colour);
  context.fillStyle = shade;
  context.fillRect(atRight ? width - w : 0, 0, w, height);
}

export type Paper = { next: () => void; prev: () => void; show: (view: number) => void }; // show: at once, without turning
type Props = {
  book: Photobook; photoBase: string; single: boolean;
  start: number;                       // the view that is open: 0 the front cover
  onReady: (paper: Paper) => void;
  onView: (view: number) => void;
  onFail: () => void;
};

export default function PaperBook({ book, photoBase, single, start, onReady, onView, onFail }: Props) {
  const box = useRef<HTMLDivElement>(null), hard = book.cover !== 'soft';
  const now = useRef({ start, onReady, onView, onFail });
  useEffect(() => { now.current = { start, onReady, onView, onFail }; });

  useEffect(() => {
    let gone = false, magazine: LeafThrough | null = null;
    const urls: string[] = [];
    const make = async () => {
      const [{ LeafThrough }, { drawElements }] = await Promise.all([import('@/vendor/leafthrough/LeafThrough'), import('./pdfRender')]);
      // The web copies in place of the originals.
      const job = { book: { ...book, photos: book.photos.map((p) => ({ ...p, original: `${p.id}.jpg` })) }, originals: process.env.NODE_ENV === 'development' ? `/api/photobooks/${book.slug}/photos` : photoBase, host: box.current! };
      const { w, h } = book.shape, scale = LONG / Math.max(w, h);
      const all = leaves(book, single);
      const draw = async ({ page, elements, name }: (typeof all)[number]): Promise<PageDescriptor> => {
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(w * scale); canvas.height = Math.round(h * scale);
        const context = canvas.getContext('2d')!;
        context.fillStyle = page.background;
        context.fillRect(0, 0, canvas.width, canvas.height);
        await drawElements(context, job, elements, { x: 0, y: 0, w: canvas.width, h: canvas.height });
        if (hard && (page === book.front || page === book.back)) groove(context, page === book.back && !single);
        const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.93));
        canvas.width = 0; // gives its memory back
        if (!blob) throw new Error('A page could not be drawn');
        const src = URL.createObjectURL(blob);
        urls.push(src);
        return { src, alt: name, text: elements.flatMap((e) => (e.type === 'text' ? [e.text] : [])).join('\n\n') };
      };
      // The pages round the open one first, so that a long book is ready as soon as a short one. The rest are
      // plain sheets of their own colour until they are drawn.
      const place = (view: number) => (single ? view : Math.max(0, view * 2 - 1));
      const plain = ({ page, name }: (typeof all)[number]): PageDescriptor => {
        const canvas = document.createElement('canvas');
        canvas.width = 32; canvas.height = Math.max(1, Math.round((32 * h) / w));
        const context = canvas.getContext('2d')!;
        context.fillStyle = page.background;
        context.fillRect(0, 0, canvas.width, canvas.height);
        return { src: canvas, alt: name };
      };
      const pages = all.map(plain), begin = place(now.current.start);
      const order = all.map((_, i) => i).sort((a, b) => Math.abs(a - begin - 0.6) - Math.abs(b - begin - 0.6));
      const first = order.splice(0, 5);
      for (const i of first) { if (gone) return; pages[i] = await draw(all[i]); }
      if (gone || !box.current) return;
      const at = now.current.start;
      magazine = new LeafThrough(box.current, {
        pages, layout: single ? 'single' : 'spread', pageAspect: h / w, loop: false,
        covers: { hard, centred: true, insideColor: book.insideColor ?? book.front.background }, label: book.title,
        startPage: place(at),
        // Photos come first: hardly any grain or print showing through, and light that keeps white white.
        paper: { grainStrength: 0.04, showThrough: 0.02, inkGloss: 0.15, wrinkles: 0.5, metalness: 0, shine: 0 },
        lighting: { ambient: { sky: '#ffffff', ground: '#dcdcdc', intensity: 2.1 }, floorShadow: 0.5 },
        interaction: { keyboard: false }, // the Reader's arrow keys turn it
        motion: { speed: 0.88, cornerTilt: 24, boardTime: 1.2 },
        onTurn: playTurn,
        onReady: () => { if (!gone && magazine) now.current.onReady({ next: () => magazine?.next(), prev: () => magazine?.prev(), show: (view) => magazine?.goTo(place(view)) }); },
        onPageChange: ({ page }) => now.current.onView(single ? page : Math.ceil(page / 2)),
      });
      if (magazine.plain) throw new Error('This browser has no 3D'); // the Reader's own turn is better than flat pages
      for (const i of order) {
        const page = await draw(all[i]);
        if (gone) return;
        pages[i] = page;
        magazine.update({ pages: [...pages] });
      }
    };
    make().catch((error) => { if (!gone) { console.warn('photobook: the paper pages are off:', error); now.current.onFail(); } });
    return () => { gone = true; magazine?.dispose(); urls.forEach((url) => URL.revokeObjectURL(url)); };
  }, [book, photoBase, single, hard]);

  return <div ref={box} className={styles.paper} data-single={single || undefined} />;
}
