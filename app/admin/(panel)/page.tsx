import Link from 'next/link';
import { requireAdmin } from '@/lib/db-server';
import { DICTS, SECTIONS } from '@/lib/i18n';

const REVIEW_DAYS = 90;

export default async function Dashboard() {
  const { db } = (await requireAdmin())!;
  const cutoff = new Date(Date.now() - REVIEW_DAYS * 86_400_000).toISOString().slice(0, 10);
  const [pub, biz, posts, refs, items] = await Promise.all([
    db.from('public_businesses').select('sections'),
    db.from('businesses').select('status,locales,is_test,has_unpublished_changes'),
    db.from('posts').select('status'),
    db.from('price_refs').select('id').eq('status', 'published').lt('reviewed_on', cutoff),
    db.from('offer_items').select('id').not('price', 'is', null).or(`price_reviewed_on.is.null,price_reviewed_on.lt.${cutoff}`),
  ]);
  const err = pub.error ?? biz.error ?? posts.error ?? refs.error ?? items.error;
  const count = (s: string) => (biz.data ?? []).filter((b) => b.status === s).length;
  const perSection = (s: string) => (pub.data ?? []).filter((r) => (r.sections as string[]).includes(s)).length;
  const pendingTr = (biz.data ?? []).filter((b) => b.status !== 'archived' && (b.locales as string[]).length < 6).length;
  const changes = (biz.data ?? []).filter((b) => b.status === 'published' && b.has_unpublished_changes).length;
  return (
    <>
      <h1>Tablero</h1>
      {err && <p className="notice error" role="alert">No se pudieron cargar los totales: {err.message}</p>}
      <div className="row-wrap actions-main">
        <Link className="btn btn-sun" href="/admin/negocios/nuevo">Agregar negocio</Link>
        <Link className="btn btn-sea" href="/admin/publicaciones/nueva">Crear publicación</Link>
        <Link className="btn btn-sea" href="/admin/multimedia">Subir multimedia</Link>
      </div>
      <form action="/admin/negocios" className="search inline" role="search">
        <label htmlFor="aq" className="sr-only">Buscar negocio</label>
        <input id="aq" name="q" type="search" placeholder="Buscar negocio por nombre" />
        <button className="btn btn-outline">Buscar</button>
      </form>
      <h2>Publicados por sección</h2>
      <ul className="stats">
        {SECTIONS.map((s) => <li key={s}><Link href={`/admin/negocios?section=${s}&status=published`}><strong>{perSection(s)}</strong><span>{DICTS.es.sections[s]}</span></Link></li>)}
      </ul>
      <h2>Estado del contenido</h2>
      <ul className="stats">
        <li><Link href="/admin/negocios?status=draft"><strong>{count('draft')}</strong><span>Negocios en borrador</span></Link></li>
        <li><Link href="/admin/negocios?status=published"><strong>{changes}</strong><span>Publicados con cambios sin publicar</span></Link></li>
        <li><Link href="/admin/negocios?status=retired"><strong>{count('retired')}</strong><span>Retirados</span></Link></li>
        <li><Link href="/admin/negocios?status=archived"><strong>{count('archived')}</strong><span>Archivados</span></Link></li>
        <li><Link href="/admin/negocios?tr=1"><strong>{pendingTr}</strong><span>Con traducciones pendientes</span></Link></li>
        <li><Link href="/admin/precios"><strong>{(refs.data?.length ?? 0) + (items.data?.length ?? 0)}</strong><span>Precios por revisar (más de {REVIEW_DAYS} días)</span></Link></li>
        <li><Link href="/admin/publicaciones?status=draft"><strong>{(posts.data ?? []).filter((p) => p.status === 'draft').length}</strong><span>Publicaciones en borrador</span></Link></li>
        <li><Link href="/admin/publicaciones?status=published"><strong>{(posts.data ?? []).filter((p) => p.status === 'published').length}</strong><span>Publicaciones en línea</span></Link></li>
      </ul>
    </>
  );
}
