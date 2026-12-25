// What the Music page says: the page itself sets it beside the room panel (`page`).
import MusicCard from '@/components/MusicCard';
import ProjectCard from '@/components/ProjectCard';
import { nexportify } from '@/lib/projects';
import type { MusicPostMetadata } from '@/types/music';
import Sheet from './Sheet';
import styles from './pages.module.css';

export const musicLine = 'Sounds, rhythms, and melodies that fill the Studia Medio space.';

export default function MusicContent({ posts: allPosts, page }: { posts: MusicPostMetadata[]; page?: boolean }) {
  return (
    <Sheet tint="music" title="Music" line={musicLine} page={page}>
      {allPosts.length === 0 ? (
        <p className={styles.more}>No posts yet. Check back soon.</p>
      ) : (
        <div className={styles.cards}>
          {/* The first post (lowest `order`, DJ Sets) leads, with Nexportify right after it */}
          <MusicCard entry={allPosts[0]} />
          <ProjectCard {...nexportify} compact />
          {allPosts.slice(1).map((entry) => <MusicCard key={entry.slug} entry={entry} />)}
        </div>
      )}
    </Sheet>
  );
}
