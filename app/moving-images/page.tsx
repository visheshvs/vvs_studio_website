import SectionPage from '@/components/SectionPage';
import MovingImagesContent from '@/components/pages/MovingImagesContent';
import { hotspots } from '@/lib/studioHotspots';

export default function MovingImages() {
  const line = hotspots.find((s) => s.id === 'moving')?.line;
  return <SectionPage tint="moving" title="Moving Images" line={line}><MovingImagesContent page /></SectionPage>;
}
