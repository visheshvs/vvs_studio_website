// What the Photo Gallery page says while no photo hangs on the gallery wall. The 3D room shows the same sheet.
import Sheet from './Sheet';
import styles from './pages.module.css';

export default function PhotosEmpty({ page }: { page?: boolean }) {
  return (
    <Sheet tint="photos" title="Photo Gallery" line="Coming Soon" page={page}>
      <p className={`${styles.lead} ${page ? styles.rule : ''}`}>Single photographs, framed and hung on the wall of the studio.</p>
    </Sheet>
  );
}
