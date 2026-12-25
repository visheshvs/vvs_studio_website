'use client';

// "Printed programme": a cover of flat colour shapes taken from the room, and the six sections
// listed as a concert programme lists its pieces, each with its newest things.
import Link from 'next/link';
import { hotspots, ROOM_SITE } from '@/lib/studioHotspots';
import { goToRoom, jost, type LofiProps } from './shared';
import styles from './programme.module.css';

// The room in flat ink: the paper lantern, the prints on the wall, the sofa, the record and the rug.
function Cover() {
  return (
    <svg className={styles.art} viewBox="0 0 640 620" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <path className={styles.slate} d="M0 70h196v166H0z" />
      <path className={styles.peach} d="M36 160a46 46 0 0 1 92 0z" />
      <path className={styles.paper} d="M16 160h132v7H16z" />
      <path className={styles.brick} d="M0 372h268v96H0z" />
      <path className={styles.navy} d="M268 372h180v96H268z" />
      <path className={styles.mustard} d="M448 372h192v96H448zM0 468h400v62H0z" />
      <path className={styles.brick} d="M400 468h240v62H400zM0 530h176v90H0z" />
      <path className={styles.navy} d="M176 530h232v90H176z" />
      <path className={styles.mustard} d="M408 530h232v90H408z" />
      <path className={styles.sofa} d="M0 206h196a34 34 0 0 1 34 34v74h122a34 34 0 0 1 34 34v82a16 16 0 0 1-16 16H0z" />
      <rect className={styles.brick} x="122" y="196" width="88" height="112" rx="25" transform="rotate(-11 166 252)" />
      <circle className={styles.ink} cx="520" cy="392" r="106" />
      <circle className={styles.mustard} cx="520" cy="392" r="37" />
      <circle className={styles.ink} cx="520" cy="392" r="5" />
      <circle className={styles.lantern} cx="352" cy="176" r="88" />
    </svg>
  );
}

export default function Programme({ notes, onRoom }: LofiProps) {
  return (
    <main className={`${styles.page} ${jost.variable}`}>
      <header className={styles.cover}>
        <h1>Studia Medio</h1>
        <p>Between ideas and form</p>
        <Cover />
      </header>
      <div className={styles.inside}>
        <nav aria-label="Sections">
          <ol className={styles.list}>
            {hotspots.map((h, i) => {
              const items = notes[h.id]?.length ? notes[h.id] : h.items;
              return (
                <li key={h.id}>
                  <Link href={h.href} className={styles.piece} data-section={h.id}>
                    <span className={styles.number} aria-hidden="true">{i + 1}</span>
                    <span className={styles.name}><strong>{h.label}</strong> <em>{h.plain}</em></span>
                    <span className={styles.items}>{items.map((item) => <span key={item}>{item}</span>)}</span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </nav>
        <Link href={ROOM_SITE} className={styles.room} onClick={goToRoom(onRoom)}>Go back to the room</Link>
      </div>
    </main>
  );
}
