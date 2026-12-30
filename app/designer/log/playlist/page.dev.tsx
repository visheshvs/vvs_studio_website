import PlaylistImport from '@/components/listeninglog/PlaylistImport';
import { readLog } from '@/lib/listeningLogStore';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Bring in a playlist' };

// On this Mac only: the releases behind a playlist's songs, to tick and add to Heard as not rated.
export default async function PlaylistImportPage() {
  return <PlaylistImport start={await readLog()} />;
}
