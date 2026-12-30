'use client';
// One section of the Pages view: its title, what is in it as a list, and beside the list a window. The
// window shows the section's place in the room, and the entry that is pointed at: its whole picture,
// in the picture's own shape. (On a narrow window it stands above the list and keeps the room.)
import { useEffect, useRef, useState, type CSSProperties, type FocusEvent, type PointerEvent } from 'react';
import Link from 'next/link';
import PanelPicture from '@/components/pages/PanelPicture';
import { nameOf, whereWhen } from '@/lib/galleryWall';
import { makeWay } from '@/lib/nowPlaying';
import Glyph from './Glyph';
import Letters from './Letters';
import Out, { away } from './Out';
import Whole from './Whole';
import { calm, glide, topOf, useWide } from './screen';
import type { Item, PagesSection } from './types';
import styles from '@/components/pages-view.module.css';

const FILM = 16 / 9, TURN = 4200; // ms that a photo of the gallery stays
const shape = (ratio: number) => ({ '--ratio': ratio }) as CSSProperties;

export default function Chapter({ section, picture, here }: { section: PagesSection; picture: { day: string; evening: string; at: string }; here: boolean }) {
  const { items = [], photos = [], first = items.length } = section;
  const wide = useWide(), text = useRef<HTMLDivElement>(null), rest = useRef<HTMLDivElement>(null), stops = useRef(0);
  const [pointed, setPointed] = useState(-1), [opened, setOpened] = useState(-1), [playing, setPlaying] = useState(-1), [all, setAll] = useState(false);
  const [turn, setTurn] = useState(0), [whole, setWhole] = useState(-1);
  const [met, setMet] = useState(false);                    // the visitor has been here: its pictures are fetched
  const [seen, setSeen] = useState<number[]>([]);           // the gallery's photos are, one by one
  const [ratios, setRatios] = useState<Record<number, number>>({});
  if (here && wide && !met) setMet(true);

  // With nothing pointed at, the window keeps the entry that plays or is open, and the gallery its photo.
  const kept = playing >= 0 ? playing : opened;
  const shown = !met ? -1 : photos.length ? (wide ? (pointed >= 0 ? pointed : turn) : -1) : wide ? (pointed >= 0 ? pointed : kept) : playing;
  const showing = playing >= 0 && !wide ? playing : shown;
  if (photos.length && showing >= 0 && !seen.includes(showing)) setSeen([...seen, showing]);

  // The photos follow one another while no one points at them.
  useEffect(() => {
    if (!photos.length || !here || !wide || pointed >= 0 || whole >= 0 || calm()) return;
    const timer = window.setTimeout(() => setTurn((turn + 1) % photos.length), TURN);
    return () => window.clearTimeout(timer);
  }, [photos.length, here, wide, pointed, whole, turn]);

  // What unfolds grows downward: the gap above the list stays as it was.
  const hold = () => {
    const el = text.current?.closest('section');
    if (wide && el && !el.style.gridTemplateRows) el.style.gridTemplateRows = `auto ${getComputedStyle(el).gridTemplateRows.split(' ')[1]} auto`;
  };
  useEffect(() => {
    const el = text.current?.closest('section');
    const again = () => { if (el && ((opened < 0 && !all) || window.innerWidth < 900)) el.style.gridTemplateRows = ''; };
    window.addEventListener('resize', again);
    return () => window.removeEventListener('resize', again);
  }, [opened, all]);
  useEffect(() => () => { window.clearTimeout(stops.current); document.documentElement.style.scrollSnapType = ''; }, []);
  // Scrolls down as far as it takes to see what unfolds, but never past where it begins.
  const bring = (from: number, to: number) => {
    const head = 7.5 * 16, by = Math.min(from - head, to - window.innerHeight + 24);
    if (by <= 0) return;
    // The page's own stops would call the scroll off while the list still grows, so they wait.
    const page = document.documentElement;
    page.style.scrollSnapType = 'none';
    window.clearTimeout(stops.current);
    stops.current = window.setTimeout(() => { page.style.scrollSnapType = ''; }, 1500);
    const top = window.scrollY + by;
    requestAnimationFrame(() => requestAnimationFrame(() => glide(top)));
  };

  const open = (k: number, row: HTMLElement) => {
    hold();
    const next = opened === k ? -1 : k, box = row.getBoundingClientRect(), fold = row.nextElementSibling?.firstElementChild;
    // One is open at a time: what closes above this row pulls it up.
    const old = opened >= 0 && opened < k ? text.current?.querySelector(`[data-i="${opened}"]`)?.nextElementSibling?.clientHeight ?? 0 : 0;
    setOpened(next);
    if (next >= 0 && fold) bring(box.top - old, box.bottom - old + fold.scrollHeight);
  };
  const showAll = (button: HTMLElement) => {
    hold();
    setAll(!all);
    const list = rest.current, chapter = button.closest('section')!;
    if (!all && list) bring(list.getBoundingClientRect().top - 48, list.getBoundingClientRect().top + list.firstElementChild!.scrollHeight + button.offsetHeight);
    else if (chapter.getBoundingClientRect().top < 0) glide(topOf(chapter));
  };
  const playFilm = (k: number) => {
    const next = playing === k ? -1 : k;
    setPlaying(next);
    if (next < 0) return;
    makeWay();
    if (!wide) glide(topOf(text.current!.closest('section')!));
  };

  const at = (el: EventTarget) => { const i = (el as Element).closest<HTMLElement>('[data-i]') ?? (el as Element).closest('[data-fold]')?.previousElementSibling as HTMLElement | null; return i?.dataset.i ? Number(i.dataset.i) : -1; };
  const onPoint = (e: PointerEvent) => { const i = at(e.target); if (e.pointerType === 'mouse' && i >= 0) setPointed(i); };
  const leave = () => { if (photos.length && pointed >= 0) setTurn(pointed); setPointed(-1); };
  const onFocus = (e: FocusEvent) => { const i = at(e.target); if (i >= 0 && e.target.matches(':focus-visible')) setPointed(i); };

  const ratioOf = (k: number) => photos[k] ? photos[k].photo.width / photos[k].photo.height : items[k]?.ratio ?? ratios[k] ?? FILM;
  const row = (it: Item, i: number) => {
    if (it.group) return <li key={it.group}><h3>{it.group}</h3></li>;
    const inside = <><b>{it.title}</b>{it.beside && <span>{it.beside}</span>}<Glyph name={it.outs ? 'open' : it.film ? 'play' : 'out'} />{it.says && !it.outs && <small>{it.says}</small>}</>;
    const props = { className: styles.row, 'data-i': i, 'data-at': shown === i || undefined };
    return (
      <li key={it.title} style={{ '--k': Math.min(i, 7) } as CSSProperties}>
        {it.outs ? <button type="button" {...props} aria-expanded={opened === i} onClick={(e) => open(i, e.currentTarget)}>{inside}</button>
          : it.film ? <button type="button" {...props} aria-pressed={playing === i} onClick={() => playFilm(i)}>{inside}</button>
          : <Link {...props} href={it.href!} {...away(it.href!)}>{inside}</Link>}
        {it.outs && (
          <div className={styles.fold} data-fold data-open={opened === i || undefined}><div><div className={styles.more}>
            {it.picture && <img src={it.picture} alt="" loading="lazy" />}
            <p>{it.says}</p>
            {!!it.tags?.length && <p className={styles.tags}>{it.tags.join(', ')}</p>}
            {it.outs.length > 0 && <div className={styles.outs}>{it.outs.map((o) => <Out key={o.href} href={o.href}>{o.label}</Out>)}</div>}
          </div></div></div>
        )}
      </li>
    );
  };
  const plate = (it: Item, i: number) => {
    if (it.film && playing === i) return <iframe src={`${it.film}?autoplay=1`} title={it.title} allow="autoplay; encrypted-media; fullscreen; picture-in-picture" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />;
    if (it.plate) return it.plate;
    if (!it.picture) return <b>{it.title}</b>;
    // YouTube answers for a size it does not have with a tiny grey picture.
    return <img src={it.picture} alt="" decoding="async" onLoad={({ currentTarget: im }) => {
      if (it.fallback && im.naturalWidth <= 120 && im.src !== it.fallback) im.src = it.fallback;
      else if (!it.ratio && im.naturalHeight) setRatios((r) => ({ ...r, [i]: im.naturalWidth / im.naturalHeight }));
    }} />;
  };
  const said = items[showing], hung = photos[showing];
  return (
    <>
      <h2 aria-label={section.title}><Letters text={section.title} /></h2>
      <div className={styles.side}>
        <div className={styles.win} data-win data-look={showing >= 0 || undefined} data-photos={photos.length > 0 || undefined} style={shape(showing >= 0 ? ratioOf(showing) : FILM)}>
          <div className={styles.base}><PanelPicture lazy {...picture} /></div>
          <p className={styles.over} data-over aria-hidden="true"><Letters text={section.title} /></p>
          {(met || playing >= 0) && items.map((it, i) => !it.group && (met || playing === i) && <div key={i} className={styles.plate} data-on={showing === i || undefined} aria-hidden={showing !== i} style={shape(ratioOf(i))}>{plate(it, i)}</div>)}
          {seen.map((i) => <button key={i} type="button" tabIndex={-1} aria-hidden="true" className={styles.plate} data-on={showing === i || undefined} style={{ ...shape(ratioOf(i)), backgroundImage: `url("${photos[i].photo.small}")` }} onClick={() => setWhole(showing)}><img src={photos[i].photo.src} alt="" decoding="async" /></button>)}
        </div>
        <div className={styles.info} aria-hidden="true">
          {said ? <><b>{said.title}</b>{said.beside && <span>{said.beside}</span>}{said.says && showing !== opened && <p>{said.says}</p>}</>
            : hung ? <><b>{hung.title ?? whereWhen(hung)}</b><span>{showing + 1} of {photos.length}</span></>
            : items.length > 0 && <p className={styles.hint}>Point at an entry to see it here.</p>}
        </div>
      </div>
      <div ref={text} className={styles.txt} onPointerOver={onPoint} onPointerLeave={(e) => { if (e.pointerType === 'mouse') leave(); }} onFocus={onFocus} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget) && !e.currentTarget.matches(':hover')) leave(); }}>
        <p className={styles.say}>{section.line}{section.more && <small>{section.more}</small>}</p>
        {items.length > 0 && <ul className={styles.rows}>{items.slice(0, first).map(row)}</ul>}
        {items.length > first && (
          <>
            <div ref={rest} className={styles.fold} data-open={all || undefined}><ul className={styles.rows}>{items.slice(first).map((it, i) => row(it, i + first))}</ul></div>
            <button type="button" className={styles.all} aria-expanded={all} onClick={(e) => showAll(e.currentTarget)}>{all ? 'Show fewer' : section.all}<Glyph name="down" /></button>
          </>
        )}
        {photos.length > 0 && (
          <ul className={styles.thumbs}>
            {photos.map(({ id, photo, ...label }, i) => (
              <li key={id} style={shape(photo.width / photo.height)}>
                <button type="button" data-i={i} data-at={shown === i || undefined} aria-label={`${nameOf(label, i + 1)}, show it whole`} onClick={() => setWhole(i)}><img src={photo.small} width={photo.width} height={photo.height} alt="" loading="lazy" decoding="async" /></button>
              </li>
            ))}
          </ul>
        )}
        {section.foot && <Out href={section.foot.href}>{section.foot.label}</Out>}
      </div>
      {whole >= 0 && <Whole photos={photos} at={whole} onTurn={setWhole} onClose={() => { setTurn(whole); setPointed(-1); setWhole(-1); }} />}
    </>
  );
}
