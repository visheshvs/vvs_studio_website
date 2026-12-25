// The six sections as the plain view shows them, one under another: the same contents as their own
// pages, rendered on the server.
import AboutContent, { aboutLine } from '@/components/pages/AboutContent';
import JournalContent from '@/components/pages/JournalContent';
import MovingImagesContent from '@/components/pages/MovingImagesContent';
import MusicContent, { musicLine } from '@/components/pages/MusicContent';
import PhotobooksContent, { photobooksLine } from '@/components/pages/PhotobooksContent';
import ProjectsContent, { projectsLine } from '@/components/pages/ProjectsContent';
import { getMusicPostMetadata } from '@/lib/music';
import { hotspots } from '@/lib/studioHotspots';
import type { PlainSection } from '@/components/PlainView';

export async function plainSections(): Promise<PlainSection[]> {
  const says: Record<string, Pick<PlainSection, 'line' | 'node'>> = {
    about: { line: aboutLine, node: <AboutContent page /> },
    projects: { line: projectsLine, node: <ProjectsContent page /> },
    journal: { line: hotspots.find((s) => s.id === 'journal')!.line, node: <JournalContent /> },
    photobooks: { line: await photobooksLine(), node: <PhotobooksContent /> },
    music: { line: musicLine, node: <MusicContent posts={await getMusicPostMetadata()} page /> },
    moving: { line: hotspots.find((s) => s.id === 'moving')!.line, node: <MovingImagesContent page /> },
  };
  return hotspots.map((h) => ({ id: h.id, place: h.href.slice(1), stop: h.stop, title: h.label, ...says[h.id] }));
}
