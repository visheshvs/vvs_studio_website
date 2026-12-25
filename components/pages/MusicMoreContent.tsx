// The 3D room only: what the books in the record console open. Everything in Music except the
// two sections that have an object of their own there (the DJ deck and the records), so a post
// added later shows up by itself. The cards are the Music page's own.
import MusicCard from '@/components/MusicCard';
import ProjectCard from '@/components/ProjectCard';
import { nexportify } from '@/lib/projects';
import type { MusicPostMetadata } from '@/types/music';

export default function MusicMoreContent({ posts }: { posts: MusicPostMetadata[] }) {
  return (
    <div className="w-full max-w-2xl">
      <h1 className="text-4xl md:text-5xl text-stone-200 font-serif font-normal mb-8 text-center">More music</h1>
      <div className="space-y-4">
        <div className="animate-fade-in"><ProjectCard {...nexportify} compact /></div>
        {posts.map((entry, index) => <MusicCard key={entry.slug} entry={entry} animationDelay={(index + 1) * 100} />)}
      </div>
    </div>
  );
}
