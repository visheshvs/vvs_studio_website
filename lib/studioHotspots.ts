// Where each object sits in the studio photo, as percentages of the PHOTO (not the screen).
// Replacing the photo? Update this file only. Open /?place=1 to click out new positions.
export const studioPhoto = {
  src: 'https://media.visheshvs.com/site/backgrounds/studio-2.jpg',
  ratio: 2400 / 1076,
};

export const hotspots = [
  { id: 'journal', label: 'Journal', object: 'the notebook', line: 'Thoughts and reflections', preview: 'Latest: agency', href: '/journal', x: 45.3, y: 79.9, w: 23, h: 12 },
  { id: 'music', label: 'Music', object: 'the records', line: 'Sounds, lists and listening bars', preview: 'Digging, Yearly List, HiFi Bars', href: '/music', x: 41.3, y: 52.5, w: 12, h: 21 },
  { id: 'moving', label: 'Moving Images', object: 'the camera', line: 'Music videos and travel films', preview: 'The Local Train and more', href: '/moving-images', x: 56, y: 68.3, w: 9, h: 11 },
  { id: 'photobooks', label: 'Photobooks', object: 'the books', line: 'Visual stories', preview: 'Proof of Concept and more to come', href: '/photobooks', x: 38.8, y: 25.1, w: 10, h: 21 },
  { id: 'projects', label: 'Projects', object: 'the boxes', line: 'Things built', preview: 'ConTech Landscape, Nexportify', href: '/projects', x: 66.5, y: 60.4, w: 15, h: 13 },
  { id: 'about', label: 'About', object: 'the armchair', line: 'Who I am', preview: 'A diary page about me', href: '/about', x: 92.1, y: 68.8, w: 14, h: 40 },
];
