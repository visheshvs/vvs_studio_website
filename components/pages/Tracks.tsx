// Vishesh's own DJ sets on the DJ Sets page (they can be put on the turntable too). Nothing is loaded until one is played, and
// nothing is shown while there are none.
import { getTracks } from '@/lib/musicStore';
import styles from './pages.module.css';

export default async function Tracks() {
  const tracks = (await getTracks()).filter((t) => t.set);
  if (!tracks.length) return null;
  return (
    <ul className={styles.tracks}>
      {tracks.map((t) => (
        <li key={t.file}>
          <h3>{t.title}</h3>
          {t.note && <p>{t.note}</p>}
          <audio controls controlsList="nodownload" preload="none" src={t.src} aria-label={t.title} />
        </li>
      ))}
    </ul>
  );
}
