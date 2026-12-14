import { backUp, readDraft } from '@/lib/photobook/store';
import { refuseOutsiders } from '@/lib/photobook/guard';

type Context = { params: Promise<{ slug: string }> };

export async function POST(request: Request, { params }: Context) {
  const refused = refuseOutsiders(request);
  if (refused) return refused;
  const book = await readDraft((await params).slug);
  if (!book) return new Response('Unknown photobook', { status: 404 });
  return Response.json({ backup: await backUp(book) });
}
