// Construye la versión pública (instantánea) de un negocio o publicación a partir de las tablas editoriales.
// La misma función sirve para la vista previa (URLs firmadas del bucket privado) y para publicar (bucket público).
import type { SupabaseClient } from '@supabase/supabase-js';
import { LOCALES, type I18n, type Locale, type Section } from './i18n';
import { normalize, toUsd } from './core';
import type { BusinessSnap, ItemSnap, MediaSnap, PostSnap } from './types';

type Row = Record<string, any>;
export type UrlFor = (path: string) => string;

async function loadMedia(db: SupabaseClient, entityIds: string[], extraIds: (string | null)[]) {
  const { data: links, error: e1 } = await db.from('media_links').select('*').in('entity_id', entityIds).order('sort');
  if (e1) throw e1;
  const ids = new Set<string>([...(links ?? []).map((l) => l.media_id), ...(extraIds.filter(Boolean) as string[])]);
  let media: Row[] = [];
  if (ids.size) {
    const { data, error } = await db.from('media').select('*').in('id', [...ids]);
    if (error) throw error;
    media = data ?? [];
    const sub = media.flatMap((m) => [m.poster_id, m.captions_id]).filter((x) => x && !ids.has(x));
    if (sub.length) {
      const { data: more, error: e3 } = await db.from('media').select('*').in('id', sub);
      if (e3) throw e3;
      media = media.concat(more ?? []);
    }
  }
  return { links: links ?? [], media };
}

export async function loadBusinessRaw(db: SupabaseClient, id: string) {
  const { data: b, error } = await db
    .from('businesses')
    .select('*, zones(key,name), business_categories(category_key, categories(key,section,name,sort)), business_hours(*), menu_categories(*), offer_items(*), reviews(*)')
    .eq('id', id)
    .single();
  if (error) throw error;
  const itemIds = (b.offer_items as Row[]).map((i) => i.id);
  const m = await loadMedia(db, [id, ...itemIds], [b.menu_pdf_media_id]);
  return { b, ...m };
}

export async function loadPostRaw(db: SupabaseClient, id: string) {
  const { data: p, error } = await db.from('posts').select('*, post_businesses(business_id)').eq('id', id).single();
  if (error) throw error;
  const m = await loadMedia(db, [id], [p.cover_media_id]);
  return { p, ...m };
}

/** Todas las rutas de storage que necesita una vista previa (para firmarlas en lote). */
export const mediaPaths = (media: Row[]) => media.flatMap((m) => Object.values(m.variants ?? {}) as string[]);

function mediaSnap(m: Row | undefined, byId: Map<string, Row>, url: UrlFor, link?: Row): MediaSnap | null {
  if (!m) return null;
  const src = Object.fromEntries(Object.entries(m.variants ?? {}).map(([k, p]) => [k, url(p as string)]));
  const poster = m.poster_id ? byId.get(m.poster_id) : undefined;
  const cap = m.captions_id ? byId.get(m.captions_id) : undefined;
  return {
    id: m.id, kind: m.kind, w: m.width, h: m.height, src, alt: m.alt ?? {}, caption: link?.caption ?? {},
    poster: poster ? url(String(Object.values(poster.variants ?? {}).at(-1))) : null,
    captions: cap?.variants?.file ? { src: url(cap.variants.file), lang: m.captions_lang || 'es' } : null,
  };
}

const usedIds = (byId: Map<string, Row>, ids: string[]) =>
  [...new Set(ids.flatMap((id) => [id, byId.get(id)?.poster_id, byId.get(id)?.captions_id]).filter(Boolean))] as string[];

