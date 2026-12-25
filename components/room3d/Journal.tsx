'use client';

// The notebook, stepped into: two open pages laid over the one in the room. The left page is
// empty and the right one lists every journal entry. An entry that lives on Substack opens
// there in a new tab; one that lives on this site turns the page and is written across both pages,
// with a way back that turns the page the other way. All of it is real text and real links.
// It must not import three.js.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { SUBSTACK_URL, type JournalItem } from '@/lib/roomJournal';
import type { OpenId } from '@/lib/roomOpen';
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
type Turn = { from: View; to: View; forward: boolean };
const LIST: View = { slug: null, n: 0 };
const UPRIGHT = '(max-aspect-ratio: 4/5)';

export default function Journal({ open, items, pages, calm, onEntry, onReturn, onClose, onFollow }: Props) {
  const [view, setView] = useState<View>(LIST);
  const [turn, setTurn] = useState<Turn | null>(null);
  const [pairs, setPairs] = useState(1); // how many pairs of pages the entry fills
  const root = useRef<HTMLDivElement>(null);
  const shown = useRef(view);
  const wasOpen = useRef(false);
  shown.current = turn ? turn.to : view;

  // Goes to a view: by turning a leaf, or at once where there is no room for one or it is not wanted.
  const go = useCallback((to: View, forward: boolean) => {
    if (calm() || window.matchMedia(UPRIGHT).matches) { setTurn(null); setView(to); setArrived({ to, from: shown.current }); return; }
    setTurn({ from: shown.current, to, forward });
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
    else { setTurn(null); setView({ slug, n: 0 }); } // opened straight at an entry, or closed: the room's own notebook shows the list
  }, [slug, inUse, go]);

  const done = () => {
    if (!turn) return;
    setView(turn.to); setTurn(null);
    setArrived(turn);
  };
  // The arrow keys turn an entry's pages.
  const page = (by: number) => { const now = shown.current; if (now.slug && !turn && now.n + by >= 0 && now.n + by < pairs) go({ slug: now.slug, n: now.n + by }, by > 0); };
  const pageRef = useRef(page);
  pageRef.current = page;
  useEffect(() => {
    if (!slug) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft')) return;
      e.preventDefault();
      pageRef.current(e.key === 'ArrowRight' ? 1 : -1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [slug]);

  // The text runs through columns, two to a pair of pages; how many there are is read once it is laid out.
  useLayoutEffect(() => {
    const flow = root.current?.querySelector<HTMLElement>('[data-live] [data-flow]');
    if (!flow) return;
    const measure = () => {
      const gap = parseFloat(getComputedStyle(flow).columnGap) || 0;
      if (flow.clientWidth) setPairs(Math.max(1, Math.ceil((flow.scrollWidth + gap) / (flow.clientWidth + gap) - 0.02)));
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
        <a className={styles.substack} href={SUBSTACK_URL} target="_blank" rel="noopener noreferrer">Read on Substack <span aria-hidden="true">&#8599;</span><span className={styles.srOnly}>(opens in a new tab)</span></a>
        <a href="/journal" onClick={(e) => onFollow(e, '/journal')}>All of the journal</a>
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
            <div className={styles.window}>
              <article className={styles.flow} data-flow style={{ ['--pair' as string]: at.n }}>
                <time>{entry.date}</time>
                <h2 data-heading tabIndex={-1}>{entry.title}</h2>
                <div className={styles.prose}>{pages[entry.slug]}</div>
              </article>
            </div>
            <button type="button" className={styles.return} onClick={onReturn}><span aria-hidden="true">&larr;</span> Back to the list</button>
            <a className={styles.asPage} href={entry.href} onClick={(e) => onFollow(e, entry.href)}>Open the full page</a>
            {pairs > 1 && (
              <div className={styles.pager}>
                <button type="button" disabled={at.n === 0} onClick={() => page(-1)}>Previous</button>
                <span>{at.n + 1} of {pairs}</span>
                <button type="button" disabled={at.n >= pairs - 1} onClick={() => page(1)}>Next</button>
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
      {turn ? (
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
      ) : <div key={view.slug ?? 'list'} className={styles.still} data-live>{spread(view)}</div>}
    </div>
  );
}
