'use client';

// The index rail down the left edge of the room: the site's name, the seven places numbered as
// their keys, and the settings as words. On a phone the settings are a menu
// (PhoneMenu.tsx). It must not import three.js.
import { useEffect, useRef, useState, type CSSProperties, type FocusEvent, type MouseEvent, type ReactNode, type RefObject } from 'react';
import { PAGES_SITE, type Hotspot } from '@/lib/studioHotspots';
import { stopIndex } from '@/lib/roomRoute';
import type { Light } from './scene/room.js';
import LightToggle from '../LightToggle';
import PhoneMenu from '../PhoneMenu';
import Mark from './Mark';
import { HouseIcon, MoonIcon, PageIcon, SunIcon } from './Icons';
import styles from './room3d.module.css';

type Props = {
  nav: RefObject<HTMLElement | null>;
  sections: Hotspot[];
  isHere: (section: Hotspot) => boolean;
  stop: number;                     // where the camera is: 0 the wide view, -1 on its way
  onStep: (way: 1 | -1) => void;    // to the next stop, or the one before
  onName: (e: MouseEvent, section: Hotspot) => void;
  onNameFocus: (e: FocusEvent<HTMLElement>, stop: number) => void;
  live: boolean;                    // the 3D room runs: without it there is no light to change
  busy?: boolean;                   // the 3D room is on its way: the mark shows it
  lights: boolean;                  // day and evening can be chosen now
  light: Light;
  onLight: (light: Light) => void;
  away: boolean;                    // not at the wide view: the way back to it shows
  onBack: () => void;
  onLeave: (e: MouseEvent, href: string) => void;
  covered: boolean;                 // something open fills the window: the bar is out of reach
  slim?: boolean;                   // the notebook is open beside the rail: the frost keeps off its pages
  playing?: ReactNode;              // what the record player has on, at the foot of the rail
  sound: boolean;
  onSound: () => void;
  onRecord: () => void;             // the name of the record that plays was tapped
  open: boolean;                    // something is open in the room
  children?: ReactNode;             // more round buttons, between the moon and the Pages view
};

