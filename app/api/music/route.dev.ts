import { addTrack, dropTrack, nameTrack, orderTracks, publishTracks, setArt } from '@/lib/musicStore';
import { refuseOutsiders } from '@/lib/photobook/guard';

// The Designer's music page: POST takes a file in (or a track's artwork), PATCH names it (or puts the list in order), DELETE takes it off the list,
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
  const form = await request.formData(), file = form.get('file'), track = form.get('track');
  if (!(file instanceof File)) throw new Error('The file did not arrive');
  return typeof track === 'string' ? setArt(track, file) : addTrack(file);
});
export const PATCH = (request: Request) => answer(request, async () => {
  const body = await request.json();
  return Array.isArray(body.order) ? orderTracks(body.order.map(String)) : nameTrack(body);
});
export const DELETE = (request: Request) => answer(request, async () => dropTrack((await request.json()).file));
export const PUT = (request: Request) => answer(request, publishTracks);
