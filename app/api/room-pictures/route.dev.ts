import { refuseOutsiders } from '@/lib/photobook/guard';
import { emptySlot, keepPhoto, publishPhotos, setPoint } from '@/lib/roomPictureStore';

// The Designer's pictures page: POST takes a photo in, PATCH sets the point to keep in sight, DELETE
// empties a place, PUT publishes.
const answer = async (request: Request, work: () => Promise<unknown>) => {
  const refused = refuseOutsiders(request);
  if (refused) return refused;
  try { return Response.json((await work()) ?? {}); } catch (error) {
    console.error(error);
    return new Response(error instanceof Error ? error.message : 'Something went wrong', { status: 400 });
  }
};

export const POST = (request: Request) => answer(request, async () => {
  const form = await request.formData(), original = form.get('original'), web = form.get('web');
  if (!(original instanceof File) || !(web instanceof File)) throw new Error('The photo did not arrive');
  return keepPhoto(String(form.get('slot')), original, web);
});
export const PATCH = (request: Request) => answer(request, async () => { const { slot, at } = await request.json(); return setPoint(slot, at); });
export const DELETE = (request: Request) => answer(request, async () => emptySlot((await request.json()).slot));
export const PUT = (request: Request) => answer(request, publishPhotos);
