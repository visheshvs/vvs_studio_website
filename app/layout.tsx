import type { Metadata } from "next";
import { Lora, Inter } from 'next/font/google';
import { Analytics } from '@/components/Analytics';
import RoomVeil from '@/components/RoomVeil';
import "./globals.css";
import "./dark.css";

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
    <html lang="en" className={`${lora.variable} ${inter.variable}`}>
      <body className="antialiased">
        {children}
        <RoomVeil />
        <Analytics />
      </body>
    </html>
  );
}

