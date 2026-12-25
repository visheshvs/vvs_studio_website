import Room3D from '@/components/room3d/Room3D';
import { plainSections } from '@/components/PlainSections';
import StudioHome from '@/components/StudioHome';
import { getStudioNotes } from '@/lib/studioNotes';

// The newest entries are read here, when the site is built, and handed to the plain view for its lists.
export default async function StudioHomepage() {
  return <StudioHome notes={await getStudioNotes()} sections={await plainSections()} room3d={<Room3D />} />;
}
