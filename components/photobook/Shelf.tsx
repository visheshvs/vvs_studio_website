import Link from 'next/link';
import { spineWidth, type Photobook } from '@/lib/photobook/model';
import { Motif } from '@/components/Motif';
import sheet from '@/components/pages/pages.module.css';
import { PageView, SpineView } from './PageView';
import styles from './shelf.module.css';

export type ShelfItem = { book: Photobook; draft: boolean; photoBase: string };

const HEIGHT = 17; // rem, for the tallest shape

export default function Shelf({ items }: { items: ShelfItem[] }) {
  return (
    <div className={sheet.sheet}>
      <header className={sheet.band}>
        <div className={sheet.bandIn}>
          <div className={sheet.words}>
            <h1>Photobooks</h1>
            <p>Visual stories, bound and preserved.</p>
          </div>
          <Motif of="photobooks" className={sheet.object} />
        </div>
      </header>
      <div className={sheet.body}>
      <ul className={styles.shelf}>
        {items.map(({ book, draft, photoBase }) => {
          const ratio = book.shape.w / book.shape.h;
          const height = ratio > 1.2 ? HEIGHT / Math.sqrt(ratio) : HEIGHT;
          const thickness = Math.min(2.6, 0.9 + spineWidth(book) * 4); // rem
          return (
            <li key={book.slug}>
              <Link href={`/photobooks/${book.slug}`} className={styles.item}>
                <div className={styles.stand} style={{ height: `${HEIGHT}rem` }}>
                  <div className={styles.book} style={{ height: `${height}rem`, width: `${height * ratio}rem`, ['--thick' as string]: `${thickness}rem` }}>
                    <div className={styles.rear} style={{ background: book.back.background }} />
                    <div className={styles.edges} />
                    <div className={styles.spine}>
                      <SpineView spine={book.spine} />
                    </div>
                    <div className={styles.front}>
                      <PageView book={book} side="front" photoBase={photoBase} />
                    </div>
                  </div>
                </div>
                <div className={styles.label}>
                  <span>{book.title}</span>
                  <small>{book.pages.length} pages{draft ? ' · Draft' : ''}</small>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
      </div>
    </div>
  );
}
