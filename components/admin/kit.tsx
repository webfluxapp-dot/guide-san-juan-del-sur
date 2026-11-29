'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { sb } from '@/lib/db-browser';
import { LOCALES, LOCALE_NAMES, type I18n, type Locale } from '@/lib/i18n';

// ───────── Campos ─────────
export function I18nInput({ label, value, onChange, multiline, rows = 3, hint, required }: { label: string; value: I18n | undefined; onChange: (v: I18n) => void; multiline?: boolean; rows?: number; hint?: string; required?: boolean }) {
  const v = value ?? {};
  const missing = LOCALES.filter((l) => l !== 'es' && !v[l]?.trim()).length;
  const input = (l: Locale) => {
    const props = { value: v[l] ?? '', onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange({ ...v, [l]: e.target.value }), lang: l };
    return multiline ? <textarea rows={rows} {...props} /> : <input {...props} />;
  };
  return (
    <div className="i18n-field">
      <label className="field"><span>{label}{required && ' *'} <small className="muted">(español)</small></span>{input('es')}</label>
      {hint && <p className="small muted">{hint}</p>}
      <details>
        <summary className="small">Traducciones {missing ? <span className="badge warn">faltan {missing}</span> : <span className="badge ok">completas</span>}</summary>
        {LOCALES.filter((l) => l !== 'es').map((l) => <label key={l} className="field"><span>{LOCALE_NAMES[l]}</span>{input(l)}</label>)}
      </details>
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <small className="muted">{hint}</small>}
    </label>
  );
}

// ───────── Cambios sin guardar ─────────
const dirtyKeys = new Set<string>();
export function useDirty(key: string, dirty: boolean) {
  useEffect(() => {
    if (dirty) dirtyKeys.add(key);
    else dirtyKeys.delete(key);
    return () => { dirtyKeys.delete(key); };
  }, [key, dirty]);
}
export function useUnsavedGuard() {
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => { if (dirtyKeys.size) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, []);
}
export const hasUnsaved = () => dirtyKeys.size > 0;

export function useNotice() {
  const [n, setN] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const el = n ? <p className={`notice ${n.kind === 'error' ? 'error' : 'ok'}`} role={n.kind === 'error' ? 'alert' : 'status'}>{n.text}</p> : null;
  return { el, ok: (text: string) => setN({ kind: 'ok', text }), err: (text: string) => setN({ kind: 'error', text }), clear: () => setN(null) };
}

/** Fecha de hoy en America/Managua (UTC-6, sin horario de verano). */
export const todayManagua = () => new Date(Date.now() - 6 * 3_600_000).toISOString().slice(0, 10);

/** Llama una acción de servidor; si el sitio se redesplegó con la página abierta, pide recargar en vez de romperla. */
export async function callAction<T>(fn: () => Promise<T>): Promise<T | { ok: false; error: string }> {
  try {
    return await fn();
  } catch (e: any) {
    const stale = /Server Action|failed-to-find|not found on the server/i.test(String(e?.message));
    return { ok: false, error: stale ? 'El panel se actualizó mientras estaba abierto. Recargá la página (tus cambios guardados no se pierden) y volvé a intentar.' : errText(e) };
  }
}

export const errText = (e: any) => (e?.message?.includes('JWT') || e?.code === 'PGRST301' ? 'Tu sesión venció: recargá e ingresá de nuevo.' : e?.message ?? String(e));

