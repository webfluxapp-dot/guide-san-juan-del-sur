import { NextResponse, type NextRequest } from 'next/server';
import { serverDb } from '@/lib/db-server';

/** Enlace del correo de recuperación: canjea el código y lleva a definir la nueva contraseña. */
export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get('code');
  if (code) {
    const db = await serverDb();
    const { error } = await db.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL('/admin/recuperar?step=nueva', req.url));
  }
  return NextResponse.redirect(new URL('/admin/recuperar?error=1', req.url));
}
