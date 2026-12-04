import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-sans',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-mono',
});

export const viewport: Viewport = {
  themeColor: '#262421',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export const metadata: Metadata = {
  applicationName: 'BioChess',
  title: 'BioChess · Scacchi Online',
  description:
    'Gioca a scacchi online su BioChess con tutte le lingue e bandiere del mondo: sfida amici in tempo reale, allenati con i Coach e il Dummy e guarda la revisione a fine partita.',
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'BioChess',
  },
  other: {
    'apple-mobile-web-app-capable': 'yes',
  },
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/favicon-16x16.png', sizes: '16x16', type: 'image/png' },
      { url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
      { url: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
      { url: '/pwa-512x512.png', sizes: '512x512', type: 'image/png' },
    ],
    shortcut: ['/favicon.ico'],
    apple: [
      { url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
    ],
  },
  openGraph: {
    title: 'BioChess · Scacchi Online',
    description:
      'Gioca a scacchi online su BioChess con tutte le lingue e bandiere del mondo: sfida amici in tempo reale, allenati con i Coach e il Dummy e guarda la revisione a fine partita.',
    type: 'website',
    images: [
      {
        url: '/pwa-512x512.png',
        width: 512,
        height: 512,
        alt: 'BioChess',
      },
    ],
  },
  twitter: {
    card: 'summary',
    title: 'BioChess · Scacchi Online',
    description:
      'Gioca a scacchi online su BioChess con tutte le lingue e bandiere del mondo: sfida amici in tempo reale, allenati con i Coach e il Dummy e guarda la revisione a fine partita.',
    images: ['/pwa-512x512.png'],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="it" className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}>
      <body suppressHydrationWarning className="min-h-screen antialiased selection:bg-[#81B64C]/35 selection:text-white">
        {children}
      </body>
    </html>
  );
}
