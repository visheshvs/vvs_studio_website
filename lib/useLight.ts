'use client';

import { useSyncExternalStore } from 'react';
import { DARK, lightChoice, onLightChange, type LightChoice } from './light';

// `choice` is null while the system decides; `light` is what shows.
export function useLight(): { choice: LightChoice | null; light: LightChoice } {
  const choice = useSyncExternalStore(onLightChange, lightChoice, () => null);
  const dark = useSyncExternalStore(onLightChange, () => window.matchMedia(DARK).matches, () => false);
  return { choice, light: choice ?? (dark ? 'evening' : 'day') };
}
