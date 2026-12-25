import SectionPage from '@/components/SectionPage';
import MusicContent, { musicLine } from '@/components/pages/MusicContent';
import { getMusicPostMetadata } from '@/lib/music';

export default async function Music() {
  return <SectionPage tint="music" title="Music" line={musicLine}><MusicContent posts={await getMusicPostMetadata()} page /></SectionPage>;
}
