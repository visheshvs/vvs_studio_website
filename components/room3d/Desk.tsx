'use client';

// The studio computer when it is open: a desktop that fills the browser window. The room paints a
// small one with the same wallpaper and the same things on its monitor; the camera goes in until
// that covers the window, and this one fades in over it (engine.ts sees to both).
// Everything on it is our own drawing, and everything on it does something. It must not import three.js.
import { useCallback, useEffect, useImperativeHandle, useMemo, useReducer, useRef, useState, type MouseEvent, type ReactNode, type Ref } from 'react';
import Logo from '@/components/Logo';
import { MAIL, RESUME, RESUME_EMBED, copyMail as copyAddress, deskSocials } from '@/lib/contact';
import { DESKTOP, type DesktopApp } from '@/lib/roomDesktop';
import { SUBSTACK_URL, type JournalItem } from '@/lib/roomJournal';
import type { DeskWindow } from '@/lib/roomOpen';
import { coverCrop, type RoomPhoto } from '@/lib/roomPictures';
import { paintWallpaper } from '@/lib/roomWallpaper';
import type { Album } from '@/lib/roomContent';
import { useNowPlaying } from '@/lib/nowPlaying';
import { closeWin, fitWins, focusWin, frontWin, isWin, minimizeWin, moveWin, openWin, toggleMax, WIN_NAMES as NAMES, WINDOW, type Area, type WinId, type Wins } from '@/lib/roomWindows';
import { research, tools } from '@/lib/projects';
import { hotspots } from '@/lib/studioHotspots';
import type { Light } from './scene/room.js';
import DeskWindowFrame from './DeskWindow';
import Bin from './Bin';
import Notes from './Notes';
import Photos from './Photos';
import Terminal from './Terminal';
import Camera from './Camera';
import { AppIcon, MoonIcon, SoundIcon, SunIcon } from './Icons';
import Screensaver from './Screensaver';
import styles from './desk.module.css';

export type DeskHandle = { show: (id: WinId) => void };
type Props = {
  ref: Ref<DeskHandle>;
  wallpaper?: RoomPhoto;                            // Vishesh's own picture, instead of the drawn one
  open: boolean;                                    // the computer is open (or opening)
  // The site's real pages: About, Projects and Moving Images; the music's by their ids in the room
  // ('music/all', 'music/dj-sets' ...); the journal's entries by slug.
  pages: Record<DeskWindow | 'films', ReactNode> & { music: Record<string, { title: string; node: ReactNode }>; entries: Record<string, ReactNode> };
  entries: JournalItem[];
  albums: Album[];
  light: Light;
  onLight: (light: Light) => void;
  sound: boolean;
  onSound: () => void;
  onFront: (window: DeskWindow | null) => void;     // which of the two is in front, for the address
  onLeave: () => void;                              // back to the room
  onPlace: (id: string) => void;                    // off to another place in the room
  onFollow: (e: MouseEvent, href: string) => void;  // leaves for a page of the site
};

type Act = { do: 'open' | 'close' | 'minimize' | 'max' | 'focus'; id: WinId; area: Area } | { do: 'move'; id: WinId; x: number; y: number; area: Area } | { do: 'fit'; area: Area } | { do: 'clear' };
function step(all: Wins, act: Act): Wins {
  switch (act.do) {
    case 'open': return openWin(all, act.id, act.area);
    case 'close': return closeWin(all, act.id);
    case 'minimize': return minimizeWin(all, act.id);
    case 'max': return toggleMax(all, act.id);
    case 'focus': return frontWin(all) === act.id ? all : focusWin(all, act.id);
    case 'move': return moveWin(all, act.id, act.x, act.y, act.area);
    case 'fit': return fitWins(all, act.area);
    case 'clear': return [];
  }
}

const BAR = 32, DOCK = 96; // the menu bar and the dock, in pixels
const areaNow = (): Area => (typeof window === 'undefined' ? { w: 1440, h: 900, top: BAR, bottom: DOCK } : { w: window.innerWidth, h: window.innerHeight, top: BAR, bottom: DOCK });
// The windows that show what also has a place in the room, and that place.
const IN_ROOM: Partial<Record<WinId, string>> = { journal: 'journal', photobooks: 'photobooks', music: 'music', 'now-playing': 'music', 'moving-images': 'moving-images' };
const PROJECTS = [...tools, ...research].map((p) => p.title);
// The Projects folder: a few to start with. All of them are on the page under it.
const FEATURED = ['Studia Medio', 'ConTech Landscape', 'Nexportify'];
const PLACES = ['', ...hotspots.map((h) => h.id)];
const TERMINAL_PLACES = hotspots.map((h) => ({ id: h.id, label: h.label }));

