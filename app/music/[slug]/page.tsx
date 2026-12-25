import { notFound } from 'next/navigation';
import { getMusicPost, getAllMusicSlugs } from '@/lib/music';
import Link from 'next/link';
import SectionPage from '@/components/SectionPage';
import MusicPostContent from '@/components/pages/MusicPostContent';
import styles from '@/components/pages/pages.module.css';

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
    <SectionPage tint="music" inside>
      <div className={styles.backRow}><Link href="/music"><span aria-hidden="true">&larr;</span> Back to Music</Link></div>
      <MusicPostContent post={post} />
    </SectionPage>
  );
}
