'use client';
// Heard, the listening log: a page of its own, filling the window like a small app, without the site's
// frame. It has three views. The list is always on the page (it is all a phone gets); on a wider
// window the same covers also stand in a Row or in Depth, and fly from one view to the next
// (Stage.tsx). The view, the order and what is shown are chosen under "View and filters".
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ANY, byline, EVERYTHING, genresOf, inOrder, narrowing, ratingOf, UNRATED, KIND_NAME, KINDS, ORDER_NAME, pick, PLACE_NAME, PLACES, topOf, topsOf, WHICH_NAME, yearsOf, type Choice, type Kind, type Log, type Order, type Release, type Which } from '@/lib/listeningLog';
import Cover from './Cover';
import Stage, { Arrow, type Go } from './Stage';
import styles from './log.module.css';

export type View = 'row' | 'depth' | 'list';
const VIEW_NAME: Record<View, string> = { row: 'Row', depth: 'Depth', list: 'List' };
const WIDE = '(min-width: 800px) and (min-height: 520px)';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const dayWords = (day: string) => `${Number(day.slice(8))} ${MONTHS[Number(day.slice(5, 7)) - 1]} ${day.slice(0, 4)}`;
const topName = (year: number, which: Which) => `Top ${WHICH_NAME[which]} of ${year}`;

export const Credits = () => (
  <p className={styles.credits}>
    The Row view takes after <a href="https://github.com/dmtrbrl/discography" target="_blank" rel="noopener noreferrer">Discography</a> by Dmytro Barylo, and the Depth view after
    the <a href="https://tympanus.net/codrops/2026/03/09/building-a-scroll-reactive-3d-gallery-with-three-js-velocity-and-mood-based-backgrounds/" target="_blank" rel="noopener noreferrer">Atmospheric Depth Gallery</a> by
    Houmahani Kane on Codrops. Covers are shown from Spotify, Apple Music and Bandcamp.
  </p>
);

type SettingsProps = {
  wide: boolean; view: View; setView: (v: View) => void; order: Order; setOrder: (o: Order) => void;
  choice: Choice; setChoice: (c: Choice) => void; top: string; setTop: (t: string) => void; log: Log;
};
function Settings({ wide, view, setView, order, setOrder, choice, setChoice, top, setTop, log }: SettingsProps) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', away); document.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', key); };
  }, [open]);
  const tops = topsOf(log);
  // How many filters are on: the button says so.
  const on = top ? 1 : narrowing(choice), narrowed = on > 0;
  const genre = (g: string) => setChoice({ ...choice, genres: choice.genres.includes(g) ? choice.genres.filter((x) => x !== g) : [...choice.genres, g] });
  return (
    <div className={styles.settings} ref={box}>
      {wide && (
        <div className={styles.views} role="group" aria-label="View">
          {(['row', 'depth', 'list'] as View[]).map((v) => <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}>{VIEW_NAME[v]}</button>)}
        </div>
      )}
      <button type="button" className={styles.toggle} aria-expanded={open} data-on={narrowed ? '' : undefined} onClick={() => setOpen(!open)}>Filters{narrowed && <i aria-label={on === 1 ? '1 filter is on' : `${on} filters are on`}>{on}</i>}</button>
      {open && (
        <div className={styles.panel} data-panel>
          {tops.length > 0 && (
            <label>Show
              <select value={top} onChange={(e) => setTop(e.target.value)}>
                <option value="">Everything</option>
                {tops.map(({ year, which }) => <option key={`${year}:${which}`} value={`${year}:${which}`}>{topName(year, which)}</option>)}
              </select>
            </label>
          )}
          <label>Order
            <select value={order} disabled={Boolean(top)} onChange={(e) => setOrder(e.target.value as Order)}>
              {(Object.keys(ORDER_NAME) as Order[]).map((o) => <option key={o} value={o}>{ORDER_NAME[o]}</option>)}
            </select>
          </label>
          <label>Kind
            <select value={choice.kind} disabled={Boolean(top)} onChange={(e) => setChoice({ ...choice, kind: e.target.value as Kind | 'all' })}>
              <option value="all">All kinds</option>{KINDS.map((k) => <option key={k} value={k}>{KIND_NAME[k]}</option>)}
            </select>
          </label>
          <fieldset disabled={Boolean(top)}>
            <legend>Genre{choice.genres.length > 0 && `: ${choice.genres.length} chosen`}</legend>
            <div className={styles.chips}>
              {genresOf(log.releases).map((g) => <button key={g} type="button" aria-pressed={choice.genres.includes(g)} onClick={() => genre(g)}>{g}</button>)}
            </div>
          </fieldset>
          <label>Year
            <select value={choice.year} disabled={Boolean(top)} onChange={(e) => setChoice({ ...choice, year: Number(e.target.value) })}>
              <option value={0}>All years</option>{yearsOf(log.releases).map((y) => <option key={y}>{y}</option>)}
            </select>
          </label>
          <label>Rating
            <select value={choice.atLeast} disabled={Boolean(top)} onChange={(e) => setChoice({ ...choice, atLeast: Number(e.target.value) })}>
              <option value={ANY}>Rated or not</option><option value={0}>Rated</option>{[9, 8, 7, 6, 5].map((n) => <option key={n} value={n}>{n}.0 and above</option>)}<option value={UNRATED}>Not rated</option>
            </select>
          </label>
          <label className={styles.check}><input type="checkbox" checked={choice.hearts} disabled={Boolean(top)} onChange={(e) => setChoice({ ...choice, hearts: e.target.checked })} /> Only the ones I loved</label>
          {narrowed && <button type="button" className={styles.reset} onClick={() => { setChoice(EVERYTHING); setTop(''); }}>Show everything</button>}
        </div>
      )}
    </div>
  );
}

