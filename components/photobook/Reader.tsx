'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Photobook } from '@/lib/photobook/model';
import { spreads } from '@/lib/photobook/model';
import { playTurn } from '@/lib/playPage';
import { useSoundSwitch } from '@/lib/useSoundSwitch';
import { SoundIcon } from '@/components/room3d/Icons';
import { PageView, type Side } from './PageView';
import { canPlay } from '@/lib/photobook/track';
import Listen from './Listen';
import PaperBook, { type Paper } from './PaperBook';
import TurningLeaf from './TurningLeaf';
import styles from './photobook.module.css';

export default function Reader({ book: given, photoBase }: { book: Photobook; photoBase: string }) {
  const [book, setBook] = useState(given);
  // Development only (?cover=soft, ?cover=hard): the other kind of cover, without changing the book.
  useEffect(() => {
    const cover = process.env.NODE_ENV === 'development' ? new URLSearchParams(window.location.search).get('cover') : null;
    setBook(cover === 'soft' || cover === 'hard' ? { ...given, cover } : given);
  }, [given]);
  const root = useRef<HTMLElement>(null);
  const [single, setSingle] = useState(false);
  const [index, setIndex] = useState(0);
  const [turn, setTurn] = useState<{ from: number; to: number } | null>(null);
  const [copied, setCopied] = useState(false);
  const [canFill, setCanFill] = useState(false);
  const swipeFrom = useRef<number | null>(null);
  // PROTOTYPE: the pages as real paper take over once they are drawn. /photobooks/<book>?turn=old keeps the present turn.
  const [tries, setTries] = useState(false), [paper, setPaper] = useState<Paper | null>(null);
  const [drawn, setDrawn] = useState<Paper | null>(null); // ready, and waiting for a page in the air to land
  const wish = useRef(0); // a turn asked for while the paper pages were about to be ready: they make it
  const [sound, toggleSound] = useSoundSwitch();
  useEffect(() => { setTries(new URLSearchParams(window.location.search).get('turn') !== 'old'); }, []);

  useEffect(() => {
    const narrow = window.matchMedia('(max-width: 767px)');
    const update = () => {
      setSingle(narrow.matches);
      setIndex(0);
      setTurn(null);
      setPaper(null);
      setDrawn(null);
    };
    update();
    setCanFill(document.fullscreenEnabled);
    narrow.addEventListener('change', update);
    return () => narrow.removeEventListener('change', update);
  }, []);

  // Closed front, the open spreads, closed back. The blank halves are the insides of the covers.
  const open = spreads(book.pages.length).map(([l, r]) => [l ?? 'inside', r ?? 'inside'] as [Side, Side]);
  const views: [Side, Side][] = [[null, 'front'], ...open, ['back', null]];
  const singles: Side[] = ['front', ...book.pages.map((_, i) => i), 'back'];
  const count = single ? singles.length : views.length;

  const flip = useCallback(
    (step: number) => {
      if (turn) return;
      const to = Math.min(count - 1, Math.max(0, index + step));
      if (to === index) return;
      const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (calm) setIndex(to);
      else {
        setTurn({ from: index, to });
        const board = book.cover !== 'soft' && [index, to].some((i) => i === 0 || (!single && i === count - 1));
        playTurn({ phase: 'start', board, closing: board && (to === 0 || to === count - 1), seconds: 0.9 });
      }
    },
    [turn, count, index, book.cover, single],
  );
  const landed = ({ to }: { to: number }) => {
    const shut = to === 0 || (!single && to === count - 1);
    if (book.cover !== 'soft' && shut) playTurn({ phase: 'end', board: true, closing: true, seconds: 0 });
    setIndex(to);
  };
  const flipNow = useRef(flip);
  useEffect(() => { flipNow.current = flip; });
  // The first turn is asked for early, often before the paper pages are ready. They get a moment to
  // make it themselves; the plain turn makes it if they take longer.
  const late = useRef(0);
  const go = useCallback(
    (step: number) => {
      if (paper) return step > 0 ? paper.next() : paper.prev();
      if (!tries || turn) return flip(step);
      if (wish.current) return;
      wish.current = step;
      late.current = window.setTimeout(() => { const asked = wish.current; wish.current = 0; if (asked) flipNow.current(asked); }, 350);
    },
    [paper, tries, turn, flip],
  );
  useEffect(() => () => window.clearTimeout(late.current), []);
  // The paper pages take over between two turns, at the same place in the book.
  useEffect(() => {
    if (!drawn || turn) return;
    drawn.show(index);
    setDrawn(null);
    setPaper(drawn);
    const asked = wish.current;
    wish.current = 0;
    if (asked) window.setTimeout(() => (asked > 0 ? drawn.next() : drawn.prev()), 220); // once they are in sight
  }, [drawn, turn, index]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
      event.preventDefault(); // the arrows turn pages and never scroll
      go(event.key === 'ArrowRight' ? 1 : -1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go]);

  // Hard covers are a little larger than the pages, on the three outer edges.
  const stiff = book.cover !== 'soft'; // a soft cover is a sheet like the others
  const overhang = stiff ? book.shape.h * 0.018 : 0;
  const slotW = book.shape.w + overhang;
  const slotH = book.shape.h + 2 * overhang;
  const ratio = slotW / slotH;
  const inY = `${(overhang / slotH) * 100}%`;
  const inX = `${(overhang / slotW) * 100}%`;
  const page = (side: Side) => <PageView book={book} side={side} photoBase={photoBase} />;

  const forward = turn ? turn.to > turn.from : true;
  const from = views[turn?.from ?? index] ?? views[0];
  const to = views[turn?.to ?? index] ?? views[0];
  // While a leaf turns, what lies under it is what it uncovers or has not covered yet.
  const left = turn ? (forward ? from[0] : to[0]) : from[0];
  const right = turn ? (forward ? to[1] : from[1]) : from[1];
  // The covers themselves turn when going into or out of a closed book.
  const rigid = stiff && turn !== null && [turn.from, turn.to].some((i) => i === 0 || i === views.length - 1);
  // A closed book sits in the middle of the stage.
  const settled = turn?.to ?? index;
  const shift = settled === 0 ? '-25%' : settled === views.length - 1 ? '25%' : '0%';
  const board = (onLeft: boolean) => (onLeft ? book.front.background : book.back.background);

  // A paper page. Its shading by the spine belongs to the sheet, so it travels with a turn.
  const sheetOf = (side: Side, onLeft: boolean) => (
    <>
      {page(side)}
      <div className={onLeft ? styles.gutterLeft : styles.gutterRight} />
    </>
  );
  const hard = (side: Side, onLeft: boolean) => (
    <div data-soft={!stiff || undefined} className={`${styles.hard} ${onLeft ? styles.hardLeft : styles.hardRight}`}>
      {page(side)}
      <div className={side === 'inside' ? (onLeft ? styles.gutterLeft : styles.gutterRight) : styles.hinge} />
    </div>
  );
  const half = (side: Side, onLeft: boolean) => {
    if (side === null) return null;
    const isPage = typeof side === 'number' || !stiff;
    return (
      <div className={`${styles.half} ${onLeft ? styles.left : styles.right}`}>
        {isPage ? (
          <div className={`${styles.board} ${onLeft ? styles.hardLeft : styles.hardRight}`} style={{ background: board(onLeft) }}>
            <div className={styles.sheet} style={{ top: inY, bottom: inY, left: onLeft ? inX : 0, right: onLeft ? 0 : inX }}>{sheetOf(side, onLeft)}</div>
          </div>
        ) : (
          hard(side, onLeft)
        )}
      </div>
    );
  };

  // The turning leaf is a whole cover, or just the page inside the cover's edge.
  const leafBox = rigid
    ? { top: 0, bottom: 0, width: '50%', left: forward ? '50%' : '0%' }
    : (() => {
        const width = (book.shape.w / slotW) * 50;
        return { top: inY, bottom: inY, width: `${width}%`, left: forward ? '50%' : `${50 - width}%` };
      })();
  const face = (side: Side, onLeft: boolean) => (side === null ? null : rigid ? hard(side, onLeft) : sheetOf(side, onLeft));

  // On a phone one page shows at a time: it lifts off to the left, or is laid back down.
  const onward = turn !== null && turn.to > turn.from;
  const whole = (i: number) => {
    const side = singles[i] ?? 'front';
    return side === 'front' || side === 'back' ? hard(side, false) : page(side);
  };
  const lone = turn ? (onward ? turn.to : turn.from) : index; // the page lying still
  const moving = turn ? Math.min(turn.from, turn.to) : 0; // the page in the air

  return (
    <main ref={root} className={styles.reader}>
      <header className={styles.bar}>
        <Link href="/photobooks">Back to the shelf</Link>
        <span>{book.title}</span>
        <span className={styles.tools}>
          <button aria-label="Sound" aria-pressed={sound} title={sound ? 'Sound: on' : 'Sound: off'} onClick={toggleSound}><SoundIcon on={sound} /></button>
          <button onClick={() => navigator.clipboard.writeText(window.location.href).then(() => setCopied(true))}>{copied ? 'Link copied' : 'Copy link'}</button>
          {canFill && (
            <button onClick={() => (document.fullscreenElement ? document.exitFullscreen() : root.current?.requestFullscreen())}>Full screen</button>
          )}
        </span>
      </header>

      <div className={styles.desk}>
      {tries && (
        <div className={styles.over} data-on={paper !== null || undefined} inert={!paper}>
          <PaperBook key={String(single)} book={book} photoBase={photoBase} single={single} start={index} onReady={setDrawn} onView={(view) => { if (paper) setIndex(view); }} onFail={() => { setTries(false); setPaper(null); setDrawn(null); }} />
        </div>
      )}
      <div
        className={styles.stage}
        data-off={paper !== null || undefined}
        data-waits={(tries && !paper && !turn && stiff && index === 0) || undefined}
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
            {whole(lone)}
            {turn && (
              <TurningLeaf
                key={`${turn.from}-${turn.to}`}
                forward
                reverse={!onward}
                rigid={stiff && singles[moving] === 'front'}
                style={{ top: 0, bottom: 0, left: 0, width: '100%' }}
                front={whole(moving)}
                back={<div style={{ width: '100%', height: '100%', background: book.insideColor ?? book.front.background }} />}
                onDone={() => {
                  landed(turn);
                  setTurn(null);
                }}
              />
            )}
          </div>
        ) : (
          <div className={styles.spread} style={{ aspectRatio: ratio * 2, width: `min(100cqw, ${ratio * 200}cqh)`, transform: `translateX(${shift})` }}>
            {/* One shadow under the whole book, so no page ever casts onto its neighbour. */}
            <div className={styles.under} style={{ left: left === null ? '50%' : 0, right: right === null ? '50%' : 0 }} />
            {half(left, true)}
            {half(right, false)}
            {turn && (
              <>
                {(forward ? right : left) !== null && <div data-shadow className={`${styles.cast} ${forward ? styles.castRight : styles.castLeft}`} />}
                <TurningLeaf
                  key={`${turn.from}-${turn.to}`}
                  forward={forward}
                  rigid={rigid}
                  style={leafBox}
                  front={face(forward ? from[1] : from[0], !forward)}
                  back={face(forward ? to[0] : to[1], forward)}
                  onDone={() => {
                    landed(turn);
                    setTurn(null);
                  }}
                />
              </>
            )}
          </div>
        )}
      </div>
      </div>

      {canPlay(book.track) && <Listen track={book.track} />}

      <footer className={styles.bar}>
        <button onClick={() => go(-1)} disabled={index === 0}>Previous</button>
        <span>{index + 1} / {count}</span>
        <button onClick={() => go(1)} disabled={index >= count - 1}>Next</button>
      </footer>
    </main>
  );
}
