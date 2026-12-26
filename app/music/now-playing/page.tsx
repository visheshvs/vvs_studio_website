import Link from 'next/link';
import NowPlayingContent from '@/components/pages/NowPlayingContent';
import SectionPage from '@/components/SectionPage';
import styles from '@/components/pages/pages.module.css';

export default function NowPlayingPage() {
  return (
    <SectionPage tint="music" inside title="Now Playing" line="What is on the turntable in the studio." meta="Music">
      <Link href="/music" className={`${styles.link} ${styles.back}`}>Back to Music</Link>
      <NowPlayingContent page />
    </SectionPage>
  );
}
