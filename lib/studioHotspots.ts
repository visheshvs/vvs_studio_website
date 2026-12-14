// Where each object sits in the studio photo, as percentages of the PHOTO (not the screen).
// Replacing the photo? Update this file only. Open /?place=1 to click out new positions.
export const studioPhoto = {
  src: 'https://media.visheshvs.com/site/backgrounds/studio.jpg',
  ratio: 2400 / 1018,
};

export const hotspots = [
  { id: 'journal', label: 'Journal', object: 'the notebook', line: 'Thoughts and reflections', preview: 'Latest: agency', href: '/journal', x: 42.9, y: 80.1, w: 22, h: 13 },
  { id: 'music', label: 'Music', object: 'the records', line: 'Sounds, lists and listening bars', preview: 'Digging, Yearly List, HiFi Bars', href: '/music', x: 39.7, y: 52.3, w: 12, h: 22 },
  { id: 'moving', label: 'Moving Images', object: 'the camera', line: 'Music videos and travel films', preview: 'The Local Train and more', href: '/moving-images', x: 53.4, y: 68.5, w: 9, h: 11 },
  { id: 'photobooks', label: 'Photobooks', object: 'the books', line: 'Coming soon', preview: 'Visual stories, bound and preserved', href: '/photobooks', x: 36.7, y: 24.3, w: 10, h: 22 },
  { id: 'projects', label: 'Projects', object: 'the boxes', line: 'Things built', preview: 'ConTech Landscape, Nexportify', href: '/projects', x: 62.9, y: 60.4, w: 15, h: 14 },
  { id: 'about', label: 'About', object: 'the framed photo', line: 'Who I am', preview: 'A diary page about me', href: '/about', x: 50.6, y: 25.8, w: 8, h: 16 },
];
