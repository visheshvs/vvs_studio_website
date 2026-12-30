'use client';
// The Photobooks page: the books in a row, to flick through. The one in front stands turned a little,
// can be turned over, and opens in its reader; the others stand behind it with their spines showing.
// Dragging, the arrow keys, a sideways scroll and the buttons all move the row. With one book alone,
// dragging turns it round. Written for this site after the idea of Discography by Dmytro Barylo
// (github.com/dmtrbrl/discography), with none of its code. The 3D is CSS only.
import Link from 'next/link';
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react';
import { spineWidth, type Photobook } from '@/lib/photobook/model';
import Sheet from '@/components/pages/Sheet';
import { PageView, SpineView } from './PageView';
import styles from './shelf.module.css';

export type ShelfItem = { book: Photobook; draft: boolean; photoBase: string };

const REST = 24, LEFT = 80, RIGHT = 66; // degrees: how the front book stands, and those to its left and right
const SEEN = 6;                // how many books either side are drawn
const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));

// Where a book stands, `d` places from the front one. Lengths are shares of a book's longer side.
function standing(d: number) {
  const near = clamp(Math.abs(d), 0, 1), far = Math.max(0, Math.abs(d) - 1), way = Math.sign(d);
  return { x: way * (near * 0.82 + far * 0.24), z: -(near * 0.42 + far * 0.1), turn: REST + ((d < 0 ? LEFT : RIGHT) - REST) * near };
}

// Development only (?books=6): made-up books, to see a full row before there is one.
const MADE_UP: [string, string, string, [number, number]][] = [['Salt Flats', '#d8cfc0', '#3a332a', [8, 10]], ['Night Buses', '#1d2440', '#f0cf7a', [10, 10]], ['Tide Tables', '#5f8a86', '#f4f1ea', [11, 8.5]], ['Small Rooms', '#b5573a', '#f6e9d6', [6, 9]], ['Winter Light', '#e9e6df', '#23252b', [12, 12]], ['Field Notes', '#6d7a4f', '#f4f1ea', [8, 6]], ['Long Weekend', '#2a2a2d', '#c9c5bb', [14, 11]]];
function madeUp(first: ShelfItem, n: number): ShelfItem[] {
  return [first, ...Array.from({ length: n - 1 }, (_, i) => {
    const [title, paper, ink, [w, h]] = MADE_UP[i % MADE_UP.length], { book } = first, words = (size: number) => [{ id: 't' + i, type: 'text' as const, x: 0.1, y: 0.4, w: 0.8, h: 0.2, text: title, font: 'lora' as const, size, color: ink, align: 'center' as const, lineHeight: 1.2, letterSpacing: 0 }];
    return { ...first, draft: true, book: { ...book, slug: `made-up-${i}`, title, shape: { w, h }, front: { id: 'f', background: paper, elements: words(0.09) }, back: { id: 'b', background: paper, elements: words(0.035) }, spine: { ...book.spine, text: title, background: paper, color: ink } } };
  })];
}

