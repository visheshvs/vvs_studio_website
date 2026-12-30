// The seven sections as the Pages view shows them: a title, a line, and a list whose entries can be
// looked at beside it. Put together when the site is built, from the same places the sections' own
// pages read.
import AboutChapter from '@/components/chapters/AboutChapter';
import type { Item, PagesSection } from '@/components/chapters/types';
import { PageView } from '@/components/photobook/PageView';
import { getHung } from '@/lib/galleryWallStore';
import { getJournalMetadata } from '@/lib/journal';
import { formatJournalDate } from '@/lib/journalDate';
import { videos } from '@/lib/movingImages';
import { getMusicPostMetadata } from '@/lib/music';
import { records } from '@/lib/musicPublished';
import { bookFonts } from '@/lib/photobook/fonts';
import { heard, nexportify, outsOf, research, tools, type Project } from '@/lib/projects';
import { getRoomBooks } from '@/lib/roomContent';
import { hotspots } from '@/lib/studioHotspots';
import { filmsLine } from './pages/MovingImagesContent';
import { musicLine } from './pages/MusicContent';
import { photobooksLine } from './pages/PhotobooksContent';
import { photosLine } from './pages/PhotosContent';
import { projectsLine } from './pages/ProjectsContent';

const lineOf = (id: string) => hotspots.find((s) => s.id === id)!.line;
const project = (p: Project): Item => ({ title: p.title, beside: p.years, says: p.description, picture: p.image, tags: p.tags, outs: outsOf(p) });
const musicProject = (p: Project): Item => ({ title: p.title, says: p.description, picture: p.image, href: p.liveUrl });
const musicPictures: Record<string, string> = { 'hifi-bars': 'https://media.visheshvs.com/music/hifi-bars/bar-shiru.jpg' };

async function journal(): Promise<Item[]> {
  return (await getJournalMetadata()).map((e) => {
    const date = formatJournalDate(e.date);
    return { title: e.title || date, beside: date, says: e.excerpt, picture: e.image, href: e.externalLink || `/journal/${e.slug}` };
  });
}

async function photobooks(): Promise<Item[]> {
  return (await getRoomBooks()).map(({ book, draft, photoBase }) => ({
    title: book.title, beside: `${book.pages.length} pages${draft ? ', draft' : ''}`, href: `/photobooks/${book.slug}`, ratio: book.shape.w / book.shape.h,
    plate: <div className={bookFonts} style={{ position: 'absolute', inset: 0 }}><PageView book={book} side="front" photoBase={photoBase} /></div>,
  }));
}

// As on the Music page: what is played here, then the projects about music, then what is written.
async function music(): Promise<Item[]> {
  const posts: (Item & { slug: string })[] = (await getMusicPostMetadata()).map((p) => ({ slug: p.slug, title: p.title ?? p.slug, says: p.excerpt, picture: musicPictures[p.slug], href: `/music/${p.slug}` }));
  const first = records[0];
  return [
    { title: 'Now Playing', says: `What is on the turntable in the studio.${first ? ` ${first.title}${first.artist ? `, ${first.artist}` : ''}.` : ''}`, picture: first?.artSrc, href: '/music/now-playing' },
    ...posts.filter((p) => p.slug === 'dj-sets'), musicProject(heard), musicProject(nexportify), ...posts.filter((p) => p.slug !== 'dj-sets'),
  ];
}

// "The Local Train - Dil Mere" is a film and whose it is; what follows a bar is the channel's name.
const film = ({ title, description, embedUrl }: (typeof videos)[number]): Item => {
  const [name] = title.split(' | '), [whose, what] = name.split(' - '), id = new URL(embedUrl).pathname.split('/').pop();
  return { title: what ?? whose, beside: what ? whose : description, says: what ? description : undefined, picture: `https://i.ytimg.com/vi/${id}/sddefault.jpg`, fallback: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`, ratio: 16 / 9, film: embedUrl };
};

export async function pagesSections(): Promise<PagesSection[]> {
  const entries = await journal(), projects = [...tools.map(project), { group: 'Research', title: 'Research' }, ...research.map(project)];
  const says: Record<string, Pick<PagesSection, 'line'> & Partial<PagesSection>> = {
    about: { line: '', node: <AboutChapter /> },
    projects: { line: projectsLine, items: projects, first: 5, all: `Show all ${tools.length + research.length} projects` },
    journal: { line: lineOf('journal'), items: entries, first: 5, all: `Show all ${entries.length} entries`, foot: { label: 'Subscribe on Substack', href: 'https://visheshvsingh.substack.com/subscribe' } },
    photobooks: { line: await photobooksLine(), items: await photobooks() },
    music: { line: musicLine, items: await music() },
    photos: { line: await photosLine(), photos: await getHung() },
    moving: { line: lineOf('moving'), more: filmsLine, items: videos.map(film) },
  };
  return hotspots.map((h) => ({ id: h.id, place: h.href.slice(1), stop: h.stop, title: h.label, ...says[h.id] }));
}
