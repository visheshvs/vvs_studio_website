import { promises as fs } from 'node:fs';
import { trackPath } from '@/lib/musicStore';
import { audioType, rangeOf } from '@/lib/musicTracks';
import { refuseOutsiders } from '@/lib/photobook/guard';

export async function GET(request: Request, { params }: { params: Promise<{ file: string }> }) {
  const refused = refuseOutsiders(request);
  if (refused) return refused;
  const { file } = await params, at = trackPath(file);
  const data = at && (await fs.readFile(at).catch(() => null));
  if (!data) return new Response('No such track', { status: 404 });
  const headers: Record<string, string> = { 'content-type': audioType(file)!, 'accept-ranges': 'bytes' };
  const range = rangeOf(request.headers.get('range'), data.length);
  if (!range) return new Response(new Uint8Array(data), { headers });
  return new Response(new Uint8Array(data.subarray(range[0], range[1] + 1)), { status: 206, headers: { ...headers, 'content-range': `bytes ${range[0]}-${range[1]}/${data.length}` } });
}
