'use client';

import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import PagesView, { type PagesSection } from '@/components/PagesView';
import { track } from '@/lib/analytics';
import { HomeRoom } from '@/lib/homeRoom';
import { eveningMedia } from '@/lib/light';
import { runsRoom } from '@/lib/roomSupport';
import { stills } from '@/lib/studioHotspots';
import { showPagesFirst, useViewMode } from '@/lib/useViewMode';
import type { StudioNotes } from '@/lib/studioNotes';
import Mark from './room3d/Mark';
import room from './room3d/room3d.module.css';
import styles from './studio-home.module.css';

const TALL = '(max-aspect-ratio: 4/5)';
// Runs in the page before React: marks the opening picture once it has arrived whole (or cannot
// come), which is when the waiting mark gives way to it (.poster in room3d.module.css).
const pictureArrives = `(function(p){var i=p.querySelector('img'),f=function(){p.dataset.in='true'};if(i.complete)f();else{i.addEventListener('load',f);i.addEventListener('error',f)}})(document.currentScript.parentElement)`;

// The home page. The published page holds a picture of the room and, out of sight, the whole plain
// view, so its words are there before any script runs. Then a device that runs the 3D room gets
// that (`room3d`), starting from the same picture; every other device, and every visitor who chose
// it, gets the Pages view.
export default function StudioHome({ notes, sections, room3d }: { notes: StudioNotes; sections: PagesSection[]; room3d: ReactNode }) {
  const { viewMode, setViewMode } = useViewMode();
  const [able, setAble] = useState<boolean | null>(null); // null until this device has been asked
  const cover = useRef<HTMLDivElement>(null);
  const [pictureIn, setPictureIn] = useState(false); // as the page's own script left it
  useLayoutEffect(() => {
    const runs = runsRoom();
    if (!runs) track('view_changed', { view: 'pages', why: 'no_3d' });
    setPictureIn(cover.current?.dataset.in === 'true');
    setAble(runs);
  }, []);

  const [stopped, setStopped] = useState(false); // the room gave up; it can be asked for again

  const home = useMemo(() => ({
    onPages: () => setViewMode('menu'),
    onFail: () => { track('view_changed', { view: 'pages', why: 'room_stopped' }); setStopped(true); },
    pictureIn,
  }), [setViewMode, pictureIn]);

  const plain = viewMode === 'menu' || stopped || able === false;
  return (
    // The script marks this element before React arrives, which React is told to expect.
    <div className={styles.home} data-plain={plain || undefined} suppressHydrationWarning>
      {/* It runs only as part of a freshly loaded page (the types keep React from warning about that). */}
      <script type={typeof window === 'undefined' ? 'text/javascript' : 'text/plain'} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: showPagesFirst }} />
      <noscript><style>{`.${styles.plain}{display:block!important}.${styles.cover}{display:none!important}.${room.poster} img{opacity:1!important}.${room.waiting}{display:none!important}`}</style></noscript>
      {!plain && able === null && (
        <div className={`${styles.cover} ${room.root}`} aria-hidden="true">
          <div ref={cover} className={room.poster} suppressHydrationWarning>
            <picture>
              <source data-evening={TALL} suppressHydrationWarning media={eveningMedia(null, TALL)} srcSet={stills.tall.evening} />
              <source media={TALL} srcSet={stills.tall.day} />
              <source data-evening="" suppressHydrationWarning media={eveningMedia(null)} srcSet={stills.wide.evening} />
              {/* (Asked for ahead of the scripts: it is the first thing to see.) */}
              <img src={stills.wide.day} alt="" fetchPriority="high" />
            </picture>
            <Mark size={46} busy className={room.waiting} />
            <script type={typeof window === 'undefined' ? 'text/javascript' : 'text/plain'} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: pictureArrives }} />
          </div>
          <div className={room.title} data-on="true"><p>Studia Medio</p><p>Between ideas and form</p></div>
        </div>
      )}
      {(plain || able === null) && <div className={styles.plain}><PagesView active={plain} notes={notes} sections={sections} onRoom={able === false ? undefined : () => { setStopped(false); setViewMode('studio'); }} /></div>}
      {!plain && able && <HomeRoom.Provider value={home}><main>{room3d}</main></HomeRoom.Provider>}
    </div>
  );
}
