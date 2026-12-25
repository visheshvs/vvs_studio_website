// The side panel of every page: a still of the 3D room at the section's stop (the wide picture
// when there is none), with the site's name over its top and the page's title and one line over
// its bottom. Beside the page on a wide screen, a banner above it on a narrow one.
//
// The picture lies alone in its own wrapper, marked data-room-panel with the stop's name: a live
// 3D canvas can be mounted in that wrapper, over the picture and under the shade and the words.
import type { ReactNode } from 'react';
import Link from 'next/link';
import { closeUp, hotspots, stills, type StopId } from '@/lib/studioHotspots';
import { keep } from './panelCrop';
import PanelPicture from './PanelPicture';
import PanelSettings from './PanelSettings';
import styles from './room-panel.module.css';

// `live`: the live 3D view (components/pages/LivePanel.tsx), laid over the picture. The plain view has none.
type Props = { stop?: StopId; title: string; line?: string; meta?: string; live?: ReactNode; onRoom?: () => void };

export default function RoomPanel({ stop, title, line, meta, live, onRoom }: Props) {
  const day = stop ? closeUp(stop, 'day') : stills.wide.day;
  const evening = stop ? closeUp(stop, 'evening') : stills.wide.evening;
  const section = stop && hotspots.find((s) => s.stop === stop);
  // A long title is set smaller, so it stays a few lines.
  const size = title.length > 30 ? 'small' : title.length > 22 ? 'medium' : undefined;
  return (
    <header className={styles.panel}>
      <div className={styles.picture} data-room-panel={stop ?? 'wide'}>
        <PanelPicture day={day} evening={evening} at={`${keep[stop ?? 'wide']}% 50%`} />
        {live}
      </div>
      <div className={styles.shade} aria-hidden="true" />
      <div className={styles.top}>
        <Link href="/" className={styles.name}>Studia Medio</Link>
        <PanelSettings hash={section && '#' + section.href.slice(1)} onRoom={onRoom} />
      </div>
      <div className={styles.words}>
        <h1 data-size={size}>{title}</h1>
        {line && <p>{line}</p>}
        {meta && <p className={styles.meta}>{meta}</p>}
      </div>
    </header>
  );
}
