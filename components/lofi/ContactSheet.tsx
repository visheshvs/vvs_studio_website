'use client';

// "Contact sheet": the room's close-up pictures printed as strips of film on photographic paper,
// with the names written under the frames. The chosen frame gets a ring of red pencil.
import Link from 'next/link';
import type { CSSProperties } from 'react';
import { closeUp, hotspots, ROOM_SITE } from '@/lib/studioHotspots';
import { goToRoom, type LofiProps } from './shared';
import styles from './contact.module.css';

// Which part of its stop's picture each frame shows: how much larger, and round which point.
// About and Projects share the computer's picture: the view from the desk, and the screen.
const crops: Record<string, [number, string]> = {
  about: [2.1, '1% 36%'], projects: [2, '93% 68%'], journal: [1.25, '50% 62%'],
  photobooks: [1.45, '50% 86%'], music: [1.2, '40% 60%'], moving: [1.4, '52% 45%'],
};

export default function ContactSheet({ onRoom }: LofiProps) {
  return (
    <main className={styles.page}>
      <header className={styles.head}>
        <h1>Studia Medio</h1>
        <p>Between ideas and form</p>
        <Link href={ROOM_SITE} className={styles.room} onClick={goToRoom(onRoom)}>Go back to the room</Link>
      </header>
      <nav aria-label="Sections">
        <ol className={styles.sheet}>
          {hotspots.map((h, i) => (
            <li key={h.id}>
              <Link href={h.href} className={styles.print}>
                <span className={styles.film}>
                  <span className={styles.edge} aria-hidden="true"><b>{i + 1}</b><b>{i + 1}A</b></span>
                  <picture className={styles.frame}>
                    <source media="(prefers-color-scheme: dark)" srcSet={closeUp(h.stop, 'evening')} />
                    <img src={closeUp(h.stop, 'day')} alt="" style={{ '--scale': crops[h.id][0], transformOrigin: crops[h.id][1] } as CSSProperties} />
                  </picture>
                  <svg className={styles.ring} viewBox="0 0 300 200" preserveAspectRatio="none" aria-hidden="true">
                    <path pathLength="1" d="M48 26C110 4 214 2 262 34c40 30 34 104-4 132-52 34-168 34-216 4C4 142 2 70 34 38 62 12 150 2 220 14" />
                  </svg>
                </span>
                <span className={styles.caption}><strong>{h.label}</strong> <em>{h.plain}</em></span>
              </Link>
            </li>
          ))}
        </ol>
      </nav>
    </main>
  );
}
