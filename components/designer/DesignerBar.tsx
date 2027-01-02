'use client';
// The one bar over every page of the Designer: its departments, and the way out to the site.
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import styles from './bar.module.css';

const EDITORS = [
  { href: '/designer/wall', name: 'Gallery wall' },
  { href: '/designer/pictures', name: 'Room pictures' },
  { href: '/designer/music', name: 'Studio music' },
  { href: '/designer/log', name: 'Heard' },
];

export default function DesignerBar() {
  const path = usePathname() ?? '';
  const editor = EDITORS.find((e) => path === e.href || path.startsWith(e.href + '/'));
  const inBook = !editor && path.startsWith('/designer/');
  const mark = (on: boolean) => (on ? ('page' as const) : undefined);
  return (
    <nav className={styles.bar} aria-label="Designer">
      <Link className={styles.home} href="/designer" aria-current={mark(path === '/designer')}>Designer</Link>
      <span className={styles.group}>
        <Link href="/designer#photobooks" aria-current={mark(inBook)}>Photobooks</Link>
        {EDITORS.map((e) => <Link key={e.href} href={e.href} aria-current={mark(e === editor)}>{e.name}</Link>)}
      </span>
      <span className={styles.out}>
        <a href="/" target="_blank">Site on this Mac</a>
        <a href="https://www.visheshvs.com" target="_blank" rel="noreferrer">Live site ↗</a>
      </span>
    </nav>
  );
}
