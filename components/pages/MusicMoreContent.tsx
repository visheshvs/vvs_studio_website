// The 3D room only: what the books in the record console open. Everything in Music except the
// two sections that have an object of their own there (the DJ deck and the records), so a post
// added later shows up by itself. The cards are the Music page's own.
import { Motif } from '@/components/Motif';
import MusicCard from '@/components/MusicCard';
import ProjectCard from '@/components/ProjectCard';
import { nexportify } from '@/lib/projects';
import type { MusicPostMetadata } from '@/types/music';
import styles from './pages.module.css';

export default function MusicMoreContent({ posts }: { posts: MusicPostMetadata[] }) {
  return (
    <div className={styles.sheet} data-sheet data-tint="music">
      <header className={styles.band}>
        <div className={styles.bandIn}>
          <div className={styles.words}>
            <h1>More music</h1>
          </div>
          <Motif of="music" className={styles.object} />
        </div>
      </header>

      <div className={styles.body}>
        <ProjectCard {...nexportify} compact />
        {posts.map((entry) => <MusicCard key={entry.slug} entry={entry} />)}
      </div>
    </div>
  );
}
