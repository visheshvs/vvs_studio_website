'use client';
import Link from 'next/link';
import Logo from '@/components/Logo';
import { useEffect, useRef, useState, useSyncExternalStore, type MouseEvent } from 'react';
import { hotspots } from '@/lib/studioHotspots';
import { onViewChange, pagesKept } from '@/lib/useViewMode';
import styles from './pages.module.css';

type Props = {
  tint?: string; inside?: boolean;
  onGo?: (e: MouseEvent, id: string) => void; // in the Pages view: scroll there
};

// The names of the sections, the one you are in marked. They stay at the top of the window once the
// page has been scrolled up to them, and then the site's mark slides in before them: the way back
// to the top (on a wide window the panel beside them has it all along). For a visitor of the Pages view they lead to its sections.
export default function SectionNames({ tint, inside, onGo }: Props) {
  const nav = useRef<HTMLElement>(null);
  const plain = useSyncExternalStore(onViewChange, pagesKept, () => false);
  // Too narrow for all six: the row scrolls sideways, and the marked name is kept in sight.
  useEffect(() => {
    const row = nav.current, marked = row?.querySelector<HTMLElement>('[aria-current]');
    if (!row || row.scrollWidth <= row.clientWidth + 1) return;
    row.scrollTo({ left: marked ? marked.offsetLeft - (row.clientWidth - marked.offsetWidth) / 2 : 0, behavior: 'smooth' });
  }, [tint]);
  // Pinned: the line just above the names has left the window.
  const line = useRef<HTMLDivElement>(null);
  const [pinned, setPinned] = useState(false);
  useEffect(() => {
    if (!line.current) return;
    const watcher = new IntersectionObserver(([it]) => setPinned(!it.isIntersecting && it.boundingClientRect.top < 0));
    watcher.observe(line.current);
    return () => watcher.disconnect();
  }, []);
  const toTop = () => window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  return (
    <>
    <div ref={line} aria-hidden="true" />
    <nav ref={nav} className={styles.names} data-pinned={pinned || undefined} aria-label="Sections">
      <span className={styles.mark}><button type="button" aria-label="Back to the top" title="Back to the top" tabIndex={pinned ? undefined : -1} onClick={toTop}><Logo size={20} /></button></span>
      {hotspots.map((s) => {
        const mark = s.id !== tint ? undefined : inside || onGo ? 'true' : 'page';
        return onGo
          ? <a key={s.id} href={'#' + s.href.slice(1)} aria-current={mark} onClick={(e) => onGo(e, s.id)}>{s.label}</a>
          : <Link key={s.id} href={plain ? '/#' + s.href.slice(1) : s.href} aria-current={mark}>{s.label}</Link>;
      })}
    </nav>
    </>
  );
}
