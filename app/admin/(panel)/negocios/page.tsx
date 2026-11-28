import Link from 'next/link';
import { requireAdmin } from '@/lib/db-server';
import { DICTS, SECTIONS } from '@/lib/i18n';

const STATUS: Record<string, string> = { draft: 'Borrador', published: 'Publicado', retired: 'Retirado', archived: 'Archivado' };
type SP = Promise<{ q?: string; status?: string; section?: string; tr?: string }>;

export default async function Businesses({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const { db } = (await requireAdmin())!;
  let q = db.from('businesses').select('id,name,status,zone_key,locales,is_test,has_unpublished_changes,updated_at,business_categories(category_key,categories(section))').order('updated_at', { ascending: false });
  if (sp.status) q = q.eq('status', sp.status);
  if (sp.q) q = q.ilike('name', `%${sp.q.replace(/[%_,()]/g, ' ')}%`);
  const { data, error } = await q;
  let rows: any[] = data ?? [];
  if (sp.section) rows = rows.filter((b) => b.business_categories.some((c: any) => c.categories?.section === sp.section));
  if (sp.tr) rows = rows.filter((b) => b.status !== 'archived' && b.locales.length < 6);
  return (
    <>
      <div className="editor-head"><h1>Negocios</h1><Link className="btn btn-sun" href="/admin/negocios/nuevo">Agregar negocio</Link></div>
      <form className="filters" role="search">
        <label className="field"><span>Nombre</span><input name="q" type="search" defaultValue={sp.q} /></label>
        <label className="field"><span>Estado</span><select name="status" defaultValue={sp.status ?? ''}><option value="">Todos</option>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label className="field"><span>Sección</span><select name="section" defaultValue={sp.section ?? ''}><option value="">Todas</option>{SECTIONS.map((s) => <option key={s} value={s}>{DICTS.es.sections[s]}</option>)}</select></label>
        <div className="filter-actions"><button className="btn btn-sea">Filtrar</button><Link className="btn btn-link" href="/admin/negocios">Limpiar filtros</Link></div>
      </form>
      {error ? <p className="notice error" role="alert">{error.message}</p> : rows.length === 0 ? <p className="notice">Sin coincidencias.</p> : (
        <ul className="admin-list">
          {rows.map((b) => (
            <li key={b.id}>
              <Link href={`/admin/negocios/${b.id}`}>
                <strong>{b.name}</strong>
                <span className="row-wrap">
                  <span className={`badge st-${b.status}`}>{STATUS[b.status]}</span>
                  {b.is_test && <span className="badge warn">Prueba</span>}
                  {b.status === 'published' && b.has_unpublished_changes && <span className="badge warn">Cambios sin publicar</span>}
                  <span className="small muted">Idiomas: {b.locales.join(', ')}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