// One release, opened where it stands: the large cover, everything known about it, and where to hear it.
function Sheet({ release: r, onClose }: { release: Release; onClose: () => void }) {
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    close.current?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    document.addEventListener('keydown', key, true);
    return () => { document.removeEventListener('keydown', key, true); before?.focus?.(); };
  }, [onClose]);
  const links = PLACES.filter((p) => r.links[p]);
  return (
    <div className={styles.scrim} onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={styles.sheet} role="dialog" aria-modal="true" aria-label={`${r.title} by ${r.artist}`}>
        <button type="button" ref={close} className={styles.close} onClick={onClose}>Close</button>
        <div className={styles.sheetCover}><Cover release={r} eager /></div>
        <p className={styles.artist}>{byline(r)}</p>
        <h2 className={styles.title}>{r.title}</h2>
        <p className={styles.score}><span>{ratingOf(r)}</span>{r.heart && <i className={styles.heart} role="img" aria-label="Loved">♥</i>}</p>
        <Specs release={r} tags />
        {r.thoughts && <div className={styles.thoughts}>{r.thoughts.split(/\n{2,}/).map((para, i) => <p key={i}>{para}</p>)}</div>}
        {links.length > 0 && (
          <p className={styles.listen}>
            <span>Listen</span>
            {links.map((p) => <a key={p} href={r.links[p]} target="_blank" rel="noopener noreferrer">{PLACE_NAME[p]}</a>)}
          </p>
        )}
      </div>
    </div>
  );
}

export function Specs({ release: r, tags }: { release: Release; tags?: boolean }) {
  return (
    <dl className={styles.specs}>
      <div><dt>Kind</dt><dd>{KIND_NAME[r.kind]}</dd></div>
      <div><dt>Genre</dt><dd>{r.genres.join(', ')}</dd></div>
      <div><dt>Year</dt><dd>{r.year}</dd></div>
      <div><dt>{r.rating === null ? 'Added' : 'Rated'}</dt><dd>{dayWords(r.rated)}</dd></div>
      {tags && r.tags && r.tags.length > 0 && <div><dt>Tags</dt><dd>{r.tags.join(', ')}</dd></div>}
    </dl>
  );
}

