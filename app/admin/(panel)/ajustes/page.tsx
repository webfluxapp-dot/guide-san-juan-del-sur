'use client';
import { useEffect, useState } from 'react';
import { sb } from '@/lib/db-browser';
import { seasonActive } from '@/lib/core';
import { refreshSite } from '../../actions';
import { callAction, errText, Field, useDirty, useNotice, useUnsavedGuard } from '@/components/admin/kit';

type S = Record<string, any>;

export default function Settings() {
  useUnsavedGuard();
  const [s, setS] = useState<S | null>(null);
  const [orig, setOrig] = useState('');
  const n = useNotice();
  useEffect(() => {
    sb().from('settings').select('key,value').then(({ data, error }) => {
      if (error) return n.err(errText(error));
      const m = Object.fromEntries(data!.map((r) => [r.key, r.value]));
      setS(m);
      setOrig(JSON.stringify(m));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const dirty = !!s && JSON.stringify(s) !== orig;
  useDirty('settings', dirty);
  if (!s) return <>{n.el}<p>Cargando…</p></>;
  const set = (key: string, k: string, v: any) => setS({ ...s, [key]: { ...s[key], [k]: v } });

  async function save() {
    if (s!.season.end < s!.season.start) return n.err('La fecha de fin no puede ser anterior al inicio.');
    const rows = Object.entries(s!).map(([key, value]) => ({ key, value }));
    const { error } = await sb().from('settings').upsert(rows);
    if (error) return n.err(errText(error));
    await callAction(refreshSite);
    setOrig(JSON.stringify(s));
    n.ok('Ajustes guardados. La portada se actualiza en pocos minutos, sin volver a desplegar.');
  }

  const active = seasonActive(s.season);
  return (
    <div className="narrow-page">
      <div className="editor-head"><h1>Ajustes</h1><button className="btn btn-sun" onClick={save} disabled={!dirty}>Guardar</button></div>
      {n.el}
      <fieldset>
        <legend>Campaña de temporada (Navidad de playa)</legend>
        <p className="small">Estado ahora: <strong>{active ? 'visible en la portada' : 'apagada / fuera de fechas'}</strong>. Fechas en hora de Managua; la fecha de fin incluye todo el día. Al vencer, la portada vuelve sola a la versión costera habitual. Nunca altera el logo.</p>
        <label className="check"><input type="checkbox" checked={!!s.season?.enabled} onChange={(e) => set('season', 'enabled', e.target.checked)} /> Campaña activada</label>
        <div className="row-wrap">
          <Field label="Inicio"><input type="date" value={s.season?.start ?? ''} onChange={(e) => set('season', 'start', e.target.value)} /></Field>
          <Field label="Fin (incluido)"><input type="date" value={s.season?.end ?? ''} onChange={(e) => set('season', 'end', e.target.value)} /></Field>
        </div>
      </fieldset>
      <fieldset>
        <legend>Tipo de cambio</legend>
        <div className="row-wrap">
          <Field label="C$ por US$1"><input type="number" step="0.0001" value={s.exchange_rate?.nio_per_usd ?? ''} onChange={(e) => set('exchange_rate', 'nio_per_usd', Number(e.target.value))} /></Field>
          <Field label="Fecha"><input type="date" value={s.exchange_rate?.date ?? ''} onChange={(e) => set('exchange_rate', 'date', e.target.value)} /></Field>
          <Field label="Fuente (id)"><input value={s.exchange_rate?.source_id ?? ''} onChange={(e) => set('exchange_rate', 'source_id', e.target.value)} /></Field>
        </div>
      </fieldset>
      <fieldset>
        <legend>Emergencias (números oficiales)</legend>
        <div className="row-wrap">
          <Field label="Policía Nacional"><input value={s.emergency?.police ?? ''} onChange={(e) => set('emergency', 'police', e.target.value)} /></Field>
          <Field label="Ambulancia"><input value={s.emergency?.ambulance ?? ''} onChange={(e) => set('emergency', 'ambulance', e.target.value)} /></Field>
          <Field label="Revisado el"><input type="date" value={s.emergency?.checked_on ?? ''} onChange={(e) => set('emergency', 'checked_on', e.target.value)} /></Field>
        </div>
      </fieldset>
      <fieldset>
        <legend>Límites de carga</legend>
        <p className="small muted">El máximo absoluto por archivo lo fija el bucket de Supabase (50 MB en el plan gratuito).</p>
        <div className="row-wrap">
          <Field label="Imagen (MB)"><input type="number" min={1} value={s.upload_limits?.image_mb ?? 15} onChange={(e) => set('upload_limits', 'image_mb', Number(e.target.value))} /></Field>
          <Field label="Video (MB)"><input type="number" min={1} max={50} value={s.upload_limits?.video_mb ?? 50} onChange={(e) => set('upload_limits', 'video_mb', Number(e.target.value))} /></Field>
          <Field label="PDF (MB)"><input type="number" min={1} value={s.upload_limits?.pdf_mb ?? 10} onChange={(e) => set('upload_limits', 'pdf_mb', Number(e.target.value))} /></Field>
          <Field label="Subtítulos (KB)"><input type="number" min={10} value={s.upload_limits?.captions_kb ?? 500} onChange={(e) => set('upload_limits', 'captions_kb', Number(e.target.value))} /></Field>
        </div>
      </fieldset>
    </div>
  );
}
