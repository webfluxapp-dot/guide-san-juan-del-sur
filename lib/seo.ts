import type { Metadata } from 'next';
import { SITE_URL } from './db';
import type { Locale } from './i18n';

const OG_LOCALE: Record<Locale, string> = { es: 'es_NI', en: 'en_US', fr: 'fr_FR', de: 'de_DE', it: 'it_IT', pt: 'pt_BR' };

/** Canonical propio, hreflang recíproco (solo versiones publicadas) y x-default; tarjetas sociales. */
export function meta(o: { locale: Locale; title: string; description: string; alternates: Partial<Record<Locale, string>>; image?: string | null; noindex?: boolean; type?: 'website' | 'article' }): Metadata {
  const canonical = o.alternates[o.locale];
  const languages: Record<string, string> = {};
  for (const [l, p] of Object.entries(o.alternates)) if (p) languages[l] = SITE_URL + p;
  if (o.alternates.es) languages['x-default'] = SITE_URL + o.alternates.es;
  const image = o.image ?? `${SITE_URL}/img/portada-cristo-1600.webp`;
  return {
    title: { absolute: o.title },
    description: o.description,
    alternates: canonical ? { canonical: SITE_URL + canonical, languages } : undefined,
    robots: o.noindex ? { index: false, follow: true } : undefined,
    openGraph: { title: o.title, description: o.description, url: canonical ? SITE_URL + canonical : undefined, siteName: 'Guide San Juan del Sur', locale: OG_LOCALE[o.locale], type: o.type ?? 'website', images: [{ url: image }] },
    twitter: { card: 'summary_large_image', title: o.title, description: o.description, images: [image] },
  };
}
