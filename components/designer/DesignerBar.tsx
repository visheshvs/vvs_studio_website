'use client';
// The one bar over every page of the Designer: its departments, the jump box, how much is waiting to go
// live, and the way out to the site.
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import JumpBox from './JumpBox';
import styles from './bar.module.css';

const EDITORS = [
  { href: '/designer/wall', name: 'Gallery wall' },
  { href: '/designer/pictures', name: 'Room pictures' },
  { href: '/designer/photos', name: 'Photo library' },
  { href: '/designer/music', name: 'Studio music' },
  { href: '/designer/log', name: 'Heard' },
];

// How many things are waiting to go live (lib/designerWaiting.ts). Asked again when the page changes, when
// the window comes back to the front, and now and then: saving in an editor changes it.
function useWaiting(path: string): number | null {
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => {
    let gone = false;
    const ask = () => {
      if (document.hidden) return;
      fetch('/api/designer-waiting').then((res) => (res.ok ? res.json() : null)).then((got) => { if (!gone && got) setCount(got.items.length); }, () => {});
    };
    ask();
    const timer = setInterval(ask, 30_000);
    window.addEventListener('focus', ask);
    return () => { gone = true; clearInterval(timer); window.removeEventListener('focus', ask); };
  }, [path]);
  return count;
}

export default function DesignerBar() {
  const path = usePathname() ?? '';
  const waiting = useWaiting(path);
  const editor = EDITORS.find((e) => path === e.href || path.startsWith(e.href + '/'));
  const inBook = !editor && path.startsWith('/designer/');
  const mark = (on: boolean) => (on ? ('page' as const) : undefined);
  return (
    <nav className={styles.bar} aria-label="Designer">
      <Link className={styles.home} href="/designer" aria-current={mark(path === '/designer')}>Designer</Link>
      <JumpBox />
      <span className={styles.group}>
        <Link href="/designer#photobooks" aria-current={mark(inBook)}>Photobooks</Link>
        {EDITORS.map((e) => <Link key={e.href} href={e.href} aria-current={mark(e === editor)}>{e.name}</Link>)}
      </span>
      <span className={styles.out}>
        {waiting !== null && (
          <Link className={styles.waiting} href="/designer#waiting" data-some={waiting > 0 || undefined} title={waiting ? 'See what is not live yet' : 'Everything here is live'}>
            {waiting ? <>Waiting to go live <b>{waiting}</b></> : 'Nothing waiting'}
          </Link>
        )}
        <a href="/" target="_blank">Site on this Mac</a>
        <a href="https://www.visheshvs.com" target="_blank" rel="noreferrer">Live site ↗</a>
      </span>
    </nav>
  );
}
