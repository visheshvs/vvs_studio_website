// "Waiting to go live" (lib/designerWaiting.ts): the first thing on the Designer's first page.
import Link from 'next/link';
import { STEP_NAME, summary, type Waiting as Item } from '@/lib/designerWaiting';
import type { Git } from '@/lib/designerWaitingStore';
import styles from './waiting.module.css';

const day = (iso: string) => new Date(iso).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });

export default function Waiting({ items, git }: { items: Item[]; git: Git }) {
  const needsPush = items.some((i) => i.step === 'push');
  return (
    <section className={styles.waiting} id="waiting" aria-labelledby="waiting-title">
      <header>
        <h2 id="waiting-title">Waiting to go live</h2>
        <p>{summary(items.length)}</p>
      </header>
      {items.length > 0 && (
        <ul className={styles.list}>
          {items.map((item) => (
            <li key={item.id}>
              <span className={styles.step} data-step={item.step}>{STEP_NAME[item.step]}</span>
              <span className={styles.text}>
                {item.text}
                {item.more && item.more.length > 0 && (
                  <details>
                    <summary>Show which</summary>
                    <ul>{item.more.map((line, n) => <li key={n}>{line}</li>)}</ul>
                  </details>
                )}
              </span>
              {item.href && <Link className={styles.go} href={item.href}>{item.go ?? 'Open'}</Link>}
            </li>
          ))}
        </ul>
      )}
      {needsPush && <p className={styles.note}>“Needs a push” means the files are ready, and the site changes once the code is committed, pushed to GitHub and merged into master.</p>}
      <p className={styles.note}>
        {git.known && git.seen
          ? `Compared with GitHub as this Mac last saw it (the newest change it knows there is from ${day(git.seen)}). Nothing is fetched to make this list, so a push or merge made somewhere else since then is not counted.`
          : 'This copy of the site does not know what GitHub has, so this list cannot say which files and commits are live.'}
      </p>
    </section>
  );
}
