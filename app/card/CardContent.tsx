'use client';

import Image from 'next/image';
import { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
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
  const [vcfContent, setVcfContent] = useState('');

  useEffect(() => {
    fetch(vcfUrl)
      .then((res) => (res.ok ? res.text() : ''))
      .then(setVcfContent)
      .catch(() => {});
  }, []);

  const online = [
    { label: 'LinkedIn', href: contactInfo.linkedin },
    { label: 'Instagram', href: contactInfo.instagram },
    { label: 'GitHub', href: contactInfo.github },
    { label: 'Substack', href: contactInfo.substack },
    { label: 'Active Estimating', href: contactInfo.activeEstimating },
    { label: 'Visit Studia Medio', href: contactInfo.studiaMedio },
  ];

  return (
    <div className={styles.card}>
      <Image
        className={styles.photo}
        src="https://media.visheshvs.com/about/headshot.webp"
        alt="Vishesh Vikram Singh"
        width={300}
        height={300}
      />
      <div className={styles.parts}>
        <section>
          <h2>Contact</h2>
          <ul>
            <li><a href={`mailto:${contactInfo.emailPersonal}`}>{contactInfo.emailPersonal}</a></li>
            <li><a href={`mailto:${contactInfo.emailWork}`}>{contactInfo.emailWork}</a></li>
          </ul>
        </section>
        <section>
          <h2>Find Me Online</h2>
          <ul>
            {online.map((l) => (
              <li key={l.label}><a href={l.href} target="_blank" rel="noopener noreferrer">{l.label}</a></li>
            ))}
          </ul>
        </section>
        <section>
          <h2>Scan to save contact</h2>
          <div className={styles.code}>
            {vcfContent && <QRCodeSVG value={vcfContent} size={160} fgColor="#15171c" bgColor="#ffffff" level="M" />}
          </div>
          <button className={styles.button} onClick={() => downloadVcf(vcfContent)} disabled={!vcfContent}>
            Download Contact (.vcf)
          </button>
        </section>
      </div>
    </div>
  );
}
