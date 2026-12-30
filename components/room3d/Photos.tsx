'use client';
// The Photos on the studio computer: a photo library. The Photo Gallery and the photobooks on the left,
// their photos as a grid; a photo opens large, with the ones beside it an arrow key away.
import { useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import type { Album } from '@/lib/roomContent';
import styles from './apps.module.css';

export default function Photos({ albums, onFollow }: { albums: Album[]; onFollow: (e: MouseEvent, href: string) => void }) {
  const [album, setAlbum] = useState<string | null>(null); // null: all of them
  const [at, setAt] = useState<number | null>(null);       // the photo shown large
  const last = useRef(0);
  const book = albums.find((a) => a.slug === album);
  const photos = book ? book.photos : albums.flatMap((a) => a.photos);
  const choose = (slug: string | null) => { setAlbum(slug); setAt(null); };
  const step = (by: number) => { if (at !== null) setAt((at + by + photos.length) % photos.length); };
  const keys = (e: KeyboardEvent) => { if (at !== null && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); step(e.key === 'ArrowLeft' ? -1 : 1); } };
  if (!albums.length) return <p className={styles.empty}>The first photos are on their way.</p>;
  return (
    <div className={styles.app}>
      <div className={styles.photos} onKeyDown={keys}>
        <nav className={styles.side} data-scrolls aria-label="Albums">
          <ul>
            <li><button type="button" aria-current={!book || undefined} onClick={() => choose(null)}><b>All photos</b><span>{albums.reduce((n, a) => n + a.photos.length, 0)}</span></button></li>
            {albums.map((a) => <li key={a.slug}><button type="button" aria-current={a === book || undefined} onClick={() => choose(a.slug)}><b>{a.title}</b><span>{a.photos.length}</span></button></li>)}
          </ul>
        </nav>
        {at === null ? (
          <div className={styles.library} data-scrolls>
            <header><h3>{book?.title ?? 'All photos'}</h3>{book && <a href={book.href} onClick={(e) => onFollow(e, book.href)}>{book.open}</a>}</header>
            <ul>
              {photos.map((p, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <li key={p.src}><button type="button" ref={(el) => { if (el && i === last.current && document.activeElement === document.body) el.focus({ preventScroll: true }); }} aria-label={`Photo ${i + 1} of ${photos.length}${p.name ? ': ' + p.name : ''}`} onClick={() => { last.current = i; setAt(i); }}><img src={p.small ?? p.src} width={p.width} height={p.height} alt="" loading="lazy" /></button></li>
              ))}
            </ul>
          </div>
        ) : (
          <div className={styles.large}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img key={photos[at].src} src={photos[at].src} alt={`Photo ${at + 1} of ${photos.length}${photos[at].name ? ': ' + photos[at].name : book ? ', ' + book.title : ''}`} />
            {photos[at].line && <p>{photos[at].line}</p>}
            <div>
              <button type="button" autoFocus onClick={() => { last.current = at; setAt(null); }}>All photos</button>
              <button type="button" onClick={() => step(-1)}>Previous</button>
              <span>{at + 1} of {photos.length}</span>
              <button type="button" onClick={() => step(1)}>Next</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
