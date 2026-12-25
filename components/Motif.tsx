// The flat shapes on the pages: each section's object from the studio room, cut from coloured
// paper, and the record sleeves on the Music page. Decoration only. Every object stands on the
// bottom edge of its drawing, which is the bottom edge of the page's coloured band.
import type { ReactNode } from 'react';

const C = { ink: '#1b1613', walnut: '#5a3a24', kraft: '#c2a175', birch: '#dcc49c', cream: '#f4ecd8', white: '#fbf6e9', brick: '#b8452f', mustard: '#d9a62e', navy: '#1d2440', blue: '#3d5598', sky: '#8fabc9', forest: '#2f4a38', leaf: '#7ba189', peach: '#ffb27a', slate: '#6d7c9c', brass: '#c39a52' };

const Monitor = ({ children }: { children: ReactNode }) => (
  <>
    <path d="M198 150h24v48h-24z" fill={C.brass} /><path d="M170 194h80v6h-80z" fill={C.brass} />
    <rect x="112" y="22" width="196" height="132" rx="5" fill={C.ink} />
    {children}
  </>
);
const Lamp = () => (
  <>
    <path d="M22 194h52v6H22z" fill={C.ink} /><path d="M48 196 24 122l46-50" fill="none" stroke={C.ink} strokeWidth="5" strokeLinejoin="round" />
    <circle cx="24" cy="122" r="6" fill={C.brass} /><path d="M50 78a27 27 0 0 1 46 27z" fill={C.mustard} />
  </>
);

const drawings: Record<string, ReactNode> = {
  // The computer, with a person on its screen.
  about: (
    <>
      <Lamp />
      <Monitor>
        <path d="M120 30h180v116H120z" fill={C.cream} />
        <circle cx="258" cy="68" r="22" fill={C.peach} />
        <path d="M150 146a44 44 0 0 1 88 0z" fill={C.navy} /><circle cx="194" cy="78" r="22" fill={C.brick} />
        <path d="M172 78a22 22 0 0 1 44 0z" fill={C.navy} />
      </Monitor>
    </>
  ),
  // The computer again, with a folder on its screen, and boxes beside it.
  projects: (
    <>
      <path d="M14 136h78v64H14z" fill={C.kraft} /><path d="M46 136h14v64H46z" fill={C.birch} />
      <path d="M26 88h54v48H26z" fill={C.brick} /><path d="M47 88h12v48H47z" fill={C.cream} />
      <Monitor>
        <path d="M120 30h180v116H120z" fill={C.sky} />
        <path d="M120 112c40-34 70 14 110-10s46-26 70-22v66H120z" fill={C.cream} />
        <path d="M166 56h32l8 10h48v56h-88z" fill={C.brick} /><path d="M166 76h88v46h-88z" fill={C.mustard} />
      </Monitor>
    </>
  ),
  // Books on the shelf, and a landscape in a frame.
  photobooks: (
    <>
      <path d="M10 62h26v138H10z" fill={C.brick} /><path d="M10 78h26v6H10zM10 176h26v6H10z" fill={C.cream} />
      <path d="M36 84h18v116H36z" fill={C.cream} />
      <path d="M54 48h32v152H54z" fill={C.navy} /><path d="M62 66h16v44H62z" fill={C.mustard} />
      <path d="M86 92h16v108H86z" fill={C.mustard} />
      <path d="m106 200 26-128 24 5-25 123z" fill={C.leaf} /><path d="m128 90 24 5-1.200 6-24-5z" fill={C.cream} />
      <path d="M176 76h134v124H176z" fill={C.ink} /><path d="M184 84h118v108H184z" fill={C.white} />
      <path d="M198 98h90v80h-90z" fill={C.sky} /><circle cx="262" cy="122" r="12" fill={C.peach} />
      <path d="M198 162c22-32 38-20 54-8s24 0 36-10v34h-90z" fill={C.forest} />
    </>
  ),
  // The record player, from above, running off the bottom edge.
  music: (
    <>
      <rect x="34" y="18" width="276" height="200" rx="10" fill={C.walnut} />
      <circle cx="146" cy="128" r="98" fill={C.ink} />
      <g fill="none" stroke="#4a423c" strokeWidth="1.5"><circle cx="146" cy="128" r="86" /><circle cx="146" cy="128" r="74" /><circle cx="146" cy="128" r="62" /><circle cx="146" cy="128" r="50" /></g>
      <circle cx="146" cy="128" r="35" fill={C.brick} /><path d="M111 128a35 35 0 0 1 70 0z" fill={C.cream} /><circle cx="146" cy="128" r="5" fill={C.ink} />
      <circle cx="276" cy="54" r="19" fill={C.brass} /><path d="M276 54v78l-44 40" fill="none" stroke={C.cream} strokeWidth="6" strokeLinejoin="round" /><path d="m238 158 12 13-20 17-11-12z" fill={C.cream} />
    </>
  ),
  // The projector and its picture: the sun on a line.
  moving: (
    <>
      <path d="M70 158 128 18v132l-58 20z" fill={C.cream} opacity="0.2" />
      <path d="M128 18h182v132H128z" fill={C.slate} />
      <path d="M181 100a38 38 0 0 1 76 0z" fill={C.peach} /><path d="M154 108h130v4H154z" fill={C.cream} />
      <path d="M10 150h62v32H10z" fill={C.white} /><circle cx="68" cy="164" r="9" fill={C.ink} /><path d="M20 160h22v3H20zM20 167h22v3H20z" fill={C.slate} />
      <path d="M0 182h92v8H0z" fill={C.ink} /><path d="M6 190h5v10H6zM80 190h5v10h-5z" fill={C.ink} />
    </>
  ),
};

