import type { Metadata } from 'next';
import Room3D from '@/components/room3d/Room3D';

// The 3D room's hidden test page. The file is named .dev.tsx, so it exists only while running
// `npm run dev` and is left out of the published site (see next.config.mjs). No page links to
// it. If it is ever renamed to page.tsx to try it on a real phone, the line below already asks
// search engines to leave it out.
export const metadata: Metadata = {
  title: 'Room (test)',
  robots: { index: false, follow: false },
};

export default function RoomTestPage() {
  return <Room3D />;
}
