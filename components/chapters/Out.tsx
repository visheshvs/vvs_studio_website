import type { ReactNode } from 'react';
import Link from 'next/link';
import Glyph from './Glyph';
import styles from '@/components/pages-view.module.css';

export const away = (href: string) => (/^https?:/.test(href) ? { target: '_blank', rel: 'noopener noreferrer' } : {});

// A link that leads on, with an arrow to the top right that moves as it is pointed at.
export default function Out({ href, children }: { href: string; children: ReactNode }) {
  return <Link className={styles.out} href={href} {...away(href)}><span>{children}</span><Glyph name="out" /></Link>;
}
