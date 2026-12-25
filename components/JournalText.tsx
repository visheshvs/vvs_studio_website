// The words of a journal entry, for its own page and for the notebook in the 3D room. A picture
// in an entry's text is laid in like a print: tilted, and held by a strip of tape.
import { MDXRemote } from 'next-mdx-remote/rsc';
import styles from './room3d/journal.module.css';

const components = {
  img: ({ src, alt }: { src?: string; alt?: string }) => <span className={styles.taped}><img src={src} alt={alt ?? ''} /></span>,
};

export default function JournalText({ source }: { source: string }) {
  return <MDXRemote source={source} components={components} />;
}
