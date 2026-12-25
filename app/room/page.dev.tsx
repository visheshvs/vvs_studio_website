import type { Metadata } from 'next';
import { MDXRemote } from 'next-mdx-remote/rsc';
import RoomShell from '@/components/room3d/RoomShell';
import { getRoomContent } from '@/lib/roomContent';

// The 3D room's hidden test page. The file is named .dev.tsx, so it exists only while running
// `npm run dev` and is left out of the published site (see next.config.mjs). No page links to
// it. If it is ever renamed to page.tsx to try it on a real phone, the line below already asks
// search engines to leave it out.
export const metadata: Metadata = {
  title: 'Room (test)',
  robots: { index: false, follow: false },
};

// The journal entry and the newest items are read here, when the site is built, and handed to
// the room. Nothing is fetched in the browser.
export default async function RoomTestPage() {
  const { journal, ...content } = await getRoomContent();
  return (
    <RoomShell {...content} journal={journal && { slug: journal.slug, title: journal.title, date: journal.date, blocks: journal.blocks }}>
      {journal && <MDXRemote source={journal.source} />}
    </RoomShell>
  );
}
