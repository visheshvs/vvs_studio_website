// One music post as a row on the Music page: its sleeve, its words, its links out.
import Link from 'next/link';
import type { MusicPostMetadata } from '@/types/music';
import { Sleeve } from './Motif';
import styles from './pages/pages.module.css';

export default function MusicCard({ entry }: { entry: MusicPostMetadata }) {
  return (
    <div className={`${styles.row} ${styles.track}`}>
      <Sleeve of={entry.slug} />
      <Link href={`/music/${entry.slug}`} className={styles.trackWords}>
        {entry.title && <h2>{entry.title}</h2>}
        {entry.excerpt && <p className={styles.clip}>{entry.excerpt}</p>}
      </Link>
      {entry.links && entry.links.length > 0 && (
        <div className={styles.outs}>
          {entry.links.map((link) => (
            <a key={link.url} href={link.url} target="_blank" rel="noopener noreferrer">{link.label} ↗</a>
          ))}
        </div>
      )}
    </div>
  );
}
