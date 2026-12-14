'use client';

import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import styles from './photobook.module.css';

const PAPER_STRIPS = 14;
const DURATION = 1100;
const BEND = 26; // degrees each end of the sheet leads or trails the middle, at most

type Props = { forward: boolean; rigid: boolean; reverse?: boolean; front: ReactNode; back: ReactNode; style: CSSProperties; onDone: () => void };

// A leaf turning over. A paper page is cut into hinged strips so that it curves:
// the part at the spine leads and the outer edge trails. A hard cover stays flat.
export default function TurningLeaf({ forward, rigid, reverse, front, back, style, onDone }: Props) {
  const STRIPS = rigid ? 1 : PAPER_STRIPS;
  const root = useRef<HTMLDivElement>(null);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    const leaf = root.current!;
    const strips = [...leaf.querySelectorAll<HTMLElement>('[data-strip]')];
    const shadow = leaf.parentElement!.querySelector<HTMLElement>('[data-shadow]');
    const sign = forward ? -1 : 1;
    let frame = 0;
    let start = 0;
    const draw = (now: number) => {
      start ||= now;
      const t = Math.min(1, (now - start) / DURATION);
      const eased = 0.5 - Math.cos(Math.PI * t) / 2;
      const turned = 180 * (reverse ? 1 - eased : eased); // reverse lays the leaf back down
      const bend = (rigid ? 0 : BEND) * Math.sin((turned * Math.PI) / 180);
      const step = (2 * bend) / Math.max(1, STRIPS - 1);
      strips.forEach((strip, i) => {
        strip.style.transform = `rotateY(${i === 0 ? sign * (turned + bend) : -sign * step}deg)`;
        // Light falls off as a strip stands upright; shading runs smoothly from one edge to the other.
        const near = Math.sin(((turned + bend - (i - 0.5) * step) * Math.PI) / 180);
        const far = Math.sin(((turned + bend - (i + 0.5) * step) * Math.PI) / 180);
        strip.style.setProperty('--near', String(Math.max(0, near) * 0.3));
        strip.style.setProperty('--far', String(Math.max(0, far) * 0.3));
      });
      if (shadow) shadow.style.opacity = String(Math.sin((turned * Math.PI) / 180));
      if (t < 1) frame = requestAnimationFrame(draw);
      else done.current();
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [forward, rigid, reverse, STRIPS]);

  // Strip 0 is at the spine; each one is hinged to the one before it.
  const strip = (i: number): ReactNode => {
    const slice = (fromSpine: boolean) => `${-(fromSpine ? i : STRIPS - 1 - i) * 100}%`;
    return (
      <div data-strip className={styles.strip} style={i === 0 ? { width: `${100 / STRIPS}%` } : undefined}>
        <div className={styles.face}>
          <div className={styles.slice} style={{ left: slice(forward), width: `${STRIPS * 100}%` }}>{front}</div>
          <div className={styles.shade} />
        </div>
        <div className={`${styles.face} ${styles.reverse}`}>
          <div className={styles.slice} style={{ left: slice(!forward), width: `${STRIPS * 100}%` }}>{back}</div>
          <div className={`${styles.shade} ${styles.shadeReverse}`} />
        </div>
        {i + 1 < STRIPS && strip(i + 1)}
      </div>
    );
  };

  return (
    <div ref={root} className={`${styles.leaf} ${forward ? styles.turnForward : styles.turnBack}`} style={style}>
      {strip(0)}
    </div>
  );
}
