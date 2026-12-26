'use client';

import Image from 'next/image';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { QRCodeSVG } from 'qrcode.react';
import Logo from '@/components/Logo';
import { track } from '@/lib/analytics';
import PanelPicture from '@/components/pages/PanelPicture';
import { stills } from '@/lib/studioHotspots';
import styles from './card.module.css';

const contactInfo = {
  name: 'Vishesh Vikram Singh',
  emailPersonal: 'visheshvscontact@gmail.com',
  emailWork: 'vishesh@activeestimating.com',
  location: 'Oakland, CA',
  website: 'https://visheshvs.com/card',
  studiaMedio: 'https://visheshvs.com/',
  instagram: 'https://www.instagram.com/vvsishere/',
  linkedin: 'https://www.linkedin.com/in/visheshvikram/',
  github: 'https://github.com/visheshvs',
  substack: 'https://substack.com/@visheshvikramsingh',
  activeEstimating: 'https://activeestimating.com/',
};

// The contact file (including the phone number) is kept in Cloudflare R2, not in this repo.
const vcfUrl = 'https://media.visheshvs.com/card/contact.vcf';

function downloadVcf(vcfContent: string) {
  const blob = new Blob([vcfContent], { type: 'text/vcard' });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'VisheshVikramSingh.vcf';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
  }, 100);
}

export default function CardContent() {
  // The contact file's text, once it has been read; `asked` once the reading has ended either way.
  // Where it cannot be read (another address than the site's own, or no connection to the file),
  // the code and the button lead to the file itself instead, so neither is ever left empty.
  const [vcfContent, setVcfContent] = useState('');
  const [asked, setAsked] = useState(false);

  useEffect(() => {
    fetch(vcfUrl)
      .then((res) => (res.ok ? res.text() : ''))
      .then(setVcfContent)
      .catch(() => {})
      .finally(() => setAsked(true));
  }, []);

  const online = [
    { label: 'LinkedIn', href: contactInfo.linkedin },
    { label: 'Instagram', href: contactInfo.instagram },
    { label: 'GitHub', href: contactInfo.github },
    { label: 'Substack', href: contactInfo.substack },
  ];

  // A card of its own, not a page of the site: the room across its top, the portrait in a thin
  // dark frame over its lower edge, then the lines of a business card under thin rules.
  return (
    <main className={styles.desk}>
      <Link href="/" className={styles.home}><Logo />Studia Medio</Link>
      <article className={styles.card}>
        <header className={styles.top}>
          <div className={styles.room}><PanelPicture day={stills.wide.day} evening={stills.wide.evening} at="50% 62%" /></div>
          <div className={styles.frame}>
            <Image src="https://media.visheshvs.com/about/headshot.webp" alt="" width={300} height={300} priority />
          </div>
          <h1>{contactInfo.name}</h1>
          <p>{contactInfo.location}</p>
        </header>

        <dl className={styles.lines}>
          <div><dt>Personal</dt><dd><a href={`mailto:${contactInfo.emailPersonal}`}>{contactInfo.emailPersonal}</a></dd></div>
          <div><dt>Work</dt><dd><a href={`mailto:${contactInfo.emailWork}`}>{contactInfo.emailWork}</a></dd></div>
          <div>
            <dt>Online</dt>
            <dd className={styles.online}>
              {online.map((l) => <a key={l.label} href={l.href} target="_blank" rel="noopener noreferrer">{l.label}</a>)}
            </dd>
          </div>
        </dl>

        <section className={styles.save} aria-label="Save my contact">
          <div className={styles.code}>
            {asked && <QRCodeSVG value={vcfContent || vcfUrl} size={132} fgColor="#15171c" bgColor="#ffffff" level="M" />}
          </div>
          <div>
            <h2>Scan to save my contact</h2>
            <p>Or keep it as a file for your address book.</p>
            <a className={styles.button} href={vcfUrl} title="Downloads a .vcf contact file" onClick={(e) => { track('card', { action: 'save_contact' }, true); if (vcfContent) { e.preventDefault(); downloadVcf(vcfContent); } }}>Save contact</a>
          </div>
        </section>

        <div className={styles.doors}>
          <a href={contactInfo.activeEstimating} target="_blank" rel="noopener noreferrer">Active Estimating</a>
          <Link href="/">Visit Studia Medio</Link>
        </div>

        <footer className={styles.foot}><Logo size={16} />Between ideas and form</footer>
      </article>
    </main>
  );
}
