// What is waiting to go live (lib/designerWaiting.ts), for the count in the Designer's bar. It only reads.
import { readWaiting } from '@/lib/designerWaitingStore';
import { refuseOutsiders } from '@/lib/photobook/guard';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return refuseOutsiders(request) ?? Response.json(await readWaiting());
}
