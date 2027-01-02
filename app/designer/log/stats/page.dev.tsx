import LogStats from '@/components/listeninglog/LogStats';
import { readLog } from '@/lib/listeningLogStore';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Heard in numbers' };

// On this Mac only: what the log holds, counted.
export default async function StatsPage() {
  return <LogStats log={await readLog()} />;
}
