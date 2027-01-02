'use client';
// The Photo library page: the whole library, what each photo is and where it is used. It only shows;
// photos are added and taken out in the editors themselves.
import Link from 'next/link';
import { useState } from 'react';
import { LibraryFilter, useLibraryFilter } from '@/components/designer/LibraryPicker';
import styles from '@/components/designer/library.module.css';
import { roomTaken, sizeWords, titleOf, type LibraryEntry, type Use } from '@/lib/designerLibraryView';

const KIND: Record<Use['source'], string> = { book: 'Photobook', wall: 'Gallery wall', room: 'Room' };
const many = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

export default function PhotoLibrary({ photos }: { photos: LibraryEntry[] }) {
  const filter = useLibraryFilter(photos);
  const [note, setNote] = useState('');

  // Only a photobook's folder can be opened from here: it is the one folder the Designer already opens.
  async function reveal(use: Use) {
    setNote('');
    const response = await fetch(`/api/photobooks/${use.slug}/reveal`, { method: 'POST' }).catch(() => null);
    if (!response?.ok) setNote(`The folder of “${use.from}” could not be opened in Finder.`);
  }

  return (
    <main className={styles.page}>
      <h1>Photo library</h1>
      <p className={styles.lead}>
        {photos.length
          ? `${many(photos.length, 'photo')} on this Mac. The originals take ${sizeWords(roomTaken(photos))}. Any of them can be used again in a photobook, on the gallery wall or in the room, with the “From your library” button there.`
          : 'There are no photos on this Mac yet. A photo shows up here once it has been added to a photobook, the gallery wall or the room.'}
      </p>
      {photos.length > 0 && (
        <LibraryFilter photos={photos} filter={filter}>
          <p role="status">{filter.shown.length === photos.length ? 'Showing all of them' : `Showing ${filter.shown.length} of ${photos.length}`}</p>
        </LibraryFilter>
      )}
      {note && <p className={styles.note} role="alert">{note}</p>}
      {photos.length > 0 && !filter.shown.length && <p className={styles.none}>No photo matches. Clear the field, or switch a chip off.</p>}
      <ul className={styles.cards}>
        {filter.shown.map((photo) => (
          <li key={photo.id} className={styles.card}>
            <a href={photo.full} target="_blank" rel="noreferrer" title="Open the original in a new tab"><img src={photo.thumb} alt={`Open the original of ${titleOf(photo)}`} loading="lazy" decoding="async" /></a>
            <h2>{titleOf(photo)}</h2>
            <p>
              {titleOf(photo) !== photo.name && <>{photo.name}<br /></>}
              {photo.width && photo.height ? `${photo.width} × ${photo.height} pixels` : 'Size in pixels not known'}, {sizeWords(photo.bytes)}
              {photo.copies > 1 && `, ${photo.copies} copies on this Mac`}
            </p>
            <ul>
              {photo.uses.map((use, i) => (
                <li key={i}>
                  <span>{KIND[use.source]}: </span>
                  <Link href={use.href}>{use.source === 'book' ? use.from : use.source === 'wall' ? 'The wall' : 'Pictures for the room'}</Link>
                  {use.detail && <span>, {use.detail}</span>}
                  {use.source === 'book' && use.slug && <button type="button" onClick={() => reveal(use)}>Show the book’s folder in Finder</button>}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </main>
  );
}
