// One music post: the page itself sets it beside the room panel (`page`), and the 3D room
// (components/room3d) shows the same thing over the room.
import { MDXRemote } from 'next-mdx-remote/rsc';
import type { ComponentProps } from 'react';
import { getTracks } from '@/lib/musicStore';
import type { MusicPost } from '@/types/music';
import PutOn from './PutOn';
import Sheet from './Sheet';
import Tracks from './Tracks';
import styles from './pages.module.css';

const components = {
  a: (props: ComponentProps<'a'>) => <a {...props} target="_blank" rel="noopener noreferrer" />,
  // <PutOn file="..." /> in a post: the recording with that name in content/music-tracks.json.
  PutOn: async ({ file }: { file: string }) => {
    const tracks = await getTracks(), track = tracks.find((t) => t.file === file);
    return track ? <PutOn track={track} tracks={tracks} /> : null;
  },
};

export default function MusicPostContent({ post, page }: { post: MusicPost; page?: boolean }) {
  return (
    <Sheet tint="music" title={post.title} page={page} article>
      {post.links && post.links.length > 0 && (
        <div className={`${styles.outs} ${styles.rule}`} style={{ marginBottom: '1.5rem' }}>
          {post.links.map((link) => (
            <a key={link.url} href={link.url} target="_blank" rel="noopener noreferrer">{link.label}</a>
          ))}
        </div>
      )}
      {post.slug === 'dj-sets' && <Tracks />}
      <div className={post.contentRight ? styles.post : `${styles.post} ${styles.single}`}>
        <div className={styles.text}><MDXRemote source={post.content} components={components} /></div>
        {post.contentRight && <div className={styles.text}><MDXRemote source={post.contentRight} components={components} /></div>}
      </div>
    </Sheet>
  );
}
