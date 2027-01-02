'use client';

// The 3D room's page, without the 3D: the opening picture, the bar at the top right, a button
// for every object, and what opens: the computer's desktop, the notebook's pages, the photobooks,
// the projector's films, and the site's own pages laid over the room. All of it is ordinary page. It decides whether this device gets the 3D room and only then loads it
// (RoomCanvas). Without 3D, this is the whole page: the picture and seven real links.
// This file must not import three.js.
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { useCallback, useContext, useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { LEAVE_ROOM } from '@/components/RoomVeil';
import { ROUTE, sectionForKey, sectionsAtStop, stopIndex } from '@/lib/roomRoute';
import { openInfo, parseHash, type DeskWindow, type OpenId } from '@/lib/roomOpen';
import type { WinId } from '@/lib/roomWindows';
import type { Album, RoomContent } from '@/lib/roomContent';
import { eveningMedia, lightChoice } from '@/lib/light';
import { arrive, pause, play, useNowPlaying } from '@/lib/nowPlaying';
import { useSoundSwitch } from '@/lib/useSoundSwitch';
import { DESKTOP } from '@/lib/roomDesktop';
import { photosForDay } from '@/lib/roomPictures';
import { openedName, track as count } from '@/lib/analytics';
import { HomeRoom } from '@/lib/homeRoom';
import Mark from './Mark';
import { nameOf, whereWhen } from '@/lib/galleryWall';
import { canRun3D, deviceFacts } from '@/lib/roomSupport';
import { closeUp, hotspots, PAGES_SITE, stills, stops, wideView, type Hotspot } from '@/lib/studioHotspots';
import type { RoomElements, RoomHandle, RoomState } from './engine';
import { bookFamilies } from '@/lib/photobook/families';
import type { RoomBook, TargetId } from './scene/room.js';
import Desk, { type DeskHandle } from './Desk';
import { ArrowIcon, HouseIcon, SoundIcon } from './Icons';
import Journal from './Journal';
import Panel from './Panel';
import TopBar from './TopBar';
import { createSounds } from './sound';
import { pictures, recordPicture } from './pictures';
import styles from './room3d.module.css';

// Loaded in the browser only, and only once this device has passed the test below.
const RoomCanvas = dynamic(() => import('./RoomCanvas'), { ssr: false });

// The opening pictures: the wide view through the opening picture's lens, and upright for
// phones. How they are made: open /room?still=1&master=1&light=day (and evening) in a window
// 2400 by 2000, and /room?still=1&force=1&light=day (and evening) in a window 1080 by 2340,
// take a picture of each and save it as a JPEG under these names. The development-only
// "Save wide view" button (?debug=1) saves the same four views in one go, with the clock and the dust
// as they are at that moment.
const STILL = stills.wide, STILL_TALL = stills.tall;
const TALL = '(max-aspect-ratio: 4/5)';
const DEV = process.env.NODE_ENV !== 'production';

type Mode = 'deciding' | 'on' | 'off' | 'failed';

// The things in the room that can be clicked, in Tab order, and what choosing each one does (its
// name for a screen reader). Where each one is, the room knows.
const TARGETS: { id: TargetId; stop: number; label: string }[] = [
  { id: 'screen', stop: stopIndex('computer'), label: 'About and Projects: the computer' },
  { id: 'notebook', stop: stopIndex('notebook'), label: 'Journal: the notebook' },
  { id: 'photobooks', stop: stopIndex('shelf'), label: 'Photobooks: the shelf' },
  { id: 'turntable', stop: stopIndex('turntable'), label: 'Now Playing: the record player' },
  { id: 'deck', stop: stopIndex('turntable'), label: 'DJ Sets: the deck' },
  { id: 'records', stop: stopIndex('turntable'), label: 'Music: the records' },
  { id: 'musicBooks', stop: stopIndex('turntable'), label: 'Music: the books' },
  { id: 'gallery', stop: stopIndex('gallery'), label: 'Photo Gallery: the gallery wall' },
  { id: 'projector', stop: stopIndex('projector'), label: 'Moving Images: the projector' },
];
// What the pages open over the room are called, and where each lives on the site.
type Page = { title: string; href: string; node: ReactNode };
type Props = RoomContent & {
  // All rendered on the server, once, from the same components as the site's own pages.
  about: ReactNode;
  projects: ReactNode;
  movingImages: ReactNode;
  albums: Album[];                       // the photos in the computer's Photos app
  overlays: Record<OpenId, Page>;       // 'music/dj-sets', 'music/all', 'photobooks/none' ...
  bookPages: Record<string, Page>;      // each photobook in its reader, by slug
  entryPages: Record<string, ReactNode>; // the journal entries that live on this site, by slug
};

// Development only (?books=N): made-up photobooks in a few shapes and colours, for looking at
// how the shelf lays out more books than the site has yet.
function madeUpBooks(count: number): RoomBook[] {
  const shapes = [[12, 9], [8, 10], [10, 10], [11.69, 8.27], [9, 12], [14, 11], [8, 8]];
  const colours = [['#f4f1ea', '#1c1917'], ['#26335a', '#f4ecd8'], ['#b5573a', '#fdf6e6'], ['#3f5d4a', '#f4ecd8'], ['#1c1917', '#e2b25a'], ['#d8caa9', '#26335a'], ['#7c2f33', '#f4ecd8']];
  const titles = ['Proof of Concept', 'Night Buses', 'Salt Flats', 'Monsoon Diary', 'Ongaku Kissa', 'Blue Hour', 'Slow Trains', 'Field Notes'];
  return Array.from({ length: Math.min(28, count) }, (_, i) => {
    const [width, height] = shapes[i % shapes.length], [background, color] = colours[i % colours.length], title = titles[i % titles.length];
    return {
      slug: 'made-up-' + (i + 1), title, width, height, soft: i % 5 === 4,
      spine: { text: title, color, background },
      back: { background, photos: [], texts: [{ x: 0.1, y: 0.8, w: 0.8, h: 0.1, text: title, font: 'inter', size: 0.035, color, align: 'center' as const, lineHeight: 1.2 }] },
      cover: { background, photos: [], texts: [{ x: 0.1, y: 0.38, w: 0.8, h: 0.3, text: title, font: i % 2 ? 'playfair' : 'lora', size: 0.1, color, align: 'center' as const, lineHeight: 1.2 }] },
    };
  });
}

const modified = (e: MouseEvent) => e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0;
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches || new URLSearchParams(window.location.search).get('calm') === '1';

export default function RoomShell({ entries, books, photos, gallery, tracks, about, projects, movingImages, albums, overlays, bookPages, entryPages }: Props) {
  const router = useRouter();
  const home = useContext(HomeRoom); // null on the test page
  const [mode, setMode] = useState<Mode>(home ? 'on' : 'deciding'); // the home page has already decided
  const [room, setRoom] = useState<RoomState>({ stop: 0, lap: 0, open: null, depth: 0, window: null, near: null, onScreen: false, light: 'day', away: false, top: true, hover: null, front: null, ready: false });
  const [askedLight, setAskedLight] = useState<'day' | 'evening' | null>(null);
  const [live, setLive] = useState('');
  const [sound, toggleSound] = useSoundSwitch(); // (leaving the room gives the music its sound back)
  // On the home page the room can start at a stop (an address like /#music, or Back from a page).
  // That stop's close-up then covers the wait instead of the wide view. (On the home page this
  // component is only ever made in the browser.)
  const [startStop] = useState(() => (home ? stops[parseHash(window.location.hash).stop - 1]?.id : undefined));
  // An address that has the computer open (coming back from a full page) shows its desktop from the
  // first moment, while the room behind it is still being made.
  const [startDesk] = useState(() => { const asks = home ? parseHash(window.location.hash) : null; return asks?.open === 'desk' ? { window: asks.window } : null; });
  useEffect(() => { if (startDesk?.window) desktop.current?.show(startDesk.window); }, [startDesk]);
  const handle = useRef<RoomHandle | null>(null);
  const state = useRef(room);

  const root = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const fader = useRef<HTMLCanvasElement>(null);
  const poster = useRef<HTMLDivElement>(null);
  // Whether the opening picture has arrived whole: until then the mark waits in its place.
  const [pictureIn, setPictureIn] = useState(() => home?.pictureIn ?? false);
  useEffect(() => { if (poster.current?.querySelector('img')?.complete) setPictureIn(true); }, []);
  const desk = useRef<HTMLElement>(null);
  const desktop = useRef<DeskHandle>(null);
  const journalEl = useRef<HTMLElement>(null);
  const shelfEl = useRef<HTMLElement>(null);
  const frameEl = useRef<HTMLElement>(null);
  const filmsEl = useRef<HTMLElement>(null);
  const panelEl = useRef<HTMLDivElement>(null);
  const dock = useRef<HTMLElement>(null);
  const readout = useRef<HTMLDivElement>(null);
  const targets = useRef<Partial<Record<TargetId, HTMLElement>>>({});

  // The words drawn inside the room. They come from the site's content, in the room's own shape.
  const [madeUp] = useState(() => (DEV && typeof window !== 'undefined' ? Number(new URLSearchParams(window.location.search).get('books')) || 0 : 0));
  const shownBooks = useMemo(() => (DEV && madeUp > 0 ? [...books, ...madeUpBooks(madeUp)].slice(0, madeUp) : books), [books, madeUp]);
  // A place with several photos shows one a day, chosen here by the visitor's own date, since the site
  // is built once. The date is read once, so the choice holds for the whole visit.
  const [today] = useState(() => new Date());
  const shownPhotos = useMemo(() => photosForDay(photos, today), [photos, today]);
  const words = useMemo(() => ({
    // The notebook's right page: the list of entries, and a boxed line at its foot.
    entries: entries.map(({ date, title, href, external }) => ({ date, title, href, external })),
    listHeading: 'journal',
    substack: 'Read on Substack',
    // The monitor's desktop, from the one table of places the page's own desktop will use too.
    screen: { menu: 'Studio', layout: DESKTOP },
    // The photobooks on the shelf. Development only: ?books=5 stands that many made-up books
    // there, to see how a fuller shelf is laid out.
    books: shownBooks, fonts: bookFamilies(shownBooks),
    pictures: { ...pictures, ...shownPhotos, ...recordPicture(tracks[0]?.artSrc) },
    gallery,
  }), [entries, shownBooks, shownPhotos, gallery, tracks]);

  // ---- who gets 3D ----
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const light = params.get('light');
    setAskedLight(light === 'day' || light === 'evening' ? light : lightChoice());
    if (!home) setMode(canRun3D(deviceFacts(params.get('force') === '1')) ? 'on' : 'off');
  }, [home]);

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
    if (home && href === PAGES_SITE) return home.onPages();
    leave(href);
  };

  // ---- what can be opened, and what a section opens at its own stop ----
  const known = useCallback((id: OpenId) => {
    const [kind, name] = id.split('/');
    if (id === 'shelf') return shownBooks.length > 0;
    if (id === 'photobooks/none') return shownBooks.length === 0;
    if (kind === 'journal' && name) return Object.hasOwn(entryPages, name);
    if (kind === 'photobooks') return Object.hasOwn(bookPages, name);
    if (id === 'photos/none') return gallery.length === 0;
    if (kind === 'photos') return gallery.some((f) => f.id === name);
    if (kind === 'music') return Object.hasOwn(overlays, id);
    return openInfo(id) !== null;
  }, [shownBooks, gallery, entryPages, bookPages, overlays]);
  const stepIn = useCallback((section: Hotspot) => {
    const room3d = handle.current;
    if (!room3d) return leave(section.href);
    if (section.stop === 'computer') room3d.open('desk', section.id as DeskWindow);
    else room3d.open(section.stop === 'notebook' ? 'journal' : section.stop === 'shelf' ? (shownBooks.length ? 'shelf' : 'photobooks/none') : section.stop === 'turntable' ? 'music/all' : section.stop === 'gallery' ? 'photos/' + (gallery[0]?.id ?? 'none') : 'films');
  }, [leave, shownBooks, gallery]);

  // ---- what the room tells the page ----
  const onState = useCallback((next: RoomState) => {
    const before = state.current;
    state.current = next;
    setRoom(next);
    // A screen reader hears each arrival once, and nothing while the camera travels. (Leaving
    // clears the line without a sound, so coming back to the same stop is heard again.)
    if (next.open === 'films' && before.open !== 'films') return setLive('Evening light for the films');
    const at = next.open !== before.open ? gallery.findIndex((f) => 'photos/' + f.id === next.open) : -1;
    if (at >= 0) return setLive(`${nameOf(gallery[at], at + 1)}, ${at + 1} of ${gallery.length}`);
    if (next.stop !== before.stop && next.stop < 0) setLive('');
    if (next.stop !== before.stop && next.stop >= 0) {
      const here = sectionsAtStop(next.stop);
      setLive(next.stop === 0 ? 'The whole studio' : here.length > 1 ? here.map((h) => h.label).join(' and ') + ': ' + stops[next.stop - 1].object : here[0].label + ': ' + here[0].line);
    }
  }, [gallery]);
  // ---- what the visitor did, for the count (lib/analytics.ts) ----
  // A place counts once the camera has rested there for a second; the places it only passes do
  // not. Where the visit began is not counted: that is the page view itself.
  const began = useRef(true);
  useEffect(() => {
    if (!room.ready || room.stop < 0) return;
    if (began.current) { began.current = false; return; }
    const timer = window.setTimeout(() => count('stop_reached', { stop: room.stop === 0 ? 'whole room' : stops[room.stop - 1].id }), 1000);
    return () => window.clearTimeout(timer);
  }, [room.ready, room.stop]);
  // What was opened: a window on the computer, a journal entry, a photobook, the films. Each once.
  // What is already open as the room starts (an address that leads straight to it, or coming
  // back from a page) is not counted either.
  const lastOpened = useRef(''), counting = useRef(false);
  useEffect(() => {
    const what = room.open ? openedName(room.open, room.open === 'desk' ? room.window : null) : '';
    const before = lastOpened.current;
    lastOpened.current = what;
    if (!room.ready) return;
    if (!counting.current) { counting.current = true; return; }
    if (what === 'computer' && before.startsWith('computer/')) return; // a window closed: nothing opened
    if (what && what !== before) count('opened', { what });
  }, [room.ready, room.open, room.window]);

  const onFail = useCallback((reason: string, error?: unknown) => {
    if (error) console.error('the 3D room stopped (' + reason + ')', error);
    else console.warn('the 3D room stopped (' + reason + '): showing the picture');
    if (home) home.onFail(); // the Pages view takes over
    else setMode('failed');
  }, [home]);
  // Something in the room was chosen: clicked at its own stop, or its button pressed.
  const onTarget = useCallback((id: TargetId, detail?: { book?: string; frame?: string }) => {
    const room3d = handle.current;
    if (!room3d) return;
    if (id === 'screen') room3d.open('desk');
    else if (id === 'deck') room3d.open('music/dj-sets');
    else if (id === 'turntable') room3d.open('music/now-playing');
    else if (id === 'gallery' && detail?.frame) room3d.open('photos/' + detail.frame); // the one that was clicked
    // At the shelf the first click goes close; there, a click on a book opens it.
    else if (id === 'photobooks' && detail?.book && state.current.open === 'shelf') room3d.open('photobooks/' + detail.book);
    else stepIn(sectionsAtStop(TARGETS.find((t) => t.id === id)!.stop)[0]);
  }, [stepIn]);
  const onEnter = useCallback((stop: number) => { const section = sectionsAtStop(stop)[0]; if (section) stepIn(section); }, [stepIn]);
  const onWindow = useCallback((window: WinId) => desktop.current?.show(window), []);
  const elements = useCallback((): Omit<RoomElements, 'mount'> | null => {
    if (!root.current || !track.current || !fader.current || !desk.current || !journalEl.current || !shelfEl.current || !frameEl.current || !filmsEl.current || !panelEl.current || !dock.current) return null;
    return {
      root: root.current, track: track.current, fader: fader.current, poster: poster.current,
      desk: desk.current, deskFocus: () => desk.current?.querySelector<HTMLElement>('[data-front="true"] h2') ?? desk.current?.querySelector<HTMLElement>('[data-icon]') ?? null,
      journal: journalEl.current, journalFocus: () => journalEl.current?.querySelector<HTMLElement>('[data-heading], [data-list-heading]') ?? null,
      shelf: shelfEl.current, frame: frameEl.current, films: filmsEl.current, panel: panelEl.current,
      targets: targets.current, dock: dock.current, readout: readout.current,
    };
  }, []);

  // ---- sound: the music, and the computer's clicks with the mouse and soft taps for the keys ----
  const muted = useRef(false);
  useEffect(() => { muted.current = !sound; }, [sound]);
  // The first record is on the turntable, and starts when the visitor arrives.
  useEffect(() => arrive(tracks), [tracks]);
  useEffect(() => {
    if (mode !== 'on') return;
    const sounds = createSounds();
    const off = new AbortController(), listen = { capture: true, signal: off.signal };
    const atComputer = () => { const now = state.current; return !muted.current && (now.open === 'desk' || now.onScreen); };
    let down = false;
    window.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' && atComputer()) { down = true; sounds.press(); } }, listen);
    window.addEventListener('pointerup', (e) => { if (down && e.pointerType === 'mouse' && !muted.current) sounds.release(); down = false; }, listen);
    window.addEventListener('keydown', (e) => { if (!e.repeat && state.current.open === 'desk' && !muted.current && !['Shift', 'Control', 'Alt', 'Meta', 'CapsLock'].includes(e.key)) sounds.key(); }, listen);
    return () => { off.abort(); sounds.dispose(); };
  }, [mode]);

  // ---- number keys: 1 to 7 are the sections in the bar's order ----
  useEffect(() => {
    if (mode !== 'on') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      if (e.target instanceof Element && e.target.closest('input, textarea, select')) return;
      const section = sectionForKey(e.key);
      const room3d = handle.current;
      if (!section || !room3d) return;
      if (section.stop === 'computer') room3d.open('desk', section.id as DeskWindow);
      else room3d.goToStop(stopIndex(section.stop), true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode]);

  // A click on a section's name in the bar. With 3D it moves the
  // camera, and at the stop it is already at it steps in, so Enter on a name is never a
  // dead end. Without 3D it is a link to the section's page, taken the site's own way.
  const dockClick = (e: MouseEvent, section: Hotspot) => {
    const room3d = handle.current;
    if (modified(e)) return;
    e.preventDefault();
    if (!room3d) return leave(section.href);
    const index = stopIndex(section.stop);
    if (section.stop === 'computer') room3d.open('desk', section.id as DeskWindow);
    else if (room3d.stopNow() === index) stepIn(section);
    else room3d.goToStop(index);
  };
  const targetClick = (id: TargetId) => {
    handle.current?.choose(id); // from elsewhere the camera goes to the object's stop; there, it does what it says
  };
  // Reaching a name or an object with the Tab key moves the camera to its stop.
  const focusGoes = (e: React.FocusEvent<HTMLElement>, index: number) => {
    if (e.target.matches(':focus-visible') && handle.current && handle.current.stopNow() !== index) handle.current.goToStop(index);
  };

  // The arrows on a narrow window. Tapped again on the way, they go on from where it was heading.
  const heading = useRef({ stop: 0, at: -1e9 });
  const step = (way: 1 | -1) => {
    const room3d = handle.current;
    if (!room3d) return;
    const now = performance.now(), from = now - heading.current.at < 2600 ? heading.current.stop : Math.max(0, room3d.stopNow());
    const stop = (from + way + stops.length + 1) % (stops.length + 1);
    heading.current = { stop, at: now };
    room3d.goToStop(stop);
  };

  // ---- the record player: the record in the room wears the artwork of what is on it, and the music
  // goes on while the visitor walks about, and on the pages. ----
  const onPlayer = useNowPlaying((s) => s.track), playing = useNowPlaying((s) => s.playing);
  const art = (onPlayer ?? tracks[0])?.artSrc ?? null;
  useEffect(() => { if (room.ready) handle.current?.setRecord(art); }, [art, room.ready]);
  useEffect(() => { if (room.ready) handle.current?.setPlaying(playing); }, [playing, room.ready]);

  const live3d = mode === 'on';
  // The page open over the room, if one is: a page of the site, or a photobook.
  const book = room.open?.startsWith('photobooks/') ? bookPages[room.open.slice('photobooks/'.length)] : undefined;
  const front = shownBooks.findIndex((b) => b.slug === room.front); // the photobook in front
  const over = live3d ? book ?? (room.open ? overlays[room.open] : undefined) : undefined;
  // Something fills the window: what lies behind it takes no Tab. (Not once the 3D room has given
  // up: then nothing is open any more, whatever it said last.)
  const behind = live3d && (!!over || (room.open === 'desk' && room.near === 'screen') || (room.open === 'films' && room.near === 'projection'));
  const back = () => handle.current?.close();
  const inPlace = (href: string) => {
    if (href === '/photobooks' && book) return back;
    const id = href === '/music' ? 'music/all' : href.slice(1);
    return id.startsWith('music/') && known(id) ? () => handle.current?.open(id) : null;
  };
  // The frame on the gallery wall that is looked at.
  const frame = gallery.find((f) => 'photos/' + f.id === room.open);
  const backWords = book ? 'Back to the shelf' : room.depth > 1 ? 'Back to the list' : 'Back to the room';
  // The opening picture's light. While the 3D room runs the picture is hidden, and it keeps
  // the picture it has (following the buttons would download the other one for nothing). If
  // the 3D room gives up, the picture comes back in the light the room was in.
  const light = mode === 'failed' && room.ready ? room.light : askedLight;

  return (
    <div ref={root} className={styles.root} data-mode={mode}>
      {home ? (
        <div className={styles.title} data-on={room.top && !room.open && (room.ready || !startStop)}><h1>Studia Medio</h1><p>Between ideas and form</p></div>
      ) : <h1 className={styles.srOnly}>The studio</h1>}
      <div ref={track} className={styles.track} aria-hidden="true" />
      {live3d ? (
        <RoomCanvas
          className={styles.stage} elements={elements} handle={handle} words={words} wideView={wideView} stops={stops} route={ROUTE}
          targets={TARGETS} onTarget={onTarget} known={known} onWindow={onWindow}
          onState={onState} onFail={onFail} onEnter={onEnter} dev={DEV}
        />
      ) : <div className={styles.stage} aria-hidden="true" />}

      {/* The opening picture: in the page before any script runs, light or dark by the system. */}
      <div ref={poster} className={styles.poster} data-stop={startStop} data-in={pictureIn || undefined}>
      <picture>
        {startStop && <source data-evening="" suppressHydrationWarning media={eveningMedia(light)} srcSet={closeUp(startStop, 'evening')} />}
        {startStop && <source srcSet={closeUp(startStop, 'day')} />}
        {!light && <source data-evening={TALL} suppressHydrationWarning media={`${TALL} and (prefers-color-scheme: dark)`} srcSet={STILL_TALL.evening} />}
        <source media={TALL} srcSet={light === 'evening' ? STILL_TALL.evening : STILL_TALL.day} />
        {!light && <source data-evening="" suppressHydrationWarning media="(prefers-color-scheme: dark)" srcSet={STILL.evening} />}
        <img src={light === 'evening' ? STILL.evening : STILL.day} alt="The Studia Medio studio: a desk with a computer, a notebook on a round table, a white shelf, a record player, framed photographs and a projector." onLoad={() => setPictureIn(true)} onError={() => setPictureIn(true)} />
      </picture>
      <Mark size={46} busy={!pictureIn} className={styles.waiting} />
      </div>
      <canvas ref={fader} className={styles.fader} aria-hidden="true" />
      <p className={styles.srOnly} aria-live="polite">{live}</p>

      <div className={behind ? styles.aside : undefined} inert={behind}>
      <TopBar
        nav={dock} sections={hotspots} stop={live3d ? room.stop : 0} onStep={step} onName={dockClick} onNameFocus={focusGoes} live={live3d} busy={live3d && !room.ready} lights={live3d && room.ready}
        isHere={(s) => live3d && room.stop === stopIndex(s.stop) && (!room.window || room.window === s.id)}
        covered={behind} slim={!!room.open?.startsWith('journal')} light={room.light} onLight={(light) => handle.current?.setLight(light)} away={room.away} onBack={() => handle.current?.goToStop(0)} onLeave={follow}
        sound={sound} onSound={toggleSound} onRecord={() => handle.current?.open('music/now-playing')} open={!!room.open}
        playing={live3d && onPlayer && (
          <div className={styles.playing} data-player data-open={!!room.open || undefined}>
            <button type="button" onClick={() => (playing ? pause() : play(onPlayer, tracks))}>{playing ? 'Pause' : 'Play'}</button>
            <button type="button" className={styles.playingName} title="Now Playing" onClick={() => handle.current?.open('music/now-playing')}>{onPlayer.title}{onPlayer.artist && `, ${onPlayer.artist}`}</button>
          </div>
        )}
      >
        {live3d && room.ready && <button id="room-sound" type="button" className={styles.round} aria-label="Sound" title={sound ? 'Sound: on' : 'Sound: off'} aria-pressed={sound} onClick={toggleSound}><SoundIcon on={sound} /><span className={styles.say} aria-hidden="true">{sound ? 'Sound on' : 'Sound off'}</span></button>}
      </TopBar>
      </div>

      {/* One button on every object that can be clicked, for the Tab key and for screen readers.
          The page code lays each over its object. The mouse goes to the picture itself. */}
      {live3d && TARGETS.map((t) => (
        <button
          key={t.id} type="button" id={`room-target-${t.id}`} data-target={t.id} className={styles.target} aria-label={t.label}
          ref={(el) => { if (el) targets.current[t.id] = el; else delete targets.current[t.id]; }}
          // At a stop only that stop's own things take the Tab key: another one, in sight behind
          // them, would carry the camera off.
          tabIndex={room.stop >= 1 && room.stop !== t.stop ? -1 : undefined}
          onClick={() => targetClick(t.id)} onFocus={(e) => focusGoes(e, t.stop)}
        />
      ))}

      {/* The computer's desktop. The page code fades it in over the whole window as the camera
          reaches the monitor. */}
      <section ref={desk} id="room-desk" className={styles.full} aria-label="The studio computer" hidden={!startDesk}>
        {live3d && (
          <Desk
            ref={desktop} wallpaper={shownPhotos.wallpaper} open={room.open === 'desk'} pages={{ about, projects, films: movingImages, music: overlays, entries: entryPages }} entries={entries} albums={albums} light={room.light} onLight={(light) => handle.current?.setLight(light)}
            sound={sound} onSound={toggleSound} onFront={(window) => handle.current?.noteWindow(window)} onLeave={back} onFollow={follow}
            onPlace={(id) => { const section = hotspots.find((h) => h.id === id || h.href === '/' + id); handle.current?.goToStop(section ? stopIndex(section.stop) : 0, true); }}
          />
        )}
      </section>

      {/* The notebook's pages. The page code lays them exactly over the notebook in the room. */}
      <section ref={journalEl} id="room-journal" className={styles.journal} aria-label="Journal" hidden>
        <Journal
          open={room.open} items={entries} pages={entryPages} calm={calm}
          onEntry={(slug) => handle.current?.open('journal/' + slug)} onReturn={back} onClose={() => handle.current?.close(2)} onFollow={follow}
        />
      </section>

      {/* The shelf, close up: one button on every book, for the Tab key and for screen readers
          (the mouse goes to the picture), and the way back. */}
      <section ref={shelfEl} id="room-shelf" className={styles.shelf} aria-label="Photobooks" hidden>
        {live3d && shownBooks.map((b) => (
          <button key={b.slug} type="button" data-book={b.slug} className={styles.target} data-seen="true" aria-label={`Open the photobook ${b.title}`} onFocus={() => handle.current?.hoverBook(b.slug)} onBlur={() => handle.current?.hoverBook(null)} onClick={() => onTarget('photobooks', { book: b.slug })} />
        ))}
        {shownBooks.length > 1 && front >= 0 ? (
          <div className={styles.frameBar} data-books>
            <p aria-live="polite"><b>{shownBooks[front].title}</b> {front + 1} of {shownBooks.length}</p>
            <button type="button" className={styles.shelfBack} aria-label="The photobook before" title="The photobook before (left arrow)" disabled={front === 0} onClick={() => handle.current?.stepBook(-1)}><ArrowIcon way={-1} /></button>
            <button id="room-shelf-back" type="button" className={styles.shelfBack} title="Back to the room (Esc)" onClick={back}><HouseIcon /><span>Back to the room</span></button>
            <button type="button" className={styles.shelfBack} aria-label="The next photobook" title="The next photobook (right arrow)" disabled={front === shownBooks.length - 1} onClick={() => handle.current?.stepBook(1)}><ArrowIcon way={1} /></button>
          </div>
        ) : <button id="room-shelf-back" type="button" className={styles.shelfBack} title="Back to the room (Esc)" onClick={back}><HouseIcon /><span>Back to the room</span></button>}
      </section>

      {/* One frame on the gallery wall, close up: its label, the arrows and the way back. The page code
          puts the label on the wall beside the frame. */}
      <section ref={frameEl} id="room-frame" className={styles.shelf} aria-label="Photo Gallery" data-light={room.light} hidden>
        {frame && (frame.title || frame.caption || whereWhen(frame)) && (
          <div key={frame.id} data-label={frame.id} className={styles.label}>
            {frame.title && <h2>{frame.title}</h2>}
            {frame.caption && <p>{frame.caption}</p>}
            {whereWhen(frame) && <p className={styles.where}>{whereWhen(frame)}</p>}
          </div>
        )}
        <div className={styles.frameBar}>
          {gallery.length > 1 && <button type="button" className={styles.shelfBack} aria-label="The photo before" title="The photo before (left arrow)" onClick={() => handle.current?.stepFrame(-1)}><ArrowIcon way={-1} /></button>}
          <button type="button" data-back className={styles.shelfBack} title="Back to the room (Esc)" onClick={back}><HouseIcon /><span>Back to the room</span></button>
          {gallery.length > 1 && <button type="button" className={styles.shelfBack} aria-label="The next photo" title="The next photo (right arrow)" onClick={() => handle.current?.stepFrame(1)}><ArrowIcon way={1} /></button>}
        </div>
      </section>

      {/* The projector's picture, once it fills the window. */}
      <section ref={filmsEl} id="room-films" className={`${styles.full} ${styles.films}`} aria-label="Moving Images" hidden>
        {live3d && room.near === 'projection' && <Panel id="films" label="Moving Images" back="Back to the room" href="/moving-images" look="films" onBack={back} onFollow={follow} inPlace={inPlace}>{movingImages}</Panel>}
      </section>

      {/* A page of the site over the room, or a photobook. It is in the page only while it is open. */}
      <div ref={panelEl} id="room-panel">
        {live3d && over && room.open && <Panel id={room.open} label={over.title} back={backWords} href={over.href} look={book ? 'book' : 'page'} toMusic={room.open.startsWith('music/') && room.open !== 'music/all'} onBack={back} onOut={() => handle.current?.close(9)} onFollow={follow} inPlace={inPlace}>{over.node}</Panel>}
      </div>

      {live3d && (
        <>
          {DEV && <button type="button" className={styles.save} title="Development only: saves the wide view as pictures, day and evening" onClick={() => handle.current?.saveWideView()}>Save wide view</button>}
          <div className={styles.hint} data-home={!!home} data-on={room.ready && room.top}><span className={styles.cue} aria-hidden="true" />Scroll to move through the room</div>
          <div ref={readout} className={styles.readout} />
        </>
      )}
      {(mode === 'off' || mode === 'failed') && (
        <p className={`${styles.message} ${styles.plaque}`}>Showing the picture. The 3D room is not available on this device.</p>
      )}
    </div>
  );
}
