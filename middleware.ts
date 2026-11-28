import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { DEFAULT_LOCALE, LOCALES } from './lib/i18n';

const PUBLIC_ADMIN = ['/admin/login', '/admin/recuperar', '/admin/auth'];

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Raíz: idioma preferido del navegador (x-default apunta a /es).
  if (pathname === '/') {
    const accept = req.headers.get('accept-language') ?? '';
    const pref = accept.split(',').map((p) => p.trim().slice(0, 2).toLowerCase()).find((c) => (LOCALES as readonly string[]).includes(c));
    return NextResponse.redirect(new URL(`/${pref ?? DEFAULT_LOCALE}`, req.url), 307);
  }

  // /admin: refresca la sesión de Supabase y exige usuario; la autorización se verifica además en servidor y RLS.
  let res = NextResponse.next({ request: req });
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL ?? '', process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '', {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => req.cookies.set(name, value));
        res = NextResponse.next({ request: req });
        list.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
      },
    },
  });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user && !PUBLIC_ADMIN.some((p) => pathname.startsWith(p))) {
    const url = new URL('/admin/login', req.url);
    url.searchParams.set('next', pathname);
    if (req.cookies.getAll().some((c) => c.name.includes('-auth-token'))) url.searchParams.set('expired', '1');
    return NextResponse.redirect(url);
  }
  return res;
}

export const config = { matcher: ['/', '/admin/:path*'] };
