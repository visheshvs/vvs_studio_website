import { refuseOutsiders } from '@/lib/photobook/guard';
import { readWall, saveWall, takePhoto, uploadWall } from '@/lib/galleryWallStore';

// The Designer's wall: GET reads it, PUT keeps it, POST takes a photo in, PATCH uploads the photos.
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
  return takePhoto(original, web, small, Number(form.get('width')), Number(form.get('height')));
});
export const PATCH = (request: Request) => answer(request, uploadWall);
