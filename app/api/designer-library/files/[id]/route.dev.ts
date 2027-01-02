import { createReadStream, promises as fs } from 'node:fs';
import { Readable } from 'node:stream';
import { placeOf, smallCopy } from '@/lib/designerLibrary';
import { typeOf } from '@/lib/designerLibraryView';
import { refuseOutsiders } from '@/lib/photobook/guard';

// One photo of the library: its original, or with ?size=small a small copy for a grid. The id is looked
// up in the library's own list and the file is the one the list has for it, so an address can never name
// a file: anything that is not in the list is simply not found.
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const refused = refuseOutsiders(request);
  if (refused) return refused;
  const { id } = await params, place = await placeOf(id).catch(() => null);
  if (!place) return new Response('Not found', { status: 404 });
  if (new URL(request.url).searchParams.get('size') === 'small') {
    const small = await smallCopy(place.small).catch(() => null);
    if (!small) return new Response('Not found', { status: 404 });
    return new Response(new Uint8Array(small.data), { headers: { 'content-type': small.type, 'cache-control': 'private, max-age=3600' } });
  }
  const stat = await fs.stat(place.original).catch(() => null);
  if (!stat) return new Response('Not found', { status: 404 });
  return new Response(Readable.toWeb(createReadStream(place.original)) as ReadableStream, {
    headers: { 'content-type': typeOf(place.original) || 'application/octet-stream', 'content-length': String(stat.size), 'cache-control': 'private, no-cache' },
  });
}
