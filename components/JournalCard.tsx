// One entry in the journal's list: a ruled row with its picture, its date, its title and its first words.
import Link from 'next/link';
import { JournalMetadata } from '@/types/journal';
import { formatJournalDate } from '@/lib/journalDate';
import Preview from './pages/Preview';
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
      <Preview image={entry.image} title={entry.title} />
      <div>
        <time dateTime={entry.date}>{formatJournalDate(entry.date)}</time>
        {entry.title && <h2>{entry.title}</h2>}
        {entry.excerpt && <p>{entry.excerpt}</p>}
        {isExternal && <small>Read on Substack</small>}
      </div>
    </Link>
  );
}
