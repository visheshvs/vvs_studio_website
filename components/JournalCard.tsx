// One entry in the journal's list: a ruled row with its date, its title and its first words.
import Link from 'next/link';
import { JournalMetadata } from '@/types/journal';
import { formatJournalDate } from '@/lib/journalDate';
import styles from './pages/pages.module.css';

export default function JournalCard({ entry }: { entry: JournalMetadata }) {
  const isExternal = !!entry.externalLink;
  return (
    <Link
      href={entry.externalLink || `/journal/${entry.slug}`}
      target={isExternal ? '_blank' : undefined}
      rel={isExternal ? 'noopener noreferrer' : undefined}
      className={styles.entry}
    >
      <time dateTime={entry.date}>{formatJournalDate(entry.date)}</time>
      {entry.title && <h2>{entry.title}</h2>}
      <div>
        {entry.excerpt && <p>{entry.excerpt}</p>}
        {isExternal && <small>Read on Substack</small>}
      </div>
    </Link>
  );
}
