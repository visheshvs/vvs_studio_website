// What the Photobooks page says: the books, or "Coming Soon" while there is none.
import Shelf from '@/components/photobook/Shelf';
import { bookFonts } from '@/lib/photobook/fonts';
import { getRoomBooks } from '@/lib/roomContent';
import PhotobooksEmpty from './PhotobooksEmpty';

export const photobooksLine = async () => ((await getRoomBooks()).length > 0 ? 'Visual stories, bound and preserved.' : 'Coming Soon');

export default async function PhotobooksContent() {
  const items = await getRoomBooks();
  return items.length > 0 ? <div className={bookFonts}><Shelf items={items} /></div> : <PhotobooksEmpty page />;
}
