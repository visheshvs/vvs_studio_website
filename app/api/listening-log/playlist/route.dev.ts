import { refuseOutsiders } from '@/lib/photobook/guard';
import { matchArtist } from '@/lib/playlistImportStore';

// The Designer's "Bring in a playlist" page: POST one artist and their songs from the playlist, and
// get back the releases behind them. Nothing is saved here; saving goes through /api/listening-log.
export async function POST(request: Request) {
  const refused = refuseOutsiders(request);
  if (refused) return refused;
  try { return Response.json(await matchArtist(await request.json())); } catch (error) {
    console.error(error);
    return new Response(error instanceof Error ? error.message : 'Something went wrong', { status: 400 });
  }
}
