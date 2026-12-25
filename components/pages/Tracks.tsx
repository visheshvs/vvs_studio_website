// The studio's own recordings on the DJ Sets page. Nothing is loaded until one is played, and
// nothing is shown while there are none.
import { getTracks } from '@/lib/musicStore';
import styles from './pages.module.css';

export default async function Tracks() {
  const tracks = await getTracks();
  if (!tracks.length) return null;
  return (
    <ul className={styles.tracks}>
      {tracks.map((t) => (
        <li key={t.file}>
          <h3>{t.title}</h3>
          {t.note && <p>{t.note}</p>}
          <audio controls preload="none" src={t.src} aria-label={t.title} />
        </li>
      ))}
    </ul>
  );
}
