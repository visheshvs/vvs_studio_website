import { promises as fs } from 'node:fs';
import path from 'node:path';
import { newId, type Photo } from '@/lib/photobook/model';
import { bookDir, readDraft } from '@/lib/photobook/store';
import { refuseOutsiders } from '@/lib/photobook/guard';

type Context = { params: Promise<{ slug: string }> };

// Takes the untouched original plus the web copy the browser made from it.
// Redrawing in the browser drops all camera data, location included.
export async function POST(request: Request, { params }: Context) {
  const refused = refuseOutsiders(request);
  if (refused) return refused;
  const { slug } = await params;
  if (!(await readDraft(slug))) return new Response('Unknown photobook', { status: 404 });

  const form = await request.formData();
  const original = form.get('original');
  const web = form.get('web');
  if (!(original instanceof File) || !(web instanceof File)) return new Response('Missing photo', { status: 400 });

  const id = newId();
  const extension = (path.extname(original.name).toLowerCase().match(/^\.[a-z0-9]{1,5}$/) ?? ['.jpg'])[0];
  const photo: Photo = {
    id,
    name: original.name,
    width: Number(form.get('width')),
    height: Number(form.get('height')),
    original: `${id}${extension}`,
  };
  const dir = bookDir(slug);
  await fs.mkdir(path.join(dir, 'originals'), { recursive: true });
  await fs.mkdir(path.join(dir, 'web'), { recursive: true });
  await fs.writeFile(path.join(dir, 'originals', photo.original), Buffer.from(await original.arrayBuffer()));
  await fs.writeFile(path.join(dir, 'web', `${id}.jpg`), Buffer.from(await web.arrayBuffer()));
  return Response.json(photo);
}
