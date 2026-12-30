import SectionPage from '@/components/SectionPage';
import PhotosContent, { photosLine } from '@/components/pages/PhotosContent';

export default async function Photos() {
  return <SectionPage tint="photos" title="Photo Gallery" line={await photosLine()}><PhotosContent /></SectionPage>;
}
