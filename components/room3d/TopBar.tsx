'use client';

// The index rail down the left edge of the room: the site's name, the six places numbered as
// their keys, and the settings as words (small signs on a phone). It must not import three.js.
import { useEffect, useRef, useState, type CSSProperties, type FocusEvent, type MouseEvent, type ReactNode, type RefObject } from 'react';
import { PAGES_SITE, type Hotspot } from '@/lib/studioHotspots';
import { stopIndex } from '@/lib/roomRoute';
import type { Light } from './scene/room.js';
import LightToggle from '../LightToggle';
import Logo from '../Logo';
import { HouseIcon, MoonIcon, PageIcon, SunIcon } from './Icons';
import styles from './room3d.module.css';

type Props = {
  nav: RefObject<HTMLElement | null>;
  sections: Hotspot[];
  isHere: (section: Hotspot) => boolean;
  onName: (e: MouseEvent, section: Hotspot) => void;
  onNameFocus: (e: FocusEvent<HTMLElement>, stop: number) => void;
  live: boolean;                    // the 3D room runs: without it there is no light to change
  lights: boolean;                  // day and evening can be chosen now
  light: Light;
  onLight: (light: Light) => void;
  away: boolean;                    // not at the wide view: the way back to it shows
  onBack: () => void;
  onLeave: (e: MouseEvent, href: string) => void;
  covered: boolean;                 // something open fills the window: the bar is out of reach
  slim?: boolean;                   // the notebook is open beside the rail: the frost keeps off its pages
  children?: ReactNode;             // more round buttons, between the moon and the Pages view
};

export default function TopBar({ nav, sections, isHere, onName, onNameFocus, live, lights, light, onLight, away, onBack, onLeave, covered, slim, children }: Props) {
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
        <button type="button" id="room-home" className={styles.site} aria-label="Studia Medio: the whole room" title="The whole room" onClick={onBack}><Logo />Studia Medio</button>
        <nav ref={nav} id="room-dock" className={styles.names} aria-label="Places in the studio">
          {sections.map((s, i) => (
            <a key={s.id} href={s.href} data-section={s.id} title={live ? `${s.line} (key ${i + 1})` : s.line} aria-current={isHere(s) ? 'true' : undefined} onClick={(e) => onName(e, s)} onFocus={(e) => onNameFocus(e, stopIndex(s.stop))}><span className={styles.num} data-n={i + 1} aria-hidden="true" />{s.label}</a>
          ))}
          <i className={styles.marker} data-on={here >= 0} style={{ '--here': last } as CSSProperties} aria-hidden="true" />
        </nav>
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
        </div>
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