export default function Shelf({ items: given }: { items: ShelfItem[] }) {
  const [items, setItems] = useState(given);
  useEffect(() => {
    const n = process.env.NODE_ENV === 'development' ? Number(new URLSearchParams(window.location.search).get('books')) : 0;
    setItems(n > 1 && given[0] ? madeUp(given[0], Math.min(n, 40)) : given);
  }, [given]);
  const [at, setAt] = useState(0), [over, setOver] = useState(0); // the front book, and how often it was turned over
  const [drag, setDrag] = useState<number | null>(null);          // how far the hand has moved it, while it holds it
  const stage = useRef<HTMLDivElement>(null), grip = useRef({ x: 0, moved: false, last: 0, when: 0, speed: 0 }), idle = useRef(0);
  const many = items.length > 1, last = items.length - 1, front = items[Math.min(at, last)];
  const go = (to: number) => { const next = clamp(to, 0, last); if (next !== at) { setAt(next); setOver(0); } };

  // While it is held, the row follows the hand; a book alone turns with it.
  const size = () => stage.current?.querySelector<HTMLElement>('[data-book]')?.offsetWidth || 240;
  const place = at - (many && drag !== null ? clamp(drag / (size() * 0.8), at - last - 0.3, at + 0.3) : 0);
  const byHand = !many && drag !== null ? drag * 0.5 : 0;

  const down = (e: PointerEvent) => { if (e.button === 0) grip.current = { x: e.clientX, moved: false, last: e.clientX, when: e.timeStamp, speed: 0 }; };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && !e.buttons) {
      // The front book leans toward the pointer.
      const box = e.currentTarget.getBoundingClientRect();
      e.currentTarget.style.setProperty('--ly', `${(((e.clientX - box.left) / box.width - 0.5) * 22).toFixed(1)}deg`);
      e.currentTarget.style.setProperty('--lx', `${((0.5 - (e.clientY - box.top) / box.height) * 10).toFixed(1)}deg`);
      return;
    }
    const g = grip.current;
    if (!g.when) return;
    if (!g.moved && Math.abs(e.clientX - g.x) > 6) { g.moved = true; e.currentTarget.setPointerCapture(e.pointerId); }
    if (!g.moved) return;
    g.speed = g.speed * 0.5 + ((e.clientX - g.last) / Math.max(1, e.timeStamp - g.when)) * 0.5;
    g.last = e.clientX; g.when = e.timeStamp;
    setDrag(e.clientX - g.x);
  };
  const up = () => {
    const g = grip.current;
    if (g.moved && drag !== null) {
      if (many) { const to = Math.round(place - g.speed * 0.9); go(to === at && Math.abs(drag) > 60 ? at - Math.sign(drag) : to); }
      else setOver(over + Math.round((byHand + g.speed * 90) / 180));
    }
    g.when = 0; setDrag(null);
    window.setTimeout(() => { g.moved = false; }, 0); // after the click that ends a drag
  };
  const leave = () => { stage.current?.style.removeProperty('--lx'); stage.current?.style.removeProperty('--ly'); };
  const click = (e: MouseEvent, i: number) => {
    if (grip.current.moved) { e.preventDefault(); return; } // it was dragged, not clicked
    if (i !== at && !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)) { e.preventDefault(); go(i); }
  };
  const keys = (e: KeyboardEvent) => {
    const to = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: last }[e.key];
    if (to === undefined || !many || e.metaKey || e.ctrlKey || e.altKey) return;
    e.preventDefault();
    go(to);
    stage.current?.querySelectorAll<HTMLElement>('a')[clamp(to, 0, last)]?.focus({ preventScroll: true });
  };
  // A sideways scroll moves the row one book at a time; up and down stays the page's own.
  const wheel = useRef<(e: WheelEvent) => void>(() => {});
  wheel.current = (e) => {
    if (!many || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault();
    if (Math.abs(e.deltaX) < 8 || performance.now() - idle.current < 260) return;
    idle.current = performance.now();
    go(at + Math.sign(e.deltaX));
  };
  useEffect(() => {
    const el = stage.current!, on = (e: WheelEvent) => wheel.current(e);
    el.addEventListener('wheel', on, { passive: false });
    return () => el.removeEventListener('wheel', on);
  }, []);

  return (
    <Sheet tint="photobooks" page>
      <section className={styles.shelf} aria-label="The photobooks" onKeyDown={keys}>
        <div ref={stage} className={styles.stage} data-held={drag !== null || undefined} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={leave}>
          <ul>
            {items.map(({ book, photoBase }, i) => {
              const d = i - place, { x, z, turn } = standing(d), ratio = book.shape.w / book.shape.h, isFront = i === at;
              return (
                <li key={book.slug} data-front={isFront || undefined} style={{ '--x': x, '--z': z, visibility: Math.abs(d) > SEEN ? 'hidden' : undefined } as CSSProperties}>
                  <Link href={`/photobooks/${book.slug}`} draggable={false} tabIndex={isFront ? 0 : -1} aria-label={isFront ? `Open ${book.title}` : book.title} onClick={(e) => click(e, i)}>
                    <div data-book className={styles.book} style={{ '--w': Math.min(1, ratio), '--h': Math.min(1, 1 / ratio), '--thick': `${Math.min(2.6, 0.9 + spineWidth(book) * 4)}rem`, '--turn': `${(turn + (isFront ? over * 180 + byHand : 0)).toFixed(2)}deg` } as CSSProperties}>
                      <div className={styles.rear}><PageView book={book} side="back" photoBase={photoBase} /></div>
                      <div className={styles.edges} /><div className={styles.edges} data-top /><div className={styles.edges} data-foot />
                      <div className={styles.spine}><SpineView spine={book.spine} /></div>
                      <div className={styles.front}><PageView book={book} side="front" photoBase={photoBase} /></div>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
        <div className={styles.label}>
          <h2 aria-live="polite">{front.book.title}</h2>
          <p>{front.book.pages.length} pages{front.draft ? ', draft' : ''}</p>
          <p className={styles.acts}>
            <Link href={`/photobooks/${front.book.slug}`}>Open the book</Link>
            <button type="button" onClick={() => setOver(over + 1)}>Turn it over</button>
          </p>
          {many && (
            <p className={styles.steps}>
              <button type="button" disabled={at === 0} onClick={() => go(at - 1)}>Previous</button>
              <span>{at + 1} of {items.length}</span>
              <button type="button" disabled={at === last} onClick={() => go(at + 1)}>Next</button>
            </p>
          )}
        </div>
        <p className={styles.credit}>The shelf is inspired by <a href="https://github.com/dmtrbrl/discography" target="_blank" rel="noopener noreferrer">Discography</a>, and the pages turn with <a href="https://github.com/dmtrbrl/leafthrough" target="_blank" rel="noopener noreferrer">LeafThrough</a>, both by Dmytro Barylo.</p>
      </section>
    </Sheet>
  );
}
