import RoomMusic from '@/components/RoomMusic';
import { r2Ready } from '@/lib/photobook/r2';
import { readPublished, readTracks } from '@/lib/musicStore';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Music for the studio' };

// On this Mac only: where Vishesh puts in his own mixes and tracks.
export default async function Music() {
  return <RoomMusic start={await readTracks()} uploaded={await readPublished()} online={r2Ready()} />;
}
