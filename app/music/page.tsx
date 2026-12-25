import Link from 'next/link';
import MusicContent from '@/components/pages/MusicContent';
import { getMusicPostMetadata } from '@/lib/music';

export default async function Music() {
  const allPosts = await getMusicPostMetadata();

  return (
    <main className="relative min-h-screen w-full overflow-hidden">
      {/* Closeup Music Background */}
      <div className="fixed inset-0 z-0">
        <img
          src="https://media.visheshvs.com/site/backgrounds/music.jpg"
          alt="Music closeup"
          className="object-cover w-full h-full"
        />
        {/* Darker overlay for better contrast */}
        <div className="absolute inset-0 bg-black/40" />
      </div>

      {/* Step Back Button - Top Left */}
      <div className="fixed top-6 left-6 z-20">
        <Link
          href="/"
          className="inline-flex items-center gap-2 px-4 py-2 bg-white/90 hover:bg-white text-stone-800 rounded-lg shadow-lg transition-all duration-300 hover:shadow-xl hover:scale-105 backdrop-blur-sm no-underline text-sm font-medium"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Step Back
        </Link>
      </div>

      {/* Music Posts - Centered, Journal Style */}
      <div className="relative z-10 min-h-screen flex items-center justify-center py-20 px-4">
        <MusicContent posts={allPosts} />
      </div>
    </main>
  );
}

