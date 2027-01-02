import { addTrack, dropTrack, hideTrack, nameTrack, orderTracks, publishTracks, setArt, setLoudness } from '@/lib/musicStore';
import { refuseOutsiders } from '@/lib/photobook/guard';

// The Designer's music page: POST takes a file in (or a track's artwork), PATCH names it (or puts the list in order, keeps its measured
// loudness, hides it from the site), DELETE takes it off the list, PUT publishes and answers with the list the site now has.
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
  if (Array.isArray(body.order)) return orderTracks(body.order.map(String));
  if ('loudness' in body) return setLoudness(String(body.file), body.loudness);
  if ('hidden' in body) return hideTrack(String(body.file), body.hidden === true);
  return nameTrack(body);
});
export const DELETE = (request: Request) => answer(request, async () => dropTrack((await request.json()).file));
export const PUT = (request: Request) => answer(request, publishTracks);
