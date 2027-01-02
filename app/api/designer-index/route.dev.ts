// The jump box's list (lib/designerIndex.ts): everything the Designer holds, read when the box first opens.
import { buildIndex } from '@/lib/designerIndex';
import { readWall } from '@/lib/galleryWallStore';
import { readLog } from '@/lib/listeningLogStore';
import { readTracks } from '@/lib/musicStore';
import { refuseOutsiders } from '@/lib/photobook/guard';
import { listDrafts, listPublished } from '@/lib/photobook/store';
import { SLOTS } from '@/lib/roomPictures';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const refused = refuseOutsiders(request);
  if (refused) return refused;
  const [drafts, published, wall, tracks, log] = await Promise.all([listDrafts(), listPublished(), readWall(), readTracks(), readLog()]);
  const slugs = [...new Set([...drafts, ...published].map((b) => b.slug))].sort();
  const books = slugs.map((slug) => {
    const draft = drafts.find((b) => b.slug === slug), design = published.find((b) => b.slug === slug);
    return { slug, title: (draft ?? design)!.title, hasDraft: Boolean(draft), live: Boolean(design) };
  });
  return Response.json(buildIndex({ books, wall, slots: SLOTS, tracks, releases: log.releases }));
}
