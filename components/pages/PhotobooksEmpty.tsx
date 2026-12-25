// What the Photobooks page says while there is no book to show. The 3D room shows the same sheet.
import { Motif } from '@/components/Motif';
import styles from './pages.module.css';

export default function PhotobooksEmpty() {
  return (
    <div className={styles.sheet} data-sheet data-tint="photobooks">
      <header className={styles.band}>
        <div className={styles.bandIn}>
          <div className={styles.words}>
            <h1>Photobooks</h1>
            <p>Coming Soon</p>
          </div>
          <Motif of="photobooks" className={styles.object} />
        </div>
      </header>
      <div className={styles.body}>
        <p>A curated collection of visual stories and memories, bound and preserved.</p>
      </div>
    </div>
  );
}
