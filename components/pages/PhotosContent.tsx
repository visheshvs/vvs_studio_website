// What the Photos page says: every photo on the gallery wall, whole and uncropped, in the order the wall is
// walked, with its label under it; or "Coming Soon" while there is none.
import { nameOf, whereWhen } from '@/lib/galleryWall';
import { getHung } from '@/lib/galleryWallStore';
import { hotspots } from '@/lib/studioHotspots';
import PhotosEmpty from './PhotosEmpty';
import Sheet from './Sheet';
import styles from './pages.module.css';

export const photosLine = async () => ((await getHung()).length > 0 ? hotspots.find((s) => s.id === 'photos')!.line : 'Coming Soon');

export default async function PhotosContent() {
  const hung = await getHung();
  if (!hung.length) return <PhotosEmpty page />;
  return (
    <Sheet tint="photos" title="Photos" page>
      <div className={styles.photos}>
        {hung.map((f, i) => (
          <figure key={f.id} style={{ '--shape': f.photo.width / f.photo.height } as React.CSSProperties}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={f.photo.src} srcSet={`${f.photo.small} ${Math.round(Math.min(1, f.photo.width / f.photo.height) * 800)}w, ${f.photo.src} ${f.photo.width}w`} sizes="(min-width: 900px) 60vw, 100vw" width={f.photo.width} height={f.photo.height} alt={f.title ? f.title : nameOf(f, i + 1)} loading={i > 0 ? 'lazy' : undefined} decoding="async" />
            {(f.title || f.caption || whereWhen(f)) && (
              <figcaption>
                {f.title && <h2>{f.title}</h2>}
                {f.caption && <p>{f.caption}</p>}
                {whereWhen(f) && <p className={styles.where}>{whereWhen(f)}</p>}
              </figcaption>
            )}
          </figure>
        ))}
      </div>
    </Sheet>
  );
}
