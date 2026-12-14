import { notFound } from 'next/navigation';
import Designer from '@/components/photobook/Designer';
import { bookFonts } from '@/lib/photobook/fonts';
import { isSlug } from '@/lib/photobook/model';
import { readDraft } from '@/lib/photobook/store';

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const book = isSlug(slug) ? await readDraft(slug) : null;
  if (!book) notFound();
  return (
    <div className={bookFonts}>
      <Designer initial={book} />
    </div>
  );
}
