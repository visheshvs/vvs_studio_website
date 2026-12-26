'use client';
// The record on the turntable: its artwork, its name, where it comes from, and the player. Under it
// everything else that can be put on.
import { useEffect } from 'react';
import { FIRST_RECORD, linkWords, type Playable } from '@/lib/musicTracks';
import { pause, play, seek, useNowPlaying } from '@/lib/nowPlaying';
import styles from './now-playing.module.css';

const clock = (s: number) => {
  const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, rest = String(Math.floor(s % 60)).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${rest}` : `${m}:${rest}`;
};

function Time() {
  const at = useNowPlaying((s) => s.at), length = useNowPlaying((s) => s.length);
  return (
    <div className={styles.time}>
      <input type="range" min={0} max={Math.max(1, Math.floor(length))} step={1} value={Math.min(at, length)} disabled={!length} aria-label="Place in the recording" aria-valuetext={`${clock(at)} of ${clock(length)}`} onChange={(e) => seek(Number(e.target.value))} />
      <span>{length ? `${clock(at)} / ${clock(length)}` : clock(0)}</span>
    </div>
  );
}

// `stays`: the music goes on when this is put away (in the room). On its own page it stops.
export default function NowPlaying({ tracks, stays }: { tracks: Playable[]; stays?: boolean }) {
  const loaded = useNowPlaying((s) => s.track), playing = useNowPlaying((s) => s.playing), failed = useNowPlaying((s) => s.failed);
  useEffect(() => (stays ? undefined : pause), [stays]);
  const track = tracks.find((t) => t.file === loaded?.file) ?? tracks[0];
  const { title, artist, note, link } = track ?? FIRST_RECORD, art = track?.artSrc, album = track?.album;
  return (
    <div className={styles.now}>
      <div className={styles.record}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {art ? <img className={styles.art} src={art} alt={`Artwork: ${album || title}`} /> : (
          <svg className={styles.art} viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="38" /><circle cx="50" cy="50" r="29" /><circle cx="50" cy="50" r="13" /><circle cx="50" cy="50" r="1.2" /></svg>
        )}
        <div className={styles.about}>
          <h2>{title}</h2>
          {artist && <p className={styles.artist}>{artist}</p>}
          {album && album !== title && <p>{album}</p>}
          {note && <p>{note}</p>}
          {link && <p><a href={link} target="_blank" rel="noopener noreferrer">{linkWords(link)}</a></p>}
          {track && <>
            <button type="button" className={styles.play} onClick={() => (playing ? pause() : play(track, tracks))}>{playing ? 'Pause' : 'Play'}</button>
            <Time />
          </>}
          <p role="status">{failed ? 'This recording could not be loaded. Press Play to try again.' : ''}</p>
        </div>
      </div>
      {tracks.length > 1 && <section className={styles.others} aria-label="Put on something else">
        <h3>Put on something else</h3>
        <ol>
          {tracks.map((t) => (
            <li key={t.file}>
              <button type="button" aria-current={t === track || undefined} onClick={() => play(t, tracks)}>
                <span>{t.title}</span><small>{[t.artist, t.set && 'DJ set'].filter(Boolean).join(', ')}</small>
              </button>
            </li>
          ))}
        </ol>
      </section>}
    </div>
  );
}
