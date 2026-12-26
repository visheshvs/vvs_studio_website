'use client';

// The menu of the bar at the top of a narrow window, the same in the room (TopBar.tsx) and on the
// pages (PhoneBar.tsx): the two views as pictures, the music and the sound. Starting the music from
// it shows the record in a strip under the bar; put away, the music goes on, and a dot on the
// button says so. It must not import three.js.
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import Link from 'next/link';
import kept from '@/content/music-tracks.json';
import { PUBLIC_MUSIC, type Playable, type Track } from '@/lib/musicTracks';
import { play, toggle, useNowPlaying } from '@/lib/nowPlaying';
import { stills } from '@/lib/studioHotspots';
import { CloseIcon, HouseIcon, MenuIcon, NoteIcon, PageIcon, PauseIcon, PlayIcon, SoundIcon } from './room3d/Icons';
import styles from './phone-menu.module.css';

type Way = { href: string; onClick: (e: MouseEvent) => void };
type Props = {
  view: 'room' | 'pages';     // the one in use
  room?: Way; pages?: Way;    // how to get to each; none where it is already on the screen
  able?: boolean;             // this device runs the room, so there are two views to choose from
  light: 'day' | 'evening' | null;
  sound: boolean;
  onSound: () => void;
  onRecord?: () => void;      // what the record's name does; without it, it leads to the Now Playing page
  covered?: boolean;          // something open lies over the bar: no menu, no strip
};

// What to play where nothing is on the record player yet (the pages, opened before the room).
const records: Playable[] = (kept as Track[]).map((t) => ({ ...t, src: `${PUBLIC_MUSIC}/${t.file}`, artSrc: t.art && `${PUBLIC_MUSIC}/${t.art}` }));
let shown = false; // whether the strip is out: remembered from one page to the next

export default function PhoneMenu({ view, room, pages, able = true, light, sound, onSound, onRecord, covered }: Props) {
  const [open, setOpen] = useState(false);
  if (open && covered) setOpen(false); // or its Esc would be taken from what is in front
  const [strip, setStripOf] = useState(() => shown);
  const setStrip = (on: boolean) => { shown = on; setStripOf(on); };
  const button = useRef<HTMLButtonElement>(null), panel = useRef<HTMLDivElement>(null);
  const record = useNowPlaying((s) => s.track), playing = useNowPlaying((s) => s.playing);

  // The keyboard goes into the menu, and Esc closes it before the room hears the key.
  useEffect(() => {
    if (!open) return;
    panel.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      setOpen(false);
      button.current?.focus({ preventScroll: true });
    };
    const wide = window.matchMedia('(min-width: 900px)'), away = () => { if (wide.matches) setOpen(false); };
    window.addEventListener('keydown', onKey, true);
    wide.addEventListener('change', away);
    return () => { window.removeEventListener('keydown', onKey, true); wide.removeEventListener('change', away); };
  }, [open]);

  const music = () => {
    if (!playing) { if (record) toggle(); else if (records[0]) play(records[0], records); }
    setStrip(true);
    setOpen(false);
  };
  const picture = stills.tall[light ?? 'day'];
  const tile = (id: 'room' | 'pages', way: Way | undefined, inside: ReactNode) => {
    const props = { className: styles.tile, 'data-view': id, 'aria-current': view === id ? 'true' as const : undefined };
    return way
      ? <a {...props} href={way.href} onClick={(e) => { setOpen(false); way.onClick(e); }}>{inside}</a>
      : <button {...props} type="button" onClick={() => { setOpen(false); button.current?.focus({ preventScroll: true }); }}>{inside}</button>;
  };
  return (
    <>
      <button ref={button} type="button" id="phone-menu-button" className={styles.button} aria-label="Menu" aria-expanded={open} aria-controls="phone-menu" onClick={() => setOpen((was) => !was)}>
        {open ? <CloseIcon /> : <MenuIcon />}
        {playing && !strip && !open && <i className={styles.dot} />}
      </button>
      {open && (
        <>
          <div className={styles.veil} onClick={() => setOpen(false)} />
          <div ref={panel} id="phone-menu" className={styles.panel} role="dialog" aria-label="Menu" tabIndex={-1}>
            {able && (
              <div className={styles.tiles} role="group" aria-label="View">
                {tile('room', room, <><span className={styles.picture}><img src={picture} alt="" /></span><b><HouseIcon />Room view</b></>)}
                {tile('pages', pages, (
                  <>
                    <span className={`${styles.picture} ${styles.page}`} aria-hidden="true"><img src={picture} alt="" /><em>Between ideas and form</em><i /><i /><i /></span>
                    <b><PageIcon />Pages view</b>
                  </>
                ))}
              </div>
            )}
            <button type="button" className={styles.row} data-row="music" onClick={music}><NoteIcon />Music<span>{playing ? 'Playing' : 'Play'}</span></button>
            <button type="button" className={styles.row} data-row="sound" role="switch" aria-checked={sound} onClick={onSound}><SoundIcon on={sound} />Sound<span>{sound ? 'On' : 'Off'}</span></button>
          </div>
        </>
      )}
      {strip && record && !covered && (
        <div className={styles.strip} data-player data-strip role="group" aria-label="Music">
          <button type="button" aria-label={playing ? 'Pause' : 'Play'} onClick={toggle}>{playing ? <PauseIcon /> : <PlayIcon />}</button>
          {onRecord
            ? <button type="button" className={styles.name} title="Now Playing" onClick={onRecord}>{record.title}{record.artist && `, ${record.artist}`}</button>
            : <Link className={styles.name} title="Now Playing" href="/music/now-playing">{record.title}{record.artist && `, ${record.artist}`}</Link>}
          <button type="button" aria-label="Hide the music bar" onClick={() => setStrip(false)}><CloseIcon /></button>
        </div>
      )}
    </>
  );
}
