import { promises as fs } from 'node:fs';
import path from 'node:path';
import { bookDir } from '@/lib/photobook/store';
import { refuseOutsiders } from '@/lib/photobook/guard';

type Context = { params: Promise<{ slug: string; file: string }> };

export async function GET(request: Request, { params }: Context) {
  const refused = refuseOutsiders(request);
  if (refused) return refused;
  const { slug, file } = await params;
  if (!/^[a-z0-9]+\.jpg$/.test(file)) return new Response('Not found', { status: 404 });
  const data = await fs.readFile(path.join(bookDir(slug), 'web', file)).catch(() => null);
  if (!data) return new Response('Not found', { status: 404 });
  return new Response(new Uint8Array(data), { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=31536000' } });
}
