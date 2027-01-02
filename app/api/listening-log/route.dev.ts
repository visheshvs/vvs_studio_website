import { AlreadyThere, dropRelease, fetchCover, lookUp, readLog, saveAll, saveRelease, TooSmall, type Meant } from '@/lib/listeningLogStore';
import { refuseOutsiders } from '@/lib/photobook/guard';

// The Designer's Listening Log page. GET answers with the log (?all), reads a pasted link (?lookup=) or fetches a cover to read
// its colours (?cover=), POST keeps a release, PUT keeps any number of releases and the top lists together, DELETE takes a release out.
// A save says plainly when it means something unusual: ?twice=1 adds a release that is in Heard already,
// ?smaller=1 lets a save take much out of the log at once. Without them such a save is refused (409, 422).
const meant = (request: Request): Meant => { const asked = new URL(request.url).searchParams; return { twice: asked.get('twice') === '1', smaller: asked.get('smaller') === '1' }; };
const answer = async (request: Request, work: () => Promise<unknown>) => {
  const refused = refuseOutsiders(request);
  if (refused) return refused;
  try { const done = await work(); return done instanceof Response ? done : Response.json(done ?? {}); } catch (error) {
    console.error(error);
    return new Response(error instanceof Error ? error.message : 'Something went wrong', { status: error instanceof AlreadyThere ? 409 : error instanceof TooSmall ? 422 : 400 });
  }
};

export const GET = (request: Request) => answer(request, async () => {
  const asked = new URL(request.url).searchParams, cover = asked.get('cover');
  if (asked.has('all')) return readLog();
  return cover ? fetchCover(cover) : lookUp(asked.get('lookup') ?? '');
});
export const POST = (request: Request) => answer(request, async () => saveRelease(await request.json(), meant(request)));
export const PUT = (request: Request) => answer(request, async () => { const { releases, tops } = await request.json(); return saveAll(Array.isArray(releases) ? releases : [], tops, meant(request)); });
export const DELETE = (request: Request) => answer(request, async () => dropRelease(String((await request.json()).id)));
