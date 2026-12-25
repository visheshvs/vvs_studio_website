import { LOGO, LOGO_BOX } from '@/lib/logo';

export default function Logo({ size = 18 }: { size?: number }) {
  return <svg viewBox={LOGO_BOX} width={size} height={size} aria-hidden="true" style={{ flex: 'none' }}><path d={LOGO} fill="currentColor" /></svg>;
}
