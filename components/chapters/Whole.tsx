'use client';
import { useEffect, useRef, type KeyboardEvent } from 'react';
import { nameOf, whereWhen, type Hung } from '@/lib/galleryWall';
import styles from '@/components/pages-view.module.css';

// One photo of the gallery as large as the window allows, with the way to the next.
export default function Whole({ photos, at, onTurn, onClose }: { photos: Hung[]; at: number; onTurn: (to: number) => void; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null), { photo, ...label } = photos[at];
  useEffect(() => { const el = box.current; if (el && !el.open) el.showModal(); }, []);
  const turn = (by: number) => onTurn((at + by + photos.length) % photos.length);
  const onKey = (e: KeyboardEvent) => { if (e.key === 'ArrowLeft') turn(-1); if (e.key === 'ArrowRight') turn(1); };
  return (
    <dialog ref={box} className={styles.whole} aria-label="Photo Gallery" onKeyDown={onKey} onClose={onClose}>
      <img key={photo.src} src={photo.src} width={photo.width} height={photo.height} alt={nameOf(label, at + 1)} style={{ backgroundImage: `url("${photo.small}")` }} onClick={() => box.current?.close()} />
      <div>
        <p aria-live="polite"><b>{label.title ?? whereWhen(label)}</b><span>{at + 1} of {photos.length}</span></p>
        {photos.length > 1 && <><button type="button" onClick={() => turn(-1)}>Previous</button><button type="button" onClick={() => turn(1)}>Next</button></>}
        <button type="button" onClick={() => box.current?.close()}>Close</button>
      </div>
    </dialog>
  );
}
