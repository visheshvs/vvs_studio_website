'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Photobook } from '@/lib/photobook/model';
import { spreads } from '@/lib/photobook/model';
import { PageView, type Side } from './PageView';
import styles from './photobook.module.css';

export default function Reader({ book, photoBase }: { book: Photobook; photoBase: string }) {
  const root = useRef<HTMLElement>(null);
  const [single, setSingle] = useState(false);
  const [index, setIndex] = useState(0);
  const [turn, setTurn] = useState<{ from: number; to: number } | null>(null);
  const [copied, setCopied] = useState(false);
  const [canFill, setCanFill] = useState(false);
  const swipeFrom = useRef<number | null>(null);

  useEffect(() => {
    const narrow = window.matchMedia('(max-width: 767px)');
    const update = () => {
      setSingle(narrow.matches);
      setIndex(0);
      setTurn(null);
    };
    update();
    setCanFill(document.fullscreenEnabled);
    narrow.addEventListener('change', update);
    return () => narrow.removeEventListener('change', update);
  }, []);

  // Cover, inside cover + page 1, the spreads, then the back.
  const inner = spreads(book.pages.length);
  const views: [Side, Side][] = [[null, 'front'], ...inner, ['back', null]];
  const singles: Side[] = ['front', ...book.pages.map((_, i) => i), 'back'];
  const count = single ? singles.length : views.length;

  const go = useCallback(
    (step: number) => {
      if (turn) return;
      const to = Math.min(count - 1, Math.max(0, index + step));
      if (to === index) return;
      const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (single || calm) setIndex(to);
      else setTurn({ from: index, to });
    },
    [turn, count, index, single],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') go(1);
      if (event.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go]);

  const ratio = book.shape.w / book.shape.h;
  const page = (side: Side) => <PageView book={book} side={side} photoBase={photoBase} />;

  const forward = turn ? turn.to > turn.from : true;
  const from = views[turn?.from ?? index] ?? views[0];
  const to = views[turn?.to ?? index] ?? views[0];
  // While a leaf turns, the pages under it are the ones it uncovers or has not covered yet.
  const left = turn ? (forward ? from[0] : to[0]) : from[0];
  const right = turn ? (forward ? to[1] : from[1]) : from[1];
  const half = (side: Side, where: string) => <div className={`${styles.half} ${where}`} style={{ visibility: side === null ? 'hidden' : 'visible' }}>{page(side)}</div>;

  return (
    <main ref={root} className={styles.reader}>
      <header className={styles.bar}>
        <Link href="/photobooks">← Shelf</Link>
        <span>{book.title}</span>
        <span className={styles.tools}>
          <button onClick={() => navigator.clipboard.writeText(window.location.href).then(() => setCopied(true))}>{copied ? 'Link copied' : 'Copy link'}</button>
          {canFill && (
            <button onClick={() => (document.fullscreenElement ? document.exitFullscreen() : root.current?.requestFullscreen())}>Full screen</button>
          )}
        </span>
      </header>

      <div
        className={styles.stage}
        onPointerDown={(e) => (swipeFrom.current = e.clientX)}
        onPointerUp={(e) => {
          if (swipeFrom.current === null) return;
          const moved = e.clientX - swipeFrom.current;
          swipeFrom.current = null;
          if (Math.abs(moved) > 40) go(moved < 0 ? 1 : -1);
          else {
            const box = e.currentTarget.getBoundingClientRect();
            go(e.clientX > box.left + box.width / 2 ? 1 : -1);
          }
        }}
      >
        {single ? (
          <div className={styles.single} style={{ aspectRatio: ratio, width: `min(100cqw, ${ratio * 100}cqh)` }}>
            {page(singles[index] ?? 'front')}
          </div>
        ) : (
          <div className={styles.spread} style={{ aspectRatio: ratio * 2, width: `min(100cqw, ${ratio * 200}cqh)` }}>
            {half(left, styles.left)}
            {half(right, styles.right)}
            {turn && (
              <div
                key={`${turn.from}-${turn.to}`}
                className={`${styles.leaf} ${forward ? styles.turnForward : styles.turnBack}`}
                onAnimationEnd={() => {
                  setIndex(turn.to);
                  setTurn(null);
                }}
              >
                <div className={styles.face}>{page(forward ? from[1] : from[0])}</div>
                <div className={`${styles.face} ${styles.reverse}`}>{page(forward ? to[0] : to[1])}</div>
              </div>
            )}
          </div>
        )}
      </div>

      <footer className={styles.bar}>
        <button onClick={() => go(-1)} disabled={index === 0}>Previous</button>
        <span>{index + 1} / {count}</span>
        <button onClick={() => go(1)} disabled={index >= count - 1}>Next</button>
      </footer>
    </main>
  );
}
