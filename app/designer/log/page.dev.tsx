import LogDesigner from '@/components/listeninglog/LogDesigner';
import { readLog } from '@/lib/listeningLogStore';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Heard' };

// On this Mac only: where Vishesh adds the music he has listened to and rated.
export default async function LogDesignerPage() {
  return <LogDesigner start={await readLog()} />;
}
