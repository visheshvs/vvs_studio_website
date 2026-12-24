import StudioHome from '@/components/StudioHome';
import { getStudioNotes } from '@/lib/studioNotes';

// The newest entries are read here, when the site is built, and handed to the room for its notes.
export default async function StudioHomepage() {
  return <StudioHome notes={await getStudioNotes()} />;
}
