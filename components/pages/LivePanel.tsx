// The live 3D view for a page's side panel, with the words the room draws on its objects (the
// journal's list, the films, the photobooks). Rendered on the server; the 3D code itself is only
// fetched in the browser, by PanelRoom, on a device that runs the 3D room.
import PanelRoom from '@/components/room3d/PanelRoom';
import { getRoomContent } from '@/lib/roomContent';
import { hotspots, type StopId } from '@/lib/studioHotspots';

export default async function LivePanel({ stop }: { stop?: StopId }) {
  const content = await getRoomContent();
  const section = stop && hotspots.find((s) => s.stop === stop);
  return <PanelRoom stop={stop} content={content} href={section ? '/#' + section.href.slice(1) : '/'} />;
}
