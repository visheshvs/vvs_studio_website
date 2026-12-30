// What the Moving Images page says: the page itself sets it beside the room panel (`page`), and
// the 3D room (components/room3d) shows the same thing over the room.
import { videos } from '@/lib/movingImages';
import Sheet from './Sheet';
import styles from './pages.module.css';

export const filmsLine = (
  <>
    Various videos I have worked on over the years in various roles from DoP, Camera Person, and Editor.
    Most public work has been in music videos, engrossing 100 million+ views on YouTube.
  </>
);

export default function MovingImagesContent({ page }: { page?: boolean }) {
  return (
    <Sheet tint="moving" title="Moving Images" line={filmsLine} page={page}>
      {page && <p className={styles.lead}>{filmsLine}</p>}
      <h2 className={`${styles.sub} ${styles.rule}`}>Published Work</h2>
      <div className={styles.films}>
        {videos.map((video) => (
          <div key={video.embedUrl}>
            <div className={styles.screen}>
              <iframe
                src={video.embedUrl}
                title={video.title}
                loading="lazy"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
              />
            </div>
            <h3>{video.title}</h3>
            {video.description && <p>{video.description}</p>}
          </div>
        ))}
      </div>
    </Sheet>
  );
}
