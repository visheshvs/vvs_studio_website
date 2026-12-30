// What the Photo Gallery page says: the photos on the gallery wall, whole and uncropped, in the order the
// wall is walked, each with its label; or "Coming Soon" while there is none.
import { getHung } from '@/lib/galleryWallStore';
import { hotspots } from '@/lib/studioHotspots';
import PhotoGallery from './PhotoGallery';
import PhotosEmpty from './PhotosEmpty';
import Sheet from './Sheet';

export const photosLine = async () => ((await getHung()).length > 0 ? hotspots.find((s) => s.id === 'photos')!.line : 'Coming Soon');

export default async function PhotosContent() {
  const hung = await getHung();
  if (!hung.length) return <PhotosEmpty page />;
  return <Sheet tint="photos" title="Photo Gallery" page><PhotoGallery photos={hung} /></Sheet>;
}
