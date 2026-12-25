'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import StudioRoom from '@/components/StudioRoom';
import MenuView from '@/components/MenuView';
import { HomeRoom } from '@/lib/homeRoom';
import { canRun3D, deviceFacts } from '@/lib/roomSupport';
import { hideRoomForPlainSite, useViewMode } from '@/lib/useViewMode';
import type { StudioNotes } from '@/lib/studioNotes';
import styles from './studio-room.module.css';

// The visitor's own switch for the 3D room, remembered separately from the room / plain site choice.
const SWITCH_KEY = 'studio-3d';
const remember = (value: 'on' | 'off') => { try { localStorage.setItem(SWITCH_KEY, value); } catch { /* it is only not remembered */ } };

// The published page is the 2D room. On a computer that can run it, the 3D room (`room3d`) then
// takes its place, starting from the same picture. Phones and everything else keep the 2D room and
// never ask for the 3D code.
export default function StudioHome({ notes, room3d }: { notes: StudioNotes; room3d: ReactNode }) {
  const { viewMode, setViewMode } = useViewMode();
  const [able, setAble] = useState(false);
  const [on, setOn] = useState(false);

  useEffect(() => {
    let off = false;
    try { off = localStorage.getItem(SWITCH_KEY) === 'off'; } catch { /* on */ }
    const can = canRun3D(deviceFacts());
    setAble(can);
    setOn(can && !off);
  }, []);

  const home = useMemo(() => ({
    onPlain: () => setViewMode('menu'),
    onStill: () => { remember('off'); setOn(false); },
    onFail: () => { setAble(false); setOn(false); }, // for this visit only
  }), [setViewMode]);

  return (
    // The script marks this element before React arrives, which React is told to expect.
    <div className={styles.home} suppressHydrationWarning ref={(el) => { if (el) delete el.dataset.waiting; }}>
      {/* It runs only as part of a freshly loaded page (the types keep React from warning about that). */}
      <script type={typeof window === 'undefined' ? 'text/javascript' : 'text/plain'} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: hideRoomForPlainSite }} />
      {viewMode === 'menu' ? <MenuView notes={notes} onRoom={() => setViewMode('studio')} />
        : on ? <HomeRoom.Provider value={home}><main>{room3d}</main></HomeRoom.Provider>
        : <StudioRoom onPlain={home.onPlain} on3D={able ? () => { remember('on'); setOn(true); } : undefined} />}
    </div>
  );
}
