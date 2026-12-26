// The words of a journal entry, for its own page and for the notebook in the 3D room. A picture
// in an entry's text is shown plainly, as it is.
import { MDXRemote } from 'next-mdx-remote/rsc';

export default function JournalText({ source }: { source: string }) {
  return <MDXRemote source={source} />;
}
