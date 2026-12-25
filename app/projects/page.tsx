import SectionPage from '@/components/SectionPage';
import ProjectsContent, { projectsLine } from '@/components/pages/ProjectsContent';

export default function Projects() {
  return <SectionPage tint="projects" title="Projects" line={projectsLine}><ProjectsContent page /></SectionPage>;
}
