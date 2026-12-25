'use client';
// The plain site: the home page without the room, for people who chose it (see lib/useViewMode.ts).
// The room panel with the wide picture, then the six sections as a numbered index, each with its
// line and its newest things, and the way back to the room.
import Link from 'next/link';
import SectionNames from '@/components/pages/SectionNames';
import RoomPanel from '@/components/pages/RoomPanel';
import styles from '@/components/pages/pages.module.css';
import { hotspots, ROOM_SITE } from '@/lib/studioHotspots';
import type { StudioNotes } from '@/lib/studioNotes';

export default function MenuView({ notes, onRoom }: { notes: StudioNotes; onRoom: () => void }) {
  // The link itself (ROOM_SITE) works without the page's code; with it, nothing is loaded again.
  const toRoom = (e: React.MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    onRoom();
  };
  return (
    <div className={styles.page}>
      <RoomPanel title="Between ideas and form" line="The studio of Vishesh Vikram Singh: construction technology, photographs, music and writing." />
      <div className={styles.main}>
        <SectionNames />
        <main className={styles.index}>
          <ol>
            {hotspots.map((h, i) => {
              const items = notes[h.id]?.length ? notes[h.id] : h.items;
              return (
                <li key={h.id}>
                  <Link href={h.href}>
                    <span className={styles.n} aria-hidden="true">{i + 1}</span>
                    <span className={styles.label}>{h.label}</span>
                    <span className={styles.line}>{h.line}</span>
                    <span className={styles.latest}>{items.join(', ')}</span>
                  </Link>
                </li>
              );
            })}
          </ol>
          <Link href={ROOM_SITE} className={`${styles.link} ${styles.room}`} onClick={toRoom}>Go back to the room</Link>
        </main>
      </div>
    </div>
  );
}
