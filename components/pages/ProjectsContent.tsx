// What the Projects page says: the page itself sets it beside the room panel (`page`), and the
// 3D room (components/room3d) shows the same thing over the room.
import ProjectCard from '@/components/ProjectCard';
import { nexportify } from '@/lib/projects';
import Sheet from './Sheet';
import styles from './pages.module.css';

export const projectsLine = 'Things I\u2019ve built and experiments along the way';

export default function ProjectsContent({ page }: { page?: boolean }) {
  return (
    <Sheet tint="projects" title="Projects" line={projectsLine} page={page}>
      <div className={styles.cards}>
        <ProjectCard
          title="ConTech Landscape"
          description="An open, weekly-updated directory of technology companies across the AECO ecosystem (architecture, engineering, construction and operations), covering construction and property tech companies (with a focus on North America). Browse companies by category, customer and project phase, from design and preconstruction to field operations, supply chain and smart buildings."
          liveUrl="https://visheshvs.github.io/contech-landscape/"
          githubUrl="https://github.com/visheshvs/contech-landscape"
          tags={["Construction Tech", "AECO", "Directory", "Open Data", "Open Source"]}
        />
        <ProjectCard {...nexportify} />
        <ProjectCard
          title="Chat with P6 Schedule"
          description="A Python-based tool that turns natural-language questions into SQL queries for Primavera P6 schedule data. Import and parse P6 XER files and PDF schedule exports, store them in SQLite databases, and interactively query activities, dates, durations, and float using plain English. Built with OpenAI's API to support quick insights, structured analysis, and clean CSV/database exports from complex scheduling data."
          githubUrl="https://github.com/visheshvs/Chat_with_P6_Schedule"
          tags={["Python", "Primavera P6", "SQL", "OpenAI API", "Open Source"]}
        />
      </div>
      {/* Placeholder for future projects */}
      <p className={styles.more}>More projects coming soon...</p>
    </Sheet>
  );
}
