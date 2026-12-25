'use client';
// On a section's own page: a visitor of the plain view goes on to the same section in it, where all
// six are one page.
import { useRouter } from 'next/navigation';
import { useLayoutEffect, useSyncExternalStore } from 'react';
import { onViewChange, plainKept } from '@/lib/useViewMode';

export default function ToPlain({ place }: { place: string }) {
  const router = useRouter();
  const plain = useSyncExternalStore(onViewChange, plainKept, () => false);
  useLayoutEffect(() => { if (plain) router.replace('/#' + place); }, [plain, place, router]);
  return null;
}
