import { LOGO_BOX, LOGO_HALVES } from '@/lib/logo';
import styles from './room3d.module.css';

// The VVS mark as the sign of waiting: while `busy`, its two halves light up in turn. At rest it
// is the mark as it is drawn everywhere else (Logo.tsx).
export default function Mark({ size = 18, busy = false, className }: { size?: number; busy?: boolean; className?: string }) {
  return (
    <svg viewBox={LOGO_BOX} width={size} height={size} aria-hidden="true" className={className} data-busy={busy || undefined} style={{ flex: 'none' }}>
      {LOGO_HALVES.map((half) => <path key={half} d={half} fill="currentColor" className={styles.half} />)}
    </svg>
  );
}
