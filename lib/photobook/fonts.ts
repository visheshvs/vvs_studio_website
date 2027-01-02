import {
  Bodoni_Moda, Bricolage_Grotesque, Caveat, Cormorant_Garamond, Courier_Prime, DM_Sans, DM_Serif_Display, EB_Garamond, Fraunces, Hanken_Grotesk, Homemade_Apple,
  IBM_Plex_Mono, Instrument_Serif, Jost, Libre_Caslon_Text, Manrope, Newsreader, Playfair_Display, Reenie_Beanie, Space_Grotesk, Space_Mono, Syne,
} from 'next/font/google';

// Lora and Inter come from the site layout. A font's file is only fetched by a page that shows it.
const playfair = Playfair_Display({ subsets: ['latin'], variable: '--font-playfair', display: 'swap', preload: false });
const garamond = EB_Garamond({ subsets: ['latin'], variable: '--font-garamond', display: 'swap', preload: false });
const mono = Space_Mono({ subsets: ['latin'], weight: ['400', '700'], variable: '--font-mono-book', display: 'swap', preload: false });
const caveat = Caveat({ subsets: ['latin'], variable: '--font-caveat', display: 'swap', preload: false });
const cormorant = Cormorant_Garamond({ subsets: ['latin'], weight: '400', variable: '--font-cormorant', display: 'swap', preload: false });
const fraunces = Fraunces({ subsets: ['latin'], variable: '--font-fraunces', display: 'swap', preload: false });
const newsreader = Newsreader({ subsets: ['latin'], variable: '--font-newsreader', display: 'swap', preload: false });
const caslon = Libre_Caslon_Text({ subsets: ['latin'], weight: '400', variable: '--font-caslon', display: 'swap', preload: false });
const instrument = Instrument_Serif({ subsets: ['latin'], weight: '400', variable: '--font-instrument', display: 'swap', preload: false });
const bodoni = Bodoni_Moda({ subsets: ['latin'], variable: '--font-bodoni', display: 'swap', preload: false });
const dmserif = DM_Serif_Display({ subsets: ['latin'], weight: '400', variable: '--font-dmserif', display: 'swap', preload: false });
const syne = Syne({ subsets: ['latin'], variable: '--font-syne', display: 'swap', preload: false });
const bricolage = Bricolage_Grotesque({ subsets: ['latin'], variable: '--font-bricolage', display: 'swap', preload: false });
const dmsans = DM_Sans({ subsets: ['latin'], variable: '--font-dmsans', display: 'swap', preload: false });
const hanken = Hanken_Grotesk({ subsets: ['latin'], variable: '--font-hanken', display: 'swap', preload: false });
const spacegrotesk = Space_Grotesk({ subsets: ['latin'], variable: '--font-spacegrotesk', display: 'swap', preload: false });
const jost = Jost({ subsets: ['latin'], variable: '--font-jost', display: 'swap', preload: false });
const manrope = Manrope({ subsets: ['latin'], variable: '--font-manrope', display: 'swap', preload: false });
const plexmono = IBM_Plex_Mono({ subsets: ['latin'], weight: '400', variable: '--font-plexmono', display: 'swap', preload: false });
const courier = Courier_Prime({ subsets: ['latin'], weight: '400', variable: '--font-courier', display: 'swap', preload: false });
const reenie = Reenie_Beanie({ subsets: ['latin'], weight: '400', variable: '--font-reenie', display: 'swap', preload: false });
const homemade = Homemade_Apple({ subsets: ['latin'], weight: '400', variable: '--font-homemade', display: 'swap', preload: false });

export const bookFonts = [
  playfair, garamond, mono, caveat, cormorant, fraunces, newsreader, caslon, instrument, bodoni, dmserif, syne, bricolage, dmsans, hanken, spacegrotesk, jost, manrope, plexmono, courier, reenie, homemade,
].map((f) => f.variable).join(' ');
