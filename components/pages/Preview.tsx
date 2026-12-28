// The picture of a project or a journal entry, always 16:9. Without one: a plain plate with the name.
import styles from './pages.module.css';

export default function Preview({ image, title }: { image?: string; title?: string }) {
  return (
    <span className={styles.preview} aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {image ? <img src={image} alt="" width={960} height={540} loading="lazy" decoding="async" /> : title}
    </span>
  );
}
