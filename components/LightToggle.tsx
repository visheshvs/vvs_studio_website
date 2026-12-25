'use client';
// Day and evening as one switch, for narrow windows (wide ones have room for the two words). The
// sun slides across and a shadow moves over it, which makes it the moon.
import type { LightChoice as Light } from '@/lib/light';
import styles from './light-toggle.module.css';

export default function LightToggle({ light, onLight }: { light: Light | null; onLight: (light: Light) => void }) {
  const evening = light === 'evening';
  return (
    <button type="button" role="switch" className={styles.toggle} aria-checked={evening} aria-label="Evening light" onClick={() => onLight(evening ? 'day' : 'evening')}>
      <span className={styles.track} aria-hidden="true"><i className={styles.star} /><i className={styles.star} /><span className={styles.knob}><i /></span></span>
    </button>
  );
}
