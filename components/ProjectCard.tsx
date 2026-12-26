// One project, under a rule in a grid: on the Projects page, and among the Music page's posts.
import type { Project } from '@/lib/projects';
import styles from './pages/pages.module.css';

type Props = Omit<Project, 'years'> & {
  years?: string;        // on its own line under the title
  level?: 'h2' | 'h3';   // h3 where the cards stand under a heading of their own
};

export default function ProjectCard({ title, years, description, liveUrl, githubUrl, links = [], tags, level: Title = 'h2' }: Props) {
  const outs = [...(liveUrl ? [{ label: 'View Project', href: liveUrl }] : []), ...links, ...(githubUrl ? [{ label: 'GitHub', href: githubUrl }] : [])];
  return (
    <div className={styles.card}>
      <Title data-project={title}>{title}</Title>
      {years && <p className={styles.years}>{years}</p>}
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
