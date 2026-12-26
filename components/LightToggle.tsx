'use client';
// Day and evening on narrow windows: one small sign like its neighbours, a sun by day and a moon in
// the evening. (Wide windows have room for the two words.)
import type { LightChoice as Light } from '@/lib/light';
import { MoonIcon, SunIcon } from './room3d/Icons';
import styles from './light-toggle.module.css';

export default function LightToggle({ light, onLight }: { light: Light | null; onLight: (light: Light) => void }) {
  const evening = light === 'evening';
  return (
    <button type="button" role="switch" className={styles.toggle} aria-checked={evening} aria-label="Evening light" title={evening ? 'Evening' : 'Day'} onClick={() => onLight(evening ? 'day' : 'evening')}>
      {evening ? <MoonIcon /> : <SunIcon />}
    </button>
  );
}
