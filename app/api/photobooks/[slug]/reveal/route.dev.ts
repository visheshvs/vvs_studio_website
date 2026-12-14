import { execFile } from 'node:child_process';
import { bookDir, readDraft } from '@/lib/photobook/store';
import { refuseOutsiders } from '@/lib/photobook/guard';

type Context = { params: Promise<{ slug: string }> };

// Opens the book's folder in Finder.
export async function POST(request: Request, { params }: Context) {
  const refused = refuseOutsiders(request);
  if (refused) return refused;
  const { slug } = await params;
  if (!(await readDraft(slug))) return new Response('Unknown photobook', { status: 404 });
  execFile('open', [bookDir(slug)]);
  return new Response(null, { status: 204 });
}
