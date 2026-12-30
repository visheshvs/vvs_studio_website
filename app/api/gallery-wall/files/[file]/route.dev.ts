import { PUBLIC_WALL } from '@/lib/galleryWall';
import { refuseOutsiders } from '@/lib/photobook/guard';
import { readWeb } from '@/lib/galleryWallStore';

// The web copies of the wall's photos, while they are only on this Mac. One that isn't here (another copy
// of the project) comes from the media site, if it was uploaded.
export async function GET(request: Request, { params }: { params: Promise<{ file: string }> }) {
  const refused = refuseOutsiders(request);
  if (refused) return refused;
  const { file } = await params, data = await readWeb(file);
  if (data) return new Response(new Uint8Array(data), { headers: { 'content-type': 'image/jpeg', 'cache-control': 'private, max-age=3600' } });
  return /^[a-z0-9-]+\.jpg$/.test(file) ? Response.redirect(`${PUBLIC_WALL}/${file}`) : new Response('Not found', { status: 404 });
}
