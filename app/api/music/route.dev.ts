import { addTrack, dropTrack, nameTrack, publishTracks } from '@/lib/musicStore';
import { refuseOutsiders } from '@/lib/photobook/guard';

// The Designer's music page: POST takes a file in, PATCH names it, DELETE takes it off the list,
// PUT publishes.
const answer = async (request: Request, work: () => Promise<unknown>) => {
  const refused = refuseOutsiders(request);
  if (refused) return refused;
  try { return Response.json((await work()) ?? {}); } catch (error) {
    console.error(error);
    return new Response(error instanceof Error ? error.message : 'Something went wrong', { status: 400 });
  }
};

export const POST = (request: Request) => answer(request, async () => {
  const file = (await request.formData()).get('file');
  if (!(file instanceof File)) throw new Error('The file did not arrive');
  return addTrack(file);
});
export const PATCH = (request: Request) => answer(request, async () => { const { file, title, note } = await request.json(); return nameTrack(file, title, note); });
export const DELETE = (request: Request) => answer(request, async () => dropTrack((await request.json()).file));
export const PUT = (request: Request) => answer(request, publishTracks);
