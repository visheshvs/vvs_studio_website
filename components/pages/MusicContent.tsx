// The Music page without its top bar: the page itself wraps
// it, and the 3D room (components/room3d) shows the same thing over the room.
import { Motif } from '@/components/Motif';
import MusicCard from '@/components/MusicCard';
import ProjectCard from '@/components/ProjectCard';
import { nexportify } from '@/lib/projects';
import type { MusicPostMetadata } from '@/types/music';
import styles from './pages.module.css';

export default function MusicContent({ posts: allPosts }: { posts: MusicPostMetadata[] }) {
  return (
    <div className={styles.sheet} data-sheet data-tint="music">
      <header className={styles.band}>
        <div className={styles.bandIn}>
          <div className={styles.words}>
            <h1>Music</h1>
            <p>Sounds, rhythms, and melodies that fill the Studia Medio space.</p>
          </div>
          <Motif of="music" className={styles.object} />
        </div>
      </header>

      <div className={styles.body}>
        {allPosts.length === 0 ? (
          <p className={styles.more}>No posts yet. Check back soon.</p>
        ) : (
          <>
            {/* The first post (lowest `order`, DJ Sets) leads, with Nexportify right after it */}
            <MusicCard entry={allPosts[0]} />
            <ProjectCard {...nexportify} compact />
            {allPosts.slice(1).map((entry) => <MusicCard key={entry.slug} entry={entry} />)}
          </>
        )}
      </div>
    </div>
  );
}
