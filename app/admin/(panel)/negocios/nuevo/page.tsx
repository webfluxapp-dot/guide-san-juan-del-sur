'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { sb } from '@/lib/db-browser';
import { slugify } from '@/lib/core';
import { DICTS, SECTIONS } from '@/lib/i18n';
import { errText, Field } from '@/components/admin/kit';

export default function NewBusiness() {
  const router = useRouter();
  const [cats, setCats] = useState<any[]>([]);
  const [zones, setZones] = useState<any[]>([]);
  const [f, setF] = useState({ name: '', category: '', zone: '' });
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    sb().from('categories').select('*').order('sort').then(({ data }) => setCats(data ?? []));
    sb().from('zones').select('*').order('sort').then(({ data }) => setZones(data ?? []));
  }, []);
  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!f.name.trim() || !f.category) return setErr('Completá nombre y categoría.');
    setBusy(true);
    let slug = slugify(f.name) || 'negocio';
    const { data: exists } = await sb().from('businesses').select('id').eq('slugs->>es', slug).maybeSingle();
    if (exists) slug = `${slug}-${Math.random().toString(36).slice(2, 6)}`;
    const r = await sb().from('businesses').insert({ name: f.name.trim(), slugs: { es: slug }, zone_key: f.zone || null }).select('id').single();
    if (r.error) { setBusy(false); return setErr(errText(r.error)); }
    const c = await sb().from('business_categories').insert({ business_id: r.data.id, category_key: f.category });
    if (c.error) { setBusy(false); return setErr(errText(c.error)); }
    router.replace(`/admin/negocios/${r.data.id}`);
  }
  return (
    <form onSubmit={create} className="narrow-page">
      <p className="small muted"><a href="/admin/negocios">← Negocios</a></p>
      <h1>Agregar negocio</h1>
      <Field label="Nombre comercial *"><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoFocus /></Field>
      <Field label="Categoría *">
        <select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>
          <option value="">—</option>
          {SECTIONS.map((s) => <optgroup key={s} label={DICTS.es.sections[s]}>{cats.filter((c) => c.section === s).map((c) => <option key={c.key} value={c.key}>{c.name.es}</option>)}</optgroup>)}
        </select>
      </Field>
      <Field label="Zona"><select value={f.zone} onChange={(e) => setF({ ...f, zone: e.target.value })}><option value="">—</option>{zones.map((z) => <option key={z.key} value={z.key}>{z.name.es}</option>)}</select></Field>
      {err && <p className="notice error" role="alert">{err}</p>}
      <button className="btn btn-sun" disabled={busy}>Crear borrador y continuar</button>
    </form>
  );
}
