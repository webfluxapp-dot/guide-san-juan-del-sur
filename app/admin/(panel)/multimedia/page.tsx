'use client';
import { useCallback, useEffect, useState } from 'react';
import { sb } from '@/lib/db-browser';
import { errText, I18nInput, thumbPath, Uploader, useNotice, useSigned } from '@/components/admin/kit';

export default function Library() {
  const [list, setList] = useState<any[] | null>(null);
  const [usage, setUsage] = useState<Record<string, number>>({});
  const n = useNotice();
  const load = useCallback(async () => {
    const [m, l, b, p, sub] = await Promise.all([
      sb().from('media').select('*').order('created_at', { ascending: false }),
      sb().from('media_links').select('media_id'),
      sb().from('businesses').select('menu_pdf_media_id').not('menu_pdf_media_id', 'is', null),
      sb().from('posts').select('cover_media_id').not('cover_media_id', 'is', null),
      sb().from('media').select('poster_id,captions_id'),
    ]);
    const e = m.error ?? l.error ?? b.error ?? p.error ?? sub.error;
    if (e) return n.err(errText(e));
    const u: Record<string, number> = {};
    const inc = (id?: string | null) => { if (id) u[id] = (u[id] ?? 0) + 1; };
    l.data!.forEach((x) => inc(x.media_id));
    b.data!.forEach((x) => inc(x.menu_pdf_media_id));
    p.data!.forEach((x) => inc(x.cover_media_id));
    sub.data!.forEach((x) => { inc(x.poster_id); inc(x.captions_id); });
    setUsage(u);
    setList(m.data!);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { load(); }, [load]);
  const signed = useSigned((list ?? []).map(thumbPath).filter(Boolean));

  async function remove(m: any) {
    if (usage[m.id]) return n.err(`No se puede eliminar: lo usan ${usage[m.id]} ficha(s) o publicación(es). Quitalo primero de ellas.`);
    if (!confirm('¿Eliminar definitivamente este archivo? No se puede deshacer.')) return;
    const del = await sb().from('media').delete().eq('id', m.id); // la base rechaza si quedó en uso (FK restrict)
    if (del.error) return n.err(errText(del.error));
    const paths = [m.original_path, ...Object.values(m.variants ?? {})] as string[];
    await sb().storage.from('media').remove([...new Set(paths)]);
    await sb().storage.from('public-media').remove(Object.values(m.variants ?? {}) as string[]);
    n.ok('Archivo eliminado.');
    load();
  }

  return (
    <>
      <h1>Multimedia</h1>
      <p className="small muted">Los originales y los borradores quedan en almacenamiento privado. Al publicar una ficha, solo sus tamaños adaptados se copian al almacenamiento público.</p>
      <Uploader accept="image/jpeg,image/png,image/webp,image/avif,video/mp4,video/webm,application/pdf,.vtt" onUploaded={() => load()} />
      {n.el}
      {!list ? <p>Cargando…</p> : list.length === 0 ? <p className="notice">Todavía no hay archivos.</p> : (
        <ul className="media-grid big">
          {list.map((m) => (
            <li key={m.id}>
              {thumbPath(m) && signed[thumbPath(m)] ? <img src={signed[thumbPath(m)]} alt={m.alt?.es || ''} width={240} height={160} /> : <span className="file-tag">{m.kind.toUpperCase()}</span>}
              <p className="small">{m.kind} · {(m.size_bytes / 1048576).toFixed(1)} MB · {m.width ? `${m.width}×${m.height}` : ''} · {usage[m.id] ? `en uso (${usage[m.id]})` : 'sin usar'} {m.is_public && '· público'}</p>
              <AltEditor m={m} onSaved={load} />
              <button type="button" className="btn btn-link btn-small danger" onClick={() => remove(m)}>Eliminar</button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function AltEditor({ m, onSaved }: { m: any; onSaved: () => void }) {
  const [alt, setAlt] = useState(m.alt ?? {});
  return (
    <details>
      <summary className="small">{m.alt?.es || 'Agregar texto alternativo'}</summary>
      <I18nInput label="Texto alternativo" value={alt} onChange={setAlt} />
      <button type="button" className="btn btn-sea btn-small" onClick={async () => { await sb().from('media').update({ alt }).eq('id', m.id); onSaved(); }}>Guardar</button>
    </details>
  );
}
