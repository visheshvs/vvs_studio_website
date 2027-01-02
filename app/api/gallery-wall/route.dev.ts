import { refuseOutsiders } from '@/lib/photobook/guard';
import { factsOf } from '@/lib/galleryWallFacts';
import { readWall, saveWall, takePhoto, uploadWall } from '@/lib/galleryWallStore';
import { originOf, retakeStills } from '@/lib/roomStills';

// The Designer's wall: GET reads it, PUT keeps it, POST takes a photo in (and says what the photo tells about
// itself, for the label), PATCH uploads the photos.
const answer = async (request: Request, work: () => Promise<unknown>) => {
  const refused = refuseOutsiders(request);
  if (refused) return refused;
  try { return Response.json(await work()); } catch (error) {
    console.error(error);
    return new Response(error instanceof Error ? error.message : 'Something went wrong', { status: 400 });
  }
};

export const GET = (request: Request) => answer(request, readWall);
export const PUT = (request: Request) => answer(request, async () => saveWall(await request.json()));
export const POST = (request: Request) => answer(request, async () => {
  const form = await request.formData(), [original, web, small] = ['original', 'web', 'small'].map((name) => form.get(name));
  if (!(original instanceof File) || !(web instanceof File) || !(small instanceof File)) throw new Error('The photo did not arrive');
  const photo = await takePhoto(original, web, small, Number(form.get('width')), Number(form.get('height')));
  return { ...photo, facts: factsOf(new Uint8Array(await original.arrayBuffer())) };
});
// After an upload the room's still pictures are taken again, in the background: the wall is in them.
export const PATCH = (request: Request) => answer(request, async () => { const wall = await uploadWall(); retakeStills(originOf(request)); return wall; });
