import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { MDXRemote } from 'next-mdx-remote/rsc';
import RoomShell from '@/components/room3d/RoomShell';
import AboutContent from '@/components/pages/AboutContent';
import MovingImagesContent from '@/components/pages/MovingImagesContent';
import MusicMoreContent from '@/components/pages/MusicMoreContent';
import MusicPostContent from '@/components/pages/MusicPostContent';
import PhotobooksEmpty from '@/components/pages/PhotobooksEmpty';
import ProjectsContent from '@/components/pages/ProjectsContent';
import Reader from '@/components/photobook/Reader';
import { getAllJournalEntries } from '@/lib/journal';
import { getMusicPost, getMusicPostMetadata } from '@/lib/music';
import { bookFonts } from '@/lib/photobook/fonts';
import { getRoomBooks, getRoomContent } from '@/lib/roomContent';

// The 3D room's hidden test page. The file is named .dev.tsx, so it exists only while running
// `npm run dev` and is left out of the published site (see next.config.mjs). No page links to
// it. If it is ever renamed to page.tsx to try it on a real phone, the line below already asks
// search engines to leave it out.
export const metadata: Metadata = {
  title: 'Room (test)',
  robots: { index: false, follow: false },
};

// Everything the room can open is rendered here, on the server, from the same components as the
// site's own pages, and handed to the room ready made. The room puts a page in the document only
// while it is open. Nothing is fetched in the browser.
export default async function RoomTestPage() {
  const [content, entries, posts, books] = await Promise.all([getRoomContent(), getAllJournalEntries(), getMusicPostMetadata(), getRoomBooks()]);
  const overlays: Record<string, { title: string; href: string; node: ReactNode }> = {
    'music/more': { title: 'More music', href: '/music', node: <MusicMoreContent posts={posts.filter((post) => post.slug !== 'dj-sets' && post.slug !== 'digging')} /> },
    'photobooks/none': { title: 'Photobooks', href: '/photobooks', node: <PhotobooksEmpty /> },
  };
  for (const { slug } of posts) {
    const post = await getMusicPost(slug);
    if (post) overlays['music/' + slug] = { title: post.title ?? 'Music', href: '/music/' + slug, node: <MusicPostContent post={post} /> };
  }
  const bookPages = Object.fromEntries(books.map(({ book, photoBase }) => [book.slug, {
    title: book.title, href: '/photobooks/' + book.slug, node: <div className={bookFonts}><Reader book={book} photoBase={photoBase} /></div>,
  }]));
  const entryPages = Object.fromEntries(entries.filter((entry) => !entry.externalLink).map((entry) => [entry.slug, <MDXRemote key={entry.slug} source={entry.content} />]));
  return (
    <RoomShell
      {...content} about={<AboutContent />} projects={<ProjectsContent />} movingImages={<MovingImagesContent />}
      overlays={overlays} bookPages={bookPages} entryPages={entryPages}
    />
  );
}
