import { findLinks } from '@/lib/findLinksStore';
import { addLinks } from '@/lib/listeningLogStore';
import { refuseOutsiders } from '@/lib/photobook/guard';

// Where else a release can be heard. POST { id, today } looks for a release of the log and keeps what
// is found; POST { release } only answers, for the form.
export async function POST(request: Request) {
  const refused = refuseOutsiders(request);
  if (refused) return refused;
  try {
    const { id, today, release } = await request.json();
    if (id) return Response.json(await addLinks(String(id), String(today)));
    if (!release?.artist || !release?.title) throw new Error('It needs an artist and a title');
    return Response.json(await findLinks({ ...release, links: release.links ?? {} }));
  } catch (error) {
    console.error(error);
    return new Response(error instanceof Error ? error.message : 'Something went wrong', { status: 400 });
  }
}
