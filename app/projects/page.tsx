import Link from 'next/link';
import ProjectCard from '@/components/ProjectCard';

export default function Projects() {
  return (
    <main className="relative min-h-screen w-full overflow-hidden">
      {/* Closeup Projects Background */}
      <div className="absolute inset-0 z-0">
        <img
          src="https://media.visheshvs.com/site/backgrounds/projects.jpg"
          alt="Projects closeup"
          className="object-cover w-full h-full"
        />
        {/* Darker overlay for better contrast */}
        <div className="absolute inset-0 bg-black/40" />
      </div>

      {/* Step Back Button - Top Left */}
      <div className="absolute top-6 left-6 z-20">
        <Link
          href="/"
          className="inline-flex items-center gap-2 px-4 py-2 bg-white/90 hover:bg-white text-stone-800 rounded-lg shadow-lg transition-all duration-300 hover:shadow-xl hover:scale-105 backdrop-blur-sm no-underline text-sm font-medium"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Step Back
        </Link>
      </div>

      {/* Projects Content - Centered */}
      <div className="relative z-10 min-h-screen flex items-start justify-center py-20 px-4">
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

            <ProjectCard
              title="Nexportify"
              description="An open-source fork of Exportify that turns your Spotify into data. Export any playlist to CSV and analyze its genres, artists, labels, release years and audio features, or load your Extended Streaming History to explore years of listening habits, skips and obsessions. Everything runs in your browser."
              liveUrl="https://visheshvs.github.io/nexportify/"
              githubUrl="https://github.com/visheshvs/nexportify"
              tags={["Music", "Data Visualization", "Spotify API", "Open Source"]}
            />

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
      </div>
    </main>
  );
}

