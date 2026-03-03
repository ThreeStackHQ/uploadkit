import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/api/', '/files', '/usage', '/api-keys', '/settings'],
      },
    ],
    sitemap: 'https://uploadkit.io/sitemap.xml',
  };
}
