import SectionPage from '@/components/SectionPage';
import JournalContent from '@/components/pages/JournalContent';
import { hotspots } from '@/lib/studioHotspots';

export default function Journal() {
  return <SectionPage tint="journal" title="Journal" line={hotspots.find((s) => s.id === 'journal')?.line}><JournalContent /></SectionPage>;
}
