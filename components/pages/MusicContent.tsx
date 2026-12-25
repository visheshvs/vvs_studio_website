// The Music page without its background and Step Back button: the page itself wraps
// it, and the 3D room (components/room3d) shows the same thing over the room.
import MusicCard from '@/components/MusicCard';
import ProjectCard from '@/components/ProjectCard';
import { nexportify } from '@/lib/projects';
import type { MusicPostMetadata } from '@/types/music';

export default function MusicContent({ posts: allPosts }: { posts: MusicPostMetadata[] }) {
  return (
    <div className="w-full max-w-2xl">
      <h1 className="text-4xl md:text-5xl text-stone-200 font-serif font-normal mb-8 text-center">
        Music
      </h1>
      <p className="text-stone-300 font-serif text-center mb-10">
        Sounds, rhythms, and melodies that fill the Studia Medio space.
      </p>

      {allPosts.length === 0 ? (
        <div className="paper-texture bg-[#f4f1ea] p-8 rounded-lg shadow-2xl">
          <p className="text-stone-700 text-center font-serif">
            No posts yet. Check back soon.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* The first post (lowest `order`, DJ Sets) leads, with Nexportify right after it */}
          <MusicCard entry={allPosts[0]} animationDelay={0} />
          <div className="animate-fade-in" style={{ animationDelay: '100ms' }}>
            <ProjectCard {...nexportify} compact />
          </div>
          {allPosts.slice(1).map((entry, index) => (
            <MusicCard
              key={entry.slug}
              entry={entry}
              animationDelay={(index + 2) * 100}
            />
          ))}
        </div>
      )}
    </div>
  );
}
