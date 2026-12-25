import type { Metadata } from 'next';
import Link from 'next/link';
import ContactSheet from '@/components/lofi/ContactSheet';
import CutOuts from '@/components/lofi/CutOuts';
import Programme from '@/components/lofi/Programme';
import styles from '@/components/lofi/switcher.module.css';
import { getStudioNotes } from '@/lib/studioNotes';

// Three light home pages side by side, to choose from. The file is named .dev.tsx, so it exists only
// while running `npm run dev` and is left out of the published site (see next.config.mjs).
export const metadata: Metadata = { title: 'Light home pages (test)', robots: { index: false, follow: false } };

const options = [
  { name: 'Printed programme', Page: Programme },
  { name: 'Paper cut-outs', Page: CutOuts },
  { name: 'Contact sheet', Page: ContactSheet },
];

export default async function LofiPage({ searchParams }: { searchParams: Promise<{ style?: string; bare?: string }> }) {
  const { style, bare } = await searchParams;
  const chosen = Math.min(3, Math.max(1, Number(style) || 1));
  const { Page } = options[chosen - 1];
  return (
    <>
      <Page notes={await getStudioNotes()} />
      {/* ?bare=1 leaves the switcher out, for pictures */}
      {!bare && (
        <nav className={styles.switcher} aria-label="Designs to compare">
          {options.map(({ name }, i) => (
            <Link key={name} href={`/lofi?style=${i + 1}`} aria-current={i + 1 === chosen ? 'page' : undefined} title={name}>{i + 1}</Link>
          ))}
        </nav>
      )}
    </>
  );
}
