// A rating whose digits stand on small drums, as on an old counter: a drum turns the short way round to
// its next digit, and every digit keeps its place. A release without a rating shows NR there instead.
import { useState } from 'react';
import { ratingOf } from '@/lib/listeningLog';
import styles from './log.module.css';

const FACES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

function Drum({ digit, blank }: { digit: number; blank?: boolean }) {
  const [turn, setTurn] = useState(digit); // counts on past 9 and below 0, so 9 to 0 is one step
  const ahead = (((digit - turn) % 10) + 10) % 10;
  if (ahead) setTurn(turn + (ahead > 5 ? ahead - 10 : ahead));
  return (
    <span className={styles.slot} data-blank={blank || undefined}>
      <span className={styles.drum} style={{ transform: `rotateX(${turn * -36}deg)` }}>
        {FACES.map((n) => <i key={n} style={{ transform: `rotateX(${n * 36}deg) translateZ(var(--r))` }}>{n}</i>)}
      </span>
    </span>
  );
}

export default function Rolling({ rating }: { rating: number | null }) {
  const [last, setLast] = useState(rating ?? 0); // what the drums hold while NR is showing
  if (rating !== null && rating !== last) setLast(rating);
  const tenths = Math.round((rating ?? last) * 10);
  return (
    <span className={styles.rolling} data-none={rating === null || undefined} aria-hidden="true">
      <span className={styles.drums}>
        <Drum digit={Math.floor(tenths / 100)} blank={tenths < 100} /><Drum digit={Math.floor(tenths / 10) % 10} /><b>.</b><Drum digit={tenths % 10} />
      </span>
      <span className={styles.unrated}>{ratingOf({ rating: null })}</span>
    </span>
  );
}
