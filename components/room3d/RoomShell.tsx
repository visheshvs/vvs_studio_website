'use client';

// The 3D room's page, without the 3D: the opening picture, the dock, a link and a note for
// every object, the window for the computer, the journal for the notebook and the buttons.
// All of it is ordinary page. It decides whether this device gets the 3D room and only then
// loads it (RoomCanvas). Without 3D, this is the whole page: the picture and six real links.
// This file must not import three.js.
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { LEAVE_ROOM } from '@/components/RoomVeil';
import { ROUTE, hashForSection, sectionForKey, sectionsAtStop, stopForHash, stopIndex } from '@/lib/roomRoute';
import type { RoomContent } from '@/lib/roomContent';
import { canRun3D, isSoftwareRenderer } from '@/lib/roomSupport';
import { hotspots, stops, wideView, type Hotspot } from '@/lib/studioHotspots';
import type { RoomElements, RoomHandle, RoomState, WindowName } from './engine';
import { pictures } from './pictures';
import styles from './room3d.module.css';

// Loaded in the browser only, and only once this device has passed the test below.
const RoomCanvas = dynamic(() => import('./RoomCanvas'), { ssr: false });

// The opening pictures: the wide view through the opening picture's lens, and upright for
// phones. How they are made: open /room?still=1&master=1&light=day (and evening) in a window
// 2400 by 2000, and /room?still=1&force=1&light=day (and evening) in a window 1080 by 2340,
// take a picture of each and save it as a JPEG under these names. The development-only
// "Save wide view" button saves the same four views in one go, with the clock and the dust
// as they are at that moment.
const STILL = { day: '/images/room/room-day.jpg', evening: '/images/room/room-evening.jpg' };
const STILL_TALL = { day: '/images/room/room-tall-day.jpg', evening: '/images/room/room-tall-evening.jpg' };
const TALL = '(max-aspect-ratio: 4/5)';
const DEV = process.env.NODE_ENV !== 'production';

type Mode = 'deciding' | 'on' | 'off' | 'failed';
type Props = Omit<RoomContent, 'journal'> & {
  journal: { slug: string; title: string; date: string; blocks: NonNullable<RoomContent['journal']>['blocks'] } | null;
  children?: ReactNode; // the journal entry, rendered when the site is built
};

const modified = (e: MouseEvent) => e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0;
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches || new URLSearchParams(window.location.search).get('calm') === '1';

// The facts lib/roomSupport.ts decides on. The graphics card is asked with a throwaway canvas,
// which is let go of at once so it does not count toward the browser's limit.
function facts(forced: boolean) {
  let webgl2 = false, renderer = '';
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2', { failIfMajorPerformanceCaveat: true });
    if (gl) {
      webgl2 = true;
      const info = gl.getExtension('WEBGL_debug_renderer_info');
      renderer = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  } catch { /* no WebGL2 */ }
  return {
    finePointer: window.matchMedia('(pointer: fine)').matches,
    width: window.innerWidth,
    webgl2,
    softwareRenderer: isSoftwareRenderer(renderer),
    switchedOff: false, // the switch itself comes with the home page
    forced,
  };
}

