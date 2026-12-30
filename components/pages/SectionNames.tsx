'use client';
import Link from 'next/link';
import { useEffect, useRef, useSyncExternalStore, type MouseEvent } from 'react';
import { hotspots } from '@/lib/studioHotspots';
import { onViewChange, pagesKept } from '@/lib/useViewMode';
import styles from './pages.module.css';

type Props = {
  tint?: string; inside?: boolean;
  onGo?: (e: MouseEvent, id: string) => void; // in the Pages view: scroll there
};

// The names of the sections, the one you are in marked. They stay at the top of the window once the
// page has been scrolled up to them, on a narrow window under its bar (PhoneBar.tsx). For a visitor of the Pages view they lead to its sections.
export default function SectionNames({ tint, inside, onGo }: Props) {
  const nav = useRef<HTMLElement>(null);
  const plain = useSyncExternalStore(onViewChange, pagesKept, () => false);
  // Too narrow for all seven: the row scrolls sideways, and the marked name is kept in sight.
  useEffect(() => {
    const row = nav.current, marked = row?.querySelector<HTMLElement>('[aria-current]');
    if (!row || row.scrollWidth <= row.clientWidth + 1) return;
    row.scrollTo({ left: marked ? marked.offsetLeft - (row.clientWidth - marked.offsetWidth) / 2 : 0, behavior: 'smooth' });
  }, [tint]);
  return (
    <nav ref={nav} className={styles.names} aria-label="Sections">
      {hotspots.map((s) => {
        const mark = s.id !== tint ? undefined : inside || onGo ? 'true' : 'page';
        return onGo
          ? <a key={s.id} href={'#' + s.href.slice(1)} aria-current={mark} onClick={(e) => onGo(e, s.id)}>{s.label}</a>
          : <Link key={s.id} href={plain ? '/#' + s.href.slice(1) : s.href} aria-current={mark}>{s.label}</Link>;
      })}
    </nav>
  );
}
