'use client';
import { useCallback, useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { sb } from '@/lib/db-browser';
import { slugify } from '@/lib/core';
import { DICTS, LOCALES, LOCALE_NAMES } from '@/lib/i18n';
import { deletePost, publishPost, setPostStatus } from '@/app/admin/actions';
import { callAction, errText, Field, hasUnsaved, I18nInput, MediaManager, MediaPicker, useDirty, useNotice, useUnsavedGuard } from './kit';

const STATUS: Record<string, string> = { draft: 'Borrador', published: 'Publicado', retired: 'Retirado', archived: 'Archivado' };
const toLocal = (iso: string | null) => (iso ? new Date(new Date(iso).getTime() - 6 * 3600_000).toISOString().slice(0, 16) : ''); // America/Managua
const fromLocal = (v: string) => (v ? new Date(v + ':00-06:00').toISOString() : null);

export default function PostEditor({ id }: { id: string }) {
  useUnsavedGuard();
  const router = useRouter();
  const [p, setP] = useState<any>(null);
  const [orig, setOrig] = useState('');
  const [rel, setRel] = useState<string[]>([]);
  const [origRel, setOrigRel] = useState<string[]>([]);
  const [all, setAll] = useState<any[]>([]);
  const [picking, setPicking] = useState(false);
  const [pending, start] = useTransition();
  const n = useNotice();

  const load = useCallback(async () => {
    const [pp, pb, bs] = await Promise.all([
      sb().from('posts').select('*').eq('id', id).single(),
      sb().from('post_businesses').select('business_id').eq('post_id', id),
      sb().from('businesses').select('id,name,status').order('name'),
    ]);
    if (pp.error || pb.error || bs.error) return n.err(errText(pp.error ?? pb.error ?? bs.error));
    setP(pp.data);
    setOrig(JSON.stringify(pp.data));
    const r = pb.data!.map((x) => x.business_id);
    setRel(r);
    setOrigRel(r);
    setAll(bs.data!);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  useEffect(() => { load(); }, [load]);
  const dirty = !!p && (JSON.stringify(p) !== orig || JSON.stringify([...rel].sort()) !== JSON.stringify([...origRel].sort()));
  useDirty('post', dirty);
  if (!p) return <>{n.el}<p>Cargando…</p></>;
  const set = (k: string, v: any) => setP({ ...p, [k]: v });

  async function save() {
    n.clear();
    if (!p.slugs?.es || !/^[a-z0-9-]+$/.test(p.slugs.es)) return n.err('Slug en español inválido.');
    const { id: _i, created_at, updated_at, ...f } = p;
    const up = await sb().from('posts').update({ ...f, has_unpublished_changes: true }).eq('id', id);
    if (up.error) return n.err(up.error.code === '23505' ? 'Ese slug ya existe.' : errText(up.error));
    const add = rel.filter((x) => !origRel.includes(x));
    const del = origRel.filter((x) => !rel.includes(x));
    if (add.length) await sb().from('post_businesses').insert(add.map((business_id) => ({ post_id: id, business_id })));
    if (del.length) await sb().from('post_businesses').delete().eq('post_id', id).in('business_id', del);
    await load();
    n.ok('Borrador guardado.');
  }
  const act = (fn: () => Promise<any>, ask?: string) => {
    if (ask && !confirm(ask)) return;
    if (hasUnsaved() && !confirm('Hay cambios sin guardar que no se incluirán. ¿Continuar?')) return;
    start(async () => { const r: any = await callAction(fn); if (r?.ok === false) n.err(r.error); else { n.ok(r?.message ?? 'Listo'); await load(); } });
  };

  return (
    <div className="editor">
      <div className="editor-head">
        <div>
          <p className="small muted"><a href="/admin/publicaciones">← Publicaciones</a></p>
          <h1>{p.title?.es || 'Sin título'}</h1>
          <p className="row-wrap"><span className={`badge st-${p.status}`}>{STATUS[p.status]}</span>{p.is_test && <span className="badge warn">Prueba</span>}{dirty && <span className="badge warn">Sin guardar</span>}</p>
        </div>
        <button className="btn btn-sun" onClick={save} disabled={!dirty}>Guardar borrador</button>
      </div>
      {n.el}
      <section className="step">
        <div className="row-wrap">
          <Field label="Tipo"><select value={p.kind} onChange={(e) => set('kind', e.target.value)}>{Object.entries(DICTS.es.kinds).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
          <Field label="Autor"><input value={p.author} onChange={(e) => set('author', e.target.value)} /></Field>
          <Field label="Fecha"><input type="date" value={p.published_on} onChange={(e) => set('published_on', e.target.value)} /></Field>
        </div>
        {p.kind === 'event' && (
          <div className="row-wrap">
            <Field label="Inicio (hora de Managua)"><input type="datetime-local" value={toLocal(p.event_start)} onChange={(e) => set('event_start', fromLocal(e.target.value))} /></Field>
            <Field label="Fin (hora de Managua)" hint="Al vencer, sale de «Próximos» automáticamente."><input type="datetime-local" value={toLocal(p.event_end)} onChange={(e) => set('event_end', fromLocal(e.target.value))} /></Field>
          </div>
        )}
        <I18nInput label="Título" required value={p.title} onChange={(v) => setP({ ...p, title: v, slugs: p.status === 'draft' ? { ...p.slugs, es: slugify(v.es ?? '') || p.slugs.es } : p.slugs })} />
        <Field label="Slug en español"><input value={p.slugs.es} onChange={(e) => set('slugs', { ...p.slugs, es: e.target.value })} /></Field>
        <I18nInput label="Descripción" multiline rows={2} value={p.description} onChange={(v) => set('description', v)} />
        <I18nInput label="Cuerpo" required multiline rows={12} value={p.body} onChange={(v) => set('body', v)} hint="Separá párrafos con una línea en blanco. Para un subtítulo empezá la línea con «## »." />
        <label className="check"><input type="checkbox" checked={p.commercial_cta} onChange={(e) => set('commercial_cta', e.target.checked)} /> Mostrar botón «Consultar con Guide»</label>
        <label className="check"><input type="checkbox" checked={p.is_test} onChange={(e) => set('is_test', e.target.checked)} /> Publicación de prueba (no se puede publicar)</label>

        <fieldset><legend>Portada</legend>
          <p className="small">{p.cover_media_id ? 'Portada elegida.' : 'Sin portada: se usará la primera foto.'}</p>
          <button type="button" className="btn btn-outline btn-small" onClick={() => setPicking(true)}>Elegir portada</button>
          {p.cover_media_id && <button type="button" className="btn btn-link btn-small" onClick={() => set('cover_media_id', null)}>Quitar</button>}
          {picking && <MediaPicker kinds={['image']} onPick={(m) => set('cover_media_id', m.id)} onClose={() => setPicking(false)} />}
        </fieldset>

        <fieldset><legend>Fotos y video</legend><MediaManager entityType="post" entityId={id} onChange={() => sb().from('posts').update({ has_unpublished_changes: true }).eq('id', id)} /></fieldset>

        <fieldset><legend>Negocios relacionados</legend>
          <p className="small muted">Solo los que estén publicados aparecen en el sitio.</p>
          <div className="row-wrap">{all.map((b) => <label key={b.id} className="check"><input type="checkbox" checked={rel.includes(b.id)} onChange={(e) => setRel(e.target.checked ? [...rel, b.id] : rel.filter((x) => x !== b.id))} /> {b.name} <small className="muted">({STATUS[b.status]})</small></label>)}</div>
        </fieldset>

        <fieldset><legend>Traducciones</legend>
          {LOCALES.filter((l) => l !== 'es').map((l) => (
            <div key={l} className="row-wrap">
              <label className="check"><input type="checkbox" checked={p.locales.includes(l)} onChange={(e) => set('locales', e.target.checked ? [...p.locales, l] : p.locales.filter((x: string) => x !== l))} /> Publicar {LOCALE_NAMES[l]}</label>
              <Field label={`Slug ${l}`}><input value={p.slugs[l] ?? ''} placeholder={p.slugs.es} onChange={(e) => set('slugs', { ...p.slugs, [l]: e.target.value || undefined })} /></Field>
              {!p.title?.[l] && <span className="badge warn">Falta título</span>}
            </div>
          ))}
        </fieldset>
      </section>
      <section className="step">
        <p><a className="btn btn-outline" href={`/admin/vista/publicacion/${id}`} target="_blank" rel="noopener">Abrir vista previa ↗</a></p>
        <div className="row-wrap">
          <button className="btn btn-sun" disabled={pending} onClick={() => act(() => publishPost(id), '¿Publicar esta publicación en el sitio?')}>{p.status === 'published' ? 'Publicar cambios' : 'Publicar'}</button>
          {p.status === 'published' && <button className="btn btn-outline" disabled={pending} onClick={() => act(() => setPostStatus(id, 'retired'), '¿Retirar del sitio?')}>Retirar</button>}
          {p.status !== 'archived' && <button className="btn btn-outline" disabled={pending} onClick={() => act(() => setPostStatus(id, 'archived'), '¿Archivar?')}>Archivar</button>}
          {(p.status === 'archived' || p.status === 'retired') && <button className="btn btn-outline" disabled={pending} onClick={() => act(() => setPostStatus(id, 'draft'))}>Restaurar</button>}
          <button className="btn btn-link danger" disabled={pending} onClick={() => act(async () => { const r = await deletePost(id); if (r.ok) router.replace('/admin/publicaciones'); return r; }, '¿Eliminar definitivamente? No se puede deshacer.')}>Eliminar</button>
        </div>
      </section>
    </div>
  );
}
