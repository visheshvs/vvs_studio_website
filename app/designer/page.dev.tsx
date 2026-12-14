import NewBook from '@/components/photobook/NewBook';
import styles from '@/components/photobook/designer.module.css';
import { shapeName } from '@/lib/photobook/model';
import { listDrafts } from '@/lib/photobook/store';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

export default async function DesignerHome() {
  const books = await listDrafts();
  return (
    <main className={styles.home}>
      <h1>Designer</h1>
      <ul>
        {books.map((book) => (
          <li key={book.slug}>
            <Link href={`/designer/${book.slug}`}>{book.title}</Link> · {shapeName(book.shape)} · {book.pages.length} pages
          </li>
        ))}
      </ul>
      <NewBook />
    </main>
  );
}
