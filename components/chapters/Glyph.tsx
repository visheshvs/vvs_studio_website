const PATHS = { out: 'M4 12 12 4M5 4h7v7', open: 'M8 2v12M2 8h12', play: 'M4 2.5v11l9-5.5z', down: 'M2 5l6 6 6-6', up: 'M8 15V2M2.5 7.5 8 2l5.5 5.5' };

export default function Glyph({ name }: { name: keyof typeof PATHS }) {
  return <svg viewBox="0 0 16 16" fill={name === 'play' ? 'currentColor' : 'none'} stroke={name === 'play' ? 'none' : 'currentColor'} strokeWidth="1.6" aria-hidden="true"><path d={PATHS[name]} /></svg>;
}
