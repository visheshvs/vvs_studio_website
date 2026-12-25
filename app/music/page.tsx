import SectionPage from '@/components/SectionPage';
import MusicContent from '@/components/pages/MusicContent';
import { getMusicPostMetadata } from '@/lib/music';

export default async function Music() {
  return <SectionPage tint="music"><MusicContent posts={await getMusicPostMetadata()} /></SectionPage>;
}
