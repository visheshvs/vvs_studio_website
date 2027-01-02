import { listCopies, restoreCopy, TooSmall } from '@/lib/listeningLogStore';
import { refuseOutsiders } from '@/lib/photobook/guard';

// The safety copies of the log, for the Designer's Heard page. GET lists them. POST { name } puts one
// back as the log (the log as it stands is copied first); { smaller: true } says that a copy which
// holds much less than the log is meant all the same. Without it such a copy is refused (422).
const answer = async (request: Request, work: () => Promise<unknown>) => {
  const refused = refuseOutsiders(request);
  if (refused) return refused;
  try { return Response.json(await work()); } catch (error) {
    console.error(error);
    return new Response(error instanceof Error ? error.message : 'Something went wrong', { status: error instanceof TooSmall ? 422 : 400 });
  }
};

export const GET = (request: Request) => answer(request, listCopies);
export const POST = (request: Request) => answer(request, async () => { const { name, smaller } = await request.json(); return restoreCopy(String(name), { smaller: smaller === true }); });
