import { promises as fs } from 'node:fs';
import path from 'node:path';
import { bookDir, readDraft } from '@/lib/photobook/store';
import { refuseOutsiders } from '@/lib/photobook/guard';

type Context = { params: Promise<{ slug: string }> };

export async function POST(request: Request, { params }: Context) {
  const refused = refuseOutsiders(request);
  if (refused) return refused;
  const { slug } = await params;
  const kind = new URL(request.url).searchParams.get('kind');
  if ((kind !== 'pages' && kind !== 'cover') || !(await readDraft(slug))) return new Response('Unknown export', { status: 400 });
  const folder = path.join(bookDir(slug), 'print');
  await fs.mkdir(folder, { recursive: true });
  await fs.writeFile(path.join(folder, `${slug}-${kind}.pdf`), Buffer.from(await request.arrayBuffer()));
  return Response.json({ folder: path.relative(process.cwd(), folder) });
}
