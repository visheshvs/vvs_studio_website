'use client';
// The Bin on the studio computer: crumpled sheets, one for each abandoned idea (lib/binIdeas.ts).
// Choosing one smooths it out to be read; it goes back in the bin the way it came.
import { useEffect, useRef, useState } from 'react';
import { binIdeas } from '@/lib/binIdeas';
import styles from './desk.module.css';

export default function Bin() {
  const [read, setRead] = useState<number | null>(null);
  const [last, setLast] = useState<number | null>(null); // where the keyboard goes back to
  const root = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    root.current?.querySelector<HTMLElement>(read === null ? `[data-idea="${last}"]` : 'h3')?.focus({ preventScroll: true });
  }, [read, last]);
  const idea = read === null ? null : binIdeas[read];
  return (
    <div ref={root} className={styles.binBody}>
      {idea ? (
        <article key={read} className={styles.sheet}>
          <h3 tabIndex={-1}>{idea.title}</h3>
          {idea.lines.map((line) => <p key={line}>{line}</p>)}
          <button type="button" onClick={() => { setLast(read); setRead(null); }}>Crumple it up again</button>
        </article>
      ) : (
        <>
          <p>Ideas that did not make it. Open one.</p>
          <ul>{binIdeas.map((it, i) => <li key={it.title}><button type="button" data-idea={i} onClick={() => setRead(i)}>{it.title}</button></li>)}</ul>
        </>
      )}
    </div>
  );
}
