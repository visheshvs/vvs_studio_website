// One music post, under a rule in the Music page's grid: its name, its words, its links out.
import Link from 'next/link';
import type { MusicPostMetadata } from '@/types/music';
import styles from './pages/pages.module.css';

export default function MusicCard({ entry }: { entry: MusicPostMetadata }) {
  return (
    <div className={styles.card}>
      {entry.title && <h2><Link href={`/music/${entry.slug}`}>{entry.title}</Link></h2>}
      {entry.excerpt && <p>{entry.excerpt}</p>}
      {entry.links && entry.links.length > 0 && (
        <div className={styles.outs}>
          {entry.links.map((link) => (
            <a key={link.url} href={link.url} target="_blank" rel="noopener noreferrer">{link.label}</a>
          ))}
        </div>
      )}
    </div>
  );
}