export function buildBusinessSnap(raw: Awaited<ReturnType<typeof loadBusinessRaw>>, url: UrlFor, nioPerUsd: number) {
  const { b, links, media } = raw;
  const byId = new Map(media.map((m) => [m.id, m]));
  const linksFor = (eid: string) => links.filter((l) => l.entity_id === eid).sort((x, y) => x.sort - y.sort);
  const snapList = (eid: string) => linksFor(eid).map((l) => mediaSnap(byId.get(l.media_id), byId, url, l)).filter(Boolean) as MediaSnap[];

  const bLinks = linksFor(b.id);
  const coverLink = bLinks.find((l) => l.is_cover && byId.get(l.media_id)?.kind === 'image') ?? bLinks.find((l) => byId.get(l.media_id)?.kind === 'image');
  const categories = (b.business_categories as Row[])
    .map((bc) => bc.categories)
    .filter(Boolean)
    .sort((x, y) => x.sort - y.sort)
    .map((c) => ({ key: c.key, section: c.section as Section, name: c.name as I18n }));
  const sections = [...new Set(categories.map((c) => c.section))];

  const items: ItemSnap[] = (b.offer_items as Row[])
    .sort((x, y) => x.sort - y.sort)
    .map((i) => ({
      id: i.id, kind: i.kind, category_id: i.menu_category_id, name: i.name, description: i.description ?? {},
      price: i.price == null ? null : Number(i.price), currency: i.currency, unit: i.unit, occupancy: i.occupancy ?? {},
      attributes: i.attributes ?? {}, available: i.available, media: snapList(i.id),
    }));

  const priced = items
    .filter((i) => i.available)
    .map((i) => ({ usd: toUsd(i.price, i.currency, nioPerUsd), unit: i.unit }))
    .filter((p): p is { usd: number; unit: string | null } => p.usd != null)
    .sort((x, y) => x.usd - y.usd);

  const reviews = (b.reviews as Row[])
    .filter((r) => r.status === 'published')
    .sort((x, y) => (x.review_date < y.review_date ? 1 : -1))
    .map((r) => ({ id: r.id, body: r.body, lang: r.lang, date: r.review_date, author: r.author_display, provenance: r.provenance, rating: r.rating, provided_by_business: r.provided_by_business }));
  // Promedio solo con puntuaciones auténticas: publicadas, con nota y no facilitadas por el negocio.
  const scored = reviews.filter((r) => r.rating != null && !r.provided_by_business);
  const rating = scored.length ? { avg: Math.round((scored.reduce((s, r) => s + (r.rating as number), 0) / scored.length) * 10) / 10, count: scored.length } : null;

  const locales = (LOCALES as readonly Locale[]).filter((l) => l === 'es' || ((b.locales as string[]).includes(l) && b.slugs?.[l]));
  const now = new Date().toISOString();
  const snap: BusinessSnap = {
    id: b.id, name: b.name, slugs: b.slugs, locales, sections, categories,
    zone: b.zones ? { key: b.zones.key, name: b.zones.name } : null,
    summary: b.summary, story: b.story, address: b.address, season_exceptions: b.season_exceptions, accessibility: b.accessibility,
    location_confirmed: b.location_confirmed, lat: b.lat == null ? null : Number(b.lat), lng: b.lng == null ? null : Number(b.lng),
    map_url: b.map_url, website: b.website, services: b.services, payment_methods: b.payment_methods, details: b.details ?? {},
    hours: (b.business_hours as Row[]).sort((x, y) => x.day - y.day).map((h) => ({ day: h.day, opens: h.opens?.slice(0, 5) ?? null, closes: h.closes?.slice(0, 5) ?? null, closed: h.closed })),
    menu_pdf: b.menu_pdf_media_id ? mediaSnap(byId.get(b.menu_pdf_media_id), byId, url) : null,
    cover: coverLink ? mediaSnap(byId.get(coverLink.media_id), byId, url, coverLink) : null,
    media: snapList(b.id),
    menu_categories: (b.menu_categories as Row[]).sort((x, y) => x.sort - y.sort).map((c) => ({ id: c.id, name: c.name })),
    items, reviews, rating,
    price_hint: priced[0] ?? null,
    seo_title: b.seo_title ?? {}, seo_description: b.seo_description ?? {},
    first_published_at: b.first_published_at ?? now,
    updated_at: now,
  };

  const allMediaIds = usedIds(byId, [...links.map((l) => l.media_id), ...(b.menu_pdf_media_id ? [b.menu_pdf_media_id] : [])]);
  const search = [b.name, ...Object.values(b.summary ?? {}), ...categories.flatMap((c) => Object.values(c.name)), ...Object.values(b.zones?.name ?? {}),
    ...items.flatMap((i) => Object.values(i.name)), ...Object.values(b.details?.cuisine ?? {}), ...Object.values(b.details?.specialties ?? {})].join(' ');

  const row = {
    id: b.id, slugs: Object.fromEntries(locales.map((l) => [l, b.slugs[l]])), locales, sections,
    categories: categories.map((c) => c.key), zone_key: b.zone_key, name: b.name, price_from_usd: snap.price_hint?.usd ?? null,
    first_published_at: snap.first_published_at, updated_at: now, search_text: normalize(search), data: snap, media_ids: allMediaIds,
  };
  return { snap, row };
}

export function buildPostSnap(raw: Awaited<ReturnType<typeof loadPostRaw>>, url: UrlFor) {
  const { p, links, media } = raw;
  const byId = new Map(media.map((m) => [m.id, m]));
  const list = links.sort((x, y) => x.sort - y.sort).map((l) => mediaSnap(byId.get(l.media_id), byId, url, l)).filter(Boolean) as MediaSnap[];
  const locales = (LOCALES as readonly Locale[]).filter((l) => l === 'es' || ((p.locales as string[]).includes(l) && p.slugs?.[l] && p.title?.[l]));
  const now = new Date().toISOString();
  const snap: PostSnap = {
    id: p.id, kind: p.kind, slugs: p.slugs, locales, title: p.title, description: p.description, body: p.body, author: p.author,
    published_on: p.published_on, event_start: p.event_start, event_end: p.event_end, commercial_cta: p.commercial_cta,
    cover: p.cover_media_id ? mediaSnap(byId.get(p.cover_media_id), byId, url) : list.find((m) => m.kind === 'image') ?? null,
    media: list, updated_at: now,
  };
  const row = {
    id: p.id, slugs: Object.fromEntries(locales.map((l) => [l, p.slugs[l]])), locales, kind: p.kind, published_on: p.published_on,
    event_start: p.event_start, event_end: p.event_end, business_ids: (p.post_businesses as Row[]).map((x) => x.business_id), updated_at: now,
    search_text: normalize([...Object.values(p.title ?? {}), ...Object.values(p.description ?? {})].join(' ')),
    data: snap, media_ids: usedIds(byId, [...links.map((l) => l.media_id), ...(p.cover_media_id ? [p.cover_media_id] : [])]),
  };
  return { snap, row };
}
