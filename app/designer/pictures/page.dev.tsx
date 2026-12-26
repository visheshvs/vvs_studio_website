import RoomPictures from '@/components/RoomPictures';
import { r2Ready } from '@/lib/photobook/r2';
import { readKept } from '@/lib/roomPictureStore';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Pictures for the room' };

// On this Mac only: where Vishesh puts in the photos for the 3D room.
export default async function Pictures() {
  return <RoomPictures start={await readKept()} online={r2Ready()} />;
}
