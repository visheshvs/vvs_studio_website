// One project, under a rule in a grid: on the Projects page, and among the Music page's posts.
import styles from './pages/pages.module.css';

interface ProjectCardProps {
  title: string;
  description: string;
  liveUrl?: string;
  githubUrl?: string;
  tags?: string[];
  compact?: boolean; // kept for the callers that pass it; the two looks are now one
}

export default function ProjectCard({ title, description, liveUrl, githubUrl, tags }: ProjectCardProps) {
  return (
    <div className={styles.card}>
      <h2>{title}</h2>
      <p>{description}</p>
      {tags && tags.length > 0 && <p className={styles.tags}>{tags.join(', ')}</p>}
      {(liveUrl || githubUrl) && (
        <div className={styles.outs}>
          {liveUrl && <a href={liveUrl} target="_blank" rel="noopener noreferrer">View Project</a>}
          {githubUrl && <a href={githubUrl} target="_blank" rel="noopener noreferrer">GitHub</a>}
        </div>
      )}
    </div>
  );
}
