'use client';
// The Pages view: the home page without the room, for people who chose it (lib/useViewMode.ts) and
// for devices that cannot run the 3D room. One long page: the index of the seven sections, then the
// sections themselves. Beside it, on a wide window, the room panel stays in place and changes with
// the scroll: each section's picture fades in over the last one while it drifts slowly, and the
// titles pass one another. On a narrow window each section opens with its own picture instead.
import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import Logo from '@/components/Logo';
import PhoneBar from '@/components/PhoneBar';
import PanelPicture from '@/components/pages/PanelPicture';
import PanelSettings from '@/components/pages/PanelSettings';
import SectionNames from '@/components/pages/SectionNames';
import { keep } from '@/components/pages/panelCrop';
import pages from '@/components/pages/pages.module.css';
import panel from '@/components/pages/room-panel.module.css';
import { arrival, sectionAt, nearStop, STOP, stillHeld, stopBetween } from '@/lib/pagesScroll';
import { closeUp, hotspots, stills, type StopId } from '@/lib/studioHotspots';
import type { StudioNotes } from '@/lib/studioNotes';
import styles from './pages-view.module.css';

// `place` is the section's name in the address: /#journal here, and the same in the room.
export type PagesSection = { id: string; place: string; stop: StopId; title: string; line?: string; node: ReactNode };
type Props = {
  active: boolean;          // it is what the visitor sees, not only a part of the published page
  notes: StudioNotes;
  sections: PagesSection[];
  onRoom?: () => void;      // none on a device that cannot run the room
};

const HOME = { title: 'Between ideas and form', line: 'The studio of Vishesh Vikram Singh: construction technology, photographs, music and writing.' };
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const Picture = ({ stop }: { stop?: StopId }) => (
  <PanelPicture lazy day={stop ? closeUp(stop, 'day') : stills.wide.day} evening={stop ? closeUp(stop, 'evening') : stills.wide.evening} at={`${keep[stop ?? 'wide']}% 50%`} />
);

