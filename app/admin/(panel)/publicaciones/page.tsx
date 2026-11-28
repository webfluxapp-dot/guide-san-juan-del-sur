import Link from 'next/link';
import { requireAdmin } from '@/lib/db-server';
import { DICTS } from '@/lib/i18n';

const STATUS: Record<string, string> = { draft: 'Borrador', published: 'Publicado', retired: 'Retirado', archived: 'Archivado' };

export default async function Posts({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  const sp = await searchParams;
  const { db } = (await requireAdmin())!;
  let q = db.from('posts').select('id,title,status,kind,published_on,locales,is_test').order('updated_at', { ascending: false });
  if (sp.status) q = q.eq('status', sp.status);
  const { data, error } = await q;
  const rows = (data ?? []).filter((p) => !sp.q || (p.title?.es ?? '').toLowerCase().includes(sp.q.toLowerCase()));
  return (
    <>
      <div className="editor-head"><h1>Publicaciones</h1><Link className="btn btn-sun" href="/admin/publicaciones/nueva">Crear publicación</Link></div>
      <form className="filters" role="search">
        <label className="field"><span>Título</span><input name="q" type="search" defaultValue={sp.q} /></label>
        <label className="field"><span>Estado</span><select name="status" defaultValue={sp.status ?? ''}><option value="">Todos</option>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <div className="filter-actions"><button className="btn btn-sea">Filtrar</button><Link className="btn btn-link" href="/admin/publicaciones">Limpiar filtros</Link></div>
      </form>
      {error ? <p className="notice error" role="alert">{error.message}</p> : rows.length === 0 ? <p className="notice">Sin publicaciones.</p> : (
        <ul className="admin-list">
          {rows.map((p) => (
            <li key={p.id}>
              <Link href={`/admin/publicaciones/${p.id}`}>
                <strong>{p.title?.es || 'Sin título'}</strong>
                <span className="row-wrap"><span className={`badge st-${p.status}`}>{STATUS[p.status]}</span>{p.is_test && <span className="badge warn">Prueba</span>}<span className="small muted">{DICTS.es.kinds[p.kind]} · {p.published_on} · {p.locales.join(', ')}</span></span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
