'use client';
// "Email" in the About page's list of places to find Vishesh. It copies the address, as the Mail
// in the studio computer's dock does, and says so for a few seconds where its note stands.
import { useEffect, useState } from 'react';
import { copyMail } from '@/lib/contact';

export default function CopyMail({ label, note, className, noteClass }: { label: string; note: string; className?: string; noteClass?: string }) {
  const [said, setSaid] = useState('');
  useEffect(() => {
    if (!said) return;
    const timer = setTimeout(() => setSaid(''), 4000);
    return () => clearTimeout(timer);
  }, [said]);
  return (
    <>
      <button type="button" className={className} title="Copies my email address" onClick={() => copyMail().then(setSaid)}>{label}</button>
      <span className={noteClass} role="status">{said || note}</span>
    </>
  );
}
