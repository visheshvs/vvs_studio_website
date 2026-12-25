import SectionPage from '@/components/SectionPage';
import AboutContent, { aboutLine } from '@/components/pages/AboutContent';

export default function AboutPage() {
  return <SectionPage tint="about" title="About" line={aboutLine}><AboutContent page /></SectionPage>;
}
