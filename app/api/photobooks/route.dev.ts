import { newBook } from '@/lib/photobook/model';
import { listDrafts, listPublished, saveDraft } from '@/lib/photobook/store';
import { refuseOutsiders } from '@/lib/photobook/guard';

export async function GET(request: Request) {
  return refuseOutsiders(request) ?? Response.json(await listDrafts());
}

export async function POST(request: Request) {
  const refused = refuseOutsiders(request);
  if (refused) return refused;
  const { title, shape } = await request.json();
  if (typeof title !== 'string' || !(shape?.w > 0) || !(shape?.h > 0)) return new Response('Need a title and a page shape', { status: 400 });
  // Every book there is, drafts and published, so that a new one never takes the place of another.
  const taken = [...(await listDrafts()), ...(await listPublished())].map((b) => b.slug);
  const book = newBook(title.trim(), { w: shape.w, h: shape.h }, taken);
  if (!book.slug) return new Response('Use some letters or numbers in the title', { status: 400 });
  if (taken.includes(book.slug)) return new Response('A photobook with that name already exists', { status: 409 });
  await saveDraft(book);
  return Response.json(book);
}
