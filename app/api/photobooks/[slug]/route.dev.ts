import { readDraft, saveDraft } from '@/lib/photobook/store';
import { refuseOutsiders } from '@/lib/photobook/guard';

type Context = { params: Promise<{ slug: string }> };

export async function PUT(request: Request, { params }: Context) {
  const refused = refuseOutsiders(request);
  if (refused) return refused;
  const { slug } = await params;
  const book = await request.json();
  const draft = await readDraft(slug);
  if (book?.slug !== slug || !Array.isArray(book.pages) || !draft) return new Response('Unknown photobook', { status: 400 });
  // `updatedAt` is the version the page started from. Another tab may have saved since.
  if (book.updatedAt !== draft.updatedAt) return new Response('This photobook was changed in another tab', { status: 409 });
  const updatedAt = new Date().toISOString();
  return Response.json({ updatedAt, backup: await saveDraft({ ...book, updatedAt }) });
}
