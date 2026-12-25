'use client';
// The plain view: the home page without the room, for people who chose it (see lib/useViewMode.ts).
// The room panel with the wide picture, then the six sections as a numbered index, each with its
// line and its newest things. The way back to the room is in the panel (PanelSettings.tsx).
import Link from 'next/link';
import SectionNames from '@/components/pages/SectionNames';
import RoomPanel from '@/components/pages/RoomPanel';
import styles from '@/components/pages/pages.module.css';
import { hotspots } from '@/lib/studioHotspots';
import type { StudioNotes } from '@/lib/studioNotes';

export default function MenuView({ notes, onRoom }: { notes: StudioNotes; onRoom: () => void }) {
  return (
    <div className={styles.page}>
      <RoomPanel title="Between ideas and form" line="The studio of Vishesh Vikram Singh: construction technology, photographs, music and writing." onRoom={onRoom} />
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
        </main>
      </div>
    </div>
  );
}
