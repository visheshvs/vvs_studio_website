// Server only. Everything the 3D room shows that comes from the site's own content, read when
// the site is built: the notebook's list of journal entries, the photobooks on the shelf, the music for the turntable, and
// Vishesh's own photos in the frames and on the computer. (The pages that open over the room come from the room's
// own page file.)
import { getAllJournalEntries } from '@/lib/journal';
import { publicPhotoBase, usedPhotoIds, type Photobook } from '@/lib/photobook/model';
import { getTracks } from '@/lib/musicStore';
import type { Playable } from '@/lib/musicTracks';
import { nameOf, whereWhen, type Hung } from '@/lib/galleryWall';
import { getHung } from '@/lib/galleryWallStore';
import { listDrafts, listPublished } from '@/lib/photobook/store';
import { toRoomBook, type RoomBook } from '@/lib/roomBooks';
import type { RoomPhotos } from '@/lib/roomPictures';
import { getRoomPhotos } from '@/lib/roomPictureStore';
import { journalList, type JournalItem } from '@/lib/roomJournal';

// The photos in the Photos app on the studio computer: the Photo Gallery, then each photobook.
// `small` is for the grid, `line` is what stands under a photo shown large, `open` and `href` lead to its own page.
export type AlbumPhoto = { src: string; small?: string; width: number; height: number; name?: string; line?: string };
export type Album = { slug: string; title: string; href: string; open: string; photos: AlbumPhoto[] };
export const galleryAlbum = (hung: Hung[]): Album[] => (hung.length ? [{
  slug: 'photo-gallery', title: 'Photo Gallery', href: '/photos', open: 'Open the Photo Gallery',
  photos: hung.map(({ photo: { src, small, width, height }, ...f }, i) => ({ src, small, width, height, name: nameOf(f, i + 1), line: [f.title, whereWhen(f)].filter(Boolean).join(', ') || undefined })),
}] : []);
export const toAlbum = ({ book, photoBase }: { book: Photobook; photoBase: string }): Album => {
  const used = usedPhotoIds(book);
  return { slug: 'book-' + book.slug, title: book.title, href: '/photobooks/' + book.slug, open: 'Open the photobook', photos: book.photos.filter((p) => used.has(p.id)).map(({ id, width, height }) => ({ src: `${photoBase}/${id}.jpg`, width, height })) };
};

export type RoomContent = { entries: JournalItem[]; books: RoomBook[]; photos: RoomPhotos; gallery: Hung[]; tracks: Playable[] };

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
  const [entries, books, photos, gallery, tracks] = await Promise.all([getAllJournalEntries(), getRoomBooks(), getRoomPhotos(), getHung(), getTracks()]);
  return {
    entries: journalList(entries),
    books: books.map(({ book, photoBase }) => toRoomBook(book, photoBase)),
    photos,
    gallery,
    tracks,
  };
}
