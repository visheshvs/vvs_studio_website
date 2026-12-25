// Server only. Everything the 3D room shows that comes from the site's own content, read when
// the site is built: the notebook's list of journal entries, the photobooks on the shelf, and the
// films the projector cycles through. (The pages that open over the room come from the room's
// own page file.)
import { getAllJournalEntries } from '@/lib/journal';
import { videos } from '@/lib/movingImages';
import { publicPhotoBase, type Photobook } from '@/lib/photobook/model';
import { listDrafts, listPublished } from '@/lib/photobook/store';
import { toRoomBook, type RoomBook } from '@/lib/roomBooks';
import { journalList, type JournalItem } from '@/lib/roomJournal';

export type RoomFilm = { title: string; line: string };
export type RoomContent = { entries: JournalItem[]; films: RoomFilm[]; books: RoomBook[] };

// The photobooks, by the same rule as the Photobooks page: drafts while running on the Mac, then
// the published ones that are not among them.
export async function getRoomBooks(): Promise<{ book: Photobook; photoBase: string }[]> {
  const drafts = process.env.NODE_ENV === 'development' ? await listDrafts() : [];
  const published = await listPublished();
  return [
    ...drafts.map((book) => ({ book, photoBase: `/api/photobooks/${book.slug}/photos` })),
    ...published.filter((p) => !drafts.some((d) => d.slug === p.slug)).map((book) => ({ book, photoBase: publicPhotoBase(book.slug) })),
  ];
}

export async function getRoomContent(): Promise<RoomContent> {
  const [entries, books] = await Promise.all([getAllJournalEntries(), getRoomBooks()]);
  return {
    entries: journalList(entries),
    films: videos.map((video) => ({ title: video.title, line: video.description || 'Film' })),
    books: books.map(({ book, photoBase }) => toRoomBook(book, photoBase)),
  };
}
