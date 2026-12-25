import JournalCard from '@/components/JournalCard';
import SectionPage from '@/components/SectionPage';
import styles from '@/components/room3d/journal.module.css';
import { getJournalMetadata } from '@/lib/journal';

// The notebook from the studio's round table, open: the sign-up box is taped to the left page and
// the entries are listed on the right one.
export default async function JournalList() {
  const allEntries = await getJournalMetadata();

  return (
    <SectionPage tint="journal">
      <div className={styles.table}>
        <div className={`${styles.notebook} ${styles.ink}`} data-open>
          <div className={`${styles.coverPage} ${styles.dots}`}>
            <div className={styles.stay}>
              <h1>Journal</h1>
              {/* Substack Subscription */}
              <div className={`${styles.slip} ${styles.tape}`}>
                <iframe src="https://visheshvsingh.substack.com/embed" title="Subscribe on Substack" width="480" height="300" scrolling="no" />
              </div>
            </div>
          </div>
          <div className={`${styles.entries} ${styles.dots}`}>
            {allEntries.length === 0
              ? <p className={styles.none}>No entries yet. Check back soon.</p>
              : allEntries.map((entry) => <JournalCard key={entry.slug} entry={entry} />)}
          </div>
        </div>
      </div>
    </SectionPage>
  );
}
