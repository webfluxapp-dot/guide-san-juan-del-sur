import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/db';
import { LOCALES, SEGMENTS } from '@/lib/i18n';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/admin', ...LOCALES.map((l) => `/${l}/${SEGMENTS.search[l]}`), '/*?*'] }],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
