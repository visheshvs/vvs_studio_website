'use client';
// What is played when in a DJ set, under its player (Now Playing and the DJ Sets page). It stays
// folded away until asked for. Each line is a button that jumps to its place in the recording,
// and the line that is playing is marked.
import { clock, type Line } from '@/lib/musicTracks';
import styles from './tracklist.module.css';

export default function Tracklist({ lines, playing, onChoose }: { lines: Line[]; playing: number; onChoose: (second: number) => void }) {
  const now = lines[playing];
  return (
    <details className={styles.tracklist} data-player>
      <summary>Tracklist, {lines.length} {lines.length === 1 ? 'track' : 'tracks'}{now && <span>Playing: {now.artist ? `${now.artist} - ` : ''}{now.title}</span>}</summary>
      <ol>
        {lines.map((l, i) => (
          <li key={l.at}>
            <button type="button" aria-current={i === playing || undefined} aria-label={`Play from ${clock(l.at)}: ${l.artist ? l.artist + ', ' : ''}${l.title}`} onClick={() => onChoose(l.at)}>
              <small>{clock(l.at)}</small>
              <span>{l.title}{l.artist && <i>{l.artist}</i>}</span>
            </button>
          </li>
        ))}
      </ol>
    </details>
  );
}
