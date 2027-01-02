import PhotoLibrary from './PhotoLibrary';
import { readLibrary } from '@/lib/designerLibrary';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Photo library' };

// On this Mac only: every photo the photobooks, the gallery wall and the room have, in one place.
export default async function Photos() {
  const { photos } = await readLibrary();
  return <PhotoLibrary photos={photos} />;
}
