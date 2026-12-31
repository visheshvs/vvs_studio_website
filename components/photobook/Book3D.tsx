// A photobook standing up, in CSS 3D: its covers, its spine and the edges of its pages. It is as large
// as --s says (the longer side of a book); --turn is how far it is turned.
import type { CSSProperties } from 'react';
import { spineWidth, type Photobook } from '@/lib/photobook/model';
import { PageView, SpineView } from './PageView';
import styles from './shelf.module.css';

export default function Book3D({ book, photoBase }: { book: Photobook; photoBase: string }) {
  const ratio = book.shape.w / book.shape.h;
  return (
    <div className={styles.book} data-soft={book.cover === 'soft' || undefined} style={{ '--w': Math.min(1, ratio), '--h': Math.min(1, 1 / ratio), '--thick': `${Math.min(2.6, 0.9 + spineWidth(book) * 4) / 25}` } as CSSProperties}>
      <div className={styles.rear}><PageView book={book} side="back" photoBase={photoBase} /></div>
      <div className={styles.edges} /><div className={styles.edges} data-top /><div className={styles.edges} data-foot />
      <div className={styles.spine}><SpineView spine={book.spine} /></div>
      <div className={styles.front}><PageView book={book} side="front" photoBase={photoBase} /></div>
    </div>
  );
}

// In the Pages view's window, beside the list: the book turns in when its entry is pointed at.
export function BookPreview(props: { book: Photobook; photoBase: string }) {
  return <div className={styles.preview}><div className={styles.stands}><Book3D {...props} /></div></div>;
}
