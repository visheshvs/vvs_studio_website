'use client';
import { useEffect, useState } from 'react';
import { copyMail, MAIL, socials } from '@/lib/contact';
import Glyph from './Glyph';
import { away } from './Out';
import styles from '@/components/pages-view.module.css';

// The first ones, then those under "More places". Active Estimating is a link in
// Vishesh's words above.
const pick = (...labels: string[]) => labels.map((l) => socials.find((s) => s.label === l)!);
const FIRST = pick('LinkedIn', 'Resume', 'GitHub', 'Google Scholar', 'Instagram'), MORE = pick('Email', 'Spotify', 'Letterboxd', 'Notion Portfolio', 'ResearchGate', 'ORCID');

// Copies the address, and says so for a few seconds where its note stands.
function Mail({ label, why }: { label: string; why: string }) {
  const [said, setSaid] = useState('');
  useEffect(() => {
    if (!said) return;
    const timer = setTimeout(() => setSaid(''), 4000);
    return () => clearTimeout(timer);
  }, [said]);
  return <button type="button" title="Copies my email address" onClick={() => copyMail().then(setSaid)}><b>{label}</b><small role="status">{said || why}</small></button>;
}

const Place = ({ label, href, why }: (typeof socials)[number]) => (
  <li>{href === MAIL ? <Mail label={label} why={why} /> : <a href={href} {...away(href)}><b>{label}</b><small>{why}</small></a>}</li>
);

export default function Socials() {
  const [open, setOpen] = useState(false);
  return (
    <div className={styles.find}>
      <ul>
        {FIRST.map((s) => <Place key={s.label} {...s} />)}
        <li><button type="button" className={styles.all} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Show fewer' : 'More places'}<Glyph name="down" /></button></li>
      </ul>
      <div className={styles.fold} data-open={open || undefined}><ul>{MORE.map((s) => <Place key={s.label} {...s} />)}</ul></div>
    </div>
  );
}
