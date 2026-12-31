'use client';

// The notebook, stepped into: two open pages laid over the one in the room. The left page is
// empty and the right one lists every journal entry. An entry that lives on Substack opens
// there in a new tab; one that lives on this site turns the page and is written across both pages,
// with a way back that turns the page the other way. All of it is real text and real links.
// The pages turn as paper that bends (paperTurn.ts, loaded once the notebook is opened); where that
// cannot be, a flat leaf turns instead. This file itself must not import three.js.
import { flushSync } from 'react-dom';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { noPush, ONE_PAGE, pagePush, SUBSTACK_URL, type JournalItem } from '@/lib/roomJournal';
import type { OpenId } from '@/lib/roomOpen';
import { playTurn } from '@/lib/playPage';
import { drawPage, halfOf } from './drawPage';
import type { PaperTurn } from './paperTurn';
import styles from './journal.module.css';

type Props = {
  open: OpenId | null;                       // 'journal', 'journal/<slug>' or something else
  items: JournalItem[];
  pages: Record<string, ReactNode>;          // the entries on this site, by slug
  calm: () => boolean;
  onEntry: (slug: string) => void;
  onReturn: () => void;                      // from an entry to the list
  onClose: () => void;                       // back to the table
  onFollow: (e: MouseEvent, href: string) => void;
};

// What the two pages show: the list (slug null), or an entry from its nth pair of pages.
type View = { slug: string | null; n: number };
type Turn = { from: View; to: View; forward: boolean; paper: boolean };
const LIST: View = { slug: null, n: 0 };

// How many screens of columns a text runs to; 0 while it is not laid out.
function pagesOf(flow: HTMLElement): number {
  const gap = parseFloat(getComputedStyle(flow).columnGap) || 0;
  return flow.clientWidth ? Math.max(1, Math.ceil((flow.scrollWidth + gap) / (flow.clientWidth + gap) - 0.02)) : 0;
}

