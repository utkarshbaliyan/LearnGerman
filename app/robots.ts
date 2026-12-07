import type { MetadataRoute } from 'next';
import { absoluteUrl } from './lib/seo';
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/api/', '/media/stories/', '/media/books/', '/audio/', '/grammar?lesson='],
    },
    sitemap: absoluteUrl('/sitemap.xml'),
  };
}
