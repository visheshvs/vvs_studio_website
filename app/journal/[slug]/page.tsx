import { notFound } from 'next/navigation';
import { getJournalEntry, getAllJournalSlugs } from '@/lib/journal';
import { formatJournalDate } from '@/lib/journalDate';
import Link from 'next/link';
import JournalText from '@/components/JournalText';
import SectionPage from '@/components/SectionPage';
import Sheet from '@/components/pages/Sheet';
import styles from '@/components/pages/pages.module.css';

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
    <SectionPage tint="journal" inside title={entry.title ?? 'Journal'} line={entry.excerpt} meta={`Journal, ${formatJournalDate(entry.date)}`}>
      <Sheet tint="journal" page article>
        <Link href="/journal" className={`${styles.link} ${styles.back}`}>Back to Journal</Link>
        <div className={styles.rule}><div className={styles.text}><JournalText source={entry.content} /></div></div>
      </Sheet>
    </SectionPage>
  );
}
