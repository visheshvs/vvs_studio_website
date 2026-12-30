'use client';
// On a section's own page: a visitor of the Pages view goes on to the same section in it, where all
// seven are one page.
import { useRouter } from 'next/navigation';
import { useLayoutEffect, useSyncExternalStore } from 'react';
import { onViewChange, pagesKept } from '@/lib/useViewMode';

export default function ToPages({ place }: { place: string }) {
  const router = useRouter();
  const plain = useSyncExternalStore(onViewChange, pagesKept, () => false);
  useLayoutEffect(() => { if (plain) router.replace('/#' + place); }, [plain, place, router]);
  return null;
}
