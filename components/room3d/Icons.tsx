// The small drawings on the 3D room's round buttons. Drawn here, one line weight, in the
// colour of the text around them.
import { useId, type ReactNode } from 'react';
import type { AppKind } from '@/lib/roomDesktop';

const Icon = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);

// A disc and eight short rays.
export const SunIcon = () => (
  <Icon>
    <circle cx="12" cy="12" r="4" fill="currentColor" />
    <path d="M12 3v2.4M12 18.6V21M3 12h2.4M18.6 12H21M5.64 5.64l1.7 1.7M16.66 16.66l1.7 1.7M18.36 5.64l-1.7 1.7M7.34 16.66l-1.7 1.7" />
  </Icon>
);

// A crescent, cut from a disc by a second one.
export const MoonIcon = () => <Icon><path d="M18.9 14.6A7.6 7.6 0 1 1 9.4 5.1a6 6 0 0 0 9.5 9.5z" fill="currentColor" /></Icon>;

// A page of a site: its picture at the top, its words under it.
export const PageIcon = () => <Icon><rect x="4" y="3.5" width="16" height="17" rx="2" /><path d="M4 10.5h16M7.5 14h9M7.5 17h5.5" /></Icon>;

// The phone's menu: three lines, each with a knob to slide. Its things are settings, not places.
export const MenuIcon = () => <Icon><path d="M4 6.5h9.2M17.8 6.5H20M4 12h2.2M10.8 12H20M4 17.5h7.2M15.8 17.5H20" /><circle cx="15.5" cy="6.5" r="2.3" /><circle cx="8.5" cy="12" r="2.3" /><circle cx="13.5" cy="17.5" r="2.3" /></Icon>;
export const CloseIcon = () => <Icon><path d="M6.5 6.5l11 11M17.5 6.5l-11 11" /></Icon>;
export const NoteIcon = () => <Icon><circle cx="7.5" cy="17.5" r="2.6" fill="currentColor" /><circle cx="17" cy="15.5" r="2.6" fill="currentColor" /><path d="M10.1 17.5v-11l9.5-2v11" /></Icon>;
export const PlayIcon = () => <Icon><path d="M8 5.5v13L18.5 12z" fill="currentColor" /></Icon>;
export const PauseIcon = () => <Icon><path d="M8.5 6v12M15.5 6v12" strokeWidth="3.2" /></Icon>;

// The room itself: a pitched roof, a door.
export const HouseIcon = () => <Icon><path d="M4 11.2 12 4.6l8 6.6M6.2 9.6V19h11.6V9.6M10.2 19v-4.6h3.6V19" /></Icon>;

// A small speaker, with two waves when it sounds and a stroke through it when it does not.
export const SoundIcon = ({ on }: { on: boolean }) => (
  <Icon>
    <path d="M4.5 9.6v4.8h3L12 18V6L7.5 9.6z" fill="currentColor" />
    {on ? <path d="M15 9.4a3.8 3.8 0 0 1 0 5.2M17.6 7a7.2 7.2 0 0 1 0 10" /> : <path d="M15.4 9.8l4.4 4.4M19.8 9.8l-4.4 4.4" />}
  </Icon>
);

// ---- the computer's icons ----

// The same small drawings the room paints on its monitor (DESKTOP_PICTURES in scene/room.js),
// in a square of 100. All drawn here; none is another program's or company's mark.
const TILES: Partial<Record<AppKind, [string, string]>> = {
  journal: ['#4a66a0', '#1d2440'], photobooks: ['#7ba189', '#3f5d4a'], music: ['#ecc36b', '#c07f2c'], films: ['#b85c55', '#6b2430'],
  substack: ['#eb9a6c', '#b5573a'], mail: ['#a3c1e4', '#4a72aa'], terminal: ['#3a3e4c', '#14161c'], camera: ['#9a94c6', '#565089'],
};
const PAPER = '#f4ecd8';

