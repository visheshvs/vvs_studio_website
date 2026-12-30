'use client';
// The Pages view: the home page without the room, for people who chose it (lib/useViewMode.ts) and
// for devices that cannot run the 3D room. One long page in chapters: a first picture of the room that
// moves a little (components/chapters/Cover.tsx), then the seven sections, each on a paper of its own
// colour, with a large title that runs into the window beside it. At the left stand seven marks; pointed
// at, they open to all the names. On a narrow window a button in the bar opens the same list.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react';
import Logo from '@/components/Logo';
import PanelPicture from '@/components/pages/PanelPicture';
import { sectionAt } from '@/lib/pagesScroll';
import { closeUp, computerProjects } from '@/lib/studioHotspots';
import Chapter from './chapters/Chapter';
import Cover from './chapters/Cover';
import Glyph from './chapters/Glyph';
import Letters from './chapters/Letters';
import Options, { Disc } from './chapters/Options';
import { calm, glide, plainClick, topOf } from './chapters/screen';
import type { PagesSection } from './chapters/types';
import styles from './pages-view.module.css';

export type { PagesSection };
type Props = {
  active: boolean;          // it is what the visitor sees, not only a part of the published page
  sections: PagesSection[];
  onRoom?: () => void;      // none on a device that cannot run the room
};

const HOME = { title: 'Between ideas and form', line: 'The studio of Vishesh Vikram Singh: construction technology, photographs, music and writing.' };
// The paper of the first picture and of each section, by day and in the evening.
const PAPER = { home: ['#efeee9', '#15171c'], about: ['#eeebe3', '#1a1a1d'], projects: ['#e3e9ed', '#131a22'], journal: ['#f1eadb', '#1e1a15'], photobooks: ['#ece4df', '#1d1718'], music: ['#e7e3ee', '#19161f'], photos: ['#e6ebe4', '#141b18'], moving: ['#e2e2e1', '#0f1013'] } as Record<string, [string, string]>;
const HEADSHOT = 'https://media.visheshvs.com/about/headshot.webp';
const pictureOf = (s: PagesSection) => s.id === 'about' ? { day: HEADSHOT, evening: HEADSHOT, at: '50% 40%' }
  : s.id === 'projects' ? { day: computerProjects.day, evening: computerProjects.evening, at: '94% 50%' }
  : { day: closeUp(s.stop, 'day'), evening: closeUp(s.stop, 'evening'), at: '50% 50%' };

