// One music post, under a rule in the Music page's grid: its name, its words, its links out.
import Link from 'next/link';
import type { MusicPostMetadata } from '@/types/music';
import styles from './pages/pages.module.css';

// (`href` is for a page that stands by itself outside Music, such as Heard: it opens in a new tab.)
export default function MusicCard({ entry, href }: { entry: MusicPostMetadata; href?: string }) {
  return (
    <div className={styles.card}>
      {entry.title && <h2><Link href={href ?? `/music/${entry.slug}`} {...(href ? { target: '_blank', title: 'Opens in a new tab' } : {})}>{entry.title}</Link></h2>}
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
