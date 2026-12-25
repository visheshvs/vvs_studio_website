// The Moving Images page without its top bar: the page itself wraps
// it, and the 3D room (components/room3d) shows the same thing over the room.
import { Motif } from '@/components/Motif';
import { videos } from '@/lib/movingImages';
import styles from './pages.module.css';

export default function MovingImagesContent() {
  return (
    <div className={styles.sheet} data-sheet data-tint="moving">
      <header className={styles.band}>
        <div className={styles.bandIn}>
          <div className={styles.words}>
            <h1>Moving Images</h1>
            <p>
              Various videos I have worked on over the years in various roles from DoP, Camera Person, and Editor.
              Most public work has been in music videos, engrossing 100 million+ views on YouTube.
            </p>
          </div>
          <Motif of="moving" className={styles.object} />
        </div>
      </header>

      <div className={styles.body}>
        <h2>Published Work</h2>
        <div className={styles.films}>
          {videos.map((video) => (
            <div key={video.embedUrl}>
              <div className={styles.screen}>
                <iframe
                  src={video.embedUrl}
                  title={video.title}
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
      </div>
    </div>
  );
}
