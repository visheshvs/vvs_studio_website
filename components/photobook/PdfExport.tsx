'use client';

import { useRef, useState } from 'react';
import type { Photobook } from '@/lib/photobook/model';
import { exportWarnings } from '@/lib/photobook/export';
import { bookPdf } from './pdfRender';
import styles from './designer.module.css';

export default function PdfExport({ book }: { book: Photobook }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [note, setNote] = useState('');
  const [link, setLink] = useState('');
  const [busy, setBusy] = useState(false);
  const warnings = exportWarnings(book);

  async function run() {
    setBusy(true);
    setLink('');
    try {
      const pdf = new Blob([(await bookPdf({ book, originals: `/api/photobooks/${book.slug}/originals`, host: dialog.current! }, setNote)) as BlobPart], { type: 'application/pdf' });
      const res = await fetch(`/api/photobooks/${book.slug}/export`, { method: 'POST', body: pdf });
      if (!res.ok) throw new Error(await res.text());
      setLink(URL.createObjectURL(pdf));
      setNote(`Saved as ${(await res.json()).file}`);
    } catch (error) {
      setNote(`Export failed: ${error instanceof Error ? error.message : 'unknown error'}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button onClick={() => { setNote(''); setLink(''); dialog.current?.showModal(); }}>Export PDF</button>
      <dialog ref={dialog} className={styles.dialog}>
        <h2>Export PDF</h2>
        <p>Front cover, inside pages and back cover, made from your original photos.</p>
        {warnings.length > 0 && (
          <ul>
            {warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        )}
        <p role="status">{note}</p>
        {link && <p><a href={link} download={`${book.slug}.pdf`}>Download a copy</a></p>}
        <div>
          <button disabled={busy} onClick={run}>{busy ? 'Working…' : 'Make PDF'}</button>
          <button disabled={busy} onClick={() => dialog.current?.close()}>Close</button>
        </div>
      </dialog>
    </>
  );
}