export default function TopBar({ nav, sections, isHere, stop, onStep, onName, onNameFocus, live, busy, lights, light, onLight, away, onBack, onLeave, covered, slim, playing, sound, onSound, onRecord, open, children }: Props) {
  const [asking, setAsking] = useState(false);
  if (asking && covered) setAsking(false); // or its Esc would be taken from what is in front
  const card = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const stay = useRef<HTMLButtonElement>(null);

  // The card: the keyboard goes into it, and Esc or a click anywhere else closes it. Esc is
  // caught before the room hears it, so it does not also walk the camera back.
  useEffect(() => {
    if (!asking) return;
    stay.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      setAsking(false);
      button.current?.focus({ preventScroll: true });
    };
    const onDown = (e: PointerEvent) => {
      const at = e.target as Node;
      if (!card.current?.contains(at) && !button.current?.contains(at)) setAsking(false);
    };
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('pointerdown', onDown, true);
    return () => { window.removeEventListener('keydown', onKey, true); window.removeEventListener('pointerdown', onDown, true); };
  }, [asking]);

  // On a narrow window the places are one large name between two arrows; the name opens the list.
  const [listing, setListing] = useState(false);
  if (listing && covered) setListing(false);
  const steps = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!listing) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      setListing(false);
      steps.current?.querySelector<HTMLElement>('[aria-expanded]')?.focus({ preventScroll: true });
    };
    const onDown = (e: PointerEvent) => { const at = e.target as Node; if (!steps.current?.contains(at) && !nav.current?.contains(at)) setListing(false); };
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('pointerdown', onDown, true);
    return () => { window.removeEventListener('keydown', onKey, true); window.removeEventListener('pointerdown', onDown, true); };
  }, [listing, nav]);
  const places = sections.map((s, i) => ({ n: i + 1, label: s.label, on: isHere(s) })).filter((p) => p.on);
  const now = places.length ? { name: places.map((p) => p.label).join(' and '), count: `${places.map((p) => p.n).join(' and ')} of ${sections.length}` } : { name: 'The whole room', count: `${sections.length} places` };
  const [said, setSaid] = useState(now); // on the way it keeps the name of the place it left
  if (stop >= 0 && said.name !== now.name) setSaid(now);

  const here = sections.findIndex(isHere);
  const [last, setLast] = useState(0); // where the marker was, so it fades out in place
  if (here >= 0 && here !== last) setLast(here);

  return (
    <>
      <div className={styles.back} id="room-back" data-on={live && away}>
        <button type="button" className={styles.round} aria-label="Back to the room" title="Back to the room (Esc)" onClick={onBack}><HouseIcon /><span aria-hidden="true">Back to the wide view</span></button>
      </div>
      <div className={styles.bar} id="room-bar" data-asking={asking || undefined}>
        <div className={styles.haze} data-slim={slim || undefined} aria-hidden="true"><i /><i /><i /></div>
        <button type="button" id="room-home" className={styles.site} aria-label="Studia Medio: the whole room" title="The whole room" onClick={onBack}><Mark busy={busy} />Studia Medio</button>
        <nav ref={nav} id="room-dock" className={styles.names} data-open={listing || undefined} aria-label="Places in the studio">
          {sections.map((s, i) => (
            <a key={s.id} href={s.href} data-section={s.id} title={live ? `${s.line} (key ${i + 1})` : s.line} aria-current={isHere(s) ? 'true' : undefined} onClick={(e) => { setListing(false); onName(e, s); }} onFocus={(e) => onNameFocus(e, stopIndex(s.stop))}><span className={styles.num} data-n={i + 1} aria-hidden="true" />{s.label}</a>
          ))}
          <i className={styles.marker} data-on={here >= 0} style={{ '--here': last } as CSSProperties} aria-hidden="true" />
        </nav>
        <div ref={steps} id="room-steps" className={styles.steps}>
          <button type="button" aria-label="The place before" onClick={() => onStep(-1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5.5 8 12l6.5 6.5" /></svg></button>
          <button type="button" className={styles.placeName} aria-expanded={listing} aria-controls="room-dock" onClick={() => setListing((was) => !was)}><b>{said.name}</b><span>{said.count}</span></button>
          <button type="button" aria-label="The next place" onClick={() => onStep(1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 5.5 16 12l-6.5 6.5" /></svg></button>
        </div>
        <div className={styles.buttons}>
          {/* In the 3D room not before its first picture: until then they would do nothing and could mark the wrong light. */}
          {lights && (
            <>
            <LightToggle light={light} onLight={onLight} />
            <div className={`${styles.pair} ${styles.words}`} role="group" aria-label="Light">
              <button type="button" className={styles.round} data-light="day" aria-label="Day" title={live ? 'Day (key D)' : 'Day'} aria-pressed={light === 'day'} onClick={() => onLight('day')}><SunIcon /><span className={styles.say} aria-hidden="true">Day</span></button>
              <i aria-hidden="true">/</i>
              <button type="button" className={styles.round} data-light="evening" aria-label="Evening" title={live ? 'Evening (key E)' : 'Evening'} aria-pressed={light === 'evening'} onClick={() => onLight('evening')}><MoonIcon /><span className={styles.say} aria-hidden="true">Evening</span></button>
            </div>
            </>
          )}
          {children}
          <div className={styles.pair} role="group" aria-label="View">
            <span className={styles.now} aria-current="true">Room view</span>
            <i aria-hidden="true">/</i>
            <button ref={button} id="room-pages" type="button" className={styles.round} aria-label="Pages view" title="Pages view" aria-expanded={asking} aria-controls="room-pages-card" onClick={() => setAsking((was) => !was)}><PageIcon /><span className={styles.say} aria-hidden="true">Pages view</span></button>
          </div>
          {/* On a narrow window the menu stands for the two above. */}
          <PhoneMenu view="room" pages={{ href: PAGES_SITE, onClick: (e) => onLeave(e, PAGES_SITE) }} light={light} sound={sound} onSound={onSound} onRecord={onRecord} covered={covered || open} />
        </div>
        {playing}
        {asking && (
          <div ref={card} id="room-pages-card" className={styles.card} role="dialog" aria-labelledby="room-pages-title">
            <h2 id="room-pages-title">Switch to Pages view?</h2>
            <p>The same pages without the room.</p>
            <div>
              <button ref={stay} type="button" className={styles.lozenge} onClick={() => { setAsking(false); button.current?.focus({ preventScroll: true }); }}>Stay</button>
              <a className={`${styles.lozenge} ${styles.go}`} href={PAGES_SITE} onClick={(e) => onLeave(e, PAGES_SITE)}>Go to Pages view</a>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
