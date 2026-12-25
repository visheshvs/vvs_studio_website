import { refuseOutsiders } from '@/lib/photobook/guard';
import { readWeb } from '@/lib/roomPictureStore';

export async function GET(request: Request, { params }: { params: Promise<{ file: string }> }) {
  const refused = refuseOutsiders(request);
  if (refused) return refused;
  const data = await readWeb((await params).file);
  return data ? new Response(new Uint8Array(data), { headers: { 'content-type': 'image/jpeg' } }) : new Response('No such photo', { status: 404 });
}
