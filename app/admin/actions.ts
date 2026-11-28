'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import type { SupabaseClient } from '@supabase/supabase-js';
import { requireAdmin } from '@/lib/db-server';
import { publicMediaUrl } from '@/lib/db';
import { buildBusinessSnap, buildPostSnap, loadBusinessRaw, loadPostRaw } from '@/lib/snapshot';
import { tr } from '@/lib/i18n';

type Result = { ok: true; message?: string } | { ok: false; error: string };
const fail = (error: string): Result => ({ ok: false, error });

async function admin() {
  const a = await requireAdmin();
  if (!a) throw new Error('No autorizado');
  return a.db;
}

/** Invalida directorios, fichas, sitemap y páginas en todos los idiomas. */
function revalidateAll() {
  revalidatePath('/', 'layout');
  revalidatePath('/sitemap.xml');
}

async function rate(db: SupabaseClient) {
  const { data } = await db.from('settings').select('value').eq('key', 'exchange_rate').single();
  return Number(data?.value?.nio_per_usd) || 36.6243;
}

/** Copia al bucket público los medios usados por contenido publicado y retira los que ya nadie publica. */
async function syncPublicMedia(db: SupabaseClient) {
  const [b, p, m] = await Promise.all([
    db.from('public_businesses').select('media_ids'),
    db.from('public_posts').select('media_ids'),
    db.from('media').select('id,variants,is_public'),
  ]);
  if (b.error || p.error || m.error) throw b.error ?? p.error ?? m.error;
  const used = new Set([...(b.data ?? []), ...(p.data ?? [])].flatMap((r) => r.media_ids as string[]));
  for (const row of m.data ?? []) {
    const paths = Object.values(row.variants ?? {}) as string[];
    if (used.has(row.id) && !row.is_public) {
      for (const path of paths) {
        const { error } = await db.storage.from('media').copy(path, path, { destinationBucket: 'public-media' });
        if (error && !/exists|Duplicate/i.test(error.message)) throw error;
      }
      await db.from('media').update({ is_public: true }).eq('id', row.id);
    } else if (!used.has(row.id) && row.is_public) {
      if (paths.length) await db.storage.from('public-media').remove(paths);
      await db.from('media').update({ is_public: false }).eq('id', row.id);
    }
  }
}

// ───────── Negocios ─────────
export async function publishBusiness(id: string): Promise<Result> {
  try {
    const db = await admin();
    const raw = await loadBusinessRaw(db, id);
    const b = raw.b;
    if (b.is_test) return fail('Es una ficha técnica de prueba: desmarcá «Ficha de prueba» antes de publicarla.');
    if (!b.business_categories.length) return fail('Elegí al menos una categoría.');
    if (!tr(b.summary, 'es')) return fail('Falta el resumen en español.');
    const firstTime = !b.first_published_at;
    if (firstTime) b.first_published_at = new Date().toISOString();
    const { row } = buildBusinessSnap(raw, publicMediaUrl, await rate(db));
    const up = await db.from('public_businesses').upsert(row);
    if (up.error) return fail(up.error.code === '23505' ? 'Ese slug ya lo usa otra ficha publicada.' : up.error.message);
    const st = await db.from('businesses').update({ status: 'published', has_unpublished_changes: false, ...(firstTime && { first_published_at: b.first_published_at }) }).eq('id', id);
    if (st.error) return fail(st.error.message);
    await syncPublicMedia(db);
    revalidateAll();
    return { ok: true, message: 'Publicado. La versión pública ya está actualizada.' };
  } catch (e: any) {
    return fail(e?.message ?? 'Error al publicar');
  }
}

export async function setBusinessStatus(id: string, status: 'retired' | 'archived' | 'draft'): Promise<Result> {
  try {
    const db = await admin();
    const del = await db.from('public_businesses').delete().eq('id', id);
    if (del.error) return fail(del.error.message);
    const up = await db.from('businesses').update({ status, has_unpublished_changes: true }).eq('id', id);
    if (up.error) return fail(up.error.message);
    await syncPublicMedia(db);
    revalidateAll();
    return { ok: true, message: status === 'draft' ? 'Restaurado como borrador.' : status === 'retired' ? 'Retirado del sitio público.' : 'Archivado.' };
  } catch (e: any) {
    return fail(e?.message ?? 'Error');
  }
}

export async function deleteBusiness(id: string): Promise<Result> {
  try {
    const db = await admin();
    const { data: items } = await db.from('offer_items').select('id').eq('business_id', id);
    // Se quitan los vínculos; los archivos quedan en la biblioteca por si otra ficha los usa.
    await db.from('media_links').delete().in('entity_id', [id, ...(items ?? []).map((i) => i.id)]);
    await db.from('businesses').update({ menu_pdf_media_id: null }).eq('id', id);
    const del = await db.from('businesses').delete().eq('id', id);
    if (del.error) return fail(del.error.message);
    await syncPublicMedia(db);
    revalidateAll();
    return { ok: true };
  } catch (e: any) {
    return fail(e?.message ?? 'Error');
  }
}

// ───────── Publicaciones ─────────
export async function publishPost(id: string): Promise<Result> {
  try {
    const db = await admin();
    const raw = await loadPostRaw(db, id);
    if (raw.p.is_test) return fail('Es una publicación de prueba: desmarcá «Prueba» antes de publicar.');
    if (!tr(raw.p.title, 'es') || !tr(raw.p.body, 'es')) return fail('Faltan el título o el cuerpo en español.');
    if (raw.p.kind === 'event' && (!raw.p.event_start || !raw.p.event_end)) return fail('Un evento necesita fecha de inicio y fin.');
    const { row } = buildPostSnap(raw, publicMediaUrl);
    const up = await db.from('public_posts').upsert(row);
    if (up.error) return fail(up.error.code === '23505' ? 'Ese slug ya lo usa otra publicación.' : up.error.message);
    await db.from('posts').update({ status: 'published', has_unpublished_changes: false }).eq('id', id);
    await syncPublicMedia(db);
    revalidateAll();
    return { ok: true, message: 'Publicación en línea.' };
  } catch (e: any) {
    return fail(e?.message ?? 'Error al publicar');
  }
}

export async function setPostStatus(id: string, status: 'retired' | 'archived' | 'draft'): Promise<Result> {
  try {
    const db = await admin();
    await db.from('public_posts').delete().eq('id', id);
    const up = await db.from('posts').update({ status, has_unpublished_changes: true }).eq('id', id);
    if (up.error) return fail(up.error.message);
    await syncPublicMedia(db);
    revalidateAll();
    return { ok: true };
  } catch (e: any) {
    return fail(e?.message ?? 'Error');
  }
}

export async function deletePost(id: string): Promise<Result> {
  try {
    const db = await admin();
    await db.from('media_links').delete().eq('entity_id', id);
    await db.from('posts').update({ cover_media_id: null }).eq('id', id);
    const del = await db.from('posts').delete().eq('id', id);
    if (del.error) return fail(del.error.message);
    await syncPublicMedia(db);
    revalidateAll();
    return { ok: true };
  } catch (e: any) {
    return fail(e?.message ?? 'Error');
  }
}

/** Tras editar guía, zonas, precios o ajustes (tablas que el público lee directo). */
export async function refreshSite(): Promise<Result> {
  try {
    await admin();
    revalidateAll();
    return { ok: true };
  } catch (e: any) {
    return fail(e?.message ?? 'Error');
  }
}

export async function signOut() {
  const a = await requireAdmin();
  await a?.db.auth.signOut();
  redirect('/admin/login');
}
