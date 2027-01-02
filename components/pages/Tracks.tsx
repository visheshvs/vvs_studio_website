// Vishesh's own DJ sets on the DJ Sets page (they can be put on the turntable too). Nothing is loaded until one is played, and
// nothing is shown while there are none. A recording that is hidden from the site is not among them (getTracks).
import { getTracks } from '@/lib/musicStore';
import SetPlayer from './SetPlayer';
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
          <SetPlayer track={t} />
        </li>
      ))}
    </ul>
  );
}
