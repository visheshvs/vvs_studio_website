'use client';

// The bar at the top of every page on a narrow window, as in the room: the site's name, day or
// evening, and the menu. (A wide window has the same things on the room panel: PanelSettings.tsx.)
import { useEffect, useState, useSyncExternalStore, type MouseEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { chooseLight } from '@/lib/light';
import { records } from '@/lib/musicPublished';
import { arrive } from '@/lib/nowPlaying';
import { runsRoom } from '@/lib/roomSupport';
import { PAGES_SITE, ROOM_SITE } from '@/lib/studioHotspots';
import { useLight } from '@/lib/useLight';
import { useSoundSwitch } from '@/lib/useSoundSwitch';
import { keepView, onViewChange, pagesKept } from '@/lib/useViewMode';
import LightToggle from './LightToggle';
import Logo from './Logo';
import PhoneMenu from './PhoneMenu';
import styles from './phone-menu.module.css';

type Props = {
  hash?: string;                      // the page's place in the room, for the way there
  home?: { active: boolean; onRoom?: () => void; onTop: (e: MouseEvent) => void }; // it is the Pages view itself
};

const NARROW = '(max-width: 899px)';
const onNarrow = (tell: () => void) => { const query = window.matchMedia(NARROW); query.addEventListener('change', tell); return () => query.removeEventListener('change', tell); };

export default function PhoneBar({ hash = '', home }: Props) {
  const router = useRouter();
  const { light } = useLight();
  const narrow = useSyncExternalStore(onNarrow, () => window.matchMedia(NARROW).matches, () => false);
  const [sound, onSound] = useSoundSwitch(narrow);
  const kept = useSyncExternalStore(onViewChange, pagesKept, () => false);
  const [able, setAble] = useState(true);
  useEffect(() => setAble(runsRoom()), []);
  // The first record starts on every page a visitor can arrive on. (Not in the Pages view while the
  // room is what is shown: the room does it there.)
  const seen = home?.active ?? true;
  useEffect(() => { if (seen) arrive(records); }, [seen]);
  const plain = !!home || kept;
  // Without loading the site again, so that music goes on playing.
  const toRoom = (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (home?.onRoom) home.onRoom(); else router.push(ROOM_SITE + hash);
  };
  const toPages = (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    keepView('menu'); // a section's page then goes on to its place in the Pages view (ToPages.tsx)
  };
  return (
    <div className={styles.bar} id="phone-bar">
      <Link href="/" className={styles.home} onClick={home?.onTop}><Logo />Studia Medio</Link>
      <LightToggle light={light} onLight={chooseLight} />
      <PhoneMenu
        view={plain ? 'pages' : 'room'} able={able && (!home || !!home.onRoom)} light={light} sound={sound} onSound={onSound}
        room={{ href: ROOM_SITE + hash, onClick: toRoom }} pages={plain ? undefined : { href: PAGES_SITE, onClick: toPages }}
      />
    </div>
  );
}
