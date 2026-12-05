import type { MetadataRoute } from 'next';
import { publicDb, SITE_URL } from '@/lib/db';
import { LOCALES, path, type Locale, type SegKey } from '@/lib/i18n';

export const revalidate = 3600;

const langs = (f: (l: Locale) => string | null, only: readonly Locale[] = LOCALES) =>
  Object.fromEntries(only.map((l) => [l, f(l)]).filter(([, v]) => v).map(([l, v]) => [l, SITE_URL + v]));

/** Solo URLs publicadas e indexables, con alternativas hreflang. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const out: MetadataRoute.Sitemap = [];
  const add = (f: (l: Locale) => string | null, only: readonly Locale[] = LOCALES, lastModified?: string) => {
    const alternates = { languages: langs(f, only) };
    for (const l of only) { const p = f(l); if (p) out.push({ url: SITE_URL + p, lastModified, alternates }); }
  };
  add((l) => path(l));
  for (const k of ['hotels', 'restaurants', 'recreation', 'shops', 'zones', 'guide', 'articles', 'news', 'reels', 'join'] as SegKey[]) add((l) => path(l, k));
  try {
    const db = publicDb();
    const [z, b, p] = await Promise.all([
      db.from('zones').select('key'),
      db.from('public_businesses').select('slugs,locales,updated_at'),
      db.from('public_posts').select('slugs,locales,updated_at'),
    ]);
    for (const x of z.data ?? []) add((l) => path(l, 'zones', x.key));
    for (const x of b.data ?? []) add((l) => (x.slugs[l] ? path(l, 'business', x.slugs[l]) : null), x.locales, x.updated_at);
    for (const x of p.data ?? []) add((l) => (x.slugs[l] ? path(l, 'articles', x.slugs[l]) : null), x.locales, x.updated_at);
  } catch (e) {
    console.error('[sitemap]', e);
  }
  return out;
}
