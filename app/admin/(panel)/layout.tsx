import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requireAdmin } from '@/lib/db-server';
import { signOut } from '../actions';

/** Toda página del panel verifica en servidor sesión y pertenencia a app_admin. */
export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const a = await requireAdmin();
  if (!a) redirect('/admin/login');
  const nav = [
    ['/admin', 'Tablero'], ['/admin/negocios', 'Negocios'], ['/admin/publicaciones', 'Publicaciones'], ['/admin/multimedia', 'Multimedia'],
    ['/admin/guia', 'Guía y zonas'], ['/admin/precios', 'Precios'], ['/admin/ajustes', 'Ajustes'],
  ];
  return (
    <>
      <a href="#main" className="skip">Saltar al contenido</a>
      <header className="admin-header">
        <div className="wrap header-row">
          <Link href="/admin" className="logo"><img src="/img/logo.png" width={392} height={387} alt="Guide San Juan del Sur · Panel" /></Link>
          <details className="nav-mobile admin-nav">
            <summary>Menú</summary>
            <ul>{nav.map(([h, t]) => <li key={h}><Link href={h}>{t}</Link></li>)}<li><a href="/es" target="_blank" rel="noopener">Ver sitio ↗</a></li></ul>
          </details>
          <nav className="nav-desktop" aria-label="Panel"><ul>{nav.map(([h, t]) => <li key={h}><Link href={h}>{t}</Link></li>)}</ul></nav>
          <form action={signOut}><button className="btn btn-outline btn-small on-dark">Cerrar sesión</button></form>
        </div>
      </header>
      <main id="main" className="wrap admin-main">{children}</main>
    </>
  );
}
