'use client';

import { useRef, useState, type DragEvent, type KeyboardEvent } from 'react';
import { movePage, movesWith, nudgePage, removePages, spreads, type Photobook } from '@/lib/photobook/model';
import { PageView, type Side } from './PageView';
import styles from './designer.module.css';

type Props = {
  book: Photobook;
  photoBase: string;
  change: (edit: (book: Photobook) => Photobook) => void;
  onRemove: (ids: string[]) => boolean; // false when nothing was removed
  onDuplicate: (page: number) => string | null; // the copy's id
  onOpen: (page: number) => void;
  onDone: () => void;
};

// Every page of the book at once, to put them in another order. The covers show, but stay.
export default function Arrange({ book, photoBase, change, onRemove, onDuplicate, onOpen, onDone }: Props) {
  const [chosenIds, setChosenIds] = useState<string[]>([]);
  const [dragging, setDragging] = useState<number | null>(null);
  const [gap, setGap] = useState<{ page: number; after: boolean } | null>(null);
  const [note, setNote] = useState('');
  const grid = useRef<HTMLDivElement>(null);

  const picked = book.pages.flatMap((p, i) => (chosenIds.includes(p.id) ? [i] : []));
  const group = (index: number) => (index < 0 ? [] : movesWith(book.pages, index));
  const marked = new Set(picked.flatMap(group));
  // Moving and opening are for one page (or one pair); removing is for any number.
  const chosen = picked.length && marked.size === group(picked[0]).length ? picked[0] : -1;
  const lifted = dragging === null ? [] : group(dragging);

  const apply = (index: number, next: Photobook) => {
    const id = book.pages[index].id;
    setChosenIds([id]);
    if (next === book) return;
    change(() => next);
    const at = movesWith(next.pages, next.pages.findIndex((p) => p.id === id)).map((i) => i + 1);
    setNote(at.length > 1 ? `Now pages ${at.join(' and ')}. They share a photo, so they move together and start on a left page.` : `Now page ${at[0]}.`);
  };

  const nudge = (direction: 1 | -1) => chosen >= 0 && apply(chosen, nudgePage(book, chosen, direction));

  const remove = () => {
    const count = marked.size;
    if (!count || !onRemove(chosenIds)) return;
    setChosenIds([]);
    setNote(`Removed ${count} page${count > 1 ? 's' : ''}. Undo brings ${count > 1 ? 'them' : 'it'} back.`);
  };

  const onKey = (event: KeyboardEvent, index: number) => {
    if (event.key === 'Backspace' || event.key === 'Delete') {
      event.preventDefault();
      return remove();
    }
    const direction = ({ ArrowLeft: -1, ArrowRight: 1 } as const)[event.key as 'ArrowLeft' | 'ArrowRight'];
    if (!direction) return;
    event.preventDefault();
    const { id } = book.pages[index];
    apply(index, nudgePage(book, index, direction));
    requestAnimationFrame(() => grid.current?.querySelector<HTMLElement>(`[data-page='${id}']`)?.focus());
  };

  const over = (event: DragEvent, index: number) => {
    if (dragging === null) return;
    event.preventDefault();
    const box = event.currentTarget.getBoundingClientRect();
    setGap({ page: index, after: event.clientX > box.left + box.width / 2 });
  };

  const drop = (event: DragEvent) => {
    if (dragging === null) return;
    event.preventDefault();
    event.stopPropagation();
    if (gap) apply(dragging, movePage(book, dragging, gap.page + (gap.after ? 1 : 0)));
    setDragging(null);
    setGap(null);
  };

  const size = { aspectRatio: book.shape.w / book.shape.h };
  const face = (side: Side) => (
    <span className={styles.sheet} style={size}>
      <PageView book={book} side={side} photoBase={photoBase} designing />
    </span>
  );

  return (
    <section className={styles.arrange} onDrop={drop} aria-label="Arrange pages">
      <div className={styles.links}>
        <h2>Arrange pages</h2>
        <button disabled={chosen < 0 || nudgePage(book, chosen, -1) === book} onClick={() => nudge(-1)}>Move earlier</button>
        <button disabled={chosen < 0 || nudgePage(book, chosen, 1) === book} onClick={() => nudge(1)}>Move later</button>
        <button disabled={chosen < 0} onClick={() => onOpen(chosen)}>Open this page</button>
        <button
          disabled={chosen < 0}
          onClick={() => {
            const id = onDuplicate(chosen);
            if (!id) return;
            setChosenIds([id]);
            setNote('Copied. The copy is chosen.');
          }}
        >
          Duplicate
        </button>
        <button disabled={!marked.size || removePages(book, chosenIds) === book} onClick={remove}>{marked.size > 1 ? `Remove ${marked.size} pages` : 'Remove page'}</button>
        <button onClick={onDone}>Done</button>
        <p role="status">{note || 'Drag a page to its new place, or choose one and use the arrow keys. Hold Shift to choose several to remove. The covers stay where they are.'}</p>
      </div>
      <div ref={grid} className={styles.grid}>
        <div className={styles.fixed}>{face('front')}Front cover</div>
        {spreads(book.pages.length).map((pair) => (
          <div key={pair.map((i) => (i === null ? '' : book.pages[i].id)).join()} className={styles.pair}>
            {pair.map((i, at) =>
              i === null ? (
                <span key={at} className={styles.sheet} style={size} />
              ) : (
                <button
                  key={book.pages[i].id}
                  data-page={book.pages[i].id}
                  aria-pressed={marked.has(i)}
                  data-lifted={lifted.includes(i)}
                  data-gap={gap?.page === i ? (gap.after ? 'after' : 'before') : undefined}
                  draggable
                  onClick={(e) => {
                    const { id } = book.pages[i];
                    const own = group(i).map((n) => book.pages[n].id);
                    if (!(e.shiftKey || e.metaKey)) setChosenIds([id]);
                    else setChosenIds(marked.has(i) ? chosenIds.filter((c) => !own.includes(c)) : [...chosenIds, id]);
                  }}
                  onDoubleClick={() => onOpen(i)}
                  onKeyDown={(e) => onKey(e, i)}
                  onDragStart={(e) => {
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', '');
                    setDragging(i);
                  }}
                  onDragOver={(e) => over(e, i)}
                  onDragEnd={() => {
                    setDragging(null);
                    setGap(null);
                  }}
                >
                  {face(i)}
                  <span>{i + 1}{book.checkPages.includes(book.pages[i].id) && <b> • check</b>}</span>
                </button>
              ),
            )}
          </div>
        ))}
        <div className={styles.fixed}>{face('back')}Back cover</div>
      </div>
    </section>
  );
}
