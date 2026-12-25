// What a page says, as one sheet. On its own page (`page`) the room panel beside it carries the
// title, so the sheet is only the words. Where the 3D room opens the same sheet over itself there
// is no panel, and the sheet carries its own title, line and margins.
import type { ReactNode } from 'react';
import styles from './pages.module.css';

type Props = { tint: string; title?: string; line?: ReactNode; page?: boolean; article?: boolean; children: ReactNode };

export default function Sheet({ tint, title, line, page, article, children }: Props) {
  const Tag = article ? 'article' : 'div';
  return (
    <Tag className={styles.sheet} data-sheet data-tint={page ? undefined : tint} data-page={page || undefined}>
      <div className={styles.in}>
        {!page && title && (
          <header className={styles.head}>
            <h1>{title}</h1>
            {line && <div className={styles.lede}>{line}</div>}
          </header>
        )}
        {children}
      </div>
    </Tag>
  );
}