export function Motif({ of, className }: { of: string; className?: string }) {
  return <svg className={className} viewBox="0 0 320 200" aria-hidden="true">{drawings[of]}</svg>;
}

// A sleeve for each music post, by its slug; one without its own gets the sun on a line.
const sleeves: Record<string, ReactNode> = {
  'dj-sets': <><path d="M0 0h100v100H0z" fill={C.forest} /><circle cx="28" cy="50" r="22" fill={C.cream} /><circle cx="72" cy="50" r="22" fill={C.mustard} /><path d="M28 28a22 22 0 0 1 0 44z" fill={C.brick} /><path d="M72 28a22 22 0 0 0 0 44z" fill={C.navy} /></>,
  nexportify: <><path d="M0 0h100v100H0z" fill={C.sky} /><path d="M14 58h14v42H14z" fill={C.navy} /><path d="M34 30h14v70H34z" fill={C.cream} /><path d="M54 46h14v54H54z" fill={C.mustard} /><path d="M74 14h14v86H74z" fill={C.brick} /></>,
  digging: <><path d="M0 0h100v100H0z" fill={C.brick} /><path d="M10 40a40 40 0 0 1 80 0z" fill={C.cream} /><path d="M10 68a40 40 0 0 1 80 0z" fill={C.mustard} /><path d="M10 96a40 40 0 0 1 80 0z" fill={C.navy} /></>,
  'yearly-list': <><path d="M0 0h100v100H0z" fill={C.navy} />{[20, 50, 80].flatMap((y, i) => [20, 50, 80].map((x, j) => <circle key={`${x}-${y}`} cx={x} cy={y} r="11" fill={[C.cream, C.mustard, C.brick, C.sky][(i * 3 + j * 2) % 4]} />))}</>,
  'hifi-bars': <><path d="M0 0h100v100H0z" fill={C.birch} /><path d="M24 8h52v84H24z" fill={C.walnut} /><circle cx="50" cy="64" r="21" fill={C.ink} /><circle cx="50" cy="64" r="8" fill={C.mustard} /><circle cx="50" cy="26" r="10" fill={C.ink} /><circle cx="50" cy="26" r="4" fill={C.cream} /></>,
};
const sun = <><path d="M0 0h100v100H0z" fill={C.blue} /><path d="M24 60a26 26 0 0 1 52 0z" fill={C.peach} /><path d="M12 66h76v4H12z" fill={C.cream} /></>;

export function Sleeve({ of, className }: { of: string; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 128 100" aria-hidden="true">
      <circle cx="80" cy="50" r="46" fill={C.ink} /><circle cx="80" cy="50" r="38" fill="none" stroke="#4a423c" /><circle cx="80" cy="50" r="32" fill="none" stroke="#4a423c" />
      {sleeves[of] ?? sun}
    </svg>
  );
}
