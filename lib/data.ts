// Lecturas públicas: solo tablas/proyecciones publicadas (RLS lo garantiza también en la base).
import { cache } from 'react';
import { publicDb } from './db';
import { normalize, type Season } from './core';
import type { Locale, Section } from './i18n';
import type { Category, GuideSection, PriceRef, PublicBusinessRow, PublicPostRow, Source, Zone } from './types';

const ok = <T>(r: { data: T | null; error: unknown }): T => {
  if (r.error) throw r.error;
  return r.data as T;
};

export const getSettings = cache(async () => {
  const rows = ok(await publicDb().from('settings').select('key,value')) as { key: string; value: any }[];
  const m = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return {
    season: (m.season ?? null) as Season | null,
    rate: (m.exchange_rate ?? { nio_per_usd: 36.6243, source_id: 'bcn', date: '2026-11-28' }) as { nio_per_usd: number; source_id: string; date: string },
    emergency: (m.emergency ?? { police: '118', ambulance: '128', source_id: 'state-dept', checked_on: '2026-11-28' }) as { police: string; ambulance: string; source_id: string; checked_on: string },
  };
});

export const getZones = cache(async () => ok(await publicDb().from('zones').select('*').order('sort')) as Zone[]);
export const getCategories = cache(async () => ok(await publicDb().from('categories').select('*').order('sort')) as Category[]);
export const getGuide = cache(async () => ok(await publicDb().from('guide_sections').select('*').order('sort')) as GuideSection[]);
export const getPriceRefs = cache(async () => ok(await publicDb().from('price_refs').select('*').order('sort')) as PriceRef[]);
export const getSources = cache(async () => ok(await publicDb().from('sources').select('*')) as Source[]);

const LIST_COLS = 'id,slugs,locales,sections,categories,zone_key,name,price_from_usd,first_published_at,updated_at,data';

export type BizFilter = { section?: Section; zone?: string; sub?: string; q?: string; min?: number; max?: number; limit?: number; newest?: boolean; ids?: string[] };

export async function listBusinesses(f: BizFilter = {}) {
  let q = publicDb().from('public_businesses').select(LIST_COLS);
  if (f.section) q = q.contains('sections', [f.section]);
  if (f.zone) q = q.eq('zone_key', f.zone);
  if (f.sub) q = q.contains('categories', [f.sub]);
  if (f.ids) q = q.in('id', f.ids.length ? f.ids : ['00000000-0000-0000-0000-000000000000']);
  if (f.q) {
    // Sin comodines ni caracteres de la sintaxis de filtros de PostgREST.
    const term = normalize(f.q).replace(/[%_,()*\\]/g, ' ').trim();
    if (term) q = q.ilike('search_text', `%${term}%`);
  }
  if (f.min != null) q = q.gte('price_from_usd', f.min);
  if (f.max != null) q = q.lte('price_from_usd', f.max);
  q = f.newest ? q.order('first_published_at', { ascending: false }) : q.order('name');
  if (f.limit) q = q.limit(f.limit);
  return ok(await q) as PublicBusinessRow[];
}

export async function getBusiness(locale: Locale, slug: string) {
  const db = publicDb();
  const own = ok(await db.from('public_businesses').select('*').eq(`slugs->>${locale}`, slug).limit(1)) as PublicBusinessRow[];
  if (own[0]) return { row: own[0], translated: true as const };
  if (locale !== 'es') {
    const es = ok(await db.from('public_businesses').select('*').eq('slugs->>es', slug).limit(1)) as PublicBusinessRow[];
    // Si existe traducción publicada, la URL correcta es la suya; si no, se ofrece «Ver en español».
    if (es[0]) return es[0].slugs[locale] ? { redirect: es[0].slugs[locale]! } : { row: es[0], translated: false as const };
  }
  const red = ok(await db.from('slug_redirects').select('entity_id').eq('entity', 'business').eq('locale', locale).eq('old_slug', slug).limit(1)) as { entity_id: string }[];
  if (red[0]) {
    const cur = ok(await db.from('public_businesses').select('slugs').eq('id', red[0].entity_id).limit(1)) as { slugs: Record<string, string> }[];
    const target = cur[0]?.slugs[locale] ?? cur[0]?.slugs.es;
    if (target) return { redirect: target };
  }
  return null;
}

export async function listPosts(opts: { limit?: number; upcomingEvents?: boolean; businessId?: string } = {}) {
  let q = publicDb().from('public_posts').select('*');
  if (opts.upcomingEvents) q = q.eq('kind', 'event').gte('event_end', new Date().toISOString()).order('event_start');
  else q = q.order('published_on', { ascending: false });
  if (opts.businessId) q = q.contains('business_ids', [opts.businessId]);
  if (opts.limit) q = q.limit(opts.limit);
  const rows = ok(await q) as PublicPostRow[];
  // Los eventos vencidos salen de «Próximos» sin intervención.
  return rows;
}

export async function getPost(locale: Locale, slug: string) {
  const db = publicDb();
  const own = ok(await db.from('public_posts').select('*').eq(`slugs->>${locale}`, slug).limit(1)) as PublicPostRow[];
  if (own[0]) return { row: own[0], translated: true as const };
  if (locale !== 'es') {
    const es = ok(await db.from('public_posts').select('*').eq('slugs->>es', slug).limit(1)) as PublicPostRow[];
    if (es[0]) return es[0].slugs[locale] ? { redirect: es[0].slugs[locale]! } : { row: es[0], translated: false as const };
  }
  const red = ok(await db.from('slug_redirects').select('entity_id').eq('entity', 'post').eq('locale', locale).eq('old_slug', slug).limit(1)) as { entity_id: string }[];
  if (red[0]) {
    const cur = ok(await db.from('public_posts').select('slugs').eq('id', red[0].entity_id).limit(1)) as { slugs: Record<string, string> }[];
    const target = cur[0]?.slugs[locale] ?? cur[0]?.slugs.es;
    if (target) return { redirect: target };
  }
  return null;
}

/** Ejecuta una lectura y separa «falló la conexión» de «sin datos». */
export async function attempt<T>(fn: () => Promise<T>): Promise<{ data: T; error: false } | { data: null; error: true }> {
  try {
    return { data: await fn(), error: false };
  } catch (e) {
    console.error('[data]', e);
    return { data: null, error: true };
  }
}
