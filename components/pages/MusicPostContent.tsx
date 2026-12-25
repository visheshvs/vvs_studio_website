// One music post as an open book, without the page's background and Back button: the page itself
// wraps it, and the 3D room (components/room3d) shows the same thing over the room.
import { MDXRemote } from 'next-mdx-remote/rsc';
import type { MusicPost } from '@/types/music';

export default function MusicPostContent({ post }: { post: MusicPost }) {
  return (
    <div className="journal-spread max-w-6xl mx-auto">
      <div className="flex flex-col md:flex-row gap-0 md:gap-1 shadow-2xl rounded-lg overflow-hidden">
        {/* Left Page - Content */}
        <article className="journal-page journal-page-left paper-texture flex-1 p-8 md:p-12 lg:p-16">
          <header className="mb-8 md:mb-12">
            {/* Link tags */}
            {post.links && post.links.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-4">
                {post.links.map((link) => (
                  <a
                    key={link.url}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block text-xs bg-stone-700 hover:bg-stone-600 text-white px-2 py-1 rounded-full font-sans no-underline transition-colors"
                  >
                    {link.label} ↗
                  </a>
                ))}
              </div>
            )}

            {post.title && (
              <h1 className="text-3xl md:text-4xl lg:text-5xl text-stone-900 font-serif font-normal max-md:leading-tight">
                {post.title}
              </h1>
            )}
          </header>

          <div className="prose prose-stone prose-lg max-w-none font-serif text-stone-800">
            <MDXRemote
              source={post.content}
              components={{
                a: (props) => (
                  <a {...props} target="_blank" rel="noopener noreferrer" />
                ),
              }}
            />
          </div>
        </article>

        {/* Binding */}
        <div className="journal-binding w-full md:w-1 h-1 md:h-auto" />

        {/* Right Page - Content or Decorative (stacks below left on narrow viewports) */}
        <div className="journal-page journal-page-right paper-texture flex-1 p-8 md:p-12 lg:p-16 overflow-y-auto">
          {post.contentRight ? (
            <div className="prose prose-stone prose-lg max-w-none font-serif text-stone-800">
              <MDXRemote
                source={post.contentRight}
                components={{
                  a: (props) => (
                    <a {...props} target="_blank" rel="noopener noreferrer" />
                  ),
                }}
              />
            </div>
          ) : (
            <div className="h-full flex flex-col justify-between">
              <div className="text-right text-stone-400 text-sm font-serif mb-8">
                {post.title && (
                  <span className="italic opacity-60">{post.title}</span>
                )}
              </div>
              <div className="text-center text-stone-400 text-sm font-serif mt-auto">
                <span className="inline-block border-t border-stone-300 pt-2 px-4">
                  Music
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
