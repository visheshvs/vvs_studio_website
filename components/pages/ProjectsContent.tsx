// The Projects page without its background and Step Back button: the page itself wraps
// it, and the 3D room (components/room3d) shows the same thing over the room.
import ProjectCard from '@/components/ProjectCard';
import { nexportify } from '@/lib/projects';

export default function ProjectsContent() {
  return (
    <div className="w-full max-w-3xl">
      <div className="mb-8 text-center animate-fade-in">
        <h1 className="text-4xl md:text-5xl text-white font-serif font-normal mb-3 drop-shadow-lg">
          Projects
        </h1>
        <p className="text-white/80 font-serif text-sm md:text-base drop-shadow-md">
          Things I've built and experiments along the way
        </p>
      </div>

      <div className="space-y-6 animate-fade-in" style={{ animationDelay: '200ms' }}>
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
        <div className="paper-texture bg-[#f4f1ea]/60 p-8 rounded-lg border-2 border-dashed border-stone-400/50 text-center">
          <p className="text-stone-600 font-serif italic">
            More projects coming soon...
          </p>
        </div>
      </div>
    </div>
  );
}
