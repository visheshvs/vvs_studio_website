import { refuseOutsiders } from '@/lib/photobook/guard';
import { originOf, retakeStills } from '@/lib/roomStills';
import { changePhoto, keepPhoto, orderPhotos, publishPhotos, putPhotoBack, takeOut } from '@/lib/roomPictureStore';

// The Designer's pictures page. POST takes a photo in (added to its place, or instead of one that is there).
// PATCH changes a place: the order of its photos, one photo's point, zoom or season, or the previous photo
// put back. DELETE takes one photo out, or all of a place's. PUT publishes. Each answers with the page's
// new state. A photo is always named by its file as the list has it, and never read from that name.
const answer = async (request: Request, work: () => Promise<unknown>) => {
  const refused = refuseOutsiders(request);
  if (refused) return refused;
  try { return Response.json((await work()) ?? {}); } catch (error) {
    console.error(error);
    return new Response(error instanceof Error ? error.message : 'Something went wrong', { status: 400 });
  }
};

export const POST = (request: Request) => answer(request, async () => {
  const form = await request.formData(), original = form.get('original'), web = form.get('web'), instead = form.get('instead');
  if (!(original instanceof File) || !(web instanceof File)) throw new Error('The photo did not arrive');
  return keepPhoto(String(form.get('slot')), original, web, { add: form.get('add') === 'yes', instead: typeof instead === 'string' ? instead : undefined });
});
export const PATCH = (request: Request) => answer(request, async () => {
  const { slot, file, order, back, ...change } = await request.json();
  if (back) return putPhotoBack(String(slot));
  if (order) return orderPhotos(String(slot), order);
  return changePhoto(String(slot), String(file), change);
});
export const DELETE = (request: Request) => answer(request, async () => { const { slot, file } = await request.json(); return takeOut(String(slot), typeof file === 'string' ? file : undefined); });
// After an upload the room's still pictures are taken again, in the background: these photos are in them.
export const PUT = (request: Request) => answer(request, async () => { const kept = await publishPhotos(); retakeStills(originOf(request)); return kept; });
