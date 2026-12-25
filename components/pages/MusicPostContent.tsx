// One music post, without the page's top bar and Back link: the page itself wraps it, and the
// 3D room (components/room3d) shows the same thing over the room.
import { MDXRemote } from 'next-mdx-remote/rsc';
import type { ComponentProps } from 'react';
import { Sleeve } from '@/components/Motif';
import type { MusicPost } from '@/types/music';
import styles from './pages.module.css';

const components = { a: (props: ComponentProps<'a'>) => <a {...props} target="_blank" rel="noopener noreferrer" /> };

export default function MusicPostContent({ post }: { post: MusicPost }) {
  return (
    <article className={styles.sheet} data-sheet data-tint="music">
      <header className={styles.band}>
        <div className={styles.bandIn}>
          <div className={styles.words}>
            {post.title && <h1 data-long>{post.title}</h1>}
            {post.links && post.links.length > 0 && (
              <div className={styles.outs}>
                {post.links.map((link) => (
                  <a key={link.url} href={link.url} target="_blank" rel="noopener noreferrer">{link.label} ↗</a>
                ))}
              </div>
            )}
          </div>
          <Sleeve of={post.slug} className={styles.sleeveBig} />
        </div>
      </header>

      <div className={styles.body}>
        <div className={post.contentRight ? styles.post : `${styles.post} ${styles.single}`}>
          <div className={styles.text}><MDXRemote source={post.content} components={components} /></div>
          {post.contentRight && <div className={styles.text}><MDXRemote source={post.contentRight} components={components} /></div>}
          {!post.contentRight && <p className={styles.foot}><span>{post.title}</span><span>Music</span></p>}
        </div>
      </div>
    </article>
  );
}
