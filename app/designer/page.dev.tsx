import Link from 'next/link';
import { Backup, EditPublished, ShowInFinder } from '@/components/photobook/BookActions';
import NewBook from '@/components/photobook/NewBook';
import PublishButtons from '@/components/photobook/PublishButtons';
import RoomStills from '@/components/designer/RoomStills';
import Waiting from '@/components/designer/Waiting';
import home from '@/components/designer/home.module.css';
import styles from '@/components/photobook/designer.module.css';
import { listLibrary } from '@/lib/designerLibrary';
import { readWaiting } from '@/lib/designerWaitingStore';
import { readWall } from '@/lib/galleryWallStore';
import { readLog } from '@/lib/listeningLogStore';
import { readTracks } from '@/lib/musicStore';
import { r2Ready } from '@/lib/photobook/r2';
import { SLOTS } from '@/lib/roomPictures';
import { readKept, readPublished as readShown } from '@/lib/roomPictureStore';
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

const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`;

export default async function DesignerHome() {
  const [books, wall, kept, shown, tracks, log, waitingToGoLive, library] = await Promise.all([
    listStatuses(), readWall(), readKept(), readShown(), readTracks(), readLog(), readWaiting(),
    listLibrary().catch(() => null), // the library is its own department: if it cannot be read, the rest of the page still shows
  ]);
  const all = cloudflare(), online = r2Ready();
  // What each editor holds now, in a line.
  const hung = wall.frames.filter((f) => f.photo).length, toUpload = wall.frames.filter((f) => f.photo && !f.photo.up).length;
  const places = SLOTS.filter((slot) => kept[slot.id]), changed = places.filter((slot) => kept[slot.id].file !== shown[slot.id]?.file).length;
  const sets = tracks.filter((t) => t.set).length, waiting = log.releases.filter((r) => r.rating === null).length;
  return (
    <main className={`${styles.home} ${home.page}`}>
      <h1>Designer</h1>
      <p className={home.lead}>Everything here runs only on this Mac. Publish and Upload send files to Cloudflare, and the site itself changes at the next push.</p>

      <Waiting items={waitingToGoLive.items} git={waitingToGoLive.git} />

      <div className={home.cols}>
        <section className={home.dept} id="photobooks" aria-labelledby="dept-books">
          <header>
            <h2 id="dept-books">Photobooks</h2>
            <p>{plural(books.length, 'book')}, {books.filter((b) => b.site === 'live').length} live</p>
            <nav aria-label="The shelf">
              <Link href="/photobooks">Shelf on this Mac</Link>
              <Out href={LIVE}>Live shelf</Out>
            </nav>
          </header>
          <ul className={home.cards}>
            {books.map(({ slug, title, draft, published, unpublishedChanges, site, backedUp }) => {
              const links = cloudflare(slug);
              const book = (draft ?? published)!;
              return (
                <li key={slug} className={home.card}>
                  <header>
                    <h3>{title}</h3>
                    <span className={home.state} data-site={site}>{SITE_TEXT[site]}</span>
                  </header>
                  <p className={home.meta}>
                    {shapeName(book.shape)} · {plural(book.pages.length, 'page')} · last saved {new Date(book.updatedAt).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}
                    {draft && <> · <Backup slug={slug} backedUp={backedUp} /></>}
                    {unpublishedChanges && <em> · has draft changes you have not published</em>}
                  </p>
                  <div className={home.acts}>
                    {draft ? <Link href={`/designer/${slug}`}>Edit</Link> : <EditPublished slug={slug} />}
                    <Link href={`/photobooks/${slug}`}>Preview</Link>
                    {draft && <PublishButtons book={draft} initial={published?.updatedAt ?? null} />}
                  </div>
                  <div className={home.files}>
                    <span>Files</span>
                    {site === 'live' && <Out href={`${LIVE}/${slug}`}>Live page</Out>}
                    <Out href={links.privateFiles}>Private files</Out>
                    {published && <Out href={links.publicFiles}>Public files</Out>}
                    {published?.photos[0] && <Out href={`${publicPhotoBase(slug)}/${published.photos[0].id}.jpg`}>A public photo</Out>}
                    {draft && <ShowInFinder slug={slug} />}
                  </div>
                </li>
              );
            })}
          </ul>
          <div className={home.new} id="new-book">
            <h3>A new photobook</h3>
            <NewBook />
          </div>
        </section>

        <div className={home.side}>
          <section className={home.dept} aria-labelledby="dept-room">
            <header><h2 id="dept-room">The room</h2><p>What hangs and stands in the 3D room</p></header>
            <ul className={home.tiles}>
              <li>
                <h3>Pictures of the room</h3>
                <p>What visitors see for the first moment, before the 3D room runs, and beside each section in the Pages view.</p>
                <RoomStills />
              </li>
              <li>
                <h3><Link href="/designer/wall">Gallery wall</Link></h3>
                <p>The framed photos over the record player, and the Photo Gallery.</p>
                <p className={home.now}>{plural(wall.frames.length, 'frame')}, {hung} with a photo{toUpload > 0 && `, ${toUpload} not uploaded yet`}</p>
                <p className={home.more}><a href="/#photos" target="_blank">See it in the room</a></p>
              </li>
              <li>
                <h3><Link href="/designer/pictures">Pictures for the room</Link></h3>
                <p>The desktop background and the frames on the wall and the shelf.</p>
                <p className={home.now}>{places.length} of {plural(SLOTS.length, 'place')} have a photo{changed > 0 && `, ${changed} not uploaded yet`}</p>
                <p className={home.more}><a href="/" target="_blank">See it in the room</a></p>
              </li>
              <li>
                <h3><Link href="/designer/photos">Photo library</Link></h3>
                <p>Every photo that is on this Mac for the site, to use again anywhere.</p>
                <p className={home.now}>{library ? plural(library.length, 'photo') : 'The library could not be read just now'}</p>
              </li>
            </ul>
          </section>

          <section className={home.dept} aria-labelledby="dept-music">
            <header><h2 id="dept-music">Music</h2><p>What plays, and what you heard</p></header>
            <ul className={home.tiles}>
              <li>
                <h3><Link href="/designer/music">Music for the studio</Link></h3>
                <p>The records on the turntable, and your DJ sets.</p>
                <p className={home.now}>{plural(tracks.length, 'recording')}, {plural(sets, 'DJ set')}</p>
                <p className={home.more}><a href="/music/now-playing" target="_blank">Now Playing</a><a href="/music/dj-sets" target="_blank">DJ Sets</a></p>
              </li>
              <li>
                <h3><Link href="/designer/log">Heard</Link></h3>
                <p>The listening log: releases, ratings and top lists.</p>
                <p className={home.now}>{plural(log.releases.length, 'release')}, {waiting} waiting for a rating</p>
                <p className={home.more}>
                  {waiting > 0 && <Link href="/designer/log/rate">Rate the waiting</Link>}
                  <Link href="/designer/log/playlist">Bring in a playlist</Link>
                  <Link href="/designer/log/stats">Heard in numbers</Link>
                  <a href="/heard" target="_blank">See Heard</a>
                </p>
              </li>
            </ul>
          </section>

          <section className={home.dept} id="storage" aria-labelledby="dept-storage">
            <header><h2 id="dept-storage">Storage</h2><p>Cloudflare, where the files live</p></header>
            <p className={home.ready} data-on={online || undefined}>{online ? 'Uploading is set up on this Mac.' : 'Uploading is off: this copy of the site has no Cloudflare keys.'}</p>
            <dl className={home.places}>
              <div><dt><Out href={all.privateFiles}>Private bucket</Out></dt><dd>Backups of your drafts and original photos. Only you can open it.</dd></div>
              <div><dt><Out href={all.publicFiles}>Public bucket</Out></dt><dd>What the live site shows: published books, the room&apos;s photos and the music.</dd></div>
              <div><dt><Out href={all.keys}>Access keys</Out></dt><dd>Where the keys this Mac uploads with are made and replaced.</dd></div>
            </dl>
          </section>
        </div>
      </div>
    </main>
  );
}
