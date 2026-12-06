import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'BioChess',
    short_name: 'BioChess',
    description:
      'Gioca a scacchi online su BioChess con tutte le lingue e bandiere del mondo: sfida amici in tempo reale, allenati con i Coach e il Dummy e guarda la revisione a fine partita.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'any',
    background_color: '#172029',
    theme_color: '#262421',
    prefer_related_applications: false,
    categories: ['games', 'strategy'],
    icons: [
      {
        src: '/pwa-192x192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/pwa-512x512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/pwa-maskable-512x512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}
