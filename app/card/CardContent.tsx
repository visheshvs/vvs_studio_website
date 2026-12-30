'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import Link from 'next/link';
import { QRCodeSVG } from 'qrcode.react';
import Logo from '@/components/Logo';
import Glyph from '@/components/chapters/Glyph';
import Letters from '@/components/chapters/Letters';
import Out from '@/components/chapters/Out';
import view from '@/components/pages-view.module.css';
import { track } from '@/lib/analytics';
import { MAIL, socials } from '@/lib/contact';
import styles from './card.module.css';

const NAME = 'Vishesh Vikram Singh', WORK = 'vishesh@activeestimating.com';
const hrefOf = (label: string) => socials.find((s) => s.label === label)!.href;
const online = [
  ...['LinkedIn', 'Instagram', 'GitHub'].map((label) => ({ label, href: hrefOf(label) })),
  { label: 'Substack', href: 'https://substack.com/@visheshvikramsingh' },
];

// The contact file (including the phone number) is kept in Cloudflare R2, not in this repo.
// It has the personal address too: when MAIL changes, that file has to change with it.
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

  // The Pages view's look (components/pages-view.module.css): its paper, bar, rows and links, and its
  // large title that runs into the picture. The part of the title over the picture is a second, white copy.
  return (
    <div className={view.view} style={{ '--day': '#eeebe3', '--evening': '#1a1a1d' } as CSSProperties}>
      <header className={view.head}>
        <Link href="/" className={view.logo}><Logo />Studia Medio</Link>
        <Link href="/" className={styles.visit}>Visit the studio</Link>
      </header>
      <main className={styles.card}>
        <h1 className={styles.name} aria-label={NAME}><Letters text={NAME} /></h1>
        <div className={styles.photo}><img src="https://media.visheshvs.com/about/headshot.webp" alt="" width={1200} height={900} /></div>
        <p className={`${styles.name} ${styles.over}`} aria-hidden="true"><Letters text={NAME} /></p>

        <p className={styles.say}>Co-founder and head of product at <Out href={hrefOf('Active Estimating')}>Active Estimating</Out><small>Oakland, CA</small></p>

        <section className={styles.save} aria-label="Save my contact">
          <div className={styles.code}>{asked && <QRCodeSVG value={vcfContent || vcfUrl} size={148} fgColor="#15171c" bgColor="#ffffff" level="M" />}</div>
          <div>
            <a className={styles.keep} href={vcfUrl} title="Downloads a .vcf contact file" onClick={(e) => { track('card', { action: 'save_contact' }, true); if (vcfContent) { e.preventDefault(); downloadVcf(vcfContent); } }}>Save <span>contact<Glyph name="up" /></span></a>
            <p>Or scan the code with a phone&rsquo;s camera.</p>
          </div>
        </section>

        <div className={styles.lines}>
          <a className={view.row} href={MAIL}><b>Personal</b><span>{MAIL.replace('mailto:', '')}</span></a>
          <a className={view.row} href={'mailto:' + WORK}><b>Work</b><span>{WORK}</span></a>
          <p className={styles.online}>{online.map((l) => <Out key={l.label} href={l.href}>{l.label}</Out>)}</p>
        </div>
      </main>
    </div>
  );
}
