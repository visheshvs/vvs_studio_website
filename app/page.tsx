import Room3D from '@/components/room3d/Room3D';
import { pagesSections } from '@/components/PagesSections';
import StudioHome from '@/components/StudioHome';

// The newest entries are read here, when the site is built, and handed to the Pages view for its lists.
export default async function StudioHomepage() {
  return <StudioHome sections={await pagesSections()} room3d={<Room3D />} />;
}
