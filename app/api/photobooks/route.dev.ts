import { newBook } from '@/lib/photobook/model';
import { listDrafts, readDraft, saveDraft } from '@/lib/photobook/store';
import { refuseOutsiders } from '@/lib/photobook/guard';

export async function GET(request: Request) {
  return refuseOutsiders(request) ?? Response.json(await listDrafts());
}

export async function POST(request: Request) {
  const refused = refuseOutsiders(request);
  if (refused) return refused;
  const { title, shape } = await request.json();
  if (typeof title !== 'string' || !(shape?.w > 0) || !(shape?.h > 0)) return new Response('Need a title and a page shape', { status: 400 });
  const book = newBook(title.trim(), { w: shape.w, h: shape.h });
  if (!book.slug) return new Response('Use some letters or numbers in the title', { status: 400 });
  if (['pictures', 'music'].includes(book.slug)) return new Response('The Designer uses that name itself: add a word', { status: 400 });
  if (await readDraft(book.slug)) return new Response('A photobook with that name already exists', { status: 409 });
  await saveDraft(book);
  return Response.json(book);
}
