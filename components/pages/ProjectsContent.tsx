// What the Projects page says: the page itself sets it beside the room panel (`page`), and the
// 3D room (components/room3d) shows the same thing over the room.
import ProjectCard from '@/components/ProjectCard';
import { research, tools, type Project } from '@/lib/projects';
import Sheet from './Sheet';
import styles from './pages.module.css';

export const projectsLine = 'Things I\u2019ve built and experiments along the way';

const Group = ({ name, projects }: { name: string; projects: Project[] }) => (
  <section className={styles.group}>
    <h2 className={styles.groupName} data-group={name}>{name}</h2>
    <div className={styles.cards}>{projects.map((p) => <ProjectCard key={p.title} {...p} level="h3" />)}</div>
  </section>
);

export default function ProjectsContent({ page }: { page?: boolean }) {
  return (
    <Sheet tint="projects" title="Projects" line={projectsLine} page={page}>
      <Group name="Tools and sites" projects={tools} />
      <Group name="Research" projects={research} />
      {/* Placeholder for future projects */}
      <p className={styles.more}>More projects coming soon...</p>
    </Sheet>
  );
}
