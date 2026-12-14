'use client';

import { useRef, useState } from 'react';
import { spineWidth, type Photobook } from '@/lib/photobook/model';
import { PRINTER, printWarnings } from '@/lib/photobook/print';
import { coverPdf, insidePdf } from './printRender';
import styles from './designer.module.css';

export default function PrintExport({ book }: { book: Photobook }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [spine, setSpine] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const width = Number(spine) > 0 ? Number(spine) : spineWidth(book);
  const warnings = printWarnings(book, width);

  async function run() {
    setBusy(true);
    try {
      const job = { book, originals: `/api/photobooks/${book.slug}/originals`, host: dialog.current! };
      const files = [
        { kind: 'pages', make: () => insidePdf(job, setNote) },
        { kind: 'cover', make: () => coverPdf(job, width, setNote) },
      ];
      let folder = '';
      for (const file of files) {
        const res = await fetch(`/api/photobooks/${book.slug}/print?kind=${file.kind}`, { method: 'POST', body: new Blob([(await file.make()) as BlobPart]) });
        if (!res.ok) throw new Error(await res.text());
        folder = (await res.json()).folder;
      }
      setNote(`Done. Two PDFs are in ${folder}`);
    } catch (error) {
      setNote(`Export failed: ${error instanceof Error ? error.message : 'unknown error'}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button onClick={() => { setNote(''); dialog.current?.showModal(); }}>Export for print</button>
      <dialog ref={dialog} className={styles.dialog}>
        <h2>Export for print</h2>
        <p>
          {PRINTER.dpi} dpi, {PRINTER.bleed} in bleed, RGB colour. These are common print-shop values: check them and the spine width with your printer before ordering.
        </p>
        <label>
          Spine width (in)
          <input type="number" step="0.01" placeholder={spineWidth(book).toFixed(3)} value={spine} onChange={(e) => setSpine(e.target.value)} />
        </label>
        {warnings.length > 0 && (
          <ul>
            {warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        )}
        <p role="status">{note}</p>
        <div>
          <button disabled={busy} onClick={run}>{busy ? 'Working…' : 'Make PDFs'}</button>
          <button disabled={busy} onClick={() => dialog.current?.close()}>Close</button>
        </div>
      </dialog>
    </>
  );
}
