import SectionPage from '@/components/SectionPage';
import PhotobooksEmpty from '@/components/pages/PhotobooksEmpty';
import Shelf from '@/components/photobook/Shelf';
import { bookFonts } from '@/lib/photobook/fonts';
import { publicPhotoBase } from '@/lib/photobook/model';
import { listDrafts, listPublished } from '@/lib/photobook/store';

// Drafts show only while running on the Mac. With nothing to show, visitors see "Coming Soon".
export default async function Photobooks() {
  const drafts = process.env.NODE_ENV === 'development' ? await listDrafts() : [];
  const published = await listPublished();
  const items = [
    ...drafts.map((book) => ({ book, draft: true, photoBase: `/api/photobooks/${book.slug}/photos` })),
    ...published.filter((p) => !drafts.some((d) => d.slug === p.slug)).map((book) => ({ book, draft: false, photoBase: publicPhotoBase(book.slug) })),
  ];

  return (
    <SectionPage tint="photobooks" title="Photobooks" line={items.length > 0 ? 'Visual stories, bound and preserved.' : 'Coming Soon'}>
      {items.length > 0 ? <div className={bookFonts}><Shelf items={items} /></div> : <PhotobooksEmpty page />}
    </SectionPage>
  );
}
