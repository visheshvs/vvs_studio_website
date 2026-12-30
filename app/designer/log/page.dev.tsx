import LogDesigner from '@/components/listeninglog/LogDesigner';
import { readLog } from '@/lib/listeningLogStore';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Heard' };

// On this Mac only: where music listened to is added and rated.
// ?change= opens one release to be changed.
export default async function LogDesignerPage({ searchParams }: { searchParams: Promise<{ change?: string }> }) {
  return <LogDesigner start={await readLog()} change={(await searchParams).change} />;
}
