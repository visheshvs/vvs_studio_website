// The Projects page without its top bar: the page itself wraps
// it, and the 3D room (components/room3d) shows the same thing over the room.
import ProjectCard from '@/components/ProjectCard';
import { Motif } from '@/components/Motif';
import { nexportify } from '@/lib/projects';
import styles from './pages.module.css';

export default function ProjectsContent() {
  return (
    <div className={styles.sheet} data-sheet data-tint="projects">
      <header className={styles.band}>
        <div className={styles.bandIn}>
          <div className={styles.words}>
            <h1>Projects</h1>
            <p>Things I've built and experiments along the way</p>
          </div>
          <Motif of="projects" className={styles.object} />
        </div>
      </header>

      <div className={styles.body}>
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

        {/* Placeholder for future projects */}
        <div className={styles.row}>
          <p className={styles.more}>More projects coming soon...</p>
        </div>
      </div>
    </div>
  );
}
