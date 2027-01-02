'use client';

import { useEffect, useRef, useState } from 'react';
import type { Track } from '@/lib/photobook/model';
import { pauseEverywhere } from '@/lib/nowPlaying';
import { SERVICES, smallPlayer } from '@/lib/photobook/track';
import styles from './photobook.module.css';

// The music suggested with a book. Nothing is asked of the other site until the reader wants it. Hiding the
// player keeps it playing; the studio's own record stops for it.
export default function Listen({ track }: { track: Track }) {
  const [state, setState] = useState<'off' | 'open' | 'hidden'>('off');
  const { name, height } = SERVICES[track.service];
  const frame = useRef<HTMLIFrameElement>(null);
  // The studio's music may have been put on again since. A click into the player is what this page gets to know of it.
  useEffect(() => {
    const left = () => { if (frame.current && document.activeElement === frame.current) pauseEverywhere(); };
    window.addEventListener('blur', left);
    return () => window.removeEventListener('blur', left);
  }, []);
  return (
    <aside className={styles.listen} aria-label="Suggested music">
      {state !== 'open' && <p>Suggested music: <a href={track.link} target="_blank" rel="noreferrer">{track.title}</a></p>}
      {state !== 'off' && (
        <iframe ref={frame} className={styles.player} data-hidden={state === 'hidden' || undefined} inert={state === 'hidden'} src={smallPlayer(track)} title={`${track.title} on ${name}`} height={height} allow="autoplay; encrypted-media" />
      )}
      <button
        onClick={() => {
          if (state === 'off') pauseEverywhere();
          setState(state === 'open' ? 'hidden' : 'open');
        }}
      >
        {state === 'off' ? 'Listen while you read' : state === 'open' ? 'Hide' : 'Show the player'}
      </button>
    </aside>
  );
}
