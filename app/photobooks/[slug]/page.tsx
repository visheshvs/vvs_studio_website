import { notFound } from 'next/navigation';
import Reader from '@/components/photobook/Reader';
import { bookFonts } from '@/lib/photobook/fonts';
import { isSlug, publicPhotoBase } from '@/lib/photobook/model';
import { listPublished, readDraft, readPublished } from '@/lib/photobook/store';

// A static build needs at least one address, even before anything is published.
export async function generateStaticParams() {
  const books = await listPublished();
  return books.length ? books.map((b) => ({ slug: b.slug })) : [{ slug: 'none-yet' }];
}

// On the Mac a draft wins over its published version.
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const draft = process.env.NODE_ENV === 'development' && isSlug(slug) ? await readDraft(slug) : null;
  const book = draft ?? (await readPublished(slug));
  if (!book) notFound();
  return (
    <div className={bookFonts}>
      <Reader book={book} photoBase={draft ? `/api/photobooks/${slug}/photos` : publicPhotoBase(slug)} />
    </div>
  );
}
