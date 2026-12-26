// The films on the Moving Images page. The 3D room's projector reads the same list for its
// title cards, so there is one list of films.
export interface VideoItem {
  title: string;
  embedUrl: string;
  description?: string;
}

export const videos: VideoItem[] = [
  {
    title: 'The Local Train - Dil Mere',
    embedUrl: 'https://www.youtube.com/embed/qLCLvzTGFVM?si=h3fd-hG6j6wmP9d2',
    description: 'Music Video',
  },
  {
    title: 'The Local Train - Bandey',
    embedUrl: 'https://www.youtube.com/embed/F4qqL1aBu5E?si=kyA85FZgeqfTNfjo',
    description: 'Music Video',
  },
  {
    title: 'Things To Do in Pushkar | un[travel] Diaries',
    embedUrl: 'https://www.youtube.com/embed/JO4R5eg9SjI?si=NbcVRfVoMVRZmJH3',
    description: 'Travel Documentary',
  },
  {
    title: 'Rishabh Seen - Animals As Leaders "Ka$cade" Sitar Cover | GEAR GODS',
    embedUrl: 'https://www.youtube.com/embed/rX1EwtF5MfI?si=tS02l-YaV5Sqc561',
    description: 'Music Video',
  },
  {
    title: 'The Local Train - Yeh Zindagi Hai',
    embedUrl: 'https://www.youtube.com/embed/SEqQCIMQfk0?si=3LtUrb089kEYVAmN',
    description: 'Music Video',
  },
  {
    title: 'The Local Train - Aaoge Tum Kabhi',
    embedUrl: 'https://www.youtube.com/embed/i96UO8-GFvw?si=OQ8FqFxuDsJJiRoY',
    description: 'Music Video',
  },
];
