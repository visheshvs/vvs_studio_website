'use client';
// One DJ set's own player on the DJ Sets page. It is turned down as far as the record was measured
// to be louder than the rest, and where the set has a tracklist, a line jumps to its place.
import { useEffect, useRef, useState } from 'react';
import { lineAt, volumeFor, type Playable } from '@/lib/musicTracks';
import Tracklist from './Tracklist';

export default function SetPlayer({ track }: { track: Playable }) {
  const player = useRef<HTMLAudioElement>(null), [line, setLine] = useState(-1);
  useEffect(() => { if (player.current) player.current.volume = volumeFor(track.down); }, [track.down]);
  // Nothing of the recording is fetched before it is played, so a jump may have to wait until the
  // player knows how long the recording is.
  const from = (second: number) => {
    const it = player.current;
    if (!it) return;
    const jump = () => { it.currentTime = second; };
    if (it.readyState > 0) jump(); else it.addEventListener('loadedmetadata', jump, { once: true });
    it.play().catch(() => {});
  };
  return (
    <>
      <audio ref={player} controls controlsList="nodownload" preload="none" src={track.src} aria-label={track.title}
        onTimeUpdate={(e) => setLine(lineAt(track.tracklist, e.currentTarget.currentTime))} />
      {track.tracklist?.length ? <Tracklist lines={track.tracklist} playing={line} onChoose={from} /> : null}
    </>
  );
}
