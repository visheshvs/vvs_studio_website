import Link from 'next/link';
import AboutContent from '@/components/pages/AboutContent';

export default function AboutPage() {
  return (
    <main className="min-h-screen px-4 pt-20 pb-10 font-serif">
      <div className="fixed inset-0 -z-10">
        <img src="https://media.visheshvs.com/site/backgrounds/studio-2.jpg" alt="" className="h-full w-full object-cover" />
        <div className="absolute inset-0 bg-black/50" />
      </div>

      <Link
        href="/"
        className="fixed top-6 left-6 z-20 inline-flex items-center gap-2 px-4 py-2 bg-white/90 hover:bg-white text-stone-800 rounded-lg shadow-lg no-underline text-sm font-medium"
      >
        ← Step Back
      </Link>

      <AboutContent />
    </main>
  );
}
