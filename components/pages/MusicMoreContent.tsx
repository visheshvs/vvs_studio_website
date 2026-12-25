// The 3D room only: what the books in the record console open. Everything in Music except the
// two sections that have an object of their own there (the DJ deck and the records), so a post
// added later shows up by itself. The cards are the Music page's own.
import MusicCard from '@/components/MusicCard';
import ProjectCard from '@/components/ProjectCard';
import { nexportify } from '@/lib/projects';
import type { MusicPostMetadata } from '@/types/music';
import Sheet from './Sheet';
import styles from './pages.module.css';

export default function MusicMoreContent({ posts }: { posts: MusicPostMetadata[] }) {
  return (
    <Sheet tint="music" title="More music">
      <div className={styles.cards}>
        <ProjectCard {...nexportify} compact />
        {posts.map((entry) => <MusicCard key={entry.slug} entry={entry} />)}
      </div>
    </Sheet>
  );
}
