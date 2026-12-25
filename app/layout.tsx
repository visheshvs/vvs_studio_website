import type { Metadata } from "next";
import { Lora, Inter, Mansalva } from 'next/font/google';
import { Analytics } from '@/components/Analytics';
import RoomVeil from '@/components/RoomVeil';
import "./globals.css";

const lora = Lora({
  subsets: ['latin'],
  variable: '--font-lora',
  display: 'swap',
});

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

// The journal's handwriting: its headings, dates and short notes, never long text.
const mansalva = Mansalva({
  weight: '400',
  subsets: ['latin'],
  variable: '--font-mansalva',
  display: 'swap',
});

export const metadata: Metadata = {
  title: "Studia Medio",
  description: "Between ideas and form",
  icons: {
    icon: '/favicon.ico',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${lora.variable} ${inter.variable} ${mansalva.variable}`}>
      <body className="antialiased">
        {children}
        <RoomVeil />
        <Analytics />
      </body>
    </html>
  );
}

