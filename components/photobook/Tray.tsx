'use client';

import { useState } from 'react';
import LibraryPicker from '@/components/designer/LibraryPicker';
import { PACES, photoUses, type Pace } from '@/lib/photobook/layout';
import type { Photo, Photobook } from '@/lib/photobook/model';
import styles from './designer.module.css';

export const PHOTO = 'application/x-photo-id';

type Props = {
  book: Photobook;
  photoBase: string;
  busy: string;
  onUpload: (files: File[]) => void;
  onPlace: (photo: Photo) => void;
  onLayOut: (photoIds: string[], pace: Pace) => void;
};

// The book's photos, which of them are placed, and making pages from several at once.
export default function Tray({ book, photoBase, busy, onUpload, onPlace, onLayOut }: Props) {
  const [unusedOnly, setUnusedOnly] = useState(false);
  const [chosen, setChosen] = useState<string[] | null>(null); // while choosing photos to lay out
  const [pace, setPace] = useState<Pace>('mixed');
  const uses = photoUses(book);
  const unused = book.photos.filter((p) => !uses.has(p.id));
  const shown = unusedOnly ? unused : book.photos;
  const ready = book.photos.filter((p) => chosen?.includes(p.id)).map((p) => p.id);

  return (
    <aside className={styles.tray}>
      <label className={styles.upload}>
        Add photos
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          hidden
          onChange={(e) => {
            onUpload([...(e.target.files ?? [])]);
            e.target.value = '';
          }}
        />
      </label>
      {/* Photos that are already on this Mac, in another book, on the wall or in the room: they come in as dropped files do. */}
      <div className={styles.library}><LibraryPicker onPick={onUpload} disabled={Boolean(busy)} /></div>
      {book.photos.length > 0 && (
        <button className={styles.wide} aria-pressed={chosen !== null} onClick={() => setChosen(chosen ? null : unused.map((p) => p.id))}>Auto-layout</button>
      )}
      {chosen ? (
        <div className={styles.auto}>
          <p>Choose photos. They go on your blank pages first, then on new pages at the end.</p>
          <select aria-label="How full the pages are" value={pace} onChange={(e) => setPace(e.target.value as Pace)}>
            {PACES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
          <button className={styles.wide} disabled={!ready.length} onClick={() => { onLayOut(ready, pace); setChosen(null); }}>Lay out {ready.length} photo{ready.length === 1 ? '' : 's'}</button>
          <button className={styles.wide} onClick={() => setChosen(ready.length ? [] : book.photos.map((p) => p.id))}>{ready.length ? 'Choose none' : 'Choose all'}</button>
        </div>
      ) : (
        <p>{busy || 'Or drop files anywhere. Click or drag a photo to place it.'}</p>
      )}
      {book.photos.length > 0 && <label><input type="checkbox" checked={unusedOnly} onChange={(e) => setUnusedOnly(e.target.checked)} /> Only unused ({unused.length})</label>}
      {shown.map((photo) => {
        const count = uses.get(photo.id) ?? 0;
        return (
          <button
            key={photo.id}
            className={styles.photo}
            title={photo.name}
            data-used={count > 0}
            aria-pressed={chosen ? chosen.includes(photo.id) : undefined}
            draggable={!chosen}
            onDragStart={(e) => e.dataTransfer.setData(PHOTO, photo.id)}
            onClick={() => (chosen ? setChosen(chosen.includes(photo.id) ? chosen.filter((id) => id !== photo.id) : [...chosen, photo.id]) : onPlace(photo))}
          >
            <img src={`${photoBase}/${photo.id}.jpg`} alt={photo.name} draggable={false} />
            {count > 0 && <span>{count > 1 ? `Used ${count} times` : 'Used'}</span>}
          </button>
        );
      })}
    </aside>
  );
}