// ───────── Subida de medios ─────────
type Kind = 'image' | 'video' | 'pdf' | 'captions';
const str = (b: Uint8Array, s: number, e: number) => String.fromCharCode(...b.slice(s, e));
const SIGS: { mime: string; kind: Kind; ext: string; test: (b: Uint8Array) => boolean }[] = [
  { mime: 'image/jpeg', kind: 'image', ext: 'jpg', test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { mime: 'image/png', kind: 'image', ext: 'png', test: (b) => b[0] === 0x89 && str(b, 1, 4) === 'PNG' },
  { mime: 'image/webp', kind: 'image', ext: 'webp', test: (b) => str(b, 0, 4) === 'RIFF' && str(b, 8, 12) === 'WEBP' },
  { mime: 'image/avif', kind: 'image', ext: 'avif', test: (b) => str(b, 4, 8) === 'ftyp' && /^avi[fs]$/.test(str(b, 8, 12)) },
  { mime: 'video/mp4', kind: 'video', ext: 'mp4', test: (b) => str(b, 4, 8) === 'ftyp' && !/^(avi[fs]|qt {2})$/.test(str(b, 8, 12)) },
  { mime: 'video/webm', kind: 'video', ext: 'webm', test: (b) => b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3 },
  { mime: 'application/pdf', kind: 'pdf', ext: 'pdf', test: (b) => str(b, 0, 5) === '%PDF-' },
  { mime: 'text/vtt', kind: 'captions', ext: 'vtt', test: (b) => str(b, 0, 6) === 'WEBVTT' || str(b, 3, 9) === 'WEBVTT' },
];

/** Tipo real según los primeros bytes (no la extensión ni lo que declara el navegador). */
export async function sniff(file: File) {
  const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  return SIGS.find((s) => s.test(head)) ?? null;
}

export type Limits = { image_mb: number; video_mb: number; pdf_mb: number; captions_kb: number };
export const DEFAULT_LIMITS: Limits = { image_mb: 15, video_mb: 50, pdf_mb: 10, captions_kb: 500 };
const maxBytes = (k: Kind, l: Limits) => (k === 'image' ? l.image_mb : k === 'video' ? l.video_mb : k === 'pdf' ? l.pdf_mb : l.captions_kb / 1024) * 1024 * 1024;

function putObject(path: string, body: Blob, type: string, token: string, onProgress: (f: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open('POST', `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/media/${path}`);
    x.setRequestHeader('Authorization', `Bearer ${token}`);
    x.setRequestHeader('apikey', process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
    x.setRequestHeader('x-upsert', 'true');
    x.setRequestHeader('Content-Type', type);
    x.setRequestHeader('cache-control', 'max-age=31536000');
    x.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    x.onload = () => (x.status < 300 ? resolve() : reject(new Error(`Error ${x.status}: ${x.responseText.slice(0, 160)}`)));
    x.onerror = () => reject(new Error('Sin conexión durante la subida.'));
    x.send(body);
  });
}

async function webpVariant(bmp: ImageBitmap, width: number) {
  const w = Math.min(width, bmp.width);
  const h = Math.round((bmp.height * w) / bmp.width);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  c.getContext('2d')!.drawImage(bmp, 0, 0, w, h);
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/webp', 0.82));
  if (!blob) throw new Error('El navegador no pudo procesar la imagen.');
  return { blob, w, h };
}

const videoSize = (file: File) =>
  new Promise<{ w: number | null; h: number | null }>((r) => {
    const v = document.createElement('video');
    v.preload = 'metadata';
    v.onloadedmetadata = () => { r({ w: v.videoWidth || null, h: v.videoHeight || null }); URL.revokeObjectURL(v.src); };
    v.onerror = () => r({ w: null, h: null });
    v.src = URL.createObjectURL(file);
  });

/** Valida, genera tamaños adaptados (480/960/1600 webp), sube a privado y registra el medio. */
export async function uploadMedia(file: File, limits: Limits, onProgress: (f: number, label: string) => void) {
  const sig = await sniff(file);
  if (!sig) throw new Error('Tipo de archivo no admitido (JPG, PNG, WebP, AVIF, MP4, WebM, PDF o VTT).');
  if (file.size > maxBytes(sig.kind, limits)) throw new Error(`Supera el límite para ${sig.kind}: ${sig.kind === 'captions' ? limits.captions_kb + ' KB' : maxBytes(sig.kind, limits) / 1048576 + ' MB'}.`);
  const { data: { session } } = await sb().auth.getSession();
  if (!session) throw new Error('Tu sesión venció: ingresá de nuevo.');
  const id = crypto.randomUUID();
  const parts: { path: string; blob: Blob; type: string }[] = [];
  const variants: Record<string, string> = {};
  let width: number | null = null, height: number | null = null;
  const original = `${id}/original.${sig.ext}`;
  if (sig.kind === 'image') {
    onProgress(0, 'Procesando');
    const bmp = await createImageBitmap(file);
    width = bmp.width;
    height = bmp.height;
    parts.push({ path: original, blob: file, type: sig.mime });
    const done = new Set<number>();
    for (const target of [480, 960, 1600]) {
      const v = await webpVariant(bmp, target);
      if (done.has(v.w)) continue;
      done.add(v.w);
      const p = `${id}/w${v.w}.webp`;
      variants[String(v.w)] = p;
      parts.push({ path: p, blob: v.blob, type: 'image/webp' });
      if (target === 1600) { width = v.w; height = v.h; }
    }
    bmp.close();
  } else {
    const name = sig.kind === 'video' ? `video.${sig.ext}` : sig.kind === 'pdf' ? 'documento.pdf' : 'subtitulos.vtt';
    variants.file = `${id}/${name}`;
    parts.push({ path: variants.file, blob: file, type: sig.mime });
    if (sig.kind === 'video') ({ w: width, h: height } = await videoSize(file));
  }
  const total = parts.reduce((s, p) => s + p.blob.size, 0);
  let sent = 0;
  for (const p of parts) {
    await putObject(p.path, p.blob, p.type, session.access_token, (f) => onProgress((sent + f * p.blob.size) / total, 'Subiendo'));
    sent += p.blob.size;
  }
  const row = { id, kind: sig.kind, original_path: sig.kind === 'image' ? original : variants.file, variants, mime: sig.mime, size_bytes: file.size, width, height, alt: {} };
  const { error } = await sb().from('media').insert(row);
  if (error) throw error;
  return row;
}

export function useLimits() {
  const [l, setL] = useState<Limits>(DEFAULT_LIMITS);
  useEffect(() => {
    sb().from('settings').select('value').eq('key', 'upload_limits').maybeSingle().then(({ data }) => data?.value && setL({ ...DEFAULT_LIMITS, ...data.value }));
  }, []);
  return l;
}

/** URLs firmadas temporales del bucket privado para miniaturas del panel. */
export function useSigned(paths: string[]) {
  const [map, setMap] = useState<Record<string, string>>({});
  const key = paths.join('|');
  useEffect(() => {
    if (!paths.length) return;
    sb().storage.from('media').createSignedUrls(paths, 3600).then(({ data }) => {
      if (data) setMap((m) => ({ ...m, ...Object.fromEntries(data.filter((x) => x.signedUrl).map((x) => [x.path!, x.signedUrl as string])) }));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return map;
}
export const thumbPath = (m: any) => m?.variants?.['480'] ?? Object.values(m?.variants ?? {}).filter((p) => String(p).endsWith('.webp'))[0] ?? null;

type QueueItem = { key: string; file: File; status: 'pendiente' | 'subiendo' | 'listo' | 'error'; progress: number; label: string; error?: string };

/** Cola de carga múltiple con progreso y reintento por archivo. */
export function Uploader({ accept, onUploaded, label = 'Subir archivos' }: { accept: string; onUploaded: (media: any) => Promise<void> | void; label?: string }) {
  const limits = useLimits();
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const busy = useRef(false);
  const patch = (key: string, p: Partial<QueueItem>) => setQueue((q) => q.map((i) => (i.key === key ? { ...i, ...p } : i)));

  const run = useCallback(async (items: QueueItem[]) => {
    for (const it of items) {
      patch(it.key, { status: 'subiendo', progress: 0, error: undefined });
      try {
        const m = await uploadMedia(it.file, limits, (f, l) => patch(it.key, { progress: f, label: l }));
        await onUploaded(m);
        patch(it.key, { status: 'listo', progress: 1, label: 'Listo' });
      } catch (e) {
        patch(it.key, { status: 'error', error: errText(e) });
      }
    }
  }, [limits, onUploaded]);

  const add = async (files: FileList | null) => {
    if (!files?.length || busy.current) return;
    const items = [...files].map((file) => ({ key: crypto.randomUUID(), file, status: 'pendiente' as const, progress: 0, label: 'En cola' }));
    setQueue((q) => [...q.filter((i) => i.status !== 'listo'), ...items]);
    busy.current = true;
    await run(items);
    busy.current = false;
  };

  return (
    <div className="uploader">
      <label className="btn btn-sea btn-small file-btn">
        {label}
        <input type="file" multiple accept={accept} onChange={(e) => { add(e.target.files); e.target.value = ''; }} />
      </label>
      <p className="small muted">Límites: imágenes {limits.image_mb} MB · video {limits.video_mb} MB · PDF {limits.pdf_mb} MB · subtítulos {limits.captions_kb} KB (ajustables en Ajustes).</p>
      {queue.length > 0 && (
        <ul className="queue">
          {queue.map((i) => (
            <li key={i.key}>
              <span className="qname">{i.file.name}</span>
              {i.status === 'error' ? (
                <>
                  <span className="error small">{i.error}</span>
                  <button type="button" className="btn btn-outline btn-small" onClick={() => run([i])}>Reintentar</button>
                </>
              ) : (
                <>
                  <progress max={1} value={i.progress} aria-label={`Progreso de ${i.file.name}`} />
                  <span className="small">{i.label} {Math.round(i.progress * 100)}%</span>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ───────── Biblioteca (selector) ─────────
export function MediaPicker({ kinds, onPick, onClose }: { kinds: Kind[]; onPick: (m: any) => void; onClose: () => void }) {
  const [list, setList] = useState<any[] | null>(null);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
    sb().from('media').select('*').in('kind', kinds).order('created_at', { ascending: false }).limit(200).then(({ data }) => setList(data ?? []));
  }, [kinds]);
  const signed = useSigned((list ?? []).map(thumbPath).filter(Boolean));
  return (
    <dialog ref={ref} onClose={onClose} className="picker">
      <h2>Elegir de la biblioteca</h2>
      {!list ? <p>Cargando…</p> : list.length === 0 ? <p>No hay archivos todavía.</p> : (
        <ul className="media-grid">
          {list.map((m) => (
            <li key={m.id}>
              <button type="button" onClick={() => { onPick(m); ref.current?.close(); }}>
                {thumbPath(m) && signed[thumbPath(m)] ? <img src={signed[thumbPath(m)]} alt={m.alt?.es || ''} width={160} height={110} /> : <span className="file-tag">{m.kind.toUpperCase()}</span>}
                <span className="small">{m.alt?.es || m.original_path.split('/').pop()}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <button type="button" className="btn btn-outline" onClick={() => ref.current?.close()}>Cerrar</button>
    </dialog>
  );
}

// ───────── Gestor de medios de una ficha ─────────
export function MediaManager({ entityType, entityId, kinds = ['image', 'video'], onChange, compact }: { entityType: 'business' | 'post' | 'offer_item'; entityId: string; kinds?: Kind[]; onChange?: () => void; compact?: boolean }) {
  const [links, setLinks] = useState<any[] | null>(null);
  const [picking, setPicking] = useState(false);
  const [drag, setDrag] = useState<number | null>(null);
  const n = useNotice();
  const load = useCallback(async () => {
    const { data, error } = await sb().from('media_links').select('*, media(*)').eq('entity_type', entityType).eq('entity_id', entityId).order('sort');
    if (error) return n.err(errText(error));
    setLinks(data ?? []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entityType, entityId]);
  useEffect(() => { load(); }, [load]);
  const extra = (links ?? []).flatMap((l) => [l.media?.poster_id].filter(Boolean));
  const [posters, setPosters] = useState<Record<string, any>>({});
  useEffect(() => {
    if (extra.length) sb().from('media').select('*').in('id', extra).then(({ data }) => setPosters(Object.fromEntries((data ?? []).map((m) => [m.id, m]))));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [extra.join()]);
  const signed = useSigned([...(links ?? []).map((l) => thumbPath(l.media)), ...Object.values(posters).map(thumbPath)].filter(Boolean));

  const link = async (m: any) => {
    // Se lee la base (no el estado) porque varias cargas seguidas vinculan antes de que el estado se actualice.
    const { data: cur, error: e0 } = await sb().from('media_links').select('sort,is_cover').eq('entity_type', entityType).eq('entity_id', entityId);
    if (e0) return n.err(errText(e0));
    const sort = (cur ?? []).reduce((s, l) => Math.max(s, l.sort), 0) + 1;
    const isCover = m.kind === 'image' && !(cur ?? []).some((l) => l.is_cover);
    const { error } = await sb().from('media_links').insert({ media_id: m.id, entity_type: entityType, entity_id: entityId, sort, is_cover: isCover });
    if (error) return n.err(errText(error));
    await load();
    onChange?.();
  };
  const persistOrder = async (arr: any[]) => {
    setLinks(arr);
    const res = await Promise.all(arr.map((l, i) => sb().from('media_links').update({ sort: i + 1 }).eq('id', l.id)));
    const bad = res.find((r) => r.error);
    if (bad) n.err(errText(bad.error));
    onChange?.();
  };
  const move = (i: number, dir: -1 | 1) => {
    const arr = [...(links ?? [])];
    const j = i + dir;
    if (j < 0 || j >= arr.length) return;
    [arr[i], arr[j]] = [arr[j], arr[i]];
    persistOrder(arr);
  };
  const setCover = async (id: string) => {
    await sb().from('media_links').update({ is_cover: false }).eq('entity_type', entityType).eq('entity_id', entityId);
    await sb().from('media_links').update({ is_cover: true }).eq('id', id);
    await load();
    onChange?.();
  };
  const unlink = async (id: string) => {
    if (!confirm('¿Quitar este archivo de la ficha? Seguirá en la biblioteca.')) return;
    await sb().from('media_links').delete().eq('id', id);
    await load();
    onChange?.();
  };
  const accept = kinds.map((k) => (k === 'image' ? 'image/jpeg,image/png,image/webp,image/avif' : k === 'video' ? 'video/mp4,video/webm' : k === 'pdf' ? 'application/pdf' : '.vtt,text/vtt')).join(',');

  return (
    <div className={`media-manager${compact ? ' compact' : ''}`}>
      {n.el}
      <div className="row-wrap">
        <Uploader accept={accept} onUploaded={link} label={compact ? 'Subir foto' : 'Subir fotos o videos'} />
        <button type="button" className="btn btn-outline btn-small" onClick={() => setPicking(true)}>Elegir de la biblioteca</button>
      </div>
      {picking && <MediaPicker kinds={kinds} onPick={link} onClose={() => setPicking(false)} />}
      {links === null ? <p className="small">Cargando…</p> : links.length === 0 ? <p className="small muted">Sin archivos.</p> : (
        <ol className="media-list">
          {links.map((l, i) => (
            <li key={l.id} draggable onDragStart={() => setDrag(i)} onDragOver={(e) => e.preventDefault()}
              onDrop={() => { if (drag === null || drag === i) return; const arr = [...links]; const [x] = arr.splice(drag, 1); arr.splice(i, 0, x); setDrag(null); persistOrder(arr); }}>
              <div className="media-thumb" aria-hidden="true">
                {l.media?.kind === 'image' && signed[thumbPath(l.media)] ? <img src={signed[thumbPath(l.media)]} alt="" width={120} height={80} /> : <span className="file-tag">{l.media?.kind?.toUpperCase()}</span>}
                <span className="drag" title="Arrastrá para ordenar">⠿</span>
              </div>
              <div className="media-meta">
                {l.is_cover && <span className="badge ok">Portada</span>}
                <LinkEditor l={l} onSaved={() => { load(); onChange?.(); }} posterThumb={l.media?.poster_id ? signed[thumbPath(posters[l.media.poster_id])] : undefined} />
                <div className="row-wrap">
                  <button type="button" className="btn btn-outline btn-small" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Subir en el orden">↑</button>
                  <button type="button" className="btn btn-outline btn-small" onClick={() => move(i, 1)} disabled={i === links.length - 1} aria-label="Bajar en el orden">↓</button>
                  {l.media?.kind === 'image' && !l.is_cover && <button type="button" className="btn btn-outline btn-small" onClick={() => setCover(l.id)}>Usar como portada</button>}
                  <button type="button" className="btn btn-link btn-small danger" onClick={() => unlink(l.id)}>Quitar</button>
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/** Texto alternativo (del archivo), pie de foto (del vínculo) y, para videos, póster y subtítulos. */
function LinkEditor({ l, onSaved, posterThumb }: { l: any; onSaved: () => void; posterThumb?: string }) {
  const [alt, setAlt] = useState<I18n>(l.media?.alt ?? {});
  const [caption, setCaption] = useState<I18n>(l.caption ?? {});
  const [capLang, setCapLang] = useState<string>(l.media?.captions_lang ?? 'es');
  const dirty = JSON.stringify(alt) !== JSON.stringify(l.media?.alt ?? {}) || JSON.stringify(caption) !== JSON.stringify(l.caption ?? {});
  useDirty('link-' + l.id, dirty);
  const n = useNotice();
  const save = async () => {
    const a = await sb().from('media').update({ alt }).eq('id', l.media_id);
    const b = await sb().from('media_links').update({ caption }).eq('id', l.id);
    if (a.error || b.error) return n.err(errText(a.error ?? b.error));
    n.ok('Guardado');
    onSaved();
  };
  const isVideo = l.media?.kind === 'video';
  return (
    <details className="link-editor">
      <summary className="small">{alt.es ? alt.es : <span className="warn-text">Falta texto alternativo</span>}</summary>
      <I18nInput label={isVideo ? 'Descripción accesible' : 'Texto alternativo'} value={alt} onChange={setAlt} hint="Describí lo que se ve. Obligatorio para publicar con buena accesibilidad." />
      <I18nInput label="Pie de foto (opcional)" value={caption} onChange={setCaption} />
      {isVideo && (
        <div className="video-extras">
          <p className="small"><strong>Póster:</strong> {posterThumb ? <img src={posterThumb} alt="" width={80} height={50} /> : 'sin póster'}</p>
          <Uploader accept="image/jpeg,image/png,image/webp" label="Subir póster" onUploaded={async (m) => { await sb().from('media').update({ poster_id: m.id }).eq('id', l.media_id); onSaved(); }} />
          <Field label="Idioma de los subtítulos"><select value={capLang} onChange={(e) => setCapLang(e.target.value)}>{LOCALES.map((x) => <option key={x} value={x}>{LOCALE_NAMES[x]}</option>)}</select></Field>
          <p className="small">{l.media?.captions_id ? 'Subtítulos cargados.' : 'Si el video tiene voz, subí subtítulos (.vtt).'}</p>
          <Uploader accept=".vtt,text/vtt" label="Subir subtítulos" onUploaded={async (m) => { await sb().from('media').update({ captions_id: m.id, captions_lang: capLang }).eq('id', l.media_id); onSaved(); }} />
        </div>
      )}
      <button type="button" className="btn btn-sea btn-small" onClick={save} disabled={!dirty}>Guardar textos</button>
      {n.el}
    </details>
  );
}
