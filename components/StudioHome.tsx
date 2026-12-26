'use client';

import { useLayoutEffect, useMemo, useState, type ReactNode } from 'react';
import PagesView, { type PagesSection } from '@/components/PagesView';
import { HomeRoom } from '@/lib/homeRoom';
import { eveningMedia } from '@/lib/light';
import { runsRoom } from '@/lib/roomSupport';
import { stills } from '@/lib/studioHotspots';
import { showPagesFirst, useViewMode } from '@/lib/useViewMode';
import type { StudioNotes } from '@/lib/studioNotes';
import room from './room3d/room3d.module.css';
import styles from './studio-home.module.css';

const TALL = '(max-aspect-ratio: 4/5)';

// The home page. The published page holds a picture of the room and, out of sight, the whole plain
// view, so its words are there before any script runs. Then a device that runs the 3D room gets
// that (`room3d`), starting from the same picture; every other device, and every visitor who chose
// it, gets the Pages view.
export default function StudioHome({ notes, sections, room3d }: { notes: StudioNotes; sections: PagesSection[]; room3d: ReactNode }) {
  const { viewMode, setViewMode } = useViewMode();
  const [able, setAble] = useState<boolean | null>(null); // null until this device has been asked
  useLayoutEffect(() => setAble(runsRoom()), []);

  const [stopped, setStopped] = useState(false); // the room gave up; it can be asked for again

  const home = useMemo(() => ({
    onPages: () => setViewMode('menu'),
    onFail: () => setStopped(true),
  }), [setViewMode]);

  const plain = viewMode === 'menu' || stopped || able === false;
  return (
    // The script marks this element before React arrives, which React is told to expect.
    <div className={styles.home} data-plain={plain || undefined} suppressHydrationWarning>
      {/* It runs only as part of a freshly loaded page (the types keep React from warning about that). */}
      <script type={typeof window === 'undefined' ? 'text/javascript' : 'text/plain'} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: showPagesFirst }} />
      <noscript><style>{`.${styles.plain}{display:block!important}.${styles.cover}{display:none!important}`}</style></noscript>
      {!plain && able === null && (
        <div className={`${styles.cover} ${room.root}`} aria-hidden="true">
          <picture className={room.poster}>
            <source data-evening={TALL} suppressHydrationWarning media={eveningMedia(null, TALL)} srcSet={stills.tall.evening} />
            <source media={TALL} srcSet={stills.tall.day} />
            <source data-evening="" suppressHydrationWarning media={eveningMedia(null)} srcSet={stills.wide.evening} />
            <img src={stills.wide.day} alt="" />
          </picture>
          <div className={room.title} data-on="true"><p>Studia Medio</p><p>Between ideas and form</p></div>
        </div>
      )}
      {(plain || able === null) && <div className={styles.plain}><PagesView active={plain} notes={notes} sections={sections} onRoom={able === false ? undefined : () => { setStopped(false); setViewMode('studio'); }} /></div>}
      {!plain && able && <HomeRoom.Provider value={home}><main>{room3d}</main></HomeRoom.Provider>}
    </div>
  );
}
