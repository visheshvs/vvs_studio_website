import { openPublished } from '@/lib/photobook/store';
import { refuseOutsiders } from '@/lib/photobook/guard';

type Context = { params: Promise<{ slug: string }> };

// Gives a published book a draft to work on. The published one stays as it is until it is published again.
export async function POST(request: Request, { params }: Context) {
  const refused = refuseOutsiders(request);
  if (refused) return refused;
  try {
    const book = await openPublished((await params).slug);
    return book ? Response.json({ slug: book.slug }) : new Response('Unknown photobook', { status: 404 });
  } catch (error) {
    console.error(error);
    return new Response(error instanceof Error ? error.message : 'Something went wrong', { status: 500 });
  }
}
