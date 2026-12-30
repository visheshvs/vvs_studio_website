// What the Music page says: the page itself sets it beside the room panel (`page`), and the 3D
// room opens the same at the shelf under the turntable.
import MusicCard from '@/components/MusicCard';
import ProjectCard from '@/components/ProjectCard';
import log from '@/content/listening-log.json';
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
          {/* The first post (lowest `order`, DJ Sets) leads, then the turntable and Nexportify */}
          <MusicCard entry={allPosts[0]} />
          <MusicCard entry={{ slug: 'now-playing', title: 'Now Playing', excerpt: 'What is on the turntable in the studio.' }} />
          {/* Heard, the listening log, joins them once there is something in it */}
          {log.releases.length > 0 && <MusicCard href="/heard" entry={{ slug: 'heard', title: 'Heard', excerpt: 'Music I have listened to and rated.' }} />}
          <ProjectCard project={nexportify} />
          {allPosts.slice(1).map((entry) => <MusicCard key={entry.slug} entry={entry} />)}
        </div>
      )}
    </Sheet>
  );
}
