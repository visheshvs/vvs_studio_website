import { promises as fs } from 'node:fs';
import path from 'node:path';
import { bookDir, readDraft } from '@/lib/photobook/store';
import { refuseOutsiders } from '@/lib/photobook/guard';

type Context = { params: Promise<{ slug: string }> };

export async function POST(request: Request, { params }: Context) {
  const refused = refuseOutsiders(request);
  if (refused) return refused;
  const { slug } = await params;
  if (!(await readDraft(slug))) return new Response('Unknown photobook', { status: 400 });
  const file = path.join(bookDir(slug), 'export', `${slug}.pdf`);
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, Buffer.from(await request.arrayBuffer()));
  return Response.json({ file: path.relative(process.cwd(), file) });
}
