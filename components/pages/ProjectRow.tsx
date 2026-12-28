'use client';
// One project on the Projects page: a ruled row, as an entry in the Journal, with its picture, years,
// title, tags and links. What it is about opens inside the row and moves what is under it down:
// while the mouse rests on it, or with its button (a finger, the keyboard).
import { useId, useState } from 'react';
import { outsOf, type Project } from '@/lib/projects';
import Preview from './Preview';
import styles from './pages.module.css';

export default function ProjectRow(project: Project) {
  const { title, years, description, tags, image, liveUrl } = project;
  const [open, setOpen] = useState(false), id = useId(), picture = <Preview image={image} title={title} />;
  return (
    <div className={styles.project} data-open={open || undefined}>
      {liveUrl ? <a href={liveUrl} target="_blank" rel="noopener noreferrer" tabIndex={-1} aria-hidden="true">{picture}</a> : picture}
      <div>
        <p className={styles.years}>{years}</p>
        <h3 data-project={title}>{title}</h3>
        {tags.length > 0 && <p className={styles.tags}>{tags.join(', ')}</p>}
        <div id={id} className={styles.story}><div><p>{description}</p></div></div>
        <div className={styles.outs}>
          {outsOf(project).map((out) => <a key={out.href} href={out.href} target="_blank" rel="noopener noreferrer">{out.label}</a>)}
          <button type="button" aria-expanded={open} aria-controls={id} aria-label={`${open ? 'Less' : 'More'} about ${title}`} onClick={() => setOpen(!open)}>{open ? 'Less' : 'More'}</button>
        </div>
      </div>
    </div>
  );
}
