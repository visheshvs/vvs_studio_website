import { refuseOutsiders } from '@/lib/photobook/guard';
import { readArrangements, saveArrangements } from '@/lib/galleryWallStore';

// The wall's saved arrangements, on this Mac only: GET reads the list, PUT keeps the whole list.
const answer = async (request: Request, work: () => Promise<unknown>) => {
  const refused = refuseOutsiders(request);
  if (refused) return refused;
  try { return Response.json(await work()); } catch (error) {
    console.error(error);
    return new Response(error instanceof Error ? error.message : 'Something went wrong', { status: 400 });
  }
};

export const GET = (request: Request) => answer(request, readArrangements);
export const PUT = (request: Request) => answer(request, async () => saveArrangements(await request.json()));
