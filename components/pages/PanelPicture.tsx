'use client';

// The still picture in a room panel, by day or by evening.
import { eveningMedia } from '@/lib/light';
import { useLight } from '@/lib/useLight';

export default function PanelPicture({ day, evening, at }: { day: string; evening: string; at: string }) {
  const { choice } = useLight();
  return (
    <picture>
      <source data-evening="" media={eveningMedia(choice)} srcSet={evening} suppressHydrationWarning />
      <img src={day} alt="" style={{ objectPosition: at }} />
    </picture>
  );
}