function drawing(kind: AppKind, id: string, art?: string, turning?: boolean): ReactNode {
  switch (kind) {
    case 'profile': return (
      <>
        <rect x="3" y="14" width="94" height="72" rx="12" fill={`url(#${id}-a)`} />
        <rect x="3.8" y="14.8" width="92.4" height="70.4" rx="11.2" fill="none" stroke="#fff" strokeOpacity="0.8" strokeWidth="1.6" />
        <circle cx="29" cy="50" r="19" fill="#ecd3bd" />
        <path d="M29 34.5a8 8 0 0 1 0 16a8 8 0 0 1 0-16zM14.2 61.9a15.5 13 0 0 1 29.6 0a19 19 0 0 1-29.6 0z" fill="#b5573a" />
        <rect x="56" y="37" width="32" height="7" rx="3.5" fill="#b5573a" />
        <path d="M58.5 54.5h24M58.5 64.5h16" stroke="#b5573a" strokeOpacity="0.45" strokeWidth="5.5" strokeLinecap="round" />
      </>
    );
    case 'resume': return (
      <>
        <path d="M20 5h43l19 19v71H20z" fill="#fbf6e9" />
        <path d="M63 5l19 19H63z" fill="#d9c9a4" />
        <circle cx="36" cy="33" r="8" fill="#b5573a" />
        <path d="M50 30h12M50 38h22M30 52h42M30 61h42M30 70h28" stroke="#1d2440" strokeOpacity="0.45" strokeWidth="4" />
        <rect x="12" y="76" width="36" height="16" rx="3" fill="#b5573a" />
        <text x="30" y="88.5" fontSize="12.5" fontWeight="700" fill="#fff" textAnchor="middle" fontFamily="Helvetica, Arial, sans-serif">PDF</text>
      </>
    );
    case 'folder': return (
      <>
        <path d="M4 24a7 7 0 0 1 7-7h23a7 7 0 0 1 5 2l5 5h45a7 7 0 0 1 7 7v45H4z" fill="#a9c1ea" />
        <path d="M12 26h76v20H12z" fill="#fbf6e9" />
        <path d="M4 40a7 7 0 0 1 7-7h78a7 7 0 0 1 7 7v38a8 8 0 0 1-8 8H12a8 8 0 0 1-8-8z" fill={`url(#${id}-a)`} />
        <path d="M10 34.5h80" stroke="#fff" strokeOpacity="0.55" strokeWidth="2" strokeLinecap="round" />
      </>
    );
    case 'bin': return (
      <>
        <path d="M27 32l-5-13 15-13 13 5 12-6 12 11-2 16z" fill="#fbf6e9" />
        <path d="M22 19l16 5 12-13M38 24l8 8M50 11l12 11 12-6M62 22l-5 10" fill="none" stroke="#8d7a58" strokeOpacity="0.6" strokeWidth="1.5" />
        <path d="M13 31h74l-9 63H22z" fill="#dfe7f5" fillOpacity="0.6" />
        <path d="M13 31l9 63M25.3 31l5.7 63M37.7 31l3 63M50 31v63M62.3 31l-3 63M74.7 31l-5.7 63M87 31l-9 63M16 49h68M18.5 67h63" stroke="#fff" strokeWidth="1.9" fill="none" />
        <path d="M11 31h78M23 94h54" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
      </>
    );
    case 'journal': return (
      <>
        <path d="M18 27.5a3 3 0 0 1 3-3h24a5 5 0 0 1 5 4a5 5 0 0 1 5-4h24a3 3 0 0 1 3 3v44a3 3 0 0 1-3 3H55a5 5 0 0 0-5 2a5 5 0 0 0-5-2H21a3 3 0 0 1-3-3z" fill={PAPER} />
        <path d="M50 28.5v48" stroke="#1d2440" strokeOpacity="0.25" strokeWidth="2" />
        <path d="M25 36h18M25 45h18M25 54h18M25 63h11M57 36h9M57 45h9M57 54h18M57 63h11" stroke="#1d2440" strokeOpacity="0.5" strokeWidth="2.6" />
        <path d="M70 24.5h6v28l-3-3.5-3 3.5z" fill="#b5573a" />
      </>
    );
    case 'photobooks': return (
      <>
        <rect x="21" y="19" width="58" height="62" rx="4" fill={PAPER} />
        <path d="M24 19h3v62h-3z" fill="#1d2440" fillOpacity="0.28" />
        <rect x="33" y="28" width="38" height="29" fill="#8fabc9" />
        <circle cx="61" cy="37" r="4.5" fill="#f6dfae" />
        <path d="M33 57l11-16 9 10 6-5 12 11z" fill="#2f4a38" />
        <path d="M33 66.5h20" stroke="#1d2440" strokeOpacity="0.5" strokeWidth="2.6" />
      </>
    );
    case 'music': return (
      <>
        <circle cx="50" cy="50" r="34" fill="#17161a" />
        <path d="M50 21a29 29 0 0 1 24 13M50 79a29 29 0 0 1-24-13" stroke="#fff" strokeOpacity="0.35" strokeWidth="3" fill="none" />
        <g fill="none" stroke="#fff" strokeOpacity="0.18" strokeWidth="1.2"><circle cx="50" cy="50" r="18" /><circle cx="50" cy="50" r="23.5" /></g>
        {art ? (
          <g>
            {turning && <animateTransform attributeName="transform" type="rotate" from="0 50 50" to="360 50 50" dur="1.8s" repeatCount="indefinite" />}
            <clipPath id={`${id}-label`}><circle cx="50" cy="50" r="17" /></clipPath>
            <image href={art} x="33" y="33" width="34" height="34" preserveAspectRatio="xMidYMid slice" clipPath={`url(#${id}-label)`} />
          </g>
        ) : <circle cx="50" cy="50" r="12.5" fill="#b5573a" />}<circle cx="50" cy="50" r="2.6" fill={PAPER} />
      </>
    );
    case 'films': return (
      <>
        <path d="M46 77h36" stroke="#1b1a20" strokeWidth="9" />
        <circle cx="47" cy="48" r="32" fill={PAPER} />
        <g fill="#6b2430"><circle cx="47" cy="29" r="7" /><circle cx="65" cy="42" r="7" /><circle cx="58" cy="63.5" r="7" /><circle cx="36" cy="63.5" r="7" /><circle cx="29" cy="42" r="7" /><circle cx="47" cy="48" r="4" /></g>
      </>
    );
    case 'substack': return (
      <>
        <rect x="24" y="18" width="52" height="64" rx="4" fill={PAPER} />
        <path d="M32 31h19" stroke="#1d2440" strokeOpacity="0.75" strokeWidth="5" />
        <path d="M32 44h36M32 52.5h36M32 61h36M32 69.5h20" stroke="#1d2440" strokeOpacity="0.4" strokeWidth="2.6" />
        <path d="M58 18h11v22l-5.5-5-5.5 5z" fill="#1d2440" />
      </>
    );
    case 'terminal': return (
      <>
        <path d="M30 38l14 12-14 12" fill="none" stroke="#8fb4ff" strokeWidth="6" />
        <path d="M52 64h18" stroke={PAPER} strokeWidth="6" />
      </>
    );
    case 'camera': return (
      <>
        <rect x="28" y="25" width="20" height="10" rx="3" fill={PAPER} />
        <rect x="19" y="32" width="62" height="42" rx="7" fill={PAPER} />
        <circle cx="50" cy="54" r="15" fill="#1d2440" /><circle cx="50" cy="54" r="8.5" fill="#565089" />
        <circle cx="53" cy="51" r="2.5" fill="#fff" fillOpacity="0.7" /><circle cx="72" cy="40" r="2.5" fill="#b8372e" />
      </>
    );
    case 'mail': return (
      <>
        <rect x="17" y="27" width="66" height="47" rx="5" fill={PAPER} />
        <path d="M19 30l31 26 31-26" fill="none" stroke="#1d2440" strokeOpacity="0.45" strokeWidth="2.6" strokeLinejoin="round" />
        <circle cx="50" cy="55" r="6.5" fill="#b8372e" />
      </>
    );
  }
}

