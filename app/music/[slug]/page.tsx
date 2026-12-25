import { notFound } from 'next/navigation';
import { getMusicPost, getAllMusicSlugs } from '@/lib/music';
import Link from 'next/link';
import MusicPostContent from '@/components/pages/MusicPostContent';

interface MusicPostPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  const slugs = await getAllMusicSlugs();
  return slugs.map((slug) => ({ slug }));
}

export default async function MusicPostPage({ params }: MusicPostPageProps) {
  const { slug } = await params;
  const post = await getMusicPost(slug);

  if (!post) {
    notFound();
  }

  return (
    <main className="entry-music min-h-screen bg-gradient-to-br from-stone-800 via-stone-700 to-stone-900 py-8 md:py-12 px-4">
      {/* Back to Music Button */}
      <div className="sticky top-6 z-20 max-w-6xl mx-auto mb-6 w-full pointer-events-none [&>a]:pointer-events-auto">
        <Link
          href="/music"
          className="inline-flex items-center gap-2 px-4 py-2 bg-white/90 hover:bg-white text-stone-800 rounded-lg shadow-lg transition-all duration-300 hover:shadow-xl hover:scale-105 backdrop-blur-sm no-underline text-sm font-medium"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Back to Music
        </Link>
      </div>

      {/* Document Spread - Journal Style */}
      <MusicPostContent post={post} />
    </main>
  );
}
