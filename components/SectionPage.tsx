// The frame of every page: the room panel with the page's title, then the names of the seven
// sections over a rule, then the page. One list of sections (lib/studioHotspots.ts) names them
// here, in the 3D room's bar and on the Pages view, so they cannot come apart.
import type { ReactNode } from 'react';
import { hotspots, type StopId } from '@/lib/studioHotspots';
import PhoneBar from './PhoneBar';
import RoomPanel from './pages/RoomPanel';
import SectionNames from './pages/SectionNames';
import LivePanel from './pages/LivePanel';
import ToPages from './pages/ToPages';
import styles from './pages/pages.module.css';

type Props = {
  tint?: string;        // a section's id in lib/studioHotspots.ts; none for a page outside the seven
  inside?: boolean;     // a page inside the section (an entry), not the section's own
  title: string;        // the page's one h1, set on the room panel
  line?: string;        // a line under it
  meta?: string;        // a smaller line under that
  stop?: StopId;        // the panel's picture, when it is not the section's own stop
  children: ReactNode;
};

export default function SectionPage({ tint, inside, title, line, meta, stop, children }: Props) {
  const section = hotspots.find((s) => s.id === tint), at = stop ?? section?.stop;
  // Its place in the room. About and Projects are windows on the computer, and come back open.
  const hash = section ? '#' + section.href.slice(1) + (section.stop === 'computer' ? '/open' : '') : '';
  return (
    <div className={styles.page}>
      <PhoneBar hash={hash} />
      <RoomPanel stop={at} title={title} line={line} meta={meta} hash={hash} live={<LivePanel stop={at} hash={hash} />} />
      {section && !inside && <ToPages place={section.href.slice(1)} />}
      <div className={styles.main}>
        <SectionNames tint={tint} inside={inside} />
        <main>{children}</main>
      </div>
    </div>
  );
}
