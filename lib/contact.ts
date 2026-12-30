import { track } from './analytics.ts';

// The studio's email address, as the About page shows it. The 3D room's computer uses it too.
export const MAIL = 'mailto:visheshvikramsingh@gmail.com';

// "Email" copies the address instead of opening a mail program (the dock and the Socials menu of
// the room's computer, and the About page). Resolves with the words to show the visitor.
export function copyMail(): Promise<string> {
  const address = MAIL.replace('mailto:', ''), failed = 'Could not copy. The address is ' + address;
  if (!navigator.clipboard) return Promise.resolve(failed);
  // (Counted: that it was copied. The address itself is not sent.)
  return navigator.clipboard.writeText(address).then(() => { track('email_copied'); return 'Email address copied'; }, () => failed);
}

// Where else to find Vishesh: the About page's list.
export const socials = [
  { label: 'Email', href: MAIL, why: 'I will try to respond quickly' },
  { label: 'Instagram', href: 'https://www.instagram.com/vvsishere/', why: 'photography and some wanna-be videography' },
  { label: 'Spotify', href: 'https://open.spotify.com/user/visheshvikramsingh?si=250e58cb75f64454', why: 'listening and making playlists' },
  { label: 'Letterboxd', href: 'https://letterboxd.com/singhstreet/', why: 'films I have watched' },
  { label: 'GitHub', href: 'https://github.com/visheshvs', why: 'side projects I never finish' },
  { label: 'LinkedIn', href: 'https://www.linkedin.com/in/visheshvikram/', why: 'mostly a yearly update' },
  { label: 'Active Estimating', href: 'https://activeestimating.com/', why: 'current career focus' },
  { label: 'Resume', href: 'https://visheshvsingh.notion.site/Resume-bd6d671b429d423c959d41f1e32056a3', why: 'the long version, on Notion' },
  { label: 'Notion Portfolio', href: 'https://visheshvsingh.notion.site/', why: 'passions that also pay my bills' },
  { label: 'Google Scholar', href: 'https://scholar.google.com/citations?user=NvQJp9IAAAAJ&hl=en&oi=ao', why: 'research' },
  { label: 'ResearchGate', href: 'https://www.researchgate.net/profile/Vishesh-Singh-3', why: 'more research' },
  { label: 'ORCID', href: 'https://orcid.org/0000-0002-6999-9727', why: 'my publication record' },
];

// The Socials menu on the room's computer has one more, after Spotify.
export const deskSocials = socials.flatMap(({ label, href }) => [{ label, href }, ...(label === 'Spotify' ? [
  { label: 'SoundCloud', href: 'https://soundcloud.com/vishesh-vikram-singh' },
] : [])]);

// The resume is a Notion page. Its usual address refuses to be shown inside another site; the one
// Notion makes for that (its "Embed this page") does not, and shows the page as it is now.
export const RESUME = 'https://visheshvsingh.notion.site/resume';
export const RESUME_EMBED = 'https://visheshvsingh.notion.site/ebd/bd6d671b429d423c959d41f1e32056a3';
