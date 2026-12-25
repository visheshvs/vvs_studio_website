import Link from 'next/link';
import SectionPage from '@/components/SectionPage';
import styles from '@/components/pages/pages.module.css';

// The page that is not there, after Magritte.
export default function NotFound() {
  return (
    <SectionPage title="404">
      <p className={styles.stand} lang="fr">C&apos;est si n&apos;est pas un page</p>
      <Link href="/" className={styles.link}>Back to home</Link>
    </SectionPage>
  );
}
