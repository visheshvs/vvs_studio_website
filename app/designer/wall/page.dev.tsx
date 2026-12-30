import WallDesigner from '@/components/gallerywall/WallDesigner';
import { readWall } from '@/lib/galleryWallStore';
import { r2Ready } from '@/lib/photobook/r2';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Gallery wall' };

// On this Mac only: where Vishesh hangs the photos on the room's gallery wall.
export default async function Wall() {
  return <WallDesigner start={await readWall()} online={r2Ready()} />;
}
