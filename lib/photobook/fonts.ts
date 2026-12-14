import { Caveat, EB_Garamond, Playfair_Display, Space_Mono } from 'next/font/google';

// Lora and Inter come from the site layout.
const playfair = Playfair_Display({ subsets: ['latin'], variable: '--font-playfair', display: 'swap', preload: false });
const garamond = EB_Garamond({ subsets: ['latin'], variable: '--font-garamond', display: 'swap', preload: false });
const mono = Space_Mono({ subsets: ['latin'], weight: ['400', '700'], variable: '--font-mono-book', display: 'swap', preload: false });
const caveat = Caveat({ subsets: ['latin'], variable: '--font-caveat', display: 'swap', preload: false });

export const bookFonts = [playfair, garamond, mono, caveat].map((f) => f.variable).join(' ');