export default function ListeningLog({ log, sample }: { log: Log; sample?: boolean }) {
  const [wide, setWide] = useState(false);
  const [chosen, setChosen] = useState<View>('list');
  const [order, setOrder] = useState<Order>('new');
  const [choice, setChoice] = useState<Choice>(EVERYTHING);
  const [top, setTop] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const list = useRef<HTMLOListElement>(null), go = useRef<Go | null>(null);

  useEffect(() => {
    const media = matchMedia(WIDE), size = () => setWide(media.matches);
    size(); media.addEventListener('change', size);
    const kept = localStorage.getItem('log-view') as View | null;
    setChosen(kept && kept in VIEW_NAME ? kept : matchMedia('(prefers-reduced-motion: reduce)').matches ? 'list' : 'row');
    // A link such as /heard?top=2026 opens that year's list.
    const asked = new URLSearchParams(location.search).get('top'), found = topsOf(log).find((t) => String(t.year) === asked);
    if (found) setTop(`${found.year}:${found.which}`);
    return () => media.removeEventListener('change', size);
  }, [log]);
  // The list's own start and end: eased by the stage on a wide window, by the browser on a phone.
  const ends = (where: 'start' | 'end') => {
    if (go.current) go.current(where);
    else scrollTo({ top: where === 'start' ? 0 : document.documentElement.scrollHeight, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  const choose = (v: View) => { setChosen(v); localStorage.setItem('log-view', v); };

  const [topYear, topWhich] = top.split(':') as [string, Which];
  const shown = useMemo(() => (top ? topOf(log, topYear, topWhich) : inOrder(pick(log.releases, choice), order)), [log, top, topYear, topWhich, choice, order]);
  const heading = top ? topName(Number(topYear), topWhich) : null;
  const opened = open ? log.releases.find((r) => r.id === open) : undefined;
  // A phone has the list only, and so has a choice that leaves nothing to show.
  const view: View = wide && shown.length > 0 ? chosen : 'list';

  return (
    <div className={styles.app} data-view={view}>
      <div className={styles.room} aria-hidden="true"><i /><i /></div>
      <header className={styles.head}>
        <Link href="/music" className={styles.backLink}>All music</Link>
        <h1 className={styles.mark}>Heard</h1>
        {log.releases.length > 0 && <Settings wide={wide} view={chosen} setView={choose} order={order} setOrder={setOrder} choice={choice} setChoice={setChoice} top={top} setTop={setTop} log={log} />}
      </header>

      <main className={styles.page}>
        {sample && <p className={styles.sample}>These releases are made up. They show only on this Mac while the log is empty. Add real ones in the <Link href="/designer/log">Designer</Link>.</p>}
        {log.releases.length === 0 ? <p className={styles.none}>Nothing is logged yet.</p> : (
          <>
            <p className={styles.tally}>{heading ?? `${shown.length} of ${log.releases.length} ${log.releases.length === 1 ? 'release' : 'releases'}`}</p>
            {top && <p className={styles.aside}>My top songs of each year are on the <Link href="/music/yearly-list">Yearly List</Link>.</p>}
            {shown.length === 0 && <p className={styles.none}>Nothing matches. Try fewer filters.</p>}
            <ol className={styles.list} ref={list} data-ranked={top ? '' : undefined}>
              {shown.map((r) => (
                <li key={r.id}>
                  <button type="button" onClick={() => setOpen(r.id)}>
                    <span className={styles.thumb} data-thumb><Cover release={r} /></span>
                    <span className={styles.what}><b>{r.title}</b><span>{byline(r)}</span><small>{KIND_NAME[r.kind]}, {r.genres.join(' and ')}, {r.year}</small></span>
                    <span className={styles.rate}>{r.heart && <i className={styles.heart} role="img" aria-label="Loved">♥</i>}{ratingOf(r)}</span>
                  </button>
                </li>
              ))}
            </ol>
          </>
        )}
        <Credits />
      </main>

      {wide && shown.length > 0 && <Stage releases={shown} view={view} heading={heading} list={list} go={go} frozen={Boolean(opened)} onOpen={setOpen} />}
      {view === 'list' && shown.length > 6 && (
        <p className={styles.ends}>
          <button type="button" onClick={() => ends('start')}><Arrow back end turn={90} />Start</button>
          <button type="button" onClick={() => ends('end')}>End<Arrow end turn={90} /></button>
        </p>
      )}
      {opened && <Sheet release={opened} onClose={() => setOpen(null)} />}
    </div>
  );
}
