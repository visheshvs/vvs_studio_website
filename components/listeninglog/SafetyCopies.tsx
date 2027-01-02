'use client';
// The safety copies of the log, in the Designer (this Mac only). The store copies the file as it
// stands before every save (lib/listeningLogStore.ts); here they are listed, and one can be put back.
// Putting one back is itself a save, so the log as it is now is copied first and can be had again.
import { useEffect, useState } from 'react';
import { copyWhen, differenceWords, holds, type Difference, type Log } from '@/lib/listeningLog';
import type { Copy } from '@/lib/listeningLogStore';
import styles from './designer.module.css';

const SHOWN = 12;
export default function SafetyCopies({ log, dirty, onBack }: { log: Log; dirty: boolean; onBack: (log: Log, said: string) => void }) {
  const [copies, setCopies] = useState<Copy[] | null>(null);
  const [all, setAll] = useState(false);
  const [busy, setBusy] = useState('');
  const [said, setSaid] = useState('');

  // Read when the page opens and after every save, since each save makes one.
  useEffect(() => {
    let gone = false;
    fetch('/api/listening-log/copies').then(async (answer) => {
      if (!answer.ok) throw new Error(await answer.text());
      const list: Copy[] = await answer.json();
      if (!gone) setCopies(list);
    }).catch((error) => { if (!gone) setSaid(`The safety copies could not be listed. ${error instanceof Error ? error.message : ''}`); });
    return () => { gone = true; };
  }, [log]);

  const back = async (copy: Copy) => {
    const now = holds(log), when = copyWhen(copy.name);
    if (!confirm(`Put back the copy of ${when}?\n\nIt holds ${copy.releases} releases, ${copy.rated} of them rated. Heard now holds ${now.releases}, ${now.rated} of them rated.\n\nHeard as it is now is copied first, so you can come back to it.`)) return;
    setBusy(copy.name); setSaid('');
    const put = (smaller: boolean) => fetch('/api/listening-log/copies', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: copy.name, smaller }) });
    try {
      let answer = await put(false);
      // A copy that holds much less than the log is only put back when that is said once more.
      if (answer.status === 422) {
        if (!confirm(`${await answer.text()}.\n\nPut this copy back all the same?`)) return setSaid('Nothing was changed.');
        answer = await put(true);
      }
      if (!answer.ok) throw new Error(await answer.text());
      const { log: kept, changed }: { log: Log; changed: Difference } = await answer.json();
      const text = `Put back the copy of ${when}. ${differenceWords(changed)}.`;
      setSaid(text); onBack(kept, text);
    } catch (error) { setSaid(`Nothing was changed. ${error instanceof Error ? error.message : 'Something went wrong'}.`); } finally { setBusy(''); }
  };

  const shown = all ? copies ?? [] : (copies ?? []).slice(0, SHOWN);
  return (
    <section className={styles.box} id="safety-copies">
      <h2>Safety copies</h2>
      <p className={styles.hint}>Before every save, Heard as it was is copied to the folder <code>listening-log-backups</code> on this Mac. Every copy of the last two days is kept, then the last one of each day for 60 days, then the last one of each month. They stay on this Mac and are never published.</p>
      <p className={styles.said} role="status">{said}</p>
      {dirty && <p className={styles.hint}>Save or undo your changes first: a copy can only be put back when nothing is waiting to be saved.</p>}
      {copies === null ? !said && <p>Reading the copies…</p> : copies.length === 0 ? <p>There are none yet. The first one is made at the next save.</p> : (
        <>
          <table className={styles.copies}>
            <thead><tr><th scope="col">Copied on</th><th scope="col">Releases</th><th scope="col">Rated</th><th scope="col"><span className={styles.unseen}>Put back</span></th></tr></thead>
            <tbody>
              {shown.map((copy) => (
                <tr key={copy.name}>
                  <th scope="row">{copyWhen(copy.name)}</th>
                  {copy.releases === null ? <td colSpan={2}>This copy cannot be read.</td> : <><td>{copy.releases}</td><td>{copy.rated}</td></>}
                  <td>{copy.same ? <small>The same as Heard now</small> : copy.releases !== null && <button type="button" disabled={dirty || Boolean(busy)} onClick={() => back(copy)}>{busy === copy.name ? 'Putting it back…' : 'Put this one back'}</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {copies.length > SHOWN && <p><button type="button" onClick={() => setAll(!all)}>{all ? `Show the newest ${SHOWN} only` : `Show all ${copies.length} copies`}</button></p>}
        </>
      )}
    </section>
  );
}
