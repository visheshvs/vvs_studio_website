import { refuseOutsiders } from '@/lib/photobook/guard';
import { photoFacts } from '@/lib/galleryWallStore';

// What the original of one of the wall's photos says about itself: the day it was taken and the camera,
// for "Fill in from the photo". The store takes plain file names only, and looks in the wall's own folder.
export async function GET(request: Request, { params }: { params: Promise<{ file: string }> }) {
  const refused = refuseOutsiders(request);
  if (refused) return refused;
  const facts = await photoFacts((await params).file);
  return facts ? Response.json(facts) : new Response('The original of this photo is not on this Mac', { status: 404 });
}
