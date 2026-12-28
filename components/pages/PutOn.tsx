'use client';
// The button under a DJ set that puts the recording itself on the studio's record player. It then
// plays on wherever the visitor goes, as anything on Now Playing does.
import Link from 'next/link';
import type { Playable } from '@/lib/musicTracks';
import { pause, play, useNowPlaying } from '@/lib/nowPlaying';
import styles from './pages.module.css';

// SoundCloud's players sit in frames of their own, so they are asked to stop by message.
const stopEmbeds = () => document.querySelectorAll<HTMLIFrameElement>('iframe[src^="https://w.soundcloud.com"]').forEach((frame) => frame.contentWindow?.postMessage(JSON.stringify({ method: 'pause' }), 'https://w.soundcloud.com'));

export default function PutOn({ track, tracks }: { track: Playable; tracks: Playable[] }) {
  const on = useNowPlaying((s) => s.track?.file === track.file), playing = useNowPlaying((s) => s.playing) && on;
  return (
    <p className={styles.putOn} data-player>
      <button type="button" onClick={() => { if (playing) return pause(); stopEmbeds(); play(track, tracks); }}>{playing ? 'Pause the turntable' : 'Put this on the turntable'}</button>
      {playing && <Link href="/music/now-playing">Now Playing</Link>}
    </p>
  );
}
