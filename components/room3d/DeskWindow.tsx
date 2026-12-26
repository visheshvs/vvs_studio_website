'use client';

// One window on the studio computer's desktop: a glass title bar with three coloured buttons, and
// a page that scrolls. Where it stands is Desk.tsx's business (lib/roomWindows.ts); while it is
// being dragged this file moves the element itself and reports the place once it is let go.
import { useRef, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode } from 'react';
import type { Area, Win } from '@/lib/roomWindows';
import styles from './desk.module.css';

type Props = {
  win: Win; order: number; front: boolean; area: Area; small: boolean; title: string;
  href?: string;         // the section's own page
  out?: { label: string; href: string }; // or its page on another site
  onRoom?: () => void;   // or its place in the room
  onFollow: (e: MouseEvent, href: string) => void;
  onAct: (what: 'close' | 'minimize' | 'max' | 'focus') => void;
  onMove: (x: number, y: number) => void;
  children: ReactNode;
};

export default function DeskWindowFrame({ win, order, front, area, small, title, href, out, onRoom, onFollow, onAct, onMove, children }: Props) {
  const el = useRef<HTMLElement>(null);
  const drag = useRef<{ x: number; y: number; id: number } | null>(null);
  const full = small || win.state === 'maximized', away = win.state === 'minimized';
  const free = area.h - area.top - area.bottom;
  const box = full ? { x: small ? 0 : 6, y: area.top + (small ? 0 : 6), w: area.w - (small ? 0 : 12), h: free - (small ? 0 : 8) } : win;
  const place = (x: number, y: number) => `translate(${x}px, ${y}px)`;

  const begin = (e: PointerEvent<HTMLElement>) => {
    if (full || e.button !== 0 || (e.target as Element).closest('button, a')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX - win.x, y: e.clientY - win.y, id: e.pointerId };
  };
  const to = (e: PointerEvent) => ({ x: e.clientX - drag.current!.x, y: Math.max(area.top, e.clientY - drag.current!.y) });
  const move = (e: PointerEvent) => {
    if (drag.current?.id !== e.pointerId || !el.current) return;
    const { x, y } = to(e);
    el.current.dataset.drag = 'true';
    el.current.style.transform = place(x, y);
  };
  const end = (e: PointerEvent) => {
    if (drag.current?.id !== e.pointerId || !el.current) return;
    const { x, y } = to(e), moved = el.current.dataset.drag === 'true';
    drag.current = null;
    delete el.current.dataset.drag;
    if (!moved) return;
    el.current.style.transform = place(win.x, win.y); // what React last wrote; onMove writes the new place
    onMove(x, y);
  };
  const keys = (e: KeyboardEvent) => {
    const by = ({ ArrowLeft: [-16, 0], ArrowRight: [16, 0], ArrowUp: [0, -16], ArrowDown: [0, 16] } as Record<string, number[]>)[e.key];
    if (!by || full || e.target !== e.currentTarget) return;
    e.preventDefault(); e.stopPropagation();
    onMove(win.x + by[0], win.y + by[1]);
  };

  return (
    <section
      ref={el} className={styles.window} role="dialog" aria-label={title} data-window={win.id} data-front={front} data-state={win.state} inert={away}
      style={{ width: box.w, height: box.h, zIndex: 2 + order, transform: away ? `translate(${area.w / 2 - box.w / 2}px, ${area.h - 44 - box.h / 2}px) scale(0.06)` : place(box.x, box.y) }}
      onPointerDownCapture={() => { if (!front) onAct('focus'); }}
    >
      <header className={styles.titleBar} onPointerDown={begin} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onDoubleClick={(e) => { if (!small && !(e.target as Element).closest('button, a')) onAct('max'); }}>
        <div className={styles.lights}>
          <button type="button" data-light-button="close" aria-label={`Close ${title}`} title="Close" onClick={() => onAct('close')}><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3.5 3.5l5 5M8.5 3.5l-5 5" /></svg></button>
          <button type="button" data-light-button="minimize" aria-label={`Minimize ${title}`} title="Minimize" onClick={() => onAct('minimize')}><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.8 6h6.4" /></svg></button>
          {!small && <button type="button" data-light-button="max" aria-label={win.state === 'maximized' ? `Make ${title} smaller` : `Maximize ${title}`} title={win.state === 'maximized' ? 'Smaller' : 'Maximize'} onClick={() => onAct('max')}><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M6 2.8v6.4M2.8 6h6.4" /></svg></button>}
        </div>
        <h2 tabIndex={-1} title={full ? undefined : 'Drag to move, or use the arrow keys'} onKeyDown={keys}>{title}</h2>
        {href ? <a href={href} data-leaves onClick={(e) => onFollow(e, href)}>Open the full page</a> : out ? <a href={out.href} target="_blank" rel="noopener noreferrer">{out.label}</a> : onRoom ? <button type="button" className={styles.toRoom} onClick={onRoom}>See it in the room</button> : <span />}
      </header>
      <div className={styles.windowBody} data-body={win.id} data-scrolls tabIndex={-1}>{children}</div>
    </section>
  );
}
