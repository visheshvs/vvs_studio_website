import Link from 'next/link';
import { Backup, EditPublished, ShowInFinder } from '@/components/photobook/BookActions';
import NewBook from '@/components/photobook/NewBook';
import PublishButtons from '@/components/photobook/PublishButtons';
import styles from '@/components/photobook/designer.module.css';
import { publicPhotoBase, shapeName } from '@/lib/photobook/model';
import { listStatuses, type Status } from '@/lib/photobook/store';

export const dynamic = 'force-dynamic';

const LIVE = 'https://www.visheshvs.com/photobooks';
const SITE_TEXT: Record<Status['site'], string> = {
  live: 'Live on your site',
  'waiting-for-push': 'Published, goes live at the next push',
  'removal-waiting-for-push': 'Unpublished, its page stays up until the next push',
  'not-on-site': 'Draft, only on this Mac',
};

// Cloudflare dashboard addresses. The account ID is not a secret; the keys never leave the server.
function cloudflare(slug?: string) {
  const account = process.env.R2_ACCOUNT_ID;
  const base = account ? `https://dash.cloudflare.com/${account}/r2` : 'https://dash.cloudflare.com/?to=/:account/r2';
  const bucket = (name: string) =>
    account ? `${base}/default/buckets/${name}${slug ? `?prefix=${encodeURIComponent(`photobooks/${slug}/`)}` : ''}` : `${base}/overview`;
  return {
    privateFiles: bucket(process.env.R2_PRIVATE_BUCKET || 'studia-medio-private'),
    publicFiles: bucket(process.env.R2_PUBLIC_BUCKET || 'studia-medio-public'),
    keys: account ? `${base}/api-tokens` : `${base}/overview`,
  };
}

const Out = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <a href={href} target="_blank" rel="noreferrer">{children} ↗</a>
);

export default async function DesignerHome() {
  const books = await listStatuses();
  const all = cloudflare();
  return (
    <main className={styles.home}>
      <h1>Designer</h1>
      <nav className={styles.links}>
        <Out href={all.privateFiles}>Private bucket</Out>
        <Out href={all.publicFiles}>Public bucket</Out>
        <Out href={all.keys}>Access keys</Out>
        <Out href={LIVE}>Live Shelf</Out>
        <Link href="/photobooks">Shelf on this Mac</Link>
      </nav>

      <nav className={styles.links} aria-label="The room">
        <Link href="/designer/wall">Gallery wall</Link>
        <Link href="/designer/pictures">Pictures for the room</Link>
        <Link href="/designer/music">Music for the studio</Link>
        <Link href="/designer/log">Heard (listening log)</Link>
      </nav>

      <ul className={styles.books}>
        {books.map(({ slug, title, draft, published, unpublishedChanges, site, backedUp }) => {
          const links = cloudflare(slug);
          const book = (draft ?? published)!;
          return (
            <li key={slug}>
              <h2>{title}</h2>
              <p>{shapeName(book.shape)} · {book.pages.length} pages · last saved {new Date(book.updatedAt).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}</p>
              <p>
                <strong>{SITE_TEXT[site]}</strong>
                {unpublishedChanges && <em> · has draft changes you have not published</em>}
                {draft && <> · <Backup slug={slug} backedUp={backedUp} /></>}
              </p>
              <div>
                {draft ? <Link href={`/designer/${slug}`}>Edit</Link> : <EditPublished slug={slug} />}
                <Link href={`/photobooks/${slug}`}>Preview</Link>
                {site === 'live' && <Out href={`${LIVE}/${slug}`}>Live page</Out>}
                <Out href={links.privateFiles}>Private files</Out>
                {published && <Out href={links.publicFiles}>Public files</Out>}
                {published?.photos[0] && <Out href={`${publicPhotoBase(slug)}/${published.photos[0].id}.jpg`}>A public photo</Out>}
                {draft && <ShowInFinder slug={slug} />}
                {draft && <PublishButtons book={draft} initial={published?.updatedAt ?? null} />}
              </div>
            </li>
          );
        })}
      </ul>
      <NewBook />
    </main>
  );
}
