'use client';
// A release's cover, shown from its source. When there is none, or it does not come, a name plate
// in the release's two colours stands in for it.
import { useState } from 'react';
import type { Release } from '@/lib/listeningLog';
import styles from './log.module.css';

// The two colours read from the cover; without them, two made from the release's name.
export function tones(r: Release): [string, string] {
  if (r.colors) return r.colors;
  let h = 0;
  for (const ch of r.id) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return [`hsl(${h} 42% 46%)`, `hsl(${(h + 48) % 360} 46% 32%)`];
}

export default function Cover({ release: r, eager }: { release: Release; eager?: boolean }) {
  const [failed, setFailed] = useState(false);
  const [c1, c2] = tones(r);
  return (
    <span className={styles.cover} style={{ '--c1': c1, '--c2': c2 } as React.CSSProperties}>
      {r.cover && !failed
        ? <img src={r.cover} alt="" loading={eager ? 'eager' : 'lazy'} decoding="async" draggable={false} referrerPolicy="no-referrer" onError={() => setFailed(true)} />
        : <span className={styles.plate}><b>{r.title}</b><i>{r.artist}</i></span>}
    </span>
  );
}