const PLAIN: Partial<Record<AppKind, [string, string]>> = { profile: ['#ffffff', '#f0e5cd'], folder: ['#7ea2dc', '#41609d'] };

// `art`: the artwork on the record of the music's icon, which turns while it plays.
export function AppIcon({ kind, art, turning }: { kind: AppKind; art?: string; turning?: boolean }) {
  const id = 'app' + useId().replace(/[^a-z0-9]/gi, ''), tile = TILES[kind], colours = tile ?? PLAIN[kind];
  return (
    <svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true">
      {colours && <defs><linearGradient id={`${id}-a`} x1="0" y1="0" x2="0.3" y2="1"><stop offset="0" stopColor={colours[0]} /><stop offset="1" stopColor={colours[1]} /></linearGradient></defs>}
      {tile && (
        <>
          <rect x="4" y="4" width="92" height="92" rx="23" fill={`url(#${id}-a)`} />
          <rect x="5" y="5" width="90" height="90" rx="22" fill="none" stroke="#fff" strokeOpacity="0.35" strokeWidth="1.8" />
        </>
      )}
      {drawing(kind, id, art, turning)}
    </svg>
  );
}


export const ArrowIcon = ({ way }: { way: 1 | -1 }) => <Icon><path d={way > 0 ? 'M9.5 5.5l6.5 6.5-6.5 6.5' : 'M14.5 5.5L8 12l6.5 6.5'} /></Icon>;
