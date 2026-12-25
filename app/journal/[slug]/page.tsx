import { notFound } from 'next/navigation';
import { getJournalEntry, getAllJournalSlugs } from '@/lib/journal';
import { formatJournalDate, getJournalYear } from '@/lib/journalDate';
import Link from 'next/link';
import JournalText from '@/components/JournalText';
import SectionPage from '@/components/SectionPage';
import styles from '@/components/room3d/journal.module.css';

interface JournalEntryPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  const slugs = await getAllJournalSlugs();
  return slugs.map((slug) => ({ slug }));
}

export default async function JournalEntryPage({ params }: JournalEntryPageProps) {
  const { slug } = await params;
  const entry = await getJournalEntry(slug);

  if (!entry) {
    notFound();
  }

  return (
    <SectionPage tint="journal" inside>
      <div className={styles.table}>
        <div className={`${styles.notebook} ${styles.ink}`} data-single>
          <article className={`${styles.sheetPage} ${styles.dots}`}>
            <Link href="/journal" className={styles.backLink}><span aria-hidden="true">&larr;</span> Back to Journal</Link>
            <header>
              <time dateTime={entry.date}>{formatJournalDate(entry.date)}</time>
              {entry.title && <h1>{entry.title}</h1>}
            </header>
            <div className={styles.prose}><JournalText source={entry.content} /></div>
            <footer><span>{entry.title}</span><span>{getJournalYear(entry.date)}</span></footer>
          </article>
        </div>
      </div>
    </SectionPage>
  );
}
