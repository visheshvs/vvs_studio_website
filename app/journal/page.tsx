import JournalCard from '@/components/JournalCard';
import SectionPage from '@/components/SectionPage';
import Sheet from '@/components/pages/Sheet';
import styles from '@/components/pages/pages.module.css';
import { getJournalMetadata } from '@/lib/journal';
import { hotspots } from '@/lib/studioHotspots';

// The journal's entries, newest first, as a ruled list, and the sign-up box under them.
export default async function JournalList() {
  const allEntries = await getJournalMetadata();
  return (
    <SectionPage tint="journal" title="Journal" line={hotspots.find((s) => s.id === 'journal')?.line}>
      <Sheet tint="journal" page>
        {allEntries.length === 0
          ? <p className={styles.more}>No entries yet. Check back soon.</p>
          : (
            <ul className={styles.entries}>
              {allEntries.map((entry) => <li key={entry.slug}><JournalCard entry={entry} /></li>)}
            </ul>
          )}
        {/* Substack Subscription */}
        <div className={styles.signup}>
          <iframe src="https://visheshvsingh.substack.com/embed" title="Subscribe on Substack" scrolling="no" />
        </div>
      </Sheet>
    </SectionPage>
  );
}
