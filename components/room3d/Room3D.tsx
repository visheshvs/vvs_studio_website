import type { ReactNode } from 'react';
import JournalText from '@/components/JournalText';
import RoomShell from '@/components/room3d/RoomShell';
import AboutContent from '@/components/pages/AboutContent';
import MovingImagesContent from '@/components/pages/MovingImagesContent';
import MusicContent from '@/components/pages/MusicContent';
import MusicPostContent from '@/components/pages/MusicPostContent';
import NowPlayingContent from '@/components/pages/NowPlayingContent';
import PhotosEmpty from '@/components/pages/PhotosEmpty';
import PhotobooksEmpty from '@/components/pages/PhotobooksEmpty';
import ProjectsContent from '@/components/pages/ProjectsContent';
import Reader from '@/components/photobook/Reader';
import { getAllJournalEntries } from '@/lib/journal';
import { getMusicPost, getMusicPostMetadata } from '@/lib/music';
import { bookFonts } from '@/lib/photobook/fonts';
import { galleryAlbum, getRoomBooks, getRoomContent, toAlbum } from '@/lib/roomContent';

// Everything the room can open is rendered here, on the server, from the same components as the
// site's own pages, and handed to the room ready made. The room puts a page in the document only
// while it is open. Nothing is fetched in the browser.
export default async function Room3D() {
  const [content, entries, posts, books] = await Promise.all([getRoomContent(), getAllJournalEntries(), getMusicPostMetadata(), getRoomBooks()]);
  const overlays: Record<string, { title: string; href: string; node: ReactNode }> = {
    'music/all': { title: 'Music', href: '/music', node: <MusicContent posts={posts} /> },
    'music/now-playing': { title: 'Now Playing', href: '/music/now-playing', node: <NowPlayingContent /> },
    'photos/none': { title: 'Photo Gallery', href: '/photos', node: <PhotosEmpty /> },
    'photobooks/none': { title: 'Photobooks', href: '/photobooks', node: <PhotobooksEmpty /> },
  };
  for (const { slug } of posts) {
    const post = await getMusicPost(slug);
    if (post) overlays['music/' + slug] = { title: post.title ?? 'Music', href: '/music/' + slug, node: <MusicPostContent post={post} /> };
  }
  const bookPages = Object.fromEntries(books.map(({ book, photoBase }) => [book.slug, {
    title: book.title, href: '/photobooks/' + book.slug, node: <div className={bookFonts}><Reader book={book} photoBase={photoBase} /></div>,
  }]));
  const entryPages = Object.fromEntries(entries.filter((entry) => !entry.externalLink).map((entry) => [entry.slug, <JournalText key={entry.slug} source={entry.content} />]));
  return (
    <RoomShell
      {...content} about={<AboutContent />} projects={<ProjectsContent />} movingImages={<MovingImagesContent />}
      albums={[...galleryAlbum(content.gallery), ...books.map(toAlbum)]} overlays={overlays} bookPages={bookPages} entryPages={entryPages}
    />
  );
}
