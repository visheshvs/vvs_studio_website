// The Pages view's About: all of its words, a photo, what Studia Medio means, and where else to find
// Vishesh. The words are the About page's (components/pages/AboutContent.tsx).
import { aboutLine, aboutWords as say, studiaMedio } from '@/components/pages/AboutContent';
import Letters from './Letters';
import Out from './Out';
import Socials from './Socials';
import styles from '@/components/pages-view.module.css';

export default function AboutChapter() {
  return (
    <>
      <h2 aria-label="About"><Letters text="About" /></h2>
      <figure className={styles.portrait}>
        <div>
          <img src="https://media.visheshvs.com/about/headshot.webp" alt="Vishesh Vikram Singh" width={1200} height={900} loading="lazy" />
          <p className={styles.over} data-over aria-hidden="true"><Letters text="About" /></p>
        </div>
        <figcaption>me, New York</figcaption>
      </figure>
      <div className={styles.words}>
        <p>{aboutLine} {say.work(Out)}</p>
        <p>{say.grew}</p>
        <p>{say.build(Out)}</p>
        <p>{say.make}</p>
        <p>{say.space} {say.means} {say.site}</p>
      </div>
      <aside className={styles.noun}>
        <p>Studia Medio <em>noun</em></p>
        {studiaMedio}
      </aside>
      <Socials />
    </>
  );
}
