// Heard in numbers (this Mac only): what the log holds, counted (statsOf in lib/listeningLog.ts).
// Every bar is plain HTML: its length is the count's share of the largest count beside it.
import Link from 'next/link';
import home from '@/components/photobook/designer.module.css';
import { monthName, statsOf, type Count, type Log } from '@/lib/listeningLog';
import styles from './designer.module.css';

// Counts side by side, as rows: a name, a bar and the number.
function Bars({ counts, name = (n: string) => n, what }: { counts: Count[]; name?: (name: string) => string; what: string }) {
  const most = Math.max(1, ...counts.map((c) => c.count));
  if (!counts.length) return <p>Nothing to count yet.</p>;
  return (
    <ul className={styles.bars} aria-label={what}>
      {counts.map((c) => (
        <li key={c.name}><span>{name(c.name)}</span><i aria-hidden="true"><b style={{ width: `${(c.count / most) * 100}%` }} /></i><span>{c.count}</span></li>
      ))}
    </ul>
  );
}
const Fact = ({ n, what }: { n: string | number; what: string }) => <li><b>{n}</b><span>{what}</span></li>;

export default function LogStats({ log }: { log: Log }) {
  const s = statsOf(log.releases), share = (n: number) => (s.total ? ` (${Math.round((n / s.total) * 100)}%)` : '');
  return (
    <main className={`${home.home} ${styles.page}`}>
      <h1>Heard in numbers</h1>
      <nav className={home.links}>
        <Link href="/designer/log">Heard in the Designer</Link>
        <Link href="/heard">See Heard on this Mac</Link>
        {s.waiting > 0 && <Link href="/designer/log/rate">Rate the {s.waiting} waiting</Link>}
      </nav>
      <p className={styles.note}>Counted from what is saved now. Only you see this page.</p>

      <section className={styles.box}>
        <h2>All together</h2>
        <ul className={styles.facts}>
          <Fact n={s.total} what={s.total === 1 ? 'release' : 'releases'} />
          <Fact n={s.rated} what={`rated${share(s.rated)}`} />
          <Fact n={s.waiting} what="waiting for a rating" />
          <Fact n={s.average === null ? 'None yet' : s.average.toFixed(2)} what="average rating" />
          <Fact n={s.hearts} what="loved" />
          <Fact n={s.again} what={`listened to again${s.listens ? `, ${s.listens} ${s.listens === 1 ? 'time' : 'times'} in all` : ''}`} />
        </ul>
      </section>

      <div className={styles.stats}>
        <section className={styles.box}>
          <h2>How the ratings are spread</h2>
          <p className={styles.hint}>One bar for each half point. An 8.7 is counted with the 8.5s.</p>
          <Bars counts={[...s.ratings].reverse()} what="Releases for each half point of rating" />
        </section>
        <section className={styles.box}>
          <h2>By genre</h2>
          <p className={styles.hint}>A release with two genres is counted in both.</p>
          <Bars counts={s.byGenre} what="Releases in each genre" />
          <h2>By kind</h2>
          <Bars counts={s.byKind} what="Releases of each kind" />
        </section>
        <section className={styles.box}>
          <h2>Added each year</h2>
          <p className={styles.hint}>By the day a release was rated, or added while it is not rated.</p>
          <Bars counts={[...s.addedByYear].reverse()} what="Releases added each year" />
          <h2>Added each month</h2>
          <Bars counts={[...s.addedByMonth].reverse()} name={monthName} what="Releases added each month" />
        </section>
        <section className={styles.box}>
          <h2>By the year they came out</h2>
          <Bars counts={[...s.outByYear].reverse()} what="Releases by the year they came out" />
        </section>
        <section className={styles.box}>
          <h2>Artists with the most releases</h2>
          <p className={styles.hint}>By first artist, for those with more than one release.</p>
          <Bars counts={s.artists} what="Artists with the most releases" />
        </section>
      </div>
    </main>
  );
}
