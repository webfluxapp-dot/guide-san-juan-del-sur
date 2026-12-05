import { notFound } from 'next/navigation';
import Shell from '@/components/Shell';
import { ArticlesView, GuideView, JoinView, NewsView, ReelsView, SearchView, SectionView, ZonesView, type SP } from '@/components/views';
import { dict, FEED, LOCALES, path, SECTIONS, segKey, type Locale, type Section, type SegKey } from '@/lib/i18n';
import { meta } from '@/lib/seo';

export const revalidate = 300;
type Props = { params: Promise<{ locale: Locale; seg: string }>; searchParams: Promise<SP> };

const LIST_KEYS: SegKey[] = [...SECTIONS, 'zones', 'guide', 'articles', 'news', 'reels', 'join', 'search'];
const resolve = (l: Locale, seg: string) => {
  const k = segKey(l, seg);
  return k && LIST_KEYS.includes(k) ? k : null;
};
const alts = (k: SegKey) => Object.fromEntries(LOCALES.map((l) => [l, path(l, k)]));

export async function generateMetadata({ params, searchParams }: Props) {
  const { locale: l, seg } = await params;
  const k = resolve(l, seg);
  if (!k) return {};
  const d = dict(l).meta;
  const titles: Record<string, [string, string]> = {
    hotels: [d.hotelsTitle, d.hotelsDesc], restaurants: [d.restaurantsTitle, d.restaurantsDesc], recreation: [d.recreationTitle, d.recreationDesc],
    shops: [d.shopsTitle, d.shopsDesc], zones: [d.zonesTitle, d.zonesDesc], guide: [d.guideTitle, d.guideDesc], articles: [d.articlesTitle, d.articlesDesc],
    join: [d.joinTitle, d.joinDesc], search: [d.searchTitle, d.homeDesc],
    news: [FEED[l].newsTitle, FEED[l].newsDesc], reels: [FEED[l].reelsTitle, FEED[l].reelsDesc],
  };
  // Filtros, búsquedas internas y parámetros: fuera del índice, canonical a la URL limpia.
  const sp = (SECTIONS as readonly string[]).includes(k) || k === 'join' ? await searchParams : {};
  const noindex = k === 'search' || Object.keys(sp).length > 0;
  return meta({ locale: l, title: titles[k][0], description: titles[k][1], alternates: alts(k), noindex });
}

export default async function ListPage({ params, searchParams }: Props) {
  const { locale: l, seg } = await params;
  const k = resolve(l, seg);
  if (!k) notFound();
  let view: React.ReactNode;
  if ((SECTIONS as readonly string[]).includes(k)) view = <SectionView l={l} section={k as Section} sp={await searchParams} />;
  else if (k === 'zones') view = <ZonesView l={l} />;
  else if (k === 'guide') view = <GuideView l={l} />;
  else if (k === 'articles') view = <ArticlesView l={l} />;
  else if (k === 'news') view = <NewsView l={l} />;
  else if (k === 'reels') view = <ReelsView l={l} />;
  else if (k === 'join') view = <JoinView l={l} sp={await searchParams} />;
  else view = <SearchView l={l} sp={await searchParams} />;
  return <Shell locale={l} alternates={alts(k)}>{view}</Shell>;
}
