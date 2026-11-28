import { createClient } from '@supabase/supabase-js';

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000').replace(/\/$/, '');
export const dbConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

/** Cliente anónimo sin cookies para páginas públicas (cacheables). Solo ve contenido publicado por RLS. */
export const publicDb = () => {
  if (!dbConfigured) throw new Error('Falta NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_ANON_KEY');
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
};

export const publicMediaUrl = (p: string) => `${SUPABASE_URL}/storage/v1/object/public/public-media/${p}`;
