import { readDraft, saveDraft } from '@/lib/photobook/store';
import { refuseOutsiders } from '@/lib/photobook/guard';

type Context = { params: Promise<{ slug: string }> };

export async function PUT(request: Request, { params }: Context) {
  const refused = refuseOutsiders(request);
  if (refused) return refused;
  const { slug } = await params;
  const book = await request.json();
  if (book?.slug !== slug || !Array.isArray(book.pages) || !(await readDraft(slug))) return new Response('Unknown photobook', { status: 400 });
  return Response.json({ backup: await saveDraft({ ...book, updatedAt: new Date().toISOString() }) });
}
