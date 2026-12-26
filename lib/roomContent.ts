// Server only. Everything the 3D room shows that comes from the site's own content, read when
// the site is built: the notebook's list of journal entries, the photobooks on the shelf, the music for the turntable, and
// Vishesh's own photos in the frames and on the computer. (The pages that open over the room come from the room's
// own page file.)
import { getAllJournalEntries } from '@/lib/journal';
import { publicPhotoBase, type Photobook } from '@/lib/photobook/model';
import { getTracks } from '@/lib/musicStore';
import type { Playable } from '@/lib/musicTracks';
import { listDrafts, listPublished } from '@/lib/photobook/store';
import { toRoomBook, type RoomBook } from '@/lib/roomBooks';
import type { RoomPhotos } from '@/lib/roomPictures';
import { getRoomPhotos } from '@/lib/roomPictureStore';
import { journalList, type JournalItem } from '@/lib/roomJournal';

export type RoomContent = { entries: JournalItem[]; books: RoomBook[]; photos: RoomPhotos; tracks: Playable[] };

// The photobooks, by the same rule as the Photobooks page: drafts while running on the Mac, then
// the published ones that are not among them.
export async function getRoomBooks(): Promise<{ book: Photobook; draft: boolean; photoBase: string }[]> {
  const drafts = process.env.NODE_ENV === 'development' ? await listDrafts() : [];
  const published = await listPublished();
  return [
    ...drafts.map((book) => ({ book, draft: true, photoBase: `/api/photobooks/${book.slug}/photos` })),
    ...published.filter((p) => !drafts.some((d) => d.slug === p.slug)).map((book) => ({ book, draft: false, photoBase: publicPhotoBase(book.slug) })),
  ];
}

export async function getRoomContent(): Promise<RoomContent> {
  const [entries, books, photos, tracks] = await Promise.all([getAllJournalEntries(), getRoomBooks(), getRoomPhotos(), getTracks()]);
  return {
    entries: journalList(entries),
    books: books.map(({ book, photoBase }) => toRoomBook(book, photoBase)),
    photos,
    tracks,
  };
}
