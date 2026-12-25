// Server only. Everything the 3D room shows that comes from the site's own content, read when
// the site is built: the lines on the notes, the journal entry on the notebook, the list of
// newer entries beside it, and the films the projector cycles through.
import { getAllJournalEntries } from '@/lib/journal';
import { videos } from '@/lib/movingImages';
import { latelyList, markdownToBlocks, pickNotebookEntry, shortDate, type JournalBlock, type LatelyItem } from '@/lib/roomJournal';
import { getStudioNotes, type StudioNotes } from '@/lib/studioNotes';

export type RoomJournal = { slug: string; title: string; date: string; blocks: JournalBlock[]; source: string };
export type RoomFilm = { title: string; line: string };
export type RoomContent = { notes: StudioNotes; journal: RoomJournal | null; lately: LatelyItem[]; films: RoomFilm[] };

const LATELY = 7;

export async function getRoomContent(): Promise<RoomContent> {
  const [notes, entries] = await Promise.all([getStudioNotes(), getAllJournalEntries()]);
  const picked = pickNotebookEntry(entries);
  return {
    notes,
    journal: picked && {
      slug: picked.slug,
      title: picked.title || picked.slug,
      date: shortDate(picked.date),
      blocks: markdownToBlocks(picked.content),
      source: picked.content,
    },
    lately: latelyList(entries, LATELY, picked?.slug),
    films: videos.map((video) => ({ title: video.title, line: video.description || 'Film' })),
  };
}
