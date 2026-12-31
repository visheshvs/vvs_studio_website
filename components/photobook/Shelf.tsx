'use client';
// The Photobooks page: the books standing side by side, each a link to its reader. (Flicking through
// them is for the shelf in the room.)
import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { Photobook } from '@/lib/photobook/model';
import Sheet from '@/components/pages/Sheet';
import Book3D from './Book3D';
import styles from './shelf.module.css';

export type ShelfItem = { book: Photobook; draft: boolean; photoBase: string };

// Development only (?books=6): made-up books, to see the page fuller than it is yet.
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
  return (
    <Sheet tint="photobooks" page>
      <ul className={styles.shelf} data-one={items.length === 1 || undefined}>
        {items.map(({ book, draft, photoBase }) => (
          <li key={book.slug}>
            <Link href={`/photobooks/${book.slug}`}>
              <div className={styles.stands}><Book3D book={book} photoBase={photoBase} /></div>
              <h2>{book.title}</h2>
              <p>{book.pages.length} pages{draft ? ', draft' : ''}</p>
            </Link>
          </li>
        ))}
      </ul>
      <p className={styles.credit}>The books are inspired by <a href="https://github.com/dmtrbrl/discography" target="_blank" rel="noopener noreferrer">Discography</a>, and their pages turn with <a href="https://github.com/dmtrbrl/leafthrough" target="_blank" rel="noopener noreferrer">LeafThrough</a>, both by Dmytro Barylo.</p>
    </Sheet>
  );
}
