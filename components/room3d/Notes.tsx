'use client';
// The Journal on the studio computer: a notes app. The list of entries on the left, the chosen one on
// the right. One that lives on Substack shows its first words and the way there.
import type { ReactNode } from 'react';
import type { JournalItem } from '@/lib/roomJournal';
import styles from './apps.module.css';

type Props = { items: JournalItem[]; pages: Record<string, ReactNode>; open: string | null; onOpen: (slug: string | null) => void };

export default function Notes({ items, pages, open, onOpen }: Props) {
  // In a wide window something is always chosen; in a narrow one the list comes first.
  const shown = items.find((item) => item.slug === open) ?? items[0];
  if (!shown) return <p className={styles.empty}>No entries yet. Check back soon.</p>;
  return (
    <div className={styles.app}>
      <div className={styles.notes} data-reading={open !== null || undefined}>
        <nav className={styles.side} data-scrolls aria-label="Entries">
          <ul>
            {items.map((item) => (
              <li key={item.slug}>
                <button type="button" aria-current={item === shown || undefined} onClick={() => onOpen(item.slug)}>
                  <b>{item.title}</b><span><time>{item.date}</time> {item.line}</span>
                </button>
              </li>
            ))}
          </ul>
        </nav>
        <article key={shown.slug} className={styles.note} data-scrolls>
          <button type="button" className={styles.back} onClick={() => onOpen(null)}>All entries</button>
          <time>{shown.date}</time>
          <h3>{shown.title}</h3>
          {shown.external ? (
            <>
              {shown.line && <p>{shown.line}</p>}
              <p><a href={shown.href} target="_blank" rel="noopener noreferrer">Read it on Substack</a></p>
            </>
          ) : <div className={styles.text}>{pages[shown.slug]}</div>}
        </article>
      </div>
    </div>
  );
}
