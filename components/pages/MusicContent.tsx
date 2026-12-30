// What the Music page says: the page itself sets it beside the room panel (`page`), and the 3D
// room opens the same at the shelf under the turntable.
import MusicCard from '@/components/MusicCard';
import ProjectCard from '@/components/ProjectCard';
import { heard, nexportify } from '@/lib/projects';
import type { MusicPostMetadata } from '@/types/music';
import Sheet from './Sheet';
import styles from './pages.module.css';

export const musicLine = 'Sounds, rhythms, and melodies that fill the Studia Medio space.';

// Three rows: what is played here, then the projects about music, then what is written.
export default function MusicContent({ posts, page }: { posts: MusicPostMetadata[]; page?: boolean }) {
  const sets = posts.filter((p) => p.slug === 'dj-sets'), writings = posts.filter((p) => p.slug !== 'dj-sets');
  return (
    <Sheet tint="music" title="Music" line={musicLine} page={page}>
      <section className={styles.group}>
        <h2 className={styles.groupName}>Listen</h2>
        <div className={`${styles.cards} ${styles.pairs}`}>
          <MusicCard entry={{ slug: 'now-playing', title: 'Now Playing', excerpt: 'What is on the turntable in the studio.' }} />
          {sets.map((entry) => <MusicCard key={entry.slug} entry={entry} />)}
        </div>
      </section>
      <section className={styles.group}>
        <h2 className={styles.groupName}>Projects</h2>
        <div className={`${styles.cards} ${styles.pairs}`}>
          <ProjectCard project={heard} />
          <ProjectCard project={nexportify} />
        </div>
      </section>
      {writings.length > 0 && (
        <section className={styles.group}>
          <h2 className={styles.groupName}>Lists and writings</h2>
          <div className={styles.cards}>{writings.map((entry) => <MusicCard key={entry.slug} entry={entry} />)}</div>
        </section>
      )}
    </Sheet>
  );
}
