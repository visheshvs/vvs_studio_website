'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { bookProblems, placeName, type Problem } from '@/lib/photobook/check';
import type { Photobook } from '@/lib/photobook/model';
import styles from './designer.module.css';

// The server publishes the saved draft, so the Designer passes `saveFirst`. With `onGo` a problem leads to its page.
type Props = { book: Photobook; initial: string | null; saveFirst?: () => Promise<boolean>; onGo?: (where: Problem['where']) => void };

export default function PublishButtons({ book, initial, saveFirst, onGo }: Props) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [publishedAt, setPublishedAt] = useState(initial);
  const [publishing, setPublishing] = useState(false); // the dialog was opened to publish, not only to check
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const problems = bookProblems(book);

  async function run(method: 'POST' | 'DELETE', done: string) {
    setBusy(true);
    setNote('Working…');
    try {
      if (method === 'POST' && saveFirst && !(await saveFirst())) return setNote('Not published, because the draft could not be saved');
      const res = await fetch(`/api/photobooks/${book.slug}/publish`, { method });
      if (!res.ok) return setNote(await res.text());
      setPublishedAt((await res.json()).publishedAt);
      setNote(done);
      router.refresh();
    } catch {
      setNote('Could not reach the site on your Mac');
    } finally {
      setBusy(false);
    }
  }

  const open = (toPublish: boolean) => {
    setPublishing(toPublish);
    dialog.current?.showModal();
  };

  return (
    <>
      {onGo && <button onClick={() => open(false)}>Check book</button>}
      <button disabled={busy} onClick={() => open(true)}>{publishedAt ? 'Publish changes' : 'Publish'}</button>
      {publishedAt && (
        <button
          disabled={busy}
          onClick={() => window.confirm('Take this photobook down? Its public photos are removed now.') && run('DELETE', 'Unpublished. Push the site to remove the page.')}
        >
          Unpublish
        </button>
      )}
      {note && <span role="status">{note}</span>}
      <dialog ref={dialog} className={styles.dialog} aria-label={publishing ? 'Publish' : 'Check book'}>
        <h2>{problems.length ? `${problems.length} thing${problems.length > 1 ? 's' : ''} to look at` : 'Nothing to fix was found'}</h2>
        {problems.length > 0 && (
          <ul className={styles.problems}>
            {problems.map((p) => (
              <li key={`${p.where} ${p.text}`}>
                {onGo ? <button onClick={() => { dialog.current?.close(); onGo(p.where); }}>{placeName(p.where)}</button> : <b>{placeName(p.where)}</b>}
                <span>{p.text}</span>
              </li>
            ))}
          </ul>
        )}
        {publishing && <p>Publishing uploads the book’s photos to your public Cloudflare bucket.</p>}
        <div>
          {publishing && (
            <button
              disabled={busy}
              onClick={() => {
                dialog.current?.close();
                void run('POST', 'Ready. It goes live when the site is next pushed.');
              }}
            >
              {problems.length ? 'Publish anyway' : 'Publish'}
            </button>
          )}
          <button onClick={() => dialog.current?.close()}>{publishing ? 'Not now' : 'Close'}</button>
        </div>
      </dialog>
    </>
  );
}
