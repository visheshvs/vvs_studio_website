'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

// Retries a missing backup as soon as the list is opened.
export function Backup({ slug, backedUp }: { slug: string; backedUp: boolean }) {
  const router = useRouter();
  const [note, setNote] = useState(backedUp ? 'Backed up privately' : 'Backing up…');
  const tried = useRef(false);

  useEffect(() => {
    if (backedUp) return setNote('Backed up privately');
    if (tried.current) return;
    tried.current = true;
    fetch(`/api/photobooks/${slug}/backup`, { method: 'POST' })
      .then((res) => res.json())
      .then(({ backup }) => {
        setNote(backup === 'saved' ? 'Backed up privately' : backup === 'not-set-up' ? 'Backup not set up' : 'Backup failed');
        router.refresh();
      })
      .catch(() => setNote('Backup failed'));
  }, [slug, backedUp, router]);

  return <span>{note}</span>;
}

export function ShowInFinder({ slug }: { slug: string }) {
  return <button onClick={() => fetch(`/api/photobooks/${slug}/reveal`, { method: 'POST' })}>Show folder on this Mac</button>;
}
