// The live 3D view for a page's side panel, with the words the room draws on its objects (the
// journal's list, the photobooks). Rendered on the server; the 3D code itself is only fetched in
// the browser, by PanelRoom, on a device that runs the 3D room.
import PanelRoom from '@/components/room3d/PanelRoom';
import { getRoomContent } from '@/lib/roomContent';
import type { StopId } from '@/lib/studioHotspots';

export default async function LivePanel({ stop, hash }: { stop?: StopId; hash: string }) {
  return <PanelRoom stop={stop} content={await getRoomContent()} href={'/' + hash} />;
}
