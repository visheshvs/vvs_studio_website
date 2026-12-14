'use client';

import { useState } from 'react';
import type { Photobook } from '@/lib/photobook/model';

export default function PublishButtons({ book, initial }: { book: Photobook; initial: string | null }) {
  const [publishedAt, setPublishedAt] = useState(initial);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  async function run(method: 'POST' | 'DELETE', question: string, done: string) {
    if (!window.confirm(question)) return;
    setBusy(true);
    setNote('Working…');
    try {
      const res = await fetch(`/api/photobooks/${book.slug}/publish`, { method, body: method === 'POST' ? JSON.stringify(book) : undefined });
      if (!res.ok) return setNote(await res.text());
      setPublishedAt((await res.json()).publishedAt);
      setNote(done);
    } catch {
      setNote('Could not reach the site on your Mac');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        disabled={busy}
        onClick={() => run('POST', 'Publish this photobook? Its photos are uploaded to your public Cloudflare bucket.', 'Ready. It goes live when the site is next pushed.')}
      >
        {publishedAt ? 'Publish changes' : 'Publish'}
      </button>
      {publishedAt && (
        <button disabled={busy} onClick={() => run('DELETE', 'Take this photobook down? Its public photos are removed now.', 'Unpublished. Push the site to remove the page.')}>
          Unpublish
        </button>
      )}
      {note && <span role="status">{note}</span>}
    </>
  );
}
