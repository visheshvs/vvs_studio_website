import type { Metadata } from 'next';
import ListeningLog from '@/components/listeninglog/ListeningLog';
import { forVisitors } from '@/lib/listeningLog';
import { readLog } from '@/lib/listeningLogStore';
import { SAMPLE } from '@/lib/listeningLogSample';

export const metadata: Metadata = { title: 'Heard', description: 'Music I have listened to and rated.' };

// Heard: the listening log, presented as a project of its own at /heard.
export default async function HeardPage() {
  const log = await readLog();
  // On the Mac an empty log shows made-up releases, so the page can be looked at. Never on the site.
  const sample = process.env.NODE_ENV === 'development' && log.releases.length === 0;
  // It fills the window by itself, without the site's frame: it opens in its own tab from the Music page.
  return <ListeningLog log={sample ? SAMPLE : forVisitors(log)} sample={sample} />;
}
