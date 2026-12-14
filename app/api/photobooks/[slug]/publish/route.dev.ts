import { publish, readDraft, saveDraft, unpublish } from '@/lib/photobook/store';
import { refuseOutsiders } from '@/lib/photobook/guard';

type Context = { params: Promise<{ slug: string }> };

const failed = (error: unknown) => {
  console.error(error);
  return new Response(error instanceof Error ? error.message : 'Something went wrong', { status: 500 });
};

export async function POST(request: Request, { params }: Context) {
  const refused = refuseOutsiders(request);
  if (refused) return refused;
  const { slug } = await params;
  const book = await request.json();
  if (book?.slug !== slug || !(await readDraft(slug))) return new Response('Unknown photobook', { status: 400 });
  try {
    const design = { ...book, updatedAt: new Date().toISOString() };
    await saveDraft(design);
    await publish(design);
    return Response.json({ publishedAt: design.updatedAt });
  } catch (error) {
    return failed(error);
  }
}

export async function DELETE(request: Request, { params }: Context) {
  const refused = refuseOutsiders(request);
  if (refused) return refused;
  try {
    await unpublish((await params).slug);
    return Response.json({ publishedAt: null });
  } catch (error) {
    return failed(error);
  }
}
