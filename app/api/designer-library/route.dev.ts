import { listLibrary } from '@/lib/designerLibrary';
import { refuseOutsiders } from '@/lib/photobook/guard';

export const dynamic = 'force-dynamic';

// Every photo on this Mac, as a list. It only reads.
export async function GET(request: Request) {
  const refused = refuseOutsiders(request);
  if (refused) return refused;
  try {
    return Response.json({ photos: await listLibrary() }, { headers: { 'cache-control': 'no-store' } });
  } catch (error) {
    console.error(error);
    return new Response('The photos on this Mac could not be read', { status: 500 });
  }
}
