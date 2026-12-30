'use client';
// The Pages view's settings: which view, which light, and the record on the player. In the bar on a
// wide window; on a narrow one at the foot of the opened list of sections, with the sound switch.
import { useEffect, type MouseEvent } from 'react';
import Link from 'next/link';
import { chooseLight } from '@/lib/light';
import { records } from '@/lib/musicPublished';
import { arrive, toggle, useNowPlaying } from '@/lib/nowPlaying';
import { ROOM_SITE } from '@/lib/studioHotspots';
import { useLight } from '@/lib/useLight';
import { useSoundSwitch } from '@/lib/useSoundSwitch';
import { plainClick, useWide } from './screen';
import styles from '@/components/pages-view.module.css';

type Props = { active: boolean; hash: string; onRoom?: () => void };

export default function Options({ active, hash, onRoom }: Props) {
  const { light } = useLight(), wide = useWide();
  const [sound, onSound] = useSoundSwitch(active && !wide);
  const track = useNowPlaying((s) => s.track), playing = useNowPlaying((s) => s.playing);
  // The first record starts for a visitor who arrives here. (While the room is what shows, it does that.)
  useEffect(() => { if (active) arrive(records); }, [active]);
  const toRoom = (e: MouseEvent) => { if (plainClick(e)) { e.preventDefault(); onRoom?.(); } };
  return (
    <div className={styles.opts}>
      {onRoom && <div role="group" aria-label="View"><a href={ROOM_SITE + hash} onClick={toRoom}>Room view</a><i>/</i><b aria-current="true">Pages view</b></div>}
      <div role="group" aria-label="Light">
        <button type="button" aria-pressed={light === 'day'} onClick={() => chooseLight('day')}>Day</button><i>/</i><button type="button" aria-pressed={light === 'evening'} onClick={() => chooseLight('evening')}>Evening</button>
      </div>
      <button type="button" className={styles.sound} role="switch" aria-checked={sound} onClick={onSound}>Sound {sound ? 'on' : 'off'}</button>
      {track && (
        <div className={styles.play} data-player role="group" aria-label="Music" data-playing={playing || undefined}>
          {track.artSrc && <img src={track.artSrc} alt="" width={22} height={22} loading="lazy" />}
          <button type="button" onClick={toggle}>{playing ? 'Pause' : 'Play'}</button>
          <Link href="/music/now-playing" title="Now Playing">{track.title}</Link>
        </div>
      )}
    </div>
  );
}

// On a narrow window the record can also be stopped without opening anything.
export function Disc() {
  const track = useNowPlaying((s) => s.track), playing = useNowPlaying((s) => s.playing);
  return track && <button type="button" className={styles.disc} data-player data-playing={playing || undefined} aria-label={`${playing ? 'Pause' : 'Play'} ${track.title}`} onClick={toggle}>{track.artSrc && <img src={track.artSrc} alt="" loading="lazy" />}<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d={playing ? 'M4 3h3v10H4zM9 3h3v10H9z' : 'M5 3v10l8-5z'} /></svg></button>;
}
