import RoomPictures from '@/components/RoomPictures';
import { r2Ready } from '@/lib/photobook/r2';
import { getRoomContent } from '@/lib/roomContent';
import { readRoom } from '@/lib/roomPictureStore';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Pictures for the room' };

// On this Mac only: where Vishesh puts in the photos for the 3D room. The room's content goes along
// for the small view of each place as it looks in the room.
export default async function Pictures() {
  const [start, content] = await Promise.all([readRoom(), getRoomContent()]);
  return <RoomPictures start={start} online={r2Ready()} content={content} />;
}
