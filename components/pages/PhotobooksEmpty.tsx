// What the Photobooks page says while there is no book to show. The 3D room shows the same sheet.
import Sheet from './Sheet';
import styles from './pages.module.css';

export default function PhotobooksEmpty({ page }: { page?: boolean }) {
  return (
    <Sheet tint="photobooks" title="Photobooks" line="Coming Soon" page={page}>
      <p className={`${styles.lead} ${page ? styles.rule : ''}`}>A curated collection of visual stories and memories, bound and preserved.</p>
    </Sheet>
  );
}
