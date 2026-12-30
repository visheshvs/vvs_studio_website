import { AlreadyThere, dropRelease, fetchCover, lookUp, saveRelease, saveTops } from '@/lib/listeningLogStore';
import { refuseOutsiders } from '@/lib/photobook/guard';

// The Designer's Listening Log page. GET reads a pasted link (?lookup=) or fetches a cover to read
// its colours (?cover=), POST keeps a release, PUT keeps the top lists, DELETE takes a release out.
const answer = async (request: Request, work: () => Promise<unknown>) => {
  const refused = refuseOutsiders(request);
  if (refused) return refused;
  try { const done = await work(); return done instanceof Response ? done : Response.json(done ?? {}); } catch (error) {
    console.error(error);
    return new Response(error instanceof Error ? error.message : 'Something went wrong', { status: error instanceof AlreadyThere ? 409 : 400 });
  }
};

export const GET = (request: Request) => answer(request, async () => {
  const asked = new URL(request.url).searchParams, cover = asked.get('cover');
  return cover ? fetchCover(cover) : lookUp(asked.get('lookup') ?? '');
});
export const POST = (request: Request) => answer(request, async () => saveRelease(await request.json()));
export const PUT = (request: Request) => answer(request, async () => saveTops((await request.json()).tops));
export const DELETE = (request: Request) => answer(request, async () => dropRelease(String((await request.json()).id)));
