'use client';

import StudioRoom from '@/components/StudioRoom';
import MenuView from '@/components/MenuView';
import { hideRoomForPlainSite, useViewMode } from '@/lib/useViewMode';
import type { StudioNotes } from '@/lib/studioNotes';
import styles from './studio-room.module.css';

export default function StudioHome({ notes }: { notes: StudioNotes }) {
  const { viewMode, setViewMode } = useViewMode();

  return (
    // The script marks this element before React arrives, which React is told to expect.
    <div className={styles.home} suppressHydrationWarning ref={(el) => { if (el) delete el.dataset.waiting; }}>
      {/* It runs only as part of a freshly loaded page (the types keep React from warning about that). */}
      <script type={typeof window === 'undefined' ? 'text/javascript' : 'text/plain'} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: hideRoomForPlainSite }} />
      {viewMode === 'studio' ? <StudioRoom onPlain={() => setViewMode('menu')} /> : <MenuView notes={notes} onRoom={() => setViewMode('studio')} />}
    </div>
  );
}