export default function RoomShell({ notes, journal, lately, films, children }: Props) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('deciding');
  const [room, setRoom] = useState<RoomState>({ stop: 0, opened: null, steppedIn: false, light: 'day', away: false, top: true, ready: false });
  const [page, setPage] = useState<WindowName>('about');
  const [askedLight, setAskedLight] = useState<'day' | 'evening' | null>(null);
  const [live, setLive] = useState('');
  const handle = useRef<RoomHandle | null>(null);
  const state = useRef(room);

  const root = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const fader = useRef<HTMLCanvasElement>(null);
  const poster = useRef<HTMLElement>(null);
  const win = useRef<HTMLElement>(null);
  const minimize = useRef<HTMLButtonElement>(null);
  const full = useRef<HTMLAnchorElement>(null);
  const journalEl = useRef<HTMLElement>(null);
  const journalHead = useRef<HTMLHeadingElement>(null);
  const dock = useRef<HTMLElement>(null);
  const readout = useRef<HTMLDivElement>(null);
  const spots = useRef<(HTMLDivElement | null)[]>([]);

  // The sections with their newest items, exactly as on the home page.
  const sections = useMemo(() => hotspots.map((h) => ({ ...h, items: (notes[h.id] ?? h.items).slice(0, 3) })), [notes]);
  const atStop = useCallback((index: number) => sections.filter((s) => stopIndex(s.stop) === index), [sections]);
  const windows = atStop(1);

  // The words drawn inside the room. They come from the site's content, in the room's own shape.
  const words = useMemo(() => ({
    journal: journal ? { date: journal.date, title: journal.title, blocks: journal.blocks } : undefined,
    newer: {
      heading: 'lately',
      note: lately.every((entry) => entry.external) ? 'newer pages, kept over on Substack' : 'newer pages',
      entries: lately.map(({ date, title, href }) => ({ date, title, href })),
    },
    screen: { menu: 'Studio', clock: '9:41', icons: sectionsAtStop(1).map((h) => h.label) },
    projector: { title: 'Films', line: 'short films and moving pictures' },
    pictures,
  }), [journal, lately]);

  // ---- who gets 3D ----
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const light = params.get('light');
    if (light === 'day' || light === 'evening') setAskedLight(light);
    setMode(canRun3D(facts(params.get('force') === '1')) ? 'on' : 'off');
  }, []);

  // The dark page behind the picture, and no scroll bar, for this page only.
  useEffect(() => {
    document.documentElement.classList.add(styles.roomPage);
    return () => document.documentElement.classList.remove(styles.roomPage);
  }, []);

  // ---- leaving for a section's own page ----
  const leave = useCallback((href: string) => {
    if (calm()) return router.push(href);
    window.dispatchEvent(new CustomEvent(LEAVE_ROOM, { detail: href }));
  }, [router]);
  const follow = (e: MouseEvent, href: string) => {
    // let the browser open a new tab or window when asked to
    if (modified(e)) return;
    e.preventDefault();
    leave(href);
  };

  // ---- stepping in: the second, deliberate action at a stop ----
  const stepIn = useCallback((section: Hotspot) => {
    const room3d = handle.current;
    if (!room3d) return leave(section.href);
    if (section.stop === 'computer') room3d.openWindow(section.id as WindowName);
    else if (section.stop === 'notebook' && journal) room3d.stepIn();
    else leave(section.href);
  }, [journal, leave]);

  // ---- what the room tells the page ----
  const onState = useCallback((next: RoomState) => {
    const before = state.current;
    state.current = next;
    setRoom(next);
    if (next.opened) setPage(next.opened);
    // A screen reader hears each arrival once, and nothing while the camera travels. (Leaving
    // clears the line without a sound, so coming back to the same stop is heard again.)
    if (next.stop !== before.stop && next.stop < 0) setLive('');
    if (next.stop !== before.stop && next.stop >= 0) {
      const here = sectionsAtStop(next.stop);
      setLive(next.stop === 0 ? 'The whole studio' : here.length > 1 ? here.map((h) => h.label).join(' and ') + ': ' + stops[next.stop - 1].object : here[0].label + ': ' + here[0].line);
    }
  }, []);
  const onFail = useCallback((reason: string, error?: unknown) => {
    if (error) console.error('the 3D room stopped (' + reason + ')', error);
    else console.warn('the 3D room stopped (' + reason + '): showing the picture');
    setMode('failed');
  }, []);
  const onEnter = useCallback((stop: number) => {
    const now = state.current;
    if (now.opened) return leave(hotspots.find((h) => h.id === now.opened)!.href);
    if (now.steppedIn) return;
    const here = sectionsAtStop(stop);
    if (here[0]) stepIn(here[0]);
  }, [leave, stepIn]);
  const elements = useCallback((): Omit<RoomElements, 'mount'> | null => {
    if (!root.current || !track.current || !fader.current || !win.current || !minimize.current || !journalEl.current || !journalHead.current || !dock.current) return null;
    return {
      root: root.current, track: track.current, fader: fader.current, poster: poster.current, win: win.current, minimize: minimize.current,
      winFocus: () => full.current,
      journal: journalEl.current, journalFocus: journalHead.current, spots: stops.map((_, i) => spots.current[i] ?? null), dock: dock.current, readout: readout.current,
    };
  }, []);

  // ---- number keys: 1 to 6 are the sections in dock order ----
  useEffect(() => {
    if (mode !== 'on') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      if (e.target instanceof Element && e.target.closest('input, textarea, select')) return;
      const section = sectionForKey(e.key);
      const room3d = handle.current;
      if (!section || !room3d) return;
      if (section.stop === 'computer') room3d.openWindow(section.id as WindowName);
      else room3d.goToStop(stopIndex(section.stop), true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode]);

  // A click on a section's name in the dock, or on an object's link. With 3D it moves the
  // camera, and at the stop it is already at it steps in, so Enter on a dock link is never a
  // dead end. Without 3D it is a link to the section's page, taken the site's own way.
  const dockClick = (e: MouseEvent, section: Hotspot) => {
    const room3d = handle.current;
    if (modified(e)) return;
    e.preventDefault();
    if (!room3d) return leave(section.href);
    const index = stopIndex(section.stop);
    if (section.stop === 'computer') room3d.openWindow(section.id as WindowName);
    else if (room3d.stopNow() === index) stepIn(section);
    else room3d.goToStop(index);
  };
  const spotClick = (e: MouseEvent, index: number) => {
    const room3d = handle.current;
    if (modified(e) || !room3d) return;
    e.preventDefault();
    // Clicking an object goes to its stop; clicking it again steps in.
    if (room3d.stopNow() === index) stepIn(atStop(index)[0]);
    else room3d.goToStop(index);
  };
  // Reaching a link with the Tab key moves the camera to its stop.
  const focusGoes = (e: React.FocusEvent<HTMLElement>, index: number) => {
    if (e.target.matches(':focus-visible') && handle.current && handle.current.stopNow() !== index) handle.current.goToStop(index);
  };

  // On a narrow window the dock can be wider than the window: keep the marked link in sight.
  useEffect(() => {
    const bar = dock.current;
    const marked = bar?.querySelector<HTMLElement>('[aria-current="true"]');
    if (bar && marked && bar.scrollWidth > bar.clientWidth + 1) bar.scrollLeft = marked.offsetLeft - (bar.clientWidth - marked.offsetWidth) / 2;
  }, [room.stop, room.opened]);

  const live3d = mode === 'on';
  const shown = windows.find((s) => s.id === page) ?? windows[0];
  // The opening picture's light. While the 3D room runs the picture is hidden, and it keeps
  // the picture it has (following the buttons would download the other one for nothing). If
  // the 3D room gives up, the picture comes back in the light the room was in.
  const light = mode === 'failed' && room.ready ? room.light : askedLight;

  return (
    <div ref={root} className={styles.root} data-mode={mode}>
      <h1 className={styles.srOnly}>The studio</h1>
      <div ref={track} className={styles.track} aria-hidden="true" />
      {live3d ? (
        <RoomCanvas
          className={styles.stage} elements={elements} handle={handle} words={words} films={films} wideView={wideView} stops={stops} route={ROUTE}
          stopOfHash={stopForHash}
          hashOfStop={(stop, opened) => (opened ? hashForSection(hotspots.find((h) => h.id === opened)!) : stop >= 1 ? hashForSection(sectionsAtStop(stop)[0]) : '')}
          onState={onState} onFail={onFail} onEnter={onEnter} dev={DEV}
        />
      ) : <div className={styles.stage} aria-hidden="true" />}

      {/* The opening picture: in the page before any script runs, light or dark by the system. */}
      <picture ref={poster} className={styles.poster}>
        {!light && <source media={`${TALL} and (prefers-color-scheme: dark)`} srcSet={STILL_TALL.evening} />}
        <source media={TALL} srcSet={light === 'evening' ? STILL_TALL.evening : STILL_TALL.day} />
        {!light && <source media="(prefers-color-scheme: dark)" srcSet={STILL.evening} />}
        <img src={light === 'evening' ? STILL.evening : STILL.day} alt="The Studia Medio studio: a desk with a computer, a notebook on a round table, a white shelf, a record player and a projector." />
      </picture>
      <canvas ref={fader} className={styles.fader} aria-hidden="true" />
      <p className={styles.srOnly} aria-live="polite">{live}</p>

      <nav ref={dock} id="room-dock" className={`${styles.dock} ${styles.glass}`} aria-label="Places in the studio">
        {sections.map((s, i) => {
          const index = stopIndex(s.stop);
          const here = live3d && room.stop === index && (s.stop !== 'computer' || !room.opened || room.opened === s.id);
          return (
            <a key={s.id} href={s.href} data-section={s.id} aria-current={here ? 'true' : undefined} onClick={(e) => dockClick(e, s)} onFocus={(e) => focusGoes(e, index)}>
              <kbd aria-hidden="true">{i + 1}</kbd>{s.label}
            </a>
          );
        })}
      </nav>

      {stops.map((stop, i) => {
        const here = atStop(i + 1);
        return (
          <div key={stop.id} ref={(el) => { spots.current[i] = el; }} className={styles.spot} data-stop={stop.id}>
            <a
              data-dot id={`room-spot-${stop.id}`} className={styles.dot} href={here[0].href}
              // At a stop, only that stop's link takes the Tab key: another object's link, in
              // sight behind it, would carry the camera off before this stop's note is reached.
              tabIndex={room.stop >= 1 && room.stop !== i + 1 ? -1 : undefined}
              aria-label={here.length > 1 ? `${here.map((s) => s.label).join(' and ')}: ${stop.object}` : `${here[0].label}: ${here[0].line}`}
              aria-describedby={`room-note-${stop.id}`}
              onClick={(e) => spotClick(e, i + 1)} onFocus={(e) => focusGoes(e, i + 1)}
            />
            <div data-note id={`room-note-${stop.id}`} className={styles.note}>
              {here.map((s) => (
                <div key={s.id} className={styles.noteSection}>
                  <small>{stop.object}</small>
                  <strong>{s.label}</strong>
                  <span>{s.line}</span>
                  {s.items.length > 0 && <ul>{s.items.map((item) => <li key={item}>{item}</li>)}</ul>}
                  <a className={styles.stepIn} href={s.href} aria-label={`Step in: ${s.label}`} onClick={(e) => { if (modified(e)) return; e.preventDefault(); stepIn(s); }}>
                    Step in <span aria-hidden="true">&rarr;</span>
                  </a>
                </div>
              ))}
            </div>
          </div>
        );
      })}

      {/* The window on the computer: About or Projects, with a way to the section's own page. */}
      <section ref={win} id="room-win" className={styles.win} role="dialog" aria-label={shown.label} hidden>
        <header>
          {windows.map((s) => (
            <button key={s.id} type="button" className={styles.tab} data-page={s.id} aria-pressed={s.id === shown.id} onClick={() => handle.current?.openWindow(s.id as WindowName)}>{s.label}</button>
          ))}
          <button ref={minimize} id="room-minimize" type="button" className={styles.minimize} title="Minimize (Esc)" onClick={() => handle.current?.closeWindow()}><i />Minimize</button>
        </header>
        <div className={styles.page} data-scrolls>
          <p className={styles.kicker}>{shown.line}</p>
          <h2 id="room-win-title">{shown.label}</h2>
          {shown.items.length > 0 && <ul>{shown.items.map((item) => <li key={item}>{item}</li>)}</ul>}
          <a ref={full} className={styles.full} href={shown.href} onClick={(e) => follow(e, shown.href)}>Open the full page</a>
        </div>
      </section>

      {/* The journal on the notebook: the real entry, built with the site. */}
      <article ref={journalEl} id="room-journal" className={styles.journal} aria-label={journal ? journal.title : 'Journal'} hidden>
        <div className={styles.journalPage} data-scrolls>
          {journal && <time>{journal.date}</time>}
          <h2 ref={journalHead} tabIndex={-1}>{journal ? journal.title : 'Journal'}</h2>
          <div className={styles.prose}>{children}</div>
          {journal && <a className={styles.asPage} href={`/journal/${journal.slug}`} onClick={(e) => follow(e, `/journal/${journal.slug}`)}>Open as page</a>}
        </div>
        <div className={styles.journalPage}>
          <button type="button" className={styles.close} title="Back to the table (Esc)" onClick={() => handle.current?.stepOut()}>Close</button>
          <span className={styles.date}>lately</span>
          <ul className={styles.lately}>
            {lately.map((entry) => (
              <li key={entry.href}>
                <small>{entry.date}</small>
                {entry.external
                  ? <a href={entry.href} target="_blank" rel="noopener noreferrer">{entry.title} <span aria-hidden="true">&#8599;</span></a>
                  : <a href={entry.href} onClick={(e) => follow(e, entry.href)}>{entry.title}</a>}
              </li>
            ))}
          </ul>
          <a className={styles.asPage} href="/journal" onClick={(e) => follow(e, '/journal')}>All of the journal</a>
        </div>
      </article>

      {live3d && (
        <>
          <div className={`${styles.back} ${styles.glass}`} id="room-back" data-on={room.away}>
            <button type="button" title="Back to the room (Esc)" onClick={() => handle.current?.goToStop(0)}>&#8593; Back to the room</button>
          </div>
          {/* Not before the first 3D picture: until then the buttons would do nothing and could name the wrong light. */}
          <div className={`${styles.lights} ${styles.glass}`} role="toolbar" aria-label="Light" hidden={!room.ready}>
            {(['day', 'evening'] as const).map((name) => (
              <button key={name} type="button" data-light={name} aria-pressed={room.light === name} onClick={() => handle.current?.setLight(name)}>{name === 'day' ? 'Day' : 'Evening'}</button>
            ))}
            {DEV && <button type="button" className={styles.save} title="Development only: saves the wide view as two pictures, day and evening" onClick={() => handle.current?.saveWideView()}>Save wide view</button>}
          </div>
          <div className={`${styles.hint} ${styles.glass}`} data-on={room.ready && room.top}>Scroll to move through the room</div>
          <div ref={readout} className={styles.readout} />
        </>
      )}
      {(mode === 'off' || mode === 'failed') && (
        <p className={`${styles.message} ${styles.glass}`}>Showing the picture. The 3D room is not available on this device.</p>
      )}
    </div>
  );
}