export default function PagesView({ active, sections, onRoom }: Props) {
  const root = useRef<HTMLDivElement>(null), map = useRef<HTMLElement>(null), opener = useRef<HTMLButtonElement>(null);
  const [here, setHere] = useState(-1);         // the section being read, -1 at the first picture
  const [met, setMet] = useState<string[]>([]); // the sections that have come in
  const [open, setOpen] = useState(false);      // the list of names
  const [wasOpen, setWasOpen] = useState(false), [ahead, setAhead] = useState(0); // the name pointed at in it
  if (open && !wasOpen) setWasOpen(true);
  const id = here < 0 ? 'home' : sections[here].id, hash = here < 0 ? '' : '#' + sections[here].place;
  if (here >= 0 && !met.includes(id)) setMet([...met, id]);
  const chapter = (i: number) => root.current?.querySelectorAll<HTMLElement>('[data-chapter]')[i + 1];

  // An address like /#journal starts at that section, before anything is painted.
  useLayoutEffect(() => {
    if (!active) return;
    const asked = window.location.hash.slice(1).split('/')[0], i = sections.findIndex((s) => s.place === asked);
    window.scrollTo({ top: i < 0 ? 0 : topOf(chapter(i)!), behavior: 'instant' });
  }, [active, sections]);

  useEffect(() => {
    const el = root.current;
    if (!active || !el) return;
    const chapters = [...el.querySelectorAll<HTMLElement>('[data-chapter]')], still = calm();
    let tops: number[] = [], tall = 1, raf = 0, at = -2;
    // Inside the window lies a second, light copy of the title, exactly over the first. `sizes` also
    // says how far down the title reaches into the window, so that an entry's picture keeps clear of it.
    const fit = (c: HTMLElement, sizes: boolean) => {
      const over = c.querySelector<HTMLElement>('[data-over]'), title = c.querySelector<HTMLElement>('h1, h2');
      if (!over || !title) return;
      const win = over.parentElement!, a = title.getBoundingClientRect(), b = win.getBoundingClientRect(), size = getComputedStyle(title).fontSize;
      Object.assign(over.style, { left: `${a.left - b.left}px`, top: `${a.top - b.top}px`, width: `${a.width}px`, fontSize: size });
      if (sizes) win.style.setProperty('--clear', title.firstElementChild!.getBoundingClientRect().right > b.left + 24 ? `${Math.max(0, a.bottom - b.top + parseFloat(size) * (/[gjpqy]/.test(title.textContent!) ? 0.17 : -0.06))}px` : '0px');
    };
    const draw = () => {
      raf = 0;
      chapters.forEach((c, i) => {
        const top = tops[i] - window.scrollY;
        if (top > tall || top + c.offsetHeight < 0) return;
        if (!still) c.style.setProperty('--p', (top / tall).toFixed(3));
        if (c.offsetHeight > tall + 2) fit(c, false); // its window stays while the title scrolls away
      });
    };
    const onScroll = () => {
      raf ||= requestAnimationFrame(draw);
      const now = sectionAt(window.scrollY, tops, tall) - 1;
      if (now === at) return;
      at = now;
      setHere(now);
      // The address follows, without a new entry in the browser's history.
      try { history.replaceState(history.state, '', window.location.pathname + window.location.search + (now < 0 ? '' : '#' + sections[now].place)); } catch { /* the address is a nicety */ }
    };
    const measure = () => { tall = window.innerHeight; tops = chapters.map(topOf); if (window.scrollY < 2 || tops.length) onScroll(); };
    const whole = () => { measure(); chapters.forEach((c) => { if (Math.abs(topOf(c) - window.scrollY) < 2 || c.offsetHeight <= tall + 2 || !c.style.gridTemplateRows) fit(c, true); }); draw(); };
    whole();
    const watcher = new ResizeObserver(measure);
    chapters.forEach((c) => watcher.observe(c));
    let gone = false;
    document.fonts.ready.then(() => { if (!gone) whole(); });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', whole);
    return () => { gone = true; cancelAnimationFrame(raf); watcher.disconnect(); window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', whole); };
  }, [active, sections]);

  // ---- the names
  const wait = useRef(0), shut = useRef(false); // shut: a name was just chosen, and the pointer still lies there
  const close = useCallback(() => { shut.current = !!map.current?.matches(':hover'); window.clearTimeout(wait.current); setOpen(false); }, []);
  const show = () => { setAhead(Math.max(0, here)); setOpen(true); };
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { close(); if (opener.current?.offsetParent) opener.current.focus(); } };
    // The names grow under a pointer that stands still: the one it ends up on is shown.
    const grown = window.setTimeout(() => { const i = [...(map.current?.querySelectorAll('a') ?? [])].findIndex((a) => a.matches(':hover')); if (i >= 0) setAhead(i); }, 560);
    window.addEventListener('keydown', onKey);
    return () => { window.clearTimeout(grown); window.removeEventListener('keydown', onKey); };
  }, [open, close]);
  const go = (e: MouseEvent, i: number) => {
    if (!plainClick(e)) return;
    const to = chapter(i);
    if (!to) return;
    e.preventDefault();
    close();
    glide(i < 0 ? 0 : topOf(to));
    to.focus({ preventScroll: true });
  };

  const [day, evening] = PAPER[id] ?? PAPER.home;
  return (
    <div ref={root} className={styles.view} data-live={active || undefined} data-open={open || undefined} data-first={here < 0 || undefined} style={{ '--day': day, '--evening': evening } as CSSProperties}>
      <header className={styles.head}>
        <a href="/" className={styles.logo} onClick={(e) => go(e, -1)}><Logo />Studia Medio</a>
        <Options active={active} hash={hash} onRoom={onRoom} />
        <Disc />
        <button ref={opener} type="button" className={styles.opener} aria-expanded={open} aria-controls="sections" onClick={() => (open ? close() : show())}>{open ? 'Close' : here < 0 ? 'Sections' : sections[here].title}</button>
      </header>
      <div className={styles.veil} aria-hidden="true">
        <figure>
          <div>{wasOpen && sections.map((s, i) => <div key={s.id} data-on={ahead === i || undefined}><PanelPicture {...pictureOf(s)} /></div>)}</div>
          <figcaption>{sections[ahead]?.line || 'Who I am'}</figcaption>
        </figure>
      </div>
      <nav
        ref={map} id="sections" className={styles.map} aria-label="Sections"
        onPointerEnter={(e) => { if (e.pointerType === 'mouse' && !shut.current) wait.current = window.setTimeout(show, 90); }}
        onPointerLeave={(e) => { if (e.pointerType !== 'mouse') return; window.clearTimeout(wait.current); shut.current = false; if (!opener.current?.offsetParent) setOpen(false); }}
        onFocus={(e) => { if (!open && e.target.matches(':focus-visible')) show(); }}
        onBlur={(e) => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget) && !e.currentTarget.matches(':hover') && !opener.current?.offsetParent) setOpen(false); }}
      >
        <span aria-hidden="true">Sections</span>
        <ol>
          {sections.map((s, i) => (
            <li key={s.id}><a href={'#' + s.place} aria-current={here === i ? 'true' : undefined} style={{ '--i': i } as CSSProperties} onPointerEnter={() => setAhead(i)} onFocus={() => setAhead(i)} onClick={(e) => go(e, i)}><span>{s.title}</span></a></li>
          ))}
        </ol>
      </nav>
      <main>
        <section data-chapter tabIndex={-1} className={`${styles.ch} ${styles.cover}`} aria-label={HOME.title}>
          <h1 aria-label={HOME.title}><Letters text={HOME.title} /></h1>
          <div className={styles.side}>
            <div className={styles.win} data-win>
              <div className={styles.base}><Cover active={active} /></div>
              <p className={styles.over} data-over aria-hidden="true"><Letters text={HOME.title} /></p>
            </div>
          </div>
          <div className={styles.txt}><p className={styles.say}>{HOME.line}</p></div>
        </section>
        {sections.map((s, i) => (
          <section key={s.id} id={s.place} data-chapter data-in={met.includes(s.id) || undefined} tabIndex={-1} className={`${styles.ch} ${s.node ? styles.about : ''}`} aria-label={s.title}>
            {s.node ?? <Chapter section={s} picture={pictureOf(s)} here={active && here === i} />}
          </section>
        ))}
      </main>
      <footer className={styles.end}><button type="button" onClick={(e) => go(e, -1)}><Glyph name="up" />Back to top</button><span>Vishesh Vikram Singh</span></footer>
    </div>
  );
}
