'use client';
// The jump box: Command-K (or Ctrl-K, or the button in the bar) opens one text field, and typing finds
// anything the Designer holds. The list is read from this Mac when the box first opens (lib/designerIndex.ts).
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { prepare, search, type Entry, type Ready } from '@/lib/designerIndex';
import styles from './jump.module.css';

export default function JumpBox() {
  const router = useRouter();
  const box = useRef<HTMLDialogElement>(null), field = useRef<HTMLInputElement>(null), list = useRef<HTMLUListElement>(null);
  const [all, setAll] = useState<Ready[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [typed, setTyped] = useState('');
  const [at, setAt] = useState(0);
  const found = useMemo(() => (all ? search(all, typed) : []), [all, typed]);

  // Read again at each opening: a frame hung a minute ago should be found.
  const load = () => fetch('/api/designer-index').then((res) => (res.ok ? res.json() : Promise.reject())).then((entries: Entry[]) => { setAll(prepare(entries)); setFailed(false); }, () => setFailed(true));
  const open = () => {
    if (box.current?.open) return;
    setTyped(''); setAt(0);
    box.current?.showModal(); // the browser keeps the keys inside it, and gives the focus back when it closes
    void load();
  };
  const close = () => box.current?.close();

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.altKey || event.key.toLowerCase() !== 'k') return;
      event.preventDefault();
      if (box.current?.open) close(); else open();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The line the arrows are on stays in sight.
  useEffect(() => { list.current?.children[at]?.scrollIntoView({ block: 'nearest' }); }, [at, found]);

  const go = (entry: Entry | undefined) => {
    if (!entry) return;
    close();
    if (entry.out) window.open(entry.href, '_blank', 'noreferrer');
    // An editor reads "?frame=" or "?change=" only as it opens: for a line of the page we are already on,
    // the page is loaded again, or the address would change and nothing else.
    else if (entry.href.includes('?') && entry.href.split('?')[0] === window.location.pathname) window.location.assign(entry.href);
    else router.push(entry.href);
  };
  const onKeyDown = (event: React.KeyboardEvent) => {
    const move = (to: number) => { event.preventDefault(); if (found.length) setAt((to + found.length) % found.length); };
    if (event.key === 'ArrowDown') move(at + 1);
    else if (event.key === 'ArrowUp') move(at - 1);
    else if (event.key === 'Home' && !typed) move(0);
    else if (event.key === 'End' && !typed) move(found.length - 1);
    else if (event.key === 'Enter') { event.preventDefault(); go(found[at]); }
  };

  return (
    <>
      <button type="button" className={styles.open} onClick={open} aria-haspopup="dialog" title="Find anything in the Designer">
        Jump to <kbd>⌘K</kbd>
      </button>
      {/* A click beside the box closes it, as Escape does. */}
      <dialog ref={box} className={styles.box} aria-label="Jump to" onClick={(event) => { if (event.target === box.current) close(); }}>
        <div className={styles.inside}>
          <input
            ref={field} className={styles.field} type="text" autoFocus autoComplete="off" spellCheck={false}
            role="combobox" aria-expanded aria-controls="jump-list" aria-autocomplete="list" aria-activedescendant={found[at] ? `jump-${at}` : undefined}
            aria-label="Type what you are looking for" placeholder="A book, a frame, a recording, an artist, a page…"
            value={typed} onChange={(event) => { setTyped(event.target.value); setAt(0); }} onKeyDown={onKeyDown}
          />
          <ul ref={list} id="jump-list" className={styles.list} role="listbox" aria-label="What was found">
            {found.map((entry, n) => (
              <li key={`${entry.kind} ${entry.href} ${n}`} id={`jump-${n}`} role="option" aria-selected={n === at} onMouseMove={() => n !== at && setAt(n)} onClick={() => go(entry)}>
                <span className={styles.title}>{entry.title}{entry.out && ' ↗'}</span>
                {entry.sub && <span className={styles.sub}>{entry.sub}</span>}
                <span className={styles.kind}>{entry.kind}</span>
              </li>
            ))}
          </ul>
          <p className={styles.foot} role="status">
            {failed ? 'The list could not be read. Close this and try again.'
              : !all ? 'Reading what the Designer holds…'
              : !found.length ? `Nothing here is called “${typed.trim()}”.`
              : 'Up and down arrows to move, Return to go, Escape to close.'}
          </p>
        </div>
      </dialog>
    </>
  );
}
