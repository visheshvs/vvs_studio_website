import SectionPage from '@/components/SectionPage';
import PhotobooksContent, { photobooksLine } from '@/components/pages/PhotobooksContent';

export default async function Photobooks() {
  return <SectionPage tint="photobooks" title="Photobooks" line={await photobooksLine()}><PhotobooksContent /></SectionPage>;
}
