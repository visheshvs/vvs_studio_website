// Server only. The lines on each object's note in the studio room, read from the
// site's own content when the site is built, so the room always shows what is newest.
import { getJournalMetadata } from '@/lib/journal';
import { getMusicPostMetadata } from '@/lib/music';
import { listPublished } from '@/lib/photobook/store';

// hotspot id -> lines for its note. An id that is missing keeps the lines in lib/studioHotspots.ts.
export type StudioNotes = Record<string, string[]>;

const LINES = 3;
const lines = (titles: (string | undefined)[]) => titles.filter((t): t is string => !!t).slice(0, LINES);

export async function getStudioNotes(): Promise<StudioNotes> {
  const [journal, music, books] = await Promise.all([getJournalMetadata(), getMusicPostMetadata(), listPublished()]);
  const newestBooks = [...books].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return {
    journal: lines(journal.map((entry) => entry.title)),
    music: lines(music.map((post) => post.title)),
    photobooks: lines(newestBooks.map((book) => book.title)),
  };
}
