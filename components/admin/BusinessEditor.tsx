'use client';
import { useCallback, useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { sb } from '@/lib/db-browser';
import { slugify } from '@/lib/core';
import { DICTS, LOCALES, LOCALE_NAMES, SECTIONS, type I18n, type Section } from '@/lib/i18n';
import { deleteBusiness, publishBusiness, setBusinessStatus } from '@/app/admin/actions';
import { callAction, errText, todayManagua, Field, hasUnsaved, I18nInput, MediaManager, Uploader, useDirty, useNotice, useUnsavedGuard } from './kit';

const es = DICTS.es;
const STEPS = ['Datos básicos', 'Servicios', 'Oferta', 'Imágenes y videos', 'Reseñas', 'Traducciones y SEO', 'Vista previa y publicación'];
const STATUS: Record<string, string> = { draft: 'Borrador', published: 'Publicado', retired: 'Retirado', archived: 'Archivado' };
const KIND_BY_SECTION: Record<Section, 'room' | 'dish' | 'experience' | 'product'> = { hotels: 'room', restaurants: 'dish', recreation: 'experience', shops: 'product' };
const KIND_LABEL = { room: 'Habitaciones', dish: 'Menú', experience: 'Experiencias', product: 'Productos' };
const UNITS: Record<string, string[]> = { room: ['night', 'room', 'bed'], dish: ['dish', 'unit'], experience: ['person', 'group', 'hour', 'day'], product: ['unit'] };

const touch = (id: string) => sb().from('businesses').update({ has_unpublished_changes: true }).eq('id', id);

export default function BusinessEditor({ id }: { id: string }) {
  useUnsavedGuard();
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [b, setB] = useState<any>(null);
  const [orig, setOrig] = useState('');
  const [cats, setCats] = useState<any[]>([]);
  const [zones, setZones] = useState<any[]>([]);
  const [sel, setSel] = useState<string[]>([]);
  const [origSel, setOrigSel] = useState<string[]>([]);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const n = useNotice();

  const load = useCallback(async () => {
    const db = sb();
    const [bb, cc, zz, bc] = await Promise.all([
      db.from('businesses').select('*').eq('id', id).single(),
      db.from('categories').select('*').order('sort'),
      db.from('zones').select('*').order('sort'),
      db.from('business_categories').select('category_key').eq('business_id', id),
    ]);
    const e = bb.error ?? cc.error ?? zz.error ?? bc.error;
    if (e) return setLoadErr(errText(e));
    setB(bb.data);
    setOrig(JSON.stringify(bb.data));
    setCats(cc.data!);
    setZones(zz.data!);
    const s = bc.data!.map((x) => x.category_key);
    setSel(s);
    setOrigSel(s);
  }, [id]);
  useEffect(() => { load(); }, [load]);

  const dirty = !!b && (JSON.stringify(b) !== orig || JSON.stringify([...sel].sort()) !== JSON.stringify([...origSel].sort()));
  useDirty('business', dirty);

  if (loadErr) return <div className="notice error" role="alert">No se pudo cargar: {loadErr} <button className="btn btn-outline btn-small" onClick={() => { setLoadErr(null); load(); }}>Reintentar</button></div>;
  if (!b) return <p>Cargando…</p>;

  const set = (k: string, v: any) => setB({ ...b, [k]: v });
  const setDetail = (k: string, v: any) => setB({ ...b, details: { ...b.details, [k]: v } });
  const sections = [...new Set(cats.filter((c) => sel.includes(c.key)).map((c) => c.section as Section))];

  async function save() {
    n.clear();
    const slug = b.slugs?.es?.trim();
    if (!b.name.trim()) return n.err('Falta el nombre comercial.');
    if (!slug || !/^[a-z0-9-]+$/.test(slug)) return n.err('El slug en español solo admite minúsculas, números y guiones.');
    const { id: _id, created_at, updated_at, ...fields } = b;
    const up = await sb().from('businesses').update({ ...fields, has_unpublished_changes: true }).eq('id', id);
    if (up.error) return n.err(up.error.code === '23505' ? 'Ese slug ya existe. Elegí otro.' : errText(up.error));
    const add = sel.filter((k) => !origSel.includes(k));
    const del = origSel.filter((k) => !sel.includes(k));
    if (add.length) { const r = await sb().from('business_categories').insert(add.map((k) => ({ business_id: id, category_key: k }))); if (r.error) return n.err(errText(r.error)); }
    if (del.length) { const r = await sb().from('business_categories').delete().eq('business_id', id).in('category_key', del); if (r.error) return n.err(errText(r.error)); }
    await load();
    n.ok(b.status === 'published' ? 'Borrador guardado. El sitio sigue mostrando la última versión publicada hasta que publiques los cambios.' : 'Borrador guardado.');
  }

  const act = (fn: () => Promise<any>, ask?: string) => {
    if (ask && !confirm(ask)) return;
    if (hasUnsaved() && !confirm('Hay cambios sin guardar que no se incluirán. ¿Continuar?')) return;
    start(async () => {
      const r: any = await callAction(fn);
      if (r?.ok === false) n.err(r.error);
      else { if (r?.message) n.ok(r.message); await load(); router.refresh(); }
    });
  };

  async function createNote() {
    if (!confirm('Se creará una publicación en borrador vinculada a esta ficha. ¿Continuar?')) return;
    const slug = slugify(`nuevo-en-la-guia-${b.name}`);
    const r = await sb().from('posts').insert({ kind: 'news', slugs: { es: slug }, title: { es: `Nuevo en la guía: ${b.name}` }, description: { es: b.summary?.es ?? '' }, body: { es: `## ${b.name}\n\n${b.summary?.es ?? ''}` }, commercial_cta: true }).select('id').single();
    if (r.error) return n.err(errText(r.error));
    await sb().from('post_businesses').insert({ post_id: r.data.id, business_id: id });
    router.push(`/admin/publicaciones/${r.data.id}`);
  }

  return (
    <div className="editor">
      <div className="editor-head">
        <div>
          <p className="small muted"><a href="/admin/negocios">← Negocios</a></p>
          <h1>{b.name || 'Sin nombre'}</h1>
          <p className="row-wrap">
            <span className={`badge st-${b.status}`}>{STATUS[b.status]}</span>
            {b.is_test && <span className="badge warn">Ficha de prueba</span>}
            {b.status === 'published' && b.has_unpublished_changes && <span className="badge warn">Cambios sin publicar</span>}
            {dirty && <span className="badge warn">Sin guardar</span>}
          </p>
        </div>
        <button className="btn btn-sun" onClick={save} disabled={!dirty}>Guardar borrador</button>
      </div>
      {n.el}
      <nav className="steps" aria-label="Pasos del editor">
        <ol>{STEPS.map((s, i) => <li key={s}><button type="button" aria-current={i === step ? 'step' : undefined} onClick={() => setStep(i)}>{i + 1}. {s}</button></li>)}</ol>
      </nav>

      {step === 0 && (
        <section className="step">
          <Field label="Nombre comercial *"><input value={b.name} onChange={(e) => setB({ ...b, name: e.target.value, slugs: b.status === 'draft' && !b.first_published_at ? { ...b.slugs, es: slugify(e.target.value) } : b.slugs })} /></Field>
          <Field label="Slug en español (URL)" hint={`/es/negocio/${b.slugs?.es ?? ''} · si cambia tras publicar, la URL anterior redirige con 301.`}><input value={b.slugs?.es ?? ''} onChange={(e) => set('slugs', { ...b.slugs, es: e.target.value })} /></Field>
          <fieldset><legend>Categorías *</legend>
            {SECTIONS.map((s) => (
              <div key={s} className="cat-group">
                <strong>{es.sections[s]}</strong>
                <div className="row-wrap">{cats.filter((c) => c.section === s).map((c) => (
                  <label key={c.key} className="check"><input type="checkbox" checked={sel.includes(c.key)} onChange={(e) => setSel(e.target.checked ? [...sel, c.key] : sel.filter((x) => x !== c.key))} /> {c.name.es}</label>
                ))}</div>
              </div>
            ))}
          </fieldset>
          <Field label="Zona"><select value={b.zone_key ?? ''} onChange={(e) => set('zone_key', e.target.value || null)}><option value="">—</option>{zones.map((z) => <option key={z.key} value={z.key}>{z.name.es}</option>)}</select></Field>
          <I18nInput label="Resumen" required multiline value={b.summary} onChange={(v) => set('summary', v)} />
          <I18nInput label="Historia" multiline rows={5} value={b.story} onChange={(v) => set('story', v)} />
          <I18nInput label="Dirección y referencias locales" multiline rows={2} value={b.address} onChange={(v) => set('address', v)} />
          <label className="check"><input type="checkbox" checked={b.location_confirmed} onChange={(e) => set('location_confirmed', e.target.checked)} /> Ubicación confirmada por el equipo</label>
          <div className="row-wrap">
            <Field label="Latitud"><input inputMode="decimal" value={b.lat ?? ''} onChange={(e) => set('lat', e.target.value === '' ? null : e.target.value)} /></Field>
            <Field label="Longitud"><input inputMode="decimal" value={b.lng ?? ''} onChange={(e) => set('lng', e.target.value === '' ? null : e.target.value)} /></Field>
          </div>
          <Field label="Enlace al mapa"><input type="url" value={b.map_url ?? ''} onChange={(e) => set('map_url', e.target.value || null)} placeholder="https://maps.google.com/…" /></Field>
          <Field label="Sitio oficial"><input type="url" value={b.website ?? ''} onChange={(e) => set('website', e.target.value || null)} /></Field>
          <Field label="WhatsApp del negocio para reservas" hint="Solo números con código de país, ej. 50589996899. Las solicitudes del asistente «Agendar» desde esta ficha llegan a este número."><input inputMode="numeric" value={b.details.whatsapp ?? ''} onChange={(e) => setDetail('whatsapp', e.target.value.replace(/\D/g, '') || undefined)} /></Field>
          <Field label="Logo (enlace https a la imagen)" hint="Se muestra junto al nombre. Usá el logo oficial del negocio."><input type="url" value={b.details.logo ?? ''} onChange={(e) => setDetail('logo', e.target.value || undefined)} /></Field>
          {(['instagram', 'facebook', 'tiktok'] as const).map((k) => (
            <Field key={k} label={k[0].toUpperCase() + k.slice(1)}><input type="url" placeholder="https://" value={b.details.social?.[k] ?? ''} onChange={(e) => setDetail('social', { ...(b.details.social ?? {}), [k]: e.target.value || undefined })} /></Field>
          ))}
          <div className="row-wrap">
            <Field label="Calificación en Google (ej. 4.5)" hint="Solo la real, copiada de la ficha de Google Maps."><input type="number" step="0.1" min="1" max="5" value={b.details.google?.rating ?? ''} onChange={(e) => setDetail('google', { ...(b.details.google ?? {}), rating: e.target.value ? Number(e.target.value) : undefined })} /></Field>
            <Field label="Cantidad de reseñas en Google"><input type="number" min="0" value={b.details.google?.count ?? ''} onChange={(e) => setDetail('google', { ...(b.details.google ?? {}), count: e.target.value ? Number(e.target.value) : undefined })} /></Field>
          </div>
          <label className="check"><input type="checkbox" checked={b.is_test} onChange={(e) => set('is_test', e.target.checked)} /> Ficha de prueba (no se puede publicar)</label>
        </section>
      )}

      {step === 1 && (
        <section className="step">
          <fieldset><legend>Servicios</legend><div className="row-wrap">
            {Object.entries(es.services).map(([k, v]) => <label key={k} className="check"><input type="checkbox" checked={b.services.includes(k)} onChange={(e) => set('services', e.target.checked ? [...b.services, k] : b.services.filter((x: string) => x !== k))} /> {v}</label>)}
          </div></fieldset>
          <fieldset><legend>Métodos de pago</legend><div className="row-wrap">
            {Object.entries(es.payments).map(([k, v]) => <label key={k} className="check"><input type="checkbox" checked={b.payment_methods.includes(k)} onChange={(e) => set('payment_methods', e.target.checked ? [...b.payment_methods, k] : b.payment_methods.filter((x: string) => x !== k))} /> {v}</label>)}
          </div></fieldset>
          <I18nInput label="Accesibilidad declarada por el negocio" multiline rows={2} value={b.accessibility} onChange={(v) => set('accessibility', v)} />
          {sections.includes('hotels') && (
            <div className="row-wrap">
              <Field label="Horario de entrada (check-in)"><input type="time" value={b.details.checkin ?? ''} onChange={(e) => setDetail('checkin', e.target.value || undefined)} /></Field>
              <Field label="Horario de salida (check-out)"><input type="time" value={b.details.checkout ?? ''} onChange={(e) => setDetail('checkout', e.target.value || undefined)} /></Field>
            </div>
          )}
          {sections.includes('restaurants') && (
            <>
              <I18nInput label="Tipo de cocina" value={b.details.cuisine} onChange={(v) => setDetail('cuisine', v)} />
              <I18nInput label="Especialidades" value={b.details.specialties} onChange={(v) => setDetail('specialties', v)} />
              <I18nInput label="Opciones alimentarias confirmadas" value={b.details.dietary} onChange={(v) => setDetail('dietary', v)} hint="Solo lo que el negocio confirmó (vegetariano, sin gluten…)." />
              <MenuPdf b={b} onChange={(mid) => set('menu_pdf_media_id', mid)} />
            </>
          )}
          <I18nInput label="Excepciones de temporada" multiline rows={2} value={b.season_exceptions} onChange={(v) => set('season_exceptions', v)} />
          <p className="small muted">Los servicios y datos de esta pantalla se guardan con «Guardar borrador». Los horarios tienen su propio botón.</p>
          <HoursEditor businessId={id} />
        </section>
      )}

      {step === 2 && (
        <section className="step">
          {sections.length === 0 ? <p className="notice">Elegí una categoría en «Datos básicos» y guardá para habilitar la oferta.</p> :
            sections.map((s) => <OfferEditor key={s} businessId={id} kind={KIND_BY_SECTION[s]} />)}
        </section>
      )}

      {step === 3 && (
        <section className="step">
          <h2>Fotos y videos de la ficha</h2>
          <p className="small muted">Arrastrá para ordenar o usá las flechas. La portada aparece en las tarjetas. Solo fotos reales del negocio o con permiso de uso.</p>
          <MediaManager entityType="business" entityId={id} onChange={() => touch(id)} />
        </section>
      )}

      {step === 4 && <section className="step"><ReviewsEditor businessId={id} /></section>}

      {step === 5 && (
        <section className="step">
          <p className="small">El español es el idioma base. Cada traducción se publica por separado: marcá un idioma solo cuando la revisaste. Si no está marcada, su URL ofrece «Ver en español».</p>
          <TranslationReport b={b} />
          {LOCALES.map((l) => (
            <fieldset key={l}><legend>{LOCALE_NAMES[l]}</legend>
              {l !== 'es' && <label className="check"><input type="checkbox" checked={b.locales.includes(l)} onChange={(e) => set('locales', e.target.checked ? [...b.locales, l] : b.locales.filter((x: string) => x !== l))} /> Publicar esta traducción</label>}
              {l !== 'es' && <Field label="Slug"><input value={b.slugs?.[l] ?? ''} placeholder={b.slugs?.es} onChange={(e) => set('slugs', { ...b.slugs, [l]: e.target.value || undefined })} /></Field>}
              <Field label="Título SEO (opcional)" hint="Si queda vacío: «[Negocio] en [zona] | [categoría] en San Juan del Sur»."><input value={b.seo_title?.[l] ?? ''} onChange={(e) => set('seo_title', { ...b.seo_title, [l]: e.target.value })} /></Field>
              <Field label="Descripción SEO (opcional)"><textarea rows={2} value={b.seo_description?.[l] ?? ''} onChange={(e) => set('seo_description', { ...b.seo_description, [l]: e.target.value })} /></Field>
            </fieldset>
          ))}
        </section>
      )}

      {step === 6 && (
        <section className="step">
          <p><a className="btn btn-outline" href={`/admin/vista/negocio/${id}`} target="_blank" rel="noopener">Abrir vista previa ↗</a></p>
          <p className="small muted">La vista previa muestra el borrador actual (lo guardado). Los visitantes siguen viendo la última versión publicada hasta que confirmes.</p>
          <div className="row-wrap">
            <button className="btn btn-sun" disabled={pending} onClick={() => act(() => publishBusiness(id), b.status === 'published' ? '¿Publicar los cambios guardados? Reemplazarán la versión pública.' : '¿Publicar esta ficha en el sitio?')}>
              {b.status === 'published' ? 'Publicar cambios' : 'Publicar'}
            </button>
            {b.status === 'published' && <button className="btn btn-outline" disabled={pending} onClick={() => act(() => setBusinessStatus(id, 'retired'), '¿Retirar la ficha del sitio público?')}>Retirar</button>}
            {b.status !== 'archived' && <button className="btn btn-outline" disabled={pending} onClick={() => act(() => setBusinessStatus(id, 'archived'), '¿Archivar? Se quitará del sitio si estaba publicada.')}>Archivar</button>}
            {(b.status === 'archived' || b.status === 'retired') && <button className="btn btn-outline" disabled={pending} onClick={() => act(() => setBusinessStatus(id, 'draft'))}>Restaurar como borrador</button>}
            <button className="btn btn-outline" onClick={createNote}>Crear nota sobre este negocio</button>
            <button className="btn btn-link danger" disabled={pending} onClick={() => act(async () => { const r = await deleteBusiness(id); if (r.ok) router.replace('/admin/negocios'); return r; }, `¿Eliminar definitivamente «${b.name}»? No se puede deshacer. Los archivos quedan en la biblioteca.`)}>Eliminar</button>
          </div>
          {pending && <p className="small" role="status">Procesando…</p>}
        </section>
      )}

      <div className="step-nav row-wrap">
        <button className="btn btn-outline" disabled={step === 0} onClick={() => setStep(step - 1)}>← Anterior</button>
        <button className="btn btn-outline" disabled={step === STEPS.length - 1} onClick={() => setStep(step + 1)}>Siguiente →</button>
      </div>
    </div>
  );
}

function TranslationReport({ b }: { b: any }) {
  const fields: [string, I18n | undefined][] = [['Resumen', b.summary], ['Historia', b.story], ['Dirección', b.address]];
  return (
    <table className="tr-report">
      <thead><tr><th>Idioma</th><th>Estado</th><th>Campos sin traducir</th></tr></thead>
      <tbody>
        {LOCALES.filter((l) => l !== 'es').map((l) => {
          const miss = fields.filter(([, v]) => v?.es && !v?.[l]).map(([k]) => k);
          return <tr key={l}><td>{LOCALE_NAMES[l]}</td><td>{b.locales.includes(l) ? 'Publicada' : 'Pendiente'}</td><td>{miss.join(', ') || '—'}</td></tr>;
        })}
      </tbody>
    </table>
  );
}

function MenuPdf({ b, onChange }: { b: any; onChange: (id: string | null) => void }) {
  return (
    <div className="panel">
      <p><strong>Carta en PDF o foto (complemento)</strong> {b.menu_pdf_media_id ? '· adjunta' : '· sin adjuntar'}</p>
      <div className="row-wrap">
        <Uploader accept="application/pdf" label="Subir PDF" onUploaded={(m) => onChange(m.id)} />
        {b.menu_pdf_media_id && <button type="button" className="btn btn-link btn-small" onClick={() => onChange(null)}>Quitar</button>}
      </div>
      <p className="small muted">Para una foto de la carta, subila en «Imágenes y videos». Se guarda con «Guardar borrador».</p>
    </div>
  );
}

function HoursEditor({ businessId }: { businessId: string }) {
  const empty = () => es.ui.days.map((_, day) => ({ day, opens: '', closes: '', closed: false, on: false }));
  const [rows, setRows] = useState(empty());
  const [orig, setOrig] = useState('');
  const n = useNotice();
  useEffect(() => {
    sb().from('business_hours').select('*').eq('business_id', businessId).then(({ data, error }) => {
      if (error) return n.err(errText(error));
      const r = empty().map((x) => { const h = data!.find((d) => d.day === x.day); return h ? { day: x.day, opens: h.opens?.slice(0, 5) ?? '', closes: h.closes?.slice(0, 5) ?? '', closed: h.closed, on: true } : x; });
      setRows(r);
      setOrig(JSON.stringify(r));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [businessId]);
  const dirty = JSON.stringify(rows) !== orig;
  useDirty('hours', dirty);
  const patch = (i: number, p: any) => setRows(rows.map((r, j) => (j === i ? { ...r, ...p, on: true } : r)));
  async function save() {
    const del = await sb().from('business_hours').delete().eq('business_id', businessId);
    if (del.error) return n.err(errText(del.error));
    const ins = rows.filter((r) => r.on && (r.closed || (r.opens && r.closes))).map((r) => ({ business_id: businessId, day: r.day, opens: r.closed ? null : r.opens, closes: r.closed ? null : r.closes, closed: r.closed }));
    if (ins.length) { const r = await sb().from('business_hours').insert(ins); if (r.error) return n.err(errText(r.error)); }
    await touch(businessId);
    setOrig(JSON.stringify(rows));
    n.ok('Horarios guardados.');
  }
  return (
    <fieldset><legend>Horarios por día</legend>
      <p className="small muted">Dejá vacío un día para no mostrarlo.</p>
      <table className="hours-edit"><tbody>
        {rows.map((r, i) => (
          <tr key={r.day}>
            <th scope="row">{es.ui.days[r.day]}</th>
            <td><input type="time" aria-label={`Abre ${es.ui.days[r.day]}`} value={r.opens} disabled={r.closed} onChange={(e) => patch(i, { opens: e.target.value })} /></td>
            <td><input type="time" aria-label={`Cierra ${es.ui.days[r.day]}`} value={r.closes} disabled={r.closed} onChange={(e) => patch(i, { closes: e.target.value })} /></td>
            <td><label className="check"><input type="checkbox" checked={r.closed} onChange={(e) => patch(i, { closed: e.target.checked })} /> Cerrado</label></td>
          </tr>
        ))}
      </tbody></table>
      <button type="button" className="btn btn-sea btn-small" onClick={save} disabled={!dirty}>Guardar horarios</button>
      {n.el}
    </fieldset>
  );
}

// ───────── Oferta: habitaciones, menú, experiencias, productos ─────────
function OfferEditor({ businessId, kind }: { businessId: string; kind: 'room' | 'dish' | 'experience' | 'product' }) {
  const [items, setItems] = useState<any[] | null>(null);
  const [menuCats, setMenuCats] = useState<any[]>([]);
  const n = useNotice();
  const load = useCallback(async () => {
    const [i, m] = await Promise.all([
      sb().from('offer_items').select('*').eq('business_id', businessId).eq('kind', kind).order('sort'),
      kind === 'dish' ? sb().from('menu_categories').select('*').eq('business_id', businessId).order('sort') : Promise.resolve({ data: [], error: null }),
    ]);
    if (i.error || m.error) return n.err(errText(i.error ?? m.error));
    setItems(i.data!);
    setMenuCats(m.data as any[]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [businessId, kind]);
  useEffect(() => { load(); }, [load]);
  async function add() {
    const sort = (items ?? []).reduce((s, x) => Math.max(s, x.sort), 0) + 1;
    const { error } = await sb().from('offer_items').insert({ business_id: businessId, kind, name: { es: 'Nuevo' }, sort, unit: UNITS[kind][0], currency: 'USD' });
    if (error) return n.err(errText(error));
    await touch(businessId);
    load();
  }
  async function addCat() {
    const name = prompt('Nombre de la categoría del menú (español):');
    if (!name?.trim()) return;
    const { error } = await sb().from('menu_categories').insert({ business_id: businessId, name: { es: name.trim() }, sort: menuCats.length + 1 });
    if (error) return n.err(errText(error));
    load();
  }
  return (
    <div className="offer">
      <h2>{KIND_LABEL[kind]}</h2>
      {n.el}
      {kind === 'dish' && (
        <div className="panel">
          <strong>Categorías del menú</strong>
          <ul className="row-wrap plain">{menuCats.map((c) => <MenuCatChip key={c.id} c={c} onChanged={load} />)}</ul>
          <button type="button" className="btn btn-outline btn-small" onClick={addCat}>Agregar categoría</button>
        </div>
      )}
      {items === null ? <p>Cargando…</p> : items.map((it) => <ItemCard key={it.id} item={it} kind={kind} menuCats={menuCats} onChanged={load} />)}
      <button type="button" className="btn btn-sea" onClick={add}>Agregar {kind === 'room' ? 'habitación' : kind === 'dish' ? 'plato' : kind === 'experience' ? 'experiencia' : 'producto'}</button>
    </div>
  );
}

function MenuCatChip({ c, onChanged }: { c: any; onChanged: () => void }) {
  const [name, setName] = useState<I18n>(c.name);
  const [open, setOpen] = useState(false);
  return (
    <li className="chip-edit">
      <button type="button" className="btn btn-link btn-small" onClick={() => setOpen(!open)}>{c.name.es}</button>
      {open && (
        <div className="panel">
          <I18nInput label="Nombre" value={name} onChange={setName} />
          <button type="button" className="btn btn-sea btn-small" onClick={async () => { await sb().from('menu_categories').update({ name }).eq('id', c.id); onChanged(); setOpen(false); }}>Guardar</button>
          <button type="button" className="btn btn-link btn-small danger" onClick={async () => { if (confirm('¿Eliminar la categoría? Los platos quedan sin categoría.')) { await sb().from('menu_categories').delete().eq('id', c.id); onChanged(); } }}>Eliminar</button>
        </div>
      )}
    </li>
  );
}

function ItemCard({ item, kind, menuCats, onChanged }: { item: any; kind: string; menuCats: any[]; onChanged: () => void }) {
  const [it, setIt] = useState(item);
  const [startOpen] = useState(item.name.es === 'Nuevo'); // fijo: no cerrar la tarjeta al renombrar
  useEffect(() => setIt(item), [item]); // tras guardar, la versión de la base pasa a ser la referencia
  const dirty = JSON.stringify(it) !== JSON.stringify(item);
  useDirty('item-' + item.id, dirty);
  const n = useNotice();
  const set = (k: string, v: any) => setIt({ ...it, [k]: v });
  const attr = (k: string, v: any) => setIt({ ...it, attributes: { ...it.attributes, [k]: v } });
  async function save() {
    const { id, created_at, ...fields } = it;
    const price = fields.price === '' || fields.price == null ? null : Number(fields.price);
    if (price != null && (Number.isNaN(price) || price < 0)) return n.err('Precio inválido.');
    const { error } = await sb().from('offer_items').update({ ...fields, price }).eq('id', id);
    if (error) return n.err(errText(error));
    await touch(item.business_id);
    n.ok('Guardado');
    onChanged();
  }
  async function remove() {
    if (!confirm(`¿Eliminar «${it.name.es}»?`)) return;
    await sb().from('media_links').delete().eq('entity_id', item.id);
    const { error } = await sb().from('offer_items').delete().eq('id', item.id);
    if (error) return n.err(errText(error));
    await touch(item.business_id);
    onChanged();
  }
  return (
    <details className="item-card" open={startOpen || undefined}>
      <summary><strong>{it.name.es}</strong> {it.price != null && it.price !== '' && <span className="muted">· {it.currency} {it.price}</span>} {!it.available && <span className="badge">No disponible</span>} {dirty && <span className="badge warn">Sin guardar</span>}</summary>
      <I18nInput label="Nombre" required value={it.name} onChange={(v) => set('name', v)} />
      <I18nInput label="Descripción" multiline rows={2} value={it.description} onChange={(v) => set('description', v)} />
      {kind === 'dish' && <Field label="Categoría del menú"><select value={it.menu_category_id ?? ''} onChange={(e) => set('menu_category_id', e.target.value || null)}><option value="">Sin categoría</option>{menuCats.map((c) => <option key={c.id} value={c.id}>{c.name.es}</option>)}</select></Field>}
      {kind === 'room' && (
        <>
          <Field label="Capacidad (personas)"><input type="number" min={1} value={it.attributes.capacity ?? ''} onChange={(e) => attr('capacity', e.target.value ? Number(e.target.value) : undefined)} /></Field>
          <I18nInput label="Camas" value={it.attributes.beds} onChange={(v) => attr('beds', v)} hint="Ej.: 1 cama matrimonial y 1 individual" />
          <div className="row-wrap">{(['ac', 'pool', 'parking', 'breakfast'] as const).map((k) => <label key={k} className="check"><input type="checkbox" checked={!!it.attributes[k]} onChange={(e) => attr(k, e.target.checked)} /> {es.services[k]}</label>)}</div>
          <I18nInput label="Ocupación a la que aplica el precio" value={it.occupancy} onChange={(v) => set('occupancy', v)} hint="Ej.: 2 personas" />
        </>
      )}
      {kind === 'experience' && (
        <>
          <I18nInput label="Duración" value={it.attributes.duration} onChange={(v) => attr('duration', v)} />
          <I18nInput label="Punto de encuentro" value={it.attributes.meeting_point} onChange={(v) => attr('meeting_point', v)} />
          <Field label="Nivel"><select value={it.attributes.level ?? ''} onChange={(e) => attr('level', e.target.value || undefined)}><option value="">—</option>{Object.entries(es.levels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
          <I18nInput label="Restricciones declaradas por el operador" multiline rows={2} value={it.attributes.restrictions} onChange={(v) => attr('restrictions', v)} />
          <I18nInput label="Qué incluye" multiline rows={2} value={it.attributes.includes} onChange={(v) => attr('includes', v)} />
          <I18nInput label="Qué llevar" multiline rows={2} value={it.attributes.bring} onChange={(v) => attr('bring', v)} />
          <I18nInput label="Temporada" value={it.attributes.season} onChange={(v) => attr('season', v)} />
        </>
      )}
      {kind === 'product' && <I18nInput label="Variantes" value={it.attributes.variants} onChange={(v) => attr('variants', v)} hint="Ej.: tallas S, M, L · colores azul y arena" />}
      <div className="row-wrap">
        <Field label="Precio (vacío = «Consultar precio»)"><input type="number" min={0} step="0.01" inputMode="decimal" value={it.price ?? ''} onChange={(e) => set('price', e.target.value)} /></Field>
        <Field label="Moneda"><select value={it.currency} onChange={(e) => set('currency', e.target.value)}><option value="USD">US$</option><option value="NIO">C$ (córdobas)</option><option value="EUR">€</option></select></Field>
        <Field label="Unidad"><select value={it.unit ?? ''} onChange={(e) => set('unit', e.target.value || null)}>{UNITS[kind].map((u) => <option key={u} value={u}>{es.units[u] || u}</option>)}</select></Field>
        <Field label="Precio revisado el"><input type="date" value={it.price_reviewed_on ?? ''} onChange={(e) => set('price_reviewed_on', e.target.value || null)} /></Field>
      </div>
      <label className="check"><input type="checkbox" checked={it.available} onChange={(e) => set('available', e.target.checked)} /> Disponible (según el negocio)</label>
      <div className="row-wrap">
        <button type="button" className="btn btn-sea btn-small" onClick={save} disabled={!dirty}>Guardar</button>
        <button type="button" className="btn btn-link btn-small danger" onClick={remove}>Eliminar</button>
      </div>
      {n.el}
      <h4>Fotos</h4>
      <MediaManager entityType="offer_item" entityId={item.id} kinds={['image']} compact onChange={() => touch(item.business_id)} />
    </details>
  );
}

// ───────── Reseñas manuales ─────────
function ReviewsEditor({ businessId }: { businessId: string }) {
  const [list, setList] = useState<any[] | null>(null);
  const n = useNotice();
  const load = useCallback(async () => {
    const { data, error } = await sb().from('reviews').select('*').eq('business_id', businessId).order('review_date', { ascending: false });
    if (error) return n.err(errText(error));
    setList(data);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [businessId]);
  useEffect(() => { load(); }, [load]);
  async function add() {
    const { error } = await sb().from('reviews').insert({ business_id: businessId, body: '', review_date: todayManagua(), author_display: '', provenance: '' });
    if (error) return n.err(errText(error));
    load();
  }
  const scored = (list ?? []).filter((r) => r.status === 'published' && r.rating && !r.provided_by_business);
  return (
    <div>
      <h2>Reseñas manuales</h2>
      <p className="small muted">Solo opiniones reales con autorización. Nunca inventes reseñas ni importes de terceros sin permiso. El promedio usa únicamente puntuaciones publicadas que no fueron facilitadas por el negocio.</p>
      <p><strong>Promedio público:</strong> {scored.length ? `${(scored.reduce((s, r) => s + r.rating, 0) / scored.length).toFixed(1)} de 5 · ${scored.length}` : 'sin puntuaciones'}</p>
      {n.el}
      {list?.map((r) => <ReviewCard key={r.id} r={r} onChanged={load} />)}
      <button type="button" className="btn btn-sea" onClick={add}>Agregar reseña</button>
    </div>
  );
}

function ReviewCard({ r: orig, onChanged }: { r: any; onChanged: () => void }) {
  const [r, setR] = useState(orig);
  const [startOpen] = useState(!orig.body);
  useEffect(() => setR(orig), [orig]);
  const dirty = JSON.stringify(r) !== JSON.stringify(orig);
  useDirty('review-' + orig.id, dirty);
  const n = useNotice();
  const set = (k: string, v: any) => setR({ ...r, [k]: v });
  async function save() {
    if (!r.body.trim() || !r.author_display.trim() || !r.provenance.trim()) return n.err('Completá texto, nombre autorizado o iniciales y procedencia.');
    const { id, created_at, ...f } = r;
    const { error } = await sb().from('reviews').update({ ...f, rating: f.rating ? Number(f.rating) : null }).eq('id', id);
    if (error) return n.err(errText(error));
    await touch(orig.business_id);
    n.ok('Guardada');
    onChanged();
  }
  return (
    <details className="item-card" open={startOpen || undefined}>
      <summary><strong>{r.author_display || 'Nueva reseña'}</strong> · {r.status === 'published' ? 'Publicada' : 'Borrador'} {dirty && <span className="badge warn">Sin guardar</span>}</summary>
      <Field label="Texto *"><textarea rows={3} value={r.body} onChange={(e) => set('body', e.target.value)} /></Field>
      <div className="row-wrap">
        <Field label="Idioma del texto"><select value={r.lang} onChange={(e) => set('lang', e.target.value)}>{LOCALES.map((l) => <option key={l} value={l}>{LOCALE_NAMES[l]}</option>)}</select></Field>
        <Field label="Fecha *"><input type="date" value={r.review_date} onChange={(e) => set('review_date', e.target.value)} /></Field>
        <Field label="Puntuación (opcional)"><select value={r.rating ?? ''} onChange={(e) => set('rating', e.target.value || null)}><option value="">Sin puntuación</option>{[5, 4, 3, 2, 1].map((x) => <option key={x} value={x}>{x}</option>)}</select></Field>
      </div>
      <Field label="Nombre público autorizado o iniciales *"><input value={r.author_display} onChange={(e) => set('author_display', e.target.value)} /></Field>
      <Field label="Procedencia *" hint="Ej.: mensaje directo a Guide, encuesta en el lugar…"><input value={r.provenance} onChange={(e) => set('provenance', e.target.value)} /></Field>
      <label className="check"><input type="checkbox" checked={r.provided_by_business} onChange={(e) => set('provided_by_business', e.target.checked)} /> Testimonio facilitado por el negocio</label>
      <Field label="Evidencia o autorización (privado, nunca se publica)"><textarea rows={2} value={r.evidence ?? ''} onChange={(e) => set('evidence', e.target.value)} /></Field>
      <Field label="Estado"><select value={r.status} onChange={(e) => set('status', e.target.value)}><option value="draft">Borrador</option><option value="published">Publicada (al publicar la ficha)</option></select></Field>
      <div className="row-wrap">
        <button type="button" className="btn btn-sea btn-small" onClick={save} disabled={!dirty}>Guardar</button>
        <button type="button" className="btn btn-link btn-small danger" onClick={async () => { if (confirm('¿Eliminar esta reseña?')) { await sb().from('reviews').delete().eq('id', orig.id); await touch(orig.business_id); onChanged(); } }}>Eliminar</button>
      </div>
      {n.el}
    </details>
  );
}
