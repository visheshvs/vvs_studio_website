// What the About page says: app/about/page.tsx sets it beside the room panel (`page`), and the
// 3D room shows it in a window on its computer. One source for both.
import { execSync } from 'node:child_process';
import type { ComponentType, ReactNode } from 'react';
import { format, parseISO } from 'date-fns';
import CopyMail from '@/components/CopyMail';
import { MAIL, socials } from '@/lib/contact';
import Sheet from './Sheet';
import sheet from './pages.module.css';
import styles from '@/app/about/about.module.css';

// Read at build time: the date of the last commit that changed this page (its words are in this
// file, its frame and styles in app/about).
const updated = execSync('git log -1 --format=%cs -- app/about components/pages/AboutContent.tsx', { encoding: 'utf8' }).trim();

// The words, one paragraph each, for the Pages view's About too (components/chapters/AboutChapter.tsx).
// The links in them take the look of the place they stand in (`To`).
type To = ComponentType<{ href: string; children: ReactNode }>;
const hrefOf = (label: string) => socials.find((s) => s.label === label)!.href;
export const aboutWords = {
  work: (To: To) => <>I design and build products for the built environment: tools and services for the architecture, engineering, construction and owner (AECO) ecosystem. That focus runs through my education, my Ph.D. <To href={hrefOf('Google Scholar')}>research</To> and my professional work.</>,
  grew: 'I grew up in India and have been settled in the East Bay of the San Francisco Bay Area for the last few years. Living in different places and cultures has shaped how I see the world and the kind of work I\u2019m drawn to.',
  build: (To: To) => <>I&rsquo;m co-founder and head of product at <To href={hrefOf('Active Estimating')}>Active Estimating</To>, where we build products for the AECO industry. I bring technology, data, design and business strategy together, and mix analytical and creative thinking. For fun, I also build products I would like to use myself, and put them out for others.</>,
  make: 'I make visual art, mostly still and moving images, as a freelancer and for myself, and I love listening to and curating music. The common thread in all of it is solving problems, creating something of value, and continuing to learn and improve.',
  space: 'This (Studia Medio) is a space for things I have created, thinking about, building, or still figuring out.',
  means: 'For me, it simply means having a place to explore different forms of expression with intention and curiosity.',
  site: 'This site is a mix of finished thoughts and works in progress.',
};
const Plain = ({ href, children }: { href: string; children: ReactNode }) => <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>;
export const studiaMedio = (
  <ol>
    <li>A studio for all kinds of mediums of work: code, writing, photography, moving-images, research, music, design, and anything in between.</li>
    <li>A space (physical or digital) where ideas are explored without needing to fit into one label.</li>
    <li>From the Latin <em>studia</em>: zeal, dedication, curiosity, and the pursuit of learning.</li>
    <li>A reminder that work doesn&apos;t have to live in silos: technical and creative can coexist.</li>
  </ol>
);

export const aboutLine = 'Hi, I\u2019m Vishesh Vikram Singh.';
export default function AboutContent({ page }: { page?: boolean }) {
  return (
    <Sheet tint="about" title="About" line={aboutLine} page={page} article>
      <div className={styles.grid}>
        <div className={`${sheet.text} ${styles.first}`}>
          <p>{aboutWords.work(Plain)}</p>
          <p>{aboutWords.grew}</p>
          <p>{aboutWords.build(Plain)}</p>
          <p>{aboutWords.make}</p>
          <p>{aboutWords.space}</p>
        </div>
        <div className={styles.side}>
        <figure className={styles.photo}>
          <img src="https://media.visheshvs.com/about/headshot.webp" alt="Vishesh Vikram Singh" width={1200} height={900} />
          <figcaption>me, New York</figcaption>
        </figure>
        <aside className={styles.note}>
          <p>
            <strong>Studia Medio</strong> <em>noun</em>
          </p>
          {studiaMedio}
        </aside>
        </div>
        <div className={styles.rest}>
          <div className={sheet.text}>
            <p>{aboutWords.means}</p>
            <p>{aboutWords.site}</p>
            <h2>Find me</h2>
          </div>
          <ul className={`${sheet.links} ${styles.links}`}>
            {socials.map((l) => l.href === MAIL ? (
              <li key={l.label}><CopyMail label={l.label} note={l.why} className={styles.copy} noteClass={styles.why} /></li>
            ) : (
              <li key={l.label}>
                <a href={l.href} {...(l.href.startsWith('http') && { target: '_blank', rel: 'noopener noreferrer' })}>
                  {l.label}
                </a>
                <span className={styles.why}>{l.why}</span>
              </li>
            ))}
          </ul>
          <p className={styles.sign}>Vishesh</p>
          <p className={styles.updated}>
            Last updated <time dateTime={updated}>{format(parseISO(updated), 'MMMM d, yyyy')}</time>
          </p>
        </div>
      </div>
    </Sheet>
  );
}
