import Link from 'next/link';
import { hotspots } from '@/lib/studioHotspots';
import styles from './pages.module.css';

// The names of the sections, the one you are in marked.
export default function SectionNames({ tint, inside }: { tint?: string; inside?: boolean }) {
  return (
    <nav className={styles.names} aria-label="Sections">
      {hotspots.map((s) => (
        <Link key={s.id} href={s.href} aria-current={s.id !== tint ? undefined : inside ? 'true' : 'page'}>{s.label}</Link>
      ))}
    </nav>
  );
}
