// What the turntable has on: the page itself sets it beside the room panel (`page`), and the 3D
// room shows the same over the room.
import { getTracks } from '@/lib/musicStore';
import NowPlaying from './NowPlaying';
import Sheet from './Sheet';

export default async function NowPlayingContent({ page }: { page?: boolean }) {
  return <Sheet tint="music" title="Now Playing" page={page}><NowPlaying tracks={await getTracks()} stays={!page} /></Sheet>;
}
