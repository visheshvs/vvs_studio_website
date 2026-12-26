// What the Journal page says: its entries, newest first, as a ruled list, and the sign-up box under them.
import JournalCard from '@/components/JournalCard';
import { getJournalMetadata } from '@/lib/journal';
import Sheet from './Sheet';
import styles from './pages.module.css';

export default async function JournalContent() {
  const entries = await getJournalMetadata();
  return (
    <Sheet tint="journal" page>
      {entries.length === 0
        ? <p className={styles.more}>No entries yet. Check back soon.</p>
        : <ul className={styles.entries}>{entries.map((entry) => <li key={entry.slug}><JournalCard entry={entry} /></li>)}</ul>}
      <div className={styles.signup}>
        <iframe src="https://visheshvsingh.substack.com/embed" title="Subscribe on Substack" scrolling="no" loading="lazy" />
      </div>
    </Sheet>
  );
}
