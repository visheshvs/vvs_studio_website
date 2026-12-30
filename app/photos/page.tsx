import SectionPage from '@/components/SectionPage';
import PhotosContent, { photosLine } from '@/components/pages/PhotosContent';

export default async function Photos() {
  return <SectionPage tint="photos" title="Photos" line={await photosLine()}><PhotosContent /></SectionPage>;
}
