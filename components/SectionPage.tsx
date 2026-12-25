// The frame of every section page: the top bar, then the page. The bar has the room's own look
// (room3d.module.css) and the one list of sections, so the two cannot come apart. `tint` is the
// section: it gives the page its colours (app/tokens.css) and marks its name in the bar.
import Link from 'next/link';
import type { ReactNode } from 'react';
import { hotspots } from '@/lib/studioHotspots';
import { HouseIcon } from './room3d/Icons';
import bar from './room3d/room3d.module.css';
import styles from './pages/pages.module.css';

type Props = {
  tint: string;         // a section's id in lib/studioHotspots.ts
  inside?: boolean;     // a page inside the section (an entry), not the section's own
  children: ReactNode;
};

export default function SectionPage({ tint, inside, children }: Props) {
  return (
    <div className={styles.page} data-tint={tint}>
      <header className={bar.siteBar}>
        <div className={bar.back}>
          <Link href="/"><HouseIcon />Back to the room</Link>
        </div>
        <div className={bar.bar}>
          <nav className={bar.names} aria-label="Sections">
            {hotspots.map((s) => (
              <Link key={s.id} href={s.href} title={s.line} aria-current={s.id !== tint ? undefined : inside ? 'true' : 'page'}>{s.label}</Link>
            ))}
          </nav>
        </div>
      </header>
      <main>{children}</main>
    </div>
  );
}
