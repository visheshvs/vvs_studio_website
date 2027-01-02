import { refuseOutsiders } from '@/lib/photobook/guard';
import { originOf, retakeStills, stillsState } from '@/lib/roomStills';

// The still pictures of the 3D room (lib/roomStills.ts). GET says how a run is going; POST starts one.
export function GET(request: Request) {
  return refuseOutsiders(request) ?? Response.json(stillsState());
}

export function POST(request: Request) {
  return refuseOutsiders(request) ?? Response.json(retakeStills(originOf(request)));
}