// Windows are kept in the order they were first opened, so that bringing one to the front moves no
// element in the page (which would restart its pictures); `zIndex` says which lies on top.
const inPlace = (all: Wins) => [...all].sort((a, b) => a.id.localeCompare(b.id));

export default function Desk({ ref, wallpaper, open, pages, entries, albums, light, onLight, sound, onSound, onFront, onLeave, onPlace, onFollow }: Props) {
  const [area, setArea] = useState(areaNow);
  const [wins, act] = useReducer(step, []);
  const [music, setMusic] = useState('music/all'); // the page in the Music window
  const [note, setNote] = useState<string | null>(null); // the entry open in the Journal window
  const [picked, setPicked] = useState<string | null>(null);
  const [now, setNow] = useState<Date | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const paper = useRef<HTMLCanvasElement>(null);
  const small = area.w < WINDOW.small;

  const show = useCallback((id: WinId) => act({ do: 'open', id, area: areaNow() }), []);
  useImperativeHandle(ref, () => ({ show }), [show]);

  const front = frontWin(wins);
  useEffect(() => { if (open) onFront(front === 'about' || front === 'projects' ? front : null); }, [open, front, onFront]);
  // The keyboard follows the window that comes to the front while the computer is in use.
  const before = useRef(front);
  useEffect(() => {
    if (before.current === front) return;
    before.current = front;
    if (!open || root.current?.closest('[inert], [hidden]')) return;
    const next = front ? `[data-window="${front}"] h2` : '[data-icon]';
    if (!front || !root.current?.querySelector(`[data-window="${front}"]`)?.contains(document.activeElement)) root.current?.querySelector<HTMLElement>(next)?.focus({ preventScroll: true });
  }, [front, open]);

  // The wallpaper: the picture on the room's monitor, 16 by 9, cropped to cover this window.
  useEffect(() => {
    let image: HTMLImageElement | null = null;
    const paint = () => {
      const next = areaNow(), canvas = paper.current, ctx = canvas?.getContext('2d');
      setArea(next);
      act({ do: 'fit', area: next });
      if (!canvas || !ctx) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 2), w = Math.max(next.w, next.h * 16 / 9), h = w * 9 / 16;
      canvas.width = Math.round(next.w * ratio); canvas.height = Math.round(next.h * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, (next.w - w) / 2 * ratio, (next.h - h) / 2 * ratio);
      if (image) ctx.drawImage(image, ...coverCrop(image.naturalWidth, image.naturalHeight, w, h, wallpaper?.at, wallpaper?.zoom), 0, 0, w, h);
      else paintWallpaper(ctx, w, h);
    };
    paint();
    if (wallpaper) {
      const picture = new Image();
      picture.crossOrigin = 'anonymous'; // asked for as the room asks, so both show it or neither does
      picture.onload = () => { image = picture; paint(); };
      picture.src = wallpaper.src;
    }
    window.addEventListener('resize', paint);
    return () => { image = null; window.removeEventListener('resize', paint); };
  }, [wallpaper]);

  // The clock, on the minute.
  useEffect(() => {
    let timer = 0;
    const tick = () => { const at = new Date(); setNow(at); timer = window.setTimeout(tick, 60050 - (at.getSeconds() * 1000 + at.getMilliseconds())); };
    tick();
    return () => window.clearTimeout(timer);
  }, []);
  const clock = useMemo(() => new Intl.DateTimeFormat(undefined, small ? { hour: 'numeric', minute: '2-digit' } : { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }), [small]);

  const launch = (id: string) => { if (id === 'music') setMusic('music/all'); if (isWin(id)) show(id); else onPlace(id); };
  const onPlayer = useNowPlaying((s) => s.track), playing = useNowPlaying((s) => s.playing);
  // The site's own links open here where there is a window for them; the rest leave for their page.
  const onLink = (e: MouseEvent) => {
    const link = (e.target as Element).closest?.('a'), to = link?.getAttribute('href');
    if (!link || link.dataset.leaves || !to?.startsWith('/') || link.target === '_blank' || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    const id = to.slice(1), [section, name] = id.split('/');
    if (isWin(id)) { e.preventDefault(); launch(id); }
    else if (id === 'music/now-playing') { e.preventDefault(); show('now-playing'); }
    else if (Object.hasOwn(pages.music, id)) { e.preventDefault(); setMusic(id); show('music'); }
    else if (section === 'journal' && Object.hasOwn(pages.entries, name)) { e.preventDefault(); setNote(name); show('journal'); }
    else onFollow(e, to);
  };
  // The mail in the dock copies the address, and the Camera's photo is downloaded: the desktop says
  // so for a few seconds, beside the small picture of whichever it was.
  const [notice, setNoticeOf] = useState<{ text: string; kind: 'mail' | 'camera' } | null>(null);
  const setNotice = (text: string, kind: 'mail' | 'camera' = 'mail') => setNoticeOf({ text, kind });
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNoticeOf(null), notice.kind === 'camera' ? 6000 : 4000);
    return () => clearTimeout(timer);
  }, [notice]);
  const copyMail = () => { copyAddress().then((said) => setNotice(said)); };
  const inDock = (app: DesktopApp) => {
    const inside = <><span className={styles.appPicture}>{app.id === 'now-playing' ? <AppIcon kind={app.kind} art={onPlayer?.artSrc} turning={playing} /> : <AppIcon kind={app.kind} />}</span><span className={styles.appName}>{app.id === 'now-playing' && playing && onPlayer ? onPlayer.title : app.label}</span></>;
    if (app.id === 'substack') return <a className={styles.app} data-app={app.id} href={SUBSTACK_URL} target="_blank" rel="noopener noreferrer" aria-label="Substack (opens in a new tab)">{inside}</a>;
    if (app.id === 'mail') return <button type="button" className={styles.app} data-app={app.id} aria-label="Mail: copy my email address" onClick={copyMail}>{inside}</button>;
    const running = wins.some((win) => win.id === app.id);
    return <button type="button" className={styles.app} data-app={app.id} data-running={running} aria-label={app.label + (running ? ' (open)' : '')} onClick={() => launch(app.id)}>{inside}</button>;
  };

  const body = (id: WinId) => {
    if (id === 'bin') return <Bin />;
    // A document: Vishesh's resume, straight from Notion, on a sheet of paper. (Notion's own bar at
    // its top is slid out of sight: the way to the page itself is in the window's title bar.)
    if (id === 'resume') return <div className={styles.document}><p>Opening the resume</p><iframe src={RESUME_EMBED} title="Vishesh Vikram Singh, Resume" /></div>;
    if (id === 'terminal') return <Terminal places={TERMINAL_PLACES} projects={PROJECTS} onOpen={launch} onLight={onLight} onLeave={onLeave} />;
    if (id === 'camera') return <Camera light={light} on={open && wins.some((w) => w.id === 'camera' && w.state !== 'minimized')} onSaved={() => setNotice('Photo downloaded. Look in your browser\u2019s downloads.', 'camera')} />;
    if (id === 'journal') return <Notes items={entries} pages={pages.entries} open={note} onOpen={setNote} />;
    if (id === 'photobooks') return <Photos albums={albums} onFollow={onFollow} />;
    if (id === 'now-playing') return <><div className={styles.pageBody}>{pages.music['music/now-playing'].node}</div><p className={styles.pageFoot}><button type="button" onClick={() => launch('music')}>All music</button></p></>;
    if (id === 'music') return (
      <div key={music} className={styles.pageBody}>
        {music !== 'music/all' && <p className={styles.pageTop}><button type="button" onClick={() => setMusic('music/all')}>All music</button></p>}
        {(pages.music[music] ?? pages.music['music/all']).node}
      </div>
    );
    if (id === 'moving-images') return (
      <>
        <p className={styles.address} aria-hidden="true"><span>visheshvs.com/moving-images</span></p>
        <div className={styles.pageBody}>{pages.films}</div>
      </>
    );
    return (
      <>
        {id === 'projects' && (
          <ul className={styles.files} aria-label="In this folder">
            {[...FEATURED, 'Research'].map((title) => (
              <li key={title}>
                <button type="button" onClick={(e) => {
                  const page = e.currentTarget.closest('[data-scrolls]');
                  const card = [...(page?.querySelectorAll<HTMLElement>('[data-project], [data-group]') ?? [])].find((h) => (h.dataset.project ?? h.dataset.group) === title);
                  card?.scrollIntoView({ block: 'start', behavior: root.current?.closest('[data-calm="true"]') ? 'auto' : 'smooth' });
                }}>{title === 'Research' ? <span className={styles.fileFolder}><AppIcon kind="folder" /></span> : <FileIcon />}{title}</button>
              </li>
            ))}
          </ul>
        )}
        <div className={id === 'about' ? styles.aboutBody : styles.projectsBody}>{pages[id]}</div>
      </>
    );
  };

  return (
    <div ref={root} className={styles.desktop} data-small={small} onClickCapture={onLink}>
      <p className={styles.notice} role="status" data-shown={!!notice || undefined}>{notice && <><AppIcon kind={notice.kind} /><span>{notice.text}</span></>}</p>
      <canvas ref={paper} className={styles.wallpaper} aria-hidden="true" onPointerDown={() => setPicked(null)} />

      <Menus
        open={open}
        onLogo={() => onPlace('')}
        menus={[
          { name: 'Studio', bold: true, items: [{ label: 'About', run: () => show('about') }, { label: 'Resume', run: () => show('resume') }, { label: 'Projects', run: () => show('projects') }, null, { label: 'Terminal', run: () => show('terminal') }, { label: 'Camera', run: () => show('camera') }, null, { label: 'Back to the room', hint: 'Esc', run: onLeave }] },
          { name: 'Go', items: PLACES.map((id) => ({ label: id ? hotspots.find((h) => h.id === id)!.label : 'The whole room', run: () => (id === 'about' || id === 'projects' ? show(id) : onPlace(id)) })) },
          { name: 'Window', items: [
            // Everything the computer can show, open or not.
            ...(Object.keys(NAMES) as WinId[]).map((id) => {
              const win = wins.find((w) => w.id === id);
              return { label: NAMES[id], hint: !win ? '' : win.state === 'minimized' ? 'in the dock' : id === front ? 'in front' : 'open', run: () => show(id) };
            }),
            null, { label: 'Close all', run: wins.length ? () => act({ do: 'clear' }) : null },
          ] },
          { name: 'Socials', items: deskSocials.map(({ label, href }) => (href === MAIL ? { label, run: copyMail } : label === 'Resume' ? { label, run: () => show('resume') } : { label, href })) },
        ]}
        right={(
          <>
            <button type="button" className={styles.barButton} aria-label="Sound" title="Sound" aria-pressed={sound} onClick={onSound}><SoundIcon on={sound} /></button>
            <button type="button" className={styles.barButton} aria-label={light === 'day' ? 'Change to evening light' : 'Change to daylight'} title={light === 'day' ? 'Evening (key E)' : 'Day (key D)'} onClick={() => onLight(light === 'day' ? 'evening' : 'day')}>{light === 'day' ? <SunIcon /> : <MoonIcon />}</button>
            <time id="desk-clock" dateTime={now?.toISOString()}>{now ? clock.format(now) : ''}</time>
            <button id="desk-leave" type="button" className={styles.leave} title="Back to the room (Esc)" onClick={onLeave}>Back to the room</button>
          </>
        )}
      />

      <ul className={styles.icons} aria-label="On the desktop">
        {DESKTOP.icons.map((icon) => (
          <li key={icon.id}>
            {/* One click picks it, two open it, as on a computer; Enter and a finger open it at once. */}
            <button
              type="button" data-icon={icon.id} data-picked={picked === icon.id}
              onClick={(e) => { setPicked(icon.id); if (e.detail === 0 || (e.nativeEvent as PointerEvent).pointerType === 'touch') launch(icon.id); }}
              onDoubleClick={() => launch(icon.id)}
            ><span className={styles.iconPicture}><AppIcon kind={icon.kind} /></span><span className={styles.iconName}>{icon.label}</span></button>
          </li>
        ))}
      </ul>

      {inPlace(wins).map((win) => (
        <DeskWindowFrame
          key={win.id} win={win} order={wins.indexOf(win)} front={win.id === front} area={area} small={small} title={NAMES[win.id]}
          href={win.id === 'about' || win.id === 'projects' ? '/' + win.id : undefined} onFollow={onFollow} out={win.id === 'resume' ? { label: 'Open in Notion', href: RESUME } : undefined} onRoom={IN_ROOM[win.id] ? () => onPlace(IN_ROOM[win.id]!) : undefined}
          onAct={(what) => act({ do: what, id: win.id, area })} onMove={(x, y) => act({ do: 'move', id: win.id, x, y, area })}
        >{body(win.id)}</DeskWindowFrame>
      ))}

      <nav className={styles.dock} aria-label="Dock">
        {DESKTOP.apps.map((app, i) => (
          <span key={app.id} className={styles.place}>{i === DESKTOP.apps.length - 1 && <i aria-hidden="true" />}{inDock(app)}</span>
        ))}
      </nav>

      <Screensaver open={open} light={light} />
    </div>
  );
}

