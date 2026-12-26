'use client';

// The two settings at the top of every page's room panel, in the same words as the room's rail:
// which view of the site, and which light. The one in use is bolder. Under them, the record that
// is on the player, so music started in the room or on another page can be paused from any page.
import { useEffect, useState, useSyncExternalStore, type MouseEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import LightToggle from '@/components/LightToggle';
import { chooseLight } from '@/lib/light';
import { toggle, useNowPlaying } from '@/lib/nowPlaying';
import { useLight } from '@/lib/useLight';
import { runsRoom } from '@/lib/roomSupport';
import { ROOM_SITE } from '@/lib/studioHotspots';
import { keepView, onViewChange, pagesKept } from '@/lib/useViewMode';
import styles from './room-panel.module.css';

type Props = {
  hash?: string;          // the section's place in the room, for the way there
  onRoom?: () => void;    // on the home page: change over without loading anything again
  pagesOnly?: boolean;    // this device has no room to go to
};

export default function PanelSettings({ hash = '', onRoom, pagesOnly }: Props) {
  const { light } = useLight();
  const kept = useSyncExternalStore(onViewChange, pagesKept, () => false);
  const [able, setAble] = useState(true);
  useEffect(() => setAble(runsRoom()), []);
  const plain = !!onRoom || kept;
  const router = useRouter();
  const track = useNowPlaying((s) => s.track), playing = useNowPlaying((s) => s.playing);
  // Without loading the site again, so that music goes on playing.
  const toRoom = (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (onRoom) onRoom(); else router.push(ROOM_SITE + hash);
  };
  return (
    <div className={styles.settings}>
      {able && !pagesOnly && <div role="group" aria-label="View">
        {/* Always a way into the room: from the Pages view it also changes the view back. */}
        <a href={ROOM_SITE + hash} aria-current={plain ? undefined : 'true'} onClick={toRoom}>Room view</a>
        <span aria-hidden="true">/</span>
        <button type="button" aria-pressed={plain} onClick={() => { if (!plain) keepView('menu'); }}>Pages view</button>
      </div>}
      <LightToggle light={light} onLight={chooseLight} />
      <div className={styles.lightWords} role="group" aria-label="Light">
        <button type="button" aria-pressed={light === 'day'} onClick={() => chooseLight('day')}>Day</button>
        <span aria-hidden="true">/</span>
        <button type="button" aria-pressed={light === 'evening'} onClick={() => chooseLight('evening')}>Evening</button>
      </div>
      {track && <div className={styles.player} role="group" aria-label="Music">
        <button type="button" onClick={toggle}>{playing ? 'Pause' : 'Play'}</button>
        <Link href="/music/now-playing" title="Now Playing">{track.title}</Link>
      </div>}
    </div>
  );
}
