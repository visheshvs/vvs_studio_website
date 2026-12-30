import RateQueue from '@/components/listeninglog/RateQueue';
import { readLog } from '@/lib/listeningLogStore';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Rate what is waiting' };

// On this Mac only: the releases that are not rated yet, one at a time.
export default async function RatePage() {
  return <RateQueue start={await readLog()} />;
}
