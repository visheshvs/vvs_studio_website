'use client';

// A page of the site laid over the room: the page's own cards on top of the room as the camera
// sees it now, or a photobook in its reader. On top is a bar with the way back and the way to
// the section's full page, in the walnut and brass of the room. It must not import three.js.
import { useEffect, useRef, type MouseEvent, type ReactNode } from 'react';
import { HouseIcon } from './Icons';
import styles from './room3d.module.css';

type Props = {
  id: string;                                       // what is open: a new one puts the keyboard at its top again
  label: string;                                    // its name for a screen reader
  back: string;                                     // the words on the way back
  href: string;                                     // the section's own page
  look: 'page' | 'book' | 'films';
  toMusic?: boolean;                                // a way to the Music page and all that is on it, at the foot
  onBack: () => void;
  onOut?: () => void;                               // a click beside the page: closes all that is open
  onFollow: (e: MouseEvent, href: string) => void;  // leaves for a page of the site
  inPlace: (href: string) => (() => void) | null;   // a link that opens here instead of leaving
  children: ReactNode;
};

export default function Panel({ id, label, back, href, look, toMusic, onBack, onOut, onFollow, inPlace, children }: Props) {
  const button = useRef<HTMLButtonElement>(null);
  const page = useRef<HTMLDivElement>(null);
  useEffect(() => {
    page.current?.scrollTo(0, 0);
    // (The films fade in with the camera; the page code gives them the keyboard then.)
    if (look !== 'films') (button.current ?? page.current?.querySelector<HTMLElement>('a[href="/photobooks"]'))?.focus({ preventScroll: true });
  }, [id, look]);

  // Links in the page: some open here, the rest leave the way the room leaves; other sites are left alone.
  const onClick = (e: MouseEvent) => {
    const link = (e.target as Element).closest?.('a');
    const to = link?.getAttribute('href');
    if (!link || link.dataset.full || !to?.startsWith('/') || link.target === '_blank' || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    const here = inPlace(to);
    if (here) { e.preventDefault(); here(); } else onFollow(e, to);
  };

  // A click on the room beside the page puts the page away. (Not the end of a drag that began on
  // the page, such as marking text, nor a click on the scroll bar.)
  const beside = (e: MouseEvent) => e.target instanceof Element && (e.target === page.current || e.target.parentElement === page.current) && e.clientX < page.current!.clientWidth;
  const pressed = useRef(false);

  return (
    <div className={styles.over} data-look={look} role="dialog" aria-modal="true" aria-label={label} data-foot={toMusic || undefined} onClickCapture={onClick}>
      {/* A photobook's reader has its own bar, whose way back to the shelf comes back to this one.
          The bar comes first, so one step back with Tab from the page's players reaches the way back. */}
      {look !== 'book' && <div className={styles.overBar}>
        <button ref={button} type="button" className={styles.overBack} data-panel-back title={`${back} (Esc)`} onClick={onBack}><HouseIcon /><span>{back}</span></button>
        <a className={styles.overFull} data-full="true" href={href} onClick={(e) => onFollow(e, href)}>Open the full page</a>
      </div>}
      <div ref={page} className={styles.overPage} data-scrolls={look === 'book' ? undefined : true} tabIndex={-1} onPointerDown={(e) => { pressed.current = beside(e); }} onClick={(e) => { if (onOut && look === 'page' && pressed.current && beside(e)) onOut(); }}>
        <div key={id} className={styles.overContent}>{children}</div>
      </div>
      {toMusic && <a className={`${styles.overFull} ${styles.overFoot}`} href="/music">All music</a>}
    </div>
  );
}
