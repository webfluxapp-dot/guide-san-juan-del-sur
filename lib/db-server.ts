import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from './db';

export async function serverDb() {
  const store = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try { list.forEach(({ name, value, options }) => store.set(name, value, options)); } catch { /* en Server Components no se pueden escribir cookies */ }
      },
    },
  });
}

/** Verificación en servidor: sesión válida (getUser consulta a Supabase) y usuario en app_admin. */
export async function requireAdmin() {
  const db = await serverDb();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return null;
  const { data: ok } = await db.rpc('is_admin');
  return ok === true ? { db, user } : null;
}
