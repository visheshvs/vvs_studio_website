import Link from 'next/link';
import { Playwrite_FR_Trad } from 'next/font/google';
import styles from './not-found.module.css';

const magritteScript = Playwrite_FR_Trad({
  weight: '400',
  display: 'swap',
});

export default function NotFound() {
  return (
    <main className={styles.wall}>
      <Link href="/" className={styles.back}><span aria-hidden="true">&larr;</span> Step Back</Link>

      {/* A framed painting on the studio's wall, after Magritte. */}
      <div className={styles.frame}>
        <div className={styles.canvas}>
          <h1 className={styles.code}><span>&lt;</span>404<span>&gt;</span></h1>
          <p className={magritteScript.className}>C&apos;est si n&apos;est pas un page</p>
        </div>
      </div>

      <Link href="/" className={styles.home}>Back to home</Link>
    </main>
  );
}