export default function PagesView({ active, notes, sections, onRoom }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const [here, setHere] = useState(-1); // the section being read, -1 at the index
  const place = (i: number) => root.current?.querySelectorAll<HTMLElement>('[data-place]')[i + 1];

  // The stops at the top of every section (lib/pagesScroll.ts). A finger's scroll cannot be held
  // from here: for that the stops are in pages-view.module.css.
  useEffect(() => {
    if (!active) return;
    document.documentElement.dataset.stops = '';
    const tops = () => [0, ...[...(root.current?.querySelectorAll<HTMLElement>('[data-place]') ?? [])].slice(1).map((p) => p.offsetTop)];
    const glide = (top: number) => window.scrollTo({ top, behavior: calm() ? 'instant' : 'smooth' });
    let goal = 0, last = -1e9, arrived: number | null = null, timer = 0;
    let least = 0, sizes: [number, number][] = []; // the pushes of the last moments, for telling a flick's end from a new push
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      const by = e.deltaY * (e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? window.innerHeight : 1);
      const now = performance.now(), gap = now - last, size = Math.abs(by);
      window.clearTimeout(timer);
      sizes = sizes.filter(([at]) => now - at < 140);
      const earlier = sizes.length ? sizes[0][1] : size;
      sizes.push([now, size]);
      if (arrived !== null && !stillHeld({ gap, held: now - arrived, size, earlier, least })) { arrived = null; goal = Math.abs(goal - window.scrollY) < 2 ? goal : window.scrollY; }
      else if (arrived === null && gap > 280) goal = window.scrollY;
      last = now; least = Math.min(least, size);
      if (arrived !== null) return e.preventDefault();
      const stop = stopBetween(goal, goal + by, tops());
      if (stop !== null) { e.preventDefault(); goal = stop; arrived = now; least = size; return glide(stop); }
      goal = Math.min(document.documentElement.scrollHeight - window.innerHeight, Math.max(0, goal + by));
      timer = window.setTimeout(() => { const near = nearStop(window.scrollY, Math.sign(by), tops(), window.innerHeight); if (near !== null && !calm()) glide(near); }, 220);
    };
    window.addEventListener('wheel', onWheel, { passive: false });
    return () => { window.clearTimeout(timer); window.removeEventListener('wheel', onWheel); delete document.documentElement.dataset.stops; };
  }, [active]);

  // An address like /#journal starts at that section, before anything is painted.
  useLayoutEffect(() => {
    if (!active) return;
    const asked = window.location.hash.slice(1).split('/')[0], i = sections.findIndex((s) => s.place === asked);
    window.scrollTo({ top: i < 0 ? 0 : place(i)!.offsetTop, behavior: 'instant' });
  }, [active, sections]);

  useEffect(() => {
    const el = root.current;
    if (!active || !el) return;
    const places = [...el.querySelectorAll<HTMLElement>('[data-place]')];
    const layers = [...el.querySelectorAll<HTMLElement>('[data-layer]')], words = [...el.querySelectorAll<HTMLElement>('[data-words]')];
    let tops: number[] = [], heights: number[] = [], tall = 1;
    let shown = window.scrollY, last = 0, raf = 0, drawn = NaN;
    const draw = () => {
      const come = tops.map((top, i) => (i === 0 ? 1 : arrival(shown, top, tall)));
      places.forEach((_, i) => {
        const through = Math.min(1, Math.max(0, (shown + tall - tops[i]) / (heights[i] + tall))); // 0 as it comes in below, 1 as it leaves above
        const next = come[i + 1] ?? 0;
        layers[i].style.opacity = String(come[i]);
        layers[i].style.visibility = come[i] === 0 || next === 1 ? 'hidden' : 'visible';
        layers[i].style.transform = calm() ? '' : `translate3d(0, ${(1.5 - 3 * through).toFixed(3)}%, 0) scale(${(1.06 + 0.07 * through).toFixed(4)})`;
        // The title that leaves is gone by the time the next one shows.
        const comes = Math.max(0, come[i] * 2 - 1), leaves = Math.min(1, next * 2), seen = i === 0 ? 1 - leaves : Math.min(comes, 1 - leaves);
        words[i].style.opacity = String(seen);
        words[i].style.visibility = seen === 0 ? 'hidden' : 'visible';
        words[i].style.transform = calm() ? '' : `translate3d(0, ${((1 - comes) * (i === 0 ? 0 : 2.5) - leaves * 2.5).toFixed(3)}rem, 0)`;
      });
    };
    // Follows the scroll with a little smoothing, so the steps of a mouse wheel do not show.
    const frame = (now: number) => {
      const goal = window.scrollY, dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      shown = calm() || Math.abs(goal - shown) < 0.4 ? goal : shown + (goal - shown) * (1 - Math.exp(-dt * 9));
      if (shown !== drawn) { drawn = shown; draw(); }
      raf = shown === goal ? 0 : requestAnimationFrame(frame);
    };
    const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
    let at = -2;
    const onScroll = () => {
      wake();
      const now = sectionAt(window.scrollY, tops, tall) - 1;
      if (now === at) return;
      at = now;
      setHere(now);
      // The address follows, without a new entry in the browser's history.
      try { history.replaceState(history.state, '', window.location.pathname + window.location.search + (now < 0 ? '' : '#' + sections[now].place)); } catch { /* the address is a nicety */ }
    };
    const measure = () => {
      tall = window.innerHeight;
      tops = places.map((p) => p.offsetTop); heights = places.map((p) => p.offsetHeight);
      drawn = NaN;
      onScroll();
    };
    measure();
    const watcher = new ResizeObserver(measure);
    for (const p of places) watcher.observe(p);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', measure);
    return () => { cancelAnimationFrame(raf); watcher.disconnect(); window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', measure); };
  }, [active, sections]);

  // A name, in the header or in the index, scrolls to its section.
  const go = (e: MouseEvent, i: number) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    const to = place(i);
    if (!to) return;
    e.preventDefault();
    window.scrollTo({ top: i < 0 ? 0 : to.offsetTop, behavior: calm() ? 'instant' : 'smooth' });
    to.focus({ preventScroll: true });
  };
  const goTo = (e: MouseEvent, id: string) => go(e, sections.findIndex((s) => s.id === id));

  return (
    <div ref={root} className={`${pages.page} ${styles.view}`}>
      <PhoneBar hash={here < 0 ? '' : '#' + sections[here].place} home={{ active, onRoom, onTop: (e) => go(e, -1) }} />
      <header className={panel.panel}>
        <div className={panel.picture}>
          <div data-layer className={styles.layer}><Picture /></div>
          {sections.map((s) => <div key={s.id} data-layer className={styles.layer}><Picture stop={s.stop} /></div>)}
        </div>
        <div className={panel.shade} aria-hidden="true" />
        <div className={panel.top}>
          <a href="/" className={panel.name} onClick={(e) => go(e, -1)}><Logo />Studia Medio</a>
          <PanelSettings hash={here < 0 ? '' : '#' + sections[here].place} onRoom={onRoom} pagesOnly={!onRoom} />
        </div>
        <div className={`${panel.words} ${styles.words}`}>
          <div data-words><h1>{HOME.title}</h1><p>{HOME.line}</p></div>
          {/* The sections' own headings are in the page beside it. */}
          {sections.map((s) => <div key={s.id} data-words aria-hidden="true" style={{ visibility: 'hidden' }}><p className={styles.title}>{s.title}</p>{s.line && <p>{s.line}</p>}</div>)}
        </div>
      </header>
      <div className={pages.main}>
        <SectionNames tint={sections[here]?.id} onGo={goTo} />
        <main>
          <section data-place tabIndex={-1} className={`${styles.section} ${pages.index}`} aria-label="The sections">
            <ol>
              {hotspots.map((h, i) => {
                const items = notes[h.id]?.length ? notes[h.id] : h.items;
                return (
                  <li key={h.id}>
                    <a href={'#' + h.href.slice(1)} onClick={(e) => goTo(e, h.id)}>
                      <span className={pages.n} aria-hidden="true">{i + 1}</span>
                      <span className={pages.label}>{h.label}</span>
                      <span className={pages.line}>{h.line}</span>
                      <span className={pages.latest}>{items.join(', ')}</span>
                    </a>
                  </li>
                );
              })}
            </ol>
          </section>
          {sections.map((s) => (
            <section key={s.id} id={s.place} data-place tabIndex={-1} className={styles.section} aria-label={s.title}>
              <header className={styles.banner}>
                <div aria-hidden="true"><Picture stop={s.stop} /></div>
                <h2>{s.title}</h2>
                {s.line && <p>{s.line}</p>}
              </header>
              {s.node}
            </section>
          ))}
        </main>
      </div>
    </div>
  );
}
