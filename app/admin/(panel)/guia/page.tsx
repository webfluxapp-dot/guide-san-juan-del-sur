'use client';
import { useCallback, useEffect, useState } from 'react';
import { sb } from '@/lib/db-browser';
import { slugify } from '@/lib/core';
import { refreshSite } from '../../actions';
import { callAction, errText, Field, I18nInput, useDirty, useNotice, useUnsavedGuard } from '@/components/admin/kit';

/** Textos del destino y zonas: se publican al guardar (contenido editorial, no fichas). */
export default function GuideAdmin() {
  useUnsavedGuard();
  const [secs, setSecs] = useState<any[] | null>(null);
  const [zones, setZones] = useState<any[]>([]);
  const n = useNotice();
  const load = useCallback(async () => {
    const [g, z] = await Promise.all([sb().from('guide_sections').select('*').order('sort'), sb().from('zones').select('*').order('sort')]);
    if (g.error || z.error) return n.err(errText(g.error ?? z.error));
    setSecs(g.data!);
    setZones(z.data!);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { load(); }, [load]);
  async function addZone() {
    const name = prompt('Nombre de la zona (español):');
    if (!name?.trim()) return;
    const { error } = await sb().from('zones').insert({ key: slugify(name), name: { es: name.trim() }, sort: zones.length + 1 });
    if (error) return n.err(errText(error));
    await callAction(refreshSite);
    load();
  }
  return (
    <>
      <h1>Guía del destino y zonas</h1>
      <p className="small muted">Estos textos se muestran en el sitio en cuanto los guardás. Usá voseo y español cercano; revisá cada traducción antes de guardarla.</p>
      {n.el}
      <h2>Secciones de la guía</h2>
      {secs?.map((s) => <Row key={s.key} table="guide_sections" row={s} title={s.title.es} onSaved={load} />)}
      <h2>Zonas</h2>
      {zones.map((z) => <Row key={z.key} table="zones" row={z} title={z.name.es} onSaved={load} />)}
      <button type="button" className="btn btn-sea" onClick={addZone}>Agregar zona</button>
    </>
  );
}

function Row({ table, row, title, onSaved }: { table: 'guide_sections' | 'zones'; row: any; title: string; onSaved: () => void }) {
  const [r, setR] = useState(row);
  const dirty = JSON.stringify(r) !== JSON.stringify(row);
  useDirty(`${table}-${row.key}`, dirty);
  const n = useNotice();
  const set = (k: string, v: any) => setR({ ...r, [k]: v });
  async function save() {
    const { key, updated_at, ...f } = r;
    const { error } = await sb().from(table).update(f).eq('key', key);
    if (error) return n.err(errText(error));
    const res = await callAction(refreshSite);
    n.ok(res.ok ? 'Guardado y publicado.' : 'Guardado; no se pudo refrescar la caché.');
    onSaved();
  }
  return (
    <details className="item-card">
      <summary><strong>{title}</strong> {dirty && <span className="badge warn">Sin guardar</span>}</summary>
      {table === 'guide_sections' ? (
        <>
          <I18nInput label="Título" value={r.title} onChange={(v) => set('title', v)} />
          <I18nInput label="Texto" multiline rows={8} value={r.body} onChange={(v) => set('body', v)} hint="Separá párrafos con una línea en blanco." />
          <div className="row-wrap">
            <Field label="Enlaza a sección"><select value={r.link_section ?? ''} onChange={(e) => set('link_section', e.target.value || null)}><option value="">—</option><option value="hotels">Hoteles</option><option value="restaurants">Restaurantes</option><option value="recreation">Recreación</option><option value="shops">Tiendas</option><option value="zones">Zonas</option></select></Field>
            <Field label="Orden"><input type="number" value={r.sort} onChange={(e) => set('sort', Number(e.target.value))} /></Field>
          </div>
        </>
      ) : (
        <>
          <I18nInput label="Nombre" value={r.name} onChange={(v) => set('name', v)} />
          <I18nInput label="Descripción" multiline rows={4} value={r.description} onChange={(v) => set('description', v)} />
          <Field label="Orden"><input type="number" value={r.sort} onChange={(e) => set('sort', Number(e.target.value))} /></Field>
        </>
      )}
      <button type="button" className="btn btn-sea btn-small" onClick={save} disabled={!dirty}>Guardar y publicar</button>
      {n.el}
    </details>
  );
}
