import Room3D from '@/components/room3d/Room3D';
import { pagesSections } from '@/components/PagesSections';
import StudioHome from '@/components/StudioHome';
import { getStudioNotes } from '@/lib/studioNotes';

// The newest entries are read here, when the site is built, and handed to the Pages view for its lists.
export default async function StudioHomepage() {
  return <StudioHome notes={await getStudioNotes()} sections={await pagesSections()} room3d={<Room3D />} />;
}
