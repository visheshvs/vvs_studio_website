'use client';

// The photos of the gallery wall, one at a time and whole, with a button to each side and a small
// preview of every one under it. The photos stand side by side in a row that scrolls, so a finger or a
// trackpad moves through them as well, and they are all there without JavaScript.
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { nameOf, whereWhen, type Hung } from '@/lib/galleryWall';
import styles from './photo-gallery.module.css';

export default function PhotoGallery({ photos }: { photos: Hung[] }) {
  const row = useRef<HTMLUListElement>(null), goal = useRef(0);
  const [at, setAt] = useState(0);
  const label = photos[at], where = whereWhen(label), many = photos.length > 1;

  const go = (to: number) => {
    const el = row.current;
    if (!el) return;
    const i = (to + photos.length) % photos.length;
    // Only the next one slides in. A jump further along, or from the last round to the first, is a cut.
    const near = Math.abs(i - goal.current) === 1 && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    goal.current = i;
    setAt(i);
    el.scrollTo({ left: i * el.clientWidth, behavior: near ? 'smooth' : 'instant' });
  };

  // Moved by a finger or a trackpad: the previews and the words follow once it rests.
  useEffect(() => {
    const el = row.current;
    if (!el) return;
    let timer = 0, width = el.clientWidth;
    const onScroll = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => { if (el.clientWidth === width && width) { goal.current = Math.round(el.scrollLeft / width); setAt(goal.current); } }, 120);
    };
    // Another width of window: the same photo stays in view.
    const watcher = new ResizeObserver(() => { if (el.clientWidth !== width) { width = el.clientWidth; el.scrollTo({ left: goal.current * width, behavior: 'instant' }); } });
    el.addEventListener('scroll', onScroll, { passive: true });
    watcher.observe(el);
    return () => { window.clearTimeout(timer); el.removeEventListener('scroll', onScroll); watcher.disconnect(); };
  }, []);

  const onKey = (e: KeyboardEvent) => {
    const to = { ArrowLeft: goal.current - 1, ArrowRight: goal.current + 1, Home: 0, End: photos.length - 1 }[e.key];
    if (to === undefined || e.metaKey || e.ctrlKey || e.altKey || !many) return;
    e.preventDefault();
    go(to);
  };

  return (
    <section className={styles.gallery} aria-label="Photo Gallery" onKeyDown={onKey}>
      <div className={styles.stage}>
        <ul ref={row} className={styles.row} tabIndex={0} aria-label="Photos, side by side">
          {photos.map(({ id, photo, ...f }, i) => (
            <li key={id}>
              {/* The small copy, already there from the previews, shows until the large one has come. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo.src} width={photo.width} height={photo.height} alt={nameOf(f, i + 1)} loading={i > 0 ? 'lazy' : undefined} decoding="async" style={{ '--shape': photo.width / photo.height, backgroundImage: `url("${photo.small}")` } as CSSProperties} />
            </li>
          ))}
        </ul>
      </div>
      <div className={styles.under}>
        <div className={styles.words} aria-live="polite">
          <p className={styles.count}><span className={styles.hidden}>Photo </span>{at + 1} of {photos.length}</p>
          {label.title && <h2>{label.title}</h2>}
          {label.caption && <p>{label.caption}</p>}
          {where && <p className={styles.where}>{where}</p>}
        </div>
        {many && (
          <div className={styles.ways}>
            <button type="button" aria-label="Previous photo" onClick={() => go(goal.current - 1)}><Arrow back /></button>
            <button type="button" aria-label="Next photo" onClick={() => go(goal.current + 1)}><Arrow /></button>
          </div>
        )}
      </div>
      {many && (
        <ul className={styles.previews} aria-label="All photos">
          {photos.map(({ id, photo, ...f }, i) => (
            <li key={id}>
              <button type="button" aria-label={nameOf(f, i + 1)} aria-current={i === at || undefined} onClick={() => go(i)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photo.small} width={photo.width} height={photo.height} alt="" loading="lazy" decoding="async" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

const Arrow = ({ back }: { back?: boolean }) => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d={back ? 'M20 12H4M10.5 5.5 4 12l6.5 6.5' : 'M4 12h16M13.5 5.5 20 12l-6.5 6.5'} /></svg>
);
