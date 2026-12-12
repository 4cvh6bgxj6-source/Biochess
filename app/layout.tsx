import type { Metadata, Viewport } from 'next';
import './globals.css';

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
  verification: {
    google: '7kqZ5JNJTyw6BwFMHS8D272rYd_HG6ETHzbUWDm-4Ic',
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black',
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
    <html lang="it">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
        />
      </head>
      <body suppressHydrationWarning className="min-h-screen antialiased selection:bg-[#81B64C]/35 selection:text-white">
        {children}
      </body>
    </html>
  );
}