const FileIcon = () => (
  <svg viewBox="0 0 40 48" width="34" height="41" aria-hidden="true"><path d="M4 3h22l10 10v32H4z" fill="#fbf6e9" /><path d="M26 3l10 10H26z" fill="#d9c9a4" /><path d="M10 21h20M10 27h20M10 33h12" stroke="#1d2440" strokeOpacity="0.4" strokeWidth="2" /></svg>
);

// ---- the menu bar ----

type Item = { label: string; hint?: string; run: (() => void) | null } | { label: string; href: string } | null; // null is a line
type Menu = { name: string; bold?: boolean; items: Item[] };

function Menus({ open, onLogo, menus, right }: { open: boolean; onLogo: () => void; menus: Menu[]; right: ReactNode }) {
  const [shown, setShown] = useState<number | null>(null);
  if (shown !== null && !open) setShown(null); // or it would go on taking the room's keys
  const bar = useRef<HTMLElement>(null);
  const button = (i: number) => bar.current?.querySelectorAll<HTMLElement>('[aria-haspopup]')[i];

  // An open menu takes Esc and the arrows before anything else hears them; a click elsewhere closes it.
  useEffect(() => {
    if (shown === null) return;
    const items = () => [...(bar.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not(:disabled)') ?? [])];
    items()[0]?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      const list = items(), at = list.indexOf(document.activeElement as HTMLElement);
      if (e.key === 'Escape') { button(shown)?.focus({ preventScroll: true }); setShown(null); }
      else if (e.key === 'ArrowDown') list[(at + 1) % list.length]?.focus();
      else if (e.key === 'ArrowUp') list[(at - 1 + list.length) % list.length]?.focus();
      else if (e.key === 'ArrowRight') setShown((shown + 1) % menus.length);
      else if (e.key === 'ArrowLeft') setShown((shown - 1 + menus.length) % menus.length);
      else { if (e.key === 'Tab') setShown(null); return; }
      e.preventDefault(); e.stopPropagation();
    };
    const onDown = (e: PointerEvent) => { if (!(e.target instanceof Element && e.target.closest('[data-menu]'))) setShown(null); };
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('pointerdown', onDown, true);
    return () => { window.removeEventListener('keydown', onKey, true); window.removeEventListener('pointerdown', onDown, true); };
  }, [shown, menus.length]);

  return (
    <header ref={bar} className={styles.menuBar}>
      <button type="button" className={styles.logo} aria-label="The whole room" title="The whole room" onClick={onLogo}><Logo size={16} /></button>
      {menus.map((menu, i) => (
        <div key={menu.name} className={styles.menu} data-menu>
          <button type="button" aria-haspopup="menu" aria-expanded={shown === i} data-bold={menu.bold} onClick={() => setShown(shown === i ? null : i)} onPointerEnter={(e) => { if (shown !== null && e.pointerType === 'mouse') setShown(i); }}>{menu.name}</button>
          {shown === i && (
            <div role="menu" aria-label={menu.name} className={styles.menuList}>
              {menu.items.map((item, k) => (!item ? <hr key={k} /> : 'href' in item
                ? <a key={k} role="menuitem" href={item.href} {...(item.href.startsWith('http') && { target: '_blank', rel: 'noopener noreferrer' })} onClick={() => setShown(null)}>{item.label}</a>
                : <button key={k} type="button" role="menuitem" disabled={!item.run} onClick={() => { setShown(null); item.run?.(); }}>{item.label}{item.hint && <small>{item.hint}</small>}</button>))}
            </div>
          )}
        </div>
      ))}
      <div className={styles.barRight}>{right}</div>
    </header>
  );
}
