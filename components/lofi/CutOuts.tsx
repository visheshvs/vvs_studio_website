'use client';

// "Paper cut-outs": the room's objects cut from coloured paper and stood on one table. Each is a
// link; the computer holds two. The shapes are cut a little crooked on purpose.
import Link from 'next/link';
import { hotspots, ROOM_SITE, type Hotspot } from '@/lib/studioHotspots';
import { goToRoom, jost, type LofiProps } from './shared';
import styles from './cutouts.module.css';

const section = (id: string) => hotspots.find((h) => h.id === id)!;
const Words = ({ h }: { h: Hotspot }) => <span className={styles.words}><strong>{h.label}</strong> <em>{h.plain}</em></span>;
const TITLE = 'Studia Medio';

export default function CutOuts({ onRoom }: LofiProps) {
  return (
    <main className={`${styles.page} ${jost.variable}`}>
      <header className={styles.head}>
        {/* cut out letter by letter; a screen reader is given the whole name */}
        <h1 aria-label={TITLE}>
          {TITLE.split(' ').map((word) => <span key={word} className={styles.word} aria-hidden="true">{[...word].map((letter, i) => <span key={i}>{letter}</span>)}</span>)}
        </h1>
        <p>Between ideas and form</p>
      </header>

      {/* the paper lantern and the prints on the wall */}
      <svg className={styles.lantern} viewBox="0 -600 200 1020" aria-hidden="true">
        <path className={styles.dark} d="M98-600h4v832h-4z" />
        <path className={styles.lamp} d="M101 226c52-3 91 38 94 88 2 54-40 97-93 99-56 1-98-41-98-95 0-51 42-90 97-92z" />
        <path className={styles.ribs} d="M14 282q86 16 174-3M6 318q94 14 190-3M12 354q88 14 178-4M36 388q66 10 132-2M34 252q68 12 130-2" />
      </svg>

      <nav className={styles.scene} aria-label="Sections">
        <div className={`${styles.object} ${styles.computer}`}>
          <svg viewBox="0 0 400 330" aria-hidden="true">
            <path className={styles.steel} d="M168 236l66-3 9 74-85 4z" />
            <path className={styles.steel} d="M112 304l176-5 6 25-187 4z" />
            <path className={styles.dark} d="M4 9L394 3l4 243L8 252z" />
            <path className={styles.sky} d="M18 23L381 17l3 215L21 238z" />
            <path className={styles.peach} d="M19 128c70-46 130 18 196-14s110-42 168-18l1 136L21 238z" />
            <path className={styles.brick} d="M20 176c64-30 128 26 198-2s108-24 165-12l1 70L21 238z" />
          </svg>
          <Link href={section('about').href} className={`${styles.note} ${styles.about}`}><Words h={section('about')} /></Link>
          <Link href={section('projects').href} className={`${styles.note} ${styles.projects}`}><Words h={section('projects')} /></Link>
        </div>

        <Link href={section('journal').href} className={`${styles.object} ${styles.journal}`}>
          <svg viewBox="0 0 280 230" aria-hidden="true">
            <path className={styles.navy} d="M3 16L276 5l2 208L8 224z" />
            <path className={styles.page1} d="M13 21L139 14l3 194L18 214z" />
            <path className={styles.page2} d="M141 14L267 11l2 191-127 6z" />
            <path className={styles.lines} d="M30 58l92-3M31 84l92-3M32 110l70-2M33 136l90-3M34 162l58-2" />
            <path className={styles.brick} d="M137 8l10-1 4 196 9 27-12-7-8 8z" />
          </svg>
          <Words h={section('journal')} />
        </Link>

        <Link href={section('photobooks').href} className={`${styles.object} ${styles.books}`}>
          <svg viewBox="0 0 280 250" aria-hidden="true">
            <path className={styles.mustard} d="M48 6l176-4 3 42-177 6z" />
            <path className={styles.forest} d="M20 50l232-6 2 78-231 5z" />
            <path className={styles.page1} d="M36 126l220-5 1 34-219 5z" />
            <path className={styles.brick} d="M8 158l250-5 3 52-251 4z" />
            <path className={styles.navy} d="M22 208l246-4 2 42-246 3z" />
            <path className={styles.stripes} d="M66 10l2 35M206 6l2 35M32 162l2 43M238 158l2 43" />
          </svg>
          <Words h={section('photobooks')} />
        </Link>

        <Link href={section('music').href} className={`${styles.object} ${styles.music}`}>
          <svg viewBox="0 0 300 330" aria-hidden="true">
            <path className={styles.wood} d="M4 8L294 3l4 318L9 327z" />
            <g className={styles.record}>
              <path className={styles.dark} d="M124 20c58-3 102 40 104 96s-43 104-101 105S22 178 21 121 66 22 124 20z" />
              <path className={styles.grooves} d="M124 44a77 77 0 1 0 .1 0M124 62a59 59 0 1 0 .1 0" />
              <path className={styles.mustard} d="M124 85c21-1 36 14 37 35s-15 37-36 37-38-15-38-36 15-35 37-36z" />
              <path className={styles.brick} d="M124 85c21-1 36 14 37 35l-74 2c0-21 15-36 37-37z" />
            </g>
            <circle className={styles.page1} cx="124" cy="121" r="5" />
            <path className={styles.steel} d="M249 26l22-1 2 26-10 2-14 94-34 32-9-9 30-29 13-89z" />
            <path className={styles.page1} d="M18 236l262-5 2 78-262 5z" />
          </svg>
          <Words h={section('music')} />
        </Link>

        <Link href={section('moving').href} className={`${styles.object} ${styles.moving}`}>
          <svg viewBox="0 0 300 470" aria-hidden="true">
            <path className={styles.beam} d="M8 200l284-6L168 384l-34 1z" />
            <path className={styles.slate} d="M4 8L294 2l3 194L8 203z" />
            <path className={styles.peach} d="M108 84c0-24 18-44 42-45s43 18 44 42z" />
            <path className={styles.page1} d="M66 86l170-5v6L66 92z" />
            <path className={styles.dark} d="M128 372l46-2 2 26-46 2z" />
            <path className={styles.page1} d="M52 392l194-6 5 70-197 6z" />
            <path className={styles.dark} d="M176 408l54-2 1 8-54 2zM177 424l54-2 1 8-54 2z" />
            <path className={styles.brick} d="M74 412l22-1 1 22-22 1z" />
          </svg>
          <Words h={section('moving')} />
        </Link>
      </nav>

      <div className={styles.table}>
        <Link href={ROOM_SITE} className={styles.room} onClick={goToRoom(onRoom)}>Go back to the room</Link>
      </div>
    </main>
  );
}
