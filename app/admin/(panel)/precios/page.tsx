'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { sb } from '@/lib/db-browser';
import { refreshSite } from '../../actions';
import { errText, Field, I18nInput, useDirty, useNotice, useUnsavedGuard } from '@/components/admin/kit';

const REVIEW_DAYS = 90;
const old = (d?: string | null) => !d || Date.now() - Date.parse(d) > REVIEW_DAYS * 86_400_000;

export default function Prices() {
  useUnsavedGuard();
  const [refs, setRefs] = useState<any[] | null>(null);
  const [sources, setSources] = useState<any[]>([]);
  const [items, setItems] = useState<any[]>([]);
  const n = useNotice();
  const load = useCallback(async () => {
    const [r, s, i] = await Promise.all([
      sb().from('price_refs').select('*').order('sort'),
      sb().from('sources').select('*').order('topic'),
      sb().from('offer_items').select('id,name,price,currency,price_reviewed_on,business_id,businesses(name)').not('price', 'is', null),
    ]);
    if (r.error || s.error || i.error) return n.err(errText(r.error ?? s.error ?? i.error));
    setRefs(r.data!);
    setSources(s.data!);
    setItems(i.data!.filter((x) => old(x.price_reviewed_on)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { load(); }, [load]);
  async function add() {
    const { error } = await sb().from('price_refs').insert({ label: { es: 'Nueva referencia' }, provider: '', reviewed_on: new Date().toISOString().slice(0, 10), status: 'retired', sort: (refs?.length ?? 0) + 1 });
    if (error) return n.err(errText(error));
    load();
  }
  async function addSource() {
    const label = prompt('Nombre de la fuente:');
    const url = label && prompt('URL de la fuente (https://…):');
    if (!label || !url?.startsWith('http')) return;
    const { error } = await sb().from('sources').insert({ id: label.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40), topic: label, label, url, checked_on: new Date().toISOString().slice(0, 10) });
    if (error) return n.err(errText(error));
    load();
  }
  return (
    <>
      <h1>Precios</h1>
      <p className="small muted">Módulo «¿Cuánto cuesta?» de la guía. Antes de una publicación posterior, comprobá la vigencia de cada referencia. Un precio sin monto muestra «Consultar precio». «Retirado» lo quita del sitio.</p>
      {n.el}
      <h2>Referencias del destino</h2>
      {refs?.map((r) => <RefRow key={r.id} row={r} sources={sources} onSaved={load} />)}
      <button type="button" className="btn btn-sea" onClick={add}>Agregar referencia</button>

      <h2>Precios de fichas por revisar</h2>
      {items.length === 0 ? <p className="small">Nada pendiente.</p> : (
        <ul className="admin-list">
          {items.map((i) => <li key={i.id}><Link href={`/admin/negocios/${i.business_id}`}><strong>{i.name?.es}</strong><span className="small muted">{i.businesses?.name} · {i.currency} {i.price} · revisado: {i.price_reviewed_on ?? 'nunca'}</span></Link></li>)}
        </ul>
      )}

      <h2>Fuentes editoriales</h2>
      <ul className="small">{sources.map((s) => <li key={s.id}>{s.topic} · <a href={s.url} target="_blank" rel="noopener">{s.label}</a> · revisado {s.checked_on}</li>)}</ul>
      <button type="button" className="btn btn-outline btn-small" onClick={addSource}>Agregar fuente</button>
    </>
  );
}

function RefRow({ row, sources, onSaved }: { row: any; sources: any[]; onSaved: () => void }) {
  const [r, setR] = useState(row);
  const dirty = JSON.stringify(r) !== JSON.stringify(row);
  useDirty('ref-' + row.id, dirty);
  const n = useNotice();
  const set = (k: string, v: any) => setR({ ...r, [k]: v });
  const num = (v: string) => (v === '' ? null : Number(v));
  async function save() {
    const { id, ...f } = r;
    const { error } = await sb().from('price_refs').update(f).eq('id', id);
    if (error) return n.err(errText(error));
    await refreshSite();
    n.ok('Guardado y publicado.');
    onSaved();
  }
  return (
    <details className="item-card">
      <summary><strong>{row.label.es}</strong> · {row.amount_usd != null ? `US$${row.amount_usd}` : 'Consultar precio'} · {row.status === 'published' ? 'visible' : 'retirado'} {old(row.reviewed_on) && <span className="badge warn">Revisar</span>} {dirty && <span className="badge warn">Sin guardar</span>}</summary>
      <I18nInput label="Concepto" value={r.label} onChange={(v) => set('label', v)} />
      <Field label="Proveedor de referencia"><input value={r.provider} onChange={(e) => set('provider', e.target.value)} /></Field>
      <div className="row-wrap">
        <Field label="Monto en US$ (vacío = consultar)"><input type="number" step="0.01" min={0} value={r.amount_usd ?? ''} onChange={(e) => set('amount_usd', num(e.target.value))} /></Field>
        <label className="check"><input type="checkbox" checked={r.is_from} onChange={(e) => set('is_from', e.target.checked)} /> «desde»</label>
        <label className="check"><input type="checkbox" checked={r.approx} onChange={(e) => set('approx', e.target.checked)} /> «aprox.» (conversión)</label>
      </div>
      <div className="row-wrap">
        <Field label="Precio original"><input type="number" step="0.01" min={0} value={r.original_amount ?? ''} onChange={(e) => set('original_amount', num(e.target.value))} /></Field>
        <Field label="Moneda original"><select value={r.original_currency ?? ''} onChange={(e) => set('original_currency', e.target.value || null)}><option value="">—</option><option value="NIO">C$</option><option value="USD">US$</option><option value="EUR">€</option></select></Field>
        <Field label="Tasa C$ por US$1"><input type="number" step="0.0001" value={r.rate ?? ''} onChange={(e) => set('rate', num(e.target.value))} /></Field>
      </div>
      <I18nInput label="Unidad" value={r.unit} onChange={(v) => set('unit', v)} />
      <I18nInput label="Nota" value={r.note} onChange={(v) => set('note', v)} />
      <div className="row-wrap">
        <Field label="Fuente"><select value={r.source_id ?? ''} onChange={(e) => set('source_id', e.target.value || null)}><option value="">—</option>{sources.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select></Field>
        <Field label="Fuente de la tasa"><select value={r.rate_source_id ?? ''} onChange={(e) => set('rate_source_id', e.target.value || null)}><option value="">—</option>{sources.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select></Field>
        <Field label="Revisado el"><input type="date" value={r.reviewed_on} onChange={(e) => set('reviewed_on', e.target.value)} /></Field>
        <Field label="Estado"><select value={r.status} onChange={(e) => set('status', e.target.value)}><option value="published">Visible</option><option value="retired">Retirado</option></select></Field>
      </div>
      <button type="button" className="btn btn-sea btn-small" onClick={save} disabled={!dirty}>Guardar y publicar</button>
      {n.el}
    </details>
  );
}
