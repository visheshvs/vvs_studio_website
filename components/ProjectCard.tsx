// One project in words only, under a rule: among the Music page's posts. (The Projects page has them
// with pictures: pages/ProjectRow.tsx.)
import { outsOf, type Project } from '@/lib/projects';
import styles from './pages/pages.module.css';

export default function ProjectCard({ project }: { project: Project }) {
  const { title, description, tags, liveUrl } = project, outs = outsOf(project);
  return (
    <div className={styles.card}>
      <h3>{liveUrl ? <a href={liveUrl} target="_blank" rel="noopener noreferrer">{title}</a> : title}</h3>
      <p>{description}</p>
      {tags.length > 0 && <p className={styles.tags}>{tags.join(', ')}</p>}
      {outs.length > 0 && (
        <div className={styles.outs}>
          {outs.map((out) => <a key={out.href} href={out.href} target="_blank" rel="noopener noreferrer">{out.label}</a>)}
        </div>
      )}
    </div>
  );
}
