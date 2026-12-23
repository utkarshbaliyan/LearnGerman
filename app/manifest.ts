import type { MetadataRoute } from 'next';
import { SITE_DESCRIPTION } from './lib/seo';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'LeseLaut — Learn German with stories',
    short_name: 'LeseLaut',
    description: SITE_DESCRIPTION,
    lang: 'en',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#fffdf9',
    theme_color: '#fffdf9',
    categories: ['education'],
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Stories', url: '/stories' },
      { name: 'Vocabulary', url: '/vocabulary' },
      { name: 'Grammar', url: '/grammar' },
    ],
  };
}