export default function Journal({ open, items, pages, calm, onEntry, onReturn, onClose, onFollow }: Props) {
  const [view, setView] = useState<View>(LIST);
  const [turn, setTurn] = useState<Turn | null>(null);
  const [pairs, setPairs] = useState(1); // how many pairs of pages the entry fills (on a phone, how many pages)
  const [landed, setLanded] = useState(false); // the page came by paper, so it needs no fading in
  const paperHost = useRef<HTMLDivElement>(null), paper = useRef<PaperTurn | null>(null), begun = useRef<Turn | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const shown = useRef(view);
  const wasOpen = useRef(false);
  shown.current = turn ? turn.to : view;

  // Goes to a view: by turning a leaf, or at once where there is no room for one or it is not wanted.
  const go = useCallback((to: View, forward: boolean) => {
    const now = { from: shown.current, to, forward };
    if (!calm() && paper.current) { setTurn({ ...now, paper: true }); return; }
    setLanded(false);
    if (calm() || window.matchMedia(ONE_PAGE).matches) { setTurn(null); setView(to); setArrived({ to, from: shown.current }); return; }
    playTurn({ phase: 'start', board: false, closing: false, seconds: 0.75 });
    setTurn({ ...now, paper: false });
  }, [calm]);

  // The keyboard goes to the entry's heading, and on the way back to the entry it came from.
  const [arrived, setArrived] = useState<{ to: View; from: View } | null>(null);
  useEffect(() => {
    if (!arrived || arrived.to.slug === arrived.from.slug || root.current?.closest('[hidden], [inert]')) return;
    root.current?.querySelector<HTMLElement>(arrived.to.slug ? '[data-live] [data-heading]' : `[data-live] [data-entry="${arrived.from.slug}"]`)?.focus({ preventScroll: true });
  }, [arrived]);

  const slug = open?.startsWith('journal/') ? open.slice('journal/'.length) : null;
  const inUse = open === 'journal' || slug !== null;
  useEffect(() => {
    const before = wasOpen.current;
    wasOpen.current = inUse;
    if (inUse && shown.current.slug === slug) return;
    if (inUse && before) go({ slug, n: 0 }, slug !== null);
    else { setTurn(null); setLanded(false); setView({ slug, n: 0 }); } // opened straight at an entry, or closed: the room's own notebook shows the list
  }, [slug, inUse, go]);

  const done = () => {
    if (!turn) return;
    setView(turn.to); setTurn(null);
    setArrived(turn);
  };

  // The paper is fetched when the notebook is opened, and given back when it is closed.
  useEffect(() => {
    if (!inUse || calm()) return;
    let gone = false;
    import('./paperTurn').then(({ createPaperTurn }) => {
      if (gone || !paperHost.current || !root.current) return;
      paper.current = createPaperTurn(paperHost.current, getComputedStyle(root.current).getPropertyValue('--paper').trim() || '#f4ecd8');
    }).catch(() => {}); // the flat leaf turns
    return () => { gone = true; paper.current?.dispose(); paper.current = null; };
  }, [inUse, calm]);

  // A turn by paper: the page being reached is laid out unseen, both are drawn, and the sheet turns over them.
  useLayoutEffect(() => {
    if (!turn?.paper || begun.current === turn) return;
    const from = root.current?.querySelector<HTMLElement>('[data-live] > div'), to = root.current?.querySelector<HTMLElement>('[data-next] > div'), by = paper.current;
    if (!from || !to || !by) { setTurn({ ...turn, paper: false }); return; }
    const flow = to.querySelector<HTMLElement>('[data-flow]'), fills = flow && pagesOf(flow);
    if (fills && fills !== pairs) { setPairs(fills); return; } // so that the page says how many there are
    begun.current = turn;
    const single = window.matchMedia(ONE_PAGE).matches, ratio = Math.min(2, window.devicePixelRatio || 1);
    const sheets = (el: HTMLElement) => { const drawn = drawPage(el, ratio); return single ? [drawn] : [halfOf(drawn, false), halfOf(drawn, true)]; };
    const over = (paperOff = false) => {
      if (begun.current !== turn) return;
      if (paperOff) { by.dispose(); if (paper.current === by) paper.current = null; }
      flushSync(() => { setLanded(true); setView(turn.to); setTurn(null); setArrived(turn); });
      requestAnimationFrame(() => requestAnimationFrame(() => by.hide()));
    };
    Promise.resolve().then(() => by.turn(sheets(from), sheets(to), turn.forward)).then(() => over(), (error) => { console.warn('journal: the paper pages are off:', error); over(true); });
  }, [turn, pairs]);
  useEffect(() => { if (!turn) begun.current = null; }, [turn]);

  // The arrow keys, the wheel, a finger's swipe and a click turn an entry's pages.
  const page = (by: number) => { const now = shown.current; if (now.slug && !turn && now.n + by >= 0 && now.n + by < pairs) go({ slug: now.slug, n: now.n + by }, by > 0); };
  // A click on a page turns it: the right one on, the left one back, from an entry's first page to the
  // list. (On a phone these are the halves of the one page.) `onto` is what a point on the page would do.
  const onto = (e: MouseEvent): (() => void) | null => {
    const now = shown.current;
    if (!now.slug || turn || (e.target as Element).closest('a, button, input, video, audio, iframe, summary')) return null;
    const box = e.currentTarget.getBoundingClientRect();
    if (e.clientX > box.left + box.width / 2) return now.n + 1 < pairs ? () => page(1) : null;
    return now.n > 0 ? () => page(-1) : onReturn;
  };
  const onPage = (e: MouseEvent) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.detail > 1 || window.getSelection()?.toString()) return; // words being marked stay
    onto(e)?.();
  };
  const pageRef = useRef(page);
  pageRef.current = page;
  useEffect(() => {
    if (!slug) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || (e.key === ' ' && (e.target as Element).closest?.('button, a'))) return;
      const by = ['ArrowRight', 'ArrowDown', 'PageDown'].includes(e.key) || (e.key === ' ' && !e.shiftKey) ? 1 : ['ArrowLeft', 'ArrowUp', 'PageUp', ' '].includes(e.key) ? -1 : 0;
      if (!by) return;
      e.preventDefault();
      pageRef.current(by);
    };
    let push = noPush, from: { x: number; y: number } | null = null;
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) return;
      const delta = (Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * (e.deltaMode ? 32 : 1);
      if (!delta) return;
      const next = pagePush(push, delta, performance.now());
      push = next.push;
      if (next.turn) pageRef.current(next.turn);
    };
    const onStart = (e: TouchEvent) => { from = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null; };
    const onEnd = (e: TouchEvent) => {
      if (!from) return;
      const x = e.changedTouches[0].clientX - from.x, y = e.changedTouches[0].clientY - from.y, far = Math.abs(x) > Math.abs(y) ? x : y;
      from = null;
      if (Math.abs(far) > 40) pageRef.current(far < 0 ? 1 : -1);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('touchstart', onStart, { passive: true });
    window.addEventListener('touchend', onEnd, { passive: true });
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('touchstart', onStart);
      window.removeEventListener('touchend', onEnd);
    };
  }, [slug]);

  // The text runs through columns, two to a pair of pages (one to a page on a phone); how many there are is read once it is laid out.
  useLayoutEffect(() => {
    const flow = turn?.paper ? null : root.current?.querySelector<HTMLElement>('[data-live] [data-flow]');
    if (!flow) return;
    const measure = () => {
      const fills = pagesOf(flow);
      if (fills) { setPairs(fills); setView((now) => (now.slug && now.n >= fills ? { ...now, n: fills - 1 } : now)); }
    };
    measure();
    const watcher = new ResizeObserver(measure);
    watcher.observe(flow);
    return () => watcher.disconnect();
  }, [view, turn]);

  const list = (
    <div className={styles.list} data-scrolls>
      <h2 data-list-heading tabIndex={-1}>journal</h2>
      <ul>
        {items.map((entry) => (
          <li key={entry.slug}>
            {entry.external
              ? <a href={entry.href} target="_blank" rel="noopener noreferrer" data-entry={entry.slug}><span>{entry.title}<span className={styles.srOnly}> (opens in a new tab)</span></span><small>{entry.date}</small><i aria-hidden="true">&#8599;</i></a>
              : <a href={entry.href} data-entry={entry.slug} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return; e.preventDefault(); onEntry(entry.slug); }}><span>{entry.title}</span><small>{entry.date}</small><i aria-hidden="true">&rarr;</i></a>}
          </li>
        ))}
      </ul>
      <p className={styles.foot}>
        <a className={styles.marked} href={SUBSTACK_URL} target="_blank" rel="noopener noreferrer">Read on Substack <span aria-hidden="true">&#8599;</span><span className={styles.srOnly}>(opens in a new tab)</span></a>
        <a className={styles.marked} data-ink="rose" href="/journal" onClick={(e) => onFollow(e, '/journal')}>All of the journal</a>
      </p>
    </div>
  );

  // Both pages of a view, at the notebook's full size.
  const spread = (at: View) => {
    const entry = at.slug ? items.find((item) => item.slug === at.slug) : undefined;
    return (
      <div className={styles.spread} data-kind={entry ? 'entry' : 'list'}>
        <div className={`${styles.left} ${styles.dots}`} /><div className={`${styles.right} ${styles.dots}`} />
        {entry ? (
          <>
            <div className={styles.window} data-scrolls>
              <article className={styles.flow} data-flow style={{ ['--pair' as string]: at.n }}>
                <time>{entry.date}</time>
                <h2 data-heading tabIndex={-1}>{entry.title}</h2>
                <div className={styles.prose}>{pages[entry.slug]}</div>
              </article>
            </div>
            <button type="button" className={styles.return} onClick={onReturn}><span aria-hidden="true">&larr;</span> Back to the list</button>
            <a className={`${styles.marked} ${styles.asPage}`} data-ink="green" href={entry.href} onClick={(e) => onFollow(e, entry.href)}>Open the full page</a>
            {pairs > 1 && (
              <div className={styles.pager}>
                <button type="button" aria-label="Previous page" disabled={at.n === 0} onClick={() => page(-1)}><span className={styles.long}>Previous</span><span className={styles.short} aria-hidden="true">&larr;</span></button>
                <span>{at.n + 1} of {pairs}</span>
                <button type="button" aria-label="Next page" disabled={at.n >= pairs - 1} onClick={() => page(1)}><span className={styles.long}>Next</span><span className={styles.short} aria-hidden="true">&rarr;</span></button>
              </div>
            )}
          </>
        ) : list}
        <button type="button" className={styles.close} title="Back to the table (Esc)" onClick={onClose}>Close</button>
      </div>
    );
  };
  const half = (at: View, side: 'left' | 'right', more = '') => <div className={`${styles.half} ${more}`} data-side={side}>{spread(at)}</div>;

  return (
    <div ref={root} className={`${styles.book} ${styles.ink}`}>
      {turn && !turn.paper ? (
        // The leaf in the air has the page being left on one face and the page being reached on the other.
        <div className={styles.turning} data-forward={turn.forward} aria-hidden="true" inert>
          {half(turn.forward ? turn.from : turn.to, 'left')}
          {half(turn.forward ? turn.to : turn.from, 'right')}
          <div className={styles.cast} />
          <div className={styles.leaf} onAnimationEnd={(e) => { if (e.target === e.currentTarget) done(); }}>
            {half(turn.forward ? turn.from : turn.to, 'right', styles.face)}
            {half(turn.forward ? turn.to : turn.from, 'left', `${styles.face} ${styles.back}`)}
          </div>
        </div>
      ) : <div key={view.slug ?? 'list'} className={styles.still} data-live data-landed={landed || undefined} inert={!!turn} onClick={onPage} onMouseMove={(e) => { e.currentTarget.style.cursor = onto(e) ? 'pointer' : ''; }}>{spread(view)}</div>}
      {turn?.paper && <div className={styles.next} data-next aria-hidden="true" inert>{spread(turn.to)}</div>}
      <div ref={paperHost} className={styles.paper} aria-hidden="true" inert />
    </div>
  );
}
