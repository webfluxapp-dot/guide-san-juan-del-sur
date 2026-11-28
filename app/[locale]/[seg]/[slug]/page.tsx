import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import BusinessView from '@/components/BusinessView';
import PostView from '@/components/PostView';
import Shell from '@/components/Shell';
import { ZoneView } from '@/components/views';
import { getBusiness, getPost, getSettings, getZones, listBusinesses, listPosts } from '@/lib/data';
import { dict, fill, LOCALES, path, segKey, tr, type Locale } from '@/lib/i18n';
import { meta } from '@/lib/seo';

export const revalidate = 3600; // además se invalida al publicar o retirar
type Props = { params: Promise<{ locale: Locale; seg: string; slug: string }> };

const altsFor = (key: 'business' | 'articles', slugs: Record<string, string | undefined>, locales: Locale[]) =>
  Object.fromEntries(locales.filter((l) => slugs[l]).map((l) => [l, path(l, key, slugs[l])]));

/** Selector de idioma: misma entidad; si no está traducida, su URL ofrece «Ver en español». */
const switcher = (key: 'business' | 'articles', slugs: Record<string, string | undefined>) =>
  Object.fromEntries(LOCALES.map((l) => [l, path(l, key, slugs[l] ?? slugs.es)]));

async function load(l: Locale, seg: string, raw: string) {
  const slug = decodeURIComponent(raw);
  const k = segKey(l, seg);
  if (k === 'business') {
    const r = await getBusiness(l, slug);
    if (r && 'redirect' in r) permanentRedirect(path(l, 'business', r.redirect));
    return r ? { kind: 'business' as const, ...r } : null;
  }
  if (k === 'articles') {
    const r = await getPost(l, slug);
    if (r && 'redirect' in r) permanentRedirect(path(l, 'articles', r.redirect));
    return r ? { kind: 'post' as const, ...r } : null;
  }
  if (k === 'zones') {
    const z = (await getZones()).find((x) => x.key === slug);
    return z ? { kind: 'zone' as const, zone: z } : null;
  }
  return null;
}

export async function generateMetadata({ params }: Props) {
  const { locale: l, seg, slug } = await params;
  const r = await load(l, seg, slug);
  if (!r) return {};
  const d = dict(l);
  if (r.kind === 'zone') {
    return meta({ locale: l, title: fill(d.meta.zoneTitle, { zone: tr(r.zone.name, l) }), description: tr(r.zone.description, l) || d.meta.zonesDesc, alternates: Object.fromEntries(LOCALES.map((x) => [x, path(x, 'zones', r.zone.key)])) });
  }
  if (r.kind === 'business') {
    const b = r.row.data;
    if (!r.translated) return meta({ locale: l, title: b.name, description: tr(b.summary, 'es'), alternates: altsFor('business', b.slugs, b.locales), noindex: true });
    const cat = tr(b.categories[0]?.name, l);
    const title = tr(b.seo_title, l) || (b.zone ? fill(d.meta.businessTitle, { name: b.name, zone: tr(b.zone.name, l), category: cat }) : fill(d.meta.businessTitleNoZone, { name: b.name, category: cat }));
    return meta({ locale: l, title, description: tr(b.seo_description, l) || tr(b.summary, l).slice(0, 160), alternates: altsFor('business', b.slugs, b.locales), image: b.cover ? Object.values(b.cover.src).at(-1) : null });
  }
  const p = r.row.data;
  if (!r.translated) return meta({ locale: l, title: tr(p.title, 'es'), description: tr(p.description, 'es'), alternates: altsFor('articles', p.slugs, p.locales), noindex: true });
  return meta({ locale: l, title: `${tr(p.title, l)} | Guide San Juan del Sur`, description: tr(p.description, l), alternates: altsFor('articles', p.slugs, p.locales), image: p.cover ? Object.values(p.cover.src).at(-1) : null, type: 'article' });
}

function OnlySpanish({ l, name, href }: { l: Locale; name: string; href: string }) {
  const d = dict(l);
  return (
    <div className="wrap page narrow-page">
      <h1 lang="es">{name}</h1>
      <p className="notice">{d.ui.onlySpanish}</p>
      <Link className="btn btn-sea" href={href} hrefLang="es">{d.ui.viewSpanish}</Link>
    </div>
  );
}

export default async function DetailPage({ params }: Props) {
  const { locale: l, seg, slug } = await params;
  const r = await load(l, seg, slug);
  if (!r) notFound();
  if (r.kind === 'zone') {
    return <Shell locale={l} alternates={Object.fromEntries(LOCALES.map((x) => [x, path(x, 'zones', r.zone.key)]))}><ZoneView l={l} zoneKey={r.zone.key} /></Shell>;
  }
  const settings = await getSettings().catch(() => null);
  const rate = settings?.rate.nio_per_usd ?? 36.6243;
  if (r.kind === 'business') {
    const b = r.row.data;
    if (!r.translated) return <Shell locale={l} alternates={switcher('business', b.slugs)}><OnlySpanish l={l} name={b.name} href={path('es', 'business', b.slugs.es)} /></Shell>;
    const [nearby, posts] = await Promise.all([
      b.zone ? listBusinesses({ zone: b.zone.key, limit: 5 }).then((x) => x.filter((n) => n.id !== b.id).slice(0, 4)).catch(() => []) : Promise.resolve([]),
      listPosts({ businessId: b.id, limit: 3 }).catch(() => []),
    ]);
    return <Shell locale={l} alternates={switcher('business', b.slugs)}><BusinessView b={b} l={l} rate={rate} nearby={nearby} posts={posts} /></Shell>;
  }
  const p = r.row.data;
  if (!r.translated) return <Shell locale={l} alternates={switcher('articles', p.slugs)}><OnlySpanish l={l} name={tr(p.title, 'es')} href={path('es', 'articles', p.slugs.es)} /></Shell>;
  const related = r.row.business_ids.length ? await listBusinesses({ ids: r.row.business_ids }).catch(() => []) : [];
  return <Shell locale={l} alternates={switcher('articles', p.slugs)}><PostView p={p} l={l} related={related} rate={rate} /></Shell>;
}
