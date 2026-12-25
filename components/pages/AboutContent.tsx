// The About page without its top bar: app/about/page.tsx wraps it,
// and the 3D room shows it in a window on its computer. One source for both.
import { execSync } from 'node:child_process';
import { format, parseISO } from 'date-fns';
import { MAIL } from '@/lib/contact';
import { Motif } from '@/components/Motif';
import sheet from './pages.module.css';
import styles from '@/app/about/about.module.css';

const links = [
  { label: 'Email', href: MAIL, why: 'I will try to respond quickly' },
  { label: 'Instagram', href: 'https://www.instagram.com/vvsishere/', why: 'photography and some wanna-be videography' },
  { label: 'Spotify', href: 'https://open.spotify.com/user/visheshvikramsingh?si=250e58cb75f64454', why: 'listening and making playlists' },
  { label: 'GitHub', href: 'https://github.com/visheshvs', why: 'side projects I never finish' },
  { label: 'LinkedIn', href: 'https://www.linkedin.com/in/visheshvikram/', why: 'mostly a yearly update' },
  { label: 'Active Estimating', href: 'https://activeestimating.com/', why: 'current career focus' },
  { label: 'Work Portfolio', href: 'https://visheshvsingh.notion.site/', why: 'passions that also pay my bills' },
  { label: 'Google Scholar', href: 'https://scholar.google.com/citations?user=NvQJp9IAAAAJ&hl=en&oi=ao', why: 'research' },
  { label: 'ResearchGate', href: 'https://www.researchgate.net/profile/Vishesh-Singh-3', why: 'more research' },
];

// Read at build time: the date of the last commit that changed this page (its words are in this
// file, its frame and styles in app/about).
const updated = execSync('git log -1 --format=%cs -- app/about components/pages/AboutContent.tsx', { encoding: 'utf8' }).trim();

export default function AboutContent() {
  return (
    <article className={sheet.sheet} data-sheet data-tint="about">
      <header className={sheet.band}>
        <div className={sheet.bandIn}>
          <div className={sheet.words}>
            <p className={sheet.over}>About</p>
            <h1 data-long>Hi, I&apos;m Vishesh Vikram Singh.</h1>
          </div>
          <Motif of="about" className={sheet.object} />
        </div>
      </header>
      <div className={`${sheet.body} ${styles.grid}`}>
        <figure className={styles.photo}>
          <img src="https://media.visheshvs.com/about/headshot.webp" alt="Vishesh Vikram Singh" width={1200} height={900} />
          <figcaption>me, New York</figcaption>
        </figure>

        <div className={`${styles.entry} ${styles.first}`}>
          <p>I grew up in India and have been settled in the East Bay of the San Francisco Bay Area for the last few years. Living in different places and cultures has shaped how I see the world and the kind of work I&apos;m drawn to.</p>
          <p>I work at the intersection of construction, engineering, technology, creativity, and business. Most of what I do involves building products, exploring ideas through research, and experimenting with art and design.</p>
          <p>Outside of work, I like taking photos, curating music, consuming art of all kinds, and working on small side projects that keep me curious.</p>
          <p>This (Studia Medio) is a space for things I have created, thinking about, building, or still figuring out.</p>
        </div>

        <aside className={styles.note}>
          <p>
            <strong>Studia Medio</strong> <em>noun</em>
          </p>
          <ol>
            <li>A studio for all kinds of mediums of work: code, writing, photography, moving-images, research, music, design, and anything in between.</li>
            <li>A space (physical or digital) where ideas are explored without needing to fit into one label.</li>
            <li>From the Latin <em>studia</em>: zeal, dedication, curiosity, and the pursuit of learning.</li>
            <li>A reminder that work doesn&apos;t have to live in silos: technical and creative can coexist.</li>
          </ol>
        </aside>

        <div className={styles.rest}>
        <div className={styles.entry}>
          <p>For me, it simply means having a place to explore different forms of expression with intention and curiosity.</p>
          <p>This site is a mix of finished thoughts and works in progress.</p>
        </div>

        <h2 style={{ marginTop: '2.5rem' }}>Find me</h2>
        <ul className={styles.links}>
          {links.map((l) => (
            <li key={l.label}>
              <a href={l.href} {...(l.href.startsWith('http') && { target: '_blank', rel: 'noopener noreferrer' })}>
                {l.label}
              </a>
              <span className={styles.leader} />
              <span className={styles.why}>{l.why}</span>
            </li>
          ))}
        </ul>

        <p className={styles.sign}>— Vishesh</p>
        <p className={styles.updated}>
          Last updated <time dateTime={updated}>{format(parseISO(updated), 'MMMM d, yyyy')}</time>
        </p>
        </div>
      </div>
    </article>
  );
}
