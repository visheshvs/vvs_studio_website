import type { ReactNode } from 'react';
import type { Hung } from '@/lib/galleryWall';
import type { StopId } from '@/lib/studioHotspots';

// One entry of a section's list. With `outs` it opens in place (its whole description, its tags and
// its links); with `film` it plays in the window beside the list; otherwise it leads to `href`.
export type Item = {
  title: string;
  group?: string;       // not an entry but the name of those that follow
  beside?: string;      // at the end of its row: years, a date, whose it is
  says?: string;
  picture?: string; fallback?: string;
  ratio?: number;       // width to height, where the picture should not decide it
  plate?: ReactNode;    // drawn instead of a picture; with neither, a plate with the title
  href?: string; film?: string; tags?: string[]; outs?: { label: string; href: string }[];
};

// `place` is the section's name in the address: /#journal here, and the same in the room.
export type PagesSection = {
  id: string; place: string; stop: StopId; title: string;
  line: string; more?: ReactNode;
  items?: Item[];
  first?: number; all?: string; // how many entries show before the button, and what it says
  photos?: Hung[];
  foot?: { label: string; href: string };
  node?: ReactNode;             // About is a page to read, with a layout of its own
};
