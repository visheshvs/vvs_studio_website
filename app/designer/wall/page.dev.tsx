import WallDesigner from '@/components/gallerywall/WallDesigner';
import { readArrangements, readWall } from '@/lib/galleryWallStore';
import { r2Ready } from '@/lib/photobook/r2';
import { getRoomContent } from '@/lib/roomContent';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Gallery wall' };

// On this Mac only: where Vishesh hangs the photos on the room's gallery wall. The room's own content is
// for the small 3D view of the wall. /designer/wall?frame=<a frame's name> opens on that frame.
export default async function Wall() {
  const [start, saved, room] = await Promise.all([readWall(), readArrangements(), getRoomContent()]);
  return <WallDesigner start={start} online={r2Ready()} saved={saved} room={room} />;
}
